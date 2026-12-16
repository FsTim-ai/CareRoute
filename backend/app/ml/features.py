"""Fitur yang dilihat model untuk setiap pasangan (pasien, rumah sakit).

Semua nilai dihitung dari data yang sama saat pelatihan (simulate.py) dan saat dipakai (ranker),
supaya model tidak melihat data yang berbeda di dua tempat.
"""

from __future__ import annotations

import math
from dataclasses import dataclass

# Kecepatan rata-rata kendaraan di dalam kota Medan (km/jam) dan pengali jarak lurus -> jarak jalan.
AVG_SPEED_KMH = 24.0
ROAD_FACTOR = 1.3

STATUS_SCORE = {"available": 1.0, "limited": 0.6, "unknown": 0.5, "full": 0.0}
KELAS_SCORE = {"A": 1.0, "B": 0.75, "C": 0.5, "D": 0.25}
TOTAL_SERVICES = 11  # jumlah jenis layanan di catalog.SERVICES

FEATURE_NAMES = [
    "log_jarak",     # ln(1 + jarak jalan km)
    "waktu_menit",   # waktu tempuh (menit)
    "rasio_bed",     # tempat tidur kosong / total (0..1)
    "status_skor",   # laporan ketersediaan: tersedia 1, terbatas .6, tidak diketahui .5, penuh 0
    "rating",        # rating / 5
    "kelas_skor",    # kelas rumah sakit A=1 .. D=.25
    "kelengkapan",   # jumlah layanan / total layanan
    "igd",           # 1 bila punya IGD
    "urg_waktu",     # darurat x waktu tempuh
    "urg_igd",       # darurat x IGD
    "urg_kelas",     # darurat x kelas
]


@dataclass
class Candidate:
    """Satu rumah sakit yang dinilai. None berarti datanya tidak tersedia (bukan nol)."""

    id: str
    distance_km: float | None = None  # jarak lurus atau jalan
    is_road: bool = False
    minutes: float | None = None  # dari server rute bila ada
    bed_ratio: float | None = None
    status: str = "unknown"
    rating: float | None = None  # skala 0..5
    kelas: str | None = None
    n_services: int = 0
    has_igd: bool = False


def road_km(c: Candidate) -> float | None:
    if c.distance_km is None:
        return None
    return c.distance_km if c.is_road else c.distance_km * ROAD_FACTOR


def travel_minutes(c: Candidate) -> float | None:
    if c.minutes is not None:
        return float(c.minutes)
    km = road_km(c)
    return None if km is None else km / AVG_SPEED_KMH * 60


def raw_features(c: Candidate, urgent: bool) -> list[float | None]:
    """Nilai mentah sesuai FEATURE_NAMES. None diganti rata-rata pelatihan oleh model (efek netral)."""
    km, minutes = road_km(c), travel_minutes(c)
    u = 1.0 if urgent else 0.0
    kelas = KELAS_SCORE.get(c.kelas or "", None)
    igd = 1.0 if c.has_igd else 0.0
    return [
        None if km is None else math.log1p(km),
        minutes,
        c.bed_ratio,
        STATUS_SCORE.get(c.status, 0.5),
        None if c.rating is None else c.rating / 5,
        kelas,
        min(1.0, c.n_services / TOTAL_SERVICES),
        igd,
        None if minutes is None else u * minutes,
        u * igd,
        None if kelas is None else u * kelas,
    ]


# Nama fitur yang mudah dibaca, dipakai di halaman "Cara Kerja AI".
FEATURE_LABELS = {
    "log_jarak": "Jarak tempuh (log)",
    "waktu_menit": "Waktu tempuh",
    "rasio_bed": "Tempat tidur kosong",
    "status_skor": "Status ketersediaan",
    "rating": "Rating",
    "kelas_skor": "Kelas rumah sakit",
    "kelengkapan": "Kelengkapan layanan",
    "igd": "Memiliki IGD",
    "urg_waktu": "Waktu tempuh saat darurat",
    "urg_igd": "IGD saat darurat",
    "urg_kelas": "Kelas saat darurat",
}
