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
export function splitAtSilences(audio: Float32Array, minSeconds = 15, maxSeconds = 25, sampleRate = SAMPLE_RATE) {
  const pieces: Float32Array[] = []
  let rest = audio
  while (rest.length / sampleRate > maxSeconds) {
    const cut = findCut(rest, minSeconds, maxSeconds, sampleRate)
    pieces.push(rest.subarray(0, cut))
    rest = rest.subarray(cut)
  }
  pieces.push(rest)
  return pieces
}

// Where to cut: the quietest moment between minSeconds and maxSeconds from the start,
// as a sample index. The audio must be at least maxSeconds long.
export function findCut(audio: Float32Array, minSeconds: number, maxSeconds: number, sampleRate = SAMPLE_RATE) {
  const { frame, energy } = smoothedEnergy(audio, sampleRate)
  const from = minSeconds * 100
  const to = Math.min(maxSeconds * 100, energy.length)
  let cut = from
  for (let k = from; k < to; k++) if (energy[k] < energy[cut]) cut = k
  return cut * frame
}

// The first clear pause after minSeconds, as a sample index, or -1 if there is none yet.
// A pause is where the voice drops far below its usual level (about 15 dB);
// the cut goes at the quietest moment of that pause.
export function findPause(audio: Float32Array, minSeconds: number, sampleRate = SAMPLE_RATE) {
  const { frame, energy } = smoothedEnergy(audio, sampleRate)
  const speech = [...energy].sort((a, b) => a - b)[Math.floor(energy.length * 0.9)] ?? 0
  const quiet = speech * 0.03
  for (let k = minSeconds * 100; k < energy.length; k++) {
    if (energy[k] >= quiet) continue
    let cut = k
    while (cut + 1 < energy.length && energy[cut + 1] < energy[cut]) cut++
    return cut * frame
  }
  return -1
}

// Energy in 10 ms frames, averaged over 300 ms so a short gap between two words
// does not count as a pause.
function smoothedEnergy(audio: Float32Array, sampleRate: number) {
  const frame = Math.round(sampleRate / 100)
  const raw: number[] = []
  for (let start = 0; start + frame <= audio.length; start += frame) {
    let sum = 0
    for (let i = start; i < start + frame; i++) sum += audio[i] * audio[i]
    raw.push(sum)
  }
  const energy = raw.map((_, k) => {
    let sum = 0
    let count = 0
    for (let d = -15; d <= 15; d++) {
      if (raw[k + d] !== undefined) {
        sum += raw[k + d]
        count++
      }
    }
    return sum / count
  })
  return { frame, energy }
}
