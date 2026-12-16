"""Peringkat rumah sakit.

Urutan prioritas:
1. Rumah sakit harus menyediakan layanan yang diminta (filter keras, tidak pernah "dikalahkan" skor).
2. Rumah sakit yang saat ini melapor "penuh" ditaruh setelah yang lain.
3. Sisanya diurutkan oleh model AI buatan sendiri (app/ml): conditional logit yang dilatih di
   skenario Medan. Data yang kosong dianggap netral. Alasan setiap saran dihitung dari kontribusi fitur.
"""

from __future__ import annotations

from .catalog import is_emergency_text, match_service, normalize
from .config import Settings
from .ml import Candidate, HospitalRanker
from .ml.features import travel_minutes
from .repository import FacilityRepository
from .routing import Leg, RoutingService, haversine_km
from .schemas import Facility, Point, RankedFacility, RecommendRequest, RecommendResponse


class Recommender:
    def __init__(self, settings: Settings, repository: FacilityRepository, routing: RoutingService):
        self.settings = settings
        self.repository = repository
        self.routing = routing
        self.ai = HospitalRanker()

    def rank(self, facilities: list[Facility], origin: Point | None) -> tuple[list[RankedFacility], str]:
        legs, status = self.routing.legs(origin, [(f.id, f.lat, f.lon) for f in facilities])
        ranked = []
        for facility in facilities:
            leg: Leg | None = legs.get(facility.id)
            ranked.append(RankedFacility(
                **facility.model_dump(),
                distance_km=leg.distance_km if leg else None,
                distance_is_road=leg.is_road if leg else False,
                travel_minutes=leg.minutes if leg else None,
            ))
        return ranked, status

    @staticmethod
    def candidate(f: RankedFacility) -> Candidate:
        a = f.availability
        ratio = None
        if not a.is_stale and a.beds_total and a.beds_available is not None:
            ratio = a.beds_available / a.beds_total
        return Candidate(
            id=f.id, distance_km=f.distance_km, is_road=f.distance_is_road, minutes=f.travel_minutes,
            bed_ratio=ratio, status=a.status, rating=f.rating.value if f.rating else None, kelas=f.kelas,
            n_services=len(f.services), has_igd="emergency" in f.services)

    def apply_ai(self, items: list[RankedFacility], urgent: bool) -> None:
        """Isi ai_score, ai_rank, alasan dan perkiraan waktu tempuh."""
        candidates = [self.candidate(f) for f in items]
        for f, c, scored in zip(items, candidates, self.ai.score(candidates, urgent)):
            f.ai_utility = scored.utility
            f.ai_rank = scored.rank
            f.ai_score = None if scored.probability is None else round(scored.probability * 100)
            f.reasons = scored.reasons
            minutes = travel_minutes(c)
            f.estimated_minutes = None if minutes is None else max(1, round(minutes))

    def sort(self, items: list[RankedFacility], key: str, emergency: bool) -> list[RankedFacility]:
        far = float("inf")

        def distance(f: RankedFacility) -> float:
            return far if f.distance_km is None else f.distance_km

        def minutes(f: RankedFacility) -> float:
            return far if f.travel_minutes is None else f.travel_minutes

        if key == "nearest":
            return sorted(items, key=lambda f: (distance(f), f.name))
        if key == "fastest":
            return sorted(items, key=lambda f: (minutes(f), distance(f), f.name))
        if key == "rating":
            return sorted(items, key=lambda f: (-(f.rating.value if f.rating else -1), distance(f)))
        # "recommended" dan darurat: urutan model AI; rumah sakit yang melapor penuh selalu di belakang
        return sorted(items, key=lambda f: (f.availability.status == "full", -(f.ai_utility or 0.0), f.name))

    def recommend(self, request: RecommendRequest) -> RecommendResponse:
        query = (request.query or "").strip()
        service = request.service or (match_service(query) if query else None)
        emergency = service == "emergency" or bool(query and is_emergency_text(query))
        notices: list[str] = []
        if emergency:
            service = "emergency"

        everything = self.repository.all()
        if service:
            matching = [f for f in everything if service in f.services]
        elif query:
            needle = normalize(query)
            matching = [f for f in everything
                        if needle and needle in normalize(f"{f.name} {f.area or ''} {f.address or ''}")]
            if not matching:
                notices.append(f"“{query}” tidak cocok dengan layanan atau nama rumah sakit. Coba pilih salah satu layanan.")
        else:
            matching = everything

        ranked, routing_status = self.rank(matching, request.origin)
        self.apply_ai(ranked, emergency)

        def passes(f: RankedFacility) -> bool:
            if emergency:
                return True  # filters never hide emergency departments
            if request.facility_type and f.type != request.facility_type:
                return False
            if (request.max_distance_km and f.distance_km is not None
                    and f.distance_km > request.max_distance_km):
                return False
            if request.availability and f.availability.status not in request.availability:
                return False
            if request.min_rating and (f.rating is None or f.rating.value < request.min_rating):
                return False
            return True

        results = self.sort([f for f in ranked if passes(f)], request.sort, emergency)

        alternatives: list[RankedFacility] = []
        if ranked and (not results or all(f.availability.status == "full" for f in results)):
            shown = {f.id for f in results}
            others = [f for f in ranked if f.id not in shown and f.availability.status != "full"]
            alternatives = self.sort(others, "recommended", False)[:3]

        # Skor AI dihitung ulang di antara daftar yang benar-benar ditampilkan, agar persentasenya konsisten.
        self.apply_ai(results, emergency)
        self.apply_ai(alternatives, emergency)
        results = self.sort(results, request.sort, emergency)

        if emergency:
            notices.append("Hasil darurat diurutkan oleh AI dengan bobot terbesar pada waktu tempuh. Filter tidak dipakai."
                           if request.origin else
                           "Atur lokasi Anda agar IGD terdekat bisa diurutkan. Filter tidak dipakai.")
        if routing_status == "failed":
            notices.append("Server rute tidak menjawab, jadi waktu tempuh hanya perkiraan dari jarak.")
        if request.sort == "fastest" and not any(f.travel_minutes for f in results):
            notices.append("Waktu tempuh dari server rute belum tersedia, jadi hasil diurutkan menurut jarak.")

        return RecommendResponse(
            results=results,
            alternatives=alternatives,
            matched_service=service,
            emergency=emergency,
            routing_status=routing_status,
            data_mode=self.settings.data_source,
            notices=notices,
        )

    def context(self, facility: Facility, origin: Point | None) -> tuple[RankedFacility, list[RankedFacility], str]:
        """Rumah sakit beserta detail perjalanan, ditambah rumah sakit lain terdekat dengan layanan sama."""
        others = [f for f in self.repository.all()
                  if f.id != facility.id and set(f.services) & set(facility.services)]
        ranked, status = self.rank([facility, *others], origin)
        self.apply_ai(ranked, False)
        current, rest = ranked[0], ranked[1:]
        here = Point(lat=facility.lat, lon=facility.lon)

        def key(f: RankedFacility):
            shared = len(set(f.services) & set(facility.services))
            return (f.availability.status == "full", f.type != facility.type,
                    haversine_km(here, f.lat, f.lon), -shared)

        return current, sorted(rest, key=key)[:3], status
