import json
from dataclasses import replace

import httpx
import pytest
from fastapi.testclient import TestClient

from app.assistant import Assistant, AssistantError, ModelAnswer
from app.catalog import is_emergency_text, is_health_text, match_service
from app.config import ConfigError, Settings, load_settings
from app.main import create_app
from app.routing import RoutingService
from app.schemas import ChatRequest, Point

HERE = {"lat": 3.5850, "lon": 98.6700}  # Medan Petisah


@pytest.fixture
def settings(tmp_path):
    return Settings(reviews_db_path=tmp_path / "reviews.db")


@pytest.fixture
def app(settings):
    return create_app(settings)


@pytest.fixture
def client(app):
    return TestClient(app)


def recommend(client, **body):
    response = client.post("/api/facilities/recommend", json=body)
    assert response.status_code == 200, response.text
    return response.json()


def ids(items):
    return [f["id"] for f in items]


def test_search_matches_service_and_ai_explains(client):
    data = recommend(client, query="anak saya butuh dokter anak", origin=HERE)
    assert data["matched_service"] == "pediatrics"
    assert all("pediatrics" in f["services"] for f in data["results"])
    first = data["results"][0]
    assert first["ai_rank"] == 1 and first["ai_score"] and first["reasons"]
    scores = [f["ai_score"] for f in data["results"] if f["ai_score"] is not None]
    assert 98 <= sum(scores) <= 102  # peluang di antara 5 teratas berjumlah ~100%
    statuses = [f["availability"]["status"] == "full" for f in data["results"]]
    assert statuses == sorted(statuses)  # yang penuh selalu di belakang


def test_ai_prefers_closer_hospital_when_all_else_equal(client):
    near = recommend(client, service="laboratory", origin=HERE)["results"]
    far_origin = {"lat": 3.5400, "lon": 98.6000}
    other = recommend(client, service="laboratory", origin=far_origin)["results"]
    assert near[0]["distance_km"] <= 3
    assert near[0]["id"] != other[0]["id"]  # lokasi berbeda -> saran berbeda


def test_filters_and_sorting_change_results(client):
    all_labs = recommend(client, service="laboratory", origin=HERE, sort="nearest")["results"]
    distances = [f["distance_km"] for f in all_labs]
    assert distances == sorted(distances)

    near = recommend(client, service="laboratory", origin=HERE, max_distance_km=3)["results"]
    assert 0 < len(near) < len(all_labs)
    assert all(f["distance_km"] <= 3 for f in near)

    rated = recommend(client, service="laboratory", sort="rating", min_rating=4.3)["results"]
    values = [f["rating"]["value"] for f in rated]
    assert values == sorted(values, reverse=True) and min(values) >= 4.3

    available = recommend(client, service="laboratory", availability=["available"])["results"]
    assert available and all(f["availability"]["status"] == "available" for f in available)


def test_all_listed_facilities_are_hospitals_mostly_in_medan(client):
    everything = client.get("/api/facilities").json()
    assert {f["type"] for f in everything} == {"hospital"}
    assert sum(f["city"] == "Medan" for f in everything) >= 15
    assert "demo" not in json.dumps(everything).lower()


def test_missing_and_stale_capacity_are_unknown(settings):
    missing = TestClient(create_app(settings)).get("/api/facilities/sufina-aziz/availability").json()
    assert missing["status"] == "unknown" and missing["reported_status"] is None
    strict = TestClient(create_app(replace(settings, stale_after_minutes=1)))
    stale = strict.get("/api/facilities/rsup-adam-malik/availability").json()
    assert stale["status"] == "unknown" and stale["is_stale"] and stale["reported_status"] is not None


def test_empty_results_offer_alternatives(client):
    data = recommend(client, service="cardiology", origin=HERE, max_distance_km=0.1)
    assert data["results"] == [] and data["alternatives"]
    nothing = recommend(client, query="zzzz unknown thing")
    assert nothing["results"] == [] and nothing["notices"]


def test_emergency_ignores_filters(client):
    data = recommend(client, query="nyeri dada hebat", origin=HERE, facility_type="pharmacy",
                     max_distance_km=0.1, min_rating=5)
    assert data["emergency"] and data["results"]
    assert all("emergency" in f["services"] for f in data["results"])
    assert data["results"][0]["distance_km"] < 15  # IGD yang jauh tidak mengalahkan yang dekat


def test_travel_time_is_estimated_without_routing(client):
    data = recommend(client, service="pharmacy", origin=HERE, sort="fastest")
    assert data["routing_status"] == "not_configured"
    assert all(f["travel_minutes"] is None and f["estimated_minutes"] for f in data["results"])
    assert any("jarak" in n for n in data["notices"])


def test_routing_success_and_failure(settings):
    configured = replace(settings, routing_url="http://router.test")
    ok = httpx.MockTransport(lambda r: httpx.Response(200, json={"durations": [[0, 600]], "distances": [[0, 4200]]}))
    legs, status = RoutingService(configured, ok).legs(Point(**HERE), [("a", 3.59, 98.68)])
    assert status == "ok" and legs["a"].minutes == 10 and legs["a"].distance_km == 4.2 and legs["a"].is_road

    down = httpx.MockTransport(lambda r: httpx.Response(500))
    legs, status = RoutingService(configured, down).legs(Point(**HERE), [("a", 3.59, 98.68)])
    assert status == "failed" and legs["a"].minutes is None


def test_validation_and_not_found(client):
    assert client.get("/api/facilities/nope").status_code == 404
    bad = client.post("/api/facilities/recommend", json={"origin": {"lat": 999, "lon": 0}})
    assert bad.status_code == 422 and "999" not in bad.text
    assert client.post("/api/facilities/recommend", json={"service": "nope"}).status_code == 422


def test_context_returns_alternatives(client):
    data = client.post("/api/facilities/siloam-medan/context", json={"origin": HERE}).json()
    assert data["facility"]["distance_km"] > 0
    assert data["alternatives"] and "siloam-medan" not in ids(data["alternatives"])


def chat_api(client, text, **extra):
    return client.post("/api/chat", json={"messages": [{"role": "user", "content": text}], "origin": HERE, **extra}).json()


def test_chat_fallback_is_labelled(client):
    data = chat_api(client, "Saya perlu tes darah, di mana ya?")
    assert data["mode"] == "fallback" and "Gemini belum terhubung" in data["notice"]
    assert data["intent"]["service"] == "laboratory" and data["facilities"]


def test_chat_refuses_non_health_topics(client):
    for text in ["Siapa presiden pertama Indonesia?", "Buatkan kode Python untuk kalkulator", "resep nasi goreng"]:
        data = chat_api(client, text)
        assert data["mode"] == "off_topic" and data["facilities"] == []
        assert "seputar kesehatan" in data["reply"]


class StubProvider:
    def __init__(self, answer=None, error=False):
        self.result, self.error, self.calls = answer, error, 0

    def answer(self, messages, has_location):
        self.calls += 1
        if self.error:
            raise AssistantError("APITimeoutError")
        return self.result


def chat(assistant, text):
    return assistant.respond(ChatRequest(messages=[{"role": "user", "content": text}]))


def model_answer(**changes):
    base = dict(topic="kesehatan", reply="ok", service="dental", max_distance_km=None,
                next_action="search", possible_emergency=False)
    return ModelAnswer(**{**base, **changes})


def test_chat_ai_failure_and_emergency(app, settings):
    failing = Assistant(settings, app.state.recommender, StubProvider(error=True))
    reply = chat(failing, "Saya butuh dokter gigi")
    assert reply.mode == "fallback" and "tidak menjawab" in reply.notice

    provider = StubProvider(model_answer())
    assistant = Assistant(settings, app.state.recommender, provider)
    assert chat(assistant, "Saya butuh dokter gigi").mode == "ai"
    urgent = chat(assistant, "ayah saya sesak napas")
    assert urgent.mode == "emergency" and "112" in urgent.reply
    assert provider.calls == 1  # darurat tidak menunggu model

    flagged = Assistant(settings, app.state.recommender, StubProvider(model_answer(possible_emergency=True)))
    assert chat(flagged, "ada yang sangat salah").mode == "emergency"


def test_off_topic_model_text_is_discarded(app, settings):
    leaked = model_answer(topic="bukan_kesehatan", reply="Presiden pertama adalah Soekarno.")
    reply = chat(Assistant(settings, app.state.recommender, StubProvider(leaked)), "siapa presiden pertama?")
    assert reply.mode == "off_topic" and "Soekarno" not in reply.reply and reply.facilities == []


def test_reviews_persist_and_reject_duplicates(client):
    url = "/api/facilities/siloam-medan/reviews"
    review = {"rating": 4, "comment": "Short wait and clear signage.", "author_token": "a" * 32}
    assert client.post(url, json=review).status_code == 201
    assert client.post(url, json=review).status_code == 409
    assert client.post(url, json={**review, "rating": 9}).status_code == 422
    listed = client.get(url).json()
    assert len(listed["unverified"]) == 1 and listed["verified"] == []
    assert "author" not in json.dumps(listed)


def test_text_rules():
    assert is_emergency_text("sesak napas sejak tadi")
    assert not is_emergency_text("I need a dental checkup")
    assert match_service("cek darah") == "laboratory"
    assert is_health_text("saya demam dan batuk") and not is_health_text("resep nasi goreng")
    assert match_service("collaboration") is None


def test_config_errors(monkeypatch):
    monkeypatch.setenv("DATA_SOURCE", "file")
    monkeypatch.setenv("FACILITY_DATA_FILE", "")
    with pytest.raises(ConfigError):
        load_settings()
    monkeypatch.setenv("DATA_SOURCE", "bundled")
    monkeypatch.setenv("GEMINI_API_KEY", "")
    assert load_settings().ai_ready is False
    monkeypatch.setenv("GEMINI_API_KEY", "ISI_API_KEY_GEMINI_DI_SINI")
    assert load_settings().ai_ready is False  # nilai contoh belum diganti
    monkeypatch.setenv("GEMINI_API_KEY", "placeholder-not-a-key")
    assert load_settings().ai_ready and "placeholder-not-a-key" not in repr(load_settings())
