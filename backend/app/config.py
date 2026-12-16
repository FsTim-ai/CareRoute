"""Environment configuration, validated once at startup. Never log secret values."""

from __future__ import annotations

import logging
import os
from dataclasses import dataclass, field
from pathlib import Path

from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parent.parent
DEFAULT_AI_MODEL = "gemini-flash-latest"
log = logging.getLogger("careroute")


class ConfigError(ValueError):
    pass


@dataclass(frozen=True)
class Settings:
    host: str = "127.0.0.1"
    port: int = 8000
    allowed_origins: tuple[str, ...] = ("http://localhost:5173", "http://127.0.0.1:5173")
    data_source: str = "bundled"
    facility_data_file: Path | None = None
    stale_after_minutes: int = 180
    routing_url: str | None = None
    ai_api_key: str | None = field(default=None, repr=False)
    ai_model: str = DEFAULT_AI_MODEL
    ai_timeout_seconds: float = 30.0
    reviews_db_path: Path = BACKEND_DIR / "var" / "reviews.db"
    emergency_numbers: tuple[str, ...] = ("112", "119")
    production: bool = False  # produksi: dokumentasi API (/docs) dimatikan

    @property
    def ai_ready(self) -> bool:
        return bool(self.ai_api_key)


def _text(name: str) -> str | None:
    value = os.getenv(name, "").strip()
    return value or None


def _number(name: str, default: float, minimum: float = 0) -> float:
    raw = _text(name)
    if raw is None:
        return default
    try:
        value = float(raw)
    except ValueError:
        raise ConfigError(f"{name} must be a number") from None
    if value < minimum:
        raise ConfigError(f"{name} must be at least {minimum}")
    return value


def _path(raw: str) -> Path:
    path = Path(raw)
    return path if path.is_absolute() else BACKEND_DIR / path


def load_settings() -> Settings:
    load_dotenv(BACKEND_DIR.parent / ".env")  # satu file .env di folder utama proyek
    defaults = Settings()

    data_source = (_text("DATA_SOURCE") or "bundled").lower()
    if data_source not in {"bundled", "file"}:
        raise ConfigError("DATA_SOURCE must be 'bundled' or 'file'")
    data_file = _text("FACILITY_DATA_FILE")
    if data_source == "file" and not data_file:
        raise ConfigError("FACILITY_DATA_FILE is required when DATA_SOURCE=file")

    ai_key = _text("GEMINI_API_KEY")
    if ai_key and ai_key.lower().startswith("isi_"):
        ai_key = None  # nilai contoh belum diganti

    routing_url = _text("OPENSTREETMAP_ROUTING_URL")
    if routing_url and not routing_url.startswith(("http://", "https://")):
        raise ConfigError("OPENSTREETMAP_ROUTING_URL must start with http:// or https://")

    origins = _text("ALLOWED_ORIGINS")
    numbers = _text("EMERGENCY_NUMBERS")
    db_path = _text("REVIEWS_DB_PATH")

    return Settings(
        production=(_text("PRODUCTION") or "").lower() in {"1", "true", "yes"},
        host=_text("HOST") or defaults.host,
        port=int(_number("PORT", defaults.port, 1)),
        allowed_origins=tuple(o.strip() for o in origins.split(",") if o.strip())
        if origins
        else defaults.allowed_origins,
        data_source=data_source,
        facility_data_file=_path(data_file) if data_file else None,
        stale_after_minutes=int(_number("CAPACITY_STALE_AFTER_MINUTES", defaults.stale_after_minutes, 1)),
        routing_url=routing_url.rstrip("/") if routing_url else None,
        ai_api_key=ai_key,
        ai_model=_text("GEMINI_MODEL") or DEFAULT_AI_MODEL,
        ai_timeout_seconds=_number("GEMINI_TIMEOUT_SECONDS", defaults.ai_timeout_seconds, 1),
        reviews_db_path=_path(db_path) if db_path else defaults.reviews_db_path,
        emergency_numbers=tuple(n.strip() for n in numbers.split(",") if n.strip())
        if numbers
        else defaults.emergency_numbers,
    )
