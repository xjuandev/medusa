import type { Plan } from '#/server/interviewer/plan.ts'

// The example behind "Usar el ejemplo": a frontend developer applying for a React role.
// The candidate and the company are fictional.
//
// The example always gets the same plan, written by hand (SAMPLE_PLAN): the same
// 5 questions on every try, so attempts can be compared and the demo is the same
// for everyone. Change one letter of the CV or the offer and the AI writes the plan.

export const SAMPLE_CV = `Camila Torres — Frontend Developer
Guadalajara, México · English B2

EXPERIENCE
Frontend Developer, Mercado Local (marketplace, 25 people) — 2023 to today
- Builds the seller dashboard in React and TypeScript, with Tailwind CSS.
- Turns Figma designs into reusable components, together with the design team.
- Connects screens to REST APIs, with loading and error states.
- Fixed a checkout bug that charged some buyers twice: now there is a review checklist.

Web Developer, Estudio Pixel (agency) — 2021 to 2023
- Landing pages and small sites with JavaScript, HTML and CSS.
- First React projects: forms and simple dashboards.

EDUCATION
Software Development, Universidad de Guadalajara — 2021

SKILLS
React, TypeScript, JavaScript, HTML, CSS, Tailwind CSS, REST APIs, Git, Figma`

export const SAMPLE_OFFER = `Frontend Developer (React + TypeScript) — Edutek (empresa ficticia)
Remote, Latin America · Full time

Edutek builds online courses for developers in Latin America: a course player,
progress tracking and a catalog with thousands of lessons.

What you will do
- Build and improve the course player and the catalog in React and TypeScript.
- Keep the student's progress in sync across screens and devices.
- Make long lists and pages fast on modest laptops and phones.
- Work closely with design and product, in a team that speaks English.

What we look for
- 2+ years building interfaces with React and TypeScript.
- Experience with shared state (Context, Zustand or Redux).
- Performance work: profiling, memoization, virtualized lists.
- Tests with React Testing Library are a plus.
- Clear communication in English and good judgment about trade-offs.`

// The same shape the AI writes (PlanSchema), checked by samples.test.ts.
export const SAMPLE_PLAN: Plan = {
  strengths: [
    'Two years building React interfaces with TypeScript',
    'Works closely with designers, from Figma to reusable components',
    'Has connected screens to REST APIs with loading and error states',
  ],
  gaps: [
    'No shared state at scale shown (Context, Zustand or Redux)',
    'No performance work on long lists',
    'Little automated testing (React Testing Library)',
  ],
  questions: [
    {
      topic: 'Colaboración con diseño',
      kind: 'behavioral',
      source: 'experience',
      question:
        'Tell me about a time a designer changed the design late in a sprint. How did you handle it with them and with your team?',
      goal: 'Shows how the candidate handles late changes and works with design under time pressure.',
      rubric: [
        'Describes a concrete situation: the change, the deadline and who was involved',
        'Talks with the designer about impact and options instead of just accepting or refusing',
        'Keeps the team informed and adjusts scope or timeline',
        'Shares the result and what they would do again',
      ],
    },
    {
      topic: 'useEffect',
      kind: 'technical',
      source: 'experience',
      question:
        'Think of a component where you used useEffect. How did you decide what went inside it, and how did you avoid bugs with its dependencies?',
      goal: 'Reveals whether the candidate understands effects, dependencies and cleanup in real components.',
      rubric: [
        'Uses effects only to sync with something outside React, like fetching data or a subscription',
        'Lists every value the effect reads in its dependencies',
        'Cleans up timers, subscriptions or stale requests',
        'Mentions a concrete bug, such as an infinite loop or stale data, and how it was fixed',
      ],
    },
    {
      topic: 'Estado compartido',
      kind: 'technical',
      source: 'gap',
      question:
        "Our course player shares the student's progress across many screens. How would you decide where that state lives, and when would you use a library for it?",
      goal: 'Shows how the candidate reasons about shared state, the main gap against the offer.',
      rubric: [
        'Keeps state close to where it is used and lifts it only when needed',
        'Separates data from the server, like saved progress, from local screen state',
        'Explains when Context is enough and when a library like Zustand, Redux or React Query helps',
        'Mentions keeping progress in sync with the server, including errors',
      ],
    },
    {
      topic: 'Listas rápidas',
      kind: 'technical',
      source: 'gap',
      question:
        'A page lists two thousand lessons and scrolling feels slow. How would you find the cause, and what would you try first?',
      goal: 'Shows a measure-first approach to performance, which the offer asks for and the CV does not show.',
      rubric: [
        'Measures first, for example with the React Profiler or the browser performance tools',
        'Checks for items that render again when nothing changed',
        'Uses stable keys, and memo or useMemo where they help',
        'Proposes rendering only the visible rows (virtualization) or pagination',
      ],
    },
    {
      topic: 'Errores en producción',
      kind: 'behavioral',
      source: 'gap',
      question:
        'Tell me about a bug in something you built that reached real users. What happened, and what did you change afterwards?',
      goal: 'Shows ownership, and whether the candidate thinks of tests to prevent the next bug.',
      rubric: [
        'Explains the bug and its impact on users honestly',
        'Describes how they found the cause and fixed it',
        'Names a change to prevent it, such as a test, a review step or monitoring',
        'Takes ownership without blaming others',
      ],
    },
  ],
}

// True when the form still holds the example as "Usar el ejemplo" left it.
export function isSample(cv: string, offer: string) {
  return cv.trim() === SAMPLE_CV.trim() && offer.trim() === SAMPLE_OFFER.trim()
}
