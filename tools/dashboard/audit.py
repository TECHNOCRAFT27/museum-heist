#!/usr/bin/env python3
"""Audit the dashboard's data store (no database exists: JSON files + localStorage).

Checks every source the dashboard reads: file exists, parses, is fresh
(age vs its expected refresh), and team lists agree. Exit 1 on FAIL.

    python3 tools/dashboard/audit.py            # one audit
    python3 tools/dashboard/audit.py --watch 5  # re-audit every 5 seconds
"""
import argparse, json, time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DASH = ROOT / "tools" / "dashboard"
# path -> (expected max age in seconds, note) ; None age = static/read-only
SOURCES = {
    DASH / "state.json": (60, "office/task simulation (written by the UI every save)"),
    ROOT / "agents" / "performance.json": (3600, "HR scoring"),
    ROOT / "agents" / "calendar.json": (86400, "shifts"),
    ROOT / "agents" / "progress.json": (3600, "game progress shown on dashboard"),
    ROOT / "agents" / "agents.json": (86400, "roster"),
    ROOT / "agents" / "state.json": (3600, "agent tasks"),
    DASH / "godot_errors.json": (1800, "last Godot error collection"),
}
LIVE_APIS = ["/api/state", "/api/herdr", "/api/performance", "/api/calendar",
             "/api/progress", "/api/godot_errors", "/api/game-tuning"]

def audit() -> list[tuple[str, bool, str]]:
    results = []
    now = time.time()
    data = {}
    for path, (max_age, note) in SOURCES.items():
        label = str(path.relative_to(ROOT))
        try:
            raw = path.read_text(encoding="utf-8")
            data[path] = json.loads(raw)
        except FileNotFoundError:
            results.append((label, False, "MISSING")); continue
        except json.JSONDecodeError as exc:
            results.append((label, False, f"INVALID JSON: {exc}")); continue
        age = now - path.stat().st_mtime
        fresh = max_age is None or age <= max_age
        results.append((label, fresh, f"{age/60:.1f} min old (limit {max_age/60:.0f} min) - {note}" if not fresh
                        else f"{age/60:.1f} min old - {note}"))
    # Cross-source consistency: every roster agent should exist in performance + state.
    roster = [a["id"] for a in data.get(ROOT/"agents"/"agents.json", [])]
    perf = (data.get(ROOT/"agents"/"performance.json") or {}).get("agents", {})
    state = (data.get(ROOT/"agents"/"state.json") or {}).get("agents", {})
    for who, table, name in (("performance", perf, "agents/performance.json"),
                            ("state", state, "agents/state.json")):
        missing = [a for a in roster if a not in table]
        results.append((f"roster<->{who}", not missing,
                        "all roster agents present" if not missing else f"missing: {', '.join(missing)}"))
    # API contract: every route the UI polls must be served by server.py.
    server_src = (DASH / "server.py").read_text(encoding="utf-8")
    for route in LIVE_APIS:
        results.append((f"api {route}", route in server_src, "handled by server.py" if route in server_src else "NOT FOUND in server.py"))
    return results

def report(rows) -> int:
    fails = 0
    print(f"Dashboard audit {time.strftime('%H:%M:%S')}  (store: JSON files, no database)")
    for label, ok, detail in rows:
        print(f"  {'PASS' if ok else 'FAIL'}  {label:38} {detail}")
        fails += 0 if ok else 1
    print(f"  {len(rows)-fails}/{len(rows)} checks passed")
    return 1 if fails else 0

def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--watch", type=int, metavar="SECONDS", help="re-audit every N seconds (the API update cadence; 5 is the user's request)")
    args = ap.parse_args()
    code = report(audit())
    if args.watch:
        while True:
            time.sleep(args.watch)
            code = report(audit())
    return code

if __name__ == "__main__":
    raise SystemExit(main())
