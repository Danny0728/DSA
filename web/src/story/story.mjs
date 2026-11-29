// A real life use case is a usecase.json file: things on a board, and steps that change them.
// The build checks the file with checkStory and the site plays it with playStory.
import { PROPS } from './props.mjs'

const FORMS = ['tile', 'chip', 'stop', 'figure', 'slot']
const STEP_KEYS = ['scene', 'only', 'say', 'code', 'show', 'hide', 'move', 'set', 'tag', 'active', 'done', 'dim', 'clear', 'link', 'unlink', 'glow']
const ITEM_KEYS = ['id', 'icon', 'label', 'at', 'form', 'badge', 'hidden', 'size']

const pair = ([a, b]) => `${a}>${b}`

/**
 * Applies every step in turn. `active` and `glow` last one step; everything else stays.
 * `only` clears the board down to the things it names, for the start of a scene.
 */
export function playStory(story) {
  const items = new Map(story.items.map((i) => [i.id, { form: 'tile', ...i, hidden: !!i.hidden, tag: '', mark: '' }]))
  const zones = new Map((story.zones ?? []).map((z) => [z.id, { ...z, hidden: !!z.hidden }]))
  const any = (id) => items.get(id) ?? zones.get(id)
  const links = new Map((story.links ?? []).map((l) => [pair(l), l]))
  let scene = ''
  return story.steps.map((step) => {
    scene = step.scene ?? scene
    if (step.only) for (const x of [...items.values(), ...zones.values()]) x.hidden = !step.only.includes(x.id)
    for (const id of step.clear ?? []) items.get(id).mark = ''
    for (const id of step.done ?? []) items.get(id).mark = 'done'
    for (const id of step.dim ?? []) items.get(id).mark = 'dim'
    for (const id of step.show ?? []) any(id).hidden = false
    for (const id of step.hide ?? []) any(id).hidden = true
    for (const [id, at] of Object.entries(step.move ?? {})) items.get(id).at = at
    for (const [id, change] of Object.entries(step.set ?? {})) Object.assign(items.get(id), change)
    for (const [id, tag] of Object.entries(step.tag ?? {})) items.get(id).tag = tag
    for (const l of step.unlink ?? []) links.delete(pair(l))
    for (const l of step.link ?? []) links.set(pair(l), l)
    const active = new Set(step.active ?? [])
    const glow = new Set((step.glow ?? []).map(pair))
    return {
      scene,
      say: step.say,
      code: step.code ?? '',
      items: [...items.values()].map((i) => ({ ...i, active: active.has(i.id) })),
      zones: [...zones.values()].map((z) => ({ ...z, active: active.has(z.id) })),
      links: [...links.values()].map(([from, to]) => ({ from, to, glow: glow.has(`${from}>${to}`) || (glow.has(`${to}>${from}`) && !links.has(`${to}>${from}`)) })),
    }
  })
}

/** Returns what is wrong with a use case, in words its author can act on. */
export function checkStory(story) {
  const problems = []
  const bad = (m) => problems.push(m)
  const spot = (at) => Array.isArray(at) && at.length === 2 && at.every(Number.isFinite)
  for (const key of ['title', 'problem']) if (typeof story[key] !== 'string' || !story[key].trim()) bad(`"${key}" is missing`)
  for (const key of ['items', 'steps']) if (!Array.isArray(story[key]) || !story[key].length) return [...problems, `"${key}" needs at least one entry`]
  for (const m of story.map ?? []) if (!Array.isArray(m) || m.length !== 2) bad('each "map" entry is ["in real life", "in the code"]')

  const ids = new Set()
  for (const i of story.items) {
    if (!i.id) bad('every item needs an "id"')
    if (ids.has(i.id)) bad(`two things share the id "${i.id}"`)
    ids.add(i.id)
    if (!spot(i.at)) bad(`item "${i.id}" needs "at": [x, y]`)
    if (i.form && !FORMS.includes(i.form)) bad(`item "${i.id}" has form "${i.form}". Use one of ${FORMS.join(', ')}`)
    if (i.icon && !PROPS[i.icon] && [...i.icon].length > 3) bad(`item "${i.id}" uses unknown icon "${i.icon}". Use an emoji or one of ${Object.keys(PROPS).join(', ')}`)
    for (const k of Object.keys(i)) if (!ITEM_KEYS.includes(k)) bad(`item "${i.id}" has unknown key "${k}"`)
  }
  for (const z of story.zones ?? []) {
    if (!z.id || ids.has(z.id)) bad(`zone "${z.id}" needs its own id`)
    ids.add(z.id)
    if (!spot(z.at) || !spot(z.size)) bad(`zone "${z.id}" needs "at": [x, y] and "size": [w, h]`)
  }
  const known = (id, where) => ids.has(id) || bad(`${where} mentions "${id}", which does not exist`)
  const thing = (id, where) => known(id, where) === true && !story.items.some((i) => i.id === id) && bad(`${where} can only show, hide or highlight the zone "${id}"`)
  const linked = (list, where) => list?.forEach((l) => (Array.isArray(l) && l.length === 2 ? l.forEach((id) => known(id, where)) : bad(`${where} needs pairs like ["a", "b"]`)))
  linked(story.links, '"links"')
  story.steps.forEach((s, n) => {
    const where = `step ${n + 1}`
    if (!s.say) bad(`${where} needs "say"`)
    for (const k of Object.keys(s)) if (!STEP_KEYS.includes(k)) bad(`${where} has unknown key "${k}"`)
    for (const k of ['only', 'show', 'hide', 'active']) s[k]?.forEach((id) => known(id, where))
    for (const k of ['done', 'dim', 'clear']) s[k]?.forEach((id) => thing(id, where))
    for (const k of ['move', 'set', 'tag']) Object.keys(s[k] ?? {}).forEach((id) => thing(id, where))
    for (const [id, at] of Object.entries(s.move ?? {})) if (!spot(at)) bad(`${where} moves "${id}" to something that is not [x, y]`)
    for (const k of ['link', 'unlink', 'glow']) linked(s[k], where)
  })
  return problems
}
