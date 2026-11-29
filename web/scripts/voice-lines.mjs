// Which lines the narrator says, and where the recording of each one lives.
import { createHash } from 'node:crypto'

export const VOICE = { name: 'af_heart', lang: 'en-us', speed: 1 }

/** Changes when the words or the voice change, so an old recording is never played for new words. */
export const lineId = (text) => createHash('sha1').update(JSON.stringify([VOICE, text])).digest('hex').slice(0, 12)

// The voice reads "10,000" as two numbers, so it gets 10000.
export const spoken = (step) => (step.narrate ?? step.say).replace(/(?<=\d),(?=\d{3}\b)/g, '')

/** Every step of a story, wrong moves included. */
export const allSteps = (steps) => steps.flatMap((s) => [s, ...(s.choose ?? []).flatMap((c) => allSteps(c.wrong ?? []))])

export const storyLines = (story) => [...new Set(allSteps(story.steps).map(spoken))]

/**
 * Points each step at its recording. A story with a recording missing is left to the browser's voice,
 * so it is never half one voice and half another. Returns the number of missing lines.
 */
export function addRecordings(story, exists) {
  const missing = storyLines(story).filter((text) => !exists(lineId(text))).length
  if (!missing) for (const step of allSteps(story.steps)) step.recording = lineId(spoken(step))
  return missing
}
