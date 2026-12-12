// Is the microphone loud enough? Judged from the levels the listener reports while
// the candidate reads a sentence (dBFS, about 12 per second).
//
// The 90th percentile is the level of the speech itself: pauses between words
// pull the average down, and one bump on the desk would fool the maximum.
//
//   speech level  < −50 dB   silent  nothing reached us: wrong microphone, or muted
//                 < −35 dB   quiet   it works, but Whisper makes more mistakes
//                 otherwise  ok
//
// In the accent test, recordings at about −39 dB on average made Whisper miss 3 to
// 4 points more words than the same recordings made louder (docs/bitacora.md).

export type MicVerdict = 'silent' | 'quiet' | 'ok'

export const SILENT_BELOW_DB = -50
export const QUIET_BELOW_DB = -35

export function judgeLevels(levels: number[]): MicVerdict {
  const speech = percentile(levels, 0.9)
  if (speech < SILENT_BELOW_DB) return 'silent'
  if (speech < QUIET_BELOW_DB) return 'quiet'
  return 'ok'
}

function percentile(values: number[], fraction: number) {
  if (values.length === 0) return -Infinity
  const sorted = [...values].sort((a, b) => a - b)
  return sorted[Math.min(sorted.length - 1, Math.floor(fraction * sorted.length))]
}
