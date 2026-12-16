from __future__ import annotations

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

FacilityType = Literal["hospital", "clinic", "community_health", "laboratory", "pharmacy"]
Status = Literal["available", "limited", "full", "unknown"]
SortKey = Literal["recommended", "nearest", "fastest", "rating"]
RoutingStatus = Literal["ok", "not_configured", "failed", "no_origin"]


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


# ---------- Source records ----------


class AvailabilityRecord(Strict):
    status: Status
    source: str = Field(min_length=1)
    updated_at: datetime | None = None
    minutes_ago: int | None = Field(default=None, ge=0, description="Hanya untuk data bawaan")
    beds_available: int | None = Field(default=None, ge=0)
    beds_total: int | None = Field(default=None, gt=0)


class Rating(Strict):
    value: float = Field(ge=0, le=5)
    count: int = Field(ge=1)
    source: str = Field(min_length=1)


class FacilityRecord(Strict):
    id: str = Field(pattern=r"^[a-z0-9-]{1,64}$")
    name: str
    type: FacilityType
    address: str | None = None
    area: str | None = None
    city: str | None = None
    kelas: Literal["A", "B", "C", "D"] | None = None
    lat: float = Field(ge=-90, le=90)
    lon: float = Field(ge=-180, le=180)
    services: list[str]
    phone: str | None = None
    website: str | None = Field(default=None, pattern=r"^https?://")
    hours: str | None = None
    availability: AvailabilityRecord | None = None
    rating: Rating | None = None


# ---------- API responses ----------


class Availability(BaseModel):
    status: Status  # "unknown" whenever the report is missing or stale
    reported_status: Status | None = None
    updated_at: datetime | None = None
    is_stale: bool = False
    source: str | None = None
    beds_available: int | None = None
    beds_total: int | None = None


class Facility(BaseModel):
    id: str
    name: str
    type: FacilityType
    address: str | None
    area: str | None
    city: str | None
    kelas: str | None
    lat: float
    lon: float
    services: list[str]
    phone: str | None
    website: str | None
    hours: str | None
    availability: Availability
    rating: Rating | None


class RankedFacility(Facility):
    distance_km: float | None = None
    distance_is_road: bool = False
    travel_minutes: int | None = None
    estimated_minutes: int | None = None  # perkiraan dari jarak jika server rute tidak terpasang
    ai_score: int | None = None  # kecocokan (%) menurut model AI, hanya untuk 5 teratas
    ai_rank: int | None = None
    ai_utility: float | None = Field(default=None, exclude=True)
    reasons: list[str] = []


class RecommendResponse(BaseModel):
    results: list[RankedFacility]
    alternatives: list[RankedFacility] = []
    matched_service: str | None
    emergency: bool
    routing_status: RoutingStatus
    data_mode: str
    notices: list[str] = []


class FacilityContext(BaseModel):
    facility: RankedFacility
    alternatives: list[RankedFacility]
    routing_status: RoutingStatus


# ---------- API requests ----------


class Point(Strict):
    lat: float = Field(ge=-90, le=90)
    lon: float = Field(ge=-180, le=180)


class RecommendRequest(Strict):
    query: str | None = Field(default=None, max_length=160)
    service: str | None = Field(default=None, max_length=40)
    facility_type: FacilityType | None = None
    origin: Point | None = None
    max_distance_km: float | None = Field(default=None, gt=0, le=200)
    availability: list[Status] | None = None
    min_rating: float | None = Field(default=None, ge=0, le=5)
    sort: SortKey = "recommended"


class ContextRequest(Strict):
    origin: Point | None = None


class ChatMessage(Strict):
    role: Literal["user", "assistant"]
    content: str = Field(min_length=1, max_length=2000)


class ChatRequest(Strict):
    messages: list[ChatMessage] = Field(min_length=1, max_length=20)
    origin: Point | None = None


class Intent(BaseModel):
    service: str | None = None
    facility_type: FacilityType | None = None
    location_preference: str | None = None
    max_distance_km: float | None = None
    requirements: list[str] = []
    next_action: Literal["search", "ask_location", "ask_clarification", "emergency", "none"] = "none"


class ChatResponse(BaseModel):
    mode: Literal["ai", "fallback", "emergency", "off_topic"]
    reply: str
    intent: Intent
    facilities: list[RankedFacility] = []
    notice: str | None = None


class Review(BaseModel):
    id: int
    rating: int
    comment: str
    created_at: datetime


class ReviewList(BaseModel):
    verified: list[Review] = []  # no verification source is connected
    unverified: list[Review]


class ReviewIn(Strict):
    rating: int = Field(ge=1, le=5)
    comment: str = Field(min_length=10, max_length=600)
    author_token: str = Field(min_length=16, max_length=64, pattern=r"^[A-Za-z0-9-]+$")
