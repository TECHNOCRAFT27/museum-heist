#!/usr/bin/env python3
"""Two-way bridge between the coordinator (me) and Codex.

The channel is detected automatically:
- LIVE  : the Codex CLI is installed and a `codex` agent is running in a
          Herdr pane -> messages are typed into its terminal and its replies
          are read back from the pane.
- FILE  : otherwise -> messages are appended to a durable mailbox
          (agents/inbox/<who>/messages.jsonl) that either side can read later.

    python3 tools/bridge/bridge.py status
    python3 tools/bridge/bridge.py start-codex           # needs the Codex CLI
    python3 tools/bridge/bridge.py send --to codex --text "Review the camera code"
    python3 tools/bridge/bridge.py send --to codex --file docs/CHATGPT_HANDOFF.md
    python3 tools/bridge/bridge.py read --for codex       # what was sent to Codex
    python3 tools/bridge/bridge.py read --for coordinator # Codex's replies
    python3 tools/bridge/bridge.py watch --for coordinator --timeout 60

Stdlib only. Never commits to git.
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
import shutil
import subprocess
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
INBOX = ROOT / "agents" / "inbox"
CODEX_AGENT_NAME = "codex"


def now_iso() -> str:
    return dt.datetime.now(dt.timezone.utc).replace(microsecond=0).isoformat()


def mailbox(who: str) -> Path:
    folder = INBOX / who
    folder.mkdir(parents=True, exist_ok=True)
    path = folder / "messages.jsonl"
    path.touch(exist_ok=True)
    return path


def codex_cli() -> str | None:
    return shutil.which("codex")


def herdr(*args: str, timeout: int = 30) -> str:
    proc = subprocess.run(["herdr", *args], capture_output=True, text=True, timeout=timeout)
    return proc.stdout


def live_codex() -> dict | None:
    """The running Codex agent in Herdr, if any."""
    if not shutil.which("herdr"):
        return None
    try:
        import json as _json
        data = _json.loads(herdr("agent", "list"))
    except Exception:
        return None
    for agent in data.get("result", {}).get("agents", []):
        if agent.get("agent") == "codex" or agent.get("name") == CODEX_AGENT_NAME:
            return agent
    return None


def channel() -> str:
    return "live" if live_codex() else "file"


def append(who: str, sender: str, text: str) -> dict:
    msg = {"time": now_iso(), "from": sender, "to": who, "text": text}
    with mailbox(who).open("a", encoding="utf-8") as fh:
        fh.write(json.dumps(msg, ensure_ascii=False) + "\n")
    return msg


def read_messages(who: str, limit: int) -> list[dict]:
    path = mailbox(who)
    lines = [ln for ln in path.read_text(encoding="utf-8").splitlines() if ln.strip()]
    return [json.loads(ln) for ln in lines[-limit:]]


# --- commands ----------------------------------------------------------------

def cmd_status(_args) -> int:
    cli = codex_cli()
    live = live_codex()
    ch = "live" if live else "file"
    print(f"channel: {ch}")
    print(f"codex CLI: {'yes ' + cli if cli else 'not installed'}")
    print(f"herdr codex pane: {live['pane_id'] if live else 'none'}")
    print(f"mailbox codex:       {mailbox('codex')}  ({len(read_messages('codex', 1000))} msg)")
    print(f"mailbox coordinator: {mailbox('coordinator')}  ({len(read_messages('coordinator', 1000))} msg)")
    return 0


def cmd_start_codex(args) -> int:
    cli = codex_cli()
    if cli is None:
        print("Codex CLI is not installed yet. Install it once, then re-run:\n"
              "  python3 tools/bridge/bridge.py start-codex", file=sys.stderr)
        return 1
    if live_codex():
        print(f"Codex is already running in {live_codex()['pane_id']}")
        return 0
    # Create a pane next to the coordinator's Herdr workspace and start Codex.
    out = herdr("pane", "split", args.base_pane, "--direction", "down",
                "--cwd", str(ROOT), "--no-focus")
    pane = json.loads(out)["result"]["pane"]["pane_id"]
    herdr("agent", "start", CODEX_AGENT_NAME, "--kind", "codex", "--pane", pane)
    print(f"Codex started in {pane} (agent name {CODEX_AGENT_NAME}). Use `send`/`read` next.")
    return 0


def cmd_send(args) -> int:
    if args.file:
        body = Path(args.file).read_text(encoding="utf-8")
        text = f"{args.text}\n\n[attached {args.file}]\n{body[:20000]}" if args.text else body[:20000]
    else:
        text = args.text or ""
    if not text.strip():
        print("Nothing to send (use --text or --file).", file=sys.stderr)
        return 2

    live = live_codex()
    if live and args.to == "codex":
        # Live channel: type the message into Codex's terminal.
        herdr("agent", "prompt", CODEX_AGENT_NAME, text)
        append("codex", "coordinator", text)
        print(f"sent to Codex in {live['pane_id']}")
        return 0
    msg = append(args.to, "coordinator", text)
    print(f"queued to {args.to} mailbox (Codex CLI not running): {msg['time']}")
    print("Start it later with start-codex; the message waits in the mailbox.")
    return 0


def cmd_read(args) -> int:
    msgs = read_messages(args.for_who, args.limit)
    if not msgs:
        print(f"No messages in the {args.for_who} mailbox.")
        return 0
    for m in msgs:
        print(f"[{m['time']}] {m['from']} -> {m['to']}: {m['text'][:500]}")
    return 0


def cmd_watch(args) -> int:
    seen = len(read_messages(args.for_who, 10_000))
    deadline = time.time() + args.timeout
    print(f"Watching the {args.for_who} mailbox for new messages ({args.timeout}s)…")
    while time.time() < deadline:
        msgs = read_messages(args.for_who, 10_000)
        if len(msgs) > seen:
            for m in msgs[seen:]:
                print(f"[{m['time']}] {m['from']}: {m['text'][:500]}")
            return 0
        time.sleep(1.5)
    print("No new messages before the timeout.")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__,
                                     formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = parser.add_subparsers(dest="cmd", required=True)

    sub.add_parser("status").set_defaults(fn=cmd_status)

    p = sub.add_parser("start-codex")
    p.add_argument("--base-pane", default="w1:p1", help="pane to split from (default w1:p1)")
    p.set_defaults(fn=cmd_start_codex)

    p = sub.add_parser("send")
    p.add_argument("--to", choices=["codex", "coordinator"], default="codex")
    p.add_argument("--text")
    p.add_argument("--file", help="file whose contents are included")
    p.set_defaults(fn=cmd_send)

    p = sub.add_parser("read")
    p.add_argument("--for", dest="for_who", choices=["codex", "coordinator"], default="coordinator")
    p.add_argument("--limit", type=int, default=20)
    p.set_defaults(fn=cmd_read)

    p = sub.add_parser("watch")
    p.add_argument("--for", dest="for_who", choices=["codex", "coordinator"], default="coordinator")
    p.add_argument("--timeout", type=int, default=60)
    p.set_defaults(fn=cmd_watch)

    args = parser.parse_args()
    return args.fn(args)


if __name__ == "__main__":
    sys.exit(main())
