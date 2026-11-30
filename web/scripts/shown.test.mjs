import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { display } from './source.mjs'

const dsa = path.resolve(import.meta.dirname, '../../dsa')

// A variable used only by the hidden viz calls would be unused in the code people copy.
test('the code shown on the site compiles on its own', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'godeck-shown-'))
  try {
    fs.writeFileSync(path.join(tmp, 'go.mod'), 'module shown\n\ngo 1.20\n')
    for (const file of fs.globSync('*/*/*.go', { cwd: dsa })) {
      if (file.endsWith('_test.go') || ['demo.go', 'check.go'].includes(path.basename(file))) continue
      fs.mkdirSync(path.join(tmp, path.dirname(file)), { recursive: true })
      fs.writeFileSync(path.join(tmp, file), display(fs.readFileSync(path.join(dsa, file), 'utf8')).lines.join('\n') + '\n')
    }
    let problems = ''
    try {
      execFileSync('go', ['build', './...'], { cwd: tmp, env: { ...process.env, GOOS: 'js', GOARCH: 'wasm' }, stdio: 'pipe', encoding: 'utf8' })
    } catch (e) {
      problems = e.stderr
    }
    assert.equal(problems, '')
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true })
  }
})

test('a new topic’s code compiles as shown too', async () => {
  const { topicFiles } = await import('./new-topic.mjs')
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'godeck-new-'))
  try {
    fs.writeFileSync(path.join(tmp, 'go.mod'), 'module shown\n\ngo 1.20\n')
    const code = topicFiles('heap-sort', 'example.com/m')['heap_sort.go']
    fs.writeFileSync(path.join(tmp, 'heap_sort.go'), display(code).lines.join('\n') + '\n')
    execFileSync('go', ['build', './...'], { cwd: tmp, env: { ...process.env, GOOS: 'js', GOARCH: 'wasm' }, stdio: 'pipe', encoding: 'utf8' })
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true })
  }
})

test('a new question is a draft whose answer passes and whose starter doesn’t', async () => {
  const { questionFiles } = await import('./new-topic.mjs')
  const { checkCode } = await import('./reader-go.mjs')
  const { checkQuestion, shown } = await import('./questions.mjs')
  const module = fs.readFileSync(path.resolve(dsa, '../go.mod'), 'utf8').match(/^module\s+(\S+)/m)[1]
  const files = questionFiles('late-trains', module)
  assert.deepEqual(Object.keys(files).sort(), ['answer.go', 'check.go', 'check_test.go', 'question.json', 'starter.go', 'tries/wrong.go'])
  const { draft, ...question } = JSON.parse(files['question.json'])
  assert.equal(draft, true)
  const todo = checkQuestion('late-trains', question, Object.keys(files), [{ slug: 'binary-search', title: 'Binary search' }])
  assert.deepEqual(todo, ['sources: the first one has no "company"', 'sources: the first one has no "date"', 'sources: the first one has no "site"', 'sources: the first one has no "link"', 'sources: the first one has no "checked"'])
  const run = (name) => checkCode([{ name: 'answer.go', text: shown(files[name]) + '\n' }], files['check.go'])
  assert.equal((await run('answer.go')).result, 'pass')
  assert.equal((await run('starter.go')).result, 'fail')
  assert.equal((await run('tries/wrong.go')).result, 'fail')
})
