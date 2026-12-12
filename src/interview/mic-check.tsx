import { useEffect, useRef, useState } from 'react'
import { TalkingFace } from '#/brand/talking-face.tsx'
import { Button } from '#/ui/button.tsx'
import { Card, Notice } from '#/ui/layout.tsx'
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
    <Card className="space-y-4">
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-lg font-bold">Prueba tu micrófono</h2>
          <p className="text-sm text-muted">
            Lee esta frase en voz alta y mira qué entiende Medusa. Su boca se mueve con tu voz.
          </p>
        </div>
        <TalkingFace
          tone="light"
          mode={check.status === 'recording' ? 'listening' : check.status === 'transcribing' ? 'thinking' : 'idle'}
          dbfs={level}
          className="w-20 shrink-0"
        />
      </div>

      <blockquote lang="en" className="rounded-xl border-l-4 border-brand bg-brand/5 px-4 py-3 text-lg font-medium">
        {SENTENCE}
      </blockquote>

      {check.status === 'idle' && (
        <Button variant="secondary" onClick={record}>
          Probar el micrófono
        </Button>
      )}

      {check.status === 'recording' && (
        <div className="flex flex-wrap items-center gap-3">
          <Button onClick={() => void finish()}>Listo</Button>
          <span className="text-sm text-muted">Lee la frase y pulsa "Listo" al terminar.</span>
        </div>
      )}

      {check.status === 'transcribing' && (
        <p className="animate-pulse text-sm text-muted">
          Medusa está escuchando lo que dijiste…
          {whisper.status === 'downloading' &&
            ` Primero termina de descargar su oído: ${mb(whisper.loadedBytes)} de ${mb(whisper.totalBytes)} MB.`}
        </p>
      )}

      {check.status === 'done' && (
        <>
          <Verdict verdict={check.verdict} text={check.text} />
          <Button variant="secondary" onClick={record}>
            Probar de nuevo
          </Button>
        </>
      )}

      {check.status === 'failed' && (
        <>
          <Notice tone="error">
            {check.denied
              ? 'El navegador no nos dejó usar el micrófono. Permítelo (el ícono junto a la dirección de la página) y prueba de nuevo.'
              : 'No pudimos hacer la prueba. Revisa tu conexión y prueba de nuevo.'}
          </Notice>
          <Button variant="secondary" onClick={record}>
            Probar de nuevo
          </Button>
        </>
      )}
    </Card>
  )
}

function Verdict({ verdict, text }: { verdict: MicVerdict; text: string }) {
  // With no voice, Whisper tends to invent a short phrase ("Thank you."): don't show it.
  if (verdict === 'silent') {
    return (
      <Notice tone="error">
        No nos llegó tu voz. Revisa que esté elegido el micrófono correcto y que no esté silenciado.
      </Notice>
    )
  }
  return (
    <Notice tone={!text ? 'error' : verdict === 'quiet' ? 'warning' : 'success'}>
      {text ? (
        <p>
          Medusa escuchó: <span className="font-medium italic">"{text}"</span>
        </p>
      ) : (
        <p>No entendimos ninguna palabra. Habla en inglés, cerca del micrófono.</p>
      )}
      {verdict === 'quiet' ? (
        <p>
          Tu voz llega baja y así Medusa se equivoca más. Acércate al micrófono o sube su volumen en la configuración
          del sistema.
        </p>
      ) : (
        text && (
          <p className="font-semibold">Te escuchamos bien. Si el texto se parece a lo que dijiste, estás listo.</p>
        )
      )}
    </Notice>
  )
}

function mb(bytes: number) {
  return Math.round(bytes / 1_000_000)
}
