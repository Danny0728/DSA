// Records the narrator for every story line that has no recording yet. See "Record the narrator" in the README.
//   npm run voice
import { execFileSync, spawn } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import readline from 'node:readline'
import { checkStory } from '../src/story/story.mjs'
import { VOICE, lineId, storyLines } from './voice-lines.mjs'

const web = path.resolve(import.meta.dirname, '..')
const dsa = path.resolve(web, '../dsa')
const out = path.join(web, 'public/voice')
const local = path.join(web, '.voice.json')
const { python = 'python', models = path.join(os.homedir(), '.cache/kokoro') } = fs.existsSync(local) ? JSON.parse(fs.readFileSync(local, 'utf8')) : {}

const wanted = new Map()
for (const file of fs.globSync('*/*/usecase.json', { cwd: dsa })) {
  const story = JSON.parse(fs.readFileSync(path.join(dsa, file), 'utf8'))
  if (story.draft) continue
  if (checkStory(story).length) throw new Error(`Fix dsa/${file} first: ${checkStory(story)[0]}`)
  const slug = path.basename(path.dirname(file))
  for (const text of storyLines(story)) wanted.set(path.join(out, slug, `${lineId(text)}.mp3`), text)
}

const missing = [...wanted].filter(([file]) => !fs.existsSync(file))
if (missing.length) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'godeck-voice-'))
  try {
    const targets = new Map(missing.map(([file], i) => [path.join(tmp, `${i}.wav`), file]))
    const child = spawn(python, ['-B', path.join(web, 'scripts/voice.py')], { stdio: ['pipe', 'pipe', 'inherit'] })
    const finished = new Promise((resolve, reject) => {
      child.on('error', () => reject(new Error(`Could not run "${python}". See "Record the narrator" in the README.`)))
      child.on('close', resolve)
    })
    finished.catch(() => {})
    child.stdin.on('error', () => {})
    child.stdin.end(JSON.stringify({ models, voice: VOICE.name, lang: VOICE.lang, speed: VOICE.speed, lines: missing.map(([, text], i) => [path.join(tmp, `${i}.wav`), text]) }))
    let done = 0
    for await (const wav of readline.createInterface({ input: child.stdout })) {
      const file = targets.get(wav.trim())
      if (!file) continue
      fs.mkdirSync(path.dirname(file), { recursive: true })
      execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', wav.trim(), '-af', 'loudnorm=I=-18:TP=-2', '-ar', '24000', '-ac', '1', '-b:a', '48k', '-map_metadata', '-1', `${file}.part.mp3`])
      fs.renameSync(`${file}.part.mp3`, file)
      process.stdout.write(`\r${++done} of ${missing.length} lines recorded`)
    }
    process.stdout.write('\n')
    const code = await finished
    if (code || done < missing.length) throw new Error('The voice did not finish. See "Record the narrator" in the README.')
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true })
  }
} else console.log('Every line is recorded.')

// Recordings of lines that were changed or removed. Only this script's own files are touched.
let removed = 0
for (const f of fs.globSync('*/*.mp3', { cwd: out })) {
  if (wanted.has(path.join(out, f))) continue
  fs.rmSync(path.join(out, f))
  removed++
}
if (removed) console.log(`${removed} old recordings removed`)
execFileSync(process.execPath, [path.join(web, 'scripts/catalog.mjs')], { cwd: web, stdio: 'inherit' })
