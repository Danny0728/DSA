import assert from 'node:assert/strict'
import { test } from 'node:test'
import { addRecordings, lineId, storyLines } from './voice-lines.mjs'

const story = () => ({ steps: [
  { say: 'One', narrate: 'First' },
  { say: 'Two', choose: [{ pick: 'a' }, { pick: 'b', wrong: [{ say: 'Oops' }, { say: 'Two' }] }] },
] })

test('every line is found once, wrong moves included', () => {
  assert.deepEqual(storyLines(story()), ['First', 'Two', 'Oops'])
})

test('a story uses recordings only when it has all of them', () => {
  const half = story()
  assert.equal(addRecordings(half, (id) => id !== lineId('Oops')), 1)
  assert.equal(half.steps[0].recording, undefined)
  const full = story()
  assert.equal(addRecordings(full, () => true), 0)
  assert.equal(full.steps[0].recording, lineId('First'))
  assert.equal(full.steps[1].choose[1].wrong[0].recording, lineId('Oops'))
})

test('new words need a new recording', () => assert.notEqual(lineId('One'), lineId('One.')))

test('a big number is sent to the voice without its comma', () => {
  assert.deepEqual(storyLines({ steps: [{ say: 'Two of 10,000, or 1,000,000. Rows 1, 2,3.' }] }), ['Two of 10000, or 1000000. Rows 1, 2,3.'])
})
