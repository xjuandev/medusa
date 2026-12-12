import captureWorkletUrl from './capture.worklet.ts?worker&url'
import { SAMPLE_RATE, findCut, findPause } from './audio.ts'
import { sharedTranscriber } from './transcriber.ts'

// Listens to one answer and turns it into text, transcribing while the candidate talks:
//
//   🎙️ ██████|██████|██████|███  ──finish()──▶ only the last piece is left
//            ↓      ↓      ↓
//         Whisper works on each piece in the background, in order
//
//   const listening = await startListening({ onLevel })
//   const text = await listening.finish()   // or listening.cancel()
//
// If finish() fails (Whisper could not load, say), the audio is kept:
// calling finish() again retries only the pieces that are still missing.

export type Listening = {
  finish(): Promise<string>
  cancel(): void
}

export type ListeningOptions = {
  // Loudness in dBFS, about 12 times per second: 0 is the loudest, −60 is near silence.
  onLevel?: (dbfs: number) => void
  // Where the sound comes from. Defaults to the microphone; a test can pass a
  // stream that plays a sample file, to try it without speaking.
  stream?: MediaStream
}

// A piece goes to Whisper at the first pause after 8 s, or at the quietest moment
// once 15 s pile up without one. Sending pieces early keeps Whisper close behind the
// candidate. Pieces of 5 to 10 s did not shorten the wait in our test (docs/bitacora.md).
const PIECE_MIN_SECONDS = 8
const PIECE_MAX_SECONDS = 15
// Looking for a pause about twice a second is plenty.
const CHECK_EVERY_SECONDS = 0.5
// Shorter than this at the end is a click or a breath, not words.
const TAIL_MIN_SECONDS = 0.3

// `text` is the transcription in progress or done, so a piece is never transcribed twice.
type Piece = { audio: Promise<Float32Array>; text?: Promise<string> }

export async function startListening({ onLevel, stream }: ListeningOptions = {}): Promise<Listening> {
  const source = stream ?? (await openMicrophone())
  // The microphone's own rate (44.1 or 48 kHz): every browser accepts it, and each
  // piece is resampled to 16 kHz on its own.
  const context = new AudioContext()
  await context.audioWorklet.addModule(captureWorkletUrl)
  const capture = new AudioWorkletNode(context, 'capture')
  context.createMediaStreamSource(source).connect(capture)
  capture.connect(context.destination) // a node that reaches no output is not run; this one outputs silence
  const rate = context.sampleRate

  const pieces: Piece[] = []
  let pending: Float32Array[] = []
  let pendingLength = 0
  let lastCheck = 0
  let stopped = false

  capture.port.onmessage = (event: MessageEvent<Float32Array>) => {
    const samples = event.data
    onLevel?.(loudness(samples))
    pending.push(samples)
    pendingLength += samples.length
    if (pendingLength < PIECE_MIN_SECONDS * rate || pendingLength - lastCheck < CHECK_EVERY_SECONDS * rate) return
    lastCheck = pendingLength
    const audio = join(pending)
    let cut = findPause(audio, PIECE_MIN_SECONDS, rate)
    if (cut === -1 && pendingLength >= PIECE_MAX_SECONDS * rate) cut = findCut(audio, PIECE_MIN_SECONDS, PIECE_MAX_SECONDS, rate)
    if (cut === -1) return
    queue(audio.subarray(0, cut))
    pending = [audio.subarray(cut)]
    pendingLength = audio.length - cut
    lastCheck = 0
  }

  // Whisper starts on the piece right away; the worker takes pieces one at a time.
  function queue(audio: Float32Array) {
    const piece: Piece = { audio: resample(audio, rate) }
    pieces.push(piece)
    void transcribe(piece).catch(() => {}) // a failure is retried by finish()
  }

  function transcribe(piece: Piece) {
    if (!piece.text) {
      const text = piece.audio.then((audio) => sharedTranscriber().transcribe(audio))
      // A failed transcription is forgotten, so the next finish() tries that piece again.
      text.catch(() => (piece.text = undefined))
      piece.text = text
    }
    return piece.text
  }

  function stop() {
    if (stopped) return
    stopped = true
    capture.port.onmessage = null
    capture.disconnect()
    void context.close()
    // Turn the microphone off (the browser's red dot goes away), unless the caller owns the stream.
    if (!stream) source.getTracks().forEach((track) => track.stop())
  }

  return {
    async finish() {
      if (!stopped) {
        stop()
        if (pendingLength >= TAIL_MIN_SECONDS * rate) queue(join(pending))
        pending = []
        pendingLength = 0
      }
      const texts: string[] = []
      for (const piece of pieces) texts.push(await transcribe(piece))
      return texts.join(' ').trim()
    },
    cancel: stop,
  }
}

function openMicrophone() {
  // Echo cancellation keeps Medusa's own voice out of the answer;
  // auto gain helps with the quiet recordings we saw in the accent test.
  return navigator.mediaDevices.getUserMedia({
    audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
  })
}

// From the microphone's rate to the 16 kHz Whisper expects. The browser's own
// resampler (an OfflineAudioContext) filters properly, so no aliasing sneaks in.
async function resample(audio: Float32Array, fromRate: number): Promise<Float32Array> {
  if (fromRate === SAMPLE_RATE) return audio
  const offline = new OfflineAudioContext(1, Math.ceil((audio.length * SAMPLE_RATE) / fromRate), SAMPLE_RATE)
  const buffer = offline.createBuffer(1, audio.length, fromRate)
  buffer.copyToChannel(new Float32Array(audio), 0)
  const player = offline.createBufferSource()
  player.buffer = buffer
  player.connect(offline.destination)
  player.start()
  return (await offline.startRendering()).getChannelData(0)
}

function join(chunks: Float32Array[]) {
  const all = new Float32Array(chunks.reduce((total, chunk) => total + chunk.length, 0))
  let offset = 0
  for (const chunk of chunks) {
    all.set(chunk, offset)
    offset += chunk.length
  }
  return all
}

function loudness(samples: Float32Array) {
  let sum = 0
  for (const sample of samples) sum += sample * sample
  const rms = Math.sqrt(sum / samples.length)
  return rms > 0 ? Math.max(-60, 20 * Math.log10(rms)) : -60
}
