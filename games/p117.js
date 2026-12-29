// p117 - 多米诺连锁引爆战 (Domino Chain Reaction)
// Visual Style: 绯红象牙多米诺沙龙 (Crimson & Ivory Domino Parlor)
// Palette: ['#3b0e14', '#561620', '#c9a048', '#fbf5e6', '#eab308', '#14b8a6']

export default {
  id: 'p117',
  mount(container, ctx) {
    const { clamp, lerp, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;
    const TAU = Math.PI * 2;

    const PAL = {
      wood: '#23090c',
      felt: '#48121a',
      feltCenter: '#5d1924',
      brass: '#cca249',
      brassBright: '#f0cf7b',
      ivory: '#fbf5e6',
      ivoryEdge: '#d8ccb2',
      p1: '#f5b82e',
      p1Dark: '#a87408',
      p2: '#1cd4c0',
      p2Dark: '#0b7d70',
      splitter: '#ff6b6b',
      ink: '#fdf7eb',
      inkSoft: '#d1b5ae',
    };
    const FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei",Georgia,serif';

    const DEFAULT_TARGET = 45;
    function getTargetScore() {
      const cfg = ctx.getCustomScoreConfig?.();
      if (!cfg) return DEFAULT_TARGET;
      if (cfg.targetScore > 0) return cfg.targetScore;
      if (cfg.target > 0) return cfg.target;
      return DEFAULT_TARGET;
    }

    const FW = 1280;
    const FH = 720;
    const COLS = 14;
    const ROWS = 8;
    const CELL = 68;
    const BOARD_W = COLS * CELL;
    const BOARD_H = ROWS * CELL;
    const BOARD_X = Math.round((FW - BOARD_W) / 2);
    const BOARD_Y = 98;
    const ROUND_TIME = 75;
    const STEP = 1 / 60;
    const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

    const VM = { ox: 0, oy: 0, s: 1 };
    function computeVM() {
      const s = Math.max(0.1, Math.min(W / FW, H / FH));
      VM.s = s;
      VM.ox = (W - FW * s) * 0.5;
      VM.oy = (H - FH * s) * 0.5;
    }
    const sm = (k, v, step = 18, reset = 220) => (ctx.smoothNet ? ctx.smoothNet(k, v, step, reset) : v);

    const held = new Set();
    let state = null;
    let rematchRect = { x: 0, y: 0, w: 0, h: 0 };
    let acc = 0;

    function cellCx(col) { return BOARD_X + (col + 0.5) * CELL; }
    function cellCy(row) { return BOARD_Y + (row + 0.5) * CELL; }
    function idxOf(col, row) { return row * COLS + col; }
    function inGrid(col, row) { return col >= 0 && col < COLS && row >= 0 && row < ROWS; }

    function playPlaceTile(isP1) {
      ctx.audio.playNoise(0.025, 0.14, 1600, 5200);
      ctx.audio.playTone(isP1 ? 520 : 450, 0.045, 'triangle', 0.14, isP1 ? 380 : 330);
    }
    function playDominoClack(combo, isP1) {
      // Chromatically climbing ivory parlor clack!
      const semitone = Math.min(combo, 18);
      const base = isP1 ? 392 : 349.23;
      const freq = base * Math.pow(2, semitone / 12);
      ctx.audio.playNoise(0.022, 0.18, 2200, 7200);
      ctx.audio.playTone(freq, 0.075, 'triangle', 0.18, freq * 0.88);
    }
    function playBigChainBell() {
      ctx.audio.playTone(1046.5, 0.28, 'sine', 0.2);
      ctx.setTimeout(() => ctx.audio.playTone(1568, 0.25, 'triangle', 0.14), 70);
    }
    function playWin() {
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
        ctx.setTimeout(() => ctx.audio.playTone(f, 0.22, 'triangle', 0.18), i * 85);
      });
    }

    function addDust(x, y, col, n = 8, spd = 120) {
      for (let i = 0; i < n; i++) {
        if (state.particles.length > 260) state.particles.shift();
        const a = Math.random() * TAU;
        const v = spd * (0.3 + Math.random() * 0.85);
        state.particles.push({
          x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
          life: 0.35 + Math.random() * 0.35, max: 0.7, col, r: 2.5 + Math.random() * 2.5,
        });
      }
    }

    function addCallout(text, x, y, col) {
      state.callouts.push({ text, x, y, col, life: 1.05, max: 1.05 });
      if (state.callouts.length > 14) state.callouts.shift();
    }

    function makePlayer(id) {
      const c0 = id === 1 ? 2 : COLS - 3;
      const r0 = id === 1 ? 2 : ROWS - 3;
      return {
        id,
        name: id === 1 ? 'P1 金象牙手' : 'P2 翠象牙手',
        color: id === 1 ? PAL.p1 : PAL.p2,
        x: cellCx(c0),
        y: cellCy(r0),
        vx: 0,
        vy: 0,
        col: c0,
        row: r0,
        lastCol: c0,
        lastRow: r0,
        dirX: id === 1 ? 1 : -1,
        dirY: 0,
        stock: 10,
        maxStock: 12,
        score: 0,
        triggerCd: 0,
        stats: { placed: 0, toppled: 0, stolen: 0, maxCombo: 0 },
      };
    }

    function updateHud() {
      if (!state) return;
      const p1 = state.players[0], p2 = state.players[1];
      ctx.setHudInfo(`P1 ${p1.score} : ${p2.score} P2 · 目标${getTargetScore()}分 · ${Math.ceil(state.timeLeft)}s`);
    }

    function spawnSplitterPair() {
      const cands = [];
      for (let r = 1; r < ROWS - 1; r++) {
        for (let c0 = 2; c0 < COLS - 2; c0++) {
          const tile = state.grid[idxOf(c0, r)];
          if (tile.kind === 'empty') cands.push([c0, r]);
        }
      }
      if (!cands.length) return;
      const [sc, sr] = cands[Math.floor(Math.random() * cands.length)];
      const tile = state.grid[idxOf(sc, sr)];
      tile.kind = 'splitter';
      tile.owner = 0;
      tile.state = 'standing';
      tile.dx = 1; tile.dy = 0;
      tile.fallT = 0;
      tile.clearT = 0;
      tile.pips = 6;
      addDust(cellCx(sc), cellCy(sr), PAL.brassBright, 12, 110);
    }

    function placeStandingDomino(p, col, row, dx, dy) {
      const tile = state.grid[idxOf(col, row)];
      if (!tile || tile.kind !== 'empty' || p.stock < 1) return false;
      p.stock -= 1;
      tile.kind = 'domino';
      tile.owner = p.id;
      tile.state = 'standing';
      tile.dx = dx;
      tile.dy = dy;
      tile.fallT = 0;
      tile.clearT = 0;
      tile.chainOwner = 0;
      tile.chainCombo = 0;
      tile.pips = 2 + ((col + row) % 5);
      p.stats.placed++;
      playPlaceTile(p.id === 1);
      return true;
    }

    function resetMatch() {
      held.clear();
      const grid = [];
      for (let r = 0; r < ROWS; r++) {
        for (let c0 = 0; c0 < COLS; c0++) {
          grid.push({
            col: c0, row: r, kind: 'empty', owner: 0,
            state: 'standing', // 'standing' | 'falling' | 'fallen'
            dx: 1, dy: 0, fallT: 0, clearT: 0,
            chainOwner: 0, chainCombo: 0, pips: 4,
          });
        }
      }

      state = {
        phase: 'play',
        time: 0,
        timeLeft: ROUND_TIME,
        overT: 0,
        winner: 0,
        reason: '',
        shake: 0,
        cardT: 3.6,
        splitterCd: 5.5,
        grid,
        players: [makePlayer(1), makePlayer(2)],
        particles: [],
        callouts: [],
      };

      // Place initial mirrored starter rows + 2 center Golden 4-Way Splitters!
      for (let k = 0; k < 3; k++) {
        const t1 = grid[idxOf(2 + k, 2)];
        t1.kind = 'domino'; t1.owner = 1; t1.dx = 1; t1.dy = 0; t1.pips = 3 + k;
        const t2 = grid[idxOf(COLS - 3 - k, ROWS - 3)];
        t2.kind = 'domino'; t2.owner = 2; t2.dx = -1; t2.dy = 0; t2.pips = 3 + k;
      }
      const spA = grid[idxOf(6, 3)];
      spA.kind = 'splitter'; spA.owner = 0; spA.state = 'standing'; spA.pips = 6;
      const spB = grid[idxOf(7, 4)];
      spB.kind = 'splitter'; spB.owner = 0; spB.state = 'standing'; spB.pips = 6;

      ctx.reportState('playing');
      ctx.reportScore(0);
      updateHud();
    }

    function startFall(tile, chainOwner, combo, fallDx, fallDy) {
      if (tile.state !== 'standing') return;
      const wasEnemy = tile.kind === 'domino' && tile.owner > 0 && tile.owner !== chainOwner;
      tile.state = 'falling';
      tile.fallT = 0;
      tile.chainOwner = chainOwner;
      tile.chainCombo = combo;
      // Preserve tile's own laid direction if it's a normal domino, OR use incoming impulse if splitter/stolen
      if (tile.kind === 'splitter') {
        tile.dx = fallDx;
        tile.dy = fallDy;
      }
      tile.owner = chainOwner;

      const scorer = state.players[chainOwner - 1];
      const pts = tile.kind === 'splitter' ? 3 : combo >= 10 ? 3 : combo >= 5 ? 2 : 1;
      scorer.score += pts;
      scorer.stats.toppled++;
      if (wasEnemy) scorer.stats.stolen++;
      if (combo > scorer.stats.maxCombo) scorer.stats.maxCombo = combo;

      const cx = cellCx(tile.col);
      const cy = cellCy(tile.row);
      addDust(cx, cy, tile.kind === 'splitter' ? PAL.splitter : scorer.color, tile.kind === 'splitter' ? 16 : 6, 130);
      playDominoClack(combo, chainOwner === 1);

      if (tile.kind === 'splitter') {
        addCallout('四向裂变 +3!', cx, cy - 22, PAL.splitter);
        state.shake = Math.max(state.shake, 7);
      } else if (wasEnemy && combo >= 2) {
        addCallout(`反杀连倒 ×${combo}!`, cx, cy - 24, scorer.color);
      } else if (combo === 5 || combo === 10 || combo === 15) {
        addCallout(`华丽连击 ×${combo}!`, cx, cy - 26, PAL.brassBright);
        state.shake = Math.max(state.shake, 6);
        playBigChainBell();
      }

      ctx.reportScore(Math.max(state.players[0].score, state.players[1].score));
      updateHud();
      if (scorer.score >= getTargetScore()) {
        finishMatch(scorer.id, `多米诺狂潮率先突破 ${getTargetScore()} 分!`);
      }
    }

    function triggerTopple(p) {
      if (!state || state.phase !== 'play' || p.triggerCd > 0) return;
      // Look at current tile first, then tile in facing direction, then any orthogonal neighbor
      let target = state.grid[idxOf(p.col, p.row)];
      if (!target || target.kind === 'empty' || target.state !== 'standing') {
        const fc = p.col + p.dirX;
        const fr = p.row + p.dirY;
        if (inGrid(fc, fr)) {
          const ft = state.grid[idxOf(fc, fr)];
          if (ft.kind !== 'empty' && ft.state === 'standing') target = ft;
        }
      }
      if (!target || target.kind === 'empty' || target.state !== 'standing') {
        for (const [dc, dr] of DIRS) {
          const nc = p.col + dc, nr = p.row + dr;
          if (!inGrid(nc, nr)) continue;
          const nt = state.grid[idxOf(nc, nr)];
          if (nt.kind !== 'empty' && nt.state === 'standing') { target = nt; break; }
        }
      }
      if (!target || target.kind === 'empty' || target.state !== 'standing') {
        ctx.audio.playTone(190, 0.06, 'triangle', 0.09, 140);
        return;
      }

      p.triggerCd = 0.45;
      startFall(target, p.id, 1, p.dirX || 1, p.dirY || 0);
    }

    function finishMatch(winner, reason) {
      if (state.phase === 'matchover') return;
      state.phase = 'matchover';
      state.winner = winner;
      state.reason = reason;
      state.overT = 0;
      ctx.reportScore(Math.max(state.players[0].score, state.players[1].score));
      ctx.reportState('won');
      updateHud();
      playWin();
    }

    function stepSim(h) {
      if (!state) return;
      state.time += h;
      if (state.cardT > 0) state.cardT = Math.max(0, state.cardT - h);
      if (state.shake > 0) state.shake = Math.max(0, state.shake - h * 22);

      if (state.phase === 'matchover') {
        state.overT += h;
        updateVfx(h);
        return;
      }

      const prevSec = Math.ceil(state.timeLeft);
      state.timeLeft = Math.max(0, state.timeLeft - h);
      if (Math.ceil(state.timeLeft) !== prevSec) updateHud();

      // Periodically spawn Golden 4-Way Splitters
      state.splitterCd -= h;
      if (state.splitterCd <= 0) {
        state.splitterCd = 7.5;
        let splitters = 0;
        for (const t of state.grid) if (t.kind === 'splitter') splitters++;
        if (splitters < 3) spawnSplitterPair();
      }

      // 1. Move players & seamlessly lay directional domino chains!
      const SPEED = 390;
      for (const p of state.players) {
        p.triggerCd = Math.max(0, p.triggerCd - h);
        p.stock = Math.min(p.maxStock, p.stock + h * 2.45);

        let ix = 0, iy = 0;
        if (p.id === 1) {
          if (held.has('KeyA')) ix -= 1;
          if (held.has('KeyD')) ix += 1;
          if (held.has('KeyW')) iy -= 1;
          if (held.has('KeyS')) iy += 1;
        } else {
          if (held.has('ArrowLeft') || held.has('KeyJ')) ix -= 1;
          if (held.has('ArrowRight') || held.has('KeyL')) ix += 1;
          if (held.has('ArrowUp') || held.has('KeyI')) iy -= 1;
          if (held.has('ArrowDown') || held.has('KeyK')) iy += 1;
        }
        const len = Math.hypot(ix, iy);
        if (len > 0) { ix /= len; iy /= len; }
        const k = 1 - Math.exp(-17 * h);
        p.vx += (ix * SPEED - p.vx) * k;
        p.vy += (iy * SPEED - p.vy) * k;
        p.x = clamp(p.x + p.vx * h, BOARD_X + 18, BOARD_X + BOARD_W - 18);
        p.y = clamp(p.y + p.vy * h, BOARD_Y + 18, BOARD_Y + BOARD_H - 18);

        const nc = clamp(Math.floor((p.x - BOARD_X) / CELL), 0, COLS - 1);
        const nr = clamp(Math.floor((p.y - BOARD_Y) / CELL), 0, ROWS - 1);

        if (nc !== p.col || nr !== p.row) {
          const stepDx = clamp(nc - p.col, -1, 1);
          const stepDy = clamp(nr - p.row, -1, 1);
          // Enforce cardinal chain vector (prefer stronger axis)
          const cdx = Math.abs(nc - p.col) >= Math.abs(nr - p.row) ? stepDx : 0;
          const cdy = cdx === 0 ? stepDy : 0;
          if (cdx !== 0 || cdy !== 0) {
            p.dirX = cdx;
            p.dirY = cdy;
            // Point the previous standing tile straight toward the new tile!
            const prevTile = state.grid[idxOf(p.col, p.row)];
            if (prevTile && prevTile.kind === 'domino' && prevTile.owner === p.id && prevTile.state === 'standing') {
              prevTile.dx = cdx;
              prevTile.dy = cdy;
            }
          }
          p.lastCol = p.col;
          p.lastRow = p.row;
          p.col = nc;
          p.row = nr;
          // Auto-place standing domino onto empty cell as you glide!
          placeStandingDomino(p, nc, nr, p.dirX, p.dirY);
        }
      }

      // 2. Cascade falling dominoes across adjacent tiles!
      for (let i = 0; i < state.grid.length; i++) {
        const tile = state.grid[i];
        if (tile.kind === 'empty') continue;
        if (tile.state === 'falling') {
          tile.fallT += h / 0.115;
          if (tile.fallT >= 1) {
            tile.fallT = 1;
            tile.state = 'fallen';
            tile.clearT = 0.65;

            // Cascade impact!
            if (tile.kind === 'splitter') {
              for (const [dc, dr] of DIRS) {
                const tc = tile.col + dc, tr = tile.row + dr;
                if (!inGrid(tc, tr)) continue;
                const nb = state.grid[idxOf(tc, tr)];
                if (nb.kind !== 'empty' && nb.state === 'standing') {
                  startFall(nb, tile.chainOwner, tile.chainCombo + 1, dc, dr);
                  if (state.phase === 'matchover') return;
                }
              }
            } else {
              const tc = tile.col + tile.dx;
              const tr = tile.row + tile.dy;
              if (inGrid(tc, tr)) {
                const nb = state.grid[idxOf(tc, tr)];
                if (nb.kind !== 'empty' && nb.state === 'standing') {
                  startFall(nb, tile.chainOwner, tile.chainCombo + 1, tile.dx, tile.dy);
                  if (state.phase === 'matchover') return;
                }
              }
            }
          }
        } else if (tile.state === 'fallen') {
          tile.clearT -= h;
          if (tile.clearT <= 0) {
            tile.kind = 'empty';
            tile.owner = 0;
            tile.state = 'standing';
            tile.fallT = 0;
          }
        }
      }

      if (state.timeLeft <= 0) {
        const p1 = state.players[0], p2 = state.players[1];
        finishMatch(p1.score >= p2.score ? 1 : 2, '沙龙闭幕 · 连倒总分胜出!');
      }

      updateVfx(h);
    }

    function updateVfx(h) {
      for (let i = state.particles.length - 1; i >= 0; i--) {
        const pt = state.particles[i];
        pt.life -= h;
        pt.x += pt.vx * h;
        pt.y += pt.vy * h;
        pt.vx *= Math.max(0, 1 - 4.2 * h);
        pt.vy *= Math.max(0, 1 - 4.2 * h);
        if (pt.life <= 0) state.particles.splice(i, 1);
      }
      for (let i = state.callouts.length - 1; i >= 0; i--) {
        state.callouts[i].life -= h;
        if (state.callouts[i].life <= 0) state.callouts.splice(i, 1);
      }
    }

    // ---- Rendering (Crimson & Ivory Domino Parlor) ----
    function rr(x, y, w, h, r) {
      c.beginPath();
      c.roundRect(x, y, w, h, r);
    }

    function drawDominoTile(tile) {
      const cx = cellCx(tile.col);
      const cy = cellCy(tile.row);
      const isSplit = tile.kind === 'splitter';
      const trim = isSplit ? PAL.splitter : tile.owner === 1 ? PAL.p1 : PAL.p2;
      const fall = tile.state === 'standing' ? 0 : tile.state === 'falling' ? tile.fallT : 1;
      const alpha = tile.state === 'fallen' ? clamp(tile.clearT / 0.65, 0, 1) : 1;

      c.save();
      c.globalAlpha = alpha;
      c.translate(cx, cy);

      if (isSplit) {
        // Golden 4-way diamond splitter domino
        const pulse = 1 + Math.sin(state.time * 6) * 0.06;
        c.scale(pulse * (1 - fall * 0.25), pulse * (1 - fall * 0.25));
        c.fillStyle = 'rgba(0,0,0,0.4)';
        rr(-20, -16, 44, 44, 8);
        c.fill();
        c.fillStyle = PAL.brassBright;
        rr(-21, -21, 42, 42, 8);
        c.fill();
        c.strokeStyle = PAL.splitter;
        c.lineWidth = 3;
        c.stroke();
        // 4 directional arrows
        c.fillStyle = '#4a0d14';
        c.font = `900 18px ${FONT}`;
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText('✦', 0, 1);
        c.restore();
        return;
      }

      // Compute 3D topple offset in direction (dx, dy)
      const shiftX = tile.dx * fall * 22;
      const shiftY = tile.dy * fall * 22;
      const horiz = tile.dx !== 0;

      // Ground drop shadow
      c.fillStyle = 'rgba(18, 4, 6, 0.45)';
      rr(-14 + shiftX * 0.8 + 4, -14 + shiftY * 0.8 + 6, horiz ? 28 + fall * 16 : 28, horiz ? 28 : 28 + fall * 16, 5);
      c.fill();

      // Standing or toppling ivory domino body
      const w = horiz ? lerp(18, 42, fall) : 26;
      const h = horiz ? 26 : lerp(18, 42, fall);
      const lift = (1 - fall) * 7;

      c.translate(shiftX, shiftY - lift);
      // Ivory bevel base
      c.fillStyle = PAL.ivoryEdge;
      rr(-w * 0.5, -h * 0.5 + 3, w, h, 5);
      c.fill();
      // Ivory top face
      c.fillStyle = PAL.ivory;
      rr(-w * 0.5, -h * 0.5, w, h, 5);
      c.fill();
      c.strokeStyle = trim;
      c.lineWidth = 2.6;
      c.stroke();

      // Owner enamel stripe & direction arrow chevron!
      c.fillStyle = trim;
      if (fall < 0.3) {
        const ang = Math.atan2(tile.dy, tile.dx);
        c.save();
        c.rotate(ang);
        c.beginPath();
        c.moveTo(6, 0);
        c.lineTo(-4, -5);
        c.lineTo(-2, 0);
        c.lineTo(-4, 5);
        c.closePath();
        c.fill();
        c.restore();
      } else {
        // Exposed domino pips on fallen face
        c.fillStyle = PAL.wood;
        c.beginPath();
        c.arc(-w * 0.2, 0, 2.5, 0, TAU);
        c.arc(w * 0.2, 0, 2.5, 0, TAU);
        c.fill();
      }

      c.restore();
    }

    function render() {
      c.save();
      c.fillStyle = PAL.wood;
      c.fillRect(0, 0, W, H);
      c.translate(VM.ox, VM.oy);
      c.scale(VM.s, VM.s);

      if (state.shake > 0.1) {
        c.translate(Math.sin(state.time * 73) * state.shake, Math.cos(state.time * 89) * state.shake);
      }

      // Parlor mahogany & brass table rail
      c.fillStyle = '#310d12';
      rr(BOARD_X - 22, BOARD_Y - 22, BOARD_W + 44, BOARD_H + 44, 22);
      c.fill();
      c.strokeStyle = PAL.brass;
      c.lineWidth = 4;
      c.stroke();

      // Crimson velvet baize felt surface
      const feltGrad = c.createRadialGradient(FW * 0.5, BOARD_Y + BOARD_H * 0.5, 40, FW * 0.5, BOARD_Y + BOARD_H * 0.5, BOARD_W * 0.65);
      feltGrad.addColorStop(0, PAL.feltCenter);
      feltGrad.addColorStop(1, PAL.felt);
      c.fillStyle = feltGrad;
      rr(BOARD_X, BOARD_Y, BOARD_W, BOARD_H, 10);
      c.fill();

      // Fine gold parlor grid lines
      c.strokeStyle = 'rgba(204, 162, 73, 0.14)';
      c.lineWidth = 1;
      for (let gx = 1; gx < COLS; gx++) {
        c.beginPath(); c.moveTo(BOARD_X + gx * CELL, BOARD_Y); c.lineTo(BOARD_X + gx * CELL, BOARD_Y + BOARD_H); c.stroke();
      }
      for (let gy = 1; gy < ROWS; gy++) {
        c.beginPath(); c.moveTo(BOARD_X, BOARD_Y + gy * CELL); c.lineTo(BOARD_X + BOARD_W, BOARD_Y + gy * CELL); c.stroke();
      }

      // Draw Dominoes row by row for natural 3D overlap
      for (let i = 0; i < state.grid.length; i++) {
        if (state.grid[i].kind !== 'empty') drawDominoTile(state.grid[i]);
      }

      // Draw Players' Brass Placement Rings (wrapped in smoothNet!)
      for (const p of state.players) {
        const vx = sm(p.id === 1 ? 'p1x' : 'p2x', p.x, 18, 220);
        const vy = sm(p.id === 1 ? 'p1y' : 'p2y', p.y, 18, 220);

        // Active cell highlight frame
        const tx = BOARD_X + p.col * CELL;
        const ty = BOARD_Y + p.row * CELL;
        c.strokeStyle = p.color;
        c.lineWidth = 2.6;
        rr(tx + 4, ty + 4, CELL - 8, CELL - 8, 8);
        c.stroke();

        // Hand cursor ring
        c.fillStyle = 'rgba(35, 9, 12, 0.82)';
        c.beginPath(); c.arc(vx, vy, 16, 0, TAU); c.fill();
        c.strokeStyle = p.color;
        c.lineWidth = 3;
        c.stroke();
        // Stock arc indicator around ring
        c.strokeStyle = PAL.ivory;
        c.lineWidth = 2.4;
        c.beginPath();
        c.arc(vx, vy, 21, -Math.PI * 0.5, -Math.PI * 0.5 + TAU * (p.stock / p.maxStock));
        c.stroke();

        c.fillStyle = p.color;
        c.font = `900 11px ${FONT}`;
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(`P${p.id}`, vx, vy + 0.5);
      }

      // Particles & callouts
      for (const pt of state.particles) {
        c.globalAlpha = clamp(pt.life / pt.max, 0, 1);
        c.fillStyle = pt.col;
        c.beginPath(); c.arc(pt.x, pt.y, pt.r, 0, TAU); c.fill();
      }
      c.globalAlpha = 1;

      for (const co of state.callouts) {
        const p = 1 - co.life / co.max;
        c.globalAlpha = clamp(co.life / 0.35, 0, 1);
        c.font = `900 19px ${FONT}`;
        c.textAlign = 'center';
        c.strokeStyle = PAL.wood;
        c.lineWidth = 4;
        c.strokeText(co.text, co.x, co.y - p * 26);
        c.fillStyle = co.col;
        c.fillText(co.text, co.x, co.y - p * 26);
      }
      c.globalAlpha = 1;

      // Top HUD Banner (leaves top-right clear)
      const p1 = state.players[0], p2 = state.players[1];
      c.fillStyle = 'rgba(35, 9, 12, 0.94)';
      rr(115, 12, 860, 54, 12);
      c.fill();
      c.strokeStyle = PAL.brass;
      c.lineWidth = 2;
      c.stroke();

      c.textBaseline = 'middle';
      c.font = `900 20px ${FONT}`;
      c.textAlign = 'left'; c.fillStyle = PAL.p1; c.fillText(`P1 ${p1.score}分 · 牌数${Math.floor(p1.stock)}`, 142, 39);
      c.textAlign = 'right'; c.fillStyle = PAL.p2; c.fillText(`牌数${Math.floor(p2.stock)} · ${p2.score}分 P2`, 948, 39);
      c.textAlign = 'center'; c.fillStyle = PAL.ivory; c.font = `900 19px ${FONT}`;
      c.fillText(`🀫 多米诺连锁引爆战 · ${Math.ceil(state.timeLeft)}s (目标${getTargetScore()})`, 545, 39);

      // Bottom controls strip
      c.fillStyle = '#1b0609';
      c.fillRect(0, FH - 34, FW, 34);
      c.fillStyle = PAL.inkSoft;
      c.font = `600 13.5px ${FONT}`;
      c.fillText('P1: WASD移动自动摆牌 · F/Space推倒引爆  ｜  P2: IJKL/方向键移动摆牌 · O/Enter推倒引爆  ｜  连倒对手长链全数变色归你，✦四向裂变引爆全场!', FW * 0.5, FH - 17);

      // Opening quick card
      if (state.cardT > 0) {
        c.globalAlpha = clamp(state.cardT / 0.4, 0, 0.95);
        c.fillStyle = 'rgba(42, 10, 15, 0.96)';
        rr(FW * 0.5 - 295, 128, 590, 126, 14);
        c.fill();
        c.strokeStyle = PAL.brassBright;
        c.lineWidth = 2.5;
        c.stroke();
        c.fillStyle = PAL.brassBright;
        c.font = `900 20px ${FONT}`;
        c.fillText('🀫 多米诺连锁引爆战', FW * 0.5, 156);
        c.fillStyle = PAL.ivory;
        c.font = `600 15px ${FONT}`;
        c.fillText('① 移动光标经过空格自动顺向摆放象牙多米诺，无缝拐弯串联成链！', FW * 0.5, 188);
        c.fillText('② 按 F / O 推倒当前牌，触发多米诺狂潮——连倒 5+ / 10+ 得分翻倍！', FW * 0.5, 214);
        c.fillText('③ 故意接上对手的长链抢先推倒，将整条对手长链翻转归你得分！', FW * 0.5, 238);
        c.globalAlpha = 1;
      }

      // Match over modal
      if (state.phase === 'matchover') {
        const a = clamp(state.overT / 0.35, 0, 1);
        c.fillStyle = `rgba(22, 5, 8, ${0.74 * a})`;
        c.fillRect(0, 0, FW, FH);
        c.save();
        c.globalAlpha = a;
        const cw = 540, ch = 342;
        const cx0 = FW * 0.5 - cw * 0.5, cy0 = FH * 0.5 - ch * 0.5;
        c.fillStyle = '#330c12';
        rr(cx0, cy0, cw, ch, 16);
        c.fill();
        c.strokeStyle = PAL.brassBright;
        c.lineWidth = 3.5;
        c.stroke();

        c.fillStyle = state.winner === 1 ? PAL.p1 : PAL.p2;
        c.font = `900 32px ${FONT}`;
        c.fillText(`P${state.winner} 荣获多米诺大师!`, FW * 0.5, cy0 + 48);
        c.fillStyle = PAL.brassBright;
        c.font = `700 17px ${FONT}`;
        c.fillText(`${state.reason}  (${p1.score} : ${p2.score})`, FW * 0.5, cy0 + 84);

        const rows = [
          ['单次最长连倒', `×${p1.stats.maxCombo}`, `×${p2.stats.maxCombo}`],
          ['反杀翻转对手牌', p1.stats.stolen, p2.stats.stolen],
          ['累计推倒总数', p1.stats.toppled, p2.stats.toppled],
          ['摆放牌数', p1.stats.placed, p2.stats.placed],
        ];
        rows.forEach((row, idx) => {
          const ry = cy0 + 132 + idx * 31;
          c.font = `700 16px ${FONT}`;
          c.textAlign = 'left'; c.fillStyle = PAL.inkSoft; c.fillText(row[0], cx0 + 74, ry);
          c.textAlign = 'center'; c.fillStyle = PAL.p1; c.fillText(String(row[1]), cx0 + 340, ry);
          c.fillStyle = PAL.p2; c.fillText(String(row[2]), cx0 + 455, ry);
        });

        const bw = 205, bh = 46;
        const bx = FW * 0.5 - bw * 0.5, by = cy0 + ch - 70;
        c.fillStyle = PAL.brassBright;
        rr(bx, by, bw, bh, 12);
        c.fill();
        c.fillStyle = PAL.wood;
        c.font = `900 20px ${FONT}`;
        c.textAlign = 'center';
        c.fillText('再来一局', FW * 0.5, by + bh * 0.5 + 1);
        rematchRect = { x: bx, y: by, w: bw, h: bh };
        c.restore();
      } else {
        rematchRect = { x: 0, y: 0, w: 0, h: 0 };
      }

      c.restore();
    }

    const PREVENT = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Enter', 'NumpadEnter']);
    const P1_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyF', 'Space']);
    const P2_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyI', 'KeyJ', 'KeyK', 'KeyL', 'KeyO', 'Enter', 'NumpadEnter']);

    ctx.onKey((e) => {
      const code = e.code === 'NumpadEnter' ? 'Enter' : e.code;
      if (e.__arcadeSide === 'P1' && !P1_KEYS.has(code)) return;
      if (e.__arcadeSide === 'P2' && !P2_KEYS.has(code)) return;
      if (PREVENT.has(e.code)) e.preventDefault?.();
      held.add(code);
      if (e.repeat) return;
      if (state && state.cardT > 0) state.cardT = Math.min(state.cardT, 0.25);

      if (state.phase === 'matchover') {
        if ((code === 'Space' || code === 'Enter' || code === 'KeyF' || code === 'KeyO') && state.overT > 0.55) {
          resetMatch();
        }
        return;
      }
      if (code === 'KeyF' || code === 'Space') triggerTopple(state.players[0]);
      else if (code === 'Enter' || code === 'KeyO') triggerTopple(state.players[1]);
    }, 'keydown');

    ctx.onKey((e) => {
      const code = e.code === 'NumpadEnter' ? 'Enter' : e.code;
      if (e.__arcadeSide === 'P1' && !P1_KEYS.has(code)) return;
      if (e.__arcadeSide === 'P2' && !P2_KEYS.has(code)) return;
      held.delete(code);
    }, 'keyup');

    const onPointerDown = (e) => {
      if (e.__arcadeSide && e.__arcadeSide !== 'P1' && e.__arcadeSide !== 'P2') return;
      if (state && state.cardT > 0) state.cardT = Math.min(state.cardT, 0.2);
      if (!state || state.phase !== 'matchover' || state.overT < 0.4) return;
      const rect = view.canvas.getBoundingClientRect();
      const lx = (e.clientX - rect.left - VM.ox) / VM.s;
      const ly = (e.clientY - rect.top - VM.oy) / VM.s;
      const r = rematchRect;
      if (lx >= r.x && lx <= r.x + r.w && ly >= r.y && ly <= r.y + r.h) resetMatch();
    };
    view.canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => view.canvas.removeEventListener('pointerdown', onPointerDown));

    ctx.onResize(() => {
      const sz = view.resize();
      W = sz.w;
      H = sz.h;
      computeVM();
    });

    computeVM();
    resetMatch();

    ctx.raf((dt) => {
      const clamped = Math.min(0.05, Math.max(0.001, dt));
      if (Math.abs(clamped - STEP) < 1e-6) {
        stepSim(STEP);
      } else {
        acc += clamped;
        let guard = 0;
        while (acc >= STEP - 1e-9 && guard++ < 4) {
          acc = Math.max(0, acc - STEP);
          stepSim(STEP);
        }
      }
      render();
    });

    const cleanup = () => { held.clear(); state = null; };
    cleanup.destroy = cleanup;
    cleanup.restart = () => resetMatch();
    return cleanup;
  },
};
