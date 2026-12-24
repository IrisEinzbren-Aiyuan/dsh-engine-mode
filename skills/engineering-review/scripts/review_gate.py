#!/usr/bin/env python3
"""Per-task review state and hash-based delivery gate (standard library only)."""

from __future__ import annotations

import argparse
import copy
import hashlib
import json
import os
import re
import sys
from datetime import datetime, timezone
from pathlib import Path

SCHEMA_VERSION = 1
TASK_RE = re.compile(r"^[\w][\w.-]{0,63}$", re.UNICODE)


class ReviewError(Exception):
    pass


def timestamp() -> str:
    return datetime.now(timezone.utc).isoformat()


def sha256(path: Path) -> str:
    if not path.is_file():
        raise ReviewError(f"File not found: {path}")
    digest = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def file_record(path_text: str) -> dict:
    path = Path(path_text).expanduser().resolve()
    return {"path": str(path), "sha256": sha256(path), "size": path.stat().st_size}


def validate_task(task: str) -> str:
    if not TASK_RE.fullmatch(task):
        raise ReviewError("Task ID must be 1-64 letters, digits, '_', '.', or '-', without path separators")
    return task


def state_path(root: Path, task: str) -> Path:
    return root / f"{validate_task(task)}.json"


def load_state(root: Path, task: str) -> dict:
    path = state_path(root, task)
    if not path.is_file():
        raise ReviewError(f"Review is not enabled for task: {task}")
    state = json.loads(path.read_text(encoding="utf-8"))
    if state.get("schemaVersion") != SCHEMA_VERSION:
        raise ReviewError(f"Unsupported review state schema in {path}")
    return state


def save_state(root: Path, state: dict) -> None:
    root.mkdir(parents=True, exist_ok=True)
    path = state_path(root, state["task"])
    temporary = path.with_suffix(path.suffix + f".{os.getpid()}.tmp")
    temporary.write_text(json.dumps(state, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    os.replace(temporary, path)


def add_event(state: dict, event: str, **details) -> None:
    state.setdefault("events", []).append({"event": event, "at": timestamp(), **details})
    state["updatedAt"] = timestamp()


def require_active(root: Path, task: str) -> dict:
    state = load_state(root, task)
    if not state.get("enabled"):
        raise ReviewError(f"Review is disabled for task: {task}")
    current_spec = file_record(state["spec"]["path"])
    if current_spec["sha256"] != state["spec"]["sha256"]:
        raise ReviewError("Task specification changed; re-enable review with the new specification")
    return state


def artifact_hashes(paths: list[str]) -> list[dict]:
    records = [file_record(item) for item in paths]
    unique = {item["path"]: item for item in records}
    if len(unique) != len(records):
        raise ReviewError("Duplicate artifact paths are not allowed")
    return records


def command_enable(args) -> dict:
    spec = file_record(args.spec)
    roles = [item.strip() for item in args.roles.split(",") if item.strip()]
    if not roles:
        raise ReviewError("At least one reviewer role is required")
    try:
        previous = load_state(args.root, args.task)
        events = previous.get("events", [])
        rounds = previous.get("rounds", 0)
    except ReviewError:
        events, rounds = [], 0
    state = {
        "schemaVersion": SCHEMA_VERSION,
        "task": validate_task(args.task),
        "enabled": True,
        "status": "pending",
        "spec": spec,
        "roles": roles,
        "rounds": rounds,
        "candidate": None,
        "approved": None,
        "createdAt": timestamp(),
        "events": events,
    }
    add_event(state, "enabled", specSha256=spec["sha256"], roles=roles)
    save_state(args.root, state)
    return state


def command_status(args) -> dict:
    path = state_path(args.root, args.task)
    if not path.is_file():
        return {"task": validate_task(args.task), "enabled": False, "status": "disabled"}
    return load_state(args.root, args.task)


def command_disable(args) -> dict:
    state = load_state(args.root, args.task)
    state["enabled"] = False
    state["status"] = "disabled"
    state["approved"] = None
    add_event(state, "disabled")
    save_state(args.root, state)
    return state


def command_submit(args) -> dict:
    state = require_active(args.root, args.task)
    artifacts = artifact_hashes(args.artifact)
    state["rounds"] += 1
    state["candidate"] = {
        "round": state["rounds"],
        "submittedAt": timestamp(),
        "artifacts": artifacts,
    }
    state["approved"] = None
    state["status"] = "in_review"
    add_event(state, "submitted", round=state["rounds"], artifacts=artifacts)
    save_state(args.root, state)
    return state


def command_result(args) -> dict:
    state = require_active(args.root, args.task)
    candidate = state.get("candidate")
    if not candidate:
        raise ReviewError("No candidate has been submitted")
    report = file_record(args.report) if args.report else None
    if args.verdict == "pass":
        state["approved"] = copy.deepcopy(candidate)
        state["status"] = "approved"
    else:
        state["approved"] = None
        state["status"] = "needs_revision"
    add_event(state, "reviewed", round=candidate["round"], verdict=args.verdict, report=report)
    save_state(args.root, state)
    return state


def command_check(args) -> dict:
    state = require_active(args.root, args.task)
    approved = state.get("approved")
    if state.get("status") != "approved" or not approved:
        raise ReviewError("Current candidate is not approved")
    actual = artifact_hashes(args.artifact)
    expected_by_path = {item["path"]: item for item in approved["artifacts"]}
    actual_by_path = {item["path"]: item for item in actual}
    if set(expected_by_path) != set(actual_by_path):
        raise ReviewError("Checked artifact paths differ from the approved candidate")
    changed = [path for path in expected_by_path if expected_by_path[path]["sha256"] != actual_by_path[path]["sha256"]]
    if changed:
        raise ReviewError(f"Approved artifact hash mismatch: {', '.join(changed)}")
    return {
        "task": state["task"],
        "status": "approved",
        "round": approved["round"],
        "artifacts": actual,
        "verdict": "pass",
    }


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", type=Path, default=Path.cwd() / ".dsh-engine-mode" / "review")
    commands = parser.add_subparsers(dest="command", required=True)

    enable = commands.add_parser("enable")
    enable.add_argument("--task", required=True)
    enable.add_argument("--spec", required=True)
    enable.add_argument("--roles", default="task-compliance")
    enable.set_defaults(function=command_enable)

    status = commands.add_parser("status")
    status.add_argument("--task", required=True)
    status.set_defaults(function=command_status)

    disable = commands.add_parser("disable")
    disable.add_argument("--task", required=True)
    disable.set_defaults(function=command_disable)

    submit = commands.add_parser("submit")
    submit.add_argument("--task", required=True)
    submit.add_argument("--artifact", action="append", required=True)
    submit.set_defaults(function=command_submit)

    result = commands.add_parser("result")
    result.add_argument("--task", required=True)
    result.add_argument("--verdict", choices=["pass", "fail"], required=True)
    result.add_argument("--report")
    result.set_defaults(function=command_result)

    check = commands.add_parser("check")
    check.add_argument("--task", required=True)
    check.add_argument("--artifact", action="append", required=True)
    check.set_defaults(function=command_check)
    return parser


def main(argv: list[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)
    args.root = args.root.expanduser().resolve()
    try:
        validate_task(args.task)
        result = args.function(args)
        print(json.dumps(result, ensure_ascii=False, indent=2))
        return 0
    except (ReviewError, OSError, ValueError, json.JSONDecodeError) as error:
        print(json.dumps({"task": args.task, "verdict": "fail", "error": str(error)}, ensure_ascii=False))
        return 1 if args.command == "check" else 2


if __name__ == "__main__":
    sys.exit(main())
