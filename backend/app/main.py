from __future__ import annotations

import logging
import sqlite3
import time
from collections import defaultdict, deque

from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .assistant import Assistant
import json

from .catalog import SERVICES
from .ml.features import FEATURE_LABELS
from .ml.model import WEIGHTS_FILE
from .config import Settings, load_settings
from .recommendation import Recommender
from .repository import FacilityRepository
from .reviews import DuplicateReview, ReviewStore
from .routing import RoutingService
from .schemas import (Availability, ChatRequest, ChatResponse, ContextRequest, Facility, FacilityContext,
                      FacilityType, RecommendRequest, RecommendResponse, Review, ReviewIn, ReviewList)

log = logging.getLogger("careroute")


class RateLimiter:
    """Per-client sliding window, in memory. Use a shared store behind multiple workers."""

    def __init__(self, limit: int, window_seconds: int = 60):
        self.limit, self.window = limit, window_seconds
        self.hits: dict[str, deque[float]] = defaultdict(deque)

    def __call__(self, request: Request) -> None:
        now = time.monotonic()
        hits = self.hits[request.client.host if request.client else "unknown"]
        while hits and now - hits[0] > self.window:
            hits.popleft()
        if len(hits) >= self.limit:
            raise HTTPException(429, "Terlalu banyak permintaan. Tunggu semenit lalu coba lagi.")
        hits.append(now)


def create_app(settings: Settings | None = None) -> FastAPI:
    settings = settings or load_settings()
    repository = FacilityRepository(settings)
    recommender = Recommender(settings, repository, RoutingService(settings))
    assistant = Assistant(settings, recommender)
    reviews = ReviewStore(settings.reviews_db_path)

    # Di produksi, halaman dokumentasi otomatis dimatikan agar struktur API tidak dipajang ke publik.
    docs = {"docs_url": None, "redoc_url": None, "openapi_url": None} if settings.production else {}
    app = FastAPI(title="CareRoute API", version="0.2.0", **docs)
    app.state.assistant = assistant
    app.state.recommender = recommender
    app.add_middleware(
        CORSMiddleware,
        allow_origins=list(settings.allowed_origins),
        allow_methods=["GET", "POST"],
        allow_headers=["Content-Type"],
    )

    @app.exception_handler(RequestValidationError)
    def invalid_request(_: Request, exc: RequestValidationError):
        # Do not echo submitted values back: they may hold health or location details.
        errors = [{"field": ".".join(str(p) for p in e["loc"][1:]), "message": e["msg"]} for e in exc.errors()]
        return JSONResponse({"detail": "Sebagian data yang dikirim tidak valid.", "errors": errors}, 422)

    def find(facility_id: str) -> Facility:
        facility = repository.get(facility_id)
        if facility is None:
            raise HTTPException(404, "Rumah sakit tidak ditemukan.")
        return facility

    @app.get("/api/meta")
    def meta():
        facilities = repository.all()
        return {
            "data_mode": settings.data_source,
            "ai_model": "Model rekomendasi buatan sendiri (conditional logit)",
            "has_ratings": any(f.rating for f in facilities),
            "has_availability": any(f.availability.reported_status for f in facilities),
            "services": [{"id": key, "label": value["label"]} for key, value in SERVICES.items()],
            "ai_available": assistant.provider is not None,
            "routing_available": bool(settings.routing_url),
            "emergency_numbers": list(settings.emergency_numbers),
            "stale_after_minutes": settings.stale_after_minutes,
        }

    @app.get("/api/model")
    def model_info():
        """Bobot hasil pelatihan model AI, untuk transparansi dan presentasi."""
        raw = json.loads(WEIGHTS_FILE.read_text(encoding="utf-8"))
        return {
            "algorithm": "Conditional logit (regresi softmax atas daftar kandidat), dibuat sendiri",
            "features": [{"name": n, "label": FEATURE_LABELS.get(n, n), "weight": round(w, 3)}
                         for n, w in zip(raw["feature_names"], raw["weights"])],
            "metrics": raw.get("metrics"),
            "note": raw.get("note"),
        }

    @app.get("/api/facilities", response_model=list[Facility])
    def list_facilities(type: FacilityType | None = None, service: str | None = None):
        return [f for f in repository.all()
                if (type is None or f.type == type) and (service is None or service in f.services)]

    @app.post("/api/facilities/recommend", response_model=RecommendResponse)
    def recommend(body: RecommendRequest):
        if body.service and body.service not in SERVICES:
            raise HTTPException(422, "Layanan tidak dikenal.")
        return recommender.recommend(body)

    @app.get("/api/facilities/{facility_id}", response_model=Facility)
    def facility_detail(facility_id: str):
        return find(facility_id)

    @app.post("/api/facilities/{facility_id}/context", response_model=FacilityContext)
    def facility_context(facility_id: str, body: ContextRequest):
        current, alternatives, status = recommender.context(find(facility_id), body.origin)
        return FacilityContext(facility=current, alternatives=alternatives, routing_status=status)

    @app.get("/api/facilities/{facility_id}/availability", response_model=Availability)
    def facility_availability(facility_id: str):
        return find(facility_id).availability

    @app.get("/api/facilities/{facility_id}/reviews", response_model=ReviewList)
    def list_reviews(facility_id: str):
        find(facility_id)
        try:
            return ReviewList(unverified=reviews.list(facility_id))
        except sqlite3.Error:
            log.exception("Could not read reviews")
            raise HTTPException(503, "Ulasan sedang tidak tersedia.")

    @app.post("/api/facilities/{facility_id}/reviews", response_model=Review, status_code=201,
              dependencies=[Depends(RateLimiter(5))])
    def add_review(facility_id: str, body: ReviewIn):
        find(facility_id)
        if len(body.comment.strip()) < 10:
            raise HTTPException(422, "Tulis minimal 10 karakter.")
        try:
            return reviews.add(facility_id, body)
        except DuplicateReview:
            raise HTTPException(409, "Browser ini sudah memberi ulasan untuk rumah sakit ini.")
        except sqlite3.Error:
            log.exception("Could not save review")
            raise HTTPException(503, "Ulasan Anda belum tersimpan. Coba lagi nanti.")

    @app.post("/api/chat", response_model=ChatResponse, dependencies=[Depends(RateLimiter(20))])
    def chat(body: ChatRequest):
        return assistant.respond(body)

    return app


app = create_app()
