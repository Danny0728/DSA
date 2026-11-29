// Turns recorded frames into positioned shapes. Shapes keep the same id from
// frame to frame, so the page can move them instead of redrawing them.
import type { Cell, Frame, Mark, Node, Tag, View } from '../types'

export interface Shape { id: string; form: 'box' | 'round' | 'bar'; x: number; y: number; w: number; h: number; text: string; marks: Mark[]; sub?: string }
export interface Line { id: string; d: string; arrow: boolean; faint?: boolean }
export interface Label { id: string; x: number; y: number; text: string; kind: 'tag' | 'index' | 'name' | 'hint'; w: number; anchor?: 'start' | 'middle' }
export interface Track { id: string; x: number; y: number; w: number; h: number; mark?: Mark }
export interface Scene { shapes: Shape[]; lines: Line[]; labels: Label[]; tracks: Track[]; w: number; h: number }
export interface Reel { scenes: Scene[]; w: number; h: number; marks: Mark[] }

const CELL = 60
const GAP = 8
const PITCH = CELL + GAP
const TAG_H = 26
const textWidth = (s: string, size = 9) => Math.max(1, [...s].length) * size
const tagWidth = (s: string) => textWidth(s, 8.2) + 18
const isBack = (role?: string) => role === 'prev' || role === 'previous'

interface Memory { ids: string[]; cells: Cell[]; spots: Map<string, { col: number; row: number }>; graph: Map<string, [number, number]>; seq: number }
const blank = (): Scene => ({ shapes: [], lines: [], labels: [], tracks: [], w: 0, h: 0 })

export function layoutFrames(frames: Frame[]): Reel {
  const memory = new Map<string, Memory>()
  const parts = frames.map((f) => {
    const views = f.views ?? []
    return new Map(views.map((v) => [v.name, layoutView(v, remember(memory, v.name), views.length > 1)]))
  })
  const names: string[] = []
  const size = new Map<string, { w: number; h: number }>()
  for (const p of parts) for (const [name, part] of p) {
    if (!names.includes(name)) names.push(name)
    const s = size.get(name) ?? { w: 0, h: 0 }
    size.set(name, { w: Math.max(s.w, part.w), h: Math.max(s.h, part.h) })
  }
  const inner = Math.max(200, ...[...size.values()].map((s) => s.w))
  // A label at index -1 or len hangs off the side, so make room for it.
  let over = 0
  for (const p of parts) for (const [name, part] of p) {
    const dx = (inner - size.get(name)!.w) / 2
    for (const l of part.labels) {
      if (l.kind === 'tag') over = Math.max(over, l.w / 2 - l.x - dx - 24, l.x + dx + l.w / 2 - inner - 24)
    }
  }
  const w = inner + over * 2
  const top = new Map<string, number>()
  let h = 0
  for (const n of names) {
    top.set(n, h)
    h += size.get(n)!.h + 34
  }
  h = Math.max(120, h - 34)
  const seen = new Set<Mark>()
  const scenes = parts.map((p) => {
    const scene: Scene = { ...blank(), w, h }
    for (const [name, part] of p) {
      const dx = (w - size.get(name)!.w) / 2
      const dy = top.get(name)!
      const key = (id: string) => `${name}/${id}`
      for (const s of part.shapes) {
        s.marks.forEach((m) => seen.add(m))
        scene.shapes.push({ ...s, id: key(s.id), x: s.x + dx, y: s.y + dy })
      }
      for (const l of part.lines) scene.lines.push({ ...l, id: key(l.id), d: shift(l.d, dx, dy) })
      for (const l of part.labels) scene.labels.push({ ...l, id: key(l.id), x: l.x + dx, y: l.y + dy })
      for (const t of part.tracks) {
        if (t.mark) seen.add(t.mark)
        scene.tracks.push({ ...t, id: key(t.id), x: t.x + dx, y: t.y + dy })
      }
    }
    // A stable order keeps elements in place, so their movement can animate.
    scene.shapes.sort((a, b) => (a.id < b.id ? -1 : 1))
    return scene
  })
  const order: Mark[] = ['active', 'compare', 'swap', 'target', 'done', 'dim']
  return { scenes, w, h, marks: order.filter((m) => seen.has(m)) }
}

function shift(d: string, dx: number, dy: number) {
  let i = 0
  return d.replace(/-?\d+(\.\d+)?/g, (n) => String(round(Number(n) + (i++ % 2 ? dy : dx))))
}
const round = (n: number) => Math.round(n * 10) / 10

function remember(all: Map<string, Memory>, name: string): Memory {
  let m = all.get(name)
  if (!m) all.set(name, (m = { ids: [], cells: [], spots: new Map(), graph: new Map(), seq: 0 }))
  return m
}

function layoutView(v: View, mem: Memory, named: boolean): Scene {
  const part = draw(v, mem)
  if (named && !['list', 'tree', 'graph', 'buckets'].includes(v.kind)) {
    move(part, 0, 30)
    part.labels.push({ id: 'name', x: 0, y: 12, text: v.name, kind: 'name', w: 0, anchor: 'start' })
  }
  return part
}

function move(p: Scene, dx: number, dy: number) {
  for (const s of [...p.shapes, ...p.labels, ...p.tracks]) {
    s.x += dx
    s.y += dy
  }
  for (const l of p.lines) l.d = shift(l.d, dx, dy)
  p.w += dx
  p.h += dy
}

function draw(v: View, mem: Memory): Scene {
  switch (v.kind) {
    case 'bars': return bars(v, mem)
    case 'stack': return stack(v, mem)
    case 'heap': return heap(v, mem)
    case 'list': return list(v, mem)
    case 'tree': return tree(v)
    case 'graph': return graph(v, mem)
    case 'buckets': return buckets(v)
    case 'map': return pairs(v)
    case 'grid': return grid(v)
    case 'value': return row(v, mem, false)
    default: return row(v, mem, true)
  }
}

/** Follows values as they move between slots, so a swap looks like a swap. */
function track(v: View, mem: Memory): string[] {
  const cells = v.cells ?? []
  const ids: (string | undefined)[] = cells.map((c, i) => (mem.cells[i]?.v === c.v ? mem.ids[i] : undefined))
  const free = new Set(mem.ids.filter((id) => !ids.includes(id)))
  cells.forEach((c, i) => {
    if (ids[i]) return
    let best = -1
    mem.cells.forEach((old, j) => {
      if (old.v === c.v && free.has(mem.ids[j]) && (best < 0 || Math.abs(j - i) < Math.abs(best - i))) best = j
    })
    if (best >= 0) {
      ids[i] = mem.ids[best]
      free.delete(mem.ids[best])
    }
  })
  cells.forEach((_, i) => {
    if (!ids[i] && mem.ids[i] && free.has(mem.ids[i])) {
      ids[i] = mem.ids[i]
      free.delete(mem.ids[i])
    }
  })
  mem.ids = ids.map((id) => id ?? `c${mem.seq++}`)
  mem.cells = cells
  return mem.ids
}

const cellW = (cells: Cell[]) => Math.max(CELL, ...cells.map((c) => textWidth(c.v, 15) + 22))

function tagsUnder(part: Scene, tags: Tag[] | undefined, at: (key: string) => { x: number; y: number } | undefined, dir = 1) {
  const count = new Map<string, number>()
  for (const t of tags ?? []) {
    if (t.at === '' || t.label.startsWith('\0')) continue
    const p = at(t.at)
    if (!p) continue
    const n = count.get(t.at) ?? 0
    count.set(t.at, n + 1)
    part.labels.push({ id: `tag-${t.label}`, x: p.x, y: p.y + dir * n * (TAG_H + 4), text: t.label, kind: 'tag', w: tagWidth(t.label) })
  }
}

function row(v: View, mem: Memory, indexes: boolean): Scene {
  const part = blank()
  const cells = v.cells ?? []
  const ids = track(v, mem)
  const w = cellW(cells)
  const pitch = w + GAP
  cells.forEach((c, i) => {
    const x = i * pitch + w / 2
    part.shapes.push({ id: ids[i], form: 'box', x, y: CELL / 2 + 14, w, h: CELL, text: c.v, marks: c.mark ?? [] })
    if (indexes) part.labels.push({ id: `i${i}`, x, y: CELL + 32, text: String(i), kind: 'index', w: 0 })
  })
  if (!cells.length) part.labels.push({ id: 'empty', x: 30, y: CELL / 2 + 14, text: 'empty', kind: 'hint', w: 0 })
  tagsUnder(part, v.tags, (k) => {
    const i = Number(k)
    return i >= -1 && i <= cells.length ? { x: i * pitch + w / 2, y: CELL + 62 } : undefined
  })
  part.w = Math.max(w, cells.length * pitch - GAP)
  part.h = CELL + 32 + (v.tags?.length ? 48 + 30 * Math.min(2, v.tags.length - 1) : 12)
  return part
}

function bars(v: View, mem: Memory): Scene {
  const part = blank()
  const cells = v.cells ?? []
  const ids = track(v, mem)
  const nums = cells.map((c) => Number(c.v) || 0)
  const max = Math.max(1, ...nums.map(Math.abs))
  const H = 210
  const w = Math.max(48, ...cells.map((c) => textWidth(c.v, 13) + 14))
  const pitch = w + GAP
  cells.forEach((c, i) => {
    const h = 38 + (Math.abs(nums[i]) / max) * (H - 38)
    const x = i * pitch + w / 2
    part.shapes.push({ id: ids[i], form: 'bar', x, y: H + 14 - h / 2, w, h, text: c.v, marks: c.mark ?? [] })
    part.labels.push({ id: `i${i}`, x, y: H + 32, text: String(i), kind: 'index', w: 0 })
  })
  tagsUnder(part, v.tags, (k) => ({ x: Number(k) * pitch + w / 2, y: H + 62 }))
  part.w = Math.max(w, cells.length * pitch - GAP)
  part.h = H + 110
  return part
}

function stack(v: View, mem: Memory): Scene {
  const part = blank()
  const cells = v.cells ?? []
  const ids = track(v, mem)
  const w = Math.max(140, cellW(cells))
  const rowH = 46
  const H = Math.max(cells.length, 4) * (rowH + 6) + 16
  const y = (i: number) => H - i * (rowH + 6) - rowH / 2
  part.tracks.push({ id: 'well', x: 80, y: 10, w: w + 20, h: H })
  cells.forEach((c, i) => part.shapes.push({ id: ids[i], form: 'box', x: 80 + w / 2 + 10, y: y(i), w, h: rowH, text: c.v, marks: c.mark ?? [] }))
  if (cells.length) part.labels.push({ id: 'top', x: w + 134, y: y(cells.length - 1), text: 'top', kind: 'tag', w: tagWidth('top') })
  else part.labels.push({ id: 'empty', x: 80 + w / 2 + 10, y: H / 2 + 10, text: 'empty', kind: 'hint', w: 0 })
  part.w = w + 180
  part.h = H + 20
  return part
}

function heap(v: View, mem: Memory): Scene {
  const part = blank()
  const cells = v.cells ?? []
  const ids = track(v, mem)
  const depth = Math.max(1, Math.ceil(Math.log2(cells.length + 1)))
  const W = Math.max(2 ** (depth - 1) * 78, cells.length * PITCH, 180)
  const pos = (i: number) => {
    const d = Math.floor(Math.log2(i + 1))
    const k = i - (2 ** d - 1)
    return { x: ((k + 0.5) / 2 ** d) * W, y: 40 + d * 82 }
  }
  cells.forEach((c, i) => {
    const p = pos(i)
    if (i) {
      const q = pos((i - 1) >> 1)
      part.lines.push({ id: `e${i}`, d: straight(q.x, q.y, p.x, p.y, 30, 30), arrow: false })
    }
    part.shapes.push({ id: `n${ids[i]}`, form: 'round', x: p.x, y: p.y, w: 58, h: 58, text: c.v, marks: c.mark ?? [] })
  })
  const y = 40 + depth * 82
  const left = (W - (cells.length * PITCH - GAP)) / 2
  cells.forEach((c, i) => {
    const x = left + i * PITCH + CELL / 2
    part.shapes.push({ id: ids[i], form: 'box', x, y: y + 24, w: CELL, h: 48, text: c.v, marks: c.mark ?? [] })
    part.labels.push({ id: `i${i}`, x, y: y + 64, text: String(i), kind: 'index', w: 0 })
  })
  tagsUnder(part, v.tags, (k) => ({ x: left + Number(k) * PITCH + CELL / 2, y: y + 92 }))
  part.w = W
  part.h = y + 112
  return part
}

function straight(x1: number, y1: number, x2: number, y2: number, r1: number, r2: number, bend = 0) {
  const len = Math.hypot(x2 - x1, y2 - y1) || 1
  const ux = (x2 - x1) / len
  const uy = (y2 - y1) / len
  const ax = x1 + ux * r1
  const ay = y1 + uy * r1
  const bx = x2 - ux * r2
  const by = y2 - uy * r2
  const cx = (ax + bx) / 2 - uy * bend
  const cy = (ay + by) / 2 + ux * bend
  return `M ${round(ax)} ${round(ay)} C ${round(cx)} ${round(cy)} ${round(cx)} ${round(cy)} ${round(bx)} ${round(by)}`
}

/** Places list nodes, holding them still while links are being rewired. */
function listSpots(v: View, mem: Memory) {
  const nodes = v.nodes ?? []
  const known = nodes.every((n) => mem.spots.has(n.id))
  if (known && nodes.some((n) => n.free)) return
  const main = nodes.filter((n) => !n.free)
  const next = new Map((v.edges ?? []).filter((e) => !isBack(e.role)).map((e) => [e.from, e.to]))
  const hit = new Set(main.map((n) => next.get(n.id)))
  const chain: string[] = []
  let at: string | undefined = (main.find((n) => !hit.has(n.id)) ?? main[0])?.id
  while (at && !chain.includes(at) && main.some((n) => n.id === at)) {
    chain.push(at)
    at = next.get(at)
  }
  for (const n of main) if (!chain.includes(n.id)) chain.push(n.id)
  const spots = new Map<string, { col: number; row: number }>()
  chain.forEach((id, col) => spots.set(id, { col, row: 0 }))
  nodes.filter((n) => n.free).forEach((n, i) => {
    const held = mem.spots.get(n.id)
    const clash = held && held.row === 0 && held.col < chain.length
    spots.set(n.id, held && !clash ? held : { col: held?.col ?? i, row: 1 })
  })
  mem.spots = spots
}

function list(v: View, mem: Memory): Scene {
  const part = blank()
  const nodes = v.nodes ?? []
  const edges = v.edges ?? []
  listSpots(v, mem)
  const w = Math.max(72, ...nodes.map((n) => textWidth(n.v, 14) + 28))
  const pitch = w + 64
  const h = 60
  // Arrows under a node keep clear of the address written there.
  const under = nodes.some((n) => n.addr) ? 25 : 0
  let arcBelow = false
  const spot = (id: string) => mem.spots.get(id)!
  const pos = (id: string) => ({ x: spot(id).col * pitch + w / 2 + 48, y: 100 + spot(id).row * 138 })
  let cols = 1
  for (const n of nodes) {
    const p = pos(n.id)
    cols = Math.max(cols, spot(n.id).col + 1)
    part.shapes.push({ id: n.id, form: 'box', x: p.x, y: p.y, w, h, text: n.v, marks: n.mark ?? [], sub: n.addr })
  }
  for (const n of nodes) {
    if (edges.some((e) => e.from === n.id && !isBack(e.role))) continue
    const s = spot(n.id)
    const rightFree = !nodes.some((m) => spot(m.id).row === s.row && spot(m.id).col === s.col + 1)
    const side = rightFree ? 1 : s.col === 0 ? -1 : 0
    if (!side) continue
    const p = pos(n.id)
    const x1 = p.x + (side * w) / 2
    part.lines.push({ id: `nil-${n.id}`, d: `M ${x1} ${p.y} C ${x1 + side * 6} ${p.y} ${x1 + side * 10} ${p.y} ${x1 + side * 18} ${p.y}`, arrow: false, faint: true })
    part.labels.push({ id: `nil-${n.id}`, x: x1 + side * 34, y: p.y, text: 'nil', kind: 'hint', w: 0 })
  }
  for (const e of edges) {
    if (!mem.spots.has(e.from) || !mem.spots.has(e.to)) continue
    const a = pos(e.from)
    const b = pos(e.to)
    const sa = spot(e.from)
    const sb = spot(e.to)
    const back = isBack(e.role)
    const dir = Math.sign(sb.col - sa.col) || 1
    const lane = v.both ? (back ? 11 : -11) : 0
    let d: string
    if (sa.row === sb.row && Math.abs(sa.col - sb.col) === 1) {
      const x1 = a.x + (dir * w) / 2
      const x2 = b.x - dir * (w / 2 + 5)
      const y = a.y + lane
      d = `M ${x1} ${y} C ${(x1 + x2) / 2} ${y} ${(x1 + x2) / 2} ${y} ${x2} ${y}`
    } else if (sa.row === sb.row) {
      const up = back ? 1 : -1
      const y = a.y + (up * h) / 2 + (up > 0 ? under : 0)
      if (up > 0) arcBelow = true
      d = `M ${a.x + dir * 14} ${y} C ${a.x + dir * 34} ${y + up * 46} ${b.x - dir * 34} ${y + up * 46} ${b.x - dir * 14} ${y + up * 5}`
    } else {
      const down = sb.row > sa.row ? 1 : -1
      const y1 = a.y + (down * h) / 2 + (down > 0 ? under : 0)
      const y2 = b.y - down * (h / 2 + 5) + (down < 0 ? under : 0)
      d = `M ${a.x + lane} ${y1} C ${a.x + lane} ${(y1 + y2) / 2} ${b.x + lane} ${(y1 + y2) / 2} ${b.x + lane} ${y2}`
    }
    part.lines.push({ id: `${e.from}-${e.role}`, d, arrow: true })
  }
  const piled = new Map<string, number>()
  for (const t of v.tags ?? []) {
    if (!t.at || !mem.spots.has(t.at)) continue
    const n = piled.get(t.at) ?? 0
    piled.set(t.at, n + 1)
    const p = pos(t.at)
    const y = spot(t.at).row ? p.y + h / 2 + 42 + n * 30 : p.y - h / 2 - 24 - n * 30
    part.labels.push({ id: `tag-${t.label}`, x: p.x, y, text: t.label, kind: 'tag', w: tagWidth(t.label) })
  }
  if (!nodes.length) part.labels.push({ id: 'empty', x: 90, y: 100, text: 'empty list', kind: 'hint', w: 0 })
  part.w = cols * pitch - 64 + 96
  part.h = nodes.some((n) => spot(n.id).row) ? 330 : arcBelow ? 196 : 168
  return part
}

function tree(v: View): Scene {
  const part = blank()
  const nodes = v.nodes ?? []
  const kids = new Map<string, { id: string; role: string }[]>()
  const hasParent = new Set<string>()
  for (const e of v.edges ?? []) {
    if (!kids.has(e.from)) kids.set(e.from, [])
    kids.get(e.from)!.push({ id: e.to, role: e.role ?? '' })
    hasParent.add(e.to)
  }
  const step = Math.max(66, ...nodes.map((n) => textWidth(n.v, 13) + 22))
  const pos = new Map<string, { x: number; y: number }>()
  let cursor = 0
  let deepest = 0
  const place = (id: string, depth: number): number => {
    const old = pos.get(id)
    if (old) return old.x
    pos.set(id, { x: 0, y: 0 })
    deepest = Math.max(deepest, depth)
    const ch = kids.get(id) ?? []
    let x: number
    if (ch.every((c) => c.role === 'left' || c.role === 'right')) {
      const l = ch.find((c) => c.role === 'left')
      const r = ch.find((c) => c.role === 'right')
      if (l) place(l.id, depth + 1)
      x = cursor++ * step + step / 2
      if (r) place(r.id, depth + 1)
    } else {
      const xs = ch.map((c) => place(c.id, depth + 1))
      x = (Math.min(...xs) + Math.max(...xs)) / 2
    }
    pos.set(id, { x, y: 60 + depth * 84 })
    return x
  }
  for (const n of nodes) if (!hasParent.has(n.id)) place(n.id, 0)
  for (const n of nodes) place(n.id, 0)
  for (const e of v.edges ?? []) {
    const a = pos.get(e.from)
    const b = pos.get(e.to)
    if (!a || !b) continue
    part.lines.push({ id: `${e.from}-${e.to}`, d: straight(a.x, a.y, b.x, b.y, 30, 30), arrow: false })
    if (e.role && e.role !== 'left' && e.role !== 'right') part.labels.push({ id: `${e.from}-${e.to}`, x: (a.x + b.x) / 2 + 12, y: (a.y + b.y) / 2, text: e.role, kind: 'index', w: 0 })
  }
  for (const n of nodes) {
    const p = pos.get(n.id)!
    part.shapes.push({ id: n.id, form: 'round', x: p.x, y: p.y, w: Math.max(58, textWidth(n.v, 13) + 18), h: 58, text: n.v, marks: n.mark ?? [] })
  }
  tagsUnder(part, v.tags, (k) => {
    const p = pos.get(k)
    return p && { x: p.x, y: p.y - 42 }
  }, -1)
  if (!nodes.length) part.labels.push({ id: 'empty', x: 60, y: 60, text: 'empty tree', kind: 'hint', w: 0 })
  part.w = Math.max(step, cursor * step)
  part.h = 60 + deepest * 84 + 46
  return part
}

function graph(v: View, mem: Memory): Scene {
  const part = blank()
  const nodes = v.nodes ?? []
  if (nodes.some((n) => !mem.graph.has(n.id))) mem.graph = spread(nodes, v)
  const at = (id: string) => mem.graph.get(id)!
  const both = new Set((v.edges ?? []).map((e) => `${e.from} ${e.to}`))
  const done = new Set<string>()
  for (const e of v.edges ?? []) {
    const key = v.dir ? `${e.from}-${e.to}` : [e.from, e.to].sort().join('-')
    if (done.has(key) || e.from === e.to) continue
    done.add(key)
    const a = at(e.from)
    const b = at(e.to)
    part.lines.push({ id: key, d: straight(a[0], a[1], b[0], b[1], 31, v.dir ? 36 : 31, v.dir && both.has(`${e.to} ${e.from}`) ? 18 : 0), arrow: !!v.dir })
  }
  for (const n of nodes) {
    const p = at(n.id)
    part.shapes.push({ id: n.id, form: 'round', x: p[0], y: p[1], w: Math.max(60, textWidth(n.v, 13) + 22), h: 60, text: n.v, marks: n.mark ?? [] })
  }
  tagsUnder(part, v.tags, (k) => (mem.graph.has(k) ? { x: at(k)[0], y: at(k)[1] - 44 } : undefined), -1)
  const all = [...mem.graph.values()]
  part.w = Math.max(0, ...all.map((p) => p[0])) + 40
  part.h = Math.max(0, ...all.map((p) => p[1])) + 44
  return part
}

/** Tries several starting points and keeps the layout with the fewest crossed edges. */
function spread(nodes: Node[], v: View): Map<string, [number, number]> {
  const idx = new Map(nodes.map((x, i) => [x.id, i]))
  const pairs = [...new Set((v.edges ?? []).filter((e) => e.from !== e.to).map((e) => [idx.get(e.from)!, idx.get(e.to)!].sort((a, b) => a - b).join()))].map((k) => k.split(',').map(Number))
  let best = spring(nodes.length, pairs, 0)
  let score = crossings(best, pairs)
  for (let seed = 1; seed < 24 && score > 0; seed++) {
    const p = spring(nodes.length, pairs, seed)
    const c = crossings(p, pairs)
    if (c < score) [best, score] = [p, c]
  }
  // Read from left to right, starting near the first vertex.
  if (best.length && best[0][0] > 0) best.forEach((q) => (q[0] = -q[0]))
  const minX = Math.min(...best.map((q) => q[0]))
  const minY = Math.min(...best.map((q) => q[1]))
  return new Map(nodes.map((x, i) => [x.id, [round(best[i][0] - minX + 40), round(best[i][1] - minY + 62)]]))
}

function spring(n: number, pairs: number[][], seed: number): number[][] {
  const p = Array.from({ length: n }, (_, i) => {
    const turn = (((i * (seed * 2 + 1) + seed) % n) / n) * 6.283 + seed * 0.7
    const r = 1 + ((i * 7 + seed * 5) % 5) * 0.08
    return [Math.cos(turn) * 160 * r, Math.sin(turn) * 110 * r]
  })
  for (let t = 0; t < 400; t++) {
    const f = p.map(() => [0, 0])
    const push = (i: number, j: number, force: (d: number) => number) => {
      const dx = p[j][0] - p[i][0]
      const dy = p[j][1] - p[i][1]
      const d = Math.hypot(dx, dy) || 1
      const k = force(d) / d
      f[i][0] += dx * k
      f[i][1] += dy * k
      f[j][0] -= dx * k
      f[j][1] -= dy * k
    }
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) push(i, j, (d) => -34000 / (d * d))
    for (const [i, j] of pairs) push(i, j, (d) => (d - 120) * 0.04)
    for (let i = 0; i < n; i++) {
      p[i][0] += Math.max(-9, Math.min(9, f[i][0] - p[i][0] * 0.006))
      p[i][1] += Math.max(-9, Math.min(9, f[i][1] - p[i][1] * 0.024))
    }
  }
  return p
}

function crossings(p: number[][], pairs: number[][]): number {
  const side = (a: number[], b: number[], c: number[]) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]))
  let n = 0
  pairs.forEach(([a, b], i) => {
    for (const [c, d] of pairs.slice(i + 1)) {
      if (a === c || a === d || b === c || b === d) continue
      if (side(p[a], p[b], p[c]) !== side(p[a], p[b], p[d]) && side(p[c], p[d], p[a]) !== side(p[c], p[d], p[b])) n++
    }
  })
  return n
}

function buckets(v: View): Scene {
  const part = blank()
  const rows = v.rows ?? 0
  const w = Math.max(96, ...(v.nodes ?? []).map((n) => textWidth(n.v, 11.5) + 28))
  const ROW = 62
  const used = new Map<number, number>()
  const marks = new Map((v.tags ?? []).filter((t) => t.label.startsWith('\0')).map((t) => [t.at, t.label.slice(1) as Mark]))
  for (let i = 0; i < rows; i++) {
    part.tracks.push({ id: `s${i}`, x: 34, y: i * ROW + 10, w: 52, h: 52, mark: marks.get(`slot${i}`) })
    part.labels.push({ id: `i${i}`, x: 12, y: i * ROW + 36, text: String(i), kind: 'index', w: 0 })
  }
  let most = 1
  const at = new Map<string, { x: number; y: number }>()
  for (const n of v.nodes ?? []) {
    const k = used.get(n.slot) ?? 0
    used.set(n.slot, k + 1)
    most = Math.max(most, k + 1)
    const p = { x: 120 + k * (w + 34) + w / 2, y: Math.max(0, n.slot) * ROW + 36 }
    at.set(n.id, p)
    part.shapes.push({ id: n.id, form: 'box', x: p.x, y: p.y, w, h: 46, text: n.v, marks: n.mark ?? [] })
    const x1 = p.x - w / 2 - (k ? 34 : 60)
    const x2 = p.x - w / 2 - 5
    part.lines.push({ id: `in-${n.id}`, d: `M ${x1} ${p.y} C ${(x1 + x2) / 2} ${p.y} ${(x1 + x2) / 2} ${p.y} ${x2} ${p.y}`, arrow: true })
  }
  tagsUnder(part, v.tags, (k) => {
    const p = at.get(k)
    return p && { x: p.x, y: p.y - 32 }
  })
  part.w = 120 + Math.max(2, most) * (w + 34)
  part.h = rows * ROW + 10
  return part
}

function pairs(v: View): Scene {
  const part = blank()
  const cells = v.cells ?? []
  const kw = Math.max(60, ...cells.map((c) => textWidth(c.key ?? '', 13) + 26))
  const w = cellW(cells)
  cells.forEach((c, i) => {
    const y = 30 + i * 56
    part.shapes.push({ id: `k${c.key}`, form: 'round', x: kw / 2, y, w: kw, h: 46, text: c.key ?? '', marks: c.mark ?? [] })
    part.lines.push({ id: `l${c.key}`, d: `M ${kw} ${y} C ${kw + 10} ${y} ${kw + 20} ${y} ${kw + 31} ${y}`, arrow: true })
    part.shapes.push({ id: `v${c.key}`, form: 'box', x: kw + 36 + w / 2, y, w, h: 46, text: c.v, marks: c.mark ?? [] })
  })
  if (!cells.length) part.labels.push({ id: 'empty', x: 60, y: 30, text: 'empty map', kind: 'hint', w: 0 })
  part.w = kw + 36 + w
  part.h = Math.max(60, cells.length * 56 + 8)
  return part
}

function grid(v: View): Scene {
  const part = blank()
  const w = Math.max(48, ...(v.cells ?? []).map((c) => textWidth(c.v, 13) + 16))
  for (const c of v.cells ?? []) {
    const [r, k] = c.key!.split(',').map(Number)
    part.shapes.push({ id: c.key!, form: 'box', x: 30 + k * (w + 5) + w / 2, y: 54 + r * 53, w, h: 48, text: c.v, marks: c.mark ?? [] })
  }
  for (let k = 0; k < (v.cols ?? 0); k++) part.labels.push({ id: `c${k}`, x: 30 + k * (w + 5) + w / 2, y: 14, text: String(k), kind: 'index', w: 0 })
  for (let r = 0; r < (v.rows ?? 0); r++) part.labels.push({ id: `r${r}`, x: 10, y: 54 + r * 53, text: String(r), kind: 'index', w: 0 })
  part.w = 30 + (v.cols ?? 0) * (w + 5)
  part.h = 30 + (v.rows ?? 0) * 53
  return part
}
