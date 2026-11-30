const RESULTS = ['solved', 'hints', 'missed']

const DAY = 86_400_000

/** @returns {Record<string, import('./progress-core.mjs').Saved>} */
export function parse(text) {
  try {
    const { results } = JSON.parse(text)
    if (typeof results !== 'object' || Array.isArray(results)) return {}
    return Object.fromEntries(Object.entries(results ?? {}).filter(([, r]) => RESULTS.includes(r?.result) && typeof r.at === 'number').map(([id, r]) => [id, { result: r.result, at: r.at, ...((r.step === 1 || r.step === 2) && { step: r.step }) }]))
  } catch {
    return {}
  }
}

export const add = (results, id, result, at) => ({ ...results, [id]: { result, at } })

/** What the help taken says about a solved one. */
export const outcome = ({ hints, shown }) => (shown ? 'missed' : hints ? 'hints' : 'solved')

/** When it comes back: 3 days after it wasn't solved, then once more 7 days after it was. Null if it doesn't. */
export const dueAt = (saved) => (saved?.step ? saved.at + (saved.step === 1 ? 3 : 7) * DAY : null)

/** What to save after an interview question. Solving one early is a copy of what was just read, so it changes nothing. */
export function review(before, result, at) {
  if (result !== 'solved') return { result, at, step: 1 }
  if (!before?.step) return { result, at }
  if (at < dueAt(before)) return before
  return before.step === 1 ? { result, at, step: 2 } : { result, at }
}

/** @returns {Record<string, import('./progress-core.mjs').Draft>} */
export function parseDrafts(text) {
  try {
    const drafts = JSON.parse(text)
    if (Array.isArray(drafts)) return {}
    return Object.fromEntries(Object.entries(drafts ?? {}).filter(([, d]) => typeof d?.text === 'string' && typeof d.picked === 'boolean' && typeof d.hints === 'number'))
  } catch {
    return {}
  }
}
