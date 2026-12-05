"""Data access (PRD section 5/6): Supabase Postgres + Storage via the service-role key.

`get_store()` returns a SupabaseStore when SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are set.
Without them it returns an in-memory MemoryStore seeded from /data, so the app runs locally
before the Supabase project exists. Both expose the same small table API, and app/repo.py builds
the typed queries on top of it.
"""
from __future__ import annotations

import json
import threading
import uuid
from datetime import date, datetime, timezone
from typing import Any, Protocol

from app.config import get_settings

BUCKET = "uploads"

# Tables whose primary key is a generated uuid `id` (others use text keys provided by the caller).
UUID_TABLES = {
    "smes", "products", "export_cases", "tasks", "label_gaps", "outreach",
    "pools", "pool_members", "schedule_runs", "ai_runs",
}
PRIMARY_KEYS = {"rule_cards": "rule_id", "buyers": "buyer_id"}

# Column defaults from schema.sql, mirrored for the memory store.
DEFAULTS: dict[str, dict[str, Any]] = {
    "smes": {"is_simulated": False},
    "products": {"ingredients": [], "label_languages": [], "risk_flags": [], "cert_scope": [],
                 "halal_status": "needs_review"},
    "rule_cards": {"applies_to": ["all_food"], "flags_required": [], "documents_needed": []},
    "tasks": {"user_marked_done": False},
    "buyers": {"is_simulated": False},
    "outreach": {"status": "drafted"},
    "sailings": {"container": "20ft", "capacity_pallets": 10, "storage": "ambient", "is_simulated": True},
    "pools": {"container": "20ft", "capacity_pallets": 10, "is_simulated": True},
    "pool_members": {"is_simulated": True},
}
HAS_CREATED_AT = {"smes", "products", "export_cases", "label_gaps", "outreach", "schedule_runs", "ai_runs"}


def _jsonable(row: dict[str, Any]) -> dict[str, Any]:
    """Dates → ISO strings, the way PostgREST returns them."""
    def conv(v: Any) -> Any:
        if isinstance(v, (date, datetime)):
            return v.isoformat()
        return v
    return json.loads(json.dumps({k: conv(v) for k, v in row.items()}, default=str))


class Store(Protocol):
    def insert(self, table: str, row: dict[str, Any]) -> dict[str, Any]: ...
    def insert_many(self, table: str, rows: list[dict[str, Any]]) -> list[dict[str, Any]]: ...
    def upsert_many(self, table: str, rows: list[dict[str, Any]]) -> None: ...
    def update(self, table: str, match: dict[str, Any], patch: dict[str, Any]) -> list[dict[str, Any]]: ...
    def delete(self, table: str, match: dict[str, Any]) -> None: ...
    def select(self, table: str, match: dict[str, Any] | None = None, *, order: str | None = None,
               desc: bool = False, limit: int | None = None) -> list[dict[str, Any]]: ...
    def upload(self, path: str, data: bytes, content_type: str) -> str: ...
    def download(self, path: str) -> bytes: ...


class SupabaseStore:
    def __init__(self, url: str, key: str):
        from supabase import create_client  # imported lazily so memory mode needs no network

        self.client = create_client(url, key)

    def insert(self, table, row):
        res = self.client.table(table).insert(_jsonable(row)).execute()
        return res.data[0]

    def insert_many(self, table, rows):
        if not rows:
            return []
        return self.client.table(table).insert([_jsonable(r) for r in rows]).execute().data

    def upsert_many(self, table, rows):
        if rows:
            self.client.table(table).upsert([_jsonable(r) for r in rows]).execute()

    def update(self, table, match, patch):
        q = self.client.table(table).update(_jsonable(patch))
        for k, v in match.items():
            q = q.eq(k, v)
        return q.execute().data

    def delete(self, table, match):
        q = self.client.table(table).delete()
        for k, v in match.items():
            q = q.eq(k, v)
        q.execute()

    def select(self, table, match=None, *, order=None, desc=False, limit=None):
        q = self.client.table(table).select("*")
        for k, v in (match or {}).items():
            q = q.is_(k, "null") if v is None else q.eq(k, v)
        if order:
            q = q.order(order, desc=desc)
        if limit:
            q = q.limit(limit)
        return q.execute().data

    def upload(self, path, data, content_type):
        self.client.storage.from_(BUCKET).upload(path, data, {"content-type": content_type, "upsert": "true"})
        return path

    def download(self, path):
        return self.client.storage.from_(BUCKET).download(path)


class MemoryStore:
    """Process-local stand-in for Supabase. Data is lost on restart (seeded again from /data)."""

    def __init__(self):
        self.tables: dict[str, list[dict[str, Any]]] = {}
        self.files: dict[str, bytes] = {}
        self.lock = threading.Lock()

    def _prep(self, table: str, row: dict[str, Any]) -> dict[str, Any]:
        r = {**DEFAULTS.get(table, {}), **_jsonable(row)}
        if table in UUID_TABLES and not r.get("id"):
            r["id"] = str(uuid.uuid4())
        if table in HAS_CREATED_AT and not r.get("created_at"):
            r["created_at"] = datetime.now(timezone.utc).isoformat()
        return r

    def insert(self, table, row):
        with self.lock:
            r = self._prep(table, row)
            self.tables.setdefault(table, []).append(r)
            return dict(r)

    def insert_many(self, table, rows):
        return [self.insert(table, r) for r in rows]

    def upsert_many(self, table, rows):
        pk = PRIMARY_KEYS.get(table, "id")
        with self.lock:
            existing = self.tables.setdefault(table, [])
            for row in rows:
                r = self._prep(table, row)
                for i, e in enumerate(existing):
                    if e.get(pk) == r.get(pk):
                        existing[i] = r
                        break
                else:
                    existing.append(r)

    def _matches(self, row, match):
        return all(row.get(k) == v for k, v in (match or {}).items())

    def update(self, table, match, patch):
        out = []
        with self.lock:
            for r in self.tables.get(table, []):
                if self._matches(r, match):
                    r.update(_jsonable(patch))
                    out.append(dict(r))
        return out

    def delete(self, table, match):
        with self.lock:
            self.tables[table] = [r for r in self.tables.get(table, []) if not self._matches(r, match)]

    def select(self, table, match=None, *, order=None, desc=False, limit=None):
        rows = [dict(r) for r in self.tables.get(table, []) if self._matches(r, match)]
        if order:
            rows.sort(key=lambda r: (r.get(order) is None, r.get(order)), reverse=desc)
        return rows[:limit] if limit else rows

    def upload(self, path, data, content_type):
        self.files[path] = data
        return path

    def download(self, path):
        if path not in self.files:
            raise FileNotFoundError(path)
        return self.files[path]


_store: Store | None = None


def get_store() -> Store:
    global _store
    if _store is None:
        s = get_settings()
        if s.use_supabase:
            _store = SupabaseStore(s.supabase_url, s.supabase_service_role_key)
        else:
            mem = MemoryStore()
            _store = mem
            from scripts.seed import seed_store  # local import: seed builds the demo rows

            seed_store(mem, quiet=True)
    return _store


def set_store(store: Store) -> None:
    """For tests."""
    global _store
    _store = store
