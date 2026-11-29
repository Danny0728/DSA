export type Token = [kind: string, text: string]
const KEYWORDS = new Set('break case chan const continue default defer else fallthrough for func go goto if import interface map package range return select struct switch type var'.split(' '))
const TYPES = new Set('any bool byte comparable complex64 complex128 error float32 float64 int int8 int16 int32 int64 rune string uint uint8 uint16 uint32 uint64 uintptr'.split(' '))
const VALUES = new Set(['true', 'false', 'nil', 'iota'])
const BUILTIN = new Set('append cap clear close copy delete len make max min new panic print println recover'.split(' '))

/** Splits Go source into coloured tokens, line by line. */
export function highlight(lines: string[]): Token[][] {
  let inBlock = false
  let inRaw = false
  return lines.map((line) => {
    const out: Token[] = []
    let i = 0
    while (i < line.length) {
      const rest = line.slice(i)
      if (inBlock || inRaw) {
        const end = rest.indexOf(inBlock ? '*/' : '`')
        const n = end < 0 ? rest.length : end + (inBlock ? 2 : 1)
        out.push([inBlock ? 'comment' : 'string', rest.slice(0, n)])
        if (end >= 0) inBlock = inRaw = false
        i += n
        continue
      }
      if (rest.startsWith('//')) { out.push(['comment', rest]); break }
      if (rest.startsWith('/*')) { inBlock = true; out.push(['comment', '/*']); i += 2; continue }
      if (rest[0] === '`') { inRaw = true; out.push(['string', '`']); i++; continue }
      const text = rest.match(/^"(?:\\.|[^"\\])*"|^'(?:\\.|[^'\\])*'/)?.[0]
      const num = rest.match(/^\d[\w.]*/)?.[0]
      const word = rest.match(/^[\p{L}_][\p{L}\p{N}_]*/u)?.[0]
      const space = rest.match(/^\s+/)?.[0]
      if (text) out.push(['string', text])
      else if (num) out.push(['number', num])
      else if (word) {
        const call = rest[word.length] === '('
        out.push([KEYWORDS.has(word) ? 'keyword' : TYPES.has(word) ? 'type' : VALUES.has(word) ? 'number' : BUILTIN.has(word) && call ? 'builtin' : call ? 'call' : /^[A-Z]/.test(word) ? 'type' : 'text', word])
      } else if (space) out.push(['text', space])
      else out.push(['op', rest[0]])
      i += (text ?? num ?? word ?? space ?? rest[0]).length
    }
    return out
  })
}
