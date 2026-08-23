/**
 * Parses the ways people actually type a reference: "John 3:16", "jn3.16-18",
 * "1 Cor 13", "Psalm 23", "II Tim 2:15".
 */
import { resolveBook, bookName, SINGLE_CHAPTER_BOOKS } from './books'

export interface PassageRef {
  book: string
  bookName: string
  chapter: number
  /** Absent for a whole-chapter reference. */
  startVerse?: number
  endVerse?: number
}

/**
 * book part | first number | range on it | verse | range on the verse
 *
 * The book part stays lazy so that "1 Cor" and "Song of Solomon" both survive
 * intact while the trailing numbers are pulled off first. A range is allowed
 * directly on the first number so that "Jude 3-5" parses, since in a
 * single-chapter book that first number is the verse.
 */
const PATTERN =
  /^\s*((?:[1-3]|i{1,3})?\s*[a-z][a-z\s]*?)\s*(\d+)\s*(?:[-–—]\s*(\d+))?\s*(?:[:.\s]\s*(\d+)\s*(?:[-–—]\s*(\d+))?)?\s*$/i

export function parseReference(input: string): PassageRef | null {
  const text = (input || '').trim()
  if (!text) return null

  const match = PATTERN.exec(text)
  if (match) {
    const book = resolveBook(match[1])
    if (!book) return null
    let chapter = Number(match[2])
    const firstRangeEnd = match[3] ? Number(match[3]) : undefined
    let startVerse = match[4] ? Number(match[4]) : undefined
    let endVerse = match[5] ? Number(match[5]) : startVerse

    // "Jude 3" and "Jude 3-5" mean verses -- these books have only one chapter.
    if (startVerse === undefined && SINGLE_CHAPTER_BOOKS.has(book)) {
      startVerse = chapter
      endVerse = firstRangeEnd ?? chapter
      chapter = 1
    }
    if (!chapter) return null
    return { book, bookName: bookName(book), chapter, startVerse, endVerse }
  }

  // A bare book name opens its first chapter.
  const book = resolveBook(text)
  if (book) return { book, bookName: bookName(book), chapter: 1 }
  return null
}

export function formatRef(ref: PassageRef): string {
  if (!ref.startVerse) return `${ref.bookName} ${ref.chapter}`
  const range =
    ref.endVerse && ref.endVerse !== ref.startVerse ? `-${ref.endVerse}` : ''
  return `${ref.bookName} ${ref.chapter}:${ref.startVerse}${range}`
}

/** "John.3.16" -> display form, for the cross-references inside lexicon entries. */
export function formatOsis(osis: string): string {
  const [book, chapter, verse] = osis.split('.')
  if (!book || !chapter) return osis
  return verse ? `${bookName(book)} ${chapter}:${verse}` : `${bookName(book)} ${chapter}`
}

export function parseOsis(osis: string): PassageRef | null {
  const [book, chapter, verse] = osis.split('.')
  if (!book || !chapter) return null
  const id = resolveBook(book)
  if (!id) return null
  const v = verse ? Number(verse) : undefined
  return { book: id, bookName: bookName(id), chapter: Number(chapter), startVerse: v, endVerse: v }
}
