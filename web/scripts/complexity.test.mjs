import assert from 'node:assert/strict'
import { test } from 'node:test'
import { explain } from '../src/complexity.mjs'

test('explains every letter once, in order', () => {
  assert.deepEqual(explain([['Time', 'O(V + E)'], ['Space', 'O(V)']]).map(([w]) => w), ['V', 'E'])
  assert.deepEqual(explain([['Best', 'O(n log n)'], ['Worst', 'O(n²)']]).map(([w]) => w), ['n', 'log n'])
  assert.deepEqual(explain([['Time', 'O(2ⁿ)']]).map(([w]) => w), ['n'])
  assert.deepEqual(explain([['Space', 'O(1)']]), [])
})

test('a topic can replace a meaning, and an unknown letter has none', () => {
  assert.deepEqual(explain([['Time', 'O(n)']], { n: 'nodes' }), [['n', 'nodes']])
  assert.deepEqual(explain([['Time', 'O(W)']]), [['W', undefined]])
})
