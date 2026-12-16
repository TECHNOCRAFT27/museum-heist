#!/usr/bin/env python3
"""Loop runner: dispatch -> wait -> verify -> score (HR rules) -> repeat.

Drives the game-dev agent team through the backlog in
tools/loop/backlog.json, one agent at a time (agents edit the same repo,
so dispatches are serialised), using the Herdr CLI for terminals and the
HR rules for rewards and punishment.

    python3 tools/loop/loop.py --dry-run     # show what would happen
    python3 tools/loop/loop.py --once        # run one task
    python3 tools/loop/loop.py               # loop until backlog is empty
    python3 tools/loop/loop.py --rounds 3    # at most 3 tasks

Stdlib only. Never commits to git (the coordinator does that).
See agents/hr.md for the reward/punishment rules and docs/MEMORY.md for
the user's standing directives.
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
import shutil
import subprocess
import sys
from pathlib import Path
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parents[2]
LOOP_DIR = Path(__file__).resolve().parent
BACKLOG = LOOP_DIR / "backlog.json"
LOG = LOOP_DIR / "loop.log.jsonl"
PERFORMANCE = ROOT / "agents" / "performance.json"
CALENDAR = ROOT / "agents" / "calendar.json"
AGENT_STATE = ROOT / "agents" / "state.json"
ROSTER = ROOT / "agents" / "agents.json"


def now_iso() -> str:
    return dt.datetime.now(dt.timezone.utc).replace(microsecond=0).isoformat()


def log_event(event: dict) -> None:
    event["time"] = now_iso()
    with LOG.open("a", encoding="utf-8") as fh:
        fh.write(json.dumps(event, ensure_ascii=False) + "\n")


def load_json(path: Path, default=None):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except FileNotFoundError:
        return default


def write_json(path: Path, data) -> None:
    tmp = path.with_suffix(path.suffix + ".tmp")
    tmp.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    tmp.replace(path)


# --- Herdr -----------------------------------------------------------------

def herdr_available() -> bool:
    return shutil.which("herdr") is not None


def herdr(*args: str, timeout: int = 60) -> dict:
    proc = subprocess.run(["herdr", *args], capture_output=True, text=True, timeout=timeout)
    if proc.returncode != 0:
        raise RuntimeError(f"herdr {' '.join(args)} failed: {proc.stderr.strip()[:400]}")
    return json.loads(proc.stdout)


def live_agents() -> dict[str, dict]:
    """Named live agents by name (from `herdr agent list`)."""
    out: dict[str, dict] = {}
    for agent in herdr("agent", "list").get("result", {}).get("agents", []):
        if agent.get("name"):
            out[agent["name"]] = agent
    return out


# --- calendar ----------------------------------------------------------------

def on_shift(agent_id: str, cal: dict, when: dt.datetime) -> tuple[bool, str]:
    """Returns (is_on_shift, reason). Off-shift, lunch and leave block work."""
    schedule = (cal.get("agents") or {}).get(agent_id)
    if schedule is None:
        return True, "no calendar entry"
    tz = ZoneInfo(cal.get("timezone", "UTC"))
    local = when.astimezone(tz)
    if local.date().isoformat() in (cal.get("leave") or {}).get(agent_id, []):
        return False, "on leave"
    weekday = local.isoweekday()  # Mon=1..Sun=7
    if weekday not in schedule.get("workdays", []):
        return False, "day off"
    shift = schedule.get("shift")
    if weekday == 6 and schedule.get("saturday_shift"):
        shift = schedule["saturday_shift"]
    if not shift:
        return True, "no shift defined"
    start, end = shift
    hhmm = local.strftime("%H:%M")
    if not (start <= hhmm < end):
        return False, f"off shift ({start}-{end})"
    lunch = (cal.get("week_template") or {}).get("lunch")
    if lunch and lunch[0] <= hhmm < lunch[1]:
        return False, f"lunch break ({lunch[0]}-{lunch[1]})"
    return True, "on shift"


# --- verification -----------------------------------------------------------

def run_checks(checks: list[str], timeout: int = 180) -> list[dict]:
    results = []
    for check in checks:
        proc = subprocess.run(check, shell=True, cwd=ROOT, capture_output=True,
                              text=True, timeout=timeout)
        ok = proc.returncode == 0
        results.append({"cmd": check, "ok": ok, "exit": proc.returncode,
                        "output": (proc.stdout + proc.stderr)[-800:]})
        print(f"  verify: {'PASS' if ok else 'FAIL'}  {check}")
    return results


# --- scoring (HR rules, applied from agents/performance.json) ---------------

def apply_score(agent_id: str, kind: str, reason: str, qa_approved: bool = False) -> dict:
    """Append a scoring event for `agent_id` following hr.md rules."""
    perf = load_json(PERFORMANCE)
    if perf is None:
        return {"skipped": "performance.json missing"}
    rules = perf.get("rules", {})
    scoring = perf.get("scoring", {})
    entry = perf["agents"].setdefault(agent_id, {
        "xp": 0, "strikes": 0, "streak": 0, "tasks_done": 0, "tasks_failed": 0,
        "badges": [], "status": "active"})
    if entry.get("status") == "replaced":
        return {"skipped": "agent already replaced", "agent": agent_id}

    delta = int(scoring.get(kind, 0))
    if qa_approved:
        delta += int(scoring.get("qa_approved", 0))
    probation = entry.get("strikes", 0) >= int(rules.get("probation_strikes", 3))
    if probation and delta > 0:
        delta = int(delta * float(rules.get("probation_reward_multiplier", 0.5)))

    if kind in ("task_completed", "verify_pass"):
        entry["streak"] = entry.get("streak", 0) + 1
        entry["tasks_done"] = entry.get("tasks_done", 0) + 1
        if entry["streak"] % 3 == 0:
            delta += int(scoring.get("streak_bonus", 0))
            reason += " (+3-streak bonus)"
    elif kind in ("task_failed", "verify_error", "timeout", "missed_shift"):
        entry["strikes"] = entry.get("strikes", 0) + 1
        entry["streak"] = 0
        entry["tasks_failed"] = entry.get("tasks_failed", 0) + 1

    entry["xp"] = entry.get("xp", 0) + delta
    per_level = int(rules.get("xp_per_level", 100))
    for threshold, badge in ((100, "Reliable"), (300, "Star Performer"), (500, "MVP")):
        if entry["xp"] >= threshold and badge not in entry["badges"]:
            entry["badges"].append(badge)

    if entry["strikes"] >= int(rules.get("replacement_strikes", 5)):
        entry["status"] = "replaced"
    elif entry["strikes"] >= int(rules.get("probation_strikes", 3)):
        entry["status"] = "probation"
    elif entry["strikes"] == 0:
        entry["status"] = "active"

    perf.setdefault("events", []).append({
        "time": now_iso(), "agent": agent_id, "delta": delta,
        "reason": reason, "kind": kind,
        "xp_after": entry["xp"], "strikes_after": entry["strikes"]})
    perf["updated_at"] = now_iso()
    write_json(PERFORMANCE, perf)
    return {"agent": agent_id, "delta": delta, "xp": entry["xp"],
            "strikes": entry["strikes"], "status": entry["status"],
            "level": entry["xp"] // per_level + 1}


def replace_agent(agent_id: str, reason: str, dry_run: bool) -> dict:
    """HR replacement: retire the agent, note alumni, report the pane."""
    perf = load_json(PERFORMANCE, {"alumni": []})
    entry = perf.get("agents", {}).get(agent_id, {})
    new_name = f"{agent_id.replace('_', '-')}-v{len(perf.setdefault('alumni', [])) + 2}"
    if dry_run:
        return {"dry_run": True, "replaced": agent_id, "new_agent": new_name}
    perf["alumni"].append({"left": agent_id, "at": now_iso(), "reason": reason,
                           "record": entry, "successor": new_name})
    if entry:
        entry["status"] = "replaced"
    write_json(PERFORMANCE, perf)
    log_event({"kind": "replacement", "agent": agent_id, "successor": new_name,
               "reason": reason})
    return {"replaced": agent_id, "new_agent": new_name}


# --- dispatch ----------------------------------------------------------------

def dispatch(task: dict, agents: dict[str, dict], dry_run: bool) -> dict:
    name = task["agent"]
    live = agents.get(name)
    if live is None:
        return {"ok": False, "reason": f"agent {name!r} is not running in Herdr"}
    if live.get("agent_status") == "working":
        return {"ok": False, "reason": f"agent {name!r} is already working"}

    prompt = task["prompt"]
    if dry_run:
        print(f"[dry-run] would dispatch to {name} in {live.get('pane_id')}: {prompt[:120]}...")
        return {"ok": True, "dry_run": True}

    herdr("agent", "prompt", name, prompt)
    timeout_ms = int(task.get("timeout_s", 900)) * 1000
    try:
        herdr("agent", "wait", name, "--timeout", str(timeout_ms),
              timeout=int(task.get("timeout_s", 900)) + 30)
        outcome = "settled"
    except (RuntimeError, subprocess.TimeoutExpired) as exc:
        outcome = f"timeout: {exc}"
    output = ""
    try:
        output = subprocess.run(["herdr", "agent", "read", name,
                                 "--source", "recent-unwrapped", "--lines", "120"],
                                capture_output=True, text=True, timeout=30).stdout
    except subprocess.TimeoutExpired:
        pass
    return {"ok": outcome == "settled", "outcome": outcome, "output_tail": output[-1500:]}


# --- main loop ---------------------------------------------------------------

def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__,
                                    formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--once", action="store_true", help="run a single task")
    parser.add_argument("--rounds", type=int, default=0, help="max tasks (0 = until backlog is empty)")
    parser.add_argument("--dry-run", action="store_true", help="show planned dispatches only")
    parser.add_argument("--force", action="store_true", help="ignore the calendar")
    args = parser.parse_args()

    backlog = load_json(BACKLOG, {"tasks": []})
    tasks = backlog.get("tasks", [])
    if not tasks:
        print("Backlog is empty.")
        return 0
    if not herdr_available() and not args.dry_run:
        print("herdr CLI not found in PATH.", file=sys.stderr)
        return 1

    cal = load_json(CALENDAR, {})
    agents = {} if args.dry_run else live_agents()
    limit = 1 if args.once else args.rounds
    done = 0

    while tasks and (limit == 0 or done < limit):
        task = tasks[0]
        name = task["agent"]
        print(f"\n== task {task['id']} -> {name}: {task['title']}")
        allowed, why = on_shift(name, cal, dt.datetime.now(dt.timezone.utc))
        if not allowed and not args.force and not args.dry_run:
            print(f"  skip: {name} {why}")
            apply_score(name, "missed_shift" if "off shift" in why or "day off" in why else "task_failed",
                        f"task {task['id']} could not run: {why}")
            tasks.pop(0)
            backlog["tasks"] = tasks
            write_json(BACKLOG, backlog)
            continue

        result = dispatch(task, agents, args.dry_run)
        print(f"  dispatch: {result}")
        if args.dry_run:
            done += 1
            tasks.pop(0)
            continue
        if not result.get("ok"):
            apply_score(name, "timeout" if "timeout" in str(result) else "task_failed",
                        f"task {task['id']} failed: {result.get('reason') or result.get('outcome')}")
            tasks.pop(0)
            backlog["tasks"] = tasks
            write_json(BACKLOG, backlog)
            log_event({"kind": "task_failed", "task": task["id"], "agent": name, **result})
            done += 1
            continue

        checks = run_checks(task.get("verify", []))
        failed = [c for c in checks if not c["ok"]]
        if failed:
            score = apply_score(name, "verify_error", f"task {task['id']}: verification failed: {failed[0]['cmd']}")
        else:
            score = apply_score(name, "task_completed", f"task {task['id']}: {task['title']}")
            apply_score(name, "verify_pass", f"task {task['id']}: all checks passed")
        print(f"  score: {score}")

        if score.get("status") == "replaced":
            print(f"  HR: replacing {name} ({replace_agent(name, '5 strikes', args.dry_run)})")

        tasks.pop(0)
        backlog["tasks"] = tasks
        write_json(BACKLOG, backlog)
        log_event({"kind": "task_done", "task": task["id"], "agent": name,
                   "verified": not failed, "score": score})
        done += 1

    print(f"\nFinished {done} task(s); {len(tasks)} left in backlog.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
