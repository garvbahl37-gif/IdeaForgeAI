import clsx from 'clsx'
import { AnimatePresence, motion } from 'motion/react'
import { useState } from 'react'
import { BAND_COLOR, BAND_INK, BAND_LABEL, SCORE_LABEL, SCORE_QUESTION, SOURCE_LABEL, pct } from '../lib/format'
import type { CanvasKey, Evaluation, Insights, Neighbor, ScoreKey } from '../lib/types'
import { Glyph } from './Glyph'
import { ShapChart } from './ShapChart'
import { TemperScale } from './TemperScale'
import { Meter } from './ui'

export function ScoreHero({ evaluation, compact = false }: { evaluation: Evaluation; compact?: boolean }) {
  const { innovation_score: score, band, insights } = evaluation
  return (
    <div className={clsx('grid gap-x-10 gap-y-6', compact ? 'md:grid-cols-[auto_1fr]' : 'lg:grid-cols-[auto_1fr]')}>
      <div className="min-w-[13rem]">
        <div className="mb-3 text-sm font-semibold text-ink-2">Innovation Score</div>
        <div className="flex items-end gap-3">
          <span
            className={clsx('tnum font-display leading-[0.8] font-extrabold', compact ? 'text-[6.5rem]' : 'text-[8rem] sm:text-[10rem]')}
          >
            {Math.round(score)}
          </span>
          <span className="mb-2 font-display text-2xl leading-none font-semibold text-ink-3">/100</span>
        </div>
        <div className="mt-3 text-lg font-semibold" style={{ color: BAND_INK[band] }}>
          {BAND_LABEL[band]}
        </div>
      </div>
      <div className="flex flex-col justify-end gap-5">
        <p className={clsx('font-display leading-[1.08] font-bold', compact ? 'text-[1.9rem]' : 'text-[2.1rem] sm:text-[2.6rem]')}>
          {insights.headline}
        </p>
        {!compact && <p className="max-w-[68ch] text-[1.05rem] text-ink-2">{insights.summary}</p>}
        <TemperScale value={score} className="max-w-xl" />
      </div>
    </div>
  )
}

const ORDER: ScoreKey[] = ['originality', 'feasibility', 'market_demand']

export function SubScores({ evaluation, explain = true, defaultOpen }: { evaluation: Evaluation; explain?: boolean; defaultOpen?: ScoreKey }) {
  const [open, setOpen] = useState<ScoreKey | null>(defaultOpen ?? null)
  const weights = evaluation.model_info.weights
  return (
    <div className="divide-y divide-rule border-y border-rule">
      {ORDER.map((key) => {
        const s = evaluation.scores[key]
        const isOpen = open === key
        return (
          <div key={key}>
            <div className="grid grid-cols-[1fr_auto] items-center gap-x-6 gap-y-2 py-5 sm:grid-cols-[minmax(0,17rem)_1fr_auto]">
              <div>
                <h3 className="font-sans text-lg font-bold">{SCORE_LABEL[key]}</h3>
                <p className="text-sm text-ink-3">{SCORE_QUESTION[key]}</p>
              </div>
              <div className="order-3 col-span-2 flex items-center gap-4 sm:order-none sm:col-span-1">
                <Meter value={s.value} color={BAND_COLOR[s.band]} className="h-2.5" />
                {explain && (
                  <button
                    type="button"
                    onClick={() => setOpen(isOpen ? null : key)}
                    aria-expanded={isOpen}
                    className="no-print shrink-0 rounded px-2 py-1 text-sm font-semibold text-peacock hover:underline"
                  >
                    {isOpen ? 'Hide reasons' : 'Show reasons'}
                  </button>
                )}
              </div>
              <div className="text-right">
                <span className="tnum font-display text-5xl leading-none font-extrabold">{Math.round(s.value)}</span>
                <div className="text-xs font-semibold" style={{ color: BAND_INK[s.band] }}>
                  {BAND_LABEL[s.band]}, {Math.round(weights[key] * 100)}% of total
                </div>
              </div>
            </div>
            <AnimatePresence initial={false}>
              {isOpen && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.25, ease: 'easeOut' }}
                  className="overflow-hidden"
                >
                  <div className="pb-6 sm:pl-[18.5rem]">
                    <ShapChart score={s} />
                    <p className="mt-3 text-xs text-ink-3">
                      {s.model}. Bars are SHAP values: how many points each factor added or removed.
                    </p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )
      })}
    </div>
  )
}

export function SimilarList({ neighbors, limit }: { neighbors: Neighbor[]; limit?: number }) {
  return (
    <ol className="divide-y divide-rule">
      {neighbors.slice(0, limit).map((n) => (
        <li key={n.id} className="grid grid-cols-[1fr_auto] gap-x-6 gap-y-1 py-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-ink-3">
              <Glyph source={n.source} size={11} className="text-ink" />
              <span>
                {SOURCE_LABEL[n.source]}, {n.org}, {n.year}
              </span>
            </div>
            <div className="mt-0.5 font-semibold">
              {n.url ? (
                <a href={n.url} target="_blank" rel="noreferrer" className="hover:underline">
                  {n.title}
                </a>
              ) : (
                n.title
              )}
            </div>
            <p className="mt-1 max-w-[70ch] text-sm text-ink-2">{n.summary}</p>
          </div>
          <div className="w-24 pt-5 text-right">
            <div className="tnum text-lg font-bold">{pct(n.similarity)}</div>
            <Meter value={n.similarity} max={1} className="mt-1" />
            <div className="mt-1 text-xs text-ink-3">similar</div>
          </div>
        </li>
      ))}
    </ol>
  )
}

const CANVAS: { key: CanvasKey; label: string; area: string }[] = [
  { key: 'key_partners', label: 'Key partners', area: 'kp' },
  { key: 'key_activities', label: 'Key activities', area: 'ka' },
  { key: 'key_resources', label: 'Key resources', area: 'kr' },
  { key: 'value_propositions', label: 'Value propositions', area: 'vp' },
  { key: 'customer_relationships', label: 'Customer relationships', area: 'cr' },
  { key: 'channels', label: 'Channels', area: 'ch' },
  { key: 'customer_segments', label: 'Customer segments', area: 'cs' },
  { key: 'cost_structure', label: 'Cost structure', area: 'co' },
  { key: 'revenue_streams', label: 'Revenue streams', area: 're' },
]

/** The Business Model Canvas in its standard nine-block arrangement. */
export function BusinessModelCanvas({ canvas }: { canvas: Insights['business_model_canvas'] }) {
  return (
    <div
      className="grid gap-px overflow-hidden rounded-[var(--radius-panel)] bg-rule ring-1 ring-rule
        [grid-template-areas:'kp''ka''kr''vp''cr''ch''cs''co''re']
        md:grid-cols-10 md:[grid-template-areas:'kp_kp_ka_ka_vp_vp_cr_cr_cs_cs''kp_kp_kr_kr_vp_vp_ch_ch_cs_cs''co_co_co_co_co_re_re_re_re_re']"
    >
      {CANVAS.map((c) => (
        <section key={c.key} style={{ gridArea: c.area }} className={clsx('bg-sheet p-4', c.key === 'value_propositions' && 'bg-[#eef1f4]')}>
          <h4 className="mb-2 font-sans text-sm font-bold">{c.label}</h4>
          <ul className="space-y-1.5 text-sm text-ink-2">
            {canvas[c.key].map((item) => (
              <li key={item} className="leading-snug">
                {item}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
