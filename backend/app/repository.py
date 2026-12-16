"""Facility data access. Swap this class to connect a database or a hospital integration."""

from __future__ import annotations

import json
from datetime import datetime, timedelta, timezone
from pathlib import Path

from .catalog import SERVICES
from .config import ConfigError, Settings
from .schemas import Availability, Facility, FacilityRecord

BUNDLED_FILE = Path(__file__).resolve().parent / "data" / "hospitals_id.json"


class FacilityRepository:
    def __init__(self, settings: Settings):
        self.settings = settings
        self.is_bundled = settings.data_source == "bundled"
        path = BUNDLED_FILE if self.is_bundled else settings.facility_data_file
        self._records = self._load(path)

    def _load(self, path: Path | None) -> dict[str, FacilityRecord]:
        try:
            raw = json.loads(Path(path).read_text(encoding="utf-8"))
            records = [FacilityRecord.model_validate(item) for item in raw]
        except (OSError, TypeError, ValueError) as exc:
            raise ConfigError(f"Could not load facility data from {path}: {exc}") from exc

        loaded_at = datetime.now(timezone.utc)
        by_id: dict[str, FacilityRecord] = {}
        for record in records:
            if record.id in by_id:
                raise ConfigError(f"Duplicate facility id: {record.id}")
            unknown = set(record.services) - SERVICES.keys()
            if unknown:
                raise ConfigError(f"{record.id}: unknown service ids {sorted(unknown)}")
            report = record.availability
            if report and report.minutes_ago is not None:
                # Usia relatif hanya ada agar cap waktu data bawaan tidak berumur berbulan-bulan.
                if not self.is_bundled:
                    raise ConfigError(f"{record.id}: minutes_ago hanya boleh pada data bawaan")
                report.updated_at = loaded_at - timedelta(minutes=report.minutes_ago)
            if report and report.updated_at and report.updated_at.tzinfo is None:
                report.updated_at = report.updated_at.replace(tzinfo=timezone.utc)
            by_id[record.id] = record
        return by_id

    def _availability(self, record: FacilityRecord, now: datetime) -> Availability:
        report = record.availability
        if report is None:
            return Availability(status="unknown")
        stale = report.updated_at is None or (
            now - report.updated_at > timedelta(minutes=self.settings.stale_after_minutes)
        )
        return Availability(
            status="unknown" if stale else report.status,
            reported_status=report.status,
            updated_at=report.updated_at,
            is_stale=stale,
            source=report.source,
            beds_available=report.beds_available,
            beds_total=report.beds_total,
        )

    def _view(self, record: FacilityRecord, now: datetime) -> Facility:
        return Facility(
            **record.model_dump(exclude={"availability", "rating"}),
            availability=self._availability(record, now),
            rating=record.rating,
        )

    def all(self) -> list[Facility]:
        now = datetime.now(timezone.utc)
        return [self._view(record, now) for record in self._records.values()]

    def get(self, facility_id: str) -> Facility | None:
        record = self._records.get(facility_id)
        return self._view(record, datetime.now(timezone.utc)) if record else None
