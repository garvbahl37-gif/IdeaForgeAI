# IdeaForge AI — service contracts

```
frontend (React/Vite, :5173)  ──/api──▶  server (Node/Express, :4000)  ──HTTP──▶  ml (FastAPI, :8000)
                                               │
                                               └── PostgreSQL (ideaforge db)
```

All JSON. snake_case in ML responses; the Node server passes ML payloads through unchanged.

## Shared types

```ts
type Source = "patent" | "paper" | "startup" | "repo";

interface CorpusPoint {           // one existing innovation, placed on the 2D idea map
  id: string;                     // e.g. "pat-0012"
  title: string;
  source: Source;
  year: number;
  domain: string;                 // one of 24 domains, e.g. "health", "fintech"
  x: number; y: number;           // normalised 0..1 (2D projection of embeddings)
}

interface Neighbor extends CorpusPoint {
  summary: string;                // 1–3 sentences
  tags: string[];
  org: string;                    // assignee / venue / company / GitHub owner
  url: string | null;
  similarity: number;             // calibrated similarity 0..1 (≈0.75 = as close as typical nearest neighbours in the corpus, 0.99 = near-copy)
}

interface Contribution {          // explainability: SHAP value of one feature
  feature: string;                // machine name, e.g. "max_similarity"
  label: string;                  // human label, e.g. "Closest match similarity"
  value: number;                  // raw feature value
  impact: number;                 // signed contribution in score points (sum of impacts + base ≈ value)
}

interface SubScore {
  value: number;                  // 0..100
  band: "low" | "moderate" | "strong" | "exceptional";   // <40, <60, <80, >=80
  model: string;                  // e.g. "LightGBM regressor (v1, 400 trees)"
  base: number;                   // expected value / bias term, in score points
  contributions: Contribution[];  // sorted by |impact| desc, top 8
}

interface Evaluation {
  innovation_score: number;       // 0..100, weighted blend (see model_info.weights)
  band: SubScore["band"];
  scores: { originality: SubScore; feasibility: SubScore; market_demand: SubScore };
  query_point: { x: number; y: number };
  similar: Neighbor[];            // top 8
  source_breakdown: Record<Source, number>;   // count of neighbours within top 25 by source
  insights: {
    headline: string;             // one-sentence verdict
    summary: string;              // 2–4 sentences
    strengths: string[];
    risks: string[];
    missing_features: { feature: string; why: string }[];
    target_users: { segment: string; description: string; priority: "primary" | "secondary" }[];
    complexity: { level: "low" | "medium" | "high"; months_estimate: [number, number]; team_size: string; rationale: string };
    tech_stack: { layer: string; choices: string[]; note: string }[];
    revenue_models: { model: string; fit: number /*0..1*/; description: string }[];
    business_model_canvas: {
      key_partners: string[]; key_activities: string[]; key_resources: string[];
      value_propositions: string[]; customer_relationships: string[]; channels: string[];
      customer_segments: string[]; cost_structure: string[]; revenue_streams: string[];
    };
    recommendations: { title: string; detail: string }[];   // ordered next steps
  };
  model_info: {
    embedder: string; vector_index: string; explainer: string;   // explainer: "claude-sonnet-5" | "template"
    weights: { originality: number; feasibility: number; market_demand: number };
    corpus_size: number; latency_ms: number;
  };
}
```

## ML service (FastAPI, port 8000)

| Method | Path | Body | Response |
|---|---|---|---|
| GET | `/health` | – | `{ status: "ok", corpus_size, embedder, models: string[] }` |
| GET | `/corpus/map` | – | `{ points: CorpusPoint[] }` |
| POST | `/search` | `{ text: string, k?: number = 8 }` | `{ query_point: {x,y}, neighbors: Neighbor[] }` |
| POST | `/evaluate` | `{ title: string, description: string, category: "startup"|"research"|"product", domain?: string }` | `Evaluation` |

Errors: `422` for text shorter than 20 chars, `{ detail: string }`.

## Node API (Express, port 4000)

Auth: `Authorization: Bearer <jwt>`. Errors are `{ error: string }` with proper status codes.

| Method | Path | Auth | Body | Response |
|---|---|---|---|---|
| GET | `/api/health` | – | – | `{ status, ml: "up"|"down", db: "up"|"down" }` |
| POST | `/api/auth/signup` | – | `{ name, email, password }` | `{ token, user }` |
| POST | `/api/auth/login` | – | `{ email, password }` | `{ token, user }` |
| GET | `/api/auth/me` | ✓ | – | `{ user }` |
| GET | `/api/map` | – | – | proxy of ML `/corpus/map` (cached in memory) |
| POST | `/api/search` | – | `{ text, k? }` | proxy of ML `/search` (rate-limited, 60/min/IP) |
| POST | `/api/ideas` | ✓ | `{ title, description, category, domain? }` | `IdeaRecord` (201) |
| GET | `/api/ideas` | ✓ | – | `{ ideas: IdeaSummary[] }` newest first |
| GET | `/api/ideas/:id` | ✓ | – | `IdeaRecord` |
| DELETE | `/api/ideas/:id` | ✓ | – | 204 |

```ts
interface User { id: string; name: string; email: string; created_at: string }
interface IdeaSummary {
  id: string; title: string; category: string; domain: string | null; created_at: string;
  innovation_score: number; band: string;
  originality: number; feasibility: number; market_demand: number;
  query_point: { x: number; y: number } | null;   // where the idea sits on the idea map
}
interface IdeaRecord extends IdeaSummary { description: string; evaluation: Evaluation }
```
