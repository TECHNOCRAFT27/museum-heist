#!/usr/bin/env bash
# Collect Godot import/runtime errors into tools/dashboard/godot_errors.json.
# Run from the project root (or anywhere): writes the feed the dashboard serves
# via /api/godot_errors. Exit code stays 0 so it can run inside the loop.
set -uo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
OUT="$ROOT/tools/dashboard/godot_errors.json"
TMP="$(mktemp)"
cd "$ROOT"
{
  godot --headless --path . --import 2>&1
  godot --headless --path . --editor --quit-after 300 2>&1
  for scene in res://scenes/levels/museum.tscn res://scenes/levels/playground.tscn res://scenes/levels/test.tscn res://scenes/ui/main_menu.tscn; do
    godot --headless --path . "$scene" --quit-after 120 2>&1
  done
} | grep -E "SCRIPT ERROR|Parse Error|ERROR:|WARNING:" | grep -viE "MCP|RID allocations|leaked at exit|ObjectDB instances" | sed -E 's/^[[:space:]]+//' | sort | uniq -c | sort -rn | head -40 > "$TMP"
python3 - "$TMP" "$OUT" << 'PY'
import json, sys, datetime, pathlib
raw, out = sys.argv[1], sys.argv[2]
errors = []
for line in pathlib.Path(raw).read_text(errors="ignore").splitlines():
    line = line.strip()
    if not line: continue
    count, _, msg = line.partition(" ")
    errors.append(f"{msg} (x{count})" if count.isdigit() else line)
json.dump({"collected_at": datetime.datetime.now(datetime.timezone.utc).replace(microsecond=0).isoformat(),
           "errors": errors[:40]}, open(out, "w"), indent=2)
open(out, "a").write("\n")
print(f"{len(errors)} error line(s) -> {out}")
PY
rm -f "$TMP"
