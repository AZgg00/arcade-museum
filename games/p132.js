// p132 - 变形棋盘·滑块五子 (Shifting Board Pentago)
// Visual Style: Minimalist Nordic Walnut & Brushed Brass Quadrants (warm timber grain, brass bevels, obsidian & ivory marbles)

export default {
  id: 'p132',
  mount(container, ctx) {
    const { clamp, lerp, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;

    const PAL = {
      studioBg: '#1b1511',
      studioCenter: '#2d221b',
      walnutDark: '#4a301f',
      walnutMid: '#68442c',
      walnutLight: '#82573a',
      socketDark: '#2c1b10',
      brass: '#d4a853',
      brassBright: '#f6d88a',
      brassDark: '#8c6928',
      p1Marble: '#1e2026',
      p1Rim: '#64748b',
      p1Glow: '#38bdf8',
      p2Marble: '#f7f2e8',
      p2Rim: '#cbb89d',
      p2Glow: '#fbbf24',
      cream: '#f5ead6',
      muted: 'rgba(245, 234, 214, 0.55)',
      winGold: '#facc15',
    };

    const FONT = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, sans-serif';
    const MONO = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace';

    const DEFAULT_TARGET = 2;
    function getTargetScore() {
      const cfg = ctx.getCustomScoreConfig?.();
      return cfg && cfg.targetScore > 0 ? cfg.targetScore : DEFAULT_TARGET;
    }

    const layout = {
      boardX: 0, boardY: 0, boardS: 380,
      quadS: 184, gap: 12, cellS: 56,
      footerH: 28,
      cranks: [], // 8 clickable/selectable rotation handles { q, dir, x, y, r }
    };
    let rematchRect = { x: 0, y: 0, w: 0, h: 0 };

    function computeLayout() {
      const topPad = 76;
      const botPad = layout.footerH + 44;
      const availH = Math.max(220, H - topPad - botPad);
      const availW = Math.max(220, W - 260);
      const boardS = Math.floor(clamp(Math.min(availH, availW), 220, 440));
      const gap = Math.max(8, Math.round(boardS * 0.032));
      const quadS = Math.floor((boardS - gap) * 0.5);
      layout.boardS = quadS * 2 + gap;
      layout.gap = gap;
      layout.quadS = quadS;
      layout.cellS = (quadS - 18) / 3;
      layout.boardX = Math.floor((W - layout.boardS) * 0.5);
      layout.boardY = Math.floor(topPad + (availH - layout.boardS) * 0.5);

      // Compute 8 brass crank buttons arranged outside the 4 quadrants
      // Index layout: 2 rows x 4 cols for effortless WASD/IJKL navigation:
      // Row 0: [Q0 CCW, Q0 CW, Q1 CCW, Q1 CW]
      // Row 1: [Q2 CCW, Q2 CW, Q3 CCW, Q3 CW]
      const q0x = layout.boardX;
      const q0y = layout.boardY;
      const q1x = layout.boardX + quadS + gap;
      const q2y = layout.boardY + quadS + gap;
      const rBtn = Math.max(18, Math.round(quadS * 0.115));

      layout.cranks = [
        { q: 0, dir: -1, x: q0x - rBtn - 12, y: q0y + quadS * 0.34, r: rBtn, label: '↺' },
        { q: 0, dir: 1,  x: q0x - rBtn - 12, y: q0y + quadS * 0.72, r: rBtn, label: '↻' },
        { q: 1, dir: -1, x: q1x + quadS + rBtn + 12, y: q0y + quadS * 0.34, r: rBtn, label: '↺' },
        { q: 1, dir: 1,  x: q1x + quadS + rBtn + 12, y: q0y + quadS * 0.72, r: rBtn, label: '↻' },
        { q: 2, dir: -1, x: q0x - rBtn - 12, y: q2y + quadS * 0.28, r: rBtn, label: '↺' },
        { q: 2, dir: 1,  x: q0x - rBtn - 12, y: q2y + quadS * 0.66, r: rBtn, label: '↻' },
        { q: 3, dir: -1, x: q1x + quadS + rBtn + 12, y: q2y + quadS * 0.28, r: rBtn, label: '↺' },
        { q: 3, dir: 1,  x: q1x + quadS + rBtn + 12, y: q2y + quadS * 0.66, r: rBtn, label: '↻' },
      ];
    }

    function quadOrigin(q) {
      return {
        x: layout.boardX + (q % 2 === 1 ? layout.quadS + layout.gap : 0),
        y: layout.boardY + (q >= 2 ? layout.quadS + layout.gap : 0),
      };
    }

    function cellScreenPos(r, col) {
      const q = (r >= 3 ? 2 : 0) + (col >= 3 ? 1 : 0);
      const o = quadOrigin(q);
      const lr = r % 3;
      const lc = col % 3;
      return {
        x: o.x + 9 + (lc + 0.5) * layout.cellS,
        y: o.y + 9 + (lr + 0.5) * layout.cellS,
      };
    }

    // ---- Audio ----
    function playWoodTick(freq = 540) {
      ctx.audio.playTone(freq, 0.04, 'triangle', 0.16, freq * 0.78);
    }

    function playMarbleDrop(owner) {
      const base = owner === 1 ? 310 : 420;
      ctx.audio.playTone(base, 0.075, 'sine', 0.3, base * 0.6);
      ctx.audio.playNoise(0.03, 0.18, 1200, 4200);
      ctx.setTimeout(() => ctx.audio.playTone(base * 1.45, 0.04, 'triangle', 0.14), 38);
    }

    function playBrassRotate() {
      ctx.audio.playTone(190, 0.14, 'triangle', 0.26, 260);
      ctx.audio.playNoise(0.11, 0.15, 650, 2600);
      ctx.setTimeout(() => {
        ctx.audio.playTone(460, 0.07, 'sine', 0.22, 340);
        ctx.audio.playNoise(0.04, 0.2, 1400, 4800);
      }, 280);
    }

    function playVictoryChime() {
      [440, 554.37, 659.25, 880].forEach((f, i) => {
        ctx.setTimeout(() => ctx.audio.playTone(f, 0.28, 'triangle', 0.26), i * 95);
      });
    }

    // ---- State ----
    let state = null;
    let particles = [];

    function spawnDust(x, y, color, count = 14) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 35 + Math.random() * 115;
        particles.push({
          x, y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          r: 2 + Math.random() * 2.5,
          color,
          life: 0.3 + Math.random() * 0.3,
          maxLife: 0.6,
        });
      }
    }

    function updateHud() {
      if (!state) return;
      const stepTxt = state.subPhase === 'place'
        ? `P${state.turn}落子`
        : state.subPhase === 'rotate'
          ? `P${state.turn}旋转任一3×3象限`
          : '棋盘旋转中...';
      ctx.setHudInfo(`P1 ${state.scores[1]} : ${state.scores[2]} P2 · 滑块五子 第${state.round}局 · ${stepTxt} (先得${getTargetScore()}分)`);
    }

    function initRound(starter) {
      state.grid = Array.from({ length: 6 }, () => new Array(6).fill(0));
      state.turn = starter;
      state.subPhase = 'place'; // 'place' | 'rotate' | 'animating'
      state.rotAnim = null; // { q, dir, t, dur }
      state.lastPlaced = null;
      state.winLines = [];
      state.phase = 'play';
      state.roundBanner = `第 ${state.round} 局 · P${starter} (${starter === 1 ? '黑曜石' : '象牙白'}) 先手`;
      state.roundBannerTimer = 1.3;
      state.roundEndTimer = 0;
      state.cursors = { 1: { r: 2, c: 2 }, 2: { r: 3, c: 3 } };
      state.crankIdx = { 1: 0, 2: 3 };
      state.turnsPlayed = 0;
      updateHud();
    }

    function resetMatch() {
      particles = [];
      state = {
        time: 0,
        phase: 'play', // 'play' | 'roundover' | 'matchover'
        round: 1,
        scores: { 1: 0, 2: 0 },
        winner: 0,
        grid: Array.from({ length: 6 }, () => new Array(6).fill(0)),
        turn: 1,
        subPhase: 'place',
        rotAnim: null,
        lastPlaced: null,
        winLines: [],
        cursors: { 1: { r: 2, c: 2 }, 2: { r: 3, c: 3 } },
        cursorVis: { 1: { x: 0, y: 0, init: false }, 2: { x: 0, y: 0, init: false } },
        crankIdx: { 1: 0, 2: 3 },
        roundBanner: '',
        roundBannerTimer: 0,
        roundEndTimer: 0,
        shake: 0,
        turnsPlayed: 0,
        totalRotations: 0,
      };
      initRound(1);
      ctx.reportState('playing');
      ctx.reportScore(0);
      ctx.audio.sfx('bell', 'wood');
    }

    function findFiveInRow() {
      const dirs = [[0, 1], [1, 0], [1, 1], [1, -1]];
      const winners = new Set();
      const lines = [];
      for (let r = 0; r < 6; r++) {
        for (let col = 0; col < 6; col++) {
          const p = state.grid[r][col];
          if (p === 0) continue;
          for (const [dr, dc] of dirs) {
            const endR = r + dr * 4;
            const endC = col + dc * 4;
            if (endR < 0 || endR >= 6 || endC < 0 || endC >= 6) continue;
            let ok = true;
            const pts = [];
            for (let k = 0; k < 5; k++) {
              const nr = r + dr * k;
              const nc = col + dc * k;
              if (state.grid[nr][nc] !== p) { ok = false; break; }
              pts.push([nr, nc]);
            }
            if (ok) {
              winners.add(p);
              lines.push({ owner: p, pts });
            }
          }
        }
      }
      return { winners, lines };
    }

    function isBoardFull() {
      for (let r = 0; r < 6; r++) {
        for (let col = 0; col < 6; col++) {
          if (state.grid[r][col] === 0) return false;
        }
      }
      return true;
    }

    function checkAndHandleWin() {
      const { winners, lines } = findFiveInRow();
      if (winners.size === 0) {
        if (isBoardFull()) {
          state.phase = 'roundover';
          state.roundEndTimer = 2.0;
          state.roundBanner = '棋盘已满 · 平局重赛!';
          state.roundBannerTimer = 1.9;
          ctx.audio.sfx('rim', 'wood');
          return true;
        }
        return false;
      }

      state.winLines = lines;
      if (winners.size === 2) {
        state.phase = 'roundover';
        state.roundEndTimer = 2.2;
        state.roundBanner = '双方同时五连 · 平局!';
        state.roundBannerTimer = 2.1;
        ctx.audio.sfx('rim', 'wood');
        return true;
      }

      const w = winners.has(1) ? 1 : 2;
      state.scores[w] += 1;
      state.shake = 7;
      playVictoryChime();
      ctx.reportScore(Math.max(state.scores[1], state.scores[2]));
      updateHud();

      if (state.scores[w] >= getTargetScore()) {
        state.phase = 'matchover';
        state.winner = w;
        ctx.reportState('won');
      } else {
        state.phase = 'roundover';
        state.roundEndTimer = 2.2;
        state.roundBanner = `P${w} (${w === 1 ? '黑曜石' : '象牙白'}) 五子连珠胜!`;
        state.roundBannerTimer = 2.1;
      }
      return true;
    }

    function applyQuadrantRotation(q, dir) {
      const r0 = q >= 2 ? 3 : 0;
      const c0 = q % 2 === 1 ? 3 : 0;
      const copy = [
        [state.grid[r0][c0], state.grid[r0][c0 + 1], state.grid[r0][c0 + 2]],
        [state.grid[r0 + 1][c0], state.grid[r0 + 1][c0 + 1], state.grid[r0 + 1][c0 + 2]],
        [state.grid[r0 + 2][c0], state.grid[r0 + 2][c0 + 1], state.grid[r0 + 2][c0 + 2]],
      ];
      for (let dr = 0; dr < 3; dr++) {
        for (let dc = 0; dc < 3; dc++) {
          state.grid[r0 + dr][c0 + dc] = dir === 1
            ? copy[2 - dc][dr]
            : copy[dc][2 - dr];
        }
      }
    }

    function placeMarble(playerId, r, col) {
      if (!state || state.phase !== 'play' || state.subPhase !== 'place' || playerId !== state.turn) return;
      if (state.grid[r][col] !== 0) {
        ctx.audio.playTone(185, 0.055, 'sawtooth', 0.14, 150);
        return;
      }

      state.grid[r][col] = playerId;
      state.lastPlaced = { r, c: col };
      state.turnsPlayed += 1;
      playMarbleDrop(playerId);

      const pos = cellScreenPos(r, col);
      spawnDust(pos.x, pos.y, playerId === 1 ? PAL.p1Glow : PAL.p2Glow, 14);

      if (checkAndHandleWin()) return;

      // Move to rotate sub-phase; pre-highlight the quadrant containing the placed marble!
      const q = (r >= 3 ? 2 : 0) + (col >= 3 ? 1 : 0);
      state.crankIdx[playerId] = q * 2 + 1; // CW crank of that quadrant
      state.subPhase = 'rotate';
      updateHud();
    }

    function startRotate(playerId, q, dir) {
      if (!state || state.phase !== 'play' || state.subPhase !== 'rotate' || playerId !== state.turn) return;
      state.subPhase = 'animating';
      state.rotAnim = { q, dir, t: 0, dur: 0.36 };
      state.totalRotations += 1;
      playBrassRotate();
      const o = quadOrigin(q);
      spawnDust(o.x + layout.quadS * 0.5, o.y + layout.quadS * 0.5, PAL.brassBright, 16);
      updateHud();
    }

    function moveInput(playerId, dr, dc) {
      if (!state || state.phase !== 'play' || playerId !== state.turn) return;
      if (state.subPhase === 'place') {
        const cur = state.cursors[playerId];
        cur.r = (cur.r + dr + 6) % 6;
        cur.c = (cur.c + dc + 6) % 6;
        playWoodTick(playerId === 1 ? 560 : 480);
      } else if (state.subPhase === 'rotate') {
        // Navigate 8 cranks arranged cleanly:
        // q=0 (top-left): idx 0(CCW), 1(CW); q=1 (top-right): idx 2(CCW), 3(CW)
        // q=2 (bot-left): idx 4(CCW), 5(CW); q=3 (bot-right): idx 6(CCW), 7(CW)
        const idx = state.crankIdx[playerId];
        let q = Math.floor(idx / 2);
        let side = idx % 2; // 0 = CCW (top btn), 1 = CW (bot btn)
        if (dc !== 0) {
          // Switch left/right quadrant column
          q = (q & 2) | ((q & 1) ^ 1);
        }
        if (dr !== 0) {
          // Step vertically through top-quad CCW -> top-quad CW -> bot-quad CCW -> bot-quad CW
          const colBit = q & 1;
          const vPos = ((q >= 2 ? 2 : 0) + side + dr + 4) % 4;
          q = (vPos >= 2 ? 2 : 0) | colBit;
          side = vPos % 2;
        }
        state.crankIdx[playerId] = q * 2 + side;
        playWoodTick(680);
      }
    }

    function actionInput(playerId) {
      if (!state || state.phase !== 'play' || playerId !== state.turn) return;
      if (state.subPhase === 'place') {
        const cur = state.cursors[playerId];
        placeMarble(playerId, cur.r, cur.c);
      } else if (state.subPhase === 'rotate') {
        const cr = layout.cranks[state.crankIdx[playerId]];
        if (cr) startRotate(playerId, cr.q, cr.dir);
      }
    }

    // ---- Update ----
    function update(dt) {
      if (!state) return;
      state.time += dt;
      if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 20);
      if (state.roundBannerTimer > 0) state.roundBannerTimer = Math.max(0, state.roundBannerTimer - dt);

      // Cursor smoothing
      for (const pid of [1, 2]) {
        const pt = cellScreenPos(state.cursors[pid].r, state.cursors[pid].c);
        const cv = state.cursorVis[pid];
        if (!cv.init) {
          cv.x = pt.x; cv.y = pt.y; cv.init = true;
        } else {
          const k = Math.min(1, dt * 24);
          cv.x = lerp(cv.x, pt.x, k);
          cv.y = lerp(cv.y, pt.y, k);
        }
      }

      if (state.subPhase === 'animating' && state.rotAnim) {
        state.rotAnim.t += dt / state.rotAnim.dur;
        if (state.rotAnim.t >= 1) {
          const { q, dir } = state.rotAnim;
          state.rotAnim = null;
          applyQuadrantRotation(q, dir);
          state.lastPlaced = null;
          if (!checkAndHandleWin()) {
            state.turn = 3 - state.turn;
            state.subPhase = 'place';
            updateHud();
          }
        }
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.92;
        p.vy *= 0.92;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }

      if (state.phase === 'roundover') {
        state.roundEndTimer -= dt;
        if (state.roundEndTimer <= 0) {
          state.round += 1;
          initRound(state.round % 2 === 1 ? 1 : 2);
        }
      }
    }

    // ---- Rendering (Nordic Walnut & Brass) ----
    function easeOutBack(t) {
      const c1 = 1.4;
      const c3 = c1 + 1;
      return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
    }

    function drawMarble(x, y, r, owner, highlight = false) {
      c.save();
      c.shadowColor = 'rgba(0, 0, 0, 0.52)';
      c.shadowBlur = 8;
      c.shadowOffsetY = 3;

      const grad = c.createRadialGradient(x - r * 0.32, y - r * 0.34, r * 0.1, x, y, r);
      if (owner === 1) {
        grad.addColorStop(0, '#5a6270');
        grad.addColorStop(0.45, PAL.p1Marble);
        grad.addColorStop(1, '#090a0d');
      } else {
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(0.65, PAL.p2Marble);
        grad.addColorStop(1, '#b8a58d');
      }

      c.fillStyle = grad;
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.fill();
      c.shadowColor = 'transparent';

      // Rim highlight
      c.strokeStyle = highlight ? PAL.winGold : (owner === 1 ? PAL.p1Rim : PAL.p2Rim);
      c.lineWidth = highlight ? 2.6 : 1.1;
      c.stroke();

      // Glossy specular dot
      c.fillStyle = owner === 1 ? 'rgba(255,255,255,0.38)' : 'rgba(255,255,255,0.85)';
      c.beginPath();
      c.ellipse(x - r * 0.3, y - r * 0.34, r * 0.25, r * 0.14, -0.5, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }

    function drawQuadrant(q, angleRad) {
      const o = quadOrigin(q);
      const qs = layout.quadS;
      const cx = o.x + qs * 0.5;
      const cy = o.y + qs * 0.5;
      const r0 = q >= 2 ? 3 : 0;
      const c0 = q % 2 === 1 ? 3 : 0;
      const isSelectedRotQuad = state.phase === 'play' && state.subPhase === 'rotate'
        && layout.cranks[state.crankIdx[state.turn]]?.q === q;

      c.save();
      c.translate(cx, cy);
      if (angleRad !== 0) c.rotate(angleRad);

      // Walnut block drop shadow & wood grain gradient
      c.shadowColor = 'rgba(0, 0, 0, 0.55)';
      c.shadowBlur = angleRad !== 0 ? 22 : 12;
      c.shadowOffsetY = angleRad !== 0 ? 6 : 4;

      const wg = c.createLinearGradient(-qs * 0.5, -qs * 0.5, qs * 0.5, qs * 0.5);
      wg.addColorStop(0, PAL.walnutLight);
      wg.addColorStop(0.5, PAL.walnutMid);
      wg.addColorStop(1, PAL.walnutDark);
      c.fillStyle = wg;
      c.beginPath();
      c.roundRect(-qs * 0.5, -qs * 0.5, qs, qs, 12);
      c.fill();
      c.shadowColor = 'transparent';

      // Subtle horizontal walnut grain fibers
      c.save();
      c.clip();
      c.strokeStyle = 'rgba(34, 19, 10, 0.18)';
      c.lineWidth = 1.2;
      for (let g = -qs * 0.45; g < qs * 0.48; g += 9) {
        c.beginPath();
        c.moveTo(-qs * 0.5, g);
        c.bezierCurveTo(-qs * 0.16, g + 2, qs * 0.16, g - 2, qs * 0.5, g);
        c.stroke();
      }
      c.restore();

      // Brushed brass perimeter trim
      c.strokeStyle = isSelectedRotQuad ? PAL.brassBright : PAL.brass;
      c.lineWidth = isSelectedRotQuad ? 3.2 : 2;
      c.beginPath();
      c.roundRect(-qs * 0.5 + 1, -qs * 0.5 + 1, qs - 2, qs - 2, 11);
      c.stroke();

      // Corner brass rivets
      const rv = qs * 0.5 - 8;
      c.fillStyle = PAL.brassBright;
      for (const [rx, ry] of [[-rv, -rv], [rv, -rv], [-rv, rv], [rv, rv]]) {
        c.beginPath(); c.arc(rx, ry, 2, 0, Math.PI * 2); c.fill();
      }

      // 3x3 recessed marble sockets & marbles
      const cellS = layout.cellS;
      const marbleR = cellS * 0.37;
      for (let lr = 0; lr < 3; lr++) {
        for (let lc = 0; lc < 3; lc++) {
          const sx = -qs * 0.5 + 9 + (lc + 0.5) * cellS;
          const sy = -qs * 0.5 + 9 + (lr + 0.5) * cellS;

          // Recessed socket bowl
          const sg = c.createRadialGradient(sx + 2, sy + 2, marbleR * 0.2, sx, sy, marbleR * 1.04);
          sg.addColorStop(0, '#3e2718');
          sg.addColorStop(1, PAL.socketDark);
          c.fillStyle = sg;
          c.beginPath();
          c.arc(sx, sy, marbleR * 1.04, 0, Math.PI * 2);
          c.fill();

          c.strokeStyle = 'rgba(212, 168, 83, 0.25)';
          c.lineWidth = 1;
          c.stroke();

          const piece = state.grid[r0 + lr][c0 + lc];
          if (piece !== 0) {
            const isRecent = state.lastPlaced && state.lastPlaced.r === r0 + lr && state.lastPlaced.c === c0 + lc;
            drawMarble(sx, sy, marbleR * 0.94, piece, isRecent);
          }
        }
      }

      c.restore();
    }

    function drawCrankButtons() {
      const rotatingPhase = state.phase === 'play' && state.subPhase === 'rotate';
      const activeIdx = state.crankIdx[state.turn];

      for (let i = 0; i < layout.cranks.length; i++) {
        const cr = layout.cranks[i];
        const isSelected = rotatingPhase && i === activeIdx;
        c.save();
        c.globalAlpha = rotatingPhase ? 1 : 0.32;

        if (isSelected) {
          c.shadowColor = PAL.brassBright;
          c.shadowBlur = 14;
        }

        c.fillStyle = isSelected ? PAL.brassBright : '#362519';
        c.strokeStyle = isSelected ? PAL.cream : PAL.brass;
        c.lineWidth = isSelected ? 2.6 : 1.5;
        c.beginPath();
        c.arc(cr.x, cr.y, cr.r + (isSelected ? Math.sin(state.time * 8) * 1.5 : 0), 0, Math.PI * 2);
        c.fill();
        c.stroke();
        c.shadowBlur = 0;

        c.fillStyle = isSelected ? PAL.studioBg : PAL.brassBright;
        c.font = `900 ${Math.round(cr.r * 1.05)}px ${FONT}`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(cr.label, cr.x, cr.y + 1);
        c.restore();
      }
    }

    function render() {
      c.save();
      if (state.shake > 0.1) {
        c.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
      }

      // Studio tabletop backdrop
      const bg = c.createRadialGradient(W * 0.5, H * 0.5, 40, W * 0.5, H * 0.5, Math.max(W, H) * 0.72);
      bg.addColorStop(0, PAL.studioCenter);
      bg.addColorStop(1, PAL.studioBg);
      c.fillStyle = bg;
      c.fillRect(0, 0, W, H);

      // Subtle architectural brass rings in background
      c.strokeStyle = 'rgba(212, 168, 83, 0.08)';
      c.lineWidth = 1.2;
      c.beginPath();
      c.arc(W * 0.5, layout.boardY + layout.boardS * 0.5, layout.boardS * 0.62, 0, Math.PI * 2);
      c.stroke();

      // Top HUD (leaving top-right clean)
      c.textBaseline = 'middle';
      c.textAlign = 'left';
      c.fillStyle = PAL.cream;
      c.font = `900 20px ${FONT}`;
      c.fillText('变形棋盘·滑块五子', 20, 26);
      c.fillStyle = PAL.muted;
      c.font = `600 12px ${MONO}`;
      c.fillText(`SHIFTING PENTAGO · 6×6 旋转五子`, 20, 48);

      const midX = W * 0.5;
      // P1 Badge
      const p1Turn = state.turn === 1 && state.phase === 'play';
      c.fillStyle = p1Turn ? 'rgba(56, 189, 248, 0.16)' : 'rgba(27, 21, 17, 0.7)';
      c.strokeStyle = p1Turn ? PAL.p1Glow : 'rgba(212, 168, 83, 0.35)';
      c.lineWidth = p1Turn ? 2.4 : 1.2;
      c.beginPath(); c.roundRect(midX - 186, 12, 140, 44, 10); c.fill(); c.stroke();
      drawMarble(midX - 165, 34, 11, 1, false);
      c.fillStyle = PAL.cream;
      c.font = `800 14px ${FONT}`;
      c.textAlign = 'left';
      c.fillText('P1 黑曜', midX - 146, 34);
      c.textAlign = 'right';
      c.font = `900 24px ${MONO}`;
      c.fillText(String(state.scores[1]), midX - 58, 34);

      c.textAlign = 'center';
      c.fillStyle = PAL.brassBright;
      c.font = `800 13px ${FONT}`;
      c.fillText(`先得 ${getTargetScore()} 分`, midX, 34);

      // P2 Badge
      const p2Turn = state.turn === 2 && state.phase === 'play';
      c.fillStyle = p2Turn ? 'rgba(251, 191, 36, 0.16)' : 'rgba(27, 21, 17, 0.7)';
      c.strokeStyle = p2Turn ? PAL.p2Glow : 'rgba(212, 168, 83, 0.35)';
      c.lineWidth = p2Turn ? 2.4 : 1.2;
      c.beginPath(); c.roundRect(midX + 46, 12, 140, 44, 10); c.fill(); c.stroke();
      drawMarble(midX + 165, 34, 11, 2, false);
      c.fillStyle = PAL.cream;
      c.font = `800 14px ${FONT}`;
      c.textAlign = 'right';
      c.fillText('P2 象牙', midX + 146, 34);
      c.textAlign = 'left';
      c.font = `900 24px ${MONO}`;
      c.fillText(String(state.scores[2]), midX + 58, 34);

      // Phase instruction above board
      const phaseMsg = state.phase !== 'play'
        ? state.roundBanner
        : state.subPhase === 'place'
          ? `步骤 1/2 · P${state.turn} 请落子 (WASD/IJKL选格 · F/O落子)`
          : state.subPhase === 'rotate'
            ? `步骤 2/2 · P${state.turn} 必须旋转任一 3×3 象限 90°! (方向选旋钮 · F/O旋转)`
            : '象限旋转中...';
      c.textAlign = 'center';
      c.fillStyle = state.subPhase === 'rotate' ? PAL.brassBright : PAL.cream;
      c.font = `800 13px ${FONT}`;
      c.fillText(phaseMsg, W * 0.5, layout.boardY - 18);

      // Recessed brass tray under the 4 quadrants
      c.fillStyle = '#120d0a';
      c.strokeStyle = PAL.brassDark;
      c.lineWidth = 2.5;
      c.beginPath();
      c.roundRect(layout.boardX - 10, layout.boardY - 10, layout.boardS + 20, layout.boardS + 20, 16);
      c.fill();
      c.stroke();

      // Draw static quadrants first, rotating quadrant on top!
      const rotQ = state.rotAnim ? state.rotAnim.q : -1;
      for (let q = 0; q < 4; q++) {
        if (q === rotQ) continue;
        drawQuadrant(q, 0);
      }
      if (rotQ >= 0 && state.rotAnim) {
        const ang = state.rotAnim.dir * easeOutBack(clamp(state.rotAnim.t, 0, 1)) * (Math.PI * 0.5);
        drawQuadrant(rotQ, ang);
      }

      drawCrankButtons();

      // Draw Placement Cursor
      if (state.phase === 'play' && state.subPhase === 'place') {
        const pid = state.turn;
        const cv = state.cursorVis[pid];
        const sx = ctx.smoothNet ? ctx.smoothNet(`p${pid}cx`, cv.x, 20, 240) : cv.x;
        const sy = ctx.smoothNet ? ctx.smoothNet(`p${pid}cy`, cv.y, 20, 240) : cv.y;
        const rad = layout.cellS * 0.43 + Math.sin(state.time * 7) * 2;

        c.save();
        c.strokeStyle = pid === 1 ? PAL.p1Glow : PAL.p2Glow;
        c.lineWidth = 3;
        c.shadowColor = c.strokeStyle;
        c.shadowBlur = 10;
        c.beginPath();
        c.arc(sx, sy, rad, 0, Math.PI * 2);
        c.stroke();
        c.restore();
      }

      // Draw 5-in-a-row win highlights
      for (const wl of state.winLines) {
        const a = cellScreenPos(wl.pts[0][0], wl.pts[0][1]);
        const b = cellScreenPos(wl.pts[4][0], wl.pts[4][1]);
        c.save();
        c.strokeStyle = PAL.winGold;
        c.lineWidth = 7;
        c.lineCap = 'round';
        c.shadowColor = PAL.winGold;
        c.shadowBlur = 16;
        c.beginPath();
        c.moveTo(a.x, a.y);
        c.lineTo(b.x, b.y);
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

      // Round banner
      if (state.roundBannerTimer > 0 && state.phase !== 'matchover') {
        c.save();
        c.globalAlpha = clamp(state.roundBannerTimer * 1.4, 0, 1);
        c.fillStyle = 'rgba(27, 21, 17, 0.92)';
        c.strokeStyle = PAL.brassBright;
        c.lineWidth = 2;
        c.beginPath();
        c.roundRect(W * 0.5 - 210, H * 0.5 - 28, 420, 56, 12);
        c.fill();
        c.stroke();
        c.fillStyle = PAL.cream;
        c.font = `900 19px ${FONT}`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(state.roundBanner, W * 0.5, H * 0.5);
        c.restore();
      }

      // Footer
      c.fillStyle = 'rgba(18, 13, 10, 0.92)';
      c.fillRect(0, H - layout.footerH, W, layout.footerH);
      c.strokeStyle = 'rgba(212, 168, 83, 0.25)';
      c.lineWidth = 1;
      c.beginPath(); c.moveTo(0, H - layout.footerH + 0.5); c.lineTo(W, H - layout.footerH + 0.5); c.stroke();
      c.fillStyle = PAL.muted;
      c.font = `700 12px ${FONT}`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('P1(黑): WASD + F/空格 ｜ P2(白): IJKL/方向键 + O/回车 ｜ 每手落子后必须旋转一个3×3棋盘，先连5子获胜!', W * 0.5, H - layout.footerH * 0.5);

      // Match-over modal
      if (state.phase === 'matchover') {
        c.save();
        c.fillStyle = 'rgba(15, 11, 8, 0.78)';
        c.fillRect(0, 0, W, H);
        const cw = Math.min(420, W - 36);
        const ch = 260;
        const cx = (W - cw) * 0.5;
        const cy = (H - ch) * 0.5;
        const winCol = state.winner === 1 ? PAL.p1Glow : PAL.p2Glow;

        c.fillStyle = PAL.studioCenter;
        c.strokeStyle = PAL.brassBright;
        c.lineWidth = 3;
        c.beginPath(); c.roundRect(cx, cy, cw, ch, 16); c.fill(); c.stroke();

        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillStyle = PAL.brassBright;
        c.font = `800 13px ${MONO}`;
        c.fillText('NORDIC PENTAGO MASTER', W * 0.5, cy + 34);

        c.fillStyle = winCol;
        c.font = `900 25px ${FONT}`;
        c.fillText(`P${state.winner} (${state.winner === 1 ? '黑曜石' : '象牙白'}) 赢得滑块五子!`, W * 0.5, cy + 76);

        c.fillStyle = PAL.cream;
        c.font = `900 38px ${MONO}`;
        c.fillText(`${state.scores[1]}  :  ${state.scores[2]}`, W * 0.5, cy + 124);

        c.fillStyle = PAL.muted;
        c.font = `600 12px ${FONT}`;
        c.fillText(`共激战 ${state.round} 局 · 象限总旋转 ${state.totalRotations} 次`, W * 0.5, cy + 162);

        const bw = 210;
        const bh = 44;
        const bx = W * 0.5 - bw * 0.5;
        const by = cy + ch - 60;
        rematchRect = { x: bx, y: by, w: bw, h: bh };
        c.fillStyle = PAL.brass;
        c.beginPath(); c.roundRect(bx, by, bw, bh, 10); c.fill();
        c.fillStyle = PAL.studioBg;
        c.font = `900 15px ${FONT}`;
        c.fillText('再来一局 (空格 / 回车)', W * 0.5, by + bh * 0.5);
        c.restore();
      }

      c.restore();
    }

    // ---- Inputs ----
    const PREVENT = new Set(['Space', 'Enter', 'NumpadEnter', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
    ctx.onKey((e) => {
      if (PREVENT.has(e.code)) e.preventDefault();
      if (e.repeat || !state) return;

      if (state.phase === 'matchover') {
        if (e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter') resetMatch();
        return;
      }

      // P1
      if (e.code === 'KeyW') moveInput(1, -1, 0);
      else if (e.code === 'KeyS') moveInput(1, 1, 0);
      else if (e.code === 'KeyA') moveInput(1, 0, -1);
      else if (e.code === 'KeyD') moveInput(1, 0, 1);
      else if (e.code === 'KeyF' || e.code === 'Space') actionInput(1);
      else if (e.code === 'KeyQ' && state.subPhase === 'rotate' && state.turn === 1) {
        const q = Math.floor(state.crankIdx[1] / 2);
        startRotate(1, q, -1);
      } else if (e.code === 'KeyE' && state.subPhase === 'rotate' && state.turn === 1) {
        const q = Math.floor(state.crankIdx[1] / 2);
        startRotate(1, q, 1);
      }

      // P2
      else if (e.code === 'ArrowUp' || e.code === 'KeyI') moveInput(2, -1, 0);
      else if (e.code === 'ArrowDown' || e.code === 'KeyK') moveInput(2, 1, 0);
      else if (e.code === 'ArrowLeft' || e.code === 'KeyJ') moveInput(2, 0, -1);
      else if (e.code === 'ArrowRight' || e.code === 'KeyL') moveInput(2, 0, 1);
      else if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'KeyO') actionInput(2);
      else if (e.code === 'KeyU' && state.subPhase === 'rotate' && state.turn === 2) {
        const q = Math.floor(state.crankIdx[2] / 2);
        startRotate(2, q, -1);
      } else if (e.code === 'KeyP' && state.subPhase === 'rotate' && state.turn === 2) {
        const q = Math.floor(state.crankIdx[2] / 2);
        startRotate(2, q, 1);
      }
    }, 'keydown');

    const onPointerDown = (e) => {
      if (!state) return;
      const rect = view.canvas.getBoundingClientRect();
      const px = (e.clientX - rect.left) * (W / Math.max(1, rect.width));
      const py = (e.clientY - rect.top) * (H / Math.max(1, rect.height));

      if (state.phase === 'matchover') {
        const r = rematchRect;
        if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) resetMatch();
        return;
      }

      if (state.phase !== 'play') return;
      // Strict online side isolation
      if (e.__arcadeSide && ((e.__arcadeSide === 'P1' && state.turn !== 1) || (e.__arcadeSide === 'P2' && state.turn !== 2))) {
        return;
      }

      if (state.subPhase === 'place') {
        for (let r = 0; r < 6; r++) {
          for (let col = 0; col < 6; col++) {
            const pos = cellScreenPos(r, col);
            if (Math.hypot(px - pos.x, py - pos.y) <= layout.cellS * 0.48) {
              state.cursors[state.turn] = { r, c: col };
              placeMarble(state.turn, r, col);
              return;
            }
          }
        }
      } else if (state.subPhase === 'rotate') {
        for (let i = 0; i < layout.cranks.length; i++) {
          const cr = layout.cranks[i];
          if (Math.hypot(px - cr.x, py - cr.y) <= cr.r + 6) {
            state.crankIdx[state.turn] = i;
            startRotate(state.turn, cr.q, cr.dir);
            return;
          }
        }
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
