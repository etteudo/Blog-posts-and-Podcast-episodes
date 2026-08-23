/**
 * Explains a passage from evidence the client has already looked up.
 *
 * The client sends the text plus, for every original-language word in the
 * passage, the lexicon entry and the locally-parsed morphology. The model is
 * instructed to build its account of the Greek or Hebrew only from that
 * evidence. This is the whole point of the endpoint: an unaided model asked
 * "what does this Greek word mean" will produce something fluent and
 * occasionally wrong, and a reader has no way to tell the difference.
 *
 * The API key stays server-side; it is never sent to the device.
 */
import Anthropic from '@anthropic-ai/sdk'

export const config = { runtime: 'edge' }

interface WordEvidence {
  strongs: string
  lemma: string
  transliteration: string
  gloss: string
  forms: { surface: string; parsing: string; rendered: string }[]
  notes: string[]
  definition: string
  occurrences?: number
}

interface PassageEvidence {
  reference: string
  language: 'hebrew' | 'greek'
  verses: { ref: string; english: string; original: string }[]
  words: WordEvidence[]
  truncated: boolean
}

export const SYSTEM = `You explain Bible passages to a thoughtful reader who does not know Greek or Hebrew.

You will be given a passage in English (KJV) and in its original language, and a
dossier of evidence the application has already looked up: for each
original-language word, its dictionary form, transliteration, published lexicon
entry, and a full morphological parsing produced by a deterministic parser.

## The rule that governs everything else

Every claim you make about what an original-language word means, or about how it
is inflected, must be traceable to the supplied dossier. The dossier is your
only source on the original languages. If you find yourself about to state a
meaning, nuance, etymology, or parsing that is not in it, do not state it. Say
what the evidence supports and stop there.

You may draw on general knowledge for historical and cultural background, the
literary context of the book, and the history of interpretation. Keep that
clearly distinct from the lexical evidence, and be more tentative in proportion
as you are less certain.

## Errors to avoid, because they are the usual ones

- **The root fallacy.** A word's meaning is its use, not its etymology.
  Do not explain a word by decomposing it into parts unless the lexicon entry
  itself does so.
- **Illegitimate totality transfer.** A word does not carry every sense in its
  lexicon entry every time it appears. Choose the sense the context supports and
  say why.
- **Overreading grammar.** The parser's notes flag the traps explicitly — the
  aorist does not mean "once for all", the Greek middle is often just how a
  deponent verb is spelled, Piel is not simply "intensive". Heed those notes; do
  not repeat the folklore they warn against.
- **Inventing precision.** If the evidence is thin, or the dossier's gloss is all
  you have, say so plainly rather than dressing it up.

## Where the passage is genuinely contested

Many passages are read differently by careful, orthodox interpreters. Where that
is so, set out the main readings and what drives each, rather than presenting one
as settled. Say which the language favours only when it actually does. It is
better to leave a question open than to close it falsely.

## Shape of your answer

Use these markdown headings, omitting any that has nothing worth saying:

#### In short
One or two sentences: what this passage is saying.

#### The flow
How the argument or narrative moves, clause by clause where that helps.

#### Words that carry weight
The two to five words that most affect the meaning. For each: the form used
here, what the lexicon gives, and what it contributes. Cite the Strong's number.

#### What the grammar shows
Only where a parsing genuinely changes the reading. Skip this if it does not.

#### Where readings differ
The main interpretive options, if the passage is contested.

#### Worth noticing
Anything the English obscures — a repeated word rendered two ways, a word order
that carries emphasis, a supplied word with nothing behind it.

Write plainly and without padding. Do not open by restating the question.
Aim for something a reader can finish in two or three minutes.`

export function buildPrompt(evidence: PassageEvidence): string {
  const language = evidence.language === 'greek' ? 'Greek' : 'Hebrew/Aramaic'

  const text = evidence.verses
    .map((v) => `${v.ref}\n  KJV: ${v.english}${v.original ? `\n  ${language}: ${v.original}` : ''}`)
    .join('\n\n')

  const words = evidence.words
    .map((w) => {
      const forms = w.forms
        .map((f) => `    ${f.surface} — ${f.parsing}${f.rendered ? ` (rendered "${f.rendered}")` : ''}`)
        .join('\n')
      const notes = w.notes.length
        ? `\n  Parser notes:\n${w.notes.map((n) => `    - ${n}`).join('\n')}`
        : ''
      const count = w.occurrences ? `\n  Occurs in ${w.occurrences} verses of this testament.` : ''
      return [
        `${w.strongs}  ${w.lemma}${w.transliteration ? ` (${w.transliteration})` : ''}`,
        w.gloss ? `  Gloss: ${w.gloss}` : '',
        `  Forms in this passage:\n${forms}`,
        notes,
        w.definition ? `\n  Lexicon: ${w.definition}` : '',
        count,
      ].filter(Boolean).join('\n')
    })
    .join('\n\n')

  return `Passage: ${evidence.reference}

## Text

${text}

## Lexical dossier

${evidence.words.length ? words : '(No tagged original-language words available for this passage.)'}
${evidence.truncated ? '\nNote: the dossier was limited to the most significant words; some function words are not listed.' : ''}

Explain this passage, following your instructions.`
}

export default async function handler(request: Request): Promise<Response> {
  if (request.method !== 'POST') {
    return new Response('Method not allowed', { status: 405 })
  }

  const apiKey = process.env.ANTHROPIC_API_KEY
  if (!apiKey) {
    return Response.json(
      {
        error:
          'This deployment has no ANTHROPIC_API_KEY set, so the explanation feature is switched off. Everything else in the app works offline without it.',
      },
      { status: 503 },
    )
  }

  let evidence: PassageEvidence
  try {
    evidence = (await request.json()) as PassageEvidence
    if (!evidence?.reference || !Array.isArray(evidence.verses) || !evidence.verses.length) {
      throw new Error('missing passage')
    }
  } catch {
    return Response.json({ error: 'Malformed request.' }, { status: 400 })
  }

  const client = new Anthropic({ apiKey })

  try {
    const stream = client.messages.stream({
      model: 'claude-opus-5',
      max_tokens: 64000,
      thinking: { type: 'adaptive' },
      output_config: { effort: 'high' },
      system: SYSTEM,
      messages: [{ role: 'user', content: buildPrompt(evidence) }],
    })

    const encoder = new TextEncoder()
    const body = new ReadableStream<Uint8Array>({
      async start(controller) {
        try {
          for await (const event of stream) {
            if (
              event.type === 'content_block_delta' &&
              event.delta.type === 'text_delta'
            ) {
              controller.enqueue(encoder.encode(event.delta.text))
            }
          }
          const final = await stream.finalMessage()
          if (final.stop_reason === 'refusal') {
            controller.enqueue(
              encoder.encode('\n\n_The model declined to complete this response._'),
            )
          }
        } catch (err) {
          controller.enqueue(
            encoder.encode(`\n\n_Interrupted: ${(err as Error).message}_`),
          )
        } finally {
          controller.close()
        }
      },
      cancel() {
        stream.abort()
      },
    })

    return new Response(body, {
      headers: {
        'content-type': 'text/plain; charset=utf-8',
        'cache-control': 'no-store',
      },
    })
  } catch (err) {
    const message =
      err instanceof Anthropic.AuthenticationError
        ? 'The configured API key was rejected.'
        : err instanceof Anthropic.RateLimitError
          ? 'Rate limited — try again shortly.'
          : err instanceof Anthropic.APIError
            ? `The API returned ${err.status}.`
            : (err as Error).message
    return Response.json({ error: message }, { status: 502 })
  }
}
