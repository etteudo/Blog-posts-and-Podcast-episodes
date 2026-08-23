/**
 * Checks the morphology decoders against every code that actually occurs in the
 * built corpus, so a gap shows up here rather than as a blank field in the app.
 *
 *   npx tsx scripts/verify-morphology.ts
 */
import { readdirSync, readFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseGreekMorphology } from '../src/lib/morphology/greek'
import { parseHebrewMorphology } from '../src/lib/morphology/hebrew'

const BOOKS = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'data', 'books')

const greek = new Map<string, string>()
const hebrew = new Map<string, string>()

for (const file of readdirSync(BOOKS)) {
  const book = JSON.parse(readFileSync(join(BOOKS, file), 'utf8'))
  const target = book.language === 'greek' ? greek : hebrew
  for (const [ch, verses] of Object.entries<any>(book.chapters))
    for (const [v, verse] of Object.entries<any>(verses))
      for (const w of verse.w ?? [])
        if (w[3] && !target.has(w[3])) target.set(w[3], `${book.id}.${ch}.${v} ${w[1]}`)
}

let failures = 0
for (const [language, codes, parse] of [
  ['Greek', greek, parseGreekMorphology],
  ['Hebrew', hebrew, parseHebrewMorphology],
] as const) {
  const unparsed: string[] = []
  const leftovers: string[] = []
  for (const [code, where] of codes) {
    const parsed = parse(code)
    if (parsed.partOfSpeech === 'Unparsed') unparsed.push(`${code}  (${where})`)
    else if (parsed.unparsed.length) leftovers.push(`${code} -> ${parsed.unparsed.join(',')}  (${where})`)
  }
  const ok = codes.size - unparsed.length - leftovers.length
  console.log(`${language}: ${ok}/${codes.size} codes fully decoded`)
  for (const line of [...unparsed, ...leftovers].slice(0, 20)) console.log(`  ✗ ${line}`)
  if (unparsed.length + leftovers.length > 20)
    console.log(`  … ${unparsed.length + leftovers.length - 20} more`)
  failures += unparsed.length + leftovers.length
}

if (failures) {
  console.error(`\n${failures} code(s) not fully decoded`)
  process.exit(1)
}
console.log('\nAll morphology codes in the corpus decode cleanly.')
