// p059 - 双人方格点格圈地 (2P Dots and Boxes)
// Visual Style: 活页方格笔记本彩笔 (纸艺与印刷)
// Palette: ['#fcfbf7', '#2563eb', '#dc2626']

export default {
  id: 'p059',
  mount(container, ctx) {
    const { clamp, lerp, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;

    const PAL = {
      paper: '#fcfbf7',
      grid: 'rgba(37, 99, 235, 0.11)',
      marginRed: 'rgba(220, 38, 38, 0.28)',
      ink: '#1e293b',
      inkSoft: '#64748b',
      p1: '#2563eb',
      p1Light: 'rgba(37, 99, 235, 0.16)',
      p1Bright: '#60a5fa',
      p2: '#dc2626',
      p2Light: 'rgba(220, 38, 38, 0.16)',
      p2Bright: '#f87171',
      highlight: 'rgba(250, 204, 21, 0.42)',
      sticky: '#fef3c7',
      stickyEdge: '#f59e0b',
    };

    const series = { p1: 0, p2: 0, draws: 0 };
    let gridN = 5; // 5x5 or 6x6 boxes
    let hEdges = []; // [N+1][N] -> 0 | 1 | 2
    let vEdges = []; // [N][N+1] -> 0 | 1 | 2
    let boxes = [];  // [N][N]   -> 0 | 1 | 2
    let turn = 1;    // 1 = P1 Blue, 2 = P2 Red
    let scores = { 1: 0, 2: 0 };
    let chainCount = 0;
    let bestChain = { 1: 0, 2: 0 };
    let phase = 'playing'; // 'playing' | 'gameover'
    let winner = 0;
    let lastEdge = null;
    let history = [];

    // Visual animations & juice
    let edgeAnims = []; // { type, r, c, player, t }
    let boxAnims = [];  // { r, c, player, t }
    let particles = [];
    let callouts = [];
    let shakeTime = 0;
    let shakeMag = 0;
    let elapsed = 0;

    // Input state
    let hoverEdge = null;
    let kbActive = false;
    let kbCursor = { type: 'h', r: 0, c: 0 };
    let dragDot = null;
    let pointerPos = { x: -999, y: -999 };

    // Layout & clickable UI rects
    let layout = { bx: 0, by: 0, cell: 56, size: 280, topH: 76, botH: 42 };
    const btns = {
      size5: { x: 0, y: 0, w: 0, h: 0 },
      size6: { x: 0, y: 0, w: 0, h: 0 },
      undo: { x: 0, y: 0, w: 0, h: 0 },
      reset: { x: 0, y: 0, w: 0, h: 0 },
      rematch: { x: 0, y: 0, w: 0, h: 0 },
    };
    let hoverBtn = null;

    function initGame(newN = gridN) {
      gridN = newN;
      hEdges = Array.from({ length: gridN + 1 }, () => Array(gridN).fill(0));
      vEdges = Array.from({ length: gridN }, () => Array(gridN + 1).fill(0));
      boxes = Array.from({ length: gridN }, () => Array(gridN).fill(0));
      turn = 1;
      scores = { 1: 0, 2: 0 };
      chainCount = 0;
      bestChain = { 1: 0, 2: 0 };
      phase = 'playing';
      winner = 0;
      lastEdge = null;
      history = [];
      edgeAnims = [];
      boxAnims = [];
      particles = [];
      callouts = [];
      hoverEdge = null;
      dragDot = null;
      kbCursor = { type: 'h', r: Math.floor(gridN / 2), c: Math.floor(gridN / 2) };
      computeLayout();
      syncHud();
      ctx.reportState('playing');
    }

    function syncHud() {
      const pName = turn === 1 ? 'P1蓝笔' : 'P2红笔';
      if (phase === 'gameover') {
        const res = winner === 0 ? '平局!' : (winner === 1 ? 'P1蓝笔胜!' : 'P2红笔胜!');
        ctx.setHudInfo(`${res} ${scores[1]}:${scores[2]} (${gridN}×${gridN})`);
      } else {
        const chainTxt = chainCount > 0 ? ` · 连斩×${chainCount}` : '';
        ctx.setHudInfo(`${pName}回合${chainTxt} ｜ 蓝 ${scores[1]} : 红 ${scores[2]}`);
      }
    }

    function computeLayout() {
      const topH = 96;
      const botH = 36;
      const marginL = W > 560 ? 52 : 18;
      const availW = W - marginL - 20;
      const availH = H - topH - botH - 22;
      const boardSpan = Math.max(180, Math.min(availW, availH, 500));
      const cell = boardSpan / gridN;
      const bx = marginL + (availW - boardSpan) * 0.5;
      const by = topH + (availH - boardSpan) * 0.5 + 2;
      layout = { bx, by, cell, size: boardSpan, topH, botH, marginL };

      const btnH = 26;
      const y = 64;
      const gap = 8;
      const totalBtnW = 54 + 54 + 50 + 50 + gap * 3;
      let sx = W * 0.5 - totalBtnW * 0.5;
      btns.size5 = { x: sx, y, w: 54, h: btnH }; sx += 54 + gap;
      btns.size6 = { x: sx, y, w: 54, h: btnH }; sx += 54 + gap;
      btns.undo = { x: sx, y, w: 50, h: btnH }; sx += 50 + gap;
      btns.reset = { x: sx, y, w: 50, h: btnH };
      const cy = H * 0.5 - 110;
      btns.rematch = { x: W * 0.5 - 88, y: cy + 164, w: 176, h: 40 };
    }

    function edgeEndpoints(e) {
      const { bx, by, cell } = layout;
      if (e.type === 'h') {
        return {
          x1: bx + e.c * cell, y1: by + e.r * cell,
          x2: bx + (e.c + 1) * cell, y2: by + e.r * cell,
        };
      }
      return {
        x1: bx + e.c * cell, y1: by + e.r * cell,
        x2: bx + e.c * cell, y2: by + (e.r + 1) * cell,
      };
    }

    function isEdgeClaimed(e) {
      if (!e) return true;
      return e.type === 'h' ? hEdges[e.r][e.c] !== 0 : vEdges[e.r][e.c] !== 0;
    }

    function spawnParticles(x, y, color, count = 14, spread = 140) {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 40 + Math.random() * spread;
        particles.push({
          x, y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 35,
          size: 2.5 + Math.random() * 4,
          color,
          life: 0,
          maxLife: 0.38 + Math.random() * 0.36,
          rot: Math.random() * Math.PI,
          vrot: (Math.random() - 0.5) * 9,
          shape: Math.random() < 0.45 ? 'rect' : 'dot',
        });
      }
    }

    function addCallout(x, y, text, color) {
      callouts.push({ x, y, text, color, t: 0, dur: 1.05 });
    }

    function triggerShake(mag, dur = 0.18) {
      shakeMag = Math.max(shakeMag, mag);
      shakeTime = Math.max(shakeTime, dur);
    }

    function playMove(e) {
      if (phase !== 'playing' || !e || isEdgeClaimed(e)) return false;

      // Save undo snapshot
      history.push({
        hEdges: hEdges.map((row) => row.slice()),
        vEdges: vEdges.map((row) => row.slice()),
        boxes: boxes.map((row) => row.slice()),
        turn,
        scores: { ...scores },
        chainCount,
        bestChain: { ...bestChain },
        lastEdge,
      });

      const p = turn;
      if (e.type === 'h') hEdges[e.r][e.c] = p;
      else vEdges[e.r][e.c] = p;

      lastEdge = { type: e.type, r: e.r, c: e.c, player: p };
      edgeAnims.push({ type: e.type, r: e.r, c: e.c, player: p, t: 0 });

      const ep = edgeEndpoints(e);
      const mx = (ep.x1 + ep.x2) * 0.5;
      const my = (ep.y1 + ep.y2) * 0.5;
      const col = p === 1 ? PAL.p1 : PAL.p2;

      ctx.audio.sfx('click', 'paper');
      ctx.audio.playTone(p === 1 ? 520 : 440, 0.055, 'triangle', 0.2, p === 1 ? 620 : 380);
      spawnParticles(mx, my, col, 7, 85);

      // Check adjacent boxes for closure
      const candidates = [];
      if (e.type === 'h') {
        if (e.r > 0) candidates.push({ r: e.r - 1, c: e.c });
        if (e.r < gridN) candidates.push({ r: e.r, c: e.c });
      } else {
        if (e.c > 0) candidates.push({ r: e.r, c: e.c - 1 });
        if (e.c < gridN) candidates.push({ r: e.r, c: e.c });
      }

      let closed = 0;
      for (const b of candidates) {
        if (
          boxes[b.r][b.c] === 0 &&
          hEdges[b.r][b.c] &&
          hEdges[b.r + 1][b.c] &&
          vEdges[b.r][b.c] &&
          vEdges[b.r][b.c + 1]
        ) {
          boxes[b.r][b.c] = p;
          scores[p]++;
          closed++;
          boxAnims.push({ r: b.r, c: b.c, player: p, t: 0 });
          const cx = layout.bx + (b.c + 0.5) * layout.cell;
          const cy = layout.by + (b.r + 0.5) * layout.cell;
          spawnParticles(cx, cy, col, 18, 165);
        }
      }

      if (closed > 0) {
        chainCount += closed;
        if (chainCount > bestChain[p]) bestChain[p] = chainCount;
        const notes = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66];
        const pitch = notes[Math.min(notes.length - 1, chainCount - 1)];
        ctx.audio.playTone(pitch, 0.14, 'triangle', 0.32, pitch * 1.12);
        if (closed === 2) {
          ctx.setTimeout(() => ctx.audio.playTone(pitch * 1.25, 0.18, 'sine', 0.28), 65);
          triggerShake(7, 0.22);
          addCallout(mx, my - 12, `双封! +2 (连×${chainCount})`, col);
        } else {
          triggerShake(chainCount >= 3 ? 5 : 3, 0.14);
          addCallout(mx, my - 12, chainCount >= 2 ? `连封 ×${chainCount}!` : '封口 +1 再下!', col);
        }
      } else {
        chainCount = 0;
        turn = 3 - turn;
      }

      // Check victory
      if (scores[1] + scores[2] === gridN * gridN) {
        phase = 'gameover';
        if (scores[1] > scores[2]) {
          winner = 1;
          series.p1++;
        } else if (scores[2] > scores[1]) {
          winner = 2;
          series.p2++;
        } else {
          winner = 0;
          series.draws++;
        }
        ctx.audio.sfx('win', 'paper');
        const winCol = winner === 1 ? PAL.p1 : (winner === 2 ? PAL.p2 : PAL.stickyEdge);
        for (let k = 0; k < 4; k++) {
          spawnParticles(W * (0.25 + k * 0.17), H * 0.42, k % 2 ? winCol : '#f59e0b', 18, 220);
        }
        ctx.reportScore(Math.max(scores[1], scores[2]));
        ctx.reportState('won');
      }

      syncHud();
      return true;
    }

    function undoMove() {
      if (phase !== 'playing' || history.length === 0) return;
      const snap = history.pop();
      hEdges = snap.hEdges;
      vEdges = snap.vEdges;
      boxes = snap.boxes;
      turn = snap.turn;
      scores = snap.scores;
      chainCount = snap.chainCount;
      bestChain = snap.bestChain;
      lastEdge = snap.lastEdge;
      phase = 'playing';
      winner = 0;
      edgeAnims = [];
      boxAnims = [];
      ctx.audio.sfx('click', 'wood');
      syncHud();
    }

    // Pointer hit-testing
    function hitRect(px, py, r) {
      return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
    }

    function findNearestDot(px, py) {
      const { bx, by, cell } = layout;
      const cIdx = Math.round((px - bx) / cell);
      const rIdx = Math.round((py - by) / cell);
      if (cIdx < 0 || cIdx > gridN || rIdx < 0 || rIdx > gridN) return null;
      const dx = px - (bx + cIdx * cell);
      const dy = py - (by + rIdx * cell);
      if (Math.hypot(dx, dy) <= cell * 0.34) return { r: rIdx, c: cIdx };
      return null;
    }

    function findNearestEdge(px, py) {
      const { bx, by, cell } = layout;
      const thresh = cell * 0.42;
      let best = null;
      let bestDist = thresh;

      // Horizontal edges
      for (let r = 0; r <= gridN; r++) {
        const y = by + r * cell;
        if (Math.abs(py - y) > bestDist) continue;
        for (let col = 0; col < gridN; col++) {
          if (hEdges[r][col]) continue;
          const x1 = bx + col * cell;
          const x2 = x1 + cell;
          const cx = clamp(px, x1 + cell * 0.12, x2 - cell * 0.12);
          const d = Math.hypot(px - cx, py - y);
          if (d < bestDist) {
            bestDist = d;
            best = { type: 'h', r, c: col };
          }
        }
      }
      // Vertical edges
      for (let r = 0; r < gridN; r++) {
        const y1 = by + r * cell;
        const y2 = y1 + cell;
        for (let col = 0; col <= gridN; col++) {
          if (vEdges[r][col]) continue;
          const x = bx + col * cell;
          if (Math.abs(px - x) > bestDist) continue;
          const cy = clamp(py, y1 + cell * 0.12, y2 - cell * 0.12);
          const d = Math.hypot(px - x, py - cy);
          if (d < bestDist) {
            bestDist = d;
            best = { type: 'v', r, c: col };
          }
        }
      }
      return best;
    }

    function getCanvasPoint(ev) {
      const rect = view.canvas.getBoundingClientRect();
      return {
        x: ((ev.clientX - rect.left) / rect.width) * W,
        y: ((ev.clientY - rect.top) / rect.height) * H,
      };
    }

    function handlePointerDown(ev) {
      ev.preventDefault();
      ctx.audio.ensure();
      kbActive = false;
      const pt = getCanvasPoint(ev);
      pointerPos = pt;

      if (hitRect(pt.x, pt.y, btns.size5)) {
        ctx.audio.sfx('click', 'paper');
        initGame(5);
        return;
      }
      if (hitRect(pt.x, pt.y, btns.size6)) {
        ctx.audio.sfx('click', 'paper');
        initGame(6);
        return;
      }
      if (hitRect(pt.x, pt.y, btns.undo)) {
        undoMove();
        return;
      }
      if (hitRect(pt.x, pt.y, btns.reset)) {
        ctx.audio.sfx('click', 'paper');
        initGame(gridN);
        return;
      }

      if (phase === 'gameover') {
        if (hitRect(pt.x, pt.y, btns.rematch)) {
          ctx.audio.sfx('click', 'paper');
          initGame(gridN);
        }
        return;
      }
      if (ev.__arcadeSide && ((ev.__arcadeSide === 'P1' && turn !== 1) || (ev.__arcadeSide === 'P2' && turn !== 2))) {
        return;
      }

      const dot = findNearestDot(pt.x, pt.y);
      const edge = findNearestEdge(pt.x, pt.y);
      if (edge && (!dot || Math.hypot(pt.x - (layout.bx + dot.c * layout.cell), pt.y - (layout.by + dot.r * layout.cell)) > layout.cell * 0.22)) {
        playMove(edge);
        hoverEdge = findNearestEdge(pt.x, pt.y);
      } else if (dot) {
        dragDot = dot;
      } else if (edge) {
        playMove(edge);
      }
    }

    function handlePointerMove(ev) {
      const pt = getCanvasPoint(ev);
      pointerPos = pt;
      hoverBtn = null;
      for (const k of Object.keys(btns)) {
        if (k === 'rematch' && phase !== 'gameover') continue;
        if (hitRect(pt.x, pt.y, btns[k])) {
          hoverBtn = k;
          break;
        }
      }
      if (phase === 'playing') {
        if (dragDot) {
          const target = findNearestDot(pt.x, pt.y);
          if (target && Math.abs(target.r - dragDot.r) + Math.abs(target.c - dragDot.c) === 1) {
            const e = target.r === dragDot.r
              ? { type: 'h', r: dragDot.r, c: Math.min(dragDot.c, target.c) }
              : { type: 'v', r: Math.min(dragDot.r, target.r), c: dragDot.c };
            if (playMove(e)) dragDot = null;
          }
        }
        hoverEdge = findNearestEdge(pt.x, pt.y);
      } else {
        hoverEdge = null;
      }
    }

    function handlePointerUp() {
      if (dragDot) {
        const edge = findNearestEdge(pointerPos.x, pointerPos.y);
        if (edge) playMove(edge);
        dragDot = null;
      }
    }

    view.canvas.style.touchAction = 'none';
    view.canvas.addEventListener('pointerdown', handlePointerDown);
    view.canvas.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    ctx.addCleanup(() => {
      view.canvas.removeEventListener('pointerdown', handlePointerDown);
      view.canvas.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    });

    // Keyboard support: P1 WASD + Space/F, P2 IJKL (mapped to Arrows) + O/Enter
    function moveKbCursor(dx, dy) {
      kbActive = true;
      const cur = edgeEndpoints(kbCursor);
      const cx = (cur.x1 + cur.x2) * 0.5;
      const cy = (cur.y1 + cur.y2) * 0.5;
      let best = null;
      let bestScore = Infinity;

      const scan = (type, rows, cols) => {
        for (let r = 0; r < rows; r++) {
          for (let col = 0; col < cols; col++) {
            if (type === kbCursor.type && r === kbCursor.r && col === kbCursor.c) continue;
            const e = { type, r, c: col };
            const ep = edgeEndpoints(e);
            const ex = (ep.x1 + ep.x2) * 0.5;
            const ey = (ep.y1 + ep.y2) * 0.5;
            const vx = ex - cx;
            const vy = ey - cy;
            const forward = vx * dx + vy * dy;
            if (forward <= 4) continue;
            const ortho = Math.abs(vx * dy - vy * dx);
            const score = forward + ortho * 1.9 + (isEdgeClaimed(e) ? 35 : 0);
            if (score < bestScore) {
              bestScore = score;
              best = e;
            }
          }
        }
      };
      scan('h', gridN + 1, gridN);
      scan('v', gridN, gridN + 1);
      if (best) {
        kbCursor = best;
        ctx.audio.playTone(340, 0.03, 'sine', 0.08);
      }
    }

    function snapKbToUnclaimed() {
      if (!isEdgeClaimed(kbCursor)) return;
      for (let r = 0; r <= gridN; r++) {
        for (let col = 0; col < gridN; col++) {
          if (!hEdges[r][col]) { kbCursor = { type: 'h', r, c: col }; return; }
        }
      }
      for (let r = 0; r < gridN; r++) {
        for (let col = 0; col <= gridN; col++) {
          if (!vEdges[r][col]) { kbCursor = { type: 'v', r, c: col }; return; }
        }
      }
    }

    ctx.onKey((e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if (phase === 'gameover') {
        if (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyR') {
          ctx.audio.sfx('click', 'paper');
          initGame(gridN);
        }
        return;
      }
      if (e.code === 'KeyR') { initGame(gridN); return; }
      if (e.code === 'KeyZ' || e.code === 'Backspace') { undoMove(); return; }

      // Active player keyboard controls (both work smoothly, locked to active turn)
      if (turn === 1) {
        if (e.code === 'KeyW') moveKbCursor(0, -1);
        else if (e.code === 'KeyS') moveKbCursor(0, 1);
        else if (e.code === 'KeyA') moveKbCursor(-1, 0);
        else if (e.code === 'KeyD') moveKbCursor(1, 0);
        else if (e.code === 'Space' || e.code === 'KeyF') {
          kbActive = true;
          if (!playMove(kbCursor)) snapKbToUnclaimed();
          else snapKbToUnclaimed();
        }
      } else {
        if (e.code === 'ArrowUp') moveKbCursor(0, -1);
        else if (e.code === 'ArrowDown') moveKbCursor(0, 1);
        else if (e.code === 'ArrowLeft') moveKbCursor(-1, 0);
        else if (e.code === 'ArrowRight') moveKbCursor(1, 0);
        else if (e.code === 'Enter') {
          kbActive = true;
          if (!playMove(kbCursor)) snapKbToUnclaimed();
          else snapKbToUnclaimed();
        }
      }
    }, 'keydown');

    ctx.onResize(() => {
      const s = view.resize();
      W = s.w;
      H = s.h;
      computeLayout();
    });

    // Drawing helpers
    function drawRoundRect(x, y, w, h, r) {
      c.beginPath();
      c.roundRect(x, y, w, h, r);
    }

    function drawHandStroke(x1, y1, x2, y2, color, width, progress = 1, seed = 1) {
      const ex = lerp(x1, x2, progress);
      const ey = lerp(y1, y2, progress);
      const wob = Math.sin(seed * 12.7) * 1.4;
      const mx = (x1 + ex) * 0.5 + (y1 === y2 ? 0 : wob);
      const my = (y1 + ey) * 0.5 + (x1 === x2 ? 0 : wob);

      c.save();
      c.lineCap = 'round';
      c.lineJoin = 'round';
      // Soft gel-pen bleed
      c.strokeStyle = color;
      c.globalAlpha = 0.22;
      c.lineWidth = width + 3.5;
      c.beginPath();
      c.moveTo(x1, y1);
      c.quadraticCurveTo(mx, my, ex, ey);
      c.stroke();

      // Core pen stroke
      c.globalAlpha = 0.96;
      c.lineWidth = width;
      c.beginPath();
      c.moveTo(x1, y1);
      c.quadraticCurveTo(mx, my, ex, ey);
      c.stroke();
      c.restore();
    }

    function drawBoxFill(r, col, player, scale = 1) {
      const { bx, by, cell } = layout;
      const cx = bx + (col + 0.5) * cell;
      const cy = by + (r + 0.5) * cell;
      const pad = Math.max(4, cell * 0.09);
      const sz = cell - pad * 2;
      const color = player === 1 ? PAL.p1 : PAL.p2;
      const fill = player === 1 ? PAL.p1Light : PAL.p2Light;

      c.save();
      c.translate(cx, cy);
      c.scale(scale, scale);

      // Soft colored-pencil wash
      c.fillStyle = fill;
      drawRoundRect(-sz * 0.5, -sz * 0.5, sz, sz, 6);
      c.fill();

      // Hand-drawn diagonal hatching lines
      c.save();
      drawRoundRect(-sz * 0.5, -sz * 0.5, sz, sz, 6);
      c.clip();
      c.strokeStyle = color;
      c.globalAlpha = 0.22;
      c.lineWidth = 1.6;
      const step = Math.max(7, sz * 0.19);
      c.beginPath();
      for (let d = -sz; d <= sz; d += step) {
        if (player === 1) {
          c.moveTo(d, -sz * 0.6);
          c.lineTo(d + sz * 0.85, sz * 0.6);
        } else {
          c.moveTo(d, sz * 0.6);
          c.lineTo(d + sz * 0.85, -sz * 0.6);
        }
      }
      c.stroke();
      c.restore();

      // Crisp P1 / P2 ink doodle mark
      c.fillStyle = color;
      c.font = `700 ${Math.round(clamp(cell * 0.31, 13, 24))}px "Comic Sans MS", "Chalkboard SE", system-ui, sans-serif`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(player === 1 ? 'P1' : 'P2', 0, 1);
      c.restore();
    }

    function drawNotebookBackdrop() {
      ctx.styles.drawGraphPaper(c, W, H, PAL.paper, PAL.grid);

      // Left loose-leaf binder holes & metallic rings on wider viewports
      if (W > 560) {
        c.fillStyle = 'rgba(203, 213, 225, 0.22)';
        c.fillRect(0, 0, 36, H);
        const holeSpacing = 54;
        for (let y = 34; y < H - 16; y += holeSpacing) {
          // Punched hole
          c.fillStyle = '#d6d3cd';
          c.beginPath();
          c.arc(20, y, 7, 0, Math.PI * 2);
          c.fill();
          c.strokeStyle = '#94a3b8';
          c.lineWidth = 1.2;
          c.stroke();
          // Metallic binder wire loop
          c.strokeStyle = '#64748b';
          c.lineWidth = 2.6;
          c.beginPath();
          c.moveTo(0, y - 3);
          c.quadraticCurveTo(10, y - 9, 19, y - 2);
          c.stroke();
        }
      }

      // Soft translucent masking tape strips at top corners of board area
      const { bx, by, size } = layout;
      const drawTape = (tx, ty, ang) => {
        c.save();
        c.translate(tx, ty);
        c.rotate(ang);
        c.fillStyle = 'rgba(253, 230, 138, 0.45)';
        c.fillRect(-24, -8, 48, 16);
        c.restore();
      };
      drawTape(bx - 4, by - 4, -0.55);
      drawTape(bx + size + 4, by - 4, 0.55);
    }

    function drawHeader() {
      const padX = W > 560 ? 52 : 12;
      const cardW = clamp(W * 0.27, 108, 174);
      const cardH = 48;
      const cardY = 8;

      const drawPlayerCard = (x, p, label, color) => {
        const active = phase === 'playing' && turn === p;
        c.save();
        if (active) {
          c.shadowColor = color;
          c.shadowBlur = 12;
        }
        c.fillStyle = active ? '#ffffff' : 'rgba(255,255,255,0.74)';
        drawRoundRect(x, cardY, cardW, cardH, 10);
        c.fill();
        c.shadowBlur = 0;

        c.strokeStyle = active ? color : 'rgba(100,116,139,0.28)';
        c.lineWidth = active ? 2.5 : 1.2;
        c.stroke();

        c.fillStyle = color;
        drawRoundRect(x + 6, cardY + 7, 5, cardH - 14, 3);
        c.fill();

        c.fillStyle = color;
        c.font = '700 13px system-ui, sans-serif';
        c.textAlign = 'left';
        c.textBaseline = 'top';
        c.fillText(label, x + 17, cardY + 7);

        c.fillStyle = PAL.inkSoft;
        c.font = '600 11px system-ui, sans-serif';
        c.fillText(active ? (chainCount > 0 ? `连封×${chainCount}!` : '● 回合中') : `胜 ${p === 1 ? series.p1 : series.p2}`, x + 17, cardY + 26);

        c.fillStyle = color;
        c.font = '800 26px system-ui, sans-serif';
        c.textAlign = 'right';
        c.textBaseline = 'middle';
        c.fillText(String(scores[p]), x + cardW - 10, cardY + cardH * 0.52);
        c.restore();
      };

      drawPlayerCard(padX, 1, 'P1 蓝笔', PAL.p1);
      drawPlayerCard(W - cardW - 12, 2, 'P2 红笔', PAL.p2);

      // Center title between cards
      c.fillStyle = PAL.ink;
      c.font = `800 ${W < 420 ? 13 : 16}px system-ui, sans-serif`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('点格圈地', W * 0.5, cardY + 18);
      c.fillStyle = PAL.inkSoft;
      c.font = '600 11px system-ui, sans-serif';
      c.fillText(`余 ${gridN * gridN - scores[1] - scores[2]} 格`, W * 0.5, cardY + 37);

      const drawTabBtn = (key, label, active) => {
        const r = btns[key];
        const hov = hoverBtn === key;
        const disabled = key === 'undo' && (phase !== 'playing' || history.length === 0);
        c.save();
        c.globalAlpha = disabled ? 0.45 : 1;
        c.fillStyle = active ? '#1e293b' : (hov ? '#e2e8f0' : '#f1f5f9');
        drawRoundRect(r.x, r.y, r.w, r.h, 7);
        c.fill();
        c.strokeStyle = active ? '#1e293b' : '#cbd5e1';
        c.lineWidth = 1.2;
        c.stroke();
        c.fillStyle = active ? '#ffffff' : PAL.ink;
        c.font = '700 12px system-ui, sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(label, r.x + r.w * 0.5, r.y + r.h * 0.5 + 0.5);
        c.restore();
      };

      drawTabBtn('size5', '5×5', gridN === 5);
      drawTabBtn('size6', '6×6', gridN === 6);
      drawTabBtn('undo', '悔棋', false);
      drawTabBtn('reset', '重开', false);
    }

    function drawBoard() {
      const { bx, by, cell, size } = layout;

      // Subtle card sheet backing behind dots
      c.save();
      c.fillStyle = 'rgba(255, 255, 255, 0.55)';
      c.strokeStyle = 'rgba(148, 163, 184, 0.25)';
      c.lineWidth = 1.2;
      drawRoundRect(bx - 16, by - 16, size + 32, size + 32, 14);
      c.fill();
      c.stroke();
      c.restore();

      // Faint dotted guide lines between dots
      c.save();
      c.strokeStyle = 'rgba(148, 163, 184, 0.28)';
      c.lineWidth = 1.5;
      c.setLineDash([4, 6]);
      c.beginPath();
      for (let r = 0; r <= gridN; r++) {
        c.moveTo(bx, by + r * cell);
        c.lineTo(bx + size, by + r * cell);
      }
      for (let col = 0; col <= gridN; col++) {
        c.moveTo(bx + col * cell, by);
        c.lineTo(bx + col * cell, by + size);
      }
      c.stroke();
      c.restore();

      // Claimed boxes
      const animBoxMap = new Map();
      for (const ba of boxAnims) animBoxMap.set(`${ba.r},${ba.c}`, ba);
      for (let r = 0; r < gridN; r++) {
        for (let col = 0; col < gridN; col++) {
          const owner = boxes[r][col];
          if (!owner) continue;
          const anim = animBoxMap.get(`${r},${col}`);
          let sc = 1;
          if (anim) {
            const p = clamp(anim.t / 0.28, 0, 1);
            sc = p < 0.7 ? lerp(0.2, 1.12, p / 0.7) : lerp(1.12, 1, (p - 0.7) / 0.3);
          }
          drawBoxFill(r, col, owner, sc);
        }
      }

      // Highlight last drawn edge with warm yellow highlighter
      if (lastEdge) {
        const ep = edgeEndpoints(lastEdge);
        c.save();
        c.strokeStyle = PAL.highlight;
        c.lineWidth = clamp(cell * 0.22, 10, 15);
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(ep.x1, ep.y1);
        c.lineTo(ep.x2, ep.y2);
        c.stroke();
        c.restore();
      }

      // Preview edge (hovered or keyboard cursor) + closure preview glow
      const preview = kbActive ? kbCursor : hoverEdge;
      if (phase === 'playing' && preview && !isEdgeClaimed(preview)) {
        const ep = edgeEndpoints(preview);
        const col = turn === 1 ? PAL.p1 : PAL.p2;
        const pulse = 0.55 + 0.28 * Math.sin(elapsed * 8);
        // Highlight any box this edge would immediately close
        const adj = preview.type === 'h'
          ? [{ r: preview.r - 1, c: preview.c }, { r: preview.r, c: preview.c }]
          : [{ r: preview.r, c: preview.c - 1 }, { r: preview.r, c: preview.c }];
        for (const b of adj) {
          if (b.r < 0 || b.r >= gridN || b.c < 0 || b.c >= gridN || boxes[b.r][b.c]) continue;
          const sides = (hEdges[b.r][b.c] ? 1 : 0) + (hEdges[b.r + 1][b.c] ? 1 : 0)
            + (vEdges[b.r][b.c] ? 1 : 0) + (vEdges[b.r][b.c + 1] ? 1 : 0);
          if (sides === 3) {
            c.save();
            c.fillStyle = turn === 1 ? PAL.p1Light : PAL.p2Light;
            c.globalAlpha = 0.75 * pulse;
            drawRoundRect(bx + b.c * cell + 5, by + b.r * cell + 5, cell - 10, cell - 10, 6);
            c.fill();
            c.restore();
          }
        }
        c.save();
        c.strokeStyle = col;
        c.globalAlpha = pulse;
        c.lineWidth = clamp(cell * 0.12, 5, 8);
        c.lineCap = 'round';
        c.setLineDash([7, 6]);
        c.beginPath();
        c.moveTo(ep.x1, ep.y1);
        c.lineTo(ep.x2, ep.y2);
        c.stroke();
        c.restore();
      }

      // Claimed edges
      const edgeAnimMap = new Map();
      for (const ea of edgeAnims) edgeAnimMap.set(`${ea.type},${ea.r},${ea.c}`, ea);
      const lw = clamp(cell * 0.11, 4.5, 7.5);

      for (let r = 0; r <= gridN; r++) {
        for (let col = 0; col < gridN; col++) {
          const p = hEdges[r][col];
          if (!p) continue;
          const ea = edgeAnimMap.get(`h,${r},${col}`);
          const prog = ea ? clamp(ea.t / 0.14, 0, 1) : 1;
          const ep = edgeEndpoints({ type: 'h', r, c: col });
          drawHandStroke(ep.x1, ep.y1, ep.x2, ep.y2, p === 1 ? PAL.p1 : PAL.p2, lw, prog, r * 11 + col);
        }
      }
      for (let r = 0; r < gridN; r++) {
        for (let col = 0; col <= gridN; col++) {
          const p = vEdges[r][col];
          if (!p) continue;
          const ea = edgeAnimMap.get(`v,${r},${col}`);
          const prog = ea ? clamp(ea.t / 0.14, 0, 1) : 1;
          const ep = edgeEndpoints({ type: 'v', r, c: col });
          drawHandStroke(ep.x1, ep.y1, ep.x2, ep.y2, p === 1 ? PAL.p1 : PAL.p2, lw, prog, r * 17 + col + 9);
        }
      }

      // Drag indicator from selected dot
      if (dragDot && phase === 'playing') {
        const dx = bx + dragDot.c * cell;
        const dy = by + dragDot.r * cell;
        c.save();
        c.strokeStyle = turn === 1 ? PAL.p1 : PAL.p2;
        c.globalAlpha = 0.45;
        c.lineWidth = 4;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(dx, dy);
        c.lineTo(pointerPos.x, pointerPos.y);
        c.stroke();
        c.restore();
      }

      // Dots
      const dotR = clamp(cell * 0.11, 4.5, 7.5);
      for (let r = 0; r <= gridN; r++) {
        for (let col = 0; col <= gridN; col++) {
          const x = bx + col * cell;
          const y = by + r * cell;
          const isDrag = dragDot && dragDot.r === r && dragDot.c === col;
          c.beginPath();
          c.arc(x, y, isDrag ? dotR + 2.5 : dotR, 0, Math.PI * 2);
          c.fillStyle = isDrag ? (turn === 1 ? PAL.p1 : PAL.p2) : PAL.ink;
          c.fill();
          c.beginPath();
          c.arc(x - dotR * 0.28, y - dotR * 0.28, dotR * 0.3, 0, Math.PI * 2);
          c.fillStyle = 'rgba(255,255,255,0.45)';
          c.fill();
        }
      }
    }

    function drawFooter() {
      c.save();
      c.fillStyle = PAL.inkSoft;
      c.font = '600 12px system-ui, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'bottom';
      c.fillText('点击或滑动连接相邻点（封口得1分并连下！）｜ P1: WASD+空格/F ｜ P2: IJKL+O/回车', W * 0.5, H - 10);
      c.restore();
    }

    function drawOverlay() {
      if (phase !== 'gameover') return;
      c.save();
      c.fillStyle = 'rgba(15, 23, 42, 0.35)';
      c.fillRect(0, 0, W, H);

      const cw = clamp(W * 0.65, 270, 360);
      const ch = 220;
      const cx = W * 0.5 - cw * 0.5;
      const cy = H * 0.5 - ch * 0.5;

      // Sticky-note victory card
      c.shadowColor = 'rgba(15, 23, 42, 0.24)';
      c.shadowBlur = 24;
      c.shadowOffsetY = 8;
      c.fillStyle = PAL.sticky;
      drawRoundRect(cx, cy, cw, ch, 14);
      c.fill();
      c.shadowBlur = 0;
      c.shadowOffsetY = 0;
      c.strokeStyle = PAL.stickyEdge;
      c.lineWidth = 2.5;
      c.stroke();

      const title = winner === 0 ? '势均力敌 · 平局！' : (winner === 1 ? 'P1 蓝笔大获全胜！' : 'P2 红笔大获全胜！');
      const titleCol = winner === 1 ? PAL.p1 : (winner === 2 ? PAL.p2 : PAL.ink);
      c.fillStyle = titleCol;
      c.font = '800 22px system-ui, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'top';
      c.fillText(title, W * 0.5, cy + 24);

      c.fillStyle = PAL.ink;
      c.font = '800 30px system-ui, sans-serif';
      c.fillText(`${scores[1]}  :  ${scores[2]}`, W * 0.5, cy + 62);

      c.fillStyle = PAL.inkSoft;
      c.font = '600 13px system-ui, sans-serif';
      c.fillText(`总战绩  蓝 ${series.p1} 胜 · 红 ${series.p2} 胜 · 平 ${series.draws}`, W * 0.5, cy + 106);
      c.fillText(`最长连封  蓝 ×${bestChain[1]}  ｜  红 ×${bestChain[2]}`, W * 0.5, cy + 128);

      // Rematch button
      const r = btns.rematch;
      r.x = W * 0.5 - 88;
      r.y = cy + ch - 56;
      r.w = 176;
      r.h = 40;
      c.fillStyle = hoverBtn === 'rematch' ? '#1d4ed8' : titleCol;
      drawRoundRect(r.x, r.y, r.w, r.h, 10);
      c.fill();
      c.fillStyle = '#ffffff';
      c.font = '700 15px system-ui, sans-serif';
      c.textBaseline = 'middle';
      c.fillText('再来一局 (空格/回车)', r.x + r.w * 0.5, r.y + r.h * 0.5);
      c.restore();
    }

    function updateAndDrawFX(dt) {
      for (let i = edgeAnims.length - 1; i >= 0; i--) {
        edgeAnims[i].t += dt;
        if (edgeAnims[i].t >= 0.2) edgeAnims.splice(i, 1);
      }
      for (let i = boxAnims.length - 1; i >= 0; i--) {
        boxAnims[i].t += dt;
        if (boxAnims[i].t >= 0.35) boxAnims.splice(i, 1);
      }
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life += dt;
        if (p.life >= p.maxLife) { particles.splice(i, 1); continue; }
        p.vy += 320 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vrot * dt;
        const alpha = 1 - p.life / p.maxLife;
        c.save();
        c.globalAlpha = alpha;
        c.translate(p.x, p.y);
        c.rotate(p.rot);
        c.fillStyle = p.color;
        if (p.shape === 'rect') c.fillRect(-p.size * 0.6, -p.size * 0.4, p.size * 1.2, p.size * 0.8);
        else { c.beginPath(); c.arc(0, 0, p.size * 0.55, 0, Math.PI * 2); c.fill(); }
        c.restore();
      }
      for (let i = callouts.length - 1; i >= 0; i--) {
        const cl = callouts[i];
        cl.t += dt;
        if (cl.t >= cl.dur) { callouts.splice(i, 1); continue; }
        const p = cl.t / cl.dur;
        c.save();
        c.globalAlpha = 1 - Math.pow(p, 1.8);
        c.font = '800 16px system-ui, sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.lineWidth = 4;
        c.strokeStyle = '#ffffff';
        c.strokeText(cl.text, cl.x, cl.y - p * 34);
        c.fillStyle = cl.color;
        c.fillText(cl.text, cl.x, cl.y - p * 34);
        c.restore();
      }
    }

    initGame(5);

    ctx.raf((dt) => {
      elapsed += dt;
      c.save();
      if (shakeTime > 0) {
        shakeTime = Math.max(0, shakeTime - dt);
        const s = shakeMag * (shakeTime / 0.22);
        c.translate((Math.random() - 0.5) * s * 2, (Math.random() - 0.5) * s * 2);
      }

      drawNotebookBackdrop();
      drawHeader();
      drawBoard();
      drawFooter();
      updateAndDrawFX(dt);
      c.restore();
      drawOverlay();
    });

    return {
      destroy() {},
      restart() { initGame(gridN); },
    };
  },
};
