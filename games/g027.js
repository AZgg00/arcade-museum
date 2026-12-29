// g027 - 植物孢子六角棋 (Botanical Hexxagon)
// Style: 植物标本水彩 | Palette: #f3f0e6, #2d6a4f, #d95d39

const RADIUS = 4;
const DIRS = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];
const SQRT3 = Math.sqrt(3);

const MAPS = [
  { name: '经典三孔', holes: [[0, -1], [-1, 1], [1, 0]] },
  { name: '花冠六隙', holes: [[0, -2], [2, -2], [2, 0], [0, 2], [-2, 2], [-2, 0]] },
  { name: '满巢林地', holes: [] },
];

const keyOf = (q, r) => `${q},${r}`;
const hexDist = (q1, r1, q2, r2) => Math.max(Math.abs(q1 - q2), Math.abs(r1 - r2), Math.abs(q1 + r1 - q2 - r2));

function buildCells(mapIdx) {
  const holes = new Set(MAPS[mapIdx].holes.map(([q, r]) => keyOf(q, r)));
  const cells = [];
  const byKey = new Map();
  for (let q = -RADIUS; q <= RADIUS; q++) {
    const r1 = Math.max(-RADIUS, -q - RADIUS);
    const r2 = Math.min(RADIUS, -q + RADIUS);
    for (let r = r1; r <= r2; r++) {
      const k = keyOf(q, r);
      const cell = { q, r, k, hole: holes.has(k), owner: 0, anim: 0, fromOwner: 0 };
      cells.push(cell);
      byKey.set(k, cell);
    }
  }
  const p1Starts = [[-4, 0], [4, -4], [0, 4]];
  const p2Starts = [[4, 0], [-4, 4], [0, -4]];
  for (const [q, r] of p1Starts) byKey.get(keyOf(q, r)).owner = 1;
  for (const [q, r] of p2Starts) byKey.get(keyOf(q, r)).owner = 2;
  return { cells, byKey };
}

function getNeighbors(byKey, q, r, maxDist) {
  const out = [];
  for (let dq = -maxDist; dq <= maxDist; dq++) {
    for (let dr = -maxDist; dr <= maxDist; dr++) {
      const d = hexDist(0, 0, dq, dr);
      if (d === 0 || d > maxDist) continue;
      const c = byKey.get(keyOf(q + dq, r + dr));
      if (c && !c.hole) out.push({ cell: c, dist: d });
    }
  }
  return out;
}

function getAllMoves(cells, byKey, player) {
  const moves = [];
  const cloneTargets = new Set();
  for (const c of cells) {
    if (c.owner !== player) continue;
    for (const { cell: nb, dist } of getNeighbors(byKey, c.q, c.r, 2)) {
      if (nb.owner !== 0) continue;
      if (dist === 1) {
        if (cloneTargets.has(nb.k)) continue;
        cloneTargets.add(nb.k);
      }
      moves.push({ from: c, to: nb, dist });
    }
  }
  return moves;
}

function evaluateBoard(cells, byKey) {
  let p1 = 0, p2 = 0, mob2 = 0, mob1 = 0;
  for (const c of cells) {
    if (c.owner === 1) p1++;
    else if (c.owner === 2) p2++;
    else if (!c.hole) {
      let adj1 = false, adj2 = false;
      for (const [dq, dr] of DIRS) {
        const nb = byKey.get(keyOf(c.q + dq, c.r + dr));
        if (!nb) continue;
        if (nb.owner === 1) adj1 = true;
        else if (nb.owner === 2) adj2 = true;
      }
      if (adj1) mob1++;
      if (adj2) mob2++;
    }
  }
  return (p2 - p1) * 10 + (mob2 - mob1) * 1.4;
}

function applyMoveSim(byKey, move, player) {
  const opp = player === 1 ? 2 : 1;
  const converted = [];
  if (move.dist === 2) move.from.owner = 0;
  move.to.owner = player;
  for (const [dq, dr] of DIRS) {
    const nb = byKey.get(keyOf(move.to.q + dq, move.to.r + dr));
    if (nb && nb.owner === opp) {
      nb.owner = player;
      converted.push(nb);
    }
  }
  return converted;
}

function undoMoveSim(move, player, converted) {
  const opp = player === 1 ? 2 : 1;
  move.to.owner = 0;
  if (move.dist === 2) move.from.owner = player;
  for (const nb of converted) nb.owner = opp;
}

function chooseAIMove(cells, byKey, hard) {
  const moves = getAllMoves(cells, byKey, 2);
  if (!moves.length) return null;
  const scored = moves.map((m) => {
    const conv = applyMoveSim(byKey, m, 2);
    const immediate = (m.dist === 1 ? 10 : 0) + conv.length * 14;
    let val = evaluateBoard(cells, byKey) + (Math.random() - 0.5) * (hard ? 1.5 : 8);
    if (hard) {
      // Top-branch 2-ply minimax reply check
      const replies = getAllMoves(cells, byKey, 1);
      if (!replies.length) {
        val += 500;
      } else {
        let worst = Infinity;
        for (let i = 0; i < replies.length; i++) {
          const r = replies[i];
          let gain = r.dist === 1 ? 1 : 0;
          for (const [dq, dr] of DIRS) {
            const nb = byKey.get(keyOf(r.to.q + dq, r.to.r + dr));
            if (nb && nb.owner === 2) gain += 2;
          }
          const scoreAfter = val - gain * 9.5;
          if (scoreAfter < worst) worst = scoreAfter;
        }
        val = worst;
      }
    } else {
      val = immediate + val * 0.4;
    }
    undoMoveSim(m, 2, conv);
    return { m, val };
  });
  scored.sort((a, b) => b.val - a.val);
  return scored[0].m;
}

export default {
  id: 'g027',
  mount(container, ctx) {
    container.style.position = 'relative';
    container.style.userSelect = 'none';
    const { canvas, ctx: g, resize } = ctx.utils.createHiDPICanvas(container);
    let W = 640, H = 480;

    // Herbarium paper-styled compact UI bar
    const ui = document.createElement('div');
    ui.style.cssText = 'position:absolute;left:12px;right:12px;bottom:10px;display:flex;justify-content:center;gap:8px;flex-wrap:wrap;pointer-events:none;z-index:2;';
    const mkBtn = (label, onClick) => {
      const b = document.createElement('button');
      b.textContent = label;
      b.style.cssText = 'pointer-events:auto;background:rgba(243,240,230,0.92);color:#3b3128;border:1.5px solid #8c7a65;border-radius:18px;padding:5px 13px;font:600 12px "Georgia","Songti SC",serif;cursor:pointer;box-shadow:0 2px 6px rgba(45,40,32,0.12);transition:transform 0.12s,background 0.15s;';
      b.onmouseenter = () => { b.style.background = '#e8e0cc'; };
      b.onmouseleave = () => { b.style.background = 'rgba(243,240,230,0.92)'; };
      b.onclick = () => { ctx.audio.sfx('click', 'paper'); onClick(); };
      ui.appendChild(b);
      return b;
    };

    let mapIdx = 0;
    let hardAI = true;
    let state = null;
    let hoverKey = null;
    let cursorIdx = 0;

    const btnMap = mkBtn('', () => {
      mapIdx = (mapIdx + 1) % MAPS.length;
      initGame();
    });
    const btnDiff = mkBtn('', () => {
      hardAI = !hardAI;
      syncButtons();
    });
    const btnUndo = mkBtn('撤销一步', () => doUndo());
    mkBtn('重新开局', () => initGame());
    container.appendChild(ui);
    ctx.addCleanup(() => ui.remove());

    function syncButtons() {
      btnMap.textContent = `地形：${MAPS[mapIdx].name}`;
      btnDiff.textContent = `AI：${hardAI ? '大师' : '普通'}`;
      btnUndo.disabled = !state || !state.history.length || state.aiThinking;
      btnUndo.style.opacity = btnUndo.disabled ? '0.45' : '1';
    }

    function countSpores() {
      let p1 = 0, p2 = 0, empty = 0;
      for (const c of state.cells) {
        if (c.hole) continue;
        if (c.owner === 1) p1++;
        else if (c.owner === 2) p2++;
        else empty++;
      }
      return { p1, p2, empty };
    }

    function updateHud(extra = '') {
      const { p1, p2 } = countSpores();
      const turnText = state.over
        ? state.banner
        : (state.turn === 1 ? '你的回合 · 点击翠绿孢子' : '对手思考中...');
      ctx.setHudInfo(`翠苔 ${p1} : ${p2} 赭菌 · ${extra || turnText}`);
      syncButtons();
    }

    function initGame() {
      const { cells, byKey } = buildCells(mapIdx);
      state = {
        cells,
        byKey,
        turn: 1,
        selected: null,
        targets: new Map(), // key -> dist
        history: [],
        particles: [],
        flyers: [],
        ripples: [],
        over: false,
        winner: 0,
        banner: '',
        aiThinking: false,
        aiTimer: 0,
        turnCount: 0,
      };
      ctx.reportState('playing');
      ctx.reportScore(30);
      updateHud();
    }

    function layoutParams() {
      const topPad = 56, botPad = 54;
      const availH = Math.max(160, H - topPad - botPad);
      const availW = Math.max(220, W - 32);
      // Pointy-top hexes: width = sqrt(3)*R*(2*RADIUS+1), height = R*(3*RADIUS+2)
      const rW = availW / (SQRT3 * (RADIUS * 2 + 1.2));
      const rH = availH / (RADIUS * 3 + 2.3);
      const hexR = Math.max(12, Math.min(rW, rH, 34));
      return { cx: W / 2, cy: topPad + availH / 2, hexR };
    }

    function axialToPixel(q, r, { cx, cy, hexR }) {
      return {
        x: cx + hexR * SQRT3 * (q + r / 2),
        y: cy + hexR * 1.5 * r,
      };
    }

    function spawnParticles(x, y, color, count = 14) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 25 + Math.random() * 85;
        state.particles.push({
          x, y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 12,
          r: 2 + Math.random() * 4.2,
          life: 0.45 + Math.random() * 0.45,
          maxLife: 0.9,
          color,
        });
      }
    }

    function snapshot() {
      return state.cells.map((c) => c.owner);
    }

    function doUndo() {
      if (!state.history.length || state.aiThinking) return;
      const prev = state.history.pop();
      state.cells.forEach((c, i) => { c.owner = prev[i]; c.anim = 0; });
      state.turn = 1;
      state.selected = null;
      state.targets.clear();
      state.over = false;
      state.winner = 0;
      state.banner = '';
      ctx.reportState('playing');
      updateHud('已撤销至上一步');
    }

    function executeMove(from, to, dist, player) {
      const lp = layoutParams();
      const pFrom = axialToPixel(from.q, from.r, lp);
      const pTo = axialToPixel(to.q, to.r, lp);
      const color = player === 1 ? '#2d6a4f' : '#d95d39';

      if (dist === 2) {
        from.owner = 0;
        ctx.audio.sfx('jump', 'ink');
      } else {
        ctx.audio.sfx('click', 'wood');
      }

      to.fromOwner = 0;
      to.owner = player;
      to.anim = 1;
      state.flyers.push({
        x1: pFrom.x, y1: pFrom.y, x2: pTo.x, y2: pTo.y,
        t: 0, dur: dist === 1 ? 0.2 : 0.3, player, jump: dist === 2,
      });
      state.ripples.push({ x: pTo.x, y: pTo.y, r: lp.hexR * 0.4, maxR: lp.hexR * 2.2, alpha: 0.65, color });
      spawnParticles(pTo.x, pTo.y, color, 10);

      const opp = player === 1 ? 2 : 1;
      let converted = 0;
      for (const [dq, dr] of DIRS) {
        const nb = state.byKey.get(keyOf(to.q + dq, to.r + dr));
        if (nb && nb.owner === opp) {
          nb.fromOwner = opp;
          nb.owner = player;
          nb.anim = 1;
          converted++;
          const pn = axialToPixel(nb.q, nb.r, lp);
          spawnParticles(pn.x, pn.y, color, 12);
        }
      }
      if (converted > 0) {
        ctx.audio.sfx('score', player === 1 ? 'guzheng' : 'ink');
      }

      state.selected = null;
      state.targets.clear();
      state.turnCount++;

      const next = opp;
      const nextMoves = getAllMoves(state.cells, state.byKey, next);
      const { p1, p2, empty } = countSpores();

      if (empty === 0 || p1 === 0 || p2 === 0) {
        finishMatch();
        return;
      }
      if (nextMoves.length === 0) {
        // Hexxagon rule: blocked player forfeits all remaining empty cells to mover
        for (const c of state.cells) {
          if (!c.hole && c.owner === 0) {
            c.owner = player;
            c.anim = 1;
          }
        }
        finishMatch(next === 1 ? '无路可走，赭菌席卷余地' : '对手困死，翠苔占满全巢！');
        return;
      }

      state.turn = next;
      ctx.reportScore(p1 * 10);
      if (next === 2) {
        state.aiThinking = true;
        state.aiTimer = 0.42;
      }
      updateHud();
    }

    function finishMatch(reason = '') {
      const { p1, p2 } = countSpores();
      state.over = true;
      state.aiThinking = false;
      const margin = p1 - p2;
      const score = Math.max(0, p1 * 12 + (margin > 0 ? margin * 8 + 100 : 0));
      ctx.reportScore(score);
      if (p1 > p2) {
        state.winner = 1;
        state.banner = reason || `翠苔繁盛大胜 (${p1} : ${p2})`;
        ctx.reportState('won');
        ctx.audio.sfx('win', 'guzheng');
      } else if (p2 > p1) {
        state.winner = 2;
        state.banner = reason || `赭菌占据蜂巢 (${p1} : ${p2})`;
        ctx.reportState('gameover');
        ctx.audio.sfx('lose');
      } else {
        state.winner = 0;
        state.banner = `共生平局 (${p1} : ${p2})`;
        ctx.reportState('gameover');
        ctx.audio.sfx('bell');
      }
      updateHud();
    }

    function selectCell(cell) {
      if (!cell || cell.hole || state.over || state.turn !== 1 || state.aiThinking) return;
      if (cell.owner === 1) {
        if (state.selected === cell) {
          state.selected = null;
          state.targets.clear();
          ctx.audio.sfx('click', 'paper');
          return;
        }
        state.selected = cell;
        state.targets.clear();
        for (const { cell: nb, dist } of getNeighbors(state.byKey, cell.q, cell.r, 2)) {
          if (nb.owner === 0) state.targets.set(nb.k, dist);
        }
        ctx.audio.sfx('click', 'paper');
        return;
      }
      if (state.selected && state.targets.has(cell.k)) {
        state.history.push(snapshot());
        if (state.history.length > 20) state.history.shift();
        executeMove(state.selected, cell, state.targets.get(cell.k), 1);
      }
    }

    function pickCellAt(mx, my) {
      const lp = layoutParams();
      let best = null, bestD = lp.hexR * 0.94;
      for (const c of state.cells) {
        if (c.hole) continue;
        const p = axialToPixel(c.q, c.r, lp);
        const d = Math.hypot(mx - p.x, my - p.y);
        if (d < bestD) { bestD = d; best = c; }
      }
      return best;
    }

    const onPointerMove = (e) => {
      const rect = canvas.getBoundingClientRect();
      const c = pickCellAt(e.clientX - rect.left, e.clientY - rect.top);
      hoverKey = c ? c.k : null;
      canvas.style.cursor = c && (c.owner === 1 || (state.selected && state.targets.has(c.k))) ? 'pointer' : 'default';
    };
    const onPointerDown = (e) => {
      const rect = canvas.getBoundingClientRect();
      const c = pickCellAt(e.clientX - rect.left, e.clientY - rect.top);
      if (state.over && !c) return;
      selectCell(c);
    };
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => {
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerdown', onPointerDown);
    });

    ctx.onKey((e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', ' '].includes(e.key)) {
        e.preventDefault();
        const playable = state.cells.filter((c) => !c.hole);
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') cursorIdx = (cursorIdx + 1) % playable.length;
        else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') cursorIdx = (cursorIdx - 1 + playable.length) % playable.length;
        else if (e.key === ' ' || e.key === 'Space') selectCell(playable[cursorIdx]);
        hoverKey = playable[cursorIdx]?.k || null;
      } else if (e.key === 'z' || e.key === 'Z') {
        doUndo();
      } else if (e.key === 'r' || e.key === 'R') {
        initGame();
      } else if (e.key === 'Escape') {
        state.selected = null;
        state.targets.clear();
      }
    });

    // Procedural pressed-fern herbarium corners
    function drawFernCorner(x, y, angle, scale) {
      g.save();
      g.translate(x, y);
      g.rotate(angle);
      g.scale(scale, scale);
      g.strokeStyle = 'rgba(45, 106, 79, 0.16)';
      g.fillStyle = 'rgba(45, 106, 79, 0.11)';
      g.lineWidth = 1.4;
      g.beginPath();
      g.moveTo(0, 0);
      g.quadraticCurveTo(35, -8, 92, -3);
      g.stroke();
      for (let i = 1; i <= 7; i++) {
        const px = i * 11;
        const len = (9 - i) * 3.1;
        for (const s of [-1, 1]) {
          g.beginPath();
          g.ellipse(px + 2, s * len * 0.52, len * 0.55, 3.2, s * 0.55, 0, Math.PI * 2);
          g.fill();
        }
      }
      g.restore();
    }

    function drawHexPath(x, y, r) {
      g.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i - Math.PI / 6;
        const px = x + Math.cos(a) * r;
        const py = y + Math.sin(a) * r;
        if (i === 0) g.moveTo(px, py);
        else g.lineTo(px, py);
      }
      g.closePath();
    }

    function drawSpore(x, y, r, owner, t, scale = 1) {
      const pulse = 1 + Math.sin(t * 2.4 + x * 0.03 + y * 0.03) * 0.035;
      const rad = r * 0.62 * pulse * scale;
      g.save();
      g.translate(x, y);

      // Soft watercolor bleed halo
      const halo = g.createRadialGradient(0, 0, rad * 0.2, 0, 0, rad * 1.28);
      if (owner === 1) {
        halo.addColorStop(0, 'rgba(45,106,79,0.28)');
        halo.addColorStop(1, 'rgba(45,106,79,0)');
      } else {
        halo.addColorStop(0, 'rgba(217,93,57,0.28)');
        halo.addColorStop(1, 'rgba(217,93,57,0)');
      }
      g.fillStyle = halo;
      g.beginPath();
      g.arc(0, 0, rad * 1.28, 0, Math.PI * 2);
      g.fill();

      if (owner === 1) {
        // Botanical fern/moss rosette
        for (let i = 0; i < 6; i++) {
          g.save();
          g.rotate((Math.PI / 3) * i + t * 0.15);
          g.fillStyle = i % 2 === 0 ? '#2d6a4f' : '#40916c';
          g.beginPath();
          g.ellipse(rad * 0.36, 0, rad * 0.48, rad * 0.27, 0, 0, Math.PI * 2);
          g.fill();
          g.restore();
        }
        g.fillStyle = '#74c69d';
        g.beginPath();
        g.arc(0, 0, rad * 0.38, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#f3f0e6';
        g.beginPath();
        g.arc(-rad * 0.12, -rad * 0.12, rad * 0.13, 0, Math.PI * 2);
        g.fill();
      } else {
        // Terracotta coral mushroom spore cap
        const cap = g.createRadialGradient(-rad * 0.25, -rad * 0.25, rad * 0.1, 0, 0, rad);
        cap.addColorStop(0, '#f08a5d');
        cap.addColorStop(0.65, '#d95d39');
        cap.addColorStop(1, '#9e361b');
        g.fillStyle = cap;
        g.beginPath();
        g.arc(0, 0, rad * 0.88, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = 'rgba(74,30,18,0.45)';
        g.lineWidth = 1.2;
        g.stroke();
        // Organic cream spore speckles
        g.fillStyle = 'rgba(243,240,230,0.82)';
        const spots = [[-0.28, -0.2, 0.17], [0.24, -0.18, 0.14], [0.05, 0.26, 0.15], [-0.3, 0.22, 0.1]];
        for (const [sx, sy, sr] of spots) {
          g.beginPath();
          g.arc(sx * rad, sy * rad, sr * rad, 0, Math.PI * 2);
          g.fill();
        }
      }
      g.restore();
    }

    function drawBackground() {
      // Warm cotton watercolor paper (#f3f0e6)
      const bg = g.createRadialGradient(W * 0.5, H * 0.45, 30, W * 0.5, H * 0.5, Math.max(W, H) * 0.72);
      bg.addColorStop(0, '#f7f4ec');
      bg.addColorStop(0.7, '#f3f0e6');
      bg.addColorStop(1, '#e6dfd0');
      g.fillStyle = bg;
      g.fillRect(0, 0, W, H);

      // Subtle botanical watercolor corner washes
      const w1 = g.createRadialGradient(0, 0, 10, 0, 0, Math.min(W, H) * 0.45);
      w1.addColorStop(0, 'rgba(45,106,79,0.11)');
      w1.addColorStop(1, 'rgba(45,106,79,0)');
      g.fillStyle = w1;
      g.fillRect(0, 0, W, H);

      const w2 = g.createRadialGradient(W, H, 10, W, H, Math.min(W, H) * 0.45);
      w2.addColorStop(0, 'rgba(217,93,57,0.11)');
      w2.addColorStop(1, 'rgba(217,93,57,0)');
      g.fillStyle = w2;
      g.fillRect(0, 0, W, H);

      // Herbarium hairline frame
      g.strokeStyle = 'rgba(110, 94, 74, 0.28)';
      g.lineWidth = 1;
      g.strokeRect(10, 10, W - 20, H - 20);

      drawFernCorner(18, 22, 0.42, 0.9);
      drawFernCorner(W - 18, H - 22, Math.PI + 0.42, 0.9);
    }

    function drawTopBar() {
      const { p1, p2 } = countSpores();
      const total = Math.max(1, p1 + p2);
      const barW = Math.min(340, W - 150);
      const bx = (W - barW) / 2;
      const by = 22;

      // Balance bar
      g.save();
      g.fillStyle = 'rgba(92, 78, 62, 0.14)';
      g.beginPath();
      g.roundRect(bx, by, barW, 12, 6);
      g.fill();
      const w1 = (p1 / total) * barW;
      g.fillStyle = '#2d6a4f';
      g.beginPath();
      g.roundRect(bx, by, Math.max(6, w1), 12, [6, w1 >= barW - 2 ? 6 : 0, w1 >= barW - 2 ? 6 : 0, 6]);
      g.fill();
      g.fillStyle = '#d95d39';
      g.beginPath();
      g.roundRect(bx + w1, by, Math.max(6, barW - w1), 12, [w1 <= 2 ? 6 : 0, 6, 6, w1 <= 2 ? 6 : 0]);
      g.fill();

      g.font = '700 14px "Georgia", "Songti SC", serif';
      g.textBaseline = 'middle';
      g.textAlign = 'right';
      g.fillStyle = '#2d6a4f';
      g.fillText(`翠苔 ${p1}`, bx - 10, by + 6);
      g.textAlign = 'left';
      g.fillStyle = '#d95d39';
      g.fillText(`${p2} 赭菌`, bx + barW + 10, by + 6);

      g.textAlign = 'center';
      g.font = 'italic 11px "Georgia", serif';
      g.fillStyle = 'rgba(74, 63, 53, 0.62)';
      g.fillText(
        state.over ? state.banner : (state.turn === 1 ? '近邻格分裂繁衍 · 两格跳跃同化敌孢' : '赭菌孢子正在推演蔓延...'),
        W / 2, by + 24
      );
      g.restore();
    }

    const doResize = () => {
      const s = resize();
      W = s.w; H = s.h;
    };
    doResize();
    ctx.onResize(doResize);
    initGame();

    ctx.raf((dt, t) => {
      // AI turn timing
      if (state.aiThinking && !state.over) {
        state.aiTimer -= dt;
        if (state.aiTimer <= 0) {
          state.aiThinking = false;
          const move = chooseAIMove(state.cells, state.byKey, hardAI);
          if (move) executeMove(move.from, move.to, move.dist, 2);
          else finishMatch('对手无子可移，翠苔大胜！');
        }
      }

      // Animate cells, flyers, ripples, particles
      for (const c of state.cells) {
        if (c.anim > 0) c.anim = Math.max(0, c.anim - dt * 3.4);
      }
      for (let i = state.flyers.length - 1; i >= 0; i--) {
        state.flyers[i].t += dt;
        if (state.flyers[i].t >= state.flyers[i].dur) state.flyers.splice(i, 1);
      }
      for (let i = state.ripples.length - 1; i >= 0; i--) {
        const rp = state.ripples[i];
        rp.r += (rp.maxR - rp.r) * Math.min(1, dt * 7);
        rp.alpha -= dt * 1.4;
        if (rp.alpha <= 0) state.ripples.splice(i, 1);
      }
      for (let i = state.particles.length - 1; i >= 0; i--) {
        const p = state.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.94; p.vy *= 0.94;
        p.life -= dt;
        if (p.life <= 0) state.particles.splice(i, 1);
      }

      drawBackground();
      drawTopBar();

      const lp = layoutParams();
      // Draw hex board
      for (const c of state.cells) {
        const { x, y } = axialToPixel(c.q, c.r, lp);
        const r = lp.hexR * 0.93;
        drawHexPath(x, y, r);

        if (c.hole) {
          g.fillStyle = 'rgba(138, 122, 102, 0.22)';
          g.fill();
          g.strokeStyle = 'rgba(120, 106, 88, 0.35)';
          g.lineWidth = 1;
          g.stroke();
          // Pebble contour inside hole
          g.beginPath();
          g.ellipse(x, y, r * 0.42, r * 0.3, 0.4, 0, Math.PI * 2);
          g.fillStyle = 'rgba(128, 115, 98, 0.25)';
          g.fill();
          continue;
        }

        const targetDist = state.targets.get(c.k);
        const isSel = state.selected === c;
        const isHover = hoverKey === c.k;

        if (isSel) g.fillStyle = 'rgba(45, 106, 79, 0.25)';
        else if (targetDist === 1) g.fillStyle = isHover ? 'rgba(64, 145, 108, 0.38)' : 'rgba(64, 145, 108, 0.22)';
        else if (targetDist === 2) g.fillStyle = isHover ? 'rgba(217, 142, 57, 0.36)' : 'rgba(217, 142, 57, 0.17)';
        else g.fillStyle = isHover ? 'rgba(255, 253, 248, 0.95)' : 'rgba(252, 249, 241, 0.78)';
        g.fill();

        g.strokeStyle = isSel
          ? '#2d6a4f'
          : targetDist === 1
            ? 'rgba(45, 106, 79, 0.85)'
            : targetDist === 2
              ? 'rgba(205, 112, 42, 0.85)'
              : 'rgba(126, 110, 90, 0.42)';
        g.lineWidth = isSel ? 2.4 : targetDist ? 1.8 : 1.1;
        g.stroke();

        // Target hint badge
        if (targetDist === 1) {
          g.fillStyle = 'rgba(45, 106, 79, 0.65)';
          g.beginPath();
          g.arc(x, y, lp.hexR * 0.16, 0, Math.PI * 2);
          g.fill();
        } else if (targetDist === 2) {
          g.strokeStyle = 'rgba(205, 112, 42, 0.72)';
          g.lineWidth = 1.6;
          g.beginPath();
          g.arc(x, y, lp.hexR * 0.22, 0, Math.PI * 2);
          g.stroke();
        }

        if (c.owner) {
          const bounce = c.anim > 0 ? 1 + Math.sin(c.anim * Math.PI) * 0.28 : 1;
          drawSpore(x, y, lp.hexR, c.owner, t, bounce);
        }
      }

      // Flying spore arcs
      for (const f of state.flyers) {
        const u = Math.min(1, f.t / f.dur);
        const ease = u * (2 - u);
        const x = f.x1 + (f.x2 - f.x1) * ease;
        const y = f.y1 + (f.y2 - f.y1) * ease - (f.jump ? Math.sin(u * Math.PI) * lp.hexR * 1.1 : 0);
        drawSpore(x, y, lp.hexR, f.player, t, 1 + (f.jump ? Math.sin(u * Math.PI) * 0.25 : 0));
      }

      // Ripples & pollen particles
      for (const rp of state.ripples) {
        g.save();
        g.globalAlpha = Math.max(0, rp.alpha);
        g.strokeStyle = rp.color;
        g.lineWidth = 2;
        g.beginPath();
        g.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
        g.stroke();
        g.restore();
      }
      for (const p of state.particles) {
        g.save();
        g.globalAlpha = Math.max(0, p.life / p.maxLife);
        g.fillStyle = p.color;
        g.beginPath();
        g.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }

      // Game over watercolor parchment medallion
      if (state.over) {
        g.save();
        const bw = Math.min(340, W - 40), bh = 96;
        const bx = (W - bw) / 2, by = (H - bh) / 2;
        g.fillStyle = 'rgba(243, 240, 230, 0.94)';
        g.strokeStyle = state.winner === 1 ? '#2d6a4f' : '#d95d39';
        g.lineWidth = 2.5;
        g.beginPath();
        g.roundRect(bx, by, bw, bh, 14);
        g.fill();
        g.stroke();
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillStyle = state.winner === 1 ? '#2d6a4f' : '#b84222';
        g.font = '700 21px "Georgia", "Songti SC", serif';
        g.fillText(state.winner === 1 ? '🌿 翠苔胜出' : state.winner === 2 ? '🍄 赭菌占巢' : '⚖ 共生平局', W / 2, by + 35);
        g.fillStyle = '#4a3f35';
        g.font = '13px "Georgia", "Songti SC", serif';
        g.fillText(`${state.banner} · 点击下方「重新开局」再来一盘`, W / 2, by + 67);
        g.restore();
      }
    });

    return {
      restart: () => initGame(),
      destroy: () => {},
    };
  },
};
