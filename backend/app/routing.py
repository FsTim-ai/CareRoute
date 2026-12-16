"""Distances and driving times. Travel time is only reported when a routing server answers."""

from __future__ import annotations

import logging
import math
from dataclasses import dataclass

import httpx

from .config import Settings
from .schemas import Point, RoutingStatus

log = logging.getLogger("careroute")
MAX_DESTINATIONS = 60


@dataclass
class Leg:
    distance_km: float
    is_road: bool = False
    minutes: int | None = None


def haversine_km(a: Point, lat: float, lon: float) -> float:
    d_lat = math.radians(lat - a.lat)
    d_lon = math.radians(lon - a.lon)
    h = (math.sin(d_lat / 2) ** 2
         + math.cos(math.radians(a.lat)) * math.cos(math.radians(lat)) * math.sin(d_lon / 2) ** 2)
    return 2 * 6371.0 * math.asin(math.sqrt(h))


class RoutingService:
    def __init__(self, settings: Settings, transport: httpx.BaseTransport | None = None):
        self.base_url = settings.routing_url
        self._transport = transport

    def legs(self, origin: Point | None, targets: list[tuple[str, float, float]]) -> tuple[dict[str, Leg], RoutingStatus]:
        """targets are (facility_id, lat, lon)."""
        if origin is None:
            return {}, "no_origin"
        legs = {fid: Leg(round(haversine_km(origin, lat, lon), 1)) for fid, lat, lon in targets}
        if not self.base_url:
            return legs, "not_configured"

        # Only the closest destinations are sent to the routing server.
        nearest = sorted(targets, key=lambda t: legs[t[0]].distance_km)[:MAX_DESTINATIONS]
        if not nearest:
            return legs, "ok"
        coords = ";".join([f"{origin.lon},{origin.lat}", *[f"{lon},{lat}" for _, lat, lon in nearest]])
        try:
            with httpx.Client(timeout=4.0, transport=self._transport) as client:
                response = client.get(
                    f"{self.base_url}/table/v1/driving/{coords}",
                    params={"sources": "0", "annotations": "duration,distance"},
                )
                response.raise_for_status()
                body = response.json()
            durations = body["durations"][0]
            distances = (body.get("distances") or [[None] * len(durations)])[0]
            if len(durations) != len(nearest) + 1:
                raise ValueError("unexpected matrix size")
            for index, (fid, _, _) in enumerate(nearest, start=1):
                if durations[index] is not None:
                    legs[fid].minutes = max(1, round(durations[index] / 60))
                if distances[index] is not None:
                    legs[fid].distance_km = round(distances[index] / 1000, 1)
                    legs[fid].is_road = True
        except (httpx.HTTPError, KeyError, IndexError, TypeError, ValueError) as exc:
            # The URL carries the user's coordinates, so log only the error class.
            log.warning("Routing request failed: %s", type(exc).__name__)
            return legs, "failed"
        return legs, "ok"
