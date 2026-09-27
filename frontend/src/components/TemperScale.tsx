import clsx from 'clsx'
import { motion } from 'motion/react'
import { usePrefersReducedMotion } from '../lib/hooks'

const STOPS = [
  { at: 0, label: 'Low', color: 'var(--color-straw)' },
  { at: 40, label: 'Moderate', color: 'var(--color-bronze)' },
  { at: 60, label: 'Strong', color: 'var(--color-violet)' },
  { at: 80, label: 'Exceptional', color: 'var(--color-peacock)' },
]

/**
 * The score scale, drawn as temper bands: steel turns straw, bronze, purple
 * and blue as it is heated. The marker shows where this score sits.
 */
export function TemperScale({ value, className, showLabels = true }: { value: number; className?: string; showLabels?: boolean }) {
  const reduced = usePrefersReducedMotion()
  return (
    <div className={clsx('w-full', className)}>
      <div className="relative">
        <div className="flex h-3 overflow-hidden rounded-[3px]">
          {STOPS.map((s, i) => {
            const next = STOPS[i + 1]?.at ?? 100
            return <div key={s.label} style={{ width: `${next - s.at}%`, background: s.color }} />
          })}
        </div>
        <motion.div
          className="absolute -top-1.5 h-6 w-[3px] -translate-x-1/2 rounded-full bg-ink ring-2 ring-sheet"
          initial={reduced ? false : { left: '0%' }}
          animate={{ left: `${Math.min(99.5, Math.max(0.5, value))}%` }}
          transition={{ duration: 1.1, ease: [0.2, 0.7, 0.2, 1], delay: 0.2 }}
          role="presentation"
        />
      </div>
      {showLabels && (
        <div className="relative mt-2 h-5 text-xs text-ink-3">
          {STOPS.map((s) => (
            <span key={s.label} className="absolute" style={{ left: `${s.at}%` }}>
              {s.label}
            </span>
          ))}
        </div>
      )}
    </div>
  )
}
