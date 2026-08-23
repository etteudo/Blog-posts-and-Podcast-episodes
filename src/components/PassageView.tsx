import { Fragment } from 'react'
import type { OriginalWord, Verse } from '../lib/types'
import { originalWordsFor, strongsOf } from '../lib/data'

export type ViewMode = 'reading' | 'interlinear'

export interface WordSelection {
  verse: Verse
  /** The English surface tapped, when the tap came from reading mode. */
  english?: string
  /** Original-language words behind the selection. */
  original: OriginalWord[]
  /** Strong's ids to look up, in preference order. */
  strongs: string[]
  /** Identifies the tapped element so it can be shown as active. */
  token: string
}

interface Props {
  verses: Verse[]
  mode: ViewMode
  activeToken: string | null
  onSelect: (selection: WordSelection) => void
}

/**
 * A KJV word with no tagged original behind it. These are the words the
 * translators supplied to make English work, printed in italics in the KJV
 * itself — there is nothing to look up, so they are not tappable.
 */
const isSupplied = (strongs: string, original: OriginalWord[]) =>
  !strongs && original.length === 0

function ReadingVerse({ verse, activeToken, onSelect }: Omit<Props, 'verses' | 'mode'> & { verse: Verse }) {
  const { record } = verse
  if (!record.e?.length) {
    return (
      <p className="verse reading">
        <span className="versenum">{verse.verse}</span>
        {record.t}
      </p>
    )
  }

  return (
    <p className="verse reading">
      <span className="versenum">{verse.verse}</span>
      {record.e.map((word, i) => {
        const [text, strongs] = word
        const original = originalWordsFor(record, i)
        const supplied = isSupplied(strongs, original)
        const token = `${verse.ref}#e${i}`
        const ids = strongsOf(strongs)
        const lookup = ids.length ? ids : original.flatMap((w) => strongsOf(w[4]))

        // The space is rendered as a sibling rather than inside the element:
        // a trailing space within a <button> is collapsed away, which runs the
        // whole verse together.
        if (supplied || !lookup.length) {
          return (
            <Fragment key={token}>
              <span className="word supplied">{text}</span>{' '}
            </Fragment>
          )
        }
        return (
          <Fragment key={token}>
            <button
              type="button"
              className={`word tappable${activeToken === token ? ' active' : ''}`}
              onClick={() => onSelect({ verse, english: text, original, strongs: lookup, token })}
            >
              {text}
            </button>{' '}
          </Fragment>
        )
      })}
    </p>
  )
}

function InterlinearVerse({ verse, activeToken, onSelect }: Omit<Props, 'verses' | 'mode'> & { verse: Verse }) {
  const { record, language } = verse
  const rtl = language === 'hebrew'

  return (
    <div className="verse">
      <p className="reading" style={{ marginBottom: 8 }}>
        <span className="versenum">{verse.verse}</span>
        {record.t}
      </p>

      {record.w?.length ? (
        <div className={`interlinear${rtl ? ' rtl' : ''}`}>
          {record.w.map((word) => {
            const [position, surface, , morph, strongs, translation, gloss] = word
            const token = `${verse.ref}#o${position}`
            const ids = strongsOf(strongs)
            return (
              <button
                key={token}
                type="button"
                className={`ilword${activeToken === token ? ' active' : ''}`}
                onClick={() => onSelect({ verse, original: [word], strongs: ids, token })}
              >
                <span className={`orig ${language}`}>{surface}</span>
                <span className="gloss">{translation || gloss || '—'}</span>
                <span className="code">{ids[0] ?? morph}</span>
              </button>
            )
          })}
        </div>
      ) : (
        <p className="muted">No tagged original-language text for this verse.</p>
      )}
    </div>
  )
}

export default function PassageView({ verses, mode, activeToken, onSelect }: Props) {
  return (
    <div>
      {verses.map((verse) =>
        mode === 'reading' ? (
          <ReadingVerse key={verse.ref} verse={verse} activeToken={activeToken} onSelect={onSelect} />
        ) : (
          <InterlinearVerse key={verse.ref} verse={verse} activeToken={activeToken} onSelect={onSelect} />
        ),
      )}
    </div>
  )
}
