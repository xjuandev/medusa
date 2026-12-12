// Audio helpers for speech to text. Pure functions, no browser APIs,
// so they run the same in the worker and in tests.
// Both come from the accent test (docs/bitacora.md § 7).

export const SAMPLE_RATE = 16_000 // what Whisper expects: mono, 16 kHz

// Recordings came in quiet (−39 dB on average). Raising the peak to 0.95
// cut the word error rate by 3 to 4 points.
export function normalizeVolume(audio: Float32Array): Float32Array {
  let peak = 0
  for (const sample of audio) peak = Math.max(peak, Math.abs(sample))
  if (peak === 0) return audio
  const gain = 0.95 / peak
  return audio.map((sample) => sample * gain)
}

// With a minute of audio at once, every model skipped sentences. So we cut the
// answer into pieces of 15 to 25 seconds, at the quietest moment of each window.
export function splitAtSilences(audio: Float32Array, minSeconds = 15, maxSeconds = 25): Float32Array[] {
  const frame = SAMPLE_RATE / 100 // 10 ms
  const energy: number[] = []
  for (let start = 0; start + frame <= audio.length; start += frame) {
    let sum = 0
    for (let i = start; i < start + frame; i++) sum += audio[i] * audio[i]
    energy.push(sum)
  }
  // Average over 300 ms, so a short pause between two words does not count as silence.
  const smoothed = energy.map((_, k) => {
    let sum = 0
    let count = 0
    for (let d = -15; d <= 15; d++) {
      if (energy[k + d] !== undefined) {
        sum += energy[k + d]
        count++
      }
    }
    return sum / count
  })

  const pieces: Float32Array[] = []
  let start = 0
  while ((audio.length - start) / SAMPLE_RATE > maxSeconds) {
    const from = Math.floor(start / frame) + minSeconds * 100
    const to = Math.floor(start / frame) + maxSeconds * 100
    let cut = from
    for (let k = from; k < to; k++) if (smoothed[k] < smoothed[cut]) cut = k
    pieces.push(audio.subarray(start, cut * frame))
    start = cut * frame
  }
  pieces.push(audio.subarray(start))
  return pieces
}
