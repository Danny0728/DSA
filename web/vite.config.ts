import react from '@vitejs/plugin-react'
import { execFile } from 'node:child_process'
import path from 'node:path'
import { defineConfig, type Plugin } from 'vite'

const web = import.meta.dirname

// Rebuilds the catalog when Go code or topic files change during development.
function goTopics(): Plugin {
  const root = path.resolve(web, '..')
  const watched = ['dsa', 'viz', 'interview', path.join('cmd', 'wasm')].map((d) => path.join(root, d))
  let timer: NodeJS.Timeout | undefined
  return {
    name: 'go-topics',
    apply: 'serve',
    configureServer(server) {
      server.watcher.add(watched)
      server.watcher.on('all', (_event, file) => {
        const f = path.resolve(file)
        if (!watched.some((d) => f.startsWith(d)) || f.endsWith('topics_gen.go') || !/\.(go|json)$/.test(f)) return
        clearTimeout(timer)
        timer = setTimeout(() => {
          execFile(process.execPath, ['scripts/catalog.mjs'], { cwd: web }, (err, out, stderr) => {
            if (err) {
              server.config.logger.error(stderr)
              server.ws.send({ type: 'error', err: { message: stderr, stack: '' } })
            } else {
              server.config.logger.info(out.trim())
              server.ws.send({ type: 'full-reload' })
            }
          })
        }, 200)
      })
    },
  }
}

export default defineConfig({ base: './', plugins: [react(), goTopics()] })
