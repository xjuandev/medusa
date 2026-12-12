// Step 6.1: the report for a realistic interview, printed piece by piece as it arrives.
// Run: npm run try:report   (needs .env, see .env.example)
//
// The answers are mixed on purpose: one strong, one vague, one "I don't know",
// and transcription errors ("London" for Lambda, "Dynamo TV" for DynamoDB)
// that the report must read through without mentioning them.
import { streamReport } from '#/server/interviewer/index.ts'
import type { InterviewResult, Question } from '#/server/interviewer/index.ts'

const q = (topic: string, kind: Question['kind'], source: Question['source'], question: string, goal: string, rubric: string[]): Question => ({
  topic,
  kind,
  source,
  question,
  goal,
  rubric,
})

const result: InterviewResult = {
  plan: {
    strengths: ['5 years building web apps with TypeScript and React', 'Serverless on AWS (Lambda, API Gateway, DynamoDB)', 'Payments platform used by 30,000 customers'],
    gaps: ['No experience leading a team', 'No production work with Kubernetes', 'Little evidence of automated testing'],
    questions: [],
  },
  warmUp:
    "I am a full-stack developer with five years of experience. Most of my work is with TypeScript, React and Node, and lately I deploy serverless services on AWS. I want to join an international team.",
  questions: [
    {
      question: q(
        'Comunicación',
        'behavioral',
        'experience',
        'Tell me about a time you had to explain a technical decision to someone who was not technical.',
        'Whether the candidate adapts technical explanations to a non-technical audience.',
        ['Gives a specific situation', 'Explains how they adapted the message', 'Shares the outcome'],
      ),
      exchanges: [
        {
          question: 'Tell me about a time you had to explain a technical decision to someone who was not technical.',
          answer:
            'Yes, in my current job the product manager wanted to add a new payment method very fast. I explained that we needed two more weeks because of the retries and the idempotency. I used an example of paying twice in a store, so she understood, and we moved the launch date. In the end there were no duplicated payments.',
        },
      ],
      covered: [0, 1, 2],
      missing: [],
    },
    {
      question: q(
        'Liderazgo',
        'behavioral',
        'gap',
        'Tell me about a time you helped a teammate grow or took the lead on something nobody owned.',
        'Whether the candidate shows ownership and leadership without a formal title.',
        ['Describes a concrete initiative', 'Explains how they involved others', 'Shares a measurable result'],
      ),
      exchanges: [
        {
          question: 'Tell me about a time you helped a teammate grow or took the lead on something nobody owned.',
          answer: 'I always help my teammates when they have problems. I think it is important to be a team player and share knowledge.',
        },
        {
          question: 'Can you give me one specific example of a time you did that?',
          answer: 'Hmm, sometimes I review the pull requests of the junior developers and I give them comments.',
        },
      ],
      covered: [],
      missing: [0, 1, 2],
    },
    {
      question: q(
        'Serverless',
        'technical',
        'experience',
        'When would you choose DynamoDB over a relational database for a serverless API on AWS Lambda?',
        'Whether the candidate understands the trade-offs between NoSQL and relational databases.',
        ['Designs around known access patterns', 'Mentions connection handling with Lambda', 'Names a case where a relational database is better'],
      ),
      exchanges: [
        {
          question: 'When would you choose DynamoDB over a relational database for a serverless API on AWS Lambda?',
          answer:
            "I'd pick Dynamo TV when I know the access patterns, like orders by customer, because I design the keys for those queries. And with London every function opens its own connection, so a SQL database can run out of connections. But for reports with many joins I would use Postgres.",
        },
      ],
      covered: [0, 1, 2],
      missing: [],
    },
    {
      question: q(
        'Pruebas',
        'technical',
        'gap',
        'How do you decide which tests to write for a new feature?',
        'Whether the candidate has a strategy for automated testing.',
        ['Distinguishes unit, integration and end-to-end tests', 'Prioritizes by risk', 'Mentions running tests in CI'],
      ),
      exchanges: [
        {
          question: 'How do you decide which tests to write for a new feature?',
          answer: 'Honestly, in my team we do mostly manual testing. I know unit tests are important but we do not have many.',
        },
      ],
      covered: [],
      missing: [0, 1, 2],
    },
    {
      question: q(
        'Kubernetes',
        'technical',
        'gap',
        'If your team moved a service from Lambda to containers on Kubernetes, what would you watch out for?',
        'Whether the candidate can reason about running containers in production.',
        ['Mentions scaling and resource limits', 'Mentions health checks or observability', 'Compares operational cost with serverless'],
      ),
      exchanges: [
        {
          question: 'If your team moved a service from Lambda to containers on Kubernetes, what would you watch out for?',
          answer: "I don't know, I have never used Kubernetes.",
        },
      ],
      covered: [],
      missing: [0, 1, 2],
    },
  ],
  durationMs: 9 * 60_000,
}

const started = performance.now()
const seconds = () => ((performance.now() - started) / 1000).toFixed(1).padStart(5)
for await (const event of streamReport(result)) {
  switch (event.type) {
    case 'summary':
      console.log(`${seconds()} s  RESUMEN  ${event.text}`)
      break
    case 'strength':
      console.log(`${seconds()} s  ✅ ${event.title}: ${event.detail}`)
      break
    case 'improvement':
      console.log(`${seconds()} s  🔧 ${event.title}: ${event.detail}\n          practica: ${event.practice}`)
      break
    case 'question':
      console.log(`${seconds()} s  P${event.index + 1}  ${event.feedback}\n          try: ${event.tryThis}`)
      break
    case 'resource':
      console.log(`${seconds()} s  📚 ${event.resource.title} (${event.resource.url}): ${event.why}`)
      break
    case 'done':
      console.log(`${seconds()} s  listo`)
      break
  }
}
