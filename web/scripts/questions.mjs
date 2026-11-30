// Reads and checks the Interview room's questions. Every folder in interview/ is one.
import fs from 'node:fs'
import path from 'node:path'
import { explain } from '../src/complexity.mjs'
import { display } from './source.mjs'

const LEVELS = ['Easy', 'Medium', 'Hard']
const KINDS = ['candidate', 'compiled']
const NEEDED = ['answer.go', 'starter.go', 'check.go']
const ORDER = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth']
const list = (v) => (Array.isArray(v) ? v : [])
const https = (link) => /^https:\/\/\S+$/.test(link ?? '')

/** What to do about a topic folder's name, or null. */
export const checkTopicName = (slug) => (slug === 'interview' ? `"${slug}" is the Interview room’s address. Rename this folder.` : null)

/**
 * What its author must fix before a question can be published.
 * @param names the files in its folder
 * @param topics the site's topics, as { slug, title }
 */
export function checkQuestion(slug, q, names, topics) {
  const problems = NEEDED.filter((f) => !names.includes(f)).map((f) => `${f} is missing`)
  const say = (text) => void problems.push(text)

  for (const part of ['title', 'situation', 'why']) if (!q[part]) say(`"${part}" is missing`)
  if (!q.example?.in || !q.example?.out) say('example needs "in" and "out"')
  if (!LEVELS.includes(q.level)) say(`level must be Easy, Medium or Hard, not "${q.level}"`)

  const options = list(q.options)
  const right = options.filter((o) => o.right)
  if (options.length !== 4) say(`options: there must be four, and there are ${options.length}`)
  if (right.length !== 1) say(`options: exactly one must be right, and ${right.length} are`)
  for (const [i, o] of options.entries()) {
    if (!o.why) say(`options: say why ${o.right ? '' : 'not '}"${o.pick}"`)
    if (options.findIndex((p) => p.pick === o.pick) < i) say(`options: "${o.pick}" is there twice`)
  }

  const hints = list(q.hints)
  if (hints.length < 1 || hints.length > 3) say(`hints: there must be 1 to 3, and there are ${hints.length}`)
  const followUps = list(q.followUps)
  if (followUps.length < 1 || followUps.length > 2) say(`followUps: there must be 1 or 2, and there are ${followUps.length}`)
  if (followUps.some((f) => !f.ask || !f.say)) say('followUps: each needs "ask" and "say"')

  if (!list(q.cost).length) say('"cost" is missing')
  for (const [word, meaning] of explain(list(q.cost), q.letters)) {
    if (!meaning) say(`cost: say what "${word}" means, for example "letters": { "${word}": "..." }`)
  }

  const used = list(q.topics)
  if (!used.length) say('topics: name at least one topic folder')
  for (const t of used) if (!topics.some((k) => k.slug === t)) say(`topics: there is no topic folder called "${t}"`)

  if (q.knownAs && (!q.knownAs.name || !https(q.knownAs.link))) say('knownAs needs "name" and an https "link"')

  const sources = list(q.sources)
  if (!sources.length) say('sources: add where it was reported')
  for (const [i, s] of sources.entries()) {
    for (const part of ['company', 'date', 'site', 'link', 'checked']) if (!s[part]) say(`sources: the ${ORDER[i] ?? `number ${i + 1}`} one has no "${part}"`)
    if (s.date && !/^20\d\d-(0[1-9]|1[0-2])$/.test(s.date)) say(`sources: "${s.date}" should be a year and month, such as 2026-10`)
    if (s.link && !https(s.link)) say(`sources: "${s.link}" must start with https://`)
    if (!KINDS.includes(s.kind)) say(`sources: kind must be "candidate" or "compiled", not "${s.kind}"`)
  }

  const secrets = [...new Set([...sources.map((s) => s.company), q.knownAs?.name, ...right.map((o) => o.pick), ...used.map((t) => topics.find((k) => k.slug === t)?.title)].filter(Boolean))]
  const seen = new Set()
  for (const [part, text] of [['folder name', slug.replace(/-/g, ' ')], ['title', q.title], ['situation', q.situation], ['example', `${q.example?.in} ${q.example?.out}`]]) {
    for (const secret of secrets) {
      const key = `${part} ${secret.toLowerCase()}`
      if (!seen.has(key) && mentions(text ?? '', secret)) say(`${part} gives it away: "${secret}"`)
      seen.add(key)
    }
  }
  return problems
}

/** True if the text has these words, whole, in any case. */
function mentions(text, words) {
  const pattern = words.trim().split(/\s+/).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\s+')
  return new RegExp(`(?<![\\p{L}\\p{N}])${pattern}(?![\\p{L}\\p{N}])`, 'iu').test(text)
}

/** Go as the reader sees it and edits it. */
export function shown(source) {
  const text = source.replace(/\r\n/g, '\n').replace(/^\/\/go:build.*\n+/m, '')
  return display(text).lines.join('\n').replace(/^package\s+\w+/m, 'package main')
}

/** @returns {{ questions: { card: object, page: object }[], problems: string[] }} */
export function readQuestions(dir, topics) {
  const questions = []
  const problems = []
  const folders = fs.existsSync(dir) ? fs.readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort() : []
  for (const slug of folders) {
    const names = fs.readdirSync(path.join(dir, slug))
    const read = (name) => fs.readFileSync(path.join(dir, slug, name), 'utf8')
    let q
    try {
      q = JSON.parse(read('question.json'))
    } catch (e) {
      problems.push(`interview/${slug}/question.json: ${e.code === 'ENOENT' ? 'it is missing' : e.message}`)
      continue
    }
    if (q.draft) continue
    const wrong = checkQuestion(slug, q, names, topics)
    problems.push(...wrong.map((p) => `interview/${slug}/question.json: ${p}`))
    if (wrong.length) continue
    const { title, level, topics: used, ...rest } = q
    questions.push({
      card: { slug, title, level, topics: used, companies: [...new Set(q.sources.map((s) => s.company))] },
      page: { ...rest, letters: explain(q.cost, q.letters), starter: shown(read('starter.go')), answer: shown(read('answer.go')), check: read('check.go').replace(/\r\n/g, '\n') },
    })
  }
  return { questions, problems }
}
