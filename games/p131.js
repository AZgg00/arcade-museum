// p131 - 量子叠加井字棋 (Quantum Tic-Tac-Toe)
// Visual Style: Chalkboard Quantum Physics Diagram (slate green board, chalk ink, glowing cyan/amber wavefunctions & violet entanglement)

export default {
  id: 'p131',
  mount(container, ctx) {
    const { clamp, lerp, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;

    const PAL = {
      bgDark: '#0e1815',
      boardBg: '#162621',
      boardEdge: '#5b4028',
      boardEdgeHi: '#85603e',
      chalk: '#f3efe2',
      chalkDim: 'rgba(243, 239, 226, 0.45)',
      chalkFaint: 'rgba(243, 239, 226, 0.14)',
      p1: '#38bdf8',
      p1Soft: 'rgba(56, 189, 248, 0.24)',
      p1Hi: '#bae6fd',
      p2: '#fb923c',
      p2Soft: 'rgba(251, 146, 60, 0.24)',
      p2Hi: '#fed7aa',
      entangle: '#c084fc',
      gold: '#facc15',
      collapseGlow: '#f472b6',
      green: '#4ade80',
    };

    const FONT = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, sans-serif';
    const SERIF = 'Georgia, "Times New Roman", serif';
    const MONO = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace';

    const LINES = [
      [0, 1, 2], [3, 4, 5], [6, 7, 8],
      [0, 3, 6], [1, 4, 7], [2, 5, 8],
      [0, 4, 8], [2, 4, 6],
    ];

    const DEFAULT_TARGET = 3;
    function getTargetScore() {
      const cfg = ctx.getCustomScoreConfig?.();
      return cfg && cfg.targetScore > 0 ? cfg.targetScore : DEFAULT_TARGET;
    }

    const layout = {
      bx: 0, by: 0, bs: 360, cell: 120,
      footerH: 28,
    };
    let rematchRect = { x: 0, y: 0, w: 0, h: 0 };

    function computeLayout() {
      const topPad = 76;
      const botPad = layout.footerH + 34;
      const availH = Math.max(210, H - topPad - botPad);
      const availW = Math.max(210, W - 320);
      const bs = Math.floor(clamp(Math.min(availH, availW), 210, 480));
      layout.bs = bs;
      layout.cell = bs / 3;
      layout.bx = Math.floor((W - bs) * 0.5);
      layout.by = Math.floor(topPad + (availH - bs) * 0.5);
    }

    function cellCenter(idx) {
      const r = Math.floor(idx / 3);
      const col = idx % 3;
      return {
        x: layout.bx + (col + 0.5) * layout.cell,
        y: layout.by + (r + 0.5) * layout.cell,
      };
    }

    // ---- Audio Synthesis ----
    function playChalkTap(pitch = 620) {
      ctx.audio.playTone(pitch, 0.045, 'triangle', 0.2, pitch * 0.85);
      ctx.audio.playNoise(0.03, 0.12, 1600, 4800);
    }

    function playQuantumPair(owner) {
      const f = owner === 1 ? 523.25 : 440;
      ctx.audio.playTone(f, 0.14, 'sine', 0.24, f * 1.25);
      ctx.setTimeout(() => {
        ctx.audio.playTone(f * 1.5, 0.16, 'triangle', 0.2, f * 1.48);
      }, 60);
    }

    function playCycleAlert() {
      [587.33, 739.99, 880, 1174.66].forEach((f, i) => {
        ctx.setTimeout(() => {
          ctx.audio.playTone(f, 0.16, 'sine', 0.22);
        }, i * 55);
      });
    }

    function playCollapseCascade(count) {
      for (let i = 0; i < Math.min(count, 8); i++) {
        ctx.setTimeout(() => {
          const f = 330 + i * 95;
          ctx.audio.playTone(f, 0.15, 'triangle', 0.26, f * 1.12);
          ctx.audio.playNoise(0.04, 0.14, 900, 3800);
        }, i * 75);
      }
    }

    function playWinFanfare() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        ctx.setTimeout(() => ctx.audio.playTone(f, 0.24, 'triangle', 0.26), i * 90);
      });
    }

    // ---- State ----
    let state = null;
    let particles = [];
    let ripples = [];
    let callouts = [];

    function spawnSparks(x, y, color, count = 14) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 45 + Math.random() * 145;
        particles.push({
          x, y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          r: 1.8 + Math.random() * 2.4,
          color,
          life: 0.35 + Math.random() * 0.35,
          maxLife: 0.7,
        });
      }
    }

    function spawnRipple(x, y, color, maxR = 78) {
      ripples.push({ x, y, r: 8, maxR, color, life: 0.55, maxLife: 0.55 });
    }

    function addCallout(text, x, y, color = PAL.gold, dur = 1.4) {
      callouts.push({ text, x, y, color, life: dur, maxLife: dur });
    }

    function updateHud() {
      if (!state) return;
      const actor = getActiveController();
      const actionTxt = state.subPhase === 'collapse'
        ? `P${actor}选择坍缩落点!`
        : state.subPhase === 'pick2'
          ? `P${actor}放第2个叠加态`
          : `P${actor}放第1个叠加态`;
      ctx.setHudInfo(`P1 ${state.scores[1]} : ${state.scores[2]} P2 · 量子井字棋 第${state.round}局 · ${actionTxt} (先得${getTargetScore()}分)`);
    }

    function getActiveController() {
      if (!state) return 1;
      return state.subPhase === 'collapse' ? state.collapseChooser : state.turn;
    }

    function initRound(starter) {
      state.classical = new Array(9).fill(null);
      state.edges = [];
      state.turn = starter;
      state.moveNum = 1;
      state.subPhase = 'pick1'; // 'pick1' | 'pick2' | 'collapse'
      state.firstCell = -1;
      state.collapseEdge = null;
      state.collapseChooser = 0;
      state.collapseSelect = 0; // 0 -> edge.a, 1 -> edge.b
      state.cycleEdgeIds = new Set();
      state.winLine = null;
      state.winLinesBoth = null;
      state.roundBanner = `第 ${state.round} 局 · P${starter} 先手`;
      state.roundBannerTimer = 1.25;
      state.roundEndTimer = 0;
      state.phase = 'play';
      state.cursors[1] = 4;
      state.cursors[2] = 4;
      updateHud();
    }

    function resetMatch() {
      particles = [];
      ripples = [];
      callouts = [];
      state = {
        time: 0,
        phase: 'play', // 'play' | 'roundover' | 'matchover'
        round: 1,
        scores: { 1: 0, 2: 0 },
        winner: 0,
        classical: new Array(9).fill(null),
        edges: [],
        turn: 1,
        moveNum: 1,
        subPhase: 'pick1',
        firstCell: -1,
        collapseEdge: null,
        collapseChooser: 0,
        collapseSelect: 0,
        cycleEdgeIds: new Set(),
        cursors: { 1: 4, 2: 4 },
        cursorVis: {
          1: { x: 0, y: 0, init: false },
          2: { x: 0, y: 0, init: false },
        },
        cellFlash: new Array(9).fill(0),
        winLine: null,
        winLinesBoth: null,
        roundBanner: '',
        roundBannerTimer: 0,
        roundEndTimer: 0,
        shake: 0,
        collapseCount: 0,
        lastCollapseNote: '在两格放置叠加态；形成闭环时由对手决定坍缩！',
      };
      initRound(1);
      ctx.reportState('playing');
      ctx.reportScore(0);
      ctx.audio.sfx('bell', 'default');
    }

    // ---- Quantum Graph Cycle Detection ----
    function findPathBetween(startCell, targetCell) {
      const queue = [{ cell: startCell, edgeIds: [] }];
      const visited = new Set([startCell]);
      while (queue.length > 0) {
        const cur = queue.shift();
        for (const e of state.edges) {
          const next = e.a === cur.cell ? e.b : (e.b === cur.cell ? e.a : -1);
          if (next < 0) continue;
          const nextPath = cur.edgeIds.concat(e.id);
          if (next === targetCell) return nextPath;
          if (!visited.has(next)) {
            visited.add(next);
            queue.push({ cell: next, edgeIds: nextPath });
          }
        }
      }
      return null;
    }

    function checkClassicalWinners() {
      let bestP1 = null;
      let bestP2 = null;
      for (const line of LINES) {
        const c0 = state.classical[line[0]];
        const c1 = state.classical[line[1]];
        const c2 = state.classical[line[2]];
        if (!c0 || !c1 || !c2) continue;
        if (c0.owner === c1.owner && c1.owner === c2.owner) {
          const maxNum = Math.max(c0.moveNum, c1.moveNum, c2.moveNum);
          if (c0.owner === 1) {
            if (!bestP1 || maxNum < bestP1.maxNum) bestP1 = { line, maxNum };
          } else {
            if (!bestP2 || maxNum < bestP2.maxNum) bestP2 = { line, maxNum };
          }
        }
      }
      return { bestP1, bestP2 };
    }

    function evaluateBoardAfterCollapse() {
      const { bestP1, bestP2 } = checkClassicalWinners();
      const target = getTargetScore();

      if (bestP1 || bestP2) {
        let roundWinner = 0;
        let reason = '';
        if (bestP1 && !bestP2) {
          roundWinner = 1;
          state.winLine = bestP1.line;
          reason = `P1 (X) 量子三连胜!`;
        } else if (bestP2 && !bestP1) {
          roundWinner = 2;
          state.winLine = bestP2.line;
          reason = `P2 (O) 量子三连胜!`;
        } else {
          state.winLinesBoth = [bestP1.line, bestP2.line];
          if (bestP1.maxNum < bestP2.maxNum) {
            roundWinner = 1;
            state.winLine = bestP1.line;
            reason = `同时三连! X${bestP1.maxNum} < O${bestP2.maxNum} · P1胜!`;
          } else {
            roundWinner = 2;
            state.winLine = bestP2.line;
            reason = `同时三连! O${bestP2.maxNum} < X${bestP1.maxNum} · P2胜!`;
          }
        }

        state.scores[roundWinner] += 1;
        state.lastCollapseNote = reason;
        state.roundBanner = reason;
        state.roundBannerTimer = 2.1;
        state.shake = 7;
        playWinFanfare();
        ctx.reportScore(Math.max(state.scores[1], state.scores[2]));
        updateHud();

        if (state.scores[roundWinner] >= target) {
          state.phase = 'matchover';
          state.winner = roundWinner;
          ctx.reportState('won');
        } else {
          state.phase = 'roundover';
          state.roundEndTimer = 2.2;
        }
        return true;
      }

      const openCount = state.classical.filter((x) => x === null).length;
      if (openCount === 0) {
        state.phase = 'roundover';
        state.roundEndTimer = 1.9;
        state.roundBanner = '全盘坍缩平局 · 下一局!';
        state.roundBannerTimer = 1.8;
        state.lastCollapseNote = '九宫格全部坍缩且无三连，平局重开！';
        ctx.audio.sfx('rim', 'default');
        updateHud();
        return true;
      }

      return false;
    }

    function executeCollapse(edge, chosenCell) {
      state.edges = state.edges.filter((e) => e.id !== edge.id);
      state.classical[chosenCell] = { owner: edge.owner, moveNum: edge.id };
      state.cellFlash[chosenCell] = 1.0;

      const pt0 = cellCenter(chosenCell);
      spawnRipple(pt0.x, pt0.y, edge.owner === 1 ? PAL.p1 : PAL.p2, layout.cell * 0.78);
      spawnSparks(pt0.x, pt0.y, edge.owner === 1 ? PAL.p1Hi : PAL.p2Hi, 18);

      const queue = [chosenCell];
      let collapsedTotal = 1;
      while (queue.length > 0) {
        const cur = queue.shift();
        const incident = [];
        const keep = [];
        for (const e of state.edges) {
          if (e.a === cur || e.b === cur) incident.push(e);
          else keep.push(e);
        }
        state.edges = keep;

        for (const re of incident) {
          const other = re.a === cur ? re.b : re.a;
          if (state.classical[other] === null) {
            state.classical[other] = { owner: re.owner, moveNum: re.id };
            state.cellFlash[other] = 1.0;
            collapsedTotal += 1;
            const pt = cellCenter(other);
            spawnRipple(pt.x, pt.y, re.owner === 1 ? PAL.p1 : PAL.p2, layout.cell * 0.65);
            spawnSparks(pt.x, pt.y, re.owner === 1 ? PAL.p1 : PAL.p2, 12);
            queue.push(other);
          }
        }
      }

      state.collapseCount += 1;
      state.shake = Math.max(state.shake, 5.5);
      playCollapseCascade(collapsedTotal);
      addCallout(`波函数坍缩 ×${collapsedTotal}!`, W * 0.5, layout.by - 14, PAL.collapseGlow, 1.45);

      state.collapseEdge = null;
      state.collapseChooser = 0;
      state.cycleEdgeIds.clear();
      state.subPhase = 'pick1';
      state.firstCell = -1;
      state.lastCollapseNote = `链式坍缩落定 ${collapsedTotal} 枚经典棋子！`;

      if (!evaluateBoardAfterCollapse()) {
        state.turn = 3 - state.turn;
        state.moveNum += 1;
        updateHud();
      }
    }

    function handleSelectCell(playerId, cellIdx) {
      if (!state || state.phase !== 'play') return;
      const actor = getActiveController();
      if (playerId !== actor) return;

      if (state.subPhase === 'collapse') {
        const ce = state.collapseEdge;
        if (!ce) return;
        if (cellIdx === ce.a || cellIdx === ce.b) {
          executeCollapse(ce, cellIdx);
        } else {
          ctx.audio.playTone(210, 0.06, 'sawtooth', 0.14, 170);
          addCallout('请从高亮两格中选其一坍缩!', W * 0.5, layout.by - 14, PAL.gold, 1.0);
        }
        return;
      }

      if (state.classical[cellIdx] !== null) {
        ctx.audio.playTone(190, 0.06, 'sawtooth', 0.14, 150);
        return;
      }

      const openCells = [];
      for (let i = 0; i < 9; i++) {
        if (state.classical[i] === null) openCells.push(i);
      }

      // Single open cell left on board -> immediate classical placement
      if (openCells.length === 1) {
        state.classical[cellIdx] = { owner: state.turn, moveNum: state.moveNum };
        state.cellFlash[cellIdx] = 1.0;
        const pt = cellCenter(cellIdx);
        spawnRipple(pt.x, pt.y, state.turn === 1 ? PAL.p1 : PAL.p2, layout.cell * 0.65);
        playCollapseCascade(1);
        if (!evaluateBoardAfterCollapse()) {
          state.turn = 3 - state.turn;
          state.moveNum += 1;
          updateHud();
        }
        return;
      }

      if (state.subPhase === 'pick1') {
        state.firstCell = cellIdx;
        state.subPhase = 'pick2';
        playChalkTap(state.turn === 1 ? 660 : 540);
        const pt = cellCenter(cellIdx);
        spawnSparks(pt.x, pt.y, state.turn === 1 ? PAL.p1 : PAL.p2, 8);
        updateHud();
        return;
      }

      if (state.subPhase === 'pick2') {
        if (cellIdx === state.firstCell) {
          // Cancel first mark
          state.firstCell = -1;
          state.subPhase = 'pick1';
          playChalkTap(380);
          updateHud();
          return;
        }

        const a = state.firstCell;
        const b = cellIdx;
        const cyclePath = findPathBetween(a, b);
        const newEdge = { id: state.moveNum, owner: state.turn, a, b };
        state.edges.push(newEdge);
        state.firstCell = -1;

        const ptA = cellCenter(a);
        const ptB = cellCenter(b);
        const col = state.turn === 1 ? PAL.p1 : PAL.p2;
        spawnSparks(ptA.x, ptA.y, col, 10);
        spawnSparks(ptB.x, ptB.y, col, 10);

        if (cyclePath) {
          state.cycleEdgeIds = new Set(cyclePath.concat(newEdge.id));
          state.collapseEdge = newEdge;
          state.collapseChooser = 3 - state.turn;
          state.collapseSelect = 0;
          state.cursors[state.collapseChooser] = newEdge.a;
          state.subPhase = 'collapse';
          state.lastCollapseNote = `闭环纠缠! 请 P${state.collapseChooser} 决定 ${newEdge.owner === 1 ? 'X' : 'O'}${newEdge.id} 坍缩到哪一格!`;
          playCycleAlert();
          addCallout(`⚡ 纠缠闭环! P${state.collapseChooser} 选择坍缩!`, W * 0.5, layout.by - 16, PAL.entangle, 1.6);
          updateHud();
        } else {
          playQuantumPair(state.turn);
          state.turn = 3 - state.turn;
          state.moveNum += 1;
          state.subPhase = 'pick1';
          state.lastCollapseNote = `${newEdge.owner === 1 ? 'X' : 'O'}${newEdge.id} 处于叠加态 — 轮到 P${state.turn}`;
          updateHud();
        }
      }
    }

    function moveCursor(playerId, dr, dc) {
      if (!state || state.phase !== 'play') return;
      const actor = getActiveController();
      if (playerId !== actor) return;

      if (state.subPhase === 'collapse' && state.collapseEdge) {
        state.collapseSelect = 1 - state.collapseSelect;
        state.cursors[playerId] = state.collapseSelect === 0 ? state.collapseEdge.a : state.collapseEdge.b;
        playChalkTap(760);
        return;
      }

      const cur = state.cursors[playerId];
      const r = (Math.floor(cur / 3) + dr + 3) % 3;
      const col = ((cur % 3) + dc + 3) % 3;
      state.cursors[playerId] = r * 3 + col;
      playChalkTap(playerId === 1 ? 520 : 460);
    }

    // ---- Update ----
    function update(dt) {
      if (!state) return;
      state.time += dt;
      if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 22);
      if (state.roundBannerTimer > 0) state.roundBannerTimer = Math.max(0, state.roundBannerTimer - dt);

      for (let i = 0; i < 9; i++) {
        if (state.cellFlash[i] > 0) state.cellFlash[i] = Math.max(0, state.cellFlash[i] - dt * 2.4);
      }

      // Smooth visual cursor positions
      for (const pid of [1, 2]) {
        const pt = cellCenter(state.cursors[pid]);
        const cv = state.cursorVis[pid];
        if (!cv.init) {
          cv.x = pt.x;
          cv.y = pt.y;
          cv.init = true;
        } else {
          const k = Math.min(1, dt * 22);
          cv.x = lerp(cv.x, pt.x, k);
          cv.y = lerp(cv.y, pt.y, k);
        }
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.94;
        p.vy *= 0.94;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }

      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i];
        rp.life -= dt;
        const t = 1 - clamp(rp.life / rp.maxLife, 0, 1);
        rp.r = lerp(8, rp.maxR, 1 - (1 - t) * (1 - t));
        if (rp.life <= 0) ripples.splice(i, 1);
      }

      for (let i = callouts.length - 1; i >= 0; i--) {
        const co = callouts[i];
        co.life -= dt;
        co.y -= dt * 16;
        if (co.life <= 0) callouts.splice(i, 1);
      }

      if (state.phase === 'roundover') {
        state.roundEndTimer -= dt;
        if (state.roundEndTimer <= 0) {
          state.round += 1;
          initRound(state.round % 2 === 1 ? 1 : 2);
        }
      }
    }

    // ---- Rendering (Chalkboard Quantum Diagram) ----
    function drawChalkboardBackdrop() {
      const grad = c.createRadialGradient(W * 0.5, H * 0.5, 60, W * 0.5, H * 0.5, Math.max(W, H) * 0.72);
      grad.addColorStop(0, '#1c3029');
      grad.addColorStop(1, PAL.bgDark);
      c.fillStyle = grad;
      c.fillRect(0, 0, W, H);

      // Subtle chalkboard coordinate grid & physics equations in margins
      c.save();
      c.strokeStyle = 'rgba(243, 239, 226, 0.04)';
      c.lineWidth = 1;
      for (let x = 24; x < W; x += 40) {
        c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke();
      }
      for (let y = 24; y < H; y += 40) {
        c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke();
      }

      // Chalk equations on left & right chalkboard margins
      c.fillStyle = 'rgba(243, 239, 226, 0.14)';
      c.font = `italic 15px ${SERIF}`;
      c.textAlign = 'left';
      if (layout.bx > 150) {
        c.fillText('|ψ⟩ = α|a⟩ + β|b⟩', 22, 130);
        c.fillText('iℏ ∂ψ/∂t = Ĥψ', 22, 162);
        c.fillText('⟨X|O⟩ = 0', 22, 194);
        // Sine wave doodle
        c.strokeStyle = 'rgba(56, 189, 248, 0.18)';
        c.lineWidth = 1.6;
        c.beginPath();
        for (let i = 0; i <= 100; i++) {
          const sx = 22 + i * 1.1;
          const sy = 245 + Math.sin(i * 0.16 + state.time * 2.2) * 14 * Math.sin((i / 100) * Math.PI);
          if (i === 0) c.moveTo(sx, sy);
          else c.lineTo(sx, sy);
        }
        c.stroke();
      }

      if (W - (layout.bx + layout.bs) > 150) {
        const rx = layout.bx + layout.bs + 24;
        c.fillStyle = 'rgba(243, 239, 226, 0.14)';
        c.fillText('Δx · Δp ≥ ℏ/2', rx, 130);
        c.fillText('P(i) = |⟨i|ψ⟩|²', rx, 162);
        c.fillText('Tr(ρ²) < 1', rx, 194);
        // Entanglement loop doodle
        c.strokeStyle = 'rgba(192, 132, 252, 0.2)';
        c.lineWidth = 1.5;
        c.beginPath();
        c.ellipse(rx + 56, 245, 42, 18, Math.sin(state.time * 0.7) * 0.2, 0, Math.PI * 2);
        c.stroke();
      }
      c.restore();
    }

    function drawTopHud() {
      c.save();
      c.textBaseline = 'middle';

      // Title left (keep top-right x > W-190, y < 56 clean!)
      c.fillStyle = PAL.chalk;
      c.font = `900 20px ${FONT}`;
      c.textAlign = 'left';
      c.fillText('量子叠加井字棋', 20, 26);

      c.fillStyle = PAL.chalkDim;
      c.font = `600 12px ${MONO}`;
      c.fillText(`QUANTUM TIC-TAC-TOE · 第 ${state.round} 局`, 20, 48);

      // Center score pills
      const midX = W * 0.5;
      const p1Active = getActiveController() === 1 && state.phase === 'play';
      const p2Active = getActiveController() === 2 && state.phase === 'play';

      // P1 Badge
      c.fillStyle = p1Active ? PAL.p1Soft : 'rgba(14, 24, 21, 0.65)';
      c.strokeStyle = p1Active ? PAL.p1 : 'rgba(56, 189, 248, 0.35)';
      c.lineWidth = p1Active ? 2.5 : 1.2;
      c.beginPath();
      c.roundRect(midX - 184, 12, 140, 44, 10);
      c.fill();
      c.stroke();

      c.fillStyle = PAL.p1;
      c.font = `900 16px ${FONT}`;
      c.textAlign = 'left';
      c.fillText('P1 ψ-X', midX - 170, 34);
      c.textAlign = 'right';
      c.font = `900 24px ${MONO}`;
      c.fillStyle = PAL.chalk;
      c.fillText(String(state.scores[1]), midX - 58, 34);

      // Target pill
      c.textAlign = 'center';
      c.fillStyle = PAL.gold;
      c.font = `800 13px ${FONT}`;
      c.fillText(`先得 ${getTargetScore()} 分`, midX, 34);

      // P2 Badge
      c.fillStyle = p2Active ? PAL.p2Soft : 'rgba(14, 24, 21, 0.65)';
      c.strokeStyle = p2Active ? PAL.p2 : 'rgba(251, 146, 60, 0.35)';
      c.lineWidth = p2Active ? 2.5 : 1.2;
      c.beginPath();
      c.roundRect(midX + 44, 12, 140, 44, 10);
      c.fill();
      c.stroke();

      c.fillStyle = PAL.p2;
      c.font = `900 16px ${FONT}`;
      c.textAlign = 'right';
      c.fillText('P2 ψ-O', midX + 170, 34);
      c.textAlign = 'left';
      c.font = `900 24px ${MONO}`;
      c.fillStyle = PAL.chalk;
      c.fillText(String(state.scores[2]), midX + 58, 34);

      // Status guidance line above board
      const actor = getActiveController();
      let guide = state.lastCollapseNote;
      let guideCol = PAL.chalk;
      if (state.phase === 'play') {
        if (state.subPhase === 'collapse') {
          guide = `⚡ 形成闭环! P${actor} 请从闪烁两格中选择坍缩落点 (WASD/IJKL切换 · F/O确认)`;
          guideCol = PAL.collapseGlow;
        } else if (state.subPhase === 'pick2') {
          guide = `P${actor} 请放置第 2 个叠加态标记 (第 ${state.moveNum} 手 · 再次选同格可取消)`;
          guideCol = actor === 1 ? PAL.p1Hi : PAL.p2Hi;
        } else {
          guide = `P${actor} 回合 (第 ${state.moveNum} 手) · 请在两个空格各放 1 个叠加态`;
          guideCol = actor === 1 ? PAL.p1Hi : PAL.p2Hi;
        }
      }
      c.textAlign = 'center';
      c.fillStyle = guideCol;
      c.font = `700 13px ${FONT}`;
      c.fillText(guide, W * 0.5, layout.by - 18);

      c.restore();
    }

    function drawQuantumBoard() {
      const { bx, by, bs, cell } = layout;

      c.save();
      // Wooden chalkboard frame around 3x3 board
      c.shadowColor = 'rgba(0, 0, 0, 0.55)';
      c.shadowBlur = 24;
      c.fillStyle = PAL.boardEdge;
      c.beginPath();
      c.roundRect(bx - 12, by - 12, bs + 24, bs + 24, 14);
      c.fill();
      c.shadowBlur = 0;

      c.strokeStyle = PAL.boardEdgeHi;
      c.lineWidth = 2;
      c.stroke();

      c.fillStyle = PAL.boardBg;
      c.beginPath();
      c.roundRect(bx - 3, by - 3, bs + 6, bs + 6, 8);
      c.fill();

      // Highlight cells during collapse choice or firstCell pick
      for (let i = 0; i < 9; i++) {
        const r = Math.floor(i / 3);
        const col = i % 3;
        const cx = bx + col * cell;
        const cy = by + r * cell;

        if (state.cellFlash[i] > 0) {
          c.fillStyle = `rgba(250, 204, 21, ${state.cellFlash[i] * 0.28})`;
          c.fillRect(cx + 3, cy + 3, cell - 6, cell - 6);
        }

        if (state.subPhase === 'pick2' && state.firstCell === i) {
          c.fillStyle = state.turn === 1 ? 'rgba(56, 189, 248, 0.2)' : 'rgba(251, 146, 60, 0.2)';
          c.fillRect(cx + 3, cy + 3, cell - 6, cell - 6);
        }

        if (state.subPhase === 'collapse' && state.collapseEdge && (i === state.collapseEdge.a || i === state.collapseEdge.b)) {
          const pulse = 0.2 + 0.16 * Math.sin(state.time * 8);
          c.fillStyle = `rgba(244, 114, 182, ${pulse})`;
          c.fillRect(cx + 3, cy + 3, cell - 6, cell - 6);
          c.strokeStyle = PAL.collapseGlow;
          c.lineWidth = 2.5;
          c.setLineDash([6, 4]);
          c.strokeRect(cx + 5, cy + 5, cell - 10, cell - 10);
          c.setLineDash([]);
        }
      }

      // Chalk grid lines (slightly hand-drawn double-stroke feel)
      c.strokeStyle = 'rgba(243, 239, 226, 0.72)';
      c.lineWidth = 3;
      c.lineCap = 'round';
      for (let k = 1; k <= 2; k++) {
        c.beginPath();
        c.moveTo(bx + k * cell, by + 6);
        c.lineTo(bx + k * cell, by + bs - 6);
        c.stroke();

        c.beginPath();
        c.moveTo(bx + 6, by + k * cell);
        c.lineTo(bx + bs - 6, by + k * cell);
        c.stroke();
      }

      // Cell coordinate labels (0..8 subtle index)
      c.fillStyle = 'rgba(243, 239, 226, 0.22)';
      c.font = `600 11px ${MONO}`;
      c.textAlign = 'left';
      c.textBaseline = 'top';
      for (let i = 0; i < 9; i++) {
        const r = Math.floor(i / 3);
        const col = i % 3;
        c.fillText(`q${i + 1}`, bx + col * cell + 7, by + r * cell + 6);
      }

      // Collect spooky marks per cell so we can position them cleanly in a mini 3x3 sub-grid
      const cellMarks = Array.from({ length: 9 }, () => []);
      for (const e of state.edges) {
        cellMarks[e.a].push({ edge: e, other: e.b });
        cellMarks[e.b].push({ edge: e, other: e.a });
      }
      if (state.subPhase === 'pick2' && state.firstCell >= 0) {
        cellMarks[state.firstCell].push({
          edge: { id: state.moveNum, owner: state.turn, a: state.firstCell, b: state.firstCell },
          pending: true,
        });
      }

      const markPos = new Map();
      for (let i = 0; i < 9; i++) {
        const list = cellMarks[i];
        const r = Math.floor(i / 3);
        const col = i % 3;
        const x0 = bx + col * cell;
        const y0 = by + r * cell;
        for (let k = 0; k < list.length; k++) {
          const item = list[k];
          const sr = Math.floor(k / 3);
          const sc = k % 3;
          const mx = x0 + cell * (0.24 + sc * 0.26);
          const my = y0 + cell * (0.28 + sr * 0.26);
          markPos.set(`${item.edge.id}:${i}`, { x: mx, y: my });
        }
      }

      // Draw Entanglement Curves connecting each spooky pair!
      for (const e of state.edges) {
        const pA = markPos.get(`${e.id}:${e.a}`) || cellCenter(e.a);
        const pB = markPos.get(`${e.id}:${e.b}`) || cellCenter(e.b);
        const inCycle = state.cycleEdgeIds.has(e.id);
        const isTrigger = state.collapseEdge && state.collapseEdge.id === e.id;

        const mx = (pA.x + pB.x) * 0.5;
        const my = (pA.y + pB.y) * 0.5;
        const dx = pB.x - pA.x;
        const dy = pB.y - pA.y;
        const len = Math.hypot(dx, dy) || 1;
        const bow = ((e.id % 2 === 0 ? 1 : -1) * Math.min(34, len * 0.22));
        const cx = mx - (dy / len) * bow;
        const cy = my + (dx / len) * bow;

        c.save();
        c.strokeStyle = isTrigger
          ? PAL.collapseGlow
          : inCycle
            ? PAL.entangle
            : (e.owner === 1 ? 'rgba(56, 189, 248, 0.52)' : 'rgba(251, 146, 60, 0.52)');
        c.lineWidth = isTrigger ? 3.2 : (inCycle ? 2.5 : 1.7);
        c.setLineDash(isTrigger ? [7, 4] : [4, 4]);
        c.lineDashOffset = -state.time * (inCycle ? 26 : 12);
        c.beginPath();
        c.moveTo(pA.x, pA.y);
        c.quadraticCurveTo(cx, cy, pB.x, pB.y);
        c.stroke();
        c.restore();
      }

      // Draw Spooky Marks inside open cells
      for (let i = 0; i < 9; i++) {
        if (state.classical[i] !== null) continue;
        const list = cellMarks[i];
        for (let k = 0; k < list.length; k++) {
          const item = list[k];
          const e = item.edge;
          const pos = markPos.get(`${e.id}:${i}`);
          if (!pos) continue;
          const wobble = Math.sin(state.time * 4.5 + e.id * 1.7 + i) * 1.8;
          const col = e.owner === 1 ? PAL.p1 : PAL.p2;
          const isCycle = state.cycleEdgeIds.has(e.id);

          c.save();
          c.translate(pos.x, pos.y + wobble);
          c.fillStyle = isCycle ? 'rgba(192, 132, 252, 0.25)' : 'rgba(14, 24, 21, 0.72)';
          c.strokeStyle = isCycle ? PAL.entangle : col;
          c.lineWidth = item.pending ? 2.2 : 1.6;
          c.beginPath();
          c.arc(0, 0, Math.max(12, cell * 0.125), 0, Math.PI * 2);
          c.fill();
          c.stroke();

          c.fillStyle = col;
          c.font = `900 ${Math.round(cell * 0.14)}px ${FONT}`;
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.fillText(e.owner === 1 ? 'X' : 'O', -3, 0);

          c.fillStyle = PAL.chalk;
          c.font = `800 ${Math.round(cell * 0.085)}px ${MONO}`;
          c.fillText(String(e.id), 7, 5);
          c.restore();
        }
      }

      // Draw Classical Collapsed Marks
      for (let i = 0; i < 9; i++) {
        const cl = state.classical[i];
        if (!cl) continue;
        const pt = cellCenter(i);
        const rad = cell * 0.31;
        const col = cl.owner === 1 ? PAL.p1 : PAL.p2;

        c.save();
        c.fillStyle = cl.owner === 1 ? 'rgba(56, 189, 248, 0.12)' : 'rgba(251, 146, 60, 0.12)';
        const r = Math.floor(i / 3);
        const colIdx = i % 3;
        c.fillRect(bx + colIdx * cell + 4, by + r * cell + 4, cell - 8, cell - 8);

        c.strokeStyle = col;
        c.lineWidth = Math.max(5, cell * 0.065);
        c.lineCap = 'round';
        c.shadowColor = col;
        c.shadowBlur = 12;

        if (cl.owner === 1) {
          c.beginPath();
          c.moveTo(pt.x - rad, pt.y - rad);
          c.lineTo(pt.x + rad, pt.y + rad);
          c.moveTo(pt.x + rad, pt.y - rad);
          c.lineTo(pt.x - rad, pt.y + rad);
          c.stroke();
        } else {
          c.beginPath();
          c.arc(pt.x, pt.y, rad, 0, Math.PI * 2);
          c.stroke();
        }
        c.shadowBlur = 0;

        // Classical move subscript badge
        c.fillStyle = PAL.bgDark;
        c.strokeStyle = col;
        c.lineWidth = 1.6;
        c.beginPath();
        c.arc(pt.x + rad * 0.85, pt.y + rad * 0.85, 11, 0, Math.PI * 2);
        c.fill();
        c.stroke();
        c.fillStyle = PAL.chalk;
        c.font = `800 11px ${MONO}`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(String(cl.moveNum), pt.x + rad * 0.85, pt.y + rad * 0.85);
        c.restore();
      }

      // Draw Winning 3-in-a-Row Chalk Slash
      if (state.winLine) {
        const a = cellCenter(state.winLine[0]);
        const b = cellCenter(state.winLine[2]);
        c.save();
        c.strokeStyle = PAL.gold;
        c.lineWidth = 8;
        c.lineCap = 'round';
        c.shadowColor = PAL.gold;
        c.shadowBlur = 18;
        c.beginPath();
        c.moveTo(a.x, a.y);
        c.lineTo(b.x, b.y);
        c.stroke();
        c.restore();
      }

      // Draw Active Player Cursor
      if (state.phase === 'play') {
        const actor = getActiveController();
        const cv = state.cursorVis[actor];
        const sx = ctx.smoothNet ? ctx.smoothNet(`cur${actor}x`, cv.x, 22, 260) : cv.x;
        const sy = ctx.smoothNet ? ctx.smoothNet(`cur${actor}y`, cv.y, 22, 260) : cv.y;
        const half = cell * 0.44 + Math.sin(state.time * 7) * 2.5;
        const col = state.subPhase === 'collapse'
          ? PAL.collapseGlow
          : (actor === 1 ? PAL.p1 : PAL.p2);

        c.save();
        c.strokeStyle = col;
        c.lineWidth = 3.2;
        c.shadowColor = col;
        c.shadowBlur = 10;
        const corner = 16;
        const x0 = sx - half;
        const y0 = sy - half;
        const x1 = sx + half;
        const y1 = sy + half;

        c.beginPath();
        c.moveTo(x0, y0 + corner); c.lineTo(x0, y0); c.lineTo(x0 + corner, y0);
        c.moveTo(x1 - corner, y0); c.lineTo(x1, y0); c.lineTo(x1, y0 + corner);
        c.moveTo(x0, y1 - corner); c.lineTo(x0, y1); c.lineTo(x0 + corner, y1);
        c.moveTo(x1 - corner, y1); c.lineTo(x1, y1); c.lineTo(x1, y1 - corner);
        c.stroke();

        // Cursor player tag
        c.shadowBlur = 0;
        c.fillStyle = col;
        c.font = `900 11px ${FONT}`;
        c.textAlign = 'center';
        c.textBaseline = 'bottom';
        c.fillText(state.subPhase === 'collapse' ? `P${actor} 坍缩此处` : `P${actor}`, sx, y0 - 4);
        c.restore();
      }

      c.restore();
    }

    function drawEffectsAndOverlays() {
      // Ripples
      for (const rp of ripples) {
        const a = clamp(rp.life / rp.maxLife, 0, 1);
        c.save();
        c.globalAlpha = a * 0.85;
        c.strokeStyle = rp.color;
        c.lineWidth = 3;
        c.beginPath();
        c.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
        c.stroke();
        c.restore();
      }

      // Particles
      for (const p of particles) {
        c.save();
        c.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        c.fillStyle = p.color;
        c.beginPath();
        c.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }

      // Callouts
      for (const co of callouts) {
        c.save();
        c.globalAlpha = clamp(co.life / co.maxLife, 0, 1);
        c.fillStyle = co.color;
        c.font = `900 18px ${FONT}`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(co.text, co.x, co.y);
        c.restore();
      }

      // Round transition banner
      if (state.roundBannerTimer > 0 && state.phase !== 'matchover') {
        const a = clamp(state.roundBannerTimer * 1.4, 0, 1);
        c.save();
        c.globalAlpha = a;
        c.fillStyle = 'rgba(14, 24, 21, 0.9)';
        c.strokeStyle = PAL.gold;
        c.lineWidth = 2;
        c.beginPath();
        c.roundRect(W * 0.5 - 210, H * 0.5 - 30, 420, 60, 12);
        c.fill();
        c.stroke();
        c.fillStyle = PAL.chalk;
        c.font = `900 20px ${FONT}`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(state.roundBanner, W * 0.5, H * 0.5);
        c.restore();
      }

      // Footer controls bar
      c.save();
      c.fillStyle = 'rgba(10, 18, 15, 0.9)';
      c.fillRect(0, H - layout.footerH, W, layout.footerH);
      c.strokeStyle = 'rgba(243, 239, 226, 0.16)';
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(0, H - layout.footerH + 0.5);
      c.lineTo(W, H - layout.footerH + 0.5);
      c.stroke();
      c.fillStyle = PAL.chalkDim;
      c.font = `700 12px ${FONT}`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('P1: WASD移动 + F/空格落子 ｜ P2: IJKL/方向键移动 + O/回车落子 ｜ 每手占2格叠加，闭环时由对手坍缩！', W * 0.5, H - layout.footerH * 0.5);
      c.restore();

      // Match-over overlay
      if (state.phase === 'matchover') {
        c.save();
        c.fillStyle = 'rgba(10, 18, 15, 0.78)';
        c.fillRect(0, 0, W, H);

        const cw = Math.min(430, W - 36);
        const ch = 264;
        const cx = (W - cw) * 0.5;
        const cy = (H - ch) * 0.5;
        const winCol = state.winner === 1 ? PAL.p1 : PAL.p2;

        c.fillStyle = PAL.boardBg;
        c.strokeStyle = winCol;
        c.lineWidth = 3;
        c.beginPath();
        c.roundRect(cx, cy, cw, ch, 16);
        c.fill();
        c.stroke();

        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillStyle = PAL.gold;
        c.font = `800 13px ${MONO}`;
        c.fillText('WAVE FUNCTION COLLAPSED · QUANTUM VICTORY', W * 0.5, cy + 34);

        c.fillStyle = winCol;
        c.font = `900 26px ${FONT}`;
        c.fillText(`P${state.winner} (${state.winner === 1 ? 'ψ-X' : 'ψ-O'}) 赢得量子对决!`, W * 0.5, cy + 76);

        c.fillStyle = PAL.chalk;
        c.font = `900 38px ${MONO}`;
        c.fillText(`${state.scores[1]}  :  ${state.scores[2]}`, W * 0.5, cy + 126);

        c.fillStyle = PAL.chalkDim;
        c.font = `600 12px ${FONT}`;
        c.fillText(`共历经 ${state.round} 局 · 触发 ${state.collapseCount} 次链式坍缩`, W * 0.5, cy + 166);

        const bw = 210;
        const bh = 44;
        const bx = W * 0.5 - bw * 0.5;
        const by = cy + ch - 62;
        rematchRect = { x: bx, y: by, w: bw, h: bh };

        c.fillStyle = winCol;
        c.beginPath();
        c.roundRect(bx, by, bw, bh, 10);
        c.fill();
        c.fillStyle = PAL.bgDark;
        c.font = `900 15px ${FONT}`;
        c.fillText('再来一局 (空格 / 回车)', W * 0.5, by + bh * 0.5);
        c.restore();
      }
    }

    function render() {
      c.save();
      if (state.shake > 0.1) {
        c.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
      }
      drawChalkboardBackdrop();
      drawTopHud();
      drawQuantumBoard();
      drawEffectsAndOverlays();
      c.restore();
    }

    // ---- Input Handling ----
    const PREVENT = new Set(['Space', 'Enter', 'NumpadEnter', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
    ctx.onKey((e) => {
      if (PREVENT.has(e.code)) e.preventDefault();
      if (e.repeat || !state) return;

      if (state.phase === 'matchover') {
        if (e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter') {
          resetMatch();
        }
        return;
      }

      // P1 controls
      if (e.code === 'KeyW') moveCursor(1, -1, 0);
      else if (e.code === 'KeyS') moveCursor(1, 1, 0);
      else if (e.code === 'KeyA') moveCursor(1, 0, -1);
      else if (e.code === 'KeyD') moveCursor(1, 0, 1);
      else if (e.code === 'KeyF' || e.code === 'Space') handleSelectCell(1, state.cursors[1]);

      // P2 controls
      else if (e.code === 'ArrowUp' || e.code === 'KeyI') moveCursor(2, -1, 0);
      else if (e.code === 'ArrowDown' || e.code === 'KeyK') moveCursor(2, 1, 0);
      else if (e.code === 'ArrowLeft' || e.code === 'KeyJ') moveCursor(2, 0, -1);
      else if (e.code === 'ArrowRight' || e.code === 'KeyL') moveCursor(2, 0, 1);
      else if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'KeyO') handleSelectCell(2, state.cursors[2]);
    }, 'keydown');

    const onPointerDown = (e) => {
      if (!state) return;
      const rect = view.canvas.getBoundingClientRect();
      const px = (e.clientX - rect.left) * (W / Math.max(1, rect.width));
      const py = (e.clientY - rect.top) * (H / Math.max(1, rect.height));

      if (state.phase === 'matchover') {
        const r = rematchRect;
        if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) {
          resetMatch();
        }
        return;
      }

      if (state.phase !== 'play') return;
      const actor = getActiveController();
      // Strictly enforce online side isolation so neither player can click for the other!
      if (e.__arcadeSide && ((e.__arcadeSide === 'P1' && actor !== 1) || (e.__arcadeSide === 'P2' && actor !== 2))) {
        return;
      }

      if (px >= layout.bx && px < layout.bx + layout.bs && py >= layout.by && py < layout.by + layout.bs) {
        const col = clamp(Math.floor((px - layout.bx) / layout.cell), 0, 2);
        const row = clamp(Math.floor((py - layout.by) / layout.cell), 0, 2);
        const idx = row * 3 + col;
        state.cursors[actor] = idx;
        handleSelectCell(actor, idx);
      }
    };
    view.canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => view.canvas.removeEventListener('pointerdown', onPointerDown));

    ctx.onResize(() => {
      const sz = view.resize();
      W = sz.w;
      H = sz.h;
      computeLayout();
    });

    computeLayout();
    resetMatch();

    ctx.raf((dt) => {
      update(dt);
      render();
    });

    const cleanup = () => {};
    cleanup.destroy = cleanup;
    cleanup.restart = () => resetMatch();
    return cleanup;
  },
};
