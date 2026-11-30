import assert from 'node:assert/strict'
import { test } from 'node:test'
import { idOf, pick } from '../src/breakit/puzzle.mjs'
import { indent } from '../src/check/indent.mjs'

const seen = (results) => (id) => (results[id] ? { result: results[id] } : null)
const first = () => 0

test('a puzzle not solved yet comes first', () => {
  assert.equal(pick(['a', 'b', 'c'], seen({ a: 'solved', b: 'hints' }), null, first), 'c')
})

test('a puzzle the reader gave up on comes back', () => {
  assert.equal(pick(['a', 'b'], seen({ a: 'solved', b: 'missed' }), null, first), 'b')
})

test('the next puzzle is a different one while another is left', () => {
  assert.equal(pick(['a', 'b'], seen({}), 'a', first), 'b')
  assert.equal(pick(['a', 'b'], seen({ b: 'solved' }), 'a', first), 'a')
})

test('nothing is left once all are solved', () => {
  assert.equal(pick(['a', 'b'], seen({ a: 'solved', b: 'hints' }), 'a', first), null)
})

test('any of the puzzles left can come up', () => {
  assert.equal(pick(['a', 'b', 'c'], seen({}), null, () => 0.99), 'c')
})

test('two equal lines are two puzzles', () => {
  const lines = ['a()', '\treturn', 'b()', '\treturn']
  const ids = [2, 4].map((line) => idOf('stack', { file: 'stack.go', line, func: 'Pop' }, lines))
  assert.notEqual(ids[0], ids[1])
  assert.match(ids[0], /^break\/stack\//)
})

test('a new line keeps the indent, one deeper after an open brace', () => {
  assert.equal(indent('\t\tx := 1'), '\t\t')
  assert.equal(indent('\tfor {'), '\t\t')
  assert.equal(indent('func f() {'), '\t')
  assert.equal(indent(''), '')
})
