/** One decoded grammatical feature, e.g. Tense -> Aorist. */
export interface MorphFeature {
  label: string
  value: string
  /**
   * What this feature actually licenses you to say about the meaning. These
   * exist because a bare parsing code invites overreading — the note is where
   * the common exegetical fallacy gets named.
   */
  note?: string
}

export interface ParsedMorphology {
  /** The raw code, always kept so the user can check our work. */
  code: string
  language: 'greek' | 'hebrew'
  partOfSpeech: string
  /** One-line human parsing, e.g. "Aorist active indicative, 3rd person singular". */
  summary: string
  features: MorphFeature[]
  /** Cautions that apply to this parsing as a whole. */
  notes: string[]
  /** Code fragments we could not account for; surfaced rather than silently dropped. */
  unparsed: string[]
}

export const unknownMorphology = (
  code: string,
  language: 'greek' | 'hebrew',
): ParsedMorphology => ({
  code,
  language,
  partOfSpeech: 'Unparsed',
  summary: code || '—',
  features: [],
  notes: [],
  unparsed: code ? [code] : [],
})
