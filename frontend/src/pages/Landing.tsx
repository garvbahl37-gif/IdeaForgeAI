import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { BusinessModelCanvas, ScoreHero, SubScores } from '../components/report'
import { Glyph } from '../components/Glyph'
import { IdeaMap, MapLegend } from '../components/IdeaMap'
import { LogoMark } from '../components/Logo'
import { SiteHeader } from '../components/Shell'
import { Spinner } from '../components/ui'
import sample from '../data/sample-evaluation.json'
import { useAuth } from '../lib/auth'
import { SOURCE_LABEL, pct } from '../lib/format'
import { useCorpusMap, useDocumentTitle, useLiveSearch, usePrefersReducedMotion } from '../lib/hooks'
import type { Evaluation } from '../lib/types'

const SAMPLE = sample as unknown as Evaluation

const EXAMPLES = [
  'An app that spots crop diseases from a leaf photo and explains the treatment in the farmer’s own language.',
  'Smart insoles that learn how an elderly person walks and warn their family when fall risk rises.',
  'An AI tutor that explains maths homework step by step in Hindi and asks questions instead of giving answers.',
  'A marketplace where small farmers rent idle tractors and harvesters to neighbours by the hour.',
]

export const DRAFT_KEY = 'ideaforge.draft'

export default function Landing() {
  useDocumentTitle('')
  const { user } = useAuth()
  const navigate = useNavigate()
  const reduced = usePrefersReducedMotion()
  const { points, error: mapError } = useCorpusMap()
  const [text, setText] = useState('')
  const { result, pending, error } = useLiveSearch(text, 350)
  const touched = useRef(false)
  const demo = useRef<number | null>(null)

  // One orchestrated moment: if the visitor hasn't typed yet, an example idea
  // types itself in and lands on the map.
  useEffect(() => {
    const example = EXAMPLES[0]
    if (reduced) {
      const t = setTimeout(() => !touched.current && setText(example), 600)
      return () => clearTimeout(t)
    }
    let i = 0
    const start = setTimeout(() => {
      demo.current = window.setInterval(() => {
        if (touched.current) return stopDemo()
        i += 2
        setText(example.slice(0, i))
        if (i >= example.length) stopDemo()
      }, 28)
    }, 900)
    return () => {
      clearTimeout(start)
      stopDemo()
    }
  }, [reduced])

  function stopDemo() {
    if (demo.current) clearInterval(demo.current)
    demo.current = null
  }

  function takeOver() {
    if (!touched.current && demo.current) {
      stopDemo()
      setText('')
    }
    touched.current = true
  }

  function evaluate() {
    try {
      sessionStorage.setItem(DRAFT_KEY, text.trim())
    } catch {
      /* private mode: the composer just starts empty */
    }
    navigate(user ? '/app/new' : '/signup', { state: { draft: text.trim() } })
  }

  const neighbors = result?.neighbors ?? []
  const ready = text.trim().length >= 20

  return (
    <div className="overflow-x-clip">
      <SiteHeader />

      {/* Hero: the live idea map. */}
      <section className="mx-auto grid max-w-[84rem] gap-10 px-4 pt-6 pb-16 sm:px-8 lg:grid-cols-12 lg:gap-8 lg:pt-12">
        <div className="min-w-0 lg:col-span-5 lg:pt-6">
          <h1 className="text-[3.6rem] font-extrabold sm:text-[4.8rem] lg:text-[5.6rem]">See where your idea lands.</h1>
          <p className="mt-6 max-w-[34rem] text-lg text-ink-2">
            Describe an idea in a sentence or two. IdeaForge places it among {points?.length ?? 214} patents, papers,
            startups and open-source projects, then scores how original, buildable and wanted it is.
          </p>

          <form
            className="mt-8"
            onSubmit={(e) => {
              e.preventDefault()
              if (ready) evaluate()
            }}
          >
            <label htmlFor="hero-idea" className="label">
              Your idea
            </label>
            <textarea
              id="hero-idea"
              value={text}
              onFocus={takeOver}
              onKeyDown={takeOver}
              onChange={(e) => {
                touched.current = true
                setText(e.target.value)
              }}
              rows={4}
              maxLength={600}
              placeholder="An app that helps… by…"
              className="field resize-none text-[1.05rem] leading-relaxed"
            />
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <button type="submit" className="btn btn-primary" disabled={!ready}>
                Evaluate this idea
              </button>
              <span className="text-sm text-ink-3" aria-live="polite">
                {pending ? (
                  <span className="inline-flex items-center gap-2">
                    <Spinner /> Searching existing work
                  </span>
                ) : !ready ? (
                  'Type at least 20 characters to search.'
                ) : result ? (
                  `${neighbors.length} closest matches shown on the map.`
                ) : null}
              </span>
            </div>
          </form>

          <div className="mt-6">
            <div className="mb-2 text-sm text-ink-3">Or try one of these</div>
            <div className="flex flex-wrap gap-2">
              {EXAMPLES.map((ex) => (
                <button
                  key={ex}
                  type="button"
                  onClick={() => {
                    touched.current = true
                    stopDemo()
                    setText(ex)
                  }}
                  className="max-w-full truncate rounded-full bg-sheet px-3 py-1.5 text-left text-sm text-ink-2 ring-1 ring-rule hover:text-ink hover:ring-ink-3"
                >
                  {ex.split(' ').slice(0, 6).join(' ')}…
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="min-w-0 lg:col-span-7 lg:-mr-8">
          <IdeaMap points={points} query={result?.query_point} neighbors={neighbors} labels={3} aspect={0.78} />
          <div className="mt-2 flex flex-wrap items-start justify-between gap-4 px-1">
            <MapLegend />
            <p className="max-w-xs text-sm text-ink-3">
              Each mark is an existing innovation, placed by meaning. Similar ideas sit close together.
            </p>
          </div>
          {(error || mapError) && (
            <p className="mt-3 px-1 text-sm text-danger">
              The live map needs the API and ML service running. {error ?? mapError}
            </p>
          )}
          {neighbors.length > 0 && (
            <div className="mt-6 px-1">
              <h2 className="font-sans text-sm font-semibold text-ink-2">Closest existing work</h2>
              <ol className="mt-2 divide-y divide-rule border-y border-rule">
                {neighbors.slice(0, 3).map((n) => (
                  <li key={n.id} className="flex items-center gap-3 py-2.5">
                    <Glyph source={n.source} className="shrink-0 text-ink" />
                    <span className="min-w-0 flex-1 truncate font-semibold">{n.title}</span>
                    <span className="hidden text-sm text-ink-3 sm:inline">{SOURCE_LABEL[n.source]}</span>
                    <span className="tnum w-12 text-right font-semibold">{pct(n.similarity)}</span>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>
      </section>

      {/* How it works: a real four-step pipeline. */}
      <section id="how-it-works" className="scroll-mt-8 bg-ink text-sheet">
        <div className="mx-auto max-w-[84rem] px-4 py-20 sm:px-8">
          <h2 className="max-w-3xl text-[2.8rem] font-extrabold sm:text-[3.6rem]">Scored by trained models. Explained in plain words.</h2>
          <p className="mt-5 max-w-2xl text-lg text-plate">
            Language models are good at writing and unreliable at judging, so they don't set any score here. Gradient-boosted
            models do the scoring. The explanation is written around their numbers.
          </p>
          <ol className="mt-14 grid gap-10 sm:grid-cols-2 lg:grid-cols-4 lg:gap-8">
            {[
              ['Read', 'Your description becomes a 384-dimension vector with the BGE sentence-embedding model, so meaning counts, not exact words.'],
              ['Compare', 'A FAISS vector index finds the nearest patents, papers, startups and repositories, even when they use different vocabulary.'],
              ['Score', 'LightGBM and XGBoost models turn 21 measurable signals into originality, feasibility and market demand scores.'],
              ['Explain', 'SHAP values show exactly what raised or lowered each score. The report and next steps are built on those numbers.'],
            ].map(([title, body], i) => (
              <li key={title} className="border-t border-ink-2 pt-5">
                <div className="tnum font-display text-5xl font-extrabold text-ink-3">{i + 1}</div>
                <h3 className="mt-3 font-sans text-xl font-bold">{title}</h3>
                <p className="mt-2 text-plate">{body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* A real report rendered from a real evaluation. */}
      <section id="sample-report" className="mx-auto max-w-[84rem] scroll-mt-8 px-4 py-20 sm:px-8">
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="min-w-0 lg:col-span-4">
            <h2 className="text-[2.8rem] font-extrabold sm:text-[3.4rem]">A report you can act on.</h2>
            <p className="mt-5 text-lg text-ink-2">
              This is a real evaluation of a tractor-sharing marketplace for small farmers. Open the reasons behind any score
              to see which signals moved it.
            </p>
            <ul className="mt-8 space-y-3 text-ink-2">
              {[
                'Similar existing solutions, with links',
                'Features competitors already offer',
                'Target users and revenue models',
                'Build complexity and a suggested tech stack',
                'A full Business Model Canvas',
                'Ordered next steps',
              ].map((t) => (
                <li key={t} className="flex gap-3">
                  <LogoMark size={14} />
                  <span className="-mt-1">{t}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-[var(--radius-panel)] bg-sheet p-6 shadow-[0_1px_0_rgba(28,35,45,0.06),0_20px_50px_-20px_rgba(28,35,45,0.25)] ring-1 ring-rule sm:p-10 lg:col-span-8 min-w-0">
            <div className="mb-8 flex items-center justify-between gap-4 text-sm text-ink-3">
              <span className="font-semibold text-ink">Tractor share</span>
              <span>Startup, agriculture</span>
            </div>
            <ScoreHero evaluation={SAMPLE} compact />
            <div className="mt-10">
              <SubScores evaluation={SAMPLE} defaultOpen="market_demand" />
            </div>
            <div className="mt-10">
              <h3 className="mb-4 font-sans text-lg font-bold">Business Model Canvas</h3>
              <BusinessModelCanvas canvas={SAMPLE.insights.business_model_canvas} />
            </div>
          </div>
        </div>
      </section>

      <section className="border-t border-rule">
        <div className="mx-auto flex max-w-[84rem] flex-col items-start gap-8 px-4 py-20 sm:px-8 lg:flex-row lg:items-end lg:justify-between">
          <h2 className="max-w-3xl text-[2.6rem] font-extrabold sm:text-[3.4rem]">
            Before you spend six months building it, spend two minutes checking it.
          </h2>
          <Link to={user ? '/app/new' : '/signup'} className="btn btn-primary h-12 px-6 text-base">
            {user ? 'Start a new evaluation' : 'Create a free account'}
          </Link>
        </div>
      </section>

      <footer className="border-t border-rule">
        <div className="mx-auto flex max-w-[84rem] flex-col gap-3 px-4 py-8 text-sm text-ink-3 sm:flex-row sm:justify-between sm:px-8">
          <span>IdeaForge AI, an innovation validation platform.</span>
          <span>React, Node.js, FastAPI, PostgreSQL, FAISS, XGBoost and LightGBM.</span>
        </div>
      </footer>
    </div>
  )
}
