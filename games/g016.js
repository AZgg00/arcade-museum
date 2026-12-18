// g016 — 琥珀终端灭灯 (Amber CRT Lights Out)
// Visual Style: 1983 Amber Monochrome CRT Terminal (['#181004', '#ffb000', '#ffe082'])

const LEVELS = [
  {
    name: 'SYS-01 // 引导自检',
    size: 3,
    clicks: [[1, 1], [0, 0]],
    extraMoves: 2,
  },
  {
    name: 'SYS-02 // 十字校准',
    size: 3,
    clicks: [[0, 1], [1, 2], [2, 0]],
    extraMoves: 2,
  },
  {
    name: 'SYS-03 // 四相脉冲',
    size: 4,
    clicks: [[0, 0], [0, 3], [3, 0], [3, 3]],
    extraMoves: 2,
  },
  {
    name: 'SYS-04 // 镜像回路',
    size: 4,
    clicks: [[0, 1], [1, 2], [2, 1], [3, 2], [1, 0]],
    extraMoves: 3,
  },
  {
    name: 'SYS-05 // 矩阵谐振',
    size: 5,
    clicks: [[2, 2], [0, 2], [4, 2], [2, 0], [2, 4]],
    extraMoves: 3,
  },
  {
    name: 'SYS-06 // 菱形干扰',
    size: 5,
    clicks: [[1, 1], [1, 3], [3, 1], [3, 3], [0, 2], [4, 2]],
    extraMoves: 3,
  },
  {
    name: 'SYS-07 // 扇区过载',
    size: 5,
    clicks: [[0, 0], [1, 2], [2, 4], [3, 1], [4, 3], [2, 2], [0, 4]],
    extraMoves: 3,
  },
  {
    name: 'SYS-08 // 磁芯清零',
    size: 5,
    clicks: [[0, 1], [0, 3], [1, 0], [2, 2], [3, 4], [4, 1], [4, 3], [1, 4]],
    extraMoves: 4,
  },
  {
    name: 'SYS-09 // 量子晶格',
    size: 6,
    clicks: [[0, 0], [1, 4], [2, 2], [3, 3], [4, 1], [5, 5], [2, 5], [4, 4]],
    extraMoves: 4,
  },
  {
    name: 'SYS-10 // 主机终极清屏',
    size: 6,
    clicks: [[0, 2], [0, 5], [1, 1], [2, 3], [3, 0], [3, 4], [4, 2], [5, 1], [5, 5], [1, 4]],
    extraMoves: 4,
  },
];

// GF(2) solver for Lights Out — finds a minimum-weight solution (exact for small nullspace)
function solveLightsOutGF2(board, n) {
  const N = n * n;
  // Build augmented matrix [A | b] as arrays of BigInt bitmasks
  const rows = [];
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const idx = r * n + c;
      let mask = 0n;
      const neigh = [
        [r, c],
        [r - 1, c],
        [r + 1, c],
        [r, c - 1],
        [r, c + 1],
      ];
      for (const [nr, nc] of neigh) {
        if (nr >= 0 && nr < n && nc >= 0 && nc < n) {
          mask |= 1n << BigInt(nr * n + nc);
        }
      }
      if (board[r][c]) mask |= 1n << BigInt(N);
      rows.push(mask);
    }
  }

  const pivotCol = new Int32Array(N).fill(-1);
  let row = 0;
  for (let col = 0; col < N && row < N; col++) {
    let sel = -1;
    for (let i = row; i < N; i++) {
      if ((rows[i] >> BigInt(col)) & 1n) {
        sel = i;
        break;
      }
    }
    if (sel === -1) continue;
    const tmp = rows[row];
    rows[row] = rows[sel];
    rows[sel] = tmp;
    pivotCol[row] = col;
    for (let i = 0; i < N; i++) {
      if (i !== row && ((rows[i] >> BigInt(col)) & 1n)) {
        rows[i] ^= rows[row];
      }
    }
    row++;
  }

  // Check consistency
  for (let i = row; i < N; i++) {
    if ((rows[i] >> BigInt(N)) & 1n) return null;
  }

  const isPivot = new Uint8Array(N);
  for (let i = 0; i < row; i++) isPivot[pivotCol[i]] = 1;
  const freeCols = [];
  for (let c = 0; c < N; c++) {
    if (!isPivot[c]) freeCols.push(c);
  }

  // Particular solution (free vars = 0)
  const baseSol = new Uint8Array(N);
  for (let i = 0; i < row; i++) {
    baseSol[pivotCol[i]] = Number((rows[i] >> BigInt(N)) & 1n);
  }

  // Nullspace basis vectors
  const basis = freeCols.map((fc) => {
    const vec = new Uint8Array(N);
    vec[fc] = 1;
    for (let i = 0; i < row; i++) {
      if ((rows[i] >> BigInt(fc)) & 1n) {
        vec[pivotCol[i]] = 1;
      }
    }
    return vec;
  });

  // Search nullspace combinations (max 2^freeCols; for n<=6, freeCols <= 4)
  let bestSol = baseSol;
  let bestWeight = baseSol.reduce((a, b) => a + b, 0);
  const combos = 1 << Math.min(basis.length, 10);
  for (let m = 1; m < combos; m++) {
    const cand = baseSol.slice();
    for (let b = 0; b < basis.length && b < 10; b++) {
      if ((m >> b) & 1) {
        const bv = basis[b];
        for (let k = 0; k < N; k++) cand[k] ^= bv[k];
      }
    }
    let w = 0;
    for (let k = 0; k < N; k++) w += cand[k];
    if (w < bestWeight) {
      bestWeight = w;
      bestSol = cand;
    }
  }

  const coords = [];
  for (let k = 0; k < N; k++) {
    if (bestSol[k]) coords.push([Math.floor(k / n), k % n]);
  }
  return coords;
}

function toggleBoard(board, n, r, c) {
  const dirs = [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]];
  for (const [dr, dc] of dirs) {
    const nr = r + dr;
    const nc = c + dc;
    if (nr >= 0 && nr < n && nc >= 0 && nc < n) {
      board[nr][nc] = board[nr][nc] ? 0 : 1;
    }
  }
}

export default {
  id: 'g016',
  mount(container, ctx) {
    container.innerHTML = '';
    container.style.position = 'relative';
    container.style.width = '100%';
    container.style.height = '100%';
    container.style.overflow = 'hidden';
    container.style.background = '#181004';
    container.style.userSelect = 'none';

    const { canvas, ctx: c2d, resize } = ctx.utils.createHiDPICanvas(container);
    let W = container.clientWidth || 960;
    let H = container.clientHeight || 600;

    // Game state
    let levelIdx = 0;
    let n = 3;
    let board = [];
    let cellGlow = [];      // phosphor persistence [0..1]
    let cellFlash = [];     // impact flash [0..1]
    let history = [];
    let moves = 0;
    let par = 2;
    let maxMoves = 4;
    let totalScore = 0;
    let clearedSet = new Set();
    let hintsUsed = 0;
    let hintCell = null;    // [r, c]
    let hintTimer = 0;
    let cursor = { r: 0, c: 0, active: false };
    let hoverCell = null;
    let state = 'playing';  // 'playing' | 'level_clear' | 'failed' | 'all_clear'
    let stateTimer = 0;
    let sweepY = 0;
    let particles = [];
    let ripples = [];
    let logLines = [
      'AMBER-OS v3.83 READY.',
      'CMD: PURGE ALL PHOSPHOR NODES.',
    ];

    // Layout metrics
    let layout = {
      boardX: 0, boardY: 0, boardSize: 300, cellSize: 60, gap: 8,
      buttons: [],
      levelPills: [],
      overlayBtns: [],
    };

    function pushLog(msg) {
      logLines.push(`> ${msg}`);
      if (logLines.length > 4) logLines.shift();
    }

    function countLit() {
      let cnt = 0;
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) cnt += board[r][c];
      }
      return cnt;
    }

    function loadLevel(idx, keepScore = true) {
      levelIdx = ctx.utils.clamp(idx, 0, LEVELS.length - 1);
      const lv = LEVELS[levelIdx];
      n = lv.size;
      board = Array.from({ length: n }, () => new Array(n).fill(0));
      cellGlow = Array.from({ length: n }, () => new Array(n).fill(0));
      cellFlash = Array.from({ length: n }, () => new Array(n).fill(0));

      for (const [r, c] of lv.clicks) {
        toggleBoard(board, n, r, c);
      }
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          cellGlow[r][c] = board[r][c] ? 1 : 0;
        }
      }

      const opt = solveLightsOutGF2(board, n);
      par = opt ? opt.length : lv.clicks.length;
      maxMoves = par + lv.extraMoves;
      moves = 0;
      history = [];
      hintCell = null;
      hintTimer = 0;
      cursor = { r: Math.floor(n / 2), c: Math.floor(n / 2), active: false };
      state = 'playing';
      stateTimer = 0;
      particles = [];
      ripples = [];
      if (!keepScore) {
        totalScore = 0;
        clearedSet.clear();
        hintsUsed = 0;
      }

      ctx.reportState('playing');
      computeLayout();
      updateHud();
      pushLog(`LOAD ${lv.name} [PAR:${par} MAX:${maxMoves}]`);
    }

    function updateHud() {
      ctx.setHudInfo(`关卡 ${levelIdx + 1}/${LEVELS.length} · 步数 ${moves}/${maxMoves} · 亮灯 ${countLit()} · 得分 ${totalScore}`);
    }

    function spawnSparks(cx, cy, count = 12) {
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
        const spd = 40 + Math.random() * 110;
        particles.push({
          x: cx,
          y: cy,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          life: 0.35 + Math.random() * 0.25,
          maxLife: 0.6,
          size: 2 + Math.random() * 2.5,
        });
      }
    }

    function applyClick(r, c, isUndo = false) {
      if (state !== 'playing') return;
      if (r < 0 || r >= n || c < 0 || c >= n) return;

      toggleBoard(board, n, r, c);
      const dirs = [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]];
      for (const [dr, dc] of dirs) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= 0 && nr < n && nc >= 0 && nc < n) {
          cellFlash[nr][nc] = 1.0;
          const { cx, cy } = getCellCenter(nr, nc);
          if (!board[nr][nc]) spawnSparks(cx, cy, 7);
        }
      }

      const center = getCellCenter(r, c);
      ripples.push({ x: center.cx, y: center.cy, r: 8, maxR: layout.cellSize * 1.9, alpha: 0.9 });

      if (!isUndo) {
        history.push([r, c]);
        moves++;
        hintCell = null;
        hintTimer = 0;
        ctx.audio.sfx('click', 'retro');
        ctx.audio.playTone(320 + (r * n + c) * 14, 0.055, 'square', 0.07, 190);
        pushLog(`TOGGLE (${r + 1},${c + 1}) -> LIT:${countLit()}`);
      } else {
        ctx.audio.sfx('rim', 'retro');
        pushLog(`UNDO (${r + 1},${c + 1})`);
      }

      updateHud();

      if (countLit() === 0) {
        const effBonus = Math.max(0, (maxMoves - moves) * 40);
        const parBonus = moves <= par ? 120 : 0;
        const levelGain = 200 + n * 40 + effBonus + parBonus;
        if (!clearedSet.has(levelIdx)) {
          clearedSet.add(levelIdx);
          totalScore += levelGain;
          ctx.reportScore(totalScore);
        }
        ctx.audio.sfx('win', 'retro');
        pushLog(`SECTOR CLEAR! +${levelGain} PTS`);
        if (levelIdx === LEVELS.length - 1) {
          state = 'all_clear';
          ctx.reportState('won');
        } else {
          state = 'level_clear';
          if (clearedSet.size >= 3) ctx.reportState('won');
        }
        stateTimer = 0;
        updateHud();
      } else if (moves >= maxMoves) {
        state = 'failed';
        stateTimer = 0;
        ctx.audio.sfx('lose', 'retro');
        pushLog('ERR: STEP LIMIT EXCEEDED.');
        ctx.reportState('gameover');
        updateHud();
      }
    }

    function doUndo() {
      if (state !== 'playing' || history.length === 0) {
        ctx.audio.sfx('error', 'retro');
        return;
      }
      const [r, c] = history.pop();
      moves = Math.max(0, moves - 1);
      applyClick(r, c, true);
    }

    function doHint() {
      if (state !== 'playing') return;
      const sol = solveLightsOutGF2(board, n);
      if (sol && sol.length > 0) {
        hintCell = sol[0];
        hintTimer = 4.0;
        hintsUsed++;
        ctx.audio.sfx('bell', 'retro');
        pushLog(`DIAG HINT: NODE (${hintCell[0] + 1},${hintCell[1] + 1}) [${sol.length} LEFT]`);
      } else {
        ctx.audio.sfx('error', 'retro');
        pushLog('DIAG: NO SOLUTION FROM STATE');
      }
    }

    function getCellCenter(r, c) {
      const x = layout.boardX + c * (layout.cellSize + layout.gap);
      const y = layout.boardY + r * (layout.cellSize + layout.gap);
      return { cx: x + layout.cellSize / 2, cy: y + layout.cellSize / 2, x, y };
    }

    function computeLayout() {
      const padX = Math.max(20, W * 0.04);
      const padY = Math.max(16, H * 0.035);
      const headerH = 56;
      const footerH = 66;
      const sideW = W >= 820 ? Math.min(270, W * 0.28) : 0;

      const availW = W - padX * 2 - (sideW ? sideW + 24 : 0);
      const availH = H - padY * 2 - headerH - footerH - 20;
      const boardSize = Math.max(180, Math.min(availW, availH, 460));
      const gap = Math.max(5, Math.floor(boardSize * 0.025));
      const cellSize = (boardSize - gap * (n - 1)) / n;

      const centerAreaX = padX + (availW - boardSize) / 2;
      const boardX = sideW ? centerAreaX : (W - boardSize) / 2;
      const boardY = padY + headerH + (availH - boardSize) / 2 + 6;

      layout.boardX = boardX;
      layout.boardY = boardY;
      layout.boardSize = boardSize;
      layout.cellSize = cellSize;
      layout.gap = gap;
      layout.padX = padX;
      layout.padY = padY;
      layout.headerH = headerH;
      layout.sideW = sideW;
      layout.sideX = W - padX - sideW;
      layout.sideY = padY + headerH + 8;
      layout.sideH = H - padY * 2 - headerH - footerH - 16;

      // Bottom control buttons
      const btnY = H - padY - 46;
      const btnH = 34;
      const defs = [
        { id: 'undo', label: '[Z] 撤销', w: 94 },
        { id: 'reset', label: '[R] 重置本关', w: 112 },
        { id: 'hint', label: '[H] 终端诊断', w: 118 },
        { id: 'prev', label: '◀ 上一关', w: 88 },
        { id: 'next', label: '下一关 ▶', w: 88 },
      ];
      const totalBtnW = defs.reduce((s, b) => s + b.w, 0) + (defs.length - 1) * 10;
      let bx = Math.max(padX, (W - totalBtnW) / 2);
      layout.buttons = defs.map((d) => {
        const rect = { ...d, x: bx, y: btnY, h: btnH };
        bx += d.w + 10;
        return rect;
      });

      // Level selector pills in right sidebar (if visible)
      layout.levelPills = [];
      if (sideW > 0) {
        const cols = 5;
        const pillGap = 6;
        const innerW = sideW - 24;
        const pw = (innerW - pillGap * (cols - 1)) / cols;
        const ph = 26;
        const startY = layout.sideY + 150;
        for (let i = 0; i < LEVELS.length; i++) {
          const r = Math.floor(i / cols);
          const c = i % cols;
          layout.levelPills.push({
            idx: i,
            x: layout.sideX + 12 + c * (pw + pillGap),
            y: startY + r * (ph + pillGap),
            w: pw,
            h: ph,
          });
        }
      }
    }

    function hitRect(px, py, rect) {
      return px >= rect.x && px <= rect.x + rect.w && py >= rect.y && py <= rect.y + rect.h;
    }

    function getCanvasPoint(e) {
      const rect = canvas.getBoundingClientRect();
      return {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
      };
    }

    function cellAtPoint(px, py) {
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          const { x, y } = getCellCenter(r, c);
          if (px >= x && px <= x + layout.cellSize && py >= y && py <= y + layout.cellSize) {
            return { r, c };
          }
        }
      }
      return null;
    }

    function onPointerMove(e) {
      const p = getCanvasPoint(e);
      hoverCell = cellAtPoint(p.x, p.y);
      let overClickable = !!hoverCell && state === 'playing';
      for (const b of layout.buttons) if (hitRect(p.x, p.y, b)) overClickable = true;
      for (const pill of layout.levelPills) if (hitRect(p.x, p.y, pill)) overClickable = true;
      for (const ob of layout.overlayBtns) if (hitRect(p.x, p.y, ob)) overClickable = true;
      canvas.style.cursor = overClickable ? 'pointer' : 'default';
    }

    function onPointerDown(e) {
      if (e.button !== 0) return;
      const p = getCanvasPoint(e);

      if (state !== 'playing') {
        for (const ob of layout.overlayBtns) {
          if (hitRect(p.x, p.y, ob)) {
            ctx.audio.sfx('click', 'retro');
            if (ob.action === 'next') loadLevel(levelIdx + 1, true);
            else if (ob.action === 'retry') loadLevel(levelIdx, true);
            else if (ob.action === 'restart') loadLevel(0, false);
            return;
          }
        }
      }

      for (const b of layout.buttons) {
        if (hitRect(p.x, p.y, b)) {
          if (b.id === 'undo') doUndo();
          else if (b.id === 'reset') { ctx.audio.sfx('click', 'retro'); loadLevel(levelIdx, true); }
          else if (b.id === 'hint') doHint();
          else if (b.id === 'prev') { ctx.audio.sfx('click', 'retro'); loadLevel((levelIdx - 1 + LEVELS.length) % LEVELS.length, true); }
          else if (b.id === 'next') { ctx.audio.sfx('click', 'retro'); loadLevel((levelIdx + 1) % LEVELS.length, true); }
          return;
        }
      }

      for (const pill of layout.levelPills) {
        if (hitRect(p.x, p.y, pill)) {
          ctx.audio.sfx('click', 'retro');
          loadLevel(pill.idx, true);
          return;
        }
      }

      if (state === 'playing') {
        const hit = cellAtPoint(p.x, p.y);
        if (hit) {
          cursor = { r: hit.r, c: hit.c, active: false };
          applyClick(hit.r, hit.c);
        }
      }
    }

    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => {
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerdown', onPointerDown);
    });

    ctx.onKey((e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', ' '].includes(e.key)) {
        e.preventDefault();
      }
      if (state !== 'playing') {
        if (e.key === 'Enter' || e.key === ' ') {
          if (state === 'level_clear') loadLevel(levelIdx + 1, true);
          else if (state === 'failed') loadLevel(levelIdx, true);
          else if (state === 'all_clear') loadLevel(0, false);
        }
        return;
      }
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
        cursor.r = (cursor.r - 1 + n) % n;
        cursor.active = true;
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        cursor.r = (cursor.r + 1) % n;
        cursor.active = true;
      } else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        cursor.c = (cursor.c - 1 + n) % n;
        cursor.active = true;
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        cursor.c = (cursor.c + 1) % n;
        cursor.active = true;
      } else if (e.key === 'Enter' || e.key === ' ') {
        applyClick(cursor.r, cursor.c);
      } else if (e.key === 'z' || e.key === 'Z') {
        doUndo();
      } else if (e.key === 'r' || e.key === 'R') {
        loadLevel(levelIdx, true);
      } else if (e.key === 'h' || e.key === 'H') {
        doHint();
      }
    });

    function handleResize() {
      const s = resize();
      W = s.w;
      H = s.h;
      computeLayout();
    }
    ctx.onResize(handleResize);

    // Drawing helpers
    function drawAmberCRTBackdrop(t) {
      // Deep amber CRT tube radial gradient
      const grad = c2d.createRadialGradient(W * 0.5, H * 0.48, 30, W * 0.5, H * 0.5, Math.max(W, H) * 0.72);
      grad.addColorStop(0, '#2a1b06');
      grad.addColorStop(0.55, '#181004');
      grad.addColorStop(1, '#090501');
      c2d.fillStyle = grad;
      c2d.fillRect(0, 0, W, H);

      // Subtle CRT curved bezel border
      c2d.save();
      c2d.strokeStyle = 'rgba(255, 176, 0, 0.24)';
      c2d.lineWidth = 2;
      c2d.strokeRect(10, 10, W - 20, H - 20);
      c2d.strokeStyle = 'rgba(255, 176, 0, 0.08)';
      c2d.lineWidth = 1;
      c2d.strokeRect(15, 15, W - 30, H - 30);

      // Moving phosphor refresh bar
      const barGrad = c2d.createLinearGradient(0, sweepY - 30, 0, sweepY + 30);
      barGrad.addColorStop(0, 'rgba(255, 176, 0, 0)');
      barGrad.addColorStop(0.5, 'rgba(255, 196, 64, 0.045)');
      barGrad.addColorStop(1, 'rgba(255, 176, 0, 0)');
      c2d.fillStyle = barGrad;
      c2d.fillRect(0, sweepY - 30, W, 60);
      c2d.restore();
    }

    function drawScanlines() {
      c2d.fillStyle = 'rgba(0, 0, 0, 0.22)';
      for (let y = 0; y < H; y += 3) {
        c2d.fillRect(0, y, W, 1);
      }
      // Subtle amber phosphor edge vignette
      const vig = c2d.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, 'rgba(0,0,0,0.45)');
      c2d.fillStyle = vig;
      c2d.fillRect(0, 0, W, H);
    }

    function drawHeader(t) {
      const { padX, padY } = layout;
      const lv = LEVELS[levelIdx];
      c2d.save();
      c2d.font = 'bold 17px "SF Mono", "Courier New", Consolas, monospace';
      c2d.fillStyle = '#ffb000';
      c2d.shadowColor = 'rgba(255, 176, 0, 0.65)';
      c2d.shadowBlur = 10;
      const blink = Math.floor(t * 2.2) % 2 === 0 ? '█' : ' ';
      c2d.fillText(`琥珀终端灭灯 // ${lv.name} ${blink}`, padX + 6, padY + 22);

      c2d.shadowBlur = 0;
      c2d.font = '12px "SF Mono", "Courier New", Consolas, monospace';
      c2d.fillStyle = 'rgba(255, 224, 130, 0.78)';
      const remain = maxMoves - moves;
      const warn = remain <= 2 && countLit() > 0;
      c2d.fillText(
        `矩阵: ${n}×${n}   最优步数: ${par}   已用步数: ${moves}/${maxMoves}   剩余亮灯: ${countLit()}   总分: ${totalScore}`,
        padX + 6,
        padY + 42
      );

      // Step budget progress LED bar on top right
      const barW = Math.min(200, W * 0.22);
      const barX = W - padX - barW - 6;
      const barY = padY + 14;
      c2d.strokeStyle = warn ? '#ffe082' : 'rgba(255, 176, 0, 0.45)';
      c2d.strokeRect(barX, barY, barW, 14);
      const segW = (barW - 4) / maxMoves;
      for (let i = 0; i < maxMoves; i++) {
        const left = i < remain;
        c2d.fillStyle = left
          ? (warn ? '#ffe082' : '#ffb000')
          : 'rgba(255, 176, 0, 0.12)';
        c2d.fillRect(barX + 2 + i * segW, barY + 2, Math.max(2, segW - 2), 10);
      }

      // Header rule
      c2d.strokeStyle = 'rgba(255, 176, 0, 0.35)';
      c2d.beginPath();
      c2d.moveTo(padX, padY + 52);
      c2d.lineTo(W - padX, padY + 52);
      c2d.stroke();
      c2d.restore();
    }

    function drawBoard(t) {
      const { boardX, boardY, boardSize, cellSize, gap } = layout;

      // Outer ASCII-style frame around matrix
      c2d.save();
      const framePad = 14;
      c2d.fillStyle = 'rgba(12, 7, 1, 0.72)';
      c2d.fillRect(boardX - framePad, boardY - framePad, boardSize + framePad * 2, boardSize + framePad * 2);
      c2d.strokeStyle = '#ffb000';
      c2d.lineWidth = 1.5;
      c2d.strokeRect(boardX - framePad, boardY - framePad, boardSize + framePad * 2, boardSize + framePad * 2);

      // Corner brackets
      const br = 8;
      c2d.fillStyle = '#ffe082';
      c2d.fillRect(boardX - framePad - 2, boardY - framePad - 2, br, 3);
      c2d.fillRect(boardX - framePad - 2, boardY - framePad - 2, 3, br);
      c2d.fillRect(boardX + boardSize + framePad - br + 2, boardY - framePad - 2, br, 3);
      c2d.fillRect(boardX + boardSize + framePad - 1, boardY - framePad - 2, 3, br);
      c2d.fillRect(boardX - framePad - 2, boardY + boardSize + framePad - 1, br, 3);
      c2d.fillRect(boardX - framePad - 2, boardY + boardSize + framePad - br + 2, 3, br);
      c2d.fillRect(boardX + boardSize + framePad - br + 2, boardY + boardSize + framePad - 1, br, 3);
      c2d.fillRect(boardX + boardSize + framePad - 1, boardY + boardSize + framePad - br + 2, 3, br);

      // Determine cross-preview cells when hovering
      const previewSet = new Set();
      if (state === 'playing') {
        const focus = hoverCell || (cursor.active ? cursor : null);
        if (focus) {
          const dirs = [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]];
          for (const [dr, dc] of dirs) {
            const nr = focus.r + dr;
            const nc = focus.c + dc;
            if (nr >= 0 && nr < n && nc >= 0 && nc < n) previewSet.add(`${nr},${nc}`);
          }
        }
      }

      // Draw each CRT phosphor cell
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          const { x, y, cx, cy } = getCellCenter(r, c);
          const lit = board[r][c] === 1;
          const glow = cellGlow[r][c];
          const flash = cellFlash[r][c];
          const inPreview = previewSet.has(`${r},${c}`);
          const isCenterHover = hoverCell && hoverCell.r === r && hoverCell.c === c;
          const isHint = hintCell && hintCell[0] === r && hintCell[1] === c && hintTimer > 0;

          // Base dark phosphor tube well
          c2d.fillStyle = '#120b02';
          c2d.fillRect(x, y, cellSize, cellSize);

          // Phosphor glow fill
          if (glow > 0.01) {
            const g = c2d.createRadialGradient(cx, cy, cellSize * 0.05, cx, cy, cellSize * 0.72);
            g.addColorStop(0, `rgba(255, 236, 165, ${0.95 * glow})`);
            g.addColorStop(0.55, `rgba(255, 176, 0, ${0.82 * glow})`);
            g.addColorStop(1, `rgba(170, 95, 0, ${0.42 * glow})`);
            c2d.fillStyle = g;
            c2d.fillRect(x + 2, y + 2, cellSize - 4, cellSize - 4);

            // Inner glowing phosphor raster lines inside lit cell
            c2d.fillStyle = `rgba(255, 245, 205, ${0.24 * glow})`;
            for (let sy = y + 6; sy < y + cellSize - 4; sy += 6) {
              c2d.fillRect(x + 5, sy, cellSize - 10, 2);
            }
          } else {
            // Unlit matrix subtle dot grid
            c2d.fillStyle = 'rgba(255, 176, 0, 0.10)';
            c2d.fillRect(cx - 2, cy - 2, 4, 4);
          }

          // Flash pulse on toggle
          if (flash > 0.01) {
            c2d.fillStyle = `rgba(255, 224, 130, ${flash * 0.45})`;
            c2d.fillRect(x, y, cellSize, cellSize);
          }

          // Cell border
          c2d.lineWidth = isCenterHover ? 2.5 : inPreview ? 1.8 : 1.2;
          c2d.strokeStyle = isCenterHover
            ? '#ffe082'
            : inPreview
              ? 'rgba(255, 224, 130, 0.78)'
              : lit
                ? '#ffb000'
                : 'rgba(255, 176, 0, 0.28)';
          c2d.strokeRect(x + 0.5, y + 0.5, cellSize - 1, cellSize - 1);

          // Cross-preview tiny corner ticks
          if (inPreview) {
            c2d.fillStyle = '#ffe082';
            c2d.fillRect(x + 3, y + 3, 5, 2);
            c2d.fillRect(x + 3, y + 3, 2, 5);
          }

          // Center glyph ('ON' diamond vs 'OFF' minus)
          c2d.font = `bold ${Math.max(10, Math.floor(cellSize * 0.22))}px "SF Mono", Consolas, monospace`;
          c2d.textAlign = 'center';
          c2d.textBaseline = 'middle';
          if (lit) {
            c2d.fillStyle = '#181004';
            c2d.fillText('■', cx, cy + 1);
          } else {
            c2d.fillStyle = 'rgba(255, 176, 0, 0.28)';
            c2d.fillText('·', cx, cy + 1);
          }

          // Diagnostic hint crosshair
          if (isHint) {
            const pulse = 0.5 + 0.5 * Math.sin(t * 10);
            c2d.strokeStyle = `rgba(255, 240, 180, ${0.65 + pulse * 0.35})`;
            c2d.lineWidth = 2.5;
            c2d.strokeRect(x - 3, y - 3, cellSize + 6, cellSize + 6);
            c2d.font = 'bold 13px "SF Mono", Consolas, monospace';
            c2d.fillStyle = lit ? '#181004' : '#ffe082';
            c2d.fillText('[+]', cx, cy);
          }
        }
      }

      // Ripples
      for (const rp of ripples) {
        c2d.strokeStyle = `rgba(255, 224, 130, ${rp.alpha})`;
        c2d.lineWidth = 2;
        c2d.beginPath();
        c2d.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
        c2d.stroke();
      }

      // Sparks
      for (const pt of particles) {
        const a = ctx.utils.clamp(pt.life / pt.maxLife, 0, 1);
        c2d.fillStyle = `rgba(255, 210, 90, ${a})`;
        c2d.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
      }

      c2d.restore();
    }

    function drawSidebar() {
      if (layout.sideW <= 0) return;
      const { sideX, sideY, sideW, sideH } = layout;
      c2d.save();
      c2d.fillStyle = 'rgba(24, 16, 4, 0.72)';
      c2d.fillRect(sideX, sideY, sideW, sideH);
      c2d.strokeStyle = 'rgba(255, 176, 0, 0.45)';
      c2d.lineWidth = 1.2;
      c2d.strokeRect(sideX, sideY, sideW, sideH);

      c2d.font = 'bold 13px "SF Mono", Consolas, monospace';
      c2d.fillStyle = '#ffb000';
      c2d.fillText('▓ 终端指令手册', sideX + 12, sideY + 24);

      c2d.font = '12px "SF Mono", Consolas, monospace';
      c2d.fillStyle = 'rgba(255, 224, 130, 0.85)';
      c2d.fillText('• 点击任意格子翻转自身与', sideX + 12, sideY + 48);
      c2d.fillText('  上下左右十字邻域灯态', sideX + 12, sideY + 66);
      c2d.fillText('• 在规定步数内熄灭全部亮灯', sideX + 12, sideY + 86);
      c2d.fillText('• 方向键移动 / 空格翻转', sideX + 12, sideY + 106);

      // Level selector header
      c2d.fillStyle = '#ffb000';
      c2d.font = 'bold 13px "SF Mono", Consolas, monospace';
      c2d.fillText(`▓ 扇区切换 (${clearedSet.size}/${LEVELS.length})`, sideX + 12, sideY + 138);

      for (const pill of layout.levelPills) {
        const active = pill.idx === levelIdx;
        const done = clearedSet.has(pill.idx);
        c2d.fillStyle = active
          ? '#ffb000'
          : done
            ? 'rgba(255, 176, 0, 0.25)'
            : 'rgba(255, 176, 0, 0.06)';
        c2d.fillRect(pill.x, pill.y, pill.w, pill.h);
        c2d.strokeStyle = active ? '#ffe082' : 'rgba(255, 176, 0, 0.45)';
        c2d.strokeRect(pill.x, pill.y, pill.w, pill.h);

        c2d.font = 'bold 12px "SF Mono", Consolas, monospace';
        c2d.textAlign = 'center';
        c2d.textBaseline = 'middle';
        c2d.fillStyle = active ? '#181004' : done ? '#ffe082' : '#ffb000';
        c2d.fillText(done ? `✓${pill.idx + 1}` : `${pill.idx + 1}`, pill.x + pill.w / 2, pill.y + pill.h / 2 + 1);
      }

      // Live terminal log console
      const logY = sideY + 230;
      if (sideY + sideH - logY > 64) {
        c2d.textAlign = 'left';
        c2d.textBaseline = 'alphabetic';
        c2d.fillStyle = '#ffb000';
        c2d.font = 'bold 12px "SF Mono", Consolas, monospace';
        c2d.fillText('▓ SYSTEM LOG', sideX + 12, logY);
        c2d.strokeStyle = 'rgba(255, 176, 0, 0.3)';
        c2d.beginPath();
        c2d.moveTo(sideX + 12, logY + 6);
        c2d.lineTo(sideX + sideW - 12, logY + 6);
        c2d.stroke();

        c2d.font = '11px "SF Mono", Consolas, monospace';
        c2d.fillStyle = 'rgba(255, 224, 130, 0.78)';
        logLines.forEach((line, idx) => {
          const ly = logY + 24 + idx * 18;
          if (ly < sideY + sideH - 10) {
            const clipped = line.length > 29 ? `${line.slice(0, 28)}…` : line;
            c2d.fillText(clipped, sideX + 12, ly);
          }
        });
      }

      c2d.restore();
    }

    function drawButtons() {
      c2d.save();
      c2d.font = 'bold 12px "SF Mono", Consolas, monospace';
      c2d.textAlign = 'center';
      c2d.textBaseline = 'middle';
      for (const b of layout.buttons) {
        c2d.fillStyle = 'rgba(255, 176, 0, 0.11)';
        c2d.fillRect(b.x, b.y, b.w, b.h);
        c2d.strokeStyle = 'rgba(255, 176, 0, 0.65)';
        c2d.lineWidth = 1.2;
        c2d.strokeRect(b.x, b.y, b.w, b.h);
        c2d.fillStyle = '#ffe082';
        c2d.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 1);
      }
      c2d.restore();
    }

    function drawOverlay() {
      layout.overlayBtns = [];
      if (state === 'playing') return;

      c2d.save();
      c2d.fillStyle = 'rgba(12, 7, 1, 0.80)';
      c2d.fillRect(0, 0, W, H);

      const boxW = Math.min(430, W - 40);
      const boxH = 220;
      const bx = (W - boxW) / 2;
      const by = (H - boxH) / 2;

      c2d.fillStyle = '#181004';
      c2d.fillRect(bx, by, boxW, boxH);
      c2d.strokeStyle = '#ffb000';
      c2d.lineWidth = 2;
      c2d.strokeRect(bx, by, boxW, boxH);
      c2d.strokeStyle = 'rgba(255, 224, 130, 0.35)';
      c2d.strokeRect(bx + 6, by + 6, boxW - 12, boxH - 12);

      c2d.textAlign = 'center';
      c2d.textBaseline = 'middle';
      c2d.shadowColor = 'rgba(255, 176, 0, 0.6)';
      c2d.shadowBlur = 12;
      c2d.font = 'bold 22px "SF Mono", Consolas, monospace';
      c2d.fillStyle = '#ffe082';

      let title = '';
      let sub = '';
      let btns = [];
      if (state === 'level_clear') {
        title = '▓ 扇区清零完成 // CLEAR';
        sub = `用时步数 ${moves}/${maxMoves}（最优 ${par} 步） · 当前总分 ${totalScore}`;
        btns = [
          { label: '进入下一关 [ENTER]', action: 'next', primary: true },
          { label: '重玩本关', action: 'retry', primary: false },
        ];
      } else if (state === 'all_clear') {
        title = '▓ 全主机矩阵清零胜利！';
        sub = `全部 ${LEVELS.length} 关通过 · 最终得分 ${totalScore}`;
        btns = [
          { label: '从头再战 [ENTER]', action: 'restart', primary: true },
        ];
      } else if (state === 'failed') {
        title = '▓ 步数耗尽 // 过载失败';
        sub = `剩余 ${countLit()} 盏指示灯未熄灭，请调整策略重试`;
        btns = [
          { label: '重试本关 [ENTER]', action: 'retry', primary: true },
          { label: '重新开始', action: 'restart', primary: false },
        ];
      }

      c2d.fillText(title, W / 2, by + 62);
      c2d.shadowBlur = 0;
      c2d.font = '13px "SF Mono", Consolas, monospace';
      c2d.fillStyle = 'rgba(255, 224, 130, 0.85)';
      c2d.fillText(sub, W / 2, by + 105);

      const bw = btns.length === 1 ? 210 : 172;
      const bh = 40;
      const gap = 16;
      const startX = W / 2 - (btns.length * bw + (btns.length - 1) * gap) / 2;
      btns.forEach((btn, i) => {
        const rx = startX + i * (bw + gap);
        const ry = by + 148;
        c2d.fillStyle = btn.primary ? '#ffb000' : 'rgba(255, 176, 0, 0.12)';
        c2d.fillRect(rx, ry, bw, bh);
        c2d.strokeStyle = '#ffe082';
        c2d.lineWidth = 1.5;
        c2d.strokeRect(rx, ry, bw, bh);
        c2d.font = 'bold 14px "SF Mono", Consolas, monospace';
        c2d.fillStyle = btn.primary ? '#181004' : '#ffe082';
        c2d.fillText(btn.label, rx + bw / 2, ry + bh / 2 + 1);
        layout.overlayBtns.push({ x: rx, y: ry, w: bw, h: bh, action: btn.action });
      });

      c2d.restore();
    }

    handleResize();
    loadLevel(0, false);

    ctx.raf((dt, t) => {
      sweepY = (sweepY + dt * 110) % (H + 60);
      stateTimer += dt;
      if (hintTimer > 0) hintTimer = Math.max(0, hintTimer - dt);

      // Update phosphor persistence & flash
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          const target = board[r][c] ? 1 : 0;
          const speed = target > cellGlow[r][c] ? 14 : 6.5; // phosphor afterglow fades slower
          cellGlow[r][c] += (target - cellGlow[r][c]) * Math.min(1, dt * speed);
          cellFlash[r][c] = Math.max(0, cellFlash[r][c] - dt * 4.5);
        }
      }

      // Update ripples & particles
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i];
        rp.r += dt * 240;
        rp.alpha -= dt * 2.2;
        if (rp.alpha <= 0 || rp.r >= rp.maxR) ripples.splice(i, 1);
      }
      for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vx *= 0.94;
        pt.vy *= 0.94;
        pt.life -= dt;
        if (pt.life <= 0) particles.splice(i, 1);
      }

      drawAmberCRTBackdrop(t);
      drawHeader(t);
      drawBoard(t);
      drawSidebar();
      drawButtons();
      drawOverlay();
      drawScanlines();
    });

    return {
      restart() {
        loadLevel(0, false);
      },
      destroy() {},
    };
  },
};
