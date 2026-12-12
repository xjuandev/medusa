import { useEffect, useRef, useState } from 'react'
import type { Plan } from '#/server/interviewer/index.ts'
import { startRecording } from '#/voice/recorder.ts'
import type { Recording } from '#/voice/recorder.ts'
import { prepareSpeech } from '#/voice/speaker.ts'
import type { Speech } from '#/voice/speaker.ts'
import { sharedTranscriber } from '#/voice/transcriber.ts'

// A spoken interview over the plan's questions, one turn at a time:
//
//   asking ──▶ answering ──▶ transcribing ──▶ answered ──▶ asking (next) … ──▶ finished
//   Medusa      the mic        Whisper          the text
//   speaks      records        works            is shown
//
// The screen only calls start(), finishAnswer(), repeatQuestion() and next(),
// and paints `state`, `turns` and `level`.

export type Turn = { question: string; answer: string }

export type InterviewState =
  | { status: 'ready' }
  | { status: 'asking'; index: number }
  | { status: 'answering'; index: number }
  | { status: 'transcribing'; index: number }
  | { status: 'answered'; index: number }
  | { status: 'finished' }
  // retry() repeats the step that failed: asking the question again, or transcribing the kept answer.
  | { status: 'failed'; index: number; message: string }

export function useVoiceInterview(plan: Plan) {
  const [state, setState] = useState<InterviewState>({ status: 'ready' })
  const [turns, setTurns] = useState<Turn[]>([])
  const [level, setLevel] = useState(-60)
  const recording = useRef<Recording | null>(null)
  // The last recorded answer, kept until it is transcribed, so a retry does not lose it.
  const unsaved = useRef<Float32Array | null>(null)
  const speeches = useRef(new Map<number, Promise<Speech>>())
  const questions = plan.questions

  // Leaving the page mid-answer turns the microphone off.
  useEffect(() => () => recording.current?.cancel(), [])

  // Each question's audio is asked for once. A failed request is forgotten, so it can be retried.
  function speechFor(index: number) {
    let speech = speeches.current.get(index)
    if (!speech) {
      speech = prepareSpeech(questions[index].question)
      speech.catch(() => speeches.current.delete(index))
      speeches.current.set(index, speech)
    }
    return speech
  }

  async function ask(index: number) {
    try {
      setState({ status: 'asking', index })
      await (await speechFor(index)).play()
      // While the candidate answers, fetch the next question's audio so it plays without a wait.
      if (index + 1 < questions.length) speechFor(index + 1).catch(() => {})
      recording.current = await startRecording({ onLevel: setLevel })
      setState({ status: 'answering', index })
    } catch (error) {
      fail(index, error)
    }
  }

  async function finishAnswer() {
    const current = recording.current
    if (state.status !== 'answering' || !current) return
    const index = state.index
    recording.current = null
    setLevel(-60)
    setState({ status: 'transcribing', index })
    try {
      unsaved.current = await current.stop()
      await transcribe(index)
    } catch (error) {
      fail(index, error)
    }
  }

  async function transcribe(index: number) {
    const audio = unsaved.current
    if (!audio) return
    setState({ status: 'transcribing', index })
    try {
      const answer = await sharedTranscriber().transcribe(audio)
      unsaved.current = null
      setTurns((previous) => [...previous, { question: questions[index].question, answer }])
      setState({ status: 'answered', index })
    } catch (error) {
      fail(index, error)
    }
  }

  function retry() {
    if (state.status !== 'failed') return
    if (unsaved.current) void transcribe(state.index)
    else void ask(state.index)
  }

  // The candidate did not catch the question: drop what was recorded and ask again.
  function repeatQuestion() {
    if (state.status !== 'answering') return
    recording.current?.cancel()
    recording.current = null
    setLevel(-60)
    void ask(state.index)
  }

  function next() {
    if (state.status !== 'answered') return
    if (state.index + 1 < questions.length) void ask(state.index + 1)
    else setState({ status: 'finished' })
  }

  function fail(index: number, error: unknown) {
    console.error('The voice interview failed', error)
    recording.current?.cancel()
    recording.current = null
    setLevel(-60)
    const denied = error instanceof DOMException && error.name === 'NotAllowedError'
    setState({
      status: 'failed',
      index,
      message: denied
        ? 'Necesitamos el micrófono para escuchar tu respuesta. Permítelo en el navegador y vuelve a intentar.'
        : unsaved.current
          ? 'No pudimos pasar tu respuesta a texto. Tu respuesta sigue guardada: revisa tu conexión y vuelve a intentar.'
          : 'Algo falló con la voz de Medusa. Revisa tu conexión y vuelve a intentar.',
    })
  }

  return {
    state,
    turns,
    level,
    questionCount: questions.length,
    start: () => void ask(0),
    finishAnswer,
    repeatQuestion,
    next,
    retry,
  }
}
