import { useEffect, useRef, useState } from 'react'
import { api } from './api'
import type { CorpusPoint, SearchResult } from './types'

let mapPromise: Promise<CorpusPoint[]> | null = null

/** The corpus layout, fetched once per session. */
export function useCorpusMap() {
  const [points, setPoints] = useState<CorpusPoint[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    mapPromise ??= api.map().then((r) => r.points)
    mapPromise.then(setPoints, (e: Error) => {
      mapPromise = null
      setError(e.message)
    })
  }, [])
  return { points, error }
}

/** Debounced semantic search as the user types. */
export function useLiveSearch(text: string, delay = 450) {
  const [result, setResult] = useState<SearchResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  // The text whose search last finished; anything else in the box is pending.
  const [settled, setSettled] = useState('')
  const seq = useRef(0)
  const trimmed = text.trim()

  useEffect(() => {
    if (trimmed.length < 20) return
    const id = ++seq.current
    const t = setTimeout(() => {
      api
        .search(trimmed, 8)
        .then((r) => {
          if (id !== seq.current) return
          setResult(r)
          setError(null)
        })
        .catch((e: Error) => id === seq.current && setError(e.message))
        .finally(() => id === seq.current && setSettled(trimmed))
    }, delay)
    return () => clearTimeout(t)
  }, [trimmed, delay])

  const active = trimmed.length >= 20
  return { result: active ? result : null, pending: active && settled !== trimmed, error }
}

export function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const on = () => setReduced(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return reduced
}

export function useDocumentTitle(title: string) {
  useEffect(() => {
    document.title = title ? `${title} · IdeaForge AI` : 'IdeaForge AI'
  }, [title])
}
