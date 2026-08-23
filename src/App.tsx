import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { DataIndex, Verse } from './lib/types'
import { loadIndex, loadPassage } from './lib/data'
import { formatRef, parseOsis, parseReference, type PassageRef } from './lib/reference'
import PassageView, { type ViewMode, type WordSelection } from './components/PassageView'
import WordSheet from './components/WordSheet'
import InterpretPanel from './components/InterpretPanel'

const DEFAULT_REF = 'John 3:16-18'

/** The reference lives in the URL hash so a passage can be bookmarked or shared. */
function refFromHash(): PassageRef | null {
  const raw = decodeURIComponent(window.location.hash.replace(/^#\/?/, ''))
  if (!raw) return null
  return parseOsis(raw) ?? parseReference(raw)
}

function hashFor(ref: PassageRef): string {
  const verse = ref.startVerse
    ? `.${ref.startVerse}${ref.endVerse && ref.endVerse !== ref.startVerse ? `-${ref.endVerse}` : ''}`
    : ''
  return `#/${ref.book}.${ref.chapter}${verse}`
}

export default function App() {
  const [index, setIndex] = useState<DataIndex | null>(null)
  const [ref, setRef] = useState<PassageRef | null>(null)
  const [verses, setVerses] = useState<Verse[]>([])
  const [query, setQuery] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [mode, setMode] = useState<ViewMode>('reading')
  const [selection, setSelection] = useState<WordSelection | null>(null)
  const [interpreting, setInterpreting] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    loadIndex().then(setIndex).catch((e: Error) => setError(e.message))
  }, [])

  // Drive everything from the hash, so back/forward work as expected.
  useEffect(() => {
    const sync = () => {
      const next = refFromHash() ?? parseReference(DEFAULT_REF)
      if (next) {
        setRef(next)
        setQuery(formatRef(next))
      }
    }
    sync()
    window.addEventListener('hashchange', sync)
    return () => window.removeEventListener('hashchange', sync)
  }, [])

  useEffect(() => {
    if (!ref) return
    let cancelled = false
    setLoading(true)
    setError(null)
    loadPassage(ref)
      .then((found) => {
        if (cancelled) return
        if (!found.length) {
          setError(`${formatRef(ref)} is not in this text.`)
          setVerses([])
        } else {
          setVerses(found)
        }
        scrollRef.current?.scrollTo({ top: 0 })
      })
      .catch((e: Error) => { if (!cancelled) setError(e.message) })
      .finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [ref])

  const goTo = useCallback((target: PassageRef | string) => {
    const next = typeof target === 'string' ? parseOsis(target) ?? parseReference(target) : target
    if (!next) return
    setSelection(null)
    window.location.hash = hashFor(next)
  }, [])

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const parsed = parseReference(query)
    if (!parsed) {
      setError(`Couldn't read "${query.trim()}" as a reference. Try "John 3:16" or "Rom 8".`)
      return
    }
    goTo(parsed)
  }

  const bookMeta = useMemo(
    () => index?.books.find((b) => b.id === ref?.book) ?? null,
    [index, ref],
  )
  const chapterCount = bookMeta?.chapters.length ?? 0

  const stepChapter = (delta: number) => {
    if (!ref) return
    const next = ref.chapter + delta
    if (next < 1 || (chapterCount && next > chapterCount)) return
    goTo({ ...ref, chapter: next, startVerse: undefined, endVerse: undefined })
  }

  const heading = ref ? formatRef(ref) : 'Berean'
  const language = verses[0]?.language

  return (
    <div className="app">
      <header className="topbar">
        <form className="searchrow" onSubmit={submit}>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onFocus={(e) => e.target.select()}
            placeholder="John 3:16"
            aria-label="Passage reference"
            enterKeyHint="go"
            autoCapitalize="words"
            autoCorrect="off"
            spellCheck={false}
          />
          <button
            type="button"
            className="iconbtn"
            aria-pressed={mode === 'interlinear'}
            title="Show the original-language words"
            onClick={() => setMode((m) => (m === 'reading' ? 'interlinear' : 'reading'))}
          >
            {language === 'hebrew' ? 'עב' : 'Ἑλλ'}
          </button>
        </form>
        {error && <p className="hint error">{error}</p>}
        {!error && (
          <p className="hint">
            Tap any word to see the {language === 'hebrew' ? 'Hebrew' : 'Greek'} behind it.
          </p>
        )}
      </header>

      <div className="scroll" ref={scrollRef}>
        <div className="passage-head">
          <h1>{heading}</h1>
          {bookMeta && (
            <span className="meta">
              {bookMeta.language === 'hebrew' ? 'Hebrew' : 'Greek'} · KJV
            </span>
          )}
        </div>

        {loading && <p className="center muted"><span className="spinner" /> Loading…</p>}

        {!loading && verses.length > 0 && (
          <>
            <PassageView
              verses={verses}
              mode={mode}
              activeToken={selection?.token ?? null}
              onSelect={setSelection}
            />

            <button
              type="button"
              className="primary"
              style={{ marginTop: 22 }}
              onClick={() => setInterpreting(true)}
            >
              Explain this passage
            </button>

            <div className="chapter-nav">
              <button type="button" onClick={() => stepChapter(-1)} disabled={ref!.chapter <= 1}>
                ← Chapter {ref!.chapter - 1 || 1}
              </button>
              <button
                type="button"
                onClick={() => stepChapter(1)}
                disabled={!!chapterCount && ref!.chapter >= chapterCount}
              >
                Chapter {ref!.chapter + 1} →
              </button>
            </div>
          </>
        )}

        {index && (
          <div className="attribution">
            Texts and lexicons used, with thanks:
            {index.attribution.map((a) => (
              <div key={a.name}>
                {a.name} — {a.source} ({a.license})
              </div>
            ))}
          </div>
        )}
      </div>

      {selection && (
        <WordSheet selection={selection} onClose={() => setSelection(null)} onGoTo={goTo} />
      )}

      {interpreting && ref && verses.length > 0 && (
        <InterpretPanel
          reference={formatRef(ref)}
          verses={verses}
          onClose={() => setInterpreting(false)}
        />
      )}
    </div>
  )
}
