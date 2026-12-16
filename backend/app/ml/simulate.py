"""Pembangkit skenario pelatihan (data sintetis).

Belum ada data pilihan pasien yang nyata, jadi kita mensimulasikannya: untuk setiap skenario ada
seorang pasien di Medan, beberapa rumah sakit kandidat dengan kondisi tempat tidur yang berubah-ubah,
lalu "pasien" memilih satu rumah sakit berdasarkan utilitas tersembunyi (TRUE_UTILITY) ditambah
gangguan acak Gumbel (preferensi yang tidak bisa dijelaskan). Model hanya melihat fitur dan pilihan
akhir, bukan bobot tersembunyinya, lalu mencoba menemukannya kembali.

Bila nanti ada log pilihan pengguna yang nyata, ganti fungsi ini dengan pemuat data nyata;
sisanya (model, pelatihan, penjelasan) tidak berubah.
"""

from __future__ import annotations

import json
import math
import random
from pathlib import Path

from ..routing import haversine_km
from ..schemas import Point
from .features import FEATURE_NAMES, Candidate, raw_features, travel_minutes

DATA = Path(__file__).resolve().parent.parent / "data" / "hospitals_id.json"

# Titik pusat beberapa kecamatan di Medan (perkiraan) sebagai asal pasien.
MEDAN_ORIGINS = [
    ("Medan Kota", 3.5850, 98.6870), ("Medan Petisah", 3.5900, 98.6680), ("Medan Baru", 3.5720, 98.6560),
    ("Medan Johor", 3.5400, 98.6600), ("Medan Helvetia", 3.6150, 98.6450), ("Medan Sunggal", 3.5950, 98.6150),
    ("Medan Tembung", 3.5950, 98.7300), ("Medan Deli", 3.6500, 98.7000), ("Medan Selayang", 3.5400, 98.6450),
    ("Medan Amplas", 3.5450, 98.7050), ("Medan Timur", 3.5900, 98.6980), ("Medan Belawan", 3.7800, 98.6900),
]

# Utilitas tersembunyi "perilaku pasien" (asumsi domain). Urutan sama dengan FEATURE_NAMES.
TRUE_UTILITY = {
    "log_jarak": -1.1, "waktu_menit": -0.045, "rasio_bed": 2.0, "status_skor": 1.4, "rating": 0.9,
    "kelas_skor": 0.8, "kelengkapan": 0.5, "igd": 0.3,
    "urg_waktu": -0.07, "urg_igd": 1.5, "urg_kelas": 0.9,
}
GUMBEL_SCALE = 0.6


def load_medan() -> list[dict]:
    return [h for h in json.loads(DATA.read_text(encoding="utf-8")) if h.get("city") == "Medan"]


def _status(ratio: float | None) -> str:
    if ratio is None:
        return "unknown"
    return "full" if ratio < 0.03 else "limited" if ratio < 0.12 else "available"


def make_scenario(rng: random.Random, hospitals: list[dict], k: int = 8):
    """Satu skenario: (daftar Candidate, urgent, indeks pilihan, utilitas sebenarnya)."""
    _, lat, lon = rng.choice(MEDAN_ORIGINS)
    origin = Point(lat=lat + rng.gauss(0, 0.012), lon=lon + rng.gauss(0, 0.012))
    urgent = rng.random() < 0.2
    chosen = rng.sample(hospitals, min(k, len(hospitals)))
    candidates = []
    for h in chosen:
        ratio = None if rng.random() < 0.1 else min(0.6, rng.betavariate(1.2, 5))
        km = haversine_km(origin, h["lat"], h["lon"])
        est = Candidate(id=h["id"], distance_km=km)
        # Kemacetan: waktu nyata menyimpang dari perkiraan, supaya jarak dan waktu tidak identik.
        minutes = travel_minutes(est) * rng.lognormvariate(0, 0.25)
        candidates.append(Candidate(
            id=h["id"], distance_km=km, minutes=minutes, bed_ratio=ratio, status=_status(ratio),
            rating=min(5.0, max(1.0, h["rating"]["value"] + rng.gauss(0, 0.1))), kelas=h.get("kelas"),
            n_services=len(h["services"]), has_igd="emergency" in h["services"]))
    utilities = []
    for c in candidates:
        raw = raw_features(c, urgent)
        if raw[2] is None:
            raw[2] = 0.15  # bed tidak dilaporkan: pasien menebak kira-kira
        u = sum(TRUE_UTILITY[n] * (0.0 if v is None else v) for n, v in zip(FEATURE_NAMES, raw))
        utilities.append(u)
    noisy = [u - GUMBEL_SCALE * math.log(-math.log(rng.random() or 1e-12)) for u in utilities]
    return candidates, urgent, max(range(len(noisy)), key=noisy.__getitem__), utilities


def build_dataset(n: int, seed: int = 7, k: int = 8):
    """X (n, k, F) fitur mentah dengan NaN untuk kosong; y (n,) indeks pilihan; ideal (n,) pilihan tanpa gangguan."""
    import numpy as np

    rng = random.Random(seed)
    hospitals = load_medan()
    X = np.full((n, k, len(FEATURE_NAMES)), np.nan)
    y = np.zeros(n, dtype=int)
    ideal = np.zeros(n, dtype=int)
    mask = np.zeros((n, k), dtype=bool)
    urgent = np.zeros(n, dtype=bool)
    for i in range(n):
        candidates, urg, choice, utilities = make_scenario(rng, hospitals, k)
        for j, c in enumerate(candidates):
            X[i, j] = [np.nan if v is None else v for v in raw_features(c, urg)]
            mask[i, j] = True
        y[i], ideal[i], urgent[i] = choice, max(range(len(utilities)), key=utilities.__getitem__), urg
    return X, y, mask, ideal, urgent
