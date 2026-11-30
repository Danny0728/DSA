// Packs Go's own compiler, linker and packages so the website can check a reader's code in their browser.
//   npm run toolchain
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import zlib from 'node:zlib'

const web = path.resolve(import.meta.dirname, '..')
const root = path.resolve(web, '..')
const out = path.join(web, 'public/go')
const env = { ...process.env, GOOS: 'js', GOARCH: 'wasm' }

/** What a reader's code may import. */
export const PACKAGES = ['runtime', 'runtime/debug', 'fmt', 'os', 'sort', 'strings', 'strconv', 'math', 'math/rand', 'container/heap', 'container/list', 'slices', 'maps', 'errors', 'time', './check']

export const isCurrent = (index, version, source) => index?.version === version && index?.source === source
export const packageFile = (name) => `pkg/${name}.a`

const go = (...args) => execFileSync('go', args, { cwd: root, env, encoding: 'utf8', maxBuffer: 1e8 }).trim()

export function buildToolchain({ log = console.log } = {}) {
  const started = Date.now()
  const version = go('env', 'GOVERSION')
  const goroot = go('env', 'GOROOT')
  const source = createHash('sha1')
    .update(fs.readFileSync(path.join(root, 'check/check.go')))
    .update(fs.readFileSync(import.meta.filename))
    .digest('hex')
  const file = path.join(out, 'index.json')
  const index = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null
  // What the page knows about it, without loading anything.
  const tell = (id) => {
    fs.mkdirSync(path.join(web, 'src/generated'), { recursive: true })
    fs.writeFileSync(path.join(web, 'src/generated/go.json'), JSON.stringify({ id }))
  }
  if (isCurrent(index, version, source)) return tell(index.id)

  fs.rmSync(out, { recursive: true, force: true })
  fs.mkdirSync(out, { recursive: true })
  const sizes = {}
  const pack = (name, bytes) => {
    const packed = zlib.gzipSync(bytes, { level: 9 })
    fs.writeFileSync(path.join(out, name), packed)
    sizes[name] = packed.length
  }
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'godeck-go-'))
  try {
    for (const tool of ['compile', 'link']) {
      const built = path.join(tmp, `${tool}.wasm`)
      go('build', '-trimpath', '-ldflags=-s -w', '-o', built, `cmd/${tool}`)
      // Not called .gz, so no server unpacks it on the way.
      pack(`${tool}.bin`, fs.readFileSync(built))
    }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true })
  }
  const parts = []
  const files = {}
  let importcfg = ''
  let at = 0
  for (const line of go('list', '-export', '-trimpath', '-deps', '-f', '{{.ImportPath}}|{{.Export}}', ...PACKAGES).split('\n')) {
    const [name, built] = line.trim().split('|')
    if (!built) continue
    const bytes = fs.readFileSync(built)
    files[packageFile(name)] = [at, bytes.length]
    importcfg += `packagefile ${name}=${packageFile(name)}\n`
    at += bytes.length
    parts.push(bytes)
  }
  pack('packages.bin', Buffer.concat(parts))
  fs.copyFileSync(path.join(goroot, 'LICENSE'), path.join(out, 'LICENSE.txt'))
  const bytes = Object.values(sizes).reduce((a, b) => a + b, 0)
  const module = fs.readFileSync(path.join(root, 'go.mod'), 'utf8').match(/^module\s+(\S+)/m)[1]
  const id = `${version}-${source.slice(0, 8)}`
  tell(id)
  fs.writeFileSync(file, JSON.stringify({ version, source, id, module, bytes, sizes, importcfg, files }))
  log(`Packed the Go compiler: ${(bytes / 1e6).toFixed(1)} MB, ${Math.round((Date.now() - started) / 1000)} s`)
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) buildToolchain()
