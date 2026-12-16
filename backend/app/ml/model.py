"""Conditional logit (regresi softmax atas daftar kandidat), ditulis sendiri.

Untuk satu permintaan ada K rumah sakit kandidat. Setiap kandidat i mendapat skor u_i = w . z_i
(z = fitur yang sudah distandarkan). Peluang kandidat i dipilih:  P(i) = exp(u_i) / sum_j exp(u_j).
Bobot w dilatih dengan memaksimalkan peluang pilihan yang benar (cross-entropy), memakai Adam
dan regularisasi L2. Pelatihan butuh numpy; pemakaian (inferensi) hanya Python murni.
"""

from __future__ import annotations

import json
import math
from dataclasses import dataclass
from pathlib import Path

from .features import FEATURE_NAMES, Candidate, raw_features, road_km, travel_minutes

WEIGHTS_FILE = Path(__file__).resolve().parent / "weights.json"


@dataclass
class ChoiceModel:
    feature_names: list[str]
    mean: list[float]
    std: list[float]
    weights: list[float]

    # ---------- inferensi (Python murni) ----------

    def standardize(self, raw: list[float | None]) -> list[float]:
        """Nilai kosong diganti rata-rata (z = 0), jadi data yang hilang tidak menguntungkan atau merugikan."""
        return [0.0 if v is None else (v - m) / s for v, m, s in zip(raw, self.mean, self.std)]

    def utilities(self, rows: list[list[float | None]]) -> list[float]:
        return [sum(w * z for w, z in zip(self.weights, self.standardize(r))) for r in rows]

    # ---------- penyimpanan ----------

    def save(self, path: Path = WEIGHTS_FILE, extra: dict | None = None) -> None:
        payload = {"feature_names": self.feature_names, "mean": self.mean, "std": self.std,
                   "weights": self.weights, **(extra or {})}
        path.write_text(json.dumps(payload, indent=1), encoding="utf-8")

    @classmethod
    def load(cls, path: Path = WEIGHTS_FILE) -> "ChoiceModel":
        raw = json.loads(path.read_text(encoding="utf-8"))
        if raw["feature_names"] != FEATURE_NAMES:
            raise ValueError("weights.json tidak cocok dengan fitur saat ini; latih ulang modelnya.")
        return cls(raw["feature_names"], raw["mean"], raw["std"], raw["weights"])

    # ---------- pelatihan (numpy) ----------

    @classmethod
    def fit(cls, X, y, *, epochs: int = 400, lr: float = 0.05, l2: float = 1e-3, seed: int = 0,
            mask=None, history: list | None = None) -> "ChoiceModel":
        """X: (N, K, F) fitur mentah (NaN = kosong), y: (N,) indeks pilihan benar, mask: (N, K) True bila kandidat nyata."""
        import numpy as np

        X = np.asarray(X, dtype=float)
        n, k, f = X.shape
        mask = np.ones((n, k), bool) if mask is None else np.asarray(mask, bool)
        valid = X[mask]
        mean = np.nanmean(valid, axis=0)
        std = np.nanstd(valid, axis=0)
        std[std < 1e-9] = 1.0
        Z = np.where(np.isnan(X), 0.0, (X - mean) / std)  # kosong -> 0 setelah standarisasi
        y = np.asarray(y)

        rng = np.random.default_rng(seed)
        w = rng.normal(0, 0.01, f)
        m, v = np.zeros(f), np.zeros(f)
        b1, b2, eps = 0.9, 0.999, 1e-8
        rows = np.arange(n)
        for t in range(1, epochs + 1):
            u = np.where(mask, Z @ w, -np.inf)
            u = u - u.max(axis=1, keepdims=True)
            e = np.exp(u)
            p = e / e.sum(axis=1, keepdims=True)
            loss = -np.log(np.clip(p[rows, y], 1e-12, None)).mean() + 0.5 * l2 * float(w @ w)
            # gradien cross-entropy softmax: sum_i (p_i - 1[i = y]) z_i, dirata-ratakan per permintaan
            p[rows, y] -= 1.0
            grad = np.einsum("nk,nkf->f", p, Z) / n + l2 * w
            m = b1 * m + (1 - b1) * grad
            v = b2 * v + (1 - b2) * grad**2
            w = w - lr * (m / (1 - b1**t)) / (np.sqrt(v / (1 - b2**t)) + eps)
            if history is not None:
                history.append(float(loss))
        return cls(list(FEATURE_NAMES), mean.tolist(), std.tolist(), w.tolist())


# ---------- penjelasan dan peringkat ----------

# kelompok fitur -> alasan yang bisa dibaca orang
GROUPS = {
    "waktu": ("log_jarak", "waktu_menit", "urg_waktu"),
    "bed": ("rasio_bed", "status_skor"),
    "rating": ("rating",),
    "kelas": ("kelas_skor", "urg_kelas"),
    "layanan": ("kelengkapan",),
    "igd": ("igd", "urg_igd"),
}


@dataclass
class Scored:
    utility: float
    reasons: list[str]
    probability: float | None = None
    rank: int = 0


class HospitalRanker:
    """Menyusun rumah sakit kandidat dari yang paling cocok memakai model terlatih."""

    SHORTLIST = 5

    def __init__(self, model: ChoiceModel | None = None):
        self.model = model or ChoiceModel.load()
        self._index = {name: i for i, name in enumerate(self.model.feature_names)}

    def _phrase(self, group: str, c: Candidate) -> str:
        if group == "waktu":
            minutes = travel_minutes(c)
            return f"perjalanan singkat (sekitar {round(minutes)} menit)" if minutes is not None else "lokasinya dekat"
        if group == "bed":
            if c.bed_ratio is not None:
                return "tempat tidur masih tersedia"
            return "melaporkan ketersediaan yang baik"
        if group == "rating":
            return f"rating tinggi ({c.rating:.1f})" if c.rating is not None else "rating baik"
        if group == "kelas":
            return f"rumah sakit kelas {c.kelas}" if c.kelas else "kelas rumah sakit tinggi"
        if group == "layanan":
            return "layanan yang lengkap"
        return "memiliki IGD"

    def score(self, candidates: list[Candidate], urgent: bool) -> list[Scored]:
        if not candidates:
            return []
        rows = [raw_features(c, urgent) for c in candidates]
        z = [self.model.standardize(r) for r in rows]
        w = self.model.weights
        utilities = [sum(wi * zi for wi, zi in zip(w, zr)) for zr in z]
        mean_z = [sum(zr[j] for zr in z) / len(z) for j in range(len(w))]

        order = sorted(range(len(candidates)), key=lambda i: -utilities[i])
        top = order[: self.SHORTLIST]
        top_max = max(utilities[i] for i in top)
        denom = sum(math.exp(utilities[i] - top_max) for i in top)

        scored = [Scored(utility=u, reasons=[]) for u in utilities]
        for rank, i in enumerate(order, start=1):
            scored[i].rank = rank
            if i in top:
                scored[i].probability = math.exp(utilities[i] - top_max) / denom
            gains = []
            for group, names in GROUPS.items():
                gain = sum(w[self._index[n]] * (z[i][self._index[n]] - mean_z[self._index[n]]) for n in names)
                gains.append((gain, group))
            for gain, group in sorted(gains, reverse=True)[:3]:
                if gain > 0.15:
                    scored[i].reasons.append(self._phrase(group, candidates[i]))
        return scored
