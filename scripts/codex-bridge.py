#!/usr/bin/env /Users/jude/.codex/venv/bin/python
import argparse
import json
import os
import re
import sys
import time
import urllib.error
import urllib.request
from collections import deque
from datetime import datetime
from pathlib import Path
from typing import Any


UUID_RE = re.compile(r"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}")


def parse_args() -> argparse.Namespace:
    home = Path.home()
    parser = argparse.ArgumentParser(
        description="Bridge Codex session jsonl events to multi-agent observability server."
    )
    parser.add_argument(
        "--server-url",
        default=os.environ.get("OBSERVE_SERVER_URL", "http://localhost:4000/events"),
        help="Observability event endpoint.",
    )
    parser.add_argument(
        "--sessions-dir",
        default=os.environ.get("CODEX_SESSIONS_DIR", str(home / ".codex" / "sessions")),
        help="Codex sessions directory.",
    )
    parser.add_argument(
        "--source-app",
        default=os.environ.get("OBSERVE_SOURCE_APP", "codex"),
        help="source_app field to send.",
    )
    parser.add_argument(
        "--state-file",
        default=os.environ.get(
            "CODEX_BRIDGE_STATE", str(home / ".codex" / "codex-observe-bridge-state.json")
        ),
        help="State file for per-file offsets.",
    )
    parser.add_argument(
        "--tail-lines",
        type=int,
        default=int(os.environ.get("CODEX_BRIDGE_TAIL_LINES", "300")),
        help="When first seeing a file, start from its last N lines.",
    )
    parser.add_argument(
        "--poll-interval",
        type=float,
        default=float(os.environ.get("CODEX_BRIDGE_POLL_INTERVAL", "1.0")),
        help="Polling interval in seconds.",
    )
    parser.add_argument(
        "--once",
        action="store_true",
        help="Process available lines once, then exit.",
    )
    parser.add_argument(
        "--verbose",
        action="store_true",
        help="Print verbose logs.",
    )
    return parser.parse_args()


def now_ms() -> int:
    return int(time.time() * 1000)


def iso_to_ms(ts: Any) -> int:
    if not isinstance(ts, str) or not ts:
        return now_ms()
    try:
        return int(datetime.fromisoformat(ts.replace("Z", "+00:00")).timestamp() * 1000)
    except ValueError:
        return now_ms()


def truncate_text(value: Any, limit: int = 8000) -> Any:
    if not isinstance(value, str):
        return value
    if len(value) <= limit:
        return value
    return value[:limit] + f"\n...<truncated {len(value) - limit} chars>"


def safe_json_parse(value: Any) -> Any:
    if not isinstance(value, str):
        return value
    try:
        return json.loads(value)
    except json.JSONDecodeError:
        return {"raw": truncate_text(value, 4000)}


def session_id_from_path(path: str) -> str:
    name = os.path.basename(path)
    matches = UUID_RE.findall(name)
    if matches:
        return matches[-1]
    return name.replace(".jsonl", "")


def workspace_from_cwd(cwd: str) -> str:
    normalized = cwd.replace("\\", "/").rstrip("/")
    if not normalized:
        return cwd
    return normalized.split("/")[-1] or cwd


def event_summary(hook_event_type: str, payload: dict[str, Any]) -> str | None:
    if hook_event_type == "UserPromptSubmit":
        prompt = payload.get("prompt")
        if isinstance(prompt, str) and prompt:
            return prompt[:120]
    if hook_event_type == "AgentResponse":
        response = payload.get("final_response")
        if isinstance(response, str) and response:
            return response[:120]
    if hook_event_type == "PreToolUse":
        tool_name = payload.get("tool_name")
        if isinstance(tool_name, str) and tool_name:
            return f"{tool_name} start"
    if hook_event_type == "PostToolUse":
        tool_name = payload.get("tool_name")
        if isinstance(tool_name, str) and tool_name:
            return f"{tool_name} done"
    if hook_event_type == "Stop":
        stop_reason = payload.get("stop_reason")
        if isinstance(stop_reason, str) and stop_reason:
            return f"task stopped ({stop_reason})"
        return "task complete"
    if hook_event_type == "Abort":
        return "user stopped"
    return None


def map_record_to_event(
    record: dict[str, Any],
    file_path: str,
    source_app: str,
    call_name_by_id: dict[str, str],
    session_context_by_id: dict[str, dict[str, str]],
) -> dict[str, Any] | None:
    record_type = record.get("type")
    payload = record.get("payload")
    if not isinstance(payload, dict):
        return None

    file_session_id = session_id_from_path(file_path)

    if record_type in {"session_meta", "turn_context"}:
        session_id = (
            payload.get("id")
            if isinstance(payload.get("id"), str) and payload.get("id")
            else payload.get("session_id")
            if isinstance(payload.get("session_id"), str) and payload.get("session_id")
            else file_session_id
        )
        cwd = payload.get("cwd")
        if isinstance(cwd, str) and cwd:
            session_context_by_id[session_id] = {
                "cwd": cwd,
                "workspace": workspace_from_cwd(cwd),
            }
        return None

    hook_event_type: str | None = None
    mapped_payload: dict[str, Any] = {}

    if record_type == "event_msg":
        payload_type = payload.get("type")
        if payload_type == "user_message":
            hook_event_type = "UserPromptSubmit"
            mapped_payload = {
                "prompt": truncate_text(payload.get("message"), 8000),
                "images": payload.get("images"),
                "local_images": payload.get("local_images"),
            }
        elif payload_type == "agent_message":
            hook_event_type = "AgentResponse"
            mapped_payload = {
                "final_response": truncate_text(payload.get("message"), 12000),
            }
        elif payload_type == "task_complete":
            hook_event_type = "Stop"
            mapped_payload = {
                "stop_reason": payload.get("stop_reason"),
                "turn_id": payload.get("turn_id"),
            }
        elif payload_type == "turn_aborted":
            hook_event_type = "Abort"
            mapped_payload = {
                "event": "turn_aborted",
                "stop_reason": "user_aborted",
                "turn_id": payload.get("turn_id"),
            }
        elif payload_type == "task_started":
            hook_event_type = "Notification"
            mapped_payload = {
                "event": "task_started",
                "turn_id": payload.get("turn_id"),
                "model_context_window": payload.get("model_context_window"),
            }

    elif record_type == "response_item":
        payload_type = payload.get("type")
        if payload_type == "function_call":
            hook_event_type = "PreToolUse"
            tool_name = payload.get("name") or "unknown_tool"
            call_id = payload.get("call_id")
            if isinstance(call_id, str) and call_id:
                call_name_by_id[call_id] = tool_name
            mapped_payload = {
                "tool_name": tool_name,
                "tool_input": safe_json_parse(payload.get("arguments")),
                "call_id": call_id,
            }
        elif payload_type == "function_call_output":
            hook_event_type = "PostToolUse"
            call_id = payload.get("call_id")
            tool_name = (
                call_name_by_id.get(call_id) if isinstance(call_id, str) else None
            ) or payload.get("name") or "unknown_tool"
            mapped_payload = {
                "tool_name": tool_name,
                "call_id": call_id,
                "tool_output": truncate_text(payload.get("output"), 12000),
            }

    elif record_type == "compacted":
        hook_event_type = "PreCompact"
        mapped_payload = {"event": "context_compacted"}

    if not hook_event_type:
        return None

    session_id = file_session_id
    if isinstance(payload.get("id"), str) and payload.get("id"):
        session_id = payload["id"]
    if isinstance(payload.get("session_id"), str) and payload.get("session_id"):
        session_id = payload["session_id"]

    context = session_context_by_id.get(session_id)
    if context:
        if "cwd" not in mapped_payload:
            mapped_payload["cwd"] = context["cwd"]
        if "workspace" not in mapped_payload:
            mapped_payload["workspace"] = context["workspace"]
    elif isinstance(mapped_payload.get("cwd"), str) and mapped_payload["cwd"]:
        mapped_payload.setdefault("workspace", workspace_from_cwd(mapped_payload["cwd"]))

    event: dict[str, Any] = {
        "source_app": source_app,
        "session_id": session_id,
        "hook_event_type": hook_event_type,
        "payload": mapped_payload,
        "timestamp": iso_to_ms(record.get("timestamp")),
    }

    summary = event_summary(hook_event_type, mapped_payload)
    if summary:
        event["summary"] = summary

    return event


def post_event(server_url: str, event: dict[str, Any], timeout: float = 3.0) -> bool:
    body = json.dumps(event, ensure_ascii=False).encode("utf-8")
    request = urllib.request.Request(
        server_url,
        data=body,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(request, timeout=timeout) as response:
            return 200 <= response.status < 300
    except urllib.error.URLError:
        return False


def list_rollout_files(sessions_dir: str) -> list[str]:
    root = Path(sessions_dir)
    if not root.exists():
        return []
    files = [str(path) for path in root.rglob("rollout-*.jsonl") if path.is_file()]
    files.sort(key=lambda p: os.path.getmtime(p))
    return files


def preload_session_context_from_file(
    file_path: str, session_context_by_id: dict[str, dict[str, str]]
) -> None:
    try:
        with open(file_path, "r", encoding="utf-8") as handle:
            for _ in range(8):
                line = handle.readline()
                if not line:
                    break
                line = line.strip()
                if not line:
                    continue
                try:
                    record = json.loads(line)
                except json.JSONDecodeError:
                    continue
                payload = record.get("payload")
                if not isinstance(payload, dict):
                    continue
                record_type = record.get("type")
                if record_type not in {"session_meta", "turn_context"}:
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
                    else session_id_from_path(file_path)
                )
                session_context_by_id[session_id] = {
                    "cwd": cwd,
                    "workspace": workspace_from_cwd(cwd),
                }
                return
    except OSError:
        return


def initial_offset(path: str, tail_lines: int) -> int:
    if tail_lines <= 0:
        return 0
    starts: deque[int] = deque(maxlen=tail_lines)
    cursor = 0
    with open(path, "rb") as handle:
        while True:
            starts.append(cursor)
            line = handle.readline()
            if not line:
                break
            cursor = handle.tell()
    return starts[0] if starts else 0


def load_state(path: str) -> dict[str, Any]:
    try:
        with open(path, "r", encoding="utf-8") as handle:
            data = json.load(handle)
            if isinstance(data, dict):
                return data
    except FileNotFoundError:
        return {}
    except json.JSONDecodeError:
        return {}
    return {}


def save_state(path: str, state: dict[str, Any]) -> None:
    directory = os.path.dirname(path)
    if directory:
        os.makedirs(directory, exist_ok=True)
    tmp_path = f"{path}.tmp"
    with open(tmp_path, "w", encoding="utf-8") as handle:
        json.dump(state, handle, ensure_ascii=False)
    os.replace(tmp_path, path)


def main() -> int:
    args = parse_args()

    state = load_state(args.state_file)
    offsets: dict[str, int] = state.get("offsets", {})
    if not isinstance(offsets, dict):
        offsets = {}

    posted = 0
    failed = 0
    call_name_by_id: dict[str, str] = {}
    session_context_by_id: dict[str, dict[str, str]] = {}

    if args.verbose:
        print(f"[bridge] sessions_dir={args.sessions_dir}")
        print(f"[bridge] server_url={args.server_url}")
        print(f"[bridge] state_file={args.state_file}")

    try:
        while True:
            rollout_files = list_rollout_files(args.sessions_dir)
            for file_path in rollout_files:
                preload_session_context_from_file(file_path, session_context_by_id)
                last_offset = offsets.get(file_path)
                if not isinstance(last_offset, int) or last_offset < 0:
                    last_offset = initial_offset(file_path, args.tail_lines)
                size = os.path.getsize(file_path)
                if size < last_offset:
                    last_offset = 0

                if size == last_offset:
                    offsets[file_path] = last_offset
                    continue

                with open(file_path, "r", encoding="utf-8") as handle:
                    handle.seek(last_offset)
                    while True:
                        line = handle.readline()
                        if not line:
                            break
                        last_offset = handle.tell()
                        line = line.strip()
                        if not line:
                            continue
                        try:
                            record = json.loads(line)
                        except json.JSONDecodeError:
                            continue

                        event = map_record_to_event(
                            record=record,
                            file_path=file_path,
                            source_app=args.source_app,
                            call_name_by_id=call_name_by_id,
                            session_context_by_id=session_context_by_id,
                        )
                        if not event:
                            continue

                        ok = post_event(args.server_url, event)
                        if ok:
                            posted += 1
                            if args.verbose:
                                print(
                                    f"[bridge] posted {event['hook_event_type']} "
                                    f"session={event['session_id'][:8]}"
                                )
                        else:
                            failed += 1
                            if args.verbose:
                                print(
                                    f"[bridge] post failed type={event['hook_event_type']} "
                                    f"session={event['session_id'][:8]}"
                                )

                offsets[file_path] = last_offset

            state = {"offsets": offsets}
            save_state(args.state_file, state)

            if args.once:
                break
            time.sleep(max(0.2, args.poll_interval))
    except KeyboardInterrupt:
        pass

    print(f"[bridge] done posted={posted} failed={failed}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
