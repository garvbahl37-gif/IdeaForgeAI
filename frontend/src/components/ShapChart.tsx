import type { SubScore } from '../lib/types'

function formatValue(feature: string, v: number) {
  if (feature === 'neighbourhood_density') return `${Math.round(v)} close`
  if (feature.startsWith('cat_')) return v ? 'yes' : 'no'
  if (feature === 'max_similarity' || feature === 'mean_top5_similarity') return `${Math.round(Math.min(v / 1.3, 0.99) * 100)}% match`
  return `${Math.round(v * 100)}%`
}

/**
 * A SHAP waterfall read left to right: the model's average score, each
 * feature pushing it up or down, and the final score.
 */
export function ShapChart({ score }: { score: SubScore }) {
  const items = score.contributions.filter((c) => Math.abs(c.impact) >= 0.05)
  const other = score.value - score.base - items.reduce((s, c) => s + c.impact, 0)
  const rows = [...items]
  if (Math.abs(other) >= 0.3) rows.push({ feature: '_other', label: 'All other factors', value: 0, impact: other })
  const max = Math.max(...rows.map((r) => Math.abs(r.impact)), 1)

  return (
    <div>
      <div className="mb-3 flex items-baseline justify-between text-sm text-ink-2">
        <span>
          Starts from the model average of <strong className="tnum text-ink">{score.base.toFixed(0)}</strong>
        </span>
        <span>
          Ends at <strong className="tnum text-ink">{score.value.toFixed(0)}</strong>
        </span>
      </div>
      <ul className="space-y-1.5">
        {rows.map((c) => {
          const width = (Math.abs(c.impact) / max) * 50
          const positive = c.impact >= 0
          return (
            <li key={c.feature} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] items-center gap-3 text-sm sm:grid-cols-[minmax(0,15rem)_minmax(0,1fr)]">
              <div className="min-w-0">
                <div className="truncate text-ink">{c.label}</div>
                {c.feature !== '_other' && <div className="text-xs text-ink-3">{formatValue(c.feature, c.value)}</div>}
              </div>
              <div className="relative h-6">
                <div className="absolute inset-y-0 left-1/2 w-px bg-rule" />
                <div
                  className="absolute top-1 bottom-1 rounded-[2px]"
                  style={{
                    background: positive ? 'var(--color-positive)' : 'var(--color-negative)',
                    left: positive ? '50%' : `${50 - width}%`,
                    width: `${width}%`,
                  }}
                />
                <span
                  className="tnum absolute top-0.5 text-xs font-semibold"
                  style={
                    width > 36
                      ? positive
                        ? { right: `calc(${50 - width}% + 6px)`, color: 'var(--color-sheet)' }
                        : { left: `calc(${50 - width}% + 6px)`, color: 'var(--color-sheet)' }
                      : positive
                        ? { left: `calc(${50 + width}% + 6px)`, color: 'var(--color-positive)' }
                        : { right: `calc(${50 + width}% + 6px)`, color: 'var(--color-bronze-ink)' }
                  }
                >
                  {positive ? '+' : '−'}
                  {Math.abs(c.impact).toFixed(1)}
                </span>
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
