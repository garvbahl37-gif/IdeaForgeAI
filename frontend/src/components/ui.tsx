import clsx from 'clsx'
import type { ReactNode } from 'react'

export function Spinner({ className }: { className?: string }) {
  return (
    <svg className={clsx('animate-spin', className)} width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <circle cx="8" cy="8" r="6.5" fill="none" stroke="currentColor" strokeOpacity="0.25" strokeWidth="2" />
      <path d="M8 1.5a6.5 6.5 0 0 1 6.5 6.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

export function ErrorNote({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      role="alert"
      className={clsx('rounded-[var(--radius-control)] border-l-4 border-danger bg-sheet px-4 py-3 text-sm text-ink', className)}
    >
      {children}
    </div>
  )
}

/** A thin horizontal meter used for sub-scores and fit values. */
export function Meter({ value, color = 'var(--color-ink)', className, max = 100 }: { value: number; color?: string; className?: string; max?: number }) {
  return (
    <div className={clsx('h-1.5 w-full overflow-hidden rounded-full bg-plate', className)} role="presentation">
      <div className="h-full rounded-full" style={{ width: `${Math.max(2, (value / max) * 100)}%`, background: color }} />
    </div>
  )
}

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  name,
}: {
  value: T
  onChange: (v: T) => void
  options: { value: T; label: string; hint?: string }[]
  name: string
}) {
  return (
    <div role="radiogroup" aria-label={name} className="grid grid-cols-3 gap-1 rounded-[var(--radius-control)] bg-plate p-1">
      {options.map((o) => {
        const on = o.value === value
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.value)}
            className={clsx(
              'rounded-[4px] px-3 py-2 text-left transition-colors',
              on ? 'bg-sheet shadow-[0_1px_2px_rgba(28,35,45,0.12)]' : 'text-ink-2 hover:text-ink',
            )}
          >
            <span className="block text-sm font-semibold">{o.label}</span>
            {o.hint && <span className="block text-xs text-ink-3">{o.hint}</span>}
          </button>
        )
      })}
    </div>
  )
}
