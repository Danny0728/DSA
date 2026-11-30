import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { BreakIt } from '../breakit/BreakIt'
import { catalog, categoryOf, recorded, run } from '../data'
import { questionResult } from '../progress'
import type { Frame, Input, Mark, Topic, Trace } from '../types'
import { UseCase } from '../story/UseCase'
import { CodePane, type Spot } from './CodePane'
import { GapIcon, WorldIcon } from './Icons'
import { Player, usePlayer } from './Player'

const MARKS: Record<Mark, string> = { active: 'In use', compare: 'Comparing', swap: 'Moving', target: 'Reference', done: 'Finished', dim: 'Ruled out' }

export function TopicPage({ topic, open }: { topic: Topic; open?: string }) {
  const [demo, setDemo] = useState(0)
  const [inputs, setInputs] = useState<Record<string, string>>({})
  const player = usePlayer()
  const { frames, reel, at, show, go, toggle, pause } = player
  const [busy, setBusy] = useState(false)
  const [split, setSplit] = useState(() => Number(localStorage.getItem('split')) || 45)
  const work = useRef<HTMLDivElement>(null)
  const turn = useRef(0)

  const fields = topic.demos[demo]?.inputs ?? []
  const close = () => location.replace(`#/${topic.slug}`)
  const breaking = open === 'break' && topic.breaks > 0
  // Only answered ones, so it gives nothing away.
  const reported = catalog.questions.filter((q) => q.topics.includes(topic.slug) && questionResult(q.slug))
  const telling = open === 'real-life' && topic.useCase !== null

  const choose = useCallback((i: number, play: boolean) => {
    const id = ++turn.current
    setDemo(i)
    pause()
    setInputs(Object.fromEntries((topic.demos[i]?.inputs ?? []).map((f) => [f.name, f.default])))
    if (!topic.demos.length) return
    recorded(topic.slug).then(
      (all) => id === turn.current && show(all[i], play),
      (e) => id === turn.current && show({ frames: [], error: e.message }, false),
    )
  }, [topic, show, pause])

  useEffect(() => choose(0, false), [choose])
  useEffect(() => {
    if (telling || breaking) pause()
  }, [telling, breaking, pause])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    const problem = fields.map((f) => invalid(f, inputs[f.name] ?? '')).find(Boolean)
    if (problem) return show({ frames: [], error: problem }, false)
    const id = ++turn.current
    setBusy(true)
    pause()
    const t = await run(topic.slug, demo, inputs).catch((err): Trace => ({ frames: [], error: err.message }))
    setBusy(false)
    if (id === turn.current) show(t, true)
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement
      if (e.metaKey || e.ctrlKey || e.altKey || /^(INPUT|TEXTAREA|SELECT|BUTTON|A)$/.test(el.tagName) || el.closest('[role=separator], dialog')) return
      if (e.key === ' ') toggle()
      else if (e.key === 'ArrowRight') go(at + 1)
      else if (e.key === 'ArrowLeft') go(at - 1)
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [toggle, go, at])

  const locate = useCallback((f?: Frame): Spot | null => {
    if (!f) return null
    const file = topic.files.findIndex((s) => f.file === `${topic.slug}/${s.name}`)
    const line = topic.files[file]?.map[f.line]
    return line ? { file, line } : null
  }, [topic])
  const spots = useMemo(() => frames.map(locate), [player.trace, locate])
  const spot = spots[at] ?? null
  const lit = useMemo(() => new Set(spots.filter((s) => s !== null).map((s) => `${s.file}:${s.line}`)), [spots])
  const jump = (file: number, line: number) => {
    const same = (s: Spot | null) => s?.file === file && s.line === line
    const ahead = spots.findIndex((s, i) => i > at && same(s))
    go(ahead >= 0 ? ahead : spots.findIndex(same))
  }

  const drag = (e: React.PointerEvent) => {
    const box = work.current!.getBoundingClientRect()
    e.currentTarget.setPointerCapture(e.pointerId)
    const el = e.currentTarget as HTMLElement
    const onMove = (m: PointerEvent) => resize(((m.clientX - box.left) / box.width) * 100)
    el.addEventListener('pointermove', onMove)
    el.addEventListener('pointerup', () => el.removeEventListener('pointermove', onMove), { once: true })
  }
  const resize = (to: number) => {
    const v = Math.round(Math.max(28, Math.min(64, to)))
    setSplit(v)
    localStorage.setItem('split', String(v))
  }

  return (
    <article className="topic" data-color={categoryOf(topic).color}>
      <header className="topic-head">
        <div>
          <div className="topic-title">
            <h1>{topic.title}</h1>
            {topic.useCase && <a className="usecase-open" href={`#/${topic.slug}/real-life`}><WorldIcon /> Real life use case</a>}
            {topic.breaks > 0 && <a className="usecase-open" href={`#/${topic.slug}/break`}><GapIcon /> Break it</a>}
          </div>
          <p>{topic.summary}</p>
        </div>
        {topic.complexity.length > 0 && (
          <div className="complexity">
            <dl className="costs" aria-label="Complexity">
              {topic.complexity.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
            </dl>
            {topic.letters.length > 0 && (
              <ul className="letters" aria-label="What the letters mean">
                {topic.letters.map(([word, meaning]) => <li key={word}><b>{word}</b> = {meaning}</li>)}
              </ul>
            )}
          </div>
        )}
      </header>

      <div className="work" ref={work} style={{ '--split': `${split}%` } as React.CSSProperties}>
        <CodePane topic={topic} spot={spot} lit={lit} onLine={jump} />
        <div
          className="divider" role="separator" tabIndex={0} aria-orientation="vertical" aria-label="Resize code and visual" aria-valuenow={split} aria-valuemin={28} aria-valuemax={64}
          onPointerDown={drag}
          onKeyDown={(e) => { if (e.key === 'ArrowLeft') resize(split - 3); if (e.key === 'ArrowRight') resize(split + 3) }}
        />
        <section className="show" aria-label="Visual">
          {topic.demos.length === 0 ? (
            <div className="no-visual">
              <p className="note">This topic has code but no visual yet.</p>
              <p>Add a demo.go and some viz.Step calls to draw it.</p>
            </div>
          ) : (
            <>
              <form className="setup" onSubmit={submit}>
                {topic.demos.length > 1 && (
                  <div className="demos" role="group" aria-label="Operation">
                    {topic.demos.map((d, i) => <button type="button" key={d.name} aria-pressed={i === demo} onClick={() => choose(i, true)}>{d.name}</button>)}
                  </div>
                )}
                <div className="fields">
                  {fields.map((f) => (
                    <label key={f.name} className={f.type === 'int' ? 'small' : ''}>
                      <span>{f.name}</span>
                      <input value={inputs[f.name] ?? ''} onChange={(e) => setInputs({ ...inputs, [f.name]: e.target.value })} inputMode={f.type === 'int' ? 'numeric' : undefined} spellCheck={false} autoComplete="off" />
                    </label>
                  ))}
                  <button className="button" disabled={busy}>{busy ? 'Running' : 'Run'}</button>
                </div>
              </form>

              <Player player={player} />
            </>
          )}
        </section>
      </div>

      {reel && reel.marks.length > 0 && (
        <ul className="legend" aria-label="What the colours mean">
          {reel.marks.map((m) => <li key={m}><i className={`is-${m}`} />{MARKS[m]}</li>)}
        </ul>
      )}

      {(topic.useWhen.length > 0 || topic.watchOut.length > 0) && (
        <div className="advice">
          {topic.useWhen.length > 0 && <section><h2>Use it when</h2><ul>{topic.useWhen.map((s) => <li key={s}>{s}</li>)}</ul></section>}
          {topic.watchOut.length > 0 && <section className="careful"><h2>Watch out</h2><ul>{topic.watchOut.map((s) => <li key={s}>{s}</li>)}</ul></section>}
        </div>
      )}

      {reported.length > 0 && (
        <section className="reported">
          <h2>Reported in {reported.length === 1 ? '1 interview question' : `${reported.length} interview questions`}</h2>
          <ul>{reported.map((q) => <li key={q.slug}><a href={`#/interview/${q.slug}`}>{q.title}</a></li>)}</ul>
        </section>
      )}

      {telling && <UseCase topic={topic} onClose={close} />}
      {breaking && <BreakIt topic={topic} onClose={close} />}
    </article>
  )
}

function invalid(f: Input, value: string): string {
  const parts = value.split(/[,\s]+/).filter(Boolean)
  if (f.type === 'int' && !/^\s*-?\d{1,9}\s*$/.test(value)) return `${f.name}: enter one whole number.`
  if (f.type === 'ints' && !parts.every((p) => /^-?\d{1,6}$/.test(p))) return `${f.name}: enter whole numbers separated by commas.`
  if ((f.type === 'ints' || f.type === 'graph') && f.max && parts.length > f.max) return `${f.name}: enter at most ${f.max}, so they fit on screen.`
  if (f.type === 'graph' && !parts.every((p) => /^[^-]+-[^-]+$/.test(p))) return `${f.name}: write edges like A-B, separated by commas.`
  if (f.type === 'text' && f.max && value.length > f.max) return `${f.name}: use at most ${f.max} characters.`
  return ''
}
