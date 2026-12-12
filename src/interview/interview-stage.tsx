import { useState } from 'react'
import type { Plan } from '#/server/interviewer/index.ts'
import { LevelMeter } from '#/voice/level-meter.tsx'
import type { WhisperDownload } from './use-whisper-download.ts'
import { useVoiceInterview } from './use-voice-interview.ts'
import type { Turn } from './use-voice-interview.ts'

// Step 4: Medusa asks each question out loud and the answer turns into text.
// The follow-up questions and the report come in later steps.
export function InterviewStage({ plan, whisper }: { plan: Plan; whisper: WhisperDownload }) {
  const { state, turns, level, questionCount, start, finishAnswer, repeatQuestion, next, retry } =
    useVoiceInterview(plan)
  const [showText, setShowText] = useState(false)

  if (state.status === 'ready') {
    return (
      <section className="mt-8">
        <p className="text-gray-600">Medusa te hará {questionCount} preguntas en inglés. Responde en voz alta.</p>
        <button className="mt-3 rounded bg-black px-4 py-2 text-white" onClick={start}>
          Empezar entrevista
        </button>
      </section>
    )
  }

  if (state.status === 'failed') {
    return (
      <section className="mt-8 space-y-3">
        <p className="text-red-700">{state.message}</p>
        <button className="rounded bg-black px-4 py-2 text-white" onClick={retry}>
          Volver a intentar
        </button>
      </section>
    )
  }

  if (state.status === 'finished') {
    return (
      <section className="mt-8">
        <h2 className="text-xl font-bold">Entrevista terminada</h2>
        <Transcript turns={turns} />
      </section>
    )
  }

  const question = plan.questions[state.index]
  const isLast = state.index + 1 === questionCount

  return (
    <section className="mt-8 rounded border p-4">
      <p className="text-sm text-gray-500">
        Pregunta {state.index + 1} de {questionCount} · {question.topic}
      </p>

      {(state.status === 'asking' || state.status === 'answering') && (
        <div className="mt-2">
          {showText ? (
            <p className="italic">{question.question}</p>
          ) : (
            <button className="text-sm text-blue-700 underline" onClick={() => setShowText(true)}>
              Mostrar el texto de la pregunta
            </button>
          )}
        </div>
      )}

      {state.status === 'asking' && <p className="mt-4">🔊 Medusa está preguntando…</p>}

      {state.status === 'answering' && (
        <div className="mt-4 space-y-3">
          <div className="flex items-center gap-3">
            <span>🎙️ Te escucho…</span>
            <LevelMeter dbfs={level} />
          </div>
          <div className="flex gap-3">
            <button className="rounded bg-black px-4 py-2 text-white" onClick={finishAnswer}>
              Terminar respuesta
            </button>
            <button className="rounded border px-4 py-2" onClick={repeatQuestion}>
              Repetir la pregunta
            </button>
          </div>
        </div>
      )}

      {state.status === 'transcribing' && (
        <p className="mt-4">
          ✍️ Pasando tu respuesta a texto…
          {whisper.status === 'downloading' && (
            <span className="text-gray-500">
              {' '}
              (preparando el oído de Medusa: {mb(whisper.loadedBytes)} de {mb(whisper.totalBytes)} MB)
            </span>
          )}
        </p>
      )}

      {state.status === 'answered' && (
        <div className="mt-4 space-y-3">
          <p className="text-sm text-gray-500">Tu respuesta:</p>
          <p>{turns[turns.length - 1]?.answer || '(no se escuchó nada)'}</p>
          <button
            className="rounded bg-black px-4 py-2 text-white"
            onClick={() => {
              setShowText(false)
              next()
            }}
          >
            {isLast ? 'Terminar entrevista' : 'Siguiente pregunta'}
          </button>
        </div>
      )}
    </section>
  )
}

function Transcript({ turns }: { turns: Turn[] }) {
  return (
    <ol className="mt-4 space-y-4">
      {turns.map((turn, index) => (
        <li key={index}>
          <p className="font-medium">
            {index + 1}. {turn.question}
          </p>
          <p className="mt-1 text-gray-700">{turn.answer}</p>
        </li>
      ))}
    </ol>
  )
}

function mb(bytes: number) {
  return Math.round(bytes / 1_000_000)
}
