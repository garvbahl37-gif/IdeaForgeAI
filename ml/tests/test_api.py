import pytest
from fastapi.testclient import TestClient

from app.main import app

INSIGHT_KEYS = {"headline", "summary", "strengths", "risks", "missing_features", "target_users", "complexity",
                "tech_stack", "revenue_models", "business_model_canvas", "recommendations"}
CANVAS_KEYS = {"key_partners", "key_activities", "key_resources", "value_propositions", "customer_relationships",
               "channels", "customer_segments", "cost_structure", "revenue_streams"}


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c


def evaluate(client, description, title="Test idea", category="startup"):
    r = client.post("/evaluate", json={"title": title, "description": description, "category": category})
    assert r.status_code == 200, r.text
    return r.json()


def test_health(client):
    body = client.get("/health").json()
    assert body["status"] == "ok" and body["corpus_size"] >= 200
    assert any("XGBoost" in m for m in body["models"]) and any("LightGBM" in m for m in body["models"])


def test_map_points_are_normalised(client):
    points = client.get("/corpus/map").json()["points"]
    assert len(points) >= 200
    assert {p["source"] for p in points} == {"patent", "paper", "startup", "repo"}
    assert all(0 <= p["x"] <= 1 and 0 <= p["y"] <= 1 for p in points)


def test_search_finds_agriculture_neighbour(client):
    body = client.post("/search", json={"text": "AI app that detects crop diseases from leaf photos", "k": 5}).json()
    sims = [n["similarity"] for n in body["neighbors"]]
    assert sims == sorted(sims, reverse=True)
    titles = " ".join(n["title"].lower() for n in body["neighbors"][:3])
    assert "plant" in titles or "plantix" in titles
    assert 0 <= body["query_point"]["x"] <= 1


def test_evaluate_matches_contract(client):
    r = evaluate(client, "A marketplace where farmers rent idle tractors and harvesters to neighbours by the hour, "
                         "with a commission on each booking.")
    assert 0 <= r["innovation_score"] <= 100
    assert r["band"] in {"low", "moderate", "strong", "exceptional"}
    for key in ("originality", "feasibility", "market_demand"):
        sub = r["scores"][key]
        assert 0 <= sub["value"] <= 100
        impacts = [abs(c["impact"]) for c in sub["contributions"]]
        assert impacts == sorted(impacts, reverse=True)
        # SHAP additivity: base + all contributions ≈ value (we only return the top 8).
        assert sub["base"] + sum(c["impact"] for c in sub["contributions"]) == pytest.approx(sub["value"], abs=12)
    assert len(r["similar"]) == 8
    assert sum(r["source_breakdown"].values()) == 25
    assert set(r["insights"]) == INSIGHT_KEYS
    assert set(r["insights"]["business_model_canvas"]) == CANVAS_KEYS
    assert len(r["insights"]["complexity"]["months_estimate"]) == 2
    assert r["model_info"]["corpus_size"] >= 200


def test_derivative_idea_is_less_original(client):
    copy = evaluate(client, "A gamified language learning app with bite-sized lessons, streaks and leaderboards, "
                            "using spaced repetition, free with a premium subscription.")
    novel = evaluate(client, "Insoles with pressure sensors that learn a person's gait and warn family members of "
                             "rising fall risk weeks before a fall, sold through physiotherapists.")
    assert copy["scores"]["originality"]["value"] + 15 < novel["scores"]["originality"]["value"]


def test_short_text_is_rejected(client):
    assert client.post("/evaluate", json={"title": "x", "description": "too short", "category": "startup"}).status_code == 422
    assert client.post("/search", json={"text": "tiny"}).status_code == 422
