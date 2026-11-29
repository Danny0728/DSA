import { useEffect, useRef, useState } from 'react'
import { catalog } from './data'
import { Home } from './ui/Home'
import { MenuIcon } from './ui/Icons'
import { Sidebar } from './ui/Sidebar'
import { TopicPage } from './ui/TopicPage'

const route = () => decodeURIComponent(location.hash.replace(/^#\/?/, ''))

export function App() {
  const [slug, setSlug] = useState(route)
  const [menu, setMenu] = useState(false)
  const main = useRef<HTMLElement>(null)
  const topic = catalog.topics.find((t) => t.slug === slug)

  useEffect(() => {
    const go = () => {
      setSlug(route())
      setMenu(false)
      main.current?.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', go)
    return () => window.removeEventListener('hashchange', go)
  }, [])

  useEffect(() => {
    document.title = topic ? `${topic.title} in Go · Godeck` : 'Godeck: Go data structures and algorithms you can watch run'
  }, [topic])

  return (
    <div className={`app ${menu ? 'menu-open' : ''}`}>
      <a className="skip" href="#main" onClick={(e) => { e.preventDefault(); main.current?.focus() }}>Skip to content</a>
      <header className="phone-bar">
        <button className="icon-button" onClick={() => setMenu(!menu)} aria-expanded={menu} aria-controls="sidebar" aria-label={menu ? 'Close topics' : 'Open topics'}>
          <MenuIcon />
        </button>
        <a href="#/" className="phone-brand">Godeck</a>
      </header>
      <Sidebar current={topic?.slug} onPick={() => setMenu(false)} onSearch={() => setMenu(true)} />
      <button className="scrim" aria-hidden tabIndex={-1} onClick={() => setMenu(false)} />
      <main ref={main} id="main" tabIndex={-1}>
        {topic ? <TopicPage key={topic.slug} topic={topic} /> : slug ? <Missing slug={slug} /> : <Home />}
      </main>
    </div>
  )
}

function Missing({ slug }: { slug: string }) {
  return (
    <div className="missing">
      <h1>No topic called “{slug}”</h1>
      <p>It may have been renamed. Search for it, or pick one from the list.</p>
      <a className="button" href="#/">See all topics</a>
    </div>
  )
}
