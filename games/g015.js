// g015 - 地中海陶砖2048 (Terracotta 2048)
// Handmade Mediterranean Majolica & Sun-Baked Terracotta Aesthetic

const TILE_PALETTE = {
  2:    { bg: '#fbf5eb', rim: '#e4d4be', fg: '#264653', ornament: 0 },
  4:    { bg: '#f1dfc3', rim: '#d9be98', fg: '#264653', ornament: 0 },
  8:    { bg: '#e8a87c', rim: '#cc8456', fg: '#fffaf2', ornament: 1 },
  16:   { bg: '#d97648', rim: '#b8572d', fg: '#fffaf2', ornament: 1 },
  32:   { bg: '#c85a32', rim: '#9e3e1c', fg: '#fffaf2', ornament: 1 },
  64:   { bg: '#a43b24', rim: '#7b2614', fg: '#fffaf2', ornament: 2 },
  128:  { bg: '#dfa238', rim: '#b87d1c', fg: '#2a1c10', ornament: 2 },
  256:  { bg: '#cc8324', rim: '#9f6012', fg: '#fffaf2', ornament: 2 },
  512:  { bg: '#4e7a5b', rim: '#355840', fg: '#fffaf2', ornament: 3 },
  1024: { bg: '#2a7b88', rim: '#1b5761', fg: '#fffaf2', ornament: 3 },
  2048: { bg: '#264653', rim: '#d9a94e', fg: '#f8dc8c', ornament: 4 },
  4096: { bg: '#162b36', rim: '#f2c96b', fg: '#ffe7a3', ornament: 4 },
};

function tileStyle(val) {
  return TILE_PALETTE[val] || TILE_PALETTE[4096];
}

export default {
  id: 'g015',
  mount(container, ctx) {
    const view = ctx.utils.createHiDPICanvas(container);
    const { canvas, ctx: g } = view;
    let W = view.w, H = view.h;

    const N = 4;
    const SLIDE_DUR = 0.135;
    const MAX_UNDO = 15;

    let nextId = 1;
    let grid = []; // 4x4 of tile objects or null: { id, val, r, c, fromR, fromC, anim, pop, isNew }
    let ghosts = []; // disappearing merged tiles during slide anim
    let score = 0;
    let best = ctx.getBestScore() || 0;
    let moves = 0;
    let maxTile = 2;
    let undoStack = [];
    let state = 'playing'; // playing | win2048 | endless | gameover
    let won4096Banner = 0;
    let particles = [];
    let floaters = [];
    let dragStart = null;
    let boardShake = 0;
    let hoverBtn = null;

    // Layout geometry
    let L = {
      boardX: 0, boardY: 0, boardSize: 320,
      pad: 12, gap: 10, cell: 68,
      hdrY: 16, hdrH: 64,
      undoBtn: null, restartBtn: null,
      modalPrimary: null, modalSecondary: null,
    };

    function computeLayout() {
      const topBar = Math.max(66, Math.min(82, H * 0.14));
      const botHint = 28;
      const availW = W - 36;
      const availH = H - topBar - botHint - 28;
      const boardSize = Math.max(220, Math.min(availW, availH, 470));
      const pad = Math.round(boardSize * 0.036);
      const gap = Math.round(boardSize * 0.028);
      const cell = (boardSize - pad * 2 - gap * (N - 1)) / N;
      const boardX = Math.floor((W - boardSize) / 2);
      const totalH = topBar + 12 + boardSize + botHint;
      const startY = Math.max(12, Math.floor((H - totalH) / 2));
      const boardY = startY + topBar + 12;

      const btnW = Math.min(92, Math.floor(boardSize * 0.24));
      const btnH = 30;
      const btnY = startY + topBar - btnH - 2;

      L = {
        boardX, boardY, boardSize, pad, gap, cell,
        hdrY: startY, hdrH: topBar,
        undoBtn: { x: boardX + boardSize - btnW * 2 - 8, y: btnY, w: btnW, h: btnH },
        restartBtn: { x: boardX + boardSize - btnW, y: btnY, w: btnW, h: btnH },
        modalPrimary: null, modalSecondary: null,
      };
    }

    function cellCenter(r, c) {
      return {
        x: L.boardX + L.pad + c * (L.cell + L.gap) + L.cell / 2,
        y: L.boardY + L.pad + r * (L.cell + L.gap) + L.cell / 2,
      };
    }

    function cellPos(r, c) {
      return {
        x: L.boardX + L.pad + c * (L.cell + L.gap),
        y: L.boardY + L.pad + r * (L.cell + L.gap),
      };
    }

    function createTile(val, r, c, isNew = false) {
      return { id: nextId++, val, r, c, fromR: r, fromC: c, anim: 1, pop: isNew ? 0.01 : 0, isNew };
    }

    function spawnRandomTile() {
      const empty = [];
      for (let r = 0; r < N; r++) {
        for (let c = 0; c < N; c++) {
          if (!grid[r][c]) empty.push([r, c]);
        }
      }
      if (!empty.length) return false;
      const [r, c] = empty[Math.floor(Math.random() * empty.length)];
      const val = Math.random() < 0.9 ? 2 : 4;
      grid[r][c] = createTile(val, r, c, true);
      return true;
    }

    function snapshotGrid() {
      return grid.map((row) => row.map((t) => (t ? t.val : 0)));
    }

    function updateHud() {
      const target = maxTile >= 2048 ? '4096' : '2048';
      ctx.setHudInfo(`得分 ${score} · 最高砖 ${maxTile}/${target} · 步数 ${moves} · 可撤销 ${undoStack.length}`);
    }

    function initGame() {
      grid = Array.from({ length: N }, () => Array(N).fill(null));
      ghosts = [];
      score = 0;
      moves = 0;
      maxTile = 2;
      undoStack = [];
      state = 'playing';
      won4096Banner = 0;
      particles = [];
      floaters = [];
      boardShake = 0;
      spawnRandomTile();
      spawnRandomTile();
      for (let r = 0; r < N; r++) {
        for (let c = 0; c < N; c++) {
          if (grid[r][c]) maxTile = Math.max(maxTile, grid[r][c].val);
        }
      }
      ctx.reportScore(0);
      ctx.reportState('playing');
      updateHud();
    }

    function canMove() {
      for (let r = 0; r < N; r++) {
        for (let c = 0; c < N; c++) {
          const t = grid[r][c];
          if (!t) return true;
          if (c + 1 < N && grid[r][c + 1] && grid[r][c + 1].val === t.val) return true;
          if (r + 1 < N && grid[r + 1][c] && grid[r + 1][c].val === t.val) return true;
        }
      }
      return false;
    }

    function spawnMergeParticles(r, c, val) {
      const pt = cellCenter(r, c);
      const st = tileStyle(val);
      const count = val >= 256 ? 16 : 9;
      for (let i = 0; i < count; i++) {
        const a = (Math.PI * 2 * i) / count + Math.random() * 0.4;
        const sp = 45 + Math.random() * (val >= 256 ? 120 : 75);
        particles.push({
          x: pt.x, y: pt.y,
          vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
          size: 3 + Math.random() * 4,
          rot: Math.random() * Math.PI,
          vrot: (Math.random() - 0.5) * 8,
          life: 0.45 + Math.random() * 0.25,
          maxLife: 0.7,
          color: i % 3 === 0 ? '#f6d379' : st.bg,
        });
      }
    }

    function move(dr, dc) {
      if (state === 'win2048' || state === 'gameover') return;

      const prevSnap = snapshotGrid();
      const prevScore = score;
      const prevMoves = moves;
      const prevState = state;
      const prevMax = maxTile;

      const rOrder = dr === 1 ? [3, 2, 1, 0] : [0, 1, 2, 3];
      const cOrder = dc === 1 ? [3, 2, 1, 0] : [0, 1, 2, 3];
      const mergedThisTurn = Array.from({ length: N }, () => Array(N).fill(false));
      const newGhosts = [];

      // Clear previous anim offsets
      for (let r = 0; r < N; r++) {
        for (let c = 0; c < N; c++) {
          const t = grid[r][c];
          if (t) { t.fromR = r; t.fromC = c; t.anim = 1; t.isNew = false; }
        }
      }

      let moved = false;
      let gained = 0;
      let highestMerge = 0;

      for (const r of rOrder) {
        for (const c of cOrder) {
          const tile = grid[r][c];
          if (!tile) continue;

          let nr = r, nc = c;
          while (true) {
            const tr = nr + dr, tc = nc + dc;
            if (tr < 0 || tr >= N || tc < 0 || tc >= N) break;
            if (!grid[tr][tc]) {
              nr = tr;
              nc = tc;
            } else if (grid[tr][tc].val === tile.val && !mergedThisTurn[tr][tc]) {
              // Merge into target cell
              const target = grid[tr][tc];
              grid[r][c] = null;
              newGhosts.push({
                val: tile.val, fromR: r, fromC: c, r: tr, c: tc, anim: 0,
              });
              target.val *= 2;
              target.pop = 0.01;
              mergedThisTurn[tr][tc] = true;
              gained += target.val;
              highestMerge = Math.max(highestMerge, target.val);
              moved = true;
              spawnMergeParticles(tr, tc, target.val);
              const pt = cellCenter(tr, tc);
              floaters.push({ x: pt.x, y: pt.y - 8, text: `+${target.val}`, life: 0.7, maxLife: 0.7 });
              nr = -1; // sentinel: already merged
              break;
            } else {
              break;
            }
          }

          if (nr !== -1 && (nr !== r || nc !== c)) {
            grid[nr][nc] = tile;
            grid[r][c] = null;
            tile.fromR = r;
            tile.fromC = c;
            tile.r = nr;
            tile.c = nc;
            tile.anim = 0;
            moved = true;
          }
        }
      }

      if (!moved) {
        boardShake = 0.22;
        ctx.audio.playTone(175, 0.05, 'triangle', 0.14, 140);
        return;
      }

      // Save undo snapshot
      undoStack.push({ snap: prevSnap, score: prevScore, moves: prevMoves, state: prevState, maxTile: prevMax });
      if (undoStack.length > MAX_UNDO) undoStack.shift();

      ghosts = newGhosts;
      moves++;
      score += gained;
      if (score > best) best = score;
      if (highestMerge > maxTile) maxTile = highestMerge;

      spawnRandomTile();
      ctx.reportScore(score);

      // Ceramic audio feedback
      if (highestMerge > 0) {
        const rank = Math.min(11, Math.log2(highestMerge));
        const freq = 260 * Math.pow(1.09, rank);
        ctx.audio.playTone(freq, 0.1, 'triangle', 0.28, freq * 1.12);
        ctx.audio.playNoise(0.03, 0.12, 1600, 4800);
      } else {
        ctx.audio.sfx('click', 'wood');
      }

      if (highestMerge >= 2048 && state === 'playing') {
        state = 'win2048';
        ctx.reportState('won');
        ctx.audio.sfx('win', 'guzheng');
      } else if (highestMerge >= 4096 && prevMax < 4096) {
        won4096Banner = 3.2;
        ctx.audio.sfx('win', 'guzheng');
      } else if (!canMove()) {
        state = 'gameover';
        ctx.reportState('gameover');
        ctx.audio.sfx('lose', 'default');
      }

      updateHud();
    }

    function undoMove() {
      if (!undoStack.length) {
        ctx.audio.playTone(210, 0.05, 'sine', 0.14);
        return;
      }
      const prev = undoStack.pop();
      grid = Array.from({ length: N }, (_, r) =>
        Array.from({ length: N }, (_, c) => {
          const v = prev.snap[r][c];
          return v ? createTile(v, r, c, false) : null;
        })
      );
      ghosts = [];
      score = prev.score;
      moves = prev.moves;
      maxTile = prev.maxTile;
      state = prev.state === 'win2048' ? 'endless' : prev.state;
      ctx.reportScore(score);
      ctx.reportState('playing');
      ctx.audio.playTone(380, 0.06, 'triangle', 0.2, 300);
      updateHud();
    }

    // ---- Mediterranean Ceramic Rendering ----
    function drawStuccoBackground() {
      const grad = g.createRadialGradient(W * 0.45, H * 0.35, 30, W * 0.5, H * 0.5, Math.max(W, H) * 0.78);
      grad.addColorStop(0, '#f8efe0');
      grad.addColorStop(0.65, '#f3e5d0');
      grad.addColorStop(1, '#e1cba9');
      g.fillStyle = grad;
      g.fillRect(0, 0, W, H);

      // Subtle diagonal azulejo tile stencil watermark in background
      g.save();
      g.strokeStyle = 'rgba(38, 70, 83, 0.045)';
      g.lineWidth = 1;
      const step = 46;
      for (let x = -step; x < W + step; x += step) {
        for (let y = -step; y < H + step; y += step) {
          g.beginPath();
          g.moveTo(x, y - 8);
          g.lineTo(x + 8, y);
          g.lineTo(x, y + 8);
          g.lineTo(x - 8, y);
          g.closePath();
          g.stroke();
        }
      }
      g.restore();

      // Warm terracotta side accent stripes on wide screens
      if (W > L.boardSize + 120) {
        g.fillStyle = 'rgba(200, 90, 50, 0.08)';
        g.fillRect(0, 0, 14, H);
        g.fillRect(W - 14, 0, 14, H);
        g.fillStyle = 'rgba(38, 70, 83, 0.14)';
        g.fillRect(18, 0, 2, H);
        g.fillRect(W - 20, 0, 2, H);
      }
    }

    function drawHeader() {
      const { boardX: bx, boardSize: bs, hdrY: hy, undoBtn, restartBtn } = L;

      // Title emblem
      g.fillStyle = '#264653';
      g.font = 'bold 26px Georgia, "Songti SC", serif';
      g.textAlign = 'left';
      g.textBaseline = 'top';
      g.fillText('陶砖 2048', bx, hy);

      g.fillStyle = '#8b5a3c';
      g.font = '12px Georgia, "Songti SC", serif';
      const subtitle = state === 'endless' ? '无尽琉璃模式 · 冲击 4096' : '地中海釉面合成 · 方向键/滑动';
      g.fillText(subtitle, bx, hy + 34);

      // Score & Best ceramic plaques
      const plaqueW = Math.min(92, Math.floor(bs * 0.24));
      const plaqueH = 34;
      const bestX = bx + bs - plaqueW;
      const scoreX = bestX - plaqueW - 8;

      const drawPlaque = (x, y, label, val, accent) => {
        g.fillStyle = accent ? '#264653' : '#c85a32';
        g.beginPath();
        g.roundRect(x, y, plaqueW, plaqueH, 6);
        g.fill();
        g.strokeStyle = 'rgba(255,250,240,0.35)';
        g.lineWidth = 1;
        g.strokeRect(x + 2.5, y + 2.5, plaqueW - 5, plaqueH - 5);

        g.fillStyle = 'rgba(243, 229, 208, 0.85)';
        g.font = 'bold 9px sans-serif';
        g.textAlign = 'center';
        g.textBaseline = 'top';
        g.fillText(label, x + plaqueW / 2, y + 4);
        g.fillStyle = '#fffaf2';
        g.font = 'bold 14px Georgia, serif';
        g.fillText(String(val), x + plaqueW / 2, y + 15);
      };

      drawPlaque(scoreX, hy, '当前得分', score, false);
      drawPlaque(bestX, hy, '最佳记录', best, true);

      // Undo & Restart buttons
      const drawBtn = (rect, label, disabled, active) => {
        g.save();
        g.fillStyle = disabled ? '#dfd0bb' : (active ? '#b44b26' : '#f7ecdc');
        g.beginPath();
        g.roundRect(rect.x, rect.y, rect.w, rect.h, 6);
        g.fill();
        g.strokeStyle = disabled ? '#c8b69d' : '#c85a32';
        g.lineWidth = 1.5;
        g.stroke();
        g.fillStyle = disabled ? '#9b8a76' : (active ? '#fffaf2' : '#8b3a1d');
        g.font = 'bold 12px sans-serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 0.5);
        g.restore();
      };

      drawBtn(undoBtn, `撤销 (${undoStack.length})`, undoStack.length === 0, hoverBtn === 'undo');
      drawBtn(restartBtn, '重新开始', false, hoverBtn === 'restart');
    }

    function drawBoardFrame() {
      const { boardX: bx, boardY: by, boardSize: bs, pad, gap, cell } = L;

      // Outer deep ceramic mosaic frame with warm drop shadow
      g.save();
      g.shadowColor = 'rgba(62, 34, 18, 0.22)';
      g.shadowBlur = 22;
      g.shadowOffsetY = 8;
      g.fillStyle = '#264653';
      g.beginPath();
      g.roundRect(bx - 7, by - 7, bs + 14, bs + 14, 15);
      g.fill();
      g.restore();

      // Azulejo gold-ochre pinstripe inlay inside border
      g.strokeStyle = '#d9a94e';
      g.lineWidth = 1.5;
      g.beginPath();
      g.roundRect(bx - 3.5, by - 3.5, bs + 7, bs + 7, 12);
      g.stroke();

      // Warm terracotta mortar bed
      g.fillStyle = '#b99676';
      g.beginPath();
      g.roundRect(bx, by, bs, bs, 10);
      g.fill();

      // Recessed mortar cell pockets
      for (let r = 0; r < N; r++) {
        for (let c = 0; c < N; c++) {
          const { x, y } = cellPos(r, c);
          g.fillStyle = '#a48061';
          g.beginPath();
          g.roundRect(x, y, cell, cell, 8);
          g.fill();
          // Subtle inner shadow at top edge of pocket
          g.fillStyle = 'rgba(60, 34, 16, 0.14)';
          g.beginPath();
          g.roundRect(x, y, cell, 4, [8, 8, 0, 0]);
          g.fill();
        }
      }
    }

    function drawCeramicTile(x, y, size, val, scale = 1) {
      const st = tileStyle(val);
      const cx = x + size / 2;
      const cy = y + size / 2;

      g.save();
      g.translate(cx, cy);
      g.scale(scale, scale);
      const hs = size / 2;

      // Warm tile cast shadow
      g.fillStyle = 'rgba(56, 30, 14, 0.2)';
      g.beginPath();
      g.roundRect(-hs + 1, -hs + 3, size, size, 8);
      g.fill();

      // Clay bevel rim base
      g.fillStyle = st.rim;
      g.beginPath();
      g.roundRect(-hs, -hs, size, size, 8);
      g.fill();

      // Glazed top face
      const inset = 2.5;
      const grad = g.createLinearGradient(-hs, -hs, hs, hs);
      grad.addColorStop(0, st.bg);
      grad.addColorStop(1, st.rim);
      g.fillStyle = st.bg;
      g.beginPath();
      g.roundRect(-hs + inset, -hs + inset, size - inset * 2, size - inset * 2 - 1.5, 6);
      g.fill();

      // Glossy diagonal ceramic glaze sheen
      g.save();
      g.beginPath();
      g.roundRect(-hs + inset, -hs + inset, size - inset * 2, size - inset * 2 - 1.5, 6);
      g.clip();
      const sheen = g.createLinearGradient(-hs, -hs, hs * 0.4, hs * 0.4);
      sheen.addColorStop(0, 'rgba(255, 255, 255, 0.34)');
      sheen.addColorStop(0.5, 'rgba(255, 255, 255, 0.08)');
      sheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
      g.fillStyle = sheen;
      g.beginPath();
      g.moveTo(-hs, -hs);
      g.lineTo(hs * 0.9, -hs);
      g.lineTo(-hs, hs * 0.9);
      g.closePath();
      g.fill();

      // Majolica hand-painted motifs by tier
      if (st.ornament >= 1) {
        g.fillStyle = val >= 2048 ? 'rgba(248, 220, 140, 0.38)' : 'rgba(255, 250, 240, 0.24)';
        const d = hs - 9;
        for (const [sx, sy] of [[-d, -d], [d, -d], [-d, d], [d, d]]) {
          g.beginPath();
          g.arc(sx, sy, 2.2, 0, Math.PI * 2);
          g.fill();
        }
      }
      if (st.ornament >= 2) {
        g.strokeStyle = val >= 2048 ? 'rgba(248, 220, 140, 0.48)' : 'rgba(255, 250, 240, 0.26)';
        g.lineWidth = 1.2;
        g.strokeRect(-hs + 7, -hs + 7, size - 14, size - 14);
      }
      if (st.ornament >= 3) {
        // Subtle 8-point Mediterranean tile star watermark
        g.strokeStyle = val >= 2048 ? 'rgba(248, 220, 140, 0.22)' : 'rgba(255, 250, 240, 0.16)';
        g.lineWidth = 1.2;
        const r = hs * 0.62;
        g.strokeRect(-r * 0.7, -r * 0.7, r * 1.4, r * 1.4);
        g.save();
        g.rotate(Math.PI / 4);
        g.strokeRect(-r * 0.7, -r * 0.7, r * 1.4, r * 1.4);
        g.restore();
      }
      g.restore();

      // Engraved kiln numeral
      const digits = String(val).length;
      const fontSize = Math.floor(size * (digits <= 2 ? 0.44 : digits === 3 ? 0.36 : 0.29));
      g.fillStyle = st.fg;
      g.font = `bold ${fontSize}px Georgia, "Songti SC", serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(String(val), 0, 1);

      g.restore();
    }

    function drawModal() {
      if (state !== 'win2048' && state !== 'gameover') {
        L.modalPrimary = null;
        L.modalSecondary = null;
        return;
      }
      const { boardX: bx, boardY: by, boardSize: bs } = L;
      g.save();
      g.fillStyle = state === 'win2048' ? 'rgba(38, 70, 83, 0.84)' : 'rgba(66, 38, 24, 0.82)';
      g.beginPath();
      g.roundRect(bx, by, bs, bs, 10);
      g.fill();

      // Decorative inner mosaic border
      g.strokeStyle = '#e7c26f';
      g.lineWidth = 2;
      g.strokeRect(bx + 14, by + 14, bs - 28, bs - 28);

      const cx = bx + bs / 2;
      const cy = by + bs / 2;
      g.textAlign = 'center';
      g.textBaseline = 'middle';

      g.fillStyle = '#f8dc8c';
      g.font = 'bold 26px Georgia, "Songti SC", serif';
      g.fillText(state === 'win2048' ? '✦ 琉璃 2048 达成 ✦' : '窑火熄灭 · 无法移动', cx, cy - 42);

      g.fillStyle = '#f3e5d0';
      g.font = '14px sans-serif';
      g.fillText(`本局得分 ${score} · 最高陶砖 ${maxTile} · ${moves} 步`, cx, cy - 8);

      const bw = 122, bh = 36;
      if (state === 'win2048') {
        L.modalPrimary = { x: cx - bw - 8, y: cy + 22, w: bw, h: bh };
        L.modalSecondary = { x: cx + 8, y: cy + 22, w: bw, h: bh };
      } else {
        L.modalPrimary = { x: cx - bw / 2, y: cy + 22, w: bw, h: bh };
        L.modalSecondary = undoStack.length ? { x: cx - bw / 2, y: cy + 68, w: bw, h: 30 } : null;
      }

      const drawMbtn = (r, label, fill, fg) => {
        if (!r) return;
        g.fillStyle = fill;
        g.beginPath();
        g.roundRect(r.x, r.y, r.w, r.h, 7);
        g.fill();
        g.fillStyle = fg;
        g.font = 'bold 13px sans-serif';
        g.fillText(label, r.x + r.w / 2, r.y + r.h / 2 + 0.5);
      };

      if (state === 'win2048') {
        drawMbtn(L.modalPrimary, '继续冲击 4096', '#e0a43b', '#22170c');
        drawMbtn(L.modalSecondary, '重新开局', '#c85a32', '#fffaf2');
      } else {
        drawMbtn(L.modalPrimary, '再来一局', '#c85a32', '#fffaf2');
        if (L.modalSecondary) {
          drawMbtn(L.modalSecondary, '撤销上一步', '#f3e5d0', '#264653');
        }
      }
      g.restore();
    }

    function render() {
      drawStuccoBackground();
      drawHeader();

      g.save();
      if (boardShake > 0) {
        g.translate(Math.sin(boardShake * 45) * 4 * boardShake, 0);
      }
      drawBoardFrame();

      const easeOut = (t) => 1 - Math.pow(1 - t, 3);

      // Sliding ghost tiles (consumed in merge)
      for (const gh of ghosts) {
        const t = easeOut(ctx.utils.clamp(gh.anim, 0, 1));
        const p0 = cellPos(gh.fromR, gh.fromC);
        const p1 = cellPos(gh.r, gh.c);
        drawCeramicTile(ctx.utils.lerp(p0.x, p1.x, t), ctx.utils.lerp(p0.y, p1.y, t), L.cell, gh.val, 1);
      }

      // Live tiles
      for (let r = 0; r < N; r++) {
        for (let c = 0; c < N; c++) {
          const tile = grid[r][c];
          if (!tile) continue;
          const t = easeOut(ctx.utils.clamp(tile.anim, 0, 1));
          const p0 = cellPos(tile.fromR, tile.fromC);
          const p1 = cellPos(tile.r, tile.c);
          let sc = 1;
          if (tile.pop > 0) {
            if (tile.isNew) sc = 0.25 + 0.75 * easeOut(tile.pop);
            else sc = 1 + Math.sin(tile.pop * Math.PI) * 0.16;
          }
          drawCeramicTile(ctx.utils.lerp(p0.x, p1.x, t), ctx.utils.lerp(p0.y, p1.y, t), L.cell, tile.val, sc);
        }
      }

      // Ceramic particles
      for (const p of particles) {
        g.save();
        g.globalAlpha = Math.max(0, p.life / p.maxLife);
        g.translate(p.x, p.y);
        g.rotate(p.rot);
        g.fillStyle = p.color;
        g.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
        g.restore();
      }

      // Floating merge score tags
      g.font = 'bold 14px Georgia, serif';
      g.textAlign = 'center';
      for (const f of floaters) {
        g.globalAlpha = Math.max(0, f.life / f.maxLife);
        g.fillStyle = '#264653';
        g.fillText(f.text, f.x, f.y);
      }
      g.globalAlpha = 1;

      if (won4096Banner > 0) {
        g.save();
        g.globalAlpha = Math.min(1, won4096Banner);
        g.fillStyle = '#264653';
        g.beginPath();
        g.roundRect(L.boardX + 24, L.boardY + 14, L.boardSize - 48, 34, 8);
        g.fill();
        g.fillStyle = '#ffe7a3';
        g.font = 'bold 14px Georgia, serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText('★ 窑艺大师！成功烧制 4096 陶砖 ★', L.boardX + L.boardSize / 2, L.boardY + 31);
        g.restore();
      }

      drawModal();
      g.restore();

      // Subtle footer controls hint
      g.fillStyle = '#7c5d45';
      g.font = '11px sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'top';
      g.fillText('方向键 / WASD / 拖拽滑动 · Z 撤销 · R 重开', W / 2, L.boardY + L.boardSize + 14);
    }

    // ---- Input Handling ----
    function hitRect(px, py, r) {
      return r && px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
    }

    function getPt(e) {
      const rect = canvas.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    }

    function onPointerDown(e) {
      const p = getPt(e);
      if (hitRect(p.x, p.y, L.undoBtn)) { undoMove(); return; }
      if (hitRect(p.x, p.y, L.restartBtn)) { ctx.audio.sfx('click', 'wood'); initGame(); return; }
      if (hitRect(p.x, p.y, L.modalPrimary)) {
        ctx.audio.sfx('click', 'wood');
        if (state === 'win2048') { state = 'endless'; updateHud(); }
        else initGame();
        return;
      }
      if (hitRect(p.x, p.y, L.modalSecondary)) {
        ctx.audio.sfx('click', 'wood');
        if (state === 'win2048') initGame();
        else undoMove();
        return;
      }
      dragStart = p;
    }

    function onPointerMove(e) {
      const p = getPt(e);
      if (hitRect(p.x, p.y, L.undoBtn)) hoverBtn = 'undo';
      else if (hitRect(p.x, p.y, L.restartBtn)) hoverBtn = 'restart';
      else hoverBtn = null;
      const clickable = hoverBtn || hitRect(p.x, p.y, L.modalPrimary) || hitRect(p.x, p.y, L.modalSecondary);
      canvas.style.cursor = clickable ? 'pointer' : 'grab';
    }

    function onPointerUp(e) {
      if (!dragStart) return;
      const p = getPt(e);
      const dx = p.x - dragStart.x;
      const dy = p.y - dragStart.y;
      dragStart = null;
      if (Math.hypot(dx, dy) < 26) return;
      if (Math.abs(dx) > Math.abs(dy)) move(0, dx > 0 ? 1 : -1);
      else move(dy > 0 ? 1 : -1, 0);
    }

    canvas.style.touchAction = 'none';
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    ctx.addCleanup(() => {
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    });

    ctx.onKey((e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
        e.preventDefault();
      }
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') move(-1, 0);
      else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') move(1, 0);
      else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') move(0, -1);
      else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') move(0, 1);
      else if (e.key === 'z' || e.key === 'Z' || e.key === 'Backspace') undoMove();
      else if (e.key === 'r' || e.key === 'R') initGame();
    });

    ctx.onResize(() => {
      const s = view.resize();
      W = s.w;
      H = s.h;
      computeLayout();
    });

    ctx.raf((dt) => {
      if (boardShake > 0) boardShake = Math.max(0, boardShake - dt * 2.5);
      if (won4096Banner > 0) won4096Banner = Math.max(0, won4096Banner - dt);

      for (let r = 0; r < N; r++) {
        for (let c = 0; c < N; c++) {
          const t = grid[r][c];
          if (!t) continue;
          if (t.anim < 1) t.anim = Math.min(1, t.anim + dt / SLIDE_DUR);
          if (t.pop > 0) {
            t.pop += dt / 0.16;
            if (t.pop >= 1) { t.pop = 0; t.isNew = false; }
          }
        }
      }
      for (let i = ghosts.length - 1; i >= 0; i--) {
        ghosts[i].anim += dt / SLIDE_DUR;
        if (ghosts[i].anim >= 1) ghosts.splice(i, 1);
      }
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 180 * dt;
        p.rot += p.vrot * dt;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }
      for (let i = floaters.length - 1; i >= 0; i--) {
        const f = floaters[i];
        f.y -= 36 * dt;
        f.life -= dt;
        if (f.life <= 0) floaters.splice(i, 1);
      }

      render();
    });

    computeLayout();
    initGame();

    return {
      restart() { initGame(); },
      destroy() {},
    };
  },
};
