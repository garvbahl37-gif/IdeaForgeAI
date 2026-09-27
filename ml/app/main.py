"""FastAPI service exposing the IdeaForge ML pipeline."""
from __future__ import annotations

from contextlib import asynccontextmanager
from typing import Literal, Optional

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from .engine import Engine

state: dict = {}


@asynccontextmanager
async def lifespan(_: FastAPI):
    engine()
    yield


app = FastAPI(title="IdeaForge ML", version="1.0.0", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])


def engine() -> Engine:
    # Loaded lazily too, for serverless runtimes that skip ASGI lifespan events.
    if "engine" not in state:
        state["engine"] = Engine.load()
    return state["engine"]


class SearchIn(BaseModel):
    text: str
    k: int = Field(default=8, ge=1, le=25)


class EvaluateIn(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    description: str
    category: Literal["startup", "research", "product"] = "startup"
    domain: Optional[str] = None


def _require_text(text: str, what: str):
    if len(text.strip()) < 20:
        raise HTTPException(422, f"The {what} needs at least 20 characters to compare against existing work.")


@app.get("/health")
def health():
    e = engine()
    return {"status": "ok", "corpus_size": len(e.corpus), "embedder": e.embedder.name,
            "models": [e.models.descriptions[t] for t in ("originality", "feasibility", "market_demand")],
            "explainer": e.explainer.claude.name if e.explainer.claude else "template"}


@app.get("/metrics")
def metrics():
    return engine().metrics


@app.get("/corpus/map")
def corpus_map():
    return {"points": engine().corpus_map()}


@app.post("/search")
def search(body: SearchIn):
    _require_text(body.text, "text")
    return engine().search(body.text, body.k)


@app.post("/evaluate")
def evaluate(body: EvaluateIn):
    _require_text(body.description, "description")
    return engine().evaluate(body.title, body.description, body.category, body.domain)
