/**
 * Shapes of the generated files under public/data.
 *
 * Verse records use positional arrays rather than objects: there are ~31,000
 * verses and ~785,000 tagged words, and repeating key names for each one costs
 * more than the whole lexicon does.
 */

/** [surface form, comma-joined Strong's ids, aligned original-word positions] */
export type EnglishWord = [text: string, strongs: string, src: string]

/** [position, surface, lemma, morph code, Strong's ids, inline translation, gloss] */
export type OriginalWord = [
  position: number,
  text: string,
  lemma: string,
  morph: string,
  strongs: string,
  translation: string,
  gloss: string,
]

export interface VerseRecord {
  /** KJV text. */
  t: string
  /** KJV words, tagged. Absent only where the source has no word tagging. */
  e?: EnglishWord[]
  /** Original-language text (Hebrew/Aramaic for the OT, Greek for the NT). */
  o?: string
  /** Original-language words. */
  w?: OriginalWord[]
}

export interface BookData {
  id: string
  name: string
  testament: 'OT' | 'NT'
  language: 'hebrew' | 'greek'
  chapters: Record<string, Record<string, VerseRecord>>
}

export interface BookSummary {
  id: string
  name: string
  testament: 'OT' | 'NT'
  language: 'hebrew' | 'greek'
  /** [chapter number, verse count] */
  chapters: [number, number][]
}

export interface DataIndex {
  version: number
  generated: string
  totalVerses: number
  books: BookSummary[]
  attribution: { name: string; source: string; license: string }[]
}

export interface LexiconEntry {
  /** Strong's id, e.g. "G0025". */
  s: string
  /** Dictionary form. */
  l: string
  /** Transliteration. */
  tr: string
  /** Source's own part-of-speech tag, e.g. "G:V". */
  m: string
  /** Short gloss. */
  g: string
  /** Number of verses this word occurs in. */
  n?: number
  defs: { a: string; d: string }[]
}

/** A single verse, resolved and ready to render. */
export interface Verse {
  book: string
  bookName: string
  chapter: number
  verse: number
  language: 'hebrew' | 'greek'
  ref: string
  record: VerseRecord
}
