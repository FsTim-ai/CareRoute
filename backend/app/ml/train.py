"""Latih model dan simpan bobotnya:  python -m app.ml.train"""

from __future__ import annotations

import json

from .model import WEIGHTS_FILE, ChoiceModel
from .simulate import build_dataset


def evaluate(model: ChoiceModel, X, y, mask) -> dict:
    import numpy as np

    mean, std = np.array(model.mean), np.array(model.std)
    Z = np.where(np.isnan(X), 0.0, (X - mean) / std)
    u = np.where(mask, Z @ np.array(model.weights), -np.inf)
    order = np.argsort(-u, axis=1)
    rank = (order == y[:, None]).argmax(axis=1) + 1
    return {"top1": float((rank == 1).mean()), "top3": float((rank <= 3).mean()), "mrr": float((1 / rank).mean())}


def main() -> None:
    X, y, mask, ideal, _ = build_dataset(20_000, seed=7)
    cut = int(len(y) * 0.8)
    history: list[float] = []
    model = ChoiceModel.fit(X[:cut], y[:cut], mask=mask[:cut], history=history)
    metrics = {"train": evaluate(model, X[:cut], y[:cut], mask[:cut]),
               "test": evaluate(model, X[cut:], y[cut:], mask[cut:]),
               "scenarios": len(y), "final_loss": history[-1]}
    model.save(extra={"metrics": metrics, "note": "Dilatih pada skenario sintetis Medan (lihat simulate.py)."})
    print(json.dumps(metrics, indent=1))
    print("Bobot disimpan di", WEIGHTS_FILE)


if __name__ == "__main__":
    main()
