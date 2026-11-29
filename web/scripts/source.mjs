// Removes recorder calls from Go source, and remembers where each line went.

/** @returns {{ lines: string[], map: number[] }} map[originalLine] = displayed line, both from 1 */
export function display(source) {
  const src = source.replace(/\r\n/g, '\n').replace(/\n$/, '').split('\n')
  const keep = src.map(() => true)

  for (let i = 0; i < src.length; i++) {
    const t = src[i].trim()
    if (/^(import\s+)?"[^"]*\/viz"$/.test(t)) keep[i] = false
    if (!/^(defer\s+)?viz\./.test(t)) continue
    // A call can span lines, so drop lines until its parentheses balance.
    let depth = 0
    do {
      keep[i] = false
      depth += balance(src[i])
      if (depth <= 0) break
      i++
    } while (i < src.length)
  }

  // Drop an import block that has nothing left in it.
  const open = src.findIndex((l) => l.trim() === 'import (')
  if (open >= 0) {
    const close = src.findIndex((l, i) => i > open && l.trim() === ')')
    const rest = src.slice(open + 1, close).some((l, i) => keep[open + 1 + i] && l.trim())
    if (!rest) for (let i = open; i <= close; i++) keep[i] = false
  }

  const lines = []
  const map = [0]
  for (let i = 0; i < src.length; i++) {
    const blank = src[i].trim() === ''
    const last = lines.at(-1)
    const next = src.slice(i + 1).find((l, k) => keep[i + 1 + k] && l.trim())
    const opening = last !== undefined && /[({]$/.test(last.trim())
    const closing = next !== undefined && /^[)}]/.test(next.trim())
    const extra = blank && (last === undefined || last.trim() === '' || (dropped(i) && (opening || closing)))
    if (keep[i] && !extra) lines.push(src[i])
    map.push(lines.length)
  }
  // A dropped call belongs to the code above it, never to a blank line.
  for (let i = 1; i < map.length; i++) {
    if (keep[i - 1]) continue
    while (map[i] > 1 && lines[map[i] - 1].trim() === '') map[i]--
    // After a block closes, the step is about what runs next.
    if (/^[})]+$/.test(lines[map[i] - 1]?.trim() ?? '')) {
      const after = lines.findIndex((l, k) => k >= map[i] && l.trim() !== '' && !/^[})]+$/.test(l.trim()))
      const depth = src[i - 1].match(/^\t*/)[0].length
      if (after >= 0 && lines[after].match(/^\t*/)[0].length >= depth && depth > 0) map[i] = after + 1
    }
  }
  while (lines.length && lines.at(-1).trim() === '') lines.pop()
  return { lines, map }

  function dropped(i) {
    return keep[i - 1] === false || keep[i + 1] === false
  }
}

function balance(line) {
  const code = line.replace(/"(?:\\.|[^"\\])*"|`[^`]*`|'(?:\\.|[^'\\])*'/g, '""').replace(/\/\/.*$/, '')
  return (code.match(/[({[]/g)?.length ?? 0) - (code.match(/[)}\]]/g)?.length ?? 0)
}

/** Reads "// Package x does y." from a file. */
export function packageDoc(source) {
  const m = source.replace(/\r\n/g, '\n').match(/((?:^\/\/.*\n)+)package \w+/m)
  if (!m) return ''
  const text = m[1].replace(/^\/\/ ?/gm, '').replace(/\n/g, ' ').trim().replace(/^Package \w+\s+(is\s+)?/, '')
  return text.charAt(0).toUpperCase() + text.slice(1)
}

export function titleFrom(slug) {
  const s = slug.replace(/[-_]+/g, ' ')
  return s.charAt(0).toUpperCase() + s.slice(1)
}
