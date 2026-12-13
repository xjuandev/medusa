import assert from 'node:assert/strict'
import { test } from 'node:test'
import { findCut, findPause, isSilent, maxTokensFor, splitAtSilences } from './audio.ts'

// "Speech" (a 200 Hz tone) with a half-second pause at `pauseAt` seconds.
function speechWithPause(seconds: number, pauseAt: number, sampleRate: number) {
  const audio = new Float32Array(seconds * sampleRate)
  for (let i = 0; i < audio.length; i++) {
    const t = i / sampleRate
    const paused = t >= pauseAt && t < pauseAt + 0.5
    audio[i] = paused ? 0 : 0.5 * Math.sin(2 * Math.PI * 200 * t)
  }
  return audio
}

test('cuts in the pause, at 16 kHz and at the microphone rate of 48 kHz', () => {
  for (const sampleRate of [16_000, 48_000]) {
    const audio = speechWithPause(20, 11, sampleRate)
    const cutSeconds = findCut(audio, 8, 15, sampleRate) / sampleRate
    assert.ok(cutSeconds >= 11 && cutSeconds <= 11.5, `cut at ${cutSeconds} s at ${sampleRate} Hz`)
  }
})

test('a minute of audio becomes pieces of at most 25 s that add up to the whole', () => {
  const audio = speechWithPause(60, 20, 16_000)
  const pieces = splitAtSilences(audio)
  assert.ok(pieces.length >= 3)
  assert.ok(pieces.every((piece) => piece.length <= 25 * 16_000))
  assert.equal(
    pieces.reduce((total, piece) => total + piece.length, 0),
    audio.length,
  )
})

test('short audio stays in one piece', () => {
  const audio = speechWithPause(10, 5, 16_000)
  assert.equal(splitAtSilences(audio).length, 1)
})

test('finds the first pause after the minimum, not an earlier one', () => {
  const audio = speechWithPause(14, 3, 48_000)
  for (let i = 9.5 * 48_000; i < 10 * 48_000; i++) audio[i] = 0 // a second pause at 9.5 s
  const pauseSeconds = findPause(audio, 8, 48_000) / 48_000
  assert.ok(pauseSeconds >= 9.5 && pauseSeconds <= 10, `pause at ${pauseSeconds} s`)
})

test('no pause after the minimum yet: -1', () => {
  assert.equal(findPause(speechWithPause(12, 3, 16_000), 8), -1)
})

test('silence and faint room noise are silent; a voice, even a quiet one, is not', () => {
  const rate = 16_000
  const noise = (amplitude: number) =>
    Float32Array.from({ length: 3 * rate }, () => (Math.random() * 2 - 1) * amplitude)
  assert.equal(isSilent(new Float32Array(3 * rate)), true)
  assert.equal(isSilent(noise(0.002)), true) // about −57 dB
  assert.equal(isSilent(speechWithPause(3, 1, rate)), false) // −9 dB
  const quietVoice = speechWithPause(3, 1, rate).map((sample) => sample * 0.03) // about −40 dB
  assert.equal(isSilent(quietVoice), false)
})

test('a steady hiss is not a voice, even when loud', () => {
  const rate = 16_000
  const hiss = Float32Array.from({ length: 8 * rate }, () => (Math.random() * 2 - 1) * 0.03) // about −35 dB
  assert.equal(isSilent(hiss), true)
  // The same hiss with a voice on top, rising and falling with its syllables (4 a second): not silent.
  const syllables = (i: number) => Math.max(0, Math.sin((2 * Math.PI * 4 * i) / rate))
  const voice = (i: number) => 0.1 * syllables(i) * Math.sin((2 * Math.PI * 200 * i) / rate)
  assert.equal(isSilent(hiss.map((sample, i) => sample + voice(i))), false)
})

test('Whisper may write about twice the tokens fast speech needs, never more than 440', () => {
  assert.equal(maxTokensFor(10), 96)
  assert.equal(maxTokensFor(0.5), 20)
  assert.equal(maxTokensFor(120), 440)
})
