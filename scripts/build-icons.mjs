/**
 * Generates the app icons from a single vector source, so there is one place to
 * change the mark. Drawn as paths rather than text: the build machine cannot be
 * relied on to have a font with Hebrew or Greek coverage.
 *
 *   node scripts/build-icons.mjs
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'icons')
mkdirSync(OUT, { recursive: true })

const BG = '#1a1613'
const INK = '#d99a5f'
const PAGE = '#f3e6d4'

/** An open codex: two pages meeting at a spine, with a ribbon marker. */
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="112" fill="${BG}"/>
  <g transform="translate(0,8)">
    <path d="M62 150 C 62 124, 140 110, 244 138 L 244 396 C 140 368, 62 382, 62 408 Z"
          fill="${PAGE}" opacity="0.94"/>
    <path d="M450 150 C 450 124, 372 110, 268 138 L 268 396 C 372 368, 450 382, 450 408 Z"
          fill="${PAGE}" opacity="0.94"/>
    <path d="M244 138 L 244 396 L 268 396 L 268 138 Z" fill="${INK}" opacity="0.55"/>
    <g stroke="${BG}" stroke-width="11" stroke-linecap="round" opacity="0.42">
      <path d="M104 196 H 214"/><path d="M104 236 H 214"/><path d="M104 276 H 190"/>
      <path d="M298 196 H 408"/><path d="M298 236 H 408"/><path d="M298 276 H 384"/>
    </g>
    <path d="M256 96 L 256 300 L 288 268 L 320 300 L 320 96 Z" fill="${INK}"/>
  </g>
</svg>`

const source = Buffer.from(svg)

for (const size of [192, 512]) {
  await sharp(source, { density: 400 }).resize(size, size).png().toFile(join(OUT, `icon-${size}.png`))
}
// iOS home-screen icons are composited on an opaque background anyway.
await sharp(source, { density: 400 }).resize(180, 180).png().toFile(join(OUT, 'apple-touch-icon.png'))
writeFileSync(join(OUT, 'icon.svg'), svg)

console.log(`Wrote icons to ${OUT}`)
