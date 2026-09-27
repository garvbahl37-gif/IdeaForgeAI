import type { Band, Category, ScoreKey, Source } from './types'

export const BAND_COLOR: Record<Band, string> = {
  low: 'var(--color-straw)',
  moderate: 'var(--color-bronze)',
  strong: 'var(--color-violet)',
  exceptional: 'var(--color-peacock)',
}

// Text-safe versions (4.5:1 on the steel background).
export const BAND_INK: Record<Band, string> = {
  low: 'var(--color-straw-ink)',
  moderate: 'var(--color-bronze-ink)',
  strong: 'var(--color-violet)',
  exceptional: 'var(--color-peacock)',
}

export const BAND_LABEL: Record<Band, string> = {
  low: 'Low',
  moderate: 'Moderate',
  strong: 'Strong',
  exceptional: 'Exceptional',
}

export function bandOf(v: number): Band {
  return v < 40 ? 'low' : v < 60 ? 'moderate' : v < 80 ? 'strong' : 'exceptional'
}

export const SCORE_LABEL: Record<ScoreKey, string> = {
  originality: 'Originality',
  feasibility: 'Feasibility',
  market_demand: 'Market demand',
}

export const SCORE_QUESTION: Record<ScoreKey, string> = {
  originality: 'How different is it from what already exists?',
  feasibility: 'How hard is it to build and launch?',
  market_demand: 'How likely are people to want and pay for it?',
}

export const SOURCE_LABEL: Record<Source, string> = {
  patent: 'Patent',
  paper: 'Research paper',
  startup: 'Startup',
  repo: 'Open-source repo',
}

export const SOURCE_PLURAL: Record<Source, string> = {
  patent: 'patents',
  paper: 'papers',
  startup: 'startups',
  repo: 'repos',
}

export const CATEGORY_LABEL: Record<Category, string> = {
  startup: 'Startup',
  research: 'Research',
  product: 'Product',
}

export const DOMAINS: [string, string][] = [
  ['accessibility', 'Accessibility'],
  ['agriculture', 'Agriculture'],
  ['ai-ml', 'AI and machine learning'],
  ['biotech', 'Biotech'],
  ['climate', 'Climate'],
  ['developer-tools', 'Developer tools'],
  ['education', 'Education'],
  ['energy', 'Energy'],
  ['fintech', 'Fintech'],
  ['food', 'Food'],
  ['gaming', 'Gaming'],
  ['govtech', 'Government and civic'],
  ['health', 'Health'],
  ['hr-work', 'Work and hiring'],
  ['iot-hardware', 'IoT and hardware'],
  ['legal', 'Legal'],
  ['logistics', 'Logistics'],
  ['media-creator', 'Media and creators'],
  ['mobility', 'Mobility'],
  ['real-estate', 'Real estate'],
  ['retail', 'Retail and e-commerce'],
  ['security', 'Security'],
  ['social-community', 'Social and community'],
  ['travel', 'Travel'],
]
export const DOMAIN_LABEL = Object.fromEntries(DOMAINS) as Record<string, string>

export const pct = (v: number) => `${Math.round(v * 100)}%`
export const round = (v: number) => Math.round(v).toString()

export function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
}

export function relativeDate(iso: string) {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000)
  if (days < 1) return 'Today'
  if (days === 1) return 'Yesterday'
  if (days < 7) return `${days} days ago`
  return formatDate(iso)
}
