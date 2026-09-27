import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { IdeaMap } from '../components/IdeaMap'
import { Logo } from '../components/Logo'
import { ErrorNote, Spinner } from '../components/ui'
import { useAuth } from '../lib/auth'
import { useCorpusMap, useDocumentTitle } from '../lib/hooks'

export function Login() {
  return <AuthPage mode="login" />
}

export function Signup() {
  return <AuthPage mode="signup" />
}

function AuthPage({ mode }: { mode: 'login' | 'signup' }) {
  const isSignup = mode === 'signup'
  useDocumentTitle(isSignup ? 'Create account' : 'Sign in')
  const { signIn, signUp } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const { points } = useCorpusMap()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const state = location.state as { from?: string; draft?: string } | null
  const hasDraft = Boolean(state?.draft)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setBusy(true)
    try {
      if (isSignup) await signUp(name, email, password)
      else await signIn(email, password)
      navigate(hasDraft ? '/app/new' : state?.from ?? '/app', { replace: true, state: hasDraft ? { draft: state?.draft } : undefined })
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,34rem)_1fr]">
      <div className="flex flex-col px-4 py-6 sm:px-10">
        <Logo />
        <div className="my-auto w-full max-w-sm py-12">
          <h1 className="text-[3rem] font-extrabold">{isSignup ? 'Create your account' : 'Welcome back'}</h1>
          <p className="mt-3 text-ink-2">
            {isSignup
              ? hasDraft
                ? 'Your idea is saved. Create an account to run the full evaluation.'
                : 'Save every evaluation and compare your ideas over time.'
              : 'Sign in to see your evaluations.'}
          </p>
          <form onSubmit={submit} className="mt-8 space-y-5" noValidate>
            {isSignup && (
              <div>
                <label htmlFor="name" className="label">
                  Name
                </label>
                <input id="name" className="field" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} required />
              </div>
            )}
            <div>
              <label htmlFor="email" className="label">
                Email
              </label>
              <input
                id="email"
                type="email"
                className="field"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <div>
              <label htmlFor="password" className="label">
                Password
              </label>
              <input
                id="password"
                type="password"
                className="field"
                autoComplete={isSignup ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                aria-describedby={isSignup ? 'password-hint' : undefined}
                required
              />
              {isSignup && (
                <p id="password-hint" className="mt-1.5 text-sm text-ink-3">
                  At least 8 characters.
                </p>
              )}
            </div>
            {error && <ErrorNote>{error}</ErrorNote>}
            <button type="submit" className="btn btn-primary w-full" disabled={busy}>
              {busy && <Spinner />}
              {isSignup ? 'Create account' : 'Sign in'}
            </button>
          </form>
          <p className="mt-6 text-sm text-ink-2">
            {isSignup ? 'Already have an account? ' : 'New to IdeaForge? '}
            <Link
              to={isSignup ? '/login' : '/signup'}
              state={location.state}
              className="font-semibold text-ink underline decoration-rule underline-offset-4 hover:decoration-ink"
            >
              {isSignup ? 'Sign in' : 'Create an account'}
            </Link>
          </p>
        </div>
      </div>
      <div className="relative hidden overflow-hidden border-l border-rule bg-plate/50 lg:block" aria-hidden="true">
        <div className="absolute inset-0 flex items-center p-12 opacity-80">
          <IdeaMap points={points} aspect={0.9} className="w-full" />
        </div>
        <p className="absolute bottom-10 left-12 max-w-sm font-display text-3xl leading-tight font-bold">
          {points?.length ?? 214} existing innovations, arranged by meaning.
        </p>
      </div>
    </div>
  )
}
