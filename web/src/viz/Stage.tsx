import { useId, type CSSProperties } from 'react'
import type { Reel, Shape } from './layout'

/** Draws one scene. Elements are keyed, so CSS moves them between frames. */
export function Stage({ reel, at, label, pad = 36, maxScale = 1.35, frameless }: { reel: Reel; at: number; label?: string; pad?: number; maxScale?: number; frameless?: { w: number; h: number } }) {
  const uid = useId().replace(/[^a-z0-9]/gi, '')
  const scene = reel.scenes[Math.min(at, reel.scenes.length - 1)]
  if (!scene) return null
  const w = reel.w + pad * 2
  const h = reel.h + pad * 2
  // Posters zoom in on wide drawings and pan to whatever is happening.
  let camera: string | undefined
  if (frameless) {
    const fit = frameless.w / w
    const k = Math.min(frameless.h / reel.h, fit < 0.62 ? 0.74 : fit, 1.2)
    const busy = scene.shapes.filter((s) => s.marks.some((m) => m !== 'dim' && m !== 'done'))
    const bright = scene.shapes.some((s) => s.marks.includes('dim')) ? scene.shapes.filter((s) => !s.marks.includes('dim')) : []
    const focus = busy.length ? busy : bright.length ? bright : scene.shapes.filter((s) => s.marks.includes('done')).slice(-1)
    const fx = focus.length ? focus.reduce((n, s) => n + s.x, 0) / focus.length : 0
    const tx = reel.w * k <= frameless.w ? (frameless.w - reel.w * k) / 2 : Math.max(frameless.w - reel.w * k - 20, Math.min(20, frameless.w / 2 - fx * k))
    camera = `translate(${tx}px, ${(frameless.h - reel.h * k) / 2}px) scale(${k})`
  }
  return (
    <svg
      className="stage-svg"
      viewBox={frameless ? `0 0 ${frameless.w} ${frameless.h}` : `${-pad} ${-pad} ${w} ${h}`}
      style={frameless ? undefined : { maxWidth: w * maxScale, maxHeight: h * maxScale }}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <defs>
        <marker id={`a${uid}`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
          <path d="M0 0 10 5 0 10z" className="arrowhead" />
        </marker>
      </defs>
      <g className="camera" style={{ transform: camera }}>
        {scene.tracks.map((t) => (
          <rect key={t.id} className={`track ${t.mark ? `is-${t.mark}` : ''}`} x={t.x} y={t.y} width={t.w} height={t.h} rx={12} />
        ))}
        {scene.lines.map((l) => (
          <path key={l.id} className={`link ${l.faint ? 'faint' : ''}`} d={l.d} style={{ d: `path("${l.d}")` } as CSSProperties} markerEnd={l.arrow ? `url(#a${uid})` : undefined} />
        ))}
        {scene.shapes.map((s) => (
          <Piece key={s.id} s={s} />
        ))}
        {scene.labels.map((l) => (
          <g key={l.id} className={`label ${l.kind}`} style={{ transform: `translate(${l.x}px, ${l.y}px)` }}>
            {l.kind === 'tag' && <rect x={-l.w / 2} y={-13} width={l.w} height={26} rx={13} />}
            <text textAnchor={l.anchor ?? 'middle'} dominantBaseline="central">
              {l.text}
            </text>
          </g>
        ))}
      </g>
    </svg>
  )
}

function Piece({ s }: { s: Shape }) {
  return (
    <g className={`piece ${s.form} ${s.marks.map((m) => `is-${m}`).join(' ')}`} style={{ transform: `translate(${s.x}px, ${s.y}px)` }}>
      <g className="lift">
        <rect x={-s.w / 2} y={-s.h / 2} width={s.w} height={s.h} rx={s.form === 'round' ? 29 : 11} />
        <text textAnchor="middle" dominantBaseline="central" y={s.form === 'bar' ? s.h / 2 - 20 : 1}>
          {s.text}
        </text>
      </g>
      {s.sub && (
        <text className="addr" textAnchor="middle" y={s.h / 2 + 18}>
          {s.sub}
        </text>
      )}
    </g>
  )
}
