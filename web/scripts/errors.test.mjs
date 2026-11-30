import assert from 'node:assert/strict'
import { test } from 'node:test'
import { compileErrors } from '../src/check/errors.mjs'

const files = [{ name: 'list.go', text: 'package list\n\nfunc f() {\n' }]

test('errors point into the reader’s file', () => {
  assert.deepEqual(compileErrors('./list.go:3:7: declared and not used: x\n', files), [{ file: 'list.go', line: 3, text: 'declared and not used: x' }])
})

test('an error past the end is on the last line', () => {
  assert.equal(compileErrors('list.go:5:1: syntax error: unexpected EOF\n', files)[0].line, 3)
  assert.equal(compileErrors('list.go:2:1: syntax error: package statement must be first\n', [{ name: 'list.go', text: '' }])[0].line, 1)
})

test('what the hidden check needs is said once, in plain words', () => {
  const text = 'check.go:61:4: l.Reverse undefined (type *LinkedList has no field or method Reverse)\ncheck.go:62:4: l.Reverse undefined (type *LinkedList has no field or method Reverse)\ncheck.go:70:2: undefined: listOf\n'
  assert.deepEqual(compileErrors(text, files), [
    { file: '', line: 0, text: 'The check needs Reverse, and it isn’t there.' },
    { file: '', line: 0, text: 'The check needs listOf, and it isn’t there.' },
  ])
})

test('the reader’s own errors come first, without repeats', () => {
  const got = compileErrors('check.go:1:1: too many arguments in call\nlist.go:3:1: oops\nlist.go:3:9: oops\n', files)
  assert.deepEqual(got.map((e) => e.text), ['oops', 'The check can’t use this code: too many arguments in call'])
})

test('other output is not an error list', () => {
  assert.deepEqual(compileErrors('something else', files), [])
})

test('a name the hidden check also uses is said plainly, on the reader’s line', () => {
  const says = (name, line) => [{ file: 'list.go', line, text: `The check uses the name ${name} too. Rename yours.` }]
  assert.deepEqual(compileErrors('list.go:3:6: check already declared through import of package check ("example.com/check")\n\tcheck.go:7:2: other declaration of check\n', files), says('check', 3))
  assert.deepEqual(compileErrors('zz_main.go:10:6: main redeclared in this block\n\tlist.go:2:6: other declaration of main\n', files), says('main', 2))
})

test('two of the reader’s own names that clash are Go’s to explain', () => {
  const own = 'sort already declared through import of package sort ("sort")'
  assert.deepEqual(compileErrors(`list.go:3:6: ${own}\n\tlist.go:1:8: other declaration of sort\n`, files), [{ file: 'list.go', line: 3, text: own }])
})
