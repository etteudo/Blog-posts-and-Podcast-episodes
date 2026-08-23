/**
 * Decoder for OSHB (Open Scriptures Hebrew Bible) morphology codes.
 *
 * A code is a language tag followed by one or more segments joined by "/",
 * because Hebrew writes prepositions, the article, the conjunction and
 * pronominal suffixes as part of the same written word:
 *
 *   HR/Ncfsa      preposition + noun, feminine singular absolute  (בְּרֵאשִׁית)
 *   HVqp3ms       Qal perfect, 3rd masculine singular             (בָּרָא)
 *   HTd/Ncmpa     article + noun, masculine plural absolute       (הַשָּׁמַיִם)
 *   AVqp3ms       the same, in the Aramaic sections
 *
 * The leading H/A matters: Daniel 2-7, Ezra 4-7 and Jeremiah 10:11 are Aramaic,
 * and the verb stems mean different things there.
 */
import type { MorphFeature, ParsedMorphology } from './types'
import { unknownMorphology } from './types'

const GENDER: Record<string, string> = { m: 'masculine', f: 'feminine', b: 'common (both)', c: 'common' }
const NUMBER: Record<string, string> = { s: 'singular', p: 'plural', d: 'dual' }
const PERSON: Record<string, string> = { '1': '1st person', '2': '2nd person', '3': '3rd person' }

const STATE: Record<string, [string, string]> = {
  a: ['absolute', 'The plain, free-standing form of the noun.'],
  c: ['construct', 'Bound to the word that follows it — "the X of Y". The construct form is how Hebrew expresses that relationship; there is no separate word for "of".'],
  d: ['determined', 'The Aramaic emphatic/determined state, roughly equivalent to adding "the".'],
}

/**
 * Hebrew verb stems. The stem is where much of a Hebrew verb's meaning lives —
 * the same three root letters mean markedly different things in Qal and Hiphil.
 */
const HEBREW_STEMS: Record<string, [string, string]> = {
  q: ['Qal', 'The simple, basic active stem — the plain meaning of the root.'],
  N: ['Niphal', 'Usually the passive or reflexive of Qal — "was ...ed", or "...ed itself".'],
  p: ['Piel', 'Often intensive, but just as often factitive (making something be what the root describes) or causative. Do not assume "intensive" — check the lexicon for this particular verb.'],
  P: ['Pual', 'The passive counterpart of Piel.'],
  h: ['Hiphil', 'Causative active — "caused to ...", "made ...".'],
  H: ['Hophal', 'The passive counterpart of Hiphil — "was caused to ...".'],
  t: ['Hithpael', 'Reflexive or reciprocal — acting on oneself, or on one another.'],
  Q: ['Qal passive', 'A passive form built on the simple stem.'],
  o: ['Polel', 'A stem formed by doubling part of the root; functions much like Piel.'],
  O: ['Polal', 'The passive counterpart of Polel.'],
  r: ['Hithpolel', 'The reflexive counterpart of Polel.'],
  m: ['Poel', 'A Piel-like stem used with certain root shapes.'],
  M: ['Poal', 'The passive counterpart of Poel.'],
  k: ['Palel', 'A doubled stem used with certain root shapes.'],
  K: ['Pulal', 'The passive counterpart of Palel.'],
  l: ['Pilpel', 'A stem that repeats the root — often iterative or intensive.'],
  L: ['Polpal', 'The passive counterpart of Pilpel.'],
  f: ['Hithpalpel', 'The reflexive counterpart of Pilpel.'],
  D: ['Nithpael', 'A rare stem combining Niphal and Hithpael.'],
  j: ['Pealal', 'A rare doubled stem.'],
  i: ['Pilel', 'A rare doubled stem.'],
  u: ['Hothpaal', 'A rare passive-reflexive stem.'],
  c: ['Tiphil', 'A rare causative stem formed with a prefixed ת.'],
  v: ['Hishtaphel', 'A rare causative-reflexive stem. It is the stem behind השתחוה, "to bow down / worship".'],
  w: ['Nithpalel', 'A rare stem.'],
  y: ['Nithpoel', 'A rare stem.'],
  z: ['Hithpoel', 'The reflexive counterpart of Poel.'],
}

/** Aramaic reuses the same letters for a different set of stems. */
const ARAMAIC_STEMS: Record<string, [string, string]> = {
  q: ['Peal', 'The simple, basic active stem — the Aramaic equivalent of Qal.'],
  Q: ['Peil', 'The simple passive stem.'],
  u: ['Hithpeel', 'Reflexive or passive of Peal.'],
  i: ['Pael', 'The intensive/factitive stem — the equivalent of Piel.'],
  I: ['Ithpaal', 'Reflexive or passive of Pael.'],
  a: ['Aphel', 'Causative — the equivalent of Hiphil.'],
  h: ['Haphel', 'Causative, formed with a prefixed ה.'],
  s: ['Saphel', 'Causative, formed with a prefixed ס.'],
  e: ['Shaphel', 'Causative, formed with a prefixed שׁ.'],
  H: ['Hophal', 'The passive counterpart of the causative stem.'],
  t: ['Hishtaphel', 'A causative-reflexive stem.'],
  v: ['Ishtaphel', 'A causative-reflexive stem.'],
  z: ['Ithpoel', 'The reflexive counterpart of Poel.'],
  r: ['Hithpolel', 'The reflexive counterpart of Polel.'],
  o: ['Polel', 'A stem formed by doubling part of the root.'],
  p: ['Pael', 'The intensive/factitive stem — the equivalent of Piel.'],
  m: ['Poel', 'A Pael-like stem used with certain root shapes.'],
  // OSHB reuses the Hebrew letters for these two; both are attested in Daniel
  // in clearly passive senses, matching their Hebrew counterparts.
  M: ['Poal (passive)', 'The passive counterpart of Poel.'],
  P: ['Pual (passive)', 'The passive counterpart of the intensive stem.'],
}

const VERB_TYPE: Record<string, [string, string]> = {
  p: ['perfect', 'The qatal form. Presents the action as a complete whole. It usually corresponds to English past tense, but it is aspect rather than tense — in prophecy it can describe a future event as already settled.'],
  q: ['sequential perfect', 'A perfect joined by "and" (weqatal). In narrative and law it usually carries future or habitual force, not past.'],
  i: ['imperfect', 'The yiqtol form. Presents the action as incomplete, ongoing, habitual, or yet to happen. Often future, but not always.'],
  w: ['sequential imperfect', 'The wayyiqtol form — the backbone of Hebrew narrative. Despite the imperfect form it reports past events, one after another: "and then he ...".'],
  h: ['cohortative', 'First person volition — "let me ...", "let us ...".'],
  j: ['jussive', 'Third (or second) person volition — "let him ...", "may it ...".'],
  v: ['imperative', 'A direct command addressed to someone present.'],
  a: ['infinitive absolute', 'An unbound verbal noun. Placed next to a finite verb of the same root it intensifies it — the "surely dying you shall die" construction.'],
  c: ['infinitive construct', 'A bound verbal noun — "to ...", "in ...ing". Frequently takes prepositions and suffixes.'],
  r: ['participle (active)', 'A verbal adjective — "one who ...", "...ing". It describes ongoing or characteristic action and takes its time from context.'],
  s: ['participle (passive)', 'A verbal adjective in a passive sense — "one who is ...ed".'],
}

const NOUN_TYPE: Record<string, string> = { c: 'common', g: 'gentilic', p: 'proper' }
const ADJ_TYPE: Record<string, string> = { a: 'adjective', c: 'cardinal number', g: 'gentilic', o: 'ordinal number' }

const PRONOUN_TYPE: Record<string, [string, string]> = {
  p: ['personal pronoun', 'Stands for a person already identified. When Hebrew adds one alongside a verb that already marks person, it is usually for emphasis.'],
  d: ['demonstrative pronoun', '"This", "that", "these", "those".'],
  i: ['interrogative pronoun', '"Who?", "what?", "which?"'],
  r: ['relative pronoun', 'Introduces a relative clause — "who", "which", "that".'],
  f: ['indefinite pronoun', 'Unspecified — "whoever", "whatever".'],
}

const SUFFIX_TYPE: Record<string, [string, string]> = {
  p: ['pronominal suffix', 'A pronoun attached to the end of the word. On a noun it means "my/your/his ..."; on a verb or preposition it is the object.'],
  h: ['directional he', 'The ־ה ending meaning motion towards — "to Egypt", "southward".'],
  n: ['paragogic nun', 'An extra ן on a verb, common in older or more formal style. It adds no change in meaning.'],
  d: ['paragogic he', 'An extra ה, often marking emphasis or direction.'],
}

const PARTICLE_TYPE: Record<string, [string, string]> = {
  a: ['affirmation particle', 'Affirms or emphasises — "surely", "indeed".'],
  d: ['definite article', 'The prefixed ־ה, "the".'],
  e: ['exhortation particle', 'Urges or entreats — the נָא attached to requests, roughly "please".'],
  i: ['interrogative particle', 'Marks the sentence as a question.'],
  j: ['interjection', 'An exclamation — "behold!", "ah!".'],
  m: ['demonstrative particle', 'Points something out — "behold", "here is".'],
  n: ['negative particle', 'Negates. לֹא negates statements; אַל negates commands and wishes.'],
  o: ['direct object marker', 'The particle אֵת. It has no translation of its own — it simply marks the following noun as the definite direct object.'],
  r: ['relative particle', 'The prefixed ־שׁ or אֲשֶׁר — "who", "which", "that".'],
}

const feat = (label: string, pair: [string, string] | undefined, fallback: string): MorphFeature =>
  pair ? { label, value: pair[0], note: pair[1] } : { label, value: fallback }

interface Segment {
  /** The part of speech this segment is, independent of its features. */
  pos: string
  summary: string
  features: MorphFeature[]
  unparsed: string[]
}

const SEGMENT_POS: Record<string, string> = {
  V: 'Verb', N: 'Noun', A: 'Adjective', P: 'Pronoun', S: 'Suffix',
  T: 'Particle', R: 'Preposition', C: 'Conjunction', D: 'Adverb',
}

function parseSegment(seg: string, aramaic: boolean): Segment {
  const features: MorphFeature[] = []
  const unparsed: string[] = []
  const words: string[] = []
  const head = seg[0]
  const rest = seg.slice(1)

  // OSHB writes "x" where a feature genuinely does not apply -- as on the
  // untranslated words of Daniel 5:25, MENE MENE TEKEL UPHARSIN.
  const pushGNS = (g?: string, n?: string, st?: string) => {
    if (g && GENDER[g]) { features.push({ label: 'Gender', value: GENDER[g] }); words.push(GENDER[g]) }
    else if (g && g !== 'x') unparsed.push(g)
    if (n && NUMBER[n]) { features.push({ label: 'Number', value: NUMBER[n] }); words.push(NUMBER[n]) }
    else if (n && n !== 'x') unparsed.push(n)
    if (st && STATE[st]) { features.push(feat('State', STATE[st], st)); words.push(STATE[st][0]) }
    else if (st) unparsed.push(st)
  }
  const pushPGN = (p?: string, g?: string, n?: string) => {
    if (p && PERSON[p]) { features.push({ label: 'Person', value: PERSON[p] }); words.push(PERSON[p]) }
    else if (p && p !== 'x') unparsed.push(p)
    pushGNS(g, n)
  }

  switch (head) {
    case 'V': {
      const table = aramaic ? ARAMAIC_STEMS : HEBREW_STEMS
      const stem = table[rest[0]]
      if (stem) { features.push(feat('Stem', stem, rest[0])); words.push(stem[0]) }
      else unparsed.push(`stem:${rest[0] ?? ''}`)

      const type = VERB_TYPE[rest[1]]
      if (type) { features.push(feat('Conjugation', type, rest[1])); words.push(type[0]) }
      else unparsed.push(`type:${rest[1] ?? ''}`)

      const tail = rest.slice(2)
      if (rest[1] === 'r' || rest[1] === 's') pushGNS(tail[0], tail[1], tail[2])
      else if (rest[1] === 'a' || rest[1] === 'c') { if (tail) unparsed.push(tail) }
      else pushPGN(tail[0], tail[1], tail[2])
      break
    }
    case 'N': {
      const type = NOUN_TYPE[rest[0]]
      words.push(type ? `${type} noun` : 'noun')
      if (type) features.push({ label: 'Type', value: `${type} noun` })
      else if (rest[0] && rest[0] !== 'x') unparsed.push(rest[0])
      pushGNS(rest[1], rest[2], rest[3])
      break
    }
    case 'A': {
      const type = ADJ_TYPE[rest[0]]
      words.push(type ?? 'adjective')
      if (type) features.push({ label: 'Type', value: type })
      else if (rest[0]) unparsed.push(rest[0])
      pushGNS(rest[1], rest[2], rest[3])
      break
    }
    case 'P': {
      const type = PRONOUN_TYPE[rest[0]]
      if (type) { features.push(feat('Type', type, rest[0])); words.push(type[0]) }
      else { words.push('pronoun'); if (rest[0]) unparsed.push(rest[0]) }
      pushPGN(rest[1], rest[2], rest[3])
      break
    }
    case 'S': {
      const type = SUFFIX_TYPE[rest[0]]
      if (type) { features.push(feat('Type', type, rest[0])); words.push(type[0]) }
      else { words.push('suffix'); if (rest[0]) unparsed.push(rest[0]) }
      pushPGN(rest[1], rest[2], rest[3])
      break
    }
    case 'T': {
      const type = PARTICLE_TYPE[rest[0]]
      if (type) { features.push(feat('Type', type, rest[0])); words.push(type[0]) }
      else { words.push('particle'); if (rest[0]) unparsed.push(rest[0]) }
      break
    }
    case 'R': {
      words.push('preposition')
      features.push({
        label: 'Type',
        value: 'preposition',
        note: 'Written as a prefix on the following word. Hebrew prepositions are broad — the same one can mean "in", "with", "by" or "against" depending on context.',
      })
      if (rest === 'd') {
        words.push('with article')
        features.push({ label: 'Includes', value: 'definite article', note: 'The article has merged into the preposition.' })
      } else if (rest) unparsed.push(rest)
      break
    }
    case 'C':
      words.push('conjunction')
      features.push({
        label: 'Type',
        value: 'conjunction',
        note: 'The prefixed ־ו. It covers far more than English "and" — it can mean "but", "then", "so", "or", or simply mark the next step in a narrative.',
      })
      if (rest) unparsed.push(rest)
      break
    case 'D':
      words.push('adverb')
      features.push({ label: 'Type', value: 'adverb' })
      if (rest) unparsed.push(rest)
      break
    default:
      unparsed.push(seg)
  }

  return { pos: SEGMENT_POS[head] ?? 'Unparsed', summary: words.join(' '), features, unparsed }
}

export function parseHebrewMorphology(rawCode: string): ParsedMorphology {
  const code = (rawCode || '').trim()
  if (!code) return unknownMorphology(code, 'hebrew')

  const tag = code[0]
  if (tag !== 'H' && tag !== 'A') return unknownMorphology(code, 'hebrew')
  const aramaic = tag === 'A'

  const segments = code.slice(1).split('/').filter(Boolean)
  if (!segments.length) return unknownMorphology(code, 'hebrew')

  const features: MorphFeature[] = []
  const notes: string[] = []
  const unparsed: string[] = []
  const parts: string[] = []

  if (aramaic) {
    notes.push(
      'This word is Aramaic, not Hebrew. Daniel 2:4b–7:28, Ezra 4:8–6:18, 7:12–26 and Jeremiah 10:11 are written in Aramaic, and the verb stems carry different names there.',
    )
  }
  if (segments.length > 1) {
    notes.push(
      'Hebrew writes several grammatical words as one. This form is made of ' +
        `${segments.length} parts, listed in the order they are written.`,
    )
  }

  segments.forEach((seg, i) => {
    const parsed = parseSegment(seg, aramaic)
    parts.push(parsed.summary || seg)
    for (const f of parsed.features) {
      features.push(segments.length > 1 ? { ...f, label: `${i + 1}. ${f.label}` } : f)
    }
    unparsed.push(...parsed.unparsed)
  })

  // The last segment is the word proper; anything before it is a prefix.
  const partOfSpeech = parseSegment(segments[segments.length - 1], aramaic).pos

  return {
    code,
    language: 'hebrew',
    partOfSpeech,
    summary: parts.join(' + '),
    features,
    notes,
    unparsed: unparsed.filter(Boolean),
  }
}
