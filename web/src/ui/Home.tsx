import { useEffect, useMemo, useRef, useState } from 'react'
import { catalog, categoryOf, recorded } from '../data'
import type { Frame, Topic } from '../types'
import { layoutFrames } from '../viz/layout'
import { Stage } from '../viz/Stage'
import { RoomIcon } from './Icons'

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches

export function Home() {
  const [only, setOnly] = useState<string | null>(null)
  const [showing, setShowing] = useState(0)
  const [hover, setHover] = useState<string | null>(null)
  const topics = only ? catalog.topics.filter((t) => t.category === only) : catalog.topics
  const playable = topics.filter((t) => t.posterFrames.length)
  // One poster plays at a time, so the wall feels alive without being busy.
  const active = hover ?? playable[showing % Math.max(1, playable.length)]?.slug

  return (
    <div className="home">
      <header className="home-head">
        <h1>Watch Go code run</h1>
        <p>Pick a data structure or algorithm. Read its Go code, and watch that same code move beside it, one step at a time. Change the input and run it again.</p>
      </header>
      {catalog.questions.length > 0 && (
        <a className="to-room" href="#/interview"><RoomIcon /><b>Interview room</b><span>Pick the structure, write the Go, then see where it was reported.</span></a>
      )}
      <div className="filters" role="group" aria-label="Filter by category">
        <button aria-pressed={only === null} onClick={() => setOnly(null)}>All {catalog.topics.length}</button>
        {catalog.categories.map((c) => {
          const n = catalog.topics.filter((t) => t.category === c.id).length
          return n ? <button key={c.id} data-color={c.color} aria-pressed={only === c.id} onClick={() => { setOnly(c.id); setShowing(0) }}><i />{c.title}</button> : null
        })}
      </div>
      <ul className="wall">
        {topics.map((t) => (
          <Poster key={t.slug} topic={t} playing={active === t.slug} onDone={() => hover || setShowing((s) => s + 1)} onHover={(on) => setHover(on ? t.slug : null)} />
        ))}
      </ul>
    </div>
  )
}

function Poster({ topic, playing, onDone, onHover }: { topic: Topic; playing: boolean; onDone: () => void; onHover: (on: boolean) => void }) {
  const [full, setFull] = useState<Frame[] | null>(null)
  const [at, setAt] = useState<number | null>(null)
  const done = useRef(onDone)
  done.current = onDone
  const rest = topic.posterFrames.length - 1
  const frames = full ?? topic.posterFrames
  const reel = useMemo(() => (frames.length ? layoutFrames(frames.map((f) => ({ ...f, views: (f.views ?? []).slice(0, 1) }))) : null), [frames])

  useEffect(() => {
    if (!playing || still() || !topic.demos.length) return
    let timer: ReturnType<typeof setTimeout>
    let live = true
    recorded(topic.slug).then((traces) => {
      if (!live) return
      const all = traces[0].frames ?? []
      setFull(all)
      let i = 0
      const tick = () => {
        setAt(i++)
        timer = i < Math.min(all.length, 16) ? setTimeout(tick, 620) : setTimeout(() => { setAt(null); done.current() }, 900)
      }
      tick()
    }, () => live && done.current())
    return () => {
      live = false
      clearTimeout(timer)
      setAt(null)
    }
  }, [playing, topic])

  return (
    <li className="poster" data-color={categoryOf(topic).color}>
      <a href={`#/${topic.slug}`} onMouseEnter={() => onHover(true)} onMouseLeave={() => onHover(false)} onFocus={() => onHover(true)} onBlur={() => onHover(false)}>
        <div className="poster-art">{reel ? <Stage reel={reel} at={at ?? rest} frameless={{ w: 300, h: 230 }} /> : <span className="poster-code" aria-hidden>{'{ }'}</span>}</div>
        <h2>{topic.title}</h2>
        <p>{topic.summary}</p>
      </a>
    </li>
  )
}
