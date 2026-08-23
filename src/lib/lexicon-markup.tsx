/**
 * STEPBible lexicon definitions carry a light markup of their own:
 *
 *   <b>ἀδυνατέω</b>, -ῶ <BR /> (ἀδύνατος), [in LXX: <ref='Deu.17.8'>Deu.17:8</ref> …]
 *   1) bowl, basins<br>1a) basins used in ritual
 *
 * This turns it into React nodes rather than raw HTML, so nothing from the data
 * files can inject markup, and so the <ref> cross-references become tappable.
 * Tags we don't recognise are dropped but their text is kept.
 */
import { Fragment, type ReactNode } from 'react'

const TAG = /<\s*(\/?)\s*([a-zA-Z]+)((?:'[^']*'|"[^"]*"|[^>])*?)\s*(\/?)\s*>/g

/** <ref='Deu.17.8'> and <ref target="Deu.17.8"> both appear. */
function refTarget(attrs: string): string | null {
  const match = /(?:^|\s|=)['"]?([1-4]?[A-Za-z]{2,4}\.\d+(?:\.\d+)?)['"]?/.exec(attrs)
  return match ? match[1] : null
}

interface Node {
  tag: string
  attrs: string
  children: (Node | string)[]
}

/** Tags that wrap content; everything else is treated as standalone. */
const CONTAINERS = new Set(['b', 'i', 'em', 'strong', 'note', 'ref', 'sup', 'sub'])

function parse(source: string): (Node | string)[] {
  const root: Node = { tag: '', attrs: '', children: [] }
  const stack: Node[] = [root]
  let cursor = 0

  TAG.lastIndex = 0
  for (let m = TAG.exec(source); m; m = TAG.exec(source)) {
    const [full, closing, rawName, attrs, selfClosing] = m
    const name = rawName.toLowerCase()

    if (m.index > cursor) stack[stack.length - 1].children.push(source.slice(cursor, m.index))
    cursor = m.index + full.length

    if (name === 'br') {
      stack[stack.length - 1].children.push({ tag: 'br', attrs: '', children: [] })
      continue
    }
    if (!CONTAINERS.has(name)) continue

    if (closing) {
      // Close the nearest matching open tag; ignore strays.
      for (let i = stack.length - 1; i > 0; i--) {
        if (stack[i].tag === name) { stack.length = i; break }
      }
    } else if (selfClosing) {
      stack[stack.length - 1].children.push({ tag: name, attrs, children: [] })
    } else {
      const node: Node = { tag: name, attrs, children: [] }
      stack[stack.length - 1].children.push(node)
      stack.push(node)
    }
  }
  if (cursor < source.length) stack[stack.length - 1].children.push(source.slice(cursor))
  return root.children
}

function toReact(
  nodes: (Node | string)[],
  onRef: ((osis: string) => void) | undefined,
  keyPrefix: string,
): ReactNode[] {
  return nodes.map((node, i) => {
    const key = `${keyPrefix}.${i}`
    if (typeof node === 'string') return <Fragment key={key}>{node}</Fragment>

    const children = toReact(node.children, onRef, key)
    switch (node.tag) {
      case 'br':
        return <br key={key} />
      case 'b':
      case 'strong':
        return <b key={key}>{children}</b>
      case 'i':
      case 'em':
        return <i key={key}>{children}</i>
      case 'sup':
        return <sup key={key}>{children}</sup>
      case 'sub':
        return <sub key={key}>{children}</sub>
      case 'note':
        return (
          <span key={key} className="muted">
            {children}
          </span>
        )
      case 'ref': {
        const target = refTarget(node.attrs)
        const label = children.length ? children : target
        if (!target || !onRef) return <Fragment key={key}>{label}</Fragment>
        return (
          <button key={key} type="button" className="reflink" onClick={() => onRef(target)}>
            {label}
          </button>
        )
      }
      default:
        return <Fragment key={key}>{children}</Fragment>
    }
  })
}

export function LexiconMarkup({
  source,
  onRef,
}: {
  source: string
  onRef?: (osis: string) => void
}) {
  if (!source) return null
  return <>{toReact(parse(source), onRef, 'x')}</>
}
