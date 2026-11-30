// Every question's answer, starter and tries, checked as a reader's own code would be.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { describe, test } from 'node:test'
import { shown } from './questions.mjs'
import { checkCode } from './reader-go.mjs'

const dir = path.resolve(import.meta.dirname, '../../interview')
const read = (...p) => fs.readFileSync(path.join(dir, ...p), 'utf8').replace(/\r\n/g, '\n')
const ready = fs.globSync('*/question.json', { cwd: dir }).map((f) => path.dirname(f)).filter((slug) => !JSON.parse(read(slug, 'question.json')).draft).sort()
const run = (text, check) => checkCode([{ name: 'answer.go', text: shown(text) + '\n' }], check, 8000)

describe('interview', { concurrency: 3 }, () => {
  for (const slug of ready) {
    const check = read(slug, 'check.go')
    test(`${slug}: the answer passes`, async () => assert.deepEqual(await run(read(slug, 'answer.go'), check), { result: 'pass' }))
    test(`${slug}: the starter compiles and doesn't pass`, async () => assert.match((await run(read(slug, 'starter.go'), check)).result, /fail|slow/))
    const tries = fs.globSync('tries/*.go', { cwd: path.join(dir, slug) }).sort()
    const wants = tries.map((f) => read(slug, f).match(/^\/\/ want: (pass|fail|slow)$/m)?.[1])
    tries.forEach((f, i) => test(`${slug}: ${path.basename(f)} should ${wants[i]}`, async () => {
      const r = await run(read(slug, f), check)
      assert.equal(r.result, wants[i], JSON.stringify(r))
    }))
    test(`${slug}: the tries show what the check catches`, () => {
      assert.ok(wants.includes('fail'), 'add a wrong answer to tries/, with // want: fail')
      if (check.includes('t.Fast(')) assert.ok(wants.includes('slow'), 'add a slow answer to tries/, with // want: slow')
    })
  }
})
