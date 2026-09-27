import clsx from 'clsx'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { DOMAIN_LABEL, SOURCE_LABEL } from '../lib/format'
import { usePrefersReducedMotion } from '../lib/hooks'
import type { CorpusPoint, Neighbor, Point } from '../lib/types'
import { glyphPath } from './Glyph'

export interface MapMarker extends Point {
  id: string
  title: string
  color: string
}

interface Props {
  points: CorpusPoint[] | null
  query?: Point | null
  queryColor?: string
  neighbors?: Neighbor[]
  /** Extra markers, e.g. the user's own evaluated ideas. */
  markers?: MapMarker[]
  onMarkerClick?: (id: string) => void
  labels?: number
  aspect?: number
  /** Zoom the view onto the query and its neighbours. */
  focus?: boolean
  className?: string
  ariaLabel?: string
}

const W = 1000

/**
 * Every existing innovation in the corpus, placed by meaning (t-SNE of the
 * embeddings). Shape = source type. The query lands among its neighbours.
 */
export function IdeaMap({
  points,
  query,
  queryColor = 'var(--color-peacock)',
  neighbors = [],
  markers = [],
  onMarkerClick,
  labels = 3,
  aspect = 0.72,
  focus = false,
  className,
  ariaLabel = 'Map of existing patents, papers, startups and repositories, arranged by similarity',
}: Props) {
  const H = W * aspect
  const reduced = usePrefersReducedMotion()
  const view = useMemo(() => {
    if (!focus || !query || neighbors.length === 0) return { x: 0, y: 0, w: W, h: H }
    const xs = [query.x, ...neighbors.map((n) => n.x)].map((v) => v * W)
    const ys = [query.y, ...neighbors.map((n) => n.y)].map((v) => v * H)
    let w = Math.max(...xs) - Math.min(...xs) + 260
    let h = Math.max(...ys) - Math.min(...ys) + 200
    if (w / h > W / H) h = w * (H / W)
    else w = h * (W / H)
    w = Math.min(W, Math.max(w, W * 0.45))
    h = w * (H / W)
    const cx = (Math.max(...xs) + Math.min(...xs)) / 2 + w * 0.08
    const cy = (Math.max(...ys) + Math.min(...ys)) / 2
    return {
      x: Math.min(W - w, Math.max(0, cx - w / 2)),
      y: Math.min(H - h, Math.max(0, cy - h / 2)),
      w,
      h,
    }
  }, [focus, query, neighbors, H])
  const zoom = view.w / W
  // SVG text scales with the map; size labels from the rendered width so they
  // stay readable whether the map is 400px or 900px wide.
  const box = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(1.4)
  useEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setScale(1000 / Math.max(e.contentRect.width, 1)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const labelPx = Math.min(34, Math.max(18, 13.5 * scale)) * zoom
  const domainPx = Math.min(46, Math.max(26, 17 * scale)) * zoom
  const [hover, setHover] = useState<{ title: string; sub: string; x: number; y: number } | null>(null)
  const near = useMemo(() => new Map(neighbors.map((n, i) => [n.id, i])), [neighbors])
  const qx = query ? query.x * W : 0
  const qy = query ? query.y * H : 0

  const regions = useMemo(() => domainRegions(points ?? []), [points])

  // Keep labels inside the frame (flip left near the right edge) and stack
  // them so close neighbours don't overprint each other.
  const labelled = useMemo(() => {
    const placed: { n: Neighbor; x: number; y: number; ly: number; left: boolean }[] = []
    for (const n of [...neighbors.slice(0, labels)].sort((a, b) => a.y - b.y)) {
      const x = n.x * W
      const y = n.y * H
      const left = x > view.x + view.w * 0.62
      let ly = y + labelPx * 0.3
      for (const p of placed) {
        if (Math.abs(p.x - x) < 420 * zoom && Math.abs(p.ly - ly) < labelPx * 1.5) ly = p.ly + labelPx * 1.5
      }
      placed.push({ n, x, y, ly, left })
    }
    return placed
  }, [neighbors, labels, H, labelPx, view, zoom])

  return (
    <div ref={box} className={clsx('relative select-none', className)}>
      <svg viewBox={`${view.x} ${view.y} ${view.w} ${view.h}`} role="img" aria-label={ariaLabel} className={clsx('block h-auto w-full', focus ? 'overflow-hidden rounded-[var(--radius-panel)] bg-sheet/50 ring-1 ring-rule' : 'overflow-visible')}>
        {/* Neighbourhood rings: a visual radius around the query. */}
        {query && (
          <g aria-hidden="true">
            {[70, 150, 250].map((r0, i) => ({ r0, r: r0 * Math.max(zoom, 0.55), i })).map(({ r0, r, i }) => (
              <motion.circle
                key={`${r0}-${qx.toFixed(0)}-${qy.toFixed(0)}`}
                cx={qx}
                cy={qy}
                r={r}
                fill="none"
                stroke="var(--color-ink-3)"
                strokeOpacity={0.35 - i * 0.08}
                strokeDasharray="2 6"
                initial={reduced ? false : { r: r * 0.4, opacity: 0 }}
                animate={{ r, opacity: 1 }}
                transition={{ duration: 0.9, delay: 0.15 + i * 0.08, ease: [0.2, 0.7, 0.2, 1] }}
              />
            ))}
          </g>
        )}

        {/* Domain regions: where each field's work clusters. */}
        <g aria-hidden="true">
          {regions.map((r) => (
            <text
              key={r.domain}
              x={Math.min(view.x + view.w - r.label.length * domainPx * 0.22 - 8, Math.max(view.x + r.label.length * domainPx * 0.22 + 8, r.x * W))}
              y={r.y * H}
              textAnchor="middle"
              className="font-display font-semibold"
              fontSize={domainPx}
              fill="var(--color-ink-3)"
              fillOpacity={query ? 0.16 : 0.3}
              style={{ transition: 'fill-opacity 400ms' }}
            >
              {r.label}
            </text>
          ))}
        </g>

        {/* Corpus marks. */}
        <g>
          {points?.map((p) => {
            const isNear = near.has(p.id)
            const x = p.x * W
            const y = p.y * H
            return (
              <path
                key={p.id}
                d={glyphPath(p.source, x, y, (isNear ? 8.5 : 6) * Math.max(zoom, 0.55))}
                fill="var(--color-ink)"
                fillOpacity={isNear ? 1 : query ? 0.2 : 0.42}
                style={{ transition: 'fill-opacity 400ms' }}
                onMouseEnter={() => setHover({ title: p.title, sub: `${SOURCE_LABEL[p.source]}, ${p.year}`, x, y })}
                onMouseLeave={() => setHover(null)}
              />
            )
          })}
        </g>

        {/* Links from the query to its nearest neighbours. */}
        {query && (
          <g aria-hidden="true">
            {neighbors.map((n, i) => (
              <motion.line
                key={`${n.id}-${qx.toFixed(0)}`}
                x1={qx}
                y1={qy}
                x2={n.x * W}
                y2={n.y * H}
                stroke="var(--color-ink)"
                strokeWidth={(i < 3 ? 1.4 : 0.8) * Math.max(zoom, 0.55)}
                strokeOpacity={i < 3 ? 0.7 : 0.35}
                initial={reduced ? false : { pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.6, delay: 0.35 + i * 0.05, ease: 'easeOut' }}
              />
            ))}
          </g>
        )}

        {/* The user's own ideas. */}
        {markers.map((m) => (
          <g
            key={m.id}
            className={onMarkerClick ? 'cursor-pointer' : undefined}
            onClick={() => onMarkerClick?.(m.id)}
            onMouseEnter={() => setHover({ title: m.title, sub: 'Your idea', x: m.x * W, y: m.y * H })}
            onMouseLeave={() => setHover(null)}
          >
            <circle cx={m.x * W} cy={m.y * H} r={labelPx * 0.5} fill={m.color} stroke="var(--color-sheet)" strokeWidth={labelPx * 0.16} />
            <text
              x={m.x * W + labelPx * 0.8}
              y={m.y * H + labelPx * 0.35}
              fontSize={labelPx * 0.9}
              className="fill-ink font-sans font-semibold"
              paintOrder="stroke"
              stroke="var(--color-mill)"
              strokeWidth={labelPx * 0.3}
              strokeLinejoin="round"
            >
              {m.title.length > 22 ? `${m.title.slice(0, 20)}…` : m.title}
            </text>
          </g>
        ))}

        {/* The query point: lands, then settles. */}
        <AnimatePresence>
          {query && (
            <motion.g
              key="query"
              initial={reduced ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              <motion.circle
                initial={false}
                animate={{ cx: qx, cy: qy }}
                transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 110, damping: 18 }}
                r={30 * Math.max(zoom, 0.55)}
                fill={queryColor}
                fillOpacity={0.18}
              />
              <motion.circle
                initial={false}
                animate={{ cx: qx, cy: qy }}
                transition={reduced ? { duration: 0 } : { type: 'spring', stiffness: 110, damping: 18 }}
                r={13 * Math.max(zoom, 0.55)}
                fill={queryColor}
                stroke="var(--color-sheet)"
                strokeWidth={3.5 * Math.max(zoom, 0.55)}
              />
            </motion.g>
          )}
        </AnimatePresence>

        {/* Labels for the closest matches. */}
        {query &&
          labelled.map(({ n, x, y, ly, left }, i) => (
            <motion.g
              key={`label-${n.id}`}
              initial={reduced ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.7 + i * 0.1 }}
              aria-hidden="true"
            >
              {Math.abs(ly - y - labelPx * 0.3) > 4 && (
                <line x1={x} y1={y} x2={left ? x - 20 * zoom : x + 20 * zoom} y2={ly - labelPx * 0.35} stroke="var(--color-ink)" strokeWidth={zoom} />
              )}
              <text
                x={left ? x - 22 * zoom : x + 22 * zoom}
                y={ly}
                textAnchor={left ? 'end' : 'start'}
                className="fill-ink font-sans font-semibold"
                fontSize={labelPx}
                paintOrder="stroke"
                stroke="var(--color-mill)"
                strokeWidth={labelPx * 0.32}
                strokeLinejoin="round"
              >
                {n.title.length > 34 ? `${n.title.slice(0, 32)}…` : n.title}
              </text>
            </motion.g>
          ))}
      </svg>

      {hover && (
        <div
          className="pointer-events-none absolute z-10 max-w-64 -translate-x-1/2 -translate-y-full rounded-[var(--radius-control)] bg-ink px-3 py-2 text-sm text-sheet shadow-lg"
          style={{ left: `${((hover.x - view.x) / view.w) * 100}%`, top: `calc(${((hover.y - view.y) / view.h) * 100}% - 12px)` }}
        >
          <div className="leading-snug font-semibold">{hover.title}</div>
          <div className="text-xs text-plate">{hover.sub}</div>
        </div>
      )}
    </div>
  )
}

export function MapLegend({ className, counts }: { className?: string; counts?: Record<string, number> }) {
  const items = (['patent', 'paper', 'startup', 'repo'] as const).map((s) => ({ s, label: SOURCE_LABEL[s] }))
  return (
    <ul className={clsx('flex flex-wrap gap-x-5 gap-y-1 text-sm text-ink-2', className)}>
      {items.map(({ s, label }) => (
        <li key={s} className="flex items-center gap-2">
          <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
            <path d={glyphPath(s, 6, 6, 4.4)} fill="var(--color-ink)" />
          </svg>
          {label}
          {counts && <span className="tnum text-ink-3">{counts[s] ?? 0}</span>}
        </li>
      ))}
    </ul>
  )
}

/** Label a domain where its points cluster tightly enough for the label to mean something. */
function domainRegions(points: CorpusPoint[]) {
  const by = new Map<string, CorpusPoint[]>()
  for (const p of points) {
    if (!p.domain) continue
    by.set(p.domain, [...(by.get(p.domain) ?? []), p])
  }
  const median = (v: number[]) => {
    const s = [...v].sort((a, b) => a - b)
    return s[Math.floor(s.length / 2)]
  }
  const candidates = [...by.entries()]
    .filter(([, ps]) => ps.length >= 5)
    .map(([domain, ps]) => {
      const x = median(ps.map((p) => p.x))
      const y = median(ps.map((p) => p.y))
      const close = ps.filter((p) => Math.hypot(p.x - x, p.y - y) < 0.12).length / ps.length
      return { domain, label: DOMAIN_LABEL[domain] ?? domain, x, y: y - 0.035, close, n: ps.length }
    })
    .filter((c) => c.close >= 0.5)
    .sort((a, b) => b.close * b.n - a.close * a.n)
  const placed: typeof candidates = []
  for (const c of candidates) {
    if (placed.every((p) => Math.abs(p.x - c.x) > 0.16 || Math.abs(p.y - c.y) > 0.06)) placed.push(c)
  }
  return placed
}
