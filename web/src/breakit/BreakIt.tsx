import { useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { catalog, categoryOf } from '../data'
import { Editor } from '../check/Editor'
import { supported } from '../check/runner'
import { useChecker } from '../check/useChecker'
import { CheckStatus } from '../check/Verdict'
import { record, resultOf } from '../progress'
import { outcome } from '../progress-core.mjs'
import type { Break, Breaks, Topic } from '../types'
import { CloseIcon } from '../ui/Icons'
import { Player, usePlayer } from '../ui/Player'
import { idOf, lineAfterRemoval, pick, without } from './puzzle.mjs'

/** What the reader has done on a puzzle. Kept while the page is open, so closing the dialog loses nothing. */
interface Draft { id: string; texts: string[]; hints: number; shown: boolean; passed: boolean }
const drafts = new Map<string, Draft>()

const loading = new Map<string, Promise<Breaks>>()
function load(slug: string): Promise<Breaks> {
  let p = loading.get(slug)
  if (!p) {
    p = fetch(`breaks/${slug}.json`).then((r) => {
      if (!r.ok) throw new Error()
      return r.json()
    })
    p.catch(() => loading.delete(slug))
    loading.set(slug, p)
  }
  return p
}

export function BreakIt({ topic, onClose }: { topic: Topic; onClose: () => void }) {
  const [data, setData] = useState<Breaks | null>(null)
  const [failed, setFailed] = useState(false)
  // Null once every puzzle here is solved.
  const [current, setCurrent] = useState<{ id: string; round: number } | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const lines = (b: Break) => topic.files.find((f) => f.name === b.file)?.lines ?? []
  const puzzles = useMemo(() => new Map((data?.breaks ?? []).map((b) => [idOf(topic.slug, b, lines(b)), b])), [data])

  const start = (d: Breaks | null = data) => {
    drafts.delete(topic.slug)
    const ids = (d?.breaks ?? []).map((b) => idOf(topic.slug, b, lines(b)))
    const id = pick(ids, resultOf, current?.id ?? null)
    setCurrent(id ? { id, round: (current?.round ?? 0) + 1 } : null)
  }
  const again = () => {
    const ids = [...puzzles.keys()]
    setCurrent({ id: pick(ids, () => null, null)!, round: 1 })
  }
  const fetchData = () => {
    setFailed(false)
    load(topic.slug).then((d) => {
      setData(d)
      const kept = drafts.get(topic.slug)?.id
      if (kept && d.breaks.some((b) => idOf(topic.slug, b, lines(b)) === kept)) setCurrent({ id: kept, round: 1 })
      else start(d)
    }, () => setFailed(true))
  }

  useEffect(() => {
    dialog.current!.showModal()
    fetchData()
  }, [])

  return (
    <dialog
      ref={dialog} className="usecase breakit" data-color={categoryOf(topic).color} aria-labelledby="breakit-title"
      onCancel={(e) => { e.preventDefault(); onClose() }}
    >
      <div className="usecase-in">
        <header>
          <div>
            <p className="usecase-kind">{topic.title}</p>
            <h2 id="breakit-title">One line is missing</h2>
            <p>Watch what goes wrong, then fix the code. Any fix that passes the checks counts.</p>
          </div>
          <button className="icon-button" onClick={onClose} aria-label="Close"><CloseIcon /></button>
        </header>
        {failed && (
          <div className="breakit-end">
            <p className="note">Could not load this puzzle. Check your connection.</p>
            <button className="button" onClick={fetchData}>Try again</button>
          </div>
        )}
        {data && current && <Puzzle key={`${current.id} ${current.round}`} topic={topic} id={current.id} b={puzzles.get(current.id)!} checkText={data.check} onNext={() => start()} />}
        {data && !current && (
          <div className="breakit-end">
            <p className="note">You’ve found all {data.breaks.length} missing lines in {topic.title}.</p>
            <button className="button" autoFocus onClick={again}>Play them again</button>
            {catalog.questions.length > 0 && <a href="#/interview">Try the Interview room</a>}
          </div>
        )}
      </div>
    </dialog>
  )
}

function Puzzle({ topic, id, b, checkText, onNext }: { topic: Topic; id: string; b: Break; checkText: string; onNext: () => void }) {
  const broken = useMemo(() => topic.files.map((f) => (f.name === b.file ? without(f.lines, b.line) : f.lines).join('\n')), [topic, b])
  const draft = useRef<Draft>(null!)
  if (!draft.current) {
    const kept = drafts.get(topic.slug)
    draft.current = kept?.id === id ? kept : { id, texts: broken, hints: 0, shown: false, passed: false }
    drafts.set(topic.slug, draft.current)
  }
  const [, redraw] = useReducer((n: number) => n + 1, 0)
  const [tab, setTab] = useState(0)
  const [watched, setWatched] = useState(false)
  const { texts, hints, shown, passed } = draft.current
  const home = topic.files.findIndex((f) => f.name === b.file)
  const checker = useChecker(
    () => topic.files.map((f, i) => ({ name: f.name, text: draft.current.texts[i] + '\n' })),
    checkText,
    (checked) => {
      record(id, outcome(draft.current))
      draft.current.passed = true
      if (drafts.get(topic.slug) === draft.current && draft.current.texts.every((t, i) => t + '\n' === checked[i].text)) drafts.delete(topic.slug)
    },
  )
  const { phase, result, busy } = checker

  const player = usePlayer(b.trace)
  const { frame, last, at, playing, show, pause } = player
  const waiting = last > 0 && !watched && at === 0 && !playing
  const spot = useMemo(() => {
    const file = topic.files.findIndex((f) => frame?.file === `${topic.slug}/${f.name}`)
    const line = topic.files[file]?.map[frame!.line]
    return line ? { file, line: file === home ? lineAfterRemoval(line, b.line) : line } : null
  }, [frame, topic, home, b])
  const follow = !waiting && spot && texts[spot.file] === broken[spot.file] ? spot : null
  useEffect(() => {
    if (follow && playing) setTab(follow.file)
  }, [follow?.file, playing])
  useEffect(() => {
    if (result?.kind !== 'compile') return
    const file = topic.files.findIndex((f) => f.name === result.errors[0].file)
    if (file >= 0) setTab(file)
  }, [result])

  const watch = () => {
    setWatched(true)
    show(b.trace, true)
  }
  const edit = (text: string) => {
    pause()
    draft.current.texts = texts.map((t, i) => (i === tab ? text : t))
    checker.clear()
    redraw()
  }
  const reset = () => {
    draft.current.texts = broken
    checker.clear()
    redraw()
  }
  const help = () => {
    setTab(home)
    if (hints < 2) draft.current.hints = hints + 1
    else {
      draft.current.shown = true
      record(id, 'missed')
    }
    redraw()
  }
  const press = () => {
    if (busy) return
    pause()
    checker.press()
  }

  const errors = useMemo(() => new Map(result?.kind === 'compile' ? result.errors.filter((e) => e.file === topic.files[tab].name).map((e) => [e.line, e.text]) : []), [result, tab])
  const anyHelp = hints > 0 || shown

  return (
    <div className="usecase-body">
      <div className="fix">
        <section className="code" aria-label="Go code">
          <div className="code-bar">
            <div className="tabs" role="group" aria-label="Files">
              {topic.files.map((f, i) => <button key={f.name} aria-pressed={i === tab} onClick={() => setTab(i)}>{f.name}</button>)}
            </div>
            {phase !== 'check' && texts.some((t, i) => t !== broken[i]) && <button className="code-link" onClick={reset}>Undo my changes</button>}
          </div>
          <Editor key={tab} name={topic.files[tab].name} text={texts[tab]} now={follow?.file === tab ? follow.line : null} errors={errors} locked={phase === 'check'} onChange={edit} />
        </section>

        <section className="verdict" aria-label="Check">
          {anyHelp && (
            <ul className="hints" aria-live="polite">
              {hints > 0 && <li>It’s in <code>{b.func}</code>.</li>}
              {hints > 1 && <li>Look near line {Math.max(1, b.line - 1)}.</li>}
              {shown && <li>After line {b.line - 1}, put back <code>{topic.files[home].lines[b.line - 1].trim()}</code>. Without it, this check fails: {b.fails}.</li>}
            </ul>
          )}
          <CheckStatus checker={checker} files={topic.files.length} passed={(n) => `Fixed. It passes all ${n} checks.`} slow={(name) => `Took too long on ${name}. Is there a loop that never ends?`} />
          {phase !== 'ask' && (
            <>
              {!supported() && <p className="note">This browser can’t run Go code. You can still watch it break and see the answer.</p>}
              <div className="choices">
                {supported() && <button onClick={press} aria-disabled={busy}>Check my code</button>}
                {!passed && !shown && <button className="quiet" onClick={help}>{hints === 0 ? 'Give me a hint' : hints === 1 ? 'Another hint' : 'Show the line'}</button>}
                {(passed || shown) && !busy && <button className={passed ? '' : 'quiet'} onClick={onNext}>Another one</button>}
              </div>
            </>
          )}
        </section>
      </div>

      <section className="show" aria-label="The broken run">
        <Player player={player} onPlay={waiting ? watch : undefined} errorAtEnd>
          {waiting && (
            <>
              <p className="note">{topic.demos[b.demo]?.name ? `Run “${topic.demos[b.demo].name}” without the line.` : 'Run it without the line.'}</p>
              <div className="choices"><button autoFocus onClick={watch}>Watch it break</button></div>
            </>
          )}
        </Player>
      </section>
    </div>
  )
}
