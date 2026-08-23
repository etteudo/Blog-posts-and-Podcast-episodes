import { parseGreekMorphology } from '../lib/morphology/greek'
import { parseHebrewMorphology } from '../lib/morphology/hebrew'

/**
 * Shows the parsing, then what each part of it means. The notes matter as much
 * as the parsing: a code like V-AAI-3S invites conclusions it does not support.
 */
export default function MorphologyCard({
  code,
  language,
}: {
  code: string
  language: 'greek' | 'hebrew'
}) {
  if (!code) return null
  const parsed = language === 'greek' ? parseGreekMorphology(code) : parseHebrewMorphology(code)

  return (
    <div className="section">
      <h3>Parsing</h3>
      <p className="parse">
        {parsed.summary}
        <span className="code">{parsed.code}</span>
      </p>

      {parsed.notes.map((note) => (
        <div className="note-block" key={note}>{note}</div>
      ))}

      {parsed.features.length > 0 && (
        <div className="features">
          {parsed.features.map((feature, i) => (
            <div className="feature" key={`${feature.label}-${i}`}>
              <div className="label">{feature.label}</div>
              <div className="value">{feature.value}</div>
              {feature.note && <div className="note">{feature.note}</div>}
            </div>
          ))}
        </div>
      )}

      {parsed.unparsed.length > 0 && (
        <p className="muted" style={{ marginTop: 10 }}>
          Not decoded: {parsed.unparsed.join(', ')}
        </p>
      )}
    </div>
  )
}
