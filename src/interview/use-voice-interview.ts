import { useEffect, useRef, useState } from 'react'
import { judgeAnswer } from '#/server/judge-answer.ts'
import { LIMIT_MESSAGES, limitReason } from '#/lib/demo-limit.ts'
import type { Exchange, Plan } from '#/server/interviewer/index.ts'
import { startListening } from '#/voice/listener.ts'
import type { Listening } from '#/voice/listener.ts'
import { prepareSpeech } from '#/voice/speaker.ts'
import type { Speech } from '#/voice/speaker.ts'
import { TranscribeTimeout } from '#/voice/transcriber.ts'
import { AFTER_WARM_UP, CLOSING, FILLERS, INTRO, MAX_ANSWER_MS, allowedActions, askAgain, decide } from './director.ts'
import type { Decision, Turn } from './director.ts'
import type { InterviewResult, QuestionResult } from './session.ts'

// The spoken interview, turn by turn. The director decides; this hook does the
// talking, the listening and the bookkeeping:
//
//   speaking ──▶ listening ──▶ thinking ──▶ speaking …  ──▶ finished
//   Medusa        the mic +     "Okay." + the last piece
//   (Polly)       Whisper on    of the answer + the turn
//                 each piece    (Bedrock) + the director
//
// The screen paints `room` and `level`, and calls start, finishAnswer,
// repeatQuestion and retry.

export type Phase = 'ready' | 'speaking' | 'listening' | 'thinking' | 'finished' | 'failed'

export type Room = {
  phase: Phase
  questionIndex: number // -1 during the warm-up
  asked: string // what Medusa asked last: the question, a follow-up or a rephrasing
  isFollowUp: boolean
  // What Whisper heard in the last answer ('' if nothing) and the question it answered
  // (-1: the warm-up). null before the first answer.
  lastAnswer: { text: string; questionIndex: number } | null
  listeningSince?: number // when the current answer started, for the timer
  error?: string
  limited?: boolean // refused by the demo's limits: trying again will not help
}

export function useVoiceInterview(plan: Plan, onFinish: (result: InterviewResult) => void) {
  const questions = plan.questions
  const [room, setRoom] = useState<Room>({
    phase: 'ready',
    questionIndex: -1,
    asked: INTRO,
    isFollowUp: false,
    lastAnswer: null,
  })
  const [level, setLevel] = useState(-60)

  // Where the interview is. A ref, not state: the steps below are async and must
  // always read the latest values.
  const flow = useRef({
    questionIndex: -1,
    asked: INTRO,
    exchanges: [] as Exchange[], // of the current question, so far
    followUpUsed: false,
    repeatUsed: false,
    warmUp: '',
    results: [] as QuestionResult[],
    startedAt: 0,
    unfinished: null as Listening | null, // recorded, not fully transcribed yet
    unjudgedAnswer: null as string | null, // transcribed, not judged yet
    lastAnswer: null as Room['lastAnswer'],
  })
  const listening = useRef<Listening | null>(null)
  const answerTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const playing = useRef<Speech | null>(null)
  const filler = useRef<Promise<void> | null>(null)
  const fillerTurn = useRef(0)
  const fillerPlaying = useRef<Speech | null>(null)
  const speeches = useRef(new Map<string, Promise<Speech>>())
  const failedStep = useRef<(() => Promise<void>) | null>(null)
  // The candidate left the room: every step still running stops at its next await.
  const left = useRef(false)
  // Started and not finished: leaving now ends the interview (and its pass is spent).
  const underway = useRef(false)

  // Ask Polly early for what Medusa says first, so the interview starts without a wait.
  useEffect(() => {
    left.current = false // React runs this twice in development: undo the first cleanup
    for (const text of [INTRO, AFTER_WARM_UP, questions[0].question, CLOSING, ...askAgain(-1, INTRO), ...FILLERS])
      speech(text).catch(() => {})
    return () => {
      // Leaving the page: microphone off, Medusa quiet, and nothing more starts.
      left.current = true
      clearTimeout(answerTimer.current)
      listening.current?.cancel()
      listening.current = null
      playing.current?.stop()
      fillerPlaying.current?.stop()
    }
  }, [])

  // ── what the screen sees ─────────────────────────────────────────────

  function show(phase: Phase, extra: Partial<Room> = {}) {
    if (left.current) return
    underway.current = phase !== 'ready' && phase !== 'finished' && !extra.limited
    const f = flow.current
    setRoom({
      phase,
      questionIndex: f.questionIndex,
      asked: f.asked,
      isFollowUp: f.exchanges.length > 0,
      lastAnswer: f.lastAnswer,
      ...extra,
    })
  }

  // Runs one step of the interview. If it fails, it is kept so retry() runs it again.
  async function run(step: () => Promise<void>) {
    try {
      await step()
    } catch (error) {
      if (left.current) return // stopped on purpose, not a failure
      failedStep.current = step
      fail(error)
    }
  }

  // ── speaking and listening ───────────────────────────────────────────

  // Each text is turned into audio once. A failed request is forgotten, so it can be retried.
  function speech(text: string) {
    let prepared = speeches.current.get(text)
    if (!prepared) {
      prepared = prepareSpeech(text)
      prepared.catch(() => speeches.current.delete(text))
      speeches.current.set(text, prepared)
    }
    return prepared
  }

  async function say(...texts: string[]) {
    await filler.current // let the filler finish first
    filler.current = null
    show('speaking')
    for (const text of texts) {
      const prepared = await speech(text)
      stopIfLeft()
      playing.current = prepared
      await prepared.play()
      stopIfLeft()
    }
    playing.current = null
  }

  async function listen() {
    stopIfLeft()
    const mic = await startListening({ onLevel: setLevel })
    if (left.current) mic.cancel() // the page closed while the microphone was starting
    stopIfLeft()
    listening.current = mic
    answerTimer.current = setTimeout(() => void finishAnswer(), MAX_ANSWER_MS)
    show('listening', { listeningSince: Date.now() })
    // While the candidate answers, fetch the next question's audio so it plays without a wait.
    const next = questions[flow.current.questionIndex + 1]
    if (next) speech(next.question).catch(() => {})
  }

  const speakThenListen = (...texts: string[]) =>
    run(async () => {
      await say(...texts)
      await listen()
    })

  // ── the candidate's actions ──────────────────────────────────────────

  function start() {
    flow.current.startedAt = Date.now()
    void speakThenListen(INTRO)
  }

  // Also called by the timer when an answer reaches 2:30.
  async function finishAnswer() {
    const current = listening.current
    if (!current) return
    listening.current = null
    clearTimeout(answerTimer.current)
    setLevel(-60)
    flow.current.unfinished = current
    show('thinking')
    sayFiller()
    await run(understand)
  }

  // "Okay." right away, while the answer's last piece is transcribed and judged.
  // It plays on its own: say() waits for it, and if it fails nothing is lost.
  function sayFiller() {
    const text = FILLERS[fillerTurn.current++ % FILLERS.length]
    filler.current = speech(text)
      .then((prepared) => {
        if (left.current) return
        fillerPlaying.current = prepared
        return prepared.play()
      })
      .catch(() => {})
  }

  // The candidate did not catch it: replay what Medusa asked last. This does not
  // count as the model's "repeat", and what was recorded is dropped.
  function repeatQuestion() {
    if (!listening.current) return
    listening.current.cancel()
    listening.current = null
    clearTimeout(answerTimer.current)
    setLevel(-60)
    void speakThenListen(flow.current.asked)
  }

  function retry() {
    const step = failedStep.current
    failedStep.current = null
    if (step) void run(step)
  }

  // ── after each answer ────────────────────────────────────────────────

  // Transcribe the answer, have it judged, and let the director decide what comes next.
  // Whatever is done is kept in `flow`, so a retry continues from where it failed.
  async function understand() {
    const f = flow.current
    show('thinking')
    if (f.unfinished) {
      f.unjudgedAnswer = await f.unfinished.finish()
      f.unfinished = null
      f.lastAnswer = { text: f.unjudgedAnswer, questionIndex: f.questionIndex }
    }
    const answer = f.unjudgedAnswer ?? ''

    // Nothing heard: the same question again, never the next one.
    if (!answer) {
      f.unjudgedAnswer = null
      return speakThenListen(...askAgain(f.questionIndex, f.asked))
    }

    if (f.questionIndex === -1) {
      f.warmUp = answer
      f.unjudgedAnswer = null
      return run(() => moveOn({ next: 'question', index: 0, say: AFTER_WARM_UP }))
    }

    const question = questions[f.questionIndex]
    const exchanges = [...f.exchanges, { question: f.asked, answer }]
    const turn: Turn = {
      questionIndex: f.questionIndex,
      questionCount: questions.length,
      followUpUsed: f.followUpUsed,
      repeatUsed: f.repeatUsed,
      isFollowUp: f.exchanges.length > 0,
      answer,
      elapsedMs: Date.now() - f.startedAt,
    }
    const judgment = await judgeAnswer({ data: { question, exchanges, ...allowedActions(turn) } })
    stopIfLeft()
    f.unjudgedAnswer = null
    const decision = decide(turn, judgment)

    if (decision.next === 'repeat') {
      // The request to repeat is not an answer, so it is not kept.
      f.repeatUsed = true
      f.asked = decision.say
      return speakThenListen(decision.say)
    }
    f.exchanges = exchanges
    if (decision.next === 'follow_up') {
      f.followUpUsed = true
      f.asked = decision.say
      return speakThenListen(decision.say)
    }
    f.results.push({ question, exchanges, covered: judgment.covered, missing: judgment.missing })
    return run(() => moveOn(decision))
  }

  async function moveOn(decision: Extract<Decision, { next: 'question' | 'close' }>) {
    const f = flow.current
    f.exchanges = []
    f.followUpUsed = false
    f.repeatUsed = false
    if (decision.next === 'close') {
      f.asked = CLOSING
      await say(decision.say, CLOSING)
      show('finished')
      onFinish({ plan, warmUp: f.warmUp, questions: f.results, durationMs: Date.now() - f.startedAt })
      return
    }
    f.questionIndex = decision.index
    f.asked = questions[decision.index].question
    await say(decision.say, f.asked)
    await listen()
  }

  function fail(error: unknown) {
    console.error('The voice interview failed', error)
    clearTimeout(answerTimer.current)
    listening.current?.cancel()
    listening.current = null
    setLevel(-60)
    const f = flow.current
    const denied = error instanceof DOMException && error.name === 'NotAllowedError'
    const limit = limitReason(error)
    if (limit) return show('failed', { error: LIMIT_MESSAGES[limit], limited: true })
    if (error instanceof TranscribeTimeout) {
      return show('failed', {
        error:
          'Tu equipo está tardando demasiado en pasar tu voz a texto. Tu respuesta sigue guardada: vuelve a intentar. Si se repite, usa una computadora con Chrome o Edge.',
      })
    }
    show('failed', {
      error: denied
        ? 'Necesitamos el micrófono para escuchar tu respuesta. Permítelo en el navegador y vuelve a intentar.'
        : f.unfinished || f.unjudgedAnswer !== null
          ? 'No pudimos procesar tu respuesta. Sigue guardada: revisa tu conexión y vuelve a intentar.'
          : 'Algo falló con la voz de Medusa. Revisa tu conexión y vuelve a intentar.',
    })
  }

  function stopIfLeft() {
    if (left.current) throw new Error('The candidate left the interview.')
  }

  // Read by the room's "leave?" guard. A function, not state: onFinish navigates to the
  // report in the same moment the interview finishes, before React re-renders.
  const isUnderway = () => underway.current

  return { room, level, questionCount: questions.length, start, finishAnswer, repeatQuestion, retry, isUnderway }
}
