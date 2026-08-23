/**
 * Transforms the upstream corpora in data-src/node_modules into the compact,
 * per-book chunks the app actually ships.
 *
 * Upstream stores one JSON file per verse and repeats the original source line
 * inside every word record, which is ~4x larger than anything the client needs.
 * Here we drop the provenance blob, flatten each book into a single file, and
 * build the two reverse indexes (lexicon shards, concordance shards) that the
 * word-study view reads.
 *
 *   node scripts/build-data.mjs
 */
import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync, rmSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const SRC = join(ROOT, 'data-src', 'node_modules', '@metaxia')
const OUT = join(ROOT, 'public', 'data')

const CORPORA = {
  kjv: join(SRC, 'scriptures-source-crosswire-kjv/data/crosswire-KJV'),
  hebrew: join(SRC, 'scriptures-source-openscriptures-ohb/data/openscriptures-OHB'),
  greek: join(SRC, 'scriptures-source-stepbible-tagnt-tr/data/stepbible-tagnt-tr'),
  lexicon: join(SRC, 'scriptures-source-stepbible-lexicon/data'),
}

for (const [name, path] of Object.entries(CORPORA)) {
  if (!existsSync(path)) {
    console.error(`Missing corpus "${name}" at ${path}\nRun: npm run data:fetch`)
    process.exit(1)
  }
}

/** Canonical order, OSIS ids as used by all three corpora. */
const BOOKS = [
  ['Gen','Genesis','OT'],['Exod','Exodus','OT'],['Lev','Leviticus','OT'],['Num','Numbers','OT'],
  ['Deut','Deuteronomy','OT'],['Josh','Joshua','OT'],['Judg','Judges','OT'],['Ruth','Ruth','OT'],
  ['1Sam','1 Samuel','OT'],['2Sam','2 Samuel','OT'],['1Kgs','1 Kings','OT'],['2Kgs','2 Kings','OT'],
  ['1Chr','1 Chronicles','OT'],['2Chr','2 Chronicles','OT'],['Ezra','Ezra','OT'],['Neh','Nehemiah','OT'],
  ['Esth','Esther','OT'],['Job','Job','OT'],['Ps','Psalms','OT'],['Prov','Proverbs','OT'],
  ['Eccl','Ecclesiastes','OT'],['Song','Song of Solomon','OT'],['Isa','Isaiah','OT'],['Jer','Jeremiah','OT'],
  ['Lam','Lamentations','OT'],['Ezek','Ezekiel','OT'],['Dan','Daniel','OT'],['Hos','Hosea','OT'],
  ['Joel','Joel','OT'],['Amos','Amos','OT'],['Obad','Obadiah','OT'],['Jonah','Jonah','OT'],
  ['Mic','Micah','OT'],['Nah','Nahum','OT'],['Hab','Habakkuk','OT'],['Zeph','Zephaniah','OT'],
  ['Hag','Haggai','OT'],['Zech','Zechariah','OT'],['Mal','Malachi','OT'],
  ['Matt','Matthew','NT'],['Mark','Mark','NT'],['Luke','Luke','NT'],['John','John','NT'],
  ['Acts','Acts','NT'],['Rom','Romans','NT'],['1Cor','1 Corinthians','NT'],['2Cor','2 Corinthians','NT'],
  ['Gal','Galatians','NT'],['Eph','Ephesians','NT'],['Phil','Philippians','NT'],['Col','Colossians','NT'],
  ['1Thess','1 Thessalonians','NT'],['2Thess','2 Thessalonians','NT'],['1Tim','1 Timothy','NT'],
  ['2Tim','2 Timothy','NT'],['Titus','Titus','NT'],['Phlm','Philemon','NT'],['Heb','Hebrews','NT'],
  ['Jas','James','NT'],['1Pet','1 Peter','NT'],['2Pet','2 Peter','NT'],['1John','1 John','NT'],
  ['2John','2 John','NT'],['3John','3 John','NT'],['Jude','Jude','NT'],['Rev','Revelation','NT'],
]

const numeric = (a, b) => Number(a) - Number(b)
const chaptersOf = (dir) =>
  existsSync(dir) ? readdirSync(dir).filter((d) => /^\d+$/.test(d)).sort(numeric) : []
const versesOf = (dir) =>
  existsSync(dir) ? readdirSync(dir).filter((f) => /^\d+\.json$/.test(f)).map((f) => f.slice(0, -5)).sort(numeric) : []
const readVerse = (path) => {
  try { return JSON.parse(readFileSync(path, 'utf8')) } catch { return null }
}

/** "strong:G1063 lemma.TR:γαρ" and "robinson:CONJ" carry a namespace we don't need. */
const bareMorph = (m) =>
  !m ? '' : m.split(/\s+/).map((p) => p.replace(/^robinson:/, '')).join(' ')
/**
 * OSHB prefixes each morph with a language tag: "H" for Hebrew, "A" for the
 * Aramaic sections (Dan 2-7, Ezra 4-7, Jer 10:11). It is kept rather than
 * stripped -- without it "Aamsa" (Hebrew adjective) and an Aramaic adjective
 * are indistinguishable, and the reader genuinely wants to know which language
 * they are looking at.
 */
const hebrewMorph = (m) => m || ''

/**
 * CrossWire's KJV carries its Strong's ids in the OSIS `lemma` attribute
 * ("strong:G25 lemma.TR:ηγαπησεν"). The upstream package pre-extracts them into
 * `word.strongs`, but its extraction drops any id shorter than three digits --
 * which silently loses high-frequency words such as G25 (agapao, "to love") in
 * John 3:16. Parse the lemma ourselves and treat `word.strongs` as a fallback.
 */
function strongsFromKjvWord(word) {
  const found = new Set()
  for (const m of String(word.lemma || '').matchAll(/strong:([GH]\d+[a-zA-Z]?)/g)) {
    found.add(normalizeStrongs(m[1]))
  }
  if (!found.size) for (const s of word.strongs || []) found.add(normalizeStrongs(s))
  return [...found].filter(Boolean)
}

/** Strong's ids arrive zero-padded inconsistently across corpora; normalise to G0025 / H0430. */
function normalizeStrongs(s) {
  if (!s) return ''
  const m = /^([GHgh])0*(\d+)([A-Za-z]?)$/.exec(String(s).trim())
  if (!m) return String(s).trim()
  return m[1].toUpperCase() + m[2].padStart(4, '0') + (m[3] || '')
}

/**
 * Short glosses keyed by Strong's id, read from the lexicons up front.
 *
 * The Greek NT tagging ships an inline English rendering for every word, but
 * OSHB does not -- without this every Hebrew word in the interlinear would
 * display an em dash, which defeats the point of the view. Attaching the gloss
 * at build time keeps it a plain array lookup on the client.
 */
const glossary = new Map()
/** Every id the lexicons actually define, for the homograph resolution below. */
const lexiconKeys = new Set()
for (const file of ['stepbible-tbesh.json', 'stepbible-tbesg.json']) {
  const path = join(CORPORA.lexicon, file)
  if (!existsSync(path)) continue
  for (const [key, entry] of Object.entries(JSON.parse(readFileSync(path, 'utf8')))) {
    const id = normalizeStrongs(key)
    lexiconKeys.add(id)
    if (entry.gloss && !glossary.has(id)) glossary.set(id, entry.gloss)
  }
}

/**
 * Resolves a Hebrew word to the lexicon id that actually describes it.
 *
 * The lexicons split homographs that share a Strong's number into lettered
 * entries -- H1254a is "to create", H1254b is "to fatten" -- and the great
 * majority of common Hebrew words exist *only* in lettered form, so a lookup on
 * the bare number misses them. OSHB records which one is meant in its lemma
 * field ("1254 a"), which is what we key on here.
 *
 * Without this, 21% of Old Testament words showed no gloss and no definition,
 * including such ordinary words as בֵּן (son) and עָשָׂה (to do).
 */
function resolveHebrewStrongs(base, lemma) {
  const marked = /(\d+)\s*([a-z])\s*$/.exec(String(lemma || ''))
  if (marked) {
    const disambiguated = `H${marked[1].padStart(4, '0')}${marked[2]}`
    if (lexiconKeys.has(disambiguated)) return disambiguated
  }
  if (lexiconKeys.has(base)) return base
  // Many entries exist only as the "a" variant even where no homograph is split.
  if (lexiconKeys.has(`${base}a`)) return `${base}a`
  return base
}

const concordance = new Map() // strongs -> ["John.3.16", ...]
function recordOccurrence(strongs, ref) {
  if (!strongs) return
  let list = concordance.get(strongs)
  if (!list) concordance.set(strongs, (list = []))
  // A word can repeat within one verse; the concordance lists verses, not tokens.
  if (list[list.length - 1] !== ref) list.push(ref)
}

const index = { version: 1, generated: new Date().toISOString(), books: [] }
let totalVerses = 0

mkdirSync(join(OUT, 'books'), { recursive: true })

for (const [id, name, testament] of BOOKS) {
  const kjvDir = join(CORPORA.kjv, id)
  const origDir = testament === 'OT' ? join(CORPORA.hebrew, id) : join(CORPORA.greek, id)
  const language = testament === 'OT' ? 'hebrew' : 'greek'

  const chapters = {}
  const chapterVerseCounts = []

  for (const ch of chaptersOf(kjvDir)) {
    const verses = {}
    for (const v of versesOf(join(kjvDir, ch))) {
      const kjv = readVerse(join(kjvDir, ch, `${v}.json`))
      if (!kjv) continue
      const ref = `${id}.${ch}.${v}`
      const rec = { t: kjv.text }

      // English words, each carrying the Strong's numbers it renders and the
      // original-language word positions it was aligned to. Words the KJV
      // supplied with no Hebrew/Greek counterpart (printed in italics) carry an
      // empty id and are rendered as such.
      //
      // The KJV's own morph attribute is deliberately dropped: in the NT it just
      // repeats the tagged Greek word reachable via `src`, and in the OT it is
      // the coarser strongMorph scheme (TH8802) where OSHB gives us full parsing.
      if (Array.isArray(kjv.words) && kjv.words.length) {
        rec.e = kjv.words.map((w) => [
          w.text,
          strongsFromKjvWord(w).join(','),
          (w.metadata && w.metadata.src) || '',
        ])
      }

      const orig = readVerse(join(origDir, ch, `${v}.json`))
      if (orig) {
        rec.o = orig.text
        rec.w = (orig.words || []).map((w) => {
          let strongs = (w.strongs || []).map(normalizeStrongs).filter(Boolean)
          if (language === 'hebrew') {
            strongs = strongs.map((id) => resolveHebrewStrongs(id, w.lemma))
          }
          for (const s of strongs) recordOccurrence(s, ref)
          const meta = w.metadata || {}
          const gloss = meta.gloss || meta.subMeaning || glossary.get(strongs[0]) || ''
          return [
            w.position,
            w.text,
            w.lemma || '',
            language === 'hebrew' ? hebrewMorph(w.morph) : bareMorph(w.morph),
            strongs.join(','),
            w.translation || '',
            gloss === (w.translation || '') ? '' : gloss,
          ]
        })
      } else if (rec.e) {
        // No original-language verse (rare alignment gaps); still index the
        // Strong's numbers the KJV tagging gives us so concordance stays complete.
        for (const [, s] of rec.e) for (const one of s.split(',')) recordOccurrence(one, ref)
      }

      verses[v] = rec
      totalVerses++
    }
    const vnums = Object.keys(verses)
    if (!vnums.length) continue
    chapters[ch] = verses
    chapterVerseCounts.push([Number(ch), vnums.length])
  }

  if (!Object.keys(chapters).length) {
    console.warn(`  ! no verses found for ${id}`)
    continue
  }

  writeFileSync(join(OUT, 'books', `${id}.json`), JSON.stringify({ id, name, testament, language, chapters }))
  index.books.push({ id, name, testament, language, chapters: chapterVerseCounts })
  process.stdout.write(`\r  built ${id.padEnd(8)} (${index.books.length}/${BOOKS.length})   `)
}
console.log(`\n  ${totalVerses.toLocaleString()} verses across ${index.books.length} books`)

// ---------------------------------------------------------------------------
// Lexicons
// ---------------------------------------------------------------------------
// Sharded by hundreds (G3779 -> shard "G37") so a word tap fetches ~100 entries
// instead of an 11 MB file. Same scheme is reused for the concordance so both
// lookups for a given word hit predictable, cacheable URLs.
const shardOf = (strongs) => {
  const m = /^([GH])(\d+)/.exec(strongs)
  return m ? `${m[1]}${String(Math.floor(Number(m[2]) / 100)).padStart(2, '0')}` : null
}

function buildLexicon() {
  const outDir = join(OUT, 'lexicon')
  mkdirSync(outDir, { recursive: true })

  const files = [
    ['stepbible-tbesh.json', 'BDB (abridged), via STEPBible TBESH'],
    ['stepbible-tbesg.json', 'Abbott-Smith, via STEPBible TBESG'],
  ]
  if (process.env.INCLUDE_LSJ === '1') files.push(['stepbible-tflsj.json', 'Liddell-Scott-Jones, via STEPBible TFLSJ'])

  const shards = new Map()
  let entryCount = 0

  for (const [file, authority] of files) {
    const path = join(CORPORA.lexicon, file)
    if (!existsSync(path)) { console.warn(`  ! missing lexicon ${file}`); continue }
    const data = JSON.parse(readFileSync(path, 'utf8'))
    for (const [rawKey, entry] of Object.entries(data)) {
      const key = normalizeStrongs(rawKey)
      const shard = shardOf(key)
      if (!shard) continue
      if (!shards.has(shard)) shards.set(shard, {})
      const bucket = shards.get(shard)
      // First lexicon to claim a number wins the primary slot; later ones
      // (e.g. LSJ over Abbott-Smith) attach as additional authorities.
      const record = bucket[key] || (bucket[key] = { s: key, defs: [] })
      record.l ??= entry.lemma || ''
      record.tr ??= entry.transliteration || ''
      record.m ??= entry.morphology || ''
      record.g ??= entry.gloss || ''
      record.defs.push({ a: authority, d: entry.definition || '' })
      entryCount++
    }
  }

  // Attach occurrence counts so the word view can show frequency without
  // pulling the concordance shard.
  for (const [shard, bucket] of shards) {
    for (const key of Object.keys(bucket)) {
      const hits = concordance.get(key)
      if (hits) bucket[key].n = hits.length
    }
    writeFileSync(join(outDir, `${shard}.json`), JSON.stringify(bucket))
  }
  console.log(`  ${entryCount.toLocaleString()} lexicon entries in ${shards.size} shards`)
  return shards.size
}

function buildConcordance() {
  const outDir = join(OUT, 'concordance')
  mkdirSync(outDir, { recursive: true })
  const shards = new Map()
  for (const [key, refs] of concordance) {
    const shard = shardOf(key)
    if (!shard) continue
    if (!shards.has(shard)) shards.set(shard, {})
    shards.get(shard)[key] = refs
  }
  for (const [shard, bucket] of shards) {
    writeFileSync(join(outDir, `${shard}.json`), JSON.stringify(bucket))
  }
  console.log(`  ${concordance.size.toLocaleString()} distinct Strong's numbers in ${shards.size} shards`)
  return shards.size
}

index.lexiconShards = buildLexicon()
index.concordanceShards = buildConcordance()
index.totalVerses = totalVerses
index.attribution = [
  { name: 'King James Version', source: 'CrossWire Bible Society', license: 'Public domain (text); MIT (packaging)' },
  { name: 'Open Hebrew Bible / OSHB', source: 'OpenScriptures', license: 'CC BY 4.0' },
  { name: 'Textus Receptus, TAGNT tagging', source: 'STEPBible / Tyndale House Cambridge', license: 'CC BY 4.0' },
  { name: 'TBESH / TBESG lexicons', source: 'STEPBible / Tyndale House Cambridge', license: 'CC BY 4.0' },
]

writeFileSync(join(OUT, 'index.json'), JSON.stringify(index))
console.log(`\nWrote ${OUT}`)
