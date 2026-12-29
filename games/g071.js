// g071 - 建构主义俄罗斯方块 (Constructivist Tetris)
// Visual Style: 建构主义先锋海报 (Constructivist Avant-Garde Poster)
// Palette: ['#ebe4d4', '#c92a2a', '#18181b']

export default {
  id: 'g071',
  mount(container, ctx) {
    const { clamp, createHiDPICanvas } = ctx.utils;
    const FONT = '"Futura", "Helvetica Neue", "PingFang SC", "Noto Sans SC", sans-serif';

    container.style.position = 'relative';
    container.style.overflow = 'hidden';
    container.style.userSelect = 'none';
    container.style.touchAction = 'none';
    container.style.background = '#ebe4d4';

    const surface = createHiDPICanvas(container);
    const { canvas, ctx: g } = surface;
    let W = surface.w;
    let H = surface.h;

    const COLS = 10;
    const VISIBLE_ROWS = 20;
    const BUFFER = 2;
    const ROWS = VISIBLE_ROWS + BUFFER;

    // SRS piece shapes [rot][cell] = [r, c]
    const SHAPES = {
      I: [
        [[1, 0], [1, 1], [1, 2], [1, 3]],
        [[0, 2], [1, 2], [2, 2], [3, 2]],
        [[2, 0], [2, 1], [2, 2], [2, 3]],
        [[0, 1], [1, 1], [2, 1], [3, 1]],
      ],
      O: [
        [[0, 1], [0, 2], [1, 1], [1, 2]],
        [[0, 1], [0, 2], [1, 1], [1, 2]],
        [[0, 1], [0, 2], [1, 1], [1, 2]],
        [[0, 1], [0, 2], [1, 1], [1, 2]],
      ],
      T: [
        [[0, 1], [1, 0], [1, 1], [1, 2]],
        [[0, 1], [1, 1], [1, 2], [2, 1]],
        [[1, 0], [1, 1], [1, 2], [2, 1]],
        [[0, 1], [1, 0], [1, 1], [2, 1]],
      ],
      S: [
        [[0, 1], [0, 2], [1, 0], [1, 1]],
        [[0, 1], [1, 1], [1, 2], [2, 2]],
        [[1, 1], [1, 2], [2, 0], [2, 1]],
        [[0, 0], [1, 0], [1, 1], [2, 1]],
      ],
      Z: [
        [[0, 0], [0, 1], [1, 1], [1, 2]],
        [[0, 2], [1, 1], [1, 2], [2, 1]],
        [[1, 0], [1, 1], [2, 1], [2, 2]],
        [[0, 1], [1, 0], [1, 1], [2, 0]],
      ],
      J: [
        [[0, 0], [1, 0], [1, 1], [1, 2]],
        [[0, 1], [0, 2], [1, 1], [2, 1]],
        [[1, 0], [1, 1], [1, 2], [2, 2]],
        [[0, 1], [1, 1], [2, 0], [2, 1]],
      ],
      L: [
        [[0, 2], [1, 0], [1, 1], [1, 2]],
        [[0, 1], [1, 1], [2, 1], [2, 2]],
        [[1, 0], [1, 1], [1, 2], [2, 0]],
        [[0, 0], [0, 1], [1, 1], [2, 1]],
      ],
    };

    // Constructivist Avant-Garde Palette & Geometric Motif per piece
    const PIECE_STYLE = {
      I: { fill: '#c92a2a', accent: '#ebe4d4', motif: 'bar' },
      O: { fill: '#18181b', accent: '#ebe4d4', motif: 'dot' },
      T: { fill: '#d99b1e', accent: '#18181b', motif: 'tri' },
      S: { fill: '#2c4a5e', accent: '#ebe4d4', motif: 'diag' },
      Z: { fill: '#8c1d18', accent: '#ebe4d4', motif: 'diag2' },
      J: { fill: '#3f3f46', accent: '#c92a2a', motif: 'sq' },
      L: { fill: '#b84a27', accent: '#18181b', motif: 'half' },
    };

    // SRS Kick tables [dc, dr] (+dr = down)
    const JLSTZ_CW = [
      [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]], // 0->1
      [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]],   // 1->2
      [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]],    // 2->3
      [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]], // 3->0
    ];
    const I_CW = [
      [[0, 0], [-2, 0], [1, 0], [-2, 1], [1, -2]],  // 0->1
      [[0, 0], [-1, 0], [2, 0], [-1, -2], [2, 1]],  // 1->2
      [[0, 0], [2, 0], [-1, 0], [2, -1], [-1, 2]],  // 2->3
      [[0, 0], [1, 0], [-2, 0], [1, 2], [-2, -1]],  // 3->0
    ];

    // Paper grain pattern
    const grainC = document.createElement('canvas');
    grainC.width = 64;
    grainC.height = 64;
    const gg = grainC.getContext('2d');
    gg.fillStyle = '#ebe4d4';
    gg.fillRect(0, 0, 64, 64);
    gg.fillStyle = 'rgba(24, 24, 27, 0.045)';
    for (let i = 0; i < 160; i++) {
      gg.fillRect(Math.floor(Math.random() * 64), Math.floor(Math.random() * 64), 1, 1);
    }
    let paperPat = g.createPattern(grainC, 'repeat');

    // Game state
    let board = [];
    let bag = [];
    let queue = [];
    let active = null; // { type, rot, r, c }
    let holdType = null;
    let holdLocked = false;
    let score = 0;
    let bestScore = ctx.getBestScore() || 0;
    let lines = 0;
    let level = 1;
    let combo = -1;
    let b2b = false;
    let state = 'playing'; // 'playing' | 'paused' | 'gameover'
    let gravityAcc = 0;
    let lockTimer = 0;
    let lockMoves = 0;
    let lastWasRotate = false;
    let clearingRows = [];
    let clearFlash = 0;
    let bannerText = '';
    let bannerSub = '';
    let bannerTimer = 0;
    let shake = 0;
    let shards = [];

    // DAS / ARR input tracking
    const keysHeld = { left: false, right: false, down: false };
    let dasDir = 0;
    let dasTimer = 0;
    let arrTimer = 0;
    let softDropAcc = 0;

    // Layout metrics
    let L = { cell: 24, bx: 0, by: 0, bw: 240, bh: 480, sideW: 110 };

    function computeLayout() {
      const topPad = 24;
      const botPad = 24;
      const maxCellH = Math.floor((H - topPad - botPad) / VISIBLE_ROWS);
      const maxCellW = Math.floor((W - 44) / (COLS + 8.8));
      const cell = clamp(Math.min(maxCellH, maxCellW), 12, 34);
      const bw = cell * COLS;
      const bh = cell * VISIBLE_ROWS;
      const sideW = Math.max(68, Math.floor(cell * 4.0));
      const gap = clamp(Math.floor((W - bw - sideW * 2) / 3), 6, 16);
      const bx = Math.floor((W - bw) / 2);
      const by = Math.floor((H - bh) / 2);
      L = { cell, bx, by, bw, bh, sideW, gap };
    }

    function refillBag() {
      const types = ['I', 'O', 'T', 'S', 'Z', 'J', 'L'];
      for (let i = types.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [types[i], types[j]] = [types[j], types[i]];
      }
      bag.push(...types);
    }

    function popNextType() {
      while (bag.length < 7) refillBag();
      return bag.shift();
    }

    function ensureQueue() {
      while (queue.length < 5) queue.push(popNextType());
    }

    function collides(type, rot, r, c) {
      const cells = SHAPES[type][rot];
      for (let i = 0; i < 4; i++) {
        const rr = r + cells[i][0];
        const cc = c + cells[i][1];
        if (cc < 0 || cc >= COLS || rr >= ROWS) return true;
        if (rr >= 0 && board[rr][cc]) return true;
      }
      return false;
    }

    function spawnPiece(forcedType = null) {
      ensureQueue();
      const type = forcedType || queue.shift();
      ensureQueue();
      active = { type, rot: 0, r: 1, c: 3 };
      gravityAcc = 0;
      lockTimer = 0;
      lockMoves = 0;
      lastWasRotate = false;
      if (collides(active.type, active.rot, active.r, active.c)) {
        // Try 1 row higher before declaring top-out
        active.r = 0;
        if (collides(active.type, active.rot, active.r, active.c)) {
          state = 'gameover';
          ctx.reportScore(score);
          ctx.reportState('gameover');
          ctx.audio.sfx('lose');
        }
      }
    }

    function isGrounded() {
      return active && collides(active.type, active.rot, active.r + 1, active.c);
    }

    function ghostRow() {
      if (!active) return 0;
      let r = active.r;
      while (!collides(active.type, active.rot, r + 1, active.c)) r++;
      return r;
    }

    function moveHorizontal(dc) {
      if (!active || state !== 'playing' || clearingRows.length) return false;
      if (!collides(active.type, active.rot, active.r, active.c + dc)) {
        active.c += dc;
        lastWasRotate = false;
        if (isGrounded() && lockMoves < 15) {
          lockTimer = 0;
          lockMoves++;
        }
        ctx.audio.playTone(320, 0.025, 'triangle', 0.12, 360);
        return true;
      }
      return false;
    }

    function rotatePiece(dir) {
      if (!active || state !== 'playing' || clearingRows.length) return false;
      if (active.type === 'O') return true;
      const from = active.rot;
      const to = (from + dir + 4) % 4;
      const table = active.type === 'I' ? I_CW : JLSTZ_CW;
      const kicks = dir === 1
        ? table[from]
        : table[to].map(([dc, dr]) => [-dc, -dr]);

      for (const [dc, dr] of kicks) {
        if (!collides(active.type, to, active.r + dr, active.c + dc)) {
          active.rot = to;
          active.c += dc;
          active.r += dr;
          lastWasRotate = true;
          if (isGrounded() && lockMoves < 15) {
            lockTimer = 0;
            lockMoves++;
          }
          ctx.audio.playTone(dir === 1 ? 520 : 440, 0.04, 'square', 0.11, dir === 1 ? 660 : 380);
          return true;
        }
      }
      return false;
    }

    function holdPiece() {
      if (!active || holdLocked || state !== 'playing' || clearingRows.length) return;
      const cur = active.type;
      if (holdType) {
        const swap = holdType;
        holdType = cur;
        spawnPiece(swap);
      } else {
        holdType = cur;
        spawnPiece();
      }
      holdLocked = true;
      ctx.audio.sfx('click', 'paper');
    }

    function hardDrop() {
      if (!active || state !== 'playing' || clearingRows.length) return;
      const targetR = ghostRow();
      const dist = targetR - active.r;
      active.r = targetR;
      if (dist > 0) {
        score += dist * 2;
        lastWasRotate = false;
      }
      shake = Math.min(6, 2 + dist * 0.25);
      ctx.audio.sfx('drum');
      lockActivePiece();
    }

    function detectTSpin() {
      if (!active || active.type !== 'T' || !lastWasRotate) return false;
      const cr = active.r + 1;
      const cc = active.c + 1;
      const corners = [
        [cr - 1, cc - 1], [cr - 1, cc + 1],
        [cr + 1, cc - 1], [cr + 1, cc + 1],
      ];
      let blocked = 0;
      for (const [r, c] of corners) {
        if (c < 0 || c >= COLS || r >= ROWS || (r >= 0 && board[r][c])) blocked++;
      }
      return blocked >= 3;
    }

    function spawnShards(rowIndex, count, color) {
      const py = L.by + (rowIndex - BUFFER + 0.5) * L.cell;
      for (let i = 0; i < count; i++) {
        shards.push({
          x: L.bx + Math.random() * L.bw,
          y: py + (Math.random() - 0.5) * L.cell,
          vx: (Math.random() - 0.5) * 260,
          vy: -80 - Math.random() * 180,
          rot: Math.random() * Math.PI,
          vrot: (Math.random() - 0.5) * 10,
          size: 5 + Math.random() * 7,
          color,
          life: 0.45 + Math.random() * 0.35,
          maxLife: 0.8,
        });
      }
    }

    function lockActivePiece() {
      const tSpin = detectTSpin();
      const cells = SHAPES[active.type][active.rot];
      for (let i = 0; i < 4; i++) {
        const rr = active.r + cells[i][0];
        const cc = active.c + cells[i][1];
        if (rr >= 0 && rr < ROWS && cc >= 0 && cc < COLS) {
          board[rr][cc] = active.type;
        }
      }

      // Check completed lines
      const full = [];
      for (let r = 0; r < ROWS; r++) {
        if (board[r].every((v) => v !== null)) full.push(r);
      }

      holdLocked = false;
      active = null;

      if (full.length > 0) {
        clearingRows = full;
        clearFlash = 0.17;
        combo++;
        const n = full.length;
        const isSpecial = n === 4 || tSpin;
        let pts = 0;
        if (tSpin) {
          pts = [0, 800, 1200, 1600][n] || 400;
        } else {
          pts = [0, 100, 300, 500, 800][n] || 0;
        }
        if (isSpecial && b2b) pts = Math.round(pts * 1.5);
        b2b = isSpecial;

        const comboBonus = combo > 0 ? combo * 50 * level : 0;
        score += pts * level + comboBonus;
        lines += n;
        level = Math.floor(lines / 10) + 1;

        // Poster callout
        if (n === 4) {
          bannerText = '四行全消 · TETRIS!';
          bannerSub = b2b ? 'B2B 建构爆发 ×1.5' : `+${pts * level} 分`;
          bannerTimer = 1.45;
          shake = 9;
          ctx.audio.sfx('win', 'retro');
        } else if (tSpin) {
          bannerText = 'T-SPIN 旋转消除!';
          bannerSub = `+${pts * level} 分`;
          bannerTimer = 1.25;
          shake = 6;
          ctx.audio.sfx('win', 'retro');
        } else {
          if (combo >= 1) {
            bannerText = `${combo + 1} 连击 COMBO!`;
            bannerSub = `消 ${n} 行 · +${pts * level + comboBonus}`;
            bannerTimer = 1.0;
          }
          ctx.audio.sfx('score', 'retro');
        }

        for (const r of full) {
          spawnShards(r, n === 4 ? 14 : 7, n === 4 ? '#c92a2a' : '#18181b');
        }

        if (score > bestScore) bestScore = score;
        ctx.reportScore(score);
        updateHud();
      } else {
        combo = -1;
        if (tSpin) {
          score += 400 * level;
          bannerText = 'T-SPIN!';
          bannerSub = `+${400 * level}`;
          bannerTimer = 0.9;
        }
        if (score > bestScore) bestScore = score;
        ctx.reportScore(score);
        updateHud();
        spawnPiece();
      }
    }

    function finishClearRows() {
      const keep = board.filter((_, idx) => !clearingRows.includes(idx));
      while (keep.length < ROWS) keep.unshift(new Array(COLS).fill(null));
      board = keep;
      clearingRows = [];
      spawnPiece();
    }

    function updateHud() {
      ctx.setHudInfo(`分数 ${score} · 最高 ${bestScore} · 等级 ${level} · 消行 ${lines}${combo > 0 ? ` · ${combo + 1}连击` : ''}`);
    }

    function resetGame() {
      board = Array.from({ length: ROWS }, () => new Array(COLS).fill(null));
      bag = [];
      queue = [];
      holdType = null;
      holdLocked = false;
      score = 0;
      lines = 0;
      level = 1;
      combo = -1;
      b2b = false;
      state = 'playing';
      clearingRows = [];
      clearFlash = 0;
      bannerTimer = 0;
      shake = 0;
      shards = [];
      keysHeld.left = false;
      keysHeld.right = false;
      keysHeld.down = false;
      dasDir = 0;
      dasTimer = 0;
      arrTimer = 0;
      softDropAcc = 0;
      ensureQueue();
      spawnPiece();
      ctx.reportState('playing');
      updateHud();
    }

    // Keyboard input with DAS / ARR
    ctx.onKey((e) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp', ' ', 'Spacebar'].includes(e.key)) {
        e.preventDefault();
      }
      if (e.repeat && (e.key === 'ArrowUp' || e.key === ' ' || e.key === 'c' || e.key === 'C' || e.key === 'z' || e.key === 'Z' || e.key === 'Shift')) {
        return;
      }

      if (e.key === 'r' || e.key === 'R') {
        resetGame();
        return;
      }
      if (e.key === 'p' || e.key === 'P') {
        if (state === 'playing') state = 'paused';
        else if (state === 'paused') state = 'playing';
        return;
      }
      if (state === 'gameover') {
        if (e.key === ' ' || e.key === 'Enter') resetGame();
        return;
      }
      if (state !== 'playing') return;

      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        if (!keysHeld.left) {
          keysHeld.left = true;
          dasDir = -1;
          dasTimer = 0;
          arrTimer = 0;
          moveHorizontal(-1);
        }
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        if (!keysHeld.right) {
          keysHeld.right = true;
          dasDir = 1;
          dasTimer = 0;
          arrTimer = 0;
          moveHorizontal(1);
        }
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        keysHeld.down = true;
      } else if (e.key === 'ArrowUp' || e.key === 'x' || e.key === 'X' || e.key === 'w' || e.key === 'W') {
        rotatePiece(1);
      } else if (e.key === 'z' || e.key === 'Z') {
        rotatePiece(-1);
      } else if (e.key === ' ') {
        hardDrop();
      } else if (e.key === 'c' || e.key === 'C' || e.key === 'Shift') {
        holdPiece();
      }
    }, 'keydown');

    ctx.onKey((e) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
        keysHeld.left = false;
        dasDir = keysHeld.right ? 1 : 0;
        dasTimer = 0;
      } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
        keysHeld.right = false;
        dasDir = keysHeld.left ? -1 : 0;
        dasTimer = 0;
      } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
        keysHeld.down = false;
      }
    }, 'keyup');

    // Click to restart when gameover / resume when paused
    const onCanvasClick = () => {
      if (state === 'gameover') resetGame();
      else if (state === 'paused') state = 'playing';
    };
    canvas.addEventListener('pointerdown', onCanvasClick);
    ctx.addCleanup(() => canvas.removeEventListener('pointerdown', onCanvasClick));

    ctx.onResize(() => {
      const sz = surface.resize();
      W = sz.w;
      H = sz.h;
      paperPat = g.createPattern(grainC, 'repeat');
      computeLayout();
    });

    // Constructivist Cell Renderer
    function drawCell(x, y, size, type, alpha = 1) {
      const st = PIECE_STYLE[type];
      g.save();
      g.globalAlpha = alpha;
      g.fillStyle = st.fill;
      g.fillRect(x, y, size, size);

      // Sharp ink outline
      g.strokeStyle = '#18181b';
      g.lineWidth = Math.max(1.2, size * 0.06);
      g.strokeRect(x + 0.5, y + 0.5, size - 1, size - 1);

      // Constructivist geometric motif inside cell
      g.fillStyle = st.accent;
      const p = size * 0.22;
      if (st.motif === 'bar') {
        g.fillRect(x + p, y + size * 0.42, size - p * 2, size * 0.16);
      } else if (st.motif === 'dot') {
        g.beginPath();
        g.arc(x + size / 2, y + size / 2, size * 0.22, 0, Math.PI * 2);
        g.fill();
      } else if (st.motif === 'tri') {
        g.beginPath();
        g.moveTo(x + size / 2, y + p);
        g.lineTo(x + size - p, y + size - p);
        g.lineTo(x + p, y + size - p);
        g.closePath();
        g.fill();
      } else if (st.motif === 'diag') {
        g.beginPath();
        g.moveTo(x + 1, y + 1);
        g.lineTo(x + size - 1, y + 1);
        g.lineTo(x + 1, y + size - 1);
        g.closePath();
        g.globalAlpha = alpha * 0.24;
        g.fill();
      } else if (st.motif === 'diag2') {
        g.beginPath();
        g.moveTo(x + size - 1, y + 1);
        g.lineTo(x + size - 1, y + size - 1);
        g.lineTo(x + 1, y + size - 1);
        g.closePath();
        g.globalAlpha = alpha * 0.24;
        g.fill();
      } else if (st.motif === 'sq') {
        g.fillRect(x + size * 0.34, y + size * 0.34, size * 0.32, size * 0.32);
      } else if (st.motif === 'half') {
        g.fillRect(x + p, y + p, size * 0.2, size - p * 2);
      }
      g.restore();
    }

    function drawMiniPiece(type, cx, cy, cellSize, dimmed = false) {
      if (!type) return;
      const cells = SHAPES[type][0];
      let minC = 9, maxC = -1, minR = 9, maxR = -1;
      for (const [r, c] of cells) {
        if (c < minC) minC = c;
        if (c > maxC) maxC = c;
        if (r < minR) minR = r;
        if (r > maxR) maxR = r;
      }
      const pw = (maxC - minC + 1) * cellSize;
      const ph = (maxR - minR + 1) * cellSize;
      const ox = cx - pw / 2;
      const oy = cy - ph / 2;
      for (const [r, c] of cells) {
        drawCell(ox + (c - minC) * cellSize, oy + (r - minR) * cellSize, cellSize, type, dimmed ? 0.35 : 1);
      }
    }

    function drawPosterBackground() {
      g.fillStyle = paperPat || '#ebe4d4';
      g.fillRect(0, 0, W, H);

      // Iconic Constructivist red diagonal wedge & black bar
      g.save();
      g.fillStyle = '#c92a2a';
      g.beginPath();
      g.moveTo(0, H * 0.14);
      g.lineTo(W * 0.42, H * 0.48);
      g.lineTo(0, H * 0.72);
      g.closePath();
      g.fill();

      // Opposite crisp black geometric circle & stripe
      g.fillStyle = 'rgba(24, 24, 27, 0.08)';
      g.beginPath();
      g.arc(W * 0.86, H * 0.24, Math.min(W, H) * 0.22, 0, Math.PI * 2);
      g.fill();

      g.fillStyle = '#18181b';
      g.fillRect(0, 0, W, 8);
      g.fillRect(0, H - 8, W, 8);
      g.fillStyle = '#c92a2a';
      g.fillRect(0, 8, W * 0.36, 4);
      g.fillRect(W * 0.64, H - 12, W * 0.36, 4);
      g.restore();
    }

    function drawSideBox(x, y, w, h, title, redHeader = false) {
      g.fillStyle = '#f3eee2';
      g.strokeStyle = '#18181b';
      g.lineWidth = 2.5;
      g.fillRect(x, y, w, h);
      g.strokeRect(x, y, w, h);

      // Header band
      g.fillStyle = redHeader ? '#c92a2a' : '#18181b';
      g.fillRect(x, y, w, 22);
      g.fillStyle = '#ebe4d4';
      g.font = `900 11px ${FONT}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(title, x + w / 2, y + 11.5);
    }

    function render() {
      drawPosterBackground();

      const sx = shake > 0 ? (Math.random() - 0.5) * shake : 0;
      const sy = shake > 0 ? (Math.random() - 0.5) * shake : 0;

      g.save();
      g.translate(sx, sy);

      // Playfield shadow & stark paper cavity
      g.fillStyle = 'rgba(24, 24, 27, 0.16)';
      g.fillRect(L.bx + 7, L.by + 7, L.bw, L.bh);

      g.fillStyle = '#f5f0e4';
      g.fillRect(L.bx, L.by, L.bw, L.bh);

      // Architectural gridlines
      g.strokeStyle = 'rgba(24, 24, 27, 0.1)';
      g.lineWidth = 1;
      g.beginPath();
      for (let c = 1; c < COLS; c++) {
        const gx = L.bx + c * L.cell;
        g.moveTo(gx, L.by);
        g.lineTo(gx, L.by + L.bh);
      }
      for (let r = 1; r < VISIBLE_ROWS; r++) {
        const gy = L.by + r * L.cell;
        g.moveTo(L.bx, gy);
        g.lineTo(L.bx + L.bw, gy);
      }
      g.stroke();

      // Locked board cells
      for (let r = BUFFER; r < ROWS; r++) {
        const isClearing = clearingRows.includes(r);
        for (let c = 0; c < COLS; c++) {
          const t = board[r][c];
          if (!t) continue;
          const x = L.bx + c * L.cell;
          const y = L.by + (r - BUFFER) * L.cell;
          if (isClearing) {
            g.fillStyle = Math.floor(clearFlash * 40) % 2 === 0 ? '#c92a2a' : '#18181b';
            g.fillRect(x, y, L.cell, L.cell);
          } else {
            drawCell(x, y, L.cell, t);
          }
        }
      }

      // Ghost piece & Active piece
      if (active && state !== 'gameover' && !clearingRows.length) {
        const gr = ghostRow();
        const cells = SHAPES[active.type][active.rot];
        // Ghost outline
        g.save();
        g.strokeStyle = '#c92a2a';
        g.lineWidth = 1.8;
        g.setLineDash([3, 2]);
        for (const [dr, dc] of cells) {
          const rr = gr + dr - BUFFER;
          if (rr < 0) continue;
          const gx = L.bx + (active.c + dc) * L.cell;
          const gy = L.by + rr * L.cell;
          g.fillStyle = 'rgba(201, 42, 42, 0.1)';
          g.fillRect(gx + 1, gy + 1, L.cell - 2, L.cell - 2);
          g.strokeRect(gx + 1.5, gy + 1.5, L.cell - 3, L.cell - 3);
        }
        g.restore();

        // Active piece
        for (const [dr, dc] of cells) {
          const rr = active.r + dr - BUFFER;
          if (rr < 0) continue;
          drawCell(L.bx + (active.c + dc) * L.cell, L.by + rr * L.cell, L.cell, active.type);
        }
      }

      // Heavy Constructivist black board frame + red corner wedges
      g.strokeStyle = '#18181b';
      g.lineWidth = 4;
      g.strokeRect(L.bx - 2, L.by - 2, L.bw + 4, L.bh + 4);
      g.fillStyle = '#c92a2a';
      g.fillRect(L.bx - 6, L.by - 6, 12, 5);
      g.fillRect(L.bx + L.bw - 6, L.by + L.bh + 1, 12, 5);

      // Left Panel: HOLD + STATS
      const leftX = L.bx - L.sideW - (L.gap || 12);
      if (leftX >= 4) {
        const holdH = Math.max(76, L.cell * 3.4);
        drawSideBox(leftX, L.by, L.sideW, holdH, '暂存 HOLD [C]', true);
        drawMiniPiece(holdType, leftX + L.sideW / 2, L.by + 22 + (holdH - 22) / 2, Math.floor(L.cell * 0.72), holdLocked);

        // Stats poster block
        const statY = L.by + holdH + 14;
        const statH = Math.min(200, L.bh - holdH - 14);
        drawSideBox(leftX, statY, L.sideW, statH, '战绩 STATS', false);
        const rows = [
          ['分数', `${score}`],
          ['最高', `${bestScore}`],
          ['等级', `LV.${level}`],
          ['消行', `${lines}`],
        ];
        g.textAlign = 'left';
        rows.forEach(([k, v], i) => {
          const ry = statY + 38 + i * Math.min(38, (statH - 30) / 4);
          g.fillStyle = '#71717a';
          g.font = `700 10px ${FONT}`;
          g.fillText(k, leftX + 8, ry);
          g.fillStyle = i === 0 ? '#c92a2a' : '#18181b';
          g.font = `900 15px ${FONT}`;
          g.fillText(v, leftX + 8, ry + 15);
        });
      }

      // Right Panel: NEXT (3 pieces) + Controls
      const rightX = L.bx + L.bw + (L.gap || 12);
      if (rightX + L.sideW <= W - 4) {
        const slotH = Math.max(54, Math.floor(L.cell * 2.5));
        const nextH = 24 + slotH * 3;
        drawSideBox(rightX, L.by, L.sideW, nextH, '预览 NEXT ×3', false);
        for (let i = 0; i < 3; i++) {
          const cy = L.by + 24 + slotH * (i + 0.5);
          if (i > 0) {
            g.strokeStyle = 'rgba(24,24,27,0.16)';
            g.lineWidth = 1;
            g.beginPath();
            g.moveTo(rightX + 8, L.by + 24 + slotH * i);
            g.lineTo(rightX + L.sideW - 8, L.by + 24 + slotH * i);
            g.stroke();
          }
          drawMiniPiece(queue[i], rightX + L.sideW / 2, cy, Math.floor(L.cell * (i === 0 ? 0.72 : 0.62)));
        }

        // Key guide box
        const guideY = L.by + nextH + 14;
        const guideH = L.bh - nextH - 14;
        if (guideH >= 96) {
          drawSideBox(rightX, guideY, L.sideW, guideH, '操控 KEYS', true);
          const tips = ['← → 移动', '↑ / Z 旋转', '↓ 软降', '空格 硬降', 'C 暂存 · P 停'];
          g.fillStyle = '#18181b';
          g.font = `700 10px ${FONT}`;
          g.textAlign = 'left';
          tips.forEach((txt, i) => {
            const ty = guideY + 36 + i * 16;
            if (ty < guideY + guideH - 6) g.fillText(txt, rightX + 8, ty);
          });
        }
      }

      // Shards
      for (const s of shards) {
        g.save();
        g.globalAlpha = clamp(s.life / s.maxLife, 0, 1);
        g.translate(s.x, s.y);
        g.rotate(s.rot);
        g.fillStyle = s.color;
        g.fillRect(-s.size / 2, -s.size / 2, s.size, s.size);
        g.restore();
      }

      // Constructivist Callout Banner (TETRIS / T-SPIN / COMBO)
      if (bannerTimer > 0) {
        g.save();
        g.globalAlpha = clamp(bannerTimer * 2, 0, 1);
        const cx = L.bx + L.bw / 2;
        const cy = L.by + L.bh * 0.34;
        g.translate(cx, cy);
        g.rotate(-0.06);
        g.fillStyle = '#c92a2a';
        g.fillRect(-115, -24, 230, 48);
        g.strokeStyle = '#18181b';
        g.lineWidth = 3;
        g.strokeRect(-115, -24, 230, 48);
        g.fillStyle = '#ebe4d4';
        g.font = `900 18px ${FONT}`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(bannerText, 0, -5);
        g.font = `700 11px ${FONT}`;
        g.fillText(bannerSub, 0, 13);
        g.restore();
      }

      g.restore();

      // Pause / Gameover Poster Stamp Overlay
      if (state === 'paused' || state === 'gameover') {
        g.fillStyle = 'rgba(24, 24, 27, 0.65)';
        g.fillRect(L.bx, L.by, L.bw, L.bh);

        const cw = Math.min(240, L.bw + 40);
        const ch = 128;
        const cx = W / 2 - cw / 2;
        const cy = H / 2 - ch / 2;
        g.fillStyle = '#ebe4d4';
        g.strokeStyle = '#18181b';
        g.lineWidth = 4;
        g.fillRect(cx, cy, cw, ch);
        g.strokeRect(cx, cy, cw, ch);

        g.fillStyle = '#c92a2a';
        g.fillRect(cx, cy, cw, 34);
        g.fillStyle = '#ebe4d4';
        g.font = `900 18px ${FONT}`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(state === 'paused' ? '已暂停 PAUSED' : '构筑终止 GAME OVER', W / 2, cy + 17);

        g.fillStyle = '#18181b';
        g.font = `800 14px ${FONT}`;
        g.fillText(`得分 ${score} · 消行 ${lines}`, W / 2, cy + 66);
        g.fillStyle = '#c92a2a';
        g.font = `700 12px ${FONT}`;
        g.fillText(state === 'paused' ? '按 P 或点击继续' : '按空格 / R 或点击重来', W / 2, cy + 98);
      }
    }

    computeLayout();
    resetGame();

    ctx.raf((dt) => {
      if (shake > 0) shake = Math.max(0, shake - dt * 26);
      if (bannerTimer > 0) bannerTimer = Math.max(0, bannerTimer - dt);

      for (let i = shards.length - 1; i >= 0; i--) {
        const s = shards[i];
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vy += 460 * dt;
        s.rot += s.vrot * dt;
        s.life -= dt;
        if (s.life <= 0) shards.splice(i, 1);
      }

      if (state === 'playing') {
        if (clearingRows.length > 0) {
          clearFlash -= dt;
          if (clearFlash <= 0) finishClearRows();
        } else if (active) {
          // DAS / ARR horizontal repeat
          if (dasDir !== 0) {
            dasTimer += dt;
            if (dasTimer >= 0.14) {
              arrTimer += dt;
              while (arrTimer >= 0.042) {
                arrTimer -= 0.042;
                moveHorizontal(dasDir);
              }
            }
          }

          // Gravity / Soft drop
          const baseStep = Math.max(0.06, Math.pow(0.82, level - 1) * 0.8);
          if (keysHeld.down) {
            softDropAcc += dt;
            while (softDropAcc >= 0.035) {
              softDropAcc -= 0.035;
              if (!collides(active.type, active.rot, active.r + 1, active.c)) {
                active.r++;
                score += 1;
                lastWasRotate = false;
                gravityAcc = 0;
              } else {
                break;
              }
            }
          } else {
            softDropAcc = 0;
            gravityAcc += dt;
            if (gravityAcc >= baseStep) {
              gravityAcc -= baseStep;
              if (!collides(active.type, active.rot, active.r + 1, active.c)) {
                active.r++;
                lastWasRotate = false;
              }
            }
          }

          // Lock delay (0.5s)
          if (isGrounded()) {
            lockTimer += dt;
            if (lockTimer >= 0.5) {
              ctx.audio.playTone(180, 0.05, 'triangle', 0.2, 110);
              lockActivePiece();
            }
          } else {
            lockTimer = 0;
          }
        }
      }

      render();
    });

    return {
      destroy() {},
      restart() {
        resetGame();
      },
    };
  },
};
