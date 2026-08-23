# Berean

An offline-first Bible reader that explains a passage from the Greek or Hebrew
behind it, rather than from the English alone. Installs to a phone home screen
as a web app; no app store, no account.

Tap any word in a passage and you get the original-language word behind it: its
dictionary form, transliteration, a full grammatical parsing, the published
lexicon entry, and every other verse in which the same word occurs.

## Why it works the way it does

Asking a language model "what does this Greek word mean" produces something
fluent, and occasionally wrong, and a reader who does not know Greek has no way
to tell which they are looking at.

So the lookups here are not model output. The app ships the lexicons and the
tagged original-language texts, resolves each word locally, and parses the
morphology with a deterministic decoder. All of that works with no network and
no API key.

The optional **Explain this passage** feature then hands that evidence — the
actual lexicon entries and parsings, not a bare reference — to Claude, and
instructs it to build its account of the original languages only from what it
was given. Grounding does not make it infallible, but it moves the failure mode
from invented meanings toward ordinary interpretive disagreement, and every
claim it makes about a word is one you can check by tapping that word yourself.

The parser also carries notes on what each grammatical form does *not* license
you to conclude, because that is where word studies usually go wrong: the
aorist does not mean "once for all", the Greek middle is often just how a
deponent verb is spelled, and Piel is not simply "intensive".

## What's included

| | |
|---|---|
| English text | King James Version, with every word tagged to its Strong's number |
| Old Testament | Hebrew and Aramaic (OpenScriptures OSHB) with full morphology |
| New Testament | Greek, Textus Receptus (STEPBible TAGNT) with Robinson tagging |
| Lexicons | BDB (Hebrew, abridged) and Abbott-Smith (Greek), via STEPBible |
| Concordance | Every occurrence of all 14,889 distinct Strong's numbers |

31,102 verses. The app loads one book at a time and caches it, so it keeps
working on a plane or in a basement once you've read something.

The KJV is used because it is in the public domain *and* word-tagged. Modern
translations are under copyright and cannot be redistributed this way.

## Running it

```bash
npm install
npm run dev
```

The generated corpus under `public/data` is committed, so this works
immediately. To rebuild it from the upstream sources:

```bash
npm run data:fetch     # downloads ~600 MB of source corpora into data-src/
npm run data:build     # writes public/data (~65 MB)
npx tsx scripts/verify-morphology.ts
```

`verify-morphology` checks the decoders against every morphology code that
occurs in the corpus — 1,160 Greek and 3,457 Hebrew — and fails if any of them
does not decode cleanly. Run it after touching either decoder.

Set `INCLUDE_LSJ=1` on `data:build` to add the Liddell–Scott–Jones Greek lexicon
as a further authority. It adds about 23 MB.

## Deploying

The app is a static build plus one serverless function, which is the shape
Vercel expects:

```bash
npx vercel deploy
```

For the explanation feature, set `ANTHROPIC_API_KEY` in **Project → Settings →
Environment Variables**. The key stays server-side and never reaches the device.
Without it the app still runs — the endpoint returns a message saying the
feature is switched off, and everything else is unaffected.

## Installing on a phone

Open the deployed URL and use **Add to Home Screen** — Share menu on iOS, the
browser menu on Android. It then launches full-screen like a native app and
keeps whatever it has already cached when offline.

## Layout

```
scripts/build-data.mjs        upstream corpora -> the compact chunks the app ships
scripts/verify-morphology.ts  checks the decoders against the whole corpus
src/lib/morphology/           Robinson (Greek) and OSHB (Hebrew/Aramaic) decoders
src/lib/evidence.ts           assembles the lexical dossier sent for explanation
api/interpret.ts              the grounded explanation endpoint
public/data/                  generated; books, lexicon shards, concordance shards
```

## A note on the data

Three upstream problems are corrected in `scripts/build-data.mjs` rather than
passed through to the reader. They are documented at the point of the fix:

- CrossWire's pre-extracted Strong's array drops ids shorter than three digits,
  which silently loses high-frequency words — including G25, *agapaō*, in
  John 3:16. The ids are parsed from the OSIS lemma instead.
- OSHB tags its Aramaic sections with an `A` prefix rather than `H`. Handling
  only `H` misaligns every parse in Daniel and Ezra.
- The lexicons split homographs into lettered entries (`H1254a` "to create",
  `H1254b` "to fatten"), and most common Hebrew words exist *only* in lettered
  form. Looking up the bare number left 21% of Old Testament words with no
  definition at all, and would have glossed *bara* as "to fatten".

## Sources and licences

All redistributable, with thanks:

- **King James Version** — CrossWire Bible Society. Public domain text; MIT packaging.
- **Open Hebrew Bible / OSHB** — OpenScriptures. CC BY 4.0.
- **Textus Receptus, TAGNT tagging** — STEPBible / Tyndale House Cambridge. CC BY 4.0.
- **TBESH / TBESG lexicons** — STEPBible / Tyndale House Cambridge. CC BY 4.0.

Packaged for npm by Metaxia Multimedia (`@metaxia/scriptures-*`), MIT.

The attributions are also shown in the app itself, as CC BY 4.0 requires.

## What this is not

It is a study aid, not an authority. It gives you the lexical and grammatical
evidence and shows its working; the reading is still yours to make, and worth
checking against a commentary and someone who knows the languages.
