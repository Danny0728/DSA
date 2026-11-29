import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { checkStory, playStory } from '../src/story/story.mjs'

const story = (extra) => ({
  title: 'T',
  problem: 'P',
  items: [{ id: 'a', at: [0, 0] }, { id: 'b', at: [1, 0], hidden: true }],
  steps: [
    { say: 'One', active: ['a'], done: ['a'], tag: { a: 'Here' } },
    { say: 'Two', show: ['b'], move: { b: [2, 1] }, link: [['a', 'b']], glow: [['a', 'b']] },
    { say: 'Three', clear: ['a'], unlink: [['a', 'b']], tag: { a: '' } },
  ],
  ...extra,
})

test('highlights last one step and everything else stays', () => {
  const [one, two, three] = playStory(story())
  const a = (beat) => beat.items.find((i) => i.id === 'a')
  assert.deepEqual([a(one).active, a(two).active], [true, false])
  assert.deepEqual([a(one).mark, a(two).mark, a(three).mark], ['done', 'done', ''])
  assert.deepEqual([a(two).tag, a(three).tag], ['Here', ''])
  assert.deepEqual(two.links, [{ from: 'a', to: 'b', glow: true }])
  assert.deepEqual(three.links, [])
  assert.equal(one.items[1].hidden, true)
  assert.deepEqual(one.items[1].at, [1, 0])
  assert.deepEqual([two.items[1].hidden, two.items[1].at], [false, [2, 1]])
})

test('one of two opposite links can be highlighted', () => {
  const [beat] = playStory(story({ links: [['a', 'b'], ['b', 'a']], steps: [{ say: 'x', glow: [['b', 'a']] }] }))
  assert.deepEqual(beat.links.map((l) => l.glow), [false, true])
})

test('a scene lasts until the next one, and "only" clears the board', () => {
  const beats = playStory(story({
    zones: [{ id: 'z', at: [0, 0], size: [1, 1], hidden: true }],
    steps: [{ scene: 'Home', say: 'x' }, { say: 'x' }, { scene: 'Road', say: 'x', only: ['z'] }, { say: 'x', show: ['b'], hide: ['z'] }],
  }))
  assert.deepEqual(beats.map((b) => b.scene), ['Home', 'Home', 'Road', 'Road'])
  assert.deepEqual(beats.map((b) => b.items.filter((i) => !i.hidden).map((i) => i.id).join()), ['a', 'a', '', 'b'])
  assert.deepEqual(beats.map((b) => b.zones[0].hidden), [true, true, false, true])
})

test('mistakes are reported in plain words', () => {
  const has = (extra, words) => assert.match(checkStory(story(extra)).join(' | '), words)
  assert.deepEqual(checkStory(story()), [])
  has({ title: '' }, /"title" is missing/)
  has({ steps: [] }, /"steps" needs at least one/)
  has({ steps: [{ say: 'x', active: ['zzz'] }] }, /step 1 mentions "zzz"/)
  has({ zones: [{ id: 'z', at: [0, 0], size: [1, 1] }], steps: [{ say: 'x', move: { z: [1, 1] } }] }, /step 1 can only show, hide or highlight the zone "z"/)
  has({ steps: [{ say: 'x', only: ['zzz'] }] }, /step 1 mentions "zzz"/)
  has({ steps: [{ say: 'x', link: [['a', 'zzz']] }] }, /step 1 mentions "zzz"/)
  has({ steps: [{ say: 'x', highlight: ['a'] }] }, /unknown key "highlight"/)
  has({ steps: [{ say: 'x', move: { a: [1] } }] }, /not \[x, y\]/)
  has({ items: [{ id: 'a', icon: 'spaceship', at: [0, 0] }], steps: [{ say: 'x' }] }, /unknown icon "spaceship"/)
  has({ items: [{ id: 'a', at: [0, 0] }, { id: 'a', at: [1, 0] }], steps: [{ say: 'x' }] }, /share the id "a"/)
})

test('every use case in the repo is valid', () => {
  const dsa = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../dsa')
  const files = fs.globSync('*/*/usecase.json', { cwd: dsa })
  assert.ok(files.length > 0)
  for (const f of files) assert.deepEqual(checkStory(JSON.parse(fs.readFileSync(path.join(dsa, f), 'utf8'))), [], f)
})
