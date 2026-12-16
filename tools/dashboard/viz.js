/* Virtual Office visual widgets: plain Canvas 2D, no dependencies.
   Rendered by app.js on the same live-refresh cycle:
     - Team pulse:    waveform per agent (amplitude = activity)
     - Agent brain:   radial network with flowing particles
     - XP bars:       horizontal comparison bars
     - Shift timeline: 24h gantt with a "now" marker
   Palette, type and radii are read from the CSS tokens in styles.css.
   All motion stops under prefers-reduced-motion: reduce. */
'use strict';

const Viz = (() => {
  const mql = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  let reduceMotion = !!(mql && mql.matches);
  if (mql && mql.addEventListener) {
    mql.addEventListener('change', (e) => { reduceMotion = e.matches; });
  }

  const AGENT_ORDER = ['atlas', 'nova', 'pixel', 'prism', 'echo', 'sentinel', 'hr', 'patch', 'scout', 'lace', 'mona'];
  const TOOLS = ['Herdr', 'Dashboard', 'Loop', 'GitHub'];
  const NAMES = { atlas: 'Atlas', nova: 'Nova', pixel: 'Pixel', prism: 'Prism', echo: 'Echo', sentinel: 'Sentinel', hr: 'HR', patch: 'Patch', scout: 'Scout', lace: 'Lace', mona: 'Mona' };
  const PULSE_MAX = 160; // samples kept, sampled every ~250 ms -> ~40 s window

  const nameOf = (id) => NAMES[id] || id.charAt(0).toUpperCase() + id.slice(1);

  /* ---------- palette + helpers ---------- */

  let P = null;
  function token(name, fallback) {
    const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
    return value || fallback;
  }
  function palette() {
    if (P) return P;
    P = {
      ink: token('--ink-900', '#0a0a0c'),
      ink2: token('--ink-700', '#141418'),
      ink3: token('--ink-500', '#22222a'),
      line: token('--line', '#26262e'),
      lineSoft: token('--line-soft', '#1d1d24'),
      paper: token('--paper', '#e9e5db'),
      paperDim: token('--paper-dim', '#c3bdb0'),
      muted: token('--muted', '#8f8a7e'),
      mutedDim: token('--muted-dim', '#6b675e'),
      brass: token('--brass', '#c9a25a'),
      brassBright: token('--brass-bright', '#e3c17f'),
      patina: token('--patina', '#7fb39a'),
      stone: token('--stone', '#979aa3'),
      oxblood: token('--oxblood', '#c9635a'),
      ui: token('--font-ui', 'system-ui, sans-serif'),
      mono: token('--font-mono', 'ui-monospace, monospace'),
      display: token('--font-display', 'Georgia, serif'),
    };
    return P;
  }
  function statusColors() {
    const p = palette();
    return { working: p.patina, idle: p.stone, blocked: p.oxblood, done: p.brass };
  }

  function font(size, weight, family) {
    const p = palette();
    return `${weight || 400} ${size}px ${family === 'mono' ? p.mono : family === 'display' ? p.display : p.ui}`;
  }

  function rgba(color, alpha) {
    const value = String(color || '').trim();
    let m = /^#([0-9a-f]{6})$/i.exec(value);
    if (m) {
      const n = parseInt(m[1], 16);
      return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
    }
    m = /^#([0-9a-f]{3})$/i.exec(value);
    if (m) {
      const n = parseInt(m[1], 16);
      return `rgba(${((n >> 8) & 15) * 17}, ${((n >> 4) & 15) * 17}, ${(n & 15) * 17}, ${alpha})`;
    }
    return `rgba(201, 162, 90, ${alpha})`;
  }

  function prepare(canvas) {
    const dpr = window.devicePixelRatio || 1;
    const w = Math.max(1, Math.round(canvas.clientWidth || canvas.parentElement?.clientWidth || 600));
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

  function roundRect(ctx, x, y, w, h, r) {
    const rr = Math.max(0, Math.min(r, h / 2, w / 2));
    ctx.beginPath();
    if (ctx.roundRect) {
      ctx.roundRect(x, y, w, h, rr);
      return;
    }
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }

  function fitText(ctx, text, maxWidth) {
    const t = String(text);
    if (maxWidth <= 0) return '';
    if (ctx.measureText(t).width <= maxWidth) return t;
    let cut = t;
    while (cut.length > 1 && ctx.measureText(cut + '…').width > maxWidth) cut = cut.slice(0, -1);
    return cut + '…';
  }

  function setLegend(id, html) {
    const el = document.getElementById(id);
    if (!el || el.dataset.sig === html) return;
    el.dataset.sig = html;
    el.innerHTML = html;
  }

  function statusOf(agent, herdrAgents) {
    const live = herdrAgents && herdrAgents[String(agent.id).toLowerCase()];
    return (live && live.status) || agent.status || 'idle';
  }

  function intensityFor(agent, herdrAgents, now) {
    const status = statusOf(agent, herdrAgents);
    let base = { working: 1, blocked: 0.75, idle: 0.22, done: 0.12 }[status] ?? 0.3;
    if (status === 'blocked' && now) base *= 0.8 + 0.2 * Math.sin(now / 220);
    return base;
  }

  /* ---------- team pulse waveform ---------- */

  const pulseHistory = []; // [{t, values: {id: intensity}}]
  let lastPulseSample = 0;

  function samplePulse(agents, herdrAgents, now) {
    const values = {};
    for (const a of agents) values[a.id] = intensityFor(a, herdrAgents, now);
    pulseHistory.push({ t: now, values });
    while (pulseHistory.length > PULSE_MAX) pulseHistory.shift();
  }

  function drawPulse(canvas, agents, herdrAgents) {
    if (!canvas) return;
    const { ctx, w, h } = prepare(canvas);
    const p = palette();
    const colors = statusColors();
    const now = performance.now();

    if (!reduceMotion && now - lastPulseSample > 250) {
      lastPulseSample = now;
      samplePulse(agents, herdrAgents, now);
    } else if (!pulseHistory.length) {
      samplePulse(agents, herdrAgents, now);
    }

    const axisH = 16;
    const chartH = Math.max(40, h - axisH);
    const n = Math.max(agents.length, 1);
    const laneH = chartH / n;
    const labelW = Math.min(96, Math.max(56, w * 0.22));
    const x0 = labelW + 4;
    const x1 = w - 3;
    const t = reduceMotion ? 0 : now;
    const windowSec = Math.round(PULSE_MAX * 0.25);

    // vertical time grid across the waveform area
    ctx.font = font(8.5, 400, 'mono');
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    for (let i = 0; i <= 4; i++) {
      const x = x0 + (i / 4) * (x1 - x0);
      ctx.strokeStyle = rgba(p.paper, i === 4 ? 0.1 : 0.045);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, chartH);
      ctx.stroke();
      ctx.fillStyle = i === 4 ? p.muted : p.mutedDim;
      ctx.fillText(i === 4 ? 'now' : `-${Math.round(((4 - i) * windowSec) / 4)}s`, x, h - 4);
    }

    for (let i = 0; i < agents.length; i++) {
      const a = agents[i];
      const status = statusOf(a, herdrAgents);
      const color = a.color || p.brass;
      const mid = laneH * i + laneH / 2;

      // lane separator + baseline
      ctx.strokeStyle = p.lineSoft;
      ctx.lineWidth = 1;
      if (i < agents.length - 1) {
        ctx.beginPath();
        ctx.moveTo(0, laneH * (i + 1) + 0.5);
        ctx.lineTo(w, laneH * (i + 1) + 0.5);
        ctx.stroke();
      }
      ctx.strokeStyle = rgba(p.paper, 0.07);
      ctx.setLineDash([2, 6]);
      ctx.beginPath();
      ctx.moveTo(x0, mid + 0.5);
      ctx.lineTo(x1, mid + 0.5);
      ctx.stroke();
      ctx.setLineDash([]);

      // label block: colour dot, name, status
      ctx.textAlign = 'left';
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(3, mid - 3, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = p.paper;
      ctx.font = font(10.5, 600);
      ctx.fillText(fitText(ctx, nameOf(a.id), labelW - 12), 10, mid - 1);
      ctx.fillStyle = colors[status] || p.muted;
      ctx.font = font(8.5, 600, 'mono');
      ctx.fillText(fitText(ctx, status.toUpperCase(), labelW - 10), 2, mid + 10);

      // waveform: layered sines, amplitude follows activity
      const values = pulseHistory.map((s) => s.values[a.id] ?? 0.2);
      const amp = Math.max(3, laneH * 0.34);
      const phase = i * 1.3;
      const points = [];
      for (let x = x0; x <= x1; x += 2) {
        const ratio = (x - x0) / Math.max(1, x1 - x0);
        const idx = Math.min(values.length - 1, Math.max(0, Math.floor(ratio * (values.length - 1))));
        const v = values[idx] ?? 0.2;
        const wave = Math.sin((x - x0) / 24 + phase + t / 320) * 0.62
          + Math.sin((x - x0) / 8.5 + phase * 2 + t / 150) * 0.38;
        points.push([x, mid - wave * amp * (0.35 + v * 0.65)]);
      }

      if (points.length > 1) {
        const grad = ctx.createLinearGradient(0, mid - amp, 0, mid + 2);
        grad.addColorStop(0, rgba(color, 0.2));
        grad.addColorStop(1, rgba(color, 0));
        ctx.beginPath();
        ctx.moveTo(points[0][0], mid);
        for (const [x, y] of points) ctx.lineTo(x, y);
        ctx.lineTo(points[points.length - 1][0], mid);
        ctx.closePath();
        ctx.fillStyle = grad;
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(points[0][0], points[0][1]);
        for (const [x, y] of points) ctx.lineTo(x, y);
        ctx.strokeStyle = rgba(color, 0.85);
        ctx.lineWidth = 1.3;
        ctx.lineJoin = 'round';
        ctx.stroke();
      }
    }

    const swatch = (color, label, round) => `<span class="legend-item"><i class="swatch${round ? ' round' : ''}" style="background:${color}"></i>${label}</span>`;
    setLegend('pulse-legend',
      swatch(colors.working, 'working', true)
      + swatch(colors.idle, 'idle', true)
      + swatch(colors.blocked, 'blocked', true)
      + swatch(colors.done, 'done', true)
      + `<span class="legend-note">wave height = activity${reduceMotion ? ' · motion reduced' : ` · last ${windowSec} s`}</span>`);
  }

  /* ---------- agent brain ---------- */

  const brainNodes = []; // {x, y, r, id} in CSS px for click hit tests

  function drawBrain(canvas, agents, herdrAgents, selectedId, xpById) {
    if (!canvas) return;
    const { ctx, w, h } = prepare(canvas);
    const p = palette();
    const colors = statusColors();
    const t = reduceMotion ? 0 : performance.now();
    const cx = w / 2;
    const cy = h / 2;
    const innerR = Math.min(w * 0.3, h * 0.3);
    const outerR = Math.min(w * 0.44, h * 0.44);
    brainNodes.length = 0;

    // faint orbit for the shared-tool ring
    ctx.strokeStyle = rgba(p.paper, 0.04);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
    ctx.stroke();

    const tools = TOOLS.map((name, i) => {
      const ang = -Math.PI / 2 + (i / TOOLS.length) * Math.PI * 2;
      return { name, ang, x: cx + Math.cos(ang) * outerR, y: cy + Math.sin(ang) * outerR };
    });

    // centre -> shared tool spokes
    ctx.setLineDash([1, 5]);
    ctx.strokeStyle = rgba(p.paper, 0.08);
    for (const tool of tools) {
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(tool.x, tool.y);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // shared tool nodes
    ctx.font = font(8.5, 500);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const tool of tools) {
      ctx.fillStyle = p.ink2;
      ctx.strokeStyle = p.line;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(tool.x, tool.y, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      const below = tool.y < h - 34;
      const ty = below ? tool.y + 19 : tool.y - 19;
      const tw = ctx.measureText(tool.name).width;
      const tx = Math.max(tw / 2 + 2, Math.min(w - tw / 2 - 2, tool.x));
      ctx.fillStyle = p.muted;
      ctx.fillText(tool.name, tx, ty);
      if (below) {
        ctx.strokeStyle = rgba(p.paper, 0.1);
        ctx.beginPath();
        ctx.moveTo(tool.x, tool.y + 10.5);
        ctx.lineTo(tool.x, ty - 6);
        ctx.stroke();
      }
    }

    const agentPos = agents.map((a, i) => {
      const ang = -Math.PI / 2 + (i / Math.max(agents.length, 1)) * Math.PI * 2;
      return { a, x: cx + Math.cos(ang) * innerR, y: cy + Math.sin(ang) * innerR };
    });

    // agent edges, particles, nodes, labels
    for (const { a, x, y } of agentPos) {
      const status = statusOf(a, herdrAgents);
      const active = status === 'working';
      const color = a.color || p.brass;

      ctx.strokeStyle = rgba(color, active ? 0.55 : 0.16);
      ctx.lineWidth = active ? 1.6 : 1;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(x, y);
      ctx.stroke();

      if (active && !reduceMotion) {
        for (let k = 0; k < 3; k++) {
          const prog = ((t / 1100) + k / 3) % 1;
          ctx.fillStyle = rgba(color, 0.9);
          ctx.beginPath();
          ctx.arc(cx + (x - cx) * prog, cy + (y - cy) * prog, 2, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      const xp = xpById[a.id] || 0;
      const r = Math.min(13, 8 + Math.min(xp, 600) / 80);
      if (status === 'blocked') {
        ctx.strokeStyle = rgba(colors.blocked, reduceMotion ? 0.8 : 0.5 + 0.3 * Math.sin(t / 180));
        ctx.lineWidth = 1.5;
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.arc(x, y, r + 4.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      if (a.id === selectedId) {
        ctx.strokeStyle = p.brassBright;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(x, y, r + 4, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = p.ink;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      const label = nameOf(a.id);
      const tw = ctx.measureText(label).width;
      const below = y < h - 24;
      const ly = below ? y + r + 11 : y - r - 7;
      const lx = Math.max(tw / 2 + 2, Math.min(w - tw / 2 - 2, x));
      ctx.fillStyle = a.id === selectedId ? p.brassBright : p.paperDim;
      ctx.font = font(9.5, a.id === selectedId ? 700 : 500);
      ctx.fillText(label, lx, ly);

      brainNodes.push({ x, y, r: r + 6, id: a.id });
    }

    // project centre on top
    const centrePulse = reduceMotion ? 0 : Math.sin(t / 500) * 2;
    ctx.fillStyle = p.brass;
    ctx.beginPath();
    ctx.arc(cx, cy, 17 + centrePulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = p.ink;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#171106';
    ctx.font = font(10, 700, 'mono');
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('MH', cx, cy + 0.5);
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

  function niceStep(raw) {
    const pow = 10 ** Math.floor(Math.log10(Math.max(raw, 1)));
    const n = raw / pow;
    const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10;
    return step * pow;
  }

  function drawXP(canvas, perf) {
    if (!canvas) return;
    const { ctx, w, h } = prepare(canvas);
    const p = palette();
    ctx.textBaseline = 'alphabetic';

    if (!perf || !perf.agents) {
      ctx.fillStyle = p.muted;
      ctx.font = font(11.5, 400);
      ctx.textAlign = 'left';
      ctx.fillText('XP data unavailable', 6, 20);
      ctx.fillStyle = p.mutedDim;
      ctx.font = font(9.5, 400);
      ctx.fillText('Start the dashboard with server.py to load performance.json.', 6, 36);
      return;
    }

    const rules = perf.rules || {};
    const perLevel = rules.xp_per_level || 100;
    const rows = Object.entries(perf.agents).sort((a, b) => b[1].xp - a[1].xp);
    const maxXP = Math.max(100, ...rows.map(([, v]) => v.xp));
    const step = niceStep(maxXP / 4);
    const axisMax = Math.ceil(maxXP / step) * step;
    const axisH = 18;
    const rowH = (h - axisH - 4) / Math.max(rows.length, 1);
    const labelW = Math.min(100, Math.max(66, w * 0.22));
    const valueW = 62;
    const x0 = labelW + 6;
    const x1 = w - valueW - 6;
    const scaleW = Math.max(20, x1 - x0);
    const xFor = (xp) => x0 + (xp / axisMax) * scaleW;

    // scale grid + labels
    ctx.font = font(8.5, 400, 'mono');
    for (let v = 0; v <= axisMax; v += step) {
      const x = xFor(v);
      ctx.strokeStyle = rgba(p.paper, v === 0 ? 0.09 : 0.045);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x + 0.5, axisH - 4);
      ctx.lineTo(x + 0.5, h - 2);
      ctx.stroke();
      ctx.fillStyle = p.mutedDim;
      ctx.textAlign = v === 0 ? 'left' : v >= axisMax ? 'right' : 'center';
      ctx.fillText(String(v), x, 9);
    }
    ctx.textAlign = 'right';
    ctx.fillStyle = p.mutedDim;
    ctx.fillText('XP', x1, 9);

    const barH = Math.min(10, Math.max(5, rowH * 0.36));
    rows.forEach(([id, v], i) => {
      const y = axisH + 2 + i * rowH;
      const midY = y + rowH * 0.58;
      const color = (window.agentColor && window.agentColor(id)) || p.brass;
      const level = Math.floor(v.xp / perLevel) + 1;

      if (i % 2 === 1) {
        ctx.fillStyle = rgba(p.paper, 0.018);
        roundRect(ctx, 0, y, w, rowH, 3);
        ctx.fill();
      }

      // name + colour key
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(6, midY - 3, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = p.paper;
      ctx.font = font(10.5, 600);
      ctx.textAlign = 'left';
      ctx.fillText(fitText(ctx, nameOf(id), labelW - 16), 13, midY - 1);

      // track
      const by = midY - barH / 2;
      ctx.fillStyle = p.ink3;
      roundRect(ctx, x0, by, scaleW, barH, barH / 2);
      ctx.fill();
      ctx.strokeStyle = rgba(p.paper, 0.06);
      ctx.lineWidth = 1;
      ctx.stroke();

      // value bar
      const bw = Math.max(2, (v.xp / axisMax) * scaleW);
      const grad = ctx.createLinearGradient(x0, 0, x0 + bw, 0);
      grad.addColorStop(0, rgba(color, 0.95));
      grad.addColorStop(1, rgba(color, 0.55));
      ctx.fillStyle = grad;
      roundRect(ctx, x0, by, bw, barH, barH / 2);
      ctx.fill();
      ctx.fillStyle = rgba(p.paper, 0.18);
      roundRect(ctx, x0 + 1, by + 1, Math.max(0, bw - 2), Math.max(1, barH * 0.32), barH / 2);
      ctx.fill();

      // level + XP value
      ctx.textAlign = 'right';
      ctx.fillStyle = p.paperDim;
      ctx.font = font(9.5, 600, 'mono');
      ctx.fillText(`Lv ${level}`, w - 3, midY - 1);
      ctx.fillStyle = p.mutedDim;
      ctx.font = font(8.5, 400, 'mono');
      ctx.fillText(`${v.xp} XP`, w - 3, midY + 9);
    });
  }

  /* ---------- shift timeline ---------- */

  function drawTimeline(canvas, calendar, now) {
    if (!canvas) return;
    const { ctx, w, h } = prepare(canvas);
    const p = palette();
    ctx.textBaseline = 'alphabetic';

    if (!calendar || !calendar.agents) {
      ctx.fillStyle = p.muted;
      ctx.font = font(11.5, 400);
      ctx.textAlign = 'left';
      ctx.fillText('Calendar unavailable', 6, 20);
      ctx.fillStyle = p.mutedDim;
      ctx.font = font(9.5, 400);
      ctx.fillText('Start the dashboard with server.py to load calendar.json.', 6, 36);
      return;
    }

    const order = (id) => {
      const i = AGENT_ORDER.indexOf(id);
      return i === -1 ? 99 : i;
    };
    const ids = Object.keys(calendar.agents).sort((a, b) => order(a) - order(b) || a.localeCompare(b));
    const axisH = 18;
    const labelW = Math.min(72, Math.max(50, w * 0.17));
    const chartW = w - labelW - 6;
    const rowH = Math.min(26, (h - axisH - 2) / Math.max(ids.length, 1));
    const xFor = (min) => labelW + (min / 1440) * chartW;
    const local = now || new Date();
    const weekday = ((local.getDay() + 6) % 7) + 1; // Mon=1 .. Sun=7
    const minutes = local.getHours() * 60 + local.getMinutes();
    const toMin = (hhmm) => {
      const [hh, mm] = String(hhmm).split(':').map(Number);
      return (hh || 0) * 60 + (mm || 0);
    };

    // hour grid: hairline every hour, labelled every 3
    ctx.font = font(8.5, 400, 'mono');
    for (let hour = 0; hour <= 24; hour++) {
      const x = xFor(hour * 60);
      ctx.strokeStyle = rgba(p.paper, hour % 3 === 0 ? 0.07 : 0.025);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x + 0.5, axisH - 3);
      ctx.lineTo(x + 0.5, h - 2);
      ctx.stroke();
      if (hour % 3 === 0) {
        ctx.fillStyle = hour % 6 === 0 ? p.muted : p.mutedDim;
        ctx.textAlign = hour === 0 ? 'left' : hour === 24 ? 'right' : 'center';
        ctx.fillText(String(hour).padStart(2, '0'), x, 10);
      }
    }
    ctx.strokeStyle = rgba(p.paper, 0.1);
    ctx.beginPath();
    ctx.moveTo(labelW, axisH - 2.5);
    ctx.lineTo(w - 6, axisH - 2.5);
    ctx.stroke();

    ids.forEach((id, i) => {
      const sched = calendar.agents[id] || {};
      const y = axisH + i * rowH;
      const midY = y + rowH / 2;
      const works = (sched.workdays || []).includes(weekday);
      const shift = weekday === 6 && sched.saturday_shift ? sched.saturday_shift : sched.shift;
      const colour = (window.agentColor && window.agentColor(id)) || p.brass;

      ctx.fillStyle = works && shift ? p.paperDim : p.mutedDim;
      ctx.font = font(9, works && shift ? 600 : 400);
      ctx.textAlign = 'left';
      ctx.fillText(fitText(ctx, nameOf(id), labelW - 7), 2, midY + 3);

      if (!works || !shift) {
        ctx.strokeStyle = rgba(p.paper, 0.07);
        ctx.setLineDash([2, 4]);
        ctx.beginPath();
        ctx.moveTo(labelW + 2, midY + 0.5);
        ctx.lineTo(w - 8, midY + 0.5);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = p.mutedDim;
        ctx.font = font(8, 400, 'mono');
        ctx.textAlign = 'right';
        ctx.fillText('off', w - 8, midY + 3);
        return;
      }

      const start = toMin(shift[0]);
      const end = toMin(shift[1]);
      const barH = Math.max(4, Math.min(10, rowH * 0.48));
      const by = midY - barH / 2;
      const drawSegment = (from, to) => {
        if (to <= from) return;
        const x = xFor(from);
        const bw = Math.max(2, xFor(to) - x);
        ctx.fillStyle = rgba(colour, 0.35);
        roundRect(ctx, x, by, bw, barH, 2);
        ctx.fill();
        ctx.strokeStyle = rgba(colour, 0.7);
        ctx.lineWidth = 1;
        ctx.stroke();
      };
      if (end > start) drawSegment(start, end);
      else { drawSegment(start, 1440); drawSegment(0, end); } // overnight shift

      // lunch gap, drawn as an ink notch
      const lunch = calendar.week_template && calendar.week_template.lunch;
      if (lunch) {
        const ls = Math.max(toMin(lunch[0]), 0);
        const le = Math.min(toMin(lunch[1]), 1440);
        const from = Math.max(ls, start);
        const to = Math.min(le, start < end ? end : 1440);
        if (to > from) {
          const x = xFor(from);
          const lw = Math.max(1, xFor(to) - x);
          ctx.fillStyle = p.ink;
          ctx.fillRect(x, by, lw, barH);
          ctx.strokeStyle = rgba(p.paper, 0.28);
          ctx.setLineDash([2, 2]);
          ctx.lineWidth = 1;
          ctx.strokeRect(x + 0.5, by + 0.5, Math.max(0, lw - 1), Math.max(0, barH - 1));
          ctx.setLineDash([]);
        }
      }
    });

    // now marker + label pill
    const nx = xFor(minutes);
    ctx.strokeStyle = rgba(p.brass, 0.9);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(nx + 0.5, axisH - 3);
    ctx.lineTo(nx + 0.5, h - 3);
    ctx.stroke();
    ctx.fillStyle = p.brass;
    ctx.beginPath();
    ctx.moveTo(nx - 4, axisH - 3);
    ctx.lineTo(nx + 4, axisH - 3);
    ctx.lineTo(nx, axisH + 2);
    ctx.closePath();
    ctx.fill();

    const label = local.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    ctx.font = font(8.5, 600, 'mono');
    const pillW = ctx.measureText(label).width + 10;
    const pillH = 12;
    const pillX = Math.max(labelW - 2, Math.min(w - pillW - 2, nx - pillW / 2));
    const pillY = 1;
    ctx.fillStyle = p.ink;
    roundRect(ctx, pillX, pillY, pillW, pillH, 3);
    ctx.fill();
    ctx.strokeStyle = rgba(p.brass, 0.7);
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = p.brassBright;
    ctx.textAlign = 'center';
    ctx.fillText(label, pillX + pillW / 2, pillY + 9);

    const dateStr = local.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' });
    setLegend('timeline-legend',
      `<span class="legend-item">${dateStr}</span>`
      + `<span class="legend-item"><i class="swatch" style="background:rgba(233,229,219,.35);border:1px solid rgba(233,229,219,.55)"></i>shift</span>`
      + `<span class="legend-item"><i class="swatch" style="background:${p.ink};border:1px dashed rgba(233,229,219,.4)"></i>lunch</span>`
      + `<span class="legend-item"><i class="swatch" style="background:${p.brass}"></i>now</span>`
      + `<span class="legend-note">hours, 00 to 24</span>`);
  }

  return { drawPulse, drawBrain, hitBrain, drawXP, drawTimeline, reduceMotion, AGENT_ORDER };
})();
