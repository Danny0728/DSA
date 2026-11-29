// Runs the real Go code, off the main thread so a slow input cannot freeze the page.
importScripts('wasm_exec.js')
let out = ''
self.__dsaOut = 0
const decoder = new TextDecoder()
self.fs.writeSync = (fd, buf) => {
  if (fd === 1) {
    out += decoder.decode(buf)
    self.__dsaOut = out.length
  }
  return buf.length
}
const go = new Go()
const ready = fetch('dsa.wasm')
  .then((r) => {
    if (!r.ok) throw new Error('could not load dsa.wasm')
    return r.arrayBuffer()
  })
  .then((b) => WebAssembly.instantiate(b, go.importObject))
  .then(({ instance }) => {
    go.run(instance).then(() => self.postMessage({ type: 'exit' }))
  })
ready.then(() => self.postMessage({ type: 'ready' }), (e) => self.postMessage({ type: 'fail', error: String(e.message || e) }))
self.onmessage = async ({ data }) => {
  await ready
  out = ''
  self.__dsaOut = 0
  try {
    const trace = JSON.parse(self.dsaRun(data.slug, data.demo, JSON.stringify(data.input)))
    self.postMessage({ type: 'trace', id: data.id, trace: { ...trace, out } })
  } catch {
    self.postMessage({ type: 'exit' }) // the Go stack overflowed, so this instance is gone
  }
}
