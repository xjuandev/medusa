// What Whisper writes when it hears no words. With silence or room noise it
// "hears" things anyway: "Shhh… shhh…", "[BLANK_AUDIO]", "(silence)", or one
// phrase over and over until it runs out of room. Pure: runs in the worker and in tests.
//
//   "Shhh. Sshhhh. Shhh."                       → ""
//   "[BLANK_AUDIO]"                             → ""
//   "I think so. (coughs) Yes."                 → "I think so. Yes."
//   "you you you you you"                       → "you"
//   "I led the migration to Lambda. I led the migration to Lambda."
//                                               → "I led the migration to Lambda."
//   "So"  /  "Thank you."  (and nothing else)   → ""
//   "I worked with React and Node."             → unchanged

// [BLANK_AUDIO], (silence), [Music], (coughs)… : sounds described, not words said.
const ANNOTATION = /\[[^\]]*\]|\([^)]*\)|\*[^*]*\*/g
// "sh", "shhh", "Sshhhh.", "hmm", "mm-hmm" on their own: breaths and hisses.
const HISS = /^(s*h+|h*m+|m+-?h*m+)[.,!?…-]*$/i
// What Whisper writes for noise when it writes a "sentence": alone, it is not an answer.
const ALONE =
  /^(so|you|oh|uh|um|okay|ok|bye|thanks|thank you|thank you very much|thanks for watching|thank you for watching)[.,!?…]*$/i
// The same word or short phrase this many times in a row is a loop, not speech.
const LOOP_TIMES = 3
// A phrase this long said twice in a row is Whisper repeating itself, not the candidate.
const LONG_PHRASE_WORDS = 6

export function cleanTranscript(text: string): string {
  const words = text.replace(ANNOTATION, ' ').split(/\s+/).filter(Boolean)
  const spoken = words.filter((word) => !HISS.test(word))
  const unlooped = dropLoops(spoken)
  const result = unlooped.join(' ').trim()
  // Only punctuation left ("…", "."), or one of the noise phrases on its own: nothing was said.
  if (ALONE.test(result)) return ''
  return /[\p{L}\p{N}]/u.test(result) ? result : ''
}

// Keeps one copy of a phrase of 1 to 4 words that repeats LOOP_TIMES or more in a row,
// and of a phrase of LONG_PHRASE_WORDS or more that comes twice or more in a row.
function dropLoops(words: string[]) {
  const out: string[] = []
  let i = 0
  while (i < words.length) {
    let skipped = false
    // The longest repeat first, so a repeated answer is kept whole, once.
    for (let size = Math.floor((words.length - i) / 2); size >= LONG_PHRASE_WORDS && !skipped; size--) {
      const phrase = words.slice(i, i + size)
      let times = 1
      while (sameWords(words.slice(i + times * size, i + (times + 1) * size), phrase)) times++
      if (times >= 2) {
        out.push(...phrase)
        i += times * size
        skipped = true
      }
    }
    for (let size = 1; size <= 4 && !skipped; size++) {
      const phrase = words.slice(i, i + size)
      if (phrase.length < size) break
      let times = 1
      while (sameWords(words.slice(i + times * size, i + (times + 1) * size), phrase)) times++
      if (times >= LOOP_TIMES) {
        out.push(...phrase)
        i += times * size
        skipped = true
      }
    }
    if (!skipped) out.push(words[i++])
  }
  return out
}

function sameWords(a: string[], b: string[]) {
  return a.length === b.length && a.every((word, index) => normalize(word) === normalize(b[index]))
}

function normalize(word: string) {
  return word.toLowerCase().replace(/[^\p{L}\p{N}']/gu, '')
}
