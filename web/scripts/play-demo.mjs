// Plays one demo of a built dsa.wasm and prints its trace. Runs on its own so a run that never ends can be stopped.
import fs from 'node:fs'
import path from 'node:path'
import { startWasm } from './catalog.mjs'

const [wasm, glue, slug, demo, input] = process.argv.slice(2)
const host = await startWasm(fs.readFileSync(glue, 'utf8'), fs.readFileSync(path.resolve(wasm)))
let result
try {
  const { trace, out } = host.run(slug, Number(demo), JSON.parse(input))
  result = { ...trace, out }
} catch (e) {
  result = { frames: [], error: String(e.message ?? e) }
}
fs.writeFileSync(1, JSON.stringify(result))
process.exit(0)
