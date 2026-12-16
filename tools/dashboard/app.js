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
];

let state = null;
let saveTimer = null;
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
function normalizeState(raw) {
  if (!raw || !Array.isArray(raw.agents) || raw.agents.length === 0) return null;
  const agents = raw.agents.filter((a) => a && a.id && a.name).map((a) => ({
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
      .map((t) => ({
        id: String(t.id || `${a.id}-${Math.random().toString(36).slice(2, 8)}`),
        title: String(t.title),
        status: TASK_STATUSES.includes(t.status) ? t.status : 'backlog',
      })),
  }));
  if (agents.length === 0) return null;
  return {
    version: 1,
    simulate: raw.simulate !== false,
    selectedAgentId: agents.some((a) => a.id === raw.selectedAgentId) ? raw.selectedAgentId : agents[0].id,
    agents,
    log: (Array.isArray(raw.log) ? raw.log : []).slice(0, MAX_LOG),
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

function saveState() {
  try { localStorage.setItem(LS_KEY, JSON.stringify(state)); } catch (e) { /* private mode etc. */ }
  if (!/^https?:$/.test(location.protocol)) return; // file:// — localStorage only
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    fetch('/api/state', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(state),
    }).catch(() => { /* server gone — localStorage still has it */ });
  }, 400);
}

async function loadState() {
  if (/^https?:$/.test(location.protocol)) {
    try {
      const res = await fetch('/api/state');
      if (res.ok) {
        const loaded = normalizeState(await res.json());
        if (loaded) return loaded;
      }
    } catch (e) { /* fall through to localStorage / seed */ }
  }
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) {
      const loaded = normalizeState(JSON.parse(raw));
      if (loaded) return loaded;
    }
  } catch (e) { /* corrupted LS — use seed */ }
  return defaultState();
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

function renderStats() {
  const hs = $('herdr-status');
  if (hs) {
    const live = state.agents.filter((a) => herdrAgents[a.id.toLowerCase()]).length;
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
  const h = herdrAgents[a.id.toLowerCase()];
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
      <div><dt>Herdr terminal</dt><dd>${herdrAgents[a.id.toLowerCase()]
        ? `<span class="chip"><span class="agent-dot status-${esc(herdrAgents[a.id.toLowerCase()].status === 'working' ? 'working' : herdrAgents[a.id.toLowerCase()].status === 'blocked' ? 'blocked' : 'idle')}"></span>${esc(herdrAgents[a.id.toLowerCase()].status || '?')}</span> ${esc(herdrAgents[a.id.toLowerCase()].pane_id || '')} <span class="chip">live</span>`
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
  $('assign-agent').value = a.id;
  $('simulate-toggle').checked = state.simulate;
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
async function pollHerdr() {
  try {
    const res = await fetch('/api/herdr', { cache: 'no-store' });
    if (!res.ok) return;
    const data = await res.json();
    const next = {};
    for (const h of (data.agents || [])) next[String(h.name).toLowerCase()] = h;
    const sig = JSON.stringify([data.available, Object.values(next).map((h) => [h.name, h.status, h.pane_id]).sort()]);
    herdrAgents = next;
    herdrAvailable = Boolean(data.available);
    const lu = document.getElementById('last-updated');
    if (lu) lu.textContent = `updated ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}`;
    if (sig !== herdrSig) { herdrSig = sig; if (state) renderAll(); }
  } catch (e) { /* file:// or no server: simulation-only mode */ }
}

/* ---------- HR panel (performance + calendar) ---------- */

let perfSig = '';
async function pollHR() {
  const [perf, cal, pool] = await Promise.all([
    fetch('/api/performance', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
    fetch('/api/calendar', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
    fetch('/api/freelancers', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
  ]);
  if (!perf || !perf.agents) {
    const board = $('hr-leaderboard');
    if (board) board.innerHTML = '<p class="empty">HR data unavailable — start the dashboard via server.py inside the project.</p>';
    return;
  }
  const sig = JSON.stringify([perf.updated_at, Object.values(perf.agents).map((a) => [a.xp, a.strikes, a.status]), cal?.agents ? 1 : 0]);
  if (sig === perfSig) return;
  perfSig = sig;
  hrPerf = perf;
  hrCal = cal;
  renderHR(perf, cal);
  const list = (pool && pool.freelancers) || [];
  const hired = list.filter((f) => f.status === 'hired').length;
  const brk = list.filter((f) => f.status === 'on_break').length;
  const poolEl = $('hr-pool');
  if (poolEl) poolEl.textContent = `Freelancer pool: ${hired} hired \u00b7 ${brk} on break`;
}

function renderHR(perf, cal) {
  const rules = perf.rules || {};
  const perLevel = rules.xp_per_level || 100;
  const entries = Object.entries(perf.agents).sort((a, b) => b[1].xp - a[1].xp);
  $('hr-leaderboard').innerHTML = entries.map(([id, a], i) => {
    const level = Math.floor(a.xp / perLevel) + 1;
    const pct = Math.max(0, Math.min(100, a.xp % perLevel));
    const probation = (a.strikes || 0) >= (rules.probation_strikes || 3);
    const badges = (a.badges || []).map((b) => `<span class="hr-badge">${esc(b)}</span>`).join('')
      + ((a.strikes || 0) > 0 ? `<span class="hr-badge warn">${a.strikes} strike${a.strikes > 1 ? 's' : ''}</span>` : '');
    return `<div class="hr-row${probation ? ' probation' : ''}" style="--agent-color:${esc(byId(id)?.color || '#38bdf8')}">
      <div><strong>#${i + 1} ${esc(byId(id)?.name || id)}</strong>${badges}</div>
      <div class="chip">Lv ${level}</div>
      <div class="hr-xp" title="${a.xp} XP"><div style="width:${pct}%"></div></div>
      <div class="last-updated">${a.xp} XP · ${a.tasks_done || 0} done${probation ? ' · probation' : ''}</div>
    </div>`;
  }).join('');

  const now = new Date();
  const weekday = ((now.getDay() + 6) % 7) + 1; // Mon=1 .. Sun=7
  const hm = now.toTimeString().slice(0, 5);
  const calEl = $('hr-calendar');
  if (!cal || !cal.agents) {
    calEl.textContent = 'Calendar unavailable.';
  } else {
    const chips = [];
    for (const [id, s] of Object.entries(cal.agents)) {
      const name = byId(id)?.name || id;
      const works = (s.workdays || []).includes(weekday);
      if (!works) { chips.push(`<span class="cal-chip">${esc(name)} · off</span>`); continue; }
      const shift = weekday === 6 && s.saturday_shift ? s.saturday_shift : s.shift;
      const [start, end] = shift;
      const onShift = hm >= start && hm < end;
      const onBreak = onShift && hm >= (cal.week_template?.lunch?.[0] || '13:00') && hm < (cal.week_template?.lunch?.[1] || '14:00');
      chips.push(`<span class="cal-chip ${onBreak ? 'break' : onShift ? 'on' : ''}">${esc(name)} · ${start}–${end}${onBreak ? ' · lunch' : onShift ? ' · on shift' : ''}</span>`);
    }
    const nextCer = (cal.ceremonies || []).find((c) => c.weekday >= weekday) || (cal.ceremonies || [])[0];
    if (nextCer) chips.push(`<span class="cal-chip">Next: ${esc(nextCer.name)} · ${esc(nextCer.when)}</span>`);
    calEl.innerHTML = chips.join('');
  }

  const events = (perf.events || []).slice(-30).reverse();
  $('hr-feed').innerHTML = events.length ? events.map((e) => {
    const positive = e.delta >= 0;
    return `<li style="--agent-color:${esc(byId(e.agent)?.color || '#38bdf8')}">
      <time>${e.time ? esc(fmtTime(e.time)) : 'seed'}</time>
      <span class="agent-chip">${esc(byId(e.agent)?.name || e.agent)}</span>
      <span>${esc(e.reason)}</span>
      <span class="chip sentiment">${positive ? '+' : ''}${e.delta} XP</span></li>`;
  }).join('') : '<li class="empty">No reward or penalty events yet</li>';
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

function loadSizes() {
  try { return JSON.parse(localStorage.getItem(SIZES_KEY)) || {}; }
  catch (e) { return {}; }
}

function saveSizes(sizes) {
  localStorage.setItem(SIZES_KEY, JSON.stringify(sizes));
}

/* Corner resize handle: pointer drag (rAF-throttled for smoothness),
   arrow keys when focused, double-click to reset. Sizes persist. */
function initResize(widget, sizes) {
  const saved = sizes[widget.dataset.widget];
  if (saved) { widget.style.width = `${saved.w}px`; widget.style.height = `${saved.h}px`; }

  const handle = document.createElement('button');
  handle.type = 'button';
  handle.className = 'resize-handle';
  handle.textContent = '⤡';
  handle.title = 'Resize (drag; focus + arrows; double-click resets)';
  handle.setAttribute('aria-label', `Resize ${widget.dataset.widget} widget`);
  widget.appendChild(handle);

  const MIN_W = 280; const MIN_H = 160;
  const clampW = (w) => Math.max(MIN_W, Math.min(window.innerWidth - 24, w));
  const clampH = (h) => Math.max(MIN_H, Math.min(window.innerHeight - 24, h));

  let startW = 0; let startH = 0; let startX = 0; let startY = 0;
  let frame = 0; let pending = null;

  const flush = () => {
    frame = 0;
    if (!pending) return;
    widget.style.width = `${pending.w}px`;
    widget.style.height = `${pending.h}px`;
  };

  const commit = () => {
    sizes[widget.dataset.widget] = { w: widget.offsetWidth, h: widget.offsetHeight };
    saveSizes(sizes);
  };

  handle.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    handle.setPointerCapture(e.pointerId);
    widget.classList.add('resizing');
    startW = widget.offsetWidth; startH = widget.offsetHeight;
    startX = e.clientX; startY = e.clientY;
  });
  handle.addEventListener('pointermove', (e) => {
    if (!widget.classList.contains('resizing')) return;
    pending = { w: clampW(startW + e.clientX - startX), h: clampH(startH + e.clientY - startY) };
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
    widget.style.width = ''; widget.style.height = '';
    delete sizes[widget.dataset.widget];
    saveSizes(sizes);
  });
  handle.addEventListener('keydown', (e) => {
    const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!dir) return;
    e.preventDefault();
    const step = e.shiftKey ? 60 : 20;
    widget.style.width = `${clampW(widget.offsetWidth + dir[0] * step)}px`;
    widget.style.height = `${clampH(widget.offsetHeight + dir[1] * step)}px`;
    commit();
  });
}

function saveLayout() {
  const grid = $('widget-grid');
  localStorage.setItem(LAYOUT_KEY, JSON.stringify([...grid.querySelectorAll('.widget')].map((w) => w.dataset.widget)));
  localStorage.setItem(COLLAPSED_KEY, JSON.stringify([...grid.querySelectorAll('.widget.collapsed')].map((w) => w.dataset.widget)));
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
  try {
    for (const id of JSON.parse(localStorage.getItem(LAYOUT_KEY)) || []) {
      const el = grid.querySelector(`[data-widget="${CSS.escape(id)}"]`);
      if (el) grid.appendChild(el);
    }
    for (const id of JSON.parse(localStorage.getItem(COLLAPSED_KEY)) || []) {
      grid.querySelector(`[data-widget="${CSS.escape(id)}"]`)?.classList.add('collapsed');
    }
  } catch (e) { /* corrupted layout: keep the default */ }

  const sizes = loadSizes();
  for (const widget of grid.querySelectorAll('.widget')) {
    initResize(widget, sizes);
    const grip = widget.querySelector('.grip');
    if (grip) {
      grip.setAttribute('draggable', 'true');
      grip.addEventListener('dragstart', (e) => {
        e.dataTransfer.setData('text/plain', widget.dataset.widget);
        e.dataTransfer.effectAllowed = 'move';
        widget.classList.add('dragging');
      });
      grip.addEventListener('dragend', () => { widget.classList.remove('dragging'); saveLayout(); });
      // Keyboard alternative: focus the handle and use arrow keys.
      grip.addEventListener('keydown', (e) => {
        const back = e.key === 'ArrowLeft' || e.key === 'ArrowUp';
        const fwd = e.key === 'ArrowRight' || e.key === 'ArrowDown';
        if (!back && !fwd) return;
        e.preventDefault();
        const sibling = back ? widget.previousElementSibling : widget.nextElementSibling;
        if (!sibling) return;
        if (back) grid.insertBefore(widget, sibling);
        else grid.insertBefore(sibling, widget);
        saveLayout();
        grip.focus();
      });
    }
    widget.querySelector('.collapse')?.addEventListener('click', () => {
      widget.classList.toggle('collapsed');
      saveLayout();
    });
  }

  grid.addEventListener('dragover', (e) => {
    e.preventDefault();
    const dragging = grid.querySelector('.dragging');
    if (!dragging) return;
    const after = nearestWidget(grid, e.clientX, e.clientY);
    if (!after || after === dragging) return;
    const r = after.getBoundingClientRect();
    const before = e.clientY < r.top + r.height / 2;
    grid.insertBefore(dragging, before ? after : after.nextElementSibling);
  });
  $('reset-layout-btn')?.addEventListener('click', () => {
    localStorage.removeItem(LAYOUT_KEY);
    localStorage.removeItem(COLLAPSED_KEY);
    localStorage.removeItem(SIZES_KEY);
    location.reload();
  });
}

/* ---------- brain notes ---------- */

const NOTES_KEY = 'vo.notes.v1';
function initNotes() {
  const ta = $('brain-notes');
  if (!ta) return;
  ta.value = localStorage.getItem(NOTES_KEY) || '';
  let timer = null;
  ta.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      localStorage.setItem(NOTES_KEY, ta.value);
      const s = $('notes-status');
      if (s) s.textContent = `saved ${new Date().toLocaleTimeString()}`;
    }, 400);
  });
}

/* ---------- visualization loop ---------- */

window.agentColor = (id) => (state ? (byId(id)?.color || '#38bdf8') : '#38bdf8');

function xpMap() {
  const map = {};
  if (hrPerf && hrPerf.agents) for (const [id, v] of Object.entries(hrPerf.agents)) map[id] = v.xp;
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

async function pollErrorsAndProgress() {
  try {
    const [errors, progress] = await Promise.all([
      fetch('/api/godot_errors', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch('/api/progress', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null),
    ]);
    const errEl = $('godot-errors');
    if (errEl) {
      const list = (errors && errors.errors) || [];
      errEl.innerHTML = errors
        ? (list.length
          ? list.map((e) => `<li>${esc(e)}</li>`).join('')
          : '<li class="ok">No Godot errors in the last check ✔</li>')
        : '<li>Error feed unavailable (run server.py in the project).</li>';
      const stamp = $('godot-errors-time');
      if (stamp) stamp.textContent = errors && errors.collected_at ? `checked ${fmtTime(errors.collected_at)}` : '';
    }
    const progEl = $('game-progress');
    if (progEl && progress && progress.items) {
      progEl.innerHTML = progress.items.map((it) =>
        `<li class="${esc(it.status)}">${esc(it.title)}${it.note ? ` — <span class="last-updated">${esc(it.note)}</span>` : ''}</li>`).join('');
    }
  } catch (e) { /* file:// or server down: widgets stay empty */ }
}

/* ---------- init ---------- */

async function init() {
  state = await loadState();
  $('assign-agent').innerHTML = state.agents
    .map((a) => `<option value="${esc(a.id)}">${esc(a.name)} — ${esc(a.role)}</option>`).join('');
  bindEvents();
  renderAll();
  initLayout();
  initNotes();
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
