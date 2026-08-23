/**
 * Decoder for Robinson's morphological codes as tagged in STEPBible's TAGNT.
 *
 * Codes are compositional rather than enumerated (there are ~1,160 distinct
 * ones in the New Testament), so this parses them by structure:
 *
 *   V-2AAI-3S      verb, second aorist active indicative, 3rd person singular
 *   N-GSM-T        noun, genitive singular masculine, divine title
 *   A-NSN-C        adjective, nominative singular neuter, comparative
 *   P-1NS          personal pronoun, 1st person nominative singular
 *   S-1SNSM        possessive pronoun, 1st singular possessor, nom. sing. masc.
 *   CONJ + G1437   crasis: two words written as one
 *
 * Every feature carries a note on what it does and does not license you to
 * conclude. That is deliberate: the parsing codes are where well-meaning
 * word studies most often go wrong.
 */
import type { MorphFeature, ParsedMorphology } from './types'
import { unknownMorphology } from './types'

const PART_OF_SPEECH: Record<string, string> = {
  N: 'Noun', A: 'Adjective', T: 'Article', V: 'Verb',
  P: 'Personal pronoun', R: 'Relative pronoun', C: 'Reciprocal pronoun',
  D: 'Demonstrative pronoun', K: 'Correlative pronoun', I: 'Interrogative pronoun',
  X: 'Indefinite pronoun', Q: 'Correlative/interrogative pronoun',
  F: 'Reflexive pronoun', S: 'Possessive pronoun',
  ADV: 'Adverb', CONJ: 'Conjunction', PREP: 'Preposition',
  PRT: 'Particle', INJ: 'Interjection', COND: 'Conditional particle',
}

const TENSE: Record<string, [string, string]> = {
  P: ['Present', 'Portrays the action as in progress or ongoing. In the indicative it is usually present time; outside the indicative it carries aspect, not time.'],
  I: ['Imperfect', 'Past action viewed as ongoing, repeated, or attempted — "was doing", "kept doing", "tried to do".'],
  F: ['Future', 'Simply future time. It carries the least aspectual freight of any Greek tense.'],
  A: ['Aorist', 'Presents the action as a single whole, without commenting on how long it took. It does NOT by itself mean "once for all" — that inference is one of the most common word-study errors.'],
  R: ['Perfect', 'A completed action with a resulting state that stands. The weight is on the abiding result, not on the moment of completion.'],
  L: ['Pluperfect', 'A state that was standing as the result of an action completed earlier still — a past perfect.'],
}

const VOICE: Record<string, [string, string]> = {
  A: ['active', 'The subject performs the action.'],
  M: ['middle', 'The subject acts with reference to itself — on its own behalf, or in its own interest.'],
  P: ['passive', 'The subject receives the action.'],
  E: ['middle or passive', 'The form is identical in both voices; context, not morphology, decides which is meant here.'],
  D: ['middle deponent', 'Middle in form but active in meaning. Do not press the middle idea — the verb simply has no active form.'],
  O: ['passive deponent', 'Passive in form but active in meaning. Do not press the passive idea.'],
  N: ['middle/passive deponent', 'Middle-or-passive in form but active in meaning. The voice carries no special sense.'],
}

const MOOD: Record<string, [string, string]> = {
  I: ['indicative', 'States the action as actual — the mood of assertion and of fact.'],
  S: ['subjunctive', 'Presents the action as possible, intended, or contingent — "may", "might", "should".'],
  O: ['optative', 'Presents the action as wished for or remote. Rare in the New Testament; often a prayer or a strong disclaimer ("may it never be!").'],
  M: ['imperative', 'A command, request, or permission.'],
  N: ['infinitive', 'A verbal noun — "to do". Takes no person or number.'],
  P: ['participle', 'A verbal adjective — "doing", "having done". It is declined like an adjective and takes its time reference from the main verb.'],
}

const CASE: Record<string, [string, string]> = {
  N: ['nominative', 'The subject, or a word renaming the subject.'],
  V: ['vocative', 'Direct address — the person or thing being spoken to.'],
  G: ['genitive', 'Describes, limits, or qualifies another noun; often "of ...", but possession is only one of many relationships it can express.'],
  D: ['dative', 'The indirect object, or the means, instrument, location, or sphere of the action.'],
  A: ['accusative', 'The direct object — what the action extends to.'],
}

const NUMBER: Record<string, string> = { S: 'singular', P: 'plural' }
const GENDER: Record<string, string> = { M: 'masculine', F: 'feminine', N: 'neuter' }
const PERSON: Record<string, string> = { '1': '1st person', '2': '2nd person', '3': '3rd person' }

/** Extended Tyndale/STEPBible markers appended after the grammatical core. */
const SEMANTIC: Record<string, [string, string]> = {
  T: ['Divine title', 'Tagged as a title used of God or Christ (θεός, κύριος, Χριστός) rather than as an ordinary common noun.'],
  P: ['Personal name', 'A proper name of a person.'],
  L: ['Place name', 'A proper name of a location.'],
  LG: ['Place gentilic', 'A person named by their place of origin — "Corinthians", "Greeks".'],
  PG: ['People-group gentilic', 'A person named by their people group — "Jews".'],
  C: ['Comparative', 'The "-er" form: greater, wiser, stronger.'],
  S: ['Superlative', 'The "-est" form: greatest, first, most. In Koine a superlative form often carries only comparative ("greater") force.'],
  N: ['Negative', 'A negating particle. οὐ negates fact; μή negates possibility, and each expects a different answer when it heads a question.'],
  I: ['Interrogative', 'Asks a question — "where?", "how?", "why?".'],
  ABB: ['Abbreviated', 'Written in abbreviated form in the manuscripts.'],
  ATT: ['Attic', 'An Attic Greek form rather than the usual Koine one.'],
  ARAM: ['Aramaic', 'An Aramaic word carried over into the Greek text.'],
  HEB: ['Hebrew', 'A Hebrew word carried over into the Greek text.'],
  NUI: ['Numeral (indeclinable)', 'A number that does not change form for case.'],
  PRI: ['Proper noun (indeclinable)', 'A name that does not change form for case — typically a Semitic name.'],
  LI: ['Letter (indeclinable)', 'The name of a letter of the alphabet — Alpha, Omega.'],
  OI: ['Other (indeclinable)', 'Does not change form for case.'],
}

const INDECLINABLE = new Set(['NUI', 'PRI', 'LI', 'OI'])

/**
 * Parts of speech that never decline, so everything after the head is a
 * semantic marker rather than a case/number/gender tail.
 */
const INDECLINABLE_HEADS = new Set(['ADV', 'CONJ', 'PREP', 'PRT', 'INJ', 'COND'])

/**
 * On a noun, -T marks a divine title (θεός, κύριος). On an adverb it marks a
 * form built from a proper name -- Ἑβραϊστί "in Hebrew", Ἰουδαϊκῶς "like a Jew".
 */
const ADVERBIAL_T: [string, string] = [
  'From a proper name',
  'An adverb formed from the name of a people or place — "in the manner of" or "in the language of" them.',
]

const semanticMarker = (marker: string, head: string): [string, string] | undefined =>
  marker === 'T' && INDECLINABLE_HEADS.has(head) ? ADVERBIAL_T : SEMANTIC[marker]

const feature = (label: string, pair: [string, string] | undefined, fallback: string): MorphFeature =>
  pair ? { label, value: pair[0], note: pair[1] } : { label, value: fallback }

/**
 * Splits the case/number/gender tail shared by nouns, adjectives, articles,
 * participles and pronouns. Pronouns prepend a person digit, and possessives
 * prepend both the person and the number of the possessor.
 */
function parseNominalTail(tail: string, features: MorphFeature[], unparsed: string[]): string[] {
  const words: string[] = []
  let rest = tail

  if (INDECLINABLE.has(rest)) {
    const s = SEMANTIC[rest]
    if (s) features.push({ label: 'Form', value: s[0], note: s[1] })
    return [s ? s[0].toLowerCase() : rest]
  }

  const person = /^([123])/.exec(rest)
  if (person) {
    rest = rest.slice(1)
    // A four-character remainder means the possessor's number is encoded too
    // (S-1SNSM: 1st-singular possessor, modifying a nom. sing. masc. noun).
    const possessor = rest.length === 4 && (rest[0] === 'S' || rest[0] === 'P') ? rest[0] : null
    if (possessor) rest = rest.slice(1)
    const label = possessor ? 'Possessor' : 'Person'
    const value = possessor
      ? `${PERSON[person[1]]} ${NUMBER[possessor]}`
      : PERSON[person[1]]
    features.push({ label, value })
    words.push(value)
  }

  const [c, n, g] = [rest[0], rest[1], rest[2]]
  if (CASE[c]) { features.push(feature('Case', CASE[c], c)); words.push(CASE[c][0]) }
  else if (rest) unparsed.push(rest)
  if (NUMBER[n]) { features.push({ label: 'Number', value: NUMBER[n] }); words.push(NUMBER[n]) }
  if (g) {
    if (GENDER[g]) { features.push({ label: 'Gender', value: GENDER[g] }); words.push(GENDER[g]) }
    else unparsed.push(g)
  }
  if (rest.length > 3) unparsed.push(rest.slice(3))
  return words
}

function parseVerbTail(tail: string, features: MorphFeature[], unparsed: string[]): { words: string[]; mood: string } {
  const words: string[] = []
  let rest = tail

  // A leading "2" marks a second-aorist/perfect/future formation. It is a
  // matter of how the form is built, not of what it means.
  if (rest.startsWith('2')) {
    features.push({
      label: 'Formation',
      value: 'Second (2nd) form',
      note: 'Built on a different stem than the usual pattern. This is purely morphological — it carries no difference in meaning.',
    })
    rest = rest.slice(1)
  }

  const [t, v, m] = [rest[0], rest[1], rest[2]]
  if (TENSE[t]) { features.push(feature('Tense', TENSE[t], t)); words.push(TENSE[t][0]) }
  else unparsed.push(t ?? '')
  if (VOICE[v]) { features.push(feature('Voice', VOICE[v], v)); words.push(VOICE[v][0]) }
  else unparsed.push(v ?? '')
  if (MOOD[m]) { features.push(feature('Mood', MOOD[m], m)); words.push(MOOD[m][0]) }
  else unparsed.push(m ?? '')
  if (rest.length > 3) unparsed.push(rest.slice(3))

  return { words, mood: m ?? '' }
}

export function parseGreekMorphology(rawCode: string): ParsedMorphology {
  const code = (rawCode || '').trim()
  if (!code) return unknownMorphology(code, 'greek')

  const features: MorphFeature[] = []
  const notes: string[] = []
  const unparsed: string[] = []

  // "CONJ + G1437": two words fused in writing, tagged with the second word's id.
  let working = code
  const crasis = /\s*\+\s*([GH]\d+)\s*$/.exec(working)
  if (crasis) {
    working = working.slice(0, crasis.index).trim()
    notes.push(
      `Crasis — this is written as one word but is grammatically two, the second being ${crasis[1]}.`,
    )
  }

  const segments = working.split('-')
  const head = segments[0]
  const partOfSpeech = PART_OF_SPEECH[head]
  if (!partOfSpeech) return { ...unknownMorphology(code, 'greek'), notes }

  let words: string[] = []
  let mood = ''
  const middle = segments[1]
  const trailing: string[] = []

  if (head === 'V') {
    if (middle) {
      const parsed = parseVerbTail(middle, features, unparsed)
      words = parsed.words
      mood = parsed.mood
      // Finite verbs take person+number; participles take case/number/gender;
      // infinitives take neither.
      const third = segments[2]
      if (third && !SEMANTIC[third]) {
        if (mood === 'P') words = words.concat(parseNominalTail(third, features, unparsed))
        else {
          const p = third[0]
          const n = third[1]
          if (PERSON[p] && NUMBER[n]) {
            features.push({ label: 'Person', value: PERSON[p] })
            features.push({ label: 'Number', value: NUMBER[n] })
            words.push(`${PERSON[p]} ${NUMBER[n]}`)
          } else unparsed.push(third)
        }
        trailing.push(...segments.slice(3))
      } else {
        trailing.push(...segments.slice(2))
      }
    }
  } else if (INDECLINABLE_HEADS.has(head)) {
    trailing.push(...segments.slice(1))
  } else if (middle) {
    words = parseNominalTail(middle, features, unparsed)
    trailing.push(...segments.slice(2))
  }

  // Remaining segments are the extended semantic markers (-T, -P, -L, -C, ...).
  for (const marker of trailing) {
    const s = semanticMarker(marker, head)
    if (s) {
      features.push({ label: 'Marker', value: s[0], note: s[1] })
      words.push(s[0].toLowerCase())
    } else unparsed.push(marker)
  }

  if (mood === 'P') {
    notes.push(
      'A participle takes its time reference from the main verb of the sentence, not from its own tense. Read the tense here for aspect.',
    )
  }
  if (head === 'T') {
    notes.push(
      'Greek has no indefinite article. The absence of the article does not make a noun "a ..." and its presence does not always make it "the ..." — Greek uses it for far more than English does.',
    )
  }

  // "Aorist active indicative, 3rd person singular" reads better than running
  // the whole parsing together as one string.
  const summary = words.length
    ? `${partOfSpeech}, ${words.slice(0, 3).join(' ')}${
        words.length > 3 ? `, ${words.slice(3).join(' ')}` : ''
      }`
    : partOfSpeech

  return {
    code,
    language: 'greek',
    partOfSpeech,
    summary,
    features,
    notes,
    unparsed: unparsed.filter(Boolean),
  }
}
