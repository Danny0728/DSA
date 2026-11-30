// Finds the lines each topic's "Break it" can remove, and records what happens without them.
//   npm run breaks
// A line is kept if the code still compiles without it, fails the topic's check, and goes wrong in a demo.
import { execFile, execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { promisify } from 'node:util'
import { candidates, funcAt, hashOf, kept, sameRun, spread, without } from './breaks.mjs'
import { checkCode, goroot, node } from './reader-go.mjs'
import { display } from './source.mjs'

const exec = promisify(execFile)
const root = path.resolve(import.meta.dirname, '../..')
const dsa = path.join(root, 'dsa')
const glue = path.join(goroot, 'lib/wasm/wasm_exec.js')
const env = { ...process.env, GOOS: 'js', GOARCH: 'wasm' }
const MOST = 10

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'godeck-breaks-'))
let made = 0
const folder = () => {
  const dir = path.join(tmp, String(made++))
  fs.mkdirSync(dir)
  return dir
}
/** Fills promises a few at a time. */
async function each(list, limit, work) {
  const queue = [...list.entries()]
  const out = []
  await Promise.all(Array.from({ length: limit }, async () => {
    for (let next; (next = queue.shift()); ) out[next[0]] = await work(next[1])
  }))
  return out
}

/** Builds the site's wasm with one topic file swapped, without touching the file itself. */
async function build(file, text) {
  const dir = folder()
  const out = path.join(dir, 'dsa.wasm')
  const overlay = path.join(dir, 'overlay.json')
  fs.writeFileSync(path.join(dir, 'file.go'), text ?? '')
  fs.writeFileSync(overlay, JSON.stringify({ Replace: file ? { [file]: path.join(dir, 'file.go') } : {} }))
  await exec('go', ['build', '-ldflags=-s -w', '-overlay', overlay, '-o', out, './cmd/wasm'], { cwd: root, env })
  return out
}
const play = async (wasm, slug, demo, input) => {
  const { stdout } = await node([path.join(import.meta.dirname, 'play-demo.mjs'), wasm, glue, slug, String(demo), JSON.stringify(input)], 8000).catch((e) => e)
  try {
    return JSON.parse(stdout)
  } catch {
    return null // it never ends, and never takes a step that could be drawn
  }
}

async function topic(dir, slug, healthyWasm) {
  const names = fs.readdirSync(dir).filter((f) => f.endsWith('.go') && !f.endsWith('_test.go'))
  const sources = names.map((name) => ({ name, text: fs.readFileSync(path.join(dir, name), 'utf8').replace(/\r\n/g, '\n') }))
  const hash = hashOf(sources)
  const file = path.join(dir, 'breaks.json')
  if (fs.existsSync(file) && JSON.parse(fs.readFileSync(file, 'utf8')).hash === hash) return
  const checkText = sources.find((s) => s.name === 'check.go').text
  const shown = sources.filter((s) => s.name !== 'check.go' && s.name !== 'demo.go').map((s) => ({ ...s, ...display(s.text) }))
  const text = (f, lines) => ({ name: f.name, text: lines.join('\n') + '\n' })
  const whole = await checkCode(shown.map((f) => text(f, f.lines)), checkText)
  if (whole.result !== 'pass') throw new Error(`${slug}: the code fails its own check. ${whole.name ?? whole.text}`)

  const demos = JSON.parse(fs.readFileSync(path.join(root, 'web/src/generated/catalog.json'), 'utf8')).topics.find((t) => t.slug === slug).demos
  const inputs = demos.map((d) => Object.fromEntries(d.inputs.map((f) => [f.name, f.default])))
  const healthy = await Promise.all(inputs.map((input, i) => play(healthyWasm, slug, i, input)))
  const again = await Promise.all(inputs.map((input, i) => play(healthyWasm, slug, i, input)))
  const steady = demos.map((_, i) => i).filter((i) => healthy[i] && again[i] && sameRun(healthy[i], again[i]))

  const tries = shown.flatMap((f) => candidates(f.lines).map((line) => ({ f, line })))
  const tally = { compile: 0, pass: 0, same: 0 }
  const found = await each(tries, 6, async ({ f, line }) => {
    const done = await checkCode(shown.map((g) => text(g, g === f ? without(g.lines, line) : g.lines)), checkText)
    if (done.result === 'compile' || done.result === 'pass') return void tally[done.result]++
    // The same line in the file with the recorder calls. Emptied, so recorded line numbers stay true.
    const src = f.text.split('\n')
    const at = src.findIndex((_, i) => f.map[i + 1] === line && src[i] === f.lines[line - 1])
    src[at] = ''
    const wasm = await build(path.join(dir, f.name), src.join('\n')).catch(() => null)
    if (!wasm) return void tally.same++
    for (const demo of steady) {
      const trace = await play(wasm, slug, demo, inputs[demo])
      if (!trace?.frames?.length || sameRun(trace, healthy[demo])) continue
      const shownRun = kept(trace)
      if (!shownRun) continue
      fs.rmSync(path.dirname(wasm), { recursive: true, force: true })
      return { file: f.name, line, func: funcAt(f.lines, line), fails: done.name, demo, trace: shownRun }
    }
    tally.same++
  })
  const good = found.filter(Boolean)
  const breaks = spread(good, MOST)
  fs.writeFileSync(file, JSON.stringify({ hash, breaks }) + '\n')
  console.log(`${slug}: ${tries.length} lines tried, ${good.length} good, ${breaks.length} kept. Dropped: ${tally.compile} don't compile, ${tally.pass} change nothing, ${tally.same} can't be seen. ${Math.round(fs.statSync(file).size / 1024)} KB`)
}

try {
  execFileSync(process.execPath, [path.join(import.meta.dirname, 'catalog.mjs')], { cwd: path.join(root, 'web'), stdio: ['ignore', 'ignore', 'inherit'] })
  const healthyWasm = await build()
  const only = process.argv[2]
  for (const f of fs.globSync('*/*/check.go', { cwd: dsa }).sort()) {
    const slug = path.basename(path.dirname(f))
    if (only && only !== slug) continue
    await topic(path.join(dsa, path.dirname(f)), slug, healthyWasm).catch((e) => {
      console.error(e.message)
      process.exitCode = 1
    })
  }
  execFileSync(process.execPath, [path.join(import.meta.dirname, 'catalog.mjs')], { cwd: path.join(root, 'web'), stdio: 'inherit' })
} finally {
  fs.rmSync(tmp, { recursive: true, force: true })
}
