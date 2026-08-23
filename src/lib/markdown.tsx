/**
 * Renders the small subset of markdown the explanation endpoint emits:
 * #### headings, paragraphs, - lists, **bold** and *italic*.
 *
 * Written by hand rather than pulled in as a dependency because the output is
 * streaming — it has to render correctly while a line is still half-written —
 * and because building React nodes avoids putting model output through
 * dangerouslySetInnerHTML.
 */
import { Fragment, type ReactNode } from 'react'

const INLINE = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g

function inline(text: string, key: string): ReactNode[] {
  return text.split(INLINE).filter(Boolean).map((part, i) => {
    const k = `${key}.${i}`
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4)
      return <strong key={k}>{part.slice(2, -2)}</strong>
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2)
      return <em key={k}>{part.slice(1, -1)}</em>
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2)
      return <code key={k}>{part.slice(1, -1)}</code>
    return <Fragment key={k}>{part}</Fragment>
  })
}

export function Markdown({ source }: { source: string }) {
  const blocks: ReactNode[] = []
  const lines = source.split('\n')

  let paragraph: string[] = []
  let list: string[] = []

  const flushParagraph = () => {
    if (!paragraph.length) return
    const key = `p${blocks.length}`
    blocks.push(<p key={key}>{inline(paragraph.join(' '), key)}</p>)
    paragraph = []
  }
  const flushList = () => {
    if (!list.length) return
    const key = `ul${blocks.length}`
    blocks.push(
      <ul key={key}>
        {list.map((item, i) => (
          <li key={`${key}.${i}`}>{inline(item, `${key}.${i}`)}</li>
        ))}
      </ul>,
    )
    list = []
  }

  for (const line of lines) {
    const heading = /^#{1,6}\s+(.*)$/.exec(line)
    const bullet = /^\s*[-*]\s+(.*)$/.exec(line)

    if (heading) {
      flushParagraph(); flushList()
      blocks.push(<h4 key={`h${blocks.length}`}>{inline(heading[1], `h${blocks.length}`)}</h4>)
    } else if (bullet) {
      flushParagraph()
      list.push(bullet[1])
    } else if (!line.trim()) {
      flushParagraph(); flushList()
    } else {
      flushList()
      paragraph.push(line.trim())
    }
  }
  flushParagraph(); flushList()

  return <div className="prose">{blocks}</div>
}
