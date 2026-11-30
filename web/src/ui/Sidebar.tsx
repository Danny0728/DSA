import { useEffect, useMemo, useRef, useState } from 'react'
import { catalog, search } from '../data'
import { Logo, RoomIcon, SearchIcon, ThemeIcon } from './Icons'

export function Sidebar({ current, onPick, onSearch }: { current?: string; onPick: () => void; onSearch: () => void }) {
  const [query, setQuery] = useState('')
  const box = useRef<HTMLInputElement>(null)
  const nav = useRef<HTMLElement>(null)
  const found = useMemo(() => search(query), [query])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement).tagName)
      if ((e.key === '/' && !typing) || (e.key.toLowerCase() === 'k' && (e.metaKey || e.ctrlKey))) {
        e.preventDefault()
        onSearch()
        requestAnimationFrame(() => box.current?.focus())
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onSearch])

  useEffect(() => {
    nav.current?.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' })
  }, [current])

  const links = () => [...(nav.current?.querySelectorAll<HTMLAnchorElement>('a') ?? [])]
  const step = (e: React.KeyboardEvent) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    e.preventDefault()
    const all = links()
    const i = all.indexOf(document.activeElement as HTMLAnchorElement)
    const to = e.key === 'ArrowDown' ? i + 1 : i - 1
    if (to < 0) box.current?.focus()
    else all[Math.min(to, all.length - 1)]?.focus()
  }
  const pick = () => {
    setQuery('')
    onPick()
  }
  const toggleTheme = () => {
    const now = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark'
    document.documentElement.dataset.theme = now
    localStorage.setItem('theme', now)
  }

  return (
    <aside id="sidebar" className="sidebar" onKeyDown={step}>
      <div className="brand-row">
        <a className="brand" href="#/" onClick={pick}><Logo /><span>Godeck</span></a>
        <button className="icon-button" onClick={toggleTheme} aria-label="Switch light or dark theme"><ThemeIcon /></button>
      </div>
      <form
        className="search"
        role="search"
        onSubmit={(e) => {
          e.preventDefault()
          if (query.trim() && found[0]) {
            location.hash = `/${found[0].slug}`
            pick()
          }
        }}
      >
        <SearchIcon />
        <input ref={box} type="search" value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && setQuery('')} placeholder="Search topics" aria-label="Search topics" />
        <kbd>/</kbd>
      </form>
      <nav ref={nav} aria-label="Topics">
        {!query.trim() && catalog.questions.length > 0 && (
          <a className="room-link" href="#/interview" aria-current={current === 'interview' ? 'page' : undefined} onClick={pick}><RoomIcon />Interview room</a>
        )}
        {query.trim() ? (
          <section>
            <p className="result-count" role="status">{found.length === 1 ? '1 match' : `${found.length} matches`}</p>
            <ul>
              {found.map((t) => <Item key={t.slug} topic={t} current={current} onPick={pick} />)}
            </ul>
            {!found.length && <p className="no-match">Try a shorter word, such as “tree” or “sort”.</p>}
          </section>
        ) : (
          catalog.categories.map((c) => {
            const list = catalog.topics.filter((t) => t.category === c.id)
            if (!list.length) return null
            return (
              <section key={c.id} data-color={c.color}>
                <h2><i />{c.title}</h2>
                <ul>{list.map((t) => <Item key={t.slug} topic={t} current={current} onPick={pick} />)}</ul>
              </section>
            )
          })
        )}
      </nav>
    </aside>
  )
}

function Item({ topic, current, onPick }: { topic: (typeof catalog.topics)[number]; current?: string; onPick: () => void }) {
  const color = catalog.categories.find((c) => c.id === topic.category)?.color
  return (
    <li data-color={color}>
      <a href={`#/${topic.slug}`} aria-current={topic.slug === current ? 'page' : undefined} onClick={onPick}>{topic.title}</a>
    </li>
  )
}
