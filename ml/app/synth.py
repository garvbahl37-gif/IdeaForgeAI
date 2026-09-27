"""Synthetic training data for the scoring models.

We have no historical ground truth of "how original / feasible / in-demand was
this idea", so the models are trained on idea variants generated from the corpus
and labelled with an expert rubric (below). The rubric encodes the judgement an
innovation analyst applies; the gradient-boosted models learn a smooth,
explainable approximation of it over *real* features computed by the pipeline.
Swap `rubric_labels` for real outcome labels (funding, adoption, citations,
reviewer scores) to retrain on ground truth — nothing else changes.
"""
from __future__ import annotations

import random

import numpy as np

from .features import FEATURE_NAMES

AUDIENCES = ["small farmers", "university students", "freelance designers", "nurses on night shifts",
             "first-time home buyers", "independent restaurants", "visually impaired commuters",
             "high-school teachers", "warehouse managers", "remote software teams", "elderly people living alone",
             "rural clinics", "gig delivery riders", "early-stage founders", "research labs", "city councils",
             "parents of toddlers", "amateur athletes", "small online sellers", "wind farm operators",
             "dental practices", "tenants in shared flats", "museum visitors", "truck fleet owners"]
TECHS = ["computer vision", "a fine-tuned language model", "IoT soil sensors", "satellite imagery", "a mobile app",
         "a recommendation engine", "federated learning", "a Chrome extension", "voice assistants", "a drone fleet",
         "blockchain smart contracts", "AR glasses", "graph neural networks", "a WhatsApp chatbot",
         "wearable sensors", "reinforcement learning", "open government data", "LiDAR scanning",
         "a no-code dashboard", "edge AI on microcontrollers", "speech recognition", "knowledge graphs"]
ACTIONS = ["detect early signs of", "automate paperwork for", "predict demand for", "reduce waste in",
           "match volunteers with", "personalise learning for", "track the carbon footprint of",
           "translate and summarise", "monitor the health of", "schedule and route", "price fairly",
           "verify the authenticity of", "find affordable", "coach better habits in", "simplify compliance for"]
OBJECTS = ["crop diseases", "hospital discharge", "local groceries", "used textbooks", "rental contracts",
           "exam preparation", "shipping containers", "solar panels", "mental wellbeing", "job applications",
           "insurance claims", "event tickets", "municipal potholes", "lab experiments", "pet adoption",
           "coffee supply chains", "sign language lessons", "construction sites", "household energy use",
           "second-hand electronics", "clinical trial recruitment", "podcast episodes"]
EXTRAS = ["It charges a monthly subscription for businesses.", "Revenue comes from a small commission per transaction.",
          "Many of them waste hours on manual work because current tools are expensive.",
          "We will start with a pilot in one city and use public datasets.", "It works offline in low-connectivity areas.",
          "It needs custom hardware and clinical validation before launch.", "It uses an open-source model and existing APIs.",
          "The data comes from patient records, so HIPAA compliance is required.",
          "A freemium tier drives adoption, with premium analytics for institutions.", ""]

SEED_IDEAS = [
    "An app that lets hostel students split grocery bills and plan shared meals to cut food waste.",
    "A browser extension that rewrites dense academic abstracts into plain language for journalists.",
    "Smart insoles that detect early gait changes in elderly people to predict fall risk and alert family.",
    "A marketplace where farmers rent idle tractors and harvesters to neighbours by the hour.",
    "An AI system that reads construction site camera feeds and flags workers without helmets in real time.",
    "A platform that turns lecture recordings into spaced-repetition flashcards automatically.",
    "A carbon-aware scheduler that runs cloud batch jobs when the grid is greenest.",
    "A WhatsApp bot that helps small shop owners keep a digital ledger of customer credit.",
    "A drone that pollinates greenhouse tomatoes using vibration, replacing bumblebee colonies.",
    "A tool that scans GitHub repos and writes onboarding docs for new engineers.",
    "An exchange for surplus hospital medical equipment between clinics in developing countries.",
    "A wearable EEG headband that detects driver micro-sleeps and vibrates to wake them.",
    "A service that matches retirees with startups needing part-time domain mentors.",
    "An app that identifies bird species from their songs and maps biodiversity for researchers.",
    "A blockchain registry for land titles in rural areas to prevent fraud.",
    "A game that teaches children financial literacy through running a virtual lemonade business.",
    "A kitchen camera that tracks what leftovers are in the fridge and suggests recipes before they spoil.",
    "An AI model that predicts which students are likely to drop out and suggests interventions.",
    "A sensor network in sewers that detects disease outbreaks from wastewater.",
    "A legal chatbot that explains tenant rights in regional languages.",
    "A platform for musicians to license stems to game developers with automatic royalty splits.",
    "Solar-powered cold storage lockers for fishermen at small harbours, paid per kilo.",
    "An accessibility layer that describes charts and graphs on websites to screen reader users.",
    "A system that uses satellite data to insure smallholder farmers against drought automatically.",
    "A peer tutoring app that pairs senior and junior students within the same college.",
    "An AR app that overlays assembly instructions on flat-pack furniture parts.",
    "A marketplace for renting professional cameras and lenses between photographers.",
    "An LLM assistant that drafts responses to citizen complaints for municipal staff.",
    "A robot that sorts recyclable waste on conveyor belts using hyperspectral cameras.",
    "A privacy-first period tracking app that stores all data on-device.",
    "A tool that converts handwritten doctor prescriptions into structured digital records.",
    "A job board that verifies employer salary ranges using anonymous employee data.",
    "A system that predicts traffic accidents hotspots from city camera and weather data.",
    "A subscription box of locally grown vegetables with a zero-waste packaging return loop.",
    "A platform that helps researchers find reproducibility issues in published ML papers.",
    "A voice-based farm advisory hotline powered by speech recognition in local dialects.",
    "An EV battery health certificate for the used-car market based on charging data.",
    "A co-living matching app that pairs flatmates by lifestyle and schedule compatibility.",
    "A quantum-safe messaging app for journalists and activists.",
    "A mental health journaling app that detects mood patterns and nudges users to reach out to friends.",
]


def generate_ideas(corpus: list[dict], n: int = 3200, seed: int = 7) -> list[tuple[str, str]]:
    """Return a list of (idea_text, category)."""
    rng = random.Random(seed)
    cats = ["startup", "research", "product"]
    ideas: list[tuple[str, str]] = []

    def sentences(r):
        return [s.strip() for s in r["summary"].split(". ") if s.strip()]

    while len(ideas) < n:
        kind = rng.random()
        if kind < 0.22:  # near-copies of existing work → low originality examples
            r = rng.choice(corpus)
            s = sentences(r)
            opener = rng.choice(["An app that", "A platform that", "A tool that", "A service that", "A system that"])
            body = s[0][0].lower() + s[0][1:]
            txt = f"{opener} works like {r['title'].split('/')[-1]}: {body}. " + " ".join(s[1:2])
        elif kind < 0.47:  # cross-domain splices → varied originality
            a, b = rng.sample(corpus, 2)
            sa, sb = sentences(a), sentences(b)
            txt = f"{sa[0]}. {rng.choice(sb)}. It adds {rng.choice(b['tags'])} and {rng.choice(a['tags'])}."
        elif kind < 0.85:  # templated compositions → broad coverage
            txt = (f"A {rng.choice(['platform', 'mobile app', 'service', 'device', 'system', 'marketplace'])} "
                   f"for {rng.choice(AUDIENCES)} that uses {rng.choice(TECHS)} to {rng.choice(ACTIONS)} "
                   f"{rng.choice(OBJECTS)}.")
        else:  # hand-written seeds
            txt = rng.choice(SEED_IDEAS)
        for _ in range(rng.choice([0, 1, 1, 2])):
            txt += " " + rng.choice(EXTRAS)
        ideas.append((txt.strip(), rng.choice(cats)))
    return ideas


def _sig(x):
    return 1 / (1 + np.exp(-x))


def rubric_labels(X: np.ndarray, seed: int = 11) -> dict[str, np.ndarray]:
    """Expert rubric → 0..100 labels for originality, feasibility and market demand."""
    rng = np.random.default_rng(seed)
    f = {name: X[:, i] for i, name in enumerate(FEATURE_NAMES)}
    ms = np.clip(f["max_similarity"] / 1.3, 0, 1.2)
    m5 = np.clip(f["mean_top5_similarity"] / 1.1, 0, 1.2)
    dens = np.clip(f["neighbourhood_density"] / 8, 0, 1)

    # Originality: distance from the closest work dominates; crowding and novel
    # vocabulary refine it; near-duplicates are punished non-linearly.
    o = (0.92 - 0.42 * ms - 0.2 * m5 - 0.12 * dens + 0.28 * f["term_novelty"] + 0.06 * f["specificity"]
         - 0.18 * np.maximum(0, f["max_similarity"] - 1.1)
         - 0.06 * f["cat_research"] * f["paper_share"])
    # Feasibility: complexity and regulation are the main drags (and compound);
    # open-source building blocks, data and a specific plan help.
    fz = (0.78 - 0.34 * f["technical_complexity"] - 0.16 * f["regulatory_risk"]
          - 0.12 * f["technical_complexity"] * f["regulatory_risk"]
          + 0.14 * f["repo_share"] + 0.1 * f["data_availability"] + 0.08 * f["specificity"]
          - 0.08 * f["ai_dependency"] * (1 - f["data_availability"])
          + 0.04 * f["cat_product"] - 0.05 * f["cat_research"] * f["technical_complexity"])
    # Market demand: big market, recent activity and startup presence validate
    # demand (inverted-U on crowding), clear problem + monetisation help, a
    # near-identical incumbent hurts.
    md = (0.22 + 0.3 * f["market_size_prior"] + 0.16 * f["recent_activity"] + 0.14 * f["startup_share"]
          + 0.14 * f["problem_clarity"] + 0.1 * f["monetization_signal"]
          + 0.28 * dens - 0.3 * dens ** 2
          - 0.22 * np.maximum(0, f["max_similarity"] - 1.05)
          - 0.06 * f["regulatory_risk"] - 0.05 * f["cat_research"])

    def to_score(raw, noise):
        return np.clip(100 * _sig((raw - 0.5) * 4.2) + rng.normal(0, noise, len(raw)), 1, 99)

    return {"originality": to_score(o, 3.5), "feasibility": to_score(fz, 3.5), "market_demand": to_score(md, 4.0)}
