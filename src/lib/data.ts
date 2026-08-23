/**
 * Loads the generated corpus. Everything is fetched lazily and memoised by URL;
 * the service worker keeps the same files on disk, so a book read once is
 * available offline afterwards.
 */
import type {
  BookData, DataIndex, LexiconEntry, OriginalWord, Verse, VerseRecord,
} from './types'
import type { PassageRef } from './reference'

const BASE = `${import.meta.env.BASE_URL ?? '/'}data`.replace(/\/{2,}/g, '/')

const inFlight = new Map<string, Promise<unknown>>()

function loadJson<T>(path: string): Promise<T> {
  const url = `${BASE}/${path}`
  let pending = inFlight.get(url) as Promise<T> | undefined
  if (!pending) {
    pending = fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error(`Could not load ${path} (${res.status})`)
        return res.json() as Promise<T>
      })
      .catch((err) => {
        // Don't cache a failure — a retry after reconnecting should work.
        inFlight.delete(url)
        throw err
      })
    inFlight.set(url, pending)
  }
  return pending
}

export const loadIndex = () => loadJson<DataIndex>('index.json')
export const loadBook = (id: string) => loadJson<BookData>(`books/${id}.json`)

/** G3779 -> "G37"; matches the sharding in scripts/build-data.mjs. */
export function shardOf(strongs: string): string | null {
  const m = /^([GH])(\d+)/.exec(strongs)
  return m ? `${m[1]}${String(Math.floor(Number(m[2]) / 100)).padStart(2, '0')}` : null
}

export async function loadLexiconEntry(strongs: string): Promise<LexiconEntry | null> {
  const shard = shardOf(strongs)
  if (!shard) return null
  const bucket = await loadJson<Record<string, LexiconEntry>>(`lexicon/${shard}.json`)
  if (bucket[strongs]) return bucket[strongs]

  // Fall back across the homograph split, in either direction: an id may arrive
  // bare from the KJV tagging when the lexicon only defines lettered entries.
  const base = baseStrongs(strongs)
  if (bucket[base]) return bucket[base]
  const lettered = Object.keys(bucket)
    .filter((key) => baseStrongs(key) === base)
    .sort()
  return lettered.length ? bucket[lettered[0]] : null
}

export async function loadOccurrences(strongs: string): Promise<string[]> {
  const shard = shardOf(strongs)
  if (!shard) return []
  const bucket = await loadJson<Record<string, string[]>>(`concordance/${shard}.json`)
  return bucket[strongs] ?? []
}

export async function loadPassage(ref: PassageRef): Promise<Verse[]> {
  const book = await loadBook(ref.book)
  const chapter = book.chapters[String(ref.chapter)]
  if (!chapter) return []

  const numbers = Object.keys(chapter)
    .map(Number)
    .sort((a, b) => a - b)
    .filter((n) => {
      if (!ref.startVerse) return true
      return n >= ref.startVerse && n <= (ref.endVerse ?? ref.startVerse)
    })

  return numbers.map((n) => ({
    book: book.id,
    bookName: book.name,
    chapter: ref.chapter,
    verse: n,
    language: book.language,
    ref: `${book.id}.${ref.chapter}.${n}`,
    record: chapter[String(n)],
  }))
}

/** Loads a single verse, for the concordance list and cross-references. */
export async function loadVerse(osis: string): Promise<Verse | null> {
  const [id, ch, v] = osis.split('.')
  if (!id || !ch || !v) return null
  const book = await loadBook(id)
  const record = book.chapters[ch]?.[v]
  if (!record) return null
  return {
    book: book.id, bookName: book.name, chapter: Number(ch), verse: Number(v),
    language: book.language, ref: osis, record,
  }
}

export const strongsOf = (joined: string): string[] =>
  joined ? joined.split(',').filter(Boolean) : []

/**
 * Drops the homograph letter: "H1254a" -> "H1254".
 *
 * Old Testament words are tagged with the lexicon's disambiguated id, but the
 * KJV's own tagging only ever carries the bare number, so any comparison
 * between the two has to happen on the base.
 */
export const baseStrongs = (id: string): string => id.replace(/[a-z]+$/, '')

/**
 * Finds the original-language words behind an English word.
 *
 * The New Testament tagging records explicit word positions, which is exact.
 * The Old Testament tagging has no positions, so we fall back to matching on
 * Strong's number within the verse — reliable except where the same word
 * occurs twice in one verse, in which case every instance is returned.
 */
export function originalWordsFor(record: VerseRecord, englishIndex: number): OriginalWord[] {
  const english = record.e?.[englishIndex]
  const words = record.w
  if (!english || !words?.length) return []

  const [, strongs, src] = english

  const positions = src
    .split(/\s+/)
    .map(Number)
    .filter((n) => Number.isFinite(n) && n > 0)
  if (positions.length) {
    const found = words.filter((w) => positions.includes(w[0]))
    if (found.length) return found
  }

  const ids = new Set(strongsOf(strongs).map(baseStrongs))
  if (!ids.size) return []
  return words.filter((w) => strongsOf(w[4]).some((id) => ids.has(baseStrongs(id))))
}

/** The reverse direction: which English words render a given original word. */
export function englishWordsFor(record: VerseRecord, position: number): number[] {
  const words = record.e
  if (!words) return []
  const direct = words
    .map((w, i) => [w, i] as const)
    .filter(([w]) => w[2].split(/\s+/).map(Number).includes(position))
    .map(([, i]) => i)
  if (direct.length) return direct

  const original = record.w?.find((w) => w[0] === position)
  if (!original) return []
  const ids = new Set(strongsOf(original[4]).map(baseStrongs))
  if (!ids.size) return []
  return words
    .map((w, i) => [w, i] as const)
    .filter(([w]) => strongsOf(w[1]).some((id) => ids.has(baseStrongs(id))))
    .map(([, i]) => i)
}
