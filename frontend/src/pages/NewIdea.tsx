import clsx from 'clsx'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Glyph } from '../components/Glyph'
import { IdeaMap, MapLegend } from '../components/IdeaMap'
import { ErrorNote, Segmented, Spinner } from '../components/ui'
import { api } from '../lib/api'
import { DOMAINS, SOURCE_LABEL, pct } from '../lib/format'
import { useCorpusMap, useDocumentTitle, useLiveSearch } from '../lib/hooks'
import type { Category } from '../lib/types'
import { DRAFT_KEY } from './Landing'

const CHECKS: { label: string; test: RegExp }[] = [
  { label: 'Who it’s for', test: /\b(for|who|helps?)\b/i },
  { label: 'The problem it solves', test: /\b(problem|struggle|waste|hard|expensive|manual|without|reduce|save|slow|lack|miss)/i },
  { label: 'How it works', test: /\b(using|uses|app|platform|sensor|model|ai|camera|data|device|api|algorithm|marketplace)\b/i },
  { label: 'How it makes money', test: /\b(subscription|fee|commission|pay|pricing|sell|licen[cs]e|ads|premium|freemium|b2b|revenue)/i },
]

const STEPS = ['Reading your idea', 'Comparing with existing work', 'Scoring with three models', 'Writing your report']

function readDraft(state: unknown): string {
  const fromState = (state as { draft?: string } | null)?.draft
  if (fromState) return fromState
  try {
    return sessionStorage.getItem(DRAFT_KEY) ?? ''
  } catch {
    return ''
  }
}

export default function NewIdea() {
  useDocumentTitle('New evaluation')
  const navigate = useNavigate()
  const location = useLocation()
  const { points } = useCorpusMap()
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState(() => readDraft(location.state))
  const [category, setCategory] = useState<Category>('startup')
  const [domain, setDomain] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [step, setStep] = useState<number | null>(null)
  const titleRef = useRef<HTMLInputElement>(null)
  const liveText = description.trim().length >= 12 && title.trim() ? `${title.trim()}. ${description}` : description
  const { result, pending } = useLiveSearch(liveText)

  useEffect(() => {
    try {
      sessionStorage.removeItem(DRAFT_KEY)
    } catch {
      /* ignore */
    }
    titleRef.current?.focus()
  }, [])

  const trimmed = description.trim()
  const canSubmit = title.trim().length >= 3 && trimmed.length >= 20 && step === null

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!canSubmit) {
      setError(title.trim().length < 3 ? 'Give your idea a title of at least 3 characters.' : 'Describe your idea in at least 20 characters.')
      return
    }
    setError(null)
    setStep(0)
    const request = api.createIdea({ title: title.trim(), description: trimmed, category, domain: domain || null })
    // Walk through the pipeline stages so people can follow what's happening.
    for (let i = 1; i < STEPS.length; i++) {
      await new Promise((r) => setTimeout(r, 520))
      setStep(i)
    }
    try {
      const idea = await request
      await new Promise((r) => setTimeout(r, 380))
      navigate(`/app/ideas/${idea.id}`, { replace: true })
    } catch (err) {
      setStep(null)
      setError((err as Error).message)
    }
  }

  const neighbors = result?.neighbors ?? []

  return (
    <main className="mx-auto max-w-[84rem] px-4 pt-10 pb-20 sm:px-8">
      <h1 className="text-[3rem] font-extrabold sm:text-[3.6rem]">New evaluation</h1>
      <p className="mt-2 max-w-2xl text-ink-2">
        The more concrete you are about who it’s for and how it works, the more accurate the comparison.
      </p>

      <div className="mt-10 grid gap-12 lg:grid-cols-12">
        <form onSubmit={submit} className="min-w-0 space-y-7 lg:col-span-7" noValidate>
          <div>
            <label htmlFor="title" className="label">
              Name
            </label>
            <input
              id="title"
              ref={titleRef}
              className="field text-lg font-semibold"
              placeholder="e.g. LeafDoc"
              value={title}
              maxLength={120}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <div>
            <div className="flex items-baseline justify-between">
              <label htmlFor="description" className="label">
                Describe the idea
              </label>
              <span className={clsx('tnum text-xs', trimmed.length > 3800 ? 'text-danger' : 'text-ink-3')}>
                {trimmed.length.toLocaleString()} / 4,000
              </span>
            </div>
            <textarea
              id="description"
              className="field min-h-56 resize-y leading-relaxed"
              placeholder="Who is it for, what problem does it solve, and how does it work?"
              value={description}
              maxLength={4000}
              onChange={(e) => setDescription(e.target.value)}
              aria-describedby="description-checks"
            />
            <ul id="description-checks" className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-sm" aria-label="Description checklist">
              {CHECKS.map((c) => {
                const ok = c.test.test(description)
                return (
                  <li key={c.label} className={clsx('flex items-center gap-1.5', ok ? 'text-ink' : 'text-ink-3')}>
                    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
                      {ok ? (
                        <path d="M2.5 7.5l3 3 6-7" fill="none" stroke="var(--color-peacock)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                      ) : (
                        <circle cx="7" cy="7" r="5" fill="none" stroke="currentColor" strokeWidth="1.5" />
                      )}
                    </svg>
                    {c.label}
                    <span className="sr-only">{ok ? 'mentioned' : 'not mentioned yet'}</span>
                  </li>
                )
              })}
            </ul>
          </div>

          <div>
            <span className="label" id="category-label">
              What kind of idea is it?
            </span>
            <Segmented
              name="Idea type"
              value={category}
              onChange={setCategory}
              options={[
                { value: 'startup', label: 'Startup', hint: 'A business to launch' },
                { value: 'research', label: 'Research', hint: 'A project or paper' },
                { value: 'product', label: 'Product', hint: 'A tool or feature' },
              ]}
            />
          </div>

          <div className="max-w-sm">
            <label htmlFor="domain" className="label">
              Domain
            </label>
            <select id="domain" className="field" value={domain} onChange={(e) => setDomain(e.target.value)}>
              <option value="">Detect from the description</option>
              {DOMAINS.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </div>

          {error && <ErrorNote>{error}</ErrorNote>}

          <div className="flex items-center gap-4 border-t border-rule pt-7">
            <button type="submit" className="btn btn-primary h-12 px-6 text-base" disabled={step !== null}>
              Evaluate idea
            </button>
            <span className="text-sm text-ink-3">Takes a few seconds. Saved to your evaluations.</span>
          </div>
        </form>

        <aside className="min-w-0 lg:col-span-5">
          <div className="lg:sticky lg:top-24">
            <div className="flex items-center justify-between">
              <h2 className="font-sans text-sm font-semibold text-ink-2">Live preview</h2>
              {pending && (
                <span className="flex items-center gap-2 text-xs text-ink-3">
                  <Spinner className="size-3" /> Searching
                </span>
              )}
            </div>
            <IdeaMap points={points} query={result?.query_point} neighbors={neighbors} labels={2} aspect={0.85} className="mt-2" />
            <MapLegend className="mt-2" />
            <div className="mt-6">
              {neighbors.length === 0 ? (
                <p className="text-sm text-ink-3">Start describing your idea and its closest matches will appear here.</p>
              ) : (
                <>
                  <h3 className="font-sans text-sm font-semibold text-ink-2">Closest so far</h3>
                  <ol className="mt-2 divide-y divide-rule border-y border-rule">
                    {neighbors.slice(0, 4).map((n) => (
                      <li key={n.id} className="flex items-center gap-3 py-2 text-sm">
                        <Glyph source={n.source} className="shrink-0 text-ink" />
                        <span className="min-w-0 flex-1 truncate font-semibold">{n.title}</span>
                        <span className="hidden text-ink-3 sm:inline">{SOURCE_LABEL[n.source]}</span>
                        <span className="tnum w-10 text-right font-semibold">{pct(n.similarity)}</span>
                      </li>
                    ))}
                  </ol>
                </>
              )}
            </div>
          </div>
        </aside>
      </div>

      <AnimatePresence>{step !== null && <Progress step={step} />}</AnimatePresence>
    </main>
  )
}

function Progress({ step }: { step: number }) {
  return (
    <motion.div
      className="fixed inset-0 z-50 grid place-items-center bg-mill/95 px-4 backdrop-blur-sm"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      role="status"
      aria-live="polite"
    >
      <div className="w-full max-w-md">
        <h2 className="text-[2.6rem] font-extrabold">Evaluating your idea</h2>
        <ol className="mt-8 space-y-4">
          {STEPS.map((s, i) => {
            const state = i < step ? 'done' : i === step ? 'active' : 'waiting'
            return (
              <li key={s} className={clsx('flex items-center gap-4 text-lg', state === 'waiting' ? 'text-ink-3' : 'text-ink')}>
                <span
                  className={clsx(
                    'grid size-8 shrink-0 place-items-center rounded-full text-sm font-bold',
                    state === 'done' && 'bg-ink text-sheet',
                    state === 'active' && 'bg-sheet ring-2 ring-ink',
                    state === 'waiting' && 'ring-1 ring-rule',
                  )}
                >
                  {state === 'done' ? (
                    <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
                      <path d="M2.5 7.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  ) : state === 'active' ? (
                    <Spinner className="size-4" />
                  ) : (
                    i + 1
                  )}
                </span>
                {s}
              </li>
            )
          })}
        </ol>
      </div>
    </motion.div>
  )
}
