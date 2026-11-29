import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { categoryOf, recorded, run } from '../data'
import type { Frame, Input, Mark, Topic, Trace } from '../types'
import { layoutFrames } from '../viz/layout'
import { Stage } from '../viz/Stage'
import { UseCase } from '../story/UseCase'
import { CodePane, type Spot } from './CodePane'
import { NextIcon, PauseIcon, PlayIcon, PrevIcon, ReplayIcon, WorldIcon } from './Icons'

const SPEEDS = [0.5, 1, 2, 4]
const MARKS: Record<Mark, string> = { active: 'In use', compare: 'Comparing', swap: 'Moving', target: 'Reference', done: 'Finished', dim: 'Ruled out' }

export function TopicPage({ topic, story }: { topic: Topic; story: boolean }) {
  const [demo, setDemo] = useState(0)
  const [inputs, setInputs] = useState<Record<string, string>>({})
  const [trace, setTrace] = useState<Trace | null>(null)
  const [busy, setBusy] = useState(false)
  const [at, setAt] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState(1)
  const [split, setSplit] = useState(() => Number(localStorage.getItem('split')) || 45)
  const work = useRef<HTMLDivElement>(null)
  const turn = useRef(0)

  const fields = topic.demos[demo]?.inputs ?? []
  const frames = trace?.frames ?? []
  const last = Math.max(0, frames.length - 1)
  const frame: Frame | undefined = frames[Math.min(at, last)]
  const reel = useMemo(() => (frames.length ? layoutFrames(frames) : null), [trace])

  const show = useCallback((t: Trace, play: boolean) => {
    setTrace(t)
    setAt(0)
    setPlaying(play && (t.frames?.length ?? 0) > 1)
  }, [])

  const choose = useCallback((i: number, play: boolean) => {
    const id = ++turn.current
    setDemo(i)
    setPlaying(false)
    setInputs(Object.fromEntries((topic.demos[i]?.inputs ?? []).map((f) => [f.name, f.default])))
    if (!topic.demos.length) return
    recorded(topic.slug).then(
      (all) => id === turn.current && show(all[i], play),
      (e) => id === turn.current && setTrace({ frames: [], error: e.message }),
    )
  }, [topic, show])

  useEffect(() => choose(0, false), [choose])
  useEffect(() => {
    if (story) setPlaying(false)
  }, [story])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    const problem = fields.map((f) => invalid(f, inputs[f.name] ?? '')).find(Boolean)
    if (problem) return show({ frames: [], error: problem }, false)
    const id = ++turn.current
    setBusy(true)
    setPlaying(false)
    const t = await run(topic.slug, demo, inputs).catch((err): Trace => ({ frames: [], error: err.message }))
    setBusy(false)
    if (id === turn.current) show(t, true)
  }

  useEffect(() => {
    if (!playing) return
    if (at >= last) return setPlaying(false)
    const t = setTimeout(() => setAt(at + 1), 1500 / speed)
    return () => clearTimeout(t)
  }, [playing, at, last, speed])

  const go = useCallback((to: number) => {
    setPlaying(false)
    setAt(Math.max(0, Math.min(last, to)))
  }, [last])
  const toggle = useCallback(() => {
    if (last === 0) return
    if (!playing && at >= last) setAt(0)
    setPlaying(!playing)
  }, [playing, at, last])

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
  const spots = useMemo(() => frames.map(locate), [trace, locate])
  const spot = spots[Math.min(at, last)] ?? null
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

  const vars = [...(frame?.vars ?? []), ...(frame?.views ?? []).flatMap((v) => (v.tags ?? []).filter((t) => t.at === '' && !t.label.startsWith('\0')).map((t) => ({ k: t.label, v: 'nil' })))]
  const printed = (trace?.out ?? '').slice(0, frame?.out ?? 0)
  const finished = last > 0 && at >= last && !playing

  return (
    <article className="topic" data-color={categoryOf(topic).color}>
      <header className="topic-head">
        <div>
          <div className="topic-title">
            <h1>{topic.title}</h1>
            {topic.useCase && <a className="usecase-open" href={`#/${topic.slug}/real-life`}><WorldIcon /> Real life use case</a>}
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

              <div className={`canvas ${frames.some((f) => f.calls?.length) ? 'with-calls' : ''}`}>
                {reel && <Stage reel={reel} at={at} label={frame?.note} />}
                {(frame?.calls?.length ?? 0) > 0 && (
                  <div className="calls">
                    <h2>Call stack</h2>
                    <ol>{[...frame!.calls!].reverse().slice(0, 7).map((c, i) => <li key={frame!.calls!.length - i}>{c}</li>)}</ol>
                    {frame!.calls!.length > 7 && <p>{frame!.calls!.length - 7} more</p>}
                  </div>
                )}
              </div>

              <div className="caption">
                {trace?.error && <p className="problem" role="alert">{sentence(trace.error)}</p>}
                <p className="note" aria-live="polite">{frame?.note}</p>
                {(vars.length > 0 || printed) && (
                  <ul className="vars">
                    {vars.map((v) => <li key={v.k}><span>{v.k}</span> {v.v}</li>)}
                    {printed && <li className="printed"><span>printed</span> {printed.trim().replace(/\s*\n\s*/g, ' / ')}</li>}
                  </ul>
                )}
              </div>

              <div className="transport">
                <button className="play" onClick={toggle} disabled={last === 0} aria-label={playing ? 'Pause' : finished ? 'Play again' : 'Play'}>{playing ? <PauseIcon /> : finished ? <ReplayIcon /> : <PlayIcon />}</button>
                <button className="icon-button" onClick={() => go(at - 1)} disabled={at === 0} aria-label="Step back"><PrevIcon /></button>
                <button className="icon-button" onClick={() => go(at + 1)} disabled={at >= last} aria-label="Step forward"><NextIcon /></button>
                <input type="range" min={0} max={last} value={Math.min(at, last)} disabled={last === 0} onChange={(e) => go(Number(e.target.value))} aria-label="Step" style={{ '--done': `${last ? (Math.min(at, last) / last) * 100 : 0}%` } as React.CSSProperties} />
                <span className="count">{frames.length ? `${Math.min(at, last) + 1} / ${frames.length}` : '0 / 0'}</span>
                <button className="speed" onClick={() => setSpeed(SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length])} aria-label={`Speed ${speed} times. Change speed`}>{speed}×</button>
              </div>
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

      {story && topic.useCase && <UseCase topic={topic} onClose={() => location.replace(`#/${topic.slug}`)} />}
    </article>
  )
}

const sentence = (s: string) => (/[.!?]$/.test(s) ? s : `${s}.`)

function invalid(f: Input, value: string): string {
  const parts = value.split(/[,\s]+/).filter(Boolean)
  if (f.type === 'int' && !/^\s*-?\d{1,9}\s*$/.test(value)) return `${f.name}: enter one whole number.`
  if (f.type === 'ints' && !parts.every((p) => /^-?\d{1,6}$/.test(p))) return `${f.name}: enter whole numbers separated by commas.`
  if ((f.type === 'ints' || f.type === 'graph') && f.max && parts.length > f.max) return `${f.name}: enter at most ${f.max}, so they fit on screen.`
  if (f.type === 'graph' && !parts.every((p) => /^[^-]+-[^-]+$/.test(p))) return `${f.name}: write edges like A-B, separated by commas.`
  if (f.type === 'text' && f.max && value.length > f.max) return `${f.name}: use at most ${f.max} characters.`
  return ''
}
