// A real life use case is a usecase.json file: things on a board, and steps that change them.
// The build checks the file with checkStory and the site plays it with playStory.
import { PROPS } from './props.mjs'

const FORMS = ['tile', 'chip', 'stop', 'figure', 'slot']
const STEP_KEYS = ['scene', 'only', 'say', 'narrate', 'code', 'choose', 'show', 'hide', 'move', 'set', 'tag', 'active', 'done', 'dim', 'clear', 'link', 'unlink', 'glow']
const ITEM_KEYS = ['id', 'icon', 'label', 'at', 'form', 'badge', 'hidden', 'size']

const pair = ([a, b]) => `${a}>${b}`

/**
 * Applies every step in turn. `active` and `glow` last one step; everything else stays.
 * `only` clears the board down to the things it names, for the start of a scene.
 * `choose` asks the reader for the next move. A wrong move plays its own steps from there.
 */
export function playStory(story) {
  const items = new Map(story.items.map((i) => [i.id, { form: 'tile', ...i, hidden: !!i.hidden, tag: '', mark: '' }]))
  const zones = new Map((story.zones ?? []).map((z) => [z.id, { ...z, hidden: !!z.hidden }]))
  const links = new Map((story.links ?? []).map((l) => [pair(l), l]))
  return playSteps({ items, zones, links, scene: '' }, story.steps)
}

const copy = (map) => new Map([...map].map(([k, v]) => [k, Array.isArray(v) ? v : { ...v }]))

function playSteps(state, steps) {
  const { items, zones, links } = state
  const any = (id) => items.get(id) ?? zones.get(id)
  return steps.map((step) => {
    state.scene = step.scene ?? state.scene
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
      scene: state.scene,
      say: step.say,
      narrate: step.narrate ?? step.say,
      recording: step.recording ?? '',
      code: step.code ?? '',
      choose: (step.choose ?? []).map((c) => ({ pick: c.pick, label: c.label ?? items.get(c.pick).label, wrong: c.wrong && playSteps({ items: copy(items), zones: copy(zones), links: copy(links), scene: state.scene }, c.wrong) })),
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
  const check = (s, where, inside) => {
    if (!s.say) bad(`${where} needs "say"`)
    for (const k of Object.keys(s)) if (!STEP_KEYS.includes(k)) bad(`${where} has unknown key "${k}"`)
    for (const k of ['only', 'show', 'hide', 'active']) s[k]?.forEach((id) => known(id, where))
    for (const k of ['done', 'dim', 'clear']) s[k]?.forEach((id) => thing(id, where))
    for (const k of ['move', 'set', 'tag']) Object.keys(s[k] ?? {}).forEach((id) => thing(id, where))
    for (const [id, at] of Object.entries(s.move ?? {})) if (!spot(at)) bad(`${where} moves "${id}" to something that is not [x, y]`)
    for (const k of ['link', 'unlink', 'glow']) linked(s[k], where)
    if (!s.choose) return
    if (inside) return bad(`${where} is part of a wrong move, so it cannot ask for another choice`)
    if (!Array.isArray(s.choose) || s.choose.length < 2) return bad(`${where} needs at least two entries in "choose"`)
    if (s.choose.every((c) => c.wrong)) bad(`${where} needs a right answer: an entry in "choose" without "wrong"`)
    for (const c of s.choose) {
      thing(c.pick, where)
      if (c.wrong && !c.wrong.length) bad(`${where} needs steps in "wrong" for "${c.pick}"`)
      c.wrong?.forEach((w, n) => check(w, `${where}, wrong move "${c.pick}", step ${n + 1}`, true))
    }
  }
  story.steps.forEach((s, n) => check(s, `step ${n + 1}`, false))
  return problems
}
