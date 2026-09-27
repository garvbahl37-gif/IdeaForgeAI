"""Turns scores + SHAP contributions + neighbours into human-readable insights.

The LLM never scores. It only explains what the models already decided.
- With ANTHROPIC_API_KEY set: Claude writes the insights, constrained to the
  Insights schema via structured outputs, grounded in the numbers we pass.
- Otherwise (or on any failure): a deterministic template engine built on the
  knowledge tables in knowledge.py.
"""
from __future__ import annotations

import json
import os
from collections import Counter
from typing import Literal

from pydantic import BaseModel, Field

from . import knowledge as K
from . import text as T

CLAUDE_MODEL = os.environ.get("IDEAFORGE_CLAUDE_MODEL", "claude-opus-5")
SOURCE_LABEL = {"patent": "patent", "paper": "research paper", "startup": "startup", "repo": "open-source repo"}


# ---------------------------------------------------------------- schema --
class MissingFeature(BaseModel):
    feature: str
    why: str


class TargetUser(BaseModel):
    segment: str
    description: str
    priority: Literal["primary", "secondary"]


class Complexity(BaseModel):
    level: Literal["low", "medium", "high"]
    months_estimate: list[int] = Field(min_length=2, max_length=2)
    team_size: str
    rationale: str


class StackLayer(BaseModel):
    layer: str
    choices: list[str]
    note: str


class RevenueModel(BaseModel):
    model: str
    fit: float = Field(ge=0, le=1)
    description: str


class Canvas(BaseModel):
    key_partners: list[str]
    key_activities: list[str]
    key_resources: list[str]
    value_propositions: list[str]
    customer_relationships: list[str]
    channels: list[str]
    customer_segments: list[str]
    cost_structure: list[str]
    revenue_streams: list[str]


class Recommendation(BaseModel):
    title: str
    detail: str


class Insights(BaseModel):
    headline: str
    summary: str
    strengths: list[str]
    risks: list[str]
    missing_features: list[MissingFeature]
    target_users: list[TargetUser]
    complexity: Complexity
    tech_stack: list[StackLayer]
    revenue_models: list[RevenueModel]
    business_model_canvas: Canvas
    recommendations: list[Recommendation]


# ------------------------------------------------------ feature phrasing --
# (positive phrasing, negative phrasing). {v} = raw value.
PHRASES = {
    "max_similarity": ("Nothing in the corpus is a close copy of this idea.",
                       "An existing solution is very close to this idea."),
    "mean_top5_similarity": ("The nearest matches are only loosely related, so the space isn't crowded.",
                             "Several existing solutions cluster tightly around this idea."),
    "neighbourhood_density": ("There's evidence of real activity nearby without a pile-up of direct competitors.",
                              "Many close competitors already occupy this neighbourhood."),
    "startup_share": ("Startups are already building nearby, which signals paying demand.",
                      "Few companies operate here yet, so demand is less proven."),
    "patent_share": ("Patent activity nearby suggests defensible, commercially valued technology.",
                     "Patents cluster around this space, so check freedom to operate."),
    "paper_share": ("Research backing exists for the core approach.",
                    "Most related work is still academic, so the path to product is less trodden."),
    "repo_share": ("Open-source building blocks exist, so you won't start from zero.",
                   "Few open-source building blocks exist, so more has to be built from scratch."),
    "recent_activity": ("Related work is recent, a sign of current momentum.",
                        "Most related work is older, so check the market hasn't moved on."),
    "domain_crowding": ("The domain has room for new entrants.",
                        "The domain is crowded, so distribution will be the hard part."),
    "term_novelty": ("The description uses concepts that rarely appear in existing work.",
                     "The description mostly reuses familiar concepts from existing work."),
    "specificity": ("The idea is described concretely enough to evaluate and build.",
                    "The description is vague; a sharper scope would raise confidence."),
    "technical_complexity": ("The build stays within well-understood technology.",
                             "It depends on hard technology such as hardware, robotics or novel models."),
    "regulatory_risk": ("There's little regulatory exposure.",
                        "It touches regulated territory (health, finance, minors or biometrics)."),
    "problem_clarity": ("The problem and who has it are clearly stated.",
                        "Who the user is and what pain you solve isn't explicit yet."),
    "monetization_signal": ("There's a clear line of sight to revenue.",
                            "How it makes money isn't described yet."),
    "ai_dependency": ("AI is used where it adds value, and the product doesn't rely on it entirely.",
                      "The product leans on AI components that need data and evaluation to work reliably."),
    "data_availability": ("Data and existing tools are available to build on.",
                          "Training data or integrations may be hard to get."),
    "market_size_prior": ("It targets a large market.",
                          "The addressable market is relatively niche."),
}


def _pct(sim: float) -> int:
    return round(sim * 100)


ACRONYMS = {"ai", "ml", "cnn", "ocr", "iot", "api", "ar", "vr", "llm", "gpu", "nlp", "ev", "p2p", "ats", "cbt", "cod",
            "fx", "rnn", "lstm", "gnn", "ui", "hipaa", "crispr", "kyc", "sdk", "ros", "yaml", "rest", "cli", "b2b", "qa"}


# A tag counts as already covered when the idea uses any of these words.
TAG_SYNONYMS = {
    "smartphone": {"mobile", "phone", "app", "android", "ios"},
    "mobile app": {"mobile", "phone", "app", "android", "ios"},
    "cnn": {"vision", "image", "photo", "camera"},
    "computer vision": {"vision", "image", "photo", "camera", "photograph"},
    "on-device inference": {"on-device", "offline", "edge"},
    "offline-first": {"offline"},
    "speech recognition": {"voice", "speech"},
    "chatbot": {"chat", "assistant", "bot"},
    "geotagging": {"map", "maps", "location", "gps"},
}


def pretty_tag(tag: str) -> str:
    words = [w.upper() if w in ACRONYMS else w for w in tag.split()]
    first = words[0]
    words[0] = first if first.isupper() else first[:1].upper() + first[1:]
    return " ".join(words)


# ------------------------------------------------------------- template --
class TemplateExplainer:
    name = "template"

    def explain(self, idea: dict, result: dict, neighbors: list[dict], raw: dict) -> dict:
        text = f"{idea['title']}. {idea['description']}"
        signals = T.detect_signals(text)
        domain = raw["_domain"]
        dinfo = K.DOMAINS.get(domain, K.DOMAINS["ai-ml"])
        scores = result["scores"]
        o, f, m = (scores[k]["value"] for k in ("originality", "feasibility", "market_demand"))
        top = neighbors[:3]

        return {
            "headline": self._headline(o, f, m),
            "summary": self._summary(result, top, o, f, m),
            "strengths": self._points(scores, positive=True),
            "risks": self._points(scores, positive=False),
            "missing_features": self._missing(text, neighbors),
            "target_users": self._users(dinfo, idea["category"]),
            "complexity": self._complexity(f, raw, signals),
            "tech_stack": self._stack(signals, idea["category"]),
            "revenue_models": self._revenue(idea["category"], domain, signals),
            "business_model_canvas": self._canvas(idea, dinfo, signals, domain),
            "recommendations": self._recommendations(idea, scores, neighbors, raw, signals, dinfo),
        }

    # -- pieces ------------------------------------------------------------
    @staticmethod
    def _headline(o, f, m):
        if o >= 65 and m >= 60:
            return "Original and wanted: worth building a prototype now." if f >= 55 else \
                "Original and wanted, but the build is the hard part."
        if o >= 65:
            return "Genuinely new, but demand still needs proving."
        if o < 45 and m >= 60:
            return "Proven demand in a crowded space: win on a sharper angle."
        if o < 45:
            return "Close to existing work: find a distinct wedge before building."
        if f < 45:
            return "Promising, but the technical risk needs de-risking first."
        return "A solid base with clear room to stand apart."

    @staticmethod
    def _summary(result, top, o, f, m):
        s = f"Your idea scores {result['innovation_score']:.0f} out of 100. "
        if top:
            first = top[0]
            s += (f"The closest existing work is {first['title']} ({SOURCE_LABEL[first['source']]}, "
                  f"{_pct(first['similarity'])}% match)")
            if len(top) > 1:
                s += f", followed by {top[1]['title']}"
            s += ". "
        s += ("Originality is the standout. " if o >= max(f, m) else
              "Feasibility is the strongest dimension: this is buildable. " if f >= max(o, m) else
              "Market demand is the strongest signal. ")
        weakest = min((o, "originality"), (f, "feasibility"), (m, "market demand"))
        s += f"The main area to work on is {weakest[1]} ({weakest[0]:.0f}/100)."
        return s

    @staticmethod
    def _points(scores, positive: bool):
        """Net each feature's SHAP impact across the three models, weighted like
        the Innovation Score, so a feature lands in strengths or risks, never both."""
        from .models import WEIGHTS

        net: dict[str, float] = {}
        for key, sub in scores.items():
            for c in sub["contributions"]:
                net[c["feature"]] = net.get(c["feature"], 0.0) + c["impact"] * WEIGHTS[key]
        items = sorted(net.items(), key=lambda kv: -kv[1] if positive else kv[1])
        out = []
        for feat, impact in items:
            if (positive and impact < 0.4) or (not positive and impact > -0.4):
                break
            if feat not in PHRASES:
                continue
            out.append(f"{PHRASES[feat][0 if positive else 1]} ({'+' if impact > 0 else '−'}{abs(impact):.1f} to innovation score)")
            if len(out) == 4:
                break
        if not out:
            out.append("No single factor dominates, so the scores reflect a balanced profile." if positive
                       else "No major risk factor stands out in the models.")
        return out

    @staticmethod
    def _missing(text, neighbors):
        idea_toks = set(T.tokens(text))
        idea_stems = {T.stem(t) for t in idea_toks}
        weight: Counter = Counter()
        owners: dict[str, list[str]] = {}
        for nb in neighbors[:10]:
            if nb["similarity"] < 0.35:  # too loosely related to set expectations
                continue
            for tag in nb["tags"]:
                if tag in K.GENERIC_TAGS:
                    continue
                if any(T.stem(tok) in idea_stems for tok in T.tokens(tag) if len(tok) > 3):
                    continue
                if TAG_SYNONYMS.get(tag, set()) & idea_toks:
                    continue
                weight[tag] += nb["similarity"]
                owners.setdefault(tag, []).append(nb["title"])
        out = []
        for tag, _ in weight.most_common(5):
            names = owners[tag][:2]
            who = " and ".join(names)
            out.append({"feature": pretty_tag(tag),
                        "why": f"Offered by {who}, {'two of' if len(names) > 1 else 'one of'} your closest matches."})
        return out

    @staticmethod
    def _users(dinfo, category):
        users = dinfo["users"]
        order = [users[2], users[0], users[1]] if category == "research" else users
        return [{"segment": s, "description": d, "priority": "primary" if i == 0 else "secondary"}
                for i, (s, d) in enumerate(order)]

    @staticmethod
    def _complexity(f, raw, signals):
        hard = raw["technical_complexity"] > 0.3 or {"iot", "robotics", "blockchain"} & signals
        if f >= 68 and not hard:
            level, months, team = "low", [2, 4], "2–3 people (full-stack + designer)"
        elif f >= 48:
            level, months, team = "medium", [4, 8], "3–5 people (full-stack, ML engineer, designer)"
        else:
            level, months, team = "high", [9, 18], "6–10 people including domain specialists"
        drivers = []
        if raw["technical_complexity"] > 0.3:
            drivers.append("hard-technology components")
        if raw["regulatory_risk"] > 0.3:
            drivers.append("compliance work")
        if raw["ai_dependency"] > 0.5:
            drivers.append("data collection and model evaluation")
        rationale = "Estimated from the feasibility model. " + (
            f"Most of the effort goes into {', '.join(drivers)}." if drivers else "No unusually hard components were detected.")
        if raw["repo_share"] > 0.2:
            rationale += " Existing open-source components can shorten the build."
        return {"level": level, "months_estimate": months, "team_size": team, "rationale": rationale}

    @staticmethod
    def _stack(signals, category):
        keys = ["frontend_mobile" if "mobile" in signals else "frontend_web", "backend", "db"]
        if "computer_vision" in signals:
            keys.append("cv")
        if "llm" in signals:
            keys.append("llm")
        elif "nlp" in signals:
            keys.append("nlp")
        if {"forecasting"} & signals or ("ml" in signals and "computer_vision" not in signals and "nlp" not in signals):
            keys.append("forecast")
        if "recommendation" in signals:
            keys.append("recsys")
        if "search" in signals or "llm" in signals:
            keys.append("vector")
        for sig, key in [("iot", "iot"), ("geo", "geo"), ("voice", "voice"), ("blockchain", "blockchain"),
                         ("payments", "payments"), ("realtime", "realtime"), ("ar_vr", "ar")]:
            if sig in signals:
                keys.append(key)
        keys.append("infra")
        seen, out = set(), []
        for k in keys:
            if k in seen:
                continue
            seen.add(k)
            layer, choices, note = K.STACK[k]
            out.append({"layer": layer, "choices": choices, "note": note})
        return out[:8]

    @staticmethod
    def _revenue(category, domain, signals):
        fit = dict(K.REVENUE_BY_CATEGORY.get(category, K.REVENUE_BY_CATEGORY["startup"]))
        for k, v in K.REVENUE_DOMAIN_BONUS.get(domain, {}).items():
            fit[k] = fit.get(k, 0) + v
        for sig in signals:
            for k, v in K.REVENUE_SIGNAL_BONUS.get(sig, {}).items():
                fit[k] = fit.get(k, 0) + v
        ranked = sorted(fit.items(), key=lambda kv: -kv[1])[:4]
        return [{"model": K.REVENUE_MODELS[k][0], "fit": round(min(0.97, max(0.05, v)), 2),
                 "description": K.REVENUE_MODELS[k][1]} for k, v in ranked]

    def _canvas(self, idea, dinfo, signals, domain):
        segments = [s for s, _ in dinfo["users"]]
        revenue = [r["model"] for r in self._revenue(idea["category"], domain, signals)[:3]]
        activities = ["Product development and fast iteration with pilot users"]
        if {"ml", "computer_vision", "nlp", "llm"} & signals:
            activities.append("Collecting data, training and evaluating models")
        if "iot" in signals or "robotics" in signals:
            activities.append("Hardware prototyping and manufacturing partnerships")
        if "marketplace" in signals:
            activities.append("Balancing supply and demand on both sides")
        activities.append("Customer discovery and onboarding")
        resources = ["Product and engineering team"]
        if {"ml", "computer_vision", "nlp", "llm"} & signals:
            resources.append("Proprietary labelled data and trained models")
        resources += ["Domain expertise and advisors", "Early pilot customers as references"]
        costs = ["Engineering salaries", "Cloud hosting and inference"]
        if "iot" in signals or "robotics" in signals:
            costs.append("Hardware components and certification")
        costs += ["Customer acquisition and partnerships", "Compliance and legal"]
        title = idea["title"].rstrip(".")
        return {
            "key_partners": dinfo["partners"][:4],
            "key_activities": activities[:4],
            "key_resources": resources[:4],
            "value_propositions": [f"{title}: solves the problem end to end for {segments[0].lower()}",
                                   "Saves time and money compared with manual or incumbent options",
                                   "Decisions backed by data rather than guesswork"],
            "customer_relationships": ["Self-serve onboarding with in-app guidance",
                                       "Community and feedback loop with early adopters",
                                       "Dedicated success manager for institutional customers"],
            "channels": dinfo["channels"][:4],
            "customer_segments": segments,
            "cost_structure": costs[:5],
            "revenue_streams": revenue,
        }

    @staticmethod
    def _recommendations(idea, scores, neighbors, raw, signals, dinfo):
        recs = []
        o, f, m = (scores[k]["value"] for k in ("originality", "feasibility", "market_demand"))
        if neighbors:
            first = neighbors[0]
            if o < 60:
                recs.append({"title": f"Define your wedge against {first['title']}",
                             "detail": f"It covers much of the same ground ({_pct(first['similarity'])}% match). "
                                       "Pick one underserved segment, region or workflow where you can be ten times better, "
                                       "and put that in your one-line pitch."})
            else:
                recs.append({"title": "Protect what's new",
                             "detail": f"The closest work, {first['title']}, is only a {_pct(first['similarity'])}% match. "
                                       "Document your novel approach early (a technical write-up or provisional patent) "
                                       "before you publish or demo widely."})
        seg = dinfo["users"][0][0].lower()
        recs.append({"title": "Validate demand with 15 conversations",
                     "detail": f"Interview {seg} this week. Ask how they solve the problem today, what it costs them, "
                               "and whether they'd pre-order or join a pilot. Aim for 5 who commit."})
        if f < 60 or raw["technical_complexity"] > 0.3:
            recs.append({"title": "De-risk the hardest component first",
                         "detail": "Build a throwaway proof of concept of the riskiest technical piece "
                                   "(model accuracy, hardware, or integration) before building the full product."})
        if raw["regulatory_risk"] > 0.3:
            recs.append({"title": "Map the regulatory path",
                         "detail": dinfo["regulation"] + " Talk to one compliance expert before you collect real user data."})
        recs.append({"title": "Ship a narrow MVP in 6 weeks",
                     "detail": "Scope the smallest version that delivers the core outcome for one segment, "
                               "then measure weekly active use and retention rather than sign-ups."})
        if m < 55:
            recs.append({"title": "Find proof that someone will pay",
                         "detail": "Test a landing page with pricing, or run a paid pilot. Low-cost signals like waitlist "
                                   "conversion tell you more than surveys."})
        return recs[:6]


# --------------------------------------------------------------- claude --
class ClaudeExplainer:
    def __init__(self):
        import anthropic

        self.client = anthropic.Anthropic(max_retries=1, timeout=45.0)
        self.name = CLAUDE_MODEL

    def explain(self, idea: dict, result: dict, neighbors: list[dict], raw: dict, draft: dict) -> dict:
        payload = _llm_payload(idea, result, neighbors, raw, draft)
        system = SYSTEM_PROMPT
        response = self.client.messages.parse(
            model=CLAUDE_MODEL,
            max_tokens=16000,
            system=system,
            messages=[{"role": "user", "content": json.dumps(payload)}],
            output_format=Insights,
        )
        if response.stop_reason == "refusal" or response.parsed_output is None:
            raise RuntimeError(f"no parsed output (stop_reason={response.stop_reason})")
        return response.parsed_output.model_dump()


# ----------------------------------------------------------------- groq --
GROQ_MODEL = os.environ.get("IDEAFORGE_GROQ_MODEL", "openai/gpt-oss-120b")
GROQ_FALLBACK_MODEL = os.environ.get("IDEAFORGE_GROQ_FALLBACK_MODEL", "openai/gpt-oss-20b")
GROQ_URL = "https://api.groq.com/openai/v1/chat/completions"


class GroqExplainer:
    """Groq-hosted open model via its OpenAI-compatible REST API, JSON mode,
    validated against the Insights schema."""

    def __init__(self, api_key: str):
        import httpx

        self.http = httpx.Client(timeout=40.0, headers={"Authorization": f"Bearer {api_key}"})
        self.name = f"{GROQ_MODEL} on Groq"

    def explain(self, idea: dict, result: dict, neighbors: list[dict], raw: dict, draft: dict) -> dict:
        payload = _llm_payload(idea, result, neighbors, raw, draft)
        schema = json.dumps(Insights.model_json_schema())
        body = {
            "model": GROQ_MODEL,
            "temperature": 0.4,
            "reasoning_effort": "low",
            "response_format": {"type": "json_object"},
            "messages": [
                {"role": "system", "content": SYSTEM_PROMPT + " Reply with one JSON object that matches this JSON Schema "
                                              "exactly, with no extra keys and no prose outside the JSON: " + schema},
                {"role": "user", "content": json.dumps(payload)},
            ],
        }
        res = self.http.post(GROQ_URL, json=body)
        if res.status_code == 429 and GROQ_FALLBACK_MODEL != GROQ_MODEL:
            # Free-tier limits are per model, so a smaller model usually still has quota.
            res = self.http.post(GROQ_URL, json={**body, "model": GROQ_FALLBACK_MODEL})
        res.raise_for_status()
        content = res.json()["choices"][0]["message"]["content"]
        return Insights.model_validate_json(content).model_dump()


SYSTEM_PROMPT = (
    "You are the explanation layer of IdeaForge AI, an innovation validation platform. "
    "Gradient-boosted models have already scored the idea; you never change or re-derive the scores. "
    "Write insights that explain those scores to a student or founder in plain, specific language. "
    "Refer to similar existing work by name and to the SHAP contributions when saying why a score is high or low. "
    "Improve on the template draft: keep its structure, make every item specific to this idea, and don't invent facts "
    "about named companies beyond what the provided summaries say. Use sentence case, no marketing language."
)


def _llm_payload(idea, result, neighbors, raw, draft) -> dict:
    # Kept compact: free-tier LLM APIs limit tokens per minute.
    scores = {
        k: {"value": v["value"], "band": v["band"],
            "top_factors": [{"label": c["label"], "impact": c["impact"]} for c in v["contributions"][:5]]}
        for k, v in result["scores"].items()
    }
    return {
        "idea": idea,
        "innovation_score": result["innovation_score"],
        "scores": scores,
        "similar_existing_work": [
            {k: nb[k] for k in ("title", "source", "org", "year", "summary", "similarity")}
            for nb in neighbors[:6]
        ],
        "inferred_domain": raw["_domain"],
        "template_draft": draft,
    }


class Explainer:
    """Groq or Claude when configured, template otherwise; always falls back safely."""

    def __init__(self):
        self.template = TemplateExplainer()
        self.llm = None
        if os.environ.get("IDEAFORGE_DISABLE_LLM") == "1":
            return
        try:
            if os.environ.get("GROQ_API_KEY"):
                self.llm = GroqExplainer(os.environ["GROQ_API_KEY"])
            elif os.environ.get("ANTHROPIC_API_KEY"):
                self.llm = ClaudeExplainer()
        except Exception as exc:  # SDK missing or misconfigured
            print(f"[explainer] LLM disabled: {exc}")

    # Kept for /health.
    @property
    def claude(self):
        return self.llm

    def explain(self, idea, result, neighbors, raw) -> tuple[dict, str]:
        draft = self.template.explain(idea, result, neighbors, raw)
        if self.llm is None:
            return draft, "template"
        try:
            return self.llm.explain(idea, result, neighbors, raw, draft), self.llm.name
        except Exception as exc:
            print(f"[explainer] {self.llm.name} failed, using template: {exc.__class__.__name__}: {exc}")
            return draft, "template (LLM unavailable)"
