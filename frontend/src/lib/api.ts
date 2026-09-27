import type { Category, CorpusPoint, IdeaRecord, IdeaSummary, SearchResult, User } from './types'

const TOKEN_KEY = 'ideaforge.token'

export const tokenStore = {
  get(): string | null {
    try {
      return localStorage.getItem(TOKEN_KEY)
    } catch {
      return null
    }
  },
  set(token: string | null) {
    try {
      if (token) localStorage.setItem(TOKEN_KEY, token)
      else localStorage.removeItem(TOKEN_KEY)
    } catch {
      /* storage unavailable: session lasts for this tab only */
    }
  },
}

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

async function request<T>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const headers: Record<string, string> = {}
  const token = tokenStore.get()
  if (token) headers.authorization = `Bearer ${token}`
  if (init.json !== undefined) headers['content-type'] = 'application/json'

  let res: Response
  try {
    res = await fetch(`/api${path}`, {
      ...init,
      headers: { ...headers, ...(init.headers as Record<string, string>) },
      body: init.json !== undefined ? JSON.stringify(init.json) : init.body,
    })
  } catch {
    throw new ApiError(0, "Can't reach the IdeaForge server. Check that it's running on port 4000.")
  }
  if (res.status === 204) return undefined as T
  const data = await res.json().catch(() => null)
  if (!res.ok) {
    if (res.status === 401 && token) tokenStore.set(null)
    throw new ApiError(res.status, data?.error ?? `Request failed with status ${res.status}.`)
  }
  return data as T
}

export interface NewIdea {
  title: string
  description: string
  category: Category
  domain?: string | null
}

export const api = {
  signup: (body: { name: string; email: string; password: string }) =>
    request<{ token: string; user: User }>('/auth/signup', { method: 'POST', json: body }),
  login: (body: { email: string; password: string }) =>
    request<{ token: string; user: User }>('/auth/login', { method: 'POST', json: body }),
  me: () => request<{ user: User }>('/auth/me'),
  map: () => request<{ points: CorpusPoint[] }>('/map'),
  search: (text: string, k = 8) => request<SearchResult>('/search', { method: 'POST', json: { text, k } }),
  ideas: () => request<{ ideas: IdeaSummary[] }>('/ideas'),
  idea: (id: string) => request<IdeaRecord>(`/ideas/${id}`),
  createIdea: (body: NewIdea) => request<IdeaRecord>('/ideas', { method: 'POST', json: body }),
  deleteIdea: (id: string) => request<void>(`/ideas/${id}`, { method: 'DELETE' }),
}
