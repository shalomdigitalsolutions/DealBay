"""
Read-only SQLite exporter for DealBay Django -> Node.js/Prisma MySQL migration.
Reads backend/db.sqlite3 WITHOUT modifying it and emits a JSON snapshot of all
84 mapped tables (81 Django app tables + 2 SimpleJWT tables + 1 M2M join table)
preserving exact primary keys, foreign keys, booleans, decimals, timestamps, and JSON.

Usage:
  backend\\.venv\\Scripts\\python.exe backend-node\\prisma\\export_sqlite.py --out <path.json>
"""
import argparse
import json
import os
import re
import sqlite3
from pathlib import Path


def parse_prisma_tables(schema_path: Path) -> list[str]:
    text = schema_path.read_text(encoding="utf-8")
    tables = re.findall(r'@@map\("([^"]+)"\)', text)
    # Exclude new Hostinger-only tables that don't exist in SQLite
    return [t for t in tables if t not in ("background_jobs", "cache_entries")]


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--sqlite", default="backend/db.sqlite3", help="Source SQLite DB (read-only)")
    parser.add_argument("--schema", default="backend-node/prisma/schema.prisma")
    parser.add_argument("--out", required=True, help="Output JSON snapshot path")
    args = parser.parse_args()

    sqlite_path = Path(args.sqlite).resolve()
    # Open strictly read-only using SQLite URI mode=ro
    conn = sqlite3.connect(f"file:{sqlite_path.as_posix()}?mode=ro", uri=True)
    conn.row_factory = sqlite3.Row
    try:
        tables = parse_prisma_tables(Path(args.schema))
        existing = {
            r[0] for r in conn.execute("SELECT name FROM sqlite_master WHERE type='table'").fetchall()
        }
        snapshot: dict[str, list[dict]] = {}
        total_rows = 0
        for tbl in tables:
            if tbl not in existing:
                snapshot[tbl] = []
                continue
            rows = [dict(r) for r in conn.execute(f'SELECT * FROM "{tbl}"').fetchall()]
            snapshot[tbl] = rows
            total_rows += len(rows)

        out_path = Path(args.out).resolve()
        out_path.parent.mkdir(parents=True, exist_ok=True)
        out_path.write_text(json.dumps(snapshot, ensure_ascii=False, indent=2), encoding="utf-8")
        non_empty = sum(1 for v in snapshot.values() if v)
        print(f"[OK] Exported {len(snapshot)} tables ({non_empty} non-empty, {total_rows} total rows) -> {out_path}")
    finally:
        conn.close()


if __name__ == "__main__":
    main()
