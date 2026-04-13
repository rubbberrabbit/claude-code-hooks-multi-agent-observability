#!/usr/bin/env /Users/jude/.codex/venv/bin/python
import argparse
import json
import os
import re
import sqlite3
from pathlib import Path
from typing import Any


UUID_RE = re.compile(r"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}")


def parse_args() -> argparse.Namespace:
    project_root = Path(__file__).resolve().parents[1]
    parser = argparse.ArgumentParser(
        description="Backfill codex events in events.db with workspace/cwd based on session logs."
    )
    parser.add_argument(
        "--db-path",
        default=str(project_root / "apps" / "server" / "events.db"),
        help="Path to events.db",
    )
    parser.add_argument(
        "--sessions-dir",
        default=str(Path.home() / ".codex" / "sessions"),
        help="Codex sessions directory",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Preview only, do not write changes",
    )
    return parser.parse_args()


def session_id_from_path(path: str) -> str:
    matches = UUID_RE.findall(os.path.basename(path))
    if matches:
        return matches[-1]
    return os.path.basename(path).replace(".jsonl", "")


def workspace_from_cwd(cwd: str) -> str:
    normalized = cwd.replace("\\", "/").rstrip("/")
    if not normalized:
        return cwd
    return normalized.split("/")[-1] or cwd


def collect_session_context(sessions_dir: str) -> dict[str, dict[str, str]]:
    root = Path(sessions_dir)
    if not root.exists():
        return {}
    context: dict[str, dict[str, str]] = {}
    files = sorted(root.rglob("rollout-*.jsonl"))
    for file_path in files:
        try:
            with open(file_path, "r", encoding="utf-8") as handle:
                for _ in range(12):
                    line = handle.readline()
                    if not line:
                        break
                    try:
                        record = json.loads(line)
                    except json.JSONDecodeError:
                        continue
                    payload = record.get("payload")
                    if not isinstance(payload, dict):
                        continue
                    if record.get("type") not in {"session_meta", "turn_context"}:
                        continue
                    cwd = payload.get("cwd")
                    if not isinstance(cwd, str) or not cwd:
                        continue
                    session_id = (
                        payload.get("id")
                        if isinstance(payload.get("id"), str) and payload.get("id")
                        else payload.get("session_id")
                        if isinstance(payload.get("session_id"), str)
                        and payload.get("session_id")
                        else session_id_from_path(str(file_path))
                    )
                    context[session_id] = {
                        "cwd": cwd,
                        "workspace": workspace_from_cwd(cwd),
                    }
                    break
        except OSError:
            continue
    return context


def payload_needs_backfill(payload: dict[str, Any]) -> bool:
    has_cwd = isinstance(payload.get("cwd"), str) and bool(payload.get("cwd"))
    has_workspace = isinstance(payload.get("workspace"), str) and bool(payload.get("workspace"))
    return not (has_cwd and has_workspace)


def main() -> int:
    args = parse_args()
    context = collect_session_context(args.sessions_dir)
    if not context:
        print("No codex session context found.")
        return 0

    connection = sqlite3.connect(args.db_path)
    cursor = connection.cursor()
    rows = cursor.execute(
        "SELECT id, session_id, payload FROM events WHERE source_app = 'codex'"
    ).fetchall()

    updated = 0
    missing_context = 0
    parse_errors = 0

    for row_id, session_id, payload_text in rows:
        try:
            payload = json.loads(payload_text)
            if not isinstance(payload, dict):
                parse_errors += 1
                continue
        except json.JSONDecodeError:
            parse_errors += 1
            continue

        if not payload_needs_backfill(payload):
            continue

        session_info = context.get(session_id)
        if not session_info:
            missing_context += 1
            continue

        payload.setdefault("cwd", session_info["cwd"])
        payload.setdefault("workspace", session_info["workspace"])
        if not args.dry_run:
            cursor.execute(
                "UPDATE events SET payload = ? WHERE id = ?",
                (json.dumps(payload, ensure_ascii=False), row_id),
            )
        updated += 1

    if not args.dry_run:
        connection.commit()
    connection.close()

    mode = "DRY RUN" if args.dry_run else "APPLIED"
    print(f"[{mode}] codex rows total={len(rows)} updated={updated} missing_context={missing_context} parse_errors={parse_errors}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
