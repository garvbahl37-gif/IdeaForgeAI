// Mirrors docs/API_CONTRACT.md.

export type Source = 'patent' | 'paper' | 'startup' | 'repo'
export type Band = 'low' | 'moderate' | 'strong' | 'exceptional'
export type Category = 'startup' | 'research' | 'product'

export interface Point {
  x: number
  y: number
}

export interface CorpusPoint extends Point {
  id: string
  title: string
  source: Source
  year: number
  domain: string
}

export interface Neighbor extends CorpusPoint {
  summary: string
  tags: string[]
  org: string
  url: string | null
  similarity: number
}

export interface Contribution {
  feature: string
  label: string
  value: number
  impact: number
}

export interface SubScore {
  value: number
  band: Band
  model: string
  base: number
  contributions: Contribution[]
}

export interface Insights {
  headline: string
  summary: string
  strengths: string[]
  risks: string[]
  missing_features: { feature: string; why: string }[]
  target_users: { segment: string; description: string; priority: 'primary' | 'secondary' }[]
  complexity: { level: 'low' | 'medium' | 'high'; months_estimate: number[]; team_size: string; rationale: string }
  tech_stack: { layer: string; choices: string[]; note: string }[]
  revenue_models: { model: string; fit: number; description: string }[]
  business_model_canvas: Record<CanvasKey, string[]>
  recommendations: { title: string; detail: string }[]
}

export type CanvasKey =
  | 'key_partners'
  | 'key_activities'
  | 'key_resources'
  | 'value_propositions'
  | 'customer_relationships'
  | 'channels'
  | 'customer_segments'
  | 'cost_structure'
  | 'revenue_streams'

export type ScoreKey = 'originality' | 'feasibility' | 'market_demand'

export interface Evaluation {
  innovation_score: number
  band: Band
  scores: Record<ScoreKey, SubScore>
  query_point: Point
  similar: Neighbor[]
  source_breakdown: Record<Source, number>
  insights: Insights
  model_info: {
    embedder: string
    vector_index: string
    explainer: string
    weights: Record<ScoreKey, number>
    corpus_size: number
    latency_ms: number
  }
}

export interface User {
  id: string
  name: string
  email: string
  created_at: string
}

export interface IdeaSummary {
  id: string
  title: string
  category: Category
  domain: string | null
  created_at: string
  innovation_score: number
  band: Band
  originality: number
  feasibility: number
  market_demand: number
  query_point: Point | null
}

export interface IdeaRecord extends IdeaSummary {
  description: string
  evaluation: Evaluation
}

export interface SearchResult {
  query_point: Point
  neighbors: Neighbor[]
}
