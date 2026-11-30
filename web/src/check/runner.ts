// Checks a reader's Go code with Go's own compiler, in a worker. Their code never leaves the browser.
import go from '../generated/go.json'
import { compileErrors, type CompileError } from './errors.mjs'
import { program, type GoFile } from './program.mjs'

export type Result =
  | { kind: 'pass'; cases: number }
  | { kind: 'fail'; name: string; got: string; want: string; panic?: string }
  | { kind: 'late'; name: string; took: string; limit: string }
  | { kind: 'compile'; errors: CompileError[] }
  | { kind: 'slow'; name: string }
  | { kind: 'broken'; text: string }

/** What the check package prints. */
interface Line { start?: string; pass?: number; fail?: { name: string; got?: string; want?: string; panic?: string; took?: string; limit?: string } }

const LIMIT = 10_000
const COMPILE_LIMIT = 60_000
/** How long a download may go without a single byte. */
const STALL = 30_000
export const DOWNLOAD_PROBLEM = 'Could not download the Go compiler. Check your connection and try again.'

export const supported = () => typeof WebAssembly === 'object' && typeof Worker === 'function' && typeof DecompressionStream === 'function'

let worker: Worker | null = null
let ready: Promise<string> | null = null

function stop() {
  worker?.terminate()
  worker = null
  ready = null
}

const CACHE = `godeck-go-${go.id}`
/** True if this compiler is already in the browser. It asks the network for nothing. */
export async function downloaded(): Promise<boolean> {
  if (ready) return true
  try {
    return (await caches.has(CACHE)) && !!(await (await caches.open(CACHE)).match('go/index.json'))
  } catch {
    return false // no cache on plain http
  }
}

let progress = 0
let listener: (done: number) => void = () => {}

/** Downloads the compiler, or joins the download that is already going. */
export function prepare(onProgress: (done: number) => void = () => {}): Promise<string> {
  listener = onProgress
  if (ready) {
    onProgress(progress)
    return ready
  }
  progress = 0
  const w = (worker = new Worker('go-worker.js'))
  ready = new Promise((resolve, reject) => {
    const no = () => reject(new Error(DOWNLOAD_PROBLEM))
    let stalled = setTimeout(no, STALL)
    w.onmessage = ({ data }) => {
      clearTimeout(stalled)
      if (data.type === 'progress') {
        stalled = setTimeout(no, STALL)
        listener((progress = data.done))
      }
      if (data.type === 'ready') resolve(data.module)
      if (data.type === 'error') no()
    }
    w.onerror = no
    w.postMessage({ type: 'prepare', id: go.id })
  })
  ready.catch(() => worker === w && stop())
  return ready
}

let queue: Promise<unknown> = Promise.resolve()
/** One at a time: they share a worker. */
export function check(files: GoFile[], checkText: string): Promise<Result> {
  const result = queue.then(() => checkNow(files, checkText))
  queue = result.catch(() => {})
  return result
}

async function checkNow(files: GoFile[], checkText: string): Promise<Result> {
  const module = await prepare()
  const w = worker!
  return new Promise((resolve) => {
    const lines: Line[] = []
    const name = () => lines.findLast((l) => l.start !== undefined)?.start ?? 'the first check'
    let timer = setTimeout(() => end({ kind: 'broken', text: 'Compiling took too long.' }, true), COMPILE_LIMIT)
    const end = (result: Result, kill = false) => {
      clearTimeout(timer)
      w.onmessage = null
      if (kill && worker === w) stop()
      resolve(result)
    }
    w.onerror = (e) => end({ kind: 'broken', text: e.message || 'Go stopped in this browser.' }, true)
    w.onmessage = ({ data }) => {
      if (data.type === 'running') {
        clearTimeout(timer)
        timer = setTimeout(() => end({ kind: 'slow', name: name() }, true), LIMIT)
      }
      if (data.type === 'line') lines.push(JSON.parse(data.text))
      // Running out of memory or stack can leave this worker unusable, so it is replaced.
      if (data.type === 'error') end(lines.length ? { kind: 'fail', name: name(), got: '', want: '', panic: endless(data.text) ?? data.text } : { kind: 'broken', text: data.text }, true)
      if (data.type === 'done') end(read(data.result, files, lines, name()))
    }
    w.postMessage({ type: 'check', sources: program(files, checkText, module) })
  })
}

/** Go and the browser each have their own words for running out of stack. */
const endless = (text: string) => (/stack exceeds|call stack/i.test(text) ? 'stack overflow: a function keeps calling itself' : undefined)

function read(r: { stage: string; text: string; code?: number }, files: GoFile[], lines: Line[], name: string): Result {
  if (r.stage === 'compile') {
    const errors = compileErrors(r.text, files)
    return errors.length ? { kind: 'compile', errors } : { kind: 'broken', text: r.text.trim() }
  }
  if (r.stage === 'link') return { kind: 'broken', text: r.text.trim() }
  const last = lines.at(-1)
  if (last?.pass) return { kind: 'pass', cases: last.pass }
  if (last?.fail?.took) return { kind: 'late', name: last.fail.name, took: last.fail.took, limit: last.fail.limit! }
  if (last?.fail) return { kind: 'fail', name: last.fail.name, got: last.fail.got ?? '', want: last.fail.want ?? '', panic: last.fail.panic }
  const fatal = r.text.match(/^(?:fatal error|panic): (.*)$/m)?.[1]
  return { kind: 'fail', name, got: '', want: '', panic: endless(r.text) ?? fatal ?? 'the program stopped early' }
}
