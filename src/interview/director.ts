import type { Judgment } from '#/server/interviewer/index.ts'

// The interview's rules, in code. The model only suggests what to do after an
// answer; the director has the last word, so the rules hold even when the model
// ignores its instructions. Pure functions: no React, no network, no audio.
//
//   warm-up ──▶ question 1 ──▶ … ──▶ question N ──▶ closing
//                  │  ▲
//                  ▼  │ at most 1 follow-up and 1 repeat per question
//               follow-up

export const INTRO =
  "Hi, I'm Medusa, and I'll be your interviewer today. I'll ask you a few questions about this role. " +
  'Take your time and answer as you would in a real interview. To start, tell me a little about yourself.'

export const AFTER_WARM_UP = "Thanks for sharing. Let's begin."

export const CLOSING =
  "That's all the questions I have. Thank you for your time today. Your report will be ready in a moment."

// Nothing reached Whisper (silence, a muted microphone): Medusa says so and asks the
// same thing again. The interview is linear: no question is skipped for lack of an answer.
export const UNHEARD = "Sorry, I couldn't hear you. Let me ask again."
const WARM_UP_AGAIN = 'Tell me a little about yourself.'

// Said the moment the candidate finishes, while the last piece of the answer is
// transcribed and judged, so the wait does not feel like silence. Taken in turn.
export const FILLERS = ['Okay.', 'Alright.', 'I see.', 'Got it.']

// An answer is cut after 2 minutes 30 seconds. After 12 minutes there are no more
// follow-ups or repeats, so the interview does not drag on, but every question is
// still asked: the candidate always gets all of them, and a report on all of them.
export const MAX_ANSWER_MS = 150_000
export const FOLLOW_UPS_UNTIL_MS = 12 * 60_000

// Below this many words, a follow-up rarely helps: the candidate likely does not know.
const SHORT_ANSWER_WORDS = 10
// A real request to repeat is short ("Sorry, could you repeat the question?"). The model
// also chose "repeat" for long off-topic answers, which would ask the same thing twice.
const REPEAT_REQUEST_MAX_WORDS = 15
const ENCOURAGE = "No worries, let's keep going."
const ACKNOWLEDGE = 'Thank you.'

export type Turn = {
  questionIndex: number
  questionCount: number
  followUpUsed: boolean
  repeatUsed: boolean
  isFollowUp: boolean // the answer being judged replies to the follow-up
  answer: string // the answer being judged
  elapsedMs: number // since the interview started
}

export type Decision =
  | { next: 'follow_up'; say: string } // Medusa asks `say` and listens again
  | { next: 'repeat'; say: string } // Medusa asks the question again, rephrased, and listens again
  | { next: 'question'; index: number; say: string } // Medusa says `say`, then asks question `index`
  | { next: 'close'; say: string } // Medusa says `say`, then the closing

// What the model may choose for this turn; sent along with the answer.
export function allowedActions(turn: Turn) {
  const timeLeft = turn.elapsedMs < FOLLOW_UPS_UNTIL_MS
  return {
    followUpAllowed: !turn.followUpUsed && !turn.isFollowUp && timeLeft,
    repeatAllowed: !turn.repeatUsed && !turn.isFollowUp && timeLeft,
  }
}

export function decide(turn: Turn, judgment: Judgment): Decision {
  const allowed = allowedActions(turn)
  const words = wordCount(turn.answer)
  const short = words < SHORT_ANSWER_WORDS

  if (judgment.action === 'repeat' && allowed.repeatAllowed && words <= REPEAT_REQUEST_MAX_WORDS) {
    return { next: 'repeat', say: judgment.say }
  }
  // A long answer that missed the point: the rephrased question becomes the follow-up.
  const asksAgain = judgment.action === 'follow_up' || judgment.action === 'repeat'
  if (asksAgain && allowed.followUpAllowed && !short) {
    return { next: 'follow_up', say: judgment.say }
  }

  // Moving on. Keep the model's acknowledgment only when it chose "next" itself:
  // a follow-up or repeat it was not allowed to make would be a question.
  const say = judgment.action === 'next' ? judgment.say : short ? ENCOURAGE : ACKNOWLEDGE
  const nextIndex = turn.questionIndex + 1
  if (nextIndex >= turn.questionCount) {
    return { next: 'close', say }
  }
  return { next: 'question', index: nextIndex, say }
}

// What Medusa says when nothing was heard: no model call, the same question again
// (the warm-up's long intro is cut down to its request). It does not use up the
// question's one repeat or follow-up.
export function askAgain(questionIndex: number, asked: string): string[] {
  return [UNHEARD, questionIndex === -1 ? WARM_UP_AGAIN : asked]
}

export function wordCount(text: string) {
  return text.split(/\s+/).filter(Boolean).length
}
