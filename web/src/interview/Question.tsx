import { useEffect, useMemo, useRef, useState } from 'react'
import { Editor } from '../check/Editor'
import { supported } from '../check/runner'
import { useChecker } from '../check/useChecker'
import { CheckStatus } from '../check/Verdict'
import { catalog } from '../data'
import { highlight } from '../highlight'
import { draftOf, dropDraft, questionResult, recordReview, saveDraft } from '../progress'
import { outcome, type Outcome } from '../progress-core.mjs'
import type { QuestionCard, QuestionPage, Source } from '../types'
import { dueIn, next } from './rules.mjs'

const MINUTES = 25
const FILE = 'answer.go'
const SAYS: Record<Outcome, string> = { solved: 'Solved', hints: 'Needed hints', missed: 'Missed' }

const loading = new Map<string, Promise<QuestionPage>>()
function load(slug: string): Promise<QuestionPage> {
  let p = loading.get(slug)
  if (!p) {
    p = fetch(`questions/${slug}.json`).then((r) => {
      if (!r.ok) throw new Error()
      return r.json()
    })
    p.catch(() => loading.delete(slug))
    loading.set(slug, p)
  }
  return p
}

/** The visit on screen for each question. A check that ends after its own visit does belongs to this one. */
const visits = new Map<string, () => void>()

export const slugs = catalog.questions.map((q) => q.slug)

export function Question({ card }: { card: QuestionCard }) {
  const [page, setPage] = useState<QuestionPage | null>(null)
  const [failed, setFailed] = useState(false)
  const title = useRef<HTMLHeadingElement>(null)
  const fetchPage = () => {
    setFailed(false)
    load(card.slug).then(setPage, () => setFailed(true))
  }

  useEffect(() => {
    fetchPage()
    // The button that led here is gone, so the keyboard would start over at the top of the site.
    if (document.activeElement === document.body) title.current!.focus({ preventScroll: true })
  }, [])

  return (
    <article className="question" data-color="yellow">
      <header>
        <p className="crumb"><a href="#/interview">Interview room</a></p>
        <h1 ref={title} tabIndex={-1}>{card.title}</h1>
        <p className="level">{card.level}</p>
      </header>
      {failed && (
        <div className="part">
          <p className="note">Could not load this question. Check your connection.</p>
          <div className="choices"><button onClick={fetchPage}>Try again</button></div>
        </div>
      )}
      {page && <Play card={card} page={page} />}
    </article>
  )
}

function shuffled<T>(list: T[]): T[] {
  const out = [...list]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

function Play({ card, page }: { card: QuestionCard; page: QuestionPage }) {
  const { slug } = card
  const [options] = useState(() => shuffled(page.options))
  // What was saved before this visit, so opening the answer can be taken back.
  const [before] = useState(() => questionResult(slug))
  const [start] = useState(() => draftOf(slug) ?? { text: page.starter, picked: false, hints: 0 })
  const now = useRef({ ...start, ended: null as Outcome | null })
  const [, redraw] = useState(0)
  const [tried, setTried] = useState<string[]>([])
  const [shown, setShown] = useState(false)
  const answer = useRef<HTMLHeadingElement>(null)
  const { text, picked, hints, ended } = now.current
  const right = page.options.find((o) => o.right)!
  const last = picked ? right : page.options.find((o) => o.pick === tried.at(-1))

  const change = (to: Partial<typeof start>) => {
    now.current = { ...now.current, ...to }
    const { text, picked, hints, ended } = now.current
    if (!ended) saveDraft(slug, { text, picked, hints })
    redraw((n) => n + 1)
  }
  const end = (result: Outcome) => {
    now.current = { ...now.current, ended: result }
    recordReview(slug, result, before)
    dropDraft(slug)
    redraw((n) => n + 1)
  }
  const passed = () => now.current.ended || end(outcome({ hints: now.current.hints, shown: false }))
  useEffect(() => {
    visits.set(slug, passed)
    return () => void (visits.get(slug) === passed && visits.delete(slug))
  }, [])
  const checker = useChecker(
    () => [{ name: FILE, text: now.current.text + '\n' }],
    page.check,
    // Passing after the answer was opened stays Missed.
    () => now.current.ended || (visits.get(slug) ?? passed)(),
  )
  const { phase, result, busy } = checker
  const errors = useMemo(() => new Map(result?.kind === 'compile' ? result.errors.map((e) => [e.line, e.text]) : []), [result])

  const pick = (o: QuestionPage['options'][number]) => {
    if (picked) return
    if (o.right) change({ picked: true })
    else setTried([...tried.filter((t) => t !== o.pick), o.pick])
  }
  const edit = (text: string) => {
    change({ text })
    checker.clear()
  }
  const show = () => {
    setShown(true)
    end('missed')
  }
  useEffect(() => {
    if (!shown) return
    answer.current!.focus({ preventScroll: true })
    answer.current!.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }, [shown])

  return (
    <>
      <section className="part" aria-label="The situation">
        <p className="situation">{page.situation}</p>
        <dl className="sample">
          <div><dt>For example</dt><dd>{page.example.in}</dd></div>
          <div><dt>gives</dt><dd>{page.example.out}</dd></div>
        </dl>
      </section>

      <section className="part" aria-labelledby="reach">
        <h2 id="reach">What would you reach for?</h2>
        <div className="options" role="group" aria-labelledby="reach">
          {options.map((o) => {
            const state = picked && o.right ? 'right' : tried.includes(o.pick) ? 'wrong' : ''
            return <button key={o.pick} className={state} aria-pressed={!!state} aria-disabled={picked} onClick={() => pick(o)}>{o.pick}</button>
          })}
        </div>
        <p className="why" role="status">{last && <>{last.why}{!picked && <> Pick again.</>}</>}</p>
      </section>

      <p className="unseen" role="status">{ended ? 'The answer is below.' : hints ? `Hint ${hints}: ${page.hints[hints - 1]}` : picked ? 'Next: Try it.' : ''}</p>

      {picked && (
        <section className="part try" aria-labelledby="try">
          <div className="part-head">
            <h2 id="try">Try it</h2>
            <Timer done={!!ended} />
          </div>
          <section className="code" aria-label="Go code">
            <div className="code-bar">
              <div className="tabs"><span>{FILE}</span></div>
              {phase !== 'check' && text !== page.starter && <button className="code-link" onClick={() => edit(page.starter)}>Start over</button>}
            </div>
            <Editor name={FILE} text={text} now={null} errors={errors} locked={phase === 'check'} onChange={edit} />
          </section>
          <section className="verdict" aria-label="Check">
            {hints > 0 && <ol className="hints">{page.hints.slice(0, hints).map((h) => <li key={h}>{h}</li>)}</ol>}
            <CheckStatus
              checker={checker} files={1}
              passed={(n) => `It passes all ${n} checks. They can’t prove its Big O, so compare it with the answer.`}
              slow={(name) => `Took too long on ${name}. Is there a loop that never ends, or is it doing too much work?`}
            />
            {phase !== 'ask' && (
              <>
                {!supported() && <p className="note">This browser can’t run Go code. You can still read the hints and the answer.</p>}
                <div className="choices">
                  {supported() && <button onClick={checker.press} aria-disabled={busy}>Check my code</button>}
                  {!ended && hints < page.hints.length && <button className="quiet" onClick={() => change({ hints: hints + 1 })}>Give me a hint</button>}
                  {!ended && <button className="quiet" onClick={show}>Show the answer</button>}
                </div>
              </>
            )}
          </section>
        </section>
      )}

      {ended && (
        <>
          <section className="part" aria-labelledby="answer">
            <h2 id="answer" ref={answer} tabIndex={-1}>One answer</h2>
            <Code text={page.answer} />
            <dl className="costs" aria-label="Complexity">{page.cost.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
            {page.letters.length > 0 && <ul className="letters" aria-label="What the letters mean">{page.letters.map(([word, meaning]) => <li key={word}><b>{word}</b> = {meaning}</li>)}</ul>}
            <p className="why">{page.why}</p>
          </section>

          <section className="part" aria-labelledby="pushes">
            <h2 id="pushes">The interviewer pushes back</h2>
            <ul className="pushes">{page.followUps.map((f) => <FollowUp key={f.ask} {...f} />)}</ul>
          </section>

          <section className="part reports" aria-labelledby="reported">
            <h2 id="reported">Where this was reported</h2>
            <ul>{page.sources.map((s) => <li key={s.link + s.company}><Report source={s} /></li>)}</ul>
            <p>
              {page.sources.length === 1 ? '1 report.' : `${page.sources.length} reports.`}
              {page.knownAs && <> Also known as <a href={page.knownAs.link} target="_blank" rel="noreferrer">{page.knownAs.name}</a>.</>}
            </p>
            <p className="related">
              <span>Learn it here:</span>
              {card.topics.map((t) => <a key={t} href={`#/${t}`}>{catalog.topics.find((k) => k.slug === t)!.title}</a>)}
            </p>
          </section>

          <section className="part ending" aria-label="Your result">
            <p className="note" role="status">{ending(slug, ended)}</p>
            <div className="choices">
              <NextButton slug={slug} />
              {shown && ended === 'missed' && <button className="quiet" onClick={() => end(outcome({ hints, shown: false }))}>I solved it on paper</button>}
            </div>
          </section>
        </>
      )}
    </>
  )
}

function ending(slug: string, ended: Outcome) {
  const saved = questionResult(slug)
  if (!saved?.step) return SAYS[ended]
  const days = dueIn(saved, Date.now())
  return `${SAYS[ended]}. Back in ${days === 1 ? '1 day' : `${days} days`}.`
}

function NextButton({ slug }: { slug: string }) {
  if (slugs.length < 2) return <button onClick={() => (location.hash = '/interview')}>Back to the room</button>
  return <button onClick={() => (location.hash = `/interview/${next(slugs, questionResult, Date.now(), slug)}`)}>Next question</button>
}

function Timer({ done }: { done: boolean }) {
  const [until, setUntil] = useState<number | null>(null)
  const [left, setLeft] = useState(0)
  useEffect(() => {
    if (until === null || done) return
    const tick = () => setLeft(Math.max(0, Math.ceil((until - Date.now()) / 1000)))
    tick()
    const timer = setInterval(tick, 250)
    return () => clearInterval(timer)
  }, [until, done])

  if (done) return null
  if (until === null) return <button className="timer" onClick={() => { setLeft(MINUTES * 60); setUntil(Date.now() + MINUTES * 60_000) }}>Time me: {MINUTES} minutes</button>
  return (
    <div className="timer">
      {left > 0 && <span role="timer">{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</span>}
      {left > 0 && <button onClick={() => setUntil(null)}>Stop the timer</button>}
      <span role="status">{left === 0 && `${MINUTES} minutes are up. Keep going if you like.`}</span>
    </div>
  )
}

function Code({ text }: { text: string }) {
  const rows = useMemo(() => highlight(text.split('\n')), [text])
  return (
    <div className="code">
      <div className="code-scroll" tabIndex={0} role="region" aria-label="The answer in Go">
        <pre>
          <code>
            {rows.map((tokens, i) => (
              <div key={i} className="row">
                <span className="num">{i + 1}</span>
                <span className="src">
                  {tokens.map(([k, t], j) => <span key={j} className={`t-${k}`}>{t}</span>)}
                  {!tokens.length && ' '}
                </span>
              </div>
            ))}
          </code>
        </pre>
      </div>
    </div>
  )
}

function FollowUp({ ask, say }: { ask: string; say: string }) {
  const [open, setOpen] = useState(false)
  return (
    <li>
      <p className="ask">{ask}</p>
      {!open && <div className="choices"><button className="quiet" onClick={() => setOpen(true)}>What I’d say</button></div>}
      <p className="why" role="status">{open && say}</p>
    </li>
  )
}

const month = (date: string) => new Date(`${date}-15`).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })

function Report({ source: s }: { source: Source }) {
  const what = `${s.kind === 'candidate' ? 'First-hand report' : 'Report'} on ${s.site}`
  return (
    <>
      <b>{s.company}</b>, {[s.role, s.outcome?.toLowerCase(), month(s.date)].filter(Boolean).join(', ')}.{' '}
      {s.dead ? what : <a href={s.link} target="_blank" rel="noreferrer">{what}</a>}.
      {s.kind === 'compiled' && ' Collected by someone else, not first-hand.'}
      {s.dead && ' Link no longer works.'}
    </>
  )
}
