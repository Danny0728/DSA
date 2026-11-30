import assert from 'node:assert/strict'
import { test } from 'node:test'
import { add, dueAt, outcome, parse, parseDrafts, review } from '../src/progress-core.mjs'

test('anything unreadable counts as no progress', () => {
  for (const bad of [null, '', '{', '[]', '3', '{"v":1}', '{"results":3}', '{"results":[1]}']) assert.deepEqual(parse(bad), {})
})

test('a saved result can be read back, and a later one replaces it', () => {
  const once = add({}, 'break/stack/Pop', 'missed', 1000)
  const twice = add(once, 'break/stack/Pop', 'solved', 2000)
  assert.deepEqual(parse(JSON.stringify({ results: twice })), { 'break/stack/Pop': { result: 'solved', at: 2000 } })
  assert.equal(once['break/stack/Pop'].result, 'missed')
})

test('entries from a newer or broken version are dropped', () => {
  assert.deepEqual(parse('{"results":{"a":{"result":"solved","at":1},"b":{"result":"flying","at":1},"c":null}}'), { a: { result: 'solved', at: 1 } })
})

const DAY = 86_400_000
const at = (days) => days * DAY
const saved = (result, step, day) => ({ result, at: at(day), ...(step && { step }) })

test('a new question that is solved never comes back', () => {
  assert.deepEqual(review(null, 'solved', at(0)), saved('solved', undefined, 0))
  assert.equal(dueAt(review(null, 'solved', at(0))), null)
})

test('one that needed hints or was missed comes back in 3 days', () => {
  for (const result of ['hints', 'missed']) {
    assert.deepEqual(review(null, result, at(1)), saved(result, 1, 1))
    assert.equal(dueAt(review(null, result, at(1))), at(4))
  }
})

test('solved when due, it comes back once more after 7 days', () => {
  const second = review(saved('missed', 1, 0), 'solved', at(3))
  assert.deepEqual(second, saved('solved', 2, 3))
  assert.equal(dueAt(second), at(10))
  assert.deepEqual(review(second, 'solved', at(10)), saved('solved', undefined, 10))
})

test('missed or helped at any time starts again at 3 days', () => {
  for (const before of [saved('missed', 1, 0), saved('solved', 2, 0), saved('solved', undefined, 0)]) {
    for (const result of ['hints', 'missed']) assert.deepEqual(review(before, result, at(20)), saved(result, 1, 20))
  }
})

test('solving it before it is due changes nothing', () => {
  for (const before of [saved('missed', 1, 0), saved('solved', 2, 0)]) assert.equal(review(before, 'solved', at(2)), before)
})

test('a step is read back, and an unknown one is dropped', () => {
  const read = parse(JSON.stringify({ results: { a: saved('missed', 1, 0), b: { result: 'hints', at: 1, step: 9 } } }))
  assert.deepEqual(read, { a: saved('missed', 1, 0), b: { result: 'hints', at: 1 } })
})

test('a draft can be read back, and an unreadable one is none', () => {
  const draft = { text: 'package main', picked: true, hints: 2 }
  assert.deepEqual(parseDrafts(JSON.stringify({ a: draft })), { a: draft })
  for (const bad of [null, '', '{', '[]', '3', '{"a":3}', '{"a":{"text":1,"picked":true,"hints":0}}', '{"a":{"text":"","picked":true,"hints":"x"}}']) assert.deepEqual(parseDrafts(bad), {})
})

test('help and giving up decide the result', () => {
  assert.equal(outcome({ hints: 0, shown: false }), 'solved')
  assert.equal(outcome({ hints: 1, shown: false }), 'hints')
  assert.equal(outcome({ hints: 2, shown: true }), 'missed')
})
