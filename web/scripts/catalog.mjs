// Turns every folder in dsa/<category>/<topic>/ into a page.
// Nothing here knows about a particular topic, so adding a folder is enough.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import v8 from 'node:v8'
import vm from 'node:vm'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { explain } from '../src/complexity.mjs'
import { checkStory } from '../src/story/story.mjs'
import { hashOf } from './breaks.mjs'
import { checkTopicName, readQuestions } from './questions.mjs'
import { addRecordings } from './voice-lines.mjs'
import { display, packageDoc, titleFrom } from './source.mjs'

const web = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const root = path.resolve(web, '..')
const dsa = path.join(root, 'dsa')
// Node can hang on exit while it is still optimising wasm in the background.
v8.setFlagsFromString('--liftoff-only')

const PALETTE = ['yellow', 'pink', 'green', 'sky', 'orange', 'coral', 'lime', 'aqua']

const dirs = (p) => fs.readdirSync(p, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort()
const read = (p) => fs.readFileSync(p, 'utf8')
const json = (p, fallback) => {
  if (!fs.existsSync(p)) return fallback
  try {
    return JSON.parse(read(p))
  } catch (e) {
    throw new Error(`${path.relative(root, p)}: ${e.message}`)
  }
}

/** Only one build at a time: the dev server and a manual build share these files. */
export async function buildCatalog(options) {
  const lock = path.join(web, 'node_modules', '.catalog-lock')
  fs.mkdirSync(path.dirname(lock), { recursive: true })
  for (;;) {
    try {
      fs.mkdirSync(lock)
      break
    } catch (e) {
      if (e.code !== 'EEXIST' && e.code !== 'EPERM') throw e
      const age = Date.now() - (fs.statSync(lock, { throwIfNoEntry: false })?.mtimeMs ?? Date.now())
      if (age > 60_000) fs.rmSync(lock, { recursive: true, force: true }) // left by a build that was killed
      else await new Promise((r) => setTimeout(r, 100))
    }
  }
  try {
    return await build(options)
  } finally {
    fs.rmSync(lock, { recursive: true, force: true })
  }
}

async function build({ log = console.log } = {}) {
  const started = Date.now()
  const module = read(path.join(root, 'go.mod')).match(/^module\s+(\S+)/m)[1]
  const known = json(path.join(dsa, 'categories.json'), [])
  const listed = known.map((c) => c.dir)
  const categories = [...listed.filter((d) => fs.existsSync(path.join(dsa, d))), ...dirs(dsa).filter((d) => !listed.includes(d))].map((dir, i) => {
    const c = known.find((k) => k.dir === dir) ?? {}
    return { id: dir, title: c.title ?? titleFrom(dir), color: PALETTE.includes(c.color) ? c.color : PALETTE[i % PALETTE.length] }
  })

  fs.rmSync(path.join(web, 'public/breaks'), { recursive: true, force: true })
  const topics = []
  const problems = []
  const unrecorded = []
  const unbroken = []
  for (const cat of categories) {
    const found = []
    for (const slug of dirs(path.join(dsa, cat.id))) {
      const dir = path.join(dsa, cat.id, slug)
      const taken = checkTopicName(slug)
      if (taken) throw new Error(taken)
      const names = fs.readdirSync(dir).filter((f) => f.endsWith('.go') && !f.endsWith('_test.go'))
      const shown = names.filter((f) => f !== 'demo.go' && f !== 'check.go').sort((a, b) => rank(a, slug) - rank(b, slug) || a.localeCompare(b))
      if (!shown.length) continue
      if (topics.some((t) => t.slug === slug) || found.some((t) => t.slug === slug)) throw new Error(`Two topics are called "${slug}". Folder names must be unique.`)
      const meta = json(path.join(dir, 'topic.json'), {})
      const files = shown.map((name) => ({ name, ...display(read(path.join(dir, name))) }))
      for (const [word, meaning] of explain(meta.complexity ?? [], meta.letters)) {
        if (!meaning) problems.push(`dsa/${cat.id}/${slug}/topic.json: say what "${word}" means in the complexity, for example "letters": { "${word}": "..." }`)
      }
      found.push({
        slug,
        category: cat.id,
        path: `dsa/${cat.id}/${slug}`,
        order: meta.order ?? 100,
        title: meta.title ?? titleFrom(slug),
        summary: meta.summary ?? packageDoc(read(path.join(dir, shown[0]))),
        complexity: meta.complexity ?? [],
        letters: explain(meta.complexity ?? [], meta.letters),
        useWhen: meta.useWhen ?? [],
        watchOut: meta.watchOut ?? [],
        useCase: useCase(slug, path.join(dir, 'usecase.json'), problems, unrecorded),
        files,
        breaks: breaks(slug, dir, names, files, unbroken),
        demos: [],
        poster: null,
        hasDemo: names.includes('demo.go'),
        pkgs: `${module}/dsa/${cat.id}/${slug}`,
      })
    }
    found.sort((a, b) => a.order - b.order || a.title.localeCompare(b.title))
    topics.push(...found)
  }

  const room = readQuestions(path.join(root, 'interview'), topics)
  problems.push(...room.problems)

  fs.writeFileSync(
    path.join(root, 'cmd/wasm/topics_gen.go'),
    `//go:build js && wasm\n\n// Code generated by web/scripts/catalog.mjs. DO NOT EDIT.\n\npackage main\n\nimport (\n${topics.filter((t) => t.hasDemo).map((t) => `\t_ "${t.pkgs}"\n`).join('')})\n`,
  )
  const pub = path.join(web, 'public')
  fs.mkdirSync(path.join(pub, 'traces'), { recursive: true })
  const env = { ...process.env, GOOS: 'js', GOARCH: 'wasm' }
  execFileSync('go', ['build', '-trimpath', '-ldflags=-s -w', '-o', path.join(pub, 'dsa.wasm'), './cmd/wasm'], { cwd: root, env, stdio: 'inherit' })
  const goroot = execFileSync('go', ['env', 'GOROOT'], { encoding: 'utf8' }).trim()
  const glue = [path.join(goroot, 'lib/wasm/wasm_exec.js'), path.join(goroot, 'misc/wasm/wasm_exec.js')].find((p) => fs.existsSync(p))
  fs.copyFileSync(glue, path.join(pub, 'wasm_exec.js'))

  const host = await startWasm(read(glue), fs.readFileSync(path.join(pub, 'dsa.wasm')))
  const demos = JSON.parse(globalThis.dsaTopics())
  for (const slug of Object.keys(demos)) {
    if (!topics.some((t) => t.slug === slug)) problems.push(`viz.Register("${slug}") does not match any folder name`)
  }
  for (const old of fs.readdirSync(path.join(pub, 'traces'))) {
    if (!demos[old.replace(/.json$/, '')]) fs.rmSync(path.join(pub, 'traces', old), { force: true })
  }
  for (const t of topics) {
    t.demos = demos[t.slug] ?? []
    if (t.hasDemo && !t.demos.length) problems.push(`${t.path}/demo.go registers nothing under "${t.slug}"`)
    const traces = t.demos.map((d, i) => {
      const input = Object.fromEntries((d.inputs ?? []).map((f) => [f.name, f.default]))
      const { trace, out } = host.run(t.slug, i, input)
      if (trace.error) problems.push(`${t.path}, demo "${d.name}": ${trace.error}`)
      else if (!trace.frames?.length) problems.push(`${t.path}, demo "${d.name}" took no steps`)
      return { ...trace, out }
    })
    t.demos.forEach((d) => (d.inputs ??= []))
    if (traces.length) fs.writeFileSync(path.join(pub, 'traces', `${t.slug}.json`), JSON.stringify(traces))
    const frames = traces[0]?.frames ?? []
    t.poster = frames.length ? Math.floor(frames.length * 0.6) : null
    t.posterFrames = t.poster === null ? [] : frames.slice(0, t.poster + 1)
    delete t.hasDemo
    delete t.pkgs
    delete t.order
  }
  if (problems.length) throw new Error('Fix these before the site can build:\n  ' + problems.join('\n  '))

  const pages = path.join(pub, 'questions')
  fs.rmSync(pages, { recursive: true, force: true })
  for (const { card, page } of room.questions) {
    fs.mkdirSync(pages, { recursive: true })
    fs.writeFileSync(path.join(pages, `${card.slug}.json`), JSON.stringify(page))
  }

  const repo = process.env.GITHUB_REPOSITORY ? `https://github.com/${process.env.GITHUB_REPOSITORY}` : originUrl()
  fs.mkdirSync(path.join(web, 'src/generated'), { recursive: true })
  // posterFrames stays small: lists need earlier frames to lay out the chosen one.
  fs.writeFileSync(path.join(web, 'src/generated/catalog.json'), JSON.stringify({ repo, categories, topics, questions: room.questions.map((q) => q.card) }))
  if (unrecorded.length) log(`The browser's voice reads ${unrecorded.join(', ')}. Run "npm run voice" to record the narrator.`)
  if (unbroken.length) log(`Break it is off for ${unbroken.join(', ')}. Run "npm run breaks".`)
  log(`${topics.length} topics in ${categories.length} categories, ${room.questions.length} interview questions, ${Date.now() - started} ms`)
}

/** The real life use case, or null while it is missing or marked as a draft. */
function useCase(slug, file, problems, unrecorded) {
  const { draft, ...story } = json(file, { draft: true })
  if (draft) return null
  const wrong = checkStory(story)
  problems.push(...wrong.map((p) => `${path.relative(root, file).replaceAll('\\', '/')}: ${p}`))
  if (!wrong.length && addRecordings(story, (id) => fs.existsSync(path.join(web, 'public/voice', slug, `${id}.mp3`)))) unrecorded.push(slug)
  return story
}

/** Publishes the puzzles for "Break it", and returns how many there are. None while the code has changed since they were made. */
function breaks(slug, dir, names, files, unbroken) {
  if (!names.includes('check.go')) return 0
  let saved = { breaks: [] }
  try {
    saved = { ...saved, ...json(path.join(dir, 'breaks.json'), {}) }
  } catch { /* half merged, say. Then it counts as out of date. */ }
  const stale = saved.hash !== hashOf(names.map((name) => ({ name, text: read(path.join(dir, name)) })))
  if (stale) unbroken.push(slug)
  if (stale || saved.breaks.length < 2) return 0
  const pub = path.join(web, 'public/breaks')
  fs.mkdirSync(pub, { recursive: true })
  const check = read(path.join(dir, 'check.go')).replace(/\r\n/g, '\n')
  fs.writeFileSync(path.join(pub, `${slug}.json`), JSON.stringify({ check, breaks: saved.breaks }))
  return saved.breaks.length
}

function rank(file, slug) {
  return file.replace(/[-_]|\.go$/g, '') === slug.replace(/[-_]/g, '') ? 0 : 1
}

function originUrl() {
  try {
    return execFileSync('git', ['remote', 'get-url', 'origin'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim().replace(/\.git$/, '').replace(/^git@github\.com:/, 'https://github.com/')
  } catch {
    return ''
  }
}

export async function startWasm(glue, bytes) {
  vm.runInThisContext(glue)
  let out = ''
  const decoder = new TextDecoder()
  globalThis.__dsaOut = 0
  globalThis.fs.writeSync = (fd, buf) => {
    if (fd === 1) {
      out += decoder.decode(buf)
      globalThis.__dsaOut = out.length
    } else process.stderr.write(buf)
    return buf.length
  }
  const go = new globalThis.Go()
  const { instance } = await WebAssembly.instantiate(bytes, go.importObject)
  go.run(instance)
  return {
    run(slug, demo, input) {
      out = ''
      globalThis.__dsaOut = 0
      const trace = JSON.parse(globalThis.dsaRun(slug, demo, JSON.stringify(input)))
      return { trace, out }
    },
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  buildCatalog().catch((e) => {
    console.error(e.message)
    process.exitCode = 1
  })
}
