// Plays the Interview room in a real browser. Start the site first, then:
//   node scripts/check-room.mjs <path to chrome or edge> [http://localhost:5173/]
import fs from 'node:fs'
import path from 'node:path'
import { expectations, openBrowser, sleep } from './browser.mjs'
import { shown } from './questions.mjs'

const [exe, site = 'http://localhost:5173/'] = process.argv.slice(2)
const dir = path.resolve(import.meta.dirname, '../../interview')
const questions = fs.readdirSync(dir).map((slug) => ({ slug, ...JSON.parse(fs.readFileSync(path.join(dir, slug, 'question.json'), 'utf8')) })).filter((q) => !q.draft)
const of = (slug) => questions.find((q) => q.slug === slug)
const code = (slug, file) => shown(fs.readFileSync(path.join(dir, slug, file), 'utf8'))
const titles = Object.fromEntries(fs.globSync('../dsa/*/*/topic.json', { cwd: path.resolve(import.meta.dirname, '..') }).map((f) => [path.basename(path.dirname(f)), JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, '..', f), 'utf8')).title]))
const secrets = (q) => [...q.sources.map((s) => s.company), q.knownAs?.name, ...q.topics.map((t) => titles[t])].filter(Boolean)
const right = (q) => q.options.find((o) => o.right)
const DAY = 86_400_000

const { send, js, key, within, problems, asked, close } = await openBrowser(exe)
const { is, end } = expectations()
const main = within('main')
const { wait, press, type, text } = main
const count = (what) => js(`document.querySelectorAll('${what}').length`)
const saved = (slug) => js(`JSON.parse(localStorage.getItem('progress') ?? '{"results":{}}').results['interview/${slug}'] ?? null`)
const reload = async () => {
  await js(`location.reload(); 1`)
  await sleep(700)
  await wait('the page', "!!document.querySelector('main h1')", 15_000)
}
const at = async (hash) => {
  await js(`location.hash = ${JSON.stringify(hash)}; 1`)
  await sleep(150)
}
/** A fresh reader, or one with these results saved. */
const reader = async (results = {}) => {
  await js(`localStorage.clear(); localStorage.setItem('progress', ${JSON.stringify(JSON.stringify({ results: Object.fromEntries(Object.entries(results).map(([s, r]) => [`interview/${s}`, r])) }))}); 1`)
}
const open = async (slug) => {
  await at(`#/interview/${slug}`)
  await reload()
  await wait('the options', "document.querySelectorAll('.options button').length === 4", 15_000)
}
const reach = async (slug) => {
  await open(slug)
  await press(right(of(slug)).pick)
  await wait('the editor', "!!document.querySelector('main textarea')")
}
const verdict = () => js("document.querySelector('.verdict [role=status]').innerText")
const check = async () => {
  await press('Check my code')
  await wait('a result', "(() => { const t = document.querySelector('.verdict [role=status]').innerText; return t && !/^(Checking|Starting|Downloading)/.test(t) })()", 45_000)
  return verdict()
}
const heads = () => js("[...document.querySelectorAll('main h2')].map(h => h.textContent)")
const forget = () => js('caches.keys().then(all => Promise.all(all.map(k => caches.delete(k)))).then(() => 1)')

try {
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 820, deviceScaleFactor: 1, mobile: false })
  await send('Page.navigate', { url: site })
  await sleep(2500)

  // The room.
  await reader({ 'a-question-that-left': { result: 'solved', at: 1 } })
  await at('#/interview')
  await reload()
  const room = await text()
  is('room: the heading and the line', room.includes('Interview room') && room.includes('Reported by candidates in public posts. Not confirmed by the companies.'))
  is('room: every question is there, not tried', (await count('.cards li')) === questions.length && room.includes(`Not tried ${questions.length}`) && room.includes(`All ${questions.length}`) && room.includes('Solved 0'), room)
  for (const q of questions) for (const s of secrets(q)) is(`room: doesn't say ${s}`, !room.toLowerCase().includes(s.toLowerCase()))
  await js("[...document.querySelectorAll('.filters button')].find(b => b.textContent.startsWith('Solved')).click(); 1")
  await sleep(80)
  is('room: an empty filter says so', (await text()).includes('Nothing here yet.'))
  is('room: page title', (await js('document.title')) === 'Interview room · Godeck')
  is('room: the sidebar shows where you are', (await js("document.querySelector('.sidebar [aria-current]').textContent")) === 'Interview room')
  await js("document.querySelector('.search input').focus(); 1")
  await key('ArrowDown', 40)
  is('room: the arrow keys reach the link', (await js('document.activeElement.textContent')) === 'Interview room')
  await at('#/')
  is('home: one link', (await text()).includes('Pick the structure, write the Go, then see where it was reported.') && (await count('main a[href="#/interview"]')) === 1)

  // Missing addresses, and Back.
  await at('#/interview/a-question-that-left')
  is('a missing question says so', (await text()).includes('No question called “a-question-that-left”'), await text())
  await at('#/interview')
  await js("document.querySelector('.cards a').click(); 1")
  await wait('a question', "!!document.querySelector('.question h1')")
  is('the keyboard starts at the title', (await js('document.activeElement.tagName')) === 'A' || (await js('document.activeElement.tagName')) === 'H1')
  await js('history.back(); 1')
  await wait('the room', "!!document.querySelector('.cards')")
  is('Back returns to the room', true)

  // Every option of every question.
  for (const q of questions) {
    await reader()
    await open(q.slug)
    const before = await js("[...document.querySelectorAll('.question > :not(:has(.options))')].map(e => e.innerText).join(' ')")
    for (const s of [...secrets(q), right(q).pick]) is(`${q.slug}: gives nothing away (${s})`, !before.toLowerCase().includes(s.toLowerCase()) && !(await js('document.title + location.href')).toLowerCase().includes(s.toLowerCase()))
    is(`${q.slug}: only the first two parts`, (await heads()).join() === 'What would you reach for?' && !(await text()).includes('Show the answer'))
    for (const o of q.options.filter((o) => !o.right)) {
      await press(o.pick)
      is(`${q.slug}: not ${o.pick}`, (await js("document.querySelector('.why').innerText")) === `${o.why} Pick again.`)
    }
    is(`${q.slug}: a wrong pick saves nothing`, (await saved(q.slug)) === null)
    await press(right(q).pick)
    is(`${q.slug}: ${right(q).pick}`, (await js("document.querySelector('.why').innerText")) === right(q).why && (await count('.options [aria-disabled=true]')) === 4)
    is(`${q.slug}: then try it`, (await heads()).join() === 'What would you reach for?,Try it')
    await press('Show the answer')
    is(`${q.slug}: and the rest`, (await heads()).join() === 'What would you reach for?,Try it,One answer,The interviewer pushes back,Where this was reported', await heads())
    is(`${q.slug}: the code is the answer`, (await js("[...document.querySelectorAll('[aria-label=\"The answer in Go\"] .src')].map(r => r.textContent.trimEnd()).join('\\n')")) === code(q.slug, 'answer.go'))
    is(`${q.slug}: the focus is there`, (await js('document.activeElement.textContent')) === 'One answer')
    for (const f of q.followUps) {
      is(`${q.slug}: the reply is hidden`, !(await text()).includes(f.say))
      await press('What I’d say')
      is(`${q.slug}: and shown`, (await text()).includes(f.say))
    }
    for (const s of q.sources) {
      is(`${q.slug}: ${s.company} is named, with a link`, (await text()).includes(`${s.company}, ${s.role}, ${s.outcome.toLowerCase()}, `) && (await text()).includes(`First-hand report on ${s.site}.`) && (await count(`.reports a[href="${s.link}"]`)) === 1, await js("document.querySelector('.reports').innerText"))
    }
    is(`${q.slug}: missed`, (await text()).includes('Missed. Back in 3 days.') && (await saved(q.slug)).result === 'missed')
  }
  const last = questions.at(-1)
  is('the month is written out', /, (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) 20\d\d\./.test(await text()))

  // Room and topic pages afterwards.
  await at('#/interview')
  const after = await text()
  is('room: an answered question names its company', last.sources.every((s) => after.includes(s.company)) && after.includes('Redo in 3 days'), after)
  await at(`#/${last.topics[0]}`)
  await sleep(300)
  is('topic: says it was reported', (await text()).includes('Reported in 1 interview question') && (await count(`.reported a[href="#/interview/${last.slug}"]`)) === 1)
  const other = questions.find((q) => !q.topics.some((t) => last.topics.includes(t)))
  await at(`#/${other.topics[0]}`)
  await sleep(300)
  is('topic: says nothing before it is answered', !(await text()).includes('interview question'))

  // Give me one, and Next question.
  const days = (n, result = 'missed', step = 1) => ({ result, at: Date.now() - n * DAY, step })
  await reader({ 'one-island': days(4), 'photo-shelf': days(9) })
  await at('#/interview')
  await reload()
  is('room: an overdue question says so', (await text()).includes('Redo now'))
  await press('Give me one')
  is('Give me one picks the one overdue for longest', (await js('location.hash')) === '#/interview/photo-shelf')
  await wait('the options', "document.querySelectorAll('.options button').length === 4")
  await press(right(of('photo-shelf')).pick)
  await press('Show the answer')
  await press('Next question')
  is('Next question too', (await js('location.hash')) === '#/interview/one-island')
  await wait('the options', "document.querySelectorAll('.options button').length === 4")
  is('and it starts at the top, on its title', (await js("document.activeElement.textContent + document.querySelector('main').scrollTop")) === `${of('one-island').title}0`)

  // On paper, with and without hints, and from what was saved before.
  await reader()
  await reach('one-island')
  await press('Show the answer')
  await press('I solved it on paper')
  is('on paper counts as solved', (await text()).includes('Solved') && (await saved('one-island')).result === 'solved' && !(await saved('one-island')).step, await saved('one-island'))
  await reader()
  await reach('one-island')
  await press('Give me a hint')
  await press('Show the answer')
  await press('I solved it on paper')
  is('on paper with a hint is needed hints', (await text()).includes('Needed hints. Back in 3 days.') && (await saved('one-island')).result === 'hints')
  await reader({ 'one-island': days(3.5) })
  await reach('one-island')
  await press('Show the answer')
  await press('I solved it on paper')
  is('on paper when due, it comes back in 7 days', (await text()).includes('Solved. Back in 7 days.'), await js("document.querySelector('.ending').innerText"))
  await reader({ 'one-island': days(1) })
  await reach('one-island')
  await press('Show the answer')
  await press('I solved it on paper')
  is('on paper before it is due changes nothing', (await text()).includes('Solved. Back in 2 days.') && (await saved('one-island')).result === 'missed', await js("document.querySelector('.ending').innerText"))

  // Drafts.
  await reader()
  await reach('photo-shelf')
  await press('Give me a hint')
  await type('package main\n\n// mine')
  await reload()
  await wait('the editor', "!!document.querySelector('main textarea')")
  is('a refresh keeps the code, the pick and the hint', (await js("document.querySelector('main textarea').value")) === 'package main\n\n// mine' && (await text()).includes(of('photo-shelf').hints[0]) && !(await text()).includes(of('photo-shelf').hints[1]) && (await count('.options [aria-disabled=true]')) === 4)
  await press('Start over')
  is('starting over brings the starter back', (await js("document.querySelector('main textarea').value")) === code('photo-shelf', 'starter.go'))

  // The compiler, and what it says.
  await forget()
  asked.length = 0
  await press('Check my code')
  is('it asks before downloading', (await text()).includes('This downloads the Go compiler once, about 18 MB. Your code stays in this browser.'))
  await press('Not now')
  is('nothing was downloaded', !asked.some((u) => /\/go\//.test(u)), asked)
  await press('Check my code')
  await press('Download and check')
  await wait('a result', "!!document.querySelector('main .got')")
  is('the starter fails', (await text()).includes('Wanted'))
  is('a failed try saves nothing', (await saved('photo-shelf')) === null)
  await type(code('photo-shelf', 'answer.go').replace('row := s.lists[s.least]', 'row := s.lists[s.last]'))
  await check()
  is('a mistake is marked on its line', (await js("document.querySelector('.row.bad .src').textContent")).includes('s.last]') && /^It doesn’t compile yet\.\s+Line \d+: /.test(await verdict()), await verdict())
  await type(code('photo-shelf', 'tries/scan.go'))
  is('right but late says how late', /^Right answer, but too slow on 80,000 new photos on a shelf of 40,000\. It took \d+\.\d s, and the limit is 2\.0 s\.$|^Took too long on 80,000/.test(await check()), await verdict())
  await type(code('photo-shelf', 'tries/heap.go'))
  is('another structure passes', (await check()) === 'It passes all 15 checks. They can’t prove its Big O, so compare it with the answer.', await verdict())
  is('a pass after a hint is needed hints', (await text()).includes('Needed hints. Back in 3 days.') && (await saved('photo-shelf')).result === 'hints')
  is('a pass shows the rest, and no hints', (await heads()).length === 5 && !(await text()).includes('Give me a hint') && !(await text()).includes('I solved it on paper'))
  await reload()
  await wait('the options', "document.querySelectorAll('.options button').length === 4")
  is('an answered question starts afresh', (await heads()).length === 1)

  await reader()
  await reach('one-island')
  await type(code('one-island', 'answer.go'))
  is('recursion on the biggest photo passes', (await check()).startsWith('It passes all 21 checks.'), await verdict())
  is('solved', (await js("document.querySelector('.ending .note').innerText")) === 'Solved' && (await saved('one-island')).result === 'solved')

  await reader()
  await reach('one-island')
  await press('Show the answer')
  await type(code('one-island', 'answer.go'))
  await check()
  is('a pass after the answer stays missed', (await text()).includes('Missed. Back in 3 days.') && (await saved('one-island')).result === 'missed')

  await reader()
  await reach('two-price-lists')
  await type(code('two-price-lists', 'tries/merge.go'))
  is('far too slow is stopped', (await check()) === 'Took too long on 2,000 questions about two lists of a million. Is there a loop that never ends, or is it doing too much work?', await verdict())
  await type(code('two-price-lists', 'answer.go'))
  is('and the next check works', (await check()).startsWith('It passes all 214 checks.'), await verdict())

  // Leaving while a check runs, and coming back.
  await reader()
  await reach('one-island')
  await type(code('one-island', 'answer.go'))
  await press('Check my code')
  await at('#/interview')
  await at('#/interview/one-island')
  await wait('the options', "document.querySelectorAll('.options button').length === 4")
  await wait('the result', "!!document.querySelector('.ending')", 10_000).catch(() => {})
  is('a pass after coming back shows here', (await heads()).length === 5 && (await text()).includes('Solved') && (await saved('one-island'))?.result === 'solved', await heads())

  await reader()
  await reach('one-island')
  await type(code('one-island', 'answer.go') + '\n\nfunc check() {}')
  is('a name the check uses is explained', (await check()).includes('The check uses the name check too. Rename yours.') && (await js("document.querySelector('.row.bad .src').textContent")).includes('func check'), await verdict())

  // A program can end with a browser timer still set. It must not stop the compiler, or a check that is running.
  await reader()
  await reach('one-island')
  const timed = code('one-island', 'answer.go').replace(/^(package \w+)/m, '$1\n\nimport "time"\n\nfunc init() { time.AfterFunc(200*time.Millisecond, func() {}) }')
  await type(timed.replace('return lakes', 'return lakes + 1'))
  is('a wrong answer that leaves a timer fails', (await check()).includes('the example'), await verdict())
  await js("window.starts = 0; window.Worker = class extends Worker { constructor(u) { super(u); if (String(u).includes('go-worker')) window.starts++ } }; 1")
  await sleep(1000)
  await type(code('one-island', 'answer.go'))
  is('and the compiler is still there for the next check', (await check()).startsWith('It passes all 21 checks.') && (await js('window.starts')) === 0, await verdict())

  // The timer.
  await reader()
  await reach('one-island')
  await press('Time me: 25 minutes')
  is('the timer runs', /2[45]:\d\d/.test(await js("document.querySelector('[role=timer]').innerText")))
  await js('(() => { const now = Date.now; Date.now = () => now() + 26 * 60_000 })()')
  await wait('the end of the time', "document.querySelector('main').innerText.includes('25 minutes are up')", 5000).catch(() => {}) // a covered window's clock ticks once a second
  is('and ends without stopping you', (await text()).includes('25 minutes are up. Keep going if you like.') && (await count('main textarea')) === 1)

  // No connection, and no Go.
  await reader()
  await at('#/interview')
  await reload()
  await send('Network.setBlockedURLs', { urls: ['*/questions/*'] })
  await js("document.querySelector('.cards a').click(); 1")
  await wait('the problem', "document.querySelector('main').innerText.includes('Could not load this question. Check your connection.')")
  await send('Network.setBlockedURLs', { urls: [] })
  await press('Try again')
  await wait('the options', "document.querySelectorAll('.options button').length === 4")
  is('a question that could not load can be tried again', true)

  await reach('one-island')
  await js('delete window.DecompressionStream; 1')
  await press('Give me a hint')
  is('a browser that cannot run Go says so', (await text()).includes('This browser can’t run Go code. You can still read the hints and the answer.') && !(await text()).includes('Check my code'))

  // Keyboard only.
  await reader()
  await open('one-island')
  const focus = () => js("document.activeElement.textContent || document.activeElement.tagName")
  const tabTo = async (what, most = 30) => {
    for (let i = 0; i < most; i++) {
      await key('Tab', 9)
      if ((await focus()) === what) return true
    }
    return false
  }
  const enter = () => key('Enter', 13, 0, '\r')
  await js("document.querySelector('.question h1').focus(); 1")
  is('keyboard: an option', await tabTo(right(of('one-island')).pick))
  await enter()
  for (let i = 0; i < 8 && (await js('document.activeElement.tagName')) !== 'TEXTAREA'; i++) await key('Tab', 9)
  is('keyboard: the editor', (await js('document.activeElement.tagName')) === 'TEXTAREA')
  await key('Escape', 27)
  is('keyboard: a hint', await tabTo('Give me a hint', 4))
  await enter()
  is('keyboard: the hint is announced', (await js("document.querySelector('.unseen').textContent")) === `Hint 1: ${of('one-island').hints[0]}`)
  is('keyboard: the answer', await tabTo('Show the answer', 3))
  await enter()
  is('keyboard: the answer is announced', (await js("document.querySelector('.unseen').textContent")) === 'The answer is below.')
  is('keyboard: next question', await tabTo('Next question'))
  await enter()
  await wait('another question', "!location.hash.includes('one-island') && document.querySelectorAll('.options button').length === 4")
  is('keyboard: and it starts at its title', (await js('document.activeElement.tagName')) === 'H1')

  is('no errors in the console', problems.length === 0, problems)
} finally {
  await close()
}
end()
