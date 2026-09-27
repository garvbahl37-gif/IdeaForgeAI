import clsx from 'clsx'
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { IdeaMap, MapLegend, type MapMarker } from '../components/IdeaMap'
import { ErrorNote, Meter, Spinner } from '../components/ui'
import { api } from '../lib/api'
import { useAuth } from '../lib/auth'
import { BAND_COLOR, BAND_INK, BAND_LABEL, CATEGORY_LABEL, DOMAIN_LABEL, relativeDate } from '../lib/format'
import { useCorpusMap, useDocumentTitle } from '../lib/hooks'
import type { IdeaSummary } from '../lib/types'

type Sort = 'newest' | 'score'

export default function Dashboard() {
  useDocumentTitle('Your evaluations')
  const { user } = useAuth()
  const navigate = useNavigate()
  const { points } = useCorpusMap()
  const [ideas, setIdeas] = useState<IdeaSummary[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [sort, setSort] = useState<Sort>('newest')
  const [hovered, setHovered] = useState<string | null>(null)

  useEffect(() => {
    api.ideas().then((r) => setIdeas(r.ideas), (e: Error) => setError(e.message))
  }, [])

  const sorted = useMemo(() => {
    if (!ideas) return []
    return sort === 'score' ? [...ideas].sort((a, b) => b.innovation_score - a.innovation_score) : ideas
  }, [ideas, sort])

  const markers: MapMarker[] = useMemo(
    () =>
      (ideas ?? [])
        .filter((i) => i.query_point)
        .map((i) => ({
          id: i.id,
          title: i.title,
          x: i.query_point!.x,
          y: i.query_point!.y,
          color: hovered && hovered !== i.id ? 'var(--color-ink-3)' : BAND_COLOR[i.band],
        })),
    [ideas, hovered],
  )

  const firstName = user?.name.split(' ')[0]

  return (
    <main className="mx-auto max-w-[84rem] px-4 pt-10 pb-20 sm:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[3rem] font-extrabold sm:text-[3.6rem]">Your evaluations</h1>
          {ideas && ideas.length > 0 && (
            <p className="mt-1 text-ink-2">
              {ideas.length} {ideas.length === 1 ? 'idea' : 'ideas'} evaluated, {firstName}.
            </p>
          )}
        </div>
        {ideas && ideas.length > 1 && (
          <div className="flex items-center gap-1 text-sm" role="group" aria-label="Sort evaluations">
            {(['newest', 'score'] as Sort[]).map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={sort === s}
                onClick={() => setSort(s)}
                className={clsx('rounded px-3 py-1.5', sort === s ? 'bg-sheet font-semibold ring-1 ring-rule' : 'text-ink-2 hover:text-ink')}
              >
                {s === 'newest' ? 'Newest first' : 'Highest score'}
              </button>
            ))}
          </div>
        )}
      </div>

      {error && <ErrorNote className="mt-8">{error}</ErrorNote>}
      {!ideas && !error && (
        <div className="mt-16 flex items-center gap-3 text-ink-3">
          <Spinner /> Loading your evaluations
        </div>
      )}

      {ideas && ideas.length === 0 && <EmptyState points={points} />}

      {ideas && ideas.length > 0 && (
        <div className="mt-8 grid gap-10 lg:grid-cols-12">
          <ol className="min-w-0 divide-y divide-rule border-y border-rule lg:col-span-7">
            {sorted.map((idea) => (
              <li key={idea.id} onMouseEnter={() => setHovered(idea.id)} onMouseLeave={() => setHovered(null)}>
                <Link to={`/app/ideas/${idea.id}`} className="group grid grid-cols-[4px_1fr_auto] gap-x-5 py-5 hover:bg-sheet/60">
                  <span className="rounded-full" style={{ background: BAND_COLOR[idea.band] }} aria-hidden="true" />
                  <div className="min-w-0">
                    <div className="truncate text-lg font-bold group-hover:underline">{idea.title}</div>
                    <div className="text-sm text-ink-3">
                      {CATEGORY_LABEL[idea.category]}
                      {idea.domain ? `, ${DOMAIN_LABEL[idea.domain] ?? idea.domain}` : ''}, {relativeDate(idea.created_at)}
                    </div>
                    <dl className="mt-3 grid max-w-md grid-cols-3 gap-4 text-xs text-ink-3">
                      {(
                        [
                          ['Originality', idea.originality],
                          ['Feasibility', idea.feasibility],
                          ['Demand', idea.market_demand],
                        ] as const
                      ).map(([label, v]) => (
                        <div key={label}>
                          <dt className="flex justify-between">
                            {label} <span className="tnum font-semibold text-ink">{Math.round(v)}</span>
                          </dt>
                          <dd>
                            <Meter value={v} className="mt-1" color="var(--color-ink-2)" />
                          </dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                  <div className="pr-2 text-right">
                    <div className="tnum font-display text-5xl leading-none font-extrabold">{Math.round(idea.innovation_score)}</div>
                    <div className="mt-1 text-xs font-semibold" style={{ color: BAND_INK[idea.band] }}>
                      {BAND_LABEL[idea.band]}
                    </div>
                  </div>
                </Link>
              </li>
            ))}
          </ol>
          <aside className="min-w-0 lg:col-span-5">
            <div className="lg:sticky lg:top-24">
              <h2 className="font-sans text-sm font-semibold text-ink-2">Your ideas among existing work</h2>
              <IdeaMap
                points={points}
                markers={markers}
                onMarkerClick={(id) => navigate(`/app/ideas/${id}`)}
                aspect={0.85}
                className="mt-2"
                ariaLabel="Your evaluated ideas placed on the map of existing innovations"
              />
              <MapLegend className="mt-2" />
            </div>
          </aside>
        </div>
      )}
    </main>
  )
}

function EmptyState({ points }: { points: ReturnType<typeof useCorpusMap>['points'] }) {
  return (
    <div className="mt-10 grid items-center gap-10 lg:grid-cols-2">
      <div>
        <h2 className="text-[2.4rem] font-extrabold">No evaluations yet.</h2>
        <p className="mt-3 max-w-md text-lg text-ink-2">
          Describe an idea and see how it compares with {points?.length ?? 214} existing patents, papers, startups and
          open-source projects. It takes about a minute.
        </p>
        <Link to="/app/new" className="btn btn-primary mt-8">
          Start your first evaluation
        </Link>
      </div>
      <IdeaMap points={points} aspect={0.7} className="opacity-70" />
    </div>
  )
}
