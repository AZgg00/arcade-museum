// g030: 羊皮终极井字棋 (Ultimate Tic-Tac-Toe) — 手绘羊皮纸卷
export default {
  id: 'g030',
  mount(container, ctx) {
    const { clamp, lerp, createSeededRng, createHiDPICanvas } = ctx.utils;
    const WIN_LINES = [
      [0, 1, 2], [3, 4, 5], [6, 7, 8],
      [0, 3, 6], [1, 4, 7], [2, 5, 8],
      [0, 4, 8], [2, 4, 6],
    ];
    const CELL_WEIGHT = [3, 2, 3, 2, 4, 2, 3, 2, 3];
    const PAL = {
      paper: '#f2e4c6',
      ink: '#3a2618',
      inkSoft: 'rgba(58, 38, 24, 0.34)',
      red: '#9b2226',
      redSoft: 'rgba(155, 34, 38, 0.16)',
      blue: '#1d3557',
      blueSoft: 'rgba(29, 53, 87, 0.16)',
      gold: '#b8860b',
      goldGlow: 'rgba(184, 134, 11, 0.24)',
    };

    container.style.position = 'relative';
    container.style.userSelect = 'none';
    container.style.overflow = 'hidden';

    const surface = createHiDPICanvas(container);
    const { canvas, ctx: g } = surface;
    let W = surface.w;
    let H = surface.h;

    // Subtle parchment-styled top bar controls
    const ui = document.createElement('div');
    ui.style.cssText =
      'position:absolute;top:10px;left:50%;transform:translateX(-50%);display:flex;gap:8px;align-items:center;' +
      'z-index:5;flex-wrap:wrap;justify-content:center;pointer-events:auto;font-family:"Songti SC","Noto Serif SC",Georgia,serif;';
    const btnCss =
      'border:1.5px solid #6b4c30;background:rgba(246,235,208,0.92);color:#3a2618;padding:4px 10px;' +
      'border-radius:4px;font-size:12px;font-weight:700;cursor:pointer;box-shadow:0 2px 5px rgba(58,38,24,0.18);' +
      'font-family:inherit;transition:transform 0.1s,background 0.15s;';
    const mkBtn = (label, onClick) => {
      const b = document.createElement('button');
      b.textContent = label;
      b.style.cssText = btnCss;
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        onClick();
      });
      return b;
    };

    let mode = 'ai-hard'; // 'ai-easy' | 'ai-hard' | 'pvp'
    const modeBtn = mkBtn('模式：人机(大师)', () => {
      mode = mode === 'ai-hard' ? 'ai-easy' : mode === 'ai-easy' ? 'pvp' : 'ai-hard';
      modeBtn.textContent =
        mode === 'ai-hard' ? '模式：人机(大师)' : mode === 'ai-easy' ? '模式：人机(初级)' : '模式：双人对弈';
      ctx.audio.sfx('click', 'paper');
      resetGame();
    });
    const undoBtn = mkBtn('悔棋 (U)', () => undoMove());
    const resetBtn = mkBtn('重开 (R)', () => {
      ctx.audio.sfx('click', 'paper');
      resetGame();
    });
    ui.append(modeBtn, undoBtn, resetBtn);
    container.appendChild(ui);

    // Deterministic quill jitter lookup for hand-drawn lines
    const rng = createSeededRng(302026);
    const jitters = Array.from({ length: 256 }, () => (rng() - 0.5) * 2);
    let jIdx = 0;
    const nextJ = () => jitters[(jIdx++) & 255];

    // Game state
    let boards = []; // 9x9: 0 empty, 1 X (red), 2 O (blue)
    let macro = []; // 9: 0 open, 1 X, 2 O, 3 draw
    let turn = 1; // 1 = X, 2 = O
    let forcedBoard = -1; // -1 = any open macro board
    let winner = 0; // 0 playing, 1 X, 2 O, 3 draw
    let winMacroLine = null;
    let aiThinking = false;
    let moveCount = 0;
    let streak = 0;
    let score = 0;
    let history = [];
    let lastMove = null; // { m, c, p }
    let hoverCell = null; // { m, c }
    let cursor = { m: 4, c: 4 };
    let usingKeyboard = false;
    let anims = []; // ink draw animations & seal stamps
    let particles = [];
    let bannerTimer = 0;
    let bannerText = '';
    let aiTimerStop = null;

    // Layout geometry
    const layout = { bx: 0, by: 0, size: 300, mSize: 100, cSize: 30, pad: 8 };
    function computeLayout() {
      const topPad = 56;
      const botPad = 54;
      const availW = W - 44;
      const availH = H - topPad - botPad;
      const size = Math.max(210, Math.min(availW, availH, 620));
      layout.size = size;
      layout.bx = (W - size) / 2;
      layout.by = topPad + (availH - size) / 2;
      layout.mSize = size / 3;
      layout.pad = Math.max(5, size * 0.018);
      layout.cSize = (layout.mSize - layout.pad * 2) / 3;
    }

    function checkLine(arr) {
      for (const [a, b, c] of WIN_LINES) {
        if (arr[a] && arr[a] !== 3 && arr[a] === arr[b] && arr[a] === arr[c]) {
          return { winner: arr[a], line: [a, b, c] };
        }
      }
      return null;
    }

    function isBoardFull(arr) {
      for (let i = 0; i < 9; i++) if (arr[i] === 0) return false;
      return true;
    }

    function getLegalMoves(stBoards, stMacro, stForced) {
      const moves = [];
      if (stForced !== -1 && stMacro[stForced] === 0) {
        const sub = stBoards[stForced];
        for (let c = 0; c < 9; c++) if (sub[c] === 0) moves.push([stForced, c]);
        return moves;
      }
      for (let m = 0; m < 9; m++) {
        if (stMacro[m] !== 0) continue;
        const sub = stBoards[m];
        for (let c = 0; c < 9; c++) if (sub[c] === 0) moves.push([m, c]);
      }
      return moves;
    }

    function isLegal(m, c) {
      if (winner !== 0 || m < 0 || m > 8 || c < 0 || c > 8) return false;
      if (macro[m] !== 0 || boards[m][c] !== 0) return false;
      return forcedBoard === -1 || forcedBoard === m;
    }

    function cloneState(b, m) {
      return {
        b: b.map((sub) => sub.slice()),
        m: m.slice(),
      };
    }

    function applySimMove(b, m, forced, mv, player) {
      const [mi, ci] = mv;
      b[mi][ci] = player;
      const subWin = checkLine(b[mi]);
      if (subWin) m[mi] = player;
      else if (isBoardFull(b[mi])) m[mi] = 3;
      const nextForced = m[ci] === 0 ? ci : -1;
      return nextForced;
    }

    // Domain heuristic for Ultimate Tic-Tac-Toe AI (from O=2 perspective)
    function evaluate(b, m, nextForced, nextPlayer) {
      const mw = checkLine(m);
      if (mw) return mw.winner === 2 ? 10000 : -10000;
      let val = 0;

      // Macro-board ownership & line threats
      for (let i = 0; i < 9; i++) {
        if (m[i] === 2) val += 140 + CELL_WEIGHT[i] * 26;
        else if (m[i] === 1) val -= 140 + CELL_WEIGHT[i] * 26;
      }
      for (const [a, x, c] of WIN_LINES) {
        let oCnt = 0, xCnt = 0, openCnt = 0;
        for (const k of [a, x, c]) {
          if (m[k] === 2) oCnt++;
          else if (m[k] === 1) xCnt++;
          else if (m[k] === 0) openCnt++;
        }
        if (oCnt === 2 && openCnt === 1) val += 360;
        else if (xCnt === 2 && openCnt === 1) val -= 390;
        else if (oCnt === 1 && openCnt === 2) val += 45;
        else if (xCnt === 1 && openCnt === 2) val -= 45;
      }

      // Micro-board local strength inside undecided macro boards
      for (let mi = 0; mi < 9; mi++) {
        if (m[mi] !== 0) continue;
        const sub = b[mi];
        const mMult = CELL_WEIGHT[mi] * 0.45;
        for (let ci = 0; ci < 9; ci++) {
          if (sub[ci] === 2) val += CELL_WEIGHT[ci] * 2.2 * mMult;
          else if (sub[ci] === 1) val -= CELL_WEIGHT[ci] * 2.2 * mMult;
        }
        for (const [a, x, c] of WIN_LINES) {
          let oCnt = 0, xCnt = 0, eCnt = 0;
          for (const k of [a, x, c]) {
            if (sub[k] === 2) oCnt++;
            else if (sub[k] === 1) xCnt++;
            else eCnt++;
          }
          if (oCnt === 2 && eCnt === 1) val += 34 * mMult;
          else if (xCnt === 2 && eCnt === 1) val -= 36 * mMult;
        }
      }

      // Free choice advantage
      if (nextForced === -1) {
        val += nextPlayer === 2 ? 90 : -95;
      }
      return val;
    }

    function orderMoves(moves, b, m, player) {
      return moves
        .map((mv) => {
          const [mi, ci] = mv;
          let sc = CELL_WEIGHT[ci] * 3 + CELL_WEIGHT[mi] * 2;
          // Immediate sub-board win
          b[mi][ci] = player;
          if (checkLine(b[mi])) sc += 120;
          b[mi][ci] = 0;
          // Block opponent sub-board win
          const opp = 3 - player;
          b[mi][ci] = opp;
          if (checkLine(b[mi])) sc += 90;
          b[mi][ci] = 0;
          // Avoid granting opponent free choice
          if (m[ci] !== 0) sc -= 55;
          return { mv, sc };
        })
        .sort((a, z) => z.sc - a.sc)
        .map((o) => o.mv);
    }

    function alphabeta(b, m, forced, depth, alpha, beta, maximizing) {
      const mw = checkLine(m);
      if (mw) return mw.winner === 2 ? 10000 + depth : -10000 - depth;
      const legal = getLegalMoves(b, m, forced);
      if (legal.length === 0) return 0;
      if (depth === 0) return evaluate(b, m, forced, maximizing ? 2 : 1);

      const player = maximizing ? 2 : 1;
      const ordered = orderMoves(legal, b, m, player);
      const limit = forced === -1 && ordered.length > 14 ? 14 : ordered.length;

      if (maximizing) {
        let best = -Infinity;
        for (let i = 0; i < limit; i++) {
          const mv = ordered[i];
          const [mi, ci] = mv;
          const prevM = m[mi];
          const nf = applySimMove(b, m, forced, mv, 2);
          const sc = alphabeta(b, m, nf, depth - 1, alpha, beta, false);
          b[mi][ci] = 0;
          m[mi] = prevM;
          if (sc > best) best = sc;
          if (best > alpha) alpha = best;
          if (beta <= alpha) break;
        }
        return best;
      } else {
        let best = Infinity;
        for (let i = 0; i < limit; i++) {
          const mv = ordered[i];
          const [mi, ci] = mv;
          const prevM = m[mi];
          const nf = applySimMove(b, m, forced, mv, 1);
          const sc = alphabeta(b, m, nf, depth - 1, alpha, beta, true);
          b[mi][ci] = 0;
          m[mi] = prevM;
          if (sc < best) best = sc;
          if (best < beta) beta = best;
          if (beta <= alpha) break;
        }
        return best;
      }
    }

    function pickAIMove() {
      const legal = getLegalMoves(boards, macro, forcedBoard);
      if (legal.length === 0) return null;
      if (mode === 'ai-easy' && Math.random() < 0.36) {
        return legal[Math.floor(Math.random() * legal.length)];
      }
      const { b, m } = cloneState(boards, macro);
      const ordered = orderMoves(legal, b, m, 2);
      const depth = mode === 'ai-easy' ? 1 : legal.length > 18 ? 3 : 4;
      let bestMove = ordered[0];
      let bestScore = -Infinity;
      const limit = forcedBoard === -1 && ordered.length > 22 ? 22 : ordered.length;

      for (let i = 0; i < limit; i++) {
        const mv = ordered[i];
        const [mi, ci] = mv;
        const prevM = m[mi];
        const nf = applySimMove(b, m, forcedBoard, mv, 2);
        const sc = alphabeta(b, m, nf, depth - 1, -Infinity, Infinity, false) + (Math.random() - 0.5) * 4;
        b[mi][ci] = 0;
        m[mi] = prevM;
        if (sc > bestScore) {
          bestScore = sc;
          bestMove = mv;
        }
      }
      return bestMove;
    }

    function spawnInkBurst(x, y, color, count = 10) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 28 + Math.random() * 82;
        particles.push({
          x, y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          r: 1.5 + Math.random() * 2.8,
          life: 0.45 + Math.random() * 0.35,
          maxLife: 0.8,
          color,
        });
      }
    }

    function cellCenter(m, c) {
      const mr = Math.floor(m / 3), mc = m % 3;
      const cr = Math.floor(c / 3), cc = c % 3;
      const x = layout.bx + mc * layout.mSize + layout.pad + (cc + 0.5) * layout.cSize;
      const y = layout.by + mr * layout.mSize + layout.pad + (cr + 0.5) * layout.cSize;
      return { x, y };
    }

    function macroCenter(m) {
      const mr = Math.floor(m / 3), mc = m % 3;
      return {
        x: layout.bx + (mc + 0.5) * layout.mSize,
        y: layout.by + (mr + 0.5) * layout.mSize,
      };
    }

    function updateHud() {
      const xWon = macro.filter((v) => v === 1).length;
      const oWon = macro.filter((v) => v === 2).length;
      const who =
        winner === 1
          ? '红叉胜！'
          : winner === 2
          ? mode === 'pvp' ? '蓝圈胜！' : 'AI 获胜'
          : winner === 3
          ? '平局'
          : aiThinking
          ? '对手推演中...'
          : turn === 1
          ? '轮到红叉'
          : mode === 'pvp' ? '轮到蓝圈' : '轮到AI';
      const target = winner === 0 ? (forcedBoard === -1 ? ' · 自由落子' : ` · 限定盘 #${forcedBoard + 1}`) : '';
      ctx.setHudInfo(`${who}${target} | 占盘 红${xWon}:蓝${oWon} | 步数 ${moveCount}`);
    }

    function placeMove(m, c) {
      if (!isLegal(m, c)) {
        ctx.audio.sfx('error', 'wood');
        return false;
      }

      history.push({
        boards: boards.map((s) => s.slice()),
        macro: macro.slice(),
        turn,
        forcedBoard,
        lastMove: lastMove ? { ...lastMove } : null,
        moveCount,
      });

      const player = turn;
      boards[m][c] = player;
      moveCount++;
      lastMove = { m, c, p: player };

      const pos = cellCenter(m, c);
      anims.push({ type: 'mark', m, c, p: player, t: 0, dur: 0.24 });
      spawnInkBurst(pos.x, pos.y, player === 1 ? PAL.red : PAL.blue, 7);
      ctx.audio.sfx('click', 'paper');

      const subRes = checkLine(boards[m]);
      if (subRes) {
        macro[m] = player;
        const mc = macroCenter(m);
        anims.push({ type: 'seal', m, p: player, t: 0, dur: 0.36 });
        spawnInkBurst(mc.x, mc.y, player === 1 ? PAL.red : PAL.blue, 18);
        ctx.audio.sfx('score', 'ink');
        bannerText = `${player === 1 ? '红叉' : '蓝圈'}攻占第 ${m + 1} 盘！`;
        bannerTimer = 1.3;
      } else if (isBoardFull(boards[m])) {
        macro[m] = 3;
      }

      const macroRes = checkLine(macro);
      if (macroRes) {
        winner = macroRes.winner;
        winMacroLine = macroRes.line;
        forcedBoard = -1;
        if (winner === 1) {
          streak++;
          const diffBonus = mode === 'ai-hard' ? 600 : mode === 'ai-easy' ? 250 : 300;
          const xBoards = macro.filter((v) => v === 1).length;
          score = Math.max(100, diffBonus + xBoards * 80 + Math.max(0, 60 - moveCount) * 8 + (streak - 1) * 120);
          ctx.reportScore(score);
          ctx.reportState('won');
          ctx.audio.sfx('win', 'guzheng');
          bannerText = mode === 'pvp' ? '红叉统御全域！' : `大获全胜！得分 ${score}`;
        } else {
          streak = 0;
          ctx.reportState(mode === 'pvp' ? 'won' : 'gameover');
          ctx.audio.sfx(mode === 'pvp' ? 'win' : 'lose', 'paper');
          bannerText = mode === 'pvp' ? '蓝圈统御全域！' : '惜败，点击重开再战！';
        }
        bannerTimer = 4;
        updateHud();
        return true;
      }

      if (macro.every((v) => v !== 0)) {
        winner = 3;
        forcedBoard = -1;
        ctx.reportState('gameover');
        ctx.audio.sfx('bell', 'ink');
        bannerText = '九盘胶着，势均力敌！';
        bannerTimer = 4;
        updateHud();
        return true;
      }

      forcedBoard = macro[c] === 0 ? c : -1;
      turn = 3 - player;
      if (forcedBoard !== -1) cursor.m = forcedBoard;
      updateHud();

      if (mode !== 'pvp' && turn === 2 && winner === 0) {
        aiThinking = true;
        updateHud();
        aiTimerStop = ctx.setTimeout(() => {
          aiThinking = false;
          if (winner !== 0) return;
          const mv = pickAIMove();
          if (mv) placeMove(mv[0], mv[1]);
        }, 280);
      }
      return true;
    }

    function undoMove() {
      if (aiThinking || history.length === 0) {
        ctx.audio.sfx('error', 'wood');
        return;
      }
      const steps = mode !== 'pvp' && turn === 1 && history.length >= 2 ? 2 : 1;
      let snap = null;
      for (let i = 0; i < steps; i++) snap = history.pop();
      if (!snap) return;
      boards = snap.boards;
      macro = snap.macro;
      turn = snap.turn;
      forcedBoard = snap.forcedBoard;
      lastMove = snap.lastMove;
      moveCount = snap.moveCount;
      winner = 0;
      winMacroLine = null;
      bannerText = '已悔棋';
      bannerTimer = 0.9;
      ctx.audio.sfx('click', 'paper');
      ctx.reportState('playing');
      updateHud();
    }

    function resetGame() {
      if (aiTimerStop) {
        aiTimerStop();
        aiTimerStop = null;
      }
      boards = Array.from({ length: 9 }, () => Array(9).fill(0));
      macro = Array(9).fill(0);
      turn = 1;
      forcedBoard = -1;
      winner = 0;
      winMacroLine = null;
      aiThinking = false;
      moveCount = 0;
      history = [];
      lastMove = null;
      anims = [];
      particles = [];
      bannerText = '红叉先手 · 落子位置决定对手下一盘';
      bannerTimer = 2.4;
      ctx.reportState('playing');
      updateHud();
    }

    // Coordinate hit-testing
    function hitCell(px, py) {
      const rx = px - layout.bx;
      const ry = py - layout.by;
      if (rx < 0 || ry < 0 || rx >= layout.size || ry >= layout.size) return null;
      const mc = clamp(Math.floor(rx / layout.mSize), 0, 2);
      const mr = clamp(Math.floor(ry / layout.mSize), 0, 2);
      const m = mr * 3 + mc;
      const lx = rx - mc * layout.mSize - layout.pad;
      const ly = ry - mr * layout.mSize - layout.pad;
      const inner = layout.mSize - layout.pad * 2;
      if (lx < 0 || ly < 0 || lx >= inner || ly >= inner) return null;
      const cc = clamp(Math.floor(lx / layout.cSize), 0, 2);
      const cr = clamp(Math.floor(ly / layout.cSize), 0, 2);
      return { m, c: cr * 3 + cc };
    }

    const getCanvasXY = (e) => {
      const r = canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };

    const onPointerMove = (e) => {
      usingKeyboard = false;
      const { x, y } = getCanvasXY(e);
      hoverCell = hitCell(x, y);
      canvas.style.cursor =
        !aiThinking && hoverCell && isLegal(hoverCell.m, hoverCell.c) ? 'pointer' : 'default';
    };
    const onPointerLeave = () => {
      hoverCell = null;
    };
    const onPointerDown = (e) => {
      if (e.button !== 0 || aiThinking) return;
      if (winner !== 0) {
        resetGame();
        return;
      }
      const { x, y } = getCanvasXY(e);
      const hit = hitCell(x, y);
      if (hit) placeMove(hit.m, hit.c);
    };

    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerleave', onPointerLeave);
    canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => {
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerleave', onPointerLeave);
      canvas.removeEventListener('pointerdown', onPointerDown);
    });

    ctx.onKey((e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'Enter'].includes(e.key)) {
        e.preventDefault();
      }
      if (e.key === 'r' || e.key === 'R') {
        resetGame();
        return;
      }
      if (e.key === 'u' || e.key === 'U') {
        undoMove();
        return;
      }
      if (aiThinking) return;
      if (winner !== 0 && (e.key === ' ' || e.key === 'Enter')) {
        resetGame();
        return;
      }
      const globalR = Math.floor(cursor.m / 3) * 3 + Math.floor(cursor.c / 3);
      const globalC = (cursor.m % 3) * 3 + (cursor.c % 3);
      let nr = globalR, nc = globalC;
      if (e.key === 'ArrowUp') nr = (globalR + 8) % 9;
      else if (e.key === 'ArrowDown') nr = (globalR + 1) % 9;
      else if (e.key === 'ArrowLeft') nc = (globalC + 8) % 9;
      else if (e.key === 'ArrowRight') nc = (globalC + 1) % 9;
      else if (e.key === ' ' || e.key === 'Enter') {
        placeMove(cursor.m, cursor.c);
        return;
      } else return;
      usingKeyboard = true;
      cursor.m = Math.floor(nr / 3) * 3 + Math.floor(nc / 3);
      cursor.c = (nr % 3) * 3 + (nc % 3);
    });

    // Hand-inked line helper (deterministic subtle organic wobble)
    function drawQuillLine(x1, y1, x2, y2, width, color, wobble = 1.6) {
      g.save();
      g.strokeStyle = color;
      g.lineWidth = width;
      g.lineCap = 'round';
      g.beginPath();
      const segs = 6;
      g.moveTo(x1, y1);
      for (let i = 1; i < segs; i++) {
        const t = i / segs;
        const jx = nextJ() * wobble;
        const jy = nextJ() * wobble;
        g.lineTo(lerp(x1, x2, t) + jx, lerp(y1, y2, t) + jy);
      }
      g.lineTo(x2, y2);
      g.stroke();
      g.restore();
    }

    function drawX(cx, cy, r, color, lw, prog = 1, alpha = 1) {
      g.save();
      g.globalAlpha = alpha;
      g.strokeStyle = color;
      g.lineWidth = lw;
      g.lineCap = 'round';
      const p1 = clamp(prog * 2, 0, 1);
      const p2 = clamp(prog * 2 - 1, 0, 1);
      if (p1 > 0) {
        g.beginPath();
        g.moveTo(cx - r, cy - r);
        g.quadraticCurveTo(cx + r * 0.08, cy - r * 0.06, lerp(cx - r, cx + r, p1), lerp(cy - r, cy + r, p1));
        g.stroke();
      }
      if (p2 > 0) {
        g.beginPath();
        g.moveTo(cx + r, cy - r);
        g.quadraticCurveTo(cx - r * 0.08, cy + r * 0.05, lerp(cx + r, cx - r, p2), lerp(cy - r, cy + r, p2));
        g.stroke();
      }
      g.restore();
    }

    function drawO(cx, cy, r, color, lw, prog = 1, alpha = 1) {
      g.save();
      g.globalAlpha = alpha;
      g.strokeStyle = color;
      g.lineWidth = lw;
      g.lineCap = 'round';
      g.beginPath();
      const start = -Math.PI * 0.65;
      g.arc(cx, cy, r, start, start + Math.PI * 2.06 * clamp(prog, 0, 1));
      g.stroke();
      g.restore();
    }

    function drawWaxSeal(cx, cy, rad, player, scale = 1) {
      g.save();
      g.translate(cx, cy);
      g.scale(scale, scale);
      const fill = player === 1 ? '#9b2226' : '#1d3557';
      const rim = player === 1 ? '#6e1417' : '#102138';
      // Scalloped wax seal edge
      g.beginPath();
      for (let i = 0; i <= 28; i++) {
        const a = (i / 28) * Math.PI * 2;
        const rr = rad * (0.94 + Math.sin(i * 3.5) * 0.055);
        if (i === 0) g.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
        else g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      g.closePath();
      g.fillStyle = fill;
      g.shadowColor = 'rgba(40,22,10,0.34)';
      g.shadowBlur = 10;
      g.shadowOffsetY = 3;
      g.fill();
      g.shadowBlur = 0;
      g.strokeStyle = rim;
      g.lineWidth = 2;
      g.stroke();

      g.beginPath();
      g.arc(0, 0, rad * 0.76, 0, Math.PI * 2);
      g.strokeStyle = 'rgba(242, 228, 198, 0.55)';
      g.lineWidth = 1.5;
      g.stroke();

      if (player === 1) drawX(0, 0, rad * 0.42, '#f2e4c6', Math.max(3, rad * 0.14), 1, 0.95);
      else drawO(0, 0, rad * 0.42, '#f2e4c6', Math.max(3, rad * 0.14), 1, 0.95);
      g.restore();
    }

    function drawParchmentFrame() {
      ctx.styles.drawParchment(g, W, H);
      // Warm scroll vignette and ornamental manuscript border
      const pad = 12;
      g.save();
      g.strokeStyle = 'rgba(107, 76, 48, 0.48)';
      g.lineWidth = 2;
      g.strokeRect(pad, pad, W - pad * 2, H - pad * 2);
      g.strokeStyle = 'rgba(107, 76, 48, 0.25)';
      g.lineWidth = 1;
      g.strokeRect(pad + 5, pad + 5, W - (pad + 5) * 2, H - (pad + 5) * 2);
      // Corner curls
      const corners = [
        [pad + 10, pad + 10, 1, 1],
        [W - pad - 10, pad + 10, -1, 1],
        [pad + 10, H - pad - 10, 1, -1],
        [W - pad - 10, H - pad - 10, -1, -1],
      ];
      g.strokeStyle = 'rgba(130, 88, 48, 0.55)';
      g.lineWidth = 1.6;
      for (const [cx, cy, sx, sy] of corners) {
        g.beginPath();
        g.moveTo(cx, cy + sy * 16);
        g.quadraticCurveTo(cx, cy, cx + sx * 16, cy);
        g.stroke();
      }
      g.restore();
    }

    function render(dt, t) {
      jIdx = 0; // keep hand-drawn lines rock-steady every frame
      drawParchmentFrame();

      const { bx, by, size, mSize, cSize, pad } = layout;

      // Subtle parchment board backing shadow
      g.save();
      g.fillStyle = 'rgba(247, 237, 212, 0.62)';
      g.shadowColor = 'rgba(65, 40, 18, 0.2)';
      g.shadowBlur = 18;
      g.fillRect(bx - 10, by - 10, size + 20, size + 20);
      g.restore();

      const pulse = 0.55 + 0.45 * Math.sin(t * 4.2);

      // Draw each macro-board
      for (let m = 0; m < 9; m++) {
        const mr = Math.floor(m / 3), mc = m % 3;
        const mx = bx + mc * mSize;
        const my = by + mr * mSize;
        const active = winner === 0 && macro[m] === 0 && (forcedBoard === -1 || forcedBoard === m);

        if (macro[m] === 1) {
          g.fillStyle = PAL.redSoft;
          g.fillRect(mx + 3, my + 3, mSize - 6, mSize - 6);
        } else if (macro[m] === 2) {
          g.fillStyle = PAL.blueSoft;
          g.fillRect(mx + 3, my + 3, mSize - 6, mSize - 6);
        } else if (macro[m] === 3) {
          g.fillStyle = 'rgba(90, 74, 56, 0.14)';
          g.fillRect(mx + 3, my + 3, mSize - 6, mSize - 6);
        } else if (active) {
          g.fillStyle = `rgba(184, 134, 11, ${0.11 + pulse * 0.08})`;
          g.fillRect(mx + 4, my + 4, mSize - 8, mSize - 8);
          g.save();
          g.strokeStyle = turn === 1 ? `rgba(155,34,38,${0.45 + pulse * 0.4})` : `rgba(29,53,87,${0.45 + pulse * 0.4})`;
          g.lineWidth = 2.2;
          g.setLineDash([6, 4]);
          g.strokeRect(mx + 4, my + 4, mSize - 8, mSize - 8);
          g.restore();
        }

        // Micro-board grid lines
        const gx0 = mx + pad;
        const gy0 = my + pad;
        const inner = mSize - pad * 2;
        for (let k = 1; k <= 2; k++) {
          drawQuillLine(gx0 + k * cSize, gy0, gx0 + k * cSize, gy0 + inner, 1.3, PAL.inkSoft, 1.1);
          drawQuillLine(gx0, gy0 + k * cSize, gx0 + inner, gy0 + k * cSize, 1.3, PAL.inkSoft, 1.1);
        }

        // Subtle macro index watermark
        g.fillStyle = 'rgba(92, 65, 38, 0.22)';
        g.font = `italic ${Math.max(9, Math.floor(cSize * 0.34))}px Georgia,serif`;
        g.textAlign = 'left';
        g.textBaseline = 'top';
        g.fillText(`${m + 1}`, mx + 6, my + 4);

        // Micro cells
        for (let c = 0; c < 9; c++) {
          const val = boards[m][c];
          const pos = cellCenter(m, c);
          if (lastMove && lastMove.m === m && lastMove.c === c) {
            g.fillStyle = 'rgba(184, 134, 11, 0.22)';
            g.fillRect(pos.x - cSize * 0.46, pos.y - cSize * 0.46, cSize * 0.92, cSize * 0.92);
          }
          if (val !== 0) {
            const anim = anims.find((a) => a.type === 'mark' && a.m === m && a.c === c);
            const prog = anim ? clamp(anim.t / anim.dur, 0, 1) : 1;
            const rad = cSize * 0.31;
            const lw = Math.max(2.2, cSize * 0.11);
            if (val === 1) drawX(pos.x, pos.y, rad, PAL.red, lw, prog, macro[m] ? 0.45 : 0.95);
            else drawO(pos.x, pos.y, rad, PAL.blue, lw, prog, macro[m] ? 0.45 : 0.95);
          }
        }

        // Won macro wax seal overlay
        if (macro[m] === 1 || macro[m] === 2) {
          const mcPos = macroCenter(m);
          const anim = anims.find((a) => a.type === 'seal' && a.m === m);
          const sc = anim ? lerp(1.65, 1, clamp(anim.t / anim.dur, 0, 1)) : 1;
          drawWaxSeal(mcPos.x, mcPos.y, mSize * 0.27, macro[m], sc);
        } else if (macro[m] === 3) {
          const mcPos = macroCenter(m);
          g.fillStyle = 'rgba(58, 38, 24, 0.45)';
          g.font = `700 ${Math.floor(mSize * 0.34)}px "Songti SC",serif`;
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          g.fillText('和', mcPos.x, mcPos.y);
        }
      }

      // Main 3x3 macro quill borders
      for (let k = 1; k <= 2; k++) {
        drawQuillLine(bx + k * mSize, by - 4, bx + k * mSize, by + size + 4, 3.6, PAL.ink, 2.0);
        drawQuillLine(bx - 4, by + k * mSize, bx + size + 4, by + k * mSize, 3.6, PAL.ink, 2.0);
      }
      g.strokeStyle = PAL.ink;
      g.lineWidth = 2.6;
      g.strokeRect(bx - 2, by - 2, size + 4, size + 4);

      // Hover / keyboard preview + destination macro-board indicator!
      const preview = !aiThinking && winner === 0 ? (usingKeyboard ? cursor : hoverCell) : null;
      if (preview && isLegal(preview.m, preview.c)) {
        const pos = cellCenter(preview.m, preview.c);
        const rad = cSize * 0.31;
        const lw = Math.max(2, cSize * 0.1);
        if (turn === 1) drawX(pos.x, pos.y, rad, PAL.red, lw, 1, 0.42);
        else drawO(pos.x, pos.y, rad, PAL.blue, lw, 1, 0.42);

        // Highlight which macro-board the opponent will be sent to
        const destM = preview.c;
        if (macro[destM] === 0) {
          const dr = Math.floor(destM / 3), dc = destM % 3;
          g.save();
          g.strokeStyle = 'rgba(184, 134, 11, 0.85)';
          g.lineWidth = 2.6;
          g.strokeRect(bx + dc * mSize + 6, by + dr * mSize + 6, mSize - 12, mSize - 12);
          g.restore();
        }
      }

      // Macro winning ink slash
      if (winMacroLine) {
        const a = macroCenter(winMacroLine[0]);
        const b = macroCenter(winMacroLine[2]);
        drawQuillLine(a.x, a.y, b.x, b.y, 7, winner === 1 ? PAL.red : PAL.blue, 2.4);
      }

      // Update & draw animations + ink droplets
      for (let i = anims.length - 1; i >= 0; i--) {
        anims[i].t += dt;
        if (anims[i].t >= anims[i].dur) anims.splice(i, 1);
      }
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life -= dt;
        if (p.life <= 0) {
          particles.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.92;
        p.vy *= 0.92;
        g.save();
        g.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        g.fillStyle = p.color;
        g.beginPath();
        g.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }

      // Bottom parchment legend / status ribbon
      if (bannerTimer > 0) bannerTimer -= dt;
      const statusText =
        bannerTimer > 0 && bannerText
          ? bannerText
          : winner !== 0
          ? '点击棋盘或按空格再来一局'
          : forcedBoard === -1
          ? `${turn === 1 ? '红叉' : '蓝圈'}回合 · 任意未决子盘均可自由落子`
          : `${turn === 1 ? '红叉' : '蓝圈'}回合 · 必须在第 ${forcedBoard + 1} 子盘内应战（悬停可见对手下回合去向）`;
      g.save();
      g.fillStyle = '#3a2618';
      g.font = '600 13px "Songti SC","Noto Serif SC",Georgia,serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(statusText, W / 2, H - 27);
      g.restore();
    }

    ctx.onResize(() => {
      const sz = surface.resize();
      W = sz.w;
      H = sz.h;
      computeLayout();
    });

    computeLayout();
    resetGame();
    ctx.raf((dt, t) => render(dt, t));

    return {
      restart() {
        resetGame();
      },
      destroy() {
        ui.remove();
        canvas.remove();
      },
    };
  },
};
