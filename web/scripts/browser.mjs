// Drives a real Chrome or Edge for check-browser.mjs and check-room.mjs.
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

export async function openBrowser(exe) {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'godeck-browser-'))
  const port = 9300 + Math.floor(Math.random() * 500)
  const browser = spawn(exe, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`, '--no-first-run', 'about:blank'], { stdio: 'ignore' })
  let page
  for (let i = 0; i < 60 && !page; i++) {
    await sleep(250)
    page = await fetch(`http://127.0.0.1:${port}/json`).then((r) => r.json()).then((l) => l.find((t) => t.type === 'page')).catch(() => null)
  }
  const ws = new WebSocket(page.webSocketDebuggerUrl)
  await new Promise((r) => (ws.onopen = r))
  let id = 0
  const waiting = new Map()
  /** Errors in the console, and exceptions from our own code. */
  const problems = []
  const asked = []
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data)
    waiting.get(m.id)?.(m.result ?? m.error)
    if (m.method === 'Network.requestWillBeSent') asked.push(m.params.request.url)
    // Edge runs scripts of its own in every page.
    if (m.method === 'Runtime.exceptionThrown' && /localhost/.test(m.params.exceptionDetails.url ?? JSON.stringify(m.params.exceptionDetails.stackTrace ?? ''))) problems.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text)
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error' && !/chrome-extension:/.test(JSON.stringify(m.params))) problems.push(m.params.args.map((a) => a.value ?? a.description).join(' '))
  }
  const send = (method, params = {}) => new Promise((r) => (waiting.set(++id, r), ws.send(JSON.stringify({ id, method, params }))))
  const js = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text)
    return r.result.value
  }
  await send('Page.enable')
  await send('Runtime.enable')
  await send('Network.enable')

  /** Waits for something in the page. Where says what to show if it never comes. */
  const wait = async (name, expression, ms = 60_000, where = 'body') => {
    for (const end = Date.now() + ms; Date.now() < end; await sleep(100)) if (await js(expression)) return
    throw new Error(`waited for ${name}: ${await js(`(document.querySelector('${where}') ?? document.body).innerText`)}`)
  }
  const key = async (k, code, modifiers = 0, text) => {
    await send('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code: k, windowsVirtualKeyCode: code, modifiers, text })
    await send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code: k, windowsVirtualKeyCode: code, modifiers })
    await sleep(60)
  }
  /** Pressing and typing inside one part of the page. */
  const within = (where) => ({
    wait: (name, expression, ms) => wait(name, expression, ms, where),
    async press(label) {
      const found = `[...document.querySelectorAll('${where} button')].find(b => b.textContent === ${JSON.stringify(label)} && b.getAttribute('aria-disabled') !== 'true')`
      await wait(label, `!!${found}`, 60_000, where)
      await js(`${found}.click()`)
      await sleep(80)
    },
    type: (code) => js(`(() => { const t = document.querySelector('${where} textarea'); Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(t, ${JSON.stringify(code)}); t.dispatchEvent(new Event('input', { bubbles: true })) })()`),
    text: () => js(`document.querySelector('${where}').innerText`),
  })
  const close = async () => {
    browser.kill()
    await sleep(500)
    fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 })
  }
  return { send, js, wait, key, within, problems, asked, close }
}

/** Prints each expectation, and counts the ones that don't hold. */
export function expectations() {
  let wrong = 0
  const expect = (name, result, kind, more = () => true) => {
    const ok = result?.kind === kind && more(result)
    if (!ok) wrong++
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : `: wanted ${kind}, got ${JSON.stringify(result)}`}`)
  }
  return {
    expect,
    is: (name, ok, more) => expect(name, { kind: ok ? 'yes' : 'no', more }, 'yes'),
    end() {
      console.log(wrong ? `${wrong} wrong` : 'All as expected')
      process.exit(wrong ? 1 : 0)
    },
  }
}
