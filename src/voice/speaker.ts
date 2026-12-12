import { speak } from '#/server/speak.ts'

// Medusa's voice in the browser. Preparing and playing are separate on purpose:
// the next question can be prepared while the candidate is still answering.
//   const speech = await prepareSpeech(question)   // asks the server for the mp3
//   await speech.play()                            // resolves when Medusa stops talking
// play() can be called again to repeat the question.

export type Speech = {
  play(): Promise<void>
  stop(): void
}

export async function prepareSpeech(text: string): Promise<Speech> {
  const { mp3Base64 } = await speak({ data: { text } })
  const bytes = Uint8Array.from(atob(mp3Base64), (char) => char.charCodeAt(0))
  const audio = new Audio(URL.createObjectURL(new Blob([bytes], { type: 'audio/mpeg' })))
  let finish = () => {}

  return {
    play() {
      audio.currentTime = 0
      return new Promise<void>((resolve, reject) => {
        finish = resolve
        audio.onended = () => resolve()
        audio.onerror = () => reject(new Error('The browser could not play the audio.'))
        // Browsers only play sound after the user has clicked something on the page.
        audio.play().catch(reject)
      })
    },
    stop() {
      audio.pause()
      finish()
    },
  }
}
