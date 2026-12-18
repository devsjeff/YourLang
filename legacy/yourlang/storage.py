"""SQLite storage for custom profiles, saved files and lesson progress."""

from __future__ import annotations

import json
import os
import sqlite3
import threading
import time
from contextlib import closing

_SCHEMA = """
CREATE TABLE IF NOT EXISTS profiles (
    id TEXT PRIMARY KEY, data TEXT NOT NULL, updated REAL NOT NULL);
CREATE TABLE IF NOT EXISTS files (
    id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, profile_id TEXT NOT NULL,
    code TEXT NOT NULL, updated REAL NOT NULL);
CREATE TABLE IF NOT EXISTS progress (
    lesson_id TEXT PRIMARY KEY, stars INTEGER NOT NULL, updated REAL NOT NULL);
"""


def default_data_dir() -> str:
    # Outside the project folder on purpose: a live database inside a synced
    # folder (OneDrive, Dropbox…) can be locked or corrupted by the sync client.
    return os.environ.get("YOURLANG_DATA") or os.path.join(os.path.expanduser("~"), ".yourlang")


class Store:
    def __init__(self, path: str | None = None):
        if path is None:
            folder = default_data_dir()
            os.makedirs(folder, exist_ok=True)
            path = os.path.join(folder, "yourlang.db")
        self.path = path
        self._lock = threading.Lock()
        with self._db() as db:
            db.executescript(_SCHEMA)

    def _db(self):
        db = sqlite3.connect(self.path, timeout=5)
        db.row_factory = sqlite3.Row
        return closing(db)

    # -- profiles --------------------------------------------------------
    def list_profiles(self) -> list[dict]:
        with self._db() as db:
            rows = db.execute("SELECT data FROM profiles ORDER BY updated").fetchall()
        return [json.loads(r["data"]) for r in rows]

    def get_profile(self, pid: str) -> dict | None:
        with self._db() as db:
            row = db.execute("SELECT data FROM profiles WHERE id = ?", (pid,)).fetchone()
        return json.loads(row["data"]) if row else None

    def save_profile(self, data: dict) -> None:
        with self._lock, self._db() as db:
            db.execute(
                "INSERT INTO profiles (id, data, updated) VALUES (?, ?, ?) "
                "ON CONFLICT(id) DO UPDATE SET data = excluded.data, updated = excluded.updated",
                (data["id"], json.dumps(data, ensure_ascii=False), time.time()))
            db.commit()

    def delete_profile(self, pid: str) -> bool:
        with self._lock, self._db() as db:
            cur = db.execute("DELETE FROM profiles WHERE id = ?", (pid,))
            db.commit()
            return cur.rowcount > 0

    # -- lesson progress --------------------------------------------------
    def progress(self) -> dict[str, int]:
        with self._db() as db:
            rows = db.execute("SELECT lesson_id, stars FROM progress").fetchall()
        return {r["lesson_id"]: r["stars"] for r in rows}

    def save_stars(self, lesson_id: str, stars: int) -> None:
        """Keep the best result a learner has had."""
        with self._lock, self._db() as db:
            db.execute(
                "INSERT INTO progress (lesson_id, stars, updated) VALUES (?, ?, ?) "
                "ON CONFLICT(lesson_id) DO UPDATE SET stars = max(stars, excluded.stars), "
                "updated = excluded.updated", (lesson_id, stars, time.time()))
            db.commit()

    def clear_progress(self) -> None:
        with self._lock, self._db() as db:
            db.execute("DELETE FROM progress")
            db.commit()

    # -- files -----------------------------------------------------------
    @staticmethod
    def _file(row, with_code=True) -> dict:
        out = {"id": row["id"], "name": row["name"], "profile_id": row["profile_id"],
               "updated": row["updated"]}
        if with_code:
            out["code"] = row["code"]
        return out

    def list_files(self) -> list[dict]:
        with self._db() as db:
            rows = db.execute("SELECT * FROM files ORDER BY updated DESC").fetchall()
        return [self._file(r, with_code=False) for r in rows]

    def get_file(self, fid: int) -> dict | None:
        with self._db() as db:
            row = db.execute("SELECT * FROM files WHERE id = ?", (fid,)).fetchone()
        return self._file(row) if row else None

    def save_file(self, fid, name: str, code: str, profile_id: str) -> dict:
        now = time.time()
        with self._lock, self._db() as db:
            if fid is not None:
                cur = db.execute(
                    "UPDATE files SET name = ?, code = ?, profile_id = ?, updated = ? WHERE id = ?",
                    (name, code, profile_id, now, fid))
                if cur.rowcount == 0:
                    fid = None
            if fid is None:
                cur = db.execute(
                    "INSERT INTO files (name, code, profile_id, updated) VALUES (?, ?, ?, ?)",
                    (name, code, profile_id, now))
                fid = cur.lastrowid
            db.commit()
        return {"id": fid, "name": name, "profile_id": profile_id, "updated": now}

    def delete_file(self, fid: int) -> bool:
        with self._lock, self._db() as db:
            cur = db.execute("DELETE FROM files WHERE id = ?", (fid,))
            db.commit()
            return cur.rowcount > 0
