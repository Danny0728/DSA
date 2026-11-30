import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { checkQuestion, checkTopicName, readQuestions } from './questions.mjs'

const FILES = ['question.json', 'answer.go', 'starter.go', 'check.go']
const TOPICS = [{ slug: 'binary-search', title: 'Binary search' }, { slug: 'queue', title: 'Queue' }]
const source = (extra) => ({ company: 'Flipkart', role: 'SDE2', outcome: 'Offer', date: '2026-10', site: 'LeetCode Discuss', link: 'https://example.com/1', kind: 'candidate', checked: '2026-11-30', ...extra })
const question = (extra) => ({
  title: 'Two price lists',
  level: 'Hard',
  situation: 'Two shops send you prices.',
  example: { in: 'a = 1', out: '1' },
  options: [
    { pick: 'Binary search', right: true, why: 'They are sorted.' },
    { pick: 'Merge', why: 'Reads it all.' },
    { pick: 'Min heap', why: 'One at a time.' },
    { pick: 'Hash table', why: 'No order.' },
  ],
  hints: ['One', 'Two'],
  cost: [['Time', 'O(log k)'], ['Space', 'O(1)']],
  letters: { k: 'the position' },
  why: 'Half goes each time.',
  followUps: [{ ask: 'And on two machines?', say: 'Send the cut.' }],
  topics: ['binary-search'],
  sources: [source()],
  ...extra,
})
const problems = (extra, names = FILES, slug = 'two-price-lists') => checkQuestion(slug, question(extra), names, TOPICS)
const { options } = question()
const edit = (i, change) => options.map((o, j) => (i === j ? { ...o, ...change } : o))

test('a good question has no problems', () => assert.deepEqual(problems(), []))

const bad = {
  'no sources': [{ sources: [] }, 'sources: add where it was reported'],
  'a source without its link': [{ sources: [source({ link: undefined })] }, 'sources: the first one has no "link"'],
  'a source without its company': [{ sources: [source({ company: '' })] }, 'sources: the first one has no "company"'],
  'a source without its date': [{ sources: [source(), source({ date: undefined })] }, 'sources: the second one has no "date"'],
  'a source without its site': [{ sources: [source({ site: undefined })] }, 'sources: the first one has no "site"'],
  'a source without its checked date': [{ sources: [source({ checked: undefined })] }, 'sources: the first one has no "checked"'],
  'a date that is not a month': [{ sources: [source({ date: 'Oct 2026' })] }, 'sources: "Oct 2026" should be a year and month, such as 2026-10'],
  'an unknown kind of source': [{ sources: [source({ kind: 'rumour' })] }, 'sources: kind must be "candidate" or "compiled", not "rumour"'],
  'a link that is not https': [{ sources: [source({ link: 'http://example.com' })] }, 'sources: "http://example.com" must start with https://'],
  'three options': [{ options: options.slice(0, 3) }, 'options: there must be four, and there are 3'],
  'two right options': [{ options: edit(1, { right: true }) }, 'options: exactly one must be right, and 2 are'],
  'a wrong option with no reason': [{ options: edit(2, { why: '' }) }, 'options: say why not "Min heap"'],
  'a right option with no reason': [{ options: edit(0, { why: undefined }) }, 'options: say why "Binary search"'],
  'the same option twice': [{ options: edit(2, { pick: 'Merge' }) }, 'options: "Merge" is there twice'],
  'no hints': [{ hints: [] }, 'hints: there must be 1 to 3, and there are 0'],
  'four hints': [{ hints: ['a', 'b', 'c', 'd'] }, 'hints: there must be 1 to 3, and there are 4'],
  'no follow-ups': [{ followUps: [] }, 'followUps: there must be 1 or 2, and there are 0'],
  'three follow-ups': [{ followUps: Array(3).fill(question().followUps[0]) }, 'followUps: there must be 1 or 2, and there are 3'],
  'a follow-up with no answer': [{ followUps: [{ ask: 'Why?' }] }, 'followUps: each needs "ask" and "say"'],
  'an unknown level': [{ level: 'Nightmare' }, 'level must be Easy, Medium or Hard, not "Nightmare"'],
  'an unknown topic': [{ topics: ['tries'] }, 'topics: there is no topic folder called "tries"'],
  'no topics': [{ topics: [] }, 'topics: name at least one topic folder'],
  'a cost letter nobody explained': [{ letters: {} }, 'cost: say what "k" means, for example "letters": { "k": "..." }'],
  'no situation': [{ situation: '' }, '"situation" is missing'],
  'no reason': [{ why: undefined }, '"why" is missing'],
  'no example': [{ example: { in: 'a' } }, 'example needs "in" and "out"'],
  'a well-known name that leaks nothing but has no link': [{ knownAs: { name: 'Kth of two' } }, 'knownAs needs "name" and an https "link"'],
}
for (const [name, [extra, problem]] of Object.entries(bad)) test(`${name} is a problem`, () => assert.deepEqual(problems(extra), [problem]))

for (const name of ['answer.go', 'starter.go', 'check.go']) {
  test(`a missing ${name} is a problem`, () => assert.deepEqual(problems({}, FILES.filter((f) => f !== name)), [`${name} is missing`]))
}

test('each part that gives it away is named', () => {
  const knownAs = { name: 'LFU cache', link: 'https://example.com' }
  assert.deepEqual(problems({ title: 'Flipkart prices' }), ['title gives it away: "Flipkart"'])
  assert.deepEqual(problems({ situation: 'Use a BINARY  SEARCH here.' }), ['situation gives it away: "Binary search"'])
  assert.deepEqual(problems({ example: { in: 'an lfu cache', out: '1' }, knownAs }), ['example gives it away: "LFU cache"'])
  assert.deepEqual(problems({ topics: ['queue'], situation: 'People in a queue.' }), ['situation gives it away: "Queue"'])
  assert.deepEqual(problems({}, FILES, 'binary-search-prices'), ['folder name gives it away: "Binary search"'])
  assert.deepEqual(problems({ situation: 'Uber-like prices.', sources: [source(), source({ company: 'Uber' })] }), ['situation gives it away: "Uber"'])
})

test('a word inside another is not a leak', () => {
  assert.deepEqual(problems({ topics: ['queue'], situation: 'They are all queued.' }), [])
})

test('a topic cannot take the room’s address', () => {
  assert.equal(checkTopicName('interview'), '"interview" is the Interview room’s address. Rename this folder.')
  assert.equal(checkTopicName('stack'), null)
})

const folder = (questions) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'godeck-questions-'))
  for (const [slug, q] of Object.entries(questions)) {
    fs.mkdirSync(path.join(dir, slug, 'tries'), { recursive: true })
    const files = {
      'question.json': typeof q === 'string' ? q : JSON.stringify(q),
      'answer.go': '// Package lists is the answer.\npackage lists\n\nfunc F() int { return 1 }\n',
      'starter.go': '//go:build ignore\r\n\r\npackage lists\r\n\r\nfunc F() int {\r\n\treturn 0\r\n}\r\n',
      'check.go': 'package lists\n\nimport "x/check"\n\nfunc Check(t *check.T) {}\n',
    }
    for (const [name, text] of Object.entries(files)) fs.writeFileSync(path.join(dir, slug, name), text)
  }
  return dir
}

test('the grid knows little, and the page has the rest', () => {
  const dir = folder({ 'two-price-lists': question({ sources: [source(), source({ link: 'https://example.com/2' }), source({ company: 'Uber' })] }) })
  const { questions, problems } = readQuestions(dir, TOPICS)
  assert.deepEqual(problems, [])
  const [{ card, page }] = questions
  assert.deepEqual(card, { slug: 'two-price-lists', title: 'Two price lists', level: 'Hard', topics: ['binary-search'], companies: ['Flipkart', 'Uber'] })
  assert.equal(page.starter, 'package main\n\nfunc F() int {\n\treturn 0\n}')
  assert.equal(page.answer, '// Package lists is the answer.\npackage main\n\nfunc F() int { return 1 }')
  assert.ok(page.check.startsWith('package lists'))
  assert.deepEqual(page.letters, [['k', 'the position']])
  assert.equal(page.sources.length, 3)
})

test('a draft is left out, whatever state it is in', () => {
  assert.deepEqual(readQuestions(folder({ new: { draft: true } }), TOPICS), { questions: [], problems: [] })
})

test('problems say which question', () => {
  const { problems } = readQuestions(folder({ one: question({ hints: [] }), two: '{' }), TOPICS)
  assert.equal(problems[0], 'interview/one/question.json: hints: there must be 1 to 3, and there are 0')
  assert.match(problems[1], /^interview\/two\/question.json: /)
})

test('no folder means no questions', () => {
  assert.deepEqual(readQuestions(path.join(os.tmpdir(), 'godeck-nothing-here'), TOPICS), { questions: [], problems: [] })
})
