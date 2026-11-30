import { useEffect, useRef, useState } from 'react'
import { catalog } from './data'
import { Question } from './interview/Question'
import { Room } from './interview/Room'
import { Home } from './ui/Home'
import { MenuIcon } from './ui/Icons'
import { Sidebar } from './ui/Sidebar'
import { TopicPage } from './ui/TopicPage'

const route = () => decodeURIComponent(location.hash.replace(/^#\/?/, '')).split('/')
/** The page a path shows. A topic's own dialogs are part of its page. */
const pageOf = ([slug, extra]: string[]) => (slug === 'interview' ? `${slug}/${extra ?? ''}` : slug)

export function App() {
  const [[slug, extra], setPath] = useState(route)
  const before = useRef(pageOf([slug, extra]))
  const [menu, setMenu] = useState(false)
  const main = useRef<HTMLElement>(null)
  const topic = catalog.topics.find((t) => t.slug === slug)
  const inRoom = slug === 'interview' && catalog.questions.length > 0
  const question = inRoom ? catalog.questions.find((q) => q.slug === extra) : undefined

  useEffect(() => {
    const go = () => {
      const path = route()
      setPath(path)
      setMenu(false)
      const page = pageOf(path)
      if (page !== before.current) main.current?.scrollTo(0, 0)
      before.current = page
    }
    window.addEventListener('hashchange', go)
    return () => window.removeEventListener('hashchange', go)
  }, [])

  useEffect(() => {
    document.title = question ? `${question.title} · Interview room · Godeck` : inRoom ? 'Interview room · Godeck' : topic ? `${topic.title} in Go · Godeck` : 'Godeck: Go data structures and algorithms you can watch run'
  }, [topic, question, inRoom])

  return (
    <div className={`app ${menu ? 'menu-open' : ''}`}>
      <a className="skip" href="#main" onClick={(e) => { e.preventDefault(); main.current?.focus() }}>Skip to content</a>
      <header className="phone-bar">
        <button className="icon-button" onClick={() => setMenu(!menu)} aria-expanded={menu} aria-controls="sidebar" aria-label={menu ? 'Close topics' : 'Open topics'}>
          <MenuIcon />
        </button>
        <a href="#/" className="phone-brand">Godeck</a>
      </header>
      <Sidebar current={inRoom ? 'interview' : topic?.slug} onPick={() => setMenu(false)} onSearch={() => setMenu(true)} />
      <button className="scrim" aria-hidden tabIndex={-1} onClick={() => setMenu(false)} />
      <main ref={main} id="main" tabIndex={-1}>
        {question ? <Question key={question.slug} card={question} />
          : inRoom && extra ? <Missing what="question" slug={extra} />
          : inRoom ? <Room />
          : topic ? <TopicPage key={topic.slug} topic={topic} open={extra} />
          : slug ? <Missing what="topic" slug={slug} /> : <Home />}
      </main>
    </div>
  )
}

function Missing({ what, slug }: { what: 'topic' | 'question'; slug: string }) {
  return (
    <div className="missing">
      <h1>No {what} called “{slug}”</h1>
      <p>It may have been renamed. {what === 'topic' ? 'Search for it, or pick one from the list.' : 'The room has the ones that are here now.'}</p>
      <a className="button" href={what === 'topic' ? '#/' : '#/interview'}>{what === 'topic' ? 'See all topics' : 'Back to the room'}</a>
    </div>
  )
}
