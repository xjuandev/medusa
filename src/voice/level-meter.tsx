// The microphone level as a bar: −60 dB (silence) is empty, 0 dB is full.
// Speech usually sits between −40 and −15 dB.
export function LevelMeter({ dbfs }: { dbfs: number }) {
  const percent = ((dbfs + 60) / 60) * 100
  return (
    <div className="flex items-center gap-2" aria-label="Volumen del micrófono">
      <div className="h-3 w-48 overflow-hidden rounded border">
        <div className="h-full bg-green-500 transition-[width] duration-75" style={{ width: `${percent}%` }} />
      </div>
      <span className="w-14 text-xs tabular-nums text-gray-500">{dbfs.toFixed(0)} dB</span>
    </div>
  )
}
