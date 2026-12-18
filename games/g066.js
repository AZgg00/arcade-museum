// g066: 地铁信号调度员 (Subway Dispatch Control)
// Style: 现代地铁线路图 (Modern Transit Map) | Palette: ['#f8fafc', '#e11d48', '#2563eb']

const LINES = [
  { id: 0, code: '1', name: '1号线', color: '#e11d48', light: '#ffe4e6' },
  { id: 1, code: '2', name: '2号线', color: '#2563eb', light: '#dbeafe' },
  { id: 2, code: '3', name: '3号线', color: '#059669', light: '#d1fae5' },
  { id: 3, code: '4', name: '4号线', color: '#d97706', light: '#fef3c7' },
];

// Curated 3-stage metro dispatch networks.
// Each map defines nodes (normalized 0..1 coords), directed edges with optional waypoints & signal point,
// spawners (node ids), switches (node id -> outgoing edge ids), and terminals (node id -> lineId).
const MAPS = [
  {
    name: '早高峰 · 城南汇流',
    quota: 10,
    spawnInterval: 4.3,
    trainSpeed: 0.105,
    lines: [0, 1, 2],
    nodes: {
      inA: { x: 0.08, y: 0.28, kind: 'entry', label: 'A入' },
      inB: { x: 0.08, y: 0.72, kind: 'entry', label: 'B入' },
      m1:  { x: 0.36, y: 0.48, kind: 'merge', label: '汇流口' },
      sw1: { x: 0.54, y: 0.48, kind: 'switch', label: 'D1' },
      sw2: { x: 0.70, y: 0.64, kind: 'switch', label: 'D2' },
      t0:  { x: 0.90, y: 0.22, kind: 'term', lineId: 0, label: '红山站' },
      t1:  { x: 0.90, y: 0.54, kind: 'term', lineId: 1, label: '蓝湾站' },
      t2:  { x: 0.90, y: 0.80, kind: 'term', lineId: 2, label: '翠湖站' },
    },
    edges: [
      { id: 'eA', from: 'inA', to: 'm1', pts: [[0.24, 0.28]], signal: { t: 0.58, label: 'S1' } },
      { id: 'eB', from: 'inB', to: 'm1', pts: [[0.24, 0.72]], signal: { t: 0.58, label: 'S2' } },
      { id: 'eM', from: 'm1',  to: 'sw1', pts: [] },
      { id: 'e0', from: 'sw1', to: 't0', pts: [[0.66, 0.22]], lineHint: 0 },
      { id: 'eD', from: 'sw1', to: 'sw2', pts: [] },
      { id: 'e1', from: 'sw2', to: 't1', pts: [[0.78, 0.54]], lineHint: 1 },
      { id: 'e2', from: 'sw2', to: 't2', pts: [[0.78, 0.80]], lineHint: 2 },
    ],
    switches: [
      { node: 'sw1', outs: ['e0', 'eD'], idx: 0 },
      { node: 'sw2', outs: ['e1', 'e2'], idx: 0 },
    ],
    entries: ['inA', 'inB'],
  },
  {
    name: '午间枢纽 · 交叉钻石道岔',
    quota: 14,
    spawnInterval: 3.7,
    trainSpeed: 0.112,
    lines: [0, 1, 2, 3],
    nodes: {
      inA: { x: 0.07, y: 0.26, kind: 'entry', label: '北口' },
      inB: { x: 0.07, y: 0.74, kind: 'entry', label: '南口' },
      sw1: { x: 0.22, y: 0.26, kind: 'switch', label: 'D1' },
      sw2: { x: 0.22, y: 0.74, kind: 'switch', label: 'D2' },
      m1:  { x: 0.54, y: 0.26, kind: 'merge', label: '北汇' },
      m2:  { x: 0.54, y: 0.74, kind: 'merge', label: '南汇' },
      sw3: { x: 0.69, y: 0.26, kind: 'switch', label: 'D3' },
      sw4: { x: 0.69, y: 0.74, kind: 'switch', label: 'D4' },
      t0:  { x: 0.91, y: 0.16, kind: 'term', lineId: 0, label: '红门站' },
      t1:  { x: 0.91, y: 0.38, kind: 'term', lineId: 1, label: '蓝桥站' },
      t2:  { x: 0.91, y: 0.62, kind: 'term', lineId: 2, label: '绿岛站' },
      t3:  { x: 0.91, y: 0.84, kind: 'term', lineId: 3, label: '金贸站' },
    },
    edges: [
      { id: 'a0', from: 'inA', to: 'sw1', pts: [] },
      { id: 'b0', from: 'inB', to: 'sw2', pts: [] },
      { id: 'u1', from: 'sw1', to: 'm1', pts: [[0.38, 0.20]], signal: { t: 0.55, label: 'S1' } },
      { id: 'x1', from: 'sw1', to: 'm2', pts: [], signal: { t: 0.28, label: 'S2' } },
      { id: 'x2', from: 'sw2', to: 'm1', pts: [], signal: { t: 0.28, label: 'S3' } },
      { id: 'd1', from: 'sw2', to: 'm2', pts: [[0.38, 0.80]], signal: { t: 0.55, label: 'S4' } },
      { id: 'm1o', from: 'm1', to: 'sw3', pts: [] },
      { id: 'm2o', from: 'm2', to: 'sw4', pts: [] },
      { id: 't0e', from: 'sw3', to: 't0', pts: [[0.78, 0.16]], lineHint: 0 },
      { id: 't1e', from: 'sw3', to: 't1', pts: [[0.78, 0.38]], lineHint: 1 },
      { id: 't2e', from: 'sw4', to: 't2', pts: [[0.78, 0.62]], lineHint: 2 },
      { id: 't3e', from: 'sw4', to: 't3', pts: [[0.78, 0.84]], lineHint: 3 },
    ],
    switches: [
      { node: 'sw1', outs: ['u1', 'x1'], idx: 0 },
      { node: 'sw2', outs: ['d1', 'x2'], idx: 0 },
      { node: 'sw3', outs: ['t0e', 't1e'], idx: 0 },
      { node: 'sw4', outs: ['t2e', 't3e'], idx: 0 },
    ],
    entries: ['inA', 'inB'],
  },
  {
    name: '晚高峰 · 三线超级总控',
    quota: 18,
    spawnInterval: 3.15,
    trainSpeed: 0.118,
    lines: [0, 1, 2, 3],
    nodes: {
      inA: { x: 0.07, y: 0.20, kind: 'entry', label: 'A入' },
      inB: { x: 0.07, y: 0.50, kind: 'entry', label: 'B入' },
      inC: { x: 0.07, y: 0.80, kind: 'entry', label: 'C入' },
      sw0: { x: 0.21, y: 0.50, kind: 'switch', label: 'D1' },
      m1:  { x: 0.35, y: 0.28, kind: 'merge', label: '北汇' },
      m2:  { x: 0.35, y: 0.72, kind: 'merge', label: '南汇' },
      sw1: { x: 0.50, y: 0.28, kind: 'switch', label: 'D2' },
      sw2: { x: 0.50, y: 0.72, kind: 'switch', label: 'D3' },
      m3:  { x: 0.64, y: 0.28, kind: 'merge', label: '东上' },
      m4:  { x: 0.64, y: 0.72, kind: 'merge', label: '东下' },
      sw3: { x: 0.74, y: 0.28, kind: 'switch', label: 'D4' },
      sw4: { x: 0.74, y: 0.72, kind: 'switch', label: 'D5' },
      t0:  { x: 0.92, y: 0.15, kind: 'term', lineId: 0, label: '红星站' },
      t1:  { x: 0.92, y: 0.38, kind: 'term', lineId: 1, label: '蓝港站' },
      t2:  { x: 0.92, y: 0.62, kind: 'term', lineId: 2, label: '绿谷站' },
      t3:  { x: 0.92, y: 0.85, kind: 'term', lineId: 3, label: '金顶站' },
    },
    edges: [
      { id: 'ea',  from: 'inA', to: 'm1', pts: [[0.22, 0.20]], signal: { t: 0.56, label: 'S1' } },
      { id: 'eb',  from: 'inB', to: 'sw0', pts: [] },
      { id: 'ebu', from: 'sw0', to: 'm1', pts: [], signal: { t: 0.42, label: 'S2' } },
      { id: 'ebd', from: 'sw0', to: 'm2', pts: [], signal: { t: 0.42, label: 'S3' } },
      { id: 'ec',  from: 'inC', to: 'm2', pts: [[0.22, 0.80]], signal: { t: 0.56, label: 'S4' } },
      { id: 'em1', from: 'm1',  to: 'sw1', pts: [] },
      { id: 'em2', from: 'm2',  to: 'sw2', pts: [] },
      { id: 'eu',  from: 'sw1', to: 'm3', pts: [] },
      { id: 'ex1', from: 'sw1', to: 'm4', pts: [], signal: { t: 0.30, label: 'S5' } },
      { id: 'ex2', from: 'sw2', to: 'm3', pts: [], signal: { t: 0.30, label: 'S6' } },
      { id: 'ed',  from: 'sw2', to: 'm4', pts: [] },
      { id: 'em3', from: 'm3',  to: 'sw3', pts: [] },
      { id: 'em4', from: 'm4',  to: 'sw4', pts: [] },
      { id: 'et0', from: 'sw3', to: 't0', pts: [[0.82, 0.15]], lineHint: 0 },
      { id: 'et1', from: 'sw3', to: 't1', pts: [[0.82, 0.38]], lineHint: 1 },
      { id: 'et2', from: 'sw4', to: 't2', pts: [[0.82, 0.62]], lineHint: 2 },
      { id: 'et3', from: 'sw4', to: 't3', pts: [[0.82, 0.85]], lineHint: 3 },
    ],
    switches: [
      { node: 'sw0', outs: ['ebu', 'ebd'], idx: 0 },
      { node: 'sw1', outs: ['eu', 'ex1'], idx: 0 },
      { node: 'sw2', outs: ['ed', 'ex2'], idx: 0 },
      { node: 'sw3', outs: ['et0', 'et1'], idx: 0 },
      { node: 'sw4', outs: ['et2', 'et3'], idx: 0 },
    ],
    entries: ['inA', 'inB', 'inC'],
  },
];

function buildPolyline(pts) {
  const segs = [];
  let total = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const dx = pts[i + 1][0] - pts[i][0];
    const dy = pts[i + 1][1] - pts[i][1];
    const len = Math.hypot(dx, dy) || 0.0001;
    segs.push({ x0: pts[i][0], y0: pts[i][1], x1: pts[i + 1][0], y1: pts[i + 1][1], len, start: total, ang: Math.atan2(dy, dx) });
    total += len;
  }
  return { segs, total };
}

function samplePoly(poly, distVal) {
  const d = Math.max(0, Math.min(poly.total, distVal));
  for (let i = 0; i < poly.segs.length; i++) {
    const s = poly.segs[i];
    if (d <= s.start + s.len || i === poly.segs.length - 1) {
      const t = Math.max(0, Math.min(1, (d - s.start) / s.len));
      return { x: s.x0 + (s.x1 - s.x0) * t, y: s.y0 + (s.y1 - s.y0) * t, ang: s.ang };
    }
  }
  return { x: 0, y: 0, ang: 0 };
}

export default {
  id: 'g066',
  mount(container, ctx) {
    container.innerHTML = '';
    container.style.position = 'relative';
    container.style.overflow = 'hidden';
    container.style.background = '#f8fafc';

    const view = ctx.utils.createHiDPICanvas(container);
    const { canvas, ctx: g } = view;
    let W = view.w, H = view.h;

    let stageIdx = 0;
    let endless = false;
    let score = 0;
    let combo = 0;
    let lives = 3;
    let delivered = 0;
    let speedMult = 1;
    let paused = false;
    let state = 'playing'; // 'playing' | 'stageclear' | 'won' | 'gameover'
    let shake = 0;
    let elapsed = 0;
    let nextTrainId = 1;

    let mapData = null;
    let edgesById = {};
    let switchByNode = {};
    let signals = [];
    let trains = [];
    let upcoming = []; // { entry, lineId, timer, maxTimer }
    let particles = [];
    let toasts = [];
    let spawnTimer = 1.1;
    let hoverTarget = null;

    // Layout rect in canvas coordinates for normalized 0..1 map
    function getBoardRect() {
      const topBar = 54;
      const botBar = 48;
      const padX = Math.max(22, W * 0.04);
      const availW = Math.max(260, W - padX * 2);
      const availH = Math.max(180, H - topBar - botBar - 16);
      const targetAspect = 1.65;
      let bw = availW, bh = availH;
      if (bw / bh > targetAspect) bw = bh * targetAspect;
      else bh = bw / targetAspect;
      return {
        x: (W - bw) / 2,
        y: topBar + (availH - bh) / 2 + 6,
        w: bw,
        h: bh,
      };
    }

    function toScreen(nx, ny, rect) {
      return { x: rect.x + nx * rect.w, y: rect.y + ny * rect.h };
    }

    function loadStage(idx, keepStats = false) {
      stageIdx = idx % MAPS.length;
      const def = MAPS[stageIdx];
      mapData = def;
      edgesById = {};
      switchByNode = {};
      signals = [];
      trains = [];
      upcoming = [];
      particles = [];

      for (const e of def.edges) {
        const nFrom = def.nodes[e.from];
        const nTo = def.nodes[e.to];
        const pts = [[nFrom.x, nFrom.y], ...e.pts, [nTo.x, nTo.y]];
        const poly = buildPolyline(pts);
        const edgeObj = { ...e, pts, poly, signalObj: null };
        if (e.signal) {
          const stopDist = poly.total * e.signal.t;
          const pos = samplePoly(poly, stopDist);
          const sig = {
            id: e.signal.label,
            edgeId: e.id,
            stopDist,
            nx: pos.x,
            ny: pos.y,
            ang: pos.ang,
            green: true,
          };
          edgeObj.signalObj = sig;
          signals.push(sig);
        }
        edgesById[e.id] = edgeObj;
      }

      for (const sw of def.switches) {
        switchByNode[sw.node] = { ...sw, anim: sw.idx };
      }

      delivered = 0;
      spawnTimer = 0.8;
      if (!keepStats) {
        score = 0;
        combo = 0;
        lives = 3;
        endless = false;
      }
      state = 'playing';
      paused = false;
      queueIncoming(1.4);
      updateHud();
    }

    function updateHud() {
      const quotaText = endless ? `无尽已达 ${delivered}` : `班次 ${delivered}/${mapData.quota}`;
      ctx.setHudInfo(`${mapData.name} · ${quotaText} · 安全 ${'♥'.repeat(Math.max(0, lives))}${'♡'.repeat(Math.max(0, 3 - lives))} · 连击 x${Math.max(1, combo)}`);
    }

    function addToast(text, nx, ny, color = '#0f172a') {
      toasts.push({ text, nx, ny, color, life: 1.35, maxLife: 1.35 });
    }

    function spawnBurst(nx, ny, color, count = 14) {
      for (let i = 0; i < count; i++) {
        const a = (Math.PI * 2 * i) / count + Math.random() * 0.4;
        const sp = 0.04 + Math.random() * 0.09;
        particles.push({ nx, ny, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, color, life: 0.55 + Math.random() * 0.25, maxLife: 0.8, r: 2.5 + Math.random() * 3 });
      }
    }

    function queueIncoming(delay = 2.1) {
      const def = mapData;
      // Pick entry with fewest queued/nearby trains
      const candidates = def.entries.filter(en => !upcoming.some(u => u.entry === en));
      if (!candidates.length) return;
      const entry = candidates[Math.floor(Math.random() * candidates.length)];
      const lineId = def.lines[Math.floor(Math.random() * def.lines.length)];
      upcoming.push({ entry, lineId, timer: delay, maxTimer: delay });
    }

    function spawnTrain(entryNodeId, lineId) {
      const outEdge = Object.values(edgesById).find(e => e.from === entryNodeId);
      if (!outEdge) return;
      // Avoid immediate spawn overlap if entry is blocked
      const blocked = trains.some(tr => tr.edgeId === outEdge.id && tr.dist < 0.13);
      if (blocked) {
        upcoming.push({ entry: entryNodeId, lineId, timer: 1.2, maxTimer: 1.2 });
        return;
      }
      const baseSpeed = mapData.trainSpeed * (endless ? 1 + Math.min(0.45, delivered * 0.015) : 1);
      trains.push({
        id: nextTrainId++,
        lineId,
        edgeId: outEdge.id,
        dist: 0,
        speed: baseSpeed,
        curSpeed: baseSpeed,
        trail: [], // history of {nx, ny, ang} for trailing coaches
        stopped: false,
        waitTime: 0,
        dead: false,
      });
      ctx.audio.playTone(520 + lineId * 75, 0.07, 'sine', 0.14, 660 + lineId * 75);
    }

    function getOutgoingEdge(nodeId) {
      if (switchByNode[nodeId]) {
        const sw = switchByNode[nodeId];
        return edgesById[sw.outs[sw.idx]];
      }
      return Object.values(edgesById).find(e => e.from === nodeId) || null;
    }

    function toggleSwitch(nodeId) {
      const sw = switchByNode[nodeId];
      if (!sw) return;
      sw.idx = (sw.idx + 1) % sw.outs.length;
      ctx.audio.sfx('click', 'wood');
    }

    function toggleSignal(sig) {
      sig.green = !sig.green;
      ctx.audio.playTone(sig.green ? 780 : 340, 0.065, 'triangle', 0.22, sig.green ? 980 : 260);
    }

    function handleFail(msg, nx, ny) {
      lives -= 1;
      combo = 0;
      shake = 0.38;
      spawnBurst(nx, ny, '#e11d48', 22);
      addToast(msg, nx, ny - 0.04, '#e11d48');
      ctx.audio.sfx('explosion');
      updateHud();
      if (lives <= 0) {
        state = 'gameover';
        ctx.reportScore(score);
        ctx.reportState('gameover');
        ctx.audio.sfx('lose');
      }
    }

    function update(dt) {
      elapsed += dt;
      shake = Math.max(0, shake - dt);

      for (const sw of Object.values(switchByNode)) {
        sw.anim += (sw.idx - sw.anim) * Math.min(1, dt * 16);
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.nx += p.vx * dt;
        p.ny += p.vy * dt;
        p.vx *= 0.94;
        p.vy *= 0.94;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }

      for (let i = toasts.length - 1; i >= 0; i--) {
        toasts[i].life -= dt;
        toasts[i].ny -= dt * 0.035;
        if (toasts[i].life <= 0) toasts.splice(i, 1);
      }

      if (state !== 'playing' || paused) return;

      const simDt = dt * speedMult;

      // Spawn scheduler
      const activeCount = trains.length + upcoming.length;
      const maxActive = endless ? 7 : 4 + stageIdx;
      const interval = Math.max(1.85, mapData.spawnInterval - (endless ? delivered * 0.045 : delivered * 0.05));
      spawnTimer -= simDt;
      if (spawnTimer <= 0 && activeCount < maxActive) {
        queueIncoming(2.0);
        spawnTimer = interval;
      }

      // Upcoming countdowns
      for (let i = upcoming.length - 1; i >= 0; i--) {
        upcoming[i].timer -= simDt;
        if (upcoming[i].timer <= 0) {
          const u = upcoming.splice(i, 1)[0];
          spawnTrain(u.entry, u.lineId);
        }
      }

      // Advance trains
      for (const tr of trains) {
        if (tr.dead) continue;
        const edge = edgesById[tr.edgeId];
        let wantStop = false;

        // Check red signal on current edge
        const sig = edge.signalObj;
        if (sig && !sig.green) {
          const gap = sig.stopDist - tr.dist;
          if (gap > -0.008 && gap < 0.045) {
            wantStop = true;
          }
        }

        const targetSp = wantStop ? 0 : tr.speed;
        tr.curSpeed += (targetSp - tr.curSpeed) * Math.min(1, simDt * 12);
        if (wantStop && tr.curSpeed < 0.008) tr.curSpeed = 0;
        tr.stopped = tr.curSpeed < 0.005;
        if (tr.stopped) tr.waitTime += simDt;
        else tr.waitTime = Math.max(0, tr.waitTime - simDt * 2);

        const step = tr.curSpeed * simDt;
        tr.dist += step;

        // Edge transition
        if (tr.dist >= edge.poly.total) {
          const overflow = tr.dist - edge.poly.total;
          const node = mapData.nodes[edge.to];
          if (node.kind === 'term') {
            tr.dead = true;
            if (node.lineId === tr.lineId) {
              combo += 1;
              const pts = 100 + Math.min(200, (combo - 1) * 25) + (tr.waitTime < 1 ? 20 : 0);
              score += pts;
              delivered += 1;
              ctx.reportScore(score);
              ctx.audio.sfx('score');
              spawnBurst(node.x, node.y, LINES[tr.lineId].color, 16);
              addToast(`+${pts} 准点进站`, node.x - 0.05, node.y - 0.03, LINES[tr.lineId].color);
              updateHud();

              if (!endless && delivered >= mapData.quota) {
                if (stageIdx < MAPS.length - 1) {
                  state = 'stageclear';
                  ctx.audio.sfx('win');
                } else {
                  state = 'won';
                  score += lives * 300;
                  ctx.reportScore(score);
                  ctx.reportState('won');
                  ctx.audio.sfx('win');
                }
              }
            } else {
              handleFail('误入终点站!', node.x - 0.05, node.y);
            }
            continue;
          } else {
            const nextEdge = getOutgoingEdge(edge.to);
            if (!nextEdge) {
              tr.dead = true;
              continue;
            }
            tr.edgeId = nextEdge.id;
            tr.dist = overflow;
          }
        }

        const curEdge = edgesById[tr.edgeId];
        const pos = samplePoly(curEdge.poly, tr.dist);
        tr.nx = pos.x;
        tr.ny = pos.y;
        tr.ang = pos.ang;

        if (step > 0.0005 || tr.trail.length === 0) {
          tr.trail.unshift({ nx: pos.x, ny: pos.y, ang: pos.ang });
          if (tr.trail.length > 48) tr.trail.pop();
        }
      }

      // Collision detection between active trains
      const alive = trains.filter(t => !t.dead);
      for (let i = 0; i < alive.length; i++) {
        for (let j = i + 1; j < alive.length; j++) {
          const a = alive[i], b = alive[j];
          const d = Math.hypot(a.nx - b.nx, a.ny - b.ny);
          if (d < 0.036) {
            a.dead = true;
            b.dead = true;
            handleFail('列车相撞事故!', (a.nx + b.nx) / 2, (a.ny + b.ny) / 2);
          }
        }
      }

      trains = trains.filter(t => !t.dead);
    }

    function drawRoundRect(x, y, w, h, r) {
      g.beginPath();
      g.roundRect(x, y, w, h, r);
    }

    function drawMapBackdrop(rect) {
      // Crisp transit map paper surface
      g.fillStyle = '#f8fafc';
      g.fillRect(0, 0, W, H);

      // Subtle architectural schematic grid
      g.strokeStyle = 'rgba(148, 163, 184, 0.16)';
      g.lineWidth = 1;
      const step = 32;
      g.beginPath();
      for (let x = 0; x < W; x += step) { g.moveTo(x, 0); g.lineTo(x, H); }
      for (let y = 0; y < H; y += step) { g.moveTo(0, y); g.lineTo(W, y); }
      g.stroke();

      // Stylized Vignelli river ribbon running diagonally across city map
      g.save();
      g.strokeStyle = '#e0f2fe';
      g.lineWidth = Math.max(24, rect.h * 0.09);
      g.lineCap = 'round';
      g.lineJoin = 'round';
      g.beginPath();
      g.moveTo(rect.x + rect.w * 0.32, rect.y - 24);
      g.lineTo(rect.x + rect.w * 0.42, rect.y + rect.h * 0.36);
      g.lineTo(rect.x + rect.w * 0.37, rect.y + rect.h * 0.68);
      g.lineTo(rect.x + rect.w * 0.48, rect.y + rect.h + 24);
      g.stroke();
      g.restore();

      // Fare zone rings (subtle schematic circles)
      g.save();
      g.strokeStyle = 'rgba(148, 163, 184, 0.22)';
      g.setLineDash([6, 6]);
      g.lineWidth = 1.2;
      g.beginPath();
      g.arc(rect.x + rect.w * 0.5, rect.y + rect.h * 0.5, rect.h * 0.44, 0, Math.PI * 2);
      g.stroke();
      g.restore();
    }

    function drawTracks(rect) {
      const trackW = Math.max(7, Math.min(11, rect.w * 0.013));

      // Inactive edges first, then active edges on top
      const inactiveOutSet = new Set();
      for (const sw of Object.values(switchByNode)) {
        sw.outs.forEach((eid, idx) => {
          if (idx !== sw.idx) inactiveOutSet.add(eid);
        });
      }

      const drawEdge = (e, isDim) => {
        const pts = e.pts.map(([nx, ny]) => toScreen(nx, ny, rect));
        g.save();
        g.lineCap = 'round';
        g.lineJoin = 'round';

        // Outer track casing
        g.strokeStyle = isDim ? '#cbd5e1' : '#334155';
        g.lineWidth = trackW + 3;
        g.beginPath();
        pts.forEach((p, i) => (i === 0 ? g.moveTo(p.x, p.y) : g.lineTo(p.x, p.y)));
        g.stroke();

        // Inner rail color (colored near terminal branches, crisp slate on trunk)
        const innerColor = isDim
          ? '#e2e8f0'
          : e.lineHint != null
            ? LINES[e.lineHint].color
            : '#64748b';
        g.strokeStyle = innerColor;
        g.lineWidth = trackW - 2;
        g.beginPath();
        pts.forEach((p, i) => (i === 0 ? g.moveTo(p.x, p.y) : g.lineTo(p.x, p.y)));
        g.stroke();

        // Center tie dashes on active trunk
        if (!isDim) {
          g.strokeStyle = 'rgba(255,255,255,0.45)';
          g.lineWidth = 1.6;
          g.setLineDash([5, 9]);
          g.beginPath();
          pts.forEach((p, i) => (i === 0 ? g.moveTo(p.x, p.y) : g.lineTo(p.x, p.y)));
          g.stroke();
        }
        g.restore();
      };

      for (const e of Object.values(edgesById)) {
        if (inactiveOutSet.has(e.id)) drawEdge(e, true);
      }
      for (const e of Object.values(edgesById)) {
        if (!inactiveOutSet.has(e.id)) drawEdge(e, false);
      }
    }

    function drawNodesAndControls(rect) {
      // Draw switches, entries, merges, terminals
      for (const [id, n] of Object.entries(mapData.nodes)) {
        const p = toScreen(n.x, n.y, rect);

        if (n.kind === 'entry') {
          g.save();
          g.fillStyle = '#0f172a';
          drawRoundRect(p.x - 18, p.y - 13, 36, 26, 6);
          g.fill();
          g.fillStyle = '#f8fafc';
          g.font = '700 11px system-ui, sans-serif';
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          g.fillText(n.label, p.x, p.y + 0.5);
          g.restore();
        } else if (n.kind === 'merge') {
          g.save();
          g.fillStyle = '#f8fafc';
          g.strokeStyle = '#334155';
          g.lineWidth = 3;
          g.beginPath();
          g.arc(p.x, p.y, 8, 0, Math.PI * 2);
          g.fill();
          g.stroke();
          g.restore();
        } else if (n.kind === 'switch') {
          const sw = switchByNode[id];
          const activeEdge = edgesById[sw.outs[sw.idx]];
          const dirSample = samplePoly(activeEdge.poly, Math.min(0.05, activeEdge.poly.total * 0.5));
          const isHover = hoverTarget && hoverTarget.type === 'switch' && hoverTarget.id === id;

          g.save();
          // Outer interactive ring
          g.fillStyle = isHover ? '#eff6ff' : '#ffffff';
          g.strokeStyle = isHover ? '#2563eb' : '#0f172a';
          g.lineWidth = isHover ? 3.5 : 2.8;
          g.beginPath();
          g.arc(p.x, p.y, 17, 0, Math.PI * 2);
          g.fill();
          g.stroke();

          // Directional blade arrow showing active track branch
          const ang = Math.atan2((dirSample.y - n.y) * rect.h, (dirSample.x - n.x) * rect.w);
          g.translate(p.x, p.y);
          g.rotate(ang);
          g.fillStyle = '#2563eb';
          g.beginPath();
          g.moveTo(10, 0);
          g.lineTo(-5, -6.5);
          g.lineTo(-2, 0);
          g.lineTo(-5, 6.5);
          g.closePath();
          g.fill();
          g.restore();

          // Label below switch
          g.fillStyle = '#475569';
          g.font = '700 10px system-ui, sans-serif';
          g.textAlign = 'center';
          g.fillText(n.label, p.x, p.y + 27);
        } else if (n.kind === 'term') {
          const line = LINES[n.lineId];
          g.save();
          // Station badge
          g.fillStyle = line.color;
          g.beginPath();
          g.arc(p.x, p.y, 16, 0, Math.PI * 2);
          g.fill();
          g.strokeStyle = '#ffffff';
          g.lineWidth = 3.5;
          g.stroke();
          g.strokeStyle = '#0f172a';
          g.lineWidth = 1.5;
          g.beginPath();
          g.arc(p.x, p.y, 18, 0, Math.PI * 2);
          g.stroke();

          g.fillStyle = '#ffffff';
          g.font = '800 13px system-ui, sans-serif';
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          g.fillText(line.code, p.x, p.y + 0.5);

          // Station name pill
          g.fillStyle = '#0f172a';
          g.font = '700 11px system-ui, sans-serif';
          g.textAlign = 'right';
          g.fillText(n.label, p.x + 20, p.y + 28);
          g.restore();
        }
      }

      // Draw signals (red/green interactive beacons offset slightly beside stop bar)
      for (const sig of signals) {
        const sp = toScreen(sig.nx, sig.ny, rect);
        const perpX = -Math.sin(sig.ang);
        const perpY = Math.cos(sig.ang);
        const bx = sp.x + perpX * 20;
        const by = sp.y + perpY * 20;
        sig.bx = bx;
        sig.by = by;

        const isHover = hoverTarget && hoverTarget.type === 'signal' && hoverTarget.id === sig.id;

        // Stop bar across track when red
        g.save();
        g.translate(sp.x, sp.y);
        g.rotate(sig.ang);
        g.fillStyle = sig.green ? 'rgba(16,185,129,0.5)' : '#e11d48';
        g.fillRect(-2.5, -10, 5, 20);
        g.restore();

        // Stem line
        g.strokeStyle = '#334155';
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(sp.x, sp.y);
        g.lineTo(bx, by);
        g.stroke();

        // Signal housing
        g.save();
        g.fillStyle = '#0f172a';
        g.strokeStyle = isHover ? '#2563eb' : '#f8fafc';
        g.lineWidth = isHover ? 2.5 : 1.5;
        g.beginPath();
        g.arc(bx, by, 13, 0, Math.PI * 2);
        g.fill();
        g.stroke();

        // Lamp glow
        const lampColor = sig.green ? '#10b981' : '#e11d48';
        g.fillStyle = lampColor;
        g.beginPath();
        g.arc(bx, by, 7.5, 0, Math.PI * 2);
        g.fill();

        if (!sig.green) {
          g.strokeStyle = 'rgba(225, 29, 72, 0.35)';
          g.lineWidth = 3;
          g.beginPath();
          g.arc(bx, by, 15 + Math.sin(elapsed * 8) * 2, 0, Math.PI * 2);
          g.stroke();
        }
        g.restore();
      }
    }

    function drawUpcomingAndTrains(rect) {
      // Incoming train warning pills at entry portals
      for (const u of upcoming) {
        const n = mapData.nodes[u.entry];
        const p = toScreen(n.x, n.y, rect);
        const line = LINES[u.lineId];
        const pulse = 0.7 + 0.3 * Math.sin(elapsed * 12);
        g.save();
        g.globalAlpha = pulse;
        g.fillStyle = line.color;
        drawRoundRect(p.x - 19, p.y - 36, 38, 19, 9);
        g.fill();
        g.fillStyle = '#ffffff';
        g.font = '800 11px system-ui, sans-serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(`${line.code} 来车`, p.x, p.y - 26);
        g.restore();
      }

      // Draw articulated 3-car metro trains
      for (const tr of trains) {
        const line = LINES[tr.lineId];
        // Pick coach samples along trail at fixed spacing
        const coaches = [{ nx: tr.nx, ny: tr.ny, ang: tr.ang }];
        let acc = 0;
        let last = { nx: tr.nx, ny: tr.ny };
        for (const pt of tr.trail) {
          acc += Math.hypot(pt.nx - last.nx, pt.ny - last.ny);
          last = pt;
          if (coaches.length === 1 && acc >= 0.022) coaches.push(pt);
          else if (coaches.length === 2 && acc >= 0.044) { coaches.push(pt); break; }
        }

        // Draw back-to-front so lead coach sits cleanly on top
        for (let c = coaches.length - 1; c >= 0; c--) {
          const cp = coaches[c];
          const sp = toScreen(cp.nx, cp.ny, rect);
          g.save();
          g.translate(sp.x, sp.y);
          // Adjust angle for aspect ratio
          const edge = edgesById[tr.edgeId];
          const screenAng = Math.atan2(Math.sin(cp.ang) * rect.h, Math.cos(cp.ang) * rect.w);
          g.rotate(screenAng);

          // Drop shadow
          g.fillStyle = 'rgba(15, 23, 42, 0.22)';
          drawRoundRect(-11, -5.5, 22, 14, 4);
          g.fill();

          // Coach body
          g.fillStyle = c === 0 ? line.color : '#ffffff';
          g.strokeStyle = line.color;
          g.lineWidth = 2;
          drawRoundRect(-11, -7, 22, 14, c === 0 ? 6 : 4);
          g.fill();
          g.stroke();

          if (c === 0) {
            // Headlights
            g.fillStyle = tr.stopped ? '#fda4af' : '#fef08a';
            g.fillRect(8, -4.5, 2.5, 3);
            g.fillRect(8, 1.5, 2.5, 3);
            // Line number badge
            g.rotate(-screenAng);
            g.fillStyle = '#ffffff';
            g.font = '800 10px system-ui, sans-serif';
            g.textAlign = 'center';
            g.textBaseline = 'middle';
            g.fillText(line.code, 0, 0.5);
          } else {
            // Windows
            g.fillStyle = '#cbd5e1';
            g.fillRect(-6, -3.5, 5, 7);
            g.fillRect(1, -3.5, 5, 7);
          }
          g.restore();
        }

        // Stopped indicator badge
        if (tr.stopped) {
          const sp = toScreen(tr.nx, tr.ny, rect);
          g.fillStyle = '#e11d48';
          g.font = '700 10px system-ui, sans-serif';
          g.textAlign = 'center';
          g.fillText('停', sp.x, sp.y - 14);
        }
      }
    }

    // UI button rects for top & bottom schematic chrome
    let uiButtons = [];

    function drawChrome(rect) {
      uiButtons = [];
      // Top transit header bar
      g.fillStyle = '#0f172a';
      g.fillRect(0, 0, W, 48);

      // Red & Blue metro accent stripe
      g.fillStyle = '#e11d48';
      g.fillRect(0, 45, W * 0.5, 3);
      g.fillStyle = '#2563eb';
      g.fillRect(W * 0.5, 45, W * 0.5, 3);

      // Left title badge
      g.fillStyle = '#ffffff';
      g.font = '800 14px system-ui, sans-serif';
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      g.fillText(`M  ${mapData.name}`, 16, 23);

      // Progress pill
      const progTxt = endless ? `无尽 · ${delivered} 列` : `进站 ${delivered} / ${mapData.quota}`;
      g.fillStyle = '#1e293b';
      drawRoundRect(W / 2 - 78, 10, 156, 26, 13);
      g.fill();
      g.fillStyle = '#f8fafc';
      g.font = '700 12px system-ui, sans-serif';
      g.textAlign = 'center';
      g.fillText(`${progTxt} · ${score}分`, W / 2, 23);

      // Right controls: Speed & Pause
      const btnSpeed = { id: 'speed', x: W - 150, y: 10, w: 62, h: 26, label: speedMult > 1 ? '1.5×快' : '1.0×速' };
      const btnPause = { id: 'pause', x: W - 80, y: 10, w: 66, h: 26, label: paused ? '继续' : '暂停' };
      [btnSpeed, btnPause].forEach(b => {
        uiButtons.push(b);
        g.fillStyle = (b.id === 'speed' && speedMult > 1) || (b.id === 'pause' && paused) ? '#2563eb' : '#334155';
        drawRoundRect(b.x, b.y, b.w, b.h, 6);
        g.fill();
        g.fillStyle = '#ffffff';
        g.font = '700 11px system-ui, sans-serif';
        g.textAlign = 'center';
        g.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 0.5);
      });

      // Bottom legend bar
      const by = H - 40;
      g.fillStyle = 'rgba(248, 250, 252, 0.94)';
      g.fillRect(0, by, W, 40);
      g.strokeStyle = '#e2e8f0';
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(0, by);
      g.lineTo(W, by);
      g.stroke();

      // Line legend pills
      let lx = 16;
      for (const lid of mapData.lines) {
        const l = LINES[lid];
        g.fillStyle = l.color;
        drawRoundRect(lx, by + 10, 56, 20, 10);
        g.fill();
        g.fillStyle = '#ffffff';
        g.font = '700 11px system-ui, sans-serif';
        g.textAlign = 'center';
        g.fillText(l.name, lx + 28, by + 20.5);
        lx += 64;
      }

      // Tip on bottom right
      g.fillStyle = '#475569';
      g.font = '600 11px system-ui, sans-serif';
      g.textAlign = 'right';
      g.fillText('点击圆环道岔变轨 · 点击红绿灯控车防撞 · 空格暂停', W - 16, by + 20.5);
    }

    function drawOverlay() {
      if (state === 'playing') return;
      g.fillStyle = 'rgba(15, 23, 42, 0.62)';
      g.fillRect(0, 48, W, H - 48);

      const cw = Math.min(360, W - 40);
      const ch = 200;
      const cx = (W - cw) / 2;
      const cy = (H - ch) / 2;
      g.fillStyle = '#ffffff';
      drawRoundRect(cx, cy, cw, ch, 14);
      g.fill();
      g.strokeStyle = state === 'gameover' ? '#e11d48' : '#2563eb';
      g.lineWidth = 3;
      g.stroke();

      g.textAlign = 'center';
      g.fillStyle = '#0f172a';
      g.font = '800 22px system-ui, sans-serif';
      const title = state === 'stageclear' ? '班次调度圆满完成！' : state === 'won' ? '全城地铁调度大师！' : '运营安全事故';
      g.fillText(title, W / 2, cy + 44);

      g.fillStyle = '#475569';
      g.font = '600 14px system-ui, sans-serif';
      g.fillText(`当前总分 ${score} · 最高分 ${Math.max(score, ctx.getBestScore() || 0)}`, W / 2, cy + 82);

      const sub = state === 'stageclear'
        ? `即将进入：${MAPS[stageIdx + 1].name}`
        : state === 'won'
          ? '已通关全部 3 个调度枢纽，可挑战无尽高峰！'
          : '善用红绿信号灯错峰汇流，避免道岔相撞';
      g.font = '500 12px system-ui, sans-serif';
      g.fillText(sub, W / 2, cy + 110);

      if (state === 'stageclear') {
        const b = { id: 'next', x: W / 2 - 80, y: cy + 136, w: 160, h: 40, label: '下一调度枢纽 →' };
        uiButtons.push(b);
        g.fillStyle = '#2563eb';
        drawRoundRect(b.x, b.y, b.w, b.h, 8);
        g.fill();
        g.fillStyle = '#ffffff';
        g.font = '700 14px system-ui, sans-serif';
        g.fillText(b.label, W / 2, b.y + 21);
      } else if (state === 'won') {
        const b1 = { id: 'endless', x: W / 2 - 146, y: cy + 136, w: 136, h: 40, label: '继续无尽高峰' };
        const b2 = { id: 'restart', x: W / 2 + 10, y: cy + 136, w: 136, h: 40, label: '从头再战' };
        [b1, b2].forEach((b, i) => {
          uiButtons.push(b);
          g.fillStyle = i === 0 ? '#059669' : '#2563eb';
          drawRoundRect(b.x, b.y, b.w, b.h, 8);
          g.fill();
          g.fillStyle = '#ffffff';
          g.font = '700 13px system-ui, sans-serif';
          g.fillText(b.label, b.x + b.w / 2, b.y + 21);
        });
      } else {
        const b = { id: 'restart', x: W / 2 - 80, y: cy + 136, w: 160, h: 40, label: '重新调度' };
        uiButtons.push(b);
        g.fillStyle = '#e11d48';
        drawRoundRect(b.x, b.y, b.w, b.h, 8);
        g.fill();
        g.fillStyle = '#ffffff';
        g.font = '700 14px system-ui, sans-serif';
        g.fillText(b.label, W / 2, b.y + 21);
      }
    }

    function render() {
      const rect = getBoardRect();
      g.save();
      if (shake > 0) {
        g.translate((Math.random() - 0.5) * shake * 14, (Math.random() - 0.5) * shake * 14);
      }
      drawMapBackdrop(rect);
      drawTracks(rect);
      drawNodesAndControls(rect);
      drawUpcomingAndTrains(rect);

      // Particles & toasts
      for (const p of particles) {
        const sp = toScreen(p.nx, p.ny, rect);
        g.save();
        g.globalAlpha = Math.max(0, p.life / p.maxLife);
        g.fillStyle = p.color;
        g.beginPath();
        g.arc(sp.x, sp.y, p.r, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }
      for (const t of toasts) {
        const sp = toScreen(t.nx, t.ny, rect);
        g.save();
        g.globalAlpha = Math.min(1, t.life / t.maxLife * 1.4);
        g.font = '800 13px system-ui, sans-serif';
        g.textAlign = 'center';
        g.fillStyle = '#ffffff';
        g.fillText(t.text, sp.x + 1, sp.y + 1);
        g.fillStyle = t.color;
        g.fillText(t.text, sp.x, sp.y);
        g.restore();
      }
      g.restore();

      drawChrome(rect);
      drawOverlay();
    }

    function hitTest(mx, my) {
      for (const b of uiButtons) {
        if (mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h) {
          return { type: 'btn', id: b.id };
        }
      }
      if (state !== 'playing') return null;
      const rect = getBoardRect();
      // Check switches first (generous 28px touch radius)
      for (const [id, n] of Object.entries(mapData.nodes)) {
        if (n.kind !== 'switch') continue;
        const p = toScreen(n.x, n.y, rect);
        if (Math.hypot(mx - p.x, my - p.y) <= 28) return { type: 'switch', id };
      }
      // Check signals (generous 26px radius around signal lamp OR stop bar)
      for (const sig of signals) {
        const sp = toScreen(sig.nx, sig.ny, rect);
        const bx = sig.bx ?? sp.x;
        const by = sig.by ?? sp.y;
        if (Math.hypot(mx - bx, my - by) <= 26 || Math.hypot(mx - sp.x, my - sp.y) <= 18) {
          return { type: 'signal', id: sig.id, sig };
        }
      }
      return null;
    }

    function getPointerPos(e) {
      const r = canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    }

    const onPointerMove = (e) => {
      const p = getPointerPos(e);
      hoverTarget = hitTest(p.x, p.y);
      canvas.style.cursor = hoverTarget ? 'pointer' : 'default';
    };

    const onPointerDown = (e) => {
      const p = getPointerPos(e);
      const hit = hitTest(p.x, p.y);
      if (!hit) return;
      if (hit.type === 'btn') {
        ctx.audio.sfx('click');
        if (hit.id === 'speed') speedMult = speedMult > 1 ? 1 : 1.5;
        else if (hit.id === 'pause') paused = !paused;
        else if (hit.id === 'next') loadStage(stageIdx + 1, true);
        else if (hit.id === 'endless') { endless = true; state = 'playing'; lives = Math.min(3, lives + 1); updateHud(); }
        else if (hit.id === 'restart') loadStage(0, false);
      } else if (hit.type === 'switch') {
        toggleSwitch(hit.id);
      } else if (hit.type === 'signal') {
        toggleSignal(hit.sig);
      }
    };

    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => {
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerdown', onPointerDown);
    });

    ctx.onKey((e) => {
      if (e.code === 'Space') {
        e.preventDefault();
        if (state === 'playing') paused = !paused;
        else if (state === 'stageclear') loadStage(stageIdx + 1, true);
        else if (state === 'gameover') loadStage(0, false);
      }
    });

    ctx.onResize(() => {
      const s = view.resize();
      W = s.w;
      H = s.h;
    });

    loadStage(0, false);
    ctx.reportState('playing');
    ctx.raf((dt) => {
      update(dt);
      render();
    });

    return {
      restart() {
        loadStage(0, false);
        ctx.reportState('playing');
      },
      destroy() {
        container.innerHTML = '';
      },
    };
  },
};
