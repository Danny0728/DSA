/** The code with one line gone. Lines count from 1. */
export const without = (lines, line) => lines.filter((_, i) => i !== line - 1)

/** Where a step is shown once a line is gone. Its own step belongs to the line above. */
export const lineAfterRemoval = (line, removed) => (line >= removed ? Math.max(1, line - 1) : line)

/** Names a puzzle in saved progress. It changes when the line does. */
export const idOf = (slug, b, lines) => `break/${slug}/${b.file}:${b.line} ${lines[b.line - 1]?.trim()}`

/** One that isn't solved yet, and not the one on screen unless it is the last. Null when all are solved. */
export function pick(ids, resultOf, current, random = Math.random) {
  const left = ids.filter((id) => (resultOf(id)?.result ?? 'missed') === 'missed')
  const others = left.filter((id) => id !== current)
  const from = others.length ? others : left
  return from.length ? from[Math.floor(random() * from.length)] : null
}
