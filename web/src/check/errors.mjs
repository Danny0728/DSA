/**
 * Go's compile errors, for a reader who can only see their own files.
 * @param {string} text
 * @param {{ name: string, text: string }[]} files
 */
export function compileErrors(text, files) {
  const mine = []
  const others = []
  const seen = new Set()
  const add = (list, e) => {
    const key = `${e.file}:${e.line} ${e.text}`
    if (!seen.has(key)) list.push(e)
    seen.add(key)
  }
  const isMine = (name) => files.some((f) => f.name === name)
  // Two uses of one name come as two lines: where Go stopped, then the other one.
  const clash = String.raw`(?:\n\t(?:\.?\/)?([\w.-]+\.go):(\d+):(?:\d+:)? other declaration of (\w+)$)?`
  for (const [, file, at, problem, file2, at2, name2] of text.matchAll(new RegExp(String.raw`^(?:\.?\/)?([\w.-]+\.go):(\d+):(?:\d+:)? (.*)$` + clash, 'gm'))) {
    if (name2 && isMine(file) !== isMine(file2)) {
      const [f, line] = isMine(file) ? [file, at] : [file2, at2]
      add(mine, { file: f, line: Number(line), text: `The check uses the name ${name2} too. Rename yours.` })
      continue
    }
    const own = files.find((f) => f.name === file)
    if (own) {
      // An unclosed brace is reported after the last line.
      add(mine, { file, line: Math.min(Number(at), own.text.replace(/\n$/, '').split('\n').length), text: problem })
      continue
    }
    const missing = problem.match(/has no field or method (\w+)|^undefined: ([\w.]+)/)
    const name = missing?.[1] ?? missing?.[2]
    add(others, { file: '', line: 0, text: name ? `The check needs ${name}, and it isn’t there.` : `The check can’t use this code: ${problem}` })
  }
  return [...mine, ...others]
}
