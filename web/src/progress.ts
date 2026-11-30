// The only file that stores what a reader has done. Sign-in can replace the storage here later.
import { add, parse, parseDrafts, review, type Draft, type Outcome, type Saved } from './progress-core.mjs'

const KEY = 'progress'
const DRAFTS = 'drafts'
// Kept here too, so a visit still works where storage is blocked.
let kept: Record<string, Saved> = {}
const all = () => {
  try {
    return (kept = { ...kept, ...parse(localStorage.getItem(KEY)) })
  } catch {
    return kept
  }
}
const keep = (next: Record<string, Saved>) => {
  kept = next
  try {
    localStorage.setItem(KEY, JSON.stringify({ results: kept }))
  } catch { /* blocked or full */ }
}

export const resultOf = (id: string): Saved | null => all()[id] ?? null

export function record(id: string, result: Outcome) {
  keep(add(all(), id, result, Date.now()))
}

/** The saved result of an interview question. */
export const questionResult = (slug: string) => resultOf(`interview/${slug}`)

/** Saves an interview question's result. Before is what was saved when this visit began. */
export function recordReview(slug: string, result: Outcome, before: Saved | null) {
  keep({ ...all(), [`interview/${slug}`]: review(before, result, Date.now()) })
}

// Drafts live here only where storage is blocked or full.
let unsaved: Record<string, Draft> | null = null
const drafts = () => {
  if (unsaved) return unsaved
  try {
    return parseDrafts(localStorage.getItem(DRAFTS))
  } catch {
    return (unsaved = {})
  }
}
const keepDrafts = (next: Record<string, Draft>) => {
  try {
    if (unsaved) unsaved = next
    else localStorage.setItem(DRAFTS, JSON.stringify(next))
  } catch {
    unsaved = next
  }
}

export const draftOf = (slug: string): Draft | null => drafts()[slug] ?? null
export const saveDraft = (slug: string, draft: Draft) => keepDrafts({ ...drafts(), [slug]: draft })
export function dropDraft(slug: string) {
  const { [slug]: _, ...rest } = drafts()
  keepDrafts(rest)
}
