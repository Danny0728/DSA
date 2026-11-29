import { useEffect, useMemo, useRef, useState } from 'react'
import { catalog } from '../data'
import { highlight } from '../highlight'
import type { Topic } from '../types'
import { CheckIcon, CopyIcon } from './Icons'

export interface Spot { file: number; line: number }

export function CodePane({ topic, spot, lit, onLine }: { topic: Topic; spot: Spot | null; lit: Set<string>; onLine: (file: number, line: number) => void }) {
  const [tab, setTab] = useState(0)
  const [copied, setCopied] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const file = topic.files[tab]
  const rows = useMemo(() => highlight(file.lines), [file])

  useEffect(() => {
    if (spot && spot.file !== tab) setTab(spot.file)
  }, [spot])

  useEffect(() => {
    const el = box.current
    const row = el?.querySelector<HTMLElement>('.row.now')
    if (!el || !row) return
    const top = row.offsetTop
    if (top < el.scrollTop + 70 || top > el.scrollTop + el.clientHeight - 110) el.scrollTo({ top: top - el.clientHeight * 0.38, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }, [spot, tab])

  const copy = async () => {
    await navigator.clipboard.writeText(file.lines.join('\n') + '\n')
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  return (
    <section className="code" aria-label="Go code">
      <div className="code-bar">
        <div className="tabs" role="group" aria-label="Files">
          {topic.files.map((f, i) => (
            <button key={f.name} aria-pressed={i === tab} onClick={() => setTab(i)}>{f.name}</button>
          ))}
        </div>
        {catalog.repo && <a className="code-link" href={`${catalog.repo}/blob/main/${topic.path}/${file.name}`} target="_blank" rel="noreferrer">GitHub</a>}
        <button className="icon-button" onClick={copy} aria-label={copied ? 'Copied' : 'Copy code'}>{copied ? <CheckIcon /> : <CopyIcon />}</button>
      </div>
      <div className="code-scroll" ref={box} tabIndex={0} aria-label={file.name}>
        <pre>
          <code>
            {rows.map((tokens, i) => {
              const now = spot?.file === tab && spot.line === i + 1
              const can = lit.has(`${tab}:${i + 1}`)
              return (
                <div key={i} className={`row ${now ? 'now' : ''} ${can ? 'can' : ''}`} onClick={can ? () => onLine(tab, i + 1) : undefined} title={can ? 'Jump to the next time this line runs' : undefined}>
                  <span className="num">{i + 1}</span>
                  <span className="src">
                    {tokens.map(([k, text], j) => <span key={j} className={`t-${k}`}>{text}</span>)}
                    {!tokens.length && ' '}
                  </span>
                </div>
              )
            })}
          </code>
        </pre>
      </div>
    </section>
  )
}
