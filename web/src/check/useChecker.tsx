import { useEffect, useRef, useState } from 'react'
import type { GoFile } from './program.mjs'
import { check, downloaded, prepare, type Result } from './runner'

export type Phase = 'ready' | 'ask' | 'download' | 'check'
export interface Checker {
  phase: Phase
  /** How much of the download is done, from 0 to 1. */
  done: number
  result: Result | null
  busy: boolean
  press(): void
  agree(): void
  decline(): void
  clear(): void
}

/**
 * Checks code, asking first if that needs a download.
 * read gives the code as it is now. onPass runs even if the page has been left.
 */
export function useChecker(read: () => GoFile[], checkText: string, onPass: (checked: GoFile[]) => void): Checker {
  const [phase, setPhase] = useState<Phase>('ready')
  const [done, setDone] = useState(0)
  const [result, setResult] = useState<Result | null>(null)
  const here = useRef(true)
  const now = useRef({ read, checkText, onPass })
  now.current = { read, checkText, onPass }
  const busy = phase === 'download' || phase === 'check'

  useEffect(() => {
    here.current = true
    return () => void (here.current = false)
  }, [])

  const run = async () => {
    setResult(null)
    setDone(0)
    setPhase('download')
    let r: Result
    let files = now.current.read()
    try {
      await prepare(setDone)
      files = now.current.read()
      setPhase('check')
      r = await check(files, now.current.checkText)
    } catch (e) {
      r = { kind: 'broken', text: (e as Error).message }
    }
    if (r.kind === 'pass') now.current.onPass(files)
    if (!here.current) return
    setPhase('ready')
    // Edited since, so it would be about other code.
    if (now.current.read().every((f, i) => f.text === files[i].text)) setResult(r)
  }

  return {
    phase, done, result, busy,
    async press() {
      if (busy) return
      if (await downloaded()) return run()
      setResult(null)
      setPhase('ask')
    },
    agree: run,
    decline: () => setPhase('ready'),
    // The last result is about other code now.
    clear: () => busy || setResult(null),
  }
}
