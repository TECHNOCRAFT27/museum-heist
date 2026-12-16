/* Virtual Office dashboard — vanilla JS.
   Works from file:// (embedded default + localStorage) and from server.py
   (GET/POST /api/state -> state.json). All /api calls fail gracefully. */
'use strict';

const LS_KEY = 'virtualOfficeState.v1';
const TICK_MS = 2000;
const HERDR_POLL_MS = 3000; // dashboard live-refresh cycle (with on-screen countdown)
const MAX_LOG = 100;

const STATUSES = ['idle', 'working', 'blocked', 'done'];
const TASK_STATUSES = ['backlog', 'doing', 'done'];
let compiledTaskText = '';

/* Seed roster — mirrors state.json exactly (agents/tasks/status/progress). */
const SEED_AGENTS = [
  {
    id: 'atlas', name: 'Atlas', role: 'Lead Developer / Coordinator', color: '#f59e0b',
    status: 'working', currentTask: 'Plan sprint board', progress: 40, deskLabel: 'Desk 1',
    tasks: [
      { id: 'atlas-1', title: 'Plan sprint board', status: 'doing' },
      { id: 'atlas-2', title: 'Restructure project layout', status: 'done' },
      { id: 'atlas-3', title: 'Audit scenes/props/glass_frame.tscn', status: 'done' },
    ],
  },
  {
    id: 'nova', name: 'Nova', role: 'Gameplay Programmer', color: '#38bdf8',
    status: 'working', currentTask: 'Tune glass tilt physics', progress: 55, deskLabel: 'Desk 2',
    tasks: [
      { id: 'nova-1', title: 'Tune glass tilt physics', status: 'doing' },
      { id: 'nova-2', title: 'Wire Bob/Joe co-op carry sync', status: 'backlog' },
      { id: 'nova-3', title: 'Glass carry prototype', status: 'done' },
    ],
  },
  {
    id: 'pixel', name: 'Pixel', role: 'Level / Scene Designer', color: '#a78bfa',
    status: 'working', currentTask: 'Lay out Museum gallery 2', progress: 25, deskLabel: 'Desk 3',
    tasks: [
      { id: 'pixel-1', title: 'Lay out Museum gallery 2', status: 'doing' },
      { id: 'pixel-2', title: 'Block out gallery 3 heist route', status: 'backlog' },
      { id: 'pixel-3', title: 'Museum gallery 1 layout', status: 'done' },
    ],
  },
  {
    id: 'prism', name: 'Prism', role: 'Artist / Props & Scenes', color: '#f472b6',
    status: 'idle', currentTask: '', progress: 0, deskLabel: 'Desk 4',
    tasks: [
      { id: 'prism-1', title: 'Polish glass_frame.tscn outline', status: 'backlog' },
      { id: 'prism-2', title: 'Model marble plinth props', status: 'backlog' },
      { id: 'prism-3', title: 'Glass frame material pass', status: 'done' },
    ],
  },
  {
    id: 'echo', name: 'Echo', role: 'UI/UX Designer', color: '#34d399',
    status: 'working', currentTask: 'Mission HUD readability', progress: 70, deskLabel: 'Desk 5',
    tasks: [
      { id: 'echo-1', title: 'Mission HUD readability', status: 'doing' },
      { id: 'echo-2', title: 'Evidence bag inventory icons', status: 'backlog' },
      { id: 'echo-3', title: 'Lobby ready-up screen mock', status: 'done' },
    ],
  },
  {
    id: 'sentinel', name: 'Sentinel', role: 'QA / Tester', color: '#fb923c',
    status: 'blocked', currentTask: 'Playtest co-op carry', progress: 10, deskLabel: 'Desk 6',
    tasks: [
      { id: 'sentinel-1', title: 'Playtest co-op carry', status: 'doing' },
      { id: 'sentinel-2', title: 'Regression pass: gallery 1', status: 'backlog' },
      { id: 'sentinel-3', title: 'Solo carry smoke test', status: 'done' },
    ],
  },
  {
    id: 'hr', name: 'HR', role: 'HR / People & Performance', color: '#fb7185',
    status: 'working', currentTask: 'Stand up rewards, calendar & Friday Awards', progress: 35, deskLabel: 'Desk 7',
    tasks: [
      { id: 'hr-1', title: 'Stand up rewards, calendar & Friday Awards', status: 'doing' },
      { id: 'hr-2', title: 'First performance snapshot & leaderboard', status: 'backlog' },
      { id: 'hr-3', title: 'Agent onboarding pack', status: 'done' },
    ],
  },
  ...[
    ['patch', 'Patch', 'Bug Fixer', '#14b8a6'],
    ['scout', 'Scout', 'Code Reviewer', '#0ea5e9'],
    ['lace', 'Lace', 'Dashboard UI Engineer', '#06b6d4'],
    ['mona', 'Mona', 'Dashboard Visual Designer', '#a78bfa'],
  ].map(([id, name, role, color], i) => ({
    id, name, role, color, status: 'idle', currentTask: '', progress: 0,
    deskLabel: `Desk ${i + 8}`,
    tasks: [{ id: `${id}-1`, title: 'Awaiting coordinator dispatch', status: 'backlog' }],
  })),
];

let state = null;
let saveTimer = null;
let saveInFlight = false;
let pendingSave = null;
/* Live Herdr terminal state (keyed by agent name), refreshed from
   GET /api/herdr. Separate from the simulated task status in state:
   Herdr tells us idle/working/blocked + which pane the agent is in. */
let herdrAgents = {};
let herdrAvailable = false;
/* Latest HR data (kept for the charts) and Godot error/progress feeds. */
let hrPerf = null;
let hrCal = null;

/* ---------- state helpers ---------- */

function defaultState() {
  const now = Date.now();
  const minsAgo = (m) => new Date(now - m * 60000).toISOString();
  return {
    version: 1,
    simulate: true,
    selectedAgentId: 'atlas',
    agents: JSON.parse(JSON.stringify(SEED_AGENTS)),
    log: [
      { id: 'seed-6', time: minsAgo(6), agentId: 'sentinel', agentName: 'Sentinel', color: '#fb923c', message: 'is blocked on Playtest co-op carry — waiting on a co-op build', sentiment: 'blocked' },
      { id: 'seed-5', time: minsAgo(5), agentId: 'echo', agentName: 'Echo', color: '#34d399', message: 'started Mission HUD readability', sentiment: 'focused' },
      { id: 'seed-4', time: minsAgo(4), agentId: 'pixel', agentName: 'Pixel', color: '#a78bfa', message: 'started Lay out Museum gallery 2', sentiment: 'focused' },
      { id: 'seed-3', time: minsAgo(3), agentId: 'nova', agentName: 'Nova', color: '#38bdf8', message: 'started Tune glass tilt physics', sentiment: 'focused' },
      { id: 'seed-2', time: minsAgo(2), agentId: 'atlas', agentName: 'Atlas', color: '#f59e0b', message: 'started Plan sprint board', sentiment: 'focused' },
      { id: 'seed-1', time: minsAgo(1), agentId: 'atlas', agentName: 'Atlas', color: '#f59e0b', message: 'Day started — sprint board is up', sentiment: 'focused' },
    ],
  };
}

/* Light validation so a hand-edited state.json can't break rendering. */
function normalizeLogEntry(raw, agents) {
  if (!raw || typeof raw !== 'object') return null;
  const agentId = raw.agentId != null ? String(raw.agentId) : null;
  const agent = agentId ? agents.find((a) => a.id === agentId) : null;
  const time = new Date(raw.time);
  return {
    id: String(raw.id || uid('log')),
    time: Number.isNaN(time.getTime()) ? new Date().toISOString() : String(raw.time),
    agentId,
    agentName: String(raw.agentName || agent?.name || 'Office'),
    color: /^#[0-9a-fA-F]{6}$/.test(raw.color || '') ? raw.color : (agent?.color || '#38bdf8'),
    message: String(raw.message ?? ''),
    sentiment: raw.sentiment ? String(raw.sentiment) : '',
  };
}

function normalizeState(raw) {
  if (!raw || !Array.isArray(raw.agents) || raw.agents.length === 0) return null;
  const seen = new Set();
  const agents = raw.agents.filter((a) => {
    if (!a || !a.id || !a.name) return false;
    const id = String(a.id);
    if (seen.has(id)) return false; // duplicate ids would break byId()
    seen.add(id);
    return true;
  }).map((a) => ({
    id: String(a.id),
    name: String(a.name),
    role: String(a.role || ''),
    color: /^#[0-9a-fA-F]{6}$/.test(a.color || '') ? a.color : '#38bdf8',
    status: STATUSES.includes(a.status) ? a.status : 'idle',
    currentTask: String(a.currentTask || ''),
    progress: Math.min(100, Math.max(0, Number(a.progress) || 0)),
    deskLabel: String(a.deskLabel || ''),
    tasks: (Array.isArray(a.tasks) ? a.tasks : [])
      .filter((t) => t && t.title)
      .map((t, i) => ({
        id: String(t.id || `${a.id}-task-${i}`),
        title: String(t.title),
        status: TASK_STATUSES.includes(t.status) ? t.status : 'backlog',
      })),
  }));
  if (agents.length === 0) return null;
  return {
    version: 1,
    simulate: raw.simulate !== false,
    selectedAgentId: agents.some((a) => a.id === raw.selectedAgentId) ? String(raw.selectedAgentId) : agents[0].id,
    agents,
    log: (Array.isArray(raw.log) ? raw.log : [])
      .map((e) => normalizeLogEntry(e, agents))
      .filter(Boolean)
      .slice(0, MAX_LOG),
  };
}

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
));
const byId = (id) => state.agents.find((a) => a.id === id);
const selectedAgent = () => byId(state.selectedAgentId) || state.agents[0];
const doingTask = (agent) => agent.tasks.find((t) => t.status === 'doing');
const initials = (name) => name.replace(/[^A-Za-z]/g, '').slice(0, 2).toUpperCase() || '?';
const uid = (prefix) => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

/* Log sentiment is derived automatically from the agent's status. */
function sentimentFor(agent) {
  if (!agent) return 'focused';
  return { working: 'focused', blocked: 'blocked', done: 'satisfied', idle: 'available' }[agent.status] || 'focused';
}

function addLog(agent, message, sentiment) {
  state.log.unshift({
    id: uid('log'),
    time: new Date().toISOString(),
    agentId: agent ? agent.id : null,
    agentName: agent ? agent.name : 'Office',
    color: agent ? agent.color : '#38bdf8',
    message,
    sentiment: sentiment || sentimentFor(agent),
  });
  state.log = state.log.slice(0, MAX_LOG);
}

/* ---------- persistence ---------- */

/* POSTs are serialized: a slow request can never land after a newer one and
   roll state.json back. Only the newest snapshot is kept while one is in
   flight, so a long queue collapses into a single follow-up write. */
function postState() {
  if (saveInFlight || pendingSave === null) return;
  const body = pendingSave;
  pendingSave = null;
  saveInFlight = true;
  fetch('/api/state', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body,
  }).catch(() => { /* server gone — localStorage still has it */ })
    .finally(() => {
      saveInFlight = false;
      if (pendingSave !== null) postState();
    });
}

function saveState() {
  try { localStorage.setItem(LS_KEY, JSON.stringify(state)); } catch (e) { /* private mode etc. */ }
  if (!/^https?:$/.test(location.protocol)) return; // file:// — localStorage only
  pendingSave = JSON.stringify(state);
  clearTimeout(saveTimer);
  saveTimer = setTimeout(postState, 400);
}

async function loadState() {
  if (/^https?:$/.test(location.protocol)) {
    try {
      const res = await fetch('/api/state');
      if (res.ok) {
        const loaded = normalizeState(await res.json());
        if (loaded) return mergeSeedRoster(loaded);
      }
    } catch (e) { /* fall through to localStorage / seed */ }
  }
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) {
      const loaded = normalizeState(JSON.parse(raw));
      if (loaded) return mergeSeedRoster(loaded);
    }
  } catch (e) { /* corrupted LS — use seed */ }
  return defaultState();
}

function mergeSeedRoster(loaded) {
  const ids = new Set(loaded.agents.map((agent) => agent.id));
  const missing = SEED_AGENTS.filter((agent) => !ids.has(agent.id));
  if (missing.length) {
    loaded.agents.push(...JSON.parse(JSON.stringify(missing)));
    loaded.log.unshift({ id: uid('log'), time: new Date().toISOString(), agentId: null,
      agentName: 'Office', color: '#c9a25a',
      message: `roster synced — added ${missing.map((agent) => agent.name).join(', ')}`,
      sentiment: 'focused' });
  }
  loaded.rosterSynced = missing.length > 0;
  return loaded;
}

/* ---------- task operations ---------- */

/* Complete the agent's doing task; auto-start the next backlog task if any. */
function completeCurrentTask(agent) {
  const task = doingTask(agent);
  if (!task) return false;
  task.status = 'done';
  const next = agent.tasks.find((t) => t.status === 'backlog');
  if (next) {
    next.status = 'doing';
    agent.status = 'working';
    agent.currentTask = next.title;
    agent.progress = 0;
    addLog(agent, `completed "${task.title}" — now on ${next.title}`, 'satisfied');
  } else {
    agent.status = 'done';
    agent.currentTask = task.title;
    agent.progress = 100;
    addLog(agent, `completed "${task.title}" — all caught up`, 'satisfied');
  }
  return true;
}

function assignTask(agent, title) {
  const prev = doingTask(agent);
  if (prev) prev.status = 'backlog';
  agent.tasks.push({ id: uid('task'), title, status: 'doing' });
  agent.status = 'working';
  agent.currentTask = title;
  agent.progress = 0;
  addLog(agent, `was assigned "${title}"`);
}

function togglePause(agent) {
  if (agent.status === 'working') {
    agent.status = 'idle';
    addLog(agent, `paused "${agent.currentTask}"`);
    return;
  }
  let task = doingTask(agent);
  if (!task) {
    task = agent.tasks.find((t) => t.status === 'backlog');
    if (!task) return; // nothing to resume
    task.status = 'doing';
    agent.currentTask = task.title;
    agent.progress = 0;
  }
  agent.status = 'working';
  addLog(agent, `resumed "${task.title}"`);
}

/* One simulation step: working agents tick up, then complete/advance. */
function tick() {
  if (!state.simulate) return;
  let changed = false;
  for (const agent of state.agents) {
    if (agent.status !== 'working') continue;
    agent.progress = Math.min(100, agent.progress + 2 + Math.floor(Math.random() * 6));
    changed = true;
    if (agent.progress >= 100) completeCurrentTask(agent);
  }
  if (changed) { renderAll(); saveState(); }
}

/* ---------- rendering ---------- */

function monitorText(agent) {
  if (agent.currentTask) return agent.currentTask;
  return { idle: 'Available', blocked: 'Blocked', done: 'All done ✓', working: 'Working…' }[agent.status];
}

function herdrFor(agent) {
  if (!agent) return null;
  return herdrAgents[String(agent.id).toLowerCase()]
    || herdrAgents[String(agent.name).toLowerCase()]
    || null;
}

function renderStats() {
  const hs = $('herdr-status');
  if (hs) {
    const live = state.agents.filter((a) => herdrFor(a)).length;
    hs.className = 'herdr-status' + (herdrAvailable ? ' live' : '');
    hs.textContent = herdrAvailable
      ? `● Herdr live — ${live}/${state.agents.length} agents in panes (workspace game-agents)`
      : '○ Herdr offline — simulation only (start server.py inside a Herdr pane)';
  }
  const count = (s) => state.agents.filter((a) => a.status === s).length;
  $('stat-working').textContent = count('working');
  $('stat-idle').textContent = count('idle');
  $('stat-blocked').textContent = count('blocked');
  $('stat-done').textContent = count('done');
  $('stat-tasks-done').textContent = state.agents
    .reduce((n, a) => n + a.tasks.filter((t) => t.status === 'done').length, 0);
}

function herdrChip(a) {
  const h = herdrFor(a);
  if (!herdrAvailable) return '<span class="herdr-chip" title="Herdr unreachable — run the dashboard via server.py inside Herdr">herdr · offline</span>';
  if (!h) return '<span class="herdr-chip" title="No live Herdr agent with this name — run tools/herdr/setup-agents.sh --orient inside Herdr">herdr · no pane</span>';
  return `<span class="herdr-chip live" title="Live Herdr agent in pane ${esc(h.pane_id || '')}">herdr <span class="h-status">${esc(h.status || '?')}</span>${h.pane_id ? ` · ${esc(h.pane_id)}` : ''}</span>`;
}

function renderDesks() {
  const wrap = $('desks');
  const focusedId = document.activeElement?.dataset?.agentId;
  wrap.innerHTML = state.agents.map((a) => `
    <div class="desk is-${esc(a.status)}${a.id === state.selectedAgentId ? ' selected' : ''}"
         style="--agent-color:${esc(a.color)}" tabindex="0" role="button"
         data-agent-id="${esc(a.id)}" aria-pressed="${a.id === state.selectedAgentId}"
         aria-label="Select ${esc(a.name)}, ${esc(a.role)}, status ${esc(a.status)}${a.currentTask ? ', current task ' + esc(a.currentTask) : ''}">
      <span class="desk-label">${esc(a.deskLabel)}</span>
      <div class="monitor" aria-hidden="true">
        <span class="monitor-task">${esc(monitorText(a))}</span>
        <span class="monitor-status">${esc(a.status)} · ${Math.round(a.progress)}%</span>
        <span class="typing"><span></span><span></span><span></span></span>
      </div>
      <div class="monitor-stand" aria-hidden="true"></div>
      <div class="avatar-row">
        <span class="avatar" aria-hidden="true">${esc(initials(a.name))}</span>
        <span class="status-dot status-${esc(a.status)}" title="${esc(a.status)}"></span>
      </div>
      <span class="desk-name">${esc(a.name)}</span>
      <span class="desk-role">${esc(a.role)}</span>
      <span>${herdrChip(a)}</span>
      <div class="desk-progress" aria-hidden="true"><div style="width:${a.progress}%"></div></div>
    </div>`).join('');
  // Re-rendering every tick must not steal keyboard focus from a desk.
  if (focusedId) wrap.querySelector(`[data-agent-id="${CSS.escape(focusedId)}"]`)?.focus({ preventScroll: true });
}

function fmtTime(iso) {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

function renderDetail() {
  const a = selectedAgent();
  const h = herdrFor(a);
  const mine = state.log.filter((e) => e.agentId === a.id).slice(0, 5);
  $('detail').innerHTML = `
    <div class="detail-head" style="--agent-color:${esc(a.color)}">
      <span class="avatar" style="background:${esc(a.color)}" aria-hidden="true">${esc(initials(a.name))}</span>
      <div>
        <h2>${esc(a.name)}</h2>
        <p class="role">${esc(a.role)} · ${esc(a.deskLabel)}</p>
      </div>
    </div>
    <dl class="detail-meta">
      <div><dt>Status</dt><dd>
        <span class="chip"><span class="agent-dot status-${esc(a.status)}"></span>${esc(a.status)}</span>
        <span class="chip" title="Auto-derived from status">Sentiment: ${esc(sentimentFor(a))}</span>
      </dd></div>
      <div><dt>Current task</dt><dd>${esc(a.currentTask || '—')}</dd></div>
      <div><dt>Herdr terminal</dt><dd>${h
        ? `<span class="chip"><span class="agent-dot status-${esc(['working', 'blocked'].includes(h.status) ? h.status : 'idle')}"></span>${esc(h.status || '?')}</span> ${esc(h.pane_id || '')} <span class="chip">live</span>`
        : '<span class="chip">no live pane</span>'}</dd></div>
      <div><dt>Progress (${Math.round(a.progress)}%)</dt><dd>
        <div class="progress-track" role="progressbar" aria-label="${esc(a.name)} progress"
             aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(a.progress)}">
          <div class="progress-fill" style="width:${a.progress}%;background:${esc(a.color)}"></div>
        </div>
      </dd></div>
    </dl>
    <h3>Tasks</h3>
    <ul class="agent-task-list">
      ${a.tasks.length ? a.tasks.map((t) => `
        <li><span>${esc(t.title)}</span><span class="chip">${esc(t.status)}</span></li>`).join('')
        : '<li class="empty">No tasks yet</li>'}
    </ul>
    <h3>Recent activity</h3>
    <ul class="mini-activity">
      ${mine.length ? mine.map((e) => `<li><time datetime="${esc(e.time)}">${esc(fmtTime(e.time))}</time> ${esc(e.message)}</li>`).join('')
        : '<li class="empty">No activity yet</li>'}
    </ul>`;
}

function renderBoard() {
  for (const col of ['backlog', 'doing', 'done']) {
    const items = [];
    for (const a of state.agents) {
      for (const t of a.tasks) {
        if (t.status !== col) continue;
        items.push(`<li class="task-card" style="--agent-color:${esc(a.color)}">
          <span class="agent-chip"><span class="agent-dot"></span>${esc(a.name)}</span><br>
          <span class="title">${esc(t.title)}</span></li>`);
      }
    }
    $(`board-${col}`).innerHTML = items.length ? items.join('') : '<li class="empty">Nothing here</li>';
  }
}

function renderLog() {
  $('activity-log').innerHTML = state.log.length ? state.log.map((e) => `
    <li style="--agent-color:${esc(e.color || '#38bdf8')}">
      <time datetime="${esc(e.time)}" title="${esc(e.time)}">${esc(fmtTime(e.time))}</time>
      <span class="agent-chip"><span class="agent-dot"></span>${esc(e.agentName || '')}</span>
      <span>${esc(e.message)}</span>
      ${e.sentiment ? `<span class="chip sentiment">${esc(e.sentiment)}</span>` : ''}
    </li>`).join('')
    : '<li class="empty">No activity yet</li>';
}

function renderControls() {
  const a = selectedAgent();
  // Don't yank the value out from under an open dropdown / toggle.
  const assignSelect = $('assign-agent');
  if (document.activeElement !== assignSelect) assignSelect.value = a.id;
  const simToggle = $('simulate-toggle');
  if (document.activeElement !== simToggle) simToggle.checked = state.simulate;
  const hasWork = Boolean(doingTask(a) || a.tasks.some((t) => t.status === 'backlog'));
  const pauseBtn = $('pause-btn');
  pauseBtn.textContent = a.status === 'working' ? `Pause ${a.name}` : `Resume ${a.name}`;
  pauseBtn.disabled = !hasWork;
  $('done-btn').disabled = !doingTask(a);
  $('controls-hint').textContent =
    `${a.name} · ${a.status}${a.currentTask ? ` — ${a.currentTask}` : ''}. Pause / Mark Done act on the selected agent.`;
}

function renderAll() {
  renderStats();
  renderDesks();
  renderDetail();
  renderBoard();
  renderLog();
  renderControls();
}

/* ---------- events ---------- */

function selectAgent(id) {
  if (!byId(id) || state.selectedAgentId === id) { renderAll(); return; }
  state.selectedAgentId = id;
  renderAll();
  saveState();
}

function bindEvents() {
  const desks = $('desks');
  desks.addEventListener('click', (e) => {
    const desk = e.target.closest('.desk');
    if (desk) selectAgent(desk.dataset.agentId);
  });
  desks.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const desk = e.target.closest('.desk');
    if (!desk) return;
    e.preventDefault(); // Space would otherwise scroll
    selectAgent(desk.dataset.agentId);
  });

  $('assign-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const agent = byId($('assign-agent').value);
    const title = $('assign-title').value.trim();
    if (!agent || !title) return;
    state.selectedAgentId = agent.id;
    assignTask(agent, title);
    $('assign-title').value = '';
    renderAll();
    saveState();
  });

  $('assign-agent').addEventListener('change', (e) => selectAgent(e.target.value));

  $('pause-btn').addEventListener('click', () => {
    togglePause(selectedAgent());
    renderAll();
    saveState();
  });

  $('done-btn').addEventListener('click', () => {
    if (completeCurrentTask(selectedAgent())) { renderAll(); saveState(); }
  });

  $('reset-btn').addEventListener('click', () => {
    state = defaultState();
    addLog(byId('atlas'), 'reset the day');
    renderAll();
    saveState();
  });

  $('simulate-toggle').addEventListener('change', (e) => {
    state.simulate = e.target.checked;
    addLog(null, `Simulation ${state.simulate ? 'on' : 'off'}`, 'focused');
    renderAll();
    saveState();
  });
}

/* ---------- Herdr live polling ---------- */

let herdrSig = '';
let herdrBusy = false;
async function pollHerdr() {
  if (herdrBusy) return; // a slow request must not overlap the next 3s tick
  herdrBusy = true;
  try {
    const res = await fetch('/api/herdr', { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const next = {};
    for (const h of (Array.isArray(data.agents) ? data.agents : [])) {
      if (h && h.name) next[String(h.name).toLowerCase()] = h;
    }
    const sig = JSON.stringify([Boolean(data.available), Object.values(next).map((h) => [h.name, h.status, h.pane_id]).sort()]);
    herdrAgents = next;
    herdrAvailable = Boolean(data.available);
    const lu = document.getElementById('last-updated');
    if (lu) lu.textContent = `updated ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}`;
    if (sig !== herdrSig) { herdrSig = sig; if (state) renderAll(); }
  } catch (e) {
    // file:// or server down: fall back to simulation-only, and don't keep
    // showing yesterday's "live" chips for panes that may be gone.
    if (herdrAvailable || herdrSig !== 'offline') {
      herdrAgents = {};
      herdrAvailable = false;
      herdrSig = 'offline';
      if (state) renderAll();
    }
  } finally {
    herdrBusy = false;
  }
}

/* ---------- HR panel (performance + calendar) ---------- */

let perfSig = '';
let hrBusy = false;
async function pollHR() {
  if (hrBusy) return; // same no-overlap rule as the Herdr poll
  hrBusy = true;
  try {
    const [perf, cal, pool] = await Promise.all([
      fetch('/api/performance', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch('/api/calendar', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch('/api/freelancers', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
    ]);
    if (!perf || !perf.agents || typeof perf.agents !== 'object' || Array.isArray(perf.agents)) {
      const board = $('hr-leaderboard');
      if (board && !board.dataset.unavailable) {
        board.innerHTML = '<p class="empty">HR data unavailable — start the dashboard via server.py inside the project.</p>';
        board.dataset.unavailable = '1';
      }
      return;
    }
    const sig = JSON.stringify([
      perf.updated_at,
      Object.entries(perf.agents).map(([id, a]) => [id, a?.xp, a?.strikes, a?.status]),
      cal?.agents ? 1 : 0,
    ]);
    if (sig === perfSig) return;
    perfSig = sig;
    hrPerf = perf;
    hrCal = cal;
    const board = $('hr-leaderboard');
    if (board) delete board.dataset.unavailable;
    renderHR(perf, cal);
    const list = Array.isArray(pool?.freelancers) ? pool.freelancers.filter(Boolean) : [];
    const hired = list.filter((f) => f.status === 'hired').length;
    const brk = list.filter((f) => f.status === 'on_break').length;
    const poolEl = $('hr-pool');
    if (poolEl) poolEl.textContent = `Freelancer pool: ${hired} hired \u00b7 ${brk} on break`;
  } finally {
    hrBusy = false;
  }
}

function renderHR(perf, cal) {
  const rules = perf.rules || {};
  const perLevel = Math.max(1, Number(rules.xp_per_level) || 100);
  const probationStrikes = Math.max(1, Number(rules.probation_strikes) || 3);
  const entries = Object.entries(perf.agents)
    .filter(([, a]) => a && typeof a === 'object')
    .sort((a, b) => (Number(b[1].xp) || 0) - (Number(a[1].xp) || 0));
  const leaderboard = $('hr-leaderboard');
  if (leaderboard) {
    leaderboard.innerHTML = entries.length ? entries.map(([id, a], i) => {
      const xp = Number(a.xp) || 0;
      const strikes = Number(a.strikes) || 0;
      const level = Math.floor(xp / perLevel) + 1;
      const pct = Math.max(0, Math.min(100, xp % perLevel));
      const probation = strikes >= probationStrikes;
      const badges = (Array.isArray(a.badges) ? a.badges : []).map((b) => `<span class="hr-badge">${esc(b)}</span>`).join('')
        + (strikes > 0 ? `<span class="hr-badge warn">${strikes} strike${strikes > 1 ? 's' : ''}</span>` : '');
      return `<div class="hr-row${probation ? ' probation' : ''}" style="--agent-color:${esc(byId(id)?.color || '#38bdf8')}">
        <div><strong>#${i + 1} ${esc(byId(id)?.name || id)}</strong>${badges}</div>
        <div class="chip">Lv ${level}</div>
        <div class="hr-xp" title="${xp} XP"><div style="width:${pct}%"></div></div>
        <div class="last-updated">${xp} XP · ${Number(a.tasks_done) || 0} done${probation ? ' · probation' : ''}</div>
      </div>`;
    }).join('') : '<p class="empty">No agents in the performance file yet.</p>';
  }

  const now = new Date();
  const weekday = ((now.getDay() + 6) % 7) + 1; // Mon=1 .. Sun=7
  const hm = now.toTimeString().slice(0, 5);
  const calEl = $('hr-calendar');
  if (calEl) {
    if (!cal || !cal.agents || typeof cal.agents !== 'object') {
      calEl.textContent = 'Calendar unavailable.';
    } else {
      const chips = [];
      const lunch = Array.isArray(cal.week_template?.lunch) ? cal.week_template.lunch : null;
      for (const [id, s] of Object.entries(cal.agents)) {
        if (!s || typeof s !== 'object') continue;
        const name = byId(id)?.name || id;
        const works = Array.isArray(s.workdays) && s.workdays.includes(weekday);
        if (!works) { chips.push(`<span class="cal-chip">${esc(name)} · off</span>`); continue; }
        const shift = weekday === 6 && Array.isArray(s.saturday_shift) ? s.saturday_shift : s.shift;
        if (!Array.isArray(shift) || shift.length < 2) {
          chips.push(`<span class="cal-chip">${esc(name)} · no shift</span>`);
          continue;
        }
        const [start, end] = shift;
        const onShift = hm >= start && hm < end;
        const onBreak = Boolean(lunch && onShift && hm >= lunch[0] && hm < lunch[1]);
        chips.push(`<span class="cal-chip ${onBreak ? 'break' : onShift ? 'on' : ''}">${esc(name)} · ${esc(start)}–${esc(end)}${onBreak ? ' · lunch' : onShift ? ' · on shift' : ''}</span>`);
      }
      const ceremonies = Array.isArray(cal.ceremonies) ? cal.ceremonies.filter(Boolean) : [];
      const nextCer = ceremonies.find((c) => c.weekday >= weekday) || ceremonies[0];
      if (nextCer) chips.push(`<span class="cal-chip">Next: ${esc(nextCer.name || '')} · ${esc(nextCer.when || '')}</span>`);
      calEl.innerHTML = chips.join('') || 'No shifts configured.';
    }
  }

  const feed = $('hr-feed');
  if (feed) {
    const events = (Array.isArray(perf.events) ? perf.events : [])
      .filter((e) => e && typeof e === 'object')
      .slice(-30)
      .reverse();
    feed.innerHTML = events.length ? events.map((e) => {
      const delta = Number(e.delta) || 0;
      const positive = delta >= 0;
      return `<li style="--agent-color:${esc(byId(e.agent)?.color || '#38bdf8')}">
        <time>${e.time ? esc(fmtTime(e.time)) : 'seed'}</time>
        <span class="agent-chip">${esc(byId(e.agent)?.name || e.agent || '?')}</span>
        <span>${esc(e.reason || '')}</span>
        <span class="chip sentiment">${positive ? '+' : ''}${delta} XP</span></li>`;
    }).join('') : '<li class="empty">No reward or penalty events yet</li>';
  }
}

/* ---------- 3-second live-refresh countdown ---------- */

let refreshCountdown = HERDR_POLL_MS / 1000;
function tickCountdown() {
  refreshCountdown--;
  if (refreshCountdown <= 0) {
    refreshCountdown = HERDR_POLL_MS / 1000;
    pollHerdr();
  }
  const el = document.getElementById('refresh-countdown');
  if (el) el.textContent = `${refreshCountdown}s`;
  const bar = document.getElementById('refresh-bar');
  if (bar) bar.style.width = `${((HERDR_POLL_MS / 1000 - refreshCountdown) / (HERDR_POLL_MS / 1000)) * 100}%`;
}

/* ---------- draggable widget layout ---------- */

const LAYOUT_KEY = 'vo.layout.v1';
const COLLAPSED_KEY = 'vo.layout.v1.collapsed';
const SIZES_KEY = 'vo.layout.v1.sizes';
const AUTO_TILE_KEY = 'vo.layout.v1.auto-tile';
const BOARD_WIDGETS_KEY = 'vo.board.widgets.v2';
const BOARD_VIEW_KEY = 'vo.board.viewport.v2';

function loadSizes() {
  try {
    const parsed = JSON.parse(localStorage.getItem(SIZES_KEY)) || {};
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const clean = {};
    for (const [id, s] of Object.entries(parsed)) {
      if (s && Number.isFinite(s.w) && Number.isFinite(s.h)) {
        clean[id] = { w: s.w, h: s.h, x: Number.isFinite(s.x) ? s.x : 0, y: Number.isFinite(s.y) ? s.y : 0 };
      }
    }
    return clean;
  } catch (e) {
    return {};
  }
}

function saveSizes(sizes) {
  try { localStorage.setItem(SIZES_KEY, JSON.stringify(sizes)); }
  catch (e) { /* storage full/blocked: size just won't persist */ }
}

function isAutoTileEnabled() {
  try {
    const saved = localStorage.getItem(AUTO_TILE_KEY);
    return saved === null || saved === 'true';
  }
  catch (e) { return false; }
}

/* Eight-direction resize handles; pointer and keyboard input persist per widget. */
function initResize(widget, sizes, syncTiling, persistBoardWidgets = () => {}) {
  const MIN_W = 280; const MIN_H = 160;
  const clampW = (w) => Math.max(MIN_W, Math.min(window.innerWidth - 24, w));
  const clampH = (h) => Math.max(MIN_H, Math.min(window.innerHeight - 24, h));

  const saved = sizes[widget.dataset.widget];
  if (saved && !isAutoTileEnabled()) {
    widget.style.width = `${clampW(saved.w)}px`;
    widget.style.height = `${clampH(saved.h)}px`;
    widget.dataset.resizeX = String(saved.x || 0);
    widget.dataset.resizeY = String(saved.y || 0);
    widget.style.transform = saved.x || saved.y ? `translate(${saved.x}px, ${saved.y}px)` : '';
  }

  const axes = [
    ['n', 0, -1, '↕'], ['ne', 1, -1, '⤢'], ['e', 1, 0, '↔'], ['se', 1, 1, '⤡'],
    ['s', 0, 1, '↕'], ['sw', -1, 1, '⤢'], ['w', -1, 0, '↔'], ['nw', -1, -1, '⤡'],
  ];
  for (const [side, sx, sy, glyph] of axes) {
    const handle = document.createElement('button');
    handle.type = 'button';
    handle.className = `resize-handle resize-${side}`;
    handle.textContent = glyph;
    handle.title = `Resize from ${side.toUpperCase()} edge (drag or focus and use arrow keys; double-click resets)`;
    handle.setAttribute('aria-label', `Resize ${widget.dataset.widget} section from ${side} edge`);
    widget.appendChild(handle);

    let startW = 0; let startH = 0; let startX = 0; let startY = 0;
    let startOffsetX = 0; let startOffsetY = 0; let frame = 0; let pending = null;
    const flush = () => {
      frame = 0;
      if (!pending) return;
      widget.style.width = `${pending.w}px`;
      widget.style.height = `${pending.h}px`;
      widget.style.transform = `translate(${pending.x}px, ${pending.y}px)`;
    };
    const commit = () => {
      sizes[widget.dataset.widget] = {
        w: widget.offsetWidth, h: widget.offsetHeight,
        x: Number.parseFloat(widget.dataset.resizeX || '0'), y: Number.parseFloat(widget.dataset.resizeY || '0'),
      };
      saveSizes(sizes);
      persistBoardWidgets();
    };
    const begin = (e) => {
      e.stopPropagation();
      if (isAutoTileEnabled()) {
        try { localStorage.setItem(AUTO_TILE_KEY, 'false'); } catch (err) { /* resizing still works for this session */ }
        syncTiling();
      }
      e.preventDefault();
      handle.setPointerCapture?.(e.pointerId);
      widget.classList.add('resizing');
      startW = widget.offsetWidth; startH = widget.offsetHeight;
      startX = e.clientX; startY = e.clientY;
      startOffsetX = Number.parseFloat(widget.dataset.resizeX || '0');
      startOffsetY = Number.parseFloat(widget.dataset.resizeY || '0');
    };
    handle.addEventListener('pointerdown', begin);
    handle.addEventListener('click', (e) => e.stopPropagation());
    handle.addEventListener('dblclick', (e) => e.stopPropagation());
    handle.addEventListener('pointermove', (e) => {
      if (!widget.classList.contains('resizing')) return;
      const dx = (e.clientX - startX) * sx; const dy = (e.clientY - startY) * sy;
      pending = {
        w: sx ? clampW(startW + dx) : startW,
        h: sy ? clampH(startH + dy) : startH,
        x: startOffsetX + (sx < 0 ? e.clientX - startX : 0),
        y: startOffsetY + (sy < 0 ? e.clientY - startY : 0),
      };
      widget.dataset.resizeX = String(pending.x); widget.dataset.resizeY = String(pending.y);
      if (!frame) frame = requestAnimationFrame(flush);
    });
    const finish = () => {
      if (!widget.classList.contains('resizing')) return;
      if (frame) { cancelAnimationFrame(frame); flush(); }
      widget.classList.remove('resizing');
      commit();
    };
    handle.addEventListener('pointerup', finish);
    handle.addEventListener('pointercancel', finish);
    handle.addEventListener('dblclick', () => {
      widget.style.width = ''; widget.style.height = ''; widget.style.transform = '';
      delete widget.dataset.resizeX; delete widget.dataset.resizeY;
      delete sizes[widget.dataset.widget]; saveSizes(sizes);
      if (isAutoTileEnabled()) syncTiling();
    });
    handle.addEventListener('keydown', (e) => {
      const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (!dir || (!sx && dir[0]) || (!sy && dir[1])) return;
      e.preventDefault();
      if (isAutoTileEnabled()) { try { localStorage.setItem(AUTO_TILE_KEY, 'false'); } catch (err) { /* keep current mode */ } syncTiling(); }
      const step = e.shiftKey ? 60 : 20;
      const dw = dir[0] * sx * step; const dh = dir[1] * sy * step;
      const nextX = Number.parseFloat(widget.dataset.resizeX || '0') + (sx < 0 ? dir[0] * step : 0);
      const nextY = Number.parseFloat(widget.dataset.resizeY || '0') + (sy < 0 ? dir[1] * step : 0);
      widget.style.width = `${clampW(widget.offsetWidth + dw)}px`;
      widget.style.height = `${clampH(widget.offsetHeight + dh)}px`;
      widget.dataset.resizeX = String(nextX); widget.dataset.resizeY = String(nextY);
      widget.style.transform = `translate(${nextX}px, ${nextY}px)`;
      commit();
    });
  }
}

/* Storage can be unavailable (private mode) or hold junk from an older
   version; always return a clean, unique list of widget ids. */
function readStoredList(key) {
  try {
    const parsed = JSON.parse(localStorage.getItem(key) || '[]');
    if (!Array.isArray(parsed)) return [];
    return [...new Set(parsed.filter((v) => typeof v === 'string' && v))];
  } catch (e) {
    return [];
  }
}

function saveLayout() {
  const grid = $('widget-grid');
  if (!grid) return;
  try {
    localStorage.setItem(LAYOUT_KEY, JSON.stringify([...grid.querySelectorAll('.widget')].map((w) => w.dataset.widget)));
    localStorage.setItem(COLLAPSED_KEY, JSON.stringify([...grid.querySelectorAll('.widget.collapsed')].map((w) => w.dataset.widget)));
  } catch (e) { /* storage full/blocked: the layout just won't persist */ }
}

/* Screen-reader feedback for drag/keyboard moves (no visual element needed). */
function announceLayout(message) {
  let el = $('layout-status');
  if (!el) {
    el = document.createElement('p');
    el.id = 'layout-status';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    el.style.cssText = 'position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0;';
    document.body.appendChild(el);
  }
  el.textContent = message;
}

function nearestWidget(container, x, y) {
  let best = null;
  let bestDist = Infinity;
  for (const el of container.querySelectorAll('.widget:not(.dragging)')) {
    const r = el.getBoundingClientRect();
    const d = (r.left + r.width / 2 - x) ** 2 + (r.top + r.height / 2 - y) ** 2;
    if (d < bestDist) { bestDist = d; best = el; }
  }
  return best;
}

function initLayout() {
  const grid = $('widget-grid');
  if (!grid) return;
  const widgets = [...grid.querySelectorAll('.widget')];
  const byWidgetId = new Map(widgets.map((w) => [w.dataset.widget, w]));

  // Restore order: saved ids first (deduped, unknown ids ignored), then any
  // widget missing from the saved list in its default order.
  const savedOrder = readStoredList(LAYOUT_KEY);
  const savedSet = new Set(savedOrder);
  for (const id of savedOrder) {
    const el = byWidgetId.get(id);
    if (el) grid.appendChild(el);
  }
  for (const el of widgets) {
    if (!savedSet.has(el.dataset.widget)) grid.appendChild(el);
  }

  const collapsed = new Set(readStoredList(COLLAPSED_KEY));
  for (const widget of widgets) widget.classList.toggle('collapsed', collapsed.has(widget.dataset.widget));

  const sizes = loadSizes();
  const tileButton = $('tile-layout-btn');
  const boardButton = $('board-mode-btn');
  const viewport = $('board-viewport');
  const boardToolbar = $('board-toolbar');
  let board = { x: 30, y: 24, scale: 1 };
  let wireStart=null, linkMode=false;
  const links=(()=>{try{return JSON.parse(localStorage.getItem('vo.blueprint-links')||'[]')}catch(e){return[]}})();
  try {
    const saved = JSON.parse(localStorage.getItem(BOARD_VIEW_KEY) || localStorage.getItem('vo.board.v1') || '{}');
    if (Number.isFinite(saved.x) && Number.isFinite(saved.y) && Number.isFinite(saved.scale)) board = { ...board, ...saved };
    board.scale = Math.max(.05, Math.min(2.5, board.scale));
  } catch (e) {}
  let savedBoardWidgets = [];
  const persistBoardWidgets = () => {
    const data = widgets.map((w) => ({ id: w.dataset.widget, x: Number(w.dataset.boardX) || 0, y: Number(w.dataset.boardY) || 0, w: w.offsetWidth, h: w.offsetHeight }));
    savedBoardWidgets = data;
    try { localStorage.setItem(BOARD_WIDGETS_KEY, JSON.stringify(data)); localStorage.setItem('vo.board-pos', JSON.stringify(data.map((v) => [v.id, v.x, v.y]))); } catch (e) {}
  };
  const persistViewport = () => { try { localStorage.setItem(BOARD_VIEW_KEY, JSON.stringify(board)); localStorage.setItem('vo.board.v1', JSON.stringify(board)); } catch (e) {} };
  const applyBoard = () => {
    document.body.classList.toggle('visual-board', localStorage.getItem('vo.board-mode') === 'true');
    viewport.tabIndex = document.body.classList.contains('visual-board') ? 0 : -1;
    boardToolbar.hidden = !document.body.classList.contains('visual-board');
    boardButton?.setAttribute('aria-pressed', String(document.body.classList.contains('visual-board')));
    grid.style.transform = `translate(${board.x}px,${board.y}px) scale(${board.scale})`;
    const label = $('board-zoom'); if (label) label.textContent = `${Math.round(board.scale * 100)}%`;
    const boardInfo=$('board-info'); if(boardInfo)boardInfo.textContent=`${widgets.length} panels · ${links.length} links · ${isAutoTileEnabled()?'Auto tile':'Free layout'}`;
    drawBlueprint();
    const map = $('board-minimap');
    if (map) {
      const ctx = map.getContext('2d'), mw = map.width, mh = map.height, worldW = 2400, worldH = 1800;
      ctx.clearRect(0, 0, mw, mh); ctx.fillStyle = '#17171c'; ctx.fillRect(0, 0, mw, mh);
      widgets.forEach((w, i) => { const x=Number(w.dataset.boardX)||0, y=Number(w.dataset.boardY)||0; ctx.fillStyle=['#c9a25a','#38bdf8','#a78bfa','#34d399'][i%4]; ctx.fillRect(x/worldW*mw,y/worldH*mh,Math.max(5,w.offsetWidth/worldW*mw),Math.max(4,w.offsetHeight/worldH*mh)); });
      ctx.strokeStyle='#f5d27a'; ctx.lineWidth=2; ctx.strokeRect((-board.x/board.scale)/worldW*mw,(-board.y/board.scale)/worldH*mh,viewport.clientWidth/board.scale/worldW*mw,viewport.clientHeight/board.scale/worldH*mh);
    }
    persistViewport();
  };
  const saveBoardPositions = () => widgets.forEach((w, i) => {
    if (!Number.isFinite(Number(w.dataset.boardX))) { w.dataset.boardX = String((i % 4) * 470); w.dataset.boardY = String(Math.floor(i / 4) * 370); }
    w.style.left = `${w.dataset.boardX}px`; w.style.top = `${w.dataset.boardY}px`;
  });
  try {
    const savedWidgets = JSON.parse(localStorage.getItem(BOARD_WIDGETS_KEY) || 'null');
    if (Array.isArray(savedWidgets)) { savedBoardWidgets = savedWidgets; savedWidgets.forEach((v) => {
      const w = byWidgetId.get(v.id); if (!w) return;
      if (Number.isFinite(v.x) && Number.isFinite(v.y)) { w.dataset.boardX = String(v.x); w.dataset.boardY = String(v.y); }
    }); }
    else for (const [id, x, y] of JSON.parse(localStorage.getItem('vo.board-pos') || '[]')) { const w=byWidgetId.get(id); if(w){w.dataset.boardX=x;w.dataset.boardY=y;} }
  } catch(e) {}
  saveBoardPositions(); applyBoard();
  if (document.body.classList.contains('visual-board') && !isAutoTileEnabled()) {
    savedBoardWidgets.forEach((v) => {
      const w = byWidgetId.get(v.id); if (!w || !Number.isFinite(v.w) || !Number.isFinite(v.h)) return;
      w.style.width = `${Math.max(280, v.w)}px`; w.style.height = `${Math.max(160, v.h)}px`;
    });
    applyBoard();
  }
  boardButton?.addEventListener('click', () => {
    localStorage.setItem('vo.board-mode', String(!document.body.classList.contains('visual-board')));
    applyBoard();
    if (document.body.classList.contains('visual-board') && !isAutoTileEnabled()) {
      savedBoardWidgets.forEach((v) => {
        const w = byWidgetId.get(v.id); if (!w || !Number.isFinite(v.w) || !Number.isFinite(v.h)) return;
        w.style.width = `${Math.max(280, v.w)}px`; w.style.height = `${Math.max(160, v.h)}px`;
      });
    }
    if (document.body.classList.contains('visual-board') && hasOverlaps()) { arrangeBoard(); applyBoard(); }
  });
  const zoomAt = (cx, cy, factor) => { const r=viewport.getBoundingClientRect(), px=cx-r.left, py=cy-r.top, worldX=(px-board.x)/board.scale, worldY=(py-board.y)/board.scale; board.scale=Math.max(.05,Math.min(2.5,board.scale*factor)); board.x=px-worldX*board.scale; board.y=py-worldY*board.scale; applyBoard(); };
  $('board-minus')?.addEventListener('click', () => zoomAt(viewport.clientWidth/2+viewport.getBoundingClientRect().left,viewport.clientHeight/2+viewport.getBoundingClientRect().top,.88));
  $('board-plus')?.addEventListener('click', () => zoomAt(viewport.clientWidth/2+viewport.getBoundingClientRect().left,viewport.clientHeight/2+viewport.getBoundingClientRect().top,1.14));
  const arrangeBoard = () => {
    const columns = viewport.clientWidth < 620 ? 1 : viewport.clientWidth < 1050 ? 2 : 3;
    const gap = 28, left = 24, top = 24;
    let x = left, y = top, rowHeight = 0, col = 0;
    for (const w of widgets) {
      const width = w.offsetWidth || 440, height = w.offsetHeight || 360;
      w.style.transform = '';
      delete w.dataset.resizeX; delete w.dataset.resizeY;
      sizes[w.dataset.widget] = { w: width, h: height, x: 0, y: 0 };
      w.dataset.boardX = String(x); w.dataset.boardY = String(y); w.style.left = `${x}px`; w.style.top = `${y}px`;
      rowHeight = Math.max(rowHeight, height);
      if (++col >= columns) { col = 0; x = left; y += rowHeight + gap; rowHeight = 0; }
      else x += width + gap;
    }
    saveSizes(sizes);
    persistBoardWidgets();
  };
  const hasOverlaps = () => widgets.some((a, i) => widgets.slice(i + 1).some((b) => {
    const ax=(Number(a.dataset.boardX)||0)+Number(a.dataset.resizeX||0), ay=(Number(a.dataset.boardY)||0)+Number(a.dataset.resizeY||0);
    const bx=(Number(b.dataset.boardX)||0)+Number(b.dataset.resizeX||0), by=(Number(b.dataset.boardY)||0)+Number(b.dataset.resizeY||0);
    return ax < bx+b.offsetWidth && ax+a.offsetWidth > bx && ay < by+b.offsetHeight && ay+a.offsetHeight > by;
  }));
  if (hasOverlaps()) arrangeBoard();
  $('board-fit')?.addEventListener('click', () => {
    if (hasOverlaps()) arrangeBoard();
    const bounds = widgets.reduce((b,w) => ({ left:Math.min(b.left,Number(w.dataset.boardX)||0), top:Math.min(b.top,Number(w.dataset.boardY)||0), right:Math.max(b.right,(Number(w.dataset.boardX)||0)+w.offsetWidth), bottom:Math.max(b.bottom,(Number(w.dataset.boardY)||0)+w.offsetHeight) }), {left:Infinity,top:Infinity,right:-Infinity,bottom:-Infinity});
    const pad=48, width=Math.max(1,bounds.right-bounds.left), height=Math.max(1,bounds.bottom-bounds.top);
    board.scale=Math.max(.05,Math.min(1.4,(viewport.clientWidth-pad*2)/width,(viewport.clientHeight-pad*2)/height));
    board.x=(viewport.clientWidth-width*board.scale)/2-bounds.left*board.scale;
    board.y=(viewport.clientHeight-height*board.scale)/2-bounds.top*board.scale;
    applyBoard();
  });
  $('board-reset-zoom')?.addEventListener('click', () => { board.scale=1; board.x=24; board.y=24; applyBoard(); });
  $('board-reset')?.addEventListener('click', () => {
    if (!window.confirm('Reset the board? This clears saved widget positions, sizes, and viewport zoom/pan.')) return;
    [BOARD_WIDGETS_KEY,BOARD_VIEW_KEY,'vo.board-pos','vo.board.v1',SIZES_KEY].forEach((key)=>localStorage.removeItem(key));
    widgets.forEach((w)=>{w.style.width='';w.style.height='';w.style.transform='';delete w.dataset.resizeX;delete w.dataset.resizeY;delete sizes[w.dataset.widget];});
    arrangeBoard(); board={x:24,y:24,scale:1}; applyBoard();
  });
  const navigateMap = (e) => { const r=e.currentTarget.getBoundingClientRect(), wx=(e.clientX-r.left)/r.width*2400, wy=(e.clientY-r.top)/r.height*1800; board.x=viewport.clientWidth/2-wx*board.scale; board.y=viewport.clientHeight/2-wy*board.scale; applyBoard(); };
  $('board-minimap')?.addEventListener('pointermove',navigateMap);
  $('board-minimap')?.addEventListener('click', navigateMap);
  $('board-minimap')?.addEventListener('wheel',(e)=>{e.preventDefault();zoomAt(viewport.getBoundingClientRect().left+viewport.clientWidth/2,viewport.getBoundingClientRect().top+viewport.clientHeight/2,e.deltaY<0?1.12:.89);},{passive:false});
  viewport?.addEventListener('wheel', (e) => { if (!document.body.classList.contains('visual-board') || e.target.closest('input,select,textarea,[contenteditable="true"]')) return; e.preventDefault(); zoomAt(e.clientX,e.clientY,e.deltaY<0?1.10:.91); }, { passive:false });
  let pan = null;
  viewport?.addEventListener('contextmenu',(e)=>{if(document.body.classList.contains('visual-board'))e.preventDefault();});
  viewport?.addEventListener('pointerdown', (e) => {
    if (!document.body.classList.contains('visual-board')) return;
    if (e.target.closest('.widget,button,input,select,textarea,a,[contenteditable="true"]')) return;
    if (e.target !== viewport && e.target !== grid && e.target.id !== 'board-connections') return;
    if (e.button !== 0 && e.button !== 1) return;
    e.preventDefault(); pan = { id:e.pointerId, x:e.clientX, y:e.clientY, bx:board.x, by:board.y };
    viewport.setPointerCapture(e.pointerId); viewport.classList.add('panning');
  });
  viewport?.addEventListener('pointermove', (e) => { if (!pan) return; board.x = pan.bx + e.clientX-pan.x; board.y = pan.by + e.clientY-pan.y; applyBoard(); });
  const stopPan = () => { pan = null; viewport.classList.remove('panning'); };
  viewport?.addEventListener('pointerup', stopPan); viewport?.addEventListener('pointercancel', stopPan);
  viewport?.addEventListener('keydown', (e) => {
    if (!document.body.classList.contains('visual-board') || e.target !== viewport) return;
    const step = e.shiftKey ? 100 : 40;
    if (['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)) {
      e.preventDefault(); board.x += e.key === 'ArrowLeft' ? step : e.key === 'ArrowRight' ? -step : 0;
      board.y += e.key === 'ArrowUp' ? step : e.key === 'ArrowDown' ? -step : 0; applyBoard();
    } else if (e.key === '+' || e.key === '=') { e.preventDefault(); zoomAt(viewport.getBoundingClientRect().left+viewport.clientWidth/2,viewport.getBoundingClientRect().top+viewport.clientHeight/2,1.14); }
    else if (e.key === '-') { e.preventDefault(); zoomAt(viewport.getBoundingClientRect().left+viewport.clientWidth/2,viewport.getBoundingClientRect().top+viewport.clientHeight/2,.88); }
    else if (e.key === '0') { e.preventDefault(); board.scale=1; board.x=24; board.y=24; applyBoard(); }
    else if (e.key.toLowerCase() === 'f') { e.preventDefault(); $('board-fit')?.click(); }
  });
  $('board-snap')?.addEventListener('change',(e)=>localStorage.setItem('vo.board-snap',String(e.target.checked)));
  const snap=$('board-snap'); if(snap)snap.checked=localStorage.getItem('vo.board-snap')!=='false';
  function drawBlueprint(){const c=$('board-connections');if(!c)return;const ctx=c.getContext('2d');ctx.clearRect(0,0,c.width,c.height);ctx.strokeStyle='#d7ae5b';ctx.lineWidth=3;for(const [a,b] of links){const A=byWidgetId.get(a),B=byWidgetId.get(b);if(!A||!B)continue;const x1=Number(A.dataset.boardX)+440,y1=Number(A.dataset.boardY)+180,x2=Number(B.dataset.boardX),y2=Number(B.dataset.boardY)+180;ctx.beginPath();ctx.moveTo(x1,y1);ctx.bezierCurveTo(x1+90,y1,x2-90,y2,x2,y2);ctx.stroke();}}
  $('board-link')?.addEventListener('click',(e)=>{linkMode=!linkMode;e.currentTarget.setAttribute('aria-pressed',String(linkMode));});
  widgets.forEach(w=>{w.addEventListener('click',(e)=>{if(!document.body.classList.contains('visual-board')||e.target.closest('button,input,select,textarea'))return;if(linkMode){if(!wireStart){wireStart=w.dataset.widget;return;}if(wireStart!==w.dataset.widget)links.push([wireStart,w.dataset.widget]);wireStart=null;linkMode=false;$('board-link').setAttribute('aria-pressed','false');localStorage.setItem('vo.blueprint-links',JSON.stringify(links));drawBlueprint();return;}widgets.forEach(n=>n.classList.remove('blueprint-selected'));w.classList.add('blueprint-selected');$('blueprint-title').textContent=w.querySelector('h2')?.textContent||w.dataset.widget;$('blueprint-inspector').hidden=false;});});
  $('blueprint-close')?.addEventListener('click',()=>{$('blueprint-inspector').hidden=true;widgets.forEach(w=>w.classList.remove('blueprint-selected'));});
  $('blueprint-focus')?.addEventListener('click',()=>{const w=widgets.find(n=>n.classList.contains('blueprint-selected'));if(!w)return;board.scale=1.15;board.x=viewport.clientWidth/2-(Number(w.dataset.boardX)+210)*board.scale;board.y=viewport.clientHeight/2-(Number(w.dataset.boardY)+160)*board.scale;applyBoard();});
  let tileObserver = null;
  const packTiles = () => {
    if (!grid.classList.contains('auto-tile')) {
      for (const widget of widgets) widget.style.gridRowEnd = '';
      return;
    }
    const gap = Number.parseFloat(getComputedStyle(grid).rowGap) || 14;
    const row = 8 + gap;
    for (const widget of widgets) {
      const height = widget.getBoundingClientRect().height;
      const span = Math.max(1, Math.ceil((height + gap) / row));
      widget.style.gridRowEnd = `span ${span}`;
    }
  };
  const syncTiling = () => {
    const active = isAutoTileEnabled();
    grid.classList.toggle('auto-tile', active);
    if (active && document.body.classList.contains('visual-board')) {
      arrangeBoard();
    }
    if (tileButton) {
      tileButton.setAttribute('aria-pressed', String(active));
      tileButton.textContent = active ? 'Manual layout' : 'Auto tile';
      tileButton.title = active ? 'Restore saved manual widget sizes' : 'Arrange sections in a responsive tiling grid';
    }
    for (const widget of widgets) {
      if (active) {
        widget.style.width = '';
        widget.style.height = '';
        widget.style.transform = '';
      } else {
        const saved = sizes[widget.dataset.widget];
        if (saved) {
          widget.style.width = `${Math.max(280, Math.min(window.innerWidth - 24, saved.w))}px`;
          widget.style.height = `${Math.max(160, Math.min(window.innerHeight - 24, saved.h))}px`;
          widget.dataset.resizeX = String(saved.x || 0);
          widget.dataset.resizeY = String(saved.y || 0);
          widget.style.transform = saved.x || saved.y ? `translate(${saved.x}px, ${saved.y}px)` : '';
        }
      }
    }
    if (document.body.classList.contains('visual-board') && hasOverlaps()) arrangeBoard();
    requestAnimationFrame(packTiles);
  };
  syncTiling();
  if ('ResizeObserver' in window) {
    tileObserver = new ResizeObserver(() => requestAnimationFrame(packTiles));
    for (const widget of widgets) tileObserver.observe(widget);
  }
  tileButton?.addEventListener('click', () => {
    const next = !isAutoTileEnabled();
    try { localStorage.setItem(AUTO_TILE_KEY, String(next)); } catch (e) { /* keep the current page mode */ }
    syncTiling();
  });
  for (const widget of widgets) {
    initResize(widget, sizes, syncTiling, persistBoardWidgets);
    const title = widget.querySelector('.widget-head h2')?.textContent?.trim() || widget.dataset.widget;
    const grip = widget.querySelector('.grip');
    if (grip) {
      grip.addEventListener('pointerdown', (e) => { if (!document.body.classList.contains('visual-board') || e.button!==0) return; e.preventDefault(); e.stopPropagation(); grip.setPointerCapture(e.pointerId); widget.classList.add('moving'); const sx=e.clientX, sy=e.clientY, ox=Number(widget.dataset.boardX), oy=Number(widget.dataset.boardY); const move=(ev)=>{ let x=ox+(ev.clientX-sx)/board.scale,y=oy+(ev.clientY-sy)/board.scale;if($('board-snap')?.checked){x=Math.round(x/24)*24;y=Math.round(y/24)*24;}widget.dataset.boardX=String(x);widget.dataset.boardY=String(y);widget.style.left=`${x}px`;widget.style.top=`${y}px`;drawBlueprint(); }; const end=()=>{ widget.classList.remove('moving'); grip.removeEventListener('pointermove',move); grip.removeEventListener('pointerup',end); persistBoardWidgets(); }; grip.addEventListener('pointermove',move); grip.addEventListener('pointerup',end); grip.addEventListener('pointercancel',end); }, {capture:true});
      grip.setAttribute('draggable', 'true');
      grip.setAttribute('aria-label', `Move ${title} widget: drag it, or press arrow keys`);
      grip.addEventListener('dragstart', (e) => {
        e.dataTransfer.setData('text/plain', widget.dataset.widget);
        e.dataTransfer.effectAllowed = 'move';
        widget.classList.add('dragging');
        announceLayout(`Moving ${title}`);
      });
      grip.addEventListener('dragend', () => {
        widget.classList.remove('dragging');
        saveLayout();
        announceLayout(`${title} moved`);
      });
      // Keyboard alternative: focus the handle and use arrow keys.
      grip.addEventListener('keydown', (e) => {
        const back = e.key === 'ArrowLeft' || e.key === 'ArrowUp';
        const fwd = e.key === 'ArrowRight' || e.key === 'ArrowDown';
        if (!back && !fwd) return;
        e.preventDefault();
        if (document.body.classList.contains('visual-board')) {
          const distance = (e.shiftKey ? 48 : 12) / board.scale;
          const dx = e.key === 'ArrowLeft' ? -distance : e.key === 'ArrowRight' ? distance : 0;
          const dy = e.key === 'ArrowUp' ? -distance : e.key === 'ArrowDown' ? distance : 0;
          const x = Number(widget.dataset.boardX) + dx, y = Number(widget.dataset.boardY) + dy;
          widget.dataset.boardX = String(x); widget.dataset.boardY = String(y);
          widget.style.left = `${x}px`; widget.style.top = `${y}px`;
          persistBoardWidgets(); drawBlueprint(); announceLayout(`${title} moved`); return;
        }
        const sibling = back ? widget.previousElementSibling : widget.nextElementSibling;
        if (!sibling) {
          announceLayout(`${title} is already ${back ? 'first' : 'last'}`);
          return;
        }
        if (back) grid.insertBefore(widget, sibling);
        else grid.insertBefore(sibling, widget);
        saveLayout();
        grip.focus();
        const position = [...grid.querySelectorAll('.widget')].indexOf(widget) + 1;
        announceLayout(`${title} moved to position ${position}`);
      });
    }
    const collapse = widget.querySelector('.collapse');
    if (collapse) {
      const syncCollapse = () => {
        const isCollapsed = widget.classList.contains('collapsed');
        collapse.setAttribute('aria-expanded', String(!isCollapsed));
        collapse.setAttribute('aria-label', `${isCollapsed ? 'Expand' : 'Collapse'} ${title} widget`);
      };
      syncCollapse();
      collapse.addEventListener('click', () => {
        widget.classList.toggle('collapsed');
        syncCollapse();
        saveLayout();
      });
    }
  }

  grid.addEventListener('dragover', (e) => {
    const dragging = grid.querySelector('.dragging');
    if (!dragging) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    // Dropping onto itself: leave the order alone (avoids jitter under the cursor).
    const own = dragging.getBoundingClientRect();
    if (e.clientX >= own.left && e.clientX <= own.right && e.clientY >= own.top && e.clientY <= own.bottom) return;
    const target = nearestWidget(grid, e.clientX, e.clientY);
    if (!target) return; // empty grid / only the dragged widget
    const r = target.getBoundingClientRect();
    // Row-major grid: within a row use X, otherwise use Y.
    const sameRow = e.clientY >= r.top && e.clientY <= r.bottom;
    const before = sameRow ? e.clientX < r.left + r.width / 2 : e.clientY < r.top + r.height / 2;
    grid.insertBefore(dragging, before ? target : target.nextElementSibling);
  });
  grid.addEventListener('drop', (e) => e.preventDefault());

  $('reset-layout-btn')?.addEventListener('click', () => {
    try {
      localStorage.removeItem(LAYOUT_KEY);
      localStorage.removeItem(COLLAPSED_KEY);
      localStorage.removeItem(SIZES_KEY);
      localStorage.removeItem(AUTO_TILE_KEY);
    } catch (e) { /* storage unavailable: reload still restores the default */ }
    location.reload();
  });
}

function initFullscreen() {
  const button = $('fullscreen-btn');
  if (!button) return;
  const sync = () => {
    const active = Boolean(document.fullscreenElement);
    button.setAttribute('aria-pressed', String(active));
    button.textContent = active ? 'Exit full screen' : 'Full screen';
  };
  button.addEventListener('click', async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch (error) {
      announceLayout('Full screen is unavailable in this browser');
    }
  });
  document.addEventListener('fullscreenchange', sync);
  sync();
}

/* ---------- brain notes ---------- */

const NOTES_KEY = 'vo.notes.v1';
function initNotes() {
  const ta = $('brain-notes');
  if (!ta) return;
  const statusEl = $('notes-status');
  const setStatus = (text) => { if (statusEl) statusEl.textContent = text; };
  try { ta.value = localStorage.getItem(NOTES_KEY) || ''; } catch (e) { ta.value = ''; }

  let timer = null;
  const save = () => {
    clearTimeout(timer);
    timer = null;
    try {
      localStorage.setItem(NOTES_KEY, ta.value);
      setStatus(`saved ${new Date().toLocaleTimeString()}`);
    } catch (e) {
      setStatus('could not save notes (storage unavailable)');
    }
  };
  ta.addEventListener('input', () => {
    clearTimeout(timer);
    setStatus('saving…');
    timer = setTimeout(save, 400);
  });
  ta.addEventListener('blur', () => { if (timer) save(); });
  // Flush the pending debounce when the tab closes or is hidden.
  window.addEventListener('pagehide', () => { if (timer) save(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && timer) save(); });
}

/* ---------- visualization loop ---------- */

window.agentColor = (id) => (state ? (byId(id)?.color || '#38bdf8') : '#38bdf8');

function xpMap() {
  const map = {};
  if (hrPerf && hrPerf.agents) {
    for (const [id, v] of Object.entries(hrPerf.agents)) if (v) map[id] = Number(v.xp) || 0;
  }
  return map;
}

function startViz() {
  const drawAnimated = () => {
    try {
      if (state) Viz.drawPulse($('pulse-canvas'), state.agents, herdrAgents);
      Viz.drawBrain($('brain-canvas'), state ? state.agents : [], herdrAgents,
        state ? state.selectedAgentId : null, xpMap());
    } catch (e) { console.error('viz', e); }
    requestAnimationFrame(drawAnimated);
  };
  requestAnimationFrame(drawAnimated);
  setInterval(() => {
    try {
      Viz.drawXP($('xp-canvas'), hrPerf);
      Viz.drawTimeline($('timeline-canvas'), hrCal, new Date());
    } catch (e) { console.error('viz', e); }
  }, 1000);
  $('brain-canvas')?.addEventListener('click', (e) => {
    const id = Viz.hitBrain(e.currentTarget, e.clientX, e.clientY);
    if (id) selectAgent(id);
  });
}

/* ---------- Godot errors + game progress ---------- */

let feedsBusy = false;
async function pollErrorsAndProgress() {
  if (feedsBusy) return; // don't stack slow requests on the 3s interval
  feedsBusy = true;
  try {
    const [errors, progress] = await Promise.all([
      fetch('/api/godot_errors', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch('/api/progress', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
    ]);
    const errData = errors && typeof errors === 'object' ? errors : null;
    const errEl = $('godot-errors');
    if (errEl) {
      const list = errData && Array.isArray(errData.errors) ? errData.errors : [];
      if (!errData || errData.available === false) {
        errEl.innerHTML = `<li>Error feed unavailable${errData?.error ? ` (${esc(errData.error)})` : ' (run server.py in the project)'}.</li>`;
      } else if (list.length) {
        const MAX_ERRORS = 50;
        errEl.innerHTML = list.slice(0, MAX_ERRORS).map((e) => {
          const text = typeof e === 'string' ? e : (e && (e.message || e.text)) || JSON.stringify(e);
          return `<li>${esc(text)}</li>`;
        }).join('') + (list.length > MAX_ERRORS
          ? `<li class="ok">… ${list.length - MAX_ERRORS} more not shown</li>` : '');
      } else {
        errEl.innerHTML = '<li class="ok">No Godot errors in the last check ✔</li>';
      }
      const stamp = $('godot-errors-time');
      if (stamp) {
        const checked = errData?.collected_at ? fmtTime(errData.collected_at) : '';
        stamp.textContent = checked ? `checked ${checked}` : '';
      }
    }
    const progEl = $('game-progress');
    if (progEl) {
      const items = progress && Array.isArray(progress.items) ? progress.items : null;
      if (!progress || progress.available === false || !items) {
        progEl.innerHTML = '<li class="empty">Progress feed unavailable (run server.py in the project).</li>';
      } else if (!items.length) {
        progEl.innerHTML = '<li class="empty">No progress items yet.</li>';
      } else {
        progEl.innerHTML = items.filter((it) => it && it.title).map((it) => {
          const status = String(it.status || '').replace(/[^a-z0-9_-]/gi, '');
          return `<li class="${status}">${esc(it.title)}${it.note ? ` — <span class="last-updated">${esc(it.note)}</span>` : ''}</li>`;
        }).join('') || '<li class="empty">No progress items yet.</li>';
      }
    }
  } finally {
    feedsBusy = false;
  }
}

/* ---------- init ---------- */

const TUNING_DEFAULTS = {
  player_speed: 200,
  camera_merge_distance: 430,
  camera_split_distance: 510,
  target_distance_m: 4,
  glass_tolerance_m: 1,
};

const TUNING_FIELDS = {
  player_speed: ['tuning-speed', 'tuning-speed-value', 0],
  camera_merge_distance: ['tuning-merge', 'tuning-merge-value', 0],
  camera_split_distance: ['tuning-split', 'tuning-split-value', 0],
  target_distance_m: ['tuning-target', 'tuning-target-value', 1],
  glass_tolerance_m: ['tuning-tolerance', 'tuning-tolerance-value', 1],
};

function readTuningForm() {
  return Object.fromEntries(Object.entries(TUNING_FIELDS).map(([key, [inputId]]) =>
    [key, Number($(inputId).value)]));
}

function setTuningForm(values) {
  for (const [key, [inputId, outputId, digits]] of Object.entries(TUNING_FIELDS)) {
    const value = Number(values[key] ?? TUNING_DEFAULTS[key]);
    $(inputId).value = String(value);
    $(outputId).value = value.toFixed(digits);
  }
}

function initTuningControls() {
  const status = $('tuning-status');
  for (const [key, [inputId, outputId, digits]] of Object.entries(TUNING_FIELDS)) {
    $(inputId).addEventListener('input', (event) => {
      $(outputId).value = Number(event.target.value).toFixed(digits);
    });
  }
  fetch('/api/game-tuning', { cache: 'no-store' }).then((response) => {
    if (!response.ok) throw new Error('Dashboard server unavailable');
    return response.json();
  }).then((data) => {
    setTuningForm(data.values || TUNING_DEFAULTS);
    status.textContent = `Saved values loaded · revision ${data.revision}. The running game checks for changes every second.`;
  }).catch((error) => { status.textContent = `${error.message}. Start the dashboard with server.py to save live game values.`; });

  $('tuning-form').addEventListener('submit', async (event) => {
    event.preventDefault();
    const values = readTuningForm();
    if (values.camera_split_distance <= values.camera_merge_distance) {
      status.textContent = 'Split distance must be greater than merge distance.';
      return;
    }
    status.textContent = 'Applying values…';
    try {
      const response = await fetch('/api/game-tuning', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ values }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not save settings');
      status.textContent = `Applied · revision ${data.revision}. An open game updates within one second.`;
    } catch (error) { status.textContent = error.message; }
  });
  $('tuning-reset').addEventListener('click', () => {
    setTuningForm(TUNING_DEFAULTS);
    $('tuning-form').requestSubmit();
  });
}

async function refreshOpenAIModels() {
  const select = $('prompt-model');
  const status = $('ai-status');
  status.textContent = 'Checking OpenAI model access…';
  try {
    const response = await fetch('/api/ai/models', { cache: 'no-store' });
    const data = await response.json();
    if (!response.ok || data.error) throw new Error(data.error || 'OpenAI connection failed');
    const selected = select.value;
    select.innerHTML = '<option value="">Use server default</option>' +
      data.models.map((id) => `<option value="${esc(id)}">${esc(id)}</option>`).join('');
    if (data.models.includes(selected)) select.value = selected;
    status.textContent = data.models.length
      ? `${data.models.length} OpenAI model IDs available. Model list comes from your API project.`
      : 'No text models were returned for this API project.';
  } catch (error) { status.textContent = error.message; }
}

function initPromptCompiler() {
  const status = $('ai-status');
  $('prompt-input').addEventListener('input', () => {
    compiledTaskText = '';
    $('prompt-output').textContent = 'Your clear task will appear here.';
    $('copy-prompt').disabled = true;
  });
  fetch('/api/ai/status', { cache: 'no-store' }).then((r) => r.json()).then((data) => {
    status.textContent = data.configured
      ? `OpenAI connected · default ${data.default_model}. Your key stays on the local server.`
      : 'OpenAI not connected yet. Set OPENAI_API_KEY in the server environment; never paste a key here.';
  }).catch(() => { status.textContent = 'Start the local dashboard server to connect to OpenAI.'; });
  $('refresh-models').addEventListener('click', refreshOpenAIModels);
  $('compile-prompt').addEventListener('click', async () => {
    const prompt = $('prompt-input').value.trim();
    if (!prompt) { status.textContent = 'Write your idea first, in English, Hindi, or both.'; return; }
    status.textContent = 'Turning your idea into a clear engineering task…';
    $('compile-prompt').disabled = true;
    $('copy-prompt').disabled = true;
    try {
      const response = await fetch('/api/ai/translate', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, model: $('prompt-model').value, language: $('prompt-language').value }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Prompt translation failed');
      $('prompt-output').textContent = data.text;
      compiledTaskText = data.text;
      $('copy-prompt').disabled = false;
      status.textContent = `Ready · ${data.model}. Review the open questions before you dispatch this task.`;
    } catch (error) { status.textContent = error.message; }
    finally { $('compile-prompt').disabled = false; }
  });
  $('copy-prompt').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText($('prompt-output').textContent); status.textContent = 'Copied. Review it before assigning.'; }
    catch (_) { status.textContent = 'Clipboard access is unavailable here; select and copy the task text.'; }
  });
}

async function initModelRouting() {
  const status = $('model-routing-status');
  const form = $('model-routing-form');
  const ids = { light: 'model-light', standard: 'model-standard', heavy: 'model-heavy' };
  try {
    const response = await fetch('/api/model-routing', { cache: 'no-store' });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Could not load model routes');
    for (const [tier, id] of Object.entries(ids)) {
      const route = data.routes[tier];
      $(id).innerHTML = route.options.map((model) =>
        `<option value="${esc(model.id)}">${esc(model.name)}</option>`).join('');
      $(id).value = route.selected;
      $(id).disabled = route.options.length === 0;
    }
    status.textContent = 'Model choices loaded from agents/models.json. Routes change only after the next chain starts.';
  } catch (error) { status.textContent = error.message; }
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const selected = Object.fromEntries(Object.entries(ids).map(([tier, id]) => [tier, $(id).value]));
    status.textContent = 'Saving model priorities…';
    try {
      const response = await fetch('/api/model-routing', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ selected }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not save model priorities');
      status.textContent = 'Saved. Each selected model is launched first; configured fallback models remain available.';
    } catch (error) { status.textContent = error.message; }
  });
}

function initHerdrDispatch() {
  $('dispatch-btn').addEventListener('click', async () => {
    const agent = state.agents.find((item) => item.id === $('assign-agent').value);
    const title = $('assign-title').value.trim();
    const status = $('dispatch-status');
    if (!agent || (!title && !compiledTaskText)) { status.textContent = 'Choose an agent and enter a task title or compile an idea first.'; return; }
    const brief = compiledTaskText || `Task: ${title}`;
    const prompt = `${brief}\n\nRead AGENTS.md and docs/MEMORY.md first. Follow your agent charter and edit only your assigned files. Report the files changed and the exact verification result. Do not commit.`;
    status.textContent = `Sending to ${agent.name}…`;
    $('dispatch-btn').disabled = true;
    try {
      const response = await fetch('/api/herdr/dispatch', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ agent: agent.name, prompt }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Herdr dispatch failed');
      status.textContent = `Sent to ${agent.name}. Live activity appears from Herdr on the next refresh.`;
    } catch (error) { status.textContent = error.message; }
    finally { $('dispatch-btn').disabled = false; }
  });
}

async function init() {
  state = await loadState();
  if (state.rosterSynced) {
    delete state.rosterSynced;
    saveState();
  }
  $('assign-agent').innerHTML = state.agents
    .map((a) => `<option value="${esc(a.id)}">${esc(a.name)} — ${esc(a.role)}</option>`).join('');
  bindEvents();
  renderAll();
  initLayout();
  initFullscreen();
  initNotes();
  initTuningControls();
  initPromptCompiler();
  initModelRouting();
  initHerdrDispatch();
  startViz();
  pollHerdr();
  pollErrorsAndProgress();
  setInterval(pollErrorsAndProgress, HERDR_POLL_MS);
  setInterval(tick, TICK_MS);
  setInterval(tickCountdown, 1000); // polls Herdr every HERDR_POLL_MS (3s), counting down on screen
  pollHR();
  setInterval(pollHR, HERDR_POLL_MS); // HR panel refreshes on the same 3s cycle
}

init();
