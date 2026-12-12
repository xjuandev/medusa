import face from './face.json'

// Medusa's face with a live mouth: the five voice bars of the logo, drawn on top of
// the mouthless mark (scripts/brand/make-assets.py makes both and face.json).
//
//   speaking   the bars dance on their own: Medusa is talking
//   listening  the bars follow the microphone: the candidate is talking
//   thinking   a slow wave
//   idle       the logo's own mouth, still

export type FaceMode = 'idle' | 'speaking' | 'listening' | 'thinking'

// How tall each bar can grow, relative to its height in the logo (middle bar tallest).
const REACH = [1.5, 1.4, 1.25, 1.4, 1.5]

export function TalkingFace(props: { mode: FaceMode; dbfs?: number; tone?: 'dark' | 'light'; className?: string }) {
  const { mode, dbfs = -60, tone = 'dark', className = '' } = props
  // −55 dB (silence) → 0, −15 dB (clear speech) → 1.
  const loudness = Math.min(1, Math.max(0, (dbfs + 55) / 40))

  return (
    <div className={`relative aspect-square ${className}`}>
      <img src={`/brand/face-on-${tone}.png`} alt="" className="absolute inset-0 h-full w-full" />
      <svg viewBox={`0 0 ${face.size} ${face.size}`} className="absolute inset-0 h-full w-full" aria-hidden="true">
        {face.bars.map((bar, index) => (
          <rect
            key={index}
            x={bar.x}
            y={bar.y}
            width={bar.width}
            height={bar.height}
            rx={bar.width / 2}
            className={`${tone === 'dark' ? 'fill-brand-electric' : 'fill-brand'} [transform-box:fill-box] [transform-origin:center] ${
              mode === 'speaking' ? 'animate-[speak_0.9s_ease-in-out_infinite]' : ''
            } ${mode === 'thinking' ? 'animate-[think_1.6s_ease-in-out_infinite]' : ''} ${
              mode === 'listening' ? 'transition-transform duration-100' : ''
            }`}
            style={{
              animationDelay: `${index * 0.12}s`,
              transform: mode === 'listening' ? `scaleY(${0.35 + loudness * REACH[index]})` : undefined,
            }}
          />
        ))}
      </svg>
    </div>
  )
}
