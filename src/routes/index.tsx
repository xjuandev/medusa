import { Link, createFileRoute } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { TalkingFace } from '#/brand/talking-face.tsx'
import { HowItWorks } from '#/landing/how-it-works.tsx'
import { EXAMPLE, Said, TryThis } from '#/landing/panels.tsx'
import { buttonClass } from '#/ui/button.tsx'

export const Route = createFileRoute('/')({ component: Landing })

// The landing: what Medusa does, how, what to expect and for whom, then into
// practice (/prepare). Dark, like the interview stage; the app itself is light.
function Landing() {
  return (
    <main className="-mt-16 bg-ink pt-16 text-white">
      <Hero />

      <Band id="como-funciona" eyebrow="Cómo funciona" title="Una respuesta, de principio a fin.">
        <HowItWorks />
      </Band>

      <Band eyebrow="Lo que puedes esperar" title="Práctica que se parece a la real." tinted>
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <Expectation title="Preguntas para ese puesto">
            Salen de tu CV y de la oferta, no de una lista genérica. Incluyen lo que el puesto pide y tu CV no muestra.
          </Expectation>
          <Expectation title="Tu voz se queda contigo">
            La transcripción corre en tu navegador. Al servidor solo llega el texto de tus respuestas, para repreguntar
            y escribir el informe.
          </Expectation>
          <Expectation title="Consejos sin inventos">
            "Prueba decirlo así" parte de lo que dijiste. Si te faltó una historia, Medusa no la inventa: te marca entre
            corchetes qué contar.
          </Expectation>
          <Expectation title="Sin cuenta para practicar">
            Practicas sin registrarte. La cuenta solo sirve para guardar informes, y se borran solos a los 30 días.
          </Expectation>
        </div>
      </Band>

      <Band id="para-quien" eyebrow="Para quién" title="Lo que sabes, dicho en inglés.">
        <div className="grid gap-6 md:grid-cols-2">
          <Audience
            label="Si te cuesta hablar"
            title="Sabes la respuesta, pero no te sale en inglés."
            points={['Repite las mismas preguntas', 'Lee la pregunta si no la entendiste']}
          >
            Ensaya en voz alta, con las preguntas de tu puesto y sin nadie mirando. Repite la entrevista hasta que las
            respuestas te salgan solas.
          </Audience>
          <Audience
            label="Si ya estás entrevistando"
            title="Descubre dónde se cae tu respuesta."
            points={['Qué esperaba el entrevistador', 'Qué estudiar después']}
          >
            Cada pregunta trae lo que el entrevistador esperaba oír y lo que cubriste. El informe te dice qué reforzar y
            con qué recursos.
          </Audience>
        </div>
      </Band>

      <section className="px-6 pb-24">
        <div className="mx-auto flex max-w-6xl flex-col gap-8 rounded-3xl bg-white/[0.06] p-8 shadow-2xl shadow-black/40 sm:p-12 lg:flex-row lg:items-center">
          <TalkingFace mode="idle" className="w-24 shrink-0" />
          <div className="flex-1 space-y-3">
            <h2 className="text-3xl font-bold tracking-tight text-balance sm:text-4xl">
              Tu próxima entrevista ya tiene preguntas. Ensáyalas hoy.
            </h2>
            <p className="max-w-xl text-sm leading-relaxed text-white/50">
              La primera vez, tu navegador descarga el oído de Medusa (unos 300 MB) para transcribir tu voz sin subirla.
              Solo pasa una vez. Funciona en Chrome, Edge o Firefox, en una computadora.
            </p>
          </div>
          <Link to="/prepare" className={`${buttonClass('primary', 'lg')} shrink-0`}>
            Practicar ahora →
          </Link>
        </div>
      </section>

      <Footer />
    </main>
  )
}

function Hero() {
  return (
    <section className="px-6 pt-16 pb-24 sm:pt-24">
      <div className="mx-auto grid max-w-6xl items-center gap-14 lg:grid-cols-[1.1fr_1fr]">
        <div className="space-y-7">
          <Eyebrow>Menos nervios. Más práctica.</Eyebrow>
          <h1 className="text-5xl font-bold tracking-tight text-balance sm:text-6xl">
            Tu próxima entrevista en inglés, <span className="text-indigo-300">ensayada.</span>
          </h1>
          <p className="max-w-xl text-lg leading-relaxed text-pretty text-white/60">
            Pegas tu CV y la oferta. Medusa te entrevista en voz alta, en inglés, con preguntas para ese puesto. Al
            final te dice en español qué hiciste bien, qué mejorar y cómo decirlo mejor.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link to="/prepare" className={buttonClass('primary', 'lg')}>
              Practicar ahora
            </Link>
            <a href="#como-funciona" className={buttonClass('outline-inverse', 'lg')}>
              Ver cómo funciona ↓
            </a>
          </div>
          <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-white/50">
            <li>✓ Sin cuenta</li>
            <li>✓ Tu voz no sale de tu equipo</li>
            <li>✓ Informe en español</li>
          </ul>
          <p className="text-xs text-white/40">
            En beta. Medusa es una IA y puede equivocarse: úsala para practicar, no como una evaluación definitiva.
          </p>
        </div>

        <HeroCard />
      </div>
    </section>
  )
}

// One answer and the tip it gets: the whole product in one card.
function HeroCard() {
  return (
    <div className="space-y-4 rounded-2xl bg-white/[0.06] p-5 shadow-2xl shadow-black/40">
      <div className="flex items-center gap-3">
        <TalkingFace mode="speaking" className="w-12" />
        <div>
          <p className="text-sm font-semibold">Medusa</p>
          <p className="text-xs text-white/50">Pregunta 2 de 5 · {EXAMPLE.topic}</p>
        </div>
      </div>
      <p className="leading-relaxed italic" lang="en">
        {EXAMPLE.question}
      </p>
      <Said who="Tú" text={EXAMPLE.answer} />
      <p className="text-center text-xs text-white/40">↓ Medusa te escucha y te lo explica en español</p>
      <TryThis />
      <p className="text-xs text-white/40">
        Si no contaste una historia, Medusa no la inventa: marca entre corchetes lo que te toca contar.
      </p>
    </div>
  )
}

function Band(props: { id?: string; eyebrow: string; title: string; tinted?: boolean; children: ReactNode }) {
  return (
    <section id={props.id} className={`scroll-mt-16 px-6 py-24 ${props.tinted ? 'bg-white/[0.03]' : ''}`}>
      <div className="mx-auto max-w-6xl space-y-12">
        <div className="space-y-4">
          <Eyebrow>{props.eyebrow}</Eyebrow>
          <h2 className="max-w-2xl text-4xl font-bold tracking-tight text-balance sm:text-5xl">{props.title}</h2>
        </div>
        {props.children}
      </div>
    </section>
  )
}

function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <p className="flex items-center gap-3 text-xs font-semibold tracking-widest text-white/50 uppercase">
      <span className="h-px w-8 bg-white/30" aria-hidden="true" />
      {children}
    </p>
  )
}

function Expectation({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="space-y-3">
      <span className="block h-1 w-8 rounded-full bg-brand-electric" aria-hidden="true" />
      <h3 className="font-semibold">{title}</h3>
      <p className="text-sm leading-relaxed text-white/55">{children}</p>
    </div>
  )
}

function Audience(props: { label: string; title: string; points: string[]; children: ReactNode }) {
  return (
    <div className="space-y-4 rounded-2xl bg-white/[0.06] p-8 shadow-2xl shadow-black/40">
      <p className="text-xs font-semibold tracking-widest text-indigo-300 uppercase">{props.label}</p>
      <h3 className="text-2xl font-bold tracking-tight">{props.title}</h3>
      <p className="leading-relaxed text-white/60">{props.children}</p>
      <ul className="flex flex-wrap gap-x-5 gap-y-2 pt-2 text-sm text-white/70">
        {props.points.map((point) => (
          <li key={point}>✓ {point}</li>
        ))}
      </ul>
    </div>
  )
}

function Footer() {
  return (
    <footer className="bg-black/20 px-6 py-10 text-sm text-white/50">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-3">
            <img src="/brand/mark-on-dark-160.png" alt="" width={32} height={32} />
            <span className="font-bold text-white">
              Medusa <span className="font-semibold text-indigo-300">Interviews</span>
            </span>
          </div>
          <p>
            Hecho con{' '}
            <span className="text-rose-400" role="img" aria-label="amor">
              ♥
            </span>{' '}
            desde Colombia
          </p>
          <a href="#" className="hover:text-white">
            Volver arriba ↑
          </a>
        </div>
        <div className="flex flex-col gap-2 text-xs md:flex-row md:justify-between">
          <p>© {new Date().getFullYear()} Medusa Interviews. Todos los derechos reservados.</p>
          <p>Medusa está en beta: la IA puede equivocarse en las preguntas, la transcripción y el informe.</p>
        </div>
      </div>
    </footer>
  )
}
