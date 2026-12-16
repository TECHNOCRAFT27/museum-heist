#!/usr/bin/env bash
# Create the Herdr workspace for this project's 6 game-dev agents.
# Convention: Herdr is our terminal multiplexer (tmux is NOT used).
# Run from inside a Herdr pane (HERDR_ENV=1). Idempotent: if the
# "game-agents" workspace already exists it is listed, not recreated.
#
# Usage:
#   tools/herdr/setup-agents.sh             # create workspace + panes + start opencode agents
#   tools/herdr/setup-agents.sh --orient    # same, then send each agent an orientation prompt
#   tools/herdr/setup-agents.sh --status    # just show live herdr agents/panes (no changes)
set -uo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
LABEL="game-agents"
NAMES=(atlas nova pixel prism echo sentinel)

jget() { python3 -c "import json,sys; d=json.load(sys.stdin); print(eval(sys.argv[1]))" "$1"; }

if [[ "${1:-}" == "--status" ]]; then
  herdr workspace list
  herdr agent list
  exit 0
fi

if [[ "${HERDR_ENV:-}" != "1" ]]; then
  echo "ERROR: not inside a Herdr pane (HERDR_ENV != 1). Open this project in Herdr first." >&2
  exit 1
fi

EXISTING="$(herdr workspace list | jget "[w['workspace_id'] for w in d['result']['workspaces'] if w.get('label')=='$LABEL']")"
if [[ "$EXISTING" != "[]" ]]; then
  echo "Workspace $LABEL already exists: $EXISTING"
  herdr pane list | python3 -c "import json,sys; [print(p['pane_id'], p.get('agent'), p.get('agent_status'), p.get('cwd')) for p in json.load(sys.stdin)['result']['panes']]"
  exit 0
fi

CREATE="$(herdr workspace create --cwd "$ROOT" --label "$LABEL" --no-focus)"
WS="$(printf '%s' "$CREATE" | jget "d['result']['workspace']['workspace_id']")"
ROOTPANE="$(printf '%s' "$CREATE" | jget "d['result']['root_pane']['pane_id']")"
echo "workspace=$WS root_pane=$ROOTPANE"

split() { # split <target_pane> <direction> -> new pane id
  herdr pane split "$1" --direction "$2" --cwd "$ROOT" --no-focus \
    | jget "d['result']['pane']['pane_id']"
}

# 2 columns x 3 rows:  atlas | nova / pixel | echo / prism | sentinel
NOVA_PANE="$(split "$ROOTPANE" right)"
PIXEL_PANE="$(split "$ROOTPANE" down)"
PRISM_PANE="$(split "$PIXEL_PANE" down)"
ECHO_PANE="$(split "$NOVA_PANE" down)"
SENTINEL_PANE="$(split "$ECHO_PANE" down)"

declare -A PANES=(
  [atlas]="$ROOTPANE" [nova]="$NOVA_PANE" [pixel]="$PIXEL_PANE"
  [prism]="$PRISM_PANE" [echo]="$ECHO_PANE" [sentinel]="$SENTINEL_PANE"
)

for n in "${NAMES[@]}"; do
  herdr pane rename "${PANES[$n]}" "$n" >/dev/null && echo "pane ${PANES[$n]} -> $n"
done

# Record mapping for humans/tools (live state always comes from `herdr agent list`)
python3 - "$WS" "${PANES[@]}" <<'PY' > "$ROOT/tools/herdr/panes.json"
import json, sys
ws = sys.argv[1]; kv = sys.argv[2:]
panes = {kv[i]: kv[i+1] for i in range(0, len(kv), 2)}
print(json.dumps({"workspace_label": "game-agents", "workspace_id": ws, "panes": panes}, indent=2))
PY
echo "wrote tools/herdr/panes.json"

for n in "${NAMES[@]}"; do
  echo "starting $n (opencode) in ${PANES[$n]} ..."
  herdr agent start "$n" --kind opencode --pane "${PANES[$n]}" \
    || echo "WARNING: agent start failed for $n (see: herdr agent read ${PANES[$n]})" >&2
done

if [[ "${1:-}" == "--orient" ]]; then
  for n in "${NAMES[@]}"; do
    herdr agent prompt "$n" "You are agent $n for the Museum Heist Godot project in this repo. Read agents/$n.md and project.config.json, inspect only the paths your charter owns, and reply with: (1) your role in one line, (2) first task you would pick up, (3) anything blocking you. Do NOT edit any files yet and do not touch shared state files (agents/state.json, tools/dashboard/state.json) — Atlas (the coordinator pane) will dispatch real work. Keep the reply short." \
      || echo "WARNING: orientation prompt failed for $n" >&2
    echo "oriented $n"
  done
fi

echo "--- live agents ---"
herdr agent list
