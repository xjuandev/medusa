// The study resources the report can recommend. The model only picks ids from
// this list and says why; the code adds the title and the link. So a report
// can never point to a page that does not exist.
//
// Every link answered 200 on 2026-12-12. Spanish first when a good one exists.

export type Resource = {
  id: string
  title: string // shown in the report, in Spanish
  url: string
  language: 'es' | 'en'
  about: string // for the model: what it teaches, in English
}

export const RESOURCES: readonly Resource[] = [
  // Interviewing
  {
    id: 'behavioral-answers',
    title: 'Tech Interview Handbook: preguntas de comportamiento',
    url: 'https://www.techinterviewhandbook.org/behavioral-interview/',
    language: 'en',
    about: 'Answering behavioral questions with concrete stories (the STAR structure), with example questions.',
  },
  {
    id: 'self-introduction',
    title: 'Tech Interview Handbook: cómo presentarte',
    url: 'https://www.techinterviewhandbook.org/self-introduction/',
    language: 'en',
    about: 'A short, focused answer to "tell me about yourself".',
  },
  {
    id: 'questions-to-ask',
    title: 'Tech Interview Handbook: preguntas para el entrevistador',
    url: 'https://www.techinterviewhandbook.org/final-questions/',
    language: 'en',
    about: 'Good questions to ask at the end of an interview.',
  },
  {
    id: 'learning-english',
    title: 'BBC Learning English',
    url: 'https://www.bbc.co.uk/learningenglish',
    language: 'en',
    about: 'Free daily English practice: listening, vocabulary and pronunciation.',
  },
  // Architecture and the cloud
  {
    id: 'system-design',
    title: 'System Design Primer',
    url: 'https://github.com/donnemartin/system-design-primer',
    language: 'en',
    about: 'Designing scalable systems: caching, queues, databases, load balancing and their trade-offs.',
  },
  {
    id: 'aws-well-architected',
    title: 'AWS Well-Architected Framework',
    url: 'https://docs.aws.amazon.com/wellarchitected/latest/framework/welcome.html',
    language: 'en',
    about: 'How AWS judges an architecture: reliability, security, cost, performance and operations.',
  },
  {
    id: 'aws-lambda',
    title: 'AWS Lambda: buenas prácticas',
    url: 'https://docs.aws.amazon.com/lambda/latest/dg/best-practices.html',
    language: 'en',
    about: 'Serverless functions on AWS: cold starts, timeouts, concurrency, retries.',
  },
  {
    id: 'aws-dynamodb',
    title: 'Amazon DynamoDB: buenas prácticas',
    url: 'https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/best-practices.html',
    language: 'en',
    about: 'NoSQL data modeling on DynamoDB: keys, access patterns, indexes.',
  },
  {
    id: 'microservices',
    title: 'Martin Fowler: Microservices',
    url: 'https://martinfowler.com/articles/microservices.html',
    language: 'en',
    about: 'What microservices are, when they help and what they cost compared with a monolith.',
  },
  {
    id: 'twelve-factor',
    title: 'The Twelve-Factor App (en español)',
    url: 'https://12factor.net/es/',
    language: 'es',
    about: 'Building deployable services: configuration, dependencies, logs, stateless processes.',
  },
  {
    id: 'docker',
    title: 'Docker: primeros pasos',
    url: 'https://docs.docker.com/get-started/',
    language: 'en',
    about: 'Containers: images, Dockerfiles and running services locally.',
  },
  {
    id: 'kubernetes',
    title: 'Documentación de Kubernetes (en español)',
    url: 'https://kubernetes.io/es/docs/home/',
    language: 'es',
    about: 'Running containers in production with Kubernetes.',
  },
  // Code quality
  {
    id: 'testing',
    title: 'Martin Fowler: The Practical Test Pyramid',
    url: 'https://martinfowler.com/articles/practical-test-pyramid.html',
    language: 'en',
    about: 'Unit, integration and end-to-end tests, and how many of each to write.',
  },
  {
    id: 'refactoring',
    title: 'Refactoring.Guru: refactorización (en español)',
    url: 'https://refactoring.guru/es/refactoring',
    language: 'es',
    about: 'Code smells and how to clean up code step by step.',
  },
  {
    id: 'design-patterns',
    title: 'Refactoring.Guru: patrones de diseño (en español)',
    url: 'https://refactoring.guru/es/design-patterns',
    language: 'es',
    about: 'Classic design patterns explained with examples.',
  },
  {
    id: 'security',
    title: 'OWASP Top 10',
    url: 'https://owasp.org/www-project-top-ten/',
    language: 'en',
    about: 'The most common web security risks: injection, broken auth, access control.',
  },
  {
    id: 'git',
    title: 'Pro Git (en español)',
    url: 'https://git-scm.com/book/es/v2',
    language: 'es',
    about: 'Git in depth: branching, merging, rebasing and team workflows.',
  },
  // Languages and the web
  {
    id: 'sql-indexes',
    title: 'Use The Index, Luke (en español)',
    url: 'https://use-the-index-luke.com/es',
    language: 'es',
    about: 'SQL performance: indexes and how queries use them.',
  },
  {
    id: 'typescript',
    title: 'TypeScript Handbook',
    url: 'https://www.typescriptlang.org/docs/handbook/intro.html',
    language: 'en',
    about: 'TypeScript types, generics and narrowing.',
  },
  {
    id: 'react',
    title: 'React: aprende React',
    url: 'https://react.dev/learn',
    language: 'en',
    about: 'React components, state, effects and thinking in React.',
  },
  {
    id: 'web-performance',
    title: 'web.dev: rendimiento web',
    url: 'https://web.dev/learn/performance',
    language: 'en',
    about: 'Making web pages load and respond fast: Core Web Vitals, images, JavaScript.',
  },
  {
    id: 'accessibility',
    title: 'web.dev: accesibilidad',
    url: 'https://web.dev/learn/accessibility',
    language: 'en',
    about: 'Building web pages everyone can use: semantics, keyboard, screen readers.',
  },
  {
    id: 'mdn',
    title: 'MDN: aprende desarrollo web (en español)',
    url: 'https://developer.mozilla.org/es/docs/Learn',
    language: 'es',
    about: 'Web fundamentals: HTML, CSS, JavaScript and how the web works.',
  },
  {
    id: 'python',
    title: 'Tutorial oficial de Python (en español)',
    url: 'https://docs.python.org/es/3/tutorial/',
    language: 'es',
    about: 'Python from the basics to modules, errors and classes.',
  },
  {
    id: 'roadmap-backend',
    title: 'roadmap.sh: ruta de backend',
    url: 'https://roadmap.sh/backend',
    language: 'en',
    about: 'What a backend developer is expected to know, as a map to plan study.',
  },
  {
    id: 'roadmap-frontend',
    title: 'roadmap.sh: ruta de frontend',
    url: 'https://roadmap.sh/frontend',
    language: 'en',
    about: 'What a frontend developer is expected to know, as a map to plan study.',
  },
  {
    id: 'freecodecamp',
    title: 'freeCodeCamp en español',
    url: 'https://www.freecodecamp.org/espanol/',
    language: 'es',
    about: 'Free courses and articles in Spanish on programming and the web.',
  },
]

export function findResource(id: string) {
  return RESOURCES.find((resource) => resource.id === id)
}
