#!/usr/bin/env python3
"""Stdlib-only server for the Virtual Office dashboard.

Serves this folder statically, plus a tiny JSON state API:

    GET  /api/state   -> contents of state.json
    POST /api/state   -> replace state.json with the posted JSON object
    GET  /api/performance -> agents/performance.json (HR scoring state)
    GET  /api/calendar    -> agents/calendar.json (team shifts/calendar)
    GET  /api/herdr   -> live Herdr agents (named agents only), via the
                         `herdr agent list` CLI; {"available": false, ...}
                         when Herdr is unreachable (dashboard still works)

Usage:
    python3 server.py            # http://127.0.0.1:8765
    python3 server.py 9000       # positional port override
    python3 server.py --port 9000 --host 0.0.0.0
"""

import argparse
import json
import shutil
import subprocess
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parent
STATE_FILE = ROOT / "state.json"
MAX_BODY_BYTES = 1_000_000
# Two POSTs can arrive at once (overlapping dashboard saves); serialize the
# read-modify-replace so state.json is never written from two threads.
STATE_WRITE_LOCK = threading.Lock()


class DashboardHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def end_headers(self):
        # Dashboard is live data — never let a browser cache a stale copy.
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    # --- helpers ---------------------------------------------------------
    def _send_json(self, payload, status=200):
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _is_state_path(self):
        return urlparse(self.path).path.rstrip("/") == "/api/state"

    def _agents_file(self, name):
        return ROOT.parent.parent / "agents" / name

    def _serve_agents_json(self, name):
        try:
            body = self._agents_file(name).read_bytes()
            json.loads(body.decode("utf-8"))  # validate before serving
        except FileNotFoundError:
            self._send_json({"available": False, "error": f"{name} not found"}, 404)
            return
        except (UnicodeDecodeError, json.JSONDecodeError) as exc:
            self._send_json({"available": False, "error": str(exc)}, 500)
            return
        except OSError as exc:
            self._send_json({"available": False, "error": str(exc)}, 500)
            return
        self.send_response(200)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _is_perf_path(self):
        return urlparse(self.path).path.rstrip("/") == "/api/performance"

    def _is_calendar_path(self):
        return urlparse(self.path).path.rstrip("/") == "/api/calendar"

    def _is_freelancers_path(self):
        return urlparse(self.path).path.rstrip("/") == "/api/freelancers"

    def _is_godot_errors_path(self):
        return urlparse(self.path).path.rstrip("/") == "/api/godot_errors"

    def _is_progress_path(self):
        return urlparse(self.path).path.rstrip("/") == "/api/progress"

    def _is_herdr_path(self):
        return urlparse(self.path).path.rstrip("/") == "/api/herdr"

    def _herdr_agents(self):
        """Live named Herdr agents, simplified for the dashboard.

        The dashboard's simulated task status stays in state.json; this
        endpoint only reports the real terminal/agent state from Herdr
        (idle/working/blocked/done + pane/workspace ids)."""
        if shutil.which("herdr") is None:
            return {"available": False, "error": "herdr binary not found", "agents": []}
        try:
            proc = subprocess.run(
                ["herdr", "agent", "list"], capture_output=True, text=True, timeout=5,
            )
            data = json.loads(proc.stdout or "")
        except Exception as exc:  # subprocess errors, timeouts, bad JSON
            return {"available": False, "error": str(exc), "agents": []}
        if not isinstance(data, dict):
            return {"available": False, "error": "unexpected herdr output", "agents": []}
        result = data.get("result")
        raw_agents = result.get("agents") if isinstance(result, dict) else None
        if not isinstance(raw_agents, list):
            raw_agents = []
        agents = []
        for a in raw_agents:
            if not isinstance(a, dict) or not a.get("name"):  # unnamed panes (e.g. the coordinator) are skipped
                continue
            agents.append({
                "name": a["name"],
                "agent": a.get("agent"),
                "status": a.get("agent_status"),
                "pane_id": a.get("pane_id"),
                "workspace_id": a.get("workspace_id"),
                "cwd": a.get("cwd"),
                "focused": bool(a.get("focused")),
            })
        return {"available": True, "agents": agents}

    # --- API -------------------------------------------------------------
    def do_GET(self):
        if self._is_perf_path():
            self._serve_agents_json("performance.json")
            return
        if self._is_calendar_path():
            self._serve_agents_json("calendar.json")
            return
        if self._is_freelancers_path():
            self._serve_agents_json("freelancers.json")
            return
        if self._is_progress_path():
            self._serve_agents_json("progress.json")
            return
        if self._is_godot_errors_path():
            try:
                body = (ROOT / "godot_errors.json").read_bytes()
                json.loads(body.decode("utf-8"))
            except FileNotFoundError:
                self._send_json({"available": False, "errors": [], "collected_at": None}, 200)
                return
            except (UnicodeDecodeError, json.JSONDecodeError) as exc:
                self._send_json({"available": False, "error": str(exc)}, 500)
                return
            except OSError as exc:
                self._send_json({"available": False, "error": str(exc)}, 500)
                return
            self.send_response(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        if self._is_herdr_path():
            self._send_json(self._herdr_agents())
            return
        if self._is_state_path():
            try:
                body = STATE_FILE.read_bytes()
                json.loads(body.decode("utf-8"))  # a corrupt/half-written file must not reach the client
            except FileNotFoundError:
                self._send_json({"error": "state.json not found"}, 404)
                return
            except (UnicodeDecodeError, json.JSONDecodeError) as exc:
                self._send_json({"error": f"state.json is not valid JSON: {exc}"}, 500)
                return
            except OSError as exc:
                self._send_json({"error": str(exc)}, 500)
                return
            self.send_response(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        if urlparse(self.path).path.startswith("/api/"):
            self._send_json({"error": "not found"}, 404)
            return
        super().do_GET()

    def do_POST(self):
        if not self._is_state_path():
            self._send_json({"error": "not found"}, 404)
            return

        try:
            length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            length = 0
        if length <= 0 or length > MAX_BODY_BYTES:
            self._send_json({"error": "invalid Content-Length"}, 400)
            return

        try:
            data = json.loads(self.rfile.read(length).decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError):
            self._send_json({"error": "body must be valid JSON"}, 400)
            return
        if not isinstance(data, dict):
            self._send_json({"error": "state must be a JSON object"}, 400)
            return

        # Atomic-ish write: temp file in same folder, then replace. The lock
        # keeps overlapping saves from interleaving on the temp file.
        with STATE_WRITE_LOCK:
            tmp = ROOT / ".state.json.tmp"
            try:
                tmp.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")
                tmp.replace(STATE_FILE)
            except OSError as exc:
                try:
                    tmp.unlink()
                except OSError:
                    pass
                self._send_json({"error": f"could not write state.json: {exc}"}, 500)
                return
        self._send_json({"ok": True})


def main():
    parser = argparse.ArgumentParser(description="Virtual Office dashboard server")
    parser.add_argument("port_pos", nargs="?", type=int, help="port (positional override)")
    parser.add_argument("--port", type=int, default=None, help="port (default 8765)")
    parser.add_argument("--host", default="127.0.0.1", help="bind host (default 127.0.0.1)")
    args = parser.parse_args()

    port = args.port if args.port is not None else (args.port_pos or 8765)
    server = ThreadingHTTPServer((args.host, port), DashboardHandler)
    print(f"Virtual Office dashboard: http://{args.host}:{port}  (Ctrl+C to stop)")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nStopped.")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
