import { useEffect, useRef, useState } from 'react'
import { LevelMeter } from '#/voice/level-meter.tsx'
import { startListening } from '#/voice/listener.ts'
import type { Listening } from '#/voice/listener.ts'
import { judgeLevels } from '#/voice/mic-check.ts'
import type { MicVerdict } from '#/voice/mic-check.ts'
import type { WhisperDownload } from './use-whisper-download.ts'

// The microphone test before the interview: the candidate reads one sentence, sees
// the level while speaking, and then reads what Medusa understood.
//
//   idle ──▶ recording (≤ 10 s) ──"Listo"──▶ transcribing ──▶ done (verdict + text)
//                 └─ no permission / error ──▶ failed
//
// It uses the same listener and the same Whisper as the interview, so what works
// here works there. It also asks for the microphone permission before the
// interview starts, not in the middle of the first question.

const MAX_RECORDING_MS = 10_000
// Fixed and without a name: everyone reads the same words, so comparing them with
// what Medusa understood is easy (Whisper often misspells Latin American names).
const SENTENCE = "Hello, I'm ready for my interview today, and I'm excited to talk about my experience."

type Check =
  | { status: 'idle' }
  | { status: 'recording' }
  | { status: 'transcribing' }
  | { status: 'done'; verdict: MicVerdict; text: string }
  | { status: 'failed'; denied: boolean }

export function MicCheck({ whisper }: { whisper: WhisperDownload }) {
  const [check, setCheck] = useState<Check>({ status: 'idle' })
  const [level, setLevel] = useState(-60)
  const listening = useRef<Listening | null>(null)
  const levels = useRef<number[]>([])
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  // Leaving the page mid-test turns the microphone off.
  useEffect(() => () => stopEverything(), [])

  function stopEverything() {
    clearTimeout(timer.current)
    listening.current?.cancel()
    listening.current = null
  }

  async function record() {
    levels.current = []
    setCheck({ status: 'recording' })
    try {
      listening.current = await startListening({
        onLevel: (dbfs) => {
          levels.current.push(dbfs)
          setLevel(dbfs)
        },
      })
      timer.current = setTimeout(() => void finish(), MAX_RECORDING_MS)
    } catch (error) {
      console.error('The microphone test could not start', error)
      setCheck({ status: 'failed', denied: error instanceof DOMException && error.name === 'NotAllowedError' })
    }
  }

  async function finish() {
    const current = listening.current
    if (!current) return
    clearTimeout(timer.current)
    listening.current = null
    setLevel(-60)
    const verdict = judgeLevels(levels.current)
    // No voice reached us: say so at once instead of waiting seconds for Whisper.
    if (verdict === 'silent') {
      current.cancel()
      return setCheck({ status: 'done', verdict, text: '' })
    }
    setCheck({ status: 'transcribing' })
    try {
      const text = await current.finish()
      setCheck({ status: 'done', verdict, text })
    } catch (error) {
      console.error('The microphone test could not transcribe', error)
      setCheck({ status: 'failed', denied: false })
    }
  }

  return (
    <div className="space-y-3 rounded border p-4">
      <h3 className="font-medium">Prueba tu micrófono</h3>

      {check.status === 'idle' && (
        <>
          <p className="text-sm text-gray-600">
            Vas a leer en voz alta esta frase en inglés y verás qué entiende Medusa. Así sabes que te escucha bien antes
            de empezar.
          </p>
          <Sentence />
          <button className="rounded border px-4 py-2" onClick={record}>
            Probar el micrófono
          </button>
        </>
      )}

      {check.status === 'recording' && (
        <>
          <p className="text-sm text-gray-600">Lee en voz alta y pulsa "Listo" al terminar:</p>
          <Sentence />
          <LevelMeter dbfs={level} />
          <button className="rounded bg-black px-4 py-2 text-white" onClick={() => void finish()}>
            Listo
          </button>
        </>
      )}

      {check.status === 'transcribing' && (
        <p className="text-gray-600">
          Medusa está escuchando lo que dijiste…
          {whisper.status === 'downloading' && (
            <span className="text-gray-500">
              {' '}
              (primero termina de descargar su oído: {mb(whisper.loadedBytes)} de {mb(whisper.totalBytes)} MB)
            </span>
          )}
        </p>
      )}

      {check.status === 'done' && (
        <>
          <Verdict verdict={check.verdict} text={check.text} />
          <button className="rounded border px-4 py-2" onClick={record}>
            Probar de nuevo
          </button>
        </>
      )}

      {check.status === 'failed' && (
        <>
          <p className="text-red-700">
            {check.denied
              ? 'El navegador no nos dejó usar el micrófono. Permítelo (el ícono junto a la dirección de la página) y prueba de nuevo.'
              : 'No pudimos hacer la prueba. Revisa tu conexión y prueba de nuevo.'}
          </p>
          <button className="rounded border px-4 py-2" onClick={record}>
            Probar de nuevo
          </button>
        </>
      )}
    </div>
  )
}

function Sentence() {
  return (
    <blockquote lang="en" className="border-l-4 pl-3 text-lg">
      {SENTENCE}
    </blockquote>
  )
}

function Verdict({ verdict, text }: { verdict: MicVerdict; text: string }) {
  // With no voice, Whisper tends to invent a short phrase ("Thank you."): don't show it.
  if (verdict === 'silent') {
    return (
      <p className="text-red-700">
        ❌ No nos llegó tu voz. Revisa que esté elegido el micrófono correcto y que no esté silenciado.
      </p>
    )
  }
  return (
    <div className="space-y-1">
      {text ? (
        <p>
          Medusa escuchó: <span className="italic">"{text}"</span>
        </p>
      ) : (
        <p className="text-red-700">No entendimos ninguna palabra. Habla en inglés, cerca del micrófono.</p>
      )}
      {verdict === 'quiet' ? (
        <p className="text-amber-700">
          ⚠️ Tu voz llega baja y así Medusa se equivoca más. Acércate al micrófono o sube su volumen en la configuración
          del sistema.
        </p>
      ) : (
        text && <p className="text-green-700">✅ Te escuchamos bien. Si el texto se parece a lo que dijiste, estás listo.</p>
      )}
    </div>
  )
}

function mb(bytes: number) {
  return Math.round(bytes / 1_000_000)
}
