import { useEffect, useState } from 'react'
import type { LexiconEntry } from '../lib/types'
import type { WordSelection } from './PassageView'
import { loadLexiconEntry, loadOccurrences } from '../lib/data'
import { formatOsis } from '../lib/reference'
import { LexiconMarkup } from '../lib/lexicon-markup'
import MorphologyCard from './MorphologyCard'
import Sheet from './Sheet'

/** How many concordance hits to show before offering the rest. */
const PAGE = 60

export default function WordSheet({
  selection,
  onClose,
  onGoTo,
}: {
  selection: WordSelection
  onClose: () => void
  onGoTo: (osis: string) => void
}) {
  const { verse, original, strongs, english } = selection
  const language = verse.language
  const word = original[0]
  // Prefer the original-language word's own id: it is disambiguated between
  // homographs (H1254a "to create" vs H1254b "to fatten") where the id carried
  // by the English tagging is not.
  const strongsId = word?.[4]?.split(',')[0] || strongs[0] || ''

  const [entry, setEntry] = useState<LexiconEntry | null>(null)
  const [occurrences, setOccurrences] = useState<string[] | null>(null)
  const [shown, setShown] = useState(PAGE)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    setShown(PAGE)
    Promise.all([loadLexiconEntry(strongsId), loadOccurrences(strongsId)])
      .then(([lex, refs]) => {
        if (cancelled) return
        setEntry(lex)
        setOccurrences(refs)
      })
      .catch((err: Error) => { if (!cancelled) setError(err.message) })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [strongsId])

  const surface = word?.[1] ?? ''
  const lemma = entry?.l || word?.[2] || surface

  const title = (
    <div className="headword">
      <span className={`lemma ${language}`}>{lemma}</span>
      {entry?.tr && <span className="translit">{entry.tr}</span>}
      <span className="strongs">
        {strongsId}
        {english ? ` · rendered “${english.replace(/[.,;:!?]+$/, '')}”` : ''}
      </span>
    </div>
  )

  // The word as it actually stands in this verse, which is often inflected
  // away from the dictionary form shown above.
  const inflected = surface && surface !== lemma

  return (
    <Sheet title={title} onClose={onClose}>
      {entry?.g && (
        <div className="section">
          <h3>Gloss</h3>
          <p style={{ margin: 0, fontSize: 16 }}>{entry.g}</p>
        </div>
      )}

      {inflected && (
        <div className="section">
          <h3>In this verse</h3>
          <p style={{ margin: 0 }}>
            <span className={`orig ${language}`} style={{ fontSize: 21 }}>{surface}</span>
            {word?.[5] && <span className="muted"> — “{word[5]}”</span>}
          </p>
        </div>
      )}

      {word?.[3] && <MorphologyCard code={word[3]} language={language} />}

      <div className="section">
        <h3>Lexicon</h3>
        {loading && <p className="muted"><span className="spinner" /> Loading…</p>}
        {error && <p className="muted">Could not load the lexicon: {error}</p>}
        {!loading && !error && !entry && (
          <p className="muted">No lexicon entry for {strongsId || 'this word'}.</p>
        )}
        {entry?.defs.map((def, i) => (
          <div className="definition" key={i}>
            <div className="authority">{def.a}</div>
            <LexiconMarkup source={def.d} onRef={onGoTo} />
          </div>
        ))}
      </div>

      {occurrences && occurrences.length > 0 && (
        <div className="section">
          <h3>
            Also occurs in {occurrences.length.toLocaleString()}{' '}
            {occurrences.length === 1 ? 'verse' : 'verses'}
          </h3>
          <p className="muted" style={{ marginTop: -4, marginBottom: 9 }}>
            Every place this same {language === 'greek' ? 'Greek' : 'Hebrew'} word is used.
            Reading a few is the surest check on what it means here.
          </p>
          <div className="occurrences">
            {occurrences.slice(0, shown).map((osis) => (
              <button key={osis} type="button" onClick={() => onGoTo(osis)}>
                {formatOsis(osis)}
              </button>
            ))}
          </div>
          {occurrences.length > shown && (
            <button
              type="button"
              className="chapter-nav"
              style={{ marginTop: 10, width: '100%', padding: 10, background: 'var(--surface-sunken)', border: '1px solid var(--border)', borderRadius: 10, color: 'var(--text-soft)', fontSize: 13.5 }}
              onClick={() => setShown((n) => n + PAGE * 4)}
            >
              Show {Math.min(PAGE * 4, occurrences.length - shown).toLocaleString()} more
            </button>
          )}
        </div>
      )}
    </Sheet>
  )
}
