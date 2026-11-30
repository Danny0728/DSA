// The Interview room's rules, apart from its pages.
import { dueAt } from '../progress-core.mjs'

const DAY = 86_400_000

/** @returns {'new' | 'due' | 'later' | 'solved'} */
export function status(saved, now) {
  if (!saved) return 'new'
  const due = dueAt(saved)
  if (due === null) return saved.result === 'solved' ? 'solved' : 'due'
  return due <= now ? 'due' : 'later'
}

/** Whole days until it comes back. */
export const dueIn = (saved, now) => Math.max(0, Math.ceil((dueAt(saved) - now) / DAY))

/** How many questions each filter shows. */
export function counts(slugs, savedOf, now) {
  const of = { all: slugs.length, new: 0, redo: 0, solved: 0 }
  for (const slug of slugs) {
    const s = status(savedOf(slug), now)
    of[s === 'due' || s === 'later' ? 'redo' : s]++
  }
  return of
}

/** What to answer next: the one overdue for longest, then a new one, then any. Never the current one. */
export function next(slugs, savedOf, now, current, random = Math.random) {
  const others = slugs.filter((s) => s !== current)
  const due = others.filter((s) => status(savedOf(s), now) === 'due').sort((a, b) => (dueAt(savedOf(a)) ?? 0) - (dueAt(savedOf(b)) ?? 0))
  if (due.length) return due[0]
  const fresh = others.filter((s) => status(savedOf(s), now) === 'new')
  const from = fresh.length ? fresh : others
  return from.length ? from[Math.floor(random() * from.length)] : null
}
