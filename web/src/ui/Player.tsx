import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Frame, Trace } from '../types'
import { layoutFrames } from '../viz/layout'
import { Stage } from '../viz/Stage'
import { NextIcon, PauseIcon, PlayIcon, PrevIcon, ReplayIcon } from './Icons'

const SPEEDS = [0.5, 1, 2, 4]

/** Steps through a recorded run. */
export function usePlayer(start: Trace | null = null) {
  const [trace, setTrace] = useState(start)
  const [at, setAt] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState(1)
  const frames = trace?.frames ?? []
  const last = Math.max(0, frames.length - 1)
  const now = Math.min(at, last)
  const frame: Frame | undefined = frames[now]
  const reel = useMemo(() => (frames.length ? layoutFrames(frames) : null), [trace])

  const show = useCallback((t: Trace, play: boolean) => {
    setTrace(t)
    setAt(0)
    setPlaying(play && (t.frames?.length ?? 0) > 1)
  }, [])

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
  const pause = useCallback(() => setPlaying(false), [])
  const faster = () => setSpeed(SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length])

  return { trace, frames, frame, reel, at: now, last, playing, speed, show, go, toggle, pause, faster }
}

export function Player({ player, onPlay, errorAtEnd, children }: { player: ReturnType<typeof usePlayer>; onPlay?: () => void; errorAtEnd?: boolean; children?: ReactNode }) {
  const { trace, frames, frame, reel, at, last, playing, speed, go, toggle, faster } = player
  const vars = [...(frame?.vars ?? []), ...(frame?.views ?? []).flatMap((v) => (v.tags ?? []).filter((t) => t.at === '' && !t.label.startsWith('\0')).map((t) => ({ k: t.label, v: 'nil' })))]
  const printed = (trace?.out ?? '').slice(0, frame?.out ?? 0)
  const finished = last > 0 && at >= last && !playing
  return (
    <>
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
        {children || (
          <>
            {trace?.error && (!errorAtEnd || at >= last) && <p className="problem" role="alert">{sentence(trace.error)}</p>}
            <p className="note" aria-live="polite">{frame?.note}</p>
            {(vars.length > 0 || printed) && (
              <ul className="vars">
                {vars.map((v) => <li key={v.k}><span>{v.k}</span> {v.v}</li>)}
                {printed && <li className="printed"><span>printed</span> {printed.trim().replace(/\s*\n\s*/g, ' / ')}</li>}
              </ul>
            )}
          </>
        )}
      </div>

      <div className="transport">
        <button className="play" onClick={onPlay ?? toggle} disabled={last === 0} aria-label={playing ? 'Pause' : finished ? 'Play again' : 'Play'}>{playing ? <PauseIcon /> : finished ? <ReplayIcon /> : <PlayIcon />}</button>
        <button className="icon-button" onClick={() => go(at - 1)} disabled={at === 0} aria-label="Step back"><PrevIcon /></button>
        <button className="icon-button" onClick={() => go(at + 1)} disabled={at >= last} aria-label="Step forward"><NextIcon /></button>
        <input type="range" min={0} max={last} value={at} disabled={last === 0} onChange={(e) => go(Number(e.target.value))} aria-label="Step" style={{ '--done': `${last ? (at / last) * 100 : 0}%` } as React.CSSProperties} />
        <span className="count">{frames.length ? `${at + 1} / ${frames.length}` : '0 / 0'}</span>
        <button className="speed" onClick={faster} aria-label={`Speed ${speed} times. Change speed`}>{speed}×</button>
      </div>
    </>
  )
}

const sentence = (s: string) => (/[.!?]$/.test(s) ? s : `${s}.`)
