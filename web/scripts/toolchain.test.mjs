import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { isCurrent, PACKAGES, packageFile } from './toolchain.mjs'

const index = { version: 'go1.26.5', source: 'abc' }

test('the packed compiler is rebuilt when Go or the check package changes', () => {
  assert.equal(isCurrent(index, 'go1.26.5', 'abc'), true)
  assert.equal(isCurrent(index, 'go1.27.0', 'abc'), false)
  assert.equal(isCurrent(index, 'go1.26.5', 'abd'), false)
  assert.equal(isCurrent(null, 'go1.26.5', 'abc'), false)
})

test('every package gets its own file name', () => {
  assert.equal(packageFile('container/heap'), 'pkg/container/heap.a')
  assert.notEqual(packageFile('a/b'), packageFile('a_b'))
})

test('every package a topic or question uses is packed with the compiler', () => {
  const root = path.resolve(import.meta.dirname, '../..')
  for (const file of fs.globSync(['dsa/*/*/*.go', 'interview/**/*.go'], { cwd: root })) {
    if (/(demo|_test)\.go$/.test(file)) continue
    const text = fs.readFileSync(path.join(root, file), 'utf8')
    const block = text.match(/^import \(([^)]*)\)/m)?.[1] ?? text.match(/^import (.*)$/m)?.[1] ?? ''
    for (const [, name] of block.matchAll(/"([^"]+)"/g)) {
      if (name.includes('.')) continue // this repo's own packages
      assert.ok(PACKAGES.includes(name), `${file} imports ${name}`)
    }
  }
})
