/* Virtual Office visual widgets — plain Canvas 2D, no dependencies.
   Rendered by app.js on the same 3-second live-refresh cycle:
     - Team pulse:   waveform per agent (amplitude = activity)
     - Agent brain:  radial network with flowing particles
     - XP bars:      horizontal comparison bars
     - Shift timeline: 24h gantt with a "now" marker
   All motion stops under prefers-reduced-motion: reduce. */
'use strict';

const Viz = (() => {
  const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const AGENT_ORDER = ['atlas', 'nova', 'pixel', 'prism', 'echo', 'sentinel', 'hr'];
  const TOOLS = ['Herdr', 'Dashboard', 'Loop', 'GitHub'];

  const FONT = '12px system-ui, sans-serif';
  const FONT_SMALL = '10px system-ui, sans-serif';
  const TEXT = '#e2e8f0';
  const MUTED = '#64748b';
  const GRID = 'rgba(148, 163, 184, 0.12)';

  /* ---------- helpers ---------- */

  function prepare(canvas) {
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth || canvas.parentElement.clientWidth || 600;
    const h = Number(canvas.dataset.h || canvas.getAttribute('height')) || 200;
    canvas.dataset.h = h;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.height = `${h}px`;
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    return { ctx, w, h };
  }

  function rgba(hex, alpha) {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
    if (!m) return `rgba(56, 189, 248, ${alpha})`;
    const n = parseInt(m[1], 16);
    return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
  }

  function intensityFor(agent, herdrAgents, now) {
    const live = herdrAgents[agent.id.toLowerCase()];
    const status = live ? live.status : agent.status;
    let base = { working: 1.0, blocked: 0.75, idle: 0.22, done: 0.12 }[status] ?? 0.3;
    if (status === 'blocked') base *= 0.8 + 0.2 * Math.sin(now / 220);
    return base;
  }

  /* ---------- team pulse waveform ---------- */

  const pulseHistory = []; // [{t, values: {id: number}}]
  let lastPulseSample = 0;

  function drawPulse(canvas, agents, herdrAgents) {
    const { ctx, w, h } = prepare(canvas);
    const now = performance.now();
    if (!reduceMotion && now - lastPulseSample > 250) {
      lastPulseSample = now;
      const values = {};
      for (const a of agents) values[a.id] = intensityFor(a, herdrAgents, now);
      pulseHistory.push({ t: now, values });
      while (pulseHistory.length > 160) pulseHistory.shift();
    } else if (reduceMotion && pulseHistory.length === 0) {
      const values = {};
      for (const a of agents) values[a.id] = intensityFor(a, herdrAgents, now);
      pulseHistory.push({ t: now, values });
    }

    const laneH = h / Math.max(agents.length, 1);
    ctx.font = FONT_SMALL;
    ctx.textAlign = 'left';
    for (let i = 0; i < agents.length; i++) {
      const a = agents[i];
      const mid = laneH * i + laneH / 2;
      ctx.strokeStyle = GRID;
      ctx.setLineDash([2, 6]);
      ctx.beginPath(); ctx.moveTo(0, mid); ctx.lineTo(w, mid); ctx.stroke();
      ctx.setLineDash([]);

      const values = pulseHistory.map((s) => s.values[a.id] ?? 0.2);
      const amp = (laneH / 2) * 0.78;
      const phase = i * 1.3;
      ctx.strokeStyle = a.color || '#38bdf8';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let x = 0; x <= w; x += 2) {
        const idx = Math.min(values.length - 1, Math.floor((x / w) * values.length));
        const v = values[Math.max(0, idx)] ?? 0.2;
        // layered sines = organic pulse; amplitude follows activity
        const wave = Math.sin(x / 26 + phase + now / 300) * 0.6
          + Math.sin(x / 9 + phase * 2 + now / 140) * 0.4;
        const y = mid - wave * amp * v;
        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();

      ctx.fillStyle = rgba(a.color || '#38bdf8', 0.9);
      ctx.fillText((a.name || a.id).slice(0, 8), 6, mid - laneH / 2 + 11);
    }

    const legend = document.getElementById('pulse-legend');
    if (legend) legend.textContent = reduceMotion
      ? 'Motion reduced: static snapshot. Wave height = agent activity.'
      : 'Wave height = agent activity (Herdr live state + simulation).';
  }

  /* ---------- agent brain ---------- */

  const brainNodes = []; // {x, y, r, id} for click hit tests (CSS px)

  function drawBrain(canvas, agents, herdrAgents, selectedId, xpById) {
    const { ctx, w, h } = prepare(canvas);
    const now = performance.now();
    const cx = w / 2;
    const cy = h / 2;
    const innerR = Math.min(w, h) * 0.30;
    const outerR = Math.min(w, h) * 0.46;
    brainNodes.length = 0;

    const tools = TOOLS.map((name, i) => {
      const ang = -Math.PI / 2 + (i / TOOLS.length) * Math.PI * 2;
      return { name, x: cx + Math.cos(ang) * outerR, y: cy + Math.sin(ang) * outerR };
    });

    const agentPos = agents.map((a, i) => {
      const ang = -Math.PI / 2 + (i / Math.max(agents.length, 1)) * Math.PI * 2;
      return { a, x: cx + Math.cos(ang) * innerR, y: cy + Math.sin(ang) * innerR };
    });

    // Tool ring
    ctx.font = FONT_SMALL;
    ctx.textAlign = 'center';
    for (const tool of tools) {
      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#334155';
      ctx.beginPath(); ctx.arc(tool.x, tool.y, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = MUTED;
      ctx.fillText(tool.name, tool.x, tool.y + 25);
    }

    // Centre node
    const centrePulse = reduceMotion ? 0 : Math.sin(now / 500) * 2.5;
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath(); ctx.arc(cx, cy, 22 + centrePulse, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold ' + FONT;
    ctx.fillText('Project', cx, cy + 4);

    // Agent nodes + edges with flowing particles
    for (const { a, x, y } of agentPos) {
      const live = herdrAgents[a.id.toLowerCase()];
      const status = live ? live.status : a.status;
      const active = status === 'working';
      const colour = a.color || '#38bdf8';

      ctx.strokeStyle = rgba(colour, active ? 0.75 : 0.28);
      ctx.lineWidth = active ? 2 : 1;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(x, y); ctx.stroke();

      if (active && !reduceMotion) {
        for (let k = 0; k < 3; k++) {
          const t = ((now / 900) + k / 3) % 1;
          ctx.fillStyle = rgba(colour, 0.9);
          ctx.beginPath();
          ctx.arc(cx + (x - cx) * t, cy + (y - cy) * t, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      const xp = xpById[a.id] || 0;
      const r = 10 + Math.min(xp, 600) / 60;
      if (status === 'blocked' && !reduceMotion) {
        ctx.strokeStyle = rgba('#f59e0b', 0.5 + 0.3 * Math.sin(now / 180));
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(x, y, r + 5, 0, Math.PI * 2); ctx.stroke();
      }
      if (a.id === selectedId) {
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(x, y, r + 4, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.fillStyle = colour;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();

      ctx.fillStyle = TEXT;
      ctx.font = FONT_SMALL;
      ctx.fillText((a.name || a.id).slice(0, 6), x, y + r + 13);
      brainNodes.push({ x, y, r: r + 6, id: a.id });
    }
  }

  function hitBrain(canvas, clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    for (const n of brainNodes) {
      if ((x - n.x) ** 2 + (y - n.y) ** 2 <= n.r ** 2) return n.id;
    }
    return null;
  }

  /* ---------- XP bars ---------- */

  function drawXP(canvas, perf) {
    const { ctx, w, h } = prepare(canvas);
    if (!perf || !perf.agents) {
      ctx.fillStyle = MUTED; ctx.font = FONT; ctx.textAlign = 'left';
      ctx.fillText('XP data unavailable', 10, 20);
      return;
    }
    const rules = perf.rules || {};
    const perLevel = rules.xp_per_level || 100;
    const rows = Object.entries(perf.agents).sort((a, b) => b[1].xp - a[1].xp);
    const max = Math.max(100, ...rows.map(([, v]) => v.xp));
    const rowH = Math.min(30, (h - 8) / rows.length);
    const labelW = 62;
    const valueW = 78;
    const barW = w - labelW - valueW - 16;

    rows.forEach(([id, v], i) => {
      const y = 6 + i * rowH;
      const level = Math.floor(v.xp / perLevel) + 1;
      const colour = (window.agentColor && window.agentColor(id)) || '#38bdf8';
      ctx.fillStyle = TEXT; ctx.font = FONT_SMALL; ctx.textAlign = 'left';
      ctx.fillText(id.slice(0, 9), 6, y + rowH * 0.65);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(labelW, y + rowH * 0.22, barW, rowH * 0.5);
      ctx.fillStyle = colour;
      ctx.fillRect(labelW, y + rowH * 0.22, Math.max(3, (v.xp / max) * barW), rowH * 0.5);
      ctx.fillStyle = MUTED;
      ctx.fillText(`Lv ${level} · ${v.xp} XP`, labelW + barW + 8, y + rowH * 0.65);
    });
  }

  /* ---------- shift timeline ---------- */

  function drawTimeline(canvas, calendar, now) {
    const { ctx, w, h } = prepare(canvas);
    if (!calendar || !calendar.agents) {
      ctx.fillStyle = MUTED; ctx.font = FONT; ctx.textAlign = 'left';
      ctx.fillText('Calendar unavailable', 10, 20);
      return;
    }
    const ids = Object.keys(calendar.agents).sort();
    const labelW = 66;
    const chartW = w - labelW - 10;
    const rowH = Math.min(24, (h - 26) / ids.length);
    const top = 20;
    const xFor = (min) => labelW + (min / 1440) * chartW;
    const local = now || new Date();
    const weekday = ((local.getDay() + 6) % 7) + 1;
    const minutes = local.getHours() * 60 + local.getMinutes();
    const toMin = (hhmm) => { const [hh, mm] = hhmm.split(':').map(Number); return hh * 60 + mm; };

    ctx.font = FONT_SMALL; ctx.textAlign = 'left';
    for (let hour = 0; hour <= 24; hour += 6) {
      ctx.fillStyle = MUTED;
      ctx.fillText(`${String(hour).padStart(2, '0')}:00`, xFor(hour * 60) - 12, 12);
      ctx.strokeStyle = GRID;
      ctx.beginPath(); ctx.moveTo(xFor(hour * 60), top - 4); ctx.lineTo(xFor(hour * 60), h - 4); ctx.stroke();
    }

    ids.forEach((id, i) => {
      const sched = calendar.agents[id];
      const y = top + i * rowH;
      ctx.fillStyle = TEXT; ctx.textAlign = 'left';
      ctx.fillText(id.slice(0, 8), 4, y + rowH * 0.68);
      const works = (sched.workdays || []).includes(weekday);
      const shift = weekday === 6 && sched.saturday_shift ? sched.saturday_shift : sched.shift;
      const colour = (window.agentColor && window.agentColor(id)) || '#38bdf8';
      if (!works || !shift) {
        ctx.fillStyle = '#334155';
        ctx.fillRect(labelW, y + rowH * 0.25, chartW, rowH * 0.5);
        return;
      }
      const start = toMin(shift[0]); const end = toMin(shift[1]);
      ctx.fillStyle = rgba(colour, 0.55);
      ctx.fillRect(xFor(start), y + rowH * 0.25, xFor(end) - xFor(start), rowH * 0.5);
      const lunch = calendar.week_template && calendar.week_template.lunch;
      if (lunch) {
        const ls = toMin(lunch[0]); const le = toMin(lunch[1]);
        if (le > start && ls < end) {
          ctx.fillStyle = '#0f172a';
          ctx.fillRect(xFor(Math.max(ls, start)), y + rowH * 0.25, xFor(Math.min(le, end)) - xFor(Math.max(ls, start)), rowH * 0.5);
        }
      }
    });

    ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(xFor(minutes), top - 6); ctx.lineTo(xFor(minutes), h - 4); ctx.stroke();
  }

  return { drawPulse, drawBrain, hitBrain, drawXP, drawTimeline, reduceMotion, AGENT_ORDER };
})();
