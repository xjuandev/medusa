import { useEffect, useState } from 'react'
import { Button } from '#/ui/button.tsx'
import { Notice } from '#/ui/layout.tsx'
import { isMobileDevice } from '#/voice/browser-support.ts'
import { DOWNLOAD_RETRIES } from './use-whisper-download.ts'
import type { WhisperDownload } from './use-whisper-download.ts'

// The buttons that lead into the interview ("Ir a la entrevista", "Empezar entrevista")
// wait for Whisper: without it Medusa could ask but not hear. These say why they wait.

// Next to the disabled button: how far the download is, and its retries.
// Only the first time; afterwards Whisper comes from the browser's cache in a moment.
export function WhisperGate({ whisper }: { whisper: WhisperDownload }) {
  const mobile = useIsMobile()
  if (whisper.status === 'ready' || whisper.status === 'failed') return null
  const loaded = whisper.status === 'downloading' ? whisper.loadedBytes : 0
  const total = whisper.status === 'downloading' ? whisper.totalBytes : 0
  const retry = whisper.status === 'downloading' ? whisper.retry : 0
  const percent = total ? Math.min(100, Math.round((loaded / total) * 100)) : 0
  return (
    <div id="whisper-gate" className="min-w-60 flex-1 space-y-2" role="status">
      <p className="text-sm text-muted">
        {retry > 0 && `La descarga se cortó: reintentando (${retry} de ${DOWNLOAD_RETRIES}). `}
        {total && loaded >= total
          ? // Downloaded; the model still takes a few seconds to start before it can listen.
            'Descarga lista: preparando el oído de Medusa, unos segundos más…'
          : `Se habilita cuando termine de descargarse el oído de Medusa, que pasa tu voz a texto${
              total ? `: ${mb(loaded)} de ${mb(total)} MB.` : '…'
            } Solo la primera vez.`}
        {mobile && ' Son unos 250 MB: mejor con Wi-Fi.'}
      </p>
      <div className="h-1.5 max-w-sm overflow-hidden rounded-full bg-ink/10" aria-hidden="true">
        <div
          className={`h-full rounded-full bg-brand transition-[width] ${total ? '' : 'w-1/4 animate-pulse'}`}
          style={total ? { width: `${percent}%` } : undefined}
        />
      </div>
    </div>
  )
}

// Whisper did not download even after the retries (no connection, a blocked site): say
// so and let the candidate try again, instead of failing later at the first answer.
export function DownloadFailed({ onRetry }: { onRetry: () => void }) {
  return (
    <Notice tone="error">
      <p>No pudimos descargar el oído de Medusa. Revisa tu conexión.</p>
      <Button variant="secondary" onClick={onRetry}>
        Volver a intentarlo
      </Button>
    </Notice>
  )
}

// Read after the first render: the server has no browser to ask.
export function useIsMobile() {
  const [mobile, setMobile] = useState(false)
  useEffect(() => setMobile(isMobileDevice()), [])
  return mobile
}

function mb(bytes: number) {
  return Math.round(bytes / 1_000_000)
}
