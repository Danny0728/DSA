// Picks the lines of a topic's code that can go missing. See find-breaks.mjs.
import { createHash } from 'node:crypto'

/** Line numbers, from 1, that hold logic. Removing the rest would only be a syntax error, or nothing. */
export function candidates(lines) {
  const found = []
  let block = ''
  lines.forEach((line, i) => {
    const t = line.trim()
    if (/^(import|const|var|type)\b.*[({]$/.test(line)) block = line.endsWith('(') ? ')' : '}'
    if (block) {
      if (line === block) block = ''
      return
    }
    if (!t || t.startsWith('//') || /^(package|import|type|func|case|default)\b/.test(t) || /[{(,]$/.test(t) || /^[)}\]]+[;,]?$/.test(t) || /^} /.test(t)) return
    found.push(i + 1)
  })
  return found
}

export { lineAfterRemoval, without } from '../src/breakit/puzzle.mjs'

export function funcAt(lines, line) {
  for (let i = line - 1; i >= 0; i--) {
    const m = lines[i].match(/^func\s+(?:\([^)]*\)\s*)?(\w+)/)
    if (m) return m[1]
    if (lines[i].startsWith('}') && i < line - 1) break
  }
  return ''
}

/** True if two recorded runs look the same. Addresses change every time, so they are numbered as they appear. */
export function sameRun(a, b) {
  const plain = (t) => {
    const seen = new Map()
    const text = JSON.stringify([t.error ?? '', (t.frames ?? []).map((f) => [f.note, f.views, f.vars, f.calls])])
    return text.replace(/0x[0-9a-f]+|(?<=")p[0-9a-f]{5,}(?=")/g, (x) => seen.get(x) ?? (seen.set(x, `@${seen.size}`), seen.get(x)))
  }
  return plain(a) === plain(b)
}

const ENDLESS = 60
const LONGEST = 120
/** The part of a broken run worth showing, or null if it is too long to watch. */
export function kept({ frames, error, out }) {
  if (error?.startsWith('Stopped after')) return { frames: frames.slice(0, ENDLESS), error: 'This never ends.', out }
  return frames.length > LONGEST ? null : { frames, error, out }
}

export function hashOf(files) {
  const hash = createHash('sha1')
  for (const f of [...files].sort((a, b) => (a.name < b.name ? -1 : 1))) hash.update(`${f.name}\n${f.text.replace(/\r\n/g, '\n')}\n`)
  return hash.digest('hex').slice(0, 16)
}

/** At most max of them, taking one from each function in turn. The order is kept. */
export function spread(breaks, max) {
  const groups = new Map()
  for (const b of breaks) groups.set(`${b.file} ${b.func}`, [...(groups.get(`${b.file} ${b.func}`) ?? []), b])
  const kept = new Set()
  for (let round = 0; kept.size < Math.min(max, breaks.length); round++) {
    for (const g of groups.values()) if (g[round] && kept.size < max) kept.add(g[round])
  }
  return breaks.filter((b) => kept.has(b))
}
