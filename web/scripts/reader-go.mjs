// Compiles and checks code on this computer the way a reader's browser does.
import { execFile, execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { promisify } from 'node:util'
import { program } from '../src/check/program.mjs'

const exec = promisify(execFile)
const root = path.resolve(import.meta.dirname, '../..')
const module = fs.readFileSync(path.join(root, 'go.mod'), 'utf8').match(/^module\s+(\S+)/m)[1]
export const goroot = execFileSync('go', ['env', 'GOROOT'], { encoding: 'utf8' }).trim()
const runGo = path.join(goroot, 'lib/wasm/wasm_exec_node.js')
const env = { ...process.env, GOOS: 'js', GOARCH: 'wasm' }

/** Runs a script in its own Node, and stops it after a while. */
export const node = (args, timeout) => exec(process.execPath, ['--stack-size=8192', ...args], { timeout, killSignal: 'SIGKILL', maxBuffer: 1e8, env: { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot } })

/**
 * @param {{ name: string, text: string }[]} files
 * @returns {Promise<{ result: 'compile' | 'pass' | 'fail' | 'slow', name?: string, text?: string, took?: string }>}
 * A slow one was right but late, or had to be stopped. The name is the case it didn't pass.
 */
export async function checkCode(files, checkText, ms = 5000) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'godeck-reader-'))
  try {
    for (const f of program(files, checkText, module)) fs.writeFileSync(path.join(dir, f.name), f.text)
    fs.writeFileSync(path.join(dir, 'go.mod'), `module reader\n\ngo 1.22\n\nrequire ${module} v0.0.0\n\nreplace ${module} => ${root.replaceAll('\\', '/')}\n`)
    try {
      await exec('go', ['build', '-o', 'main.wasm', '.'], { cwd: dir, env: { ...env, GOFLAGS: '-mod=mod', GOPROXY: 'off' } })
    } catch (e) {
      return { result: 'compile', text: e.stderr }
    }
    const { stderr, killed } = await node([runGo, path.join(dir, 'main.wasm')], ms).catch((e) => e)
    const lines = stderr.split('\n').filter((l) => /^\{"(start|pass|fail)":/.test(l)).map((l) => JSON.parse(l))
    const end = lines.at(-1) ?? {}
    if (end.pass) return { result: 'pass' }
    const name = end.fail?.name ?? lines.findLast((l) => l.start)?.start ?? 'the check'
    return end.fail?.took || (killed && !end.fail) ? { result: 'slow', name, took: end.fail?.took } : { result: 'fail', name }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 })
  }
}
