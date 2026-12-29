// g021 — 青花瓷五子棋 (Porcelain Gomoku)
// 15×15 釉面青花瓷棋盘，智能攻防活三冲四 AI

export default {
  id: 'g021',
  mount(container, ctx) {
    container.innerHTML = '';
    container.style.position = 'relative';
    container.style.width = '100%';
    container.style.height = '100%';
    container.style.overflow = 'hidden';
    container.style.background = '#eef3f9';
    container.style.fontFamily = '"Songti SC", "STSong", "Noto Serif SC", Georgia, serif';
    container.style.userSelect = 'none';

    const BOARD_SIZE = 15;
    const EMPTY = 0;
    const BLACK = 1;
    const WHITE = 2;

    const DIFFS = [
      { id: 'easy', label: '初阶', depth: 1, noise: 90, baseScore: 600 },
      { id: 'medium', label: '精通', depth: 2, noise: 18, baseScore: 1000 },
      { id: 'hard', label: '国手', depth: 3, noise: 0, baseScore: 1600 },
    ];

    // Layout root: Canvas + subtle porcelain UI bar & modal
    const canvasWrap = document.createElement('div');
    canvasWrap.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;';
    container.appendChild(canvasWrap);

    const hi = ctx.utils.createHiDPICanvas(canvasWrap);
    let { canvas, ctx: g, w, h } = hi;

    // Top porcelain toolbar
    const topBar = document.createElement('div');
    topBar.style.cssText = `
      position:absolute;top:12px;left:50%;transform:translateX(-50%);
      display:flex;align-items:center;gap:8px;flex-wrap:wrap;justify-content:center;
      padding:6px 14px;border-radius:999px;
      background:rgba(248,251,255,0.92);
      border:1.5px solid rgba(30,78,140,0.38);
      box-shadow:0 6px 20px rgba(15,41,74,0.12), inset 0 1px 0 rgba(255,255,255,0.9);
      backdrop-filter:blur(6px);z-index:10;color:#0f294a;font-size:13px;
    `;
    container.appendChild(topBar);

    const statusBadge = document.createElement('span');
    statusBadge.style.cssText = `
      font-weight:700;letter-spacing:0.06em;padding:2px 10px;border-radius:999px;
      background:rgba(30,78,140,0.1);color:#1e4e8c;white-space:nowrap;
    `;
    topBar.appendChild(statusBadge);

    const mkBtn = (label, onClick) => {
      const b = document.createElement('button');
      b.textContent = label;
      b.style.cssText = `
        cursor:pointer;border:1px solid rgba(30,78,140,0.35);border-radius:999px;
        background:#f4f7fb;color:#0f294a;padding:4px 11px;font-size:12px;
        font-family:inherit;font-weight:600;letter-spacing:0.04em;
        transition:all .15s ease;
      `;
      b.addEventListener('mouseenter', () => {
        b.style.background = '#1e4e8c';
        b.style.color = '#f4f7fb';
      });
      b.addEventListener('mouseleave', () => {
        b.style.background = b.dataset.active === '1' ? '#1e4e8c' : '#f4f7fb';
        b.style.color = b.dataset.active === '1' ? '#f4f7fb' : '#0f294a';
      });
      b.addEventListener('click', onClick);
      return b;
    };

    const diffBtns = DIFFS.map((d, idx) => {
      const b = mkBtn(d.label, () => {
        if (state.diffIdx === idx) return;
        state.diffIdx = idx;
        updateDiffButtons();
        ctx.audio.sfx('click', 'ink');
        resetGame();
      });
      topBar.appendChild(b);
      return b;
    });

    const sideBtn = mkBtn('执黑先行', () => {
      state.playerColor = state.playerColor === BLACK ? WHITE : BLACK;
      sideBtn.textContent = state.playerColor === BLACK ? '执黑先行' : '执白后手';
      ctx.audio.sfx('click', 'ink');
      resetGame();
    });
    topBar.appendChild(sideBtn);

    const undoBtn = mkBtn('悔棋', () => undoMove());
    topBar.appendChild(undoBtn);

    const hintBtn = mkBtn('支招', () => showHint());
    topBar.appendChild(hintBtn);

    const restartBtn = mkBtn('新局', () => {
      ctx.audio.sfx('click', 'ink');
      resetGame();
    });
    topBar.appendChild(restartBtn);

    // Floating alert toast (e.g. 活四! 冲四!)
    const toastEl = document.createElement('div');
    toastEl.style.cssText = `
      position:absolute;bottom:18px;left:50%;transform:translateX(-50%) translateY(10px);
      padding:6px 18px;border-radius:999px;
      background:rgba(15,41,74,0.88);color:#f4f7fb;border:1px solid rgba(190,218,248,0.45);
      font-size:13px;letter-spacing:0.12em;opacity:0;pointer-events:none;
      transition:all .25s ease;z-index:12;box-shadow:0 6px 18px rgba(15,41,74,0.22);
    `;
    container.appendChild(toastEl);

    // Victory / Defeat porcelain scroll overlay
    const overlay = document.createElement('div');
    overlay.style.cssText = `
      position:absolute;inset:0;display:none;align-items:center;justify-content:center;
      background:rgba(15,41,74,0.34);backdrop-filter:blur(3px);z-index:20;
    `;
    const modal = document.createElement('div');
    modal.style.cssText = `
      min-width:270px;max-width:340px;padding:26px 28px;border-radius:16px;text-align:center;
      background:linear-gradient(160deg,#fbfdff 0%,#edf3fa 100%);
      border:2px solid #1e4e8c;
      box-shadow:0 20px 50px rgba(15,41,74,0.32), inset 0 0 0 4px rgba(30,78,140,0.12);
      color:#0f294a;
    `;
    const modalSeal = document.createElement('div');
    modalSeal.style.cssText = `
      display:inline-block;padding:3px 10px;border:1.5px solid #b8332a;color:#b8332a;
      border-radius:4px;font-size:12px;letter-spacing:0.2em;margin-bottom:8px;font-weight:700;
    `;
    const modalTitle = document.createElement('div');
    modalTitle.style.cssText = 'font-size:26px;font-weight:700;letter-spacing:0.12em;margin-bottom:6px;color:#0f294a;';
    const modalDesc = document.createElement('div');
    modalDesc.style.cssText = 'font-size:14px;color:#33547a;margin-bottom:18px;line-height:1.6;';
    const modalBtn = mkBtn('再弈一局', () => {
      ctx.audio.sfx('click', 'ink');
      resetGame();
    });
    modalBtn.style.padding = '8px 24px';
    modalBtn.style.fontSize = '14px';
    modalBtn.style.background = '#1e4e8c';
    modalBtn.style.color = '#f4f7fb';
    modalBtn.dataset.active = '1';
    modal.append(modalSeal, modalTitle, modalDesc, modalBtn);
    overlay.appendChild(modal);
    container.appendChild(overlay);

    // State
    const state = {
      board: [],
      history: [],
      turn: BLACK,
      playerColor: BLACK,
      diffIdx: 1,
      winner: 0,
      winLine: null,
      aiThinking: false,
      hover: null,
      hintPos: null,
      ripples: [],
      particles: [],
      toastTimer: 0,
      wins: 0,
      aiTimerId: null,
    };

    // Cached glaze crackle pattern seed
    const rng = ctx.utils.createSeededRng(21021);
    const crackles = [];
    for (let i = 0; i < 28; i++) {
      const x0 = rng();
      const y0 = rng();
      const pts = [[x0, y0]];
      let cx = x0, cy = y0;
      let ang = rng() * Math.PI * 2;
      for (let s = 0; s < 4; s++) {
        ang += (rng() - 0.5) * 0.9;
        cx += Math.cos(ang) * (0.04 + rng() * 0.06);
        cy += Math.sin(ang) * (0.04 + rng() * 0.06);
        pts.push([cx, cy]);
      }
      crackles.push(pts);
    }

    function updateDiffButtons() {
      diffBtns.forEach((b, i) => {
        const active = i === state.diffIdx;
        b.dataset.active = active ? '1' : '0';
        b.style.background = active ? '#1e4e8c' : '#f4f7fb';
        b.style.color = active ? '#f4f7fb' : '#0f294a';
      });
    }

    function showToast(msg) {
      toastEl.textContent = msg;
      toastEl.style.opacity = '1';
      toastEl.style.transform = 'translateX(-50%) translateY(0)';
      state.toastTimer = 2.2;
    }

    // Geometry calculation
    let geom = { bx: 0, by: 0, size: 400, cell: 24, pad: 24 };
    function computeGeom() {
      const topMargin = 62;
      const bottomMargin = 22;
      const sideMargin = 24;
      const availW = Math.max(240, w - sideMargin * 2);
      const availH = Math.max(240, h - topMargin - bottomMargin);
      const boardOuter = Math.min(availW, availH, 680);
      const pad = Math.max(20, boardOuter * 0.068);
      const inner = boardOuter - pad * 2;
      const cell = inner / (BOARD_SIZE - 1);
      const bx = (w - boardOuter) / 2;
      const by = topMargin + (availH - boardOuter) / 2;
      geom = { bx, by, size: boardOuter, cell, pad };
    }

    function cellToXY(r, c) {
      return {
        x: geom.bx + geom.pad + c * geom.cell,
        y: geom.by + geom.pad + r * geom.cell,
      };
    }

    function xyToCell(px, py) {
      const c = Math.round((px - (geom.bx + geom.pad)) / geom.cell);
      const r = Math.round((py - (geom.by + geom.pad)) / geom.cell);
      if (r < 0 || r >= BOARD_SIZE || c < 0 || c >= BOARD_SIZE) return null;
      const { x, y } = cellToXY(r, c);
      if (Math.hypot(px - x, py - y) > geom.cell * 0.48) return null;
      return { r, c };
    }

    // === Gomoku Rules & Smart Pattern AI ===
    const DIRS = [
      [0, 1],
      [1, 0],
      [1, 1],
      [1, -1],
    ];

    function checkWinAt(board, r, c, color) {
      for (const [dr, dc] of DIRS) {
        const line = [[r, c]];
        let rr = r + dr, cc = c + dc;
        while (rr >= 0 && rr < BOARD_SIZE && cc >= 0 && cc < BOARD_SIZE && board[rr][cc] === color) {
          line.push([rr, cc]);
          rr += dr;
          cc += dc;
        }
        rr = r - dr;
        cc = c - dc;
        while (rr >= 0 && rr < BOARD_SIZE && cc >= 0 && cc < BOARD_SIZE && board[rr][cc] === color) {
          line.unshift([rr, cc]);
          rr -= dr;
          cc -= dc;
        }
        if (line.length >= 5) return line;
      }
      return null;
    }

    // Score a single point for `color` assuming it's placed at (r, c)
    function evaluatePoint(board, r, c, color) {
      let total = 0;
      let openThreeCount = 0;
      let fourCount = 0;

      for (const [dr, dc] of DIRS) {
        let count = 1;
        let openEnds = 0;
        let gapLeft = false, gapRight = false;
        let extLeft = 0, extRight = 0;

        // Forward
        let rr = r + dr, cc = c + dc;
        while (rr >= 0 && rr < BOARD_SIZE && cc >= 0 && cc < BOARD_SIZE && board[rr][cc] === color) {
          count++;
          rr += dr;
          cc += dc;
        }
        if (rr >= 0 && rr < BOARD_SIZE && cc >= 0 && cc < BOARD_SIZE && board[rr][cc] === EMPTY) {
          openEnds++;
          // Check one-space jump (e.g. X_XX)
          const nr = rr + dr, nc = cc + dc;
          if (nr >= 0 && nr < BOARD_SIZE && nc >= 0 && nc < BOARD_SIZE && board[nr][nc] === color) {
            gapRight = true;
            let jr = nr, jc = nc;
            while (jr >= 0 && jr < BOARD_SIZE && jc >= 0 && jc < BOARD_SIZE && board[jr][jc] === color) {
              extRight++;
              jr += dr;
              jc += dc;
            }
          }
        }

        // Backward
        rr = r - dr;
        cc = c - dc;
        while (rr >= 0 && rr < BOARD_SIZE && cc >= 0 && cc < BOARD_SIZE && board[rr][cc] === color) {
          count++;
          rr -= dr;
          cc -= dc;
        }
        if (rr >= 0 && rr < BOARD_SIZE && cc >= 0 && cc < BOARD_SIZE && board[rr][cc] === EMPTY) {
          openEnds++;
          const nr = rr - dr, nc = cc - dc;
          if (nr >= 0 && nr < BOARD_SIZE && nc >= 0 && nc < BOARD_SIZE && board[nr][nc] === color) {
            gapLeft = true;
            let jr = nr, jc = nc;
            while (jr >= 0 && jr < BOARD_SIZE && jc >= 0 && jc < BOARD_SIZE && board[jr][jc] === color) {
              extLeft++;
              jr -= dr;
              jc -= dc;
            }
          }
        }

        if (count >= 5) {
          total += 1000000;
        } else if (count === 4) {
          if (openEnds === 2) {
            total += 120000;
            fourCount += 2;
          } else if (openEnds === 1) {
            total += 18000;
            fourCount += 1;
          }
        } else if (count === 3) {
          if (openEnds === 2) {
            total += 14000;
            openThreeCount++;
          } else if (openEnds === 1) {
            total += 1400;
          }
        } else if (count === 2) {
          if (openEnds === 2) total += 1100;
          else if (openEnds === 1) total += 160;
        } else if (count === 1 && openEnds === 2) {
          total += 40;
        }

        // Jump patterns (broken four / broken three)
        const bestJump = count + Math.max(gapLeft ? extLeft : 0, gapRight ? extRight : 0);
        if (bestJump >= 4 && count < 4) {
          total += 14500;
          fourCount += 1;
        } else if (bestJump === 3 && openEnds === 2 && count < 3) {
          total += 8500;
          openThreeCount++;
        }
      }

      // Combos: Double Four, Four-Three, Double Three
      if (fourCount >= 2) total += 95000;
      else if (fourCount >= 1 && openThreeCount >= 1) total += 75000;
      else if (openThreeCount >= 2) total += 52000;

      // Center preference
      const distCenter = Math.abs(r - 7) + Math.abs(c - 7);
      total += (14 - distCenter) * 4;
      return total;
    }

    function getCandidates(board, maxCount = 14) {
      const seen = new Uint8Array(BOARD_SIZE * BOARD_SIZE);
      let hasStone = false;
      for (let r = 0; r < BOARD_SIZE; r++) {
        for (let c = 0; c < BOARD_SIZE; c++) {
          if (board[r][c] !== EMPTY) {
            hasStone = true;
            for (let dr = -2; dr <= 2; dr++) {
              for (let dc = -2; dc <= 2; dc++) {
                const nr = r + dr, nc = c + dc;
                if (nr >= 0 && nr < BOARD_SIZE && nc >= 0 && nc < BOARD_SIZE && board[nr][nc] === EMPTY) {
                  seen[nr * BOARD_SIZE + nc] = 1;
                }
              }
            }
          }
        }
      }
      if (!hasStone) return [{ r: 7, c: 7, score: 100 }];

      const list = [];
      for (let i = 0; i < seen.length; i++) {
        if (!seen[i]) continue;
        const r = (i / BOARD_SIZE) | 0;
        const c = i % BOARD_SIZE;
        const sB = evaluatePoint(board, r, c, BLACK);
        const sW = evaluatePoint(board, r, c, WHITE);
        list.push({ r, c, score: Math.max(sB, sW) + Math.min(sB, sW) * 0.35 });
      }
      list.sort((a, b) => b.score - a.score);
      return list.slice(0, maxCount);
    }

    function evaluateBoardGlobal(board, aiColor) {
      const opp = aiColor === BLACK ? WHITE : BLACK;
      let score = 0;
      // Scan lines in all 4 directions
      const evalLine = (arr) => {
        const n = arr.length;
        let i = 0;
        while (i < n) {
          const col = arr[i];
          if (col === EMPTY) { i++; continue; }
          let j = i;
          while (j < n && arr[j] === col) j++;
          const len = j - i;
          const openL = i > 0 && arr[i - 1] === EMPTY ? 1 : 0;
          const openR = j < n && arr[j] === EMPTY ? 1 : 0;
          const open = openL + openR;
          let val = 0;
          if (len >= 5) val = 1000000;
          else if (len === 4) val = open === 2 ? 100000 : open === 1 ? 12000 : 0;
          else if (len === 3) val = open === 2 ? 10000 : open === 1 ? 900 : 0;
          else if (len === 2) val = open === 2 ? 700 : open === 1 ? 100 : 0;
          else if (len === 1 && open === 2) val = 18;
          if (col === aiColor) score += val;
          else score -= val * 1.15;
          i = j;
        }
      };

      const line = [];
      // Horizontal & vertical
      for (let r = 0; r < BOARD_SIZE; r++) {
        line.length = 0;
        for (let c = 0; c < BOARD_SIZE; c++) line.push(board[r][c]);
        evalLine(line);
      }
      for (let c = 0; c < BOARD_SIZE; c++) {
        line.length = 0;
        for (let r = 0; r < BOARD_SIZE; r++) line.push(board[r][c]);
        evalLine(line);
      }
      // Diagonals
      for (let k = -BOARD_SIZE + 5; k <= BOARD_SIZE - 5; k++) {
        line.length = 0;
        for (let r = 0; r < BOARD_SIZE; r++) {
          const c = r - k;
          if (c >= 0 && c < BOARD_SIZE) line.push(board[r][c]);
        }
        evalLine(line);
      }
      for (let k = 4; k <= 2 * BOARD_SIZE - 6; k++) {
        line.length = 0;
        for (let r = 0; r < BOARD_SIZE; r++) {
          const c = k - r;
          if (c >= 0 && c < BOARD_SIZE) line.push(board[r][c]);
        }
        evalLine(line);
      }
      return score;
    }

    function chooseBestMove(board, aiColor, diff) {
      const opp = aiColor === BLACK ? WHITE : BLACK;
      const cands = getCandidates(board, diff.depth >= 3 ? 12 : 14);
      if (cands.length === 1) return cands[0];

      // 1. Immediate win check
      for (const m of cands) {
        board[m.r][m.c] = aiColor;
        const win = checkWinAt(board, m.r, m.c, aiColor);
        board[m.r][m.c] = EMPTY;
        if (win) return m;
      }

      // 2. Immediate block opponent win
      for (const m of cands) {
        board[m.r][m.c] = opp;
        const oppWin = checkWinAt(board, m.r, m.c, opp);
        board[m.r][m.c] = EMPTY;
        if (oppWin) return m;
      }

      // 3. Tactical priority for open-four / double-three
      let bestTac = null;
      let bestTacScore = -Infinity;
      for (const m of cands) {
        const atk = evaluatePoint(board, m.r, m.c, aiColor);
        const def = evaluatePoint(board, m.r, m.c, opp);
        if (atk >= 100000) return m;
        const comb = atk * 1.08 + def * 0.98 + (Math.random() * diff.noise);
        if (comb > bestTacScore) {
          bestTacScore = comb;
          bestTac = m;
        }
      }

      if (diff.depth <= 1) return bestTac;

      // Alpha-Beta Search
      const searchCands = cands.slice(0, diff.depth >= 3 ? 9 : 11);
      function alphabeta(depth, alpha, beta, maximizing) {
        const curColor = maximizing ? aiColor : opp;
        if (depth === 0) return evaluateBoardGlobal(board, aiColor);
        const moves = getCandidates(board, 8);
        if (!moves.length) return 0;

        if (maximizing) {
          let val = -Infinity;
          for (const mv of moves) {
            board[mv.r][mv.c] = curColor;
            let sc;
            if (checkWinAt(board, mv.r, mv.c, curColor)) {
              sc = 900000 + depth * 1000;
            } else {
              sc = alphabeta(depth - 1, alpha, beta, false);
            }
            board[mv.r][mv.c] = EMPTY;
            if (sc > val) val = sc;
            if (val > alpha) alpha = val;
            if (alpha >= beta) break;
          }
          return val;
        } else {
          let val = Infinity;
          for (const mv of moves) {
            board[mv.r][mv.c] = curColor;
            let sc;
            if (checkWinAt(board, mv.r, mv.c, curColor)) {
              sc = -900000 - depth * 1000;
            } else {
              sc = alphabeta(depth - 1, alpha, beta, true);
            }
            board[mv.r][mv.c] = EMPTY;
            if (sc < val) val = sc;
            if (val < beta) beta = val;
            if (alpha >= beta) break;
          }
          return val;
        }
      }

      let bestMove = searchCands[0];
      let bestVal = -Infinity;
      for (const mv of searchCands) {
        board[mv.r][mv.c] = aiColor;
        const score = alphabeta(diff.depth - 1, -Infinity, Infinity, false)
          + evaluatePoint(board, mv.r, mv.c, aiColor) * 0.05
          + (Math.random() - 0.5) * diff.noise;
        board[mv.r][mv.c] = EMPTY;
        if (score > bestVal) {
          bestVal = score;
          bestMove = mv;
        }
      }
      return bestMove;
    }

    // === Game Actions ===
    function updateHud() {
      const moves = state.history.length;
      const diff = DIFFS[state.diffIdx];
      const who = state.turn === BLACK ? '黑子' : '白子';
      const isPlayerTurn = state.turn === state.playerColor;
      if (state.winner) {
        statusBadge.textContent = state.winner === 3 ? '和棋收官' : (state.winner === state.playerColor ? '青花胜局' : '对手胜出');
      } else {
        statusBadge.textContent = state.aiThinking ? '弈者沉思…' : (isPlayerTurn ? `轮到你 · ${who}` : `电脑 · ${who}`);
      }
      ctx.setHudInfo(`${diff.label} · 第 ${moves} 手 · 连胜 ${state.wins}`);
    }

    function placeStone(r, c, color) {
      if (state.board[r][c] !== EMPTY || state.winner) return false;
      state.board[r][c] = color;
      state.history.push({ r, c, color, time: performance.now() });
      state.hintPos = null;

      // Visual ripple & porcelain chime
      const { x, y } = cellToXY(r, c);
      state.ripples.push({ x, y, r: geom.cell * 0.25, maxR: geom.cell * 1.45, alpha: 0.7, color: color === BLACK ? '#1e4e8c' : '#5b8cc7' });
      if (color === BLACK) {
        ctx.audio.playTone(340, 0.07, 'triangle', 0.32, 210);
        ctx.audio.playNoise(0.025, 0.14, 1500, 4800);
      } else {
        ctx.audio.playTone(460, 0.08, 'sine', 0.28, 360);
        ctx.audio.playNoise(0.02, 0.1, 2200, 5600);
      }

      // Check threat alert
      const winLine = checkWinAt(state.board, r, c, color);
      if (winLine) {
        state.winner = color;
        state.winLine = winLine;
        finishGame(color);
        return true;
      }

      if (state.history.length >= BOARD_SIZE * BOARD_SIZE) {
        state.winner = 3;
        finishGame(3);
        return true;
      }

      // Threat toast
      const threat = evaluatePoint(state.board, r, c, color);
      if (threat >= 100000) showToast(color === BLACK ? '黑棋成活四！' : '白棋成活四！');
      else if (threat >= 50000) showToast(color === BLACK ? '黑棋双活三！' : '白棋双活三！');
      else if (threat >= 17000) showToast(color === BLACK ? '黑棋冲四！' : '白棋冲四！');

      state.turn = color === BLACK ? WHITE : BLACK;
      updateHud();
      return true;
    }

    function finishGame(winner) {
      updateHud();
      const playerWon = winner === state.playerColor;
      const draw = winner === 3;
      if (playerWon) {
        state.wins++;
        const diff = DIFFS[state.diffIdx];
        const moveBonus = Math.max(100, (120 - state.history.length) * 12);
        const score = diff.baseScore + moveBonus + (state.wins - 1) * 150;
        ctx.reportScore(score);
        ctx.reportState('won');
        ctx.audio.sfx('win', 'guzheng');
        // Celebration petals
        for (const [r, c] of state.winLine) {
          const { x, y } = cellToXY(r, c);
          for (let i = 0; i < 8; i++) {
            const ang = (Math.PI * 2 * i) / 8 + Math.random() * 0.4;
            const spd = 40 + Math.random() * 90;
            state.particles.push({
              x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd - 20,
              size: 3 + Math.random() * 3.5, life: 1.2 + Math.random() * 0.5,
              maxLife: 1.7, color: i % 2 === 0 ? '#1e4e8c' : '#d4af37',
            });
          }
        }
        modalSeal.textContent = '青花妙手';
        modalTitle.textContent = '五子连珠 · 胜';
        modalDesc.textContent = `共弈 ${state.history.length} 手击败${DIFFS[state.diffIdx].label}棋手，本局得分 ${score}。`;
      } else if (draw) {
        ctx.reportState('gameover');
        modalSeal.textContent = '平分秋色';
        modalTitle.textContent = '棋逢对手 · 和';
        modalDesc.textContent = '满盘落子，不分伯仲。';
      } else {
        state.wins = 0;
        ctx.reportState('gameover');
        ctx.audio.sfx('lose', 'ink');
        modalSeal.textContent = '覆盘再战';
        modalTitle.textContent = '惜败一招';
        modalDesc.textContent = `对手在第 ${state.history.length} 手连成五子，可点击新局再试锋芒。`;
      }
      ctx.setTimeout(() => {
        if (state.winner) overlay.style.display = 'flex';
      }, 650);
    }

    function triggerAI() {
      if (state.winner || state.turn === state.playerColor || state.aiThinking) return;
      state.aiThinking = true;
      updateHud();
      const aiColor = state.playerColor === BLACK ? WHITE : BLACK;
      const diff = DIFFS[state.diffIdx];
      ctx.setTimeout(() => {
        if (state.winner || state.turn !== aiColor) {
          state.aiThinking = false;
          return;
        }
        const mv = chooseBestMove(state.board, aiColor, diff);
        state.aiThinking = false;
        if (mv) placeStone(mv.r, mv.c, aiColor);
      }, 240);
    }

    function undoMove() {
      if (state.aiThinking || state.history.length === 0) return;
      overlay.style.display = 'none';
      state.winner = 0;
      state.winLine = null;
      state.hintPos = null;
      // Pop back to player's turn (usually 2 moves, or 1 if player just won)
      let pops = state.turn === state.playerColor ? 2 : 1;
      if (state.history.length < pops) pops = state.history.length;
      for (let i = 0; i < pops; i++) {
        const last = state.history.pop();
        if (last) state.board[last.r][last.c] = EMPTY;
      }
      state.turn = state.history.length % 2 === 0 ? BLACK : WHITE;
      ctx.audio.sfx('click', 'ink');
      updateHud();
      if (state.turn !== state.playerColor) triggerAI();
    }

    function showHint() {
      if (state.winner || state.aiThinking || state.turn !== state.playerColor) return;
      const mv = chooseBestMove(state.board, state.playerColor, DIFFS[1]);
      if (mv) {
        state.hintPos = { r: mv.r, c: mv.c, pulse: 0 };
        ctx.audio.sfx('bell', 'ink');
        showToast(`建议落子：${String.fromCharCode(65 + mv.c)}${15 - mv.r}`);
      }
    }

    function resetGame() {
      state.board = Array.from({ length: BOARD_SIZE }, () => new Array(BOARD_SIZE).fill(EMPTY));
      state.history = [];
      state.turn = BLACK;
      state.winner = 0;
      state.winLine = null;
      state.aiThinking = false;
      state.hintPos = null;
      state.ripples = [];
      state.particles = [];
      overlay.style.display = 'none';
      ctx.reportState('playing');
      updateDiffButtons();
      updateHud();
      if (state.playerColor === WHITE) {
        triggerAI();
      }
    }

    // === Input Handling ===
    const onPointerMove = (e) => {
      const rect = canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      state.hover = xyToCell(px, py);
      canvas.style.cursor = state.hover && !state.winner && state.turn === state.playerColor && state.board[state.hover.r][state.hover.c] === EMPTY
        ? 'pointer' : 'default';
    };

    const onPointerDown = (e) => {
      if (e.button !== 0) return;
      if (state.winner || state.aiThinking || state.turn !== state.playerColor) return;
      const rect = canvas.getBoundingClientRect();
      const pos = xyToCell(e.clientX - rect.left, e.clientY - rect.top);
      if (!pos) return;
      if (placeStone(pos.r, pos.c, state.playerColor)) {
        if (!state.winner) triggerAI();
      }
    };

    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => {
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerdown', onPointerDown);
    });

    ctx.onKey((e) => {
      if (e.key === 'z' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        undoMove();
      } else if (e.key === 'h' || e.key === 'H') {
        showHint();
      }
    });

    ctx.onResize(() => {
      const sz = hi.resize();
      w = sz.w;
      h = sz.h;
      computeGeom();
    });

    // === Porcelain Glaze & Lotus Corner Rendering ===
    function drawCornerScroll(c2d, cx, cy, sx, sy, scale) {
      c2d.save();
      c2d.translate(cx, cy);
      c2d.scale(sx * scale, sy * scale);
      c2d.strokeStyle = 'rgba(30, 78, 140, 0.42)';
      c2d.lineWidth = 1.6;
      c2d.beginPath();
      c2d.moveTo(0, 0);
      c2d.lineTo(28, 0);
      c2d.lineTo(28, 7);
      c2d.lineTo(7, 7);
      c2d.lineTo(7, 28);
      c2d.lineTo(0, 28);
      c2d.closePath();
      c2d.stroke();

      // Delicate cobalt lotus bud curl
      c2d.beginPath();
      c2d.moveTo(12, 12);
      c2d.quadraticCurveTo(26, 12, 26, 22);
      c2d.quadraticCurveTo(26, 28, 19, 28);
      c2d.quadraticCurveTo(13, 28, 14, 21);
      c2d.stroke();

      c2d.fillStyle = 'rgba(30, 78, 140, 0.22)';
      c2d.beginPath();
      c2d.arc(19, 19, 3.2, 0, Math.PI * 2);
      c2d.fill();
      c2d.restore();
    }

    function drawStone(c2d, x, y, radius, color, alpha = 1) {
      c2d.save();
      c2d.globalAlpha = alpha;
      // Soft porcelain contact shadow
      c2d.fillStyle = 'rgba(15, 41, 74, 0.28)';
      c2d.beginPath();
      c2d.ellipse(x + radius * 0.14, y + radius * 0.2, radius * 0.96, radius * 0.88, 0, 0, Math.PI * 2);
      c2d.fill();

      if (color === BLACK) {
        // Deep cobalt-obsidian porcelain stone
        const grad = c2d.createRadialGradient(
          x - radius * 0.34, y - radius * 0.34, radius * 0.08,
          x, y, radius
        );
        grad.addColorStop(0, '#446b9e');
        grad.addColorStop(0.28, '#1a3a66');
        grad.addColorStop(0.75, '#0c203b');
        grad.addColorStop(1, '#061121');
        c2d.fillStyle = grad;
        c2d.beginPath();
        c2d.arc(x, y, radius, 0, Math.PI * 2);
        c2d.fill();

        // Glaze specular arc
        c2d.fillStyle = 'rgba(215, 236, 255, 0.36)';
        c2d.beginPath();
        c2d.ellipse(x - radius * 0.28, y - radius * 0.3, radius * 0.3, radius * 0.18, -0.6, 0, Math.PI * 2);
        c2d.fill();
      } else {
        // Translucent jade-white celadon porcelain stone with cobalt rim tint
        const grad = c2d.createRadialGradient(
          x - radius * 0.32, y - radius * 0.34, radius * 0.05,
          x, y, radius
        );
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(0.65, '#edf3fa');
        grad.addColorStop(0.92, '#c8d9ec');
        grad.addColorStop(1, '#8fb0d4');
        c2d.fillStyle = grad;
        c2d.beginPath();
        c2d.arc(x, y, radius, 0, Math.PI * 2);
        c2d.fill();

        c2d.strokeStyle = 'rgba(30, 78, 140, 0.35)';
        c2d.lineWidth = 1;
        c2d.stroke();

        // Crisp porcelain highlight
        c2d.fillStyle = 'rgba(255, 255, 255, 0.85)';
        c2d.beginPath();
        c2d.ellipse(x - radius * 0.3, y - radius * 0.3, radius * 0.26, radius * 0.15, -0.6, 0, Math.PI * 2);
        c2d.fill();
      }
      c2d.restore();
    }

    function render(dt, nowSec) {
      // Update timers & particles
      if (state.toastTimer > 0) {
        state.toastTimer -= dt;
        if (state.toastTimer <= 0) {
          toastEl.style.opacity = '0';
          toastEl.style.transform = 'translateX(-50%) translateY(10px)';
        }
      }
      if (state.hintPos) state.hintPos.pulse += dt * 4;

      for (let i = state.ripples.length - 1; i >= 0; i--) {
        const rp = state.ripples[i];
        rp.r += dt * geom.cell * 2.4;
        rp.alpha -= dt * 1.1;
        if (rp.alpha <= 0) state.ripples.splice(i, 1);
      }

      for (let i = state.particles.length - 1; i >= 0; i--) {
        const p = state.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 120 * dt;
        p.life -= dt;
        if (p.life <= 0) state.particles.splice(i, 1);
      }

      // 1. Soft porcelain backdrop
      const bg = g.createRadialGradient(w * 0.5, h * 0.45, 40, w * 0.5, h * 0.5, Math.max(w, h) * 0.78);
      bg.addColorStop(0, '#f8fbff');
      bg.addColorStop(0.65, '#e6eef7');
      bg.addColorStop(1, '#d3e0ef');
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);

      // Subtle cobalt water-wave wash at corners of viewport
      g.save();
      g.strokeStyle = 'rgba(30, 78, 140, 0.06)';
      g.lineWidth = 1.4;
      for (let k = 1; k <= 5; k++) {
        g.beginPath();
        g.arc(0, h, k * 42, -Math.PI / 2, 0);
        g.stroke();
        g.beginPath();
        g.arc(w, 0, k * 42, Math.PI / 2, Math.PI);
        g.stroke();
      }
      g.restore();

      // 2. Porcelain Board Plaque
      const { bx, by, size, cell, pad } = geom;
      const rad = 16;

      // Drop shadow under porcelain slab
      g.save();
      g.shadowColor = 'rgba(15, 41, 74, 0.22)';
      g.shadowBlur = 28;
      g.shadowOffsetY = 10;
      g.fillStyle = '#f4f7fb';
      g.beginPath();
      g.roundRect(bx, by, size, size, rad);
      g.fill();
      g.restore();

      // Glazed porcelain surface gradient
      const slabGrad = g.createLinearGradient(bx, by, bx + size, by + size);
      slabGrad.addColorStop(0, '#ffffff');
      slabGrad.addColorStop(0.45, '#f4f7fb');
      slabGrad.addColorStop(1, '#e4edf7');
      g.fillStyle = slabGrad;
      g.beginPath();
      g.roundRect(bx, by, size, size, rad);
      g.fill();

      // Subtle 开片 (ice-crackle porcelain glaze texture) clipped to slab
      g.save();
      g.beginPath();
      g.roundRect(bx, by, size, size, rad);
      g.clip();
      g.strokeStyle = 'rgba(30, 78, 140, 0.045)';
      g.lineWidth = 0.8;
      for (const pts of crackles) {
        g.beginPath();
        g.moveTo(bx + pts[0][0] * size, by + pts[0][1] * size);
        for (let i = 1; i < pts.length; i++) {
          g.lineTo(bx + pts[i][0] * size, by + pts[i][1] * size);
        }
        g.stroke();
      }
      // Glossy diagonal porcelain sheen
      const sheen = g.createLinearGradient(bx, by, bx + size * 0.7, by + size * 0.7);
      sheen.addColorStop(0, 'rgba(255,255,255,0.65)');
      sheen.addColorStop(0.35, 'rgba(255,255,255,0.0)');
      sheen.addColorStop(1, 'rgba(30,78,140,0.05)');
      g.fillStyle = sheen;
      g.fillRect(bx, by, size, size);
      g.restore();

      // Double cobalt porcelain rim border
      g.strokeStyle = '#1e4e8c';
      g.lineWidth = 2.6;
      g.beginPath();
      g.roundRect(bx + 2, by + 2, size - 4, size - 4, rad - 1);
      g.stroke();

      g.strokeStyle = 'rgba(30, 78, 140, 0.35)';
      g.lineWidth = 1;
      g.beginPath();
      g.roundRect(bx + 7, by + 7, size - 14, size - 14, rad - 5);
      g.stroke();

      // Four corner cobalt scroll motifs
      const sc = Math.max(0.55, Math.min(1, size / 560));
      drawCornerScroll(g, bx + 10, by + 10, 1, 1, sc);
      drawCornerScroll(g, bx + size - 10, by + 10, -1, 1, sc);
      drawCornerScroll(g, bx + 10, by + size - 10, 1, -1, sc);
      drawCornerScroll(g, bx + size - 10, by + size - 10, -1, -1, sc);

      // 3. 15x15 Cobalt Grid
      const gx0 = bx + pad;
      const gy0 = by + pad;
      const gLen = (BOARD_SIZE - 1) * cell;

      g.strokeStyle = 'rgba(15, 41, 74, 0.56)';
      g.lineWidth = 1.1;
      g.beginPath();
      for (let i = 0; i < BOARD_SIZE; i++) {
        const p = i * cell;
        g.moveTo(gx0, gy0 + p);
        g.lineTo(gx0 + gLen, gy0 + p);
        g.moveTo(gx0 + p, gy0);
        g.lineTo(gx0 + p, gy0 + gLen);
      }
      g.stroke();

      // Outer grid line slightly thicker
      g.strokeStyle = '#1e4e8c';
      g.lineWidth = 1.8;
      g.strokeRect(gx0, gy0, gLen, gLen);

      // Star points (天元 & 四星)
      const stars = [[3, 3], [3, 11], [11, 3], [11, 11], [7, 7]];
      g.fillStyle = '#1e4e8c';
      for (const [sr, sc2] of stars) {
        const { x, y } = cellToXY(sr, sc2);
        g.beginPath();
        g.arc(x, y, sr === 7 ? Math.max(3.6, cell * 0.14) : Math.max(2.8, cell * 0.11), 0, Math.PI * 2);
        g.fill();
      }

      // Subtle coordinates along left/bottom
      if (cell >= 20) {
        g.fillStyle = 'rgba(30, 78, 140, 0.52)';
        g.font = `${Math.max(9, Math.floor(cell * 0.3))}px Georgia, serif`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        for (let i = 0; i < BOARD_SIZE; i++) {
          g.fillText(String.fromCharCode(65 + i), gx0 + i * cell, gy0 + gLen + pad * 0.52);
          g.fillText(String(15 - i), gx0 - pad * 0.52, gy0 + i * cell);
        }
      }

      // 4. Ripples
      for (const rp of state.ripples) {
        g.save();
        g.strokeStyle = rp.color;
        g.globalAlpha = Math.max(0, rp.alpha);
        g.lineWidth = 2;
        g.beginPath();
        g.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
        g.stroke();
        g.restore();
      }

      // 5. Hint marker
      if (state.hintPos && !state.winner) {
        const { x, y } = cellToXY(state.hintPos.r, state.hintPos.c);
        const pulse = 0.5 + 0.5 * Math.sin(state.hintPos.pulse);
        g.save();
        g.strokeStyle = '#c83e37';
        g.lineWidth = 2;
        g.setLineDash([4, 3]);
        g.beginPath();
        g.arc(x, y, cell * (0.36 + pulse * 0.1), 0, Math.PI * 2);
        g.stroke();
        g.restore();
      }

      // 6. Hover ghost stone
      if (state.hover && !state.winner && !state.aiThinking && state.turn === state.playerColor) {
        const { r, c } = state.hover;
        if (state.board[r][c] === EMPTY) {
          const { x, y } = cellToXY(r, c);
          drawStone(g, x, y, cell * 0.43, state.playerColor, 0.42);
        }
      }

      // 7. Placed Stones
      const stoneR = cell * 0.44;
      for (let r = 0; r < BOARD_SIZE; r++) {
        for (let c = 0; c < BOARD_SIZE; c++) {
          const v = state.board[r][c];
          if (v !== EMPTY) {
            const { x, y } = cellToXY(r, c);
            drawStone(g, x, y, stoneR, v, 1);
          }
        }
      }

      // Last move cinnabar red seal dot (朱砂落子印)
      if (state.history.length > 0) {
        const last = state.history[state.history.length - 1];
        const { x, y } = cellToXY(last.r, last.c);
        g.save();
        g.strokeStyle = '#d13b32';
        g.fillStyle = '#d13b32';
        g.lineWidth = 1.6;
        g.beginPath();
        g.arc(x, y, stoneR * 0.25, 0, Math.PI * 2);
        g.fill();
        g.beginPath();
        g.arc(x, y, stoneR * 0.45, 0, Math.PI * 2);
        g.stroke();
        g.restore();
      }

      // 8. Winning 5-in-a-row line
      if (state.winLine && state.winLine.length >= 5) {
        const first = cellToXY(state.winLine[0][0], state.winLine[0][1]);
        const last = cellToXY(state.winLine[state.winLine.length - 1][0], state.winLine[state.winLine.length - 1][1]);
        const glow = 0.65 + 0.35 * Math.sin(nowSec * 5);
        g.save();
        g.strokeStyle = `rgba(212, 160, 40, ${glow})`;
        g.lineWidth = Math.max(5, cell * 0.2);
        g.lineCap = 'round';
        g.shadowColor = '#f4c542';
        g.shadowBlur = 16;
        g.beginPath();
        g.moveTo(first.x, first.y);
        g.lineTo(last.x, last.y);
        g.stroke();
        g.restore();
      }

      // 9. Particles
      for (const p of state.particles) {
        g.save();
        g.globalAlpha = Math.max(0, p.life / p.maxLife);
        g.fillStyle = p.color;
        g.beginPath();
        g.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }
    }

    computeGeom();
    resetGame();
    ctx.raf(render);

    return {
      restart() {
        resetGame();
      },
      destroy() {
        container.innerHTML = '';
      },
    };
  },
};
