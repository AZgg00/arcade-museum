// g029 - 极地声纳海战棋 (Sonar Battleship)
// Style: 潜艇声纳雷达屏 | Palette: #061c1a, #2dd4bf, #f97316

const N = 10;
const COLS = 'ABCDEFGHIJ';
const FLEET_SPEC = [
  { id: 0, name: '航母', code: 'CV', len: 5 },
  { id: 1, name: '战列舰', code: 'BB', len: 4 },
  { id: 2, name: '巡洋舰', code: 'CA', len: 3 },
  { id: 3, name: '潜艇', code: 'SS', len: 3 },
  { id: 4, name: '驱逐舰', code: 'DD', len: 2 },
];

function makeGrid(val = 0) {
  return Array.from({ length: N }, () => Array(N).fill(val));
}

function canPlace(ships, ignoreId, r, c, len, horiz) {
  const dr = horiz ? 0 : 1, dc = horiz ? 1 : 0;
  if (r < 0 || c < 0 || r + dr * (len - 1) >= N || c + dc * (len - 1) >= N) return false;
  const occ = new Set();
  for (const s of ships) {
    if (!s.placed || s.id === ignoreId) continue;
    for (const [sr, sc] of s.cells) occ.add(sr * N + sc);
  }
  for (let i = 0; i < len; i++) {
    if (occ.has((r + dr * i) * N + (c + dc * i))) return false;
  }
  return true;
}

function placeShipCells(r, c, len, horiz) {
  const out = [];
  for (let i = 0; i < len; i++) out.push([r + (horiz ? 0 : i), c + (horiz ? i : 0)]);
  return out;
}

function generateRandomFleet() {
  const ships = FLEET_SPEC.map((spec) => ({
    ...spec, placed: false, r: 0, c: 0, horiz: true, cells: [], hits: 0, sunk: false,
  }));
  for (const s of ships) {
    for (let tries = 0; tries < 200; tries++) {
      const horiz = Math.random() < 0.5;
      const r = Math.floor(Math.random() * (horiz ? N : N - s.len + 1));
      const c = Math.floor(Math.random() * (horiz ? N - s.len + 1 : N));
      if (canPlace(ships, s.id, r, c, s.len, horiz)) {
        s.r = r; s.c = c; s.horiz = horiz;
        s.cells = placeShipCells(r, c, s.len, horiz);
        s.placed = true;
        break;
      }
    }
  }
  return ships;
}

// Hunt-Target + Probability Density Naval AI
function chooseAIShot(shotsGrid, playerShips, activeHits) {
  const inBounds = (r, c) => r >= 0 && r < N && c >= 0 && c < N && shotsGrid[r][c] === 0;

  // TARGET MODE: finish off any unsunk hit cluster
  if (activeHits.length > 0) {
    const candidates = [];
    if (activeHits.length >= 2) {
      // Check collinear runs along rows or columns
      for (const [r, c] of activeHits) {
        const hasHoriz = activeHits.some(([r2, c2]) => r2 === r && Math.abs(c2 - c) === 1);
        const hasVert = activeHits.some(([r2, c2]) => c2 === c && Math.abs(r2 - r) === 1);
        if (hasHoriz) {
          if (inBounds(r, c - 1)) candidates.push([r, c - 1, 10]);
          if (inBounds(r, c + 1)) candidates.push([r, c + 1, 10]);
        }
        if (hasVert) {
          if (inBounds(r - 1, c)) candidates.push([r - 1, c, 10]);
          if (inBounds(r + 1, c)) candidates.push([r + 1, c, 10]);
        }
      }
    }
    if (!candidates.length) {
      for (const [r, c] of activeHits) {
        for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
          if (inBounds(r + dr, c + dc)) candidates.push([r + dr, c + dc, 5]);
        }
      }
    }
    if (candidates.length) {
      // Prefer highest-weight candidate with slight randomness
      candidates.sort((a, b) => b[2] - a[2]);
      const topW = candidates[0][2];
      const top = candidates.filter((x) => x[2] === topW);
      const pick = top[Math.floor(Math.random() * top.length)];
      return [pick[0], pick[1]];
    }
  }

  // HUNT MODE: exact probability density heatmap over remaining unsunk player ship lengths
  const heat = makeGrid(0);
  const aliveLens = playerShips.filter((s) => !s.sunk).map((s) => s.len);
  for (const len of aliveLens) {
    for (let r = 0; r < N; r++) {
      for (let c = 0; c <= N - len; c++) {
        let ok = true;
        for (let i = 0; i < len; i++) {
          if (shotsGrid[r][c + i] !== 0) { ok = false; break; }
        }
        if (ok) for (let i = 0; i < len; i++) heat[r][c + i] += 1;
      }
    }
    for (let c = 0; c < N; c++) {
      for (let r = 0; r <= N - len; r++) {
        let ok = true;
        for (let i = 0; i < len; i++) {
          if (shotsGrid[r + i][c] !== 0) { ok = false; break; }
        }
        if (ok) for (let i = 0; i < len; i++) heat[r + i][c] += 1;
      }
    }
  }

  let bestScore = -1;
  let bestCells = [];
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      if (shotsGrid[r][c] !== 0) continue;
      // Subtle checkerboard tie-breaker
      const sc = heat[r][c] * 10 + ((r + c) % 2 === 0 ? 1 : 0);
      if (sc > bestScore) { bestScore = sc; bestCells = [[r, c]]; }
      else if (sc === bestScore) bestCells.push([r, c]);
    }
  }
  return bestCells[Math.floor(Math.random() * bestCells.length)];
}

export default {
  id: 'g029',
  mount(container, ctx) {
    container.style.position = 'relative';
    container.style.userSelect = 'none';
    const { canvas, ctx: g, resize } = ctx.utils.createHiDPICanvas(container);
    let W = 640, H = 480;

    // Submarine sonar tactical console bar
    const bar = document.createElement('div');
    bar.style.cssText = 'position:absolute;left:10px;right:10px;bottom:8px;display:flex;justify-content:center;gap:7px;flex-wrap:wrap;pointer-events:none;z-index:2;';
    const mkBtn = (label, accent, onClick) => {
      const b = document.createElement('button');
      b.textContent = label;
      const border = accent ? '#f97316' : '#2dd4bf';
      const color = accent ? '#fed7aa' : '#99f6e4';
      b.style.cssText = `pointer-events:auto;background:rgba(6,28,26,0.92);color:${color};border:1.5px solid ${border};border-radius:4px;padding:5px 11px;font:700 11.5px ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:0.4px;cursor:pointer;box-shadow:0 0 10px rgba(45,212,191,0.16);transition:background 0.15s;`;
      b.onmouseenter = () => { b.style.background = accent ? 'rgba(249,115,22,0.22)' : 'rgba(45,212,191,0.2)'; };
      b.onmouseleave = () => { b.style.background = 'rgba(6,28,26,0.92)'; };
      b.onclick = () => { ctx.audio.sfx('click', 'lcd'); onClick(); };
      bar.appendChild(b);
      return b;
    };

    let state = null;
    let hover = { board: null, r: -1, c: -1 };
    let cursor = { r: 4, c: 4 };

    const btnRandom = mkBtn('随机布阵', false, () => {
      if (state.phase !== 'setup') return;
      state.playerShips = generateRandomFleet();
      state.holdingId = null;
      state.log = '舰队已按极地隐蔽阵型重新部署 · 点击「开始作战」或直接瞄准右盘开火';
      syncUI();
    });
    const btnClear = mkBtn('手动重摆', false, () => {
      if (state.phase !== 'setup') return;
      for (const s of state.playerShips) { s.placed = false; s.cells = []; }
      state.holdingId = 0;
      state.log = '点击左侧海域依次部署舰艇 · 按 R 或右键旋转方向';
      syncUI();
    });
    const btnRotate = mkBtn('旋转 (R)', false, () => toggleOrientation());
    const btnStart = mkBtn('开始作战 ▶', true, () => startCombat());
    const btnSonar = mkBtn('', false, () => toggleSonarMode());
    mkBtn('重新演习', false, () => initGame());
    container.appendChild(bar);
    ctx.addCleanup(() => bar.remove());

    function toggleOrientation() {
      if (state.phase !== 'setup') return;
      state.horiz = !state.horiz;
      syncUI();
    }

    function toggleSonarMode() {
      if (state.phase !== 'combat' || state.over || state.aiPending) return;
      if (state.sonarCharges <= 0) {
        ctx.audio.sfx('error');
        state.log = '主动声纳电池已耗尽！';
        return;
      }
      state.sonarMode = !state.sonarMode;
      state.log = state.sonarMode ? '主动声纳就绪：点击敌方海域扫描 3×3 扇区敌舰信号' : '已切换为主炮齐射模式';
      syncUI();
    }

    function syncUI() {
      const setup = state.phase === 'setup';
      const allPlaced = state.playerShips.every((s) => s.placed);
      btnRandom.style.display = setup ? '' : 'none';
      btnClear.style.display = setup ? '' : 'none';
      btnRotate.style.display = setup ? '' : 'none';
      btnRotate.textContent = `方向：${state.horiz ? '横向 →' : '纵向 ↓'} (R)`;
      btnStart.style.display = setup ? '' : 'none';
      btnStart.disabled = !allPlaced;
      btnStart.style.opacity = allPlaced ? '1' : '0.4';

      btnSonar.style.display = !setup ? '' : 'none';
      btnSonar.textContent = state.sonarMode
        ? `📡 声纳扫描中 (${state.sonarCharges})`
        : `📡 声纳探测 (${state.sonarCharges})`;
      btnSonar.style.borderColor = state.sonarMode ? '#f97316' : '#2dd4bf';
      btnSonar.style.color = state.sonarMode ? '#fdba74' : '#99f6e4';

      const pAlive = state.playerShips.filter((s) => !s.sunk).length;
      const eAlive = state.enemyShips.filter((s) => !s.sunk).length;
      if (setup) {
        ctx.setHudInfo(`布阵阶段 · 点击我方舰艇可移动，或直接点击右盘开火`);
      } else {
        ctx.setHudInfo(`我舰 ${pAlive}/5 · 敌舰 ${eAlive}/5 · 命中率 ${state.shotsFired ? Math.round((state.playerHits / state.shotsFired) * 100) : 0}%`);
      }
    }

    function initGame() {
      state = {
        phase: 'setup', // 'setup' | 'combat'
        playerShips: generateRandomFleet(),
        enemyShips: generateRandomFleet(),
        playerShots: makeGrid(0), // shots fired by player onto enemy grid: 0=unshot, 1=miss, 2=hit
        aiShots: makeGrid(0),     // shots fired by AI onto player grid
        aiActiveHits: [],
        holdingId: null,
        horiz: true,
        turn: 'player',
        aiPending: false,
        aiTimer: 0,
        shotsFired: 0,
        playerHits: 0,
        score: 0,
        sonarCharges: 2,
        sonarMode: false,
        sonarPings: [], // { r, c, count, life, maxLife }
        ripples: [],
        particles: [],
        sweepAngle: 0,
        over: false,
        winner: null,
        log: '已预布标准舰阵：点击左盘舰艇调整位置，或点击右盘海域立即开火！',
      };
      ctx.reportState('playing');
      ctx.reportScore(0);
      syncUI();
    }

    function startCombat() {
      if (!state.playerShips.every((s) => s.placed)) {
        ctx.audio.sfx('error');
        state.log = '请先将全部 5 艘战舰部署至我方海域！';
        return;
      }
      state.phase = 'combat';
      state.holdingId = null;
      state.log = '声纳上线！点击右侧敌方海域坐标发射鱼雷';
      ctx.audio.playTone(880, 0.25, 'sine', 0.22);
      syncUI();
    }

    function computeLayout() {
      const topPad = 50, botPad = 50;
      const availW = Math.max(280, W - 28);
      const availH = Math.max(200, H - topPad - botPad);
      const stacked = W < 600 && H > W * 0.95;

      if (stacked) {
        const gap = 26;
        const maxBoardH = (availH - gap) / 2;
        const cell = Math.max(12, Math.floor(Math.min((availW - 22) / N, (maxBoardH - 22) / N)));
        const size = cell * N;
        const bx = Math.floor((W - size) / 2) + 8;
        const y1 = Math.floor(topPad + 16);
        const y2 = Math.floor(y1 + size + gap + 12);
        return { cell, size, left: { x: bx, y: y1 }, right: { x: bx, y: y2 }, stacked: true };
      }
      const gap = Math.max(24, Math.min(48, W * 0.05));
      const cell = Math.max(14, Math.floor(Math.min((availW - gap - 36) / (N * 2), (availH - 28) / N, 34)));
      const size = cell * N;
      const totalW = size * 2 + gap;
      const lx = Math.floor((W - totalW) / 2) + 8;
      const rx = lx + size + gap;
      const by = Math.floor(topPad + (availH - size) / 2) + 6;
      return { cell, size, left: { x: lx, y: by }, right: { x: rx, y: by }, stacked: false };
    }

    function cellCenter(boardRect, cell, r, c) {
      return { x: boardRect.x + (c + 0.5) * cell, y: boardRect.y + (r + 0.5) * cell };
    }

    function spawnEffect(x, y, hit, sunk) {
      state.ripples.push({
        x, y, r: 4, maxR: sunk ? 68 : hit ? 38 : 26,
        alpha: 0.9, color: hit ? '#f97316' : '#2dd4bf',
      });
      const count = sunk ? 28 : hit ? 16 : 8;
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = (hit ? 40 : 18) + Math.random() * (sunk ? 110 : 65);
        state.particles.push({
          x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
          r: hit ? 2 + Math.random() * 3.2 : 1.5 + Math.random() * 2,
          life: 0.4 + Math.random() * 0.45,
          color: hit ? (Math.random() < 0.4 ? '#fde047' : '#f97316') : '#2dd4bf',
        });
      }
    }

    function shipAt(ships, r, c) {
      for (const s of ships) {
        if (!s.placed) continue;
        for (const [sr, sc] of s.cells) {
          if (sr === r && sc === c) return s;
        }
      }
      return null;
    }

    function triggerSonarPulse(r, c) {
      let count = 0;
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const rr = r + dr, cc = c + dc;
          if (rr < 0 || rr >= N || cc < 0 || cc >= N) continue;
          if (state.playerShots[rr][cc] === 0 && shipAt(state.enemyShips, rr, cc)) count++;
        }
      }
      state.sonarCharges--;
      state.sonarMode = false;
      state.sonarPings.push({ r, c, count, life: 7.5, maxLife: 7.5 });
      const lay = computeLayout();
      const pt = cellCenter(lay.right, lay.cell, r, c);
      state.ripples.push({ x: pt.x, y: pt.y, r: 4, maxR: lay.cell * 2.2, alpha: 0.95, color: '#2dd4bf' });
      ctx.audio.playTone(1380, 0.32, 'sine', 0.25);
      ctx.setTimeout(() => ctx.audio.playTone(1380, 0.2, 'sine', 0.12), 180);
      state.log = `📡 声纳回波 [${COLS[c]}${r + 1}] 3×3 扇区检测到 ${count} 个未命中敌舰信号！`;
      syncUI();
    }

    function fireAtEnemy(r, c) {
      if (state.over || state.aiPending) return;
      if (state.phase === 'setup') {
        if (!state.playerShips.every((s) => s.placed)) {
          state.log = '请先部署完所有战舰再开火！';
          ctx.audio.sfx('error');
          return;
        }
        startCombat();
      }
      if (state.sonarMode) {
        triggerSonarPulse(r, c);
        return;
      }
      if (state.playerShots[r][c] !== 0) return;

      const lay = computeLayout();
      const pt = cellCenter(lay.right, lay.cell, r, c);
      const target = shipAt(state.enemyShips, r, c);
      state.shotsFired++;

      if (target) {
        state.playerShots[r][c] = 2;
        state.playerHits++;
        target.hits++;
        let sunk = false;
        if (target.hits >= target.len) {
          target.sunk = true;
          sunk = true;
          state.score += 120 + target.len * 15;
          state.log = `💥 命中并击沉敌方【${target.name}】！`;
          ctx.audio.sfx('explosion');
          ctx.audio.playTone(620, 0.18, 'triangle', 0.24, 920);
        } else {
          state.score += 40;
          state.log = `🔥 [${COLS[c]}${r + 1}] 命中敌舰目标！`;
          ctx.audio.sfx('explosion');
        }
        spawnEffect(pt.x, pt.y, true, sunk);
        ctx.reportScore(state.score);

        if (state.enemyShips.every((s) => s.sunk)) {
          const accBonus = Math.round((state.playerHits / Math.max(1, state.shotsFired)) * 300);
          const survBonus = state.playerShips.reduce((acc, s) => acc + (s.len - s.hits) * 18, 0);
          state.score += 250 + accBonus + survBonus;
          state.over = true;
          state.winner = 'player';
          state.log = `🏆 敌方极地舰队全数歼灭！总分 ${state.score}`;
          ctx.reportScore(state.score);
          ctx.reportState('won');
          ctx.audio.sfx('win');
          syncUI();
          return;
        }
      } else {
        state.playerShots[r][c] = 1;
        state.log = `🌊 [${COLS[c]}${r + 1}] 未命中，敌方潜艇准备反击...`;
        spawnEffect(pt.x, pt.y, false, false);
        ctx.audio.playTone(320, 0.12, 'sine', 0.16, 160);
      }

      state.aiPending = true;
      state.aiTimer = 0.48;
      syncUI();
    }

    function executeAITurn() {
      const [r, c] = chooseAIShot(state.aiShots, state.playerShips, state.aiActiveHits);
      const lay = computeLayout();
      const pt = cellCenter(lay.left, lay.cell, r, c);
      const hitShip = shipAt(state.playerShips, r, c);

      if (hitShip) {
        state.aiShots[r][c] = 2;
        hitShip.hits++;
        state.aiActiveHits.push([r, c]);
        let sunk = false;
        if (hitShip.hits >= hitShip.len) {
          hitShip.sunk = true;
          sunk = true;
          const sunkSet = new Set(hitShip.cells.map(([sr, sc]) => sr * N + sc));
          state.aiActiveHits = state.aiActiveHits.filter(([hr, hc]) => !sunkSet.has(hr * N + hc));
          state.log = `⚠ 警报！我方【${hitShip.name}】在 [${COLS[c]}${r + 1}] 沉没！`;
          ctx.audio.sfx('explosion');
        } else {
          state.log = `⚠ 敌方猎杀火炮命中我舰 [${COLS[c]}${r + 1}]！`;
          ctx.audio.sfx('hit');
        }
        spawnEffect(pt.x, pt.y, true, sunk);

        if (state.playerShips.every((s) => s.sunk)) {
          state.over = true;
          state.winner = 'ai';
          state.log = '💀 我方舰队全军覆没 · 点击「重新演习」再战极海';
          ctx.reportState('gameover');
          ctx.audio.sfx('lose');
        }
      } else {
        state.aiShots[r][c] = 1;
        spawnEffect(pt.x, pt.y, false, false);
        ctx.audio.playTone(260, 0.1, 'sine', 0.12, 140);
      }
      syncUI();
    }

    function handleLeftGridClick(r, c) {
      if (state.phase !== 'setup') return;
      if (state.holdingId !== null) {
        const s = state.playerShips[state.holdingId];
        if (canPlace(state.playerShips, s.id, r, c, s.len, state.horiz)) {
          s.r = r; s.c = c; s.horiz = state.horiz;
          s.cells = placeShipCells(r, c, s.len, state.horiz);
          s.placed = true;
          ctx.audio.sfx('click', 'wood');
          const nextUnplaced = state.playerShips.find((sh) => !sh.placed);
          state.holdingId = nextUnplaced ? nextUnplaced.id : null;
          state.log = state.holdingId !== null
            ? `请部署【${state.playerShips[state.holdingId].name}】(${state.playerShips[state.holdingId].len}格) · R键旋转`
            : '全部舰艇就位！点击「开始作战」或直接瞄准右盘开火';
          syncUI();
        } else {
          ctx.audio.sfx('error');
        }
        return;
      }
      // Pick up an existing ship to relocate it
      const existing = shipAt(state.playerShips, r, c);
      if (existing) {
        existing.placed = false;
        existing.cells = [];
        state.holdingId = existing.id;
        state.horiz = existing.horiz;
        ctx.audio.sfx('click', 'lcd');
        state.log = `正在移动【${existing.name}】(${existing.len}格) · 按 R 或右键旋转，左键放置`;
        syncUI();
      }
    }

    function hitBoard(mx, my) {
      const lay = computeLayout();
      for (const [name, rect] of [['left', lay.left], ['right', lay.right]]) {
        if (mx >= rect.x && mx < rect.x + lay.size && my >= rect.y && my < rect.y + lay.size) {
          return {
            board: name,
            r: Math.floor((my - rect.y) / lay.cell),
            c: Math.floor((mx - rect.x) / lay.cell),
          };
        }
      }
      return { board: null, r: -1, c: -1 };
    }

    const onMove = (e) => {
      const rect = canvas.getBoundingClientRect();
      hover = hitBoard(e.clientX - rect.left, e.clientY - rect.top);
      canvas.style.cursor = hover.board ? 'crosshair' : 'default';
    };
    const onDown = (e) => {
      if (e.button === 2) {
        toggleOrientation();
        return;
      }
      const rect = canvas.getBoundingClientRect();
      const h = hitBoard(e.clientX - rect.left, e.clientY - rect.top);
      if (h.board === 'left') handleLeftGridClick(h.r, h.c);
      else if (h.board === 'right') {
        cursor = { r: h.r, c: h.c };
        fireAtEnemy(h.r, h.c);
      }
    };
    const onCtxMenu = (e) => { e.preventDefault(); toggleOrientation(); };

    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('contextmenu', onCtxMenu);
    ctx.addCleanup(() => {
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('contextmenu', onCtxMenu);
    });

    ctx.onKey((e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
        e.preventDefault();
        if (state.phase === 'setup' && e.key === ' ') { toggleOrientation(); return; }
        if (e.key === 'ArrowUp') cursor.r = (cursor.r + N - 1) % N;
        else if (e.key === 'ArrowDown') cursor.r = (cursor.r + 1) % N;
        else if (e.key === 'ArrowLeft') cursor.c = (cursor.c + N - 1) % N;
        else if (e.key === 'ArrowRight') cursor.c = (cursor.c + 1) % N;
        else if (e.key === ' ') fireAtEnemy(cursor.r, cursor.c);
      } else if (e.key === 'Enter' && state.phase === 'combat') {
        fireAtEnemy(cursor.r, cursor.c);
      } else if (e.key === 'r' || e.key === 'R') {
        toggleOrientation();
      } else if (e.key === 's' || e.key === 'S') {
        toggleSonarMode();
      }
    });

    function drawShipHull(rect, cell, s, isEnemy, ghostColor = null) {
      const pad = Math.max(2, cell * 0.14);
      const x = rect.x + s.c * cell + pad;
      const y = rect.y + s.r * cell + pad;
      const w = (s.horiz ? s.len * cell : cell) - pad * 2;
      const h = (s.horiz ? cell : s.len * cell) - pad * 2;
      const rad = Math.min(w, h) * 0.45;

      g.save();
      g.fillStyle = ghostColor
        || (s.sunk ? 'rgba(249, 115, 22, 0.24)' : isEnemy ? 'rgba(249, 115, 22, 0.18)' : 'rgba(45, 212, 191, 0.24)');
      g.strokeStyle = ghostColor
        ? ghostColor.replace('0.28', '0.95')
        : (s.sunk ? '#f97316' : '#2dd4bf');
      g.lineWidth = s.sunk ? 2 : 1.6;
      if (s.sunk) g.setLineDash([4, 3]);
      g.beginPath();
      g.roundRect(x, y, w, h, rad);
      g.fill();
      g.stroke();
      g.setLineDash([]);

      // Superstructure bridge detail
      if (!ghostColor) {
        g.fillStyle = s.sunk ? 'rgba(249,115,22,0.55)' : 'rgba(45,212,191,0.5)';
        const bw = s.horiz ? w * 0.28 : w * 0.52;
        const bh = s.horiz ? h * 0.52 : h * 0.28;
        g.fillRect(x + (w - bw) / 2, y + (h - bh) / 2, bw, bh);
      }
      g.restore();
    }

    function drawBoard(rect, cell, size, title, ships, shots, isEnemy) {
      g.save();
      // Board backdrop
      g.fillStyle = 'rgba(4, 20, 19, 0.88)';
      g.fillRect(rect.x, rect.y, size, size);

      // Polar sonar range rings & live sweep on enemy radar
      g.save();
      g.beginPath();
      g.rect(rect.x, rect.y, size, size);
      g.clip();
      const cx = rect.x + size / 2, cy = rect.y + size / 2;
      g.strokeStyle = 'rgba(45, 212, 191, 0.14)';
      g.lineWidth = 1;
      for (let k = 1; k <= 3; k++) {
        g.beginPath();
        g.arc(cx, cy, (size * 0.5 * k) / 3, 0, Math.PI * 2);
        g.stroke();
      }
      if (isEnemy) {
        const a = state.sweepAngle;
        const sweepSpan = 0.55;
        const grad = g.createRadialGradient(cx, cy, 4, cx, cy, size * 0.72);
        grad.addColorStop(0, 'rgba(45, 212, 191, 0.22)');
        grad.addColorStop(1, 'rgba(45, 212, 191, 0.03)');
        g.fillStyle = grad;
        g.beginPath();
        g.moveTo(cx, cy);
        g.arc(cx, cy, size * 0.75, a - sweepSpan, a);
        g.closePath();
        g.fill();
        g.strokeStyle = 'rgba(45, 212, 191, 0.55)';
        g.lineWidth = 1.4;
        g.beginPath();
        g.moveTo(cx, cy);
        g.lineTo(cx + Math.cos(a) * size * 0.75, cy + Math.sin(a) * size * 0.75);
        g.stroke();
      }
      g.restore();

      // Grid lines
      g.strokeStyle = 'rgba(45, 212, 191, 0.2)';
      g.lineWidth = 1;
      for (let i = 0; i <= N; i++) {
        g.beginPath();
        g.moveTo(rect.x + i * cell, rect.y);
        g.lineTo(rect.x + i * cell, rect.y + size);
        g.stroke();
        g.beginPath();
        g.moveTo(rect.x, rect.y + i * cell);
        g.lineTo(rect.x + size, rect.y + i * cell);
        g.stroke();
      }

      // Outer phosphor bezel
      g.strokeStyle = isEnemy ? 'rgba(45, 212, 191, 0.75)' : 'rgba(45, 212, 191, 0.45)';
      g.lineWidth = 1.8;
      g.strokeRect(rect.x, rect.y, size, size);

      // Coordinates & header
      g.fillStyle = '#5eead4';
      g.font = `700 ${Math.max(9, Math.floor(cell * 0.36))}px ui-monospace,monospace`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      for (let i = 0; i < N; i++) {
        g.fillText(COLS[i], rect.x + (i + 0.5) * cell, rect.y - 8);
        g.fillText(String(i + 1), rect.x - 10, rect.y + (i + 0.5) * cell);
      }
      g.font = '700 11.5px ui-monospace,monospace';
      g.fillStyle = isEnemy ? '#2dd4bf' : '#99f6e4';
      g.fillText(title, rect.x + size / 2, rect.y - 21);

      // Ships (show all on player board; show sunk or game-over on enemy board)
      for (const s of ships) {
        if (!s.placed) continue;
        if (!isEnemy || s.sunk || state.over) {
          drawShipHull(rect, cell, s, isEnemy);
        }
      }

      // Ghost preview when deploying on player board
      if (!isEnemy && state.phase === 'setup' && state.holdingId !== null && hover.board === 'left') {
        const s = state.playerShips[state.holdingId];
        const valid = canPlace(state.playerShips, s.id, hover.r, hover.c, s.len, state.horiz);
        const ghost = { r: hover.r, c: hover.c, len: s.len, horiz: state.horiz };
        drawShipHull(rect, cell, ghost, false, valid ? 'rgba(45, 212, 191, 0.28)' : 'rgba(239, 68, 68, 0.28)');
      }

      // Shots overlay (misses & thermal orange hits)
      for (let r = 0; r < N; r++) {
        for (let c = 0; c < N; c++) {
          const v = shots[r][c];
          if (!v) continue;
          const px = rect.x + (c + 0.5) * cell;
          const py = rect.y + (r + 0.5) * cell;
          if (v === 1) {
            g.fillStyle = 'rgba(45, 212, 191, 0.55)';
            g.beginPath();
            g.arc(px, py, cell * 0.14, 0, Math.PI * 2);
            g.fill();
            g.strokeStyle = 'rgba(45, 212, 191, 0.25)';
            g.lineWidth = 1;
            g.beginPath();
            g.arc(px, py, cell * 0.28, 0, Math.PI * 2);
            g.stroke();
          } else if (v === 2) {
            g.fillStyle = 'rgba(249, 115, 22, 0.28)';
            g.fillRect(rect.x + c * cell + 1, rect.y + r * cell + 1, cell - 2, cell - 2);
            g.strokeStyle = '#f97316';
            g.lineWidth = 2;
            const d = cell * 0.27;
            g.beginPath();
            g.moveTo(px - d, py - d); g.lineTo(px + d, py + d);
            g.moveTo(px + d, py - d); g.lineTo(px - d, py + d);
            g.stroke();
          }
        }
      }

      // Active sonar ping sectors on enemy board
      if (isEnemy) {
        for (const p of state.sonarPings) {
          const alpha = Math.min(1, p.life / 1.5);
          const x0 = rect.x + Math.max(0, p.c - 1) * cell;
          const y0 = rect.y + Math.max(0, p.r - 1) * cell;
          const x1 = rect.x + Math.min(N, p.c + 2) * cell;
          const y1 = rect.y + Math.min(N, p.r + 2) * cell;
          g.fillStyle = `rgba(45, 212, 191, ${0.14 * alpha})`;
          g.strokeStyle = `rgba(45, 212, 191, ${0.85 * alpha})`;
          g.lineWidth = 1.6;
          g.fillRect(x0, y0, x1 - x0, y1 - y0);
          g.strokeRect(x0, y0, x1 - x0, y1 - y0);
          g.fillStyle = p.count > 0 ? `rgba(249, 115, 22, ${alpha})` : `rgba(153, 246, 228, ${alpha})`;
          g.font = `700 ${Math.max(12, Math.floor(cell * 0.55))}px ui-monospace,monospace`;
          g.fillText(String(p.count), rect.x + (p.c + 0.5) * cell, rect.y + (p.r + 0.5) * cell);
        }

        // Hover / sonar reticle on enemy radar
        const hr = hover.board === 'right' ? hover.r : (state.phase === 'combat' ? cursor.r : -1);
        const hc = hover.board === 'right' ? hover.c : (state.phase === 'combat' ? cursor.c : -1);
        if (hr >= 0 && !state.over) {
          if (state.sonarMode) {
            const x0 = rect.x + Math.max(0, hc - 1) * cell;
            const y0 = rect.y + Math.max(0, hr - 1) * cell;
            const x1 = rect.x + Math.min(N, hc + 2) * cell;
            const y1 = rect.y + Math.min(N, hr + 2) * cell;
            g.strokeStyle = '#f97316';
            g.lineWidth = 2;
            g.strokeRect(x0, y0, x1 - x0, y1 - y0);
          } else {
            g.strokeStyle = '#f97316';
            g.lineWidth = 1.8;
            g.strokeRect(rect.x + hc * cell + 1.5, rect.y + hr * cell + 1.5, cell - 3, cell - 3);
          }
        }
      }
      g.restore();
    }

    const doResize = () => {
      const s = resize();
      W = s.w; H = s.h;
    };
    doResize();
    ctx.onResize(doResize);
    initGame();

    ctx.raf((dt) => {
      state.sweepAngle = (state.sweepAngle + dt * 1.15) % (Math.PI * 2);

      if (state.aiPending && !state.over) {
        state.aiTimer -= dt;
        if (state.aiTimer <= 0) {
          state.aiPending = false;
          executeAITurn();
        }
      }

      for (let i = state.sonarPings.length - 1; i >= 0; i--) {
        state.sonarPings[i].life -= dt;
        if (state.sonarPings[i].life <= 0) state.sonarPings.splice(i, 1);
      }
      for (let i = state.ripples.length - 1; i >= 0; i--) {
        const rp = state.ripples[i];
        rp.r += (rp.maxR - rp.r) * Math.min(1, dt * 6);
        rp.alpha -= dt * 1.35;
        if (rp.alpha <= 0) state.ripples.splice(i, 1);
      }
      for (let i = state.particles.length - 1; i >= 0; i--) {
        const p = state.particles[i];
        p.x += p.vx * dt; p.y += p.vy * dt;
        p.vx *= 0.93; p.vy *= 0.93;
        p.life -= dt;
        if (p.life <= 0) state.particles.splice(i, 1);
      }

      // Submarine CRT sonar backdrop (#061c1a)
      ctx.styles.drawCRT(g, W, H, '#082623', 'rgba(45, 212, 191, 0.045)');

      // Top telemetry banner
      g.save();
      g.fillStyle = 'rgba(45, 212, 191, 0.1)';
      g.fillRect(10, 8, W - 20, 26);
      g.strokeStyle = 'rgba(45, 212, 191, 0.35)';
      g.lineWidth = 1;
      g.strokeRect(10, 8, W - 20, 26);
      g.fillStyle = state.over ? (state.winner === 'player' ? '#5eead4' : '#fb923c') : '#ccfbf1';
      g.font = '700 12px ui-monospace,SFMono-Regular,Menlo,monospace';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(state.log, W / 2, 21);
      g.restore();

      const lay = computeLayout();
      const pAlive = state.playerShips.filter((s) => !s.sunk).length;
      const eAlive = state.enemyShips.filter((s) => !s.sunk).length;
      drawBoard(lay.left, lay.cell, lay.size, `我方极地舰队 (${pAlive}/5)`, state.playerShips, state.aiShots, false);
      drawBoard(lay.right, lay.cell, lay.size, `敌方声纳海域 (${eAlive}/5)`, state.enemyShips, state.playerShots, true);

      // Ripples & explosion particles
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
        g.globalAlpha = Math.max(0, p.life / 0.85);
        g.fillStyle = p.color;
        g.beginPath();
        g.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }

      // End-of-mission sonar overlay
      if (state.over) {
        g.save();
        const bw = Math.min(350, W - 40), bh = 96;
        const bx = (W - bw) / 2, by = (H - bh) / 2;
        g.fillStyle = 'rgba(6, 28, 26, 0.94)';
        g.strokeStyle = state.winner === 'player' ? '#2dd4bf' : '#f97316';
        g.lineWidth = 2.2;
        g.beginPath();
        g.roundRect(bx, by, bw, bh, 8);
        g.fill();
        g.stroke();
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillStyle = state.winner === 'player' ? '#2dd4bf' : '#f97316';
        g.font = '700 20px ui-monospace,monospace';
        g.fillText(state.winner === 'player' ? '⚓ 极海制海权确立' : '⚠ 舰队信号全部丢失', W / 2, by + 35);
        g.fillStyle = '#ccfbf1';
        g.font = '12.5px ui-monospace,monospace';
        const acc = state.shotsFired ? Math.round((state.playerHits / state.shotsFired) * 100) : 0;
        g.fillText(`发射 ${state.shotsFired} 轮 · 命中率 ${acc}% · 得分 ${state.score}`, W / 2, by + 68);
        g.restore();
      }
    });

    return {
      restart: () => initGame(),
      destroy: () => {},
    };
  },
};
