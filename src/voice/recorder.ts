import { decodeAudio } from './transcriber.ts'

// Records the candidate's answer. Callers see one call and one object:
//   const recording = await startRecording({ onLevel })
//   const audio = await recording.stop()   // mono Float32Array at 16 kHz, ready for Whisper
// onLevel reports the loudness about 30 times per second, for the meter.

export type Recording = {
  stop(): Promise<Float32Array>
  cancel(): void
}

export type RecordingOptions = {
  // Loudness in dBFS: 0 is the loudest possible, −60 is near silence.
  onLevel?: (dbfs: number) => void
  // Where the sound comes from. Defaults to the microphone; /voice-lab passes a
  // stream that plays a sample file, to test without speaking.
  stream?: MediaStream
}

export async function startRecording({ onLevel, stream }: RecordingOptions = {}): Promise<Recording> {
  const source = stream ?? (await openMicrophone())
  const recorder = new MediaRecorder(source)
  const chunks: Blob[] = []
  recorder.ondataavailable = (event) => chunks.push(event.data)
  recorder.start()

  const stopMeter = onLevel ? startMeter(source, onLevel) : () => {}

  function release() {
    stopMeter()
    // Turn the microphone off (the browser's red dot goes away), unless the caller owns the stream.
    if (!stream) source.getTracks().forEach((track) => track.stop())
  }

  return {
    async stop() {
      const stopped = new Promise((resolve) => (recorder.onstop = resolve))
      recorder.stop()
      await stopped
      release()
      return decodeAudio(new Blob(chunks, { type: recorder.mimeType }))
    },
    cancel() {
      recorder.stop()
      release()
    },
  }
}

function openMicrophone() {
  // Echo cancellation keeps Medusa's own voice out of the recording;
  // auto gain helps with the quiet recordings we saw in the accent test.
  return navigator.mediaDevices.getUserMedia({
    audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
  })
}

function startMeter(stream: MediaStream, onLevel: (dbfs: number) => void) {
  const context = new AudioContext()
  const analyser = context.createAnalyser()
  analyser.fftSize = 2048
  context.createMediaStreamSource(stream).connect(analyser)
  const samples = new Float32Array(analyser.fftSize)

  const timer = setInterval(() => {
    analyser.getFloatTimeDomainData(samples)
    let sum = 0
    for (const sample of samples) sum += sample * sample
    const rms = Math.sqrt(sum / samples.length)
    onLevel(rms > 0 ? Math.max(-60, 20 * Math.log10(rms)) : -60)
  }, 33)

  return () => {
    clearInterval(timer)
    void context.close()
  }
}
