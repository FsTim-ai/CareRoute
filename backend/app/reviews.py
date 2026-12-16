"""Unverified visitor reviews in SQLite. They never feed into facility ratings or ranking."""

from __future__ import annotations

import hashlib
import sqlite3
from contextlib import contextmanager
from datetime import datetime, timezone
from pathlib import Path

from .schemas import Review, ReviewIn


class DuplicateReview(Exception):
    pass


class ReviewStore:
    def __init__(self, path: Path):
        self.path = path
        path.parent.mkdir(parents=True, exist_ok=True)
        with self._connect() as db:
            db.execute(
                "CREATE TABLE IF NOT EXISTS reviews ("
                "id INTEGER PRIMARY KEY, facility_id TEXT NOT NULL, author_hash TEXT NOT NULL, "
                "rating INTEGER NOT NULL, comment TEXT NOT NULL, created_at TEXT NOT NULL, "
                "UNIQUE (facility_id, author_hash))"
            )

    @contextmanager
    def _connect(self):
        db = sqlite3.connect(self.path, timeout=5)
        try:
            with db:  # commits on success
                yield db
        finally:
            db.close()

    def list(self, facility_id: str) -> list[Review]:
        with self._connect() as db:
            rows = db.execute(
                "SELECT id, rating, comment, created_at FROM reviews WHERE facility_id = ? "
                "ORDER BY id DESC LIMIT 50",
                (facility_id,),
            ).fetchall()
        return [Review(id=r[0], rating=r[1], comment=r[2], created_at=r[3]) for r in rows]

    def add(self, facility_id: str, review: ReviewIn) -> Review:
        author = hashlib.sha256(review.author_token.encode()).hexdigest()
        created = datetime.now(timezone.utc)
        try:
            with self._connect() as db:
                cursor = db.execute(
                    "INSERT INTO reviews (facility_id, author_hash, rating, comment, created_at) "
                    "VALUES (?, ?, ?, ?, ?)",
                    (facility_id, author, review.rating, review.comment.strip(), created.isoformat()),
                )
        except sqlite3.IntegrityError:
            raise DuplicateReview from None
        return Review(id=cursor.lastrowid, rating=review.rating, comment=review.comment.strip(), created_at=created)
