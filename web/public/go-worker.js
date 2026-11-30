// Compiles and runs a reader's Go code with Go's own compiler, in this browser. runner.ts talks to it.
// The compiler expects files, so this keeps a few in memory.
const files = new Map() // path -> { data, size }
const open = new Map() // descriptor -> { file, at, path }
let nextFd = 10
let onWrite = () => {}
const fail = (code) => Object.assign(new Error(code), { code })
const full = (p) => '/' + p.split('/').filter((s) => s && s !== '.').join('/')
const put = (name, data) => files.set(full(name), { data, size: data.length })
const isDir = (p) => p === '/' || p === '/tmp' || p === '/pkg'
const stat = (p) => {
  const file = files.get(p)
  if (!file && !isDir(p)) return null
  return { dev: 1, ino: 1, mode: file ? 0o100644 : 0o40755, nlink: 1, uid: 0, gid: 0, rdev: 0, size: file?.size ?? 0, blksize: 4096, blocks: 0, atimeMs: 0, mtimeMs: 0, ctimeMs: 0, isDirectory: () => !file }
}
const room = (file, size) => {
  if (size > file.data.length) {
    const bigger = new Uint8Array(Math.max(size, file.data.length * 2, 65536))
    bigger.set(file.data.subarray(0, file.size))
    file.data = bigger
  }
  file.size = Math.max(file.size, size)
}
const O = { O_WRONLY: 1, O_RDWR: 2, O_CREAT: 64, O_EXCL: 128, O_TRUNC: 512, O_APPEND: 1024, O_DIRECTORY: 65536 }
const done = (...args) => args.at(-1)(null)
self.fs = {
  constants: O,
  writeSync(fd, bytes) {
    onWrite(fd, bytes)
    return bytes.length
  },
  write(fd, bytes, offset, length, position, cb) {
    const part = bytes.subarray(offset, offset + length)
    const h = open.get(fd)
    if (!h) onWrite(fd, part)
    else {
      const at = position ?? h.at
      room(h.file, at + length)
      h.file.data.set(part, at)
      if (position == null) h.at += length
    }
    cb(null, length)
  },
  read(fd, bytes, offset, length, position, cb) {
    const h = open.get(fd)
    if (!h) return cb(null, 0)
    const at = position ?? h.at
    const n = Math.max(0, Math.min(length, h.file.size - at))
    bytes.set(h.file.data.subarray(at, at + n), offset)
    if (position == null) h.at += n
    cb(null, n)
  },
  open(p, flags, _mode, cb) {
    const path = full(p)
    let file = files.get(path)
    if (!file) {
      if (isDir(path)) file = { data: new Uint8Array(0), size: 0 }
      else if (!(flags & O.O_CREAT)) return cb(fail('ENOENT'))
      else files.set(path, (file = { data: new Uint8Array(0), size: 0 }))
    }
    if (flags & O.O_TRUNC) file.size = 0
    open.set(nextFd, { file, at: 0, path })
    cb(null, nextFd++)
  },
  close(fd, cb) {
    open.delete(fd)
    cb(null)
  },
  stat(p, cb) {
    const s = stat(full(p))
    s ? cb(null, s) : cb(fail('ENOENT'))
  },
  lstat(p, cb) {
    self.fs.stat(p, cb)
  },
  fstat(fd, cb) {
    cb(null, stat(open.get(fd)?.path ?? '/') ?? stat('/'))
  },
  ftruncate(fd, size, cb) {
    const { file } = open.get(fd)
    room(file, size)
    file.size = size
    cb(null)
  },
  unlink(p, cb) {
    files.delete(full(p))
    cb(null)
  },
  rename(from, to, cb) {
    files.set(full(to), files.get(full(from)))
    files.delete(full(from))
    cb(null)
  },
  readdir: (_p, cb) => cb(null, []),
  readlink: (_p, cb) => cb(fail('EINVAL')),
  link: (_a, _b, cb) => cb(fail('ENOSYS')),
  symlink: (_a, _b, cb) => cb(fail('ENOSYS')),
  mkdir: done, rmdir: done, fsync: done, truncate: done, chmod: done, fchmod: done, chown: done, fchown: done, lchown: done, utimes: done,
}
self.process = { getuid: () => 0, getgid: () => 0, geteuid: () => 0, getegid: () => 0, getgroups: () => [], pid: 1, ppid: 1, umask: () => 0, cwd: () => '/', chdir() {} }
importScripts('wasm_exec.js')

let index
let tools
/** @param id the compiler this page was built with */
async function prepare(id) {
  const name = (of) => `godeck-go-${of}`
  // Not there on plain http, or in some private windows. Then the browser's own cache has to do.
  const cached = async (of) => self.caches?.open(name(of)).catch(() => null)
  let cache = await cached(id)
  // The index is saved last, so it means the rest is there too. With it, no connection is needed.
  const saved = await cache?.match('go/index.json')
  index = saved ? await saved.json() : await (await load('go/index.json', true)).json()
  if (index.id !== id) cache = await cached(index.id) // the site is newer than this page
  if (cache) for (const old of await self.caches.keys()) if (old.startsWith('godeck-go-') && old !== name(index.id)) await self.caches.delete(old)
  let got = 0
  let left = Object.keys(index.sizes).length
  let kept = !!cache
  const part = async (file) => {
    const url = `go/${file}?${index.id}`
    let blob = await cache?.match(url).then((r) => r?.blob())
    if (blob?.size !== index.sizes[file]) {
      const reader = (await load(url)).body.getReader()
      const chunks = []
      let size = 0
      for (let r; !(r = await reader.read()).done; ) {
        chunks.push(r.value)
        size += r.value.length
        got += r.value.length
        postMessage({ type: 'progress', done: got / index.bytes })
      }
      if (size !== index.sizes[file]) throw new Error('incomplete')
      blob = new Blob(chunks)
      await cache?.put(url, new Response(blob)).catch(() => (kept = false)) // the disk may be full
    }
    if (--left === 0) postMessage({ type: 'downloaded' })
    return new Uint8Array(await new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
  }
  const [compile, link, packages] = await Promise.all(Object.keys(index.sizes).map(part))
  for (const [file, [at, length]] of Object.entries(index.files)) put(file, packages.subarray(at, at + length))
  put('importcfg', new TextEncoder().encode(index.importcfg))
  tools = { compile: await WebAssembly.compile(compile), link: await WebAssembly.compile(link) }
  if (kept && !saved) await cache.put('go/index.json', new Response(JSON.stringify(index))).catch(() => {})
}

async function load(url, fresh) {
  const r = await fetch(url, fresh ? { cache: 'no-cache' } : {})
  if (!r.ok) throw new Error(`${url}: ${r.status}`)
  return r
}

const MOST = 200_000
/** Runs a program and returns its exit code and what it printed. */
async function run(module, args, onLine) {
  const go = new Go()
  go.argv = args
  go.env = { TMPDIR: '/tmp', HOME: '/' }
  let code = 0
  go.exit = (c) => (code = c)
  const decoder = new TextDecoder()
  let text = ''
  let line = ''
  onWrite = (fd, bytes) => {
    const more = decoder.decode(bytes, { stream: true })
    if (text.length < MOST) text += more
    if (!onLine || fd !== 2) return
    const lines = (line + more).split('\n')
    line = lines.pop().slice(-MOST)
    lines.forEach(onLine)
  }
  const instance = await WebAssembly.instantiate(module, go.importObject)
  await go.run(instance)
  // Go can end with a timer set, and throws when it fires.
  for (const timer of go._scheduledTimeouts.values()) clearTimeout(timer)
  return { code, text }
}

async function check(sources) {
  const encoder = new TextEncoder()
  for (const s of sources) put(s.name, encoder.encode(s.text))
  const compiled = await run(tools.compile, ['compile', '-p', 'main', '-complete', '-importcfg', 'importcfg', '-o', 'main.o', ...sources.map((s) => s.name)])
  if (compiled.code) return { stage: 'compile', text: compiled.text }
  const linked = await run(tools.link, ['link', '-importcfg', 'importcfg', '-buildmode', 'exe', '-s', '-w', '-o', 'main.wasm', 'main.o'])
  if (linked.code) return { stage: 'link', text: linked.text }
  const built = files.get('/main.wasm')
  const module = await WebAssembly.compile(built.data.slice(0, built.size))
  postMessage({ type: 'running' })
  const result = await run(module, ['main'], (text) => /^\{"(start|pass|fail)":/.test(text) && postMessage({ type: 'line', text }))
  return { stage: 'run', ...result }
}

onmessage = async ({ data }) => {
  try {
    if (data.type === 'prepare') {
      await prepare(data.id)
      postMessage({ type: 'ready', module: index.module })
    } else postMessage({ type: 'done', result: await check(data.sources) })
  } catch (e) {
    postMessage({ type: 'error', text: String(e?.message ?? e) })
  }
}
