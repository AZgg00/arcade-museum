// p061 - 双人红木国际跳棋 (2P Mahogany Checkers)
// Visual Style: 古典红木国际跳棋盘 (古典与桌游) | Palette: ['#451a03', '#f59e0b', '#fef3c7']

export default {
  id: 'p061',
  mount(container, ctx) {
    const { clamp, lerp, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w, H = view.h;

    const PAL = {
      bgDark: '#230c02',
      mahogany: '#451a03',
      mahoganyMid: '#5c2408',
      mahoganyHi: '#7c3310',
      maple: '#fef3c7',
      mapleMid: '#f3dc9e',
      gold: '#f59e0b',
      goldBright: '#fde68a',
      goldDeep: '#b45309',
      p1Main: '#fef3c7',
      p1Shade: '#d9b978',
      p1Edge: '#854d0e',
      p2Main: '#dc2626',
      p2Shade: '#881313',
      p2Edge: '#450a0a',
      cream: '#fffbeb',
    };

    const COLS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
    const series = { p1: 0, p2: 0, draws: 0 };

    // Board: 8x8, null or { p: 1|2, king: bool }
    let board = [];
    let turn = 1; // 1 = P1 Ivory (bottom, moves up), 2 = P2 Crimson (top, moves down)
    let phase = 'playing'; // 'playing' | 'anim' | 'gameover'
    let winner = 0; // 0 draw, 1 P1, 2 P2
    let winReason = '';
    let selected = null; // { r, c }
    let chainLock = null; // { r, c } when mid multi-jump
    let comboCount = 0;
    let quietMoves = 0;
    let history = [];
    let lastMove = null; // { fr, fc, tr, tc, captured }
    let legalMoves = []; // [{ fr, fc, tr, tc, capR, capC }]
    let mustCapture = false;

    // Pointer / Drag / Keyboard state
    let hoverSq = null;
    let drag = null; // { fr, fc, x, y, moved, pointerId }
    let kbActive = false;
    let kbPos = { 1: { r: 5, c: 2 }, 2: { r: 2, c: 3 } };

    // Animations & VFX
    let moveAnim = null; // { piece, fr, fc, tr, tc, capR, capC, capPiece, t, dur, willCrown }
    let particles = [];
    let rings = [];
    let callouts = [];
    let shakeT = 0, shakeMag = 0;
    let clock = 0;

    // Cached layout & buttons
    let lay = { bx: 0, by: 0, size: 320, sq: 40, pad: 18, wide: true };
    const btns = {
      undo: { x: 0, y: 0, w: 0, h: 0 },
      reset: { x: 0, y: 0, w: 0, h: 0 },
      rematch: { x: 0, y: 0, w: 0, h: 0 },
    };

    function inBounds(r, c) {
      return r >= 0 && r < 8 && c >= 0 && c < 8;
    }

    function cloneBoard(b) {
      return b.map(row => row.map(cell => (cell ? { p: cell.p, king: cell.king } : null)));
    }

    function pieceDirs(piece) {
      if (piece.king) return [[-1, -1], [-1, 1], [1, -1], [1, 1]];
      return piece.p === 1 ? [[-1, -1], [-1, 1]] : [[1, -1], [1, 1]];
    }

    function getPieceCaptures(b, r, c) {
      const pc = b[r][c];
      if (!pc) return [];
      const out = [];
      for (const [dr, dc] of pieceDirs(pc)) {
        const mr = r + dr, mc = c + dc;
        const lr = r + dr * 2, lc = c + dc * 2;
        if (inBounds(lr, lc) && b[mr][mc] && b[mr][mc].p !== pc.p && !b[lr][lc]) {
          out.push({ fr: r, fc: c, tr: lr, tc: lc, capR: mr, capC: mc });
        }
      }
      return out;
    }

    function getPieceSteps(b, r, c) {
      const pc = b[r][c];
      if (!pc) return [];
      const out = [];
      for (const [dr, dc] of pieceDirs(pc)) {
        const nr = r + dr, nc = c + dc;
        if (inBounds(nr, nc) && !b[nr][nc]) {
          out.push({ fr: r, fc: c, tr: nr, tc: nc, capR: -1, capC: -1 });
        }
      }
      return out;
    }

    function computeLegalMoves() {
      if (chainLock) {
        legalMoves = getPieceCaptures(board, chainLock.r, chainLock.c);
        mustCapture = legalMoves.length > 0;
        return;
      }
      const caps = [];
      const steps = [];
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          if (board[r][c] && board[r][c].p === turn) {
            caps.push(...getPieceCaptures(board, r, c));
            if (caps.length === 0) steps.push(...getPieceSteps(board, r, c));
          }
        }
      }
      if (caps.length > 0) {
        legalMoves = caps;
        mustCapture = true;
      } else {
        legalMoves = steps;
        mustCapture = false;
      }
    }

    function countPieces() {
      let p1 = 0, p2 = 0, k1 = 0, k2 = 0;
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const pc = board[r][c];
          if (!pc) continue;
          if (pc.p === 1) { p1++; if (pc.king) k1++; }
          else { p2++; if (pc.king) k2++; }
        }
      }
      return { p1, p2, k1, k2 };
    }

    function updateHud() {
      const cnt = countPieces();
      if (phase === 'gameover') {
        const who = winner === 1 ? 'P1 象牙金获胜！' : winner === 2 ? 'P2 绯红漆获胜！' : '双方和棋！';
        ctx.setHudInfo(`${who}  |  比分 ${series.p1} : ${series.p2}`);
        return;
      }
      const tag = turn === 1 ? 'P1 象牙金回合' : 'P2 绯红漆回合';
      const tip = chainLock ? ' ⚡连环多跳！' : mustCapture ? ' 🔥强制跳吃！' : '';
      ctx.setHudInfo(`${tag}${tip}  |  P1:${cnt.p1}(👑${cnt.k1}) vs P2:${cnt.p2}(👑${cnt.k2})`);
    }

    function initGame() {
      board = Array.from({ length: 8 }, () => Array(8).fill(null));
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 8; c++) {
          if ((r + c) % 2 === 1) board[r][c] = { p: 2, king: false };
        }
      }
      for (let r = 5; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          if ((r + c) % 2 === 1) board[r][c] = { p: 1, king: false };
        }
      }
      turn = 1;
      phase = 'playing';
      winner = 0;
      winReason = '';
      selected = null;
      chainLock = null;
      comboCount = 0;
      quietMoves = 0;
      history = [];
      lastMove = null;
      moveAnim = null;
      drag = null;
      particles = [];
      rings = [];
      callouts = [];
      computeLegalMoves();
      ctx.reportState('playing');
      updateHud();
    }

    function sqCenter(r, col) {
      return { x: lay.bx + (col + 0.5) * lay.sq, y: lay.by + (r + 0.5) * lay.sq };
    }

    function spawnParticles(x, y, color, count = 16, speed = 130) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const v = speed * (0.35 + Math.random() * 0.85);
        particles.push({
          x, y,
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v - 35,
          life: 0,
          maxLife: 0.42 + Math.random() * 0.38,
          r: 2.2 + Math.random() * 3.4,
          color,
        });
      }
    }

    function addRing(x, y, color, maxR = 44) {
      rings.push({ x, y, r: 8, maxR, color, life: 0, maxLife: 0.45 });
    }

    function addCallout(text, x, y, color = PAL.goldBright) {
      callouts.push({ text, x, y, color, life: 0, maxLife: 1.15 });
    }

    function triggerShake(mag, dur = 0.22) {
      shakeMag = Math.max(shakeMag, mag);
      shakeT = Math.max(shakeT, dur);
    }

    function executeMove(m) {
      if (phase !== 'playing') return;
      if (!chainLock) {
        history.push({
          board: cloneBoard(board),
          turn,
          quietMoves,
          lastMove: lastMove ? { ...lastMove } : null,
        });
        if (history.length > 40) history.shift();
      }
      const piece = board[m.fr][m.fc];
      const capPiece = m.capR >= 0 ? board[m.capR][m.capC] : null;
      const willCrown = !piece.king && ((piece.p === 1 && m.tr === 0) || (piece.p === 2 && m.tr === 7));

      board[m.fr][m.fc] = null;
      if (m.capR >= 0) board[m.capR][m.capC] = null;

      phase = 'anim';
      selected = null;
      drag = null;
      moveAnim = {
        piece: { ...piece },
        fr: m.fr, fc: m.fc,
        tr: m.tr, tc: m.tc,
        capR: m.capR, capC: m.capC,
        capPiece,
        t: 0,
        dur: m.capR >= 0 ? 0.28 : 0.2,
        willCrown,
      };
      if (m.capR >= 0) {
        ctx.audio.sfx('jump', 'wood');
      } else {
        ctx.audio.sfx('click', 'wood');
      }
    }

    function finishMoveAnim() {
      const a = moveAnim;
      moveAnim = null;
      const landed = { p: a.piece.p, king: a.piece.king || a.willCrown };
      board[a.tr][a.tc] = landed;
      lastMove = { fr: a.fr, fc: a.fc, tr: a.tr, tc: a.tc, captured: a.capR >= 0 };

      const dst = sqCenter(a.tr, a.tc);
      if (a.capR >= 0) {
        comboCount++;
        quietMoves = 0;
        const mid = sqCenter(a.capR, a.capC);
        spawnParticles(mid.x, mid.y, a.capPiece.p === 1 ? PAL.p1Main : PAL.p2Main, 22, 160);
        spawnParticles(mid.x, mid.y, PAL.gold, 12, 120);
        addRing(mid.x, mid.y, PAL.gold, lay.sq * 0.9);
        triggerShake(5 + comboCount * 1.5, 0.22);
        ctx.audio.sfx('drum');
        ctx.audio.playTone(420 + comboCount * 110, 0.14, 'triangle', 0.3, 620 + comboCount * 110);
        if (comboCount >= 2) {
          addCallout(`连跳吃子 ×${comboCount}!`, dst.x, dst.y - lay.sq * 0.45, PAL.goldBright);
        }
      } else {
        quietMoves++;
        addRing(dst.x, dst.y, 'rgba(245,158,11,0.55)', lay.sq * 0.55);
      }

      if (a.willCrown) {
        quietMoves = 0;
        spawnParticles(dst.x, dst.y, PAL.goldBright, 28, 175);
        spawnParticles(dst.x, dst.y, PAL.gold, 18, 130);
        addRing(dst.x, dst.y, PAL.goldBright, lay.sq * 1.25);
        addCallout('👑 加冕国王！', dst.x, dst.y - lay.sq * 0.55, '#fde68a');
        triggerShake(6, 0.26);
        ctx.audio.sfx('bell');
      }

      // Check multi-jump continuation (standard Checkers: crowning ends the chain)
      if (a.capR >= 0 && !a.willCrown) {
        const nextCaps = getPieceCaptures(board, a.tr, a.tc);
        if (nextCaps.length > 0) {
          chainLock = { r: a.tr, c: a.tc };
          selected = { r: a.tr, c: a.tc };
          phase = 'playing';
          computeLegalMoves();
          addCallout('继续连跳！', dst.x, dst.y - lay.sq * 0.35, '#fbbf24');
          updateHud();
          return;
        }
      }

      // Switch turn
      chainLock = null;
      comboCount = 0;
      turn = turn === 1 ? 2 : 1;
      phase = 'playing';
      computeLegalMoves();

      const cnt = countPieces();
      if (cnt.p1 === 0 || cnt.p2 === 0 || legalMoves.length === 0) {
        winner = turn === 1 ? 2 : 1;
        winReason = (cnt.p1 === 0 || cnt.p2 === 0) ? '全歼对手棋子' : '对手无路可走';
        endMatch();
      } else if (quietMoves >= 40) {
        winner = 0;
        winReason = '连续40步未吃子/升王 · 和棋';
        endMatch();
      } else {
        updateHud();
      }
    }

    function endMatch() {
      phase = 'gameover';
      if (winner === 1) series.p1++;
      else if (winner === 2) series.p2++;
      else series.draws++;
      ctx.audio.sfx('win');
      ctx.reportScore(Math.max(series.p1, series.p2));
      ctx.reportState('won');
      const cx = lay.bx + lay.size * 0.5;
      const cy = lay.by + lay.size * 0.5;
      spawnParticles(cx, cy, PAL.goldBright, 42, 240);
      spawnParticles(cx, cy, winner === 1 ? PAL.p1Main : PAL.p2Main, 32, 200);
      updateHud();
    }

    function undoMove() {
      if (phase !== 'playing' || chainLock || history.length === 0) return;
      const prev = history.pop();
      board = prev.board;
      turn = prev.turn;
      quietMoves = prev.quietMoves;
      lastMove = prev.lastMove;
      selected = null;
      chainLock = null;
      comboCount = 0;
      computeLegalMoves();
      ctx.audio.sfx('click', 'wood');
      updateHud();
    }

    function movesForSquare(r, col) {
      return legalMoves.filter(m => m.fr === r && m.fc === col);
    }

    function selectableSquares() {
      const set = new Set();
      for (const m of legalMoves) set.add(`${m.fr},${m.fc}`);
      return set;
    }

    function handleSquareTap(r, col) {
      if (phase !== 'playing' || !inBounds(r, col)) return;
      if (selected) {
        const hit = legalMoves.find(m => m.fr === selected.r && m.fc === selected.c && m.tr === r && m.tc === col);
        if (hit) {
          executeMove(hit);
          return;
        }
      }
      if (chainLock) {
        selected = { r: chainLock.r, c: chainLock.c };
        return;
      }
      const ownMoves = movesForSquare(r, col);
      if (ownMoves.length > 0) {
        selected = { r, c: col };
        ctx.audio.sfx('click', 'wood');
      } else if (board[r][col] && board[r][col].p === turn && mustCapture) {
        const pt = sqCenter(r, col);
        addCallout('必须先跳吃！', pt.x, pt.y - lay.sq * 0.35, '#fbbf24');
        ctx.audio.sfx('error');
      } else {
        selected = null;
      }
    }

    function updateLayout() {
      const topBar = clamp(H * 0.115, 52, 72);
      const botBar = clamp(H * 0.095, 42, 60);
      lay.wide = W >= H * 1.18 && W >= 680;
      const sideSpace = lay.wide ? clamp(W * 0.21, 138, 210) : 16;
      const availW = W - sideSpace * 2 - 24;
      const availH = H - topBar - botBar - 24;
      const raw = Math.max(200, Math.min(availW, availH));
      lay.pad = clamp(raw * 0.055, 12, 24);
      lay.size = Math.floor((raw - lay.pad * 2) / 8) * 8;
      lay.sq = lay.size / 8;
      lay.bx = Math.floor((W - lay.size) * 0.5);
      lay.by = Math.floor(topBar + (availH - lay.size) * 0.5 + 12);

      // Action buttons in bottom bar
      const bw = 96, bh = 32, gap = 14;
      const by = Math.min(H - bh - 8, lay.by + lay.size + lay.pad + 10);
      btns.undo = { x: W * 0.5 - bw - gap * 0.5, y: by, w: bw, h: bh };
      btns.reset = { x: W * 0.5 + gap * 0.5, y: by, w: bw, h: bh };
      btns.rematch = { x: W * 0.5 - 88, y: H * 0.5 + 48, w: 176, h: 46 };
    }

    function ptInRect(x, y, r) {
      return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
    }

    function canvasPos(e) {
      const rect = view.canvas.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    }

    function posToSq(x, y) {
      const col = Math.floor((x - lay.bx) / lay.sq);
      const r = Math.floor((y - lay.by) / lay.sq);
      return inBounds(r, col) ? { r, c: col } : null;
    }

    function onPointerDown(e) {
      e.preventDefault();
      kbActive = false;
      const { x, y } = canvasPos(e);
      if (phase === 'gameover') {
        if (ptInRect(x, y, btns.rematch) || posToSq(x, y)) {
          ctx.audio.sfx('click', 'wood');
          initGame();
        }
        return;
      }
      if (ptInRect(x, y, btns.undo)) { undoMove(); return; }
      if (ptInRect(x, y, btns.reset)) { ctx.audio.sfx('click', 'wood'); initGame(); return; }
      if (phase !== 'playing') return;
      if (e.__arcadeSide && ((e.__arcadeSide === 'P1' && turn !== 1) || (e.__arcadeSide === 'P2' && turn !== 2))) {
        return;
      }

      const sq = posToSq(x, y);
      if (!sq) {
        if (!chainLock) selected = null;
        return;
      }

      // If tapping a valid destination for currently selected piece, move right away
      if (selected) {
        const hit = legalMoves.find(m => m.fr === selected.r && m.fc === selected.c && m.tr === sq.r && m.tc === sq.c);
        if (hit) {
          executeMove(hit);
          return;
        }
      }

      const ownMoves = movesForSquare(sq.r, sq.c);
      if (ownMoves.length > 0 && (!chainLock || (chainLock.r === sq.r && chainLock.c === sq.c))) {
        selected = { r: sq.r, c: sq.c };
        drag = { fr: sq.r, fc: sq.c, x, y, startX: x, startY: y, moved: false, pointerId: e.pointerId };
        ctx.audio.sfx('click', 'wood');
        try { view.canvas.setPointerCapture(e.pointerId); } catch {}
      } else {
        handleSquareTap(sq.r, sq.c);
      }
    }

    function onPointerMove(e) {
      const { x, y } = canvasPos(e);
      hoverSq = posToSq(x, y);
      if (drag && drag.pointerId === e.pointerId) {
        drag.x = x;
        drag.y = y;
        if (Math.hypot(x - drag.startX, y - drag.startY) > 10) drag.moved = true;
      }
    }

    function onPointerUp(e) {
      if (!drag || drag.pointerId !== e.pointerId) return;
      const { x, y } = canvasPos(e);
      const wasMoved = drag.moved;
      const fr = drag.fr, fc = drag.fc;
      drag = null;
      if (wasMoved && phase === 'playing') {
        const sq = posToSq(x, y);
        if (sq) {
          const hit = legalMoves.find(m => m.fr === fr && m.fc === fc && m.tr === sq.r && m.tc === sq.c);
          if (hit) executeMove(hit);
        }
      }
    }

    view.canvas.style.touchAction = 'none';
    view.canvas.addEventListener('pointerdown', onPointerDown);
    view.canvas.addEventListener('pointermove', onPointerMove);
    view.canvas.addEventListener('pointerup', onPointerUp);
    view.canvas.addEventListener('pointercancel', onPointerUp);
    ctx.addCleanup(() => {
      view.canvas.removeEventListener('pointerdown', onPointerDown);
      view.canvas.removeEventListener('pointermove', onPointerMove);
      view.canvas.removeEventListener('pointerup', onPointerUp);
      view.canvas.removeEventListener('pointercancel', onPointerUp);
    });

    // Keyboard support: P1 WASD+F/Space, P2 IJKL+O/Enter (proxied to Arrow+Enter by ctx.onKey)
    ctx.onKey((e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if (phase === 'gameover') {
        if (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyF') initGame();
        return;
      }
      if (phase !== 'playing') return;
      const cur = kbPos[turn];
      const p1Dir = turn === 1;
      const p2Dir = turn === 2;
      let moved = false;
      if ((p1Dir && e.code === 'KeyW') || (p2Dir && e.code === 'ArrowUp')) { cur.r = (cur.r + 7) % 8; moved = true; }
      else if ((p1Dir && e.code === 'KeyS') || (p2Dir && e.code === 'ArrowDown')) { cur.r = (cur.r + 1) % 8; moved = true; }
      else if ((p1Dir && e.code === 'KeyA') || (p2Dir && e.code === 'ArrowLeft')) { cur.c = (cur.c + 7) % 8; moved = true; }
      else if ((p1Dir && e.code === 'KeyD') || (p2Dir && e.code === 'ArrowRight')) { cur.c = (cur.c + 1) % 8; moved = true; }
      else if ((p1Dir && (e.code === 'KeyF' || e.code === 'Space')) || (p2Dir && e.code === 'Enter')) {
        kbActive = true;
        handleSquareTap(cur.r, cur.c);
        return;
      }
      if (moved) {
        kbActive = true;
        ctx.audio.playTone(320, 0.03, 'triangle', 0.12);
      }
    }, 'keydown');

    function roundRect(x, y, w, h, r) {
      c.beginPath();
      c.roundRect(x, y, w, h, r);
    }

    function drawPiece(x, y, radius, piece, scale = 1, lifted = false) {
      c.save();
      c.translate(x, y);
      c.scale(scale, scale);
      const r = radius;
      const isP1 = piece.p === 1;

      // Ground drop shadow
      c.fillStyle = lifted ? 'rgba(0,0,0,0.52)' : 'rgba(0,0,0,0.42)';
      c.beginPath();
      c.ellipse(0, lifted ? r * 0.34 : r * 0.18, r * 0.96, r * 0.88, 0, 0, Math.PI * 2);
      c.fill();

      // 3D cylindrical wooden rim thickness
      const thick = Math.max(3.5, r * 0.22);
      c.fillStyle = isP1 ? PAL.p1Edge : PAL.p2Edge;
      c.beginPath();
      c.ellipse(0, thick * 0.55, r, r * 0.94, 0, 0, Math.PI * 2);
      c.fill();

      // Main turned disc face
      const grad = c.createRadialGradient(-r * 0.32, -r * 0.32, r * 0.1, 0, 0, r);
      if (isP1) {
        grad.addColorStop(0, '#fffdf5');
        grad.addColorStop(0.65, PAL.p1Main);
        grad.addColorStop(1, PAL.p1Shade);
      } else {
        grad.addColorStop(0, '#f87171');
        grad.addColorStop(0.55, PAL.p2Main);
        grad.addColorStop(1, PAL.p2Shade);
      }
      c.fillStyle = grad;
      c.beginPath();
      c.ellipse(0, 0, r, r * 0.94, 0, 0, Math.PI * 2);
      c.fill();

      // Outer gold-inlaid bevel ring
      c.strokeStyle = isP1 ? PAL.gold : '#fbbf24';
      c.lineWidth = Math.max(1.5, r * 0.085);
      c.stroke();

      // Carved concentric rings
      c.strokeStyle = isP1 ? 'rgba(133, 77, 14, 0.35)' : 'rgba(254, 243, 199, 0.32)';
      c.lineWidth = 1.2;
      c.beginPath();
      c.ellipse(0, 0, r * 0.72, r * 0.67, 0, 0, Math.PI * 2);
      c.stroke();
      c.beginPath();
      c.ellipse(0, 0, r * 0.46, r * 0.43, 0, 0, Math.PI * 2);
      c.stroke();

      // King crown emblem
      if (piece.king) {
        const cr = r * 0.5;
        c.fillStyle = PAL.gold;
        c.strokeStyle = isP1 ? '#78350f' : '#fef3c7';
        c.lineWidth = 1.4;
        c.beginPath();
        c.moveTo(-cr, cr * 0.45);
        c.lineTo(-cr * 1.05, -cr * 0.35);
        c.lineTo(-cr * 0.42, cr * 0.05);
        c.lineTo(0, -cr * 0.62);
        c.lineTo(cr * 0.42, cr * 0.05);
        c.lineTo(cr * 1.05, -cr * 0.35);
        c.lineTo(cr, cr * 0.45);
        c.closePath();
        c.fill();
        c.stroke();
        // Crown jewels
        c.fillStyle = '#fffbeb';
        for (const [jx, jy] of [[-cr * 1.02, -cr * 0.42], [0, -cr * 0.7], [cr * 1.02, -cr * 0.42]]) {
          c.beginPath();
          c.arc(jx, jy, Math.max(1.6, r * 0.08), 0, Math.PI * 2);
          c.fill();
        }
      } else {
        // Specular wood-polish highlight
        c.fillStyle = 'rgba(255,255,255,0.22)';
        c.beginPath();
        c.ellipse(-r * 0.25, -r * 0.3, r * 0.35, r * 0.18, -0.45, 0, Math.PI * 2);
        c.fill();
      }
      c.restore();
    }

    function drawBackground() {
      // Deep mahogany parlor table backdrop
      const bg = c.createRadialGradient(W * 0.5, H * 0.45, 40, W * 0.5, H * 0.5, Math.max(W, H) * 0.78);
      bg.addColorStop(0, '#5a2408');
      bg.addColorStop(0.55, '#3b1503');
      bg.addColorStop(1, PAL.bgDark);
      c.fillStyle = bg;
      c.fillRect(0, 0, W, H);

      // Subtle dark mahogany wood grain lines
      c.strokeStyle = 'rgba(245, 158, 11, 0.045)';
      c.lineWidth = 1.5;
      for (let y = 10; y < H; y += 16) {
        c.beginPath();
        c.moveTo(0, y);
        for (let x = 0; x <= W; x += 90) {
          c.lineTo(x, y + Math.sin(x * 0.012 + y * 0.08) * 3.5);
        }
        c.stroke();
      }
    }

    function drawTopBanner() {
      const cnt = countPieces();
      const bh = clamp(H * 0.095, 44, 58);
      const y = 8;
      const panelW = Math.min(W - 24, 620);
      const x = (W - panelW) * 0.5;

      c.save();
      roundRect(x, y, panelW, bh, 12);
      c.fillStyle = 'rgba(26, 9, 2, 0.84)';
      c.fill();
      c.strokeStyle = 'rgba(245, 158, 11, 0.45)';
      c.lineWidth = 1.5;
      c.stroke();

      // P1 Left side
      const p1Active = phase !== 'gameover' && turn === 1;
      if (p1Active) {
        roundRect(x + 4, y + 4, panelW * 0.36, bh - 8, 9);
        c.fillStyle = 'rgba(254, 243, 199, 0.14)';
        c.fill();
        c.strokeStyle = PAL.gold;
        c.lineWidth = 1.5;
        c.stroke();
      }
      drawPiece(x + 26, y + bh * 0.5, 12, { p: 1, king: false });
      c.fillStyle = PAL.cream;
      c.font = '700 14px system-ui, sans-serif';
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(`P1 象牙金`, x + 46, y + bh * 0.35);
      c.fillStyle = PAL.goldBright;
      c.font = '600 12px system-ui, sans-serif';
      c.fillText(`剩 ${cnt.p1} 子 · 👑${cnt.k1}`, x + 46, y + bh * 0.72);

      // Center score & status
      c.textAlign = 'center';
      c.fillStyle = PAL.gold;
      c.font = '800 18px system-ui, sans-serif';
      c.fillText(`${series.p1}  :  ${series.p2}`, W * 0.5, y + bh * 0.38);
      c.fillStyle = mustCapture ? '#fbbf24' : 'rgba(254, 243, 199, 0.78)';
      c.font = '600 11px system-ui, sans-serif';
      const sub = chainLock ? '⚡ 连环多跳中' : mustCapture ? '🔥 强制跳吃高亮' : (turn === 1 ? '▲ 象牙金走子' : '▼ 绯红漆走子');
      c.fillText(sub, W * 0.5, y + bh * 0.76);

      // P2 Right side
      const p2Active = phase !== 'gameover' && turn === 2;
      if (p2Active) {
        roundRect(x + panelW * 0.64 - 4, y + 4, panelW * 0.36, bh - 8, 9);
        c.fillStyle = 'rgba(220, 38, 38, 0.2)';
        c.fill();
        c.strokeStyle = PAL.gold;
        c.lineWidth = 1.5;
        c.stroke();
      }
      drawPiece(x + panelW - 26, y + bh * 0.5, 12, { p: 2, king: false });
      c.textAlign = 'right';
      c.fillStyle = PAL.cream;
      c.font = '700 14px system-ui, sans-serif';
      c.fillText(`P2 绯红漆`, x + panelW - 46, y + bh * 0.35);
      c.fillStyle = '#fca5a5';
      c.font = '600 12px system-ui, sans-serif';
      c.fillText(`剩 ${cnt.p2} 子 · 👑${cnt.k2}`, x + panelW - 46, y + bh * 0.72);
      c.restore();
    }

    function drawSideTrays() {
      if (!lay.wide) return;
      const cnt = countPieces();
      const capByP1 = 12 - cnt.p2;
      const capByP2 = 12 - cnt.p1;
      const trayW = clamp(lay.bx - lay.pad - 28, 96, 152);
      const trayH = Math.min(lay.size, 320);
      const ty = lay.by + (lay.size - trayH) * 0.5;

      const drawTray = (tx, title, sub, capCount, capPlayer) => {
        c.save();
        roundRect(tx, ty, trayW, trayH, 12);
        c.fillStyle = 'rgba(28, 10, 2, 0.66)';
        c.fill();
        c.strokeStyle = 'rgba(245, 158, 11, 0.32)';
        c.lineWidth = 1.5;
        c.stroke();

        c.fillStyle = PAL.goldBright;
        c.font = '700 13px system-ui, sans-serif';
        c.textAlign = 'center';
        c.fillText(title, tx + trayW * 0.5, ty + 24);
        c.fillStyle = 'rgba(254, 243, 199, 0.68)';
        c.font = '500 11px system-ui, sans-serif';
        c.fillText(sub, tx + trayW * 0.5, ty + 42);

        // Captured pieces displayed neatly in 2 columns
        const cols = 2;
        const pr = Math.min(13, trayW * 0.14);
        for (let i = 0; i < capCount; i++) {
          const cx = tx + trayW * (i % cols === 0 ? 0.34 : 0.66);
          const cy = ty + 74 + Math.floor(i / cols) * (pr * 2.45);
          drawPiece(cx, cy, pr, { p: capPlayer, king: false });
        }
        c.restore();
      };

      drawTray(lay.bx - lay.pad - 14 - trayW, 'P1 战利品', `已吃 ${capByP1} 子`, capByP1, 2);
      drawTray(lay.bx + lay.size + lay.pad + 14, 'P2 战利品', `已吃 ${capByP2} 子`, capByP2, 1);
    }

    function drawBoard() {
      const { bx, by, size, sq, pad } = lay;
      const fx = bx - pad, fy = by - pad, fw = size + pad * 2, fh = size + pad * 2;

      // Board outer shadow
      c.save();
      c.fillStyle = 'rgba(0,0,0,0.55)';
      roundRect(fx + 6, fy + 10, fw, fh, 14);
      c.fill();

      // Ornate mahogany outer frame
      const fGrad = c.createLinearGradient(fx, fy, fx + fw, fy + fh);
      fGrad.addColorStop(0, '#6e2c0b');
      fGrad.addColorStop(0.5, '#451a03');
      fGrad.addColorStop(1, '#2b0f02');
      roundRect(fx, fy, fw, fh, 12);
      c.fillStyle = fGrad;
      c.fill();
      c.strokeStyle = PAL.gold;
      c.lineWidth = 2.4;
      c.stroke();

      // Inner brass pinstripe
      roundRect(bx - 3, by - 3, size + 6, size + 6, 3);
      c.strokeStyle = 'rgba(253, 230, 138, 0.55)';
      c.lineWidth = 1.2;
      c.stroke();

      // Brass corner rivets
      for (const [rx, ry] of [[fx + 9, fy + 9], [fx + fw - 9, fy + 9], [fx + 9, fy + fh - 9], [fx + fw - 9, fy + fh - 9]]) {
        c.fillStyle = PAL.goldBright;
        c.beginPath();
        c.arc(rx, ry, 3, 0, Math.PI * 2);
        c.fill();
      }

      // Coordinates on mahogany bezel
      c.fillStyle = 'rgba(253, 230, 138, 0.65)';
      c.font = `600 ${clamp(pad * 0.55, 9, 12)}px system-ui, sans-serif`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      for (let i = 0; i < 8; i++) {
        c.fillText(COLS[i], bx + (i + 0.5) * sq, by + size + pad * 0.52);
        c.fillText(String(8 - i), bx - pad * 0.52, by + (i + 0.5) * sq);
      }

      // 8x8 inlaid squares
      const selSet = selectableSquares();
      const pulse = 0.5 + 0.5 * Math.sin(clock * 6);
      for (let r = 0; r < 8; r++) {
        for (let col = 0; col < 8; col++) {
          const sx = bx + col * sq;
          const sy = by + r * sq;
          const dark = (r + col) % 2 === 1;
          c.fillStyle = dark
            ? ((r + col * 3) % 4 === 0 ? '#4c1e05' : PAL.mahogany)
            : ((r * 3 + col) % 4 === 0 ? PAL.mapleMid : PAL.maple);
          c.fillRect(sx, sy, sq, sq);

          // Subtle wood grain sheen per square
          c.fillStyle = dark ? 'rgba(245, 158, 11, 0.04)' : 'rgba(120, 53, 15, 0.04)';
          c.fillRect(sx, sy + sq * 0.3, sq, sq * 0.14);

          // Last move trace
          if (lastMove && ((lastMove.fr === r && lastMove.fc === col) || (lastMove.tr === r && lastMove.tc === col))) {
            c.fillStyle = 'rgba(245, 158, 11, 0.22)';
            c.fillRect(sx, sy, sq, sq);
          }

          // Forced capture pulsing highlight on pieces that MUST jump
          if (phase === 'playing' && mustCapture && selSet.has(`${r},${col}`)) {
            c.strokeStyle = `rgba(251, 191, 36, ${0.55 + pulse * 0.45})`;
            c.lineWidth = 3;
            c.strokeRect(sx + 2.5, sy + 2.5, sq - 5, sq - 5);
          }

          // Selected square highlight
          if (selected && selected.r === r && selected.c === col) {
            c.fillStyle = 'rgba(251, 191, 36, 0.28)';
            c.fillRect(sx, sy, sq, sq);
            c.strokeStyle = PAL.goldBright;
            c.lineWidth = 2.5;
            c.strokeRect(sx + 2, sy + 2, sq - 4, sq - 4);
          }
        }
      }

      // Highlight legal destination squares for selected piece
      if (phase === 'playing' && selected) {
        const ms = movesForSquare(selected.r, selected.c);
        for (const m of ms) {
          const dst = sqCenter(m.tr, m.tc);
          const isCap = m.capR >= 0;
          // Target ring
          c.save();
          c.fillStyle = isCap ? `rgba(245, 158, 11, ${0.22 + pulse * 0.14})` : 'rgba(253, 230, 138, 0.18)';
          c.beginPath();
          c.arc(dst.x, dst.y, sq * 0.34, 0, Math.PI * 2);
          c.fill();
          c.strokeStyle = isCap ? '#fbbf24' : PAL.goldBright;
          c.lineWidth = isCap ? 3 : 2.2;
          c.beginPath();
          c.arc(dst.x, dst.y, sq * (0.28 + pulse * 0.05), 0, Math.PI * 2);
          c.stroke();

          // If capture, draw dashed arc & danger mark over jumped enemy
          if (isCap) {
            const src = sqCenter(m.fr, m.fc);
            const cap = sqCenter(m.capR, m.capC);
            c.setLineDash([5, 4]);
            c.strokeStyle = 'rgba(253, 230, 138, 0.72)';
            c.lineWidth = 2;
            c.beginPath();
            c.moveTo(src.x, src.y);
            c.lineTo(dst.x, dst.y);
            c.stroke();
            c.setLineDash([]);
            c.strokeStyle = 'rgba(239, 68, 68, 0.9)';
            c.lineWidth = 2.6;
            const cr = sq * 0.2;
            c.beginPath();
            c.moveTo(cap.x - cr, cap.y - cr); c.lineTo(cap.x + cr, cap.y + cr);
            c.moveTo(cap.x + cr, cap.y - cr); c.lineTo(cap.x - cr, cap.y + cr);
            c.stroke();
          }
          c.restore();
        }
      }

      // Keyboard cursor
      if (kbActive && phase === 'playing') {
        const k = kbPos[turn];
        c.strokeStyle = '#38bdf8';
        c.lineWidth = 2.6;
        c.strokeRect(bx + k.c * sq + 3, by + k.r * sq + 3, sq - 6, sq - 6);
      }

      // Pieces on board
      const pr = sq * 0.39;
      for (let r = 0; r < 8; r++) {
        for (let col = 0; col < 8; col++) {
          const pc = board[r][col];
          if (!pc) continue;
          if (drag && drag.moved && drag.fr === r && drag.fc === col) continue;
          const pt = sqCenter(r, col);
          const isSel = selected && selected.r === r && selected.c === col;
          const bob = isSel ? -3.5 - Math.sin(clock * 7) * 1.5 : 0;
          drawPiece(pt.x, pt.y + bob, pr, pc, isSel ? 1.06 : 1, isSel);
        }
      }

      // Animating piece (parabolic hop!)
      if (moveAnim) {
        const a = moveAnim;
        const u = clamp(a.t / a.dur, 0, 1);
        const ease = 1 - Math.pow(1 - u, 3);
        const p0 = sqCenter(a.fr, a.fc);
        const p1 = sqCenter(a.tr, a.tc);
        if (a.capPiece && u < 0.65) {
          const mid = sqCenter(a.capR, a.capC);
          const fade = 1 - clamp((u - 0.35) / 0.3, 0, 1);
          c.save();
          c.globalAlpha = fade;
          drawPiece(mid.x, mid.y, pr, a.capPiece, 0.8 + fade * 0.2, false);
          c.restore();
        }
        const arcH = a.capR >= 0 ? sq * 0.72 : sq * 0.25;
        const x = lerp(p0.x, p1.x, ease);
        const y = lerp(p0.y, p1.y, ease) - Math.sin(u * Math.PI) * arcH;
        drawPiece(x, y, pr, a.piece, 1 + Math.sin(u * Math.PI) * 0.14, true);
      }

      // Dragged piece floating under finger/cursor
      if (drag && drag.moved && board[drag.fr][drag.fc]) {
        drawPiece(drag.x, drag.y - 6, pr, board[drag.fr][drag.fc], 1.12, true);
      }
      c.restore();
    }

    function drawButtons() {
      const drawBtn = (rect, label, disabled = false) => {
        c.save();
        roundRect(rect.x, rect.y, rect.w, rect.h, 8);
        c.fillStyle = disabled ? 'rgba(40, 18, 6, 0.45)' : 'rgba(69, 26, 3, 0.9)';
        c.fill();
        c.strokeStyle = disabled ? 'rgba(245, 158, 11, 0.2)' : 'rgba(245, 158, 11, 0.72)';
        c.lineWidth = 1.5;
        c.stroke();
        c.fillStyle = disabled ? 'rgba(254, 243, 199, 0.35)' : PAL.cream;
        c.font = '700 13px system-ui, sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(label, rect.x + rect.w * 0.5, rect.y + rect.h * 0.5);
        c.restore();
      };
      drawBtn(btns.undo, '↶ 悔棋', history.length === 0 || !!chainLock || phase !== 'playing');
      drawBtn(btns.reset, '⟳ 重开', false);
    }

    function drawVfx() {
      for (const rg of rings) {
        const u = rg.life / rg.maxLife;
        c.save();
        c.globalAlpha = 1 - u;
        c.strokeStyle = rg.color;
        c.lineWidth = 3 * (1 - u) + 1;
        c.beginPath();
        c.arc(rg.x, rg.y, lerp(rg.r, rg.maxR, u), 0, Math.PI * 2);
        c.stroke();
        c.restore();
      }
      for (const p of particles) {
        const u = p.life / p.maxLife;
        c.save();
        c.globalAlpha = 1 - u;
        c.fillStyle = p.color;
        c.beginPath();
        c.arc(p.x, p.y, p.r * (1 - u * 0.5), 0, Math.PI * 2);
        c.fill();
        c.restore();
      }
      for (const co of callouts) {
        const u = co.life / co.maxLife;
        c.save();
        c.globalAlpha = u < 0.15 ? u / 0.15 : 1 - Math.max(0, (u - 0.65) / 0.35);
        c.font = '800 18px system-ui, sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.strokeStyle = 'rgba(26, 9, 2, 0.9)';
        c.lineWidth = 4;
        c.strokeText(co.text, co.x, co.y - u * 26);
        c.fillStyle = co.color;
        c.fillText(co.text, co.x, co.y - u * 26);
        c.restore();
      }
    }

    function drawGameOverOverlay() {
      if (phase !== 'gameover') return;
      c.save();
      c.fillStyle = 'rgba(18, 6, 1, 0.72)';
      c.fillRect(0, 0, W, H);

      const cw = Math.min(W - 36, 360), ch = 220;
      const cx = (W - cw) * 0.5, cy = (H - ch) * 0.5;
      roundRect(cx, cy, cw, ch, 16);
      const grad = c.createLinearGradient(cx, cy, cx, cy + ch);
      grad.addColorStop(0, '#5a2408');
      grad.addColorStop(1, '#2b0f02');
      c.fillStyle = grad;
      c.fill();
      c.strokeStyle = PAL.gold;
      c.lineWidth = 2.5;
      c.stroke();

      c.textAlign = 'center';
      c.fillStyle = PAL.goldBright;
      c.font = '800 26px system-ui, sans-serif';
      const headline = winner === 1 ? '👑 P1 象牙金获胜！' : winner === 2 ? '👑 P2 绯红漆获胜！' : '🤝 势均力敌 · 和棋';
      c.fillText(headline, W * 0.5, cy + 54);

      c.fillStyle = PAL.cream;
      c.font = '600 14px system-ui, sans-serif';
      c.fillText(winReason, W * 0.5, cy + 88);
      c.fillStyle = 'rgba(253, 230, 138, 0.85)';
      c.fillText(`总战绩  P1 ${series.p1} : ${series.p2} P2`, W * 0.5, cy + 118);

      // Rematch button
      const r = btns.rematch;
      r.x = W * 0.5 - 88;
      r.y = cy + 146;
      r.w = 176;
      r.h = 46;
      roundRect(r.x, r.y, r.w, r.h, 11);
      const bg = c.createLinearGradient(r.x, r.y, r.x, r.y + r.h);
      bg.addColorStop(0, '#fbbf24');
      bg.addColorStop(1, '#d97706');
      c.fillStyle = bg;
      c.fill();
      c.fillStyle = '#2b0f02';
      c.font = '800 16px system-ui, sans-serif';
      c.fillText('再来一局 (点击/回车)', W * 0.5, r.y + r.h * 0.5 + 1);
      c.restore();
    }

    function update(dt) {
      clock += dt;
      if (shakeT > 0) {
        shakeT = Math.max(0, shakeT - dt);
        if (shakeT === 0) shakeMag = 0;
      }
      if (moveAnim) {
        moveAnim.t += dt;
        if (moveAnim.t >= moveAnim.dur) finishMoveAnim();
      }
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life += dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 260 * dt;
        if (p.life >= p.maxLife) particles.splice(i, 1);
      }
      for (let i = rings.length - 1; i >= 0; i--) {
        rings[i].life += dt;
        if (rings[i].life >= rings[i].maxLife) rings.splice(i, 1);
      }
      for (let i = callouts.length - 1; i >= 0; i--) {
        callouts[i].life += dt;
        if (callouts[i].life >= callouts[i].maxLife) callouts.splice(i, 1);
      }
    }

    function render() {
      c.save();
      if (shakeT > 0) {
        const s = shakeMag * (shakeT / 0.25);
        c.translate((Math.random() * 2 - 1) * s, (Math.random() * 2 - 1) * s);
      }
      drawBackground();
      drawTopBanner();
      drawSideTrays();
      drawBoard();
      drawButtons();
      drawVfx();
      drawGameOverOverlay();
      c.restore();
    }

    ctx.onResize(() => {
      const sz = view.resize();
      W = sz.w;
      H = sz.h;
      updateLayout();
    });

    updateLayout();
    initGame();
    ctx.raf((dt) => {
      update(dt);
      render();
    });

    return {
      destroy() {},
      restart() {
        initGame();
      },
    };
  },
};
