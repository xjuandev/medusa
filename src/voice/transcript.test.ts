import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cleanTranscript } from './transcript.ts'

test('hisses that Whisper writes for silence become nothing', () => {
  assert.equal(cleanTranscript('Shhh. Sshhhh. Shhh. shhhhhhhhhhhh'), '')
  assert.equal(cleanTranscript('sssshhhhh sshhhhhh sshhhh'), '')
  assert.equal(cleanTranscript('Hmm. Mm-hmm.'), '')
})

test('described sounds are dropped, the words stay', () => {
  assert.equal(cleanTranscript('[BLANK_AUDIO]'), '')
  assert.equal(cleanTranscript('(silence)'), '')
  assert.equal(cleanTranscript('I think so. (coughs) Yes, [Music] I did.'), 'I think so. Yes, I did.')
})

test('a word or phrase stuck in a loop is kept once', () => {
  assert.equal(cleanTranscript('React React React React'), 'React')
  assert.equal(cleanTranscript('I used React. I used React. I used React. And Node.'), 'I used React. And Node.')
})

test('a real answer is left as it is', () => {
  const answer = "I worked with React and Node, and I'd pick DynamoDB when I know the access patterns."
  assert.equal(cleanTranscript(answer), answer)
  // Saying something twice is normal speech, not a loop.
  assert.equal(cleanTranscript('very very important'), 'very very important')
  // "She" and "shows" are words, not hisses.
  assert.equal(cleanTranscript('She shows how it works.'), 'She shows how it works.')
})

test('the phrases Whisper writes for noise are not an answer when they are all there is', () => {
  assert.equal(cleanTranscript('So'), '')
  assert.equal(cleanTranscript('Thank you.'), '')
  assert.equal(cleanTranscript('Thanks for watching!'), '')
  // …also when Whisper loops on them.
  assert.equal(cleanTranscript('you you you you you'), '')
  assert.equal(cleanTranscript('Thank you. Thank you. Thank you. Thank you.'), '')
  // Inside a real answer they stay.
  assert.equal(cleanTranscript('So I would use DynamoDB. Thank you.'), 'So I would use DynamoDB. Thank you.')
})

test('only punctuation left means nothing was said', () => {
  assert.equal(cleanTranscript('… .'), '')
  assert.equal(cleanTranscript(''), '')
})

test('a whole sentence or answer written twice in a row is kept once', () => {
  const sentence = 'I led the migration of our image processing to Lambda.'
  assert.equal(cleanTranscript(`${sentence} ${sentence}`), sentence)
  assert.equal(cleanTranscript(`Yes. ${sentence} ${sentence} ${sentence} Thanks.`), `Yes. ${sentence} Thanks.`)
  // Short phrases said twice are normal speech, and stay.
  assert.equal(
    cleanTranscript('Very, very important. I think, I think so.'),
    'Very, very important. I think, I think so.',
  )
})
