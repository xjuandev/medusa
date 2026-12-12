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

// An answer is cut after 2 minutes 30 seconds, and the interview closes after 12 minutes.
export const MAX_ANSWER_MS = 150_000
export const MAX_INTERVIEW_MS = 12 * 60_000

// Below this many words, a follow-up rarely helps: the candidate likely does not know.
const SHORT_ANSWER_WORDS = 10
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
  const timeLeft = turn.elapsedMs < MAX_INTERVIEW_MS
  return {
    followUpAllowed: !turn.followUpUsed && !turn.isFollowUp && timeLeft,
    repeatAllowed: !turn.repeatUsed && !turn.isFollowUp && timeLeft,
  }
}

export function decide(turn: Turn, judgment: Judgment): Decision {
  const allowed = allowedActions(turn)
  const short = wordCount(turn.answer) < SHORT_ANSWER_WORDS

  if (judgment.action === 'repeat' && allowed.repeatAllowed) {
    return { next: 'repeat', say: judgment.say }
  }
  if (judgment.action === 'follow_up' && allowed.followUpAllowed && !short) {
    return { next: 'follow_up', say: judgment.say }
  }

  // Moving on. Keep the model's acknowledgment only when it chose "next" itself:
  // a follow-up or repeat it was not allowed to make would be a question.
  const say = judgment.action === 'next' ? judgment.say : short ? ENCOURAGE : ACKNOWLEDGE
  const nextIndex = turn.questionIndex + 1
  if (nextIndex >= turn.questionCount || turn.elapsedMs >= MAX_INTERVIEW_MS) {
    return { next: 'close', say }
  }
  return { next: 'question', index: nextIndex, say }
}

export function wordCount(text: string) {
  return text.split(/\s+/).filter(Boolean).length
}
