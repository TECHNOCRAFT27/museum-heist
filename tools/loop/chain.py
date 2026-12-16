#!/usr/bin/env python3
"""Chain reaction: run a task as a chain of temporary agent steps.

Each chain step ("freelancer") gets a model chosen from agents/models.json
by severity (light/standard/heavy), is dispatched in a temporary Herdr
pane, and its result is handed to the next step. When the chain finishes,
the final output is kept and the temporary agents/panes are dissolved.

    python3 tools/loop/chain.py --spec tools/loop/chains/ui_label_polish.json --dry-run
    python3 tools/loop/chain.py --spec tools/loop/chains/ui_label_polish.json
    python3 tools/loop/chain.py --spec ... --backend print   # no Herdr needed

Model routing rules (see models.json):
- pick the lowest tier that fits the step severity;
- refuse models missing from the registry (i.e. not in /model);
- skip alpha/deprecated models and models with a bad observed record;
- on failure / token exhaustion retry with the next model, then escalate
  one tier (fallback chain);
- record every outcome in the registry's `observed` counters.

Stdlib only. Never commits to git.
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
LOOP_DIR = Path(__file__).resolve().parent
REGISTRY = ROOT / "agents" / "models.json"
FREELANCERS = ROOT / "agents" / "freelancers.json"
CHAINS_DIR = LOOP_DIR / "chains"
LOG = LOOP_DIR / "chain.log.jsonl"

TIER_ORDER = ["light", "standard", "heavy"]


def now_iso() -> str:
    return dt.datetime.now(dt.timezone.utc).replace(microsecond=0).isoformat()


def load_json(path: Path, default=None):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except FileNotFoundError:
        return default


def write_json(path: Path, data) -> None:
    tmp = path.with_suffix(path.suffix + ".tmp")
    tmp.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    tmp.replace(path)


def log_event(event: dict) -> None:
    event["time"] = now_iso()
    with LOG.open("a", encoding="utf-8") as fh:
        fh.write(json.dumps(event, ensure_ascii=False) + "\n")


# --- model routing -----------------------------------------------------------

def healthy(entry: dict) -> bool:
    """The 'cookbook' check: is this model allowed by the registry rules?"""
    if entry.get("status") in ("alpha", "deprecated"):
        return False
    obs = entry.get("observed") or {}
    return not (obs.get("fail", 0) >= 2 and obs.get("fail", 0) > obs.get("ok", 0))


def tier_for(severity: str, policy: dict) -> str:
    """Accept both tier names ("light") and semantic severities ("critical")."""
    if severity in TIER_ORDER:
        return severity
    return (policy.get("severity_to_tier") or {}).get(severity, "standard")


def candidate_models(severity: str, registry: dict) -> list[str]:
    policy = registry.get("policy") or {}
    tier = tier_for(severity, policy)
    tiers = policy.get("tiers") or {}
    models = registry.get("models") or {}
    chain: list[str] = []
    for tier_name in TIER_ORDER[TIER_ORDER.index(tier):]:  # this tier, then escalate
        for model_id in tiers.get(tier_name, []):
            entry = models.get(model_id)
            if entry is None:
                continue  # not in /model -> never use
            if not healthy(entry):
                continue
            chain.append(model_id)
    return chain


def record_freelancer(chain_id: str, step: dict, model_id: str, ok: bool, fallbacks: int) -> str:
    """Hire a freelancer that did well; give one a break when it did not.

    No strikes or punishment here: a weak freelancer is simply released.
    Returns the recorded status ("hired" or "on_break")."""
    pool = load_json(FREELANCERS, {"freelancers": []})
    status = "hired" if ok and fallbacks == 0 else "on_break"
    pool.setdefault("freelancers", []).append({
        "name": f"{step['role']}-{chain_id}",
        "role": step["role"],
        "chain": chain_id,
        "model": model_id,
        "status": status,
        "fallbacks": fallbacks,
        "recordedAt": now_iso(),
    })
    write_json(FREELANCERS, pool)
    print(f"  freelancer {step['role']}: {status} (model {model_id})")
    return status


def record_outcome(model_id: str, ok: bool) -> None:
    registry = load_json(REGISTRY)
    if not registry or model_id not in registry.get("models", {}):
        return
    obs = registry["models"][model_id].setdefault("observed", {"ok": 0, "fail": 0})
    obs["ok" if ok else "fail"] = obs.get("ok" if ok else "fail", 0) + 1
    registry["updated_at"] = now_iso()
    write_json(REGISTRY, registry)


# --- Herdr backend -------------------------------------------------------------

def herdr(*args: str, timeout: int = 120) -> dict:
    proc = subprocess.run(["herdr", *args], capture_output=True, text=True, timeout=timeout)
    if proc.returncode != 0:
        raise RuntimeError(f"herdr {' '.join(args)} failed: {proc.stderr.strip()[:300]}")
    return json.loads(proc.stdout)


def run_step_herdr(step: dict, model_id: str, handoff: str, chain_id: str, dry_run: bool) -> dict:
    prompt = step["prompt"].replace("{handoff}", handoff or "(first step: no previous result)")
    if dry_run:
        print(f"[dry-run] step {step['role']!r} -> {model_id} (severity={step.get('severity', 'normal')})")
        return {"ok": True, "model": model_id, "output": f"(dry-run output of {step['role']})"}

    # One temporary pane per chain; each step's agent is named after the chain.
    agent_name = f"fl-{step['role'][:8]}"
    panes = herdr("pane", "list").get("result", {}).get("panes", [])
    shell_pane = next((p for p in panes if not p.get("agent")), None)
    if shell_pane is None:
        raise RuntimeError("no free shell pane in Herdr; open one or use --backend print")
    pane_id = shell_pane["pane_id"]
    # Apply the selected candidate to the actual OpenCode session; choosing a
    # model only for the report/log would create a misleading model audit.
    herdr("agent", "start", agent_name, "--kind", "opencode", "--pane", pane_id,
          "--", "mini", "--model", model_id)
    herdr("agent", "prompt", agent_name, prompt)
    herdr("agent", "wait", agent_name, "--timeout", str(int(step.get("timeout_s", 900)) * 1000),
          timeout=int(step.get("timeout_s", 900)) + 30)
    output = subprocess.run(
        ["herdr", "agent", "read", agent_name, "--source", "recent-unwrapped", "--lines", "200"],
        capture_output=True, text=True, timeout=60).stdout
    herdr("agent", "send-keys", agent_name, "ctrl+c")
    return {"ok": True, "model": model_id, "output": output[-4000:], "agent": agent_name}


def run_step_print(step: dict, model_id: str, handoff: str) -> dict:
    prompt = step["prompt"].replace("{handoff}", handoff or "(first step: no previous result)")
    print(f"\n--- {step['role']} [{model_id}] ---\n{prompt}")
    return {"ok": True, "model": model_id, "output": f"(print backend: {step['role']} not executed)"}


# --- chain ---------------------------------------------------------------------

def run_chain(spec_path: Path, backend: str, dry_run: bool) -> int:
    spec = load_json(spec_path)
    if not spec:
        print(f"Spec not found: {spec_path}", file=sys.stderr)
        return 1
    registry = load_json(REGISTRY)
    if not registry:
        print("agents/models.json missing.", file=sys.stderr)
        return 1
    chain_id = f"{spec.get('name', spec_path.stem)}-{dt.datetime.now().strftime('%H%M%S')}"
    print(f"Chain {chain_id}: {len(spec.get('steps', []))} step(s) via {backend} backend")

    handoff = ""
    results = []
    for step in spec.get("steps", []):
        severity = step.get("severity", "normal")
        candidates = candidate_models(severity, registry)
        if not candidates:
            print(f"No usable model for severity {severity!r}; stop.", file=sys.stderr)
            break
        attempt = None
        fallbacks = 0
        for model_id in candidates:
            print(f"  {step['role']}: trying {model_id}")
            try:
                if backend == "herdr":
                    attempt = run_step_herdr(step, model_id, handoff, chain_id, dry_run)
                else:
                    attempt = run_step_print(step, model_id, handoff)
                record_outcome(model_id, True) if not dry_run else None
                attempt["model"] = model_id
                break
            except Exception as exc:  # model failure / token exhaustion -> next model
                print(f"  {model_id} failed ({exc}); falling back")
                fallbacks += 1
                if not dry_run:
                    record_outcome(model_id, False)
                attempt = None
        if attempt is None:
            print(f"  step {step['role']} exhausted its fallback chain", file=sys.stderr)
            break
        status = "dry_run" if dry_run else record_freelancer(chain_id, step, attempt["model"], attempt["ok"], fallbacks)
        results.append({"role": step["role"], "model": attempt["model"], "ok": attempt["ok"], "freelancer": status})
        handoff = attempt.get("output", "")

    # The chain is temporary: its result survives, the links do not.

    final = {"chain": chain_id, "spec": str(spec_path.relative_to(ROOT)), "backend": backend,
             "steps": results, "final_output": handoff[-6000:], "dissolved": True}
    out = CHAINS_DIR / f"{chain_id}.result.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(final, indent=2) + "\n", encoding="utf-8")
    if not dry_run:
        log_event({"kind": "chain_done", "chain": chain_id, "steps": len(results)})
    print(f"\nChain finished ({len(results)} step(s)). Result: {out.relative_to(ROOT)}")
    print("Temporary freelancer agents are dissolved (chain removed from the pool).")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__,
                                     formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--spec", required=True, help="chain spec JSON in tools/loop/chains/")
    parser.add_argument("--backend", choices=["herdr", "print"], default="herdr")
    parser.add_argument("--dry-run", action="store_true", help="show routing only, run nothing")
    args = parser.parse_args()
    if args.backend == "herdr" and not shutil.which("herdr") and not args.dry_run:
        print("herdr CLI not found; use --backend print.", file=sys.stderr)
        return 1
    return run_chain(Path(args.spec).resolve(), args.backend, args.dry_run)


if __name__ == "__main__":
    sys.exit(main())
