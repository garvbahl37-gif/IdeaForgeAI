import clsx from 'clsx'
import { useEffect, useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { IdeaMap, MapLegend } from '../components/IdeaMap'
import { BusinessModelCanvas, ScoreHero, SimilarList, SubScores } from '../components/report'
import { ErrorNote, Meter, Spinner } from '../components/ui'
import { api } from '../lib/api'
import { BAND_COLOR, CATEGORY_LABEL, DOMAIN_LABEL, SOURCE_PLURAL, formatDate, pct } from '../lib/format'
import { useCorpusMap, useDocumentTitle } from '../lib/hooks'
import type { IdeaRecord, Source } from '../lib/types'

const SECTIONS = [
  ['score', 'Scores'],
  ['landscape', 'Similar work'],
  ['strengths', 'Strengths and risks'],
  ['gaps', 'Missing features'],
  ['users', 'Target users'],
  ['build', 'Build plan'],
  ['revenue', 'Revenue models'],
  ['canvas', 'Business model'],
  ['next', 'Next steps'],
] as const
const SECTION_IDS = SECTIONS.map(([s]) => s)

export default function Report() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const { points } = useCorpusMap()
  const [idea, setIdea] = useState<IdeaRecord | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const active = useScrollSpy(SECTION_IDS, Boolean(idea))
  useDocumentTitle(idea?.title ?? 'Evaluation')

  useEffect(() => {
    api.idea(id).then(setIdea, (e: Error) => setError(e.message))
  }, [id])

  if (error) {
    return (
      <main className="mx-auto max-w-3xl px-4 py-16 sm:px-8">
        <ErrorNote>{error}</ErrorNote>
        <Link to="/app" className="btn btn-quiet mt-6">
          Back to your evaluations
        </Link>
      </main>
    )
  }
  if (!idea || idea.id !== id) {
    return (
      <main className="mx-auto flex max-w-[84rem] items-center gap-3 px-4 py-16 text-ink-3 sm:px-8">
        <Spinner /> Loading the report
      </main>
    )
  }

  const ev = idea.evaluation
  const ins = ev.insights
  const breakdown = (Object.entries(ev.source_breakdown) as [Source, number][]).sort((a, b) => b[1] - a[1])

  async function remove() {
    setDeleting(true)
    try {
      await api.deleteIdea(idea!.id)
      navigate('/app', { replace: true })
    } catch (e) {
      setError((e as Error).message)
    }
  }

  return (
    <main className="mx-auto max-w-[84rem] px-4 pt-8 pb-24 sm:px-8">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <Link to="/app" className="rounded text-sm font-semibold text-ink-2 hover:text-ink">
          ← All evaluations
        </Link>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="btn btn-quiet h-10"
            onClick={() => navigate('/app/new', { state: { draft: idea.description } })}
          >
            Refine and re-evaluate
          </button>
          <button type="button" className="btn btn-quiet h-10" onClick={() => window.print()}>
            Save as PDF
          </button>
          {confirmDelete ? (
            <span className="flex items-center gap-2">
              <button type="button" className="btn h-10 bg-danger text-sheet hover:bg-[#8a2921]" onClick={remove} disabled={deleting}>
                {deleting && <Spinner />} Delete permanently
              </button>
              <button type="button" className="btn h-10 px-3 text-ink-2" onClick={() => setConfirmDelete(false)}>
                Keep it
              </button>
            </span>
          ) : (
            <button type="button" className="btn h-10 px-3 text-ink-2 hover:text-danger" onClick={() => setConfirmDelete(true)}>
              Delete
            </button>
          )}
        </div>
      </div>

      <div className="mt-8 grid gap-12 lg:grid-cols-[13rem_minmax(0,1fr)]">
        <nav aria-label="Report sections" className="no-print hidden lg:block">
          <ol className="sticky top-24 space-y-0.5 border-l border-rule">
            {SECTIONS.map(([sid, label]) => (
              <li key={sid}>
                <a
                  href={`#${sid}`}
                  className={clsx(
                    '-ml-px block border-l-2 py-1.5 pl-4 text-sm',
                    active === sid ? 'border-ink font-semibold text-ink' : 'border-transparent text-ink-3 hover:text-ink',
                  )}
                >
                  {label}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <article className="min-w-0">
          <header>
            <p className="text-sm text-ink-3">
              {CATEGORY_LABEL[idea.category]}
              {idea.domain ? `, ${DOMAIN_LABEL[idea.domain] ?? idea.domain}` : ''}, evaluated {formatDate(idea.created_at)}
            </p>
            <h1 className="mt-1 text-[3rem] font-extrabold sm:text-[4.2rem]">{idea.title}</h1>
            <p className="mt-3 max-w-[70ch] text-ink-2">{idea.description}</p>
          </header>

          <Section id="score" className="mt-12 border-t-0 pt-0">
            <div className="rounded-[var(--radius-panel)] bg-sheet p-6 ring-1 ring-rule sm:p-10">
              <ScoreHero evaluation={ev} />
            </div>
            <div className="mt-10">
              <SubScores evaluation={ev} />
            </div>
          </Section>

          <Section id="landscape" title="Where it lands among existing work">
            <p className="max-w-[68ch] text-ink-2">
              Of the 25 nearest existing innovations,{' '}
              {breakdown
                .filter(([, n]) => n > 0)
                .map(([s, n]) => `${n} ${n === 1 ? SOURCE_PLURAL[s].replace(/s$/, '') : SOURCE_PLURAL[s]}`)
                .join(', ')
                .replace(/, ([^,]*)$/, ' and $1')}
              .
            </p>
            <div className="mt-6 grid gap-8 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
              <div className="self-start xl:sticky xl:top-24">
                <IdeaMap
                  points={points}
                  query={ev.query_point}
                  queryColor={BAND_COLOR[ev.band]}
                  neighbors={ev.similar}
                  labels={4}
                  aspect={0.8}
                  focus
                  ariaLabel="Your idea placed among existing innovations, with lines to its closest matches"
                />
                <MapLegend className="mt-2" />
              </div>
              <SimilarList neighbors={ev.similar} limit={5} />
            </div>
            {ev.similar.length > 5 && (
              <details className="mt-4">
                <summary className="cursor-pointer text-sm font-semibold text-peacock">Show {ev.similar.length - 5} more matches</summary>
                <SimilarList neighbors={ev.similar.slice(5)} />
              </details>
            )}
          </Section>

          <Section id="strengths" title="Strengths and risks">
            <div className="grid gap-10 md:grid-cols-2">
              <PointList title="What works in its favour" items={ins.strengths} color="var(--color-positive)" />
              <PointList title="What could hold it back" items={ins.risks} color="var(--color-negative)" />
            </div>
          </Section>

          <Section id="gaps" title="Features similar products already offer">
            {ins.missing_features.length === 0 ? (
              <p className="text-ink-2">Your description already covers the main capabilities of its closest matches.</p>
            ) : (
              <>
                <p className="max-w-[68ch] text-ink-2">
                  These capabilities show up in your closest matches but not in your description. Add them, or decide
                  deliberately to leave them out.
                </p>
                <ul className="mt-6 divide-y divide-rule border-y border-rule">
                  {ins.missing_features.map((m) => (
                    <li key={m.feature} className="grid gap-1 py-4 sm:grid-cols-[16rem_1fr] sm:gap-6">
                      <span className="font-semibold">{m.feature}</span>
                      <span className="text-ink-2">{m.why}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </Section>

          <Section id="users" title="Who it’s for">
            <ul className="grid gap-px overflow-hidden rounded-[var(--radius-panel)] bg-rule ring-1 ring-rule md:grid-cols-3">
              {ins.target_users.map((u) => (
                <li key={u.segment} className={clsx('p-6', u.priority === 'primary' ? 'bg-sheet' : 'bg-mill')}>
                  <div className="text-xs font-semibold text-ink-3">{u.priority === 'primary' ? 'Start here' : 'Next'}</div>
                  <div className="mt-1 text-lg font-bold">{u.segment}</div>
                  <p className="mt-2 text-sm text-ink-2">{u.description}</p>
                </li>
              ))}
            </ul>
          </Section>

          <Section id="build" title="Build plan">
            <div className="grid gap-8 md:grid-cols-[16rem_1fr]">
              <dl className="space-y-5">
                <div>
                  <dt className="text-sm text-ink-3">Complexity</dt>
                  <dd className="font-display text-4xl font-extrabold capitalize">{ins.complexity.level}</dd>
                </div>
                <div>
                  <dt className="text-sm text-ink-3">Time to a first version</dt>
                  <dd className="tnum text-xl font-bold">
                    {ins.complexity.months_estimate[0]}–{ins.complexity.months_estimate[1]} months
                  </dd>
                </div>
                <div>
                  <dt className="text-sm text-ink-3">Team</dt>
                  <dd className="font-semibold">{ins.complexity.team_size}</dd>
                </div>
                <p className="text-sm text-ink-2">{ins.complexity.rationale}</p>
              </dl>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <caption className="mb-3 text-left font-semibold">Suggested tech stack</caption>
                  <thead className="text-ink-3">
                    <tr className="border-b border-rule">
                      <th className="py-2 pr-4 font-medium">Layer</th>
                      <th className="py-2 pr-4 font-medium">Use</th>
                      <th className="hidden py-2 font-medium sm:table-cell">Why</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-rule">
                    {ins.tech_stack.map((t) => (
                      <tr key={t.layer} className="align-top">
                        <td className="py-3 pr-4 font-semibold whitespace-nowrap">{t.layer}</td>
                        <td className="py-3 pr-4">{t.choices.join(', ')}</td>
                        <td className="hidden py-3 text-ink-2 sm:table-cell">{t.note}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </Section>

          <Section id="revenue" title="Revenue models that fit">
            <ul className="divide-y divide-rule border-y border-rule">
              {ins.revenue_models.map((r) => (
                <li key={r.model} className="grid grid-cols-[1fr_7rem] items-center gap-x-6 gap-y-1 py-4 sm:grid-cols-[16rem_1fr_9rem]">
                  <span className="font-semibold">{r.model}</span>
                  <span className="order-3 col-span-2 text-sm text-ink-2 sm:order-none sm:col-span-1">{r.description}</span>
                  <span className="text-right">
                    <span className="tnum text-sm font-semibold">{pct(r.fit)} fit</span>
                    <Meter value={r.fit} max={1} className="mt-1" color="var(--color-ink-2)" />
                  </span>
                </li>
              ))}
            </ul>
          </Section>

          <Section id="canvas" title="Business Model Canvas" className="print-break">
            <BusinessModelCanvas canvas={ins.business_model_canvas} />
          </Section>

          <Section id="next" title="Next steps">
            <ol className="space-y-6">
              {ins.recommendations.map((r, i) => (
                <li key={r.title} className="grid grid-cols-[3rem_1fr] gap-4">
                  <span className="tnum font-display text-4xl leading-none font-extrabold text-ink-3">{i + 1}</span>
                  <div>
                    <h3 className="font-sans text-lg font-bold">{r.title}</h3>
                    <p className="mt-1 max-w-[68ch] text-ink-2">{r.detail}</p>
                  </div>
                </li>
              ))}
            </ol>
          </Section>

          <section className="mt-16 rounded-[var(--radius-panel)] bg-plate/60 p-6 text-sm sm:p-8">
            <h2 className="font-sans text-base font-bold">How this was scored</h2>
            <dl className="mt-4 grid gap-x-8 gap-y-3 sm:grid-cols-2">
              <Meta label="Embeddings">{ev.model_info.embedder}</Meta>
              <Meta label="Vector search">{ev.model_info.vector_index}</Meta>
              <Meta label="Originality">{ev.scores.originality.model}</Meta>
              <Meta label="Feasibility">{ev.scores.feasibility.model}</Meta>
              <Meta label="Market demand">{ev.scores.market_demand.model}</Meta>
              <Meta label="Written by">
                {ev.model_info.explainer.startsWith('template') ? 'Rule-based explainer over model outputs' : ev.model_info.explainer}
              </Meta>
              <Meta label="Innovation Score">
                {Math.round(ev.model_info.weights.originality * 100)}% originality, {Math.round(ev.model_info.weights.feasibility * 100)}%
                feasibility, {Math.round(ev.model_info.weights.market_demand * 100)}% market demand
              </Meta>
              <Meta label="Compared against">
                {ev.model_info.corpus_size} existing innovations, in {ev.model_info.latency_ms} ms
              </Meta>
            </dl>
          </section>
        </article>
      </div>
    </main>
  )
}

function Section({ id, title, children, className }: { id: string; title?: string; children: ReactNode; className?: string }) {
  return (
    <section id={id} className={clsx('mt-16 scroll-mt-24 border-t border-rule pt-10', className)}>
      {title && <h2 className="mb-6 text-[2.2rem] font-extrabold sm:text-[2.6rem]">{title}</h2>}
      {children}
    </section>
  )
}

function PointList({ title, items, color }: { title: string; items: string[]; color: string }) {
  return (
    <div>
      <h3 className="mb-3 font-sans text-lg font-bold">{title}</h3>
      <ul className="space-y-3">
        {items.map((s) => {
          const m = s.match(/^(.*) \(([+−][\d.]+) to [a-z ]+\)$/)
          return (
            <li key={s} className="flex gap-3">
              <span className="mt-2 size-2 shrink-0 rounded-full" style={{ background: color }} aria-hidden="true" />
              <span className="text-ink-2">
                {m ? m[1] : s}
                {m && <span className="tnum ml-1.5 text-xs whitespace-nowrap text-ink-3">{m[2]} points</span>}
              </span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

function Meta({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-ink-3">{label}</dt>
      <dd className="font-medium">{children}</dd>
    </div>
  )
}

function useScrollSpy(ids: readonly string[], enabled: boolean) {
  const [active, setActive] = useState(ids[0])
  useEffect(() => {
    if (!enabled) return
    const obs = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
        if (visible[0]) setActive(visible[0].target.id)
      },
      { rootMargin: '-20% 0px -65% 0px' },
    )
    ids.forEach((id) => {
      const el = document.getElementById(id)
      if (el) obs.observe(el)
    })
    return () => obs.disconnect()
  }, [ids, enabled])
  return active
}
