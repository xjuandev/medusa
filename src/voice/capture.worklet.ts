// Runs on the browser's audio thread: copies the microphone's samples to the page
// as they arrive, in batches of 4096 (~85 ms at 48 kHz), so the answer can be
// transcribed while the candidate is still talking. MediaRecorder only hands over
// the audio at the end, which is why it is not used.

// The audio thread's globals, which TypeScript's DOM types do not include.
declare const AudioWorkletProcessor: { new (): { readonly port: MessagePort } }
declare function registerProcessor(name: string, processor: unknown): void

const BATCH = 4096

class Capture extends AudioWorkletProcessor {
  private batch = new Float32Array(BATCH)
  private filled = 0

  // Called with 128 samples at a time. Returning true keeps the processor alive.
  process(inputs: Float32Array[][]) {
    const samples = inputs[0]?.[0]
    if (!samples) return true
    for (const sample of samples) {
      this.batch[this.filled++] = sample
      if (this.filled === BATCH) {
        this.port.postMessage(this.batch)
        this.batch = new Float32Array(BATCH)
        this.filled = 0
      }
    }
    return true
  }
}

registerProcessor('capture', Capture)
