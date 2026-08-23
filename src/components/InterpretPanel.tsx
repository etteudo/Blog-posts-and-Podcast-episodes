import { useCallback, useEffect, useRef, useState } from 'react'
import type { Verse } from '../lib/types'
import { buildEvidence } from '../lib/evidence'
import { Markdown } from '../lib/markdown'
import Sheet from './Sheet'

type Status = 'gathering' | 'streaming' | 'done' | 'error'

export default function InterpretPanel({
  reference,
  verses,
  onClose,
}: {
  reference: string
  verses: Verse[]
  onClose: () => void
}) {
  const [status, setStatus] = useState<Status>('gathering')
  const [text, setText] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [wordCount, setWordCount] = useState(0)
  const bodyRef = useRef<HTMLDivElement>(null)
  const abort = useRef<AbortController | null>(null)

  const run = useCallback(async () => {
    abort.current?.abort()
    const controller = new AbortController()
    abort.current = controller

    setStatus('gathering')
    setText('')
    setError(null)

    try {
      const evidence = await buildEvidence(reference, verses)
      if (controller.signal.aborted) return
      setWordCount(evidence.words.length)

      const response = await fetch('/api/interpret', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(evidence),
        signal: controller.signal,
      })

      if (!response.ok) {
        const payload = await response.json().catch(() => null)
        throw new Error(payload?.error ?? `The server returned ${response.status}.`)
      }
      if (!response.body) throw new Error('The server sent no response body.')

      setStatus('streaming')
      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        setText((current) => current + decoder.decode(value, { stream: true }))
      }
      setStatus('done')
    } catch (err) {
      if ((err as Error).name === 'AbortError') return
      setError((err as Error).message)
      setStatus('error')
    }
  }, [reference, verses])

  useEffect(() => {
    run()
    return () => abort.current?.abort()
  }, [run])

  // Follow the text as it streams, unless the reader has scrolled up.
  useEffect(() => {
    const el = bodyRef.current?.parentElement
    if (!el) return
    const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 120
    if (nearBottom) el.scrollTop = el.scrollHeight
  }, [text])

  return (
    <Sheet
      title={
        <div className="headword">
          <span style={{ fontSize: 19, fontWeight: 600 }}>{reference}</span>
          <span className="strongs">
            {status === 'gathering' && 'Looking up the original words…'}
            {status === 'streaming' && 'Explaining…'}
            {status === 'done' && `Grounded in ${wordCount} word ${wordCount === 1 ? 'entry' : 'entries'}`}
            {status === 'error' && 'Could not explain this passage'}
          </span>
        </div>
      }
      onClose={onClose}
    >
      <div ref={bodyRef}>
        {status === 'gathering' && (
          <p className="muted">
            <span className="spinner" /> Collecting lexicon entries and parsings…
          </p>
        )}

        {error && (
          <>
            <p className="muted" style={{ marginTop: 0 }}>{error}</p>
            <button type="button" className="primary" onClick={run} style={{ marginTop: 12 }}>
              Try again
            </button>
          </>
        )}

        {text && <Markdown source={text} />}

        {status === 'streaming' && <p className="muted"><span className="spinner" /></p>}

        {status === 'done' && (
          <div className="evidence">
            This explanation was written from the {wordCount} lexicon{' '}
            {wordCount === 1 ? 'entry' : 'entries'} and parsings shown elsewhere in this
            app — not from memory. Tap any word in the passage to check it yourself, and
            treat the reading as a starting point for study rather than a verdict.
          </div>
        )}
      </div>
    </Sheet>
  )
}
