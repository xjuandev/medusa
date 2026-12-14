// What the interview needs from the browser, checked on /prepare so a candidate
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

// A phone or a tablet: Whisper runs much slower there than on a computer, and the
// ~250 MB download may go over mobile data. Chrome says so directly (userAgentData);
// Safari and Firefox only through the user agent. An iPad asks for the desktop site,
// so it looks like a Mac, except that a Mac has no touch screen.
type DeviceScope = {
  navigator?: { userAgent?: string; maxTouchPoints?: number; userAgentData?: { mobile?: boolean } }
}

export function isMobileDevice(scope: DeviceScope = globalThis as DeviceScope): boolean {
  const nav = scope.navigator
  if (!nav) return false
  if (nav.userAgentData?.mobile) return true
  const agent = nav.userAgent ?? ''
  if (/Android|iPhone|iPad|iPod|Mobile/i.test(agent)) return true
  return /Macintosh/.test(agent) && (nav.maxTouchPoints ?? 0) > 1
}
