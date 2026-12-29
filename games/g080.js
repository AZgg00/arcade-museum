// g080 — 克里特螺旋迷宫 (Cretan Polar Labyrinth)
// Style: 古希腊红陶石雕 | Palette: ['#d4a373', '#9b2226', '#281e18']

const CHAMBERS = [
  { name: '第一重 · 雅典娜前庭', rings: [1, 6, 12, 12], relics: 3 },
  { name: '第二重 · 代达罗斯环廊', rings: [1, 6, 12, 12, 24], relics: 3 },
  { name: '第三重 · 红陶迷阵', rings: [1, 8, 16, 16, 16], relics: 4 },
  { name: '第四重 · 克诺索斯圣道', rings: [1, 8, 16, 16, 32], relics: 4 },
  { name: '第五重 · 阿里阿德涅深渊', rings: [1, 8, 16, 16, 32, 32], relics: 5 },
  { name: '第六重 · 米诺陶诺斯王庭', rings: [1, 8, 16, 16, 32, 32, 32], relics: 5 },
];

const PAL = {
  clay: '#d4a373',
  clayLight: '#e8c79e',
  clayDark: '#b07d4f',
  crimson: '#9b2226',
  crimsonGlow: '#ca3c3f',
  obsidian: '#281e18',
  stone: '#3a2b22',
  gold: '#eab308',
  cream: '#f5e6cc',
};

function cellKey(r, i) {
  return `${r}:${i}`;
}

function edgeKey(r1, i1, r2, i2) {
  const a = cellKey(r1, i1);
  const b = cellKey(r2, i2);
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

function buildPolarMaze(ringCounts, rng, relicTarget) {
  const R = ringCounts.length;
  const open = new Set();

  function getNeighbors(r, i) {
    const n = ringCounts[r];
    if (r === 0) {
      const list = [];
      for (let k = 0; k < ringCounts[1]; k++) list.push({ r: 1, i: k });
      return list;
    }
    const list = [
      { r, i: (i + 1) % n },
      { r, i: (i - 1 + n) % n },
    ];
    // Inward
    if (r === 1) {
      list.push({ r: 0, i: 0 });
    } else if (ringCounts[r] === ringCounts[r - 1]) {
      list.push({ r: r - 1, i });
    } else {
      list.push({ r: r - 1, i: Math.floor(i / 2) });
    }
    // Outward
    if (r < R - 1) {
      if (ringCounts[r + 1] === n) {
        list.push({ r: r + 1, i });
      } else {
        list.push({ r: r + 1, i: i * 2 });
        list.push({ r: r + 1, i: i * 2 + 1 });
      }
    }
    return list;
  }

  // Recursive backtracker starting from center (0,0) so center has exactly 1 sacred entrance
  const visited = new Set([cellKey(0, 0)]);
  const firstEntry = Math.floor(rng() * ringCounts[1]);
  open.add(edgeKey(0, 0, 1, firstEntry));
  visited.add(cellKey(1, firstEntry));
  const stack = [{ r: 1, i: firstEntry }];

  while (stack.length) {
    const cur = stack[stack.length - 1];
    const nbs = getNeighbors(cur.r, cur.i).filter((nb) => !visited.has(cellKey(nb.r, nb.i)));
    if (!nbs.length) {
      stack.pop();
      continue;
    }
    // Slight bias toward tangential corridors for authentic Cretan winding feel
    const tang = nbs.filter((nb) => nb.r === cur.r);
    const pool = tang.length && rng() < 0.62 ? tang : nbs;
    const next = pool[Math.floor(rng() * pool.length)];
    open.add(edgeKey(cur.r, cur.i, next.r, next.i));
    visited.add(cellKey(next.r, next.i));
    stack.push(next);
  }

  // BFS from center (0,0) to compute distances and pick farthest outer-ring entrance
  const distMap = new Map([[cellKey(0, 0), 0]]);
  const parentMap = new Map();
  const q = [{ r: 0, i: 0 }];
  let qi = 0;
  while (qi < q.length) {
    const cur = q[qi++];
    const d = distMap.get(cellKey(cur.r, cur.i));
    for (const nb of getNeighbors(cur.r, cur.i)) {
      const k = cellKey(nb.r, nb.i);
      if (!distMap.has(k) && open.has(edgeKey(cur.r, cur.i, nb.r, nb.i))) {
        distMap.set(k, d + 1);
        parentMap.set(k, cur);
        q.push(nb);
      }
    }
  }

  // Pick outer ring cell near bottom (index around 0..N-1) with high path distance
  const outerR = R - 1;
  let startIdx = 0;
  let bestDist = -1;
  for (let i = 0; i < ringCounts[outerR]; i++) {
    const d = distMap.get(cellKey(outerR, i)) || 0;
    if (d > bestDist) {
      bestDist = d;
      startIdx = i;
    }
  }

  // Compute main solution path set to avoid placing relics only on trivial spots
  const mainPath = new Set();
  let trace = { r: outerR, i: startIdx };
  while (trace) {
    mainPath.add(cellKey(trace.r, trace.i));
    trace = parentMap.get(cellKey(trace.r, trace.i));
  }

  // Find dead-end alcoves for golden amphora relics
  const deadEnds = [];
  for (let r = 1; r < R; r++) {
    for (let i = 0; i < ringCounts[r]; i++) {
      if (r === outerR && i === startIdx) continue;
      const deg = getNeighbors(r, i).filter((nb) => open.has(edgeKey(r, i, nb.r, nb.i))).length;
      if (deg === 1 && !mainPath.has(cellKey(r, i))) {
        deadEnds.push({ r, i, collected: false });
      }
    }
  }
  for (let i = deadEnds.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deadEnds[i], deadEnds[j]] = [deadEnds[j], deadEnds[i]];
  }
  const relics = deadEnds.slice(0, relicTarget);

  return {
    R,
    ringCounts,
    open,
    start: { r: outerR, i: startIdx },
    optimalSteps: bestDist,
    relics,
    parentMap,
    getNeighbors,
  };
}

export default {
  id: 'g080',
  mount(container, ctx) {
    const view = ctx.utils.createHiDPICanvas(container);
    const { canvas } = view;
    const c = view.ctx;
    let W = view.w, H = view.h;

    let runSeed = Math.floor(Math.random() * 1e6) + 89;
    let chamberIdx = 0;
    let maze = null;
    let player = { r: 1, i: 0 };
    let visual = { r: 1, ang: Math.PI * 0.5 };
    let moveAnim = null;
    let thread = []; // Ariadne's golden thread stack [{ r, i }]
    let steps = 0;
    let elapsed = 0;
    let score = 0;
    let lastSide = 0;
    let rotateView = false;
    let viewAngleOffset = 0;
    let targetAngleOffset = 0;
    let hintCells = [];
    let hintTimer = 0;
    let particles = [];
    let phase = 'playing'; // 'playing' | 'cleared'
    let hitButtons = [];
    let baseAngleShift = 0; // rotates start cell cleanly to bottom (6 o'clock)

    const clamp = ctx.utils.clamp;

    function cellCenterAngle(r, i) {
      if (r === 0) return visual.ang;
      const n = maze.ringCounts[r];
      return baseAngleShift + ((i + 0.5) / n) * Math.PI * 2;
    }

    function cellArcBounds(r, i) {
      const n = maze.ringCounts[r];
      const step = (Math.PI * 2) / n;
      return [baseAngleShift + i * step, baseAngleShift + (i + 1) * step];
    }

    function normalizeAngleDiff(a, b) {
      let d = b - a;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      return d;
    }

    function loadChamber(idx) {
      chamberIdx = idx;
      const spec = CHAMBERS[Math.min(idx, CHAMBERS.length - 1)];
      const rng = ctx.utils.createSeededRng(runSeed + (idx + 1) * 4099);
      maze = buildPolarMaze(spec.rings, rng, spec.relics);
      // Align starting entrance to 6 o'clock (PI / 2)
      const nOut = maze.ringCounts[maze.start.r];
      baseAngleShift = Math.PI * 0.5 - ((maze.start.i + 0.5) / nOut) * Math.PI * 2;

      player = { ...maze.start };
      visual = { r: player.r, ang: cellCenterAngle(player.r, player.i) };
      viewAngleOffset = 0;
      targetAngleOffset = 0;
      moveAnim = null;
      thread = [{ ...player }];
      steps = 0;
      elapsed = 0;
      hintCells = [];
      hintTimer = 0;
      particles = [];
      phase = 'playing';
      updateHud();
    }

    function updateHud() {
      const spec = CHAMBERS[Math.min(chamberIdx, CHAMBERS.length - 1)];
      const got = maze.relics.filter((x) => x.collected).length;
      ctx.setHudInfo(`${spec.name} · 步数 ${steps} · 陶瓶 ${got}/${maze.relics.length} · H金线指引 · V转盘视角`);
    }

    function getGeometry() {
      const cx = W * 0.5;
      const cy = H * 0.51;
      const maxR = Math.min(W * 0.44, (H - 104) * 0.48);
      const innerSanctum = maxR * 0.19;
      const ringStep = (maxR - innerSanctum) / (maze.R - 1);
      const ringRadius = (r) => (r === 0 ? 0 : innerSanctum + (r - 1) * ringStep);
      const cellMidRadius = (r) => (r === 0 ? 0 : innerSanctum + (r - 0.5) * ringStep);
      return { cx, cy, maxR, innerSanctum, ringStep, ringRadius, cellMidRadius };
    }

    function polarToXY(rad, ang, g) {
      const a = ang + viewAngleOffset;
      return [g.cx + Math.cos(a) * rad, g.cy + Math.sin(a) * rad];
    }

    function spawnSparks(r, ang, color, count = 16) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 28 + Math.random() * 84;
        particles.push({
          r, ang,
          ox: 0, oy: 0,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          life: 0.65 + Math.random() * 0.45,
          size: 2.5 + Math.random() * 3.5,
          color,
        });
      }
    }

    function stepTo(target) {
      if (phase !== 'playing') return false;
      if (!maze.open.has(edgeKey(player.r, player.i, target.r, target.i))) {
        ctx.audio.sfx('click', 'wood');
        return false;
      }

      const fromR = player.r;
      const fromAng = cellCenterAngle(player.r, player.i);
      const toAng = target.r === 0 ? fromAng : cellCenterAngle(target.r, target.i);
      const dAng = normalizeAngleDiff(fromAng, toAng);

      player = { r: target.r, i: target.i };
      steps++;
      moveAnim = {
        t: 0,
        dur: 0.115,
        fromR,
        toR: target.r,
        fromAng,
        dAng,
      };

      // Update Ariadne's golden thread (retract if backtracking)
      if (thread.length >= 2) {
        const prev = thread[thread.length - 2];
        if (prev.r === player.r && prev.i === player.i) {
          thread.pop();
        } else {
          thread.push({ ...player });
        }
      } else {
        thread.push({ ...player });
      }

      // Update rotating camera target if enabled
      if (rotateView && player.r > 0) {
        const curCenter = cellCenterAngle(player.r, player.i);
        targetAngleOffset = Math.PI * 0.5 - curCenter;
      }

      ctx.audio.sfx('rim');

      // Check relic pickup
      for (const rel of maze.relics) {
        if (!rel.collected && rel.r === player.r && rel.i === player.i) {
          rel.collected = true;
          score += 150;
          ctx.reportScore(score);
          ctx.audio.sfx('coin');
          spawnSparks(rel.r, cellCenterAngle(rel.r, rel.i), PAL.gold, 18);
        }
      }

      // Check center sanctum victory!
      if (player.r === 0) {
        phase = 'cleared';
        const efficiency = Math.max(120, 420 - Math.max(0, steps - maze.optimalSteps) * 6);
        const relicBonus = maze.relics.filter((x) => x.collected).length * 80;
        const gained = efficiency + relicBonus;
        score += gained;
        ctx.reportScore(score);
        ctx.audio.sfx('win');
        spawnSparks(0, 0, PAL.gold, 28);
        spawnSparks(0, 0, PAL.crimsonGlow, 18);
        if (chamberIdx >= CHAMBERS.length - 1) ctx.reportState('won');
      }

      updateHud();
      return true;
    }

    function tryDirection(dir) {
      if (phase !== 'playing') return;
      const { r, i } = player;
      const n = maze.ringCounts[r];
      if (dir === 'ccw') {
        lastSide = 0;
        if (r > 0) stepTo({ r, i: (i - 1 + n) % n });
      } else if (dir === 'cw') {
        lastSide = 1;
        if (r > 0) stepTo({ r, i: (i + 1) % n });
      } else if (dir === 'in') {
        if (r === 1) {
          stepTo({ r: 0, i: 0 });
        } else if (r > 1) {
          const inI = maze.ringCounts[r] === maze.ringCounts[r - 1] ? i : Math.floor(i / 2);
          stepTo({ r: r - 1, i: inI });
        }
      } else if (dir === 'out') {
        if (r < maze.R - 1) {
          if (maze.ringCounts[r + 1] === n) {
            stepTo({ r: r + 1, i });
          } else {
            const c0 = { r: r + 1, i: i * 2 };
            const c1 = { r: r + 1, i: i * 2 + 1 };
            const ok0 = maze.open.has(edgeKey(r, i, c0.r, c0.i));
            const ok1 = maze.open.has(edgeKey(r, i, c1.r, c1.i));
            if (ok0 && !ok1) stepTo(c0);
            else if (ok1 && !ok0) stepTo(c1);
            else if (ok0 && ok1) stepTo(lastSide === 1 ? c1 : c0);
            else ctx.audio.sfx('click', 'wood');
          }
        }
      }
    }

    function triggerHint() {
      if (phase !== 'playing') return;
      // Follow parentMap from current player cell toward center (0,0)
      hintCells = [];
      let cur = { ...player };
      for (let k = 0; k < 5; k++) {
        const nxt = maze.parentMap.get(cellKey(cur.r, cur.i));
        if (!nxt) break;
        hintCells.push(nxt);
        cur = nxt;
      }
      hintTimer = 2.6;
      ctx.audio.sfx('bell');
    }

    function drawGreekMeanderRing(cx, cy, rOuter, rInner) {
      // Decorative ancient Greek terracotta meander / dentil frieze border
      c.save();
      c.beginPath();
      c.arc(cx, cy, rOuter, 0, Math.PI * 2);
      c.fillStyle = PAL.obsidian;
      c.fill();
      c.beginPath();
      c.arc(cx, cy, rOuter - 3, 0, Math.PI * 2);
      c.strokeStyle = PAL.crimson;
      c.lineWidth = 4;
      c.stroke();

      // Rhythmic terracotta key blocks around rim
      const segs = 48;
      const step = (Math.PI * 2) / segs;
      const rMid = (rOuter + rInner) * 0.5;
      c.strokeStyle = PAL.clayLight;
      c.lineWidth = 1.6;
      for (let k = 0; k < segs; k++) {
        const a0 = k * step + viewAngleOffset;
        const a1 = a0 + step * 0.55;
        c.beginPath();
        c.arc(cx, cy, rMid, a0, a1);
        c.stroke();
      }
      c.restore();
    }

    function drawLabyrinth(g, t) {
      // Terracotta sandstone carved backdrop
      const bg = c.createRadialGradient(g.cx, g.cy, 20, g.cx, g.cy, Math.max(W, H) * 0.72);
      bg.addColorStop(0, '#3a2a20');
      bg.addColorStop(0.55, '#2b1f18');
      bg.addColorStop(1, '#1c1410');
      c.fillStyle = bg;
      c.fillRect(0, 0, W, H);

      // Greek Meander outer stone rim
      drawGreekMeanderRing(g.cx, g.cy, g.maxR + 18, g.maxR + 4);

      // Main terracotta stone labyrinth disc
      const discGrad = c.createRadialGradient(g.cx, g.cy, g.innerSanctum * 0.3, g.cx, g.cy, g.maxR + 3);
      discGrad.addColorStop(0, '#9b2226');
      discGrad.addColorStop(0.2, '#e4c297');
      discGrad.addColorStop(0.75, '#d4a373');
      discGrad.addColorStop(1, '#bc8a5b');
      c.beginPath();
      c.arc(g.cx, g.cy, g.maxR + 3, 0, Math.PI * 2);
      c.fillStyle = discGrad;
      c.fill();

      // Subtle alternating ring shading for depth
      for (let r = 1; r < maze.R; r++) {
        if (r % 2 === 0) {
          c.beginPath();
          c.arc(g.cx, g.cy, g.ringRadius(r + 1), 0, Math.PI * 2);
          c.arc(g.cx, g.cy, g.ringRadius(r), 0, Math.PI * 2, true);
          c.fillStyle = 'rgba(40, 30, 24, 0.065)';
          c.fill();
        }
      }

      // Central Minotaur Sanctuary floor
      c.save();
      c.beginPath();
      c.arc(g.cx, g.cy, g.innerSanctum, 0, Math.PI * 2);
      const sanctGrad = c.createRadialGradient(g.cx, g.cy, 2, g.cx, g.cy, g.innerSanctum);
      sanctGrad.addColorStop(0, '#b52b2f');
      sanctGrad.addColorStop(1, '#7a191c');
      c.fillStyle = sanctGrad;
      c.fill();

      // Minoan Labrys (double-axe) golden emblem at center
      const axS = g.innerSanctum * 0.45 * (0.95 + 0.06 * Math.sin(t * 3.2));
      c.strokeStyle = PAL.gold;
      c.fillStyle = PAL.gold;
      c.lineWidth = 2.4;
      c.beginPath();
      c.moveTo(g.cx, g.cy - axS); c.lineTo(g.cx, g.cy + axS);
      c.stroke();
      c.beginPath();
      c.moveTo(g.cx, g.cy);
      c.lineTo(g.cx - axS * 0.85, g.cy - axS * 0.65);
      c.quadraticCurveTo(g.cx - axS * 1.15, g.cy, g.cx - axS * 0.85, g.cy + axS * 0.65);
      c.closePath();
      c.moveTo(g.cx, g.cy);
      c.lineTo(g.cx + axS * 0.85, g.cy - axS * 0.65);
      c.quadraticCurveTo(g.cx + axS * 1.15, g.cy, g.cx + axS * 0.85, g.cy + axS * 0.65);
      c.closePath();
      c.fill();
      c.restore();

      // Hint cells shimmer (Ariadne's foresight)
      if (hintTimer > 0 && hintCells.length) {
        c.save();
        c.globalAlpha = clamp(hintTimer * 0.5, 0, 0.65);
        for (const hc of hintCells) {
          const rad = g.cellMidRadius(hc.r);
          const ang = cellCenterAngle(hc.r, hc.i);
          const [hx, hy] = polarToXY(rad, ang, g);
          c.beginPath();
          c.arc(hx, hy, Math.max(5, g.ringStep * 0.24), 0, Math.PI * 2);
          c.fillStyle = PAL.gold;
          c.fill();
        }
        c.restore();
      }

      // Ariadne's Golden Thread along visited stack
      if (thread.length > 1) {
        c.save();
        c.strokeStyle = 'rgba(234, 179, 8, 0.85)';
        c.lineWidth = Math.max(2.2, g.ringStep * 0.12);
        c.lineCap = 'round';
        c.lineJoin = 'round';
        c.beginPath();
        for (let k = 0; k < thread.length; k++) {
          const cur = thread[k];
          const rad = g.cellMidRadius(cur.r);
          const ang = cellCenterAngle(cur.r, cur.i);
          const [px, py] = polarToXY(rad, ang, g);
          if (k === 0) {
            c.moveTo(px, py);
          } else {
            const prev = thread[k - 1];
            if (prev.r === cur.r && cur.r > 0) {
              const pAng = cellCenterAngle(prev.r, prev.i) + viewAngleOffset;
              const d = normalizeAngleDiff(cellCenterAngle(prev.r, prev.i), ang);
              c.arc(g.cx, g.cy, rad, pAng, pAng + d, d < 0);
            } else {
              c.lineTo(px, py);
            }
          }
        }
        c.stroke();
        c.restore();
      }

      // Collectible Red-Figure Amphora Relics
      for (const rel of maze.relics) {
        if (rel.collected) continue;
        const rad = g.cellMidRadius(rel.r);
        const ang = cellCenterAngle(rel.r, rel.i);
        const [rx, ry] = polarToXY(rad, ang, g);
        const bob = Math.sin(t * 4 + rel.i) * 2;
        const s = clamp(g.ringStep * 0.26, 5.5, 11);
        c.save();
        c.translate(rx, ry + bob);
        // Glow halo
        c.fillStyle = 'rgba(234, 179, 8, 0.28)';
        c.beginPath(); c.arc(0, 0, s * 1.5, 0, Math.PI * 2); c.fill();
        // Amphora silhouette
        c.fillStyle = PAL.crimson;
        c.strokeStyle = PAL.obsidian;
        c.lineWidth = 1.6;
        c.beginPath();
        c.ellipse(0, 1, s * 0.65, s * 0.85, 0, 0, Math.PI * 2);
        c.fill(); c.stroke();
        c.fillStyle = PAL.gold;
        c.fillRect(-s * 0.35, -s * 1.05, s * 0.7, s * 0.35);
        c.restore();
      }

      // Subtle open-neighbor step hints around player
      if (phase === 'playing') {
        const nbs = maze.getNeighbors(player.r, player.i);
        for (const nb of nbs) {
          if (!maze.open.has(edgeKey(player.r, player.i, nb.r, nb.i))) continue;
          const [nx, ny] = polarToXY(g.cellMidRadius(nb.r), nb.r === 0 ? visual.ang : cellCenterAngle(nb.r, nb.i), g);
          c.fillStyle = 'rgba(155, 34, 38, 0.26)';
          c.beginPath();
          c.arc(nx, ny, Math.max(3.5, g.ringStep * 0.14), 0, Math.PI * 2);
          c.fill();
        }
      }

      // Draw carved stone labyrinth walls (drop shadow pass + crisp obsidian-bronze top stroke)
      const wallWidth = clamp(g.ringStep * 0.14, 2.8, 5.2);
      const drawWallPass = (strokeStyle, lw, oy) => {
        c.save();
        c.translate(0, oy);
        c.strokeStyle = strokeStyle;
        c.lineWidth = lw;
        c.lineCap = 'round';
        c.beginPath();

        for (let r = 1; r < maze.R; r++) {
          const n = maze.ringCounts[r];
          const rIn = g.ringRadius(r);
          const rOut = g.ringRadius(r + 1);
          for (let i = 0; i < n; i++) {
            const [a0, a1] = cellArcBounds(r, i);
            const sa0 = a0 + viewAngleOffset;
            const sa1 = a1 + viewAngleOffset;

            // Inner arc wall
            const inNb = r === 1
              ? { r: 0, i: 0 }
              : { r: r - 1, i: maze.ringCounts[r] === maze.ringCounts[r - 1] ? i : Math.floor(i / 2) };
            if (!maze.open.has(edgeKey(r, i, inNb.r, inNb.i))) {
              c.moveTo(g.cx + Math.cos(sa0) * rIn, g.cy + Math.sin(sa0) * rIn);
              c.arc(g.cx, g.cy, rIn, sa0, sa1);
            }

            // CW radial spoke wall
            const cwNb = { r, i: (i + 1) % n };
            if (!maze.open.has(edgeKey(r, i, cwNb.r, cwNb.i))) {
              c.moveTo(g.cx + Math.cos(sa1) * rIn, g.cy + Math.sin(sa1) * rIn);
              c.lineTo(g.cx + Math.cos(sa1) * rOut, g.cy + Math.sin(sa1) * rOut);
            }

            // Outer perimeter wall (open at starting arch!)
            if (r === maze.R - 1 && !(r === maze.start.r && i === maze.start.i)) {
              c.moveTo(g.cx + Math.cos(sa0) * rOut, g.cy + Math.sin(sa0) * rOut);
              c.arc(g.cx, g.cy, rOut, sa0, sa1);
            }
          }
        }
        c.stroke();
        c.restore();
      };

      drawWallPass('rgba(40, 30, 24, 0.32)', wallWidth + 1.4, 2.2);
      drawWallPass(PAL.obsidian, wallWidth, 0);
      drawWallPass('rgba(232, 199, 158, 0.25)', Math.max(1, wallWidth * 0.25), -0.6);

      // Player token (Theseus bronze-crimson shield with torchlight aura)
      const pRad = visual.r === 0 ? 0 : g.innerSanctum + (visual.r - 0.5) * g.ringStep;
      const [px, py] = polarToXY(pRad, visual.ang, g);
      const tokenR = clamp(g.ringStep * 0.3, 6.5, 14);

      c.save();
      const torch = c.createRadialGradient(px, py, 2, px, py, tokenR * 3.1);
      torch.addColorStop(0, 'rgba(234, 179, 8, 0.45)');
      torch.addColorStop(1, 'rgba(234, 179, 8, 0)');
      c.fillStyle = torch;
      c.beginPath(); c.arc(px, py, tokenR * 3.1, 0, Math.PI * 2); c.fill();

      c.beginPath();
      c.arc(px, py, tokenR, 0, Math.PI * 2);
      c.fillStyle = PAL.crimson;
      c.fill();
      c.lineWidth = 2.4;
      c.strokeStyle = PAL.gold;
      c.stroke();

      c.beginPath();
      c.arc(px, py, tokenR * 0.42, 0, Math.PI * 2);
      c.fillStyle = PAL.cream;
      c.fill();
      c.restore();

      // Sparks
      for (const p of particles) {
        const baseRad = p.r === 0 ? 0 : g.cellMidRadius(p.r);
        const [bx, by] = polarToXY(baseRad, p.ang, g);
        c.save();
        c.globalAlpha = clamp(p.life * 1.4, 0, 1);
        c.fillStyle = p.color;
        c.fillRect(bx + p.ox - p.size * 0.5, by + p.oy - p.size * 0.5, p.size, p.size);
        c.restore();
      }
    }

    function drawUI() {
      hitButtons = [];
      const spec = CHAMBERS[Math.min(chamberIdx, CHAMBERS.length - 1)];

      // Top header banner
      c.save();
      c.fillStyle = PAL.cream;
      c.font = '800 16px Georgia, "Songti SC", serif';
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(`ΚΝΩΣΟΣ · ${spec.name}`, 20, 26);

      c.fillStyle = PAL.clayLight;
      c.font = '600 12px ui-monospace, monospace';
      c.textAlign = 'right';
      c.fillText(`SCORE ${score} · ${Math.floor(elapsed)}s`, W - 20, 26);
      c.restore();

      // Bottom-left control legend & buttons
      const by = H - 30;
      c.save();
      c.fillStyle = 'rgba(245, 230, 204, 0.78)';
      c.font = '600 12px system-ui, sans-serif';
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText('W/↑向内 · S/↓向外 · A/←逆时针 · D/→顺时针（可点击邻格）', 20, by);
      c.restore();

      const btns = [
        { label: rotateView ? '转盘视角:开(V)' : '转盘视角:关(V)', w: 112, action: () => {
          rotateView = !rotateView;
          targetAngleOffset = rotateView && player.r > 0 ? Math.PI * 0.5 - cellCenterAngle(player.r, player.i) : 0;
          ctx.audio.sfx('click', 'wood');
        }},
        { label: '金线指引(H)', w: 94, action: triggerHint },
      ];
      let bx = W - 20;
      for (const b of btns) {
        bx -= b.w;
        c.save();
        c.fillStyle = 'rgba(155, 34, 38, 0.88)';
        c.strokeStyle = PAL.clay;
        c.lineWidth = 1.4;
        c.beginPath();
        c.roundRect(bx, by - 14, b.w, 28, 14);
        c.fill();
        c.stroke();
        c.fillStyle = PAL.cream;
        c.font = '700 11px system-ui, sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(b.label, bx + b.w * 0.5, by);
        c.restore();
        hitButtons.push({ x: bx, y: by - 14, w: b.w, h: 28, action: b.action });
        bx -= 10;
      }

      // Chamber cleared modal
      if (phase === 'cleared') {
        c.save();
        c.fillStyle = 'rgba(24, 16, 12, 0.64)';
        c.fillRect(0, 0, W, H);
        const cw = 326, ch = 180;
        const cx0 = (W - cw) * 0.5, cy0 = (H - ch) * 0.5;
        c.fillStyle = PAL.obsidian;
        c.strokeStyle = PAL.gold;
        c.lineWidth = 2.4;
        c.beginPath();
        c.roundRect(cx0, cy0, cw, ch, 14);
        c.fill();
        c.stroke();

        c.fillStyle = PAL.gold;
        c.font = '800 22px Georgia, "Songti SC", serif';
        c.textAlign = 'center';
        c.fillText('抵达米诺陶诺斯中心圣殿！', W * 0.5, cy0 + 46);

        const got = maze.relics.filter((x) => x.collected).length;
        c.fillStyle = PAL.cream;
        c.font = '600 14px system-ui, sans-serif';
        c.fillText(`用步 ${steps} (最短 ${maze.optimalSteps}) · 红陶瓶 ${got}/${maze.relics.length} · 积分 ${score}`, W * 0.5, cy0 + 84);

        const bw = 160, bh = 38;
        const nbx = W * 0.5 - bw * 0.5, nby = cy0 + 116;
        c.fillStyle = PAL.crimson;
        c.strokeStyle = PAL.gold;
        c.lineWidth = 1.6;
        c.beginPath();
        c.roundRect(nbx, nby, bw, bh, 19);
        c.fill();
        c.stroke();
        c.fillStyle = PAL.cream;
        c.font = '700 14px system-ui, sans-serif';
        c.fillText(chamberIdx + 1 < CHAMBERS.length ? '进入下一重迷宫 →' : '继续探索无尽圣殿 →', W * 0.5, nby + 23);
        c.restore();

        hitButtons.push({
          x: nbx, y: nby, w: bw, h: bh,
          action: () => loadChamber(chamberIdx + 1),
        });
      }
    }

    // Keyboard controls (polar: Up/W = inward, Down/S = outward, Left/A = CCW, Right/D = CW)
    ctx.onKey((e) => {
      const k = e.key;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(k)) e.preventDefault();
      if (phase === 'cleared' && (k === 'Enter' || k === ' ')) {
        loadChamber(chamberIdx + 1);
        return;
      }
      if (k === 'ArrowUp' || k === 'w' || k === 'W') tryDirection('in');
      else if (k === 'ArrowDown' || k === 's' || k === 'S') tryDirection('out');
      else if (k === 'ArrowLeft' || k === 'a' || k === 'A') tryDirection('ccw');
      else if (k === 'ArrowRight' || k === 'd' || k === 'D') tryDirection('cw');
      else if (k === 'h' || k === 'H') triggerHint();
      else if (k === 'v' || k === 'V') {
        rotateView = !rotateView;
        targetAngleOffset = rotateView && player.r > 0 ? Math.PI * 0.5 - cellCenterAngle(player.r, player.i) : 0;
      }
    });

    // Click an adjacent polar cell directly for effortless mouse/touch play
    const onPointerDown = (e) => {
      const rect = canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      for (let i = hitButtons.length - 1; i >= 0; i--) {
        const b = hitButtons[i];
        if (px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) {
          b.action();
          return;
        }
      }
      if (phase !== 'playing') return;
      const g = getGeometry();
      const dx = px - g.cx;
      const dy = py - g.cy;
      const dist = Math.hypot(dx, dy);
      if (dist > g.maxR + 12) return;

      let clicked;
      if (dist < g.innerSanctum) {
        clicked = { r: 0, i: 0 };
      } else {
        const r = clamp(Math.floor((dist - g.innerSanctum) / g.ringStep) + 1, 1, maze.R - 1);
        let ang = Math.atan2(dy, dx) - viewAngleOffset - baseAngleShift;
        ang = ((ang % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
        const i = Math.floor((ang / (Math.PI * 2)) * maze.ringCounts[r]) % maze.ringCounts[r];
        clicked = { r, i };
      }
      stepTo(clicked);
    };
    canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => canvas.removeEventListener('pointerdown', onPointerDown));

    ctx.onResize(() => {
      const s = view.resize();
      W = s.w; H = s.h;
    });

    ctx.raf((dt, t) => {
      if (phase === 'playing') elapsed += dt;
      if (hintTimer > 0) hintTimer = Math.max(0, hintTimer - dt);

      // Smooth polar movement interpolation
      if (moveAnim) {
        moveAnim.t += dt;
        const p = clamp(moveAnim.t / moveAnim.dur, 0, 1);
        const ease = 1 - Math.pow(1 - p, 2.4);
        visual.r = moveAnim.fromR + (moveAnim.toR - moveAnim.fromR) * ease;
        visual.ang = moveAnim.fromAng + moveAnim.dAng * ease;
        if (p >= 1) {
          visual.r = player.r;
          if (player.r > 0) visual.ang = cellCenterAngle(player.r, player.i);
          moveAnim = null;
        }
      }

      // Smooth view rotation interpolation
      const diffRot = normalizeAngleDiff(viewAngleOffset, targetAngleOffset);
      viewAngleOffset += diffRot * Math.min(1, dt * 8);

      // Update sparks
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.ox += p.vx * dt;
        p.oy += p.vy * dt;
        p.vx *= 0.94;
        p.vy *= 0.94;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }

      const g = getGeometry();
      drawLabyrinth(g, t);
      drawUI();
    });

    ctx.reportState('playing');
    loadChamber(0);

    return {
      destroy() {},
      restart() {
        runSeed = Math.floor(Math.random() * 1e6) + 101;
        score = 0;
        ctx.reportScore(0);
        ctx.reportState('playing');
        loadChamber(0);
      },
    };
  },
};
