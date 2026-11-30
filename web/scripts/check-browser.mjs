// Tries the code checker in a real browser. Start the site first, then:
//   node scripts/check-browser.mjs <path to chrome or edge> [http://localhost:5173/] [--all]
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { idOf, without } from '../src/breakit/puzzle.mjs'
import { expectations, openBrowser, sleep } from './browser.mjs'
import { display } from './source.mjs'

const [exe, site = 'http://localhost:5173/'] = process.argv.slice(2).filter((a) => !a.startsWith('--'))
const all = process.argv.includes('--all')
const dsa = path.resolve(import.meta.dirname, '../../dsa')
const { send, js, key, within, problems, close } = await openBrowser(exe)
const { expect, end } = expectations()
await send('Page.navigate', { url: site })
await sleep(2500)
await js(`import('/src/check/runner.ts').then(m => { window.go = m; return 1 })`)

const topic = (dir) => {
  const folder = path.join(dsa, dir)
  const names = fs.readdirSync(folder).filter((f) => f.endsWith('.go') && !f.endsWith('_test.go') && f !== 'demo.go' && f !== 'check.go')
  return {
    files: names.map((name) => ({ name, text: display(fs.readFileSync(path.join(folder, name), 'utf8')).lines.join('\n') + '\n' })),
    check: fs.readFileSync(path.join(folder, 'check.go'), 'utf8').replace(/\r\n/g, '\n'),
    breaks: fs.existsSync(path.join(folder, 'breaks.json')) ? JSON.parse(fs.readFileSync(path.join(folder, 'breaks.json'), 'utf8')).breaks : [],
  }
}
const check = (files, text) => js(`window.go.check(${JSON.stringify(files)}, ${JSON.stringify(text)})`)

/** The same site, with a connection that can be cut, slowed or stopped. */
let line = 'good'
const proxy = http.createServer((q, r) => {
  const go = /\/go\/.*\.bin/.test(q.url)
  if (line === 'cut' && q.url.includes('/go/')) return q.socket.destroy()
  http.get(new URL(q.url, site), { headers: { accept: q.headers.accept ?? '*/*' } }, (from) => {
    r.writeHead(from.statusCode, from.headers)
    if (!go || line === 'good') return from.pipe(r)
    let sent = 0
    from.on('data', (chunk) => {
      sent += chunk.length
      if (line === 'slow') {
        from.pause()
        setTimeout(() => from.resume(), 40)
      }
      if (sent > 1e6 && line === 'drop') return r.destroy()
      if (sent > 1e6 && line === 'stall') return from.pause()
      r.write(chunk)
    })
    from.on('end', () => r.end())
  }).on('error', () => r.destroy())
})
await new Promise((r) => proxy.listen(0, r))
const proxied = `http://localhost:${proxy.address().port}/`

/** Plays Break it the way a reader would. */
async function breakIt(list) {
  const [file] = list.files
  const lines = file.text.split('\n')
  const at = list.breaks.find((b) => lines[b.line - 1].trim() === 'curr.Next = node')
  const ids = list.breaks.map((b) => idOf('linked-list', b, lines))
  const id = idOf('linked-list', at, lines)
  const start = without(file.text.split('\n'), at.line).join('\n').replace(/\n$/, '')
  const { wait, press, type } = within('dialog')
  const text = () => js("document.querySelector('dialog .verdict').innerText")
  const saved = (which) => js(`JSON.parse(localStorage.getItem('progress')).results[${JSON.stringify(which)}]?.result ?? null`)
  // Only this puzzle is left, so it is the one that comes up.
  const open = async (left) => {
    await js(`localStorage.setItem('progress', JSON.stringify({ results: ${JSON.stringify(Object.fromEntries(ids.filter((i) => !left.includes(i)).map((i) => [i, { result: 'solved', at: 1 }])))} })); 1`)
    await js(`location.hash = '#/linked-list'; location.reload(); 1`)
    await sleep(800)
    await wait('the button', `!!document.querySelector('a[href$="/break"]')`, 15_000)
    await js(`window.starts = 0; window.Worker = class extends Worker { constructor(u) { super(u); if (String(u).includes('go-worker')) window.starts++ } }; document.querySelector('a[href$="/break"]').click()`)
    await wait('the puzzle', "!!document.querySelector('dialog textarea')")
  }
  const is = (name, ok, more) => expect(`break it: ${name}`, { kind: ok ? 'yes' : 'no', more }, 'yes')

  await wait('the site', "!!document.querySelector('main')", 15_000)
  await js("caches.keys().then(all => Promise.all(all.map(k => caches.delete(k)))).then(() => 1)")
  await open([id])
  is('the line is gone and nothing else is', (await js("document.querySelector('dialog textarea').value")) === start)
  is('nothing gives away where', !(await js("document.querySelector('dialog').innerText")).includes(at.func + '.'))
  await press('Watch it break')
  await wait('playing', "document.querySelector('dialog .count').textContent.startsWith('2 /')", 5000)
  is('the code follows the run', await js("!!document.querySelector('dialog .row.now')"))
  await press('Check my code')
  is('it asks before downloading', (await text()).includes('This downloads the Go compiler once, about 18 MB. Your code stays in this browser.'))
  await press('Not now')
  is('nothing was downloaded', (await js("window.starts + performance.getEntriesByType('resource').filter(r => r.name.includes('/go/')).length")) === 0)
  await press('Check my code')
  await press('Download and check')
  await wait('a result', "!!document.querySelector('dialog .got')")
  is('the broken code fails', /^InsertTail/m.test(await text()) && (await text()).includes('Wanted'), await text())
  is('a failed try saves nothing', (await saved(id)) === null)
  await type(start.replace('\tl.size++', '\tx := 5\n\tl.size++'))
  await press('Check my code')
  await wait('errors', "!!document.querySelector('dialog .errors')")
  is('the error line is marked', (await js("document.querySelector('dialog .row.bad .src').textContent")).includes('x := 5'))
  const other = file.text.replace('\tcurr.Next = node\n', '\tnode.Next = nil\n\tcurr.Next = node\n')
  await type(other)
  is('typing clears the last result', !(await js("!!document.querySelector('dialog .errors')")))
  await js("document.querySelector('dialog header button').click()")
  await wait('closed', "!document.querySelector('dialog')")
  await js('document.querySelector(\'a[href$="/break"]\').click()')
  await wait('open again', "!!document.querySelector('dialog textarea')")
  is('the draft is kept', (await js("document.querySelector('dialog textarea').value")) === other)
  await press('Check my code')
  await wait('a pass', "document.querySelector('dialog .verdict').innerText.includes('Fixed. It passes all')")
  is('a different fix passes', true)
  is('a pass without help is saved as solved', (await saved(id)) === 'solved', await saved(id))
  await press('Another one')
  await wait('the end', "document.querySelector('dialog').innerText.includes('You’ve found all')")
  is('all found', true)
  is('the end points to the Interview room', await js("!!document.querySelector('dialog .breakit-end a[href=\"#/interview\"]')"))

  await open([id])
  await press('Give me a hint')
  is('the first hint', (await text()).includes("It’s in InsertTail."), await text())
  await press('Another hint')
  is('the second hint', (await text()).includes(`Look near line ${at.line - 1}.`), await text())
  await type(other)
  await press('Check my code')
  await wait('a pass', "document.querySelector('dialog .verdict').innerText.includes('Fixed. It passes all')")
  is('a pass with hints is saved as hints', (await saved(id)) === 'hints')

  await open([id])
  for (const label of ['Give me a hint', 'Another hint', 'Show the line']) await press(label)
  is('the line is shown', (await text()).includes('curr.Next = node'))
  is('giving up is saved as missed', (await saved(id)) === 'missed')
  await type(other)
  await press('Check my code')
  await wait('a pass', "document.querySelector('dialog .verdict').innerText.includes('Fixed. It passes all')")
  is('it stays missed after that', (await saved(id)) === 'missed')

  // Typing while a check runs.
  await open([id])
  await type(other)
  await js("document.querySelector('dialog textarea').focus()")
  await press('Check my code')
  await wait('checking', "/Checking your code/.test(document.querySelector('dialog .verdict').innerText)")
  await send('Input.insertText', { text: 'garbage' })
  await wait('a pass', "document.querySelector('dialog .verdict').innerText.includes('Fixed. It passes all')")
  is('the result is for the code on screen', (await js("document.querySelector('dialog textarea').value")) === other)
  await type(other + ' ')
  is('a solved puzzle stays solved', (await text()).includes('Another one') && !(await text()).includes('hint'), await text())

  // Giving up on the last one.
  await open([id])
  for (const label of ['Give me a hint', 'Another hint', 'Show the line']) await press(label)
  await type(other)
  await press('Another one')
  await sleep(200)
  is('the last puzzle starts afresh', (await js("document.querySelector('dialog textarea').value")) === start && !(await text()).includes('curr.Next = node'), await text())

  // A compiler from before a new version of the site.
  await js("caches.keys().then(all => Promise.all(all.map(k => caches.delete(k)))).then(() => caches.open('godeck-go-old')).then(c => Promise.all(['a', 'b', 'c', 'go/index.json'].map(n => c.put(n, new Response('x'))))).then(() => 1)")
  await open([id])
  await press('Check my code')
  await sleep(400)
  is('a new compiler is asked about again', (await text()).includes('This downloads the Go compiler once'))

  await open([id])
  await js("document.querySelector('dialog textarea').focus(); document.querySelector('dialog textarea').setSelectionRange(0, 0)")
  await key('Tab', 9)
  is('Tab indents', (await js("document.querySelector('dialog textarea').value")) === '\t' + start && (await js("document.activeElement.tagName")) === 'TEXTAREA')
  await key('z', 90, 2)
  is('undo works', (await js("document.querySelector('dialog textarea').value")) === start)
  await key('Escape', 27)
  is('Escape keeps the dialog open', await js("!!document.querySelector('dialog')"))
  await key('Tab', 9)
  is('then Tab leaves the editor', (await js("document.activeElement.tagName")) !== 'TEXTAREA')
  await key('Escape', 27)
  await wait('closed', "!document.querySelector('dialog')", 3000)
  is('Escape outside the editor closes it', true)

  await open([id])
  await js("document.querySelector('dialog textarea').focus(); delete window.DecompressionStream; [...document.querySelectorAll('dialog button')].find(b => b.textContent === 'Give me a hint').click()")
  await sleep(200)
  is('a browser that cannot run Go says so', (await text()).includes('This browser can’t run Go code. You can still watch it break and see the answer.') && !(await text()).includes('Check my code'))
  is('no errors in the console', problems.length === 0, problems)

  // Bad connections.
  const down = "document.querySelector('dialog .verdict').innerText"
  const problem = 'Could not download the Go compiler. Check your connection and try again.'
  await send('Page.navigate', { url: proxied })
  await sleep(1500)
  line = 'drop'
  await open([id])
  await type(other)
  await press('Check my code')
  await press('Download and check')
  await wait('the problem', `${down}.includes(${JSON.stringify(problem)})`)
  is('a dropped download says so', true)
  line = 'good'
  await press('Check my code')
  await press('Download and check')
  await wait('a pass', `${down}.includes('Fixed. It passes all')`)
  is('and works the second time', true)

  // Saved, then no connection, with the worker stopped by an endless loop.
  await open([id])
  await type(other.replace('\tindex := 0\n', '\tindex := 0\n\tfor {\n\t\tindex++\n\t}\n'))
  await press('Check my code')
  await wait('too long', `${down}.includes('Took too long')`)
  line = 'cut'
  await type(other)
  await press('Check my code')
  await wait('a result', `/Fixed|Could not/.test(${down})`)
  is('a saved compiler needs no connection', (await text()).includes('Fixed'), await text())

  await js("caches.keys().then(all => Promise.all(all.map(k => caches.delete(k)))).then(() => 1)")
  line = 'slow'
  await open([id])
  await press('Check my code')
  await press('Download and check')
  await wait('some progress', `/[1-9]%/.test(${down})`)
  await js("document.querySelector('dialog header button').click()")
  await wait('closed', "!document.querySelector('dialog')")
  await js("document.querySelector('a[href$=\"/break\"]').click()")
  await wait('open again', "!!document.querySelector('dialog textarea')")
  await press('Check my code')
  await sleep(300)
  is('reopening shows how far the download is', /[1-9]%/.test(await text()), await text())
  line = 'good'
  await wait('a result', "!!document.querySelector('dialog .got')")

  await js("caches.keys().then(all => Promise.all(all.map(k => caches.delete(k)))).then(() => 1)")
  line = 'stall'
  await open([id])
  await press('Check my code')
  await press('Download and check')
  await wait('the problem', `${down}.includes(${JSON.stringify(problem)})`, 45_000).catch(() => {})
  is('a stalled download gives up', (await text()).includes(problem), await text())
  line = 'good'

  await send('Page.navigate', { url: site })
  await sleep(2000)
  await js(`import('/src/check/runner.ts').then(m => { window.go = m; return 1 })`)
}

try {
  const started = Date.now()
  expect('downloading', { kind: typeof (await js(`window.go.prepare()`)) }, 'string')
  console.log(`     downloaded and ready in ${Date.now() - started} ms`)

  const list = topic('linear/linked-list')
  const [good] = list.files
  const edit = (from, to) => {
    if (!good.text.includes(from)) throw new Error(`not in the file: ${from}`)
    return [{ ...good, text: good.text.replace(from, () => to) }]
  }
  const lineOf = (text) => good.text.split('\n').findIndex((l) => l.includes(text)) + 1
  for (let i = 0; i < 2; i++) {
    const t = Date.now()
    expect('the original code', await check(list.files, list.check), 'pass', (r) => r.cases > 10)
    console.log(`     ${Date.now() - t} ms`)
  }
  expect('a missing line', await check(edit('\tcurr.Next = node\n', ''), list.check), 'fail', (r) => r.name.startsWith('InsertTail') && r.got !== r.want)
  expect('a different fix', await check(edit('\tcurr.Next = node\n', '\tnode.Next = nil\n\tcurr.Next = node\n'), list.check), 'pass')
  expect('an unused variable', await check(edit('\tindex := 0\n', '\tindex := 0\n\tx := 5\n'), list.check), 'compile', (r) => r.errors[0].line === lineOf('index := 0') + 1 && r.errors[0].text.includes('x'))
  expect('an empty file', await check([{ ...good, text: '\n' }], list.check), 'compile', (r) => r.errors[0].file === good.name && r.errors[0].line === 1)
  expect('a missing function', await check(edit('func (l *LinkedList) Reverse()', 'func (l *LinkedList) Other()'), list.check), 'compile', (r) => r.errors.length === 1 && r.errors[0].text === 'The check needs Reverse, and it isn’t there.')
  expect('a debug print', await check(edit('func (l *LinkedList) Reverse() {\n', 'func (l *LinkedList) Reverse() {\n\tprint("here ")\n'), list.check), 'pass')
  expect('a nil pointer', await check(edit('\tcurr := l.head\n\tfor curr.Next', '\tvar curr *Node\n\tfor curr.Next'), list.check), 'fail', (r) => r.panic.includes('nil pointer'))
  expect('an index out of range', await check(edit('\tindex := 0\n', '\tindex := []int{0}[len(l.values())*9]\n'), list.check), 'fail', (r) => r.panic?.includes('out of range'))
  expect('an endless loop', await check(edit('\tindex := 0\n', '\tindex := 0\n\tfor {\n\t\tindex++\n\t}\n'), list.check), 'slow', (r) => r.name.startsWith('Search'))
  expect('the original code, after', await check(list.files, list.check), 'pass')
  expect('endless recursion', await check(edit('\tindex := 0\n', '\tindex := 0\n\tl.Search(value)\n'), list.check), 'fail', (r) => r.panic.includes('stack overflow'))
  expect('endless memory', await check(edit('\tindex := 0\n', '\tindex := 0\n\tfor all := []int{}; ; {\n\t\tall = append(all, 1)\n\t\tif len(all) == -1 {\n\t\t\tbreak\n\t\t}\n\t}\n'), list.check), 'fail')
  expect('lots of printing', await check(edit('\tindex := 0\n', '\tindex := 0\n\tfor i := 0; i < 5000; i++ {\n\t\tprintln("hello")\n\t}\n'), list.check), 'pass')
  expect('a deadlock', await check(edit('\tindex := 0\n', '\tindex := 0\n\tvar c chan int\n\t<-c\n'), list.check), 'slow')
  expect('the original code, after', await check(list.files, list.check), 'pass')

  await breakIt(list)

  if (all) for (const file of fs.globSync('*/*/breaks.json', { cwd: dsa }).sort()) {
    const t = topic(path.dirname(file))
    expect(`${path.basename(path.dirname(file))}: whole`, await check(t.files, t.check), 'pass')
    for (const b of t.breaks) {
      const r = await check(t.files.map((f) => (f.name === b.file ? { ...f, text: f.text.split('\n').filter((_, i) => i !== b.line - 1).join('\n') } : f)), t.check)
      expect(`${path.basename(path.dirname(file))}: without line ${b.line} of ${b.func}`, r, r.kind === 'slow' ? 'slow' : 'fail')
    }
  }
} finally {
  proxy.close()
  proxy.closeAllConnections()
  await close()
}
end()
