// What the interview needs from the browser, checked on the home page so a candidate
// learns it before preparing an interview, not halfway through the first answer.
//
//   microphone     getUserMedia: hear the answers
//   AudioWorklet   capture the sound in small batches (capture.worklet.ts)
//   Web Worker     run Whisper without freezing the page
//   WebAssembly    the engine Whisper runs on
//   audio          play Medusa's voice (Polly's mp3)

type Scope = {
  navigator?: { mediaDevices?: { getUserMedia?: unknown } }
  AudioWorkletNode?: unknown
  Worker?: unknown
  WebAssembly?: unknown
  Audio?: unknown
}

export function missingFeatures(scope: Scope = globalThis as Scope): string[] {
  const missing: string[] = []
  if (typeof scope.navigator?.mediaDevices?.getUserMedia !== 'function') missing.push('micrófono')
  if (!scope.AudioWorkletNode) missing.push('captura de audio (AudioWorklet)')
  if (!scope.Worker) missing.push('Web Workers')
  if (!scope.WebAssembly) missing.push('WebAssembly')
  if (!scope.Audio) missing.push('reproducción de audio')
  return missing
}
