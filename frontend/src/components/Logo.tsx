import { Link } from 'react-router-dom'

export function LogoMark({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect x="2" y="2" width="28" height="7" fill="var(--color-straw)" />
      <rect x="2" y="9" width="28" height="7" fill="var(--color-bronze)" />
      <rect x="2" y="16" width="28" height="7" fill="var(--color-violet)" />
      <rect x="2" y="23" width="28" height="7" fill="var(--color-peacock)" />
    </svg>
  )
}

export function Logo({ to = '/' }: { to?: string }) {
  return (
    <Link to={to} className="inline-flex items-center gap-2.5 rounded-sm" aria-label="IdeaForge AI home">
      <LogoMark />
      <span className="font-display text-[1.6rem] leading-none font-bold tracking-tight">IdeaForge</span>
    </Link>
  )
}
