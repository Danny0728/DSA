import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { categoryOf } from '../data'
import type { Topic } from '../types'
import { CloseIcon, NextIcon, PauseIcon, PlayIcon, PrevIcon, ReplayIcon, VoiceIcon } from '../ui/Icons'
import { Board } from './Board'
import { useNarrator } from './narrator'
import { playStory, type Beat, type Choice } from './story.mjs'

/** Long enough to read the line and watch what moves. */
const pause = (say: string) => Math.max(2600, 1300 + say.length * 42)

export function UseCase({ topic, onClose }: { topic: Topic; onClose: () => void }) {
  const story = topic.useCase!
  const beats = useMemo(() => playStory(story), [story])
  const last = beats.length - 1
  // One list for the board, so a wrong move keeps the camera and sizes of the main story.
  const all = useMemo(() => [...beats, ...beats.flatMap((b) => b.choose.flatMap((c) => c.wrong ?? []))], [beats])
  const [at, setAt] = useState(0)
  const [playing, setPlaying] = useState(() => !matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [detour, setDetour] = useState<{ choice: Choice; at: number } | null>(null)
  const [wrongTurns, setWrongTurns] = useState(0)
  const [answered, setAnswered] = useState<number[]>([])
  const [voice, setVoice] = useState(() => localStorage.getItem('voice') !== 'off')
  const [touched, setTouched] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    dialog.current!.showModal()
    dialog.current!.querySelector<HTMLElement>('.play')!.focus()
  }, [])

  const path = detour?.choice.wrong ?? beats
  const now = detour ? detour.at : at
  const beat = path[now]
  const atEnd = now >= path.length - 1
  const sound = (b?: Beat) => b?.recording ? `voice/${topic.slug}/${b.recording}.mp3` : undefined
  const telling = useNarrator({ text: beat.narrate, src: sound(beat), next: sound(path[now + 1]) }, `${detour?.choice.pick ?? ''}${at}.${now}`, voice && (playing || touched))

  useEffect(() => {
    if (!playing || beat.choose.length) return
    const next = () => {
      if (!atEnd) return detour ? setDetour({ ...detour, at: now + 1 }) : setAt(at + 1)
      setPlaying(false)
      setTouched(true)
    }
    // Wait for the narrator, but never forever: some browsers do not report the end.
    const wait = telling === 'done' ? 500 : telling === 'speaking' ? pause(beat.narrate) * 2.5 : pause(voice && beat.narrate.length > beat.say.length ? beat.narrate : beat.say) + (voice ? 700 : 0)
    const t = setTimeout(next, wait)
    return () => clearTimeout(t)
  }, [playing, at, now, atEnd, beat, detour, telling, voice])

  const go = useCallback((to: number) => {
    setPlaying(false)
    setTouched(true)
    setDetour(null)
    setAt(Math.max(0, Math.min(last, to)))
  }, [last])
  const forward = () => {
    if (!detour) return go(at + 1)
    if (atEnd) return go(at)
    setPlaying(false)
    setTouched(true)
    setDetour({ ...detour, at: now + 1 })
  }
  const back = () => {
    if (!detour || now === 0) return go(detour ? at : at - 1)
    setPlaying(false)
    setTouched(true)
    setDetour({ ...detour, at: now - 1 })
  }
  const toggle = () => {
    setTouched(false)
    if (!playing && atEnd) {
      setDetour(null)
      if (!detour) {
        setAt(0)
        setWrongTurns(0)
        setAnswered([])
      }
    }
    setPlaying(!playing)
  }
  const pick = (id: string) => {
    const choice = beat.choose.find((c) => c.pick === id)
    if (!choice) return
    setPlaying(true)
    if (choice.wrong) {
      setWrongTurns(wrongTurns + 1)
      setDetour({ choice, at: 0 })
    } else {
      setAnswered([...answered, at])
      setAt(Math.min(last, at + 1))
    }
    // The button that was pressed is gone now.
    dialog.current!.querySelector<HTMLElement>('.play')!.focus()
  }
  const toggleVoice = () => {
    localStorage.setItem('voice', voice ? 'off' : 'on')
    setVoice(!voice)
  }
  const onKey = (e: React.KeyboardEvent) => {
    const el = e.target as HTMLElement
    if (e.metaKey || e.ctrlKey || e.altKey || el.tagName === 'INPUT') return
    if (e.key === 'ArrowRight') forward()
    else if (e.key === 'ArrowLeft') back()
    else if (e.key === ' ' && el.tagName !== 'BUTTON') toggle()
    else return
    e.preventDefault()
  }

  const finished = atEnd && !playing
  const played = beats.some((b) => b.choose.length) && beats.every((b, i) => !b.choose.length || answered.includes(i))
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
          <section className={`show ${detour ? 'is-wrong' : ''}`} aria-label="What happens">
            <Board beats={all} at={all.indexOf(beat)} arrows={story.arrows !== false} label={beat.say} onPick={pick} />
            <div className="caption">
              <p className="note" aria-live="polite">{beat.say}</p>
              {beat.code && <p className="usecase-code"><span>In code</span> <code>{beat.code}</code></p>}
              {beat.choose.length > 0 && <div className="choices" role="group" aria-label="Your move">{beat.choose.map((c) => <button key={c.pick} onClick={() => pick(c.pick)}>{c.label}</button>)}</div>}
              {detour && atEnd && <div className="choices"><button onClick={() => go(at)}>Rewind and choose again</button></div>}
              {!detour && atEnd && played && <p className="turns">{wrongTurns === 0 ? 'No wrong turns.' : `Wrong turns: ${wrongTurns}.`}</p>}
            </div>
            <div className="transport">
              <button className="play" onClick={toggle} aria-label={playing ? 'Pause' : finished ? 'Play again' : 'Play'}>{playing ? <PauseIcon /> : finished ? <ReplayIcon /> : <PlayIcon />}</button>
              <button className="icon-button" onClick={back} disabled={at === 0 && !detour} aria-label="Step back"><PrevIcon /></button>
              <button className="icon-button" onClick={forward} disabled={at >= last} aria-label="Step forward"><NextIcon /></button>
              <input type="range" min={0} max={last} value={at} onChange={(e) => go(Number(e.target.value))} aria-label="Step" style={{ '--done': `${last ? (at / last) * 100 : 0}%` } as React.CSSProperties} />
              <span className="count">{at + 1} / {beats.length}</span>
              <button className="icon-button" onClick={toggleVoice} aria-pressed={voice} aria-label="Narrator" title={voice ? 'Turn the narrator off' : 'Turn the narrator on'}><VoiceIcon on={voice} /></button>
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
