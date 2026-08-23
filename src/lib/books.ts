/**
 * Book names and the abbreviations people actually type. Kept in canonical
 * order so a book id can be compared positionally.
 */
export interface BookMeta {
  id: string
  name: string
  testament: 'OT' | 'NT'
  /** Lower-case forms that should resolve to this book. */
  aliases: string[]
}

/**
 * Books with a single chapter. People write "Jude 3" meaning verse 3, so a bare
 * number after one of these is read as a verse rather than a chapter.
 */
export const SINGLE_CHAPTER_BOOKS = new Set(['Obad', 'Phlm', '2John', '3John', 'Jude'])

export const BOOKS: BookMeta[] = [
  { id: 'Gen', name: 'Genesis', testament: 'OT', aliases: ['gen', 'ge', 'gn'] },
  { id: 'Exod', name: 'Exodus', testament: 'OT', aliases: ['exod', 'exo', 'ex'] },
  { id: 'Lev', name: 'Leviticus', testament: 'OT', aliases: ['lev', 'le', 'lv'] },
  { id: 'Num', name: 'Numbers', testament: 'OT', aliases: ['num', 'nu', 'nm', 'nb'] },
  { id: 'Deut', name: 'Deuteronomy', testament: 'OT', aliases: ['deut', 'deu', 'dt'] },
  { id: 'Josh', name: 'Joshua', testament: 'OT', aliases: ['josh', 'jos', 'jsh'] },
  { id: 'Judg', name: 'Judges', testament: 'OT', aliases: ['judg', 'jdg', 'jg', 'jdgs'] },
  { id: 'Ruth', name: 'Ruth', testament: 'OT', aliases: ['ruth', 'rth', 'ru'] },
  { id: '1Sam', name: '1 Samuel', testament: 'OT', aliases: ['1sam', '1sa', '1s', '1sm'] },
  { id: '2Sam', name: '2 Samuel', testament: 'OT', aliases: ['2sam', '2sa', '2s', '2sm'] },
  { id: '1Kgs', name: '1 Kings', testament: 'OT', aliases: ['1kgs', '1ki', '1kg', '1k'] },
  { id: '2Kgs', name: '2 Kings', testament: 'OT', aliases: ['2kgs', '2ki', '2kg', '2k'] },
  { id: '1Chr', name: '1 Chronicles', testament: 'OT', aliases: ['1chr', '1ch', '1chron'] },
  { id: '2Chr', name: '2 Chronicles', testament: 'OT', aliases: ['2chr', '2ch', '2chron'] },
  { id: 'Ezra', name: 'Ezra', testament: 'OT', aliases: ['ezra', 'ezr', 'ez'] },
  { id: 'Neh', name: 'Nehemiah', testament: 'OT', aliases: ['neh', 'ne'] },
  { id: 'Esth', name: 'Esther', testament: 'OT', aliases: ['esth', 'est', 'es'] },
  { id: 'Job', name: 'Job', testament: 'OT', aliases: ['job', 'jb'] },
  { id: 'Ps', name: 'Psalms', testament: 'OT', aliases: ['ps', 'psa', 'psalm', 'psalms', 'psm', 'pslm'] },
  { id: 'Prov', name: 'Proverbs', testament: 'OT', aliases: ['prov', 'pro', 'pr', 'prv'] },
  { id: 'Eccl', name: 'Ecclesiastes', testament: 'OT', aliases: ['eccl', 'ecc', 'ec', 'qoh'] },
  { id: 'Song', name: 'Song of Solomon', testament: 'OT', aliases: ['song', 'sos', 'sng', 'canticles', 'songofsongs', 'songofsolomon'] },
  { id: 'Isa', name: 'Isaiah', testament: 'OT', aliases: ['isa', 'is'] },
  { id: 'Jer', name: 'Jeremiah', testament: 'OT', aliases: ['jer', 'je', 'jr'] },
  { id: 'Lam', name: 'Lamentations', testament: 'OT', aliases: ['lam', 'la'] },
  { id: 'Ezek', name: 'Ezekiel', testament: 'OT', aliases: ['ezek', 'eze', 'ezk'] },
  { id: 'Dan', name: 'Daniel', testament: 'OT', aliases: ['dan', 'da', 'dn'] },
  { id: 'Hos', name: 'Hosea', testament: 'OT', aliases: ['hos', 'ho'] },
  { id: 'Joel', name: 'Joel', testament: 'OT', aliases: ['joel', 'joe', 'jl'] },
  { id: 'Amos', name: 'Amos', testament: 'OT', aliases: ['amos', 'am'] },
  { id: 'Obad', name: 'Obadiah', testament: 'OT', aliases: ['obad', 'oba', 'ob'] },
  { id: 'Jonah', name: 'Jonah', testament: 'OT', aliases: ['jonah', 'jon', 'jnh'] },
  { id: 'Mic', name: 'Micah', testament: 'OT', aliases: ['mic', 'mc'] },
  { id: 'Nah', name: 'Nahum', testament: 'OT', aliases: ['nah', 'na'] },
  { id: 'Hab', name: 'Habakkuk', testament: 'OT', aliases: ['hab', 'hb'] },
  { id: 'Zeph', name: 'Zephaniah', testament: 'OT', aliases: ['zeph', 'zep', 'zp'] },
  { id: 'Hag', name: 'Haggai', testament: 'OT', aliases: ['hag', 'hg'] },
  { id: 'Zech', name: 'Zechariah', testament: 'OT', aliases: ['zech', 'zec', 'zc'] },
  { id: 'Mal', name: 'Malachi', testament: 'OT', aliases: ['mal', 'ml'] },
  { id: 'Matt', name: 'Matthew', testament: 'NT', aliases: ['matt', 'mat', 'mt'] },
  { id: 'Mark', name: 'Mark', testament: 'NT', aliases: ['mark', 'mrk', 'mk', 'mr'] },
  { id: 'Luke', name: 'Luke', testament: 'NT', aliases: ['luke', 'luk', 'lk'] },
  { id: 'John', name: 'John', testament: 'NT', aliases: ['john', 'joh', 'jhn', 'jn'] },
  { id: 'Acts', name: 'Acts', testament: 'NT', aliases: ['acts', 'act', 'ac'] },
  { id: 'Rom', name: 'Romans', testament: 'NT', aliases: ['rom', 'ro', 'rm'] },
  { id: '1Cor', name: '1 Corinthians', testament: 'NT', aliases: ['1cor', '1co', '1c'] },
  { id: '2Cor', name: '2 Corinthians', testament: 'NT', aliases: ['2cor', '2co', '2c'] },
  { id: 'Gal', name: 'Galatians', testament: 'NT', aliases: ['gal', 'ga'] },
  { id: 'Eph', name: 'Ephesians', testament: 'NT', aliases: ['eph', 'ep'] },
  { id: 'Phil', name: 'Philippians', testament: 'NT', aliases: ['phil', 'php', 'pp'] },
  { id: 'Col', name: 'Colossians', testament: 'NT', aliases: ['col', 'cl'] },
  { id: '1Thess', name: '1 Thessalonians', testament: 'NT', aliases: ['1thess', '1thes', '1th'] },
  { id: '2Thess', name: '2 Thessalonians', testament: 'NT', aliases: ['2thess', '2thes', '2th'] },
  { id: '1Tim', name: '1 Timothy', testament: 'NT', aliases: ['1tim', '1ti', '1tm'] },
  { id: '2Tim', name: '2 Timothy', testament: 'NT', aliases: ['2tim', '2ti', '2tm'] },
  { id: 'Titus', name: 'Titus', testament: 'NT', aliases: ['titus', 'tit', 'ti'] },
  { id: 'Phlm', name: 'Philemon', testament: 'NT', aliases: ['phlm', 'phm', 'pm'] },
  { id: 'Heb', name: 'Hebrews', testament: 'NT', aliases: ['heb', 'hb'] },
  { id: 'Jas', name: 'James', testament: 'NT', aliases: ['jas', 'jam', 'jm'] },
  { id: '1Pet', name: '1 Peter', testament: 'NT', aliases: ['1pet', '1pe', '1p'] },
  { id: '2Pet', name: '2 Peter', testament: 'NT', aliases: ['2pet', '2pe', '2p'] },
  { id: '1John', name: '1 John', testament: 'NT', aliases: ['1john', '1jn', '1jo', '1j'] },
  { id: '2John', name: '2 John', testament: 'NT', aliases: ['2john', '2jn', '2jo', '2j'] },
  { id: '3John', name: '3 John', testament: 'NT', aliases: ['3john', '3jn', '3jo', '3j'] },
  { id: 'Jude', name: 'Jude', testament: 'NT', aliases: ['jude', 'jud', 'jd'] },
  { id: 'Rev', name: 'Revelation', testament: 'NT', aliases: ['rev', 're', 'apocalypse'] },
]

export const BOOK_BY_ID = new Map(BOOKS.map((b) => [b.id, b]))

/**
 * Every spelling that resolves to a book id. Later entries never overwrite
 * earlier ones, so a full name always wins over another book's abbreviation.
 */
const LOOKUP = (() => {
  const map = new Map<string, string>()
  const add = (key: string, id: string) => {
    const k = key.toLowerCase().replace(/[\s.]/g, '')
    if (k && !map.has(k)) map.set(k, id)
  }
  for (const b of BOOKS) add(b.name, b.id)
  for (const b of BOOKS) add(b.id, b.id)
  for (const b of BOOKS) for (const a of b.aliases) add(a, b.id)
  // The many ways a numbered book gets written: "1 John", "1st John",
  // "First John", "I John" -- each combined with every abbreviation of the
  // name, so "II Tim" and "2nd Tim" resolve as readily as "2 Timothy".
  const ORDINAL_WORDS: Record<string, string[]> = {
    '1': ['1', '1st', 'first', 'i'],
    '2': ['2', '2nd', 'second', 'ii'],
    '3': ['3', '3rd', 'third', 'iii'],
  }
  for (const b of BOOKS) {
    const numeral = b.id[0]
    const prefixes = ORDINAL_WORDS[numeral]
    if (!prefixes) continue
    // Strip the leading numeral from the name and from every alias.
    const stems = [b.name, b.id, ...b.aliases].map((s) => s.replace(/^\d\s*/, ''))
    for (const prefix of prefixes) for (const stem of stems) add(`${prefix}${stem}`, b.id)
  }
  return map
})()

export const resolveBook = (name: string): string | null =>
  LOOKUP.get(name.toLowerCase().replace(/[\s.]/g, '')) ?? null

export const bookName = (id: string): string => BOOK_BY_ID.get(id)?.name ?? id
