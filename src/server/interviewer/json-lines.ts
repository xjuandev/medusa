// Reads the model's JSON Lines and repairs the two mistakes we have seen it make:
//
// 1. Straight quotes inside a text, when it quotes the candidate:
//      {"detail": "Dijiste "mostly manual testing" y…"}
//    A quote inside a string only ends it when JSON comes next (a "," and a key,
//    a "}" or a ":"); any other quote is part of the text and gets escaped.
//
// 2. One object split over several lines:
//      {"type": "question", "number": 2, "feedback": "…"
//      , "tryThis": "…"}
//    A line that opens an object but does not parse waits for up to 3 more lines.
//
// Anything still broken is handed to onSkip (to log it) and dropped, without
// losing the good line that comes after it.

const MAX_EXTRA_LINES = 3

export function createLineReader(onSkip: (text: string) => void) {
  let pending = ''
  let extraLines = 0

  function giveUp() {
    if (pending) onSkip(pending)
    pending = ''
    extraLines = 0
  }

  // A line that may start an object: parse it now, or keep it waiting.
  function start(text: string): unknown[] {
    const object = parseObject(text)
    if (object !== undefined) return [object]
    if (text.includes('{')) {
      pending = text
      return []
    }
    onSkip(text)
    return []
  }

  return {
    // One line of the model's text; returns the objects it completes (0 or 1).
    push(line: string): unknown[] {
      const text = line.trim()
      if (!text || text.startsWith('```')) return []
      if (!pending) return start(text)

      const joined = `${pending} ${text}`
      const object = parseObject(joined)
      if (object !== undefined) {
        pending = ''
        extraLines = 0
        return [object]
      }
      if (++extraLines < MAX_EXTRA_LINES) {
        pending = joined
        return []
      }
      giveUp()
      return start(text)
    },
    // The text ended: whatever is still waiting will never be completed.
    end() {
      giveUp()
    },
  }
}

// The JSON object in a line, from its first "{" to its last "}", so a prefix the
// model sometimes adds ("1. {…}") does not lose it.
export function parseObject(text: string): unknown {
  const start = text.indexOf('{')
  const end = text.lastIndexOf('}')
  if (start === -1 || end <= start) return undefined
  const json = text.slice(start, end + 1)
  for (const candidate of [json, escapeStrayQuotes(json)]) {
    try {
      return JSON.parse(candidate)
    } catch {
      // try the repaired version, then give up
    }
  }
  return undefined
}

export function escapeStrayQuotes(json: string) {
  let out = ''
  let inString = false
  for (let i = 0; i < json.length; i++) {
    const char = json[i]
    if (!inString) {
      if (char === '"') inString = true
      out += char
    } else if (char === '\\') {
      out += char + (json[i + 1] ?? '')
      i++
    } else if (char === '"') {
      const endsString = /^\s*(?:$|[}\]:]|,\s*"[A-Za-z]\w*"\s*:)/.test(json.slice(i + 1))
      if (endsString) inString = false
      out += endsString ? char : '\\"'
    } else {
      out += char
    }
  }
  return out
}
