import { useState } from 'react'
import { catalog } from '../data'
import { questionResult } from '../progress'
import type { QuestionCard } from '../types'
import { counts, dueIn, next, status, type Status } from './rules.mjs'

const FILTERS = [['all', 'All'], ['new', 'Not tried'], ['redo', 'To redo'], ['solved', 'Solved']] as const
type Filter = (typeof FILTERS)[number][0]
const shows: Record<Filter, Status[]> = { all: ['new', 'due', 'later', 'solved'], new: ['new'], redo: ['due', 'later'], solved: ['solved'] }

export function Room() {
  const [only, setOnly] = useState<Filter>('all')
  const now = Date.now()
  const slugs = catalog.questions.map((q) => q.slug)
  const n = counts(slugs, questionResult, now)
  const list = catalog.questions.filter((q) => shows[only].includes(status(questionResult(q.slug), now)))

  return (
    <div className="room" data-color="yellow">
      <header>
        <h1>Interview room</h1>
        <p>Reported by candidates in public posts. Not confirmed by the companies.</p>
        {slugs.length > 0 && <button className="button" onClick={() => (location.hash = `/interview/${next(slugs, questionResult, Date.now(), null)}`)}>Give me one</button>}
      </header>
      <div className="filters" role="group" aria-label="Filter by your result">
        {FILTERS.map(([id, name]) => <button key={id} aria-pressed={only === id} onClick={() => setOnly(id)}>{name} {n[id]}</button>)}
      </div>
      <ul className="cards">
        {list.map((q) => <Card key={q.slug} card={q} now={now} />)}
      </ul>
      {!list.length && <p className="nothing">Nothing here yet.</p>}
    </div>
  )
}

function Card({ card, now }: { card: QuestionCard; now: number }) {
  const saved = questionResult(card.slug)
  const is = status(saved, now)
  const days = saved && is === 'later' ? dueIn(saved, now) : 0
  const says = { new: 'Not tried', solved: 'Solved', due: 'Redo now', later: `Redo in ${days === 1 ? '1 day' : `${days} days`}` }[is]
  return (
    <li>
      <a className={`is-${is}`} href={`#/interview/${card.slug}`}>
        <p className="level">{card.level}</p>
        <h2>{card.title}</h2>
        {saved && <p>{card.companies.join(', ')}</p>}
        <p className="state">{says}</p>
      </a>
    </li>
  )
}
