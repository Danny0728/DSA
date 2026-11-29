import { useEffect, useId, useMemo, useRef, useState, type CSSProperties } from 'react'
import { PROPS } from './props.mjs'
import type { Beat, Thing } from './story.mjs'

const X = 148
const Y = 136
const PAD = 30

interface Box { x: number; y: number; w: number; h: number; round?: boolean }
const wide = (s: string, px: number) => [...s].length * px * 0.56

function boxOf(t: Thing, tileW: number): Box {
  const x = t.at[0] * X
  const y = t.at[1] * Y
  const label = t.label ?? ''
  if (t.form === 'chip') return { x, y, w: Math.max(96, wide(label, 17) + (t.icon ? 62 : 32)), h: 52 }
  if (t.form === 'stop') return { x, y, w: 60, h: 60, round: true }
  if (t.form === 'figure') return { x, y, w: 78, h: 100 * (t.size ?? 1) }
  return { x, y, w: tileW, h: t.label && t.icon ? 106 : 84 }
}

/** Where the line from the middle of a towards b leaves a's box. */
function edge(a: Box, b: Box, gap: number): [number, number] {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const len = Math.hypot(dx, dy) || 1
  const k = Math.min(a.round ? a.w / 2 / len : Math.min((a.w / 2) / (Math.abs(dx) || 1e-6), (a.h / 2) / (Math.abs(dy) || 1e-6)), 0.46)
  return [a.x + dx * k + (dx / len) * gap, a.y + dy * k + (dy / len) * gap]
}

function curve(a: Box, b: Box, others: Box[], shift: number): string {
  const [x1, y1] = edge(a, b, 5)
  const [x2, y2] = edge(b, a, 9)
  const len = Math.hypot(x2 - x1, y2 - y1) || 1
  const nx = -(y2 - y1) / len
  const ny = (x2 - x1) / len
  // Bow around anything standing between the two ends.
  const between = others.some((o) => {
    const t = ((o.x - x1) * (x2 - x1) + (o.y - y1) * (y2 - y1)) / (len * len)
    return t > 0.1 && t < 0.9 && Math.abs((o.x - x1) * nx + (o.y - y1) * ny) < 40
  })
  if (between) {
    const up = Math.abs(x2 - x1) > Math.abs(y2 - y1)
    const [sx, sy, ex, ey] = up ? [a.x + 12, a.y - a.h / 2 - 5, b.x - 12, b.y - b.h / 2 - 9] : [a.x + a.w / 2 + 5, a.y, b.x + b.w / 2 + 9, b.y]
    const [bx, by] = up ? [0, -62] : [62, 0]
    return `M ${sx} ${sy} C ${sx + bx} ${sy + by} ${ex + bx} ${ey + by} ${ex} ${ey}`
  }
  const ox = nx * shift
  const oy = ny * shift
  return `M ${x1 + ox} ${y1 + oy} C ${x1 + ox + (x2 - x1) / 3} ${y1 + oy + (y2 - y1) / 3} ${x1 + ox + ((x2 - x1) * 2) / 3} ${y1 + oy + ((y2 - y1) * 2) / 3} ${x2 + ox} ${y2 + oy}`
}

export function Board({ beats, at, arrows, label, onPick }: { beats: Beat[]; at: number; arrows: boolean; label: string; onPick: (id: string) => void }) {
  const uid = useId().replace(/[^a-z0-9]/gi, '')
  const holder = useRef<HTMLDivElement>(null)
  const [view, setView] = useState({ w: 0, h: 0 })
  useEffect(() => {
    const watch = new ResizeObserver(([e]) => setView({ w: e.contentRect.width, h: e.contentRect.height }))
    watch.observe(holder.current!)
    return () => watch.disconnect()
  }, [])

  const { tileW, areas, pairs } = useMemo(() => {
    const all = beats.flatMap((b) => b.items)
    const tileW = Math.max(98, ...all.filter((t) => t.form === 'tile').map((t) => wide(t.label ?? '', 16) + 24))
    // One camera position per scene, so it only moves when the scene changes.
    const bounds = new Map<string, [number, number, number, number]>()
    const corners = new Map<string, [number, number][]>()
    for (const beat of beats) {
      let [l, t, r, b] = bounds.get(beat.scene) ?? [Infinity, Infinity, -Infinity, -Infinity]
      const corner = corners.get(beat.scene) ?? []
      corners.set(beat.scene, corner)
      const grow = (x1: number, y1: number, x2: number, y2: number) => {
        corner.push([x1, y1])
        l = Math.min(l, x1)
        t = Math.min(t, y1)
        r = Math.max(r, x2)
        b = Math.max(b, y2)
      }
      for (const i of beat.items) {
        if (i.hidden) continue
        const s = boxOf(i, tileW)
        const half = Math.max(s.w / 2, i.tag ? wide(i.tag, 15) / 2 + 14 : 0)
        grow(s.x - half, s.y - s.h / 2 - (i.tag ? 38 : 8), s.x + half, s.y + s.h / 2 + (i.form === 'stop' || i.form === 'figure' ? 30 : 0))
      }
      for (const z of beat.zones) if (!z.hidden) grow(z.at[0] * X - (z.size[0] * X) / 2, z.at[1] * Y - (z.size[1] * Y) / 2, z.at[0] * X + (z.size[0] * X) / 2, z.at[1] * Y + (z.size[1] * Y) / 2)
      bounds.set(beat.scene, [l, t, r, b])
    }
    const areas = beats.map((x) => {
      const [l, t, r, b] = bounds.get(x.scene)!
      return { l, t, w: r - l, h: b - t, corners: corners.get(x.scene)! }
    })
    const pairs = [...new Set(beats.flatMap((x) => x.links.map((k) => `${k.from}>${k.to}`)))]
    return { tileW, areas, pairs }
  }, [beats])

  const beat = beats[at]
  const options = beat.choose.map((c) => c.pick)
  const area = areas[at]
  const boxes = new Map(beat.items.map((i) => [i.id, boxOf(i, tileW)]))
  const shown = beat.items.filter((i) => !i.hidden)
  const live = new Map(beat.links.map((k) => [`${k.from}>${k.to}`, k]))

  // Fit everything; on a small screen stay readable and follow the action instead.
  const fitTo = (top: number) => Math.max(Math.min((view.w - PAD * 2) / area.w, (view.h - top - PAD) / area.h, 1.3), 0.6)
  const focus = shown.filter((i) => i.active)
  const mid = (list: Thing[], a: 0 | 1) => list.reduce((n, i) => n + i.at[a], 0) / list.length
  const place = (k: number, size: number, start: number, length: number, centre: number) => {
    if (length * k <= size - PAD) return size / 2 - (start + length / 2) * k
    return Math.min(PAD - start * k, Math.max(size - PAD - (start + length) * k, size / 2 - centre * k))
  }
  const eye = focus.length ? focus : shown
  const aim = (top: number) => {
    const k = fitTo(top)
    const lift = top - PAD
    return { k, tx: place(k, view.w, area.l, area.w, eye.length ? mid(eye, 0) * X : 0), ty: lift + place(k, view.h - lift, area.t, area.h, eye.length ? mid(eye, 1) * Y : 0) }
  }
  // Make room for the scene caption, but only when something would end up under it.
  const plain = aim(PAD)
  const covered = beat.scene && area.corners.some(([x, y]) => x * plain.k + plain.tx < 46 + wide(beat.scene, 15) && y * plain.k + plain.ty < 56)
  const { k, tx, ty } = covered ? aim(64) : plain

  return (
    <div className="board" ref={holder}>
      {beat.scene && <p className="scene" key={beat.scene}>{beat.scene}</p>}
      <svg width={view.w} height={view.h} role="img" aria-label={label}>
        <defs>
          <marker id={`t${uid}`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="4.6" markerHeight="4.6" orient="auto"><path d="M0 0 10 5 0 10z" className="tip" /></marker>
        </defs>
        {view.w > 0 && (
          <g className="camera" style={{ transform: `translate(${tx}px, ${ty}px) scale(${k})` }}>
            {beat.zones.map((z) => (
              <g key={z.id} className={`zone ${z.active ? 'is-active' : ''} ${z.hidden ? 'is-gone' : ''}`}>
                <rect x={(z.at[0] - z.size[0] / 2) * X} y={(z.at[1] - z.size[1] / 2) * Y} width={z.size[0] * X} height={z.size[1] * Y} rx={18} />
                {z.label && <text x={(z.at[0] - z.size[0] / 2) * X + 16} y={(z.at[1] - z.size[1] / 2) * Y + 24}>{z.label}</text>}
              </g>
            ))}
            {pairs.map((p) => {
              const [from, to] = p.split('>')
              const a = boxes.get(from)!
              const b = boxes.get(to)!
              const link = live.get(p)
              const gone = !link || beat.items.some((i) => (i.id === from || i.id === to) && i.hidden)
              const others = shown.filter((i) => i.id !== from && i.id !== to && i.form !== 'slot').map((i) => boxes.get(i.id)!)
              const d = curve(a, b, others, pairs.includes(`${to}>${from}`) ? 10 : 0)
              return <path key={p} className={`tie ${gone ? 'is-gone' : ''} ${link?.glow ? 'is-glow' : ''}`} d={d} style={{ d: `path("${d}")` } as CSSProperties} markerEnd={arrows ? `url(#t${uid})` : undefined} />
            })}
            {beat.items.map((i) => <Item key={i.id} t={i} box={boxes.get(i.id)!} onPick={options.includes(i.id) ? () => onPick(i.id) : undefined} />)}
          </g>
        )}
      </svg>
    </div>
  )
}

function Item({ t, box, onPick }: { t: Thing; box: Box; onPick?: () => void }) {
  const { w, h } = box
  const below = t.form === 'stop' || t.form === 'figure'
  const tagW = wide(t.tag, 15) + 26
  return (
    <g className={`thing ${t.form} ${t.mark && `is-${t.mark}`} ${t.active ? 'is-active' : ''} ${t.hidden ? 'is-gone' : ''} ${onPick ? 'is-option' : ''}`} onClick={onPick} style={{ transform: `translate(${box.x}px, ${box.y}px)` }}>
      <g className="body">
        {t.form !== 'figure' && <rect className="plate" x={-w / 2} y={-h / 2} width={w} height={h} rx={t.form === 'stop' ? 30 : t.form === 'chip' ? 15 : 20} />}
        {t.form === 'figure' && <Figure h={h} you={t.icon === 'you'} />}
        {t.form === 'chip' && t.icon && <Prop name={t.icon} x={-w / 2 + 11} y={-17} w={34} h={34} />}
        {t.form === 'stop' && t.icon && <Prop name={t.icon} x={-18} y={-18} w={36} h={36} />}
        {t.form === 'tile' && t.icon && <Prop name={t.icon} x={-25} y={t.label ? -h / 2 + 12 : -25} w={50} h={50} />}
        {t.label && <text className="name" textAnchor={t.form === 'chip' && t.icon ? 'start' : 'middle'} dominantBaseline="central" x={t.form === 'chip' && t.icon ? -w / 2 + 54 : 0} y={below ? h / 2 + 17 : t.form === 'tile' && t.icon ? h / 2 - 20 : 1}>{t.label}</text>}
        {t.badge && (
          <g className="badge" style={{ transform: `translate(${w / 2 - (t.form === 'figure' ? 8 : 6)}px, ${-h / 2 + 6}px)` }}>
            <rect x={-Math.max(30, wide(t.badge, 15) + 16) / 2} y={-15} width={Math.max(30, wide(t.badge, 15) + 16)} height={30} rx={15} />
            <text textAnchor="middle" dominantBaseline="central" y={1}>{t.badge}</text>
          </g>
        )}
        {t.tag && (
          <g className="flagtag">
            <rect x={-tagW / 2} y={-h / 2 - 36} width={tagW} height={28} rx={14} />
            <text textAnchor="middle" dominantBaseline="central" y={-h / 2 - 21.5}>{t.tag}</text>
          </g>
        )}
      </g>
    </g>
  )
}

/** A standing person. Height goes into the body and legs, so the head keeps its shape. */
function Figure({ h, you }: { h: number; you: boolean }) {
  const top = -h / 2
  const neck = top + 40
  const hip = neck + (h - 40) * 0.56
  return (
    <g className="figure-art">
      <path className="legs" d={`M-9 ${hip - 4}V${h / 2}M9 ${hip - 4}V${h / 2}`} />
      <path className={you ? 'shirt is-you' : 'shirt'} d={`M-25 ${hip}V${neck + 20}a25 18 0 0 1 50 0V${hip}z`} />
      <circle className="face" cx={0} cy={top + 21} r={19} />
      {you && <path className="eyes" d={`M-6 ${top + 26}v.1M6 ${top + 26}v.1`} />}
      <path className="hair" d={`M-19 ${top + 20}a19 19 0 0 1 38 0c-11 0-17-4-20-9-3 5-9 9-18 9z`} />
    </g>
  )
}

function Prop({ name, x, y, w, h }: { name: string; x: number; y: number; w: number; h: number }) {
  const art = PROPS[name]
  if (!art) return <text className="emoji" x={x + w / 2} y={y + h / 2} textAnchor="middle" dominantBaseline="central" fontSize={Math.min(w, h) * 0.8}>{name}</text>
  // The markup comes from props.mjs, never from a use case file.
  return <svg className="prop" x={x} y={y} width={w} height={h} viewBox="0 0 48 48" preserveAspectRatio="none" dangerouslySetInnerHTML={{ __html: art }} />
}
