import { useEffect, useRef, useState } from 'react'
import { StepPanel } from './panels.tsx'

// "Cómo funciona": four steps on the left; on wide screens a panel on the right
// stays in place and changes to the step being read. On phones each step carries
// its own panel underneath.

const STEPS = [
  {
    title: 'Lee tu CV y la oferta',
    text: 'Pegas los dos textos. Medusa arma 5 preguntas para ese puesto: unas sobre lo que ya hiciste y otras sobre lo que la oferta pide y tu CV no muestra, que es justo lo que te van a preguntar.',
  },
  {
    title: 'Te entrevista en voz alta, en inglés',
    text: 'Medusa se presenta y hace cada pregunta con su voz. Tú respondes hablando, como en una llamada real. Si no la entendiste, puedes pedir que la repita o leerla en pantalla.',
  },
  {
    title: 'Te escucha en tu navegador',
    text: 'Tu voz se convierte en texto dentro de tu navegador; el audio nunca sale de tu equipo. Si tu respuesta se queda corta, Medusa repregunta, como haría un entrevistador.',
  },
  {
    title: 'Te da un informe en español',
    text: 'Qué hiciste bien, qué mejorar y, pregunta por pregunta, qué esperaba el entrevistador y cómo decirlo mejor en inglés. Puedes repetir las mismas preguntas o guardar el informe.',
  },
]

export function HowItWorks() {
  const [active, setActive] = useState(1)
  const steps = useRef<(HTMLLIElement | null)[]>([])

  // The step closest to the middle of the screen is the active one, checked on every
  // scroll (four measurements: cheap), so a jump from the last step to the first counts too.
  useEffect(() => {
    function update() {
      const middle = window.innerHeight / 2
      const distances = steps.current.map((step) => {
        if (!step) return Infinity
        const box = step.getBoundingClientRect()
        return Math.abs(box.top + box.height / 2 - middle)
      })
      setActive(distances.indexOf(Math.min(...distances)) + 1)
    }
    update()
    window.addEventListener('scroll', update, { passive: true })
    return () => window.removeEventListener('scroll', update)
  }, [])

  return (
    <div className="grid gap-12 lg:grid-cols-2 lg:gap-16">
      <ol>
        {STEPS.map((step, index) => {
          const number = index + 1
          return (
            <li
              key={step.title}
              ref={(element) => {
                steps.current[index] = element
              }}
              className={`flex flex-col justify-center gap-6 py-10 transition-opacity duration-300 lg:min-h-[70vh] ${
                active === number ? 'lg:opacity-100' : 'lg:opacity-30'
              }`}
            >
              <div className="space-y-3">
                <p className="font-mono text-sm text-indigo-300">0{number}</p>
                <h3 className="text-2xl font-bold tracking-tight sm:text-3xl">{step.title}</h3>
                <p className="max-w-md leading-relaxed text-pretty text-white/60">{step.text}</p>
              </div>
              <div className="lg:hidden">
                <StepPanel step={number} />
              </div>
            </li>
          )
        })}
      </ol>

      <div className="hidden lg:block">
        <div className="sticky top-[calc(50vh-13rem)]">
          <StepPanel step={active} />
        </div>
      </div>
    </div>
  )
}
