import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { categoryOf } from '../data'
import type { Topic } from '../types'
import { CloseIcon, NextIcon, PauseIcon, PlayIcon, PrevIcon, ReplayIcon } from '../ui/Icons'
import { Board } from './Board'
import { playStory } from './story.mjs'

/** Long enough to read the line and watch what moves. */
const pause = (say: string) => Math.max(2600, 1300 + say.length * 42)

export function UseCase({ topic, onClose }: { topic: Topic; onClose: () => void }) {
  const story = topic.useCase!
  const beats = useMemo(() => playStory(story), [story])
  const last = beats.length - 1
  const [at, setAt] = useState(0)
  const [playing, setPlaying] = useState(() => !matchMedia('(prefers-reduced-motion: reduce)').matches)
  const dialog = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    dialog.current!.showModal()
    dialog.current!.querySelector<HTMLElement>('.play')!.focus()
  }, [])

  useEffect(() => {
    if (!playing) return
    if (at >= last) return setPlaying(false)
    const t = setTimeout(() => setAt(at + 1), pause(beats[at].say))
    return () => clearTimeout(t)
  }, [playing, at, last, beats])

  const go = useCallback((to: number) => {
    setPlaying(false)
    setAt(Math.max(0, Math.min(last, to)))
  }, [last])
  const toggle = () => {
    if (!playing && at >= last) setAt(0)
    setPlaying(!playing)
  }
  const onKey = (e: React.KeyboardEvent) => {
    const el = e.target as HTMLElement
    if (e.metaKey || e.ctrlKey || e.altKey || el.tagName === 'INPUT') return
    if (e.key === 'ArrowRight') go(at + 1)
    else if (e.key === 'ArrowLeft') go(at - 1)
    else if (e.key === ' ' && el.tagName !== 'BUTTON') toggle()
    else return
    e.preventDefault()
  }

  const beat = beats[at]
  const finished = at >= last && !playing
  return (
    <dialog
      ref={dialog} className="usecase" data-color={categoryOf(topic).color} aria-labelledby="usecase-title" onKeyDown={onKey}
      onCancel={(e) => { e.preventDefault(); onClose() }}
      onClick={(e) => e.target === dialog.current && onClose()}
    >
      <div className="usecase-in">
        <header>
          <div>
            <p className="usecase-kind">{topic.title} in real life</p>
            <h2 id="usecase-title">{story.title}</h2>
            <p>{story.problem}</p>
          </div>
          <button className="icon-button" onClick={onClose} aria-label="Close"><CloseIcon /></button>
        </header>

        <div className="usecase-body">
          <section className="show" aria-label="What happens">
            <Board beats={beats} at={at} arrows={story.arrows !== false} label={beat.say} />
            <div className="caption">
              <p className="note" aria-live="polite">{beat.say}</p>
              {beat.code && <p className="usecase-code"><span>In code</span> <code>{beat.code}</code></p>}
            </div>
            <div className="transport">
              <button className="play" onClick={toggle} aria-label={playing ? 'Pause' : finished ? 'Play again' : 'Play'}>{playing ? <PauseIcon /> : finished ? <ReplayIcon /> : <PlayIcon />}</button>
              <button className="icon-button" onClick={() => go(at - 1)} disabled={at === 0} aria-label="Step back"><PrevIcon /></button>
              <button className="icon-button" onClick={() => go(at + 1)} disabled={at >= last} aria-label="Step forward"><NextIcon /></button>
              <input type="range" min={0} max={last} value={at} onChange={(e) => go(Number(e.target.value))} aria-label="Step" style={{ '--done': `${last ? (at / last) * 100 : 0}%` } as React.CSSProperties} />
              <span className="count">{at + 1} / {beats.length}</span>
            </div>
          </section>

          <aside>
            {(story.map?.length ?? 0) > 0 && (
              <section className="match">
                <h3>What stands for what</h3>
                <table>
                  <thead><tr><th scope="col">In real life</th><th scope="col">In the code</th></tr></thead>
                  <tbody>{story.map!.map(([real, code]) => <tr key={real}><td>{real}</td><td><code>{code}</code></td></tr>)}</tbody>
                </table>
              </section>
            )}
            {(story.alsoUsed?.length ?? 0) > 0 && (
              <section>
                <h3>Also used for</h3>
                <ul>{story.alsoUsed!.map((s) => <li key={s}>{s}</li>)}</ul>
              </section>
            )}
          </aside>
        </div>
      </div>
    </dialog>
  )
}
