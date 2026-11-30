import assert from 'node:assert/strict'
import { test } from 'node:test'
import { counts, dueIn, next, status } from '../src/interview/rules.mjs'

const DAY = 86_400_000
const now = 100 * DAY
const ago = (days, step = 1, result = 'missed') => ({ result, at: now - days * DAY, ...(step && { step }) })
const from = (map) => (slug) => map[slug] ?? null
const first = () => 0
const last = () => 0.999

test('a question is new, due, for later or solved', () => {
  assert.equal(status(null, now), 'new')
  assert.equal(status(ago(3), now), 'due')
  assert.equal(status(ago(2), now), 'later')
  assert.equal(status(ago(6, 2, 'solved'), now), 'later')
  assert.equal(status(ago(7, 2, 'solved'), now), 'due')
  assert.equal(status(ago(1, 0, 'solved'), now), 'solved')
})

test('the days left are rounded up', () => {
  assert.equal(dueIn(ago(2.5), now), 1)
  assert.equal(dueIn(ago(0), now), 3)
  assert.equal(dueIn(ago(0.1), now), 3)
})

test('each filter counts its questions', () => {
  const savedOf = from({ a: ago(5), b: ago(1), c: ago(1, 0, 'solved') })
  assert.deepEqual(counts(['a', 'b', 'c', 'd'], savedOf, now), { all: 4, new: 1, redo: 2, solved: 1 })
})

test('next is the one overdue for longest', () => {
  assert.equal(next(['a', 'b', 'c'], from({ b: ago(5), c: ago(8) }), now, null, first), 'c')
})

test('then a new one, at random', () => {
  const savedOf = from({ a: ago(1) })
  assert.equal(next(['a', 'b', 'c'], savedOf, now, null, first), 'b')
  assert.equal(next(['a', 'b', 'c'], savedOf, now, null, last), 'c')
  assert.equal(next(['a', 'b', 'c'], savedOf, now, 'b', first), 'c')
})

test('then any but the current', () => {
  const savedOf = from({ a: ago(1), b: ago(1), c: ago(1, 0, 'solved') })
  assert.equal(next(['a', 'b', 'c'], savedOf, now, 'a', first), 'b')
  assert.equal(next(['a', 'b', 'c'], savedOf, now, 'a', last), 'c')
})

test('never the current, even when it is due', () => {
  assert.equal(next(['a', 'b'], from({ a: ago(9), b: ago(1) }), now, 'a', first), 'b')
})

test('none when there is nothing else', () => {
  assert.equal(next([], from({}), now, null, first), null)
  assert.equal(next(['a'], from({}), now, 'a', first), null)
})
