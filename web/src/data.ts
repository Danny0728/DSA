import raw from './generated/catalog.json'
import type { Catalog, Topic, Trace } from './types'

export const catalog = raw as unknown as Catalog
export const categoryOf = (t: Topic) => catalog.categories.find((c) => c.id === t.category)!

/** Every word must appear somewhere; better places rank higher. */
export function search(query: string): Topic[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  if (!words.length) return catalog.topics
  const scored = catalog.topics.map((t) => {
    const title = t.title.toLowerCase()
    const near = `${t.slug} ${categoryOf(t).title} ${t.summary} ${t.demos.map((d) => d.name).join(' ')}`.toLowerCase()
    const code = t.files.flatMap((f) => f.lines.filter((l) => /^(func|type) /.test(l))).join(' ').toLowerCase()
    let score = 0
    for (const w of words) {
      if (title.startsWith(w)) score += 8
      else if (title.includes(w)) score += 5
      else if (near.includes(w)) score += 2
      else if (code.includes(w)) score += 1
      else return { t, score: -1 }
    }
    return { t, score }
  })
  return scored.filter((s) => s.score >= 0).sort((a, b) => b.score - a.score).map((s) => s.t)
}

const cache = new Map<string, Promise<Trace[]>>()
export function recorded(slug: string): Promise<Trace[]> {
  let p = cache.get(slug)
  if (!p) {
    p = fetch(`traces/${slug}.json`).then((r) => {
      if (!r.ok) throw new Error('Could not load this recording.')
      return r.json()
    })
    p.catch(() => cache.delete(slug))
    cache.set(slug, p)
  }
  return p
}

let worker: Worker | null = null
let booted: Promise<void> | null = null
let next = 0

function boot(): Promise<void> {
  if (booted) return booted
  const w = new Worker('worker.js')
  worker = w
  booted = new Promise((resolve, reject) => {
    w.addEventListener('message', ({ data }) => {
      if (data.type === 'ready') resolve()
      if (data.type === 'fail') reject(new Error(data.error))
    })
    w.addEventListener('error', () => reject(new Error('Could not start Go in this browser.')))
  })
  booted.catch(reset)
  return booted
}

function reset() {
  worker?.terminate()
  worker = null
  booted = null
}

/** Runs the compiled Go code with the visitor's input. */
export async function run(slug: string, demo: number, input: Record<string, string>): Promise<Trace> {
  await boot()
  const w = worker!
  const id = ++next
  return new Promise((resolve) => {
    const stop = (trace: Trace, kill: boolean) => {
      clearTimeout(timer)
      w.removeEventListener('message', onMessage)
      if (kill && worker === w) reset()
      resolve(trace)
    }
    const onMessage = ({ data }: MessageEvent) => {
      if (data.type === 'trace' && data.id === id) stop(data.trace, false)
      if (data.type === 'exit') stop({ frames: [], error: 'The program ran out of stack. Check the base case, or try a smaller input.' }, true)
    }
    const timer = setTimeout(() => stop({ frames: [], error: 'Stopped after 4 seconds. This input may never finish.' }, true), 4000)
    w.addEventListener('message', onMessage)
    w.postMessage({ id, slug, demo, input })
  })
}
