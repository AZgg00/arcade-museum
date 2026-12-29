// g022 — 丝绒黑白棋 (Velvet Reversi)
// 墨绿天鹅绒赌桌风格，经典奥赛罗黑白棋：合法步提示、3D翻转动画与占角AI

export default {
  id: 'g022',
  mount(container, ctx) {
    container.innerHTML = '';
    container.style.position = 'relative';
    container.style.width = '100%';
    container.style.height = '100%';
    container.style.overflow = 'hidden';
    container.style.background = '#0d2e1e';
    container.style.fontFamily = '"Playfair Display", "Songti SC", Georgia, serif';
    container.style.userSelect = 'none';

    const N = 8;
    const EMPTY = 0;
    const BLACK = 1; // Player
    const WHITE = 2; // AI

    const DIRS = [
      [-1, -1], [-1, 0], [-1, 1],
      [0, -1],           [0, 1],
      [1, -1],  [1, 0],  [1, 1],
    ];

    // Classic Reversi positional weight matrix (heavy corners, avoid X/C squares)
    const WEIGHTS = [
      [120, -25,  20,   8,   8,  20, -25, 120],
      [-25, -45,  -4,  -2,  -2,  -4, -45, -25],
      [ 20,  -4,  12,   3,   3,  12,  -4,  20],
      [  8,  -2,   3,   2,   2,   3,  -2,   8],
      [  8,  -2,   3,   2,   2,   3,  -2,   8],
      [ 20,  -4,  12,   3,   3,  12,  -4,  20],
      [-25, -45,  -4,  -2,  -2,  -4, -45, -25],
      [120, -25,  20,   8,   8,  20, -25, 120],
    ];

    const DIFFS = [
      { id: 'easy', label: '入门', depth: 2, noise: 45, bonus: 400 },
      { id: 'medium', label: '稳健', depth: 3, noise: 10, bonus: 800 },
      { id: 'hard', label: '大师', depth: 4, noise: 0, bonus: 1400 },
    ];

    const canvasWrap = document.createElement('div');
    canvasWrap.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;';
    container.appendChild(canvasWrap);

    const hi = ctx.utils.createHiDPICanvas(canvasWrap);
    let { canvas, ctx: g, w, h } = hi;

    // Top velvet & brass control bar
    const topBar = document.createElement('div');
    topBar.style.cssText = `
      position:absolute;top:12px;left:50%;transform:translateX(-50%);
      display:flex;align-items:center;gap:8px;flex-wrap:wrap;justify-content:center;
      padding:6px 14px;border-radius:10px;
      background:linear-gradient(180deg, rgba(16,48,33,0.92), rgba(10,32,22,0.95));
      border:1.5px solid rgba(242,208,107,0.55);
      box-shadow:0 8px 24px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,244,196,0.2);
      color:#f8fafc;font-size:13px;z-index:10;
    `;
    container.appendChild(topBar);

    // Disc counters pill
    const scorePill = document.createElement('div');
    scorePill.style.cssText = `
      display:flex;align-items:center;gap:10px;padding:3px 12px;border-radius:999px;
      background:rgba(0,0,0,0.32);border:1px solid rgba(242,208,107,0.35);
      font-weight:700;letter-spacing:0.04em;white-space:nowrap;
    `;
    topBar.appendChild(scorePill);

    const turnLabel = document.createElement('span');
    turnLabel.style.cssText = 'color:#f2d06b;font-weight:700;padding:0 6px;white-space:nowrap;';
    topBar.appendChild(turnLabel);

    const mkBtn = (text, onClick) => {
      const b = document.createElement('button');
      b.textContent = text;
      b.style.cssText = `
        cursor:pointer;border:1px solid rgba(242,208,107,0.48);border-radius:6px;
        background:rgba(22,74,50,0.85);color:#f8fafc;padding:4px 10px;font-size:12px;
        font-family:inherit;font-weight:600;transition:all .15s ease;
      `;
      b.addEventListener('mouseenter', () => {
        b.style.background = '#f2d06b';
        b.style.color = '#12281d';
      });
      b.addEventListener('mouseleave', () => {
        const active = b.dataset.active === '1';
        b.style.background = active ? '#f2d06b' : 'rgba(22,74,50,0.85)';
        b.style.color = active ? '#12281d' : '#f8fafc';
      });
      b.addEventListener('click', onClick);
      return b;
    };

    const diffBtns = DIFFS.map((d, i) => {
      const b = mkBtn(d.label, () => {
        if (state.diffIdx === i) return;
        state.diffIdx = i;
        syncDiffBtns();
        ctx.audio.sfx('click', 'wood');
        resetGame();
      });
      topBar.appendChild(b);
      return b;
    });

    const hintToggleBtn = mkBtn('提示:开', () => {
      state.showHints = !state.showHints;
      hintToggleBtn.textContent = state.showHints ? '提示:开' : '提示:关';
      ctx.audio.sfx('click', 'wood');
    });
    topBar.appendChild(hintToggleBtn);

    const undoBtn = mkBtn('悔棋', () => undoMove());
    topBar.appendChild(undoBtn);

    const restartBtn = mkBtn('新局', () => {
      ctx.audio.sfx('click', 'wood');
      resetGame();
    });
    topBar.appendChild(restartBtn);

    // Floating pass / corner toast
    const toast = document.createElement('div');
    toast.style.cssText = `
      position:absolute;bottom:20px;left:50%;transform:translateX(-50%) translateY(8px);
      padding:7px 20px;border-radius:999px;
      background:rgba(12,38,26,0.92);color:#f2d06b;border:1.5px solid #f2d06b;
      font-size:14px;font-weight:700;letter-spacing:0.1em;opacity:0;pointer-events:none;
      transition:all .25s ease;z-index:12;box-shadow:0 8px 24px rgba(0,0,0,0.45);
    `;
    container.appendChild(toast);

    // Game Over Overlay
    const overlay = document.createElement('div');
    overlay.style.cssText = `
      position:absolute;inset:0;display:none;align-items:center;justify-content:center;
      background:rgba(6,22,15,0.62);backdrop-filter:blur(4px);z-index:20;
    `;
    const modal = document.createElement('div');
    modal.style.cssText = `
      min-width:270px;max-width:340px;padding:28px 28px;border-radius:14px;text-align:center;
      background:radial-gradient(circle at 50% 0%, #1d5d3f 0%, #0e3221 100%);
      border:2px solid #f2d06b;
      box-shadow:0 22px 54px rgba(0,0,0,0.55), inset 0 0 0 4px rgba(242,208,107,0.16);
      color:#f8fafc;
    `;
    const mTitle = document.createElement('div');
    mTitle.style.cssText = 'font-size:26px;font-weight:700;color:#f2d06b;letter-spacing:0.08em;margin-bottom:8px;';
    const mScore = document.createElement('div');
    mScore.style.cssText = 'font-size:18px;font-weight:700;margin-bottom:8px;color:#ffffff;';
    const mDesc = document.createElement('div');
    mDesc.style.cssText = 'font-size:13px;color:#d1fae5;margin-bottom:20px;line-height:1.6;';
    const mBtn = mkBtn('再来一局', () => {
      ctx.audio.sfx('click', 'wood');
      resetGame();
    });
    mBtn.style.padding = '8px 26px';
    mBtn.style.fontSize = '14px';
    mBtn.style.background = '#f2d06b';
    mBtn.style.color = '#12281d';
    mBtn.dataset.active = '1';
    modal.append(mTitle, mScore, mDesc, mBtn);
    overlay.appendChild(modal);
    container.appendChild(overlay);

    const state = {
      board: [],
      turn: BLACK,
      diffIdx: 1,
      showHints: true,
      validMoves: [],
      history: [],
      lastMove: null,
      hover: null,
      gameOver: false,
      aiThinking: false,
      flips: [], // { r, c, from, to, delay, progress }
      particles: [],
      toastTimer: 0,
      wins: 0,
    };

    function syncDiffBtns() {
      diffBtns.forEach((b, i) => {
        const active = i === state.diffIdx;
        b.dataset.active = active ? '1' : '0';
        b.style.background = active ? '#f2d06b' : 'rgba(22,74,50,0.85)';
        b.style.color = active ? '#12281d' : '#f8fafc';
      });
    }

    function showToast(msg) {
      toast.textContent = msg;
      toast.style.opacity = '1';
      toast.style.transform = 'translateX(-50%) translateY(0)';
      state.toastTimer = 2.0;
    }

    // Geometry
    let geom = { bx: 0, by: 0, size: 420, cell: 50, frame: 18 };
    function computeGeom() {
      const topM = 66;
      const botM = 28;
      const sideM = 24;
      const availW = Math.max(240, w - sideM * 2);
      const availH = Math.max(240, h - topM - botM);
      const outer = Math.min(availW, availH, 600);
      const frame = Math.max(18, Math.floor(outer * 0.055));
      const inner = outer - frame * 2;
      const cell = inner / N;
      const bx = (w - outer) / 2;
      const by = topM + (availH - outer) / 2;
      geom = { bx, by, outer, frame, inner, cell };
    }

    function cellCenter(r, c) {
      return {
        x: geom.bx + geom.frame + (c + 0.5) * geom.cell,
        y: geom.by + geom.frame + (r + 0.5) * geom.cell,
      };
    }

    function xyToCell(px, py) {
      const c = Math.floor((px - (geom.bx + geom.frame)) / geom.cell);
      const r = Math.floor((py - (geom.by + geom.frame)) / geom.cell);
      if (r < 0 || r >= N || c < 0 || c >= N) return null;
      return { r, c };
    }

    // === Reversi Rules & Alpha-Beta AI ===
    function cloneBoard(b) {
      return b.map((row) => row.slice());
    }

    function getFlips(board, r, c, color) {
      if (board[r][c] !== EMPTY) return [];
      const opp = color === BLACK ? WHITE : BLACK;
      const all = [];
      for (const [dr, dc] of DIRS) {
        const line = [];
        let rr = r + dr, cc = c + dc;
        while (rr >= 0 && rr < N && cc >= 0 && cc < N && board[rr][cc] === opp) {
          line.push([rr, cc]);
          rr += dr;
          cc += dc;
        }
        if (line.length > 0 && rr >= 0 && rr < N && cc >= 0 && cc < N && board[rr][cc] === color) {
          for (const p of line) all.push(p);
        }
      }
      return all;
    }

    function getAllValidMoves(board, color) {
      const moves = [];
      for (let r = 0; r < N; r++) {
        for (let c = 0; c < N; c++) {
          const fl = getFlips(board, r, c, color);
          if (fl.length > 0) moves.push({ r, c, flips: fl });
        }
      }
      return moves;
    }

    function countDiscs(board) {
      let b = 0, wh = 0;
      for (let r = 0; r < N; r++) {
        for (let c = 0; c < N; c++) {
          if (board[r][c] === BLACK) b++;
          else if (board[r][c] === WHITE) wh++;
        }
      }
      return { black: b, white: wh, total: b + wh };
    }

    function evaluateBoard(board, aiColor) {
      const opp = aiColor === BLACK ? WHITE : BLACK;
      const counts = countDiscs(board);
      const empty = 64 - counts.total;
      const myDiscs = aiColor === BLACK ? counts.black : counts.white;
      const oppDiscs = aiColor === BLACK ? counts.white : counts.black;

      // Endgame exact disc difference weight
      if (empty === 0) {
        return (myDiscs - oppDiscs) * 1000;
      }

      // Dynamic positional score: unlock adjacent C/X squares once corner is owned
      let posScore = 0;
      for (let r = 0; r < N; r++) {
        for (let c = 0; c < N; c++) {
          const v = board[r][c];
          if (v === EMPTY) continue;
          let wt = WEIGHTS[r][c];
          // If corner is owned by same player, adjacent squares become safe/valuable
          if ((r <= 1 && c <= 1) && board[0][0] === v) wt = Math.max(wt, 25);
          if ((r <= 1 && c >= 6) && board[0][7] === v) wt = Math.max(wt, 25);
          if ((r >= 6 && c <= 1) && board[7][0] === v) wt = Math.max(wt, 25);
          if ((r >= 6 && c >= 6) && board[7][7] === v) wt = Math.max(wt, 25);
          posScore += v === aiColor ? wt : -wt;
        }
      }

      // Mobility
      const myMob = getAllValidMoves(board, aiColor).length;
      const oppMob = getAllValidMoves(board, opp).length;
      const mobScore = (myMob - oppMob) * (empty > 16 ? 18 : 8);

      // Edge stability & late-game parity
      const discWeight = empty <= 14 ? 22 : (empty <= 28 ? 3 : -1);
      const discScore = (myDiscs - oppDiscs) * discWeight;

      return posScore + mobScore + discScore;
    }

    function applyMoveBoard(board, move, color) {
      const next = cloneBoard(board);
      next[move.r][move.c] = color;
      for (const [fr, fc] of move.flips) next[fr][fc] = color;
      return next;
    }

    function chooseAIMove(board, aiColor, diff) {
      const moves = getAllValidMoves(board, aiColor);
      if (moves.length === 0) return null;
      if (moves.length === 1) return moves[0];

      // Order corners first for better alpha-beta pruning
      const isCorner = (m) => (m.r === 0 || m.r === 7) && (m.c === 0 || m.c === 7);
      moves.sort((a, b) => (isCorner(b) ? 100 : WEIGHTS[b.r][b.c]) - (isCorner(a) ? 100 : WEIGHTS[a.r][a.c]));

      const opp = aiColor === BLACK ? WHITE : BLACK;

      function alphabeta(b, depth, alpha, beta, curColor, passed) {
        if (depth === 0) return evaluateBoard(b, aiColor);
        const mvs = getAllValidMoves(b, curColor);
        const nextColor = curColor === BLACK ? WHITE : BLACK;
        if (mvs.length === 0) {
          if (passed) {
            const cnt = countDiscs(b);
            const diffCnt = aiColor === BLACK ? cnt.black - cnt.white : cnt.white - cnt.black;
            return diffCnt > 0 ? 50000 + diffCnt * 100 : diffCnt < 0 ? -50000 + diffCnt * 100 : 0;
          }
          return alphabeta(b, depth - 1, alpha, beta, nextColor, true);
        }

        if (curColor === aiColor) {
          let val = -Infinity;
          for (const mv of mvs) {
            const nb = applyMoveBoard(b, mv, curColor);
            const sc = alphabeta(nb, depth - 1, alpha, beta, nextColor, false);
            if (sc > val) val = sc;
            if (val > alpha) alpha = val;
            if (alpha >= beta) break;
          }
          return val;
        } else {
          let val = Infinity;
          for (const mv of mvs) {
            const nb = applyMoveBoard(b, mv, curColor);
            const sc = alphabeta(nb, depth - 1, alpha, beta, nextColor, false);
            if (sc < val) val = sc;
            if (val < beta) beta = val;
            if (alpha >= beta) break;
          }
          return val;
        }
      }

      const empty = 64 - countDiscs(board).total;
      const searchDepth = empty <= 10 ? Math.min(diff.depth + 2, 6) : diff.depth;

      let bestMove = moves[0];
      let bestScore = -Infinity;
      for (const mv of moves) {
        const nb = applyMoveBoard(board, mv, aiColor);
        const sc = alphabeta(nb, searchDepth - 1, -Infinity, Infinity, opp, false)
          + (Math.random() - 0.5) * diff.noise;
        if (sc > bestScore) {
          bestScore = sc;
          bestMove = mv;
        }
      }
      return bestMove;
    }

    // === Gameplay Flow ===
    function updateHud() {
      const cnt = countDiscs(state.board);
      scorePill.innerHTML = `
        <span style="display:inline-flex;align-items:center;gap:5px;">
          <span style="width:12px;height:12px;border-radius:50%;background:radial-gradient(circle at 35% 35%,#555,#111);border:1px solid #d4af37;display:inline-block;"></span>
          <span>${cnt.black}</span>
        </span>
        <span style="opacity:0.45;">:</span>
        <span style="display:inline-flex;align-items:center;gap:5px;">
          <span style="width:12px;height:12px;border-radius:50%;background:radial-gradient(circle at 35% 35%,#fff,#cbd5e1);border:1px solid #d4af37;display:inline-block;"></span>
          <span>${cnt.white}</span>
        </span>
      `;
      if (state.gameOver) {
        turnLabel.textContent = cnt.black > cnt.white ? '黑棋胜出' : cnt.white > cnt.black ? '白棋胜出' : '握手言和';
      } else {
        turnLabel.textContent = state.turn === BLACK ? '轮到你 (黑)' : '庄家思考 (白)…';
      }
      ctx.setHudInfo(`${DIFFS[state.diffIdx].label} · 黑 ${cnt.black} : 白 ${cnt.white} · 连胜 ${state.wins}`);
    }

    function spawnCornerBurst(r, c) {
      const { x, y } = cellCenter(r, c);
      for (let i = 0; i < 18; i++) {
        const ang = (Math.PI * 2 * i) / 18 + Math.random() * 0.25;
        const spd = 45 + Math.random() * 110;
        state.particles.push({
          x, y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          size: 2.2 + Math.random() * 3.2,
          life: 0.75 + Math.random() * 0.45,
          maxLife: 1.2,
          color: i % 2 === 0 ? '#f2d06b' : '#fff6d6',
        });
      }
    }

    function executeMove(mv, color, saveHistory = true) {
      if (saveHistory) {
        state.history.push({
          board: cloneBoard(state.board),
          turn: state.turn,
          lastMove: state.lastMove ? { ...state.lastMove } : null,
        });
      }

      const opp = color === BLACK ? WHITE : BLACK;
      state.board[mv.r][mv.c] = color;
      state.lastMove = { r: mv.r, c: mv.c, color };

      // Animate flips in wave distance order
      const sortedFlips = mv.flips.slice().sort(
        (a, b) => Math.hypot(a[0] - mv.r, a[1] - mv.c) - Math.hypot(b[0] - mv.r, b[1] - mv.c)
      );
      sortedFlips.forEach(([fr, fc], idx) => {
        state.board[fr][fc] = color;
        state.flips.push({
          r: fr,
          c: fc,
          from: opp,
          to: color,
          delay: idx * 0.055,
          progress: 0,
        });
      });

      // Audio feedback
      const isCorner = (mv.r === 0 || mv.r === 7) && (mv.c === 0 || mv.c === 7);
      if (isCorner) {
        ctx.audio.sfx('bell', 'wood');
        spawnCornerBurst(mv.r, mv.c);
        showToast(color === BLACK ? '漂亮！成功占角！' : '庄家占领角落！');
      } else {
        ctx.audio.playTone(color === BLACK ? 320 : 420, 0.06, 'triangle', 0.3, 190);
        if (mv.flips.length >= 4) {
          ctx.audio.sfx('score', 'default');
          showToast(`连翻 ${mv.flips.length} 子！`);
        }
      }

      advanceTurn(opp);
    }

    function advanceTurn(nextColor) {
      const nextMoves = getAllValidMoves(state.board, nextColor);
      if (nextMoves.length > 0) {
        state.turn = nextColor;
        state.validMoves = nextColor === BLACK ? nextMoves : [];
        updateHud();
        if (nextColor === WHITE) triggerAI();
        return;
      }

      // Next side has no moves; check other side
      const otherColor = nextColor === BLACK ? WHITE : BLACK;
      const otherMoves = getAllValidMoves(state.board, otherColor);
      if (otherMoves.length > 0) {
        showToast(nextColor === BLACK ? '你无合法落点，回合跳过！' : '庄家无合法落点，继续由你落子！');
        ctx.audio.sfx('click', 'wood');
        state.turn = otherColor;
        state.validMoves = otherColor === BLACK ? otherMoves : [];
        updateHud();
        if (otherColor === WHITE) triggerAI();
        return;
      }

      // Neither side can move -> Game Over
      finishGame();
    }

    function finishGame() {
      state.gameOver = true;
      state.validMoves = [];
      updateHud();
      const cnt = countDiscs(state.board);
      const diff = DIFFS[state.diffIdx];
      mScore.textContent = `黑棋 ${cnt.black}  vs  白棋 ${cnt.white}`;

      if (cnt.black > cnt.white) {
        state.wins++;
        const score = diff.bonus + cnt.black * 15 + (cnt.black - cnt.white) * 20 + (state.wins - 1) * 150;
        ctx.reportScore(score);
        ctx.reportState('won');
        ctx.audio.sfx('win', 'default');
        mTitle.textContent = '天鹅绒之王 · 胜';
        mDesc.textContent = `你以 ${cnt.black - cnt.white} 子优势击败${diff.label}庄家，得分 ${score}！`;
      } else if (cnt.black === cnt.white) {
        ctx.reportScore(diff.bonus / 2 + cnt.black * 10);
        ctx.reportState('gameover');
        ctx.audio.sfx('bell', 'wood');
        mTitle.textContent = '旗鼓相当 · 平局';
        mDesc.textContent = '黑白平分秋色，再开一局一决高下！';
      } else {
        state.wins = 0;
        ctx.reportState('gameover');
        ctx.audio.sfx('lose', 'default');
        mTitle.textContent = '庄家略胜一筹';
        mDesc.textContent = '提示：优先抢占四角与稳固边线，避免轻易落入星角内格。';
      }

      ctx.setTimeout(() => {
        if (state.gameOver) overlay.style.display = 'flex';
      }, 700);
    }

    function triggerAI() {
      if (state.gameOver || state.turn !== WHITE || state.aiThinking) return;
      state.aiThinking = true;
      updateHud();
      const diff = DIFFS[state.diffIdx];
      ctx.setTimeout(() => {
        if (state.gameOver || state.turn !== WHITE) {
          state.aiThinking = false;
          return;
        }
        const mv = chooseAIMove(state.board, WHITE, diff);
        state.aiThinking = false;
        if (mv) executeMove(mv, WHITE, false);
        else advanceTurn(BLACK);
      }, 420);
    }

    function undoMove() {
      if (state.aiThinking || state.history.length === 0) return;
      const snap = state.history.pop();
      state.board = snap.board;
      state.turn = BLACK;
      state.lastMove = snap.lastMove;
      state.gameOver = false;
      state.flips = [];
      overlay.style.display = 'none';
      state.validMoves = getAllValidMoves(state.board, BLACK);
      ctx.audio.sfx('click', 'wood');
      updateHud();
    }

    function resetGame() {
      state.board = Array.from({ length: N }, () => new Array(N).fill(EMPTY));
      state.board[3][3] = WHITE;
      state.board[3][4] = BLACK;
      state.board[4][3] = BLACK;
      state.board[4][4] = WHITE;
      state.turn = BLACK;
      state.history = [];
      state.lastMove = null;
      state.gameOver = false;
      state.aiThinking = false;
      state.flips = [];
      state.particles = [];
      overlay.style.display = 'none';
      state.validMoves = getAllValidMoves(state.board, BLACK);
      ctx.reportState('playing');
      syncDiffBtns();
      updateHud();
    }

    // === Input ===
    const onPointerMove = (e) => {
      const rect = canvas.getBoundingClientRect();
      state.hover = xyToCell(e.clientX - rect.left, e.clientY - rect.top);
      const isValid = state.hover && state.turn === BLACK && !state.gameOver && !state.aiThinking &&
        state.validMoves.some((m) => m.r === state.hover.r && m.c === state.hover.c);
      canvas.style.cursor = isValid ? 'pointer' : 'default';
    };

    const onPointerDown = (e) => {
      if (e.button !== 0 || state.gameOver || state.aiThinking || state.turn !== BLACK) return;
      const rect = canvas.getBoundingClientRect();
      const pos = xyToCell(e.clientX - rect.left, e.clientY - rect.top);
      if (!pos) return;
      const mv = state.validMoves.find((m) => m.r === pos.r && m.c === pos.c);
      if (!mv) {
        ctx.audio.playTone(170, 0.08, 'sine', 0.16, 130);
        return;
      }
      executeMove(mv, BLACK, true);
    };

    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => {
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerdown', onPointerDown);
    });

    ctx.onResize(() => {
      const sz = hi.resize();
      w = sz.w;
      h = sz.h;
      computeGeom();
    });

    // === Rendering ===
    function drawDisc(c2d, x, y, radius, color, scaleX = 1, lift = 0) {
      c2d.save();
      c2d.translate(x, y - lift);

      // Shadow
      c2d.fillStyle = 'rgba(0, 0, 0, 0.36)';
      c2d.beginPath();
      c2d.ellipse(2 + lift * 0.3, 4 + lift * 0.6, Math.max(2, radius * Math.abs(scaleX)), radius * 0.94, 0, 0, Math.PI * 2);
      c2d.fill();

      c2d.scale(Math.max(0.06, Math.abs(scaleX)), 1);

      // Gold rim thickness when flipping
      const rimGrad = c2d.createLinearGradient(-radius, -radius, radius, radius);
      rimGrad.addColorStop(0, '#f9e39b');
      rimGrad.addColorStop(0.5, '#c4962c');
      rimGrad.addColorStop(1, '#7a5a14');
      c2d.fillStyle = rimGrad;
      c2d.beginPath();
      c2d.arc(0, 0, radius, 0, Math.PI * 2);
      c2d.fill();

      const innerR = radius * 0.9;
      if (color === BLACK) {
        const grad = c2d.createRadialGradient(-innerR * 0.3, -innerR * 0.35, innerR * 0.05, 0, 0, innerR);
        grad.addColorStop(0, '#4a525a');
        grad.addColorStop(0.32, '#1f2429');
        grad.addColorStop(0.85, '#0c0e11');
        grad.addColorStop(1, '#050608');
        c2d.fillStyle = grad;
      } else {
        const grad = c2d.createRadialGradient(-innerR * 0.3, -innerR * 0.35, innerR * 0.05, 0, 0, innerR);
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(0.65, '#f4f6f8');
        grad.addColorStop(0.92, '#d5dde6');
        grad.addColorStop(1, '#aeb9c7');
        c2d.fillStyle = grad;
      }
      c2d.beginPath();
      c2d.arc(0, 0, innerR, 0, Math.PI * 2);
      c2d.fill();

      // Concentric engraved coin ring
      c2d.strokeStyle = color === BLACK ? 'rgba(242,208,107,0.22)' : 'rgba(180,145,55,0.28)';
      c2d.lineWidth = 1.2;
      c2d.beginPath();
      c2d.arc(0, 0, innerR * 0.72, 0, Math.PI * 2);
      c2d.stroke();

      c2d.restore();
    }

    function render(dt, nowSec) {
      if (state.toastTimer > 0) {
        state.toastTimer -= dt;
        if (state.toastTimer <= 0) {
          toast.style.opacity = '0';
          toast.style.transform = 'translateX(-50%) translateY(8px)';
        }
      }

      // Advance flip animations
      for (let i = state.flips.length - 1; i >= 0; i--) {
        const fl = state.flips[i];
        if (fl.delay > 0) {
          fl.delay -= dt;
        } else {
          fl.progress += dt * 3.8;
          if (fl.progress >= 1) state.flips.splice(i, 1);
        }
      }

      for (let i = state.particles.length - 1; i >= 0; i--) {
        const p = state.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.96;
        p.vy *= 0.96;
        p.life -= dt;
        if (p.life <= 0) state.particles.splice(i, 1);
      }

      // 1. Emerald Velvet Casino Table Backdrop
      ctx.styles.drawFelt(g, w, h, '#175438', '#092417');

      // Subtle golden vignette ring
      const { bx, by, outer, frame, inner, cell } = geom;

      // 2. Mahogany & Brass Board Frame
      g.save();
      g.shadowColor = 'rgba(0, 0, 0, 0.55)';
      g.shadowBlur = 32;
      g.shadowOffsetY = 12;
      const woodGrad = g.createLinearGradient(bx, by, bx + outer, by + outer);
      woodGrad.addColorStop(0, '#5a331a');
      woodGrad.addColorStop(0.5, '#3b1e0d');
      woodGrad.addColorStop(1, '#261206');
      g.fillStyle = woodGrad;
      g.beginPath();
      g.roundRect(bx, by, outer, outer, 14);
      g.fill();
      g.restore();

      // Brass outer inlay trim
      g.strokeStyle = '#f2d06b';
      g.lineWidth = 2;
      g.beginPath();
      g.roundRect(bx + 3, by + 3, outer - 6, outer - 6, 12);
      g.stroke();

      // Corner brass rivets
      const corners = [
        [bx + 10, by + 10],
        [bx + outer - 10, by + 10],
        [bx + 10, by + outer - 10],
        [bx + outer - 10, by + outer - 10],
      ];
      for (const [cx, cy] of corners) {
        g.fillStyle = '#f2d06b';
        g.beginPath();
        g.arc(cx, cy, 3.2, 0, Math.PI * 2);
        g.fill();
      }

      // 3. Inner Velvet Playing Grid
      const gx = bx + frame;
      const gy = by + frame;
      const feltGrad = g.createRadialGradient(
        gx + inner * 0.5, gy + inner * 0.45, inner * 0.05,
        gx + inner * 0.5, gy + inner * 0.5, inner * 0.72
      );
      feltGrad.addColorStop(0, '#1f6b47');
      feltGrad.addColorStop(1, '#12422b');
      g.fillStyle = feltGrad;
      g.fillRect(gx, gy, inner, inner);

      // Subtle checkerboard shade + corner gold tint
      for (let r = 0; r < N; r++) {
        for (let c = 0; c < N; c++) {
          const sx = gx + c * cell;
          const sy = gy + r * cell;
          if ((r + c) % 2 === 1) {
            g.fillStyle = 'rgba(0, 0, 0, 0.075)';
            g.fillRect(sx, sy, cell, cell);
          }
          if ((r === 0 || r === 7) && (c === 0 || c === 7)) {
            g.fillStyle = 'rgba(242, 208, 107, 0.1)';
            g.fillRect(sx, sy, cell, cell);
          }
        }
      }

      // Recessed brass grid lines
      g.strokeStyle = 'rgba(242, 208, 107, 0.32)';
      g.lineWidth = 1.2;
      g.beginPath();
      for (let i = 0; i <= N; i++) {
        g.moveTo(gx, gy + i * cell);
        g.lineTo(gx + inner, gy + i * cell);
        g.moveTo(gx + i * cell, gy);
        g.lineTo(gx + i * cell, gy + inner);
      }
      g.stroke();

      // 4 Othello Star Dots
      g.fillStyle = 'rgba(242, 208, 107, 0.55)';
      for (const [sr, sc] of [[2, 2], [2, 6], [6, 2], [6, 6]]) {
        g.beginPath();
        g.arc(gx + sc * cell, gy + sr * cell, 3, 0, Math.PI * 2);
        g.fill();
      }

      // Brass border around inner grid
      g.strokeStyle = '#d4af37';
      g.lineWidth = 2;
      g.strokeRect(gx, gy, inner, inner);

      // Coordinates on wood frame
      if (frame >= 18) {
        g.fillStyle = 'rgba(242, 208, 107, 0.72)';
        g.font = `700 ${Math.max(9, Math.floor(frame * 0.5))}px Georgia, serif`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        for (let i = 0; i < N; i++) {
          g.fillText(String.fromCharCode(65 + i), gx + (i + 0.5) * cell, gy + inner + frame * 0.52);
          g.fillText(String(i + 1), gx - frame * 0.52, gy + (i + 0.5) * cell);
        }
      }

      // 4. Legal Move Hints + Hover Flip Count Preview
      const hoveredValid = state.hover && state.turn === BLACK && !state.gameOver && !state.aiThinking
        ? state.validMoves.find((m) => m.r === state.hover.r && m.c === state.hover.c)
        : null;

      if (hoveredValid) {
        // Highlight cells that will flip
        g.fillStyle = 'rgba(242, 208, 107, 0.22)';
        for (const [fr, fc] of hoveredValid.flips) {
          g.fillRect(gx + fc * cell + 2, gy + fr * cell + 2, cell - 4, cell - 4);
        }
      }

      if (state.showHints && state.turn === BLACK && !state.gameOver && !state.aiThinking) {
        const pulse = 0.65 + 0.35 * Math.sin(nowSec * 4.5);
        for (const mv of state.validMoves) {
          const { x, y } = cellCenter(mv.r, mv.c);
          const isHov = hoveredValid && hoveredValid.r === mv.r && hoveredValid.c === mv.c;
          g.save();
          if (isHov) {
            g.fillStyle = 'rgba(242, 208, 107, 0.25)';
            g.beginPath();
            g.arc(x, y, cell * 0.38, 0, Math.PI * 2);
            g.fill();
            g.strokeStyle = '#f2d06b';
            g.lineWidth = 2;
            g.stroke();
            g.fillStyle = '#fff9db';
            g.font = `700 ${Math.max(12, Math.floor(cell * 0.3))}px Georgia, serif`;
            g.textAlign = 'center';
            g.textBaseline = 'middle';
            g.fillText(`+${mv.flips.length}`, x, y);
          } else {
            g.strokeStyle = `rgba(242, 208, 107, ${0.45 * pulse})`;
            g.fillStyle = `rgba(242, 208, 107, ${0.18 * pulse})`;
            g.lineWidth = 1.6;
            g.beginPath();
            g.arc(x, y, cell * 0.16, 0, Math.PI * 2);
            g.fill();
            g.stroke();
          }
          g.restore();
        }
      }

      // 5. Discs (with 3D flip interpolation)
      const discR = cell * 0.4;
      const flipMap = new Map();
      for (const fl of state.flips) {
        flipMap.set(`${fl.r},${fl.c}`, fl);
      }

      for (let r = 0; r < N; r++) {
        for (let c = 0; c < N; c++) {
          const v = state.board[r][c];
          if (v === EMPTY) continue;
          const { x, y } = cellCenter(r, c);
          const fl = flipMap.get(`${r},${c}`);
          if (fl) {
            if (fl.delay > 0) {
              drawDisc(g, x, y, discR, fl.from, 1, 0);
            } else {
              const p = ctx.utils.clamp(fl.progress, 0, 1);
              const cosVal = Math.cos(p * Math.PI);
              const showColor = p < 0.5 ? fl.from : fl.to;
              const lift = Math.sin(p * Math.PI) * cell * 0.22;
              drawDisc(g, x, y, discR, showColor, cosVal, lift);
            }
          } else {
            drawDisc(g, x, y, discR, v, 1, 0);
          }
        }
      }

      // Last move golden diamond pip
      if (state.lastMove) {
        const { x, y } = cellCenter(state.lastMove.r, state.lastMove.c);
        g.save();
        g.fillStyle = '#f2d06b';
        g.translate(x, y);
        g.rotate(Math.PI / 4);
        const d = Math.max(3.5, cell * 0.08);
        g.fillRect(-d, -d, d * 2, d * 2);
        g.restore();
      }

      // 6. Bottom Territory Ratio Bar
      const cnt = countDiscs(state.board);
      const barY = by + outer + 10;
      if (barY + 8 < h) {
        const ratio = cnt.total > 0 ? cnt.black / cnt.total : 0.5;
        g.fillStyle = 'rgba(0,0,0,0.45)';
        g.beginPath();
        g.roundRect(bx + frame, barY, inner, 7, 4);
        g.fill();
        g.fillStyle = '#181c20';
        g.beginPath();
        g.roundRect(bx + frame, barY, inner * ratio, 7, 4);
        g.fill();
        g.fillStyle = '#f1f5f9';
        g.beginPath();
        g.roundRect(bx + frame + inner * ratio, barY, inner * (1 - ratio), 7, 4);
        g.fill();
        g.strokeStyle = 'rgba(242,208,107,0.5)';
        g.lineWidth = 1;
        g.beginPath();
        g.roundRect(bx + frame, barY, inner, 7, 4);
        g.stroke();
      }

      // 7. Particles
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
