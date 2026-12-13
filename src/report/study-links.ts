// Where to look for what a question's "Para reforzar" suggests. The model only
// writes the search words; the links are searches built here, so they always open
// a page, whatever the model wrote, and the words can never become another URL.

export type StudyLink = { label: string; url: string }

export function studyLinks(query: string): StudyLink[] {
  const words = encodeURIComponent(query.trim())
  return [
    { label: 'Videos en YouTube', url: `https://www.youtube.com/results?search_query=${words}` },
    { label: 'Buscar en Google', url: `https://www.google.com/search?q=${words}` },
  ]
}
