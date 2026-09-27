import clsx from 'clsx'
import { useState, type ReactNode } from 'react'
import { Link, NavLink, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { Logo } from './Logo'
import { Spinner } from './ui'

export function SiteHeader() {
  const { user } = useAuth()
  return (
    <header className="mx-auto flex max-w-[84rem] items-center justify-between gap-4 px-4 py-5 sm:px-8">
      <Logo />
      <nav className="flex items-center gap-1 text-[0.95rem] sm:gap-2">
        <a href="#how-it-works" className="hidden rounded px-3 py-2 text-ink-2 hover:text-ink md:inline">
          How it works
        </a>
        <a href="#sample-report" className="hidden rounded px-3 py-2 text-ink-2 hover:text-ink md:inline">
          Sample report
        </a>
        {user ? (
          <Link to="/app" className="btn btn-primary ml-2">
            Open your evaluations
          </Link>
        ) : (
          <>
            <Link to="/login" className="rounded px-3 py-2 font-semibold hover:text-ink-2">
              Sign in
            </Link>
            <Link to="/signup" className="btn btn-primary ml-1">
              Create account
            </Link>
          </>
        )}
      </nav>
    </header>
  )
}

export function AppShell() {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const [menu, setMenu] = useState(false)
  const initials = (user?.name ?? '?')
    .split(/\s+/)
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()

  return (
    <div className="min-h-dvh">
      <header className="no-print sticky top-0 z-30 border-b border-rule/70 bg-mill/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-[84rem] items-center gap-6 px-4 sm:px-8">
          <Logo to="/app" />
          <nav className="hidden items-center gap-1 sm:flex">
            <NavItem to="/app" end>
              Evaluations
            </NavItem>
          </nav>
          <div className="ml-auto flex items-center gap-3">
            <Link to="/app/new" className="btn btn-primary h-10 px-4">
              New evaluation
            </Link>
            <div className="relative">
              <button
                type="button"
                onClick={() => setMenu((m) => !m)}
                aria-expanded={menu}
                aria-haspopup="menu"
                className="grid size-10 place-items-center rounded-full bg-ink-2 text-sm font-semibold text-sheet"
                title={user?.name}
              >
                {initials}
                <span className="sr-only">Account menu</span>
              </button>
              {menu && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-60 rounded-[var(--radius-control)] bg-sheet p-1.5 shadow-[0_8px_30px_rgba(28,35,45,0.16)] ring-1 ring-rule"
                  onMouseLeave={() => setMenu(false)}
                >
                  <div className="px-3 py-2">
                    <div className="truncate font-semibold">{user?.name}</div>
                    <div className="truncate text-sm text-ink-3">{user?.email}</div>
                  </div>
                  <button
                    role="menuitem"
                    type="button"
                    className="w-full rounded-[4px] px-3 py-2 text-left text-sm hover:bg-plate"
                    onClick={() => {
                      signOut()
                      navigate('/')
                    }}
                  >
                    Sign out
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>
      <Outlet />
    </div>
  )
}

function NavItem({ to, end, children }: { to: string; end?: boolean; children: ReactNode }) {
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) =>
        clsx('rounded px-3 py-2 text-[0.95rem]', isActive ? 'font-semibold text-ink' : 'text-ink-2 hover:text-ink')
      }
    >
      {children}
    </NavLink>
  )
}

export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, ready } = useAuth()
  const location = useLocation()
  if (!ready) {
    return (
      <div className="grid min-h-dvh place-items-center text-ink-3">
        <Spinner />
      </div>
    )
  }
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  return <>{children}</>
}
