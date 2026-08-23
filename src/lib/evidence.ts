/**
 * Assembles the lexical evidence for a passage.
 *
 * This is what makes the explanation trustworthy: rather than asking a model
 * what a Greek word means and hoping, we look the word up in the bundled
 * lexicons and parse its morphology locally, then hand those findings over as
 * the only permitted basis for claims about the original languages.
 */
import type { Verse } from './types'
import { loadLexiconEntry, strongsOf } from './data'
import { parseGreekMorphology } from './morphology/greek'
import { parseHebrewMorphology } from './morphology/hebrew'

export interface WordEvidence {
  strongs: string
  lemma: string
  transliteration: string
  gloss: string
  /** Every form this word takes in the passage, with its parsing. */
  forms: { surface: string; parsing: string; rendered: string }[]
  /** Grammatical notes that bear on how the word may be read. */
  notes: string[]
  definition: string
  occurrences?: number
}

export interface PassageEvidence {
  reference: string
  language: 'hebrew' | 'greek'
  verses: { ref: string; english: string; original: string }[]
  words: WordEvidence[]
  /** Set when the word list was trimmed, so the model can say so. */
  truncated: boolean
}

/** Beyond this the prompt gets unwieldy without getting more useful. */
const MAX_WORDS = 55
const MAX_DEFINITION = 900

/**
 * Function words carry real exegetical weight sometimes, but when a passage has
 * more distinct words than we can send, content words come first.
 */
const FUNCTION_WORD = /^(Article|Conjunction|Particle|Preposition|Personal pronoun|Adverb)/

const trim = (text: string) => {
  // Definitions carry the lexicon's own markup; strip it for the prompt.
  const plain = text
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  return plain.length > MAX_DEFINITION ? `${plain.slice(0, MAX_DEFINITION)}…` : plain
}

export async function buildEvidence(
  reference: string,
  verses: Verse[],
): Promise<PassageEvidence> {
  const language = verses[0]?.language ?? 'greek'
  const parse = language === 'greek' ? parseGreekMorphology : parseHebrewMorphology

  // Collect each distinct Strong's number with every form it takes here.
  const collected = new Map<string, {
    forms: WordEvidence['forms']
    notes: Set<string>
    partOfSpeech: string
    firstSeen: number
  }>()

  let order = 0
  for (const verse of verses) {
    for (const word of verse.record.w ?? []) {
      const [, surface, , morph, strongs, translation] = word
      const ids = strongsOf(strongs)
      if (!ids.length) continue
      const id = ids[0]
      const parsed = parse(morph)

      let entry = collected.get(id)
      if (!entry) {
        entry = { forms: [], notes: new Set(), partOfSpeech: parsed.partOfSpeech, firstSeen: order++ }
        collected.set(id, entry)
      }
      if (!entry.forms.some((f) => f.surface === surface)) {
        entry.forms.push({
          surface,
          parsing: parsed.summary,
          rendered: translation || '',
        })
      }
      for (const note of parsed.notes) entry.notes.add(note)
      for (const feature of parsed.features) {
        if (feature.note) entry.notes.add(`${feature.value}: ${feature.note}`)
      }
    }
  }

  // Prefer content words when there are more than we can send.
  const ranked = [...collected.entries()].sort((a, b) => {
    const aFunc = FUNCTION_WORD.test(a[1].partOfSpeech) ? 1 : 0
    const bFunc = FUNCTION_WORD.test(b[1].partOfSpeech) ? 1 : 0
    if (aFunc !== bFunc) return aFunc - bFunc
    return a[1].firstSeen - b[1].firstSeen
  })
  const truncated = ranked.length > MAX_WORDS
  const selected = ranked.slice(0, MAX_WORDS)

  const words = await Promise.all(
    selected.map(async ([strongs, info]): Promise<WordEvidence> => {
      const entry = await loadLexiconEntry(strongs).catch(() => null)
      return {
        strongs,
        lemma: entry?.l ?? info.forms[0]?.surface ?? '',
        transliteration: entry?.tr ?? '',
        gloss: entry?.g ?? '',
        forms: info.forms,
        notes: [...info.notes],
        definition: entry?.defs.map((d) => `${d.a}: ${trim(d.d)}`).join('\n') ?? '',
        occurrences: entry?.n,
      }
    }),
  )

  return {
    reference,
    language,
    verses: verses.map((v) => ({
      ref: `${v.bookName} ${v.chapter}:${v.verse}`,
      english: v.record.t,
      original: v.record.o ?? '',
    })),
    words,
    truncated,
  }
}
