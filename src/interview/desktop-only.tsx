import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import { Button, buttonClass } from '#/ui/button.tsx'
import { Card } from '#/ui/layout.tsx'

// Shown instead of /prepare and /interview on a phone or a tablet. Whisper runs inside
// the device; a phone lacks the memory and speed for a whole interview and got stuck in
// "Medusa está pensando…". Better to say so before anything starts (and before a
// ~250 MB download) than to leave the candidate waiting halfway through.
export function DesktopOnly() {
  const [copied, setCopied] = useState(false)
  const address = typeof window === 'undefined' ? '' : window.location.origin

  async function copy() {
    try {
      await navigator.clipboard.writeText(address)
      setCopied(true)
    } catch {
      setCopied(false)
    }
  }

  return (
    <Card className="mx-auto max-w-xl space-y-4">
      <h1 className="text-2xl font-bold tracking-tight">Por ahora, Medusa funciona en computadora</h1>
      <p className="leading-relaxed text-ink/80">
        Medusa pasa tu voz a texto dentro de tu equipo, sin subirla a internet. Los celulares y tablets todavía no tienen
        la memoria ni la potencia para hacerlo durante una entrevista completa: se quedaría trabada.
      </p>
      <p className="leading-relaxed text-ink/80">
        Ábrela en una computadora con Chrome o Edge:{' '}
        <span className="font-semibold break-all text-brand">{address.replace(/^https?:\/\//, '')}</span>
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={() => void copy()}>{copied ? 'Enlace copiado' : 'Copiar el enlace'}</Button>
        <Link to="/" className={buttonClass('secondary')}>
          Ver cómo funciona
        </Link>
      </div>
    </Card>
  )
}
