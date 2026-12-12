// The microphone level as a bar: −60 dB (silence) is empty, 0 dB is full.
// Speech usually sits between −40 and −15 dB.
export function LevelMeter({ dbfs }: { dbfs: number }) {
  const percent = ((dbfs + 60) / 60) * 100
  return (
    <div className="h-3 w-48 overflow-hidden rounded border" aria-label="Volumen del micrófono">
      <div className="h-full bg-green-500 transition-[width] duration-75" style={{ width: `${percent}%` }} />
    </div>
  )
}
