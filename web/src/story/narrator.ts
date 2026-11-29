import { useEffect, useState } from 'react'

const synth = typeof speechSynthesis === 'undefined' ? undefined : speechSynthesis
export type Telling = 'silent' | 'speaking' | 'done'

/** The most natural English voice this browser has. */
function bestVoice() {
  const rank = [/(sonia|aria|jenny|neerja).*natural/i, /natural|neural|premium|enhanced/i, /google uk english female|google us english/i, /samantha|ava|serena|zira|aria|jenny/i]
  const score = (v: SpeechSynthesisVoice) => { const n = rank.findIndex((r) => r.test(v.name)); return n < 0 ? rank.length : n }
  return synth!.getVoices().filter((v) => /^en([-_]|$)/i.test(v.lang)).sort((a, b) => score(a) - score(b))[0]
}

/** Speaks with the browser's own voice. Returns how to stop. */
function browserVoice(text: string, set: (now: Telling) => void) {
  if (!synth) return () => {}
  const u = new SpeechSynthesisUtterance(text)
  const voice = bestVoice()
  if (voice) u.voice = voice
  u.lang = voice?.lang ?? 'en-US'
  u.rate = 0.98
  u.onstart = () => set('speaking')
  u.onend = () => set('done')
  u.onerror = () => set('silent')
  synth.speak(u)
  return () => synth.cancel()
}

/** Plays a recording. Returns how to stop. */
function recording(src: string, set: (now: Telling) => void, failed: () => void) {
  const audio = new Audio(src)
  audio.onplaying = () => set('speaking')
  audio.onended = () => set('done')
  audio.onerror = failed
  // The browser refuses sound until the reader has clicked somewhere. The story goes on without it.
  audio.play().catch((e: Error) => e.name === 'NotAllowedError' && set('silent'))
  return () => {
    audio.onplaying = audio.onended = audio.onerror = null
    audio.pause()
  }
}

/** Reads a line aloud while `speak` is true: its recording, or the browser's voice if there is none. */
export function useNarrator(line: { text: string; src?: string; next?: string }, key: string, speak: boolean): Telling {
  const { text, src, next } = line
  const [state, setState] = useState<{ key: string; now: Telling }>({ key: '', now: 'silent' })
  useEffect(() => {
    // Voices load late in some browsers. Asking early means the first line has one.
    synth?.getVoices()
  }, [])
  useEffect(() => {
    if (!speak) return
    let live = true
    let stop = () => {}
    const set = (now: Telling) => live && setState({ key, now })
    const fallback = () => { if (live) stop = browserVoice(text, set) }
    // A short wait, so dragging the slider does not stutter.
    const t = setTimeout(() => { stop = src ? recording(src, set, fallback) : browserVoice(text, set) }, 160)
    return () => {
      live = false
      clearTimeout(t)
      stop()
    }
  }, [text, src, key, speak])
  useEffect(() => {
    if (!speak || !next) return
    const audio = new Audio()
    audio.preload = 'auto'
    audio.src = next
  }, [next, speak])
  return state.key === key && speak ? state.now : 'silent'
}
