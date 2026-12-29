// g025 — 装饰艺术四子棋 (Art Deco Connect Four)
// 华丽黑金 Art Deco 立体竖盘，重力弹跳落子与 Alpha-Beta 极小化极大算法 AI

export default {
  id: 'g025',
  mount(container, ctx) {
    container.innerHTML = '';
    container.style.cssText = 'position:relative;width:100%;height:100%;overflow:hidden;background:#141418;user-select:none;font-family:"Didot","Bodoni MT","Songti SC","Noto Serif SC",serif;';

    const hi = ctx.utils.createHiDPICanvas(container);
    let { canvas, ctx: g, w, h } = hi;

    const ROWS = 6, COLS = 7;
    const EMPTY = 0, PLAYER = 1, AI = 2;
    const COL_ORDER = [3, 2, 4, 1, 5, 0, 6];
    const DIFFS = [
      { label: '新秀', depth: 2, noise: 18, bonus: 500 },
      { label: '贵族', depth: 4, noise: 3, bonus: 1000 },
      { label: '爵士', depth: 6, noise: 0, bonus: 1600 },
    ];

    // Art Deco top bar
    const bar = document.createElement('div');
    bar.style.cssText = 'position:absolute;top:10px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:6px;flex-wrap:wrap;justify-content:center;padding:5px 14px;background:rgba(20,20,24,0.92);border:1.5px solid #d4af37;box-shadow:0 0 0 3px rgba(20,20,24,0.85),0 0 0 4px rgba(212,175,55,0.35),0 10px 26px rgba(0,0,0,0.5);z-index:10;color:#f3e5ab;font-size:12px;letter-spacing:0.06em;';
    container.appendChild(bar);

    const statusEl = document.createElement('span');
    statusEl.style.cssText = 'font-weight:700;padding:2px 10px;border-right:1px solid rgba(212,175,55,0.4);color:#f3e5ab;white-space:nowrap;';
    bar.appendChild(statusEl);

    const mkBtn = (txt, fn) => {
      const b = document.createElement('button');
      b.textContent = txt;
      b.style.cssText = 'cursor:pointer;border:1px solid rgba(212,175,55,0.55);background:transparent;color:#d4af37;padding:3px 10px;font-size:12px;font-family:inherit;font-weight:600;letter-spacing:0.06em;transition:all .15s;';
      b.onclick = fn;
      return b;
    };
    const diffBtns = DIFFS.map((d, i) => mkBtn(d.label, () => {
      diffIdx = i;
      updateButtons();
      ctx.audio.sfx('click', 'wood');
    }));
    diffBtns.forEach((b) => bar.appendChild(b));
    const firstBtn = mkBtn('先手', () => {
      playerFirst = !playerFirst;
      firstBtn.textContent = playerFirst ? '先手' : '后手';
      resetGame();
    });
    const undoBtn = mkBtn('悔棋', () => undoMove());
    const resetBtn = mkBtn('重开', () => resetGame());
    bar.append(firstBtn, undoBtn, resetBtn);

    let board, turn, diffIdx = 1, playerFirst = true, over = false, winner = 0, winLine = null;
    let hoverCol = 3, dropping = null, aiThinking = false, aiTimer = null;
    let moveHistory = [], particles = [], streak = 0, layout = null;

    function updateButtons() {
      diffBtns.forEach((b, i) => {
        const on = i === diffIdx;
        b.style.background = on ? '#d4af37' : 'transparent';
        b.style.color = on ? '#141418' : '#d4af37';
      });
    }

    function createBoard() {
      return Array.from({ length: ROWS }, () => Array(COLS).fill(EMPTY));
    }

    function getDropRow(b, col) {
      for (let r = ROWS - 1; r >= 0; r--) if (b[r][col] === EMPTY) return r;
      return -1;
    }

    function findWinLine(b, piece) {
      const dirs = [[0, 1], [1, 0], [1, 1], [1, -1]];
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          if (b[r][c] !== piece) continue;
          for (const [dr, dc] of dirs) {
            const cells = [[r, c]];
            for (let k = 1; k < 4; k++) {
              const nr = r + dr * k, nc = c + dc * k;
              if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS && b[nr][nc] === piece) cells.push([nr, nc]);
              else break;
            }
            if (cells.length === 4) return cells;
          }
        }
      }
      return null;
    }

    function isBoardFull(b) {
      for (let c = 0; c < COLS; c++) if (b[0][c] === EMPTY) return false;
      return true;
    }

    // Heuristic window evaluation for Minimax
    function scoreWindow(w0, w1, w2, w3, piece) {
      const opp = piece === AI ? PLAYER : AI;
      let pCnt = 0, oCnt = 0, eCnt = 0;
      for (const v of [w0, w1, w2, w3]) {
        if (v === piece) pCnt++;
        else if (v === opp) oCnt++;
        else eCnt++;
      }
      if (pCnt === 4) return 10000;
      if (pCnt === 3 && eCnt === 1) return 26;
      if (pCnt === 2 && eCnt === 2) return 6;
      if (oCnt === 3 && eCnt === 1) return -34;
      if (oCnt === 2 && eCnt === 2) return -5;
      return 0;
    }

    function evaluateBoard(b) {
      let score = 0;
      // Center column preference
      for (let r = 0; r < ROWS; r++) {
        if (b[r][3] === AI) score += 7;
        else if (b[r][3] === PLAYER) score -= 7;
        if (b[r][2] === AI || b[r][4] === AI) score += 2;
      }
      // Horizontal
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS - 3; c++)
        score += scoreWindow(b[r][c], b[r][c + 1], b[r][c + 2], b[r][c + 3], AI);
      // Vertical
      for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS - 3; r++)
        score += scoreWindow(b[r][c], b[r + 1][c], b[r + 2][c], b[r + 3][c], AI);
      // Diagonals
      for (let r = 0; r < ROWS - 3; r++) for (let c = 0; c < COLS - 3; c++) {
        score += scoreWindow(b[r][c], b[r + 1][c + 1], b[r + 2][c + 2], b[r + 3][c + 3], AI);
        score += scoreWindow(b[r + 3][c], b[r + 2][c + 1], b[r + 1][c + 2], b[r][c + 3], AI);
      }
      return score;
    }

    function minimax(b, depth, alpha, beta, maximizing) {
      if (findWinLine(b, AI)) return 100000 + depth * 100;
      if (findWinLine(b, PLAYER)) return -100000 - depth * 100;
      if (isBoardFull(b)) return 0;
      if (depth === 0) return evaluateBoard(b);

      if (maximizing) {
        let best = -Infinity;
        for (const c of COL_ORDER) {
          const r = getDropRow(b, c);
          if (r === -1) continue;
          b[r][c] = AI;
          const val = minimax(b, depth - 1, alpha, beta, false);
          b[r][c] = EMPTY;
          if (val > best) best = val;
          if (val > alpha) alpha = val;
          if (alpha >= beta) break;
        }
        return best;
      } else {
        let best = Infinity;
        for (const c of COL_ORDER) {
          const r = getDropRow(b, c);
          if (r === -1) continue;
          b[r][c] = PLAYER;
          const val = minimax(b, depth - 1, alpha, beta, true);
          b[r][c] = EMPTY;
          if (val < best) best = val;
          if (val < beta) beta = val;
          if (alpha >= beta) break;
        }
        return best;
      }
    }

    function pickAiCol() {
      const cfg = DIFFS[diffIdx];
      const valid = COL_ORDER.filter((c) => getDropRow(board, c) !== -1);
      if (!valid.length) return -1;
      // Instant win or must-block
      for (const c of valid) {
        const r = getDropRow(board, c);
        board[r][c] = AI;
        const win = !!findWinLine(board, AI);
        board[r][c] = EMPTY;
        if (win) return c;
      }
      for (const c of valid) {
        const r = getDropRow(board, c);
        board[r][c] = PLAYER;
        const blk = !!findWinLine(board, PLAYER);
        board[r][c] = EMPTY;
        if (blk && cfg.depth >= 2) return c;
      }
      let bestCol = valid[0], bestScore = -Infinity;
      for (const c of valid) {
        const r = getDropRow(board, c);
        board[r][c] = AI;
        let val = minimax(board, cfg.depth - 1, -Infinity, Infinity, false);
        board[r][c] = EMPTY;
        if (cfg.noise) val += (Math.random() - 0.5) * cfg.noise;
        if (val > bestScore) { bestScore = val; bestCol = c; }
      }
      return bestCol;
    }

    function spawnSparks(x, y, count, color) {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 45 + Math.random() * 145;
        particles.push({
          x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd - 30,
          life: 0.45 + Math.random() * 0.4, max: 0.85,
          size: 2 + Math.random() * 2.5, color,
        });
      }
    }

    function startDrop(col, piece) {
      if (!layout) computeLayout();
      const targetRow = getDropRow(board, col);
      if (targetRow === -1) return false;
      const startY = layout.by - layout.cell * 0.62;
      const targetY = layout.by + (targetRow + 0.5) * layout.cell;
      dropping = { col, row: targetRow, piece, y: startY, vy: 120, targetY, bounces: 0 };
      hoverCol = col;
      ctx.audio.sfx('click', 'paper');
      return true;
    }

    function finishDrop(d) {
      board[d.row][d.col] = d.piece;
      moveHistory.push({ r: d.row, c: d.col, p: d.piece });
      const cx = layout.bx + (d.col + 0.5) * layout.cell;
      const cy = layout.by + (d.row + 0.5) * layout.cell;
      spawnSparks(cx, cy, 10, d.piece === PLAYER ? '#ff7b86' : '#f3e5ab');

      const line = findWinLine(board, d.piece);
      if (line) {
        over = true; winner = d.piece; winLine = line;
        if (d.piece === PLAYER) {
          streak++;
          const sc = DIFFS[diffIdx].bonus + Math.max(0, 420 - moveHistory.length * 14) + streak * 150;
          ctx.reportScore(sc);
          ctx.reportState('won');
          ctx.audio.sfx('win', 'guzheng');
          line.forEach(([r, c]) => spawnSparks(layout.bx + (c + 0.5) * layout.cell, layout.by + (r + 0.5) * layout.cell, 16, '#d4af37'));
        } else {
          streak = 0;
          ctx.reportScore(Math.max(40, moveHistory.length * 12));
          ctx.reportState('gameover');
          ctx.audio.sfx('lose', 'wood');
        }
      } else if (isBoardFull(board)) {
        over = true; winner = 0;
        ctx.reportScore(350);
        ctx.reportState('gameover');
        ctx.audio.sfx('bell', 'wood');
      } else {
        turn = d.piece === PLAYER ? AI : PLAYER;
        if (turn === AI) scheduleAi();
      }
      updateHud();
    }

    function scheduleAi() {
      aiThinking = true;
      updateHud();
      aiTimer = ctx.setTimeout(() => {
        aiThinking = false;
        if (over) return;
        const c = pickAiCol();
        if (c >= 0) startDrop(c, AI);
      }, 240);
    }

    function playerTryDrop(col) {
      if (over || dropping || aiThinking || turn !== PLAYER) return;
      if (getDropRow(board, col) === -1) {
        ctx.audio.sfx('error', 'wood');
        return;
      }
      startDrop(col, PLAYER);
    }

    function undoMove() {
      if (dropping || aiThinking || !moveHistory.length) return;
      if (!playerFirst && moveHistory.length === 1) return;
      const steps = turn === PLAYER && moveHistory.length >= 2 ? 2 : 1;
      for (let i = 0; i < steps; i++) {
        const last = moveHistory.pop();
        if (last) board[last.r][last.c] = EMPTY;
      }
      over = false; winner = 0; winLine = null;
      turn = PLAYER;
      ctx.reportState('playing');
      ctx.audio.sfx('click', 'paper');
      updateHud();
    }

    function updateHud() {
      const txt = over
        ? (winner === PLAYER ? '绯红四连胜出！' : winner === AI ? '鎏金四连获胜' : '旗鼓相当 · 平局')
        : aiThinking ? '鎏金AI 推演中…'
        : turn === PLAYER ? `轮到你落子 · 连胜 ${streak}`
        : '等待对方落子';
      statusEl.textContent = txt;
      ctx.setHudInfo(`黑金四子棋 · ${DIFFS[diffIdx].label} · ${txt}`);
    }

    function computeLayout() {
      const top = 66, bot = 44, side = 28;
      const cell = Math.floor(Math.min((w - side * 2) / COLS, (h - top - bot) / (ROWS + 1.15)));
      const bw = cell * COLS, bh = cell * ROWS;
      const bx = Math.floor((w - bw) / 2);
      const by = Math.floor(top + cell * 0.95 + (h - top - bot - bh - cell * 0.95) / 2);
      layout = { bx, by, bw, bh, cell };
    }

    function drawArtDecoBackdrop() {
      const bg = g.createRadialGradient(w / 2, h * 0.45, 30, w / 2, h / 2, Math.max(w, h) * 0.8);
      bg.addColorStop(0, '#222129');
      bg.addColorStop(0.65, '#141418');
      bg.addColorStop(1, '#0b0b0e');
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);

      // Sunburst fan rays
      g.save();
      g.translate(w / 2, h * 0.52);
      g.strokeStyle = 'rgba(212,175,55,0.075)';
      g.lineWidth = 1;
      const maxR = Math.hypot(w, h);
      for (let i = 0; i < 36; i++) {
        const a = (i / 36) * Math.PI * 2;
        g.beginPath();
        g.moveTo(Math.cos(a) * 40, Math.sin(a) * 40);
        g.lineTo(Math.cos(a) * maxR, Math.sin(a) * maxR);
        g.stroke();
      }
      g.restore();

      // Stepped Art Deco corner ornaments
      g.strokeStyle = 'rgba(212,175,55,0.34)';
      g.lineWidth = 1.5;
      const m = 16;
      g.strokeRect(m, m, w - m * 2, h - m * 2);
      g.strokeStyle = 'rgba(212,175,55,0.16)';
      g.strokeRect(m + 6, m + 6, w - (m + 6) * 2, h - (m + 6) * 2);
      const corners = [[m, m, 1, 1], [w - m, m, -1, 1], [m, h - m, 1, -1], [w - m, h - m, -1, -1]];
      g.strokeStyle = '#d4af37';
      for (const [cx, cy, sx, sy] of corners) {
        g.beginPath();
        g.moveTo(cx, cy + sy * 30); g.lineTo(cx + sx * 12, cy + sy * 30);
        g.lineTo(cx + sx * 12, cy + sy * 12); g.lineTo(cx + sx * 30, cy + sy * 12);
        g.lineTo(cx + sx * 30, cy);
        g.stroke();
      }
    }

    function drawDisc(cx, cy, rad, piece) {
      g.save();
      const grad = g.createRadialGradient(cx - rad * 0.3, cy - rad * 0.3, rad * 0.1, cx, cy, rad);
      if (piece === PLAYER) {
        grad.addColorStop(0, '#ff6b77');
        grad.addColorStop(0.55, '#e63946');
        grad.addColorStop(1, '#7c121b');
      } else {
        grad.addColorStop(0, '#fff5cc');
        grad.addColorStop(0.5, '#d4af37');
        grad.addColorStop(1, '#7a5c12');
      }
      g.beginPath();
      g.arc(cx, cy, rad, 0, Math.PI * 2);
      g.fillStyle = grad;
      g.fill();
      g.lineWidth = 2;
      g.strokeStyle = piece === PLAYER ? '#f3c677' : '#fff3b8';
      g.stroke();

      // Concentric Art Deco geometric ring + diamond
      g.beginPath();
      g.arc(cx, cy, rad * 0.66, 0, Math.PI * 2);
      g.lineWidth = 1.2;
      g.strokeStyle = piece === PLAYER ? 'rgba(255,228,176,0.55)' : 'rgba(20,20,24,0.45)';
      g.stroke();

      g.beginPath();
      const d = rad * 0.34;
      g.moveTo(cx, cy - d); g.lineTo(cx + d, cy); g.lineTo(cx, cy + d); g.lineTo(cx - d, cy); g.closePath();
      g.stroke();
      g.restore();
    }

    function render(dt, t) {
      if (!layout) computeLayout();
      const { bx, by, bw, bh, cell } = layout;
      const rad = cell * 0.39;

      // Update drop physics
      if (dropping) {
        dropping.vy += 2600 * dt;
        dropping.y += dropping.vy * dt;
        if (dropping.y >= dropping.targetY) {
          dropping.y = dropping.targetY;
          if (dropping.bounces < 2 && Math.abs(dropping.vy) > 180) {
            dropping.vy = -dropping.vy * 0.32;
            dropping.bounces++;
            ctx.audio.playTone(dropping.piece === PLAYER ? 310 : 420, 0.05, 'triangle', 0.22, 180);
          } else {
            const done = dropping;
            dropping = null;
            ctx.audio.playTone(done.piece === PLAYER ? 260 : 370, 0.06, 'triangle', 0.25, 140);
            finishDrop(done);
          }
        }
      }

      drawArtDecoBackdrop();

      // Hover preview disc & vertical gold guide beam
      if (!over && !dropping && !aiThinking && turn === PLAYER) {
        const hx = bx + (hoverCol + 0.5) * cell;
        const hy = by - cell * 0.54 + Math.sin(t * 5) * 3;
        g.fillStyle = 'rgba(212,175,55,0.06)';
        g.fillRect(bx + hoverCol * cell + 3, by, cell - 6, bh);
        drawDisc(hx, hy, rad * 0.94, PLAYER);
        // Art Deco chevron pointer
        g.strokeStyle = '#d4af37';
        g.lineWidth = 1.8;
        g.beginPath();
        g.moveTo(hx - 7, by - 12); g.lineTo(hx, by - 4); g.lineTo(hx + 7, by - 12);
        g.stroke();
      }

      // Pedestal feet
      const pad = Math.max(10, cell * 0.2);
      g.fillStyle = '#0d0d11';
      g.strokeStyle = '#d4af37';
      g.lineWidth = 2;
      g.fillRect(bx - pad - 12, by + bh + pad - 2, bw + (pad + 12) * 2, 14);
      g.strokeRect(bx - pad - 12, by + bh + pad - 2, bw + (pad + 12) * 2, 14);

      // Draw settled discs & falling disc BEFORE stand mask so it falls INSIDE the vertical rack
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          if (board[r][c] !== EMPTY) {
            drawDisc(bx + (c + 0.5) * cell, by + (r + 0.5) * cell, rad, board[r][c]);
          }
        }
      }
      if (dropping) {
        drawDisc(bx + (dropping.col + 0.5) * cell, dropping.y, rad, dropping.piece);
      }

      // Sculpted Black & Gold Art Deco vertical stand with circular cutouts (even-odd fill!)
      g.save();
      g.beginPath();
      g.rect(bx - pad, by - pad, bw + pad * 2, bh + pad * 2);
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const cx = bx + (c + 0.5) * cell, cy = by + (r + 0.5) * cell;
          g.moveTo(cx + rad, cy);
          g.arc(cx, cy, rad, 0, Math.PI * 2, true);
        }
      }
      const rackGrad = g.createLinearGradient(bx - pad, by - pad, bx + bw + pad, by + bh + pad);
      rackGrad.addColorStop(0, '#23232c');
      rackGrad.addColorStop(0.5, '#15151b');
      rackGrad.addColorStop(1, '#26231d');
      g.fillStyle = rackGrad;
      g.fill('evenodd');

      // Metallic gold bevel borders & slot rims
      g.lineWidth = 2.5;
      g.strokeStyle = '#d4af37';
      g.strokeRect(bx - pad, by - pad, bw + pad * 2, bh + pad * 2);
      g.lineWidth = 1;
      g.strokeStyle = 'rgba(243,229,171,0.45)';
      g.strokeRect(bx - pad + 5, by - pad + 5, bw + pad * 2 - 10, bh + pad * 2 - 10);

      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const cx = bx + (c + 0.5) * cell, cy = by + (r + 0.5) * cell;
          g.beginPath();
          g.arc(cx, cy, rad + 1.2, 0, Math.PI * 2);
          g.strokeStyle = 'rgba(212,175,55,0.58)';
          g.lineWidth = 1.6;
          g.stroke();
        }
      }
      g.restore();

      // Highlight last move subtle ring
      if (moveHistory.length && !winLine) {
        const last = moveHistory[moveHistory.length - 1];
        const lx = bx + (last.c + 0.5) * cell, ly = by + (last.r + 0.5) * cell;
        g.beginPath();
        g.arc(lx, ly, rad * 1.07, 0, Math.PI * 2);
        g.strokeStyle = 'rgba(255,245,204,0.85)';
        g.lineWidth = 2;
        g.stroke();
      }

      // Winning 4-in-a-row beam & starburst
      if (winLine) {
        const [r0, c0] = winLine[0], [r3, c3] = winLine[3];
        const x0 = bx + (c0 + 0.5) * cell, y0 = by + (r0 + 0.5) * cell;
        const x3 = bx + (c3 + 0.5) * cell, y3 = by + (r3 + 0.5) * cell;
        g.save();
        g.strokeStyle = '#fff5cc';
        g.shadowColor = '#d4af37';
        g.shadowBlur = 18;
        g.lineWidth = 5 + Math.sin(t * 8) * 1.5;
        g.lineCap = 'round';
        g.beginPath(); g.moveTo(x0, y0); g.lineTo(x3, y3); g.stroke();
        for (const [r, c] of winLine) {
          g.beginPath();
          g.arc(bx + (c + 0.5) * cell, by + (r + 0.5) * cell, rad + 4 + Math.sin(t * 9) * 2, 0, Math.PI * 2);
          g.strokeStyle = '#f3e5ab';
          g.lineWidth = 2.5;
          g.stroke();
        }
        g.restore();
      }

      // Gold sparks
      for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += 260 * dt; pt.life -= dt;
        if (pt.life <= 0) { particles.splice(i, 1); continue; }
        g.globalAlpha = Math.max(0, pt.life / pt.max);
        g.fillStyle = pt.color;
        g.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
      }
      g.globalAlpha = 1;

      // Footer legend
      g.fillStyle = 'rgba(243,229,171,0.75)';
      g.font = '12px "Songti SC",serif';
      g.textAlign = 'center';
      g.fillText('● 绯红（你）   ◆   ● 鎏金（AI）   ◆   点击棋列或按 ← → / 空格 投子', w / 2, h - 14);
    }

    function colFromEvent(e) {
      if (!layout) return -1;
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const c = Math.floor((x - layout.bx) / layout.cell);
      return c >= 0 && c < COLS ? c : -1;
    }

    const onPointerMove = (e) => {
      const c = colFromEvent(e);
      if (c >= 0) hoverCol = c;
    };
    const onPointerDown = (e) => {
      const c = colFromEvent(e);
      if (c >= 0) { hoverCol = c; playerTryDrop(c); }
    };
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => {
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerdown', onPointerDown);
    });

    ctx.onKey((e) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp', ' '].includes(e.key)) e.preventDefault();
      if (e.key === 'ArrowLeft') hoverCol = (hoverCol + COLS - 1) % COLS;
      else if (e.key === 'ArrowRight') hoverCol = (hoverCol + 1) % COLS;
      else if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowDown') {
        if (over) resetGame();
        else playerTryDrop(hoverCol);
      } else if (e.key === 'z' || e.key === 'Z') undoMove();
    });

    ctx.onResize(() => {
      const sz = hi.resize();
      w = sz.w; h = sz.h;
      computeLayout();
    });

    function resetGame() {
      if (aiTimer) aiTimer();
      board = createBoard();
      over = false; winner = 0; winLine = null; dropping = null;
      aiThinking = false; moveHistory = []; particles = [];
      turn = playerFirst ? PLAYER : AI;
      updateButtons();
      ctx.reportState('playing');
      updateHud();
      if (turn === AI) scheduleAi();
    }

    resetGame();
    computeLayout();
    ctx.raf(render);

    return {
      restart: resetGame,
      destroy() { if (aiTimer) aiTimer(); },
    };
  },
};
