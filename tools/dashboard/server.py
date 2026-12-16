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
import ipaddress
import json
import math
import os
import re
import shutil
import subprocess
import threading
import urllib.error
import urllib.request
from datetime import datetime, timezone
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parent
STATE_FILE = ROOT / "state.json"
PROJECT_ROOT = ROOT.parent.parent
TUNING_FILE = PROJECT_ROOT / "config" / "game_tuning.json"
MAX_BODY_BYTES = 1_000_000
# Two POSTs can arrive at once (overlapping dashboard saves); serialize the
# read-modify-replace so state.json is never written from two threads.
STATE_WRITE_LOCK = threading.Lock()
TUNING_DEFAULTS = {
    "player_speed": 200.0,
    "camera_merge_distance": 430.0,
    "camera_split_distance": 510.0,
    "target_distance_m": 4.0,
    "glass_tolerance_m": 1.0,
}
TUNING_LIMITS = {
    "player_speed": (80, 360), "camera_merge_distance": (250, 650),
    "camera_split_distance": (300, 850), "target_distance_m": (2.5, 5.0),
    "glass_tolerance_m": (0.2, 2.0),
}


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

    def _is_local_client(self):
        try:
            return ipaddress.ip_address(self.client_address[0]).is_loopback
        except ValueError:
            return False

    def _read_json_body(self):
        try:
            length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            length = 0
        if length <= 0 or length > MAX_BODY_BYTES:
            raise ValueError("invalid Content-Length")
        try:
            raw = self.rfile.read(length)
            if len(raw) != length:
                raise ValueError("incomplete request body")
            data = json.loads(raw.decode("utf-8"))
        except (UnicodeDecodeError, json.JSONDecodeError) as exc:
            raise ValueError("body must be valid JSON") from exc
        if not isinstance(data, dict):
            raise ValueError("body must be a JSON object")
        return data

    def _read_tuning(self):
        try:
            data = json.loads(TUNING_FILE.read_text(encoding="utf-8"))
            if not isinstance(data, dict):
                raise ValueError("tuning file must contain an object")
            version = data.get("version", 1)
            if isinstance(version, bool) or not isinstance(version, int) or version != 1:
                raise ValueError("unsupported tuning version (expected 1)")
            revision = data.get("revision", 0)
            if isinstance(revision, bool) or not isinstance(revision, int) or revision < 0:
                raise ValueError("revision must be a non-negative integer")
            updated_at = data.get("updated_at")
            if updated_at is not None and not isinstance(updated_at, str):
                raise ValueError("updated_at must be a string or null")
            values = data.get("values", {})
            if not isinstance(values, dict):
                raise ValueError("values must be an object")
            if any(isinstance(values.get(key, default), bool) or
                   not isinstance(values.get(key, default), (int, float))
                   for key, default in TUNING_DEFAULTS.items()):
                raise ValueError("tuning values must be numbers")
            try:
                normalized = {key: float(values.get(key, value)) for key, value in TUNING_DEFAULTS.items()}
            except OverflowError as exc:
                raise ValueError("tuning values are too large") from exc
            if not all(math.isfinite(value) for value in normalized.values()):
                raise ValueError("tuning values must be finite numbers")
            for key, value in normalized.items():
                low, high = TUNING_LIMITS[key]
                if not low <= value <= high:
                    raise ValueError(f"{key} must be between {low} and {high}")
            if normalized["camera_split_distance"] <= normalized["camera_merge_distance"]:
                raise ValueError("split distance must be greater than merge distance")
            return {
                "version": version,
                "revision": revision,
                "updated_at": updated_at,
                "values": normalized,
            }
        except FileNotFoundError:
            return {"version": 1, "revision": 0, "updated_at": None, "values": TUNING_DEFAULTS.copy()}

    def _openai_models(self):
        key = os.environ.get("OPENAI_API_KEY", "").strip()
        if not key:
            return None, "Set OPENAI_API_KEY in the environment before starting server.py."
        request = urllib.request.Request(
            "https://api.openai.com/v1/models",
            headers={"Authorization": f"Bearer {key}", "Accept": "application/json"},
        )
        try:
            with urllib.request.urlopen(request, timeout=20) as response:
                payload = json.loads(response.read().decode("utf-8"))
            if not isinstance(payload, dict) or not isinstance(payload.get("data", []), list):
                raise ValueError("OpenAI returned an unexpected model-list response")
            excluded = ("image", "audio", "realtime", "transcribe", "tts", "whisper", "embedding", "moderation")
            models = [item["id"] for item in payload.get("data", [])
                      if isinstance(item, dict) and isinstance(item.get("id"), str)
                      and re.match(r"^(gpt-|o[1-9])", item["id"], re.I)
                      and not any(term in item["id"].lower() for term in excluded)]
            return sorted(models), None
        except urllib.error.HTTPError as exc:
            return None, f"OpenAI model list returned HTTP {exc.code}. Check the key and API project access."
        except (urllib.error.URLError, TimeoutError, json.JSONDecodeError, OSError, ValueError) as exc:
            return None, f"Could not reach OpenAI: {exc}"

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
        if urlparse(self.path).path.startswith("/api/") and not self._is_local_client():
            self._send_json({"error": "dashboard API is available only to local clients"}, 403)
            return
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
        route = urlparse(self.path).path.rstrip("/")
        if route in ("/api/game-tuning", "/api/ai/status", "/api/ai/models", "/api/model-routing") and not self._is_local_client():
            self._send_json({"error": "this control is available only from the local dashboard"}, 403)
            return
        if route == "/api/game-tuning":
            try:
                self._send_json(self._read_tuning())
            except (OSError, ValueError, TypeError, OverflowError, json.JSONDecodeError) as exc:
                self._send_json({"error": f"invalid game tuning file: {exc}"}, 500)
            return
        if route == "/api/ai/status":
            self._send_json({"configured": bool(os.environ.get("OPENAI_API_KEY", "").strip()),
                             "default_model": os.environ.get("OPENAI_MODEL", "gpt-6-luna")})
            return
        if route == "/api/ai/models":
            models, error = self._openai_models()
            self._send_json({"models": models or [], "error": error})
            return
        if route == "/api/model-routing":
            try:
                registry = json.loads((PROJECT_ROOT / "agents" / "models.json").read_text(encoding="utf-8"))
                if not isinstance(registry, dict):
                    raise ValueError("model registry must be an object")
                policy = registry.get("policy", {})
                tiers = policy.get("tiers", {}) if isinstance(policy, dict) else None
                models = registry.get("models", {})
                if not isinstance(tiers, dict) or not isinstance(models, dict) or not all(isinstance(item, dict) for item in models.values()):
                    raise ValueError("model registry tiers and models must be objects")
                routes = {}
                for tier in ("light", "standard", "heavy"):
                    tier_models = tiers.get(tier, [])
                    if not isinstance(tier_models, list) or not all(isinstance(mid, str) for mid in tier_models):
                        raise ValueError(f"model registry {tier} tier must be a list of model ids")
                    ids = [mid for mid in tier_models
                           if mid in models and models[mid].get("provider") == "opencode"
                           and models[mid].get("status") not in ("alpha", "deprecated")]
                    routes[tier] = {"selected": ids[0] if ids else "", "options": [
                        {"id": mid, "name": models[mid].get("name", mid)} for mid in ids]}
                self._send_json({"routes": routes})
            except (OSError, ValueError, TypeError) as exc:
                self._send_json({"error": f"model registry unavailable: {exc}"}, 500)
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
        route = urlparse(self.path).path.rstrip("/")
        if route not in ("/api/state", "/api/game-tuning", "/api/ai/translate", "/api/herdr/dispatch", "/api/model-routing"):
            self._send_json({"error": "not found"}, 404)
            return
        origin = self.headers.get("Origin")
        if not self._is_local_client() or (origin and origin.split("//", 1)[-1].split("/", 1)[0] != self.headers.get("Host")):
            self._send_json({"error": "this control is available only from the local dashboard"}, 403)
            return
        try:
            data = self._read_json_body()
        except ValueError as exc:
            self._send_json({"error": str(exc)}, 400)
            return

        if route == "/api/game-tuning":
            values = data.get("values")
            if not isinstance(values, dict) or set(values) != set(TUNING_DEFAULTS):
                self._send_json({"error": "values must contain exactly the listed game tuning fields"}, 400)
                return
            try:
                if any(isinstance(values[key], bool) or not isinstance(values[key], (int, float))
                       for key in TUNING_DEFAULTS):
                    raise TypeError("tuning values must be numbers")
                normalized = {key: float(values[key]) for key in TUNING_DEFAULTS}
            except (TypeError, ValueError, OverflowError):
                self._send_json({"error": "all tuning values must be numbers"}, 400)
                return
            for key, value in normalized.items():
                low, high = TUNING_LIMITS[key]
                if not low <= value <= high:
                    self._send_json({"error": f"{key} must be between {low} and {high}"}, 400)
                    return
            if normalized["camera_split_distance"] <= normalized["camera_merge_distance"]:
                self._send_json({"error": "split distance must be greater than merge distance"}, 400)
                return
            with STATE_WRITE_LOCK:
                try:
                    previous = self._read_tuning()
                except (OSError, ValueError, TypeError, OverflowError) as exc:
                    self._send_json({"error": f"invalid game tuning file: {exc}"}, 500)
                    return
                saved = {"version": 1, "revision": previous["revision"] + 1,
                         "updated_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
                         "values": normalized}
                # A per-process/thread temp name keeps two dashboard servers (or
                # overlapping saves) from clobbering each other's temp file.
                tmp = TUNING_FILE.with_name(
                    f".{TUNING_FILE.name}.{os.getpid()}.{threading.get_ident()}.tmp")
                try:
                    TUNING_FILE.parent.mkdir(parents=True, exist_ok=True)
                    tmp.write_text(json.dumps(saved, indent=2) + "\n", encoding="utf-8")
                    tmp.replace(TUNING_FILE)
                except OSError as exc:
                    try:
                        tmp.unlink()
                    except OSError:
                        pass
                    self._send_json({"error": f"could not write game tuning file: {exc}"}, 500)
                    return
            self._send_json({"ok": True, **saved})
            return

        if route == "/api/ai/translate":
            prompt = data.get("prompt")
            model = data.get("model") or os.environ.get("OPENAI_MODEL", "gpt-6-luna")
            language = data.get("language", "match")
            if not isinstance(prompt, str) or not prompt.strip() or len(prompt) > 8000:
                self._send_json({"error": "Enter a prompt between 1 and 8000 characters."}, 400)
                return
            if not isinstance(model, str) or not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9._:-]{0,120}", model):
                self._send_json({"error": "invalid model id"}, 400)
                return
            if language not in ("match", "en", "hi"):
                self._send_json({"error": "language must be match, en, or hi"}, 400)
                return
            key = os.environ.get("OPENAI_API_KEY", "").strip()
            if not key:
                self._send_json({"error": "OpenAI is not connected. Set OPENAI_API_KEY before starting the dashboard server."}, 503)
                return
            language_rule = {"match": "Reply in the language the user used. Preserve Hindi-English code-switching when useful.",
                             "en": "Write the result in plain, easy English.",
                             "hi": "Write the result in simple Hindi (Devanagari), keeping common programming terms in English."}[language]
            instructions = (
                "You are the intent compiler for a small Godot game project called Museum Heist. "
                "Turn casual, mixed-language ideas into a clear, reviewable software task without changing the user's intent. "
                "Do not invent design decisions. Mark unknowns as questions or assumptions. " + language_rule + "\n\n"
                "Return these sections: Goal; Player-facing result; Implementation instructions; "
                "Files or systems likely involved (say 'to inspect' when uncertain); Acceptance checks; "
                "Open questions. Use short sentences and concrete verbs. Preserve explicit constraints and distinguish suggestions from requirements."
            )
            request_body = json.dumps({"model": model, "instructions": instructions,
                                       "input": prompt.strip(), "max_output_tokens": 1400}).encode("utf-8")
            request = urllib.request.Request(
                "https://api.openai.com/v1/responses", data=request_body,
                headers={"Authorization": f"Bearer {key}", "Content-Type": "application/json"}, method="POST")
            try:
                with urllib.request.urlopen(request, timeout=75) as response:
                    payload = json.loads(response.read().decode("utf-8"))
                if not isinstance(payload, dict):
                    raise ValueError("OpenAI returned an unexpected response")
                output = payload.get("output_text")
                if not output:
                    output = "\n".join(part.get("text", "") for item in payload.get("output", [])
                                        for part in item.get("content", []) if part.get("type") == "output_text")
                if not output:
                    raise ValueError("OpenAI returned no text output")
                self._send_json({"text": output, "model": model,
                                 "usage": payload.get("usage", {})})
            except urllib.error.HTTPError as exc:
                self._send_json({"error": f"OpenAI returned HTTP {exc.code}. Check model access and API usage limits."}, 502)
            except (urllib.error.URLError, TimeoutError, OSError, json.JSONDecodeError, ValueError) as exc:
                self._send_json({"error": f"OpenAI request failed: {exc}"}, 502)
            return

        if route == "/api/herdr/dispatch":
            name, prompt = data.get("agent"), data.get("prompt")
            live = self._herdr_agents()
            known = {item.get("name") for item in live.get("agents", [])}
            if not isinstance(name, str) or not live.get("available") or name not in known:
                self._send_json({"error": "agent is not available in the live Herdr workspace"}, 409)
                return
            if not isinstance(prompt, str) or not prompt.strip() or len(prompt) > 8000:
                self._send_json({"error": "prompt must be between 1 and 8000 characters"}, 400)
                return
            try:
                proc = subprocess.run(["herdr", "agent", "prompt", name, prompt.strip()],
                                      capture_output=True, text=True, timeout=25)
                if proc.returncode != 0:
                    self._send_json({"error": (proc.stderr or proc.stdout).strip()[:500] or "Herdr rejected the dispatch"}, 502)
                    return
                self._send_json({"ok": True, "agent": name, "message": "Task sent to the live Herdr agent."})
            except (OSError, subprocess.TimeoutExpired) as exc:
                self._send_json({"error": f"Herdr dispatch failed: {exc}"}, 502)
            return

        if route == "/api/model-routing":
            selected = data.get("selected")
            if not isinstance(selected, dict) or set(selected) != {"light", "standard", "heavy"}:
                self._send_json({"error": "select one model for light, standard, and heavy work"}, 400)
                return
            registry_path = PROJECT_ROOT / "agents" / "models.json"
            try:
                with STATE_WRITE_LOCK:
                    registry = json.loads(registry_path.read_text(encoding="utf-8"))
                    if not isinstance(registry, dict):
                        raise ValueError("model registry must be an object")
                    models = registry.get("models", {})
                    policy = registry.get("policy", {})
                    tiers = policy.get("tiers", {}) if isinstance(policy, dict) else None
                    if not isinstance(models, dict) or not isinstance(tiers, dict) or not all(isinstance(item, dict) for item in models.values()):
                        raise ValueError("model registry has invalid models or tiers")
                    for tier, model_id in selected.items():
                        ids = tiers.get(tier, [])
                        if not isinstance(model_id, str) or model_id not in ids or model_id not in models:
                            self._send_json({"error": f"{model_id!r} is not available in the {tier} tier"}, 400)
                            return
                        if models[model_id].get("provider") != "opencode" or models[model_id].get("status") in ("alpha", "deprecated"):
                            self._send_json({"error": "only active OpenCode models can be selected"}, 400)
                            return
                    for tier, model_id in selected.items():
                        tiers[tier] = [model_id] + [item for item in tiers[tier] if item != model_id]
                    registry["updated_at"] = datetime.now(timezone.utc).isoformat(timespec="seconds")
                    tmp = registry_path.with_suffix(".json.tmp")
                    tmp.write_text(json.dumps(registry, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
                    tmp.replace(registry_path)
                self._send_json({"ok": True, "selected": selected})
            except (OSError, ValueError, TypeError, json.JSONDecodeError) as exc:
                self._send_json({"error": f"could not update model routing: {exc}"}, 500)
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
