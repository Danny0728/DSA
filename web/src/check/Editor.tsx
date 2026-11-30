import { useEffect, useId, useMemo, useRef } from 'react'
import { highlight } from '../highlight'
import { indent } from './indent.mjs'

/** A text area with the same code drawn in colour behind it. */
export function Editor({ name, text, now, errors, locked, onChange }: { name: string; text: string; now: number | null; errors: Map<number, string>; locked: boolean; onChange: (text: string) => void }) {
  const box = useRef<HTMLDivElement>(null)
  const leaving = useRef(false)
  const help = useId()
  const rows = useMemo(() => highlight(text.split('\n')), [text])

  useEffect(() => {
    const el = box.current!
    const row = el.querySelector<HTMLElement>('.row.now, .row.bad')
    if (!row) return
    const top = row.offsetTop
    if (top < el.scrollTop + 50 || top > el.scrollTop + el.clientHeight - 80) el.scrollTo({ top: top - el.clientHeight * 0.38, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }, [now, errors])

  const insert = (area: HTMLTextAreaElement, what: string) => {
    // execCommand keeps undo working.
    if (document.execCommand('insertText', false, what)) return
    area.setRangeText(what, area.selectionStart, area.selectionEnd, 'end')
    onChange(area.value)
  }
  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    const area = e.currentTarget
    if (e.nativeEvent.isComposing || e.ctrlKey || e.metaKey || e.altKey) return
    if (e.key === 'Escape' && !leaving.current) {
      leaving.current = true
      e.preventDefault()
      return
    }
    if (e.key === 'Tab' && !e.shiftKey && !leaving.current) {
      e.preventDefault()
      if (!locked) insert(area, '\t')
    }
    if (e.key === 'Enter') {
      e.preventDefault()
      if (!locked) insert(area, '\n' + indent(area.value.slice(0, area.selectionStart).split('\n').at(-1)!))
    }
    if (e.key !== 'Shift') leaving.current = false
  }

  return (
    <>
      <div className="code-scroll" ref={box}>
        <div className="editor">
          <pre aria-hidden>
            <code>
              {rows.map((tokens, i) => (
                <div key={i} className={`row ${now === i + 1 ? 'now' : ''} ${errors.has(i + 1) ? 'bad' : ''}`}>
                  <span className="num">{i + 1}</span>
                  <span className="src">
                    {tokens.map(([k, t], j) => <span key={j} className={`t-${k}`}>{t}</span>)}
                    {!tokens.length && ' '}
                  </span>
                </div>
              ))}
            </code>
          </pre>
          <textarea
            value={text} readOnly={locked} onChange={(e) => onChange(e.target.value)} onKeyDown={onKeyDown} onFocus={() => (leaving.current = false)}
            aria-label={name} aria-describedby={help} aria-invalid={errors.size > 0} wrap="off" spellCheck={false} autoCapitalize="off" autoCorrect="off" autoComplete="off"
          />
        </div>
      </div>
      <p className="editor-help" id={help}>Press Escape, then Tab, to leave the editor.</p>
    </>
  )
}
