// p120 - 沙丘灌溉·引水夺绿洲 (Oasis Canal Builders)
// Visual Style: 波斯绿松石釉细密画 (Persian Turquoise-Glazed Miniature Painting)
// Palette: ['#e9d3a3', '#d4b375', '#0f8b8d', '#22d1c9', '#1b5e3d', '#1d3557', '#c84b31']

export default {
  id: 'p120',
  mount(container, ctx) {
    const { clamp, createSeededRng, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;
    const TAU = Math.PI * 2;

    const PAL = {
      lapis: '#162947',
      lapisMid: '#1f3b64',
      gold: '#dfb147',
      goldBright: '#f6d575',
      sand: '#ebd7aa',
      sandWarm: '#dec085',
      sandDry: '#b89457',
      water: '#16a8a8',
      waterGlaze: '#39e3db',
      waterDeep: '#0c686e',
      palm: '#1f6f43',
      palmBright: '#3fa35b',
      stone: '#7a7062',
      stoneLight: '#b5a996',
      p1: '#1d4ed8',
      p1Trim: '#60a5fa',
      p2: '#c83e2b',
      p2Trim: '#fca5a5',
      ink: '#2d2214',
      inkSoft: '#6f5c43',
      cream: '#fcf4df',
    };
    const FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei",Georgia,serif';

    const DEFAULT_TARGET = 30;
    function getTargetScore() {
      const cfg = ctx.getCustomScoreConfig?.();
      if (!cfg) return DEFAULT_TARGET;
      if (cfg.targetScore > 0) return cfg.targetScore;
      if (cfg.target > 0) return cfg.target;
      return DEFAULT_TARGET;
    }

    const FW = 1280;
    const FH = 720;
    const COLS = 15;
    const ROWS = 9;
    const SPRING_C = 7;
    const SPRING_R = 4;
    const CELL = 62;
    const BOARD_W = COLS * CELL;
    const BOARD_H = ROWS * CELL;
    const BOARD_X = Math.round((FW - BOARD_W) / 2);
    const BOARD_Y = 92;
    const ROUND_TIME = 75;
    const STEP = 1 / 60;
    const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    const MAX_DAMS = 4;

    // 12 symmetric Oasis Plots (2 Royal Saffron Groves worth +2, 10 Date-Palm Oases worth +1)
    const OASIS_POS = [
      { c: 2, r: 1, royal: false }, { c: 12, r: 7, royal: false },
      { c: 2, r: 7, royal: false }, { c: 12, r: 1, royal: false },
      { c: 4, r: 4, royal: false }, { c: 10, r: 4, royal: false },
      { c: 5, r: 2, royal: false }, { c: 9, r: 6, royal: false },
      { c: 5, r: 6, royal: false }, { c: 9, r: 2, royal: false },
      { c: 7, r: 1, royal: true },  { c: 7, r: 7, royal: true },
    ];

    const VM = { ox: 0, oy: 0, s: 1 };
    function computeVM() {
      const s = Math.max(0.1, Math.min(W / FW, H / FH));
      VM.s = s;
      VM.ox = (W - FW * s) * 0.5;
      VM.oy = (H - FH * s) * 0.5;
    }
    const sm = (k, v, step = 18, reset = 220) => (ctx.smoothNet ? ctx.smoothNet(k, v, step, reset) : v);

    const decoRng = createSeededRng(120777);
    const duneArcs = Array.from({ length: 18 }, () => ({
      x: BOARD_X + decoRng() * BOARD_W,
      y: BOARD_Y + decoRng() * BOARD_H,
      w: 55 + decoRng() * 85,
      h: 12 + decoRng() * 14,
    }));

    const held = new Set();
    let state = null;
    let rematchRect = { x: 0, y: 0, w: 0, h: 0 };
    let acc = 0;

    function cellCx(col) { return BOARD_X + (col + 0.5) * CELL; }
    function cellCy(row) { return BOARD_Y + (row + 0.5) * CELL; }
    function idxOf(col, row) { return row * COLS + col; }
    function inGrid(col, row) { return col >= 0 && col < COLS && row >= 0 && row < ROWS; }

    // Persian Santoor / Hijaz scale plucked tones & ceramic water SFX
    function playDigCanal(isP1) {
      ctx.audio.playNoise(0.03, 0.1, 1200, 3600);
      ctx.audio.playTone(isP1 ? 440 : 392, 0.06, 'sine', 0.1, isP1 ? 523 : 466);
    }
    function playDamDrop() {
      ctx.audio.playTone(135, 0.16, 'triangle', 0.24, 62);
      ctx.audio.playNoise(0.09, 0.22, 180, 1200);
    }
    function playDamBreak() {
      ctx.audio.playNoise(0.14, 0.26, 700, 3800);
      ctx.audio.playTone(260, 0.12, 'sawtooth', 0.16, 110);
    }
    function playOasisHarvest(royal, isP1) {
      const hijaz = isP1 ? [440, 466.16, 554.37, 659.25, 880] : [392, 415.3, 493.88, 587.33, 784];
      const f = hijaz[royal ? 3 : 2];
      ctx.audio.playTone(f, 0.14, 'triangle', 0.14, f * 1.02);
      if (royal) ctx.setTimeout(() => ctx.audio.playTone(hijaz[4], 0.18, 'sine', 0.14), 55);
    }
    function playWin() {
      [440, 554.37, 659.25, 880, 1108.73].forEach((f, i) => {
        ctx.setTimeout(() => ctx.audio.playTone(f, 0.22, 'triangle', 0.17), i * 85);
      });
    }

    function addParticle(x, y, col, n = 10, spd = 120, r = 3.5) {
      for (let i = 0; i < n; i++) {
        if (state.particles.length > 240) state.particles.shift();
        const a = Math.random() * TAU;
        const v = spd * (0.3 + Math.random() * 0.85);
        state.particles.push({
          x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
          life: 0.35 + Math.random() * 0.4, max: 0.75, col, r: r * (0.6 + Math.random() * 0.7),
        });
      }
    }

    function addCallout(text, x, y, col) {
      state.callouts.push({ text, x, y, col, life: 1.05, max: 1.05 });
      if (state.callouts.length > 14) state.callouts.shift();
    }

    function makeVizier(id) {
      const c0 = id === 1 ? SPRING_C - 2 : SPRING_C + 2;
      const r0 = SPRING_R;
      return {
        id,
        name: id === 1 ? 'P1 琉璃水利官' : 'P2 朱砂水利官',
        color: id === 1 ? PAL.p1 : PAL.p2,
        trim: id === 1 ? PAL.p1Trim : PAL.p2Trim,
        x: cellCx(c0),
        y: cellCy(r0),
        vx: 0,
        vy: 0,
        col: c0,
        row: r0,
        score: 0,
        damCd: 0,
        dams: [], // list of grid indices owned by this player
        activeOases: 0,
        stats: { canals: 0, dams: 0, broken: 0, blooms: 0 },
      };
    }

    function solveWaterFlow() {
      const grid = state.grid;
      for (let i = 0; i < grid.length; i++) {
        grid[i].wet = false;
        grid[i].waterOwner = 0;
        grid[i].depth = 99;
      }
      const spIdx = idxOf(SPRING_C, SPRING_R);
      grid[spIdx].wet = true;
      grid[spIdx].depth = 0;

      const q = [spIdx];
      let head = 0;
      while (head < q.length) {
        const curIdx = q[head++];
        const cur = grid[curIdx];
        const cc = curIdx % COLS;
        const cr = (curIdx / COLS) | 0;

        for (let d = 0; d < 4; d++) {
          const nc = cc + DIRS[d][0];
          const nr = cr + DIRS[d][1];
          if (!inGrid(nc, nr)) continue;
          const nIdx = idxOf(nc, nr);
          const nb = grid[nIdx];
          if (nb.type === 'sand' || nb.type === 'dam' || nb.type === 'spring') continue;
          if (nb.type === 'oasis') {
            if (cur.owner > 0) {
              const effD = cur.depth + 1;
              if (!nb.wet || effD < nb.depth) {
                nb.wet = true;
                nb.waterOwner = cur.owner;
                nb.depth = effD;
              }
            }
            continue;
          }
          // Canal conducts turquoise spring water!
          if (!nb.wet) {
            nb.wet = true;
            nb.waterOwner = nb.owner;
            nb.depth = cur.depth + 1;
            q.push(nIdx);
          }
        }
      }

      let o1 = 0, o2 = 0;
      for (const cell of grid) {
        if (cell.type === 'oasis' && cell.wet) {
          if (cell.waterOwner === 1) o1++;
          else if (cell.waterOwner === 2) o2++;
        }
      }
      state.players[0].activeOases = o1;
      state.players[1].activeOases = o2;
    }

    function updateHud() {
      if (!state) return;
      const p1 = state.players[0], p2 = state.players[1];
      ctx.setHudInfo(`P1 ${p1.score} : ${p2.score} P2 · 绿洲目标${getTargetScore()} · ${Math.ceil(state.timeLeft)}s`);
    }

    function resetMatch() {
      held.clear();
      const grid = [];
      for (let r = 0; r < ROWS; r++) {
        for (let c0 = 0; c0 < COLS; c0++) {
          grid.push({
            col: c0, row: r, type: 'sand', owner: 0,
            wet: false, waterOwner: 0, depth: 99,
            royal: false, bloom: 0, harvestT: 0,
          });
        }
      }
      grid[idxOf(SPRING_C, SPRING_R)].type = 'spring';
      for (const op of OASIS_POS) {
        const cell = grid[idxOf(op.c, op.r)];
        cell.type = 'oasis';
        cell.royal = op.royal;
      }
      // Initial feeder canals from central spring toward both sides
      const c1 = grid[idxOf(SPRING_C - 1, SPRING_R)];
      c1.type = 'canal'; c1.owner = 1;
      const c2 = grid[idxOf(SPRING_C + 1, SPRING_R)];
      c2.type = 'canal'; c2.owner = 2;

      state = {
        phase: 'play',
        time: 0,
        timeLeft: ROUND_TIME,
        monsoonCd: 18,
        monsoonT: 0,
        overT: 0,
        winner: 0,
        reason: '',
        shake: 0,
        cardT: 3.6,
        grid,
        players: [makeVizier(1), makeVizier(2)],
        particles: [],
        callouts: [],
      };
      solveWaterFlow();
      ctx.reportState('playing');
      ctx.reportScore(0);
      updateHud();
    }

    function triggerDamAction(p) {
      if (!state || state.phase !== 'play' || p.damCd > 0) return;
      const idx = idxOf(p.col, p.row);
      const cell = state.grid[idx];
      if (!cell || cell.type === 'spring' || cell.type === 'oasis') {
        ctx.audio.playTone(180, 0.06, 'triangle', 0.1, 130);
        return;
      }
      const cx = cellCx(p.col);
      const cy = cellCy(p.row);

      if (cell.type === 'dam') {
        // Shatter existing stone sluice dam back into an open canal owned by p!
        const oldOwner = cell.owner;
        if (oldOwner > 0) {
          const list = state.players[oldOwner - 1].dams;
          const pos = list.indexOf(idx);
          if (pos >= 0) list.splice(pos, 1);
        }
        cell.type = 'canal';
        cell.owner = p.id;
        p.damCd = 0.35;
        p.stats.broken++;
        state.shake = Math.max(state.shake, 5);
        addParticle(cx, cy, PAL.stoneLight, 16, 170, 4.5);
        addParticle(cx, cy, PAL.waterGlaze, 10, 140, 3.5);
        addCallout('破坝通水!', cx, cy - 24, PAL.waterGlaze);
        playDamBreak();
        solveWaterFlow();
      } else {
        // Drop a carved Stone Sluice Dam to block water flow & parch rival farms!
        if (p.dams.length >= MAX_DAMS) {
          const oldIdx = p.dams.shift();
          const oldCell = state.grid[oldIdx];
          if (oldCell && oldCell.type === 'dam') {
            oldCell.type = 'canal';
          }
        }
        cell.type = 'dam';
        cell.owner = p.id;
        p.dams.push(idx);
        p.damCd = 0.65;
        p.stats.dams++;
        state.shake = Math.max(state.shake, 5);
        addParticle(cx, cy, PAL.stoneLight, 14, 140, 4.5);
        addCallout('落石截流!', cx, cy - 24, p.trim);
        playDamDrop();
        solveWaterFlow();
      }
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
      if (state.shake > 0) state.shake = Math.max(0, state.shake - h * 20);

      if (state.phase === 'matchover') {
        state.overT += h;
        updateVfx(h);
        return;
      }

      const prevSec = Math.ceil(state.timeLeft);
      state.timeLeft = Math.max(0, state.timeLeft - h);
      if (Math.ceil(state.timeLeft) !== prevSec) updateHud();

      // Periodic Desert Spring Monsoon Surge (2x Oasis yield!)
      if (state.monsoonT > 0) {
        state.monsoonT = Math.max(0, state.monsoonT - h);
      } else {
        state.monsoonCd -= h;
        if (state.monsoonCd <= 0) {
          state.monsoonT = 7.0;
          state.monsoonCd = 20.0;
          addCallout('💧 圣泉丰水期 · 绿洲产量×2!', FW * 0.5, BOARD_Y - 12, PAL.waterGlaze);
          playOasisHarvest(true, true);
        }
      }

      // 1. Move Viziers & Auto-Carve Sand Canals on step!
      const SPEED = 385;
      let dirty = false;
      for (const p of state.players) {
        p.damCd = Math.max(0, p.damCd - h);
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
          p.col = nc;
          p.row = nr;
          const tile = state.grid[idxOf(nc, nr)];
          // Carve dry sand OR reclaim rival canal tile as you sweep across!
          if (tile.type === 'sand' || (tile.type === 'canal' && tile.owner !== p.id)) {
            tile.type = 'canal';
            tile.owner = p.id;
            p.stats.canals++;
            addParticle(cellCx(nc), cellCy(nr), PAL.sandWarm, 6, 95, 3);
            playDigCanal(p.id === 1);
            dirty = true;
          }
        }
      }
      if (dirty) solveWaterFlow();

      // 2. Grow / Parch Oases & Harvest Date-Palm Yields
      const yieldMult = state.monsoonT > 0 ? 2.0 : 1.0;
      const target = getTargetScore();
      const p1 = state.players[0], p2 = state.players[1];

      for (const cell of state.grid) {
        if (cell.type !== 'oasis') continue;
        if (cell.wet && cell.waterOwner > 0) {
          cell.bloom = Math.min(1, cell.bloom + h * 1.15);
          if (cell.bloom >= 0.95) {
            cell.harvestT += h * yieldMult;
            const period = cell.royal ? 2.9 : 3.4;
            if (cell.harvestT >= period) {
              cell.harvestT = 0;
              const owner = state.players[cell.waterOwner - 1];
              const pts = cell.royal ? 2 : 1;
              owner.score += pts;
              owner.stats.blooms++;
              const ox = cellCx(cell.col), oy = cellCy(cell.row);
              addParticle(ox, oy, cell.royal ? PAL.goldBright : PAL.palmBright, cell.royal ? 16 : 9, 120, 4);
              addCallout(cell.royal ? `皇家藏红花 +${pts}!` : `+${pts} 椰枣`, ox, oy - 22, cell.royal ? PAL.goldBright : owner.trim);
              playOasisHarvest(cell.royal, owner.id === 1);
              ctx.reportScore(Math.max(p1.score, p2.score));
              updateHud();
              if (owner.score >= target) {
                finishMatch(owner.id, `率先灌溉收获 ${target} 绿洲丰产!`);
                return;
              }
            }
          }
        } else {
          // Parched when water is blocked by a Stone Sluice Dam!
          cell.bloom = Math.max(0, cell.bloom - h * 0.7);
          cell.harvestT = Math.max(0, cell.harvestT - h * 0.6);
        }
      }

      if (state.timeLeft <= 0) {
        if (p1.score !== p2.score) finishMatch(p1.score > p2.score ? 1 : 2, '沙漠旱季降临 · 绿洲丰产胜出!');
        else finishMatch(p1.activeOases >= p2.activeOases ? 1 : 2, '同分结算 · 在灌绿洲数量胜出!');
      }

      updateVfx(h);
    }

    function updateVfx(h) {
      for (let i = state.particles.length - 1; i >= 0; i--) {
        const pt = state.particles[i];
        pt.life -= h;
        pt.x += pt.vx * h;
        pt.y += pt.vy * h;
        pt.vx *= Math.max(0, 1 - 3.8 * h);
        pt.vy *= Math.max(0, 1 - 3.8 * h);
        if (pt.life <= 0) state.particles.splice(i, 1);
      }
      for (let i = state.callouts.length - 1; i >= 0; i--) {
        state.callouts[i].life -= h;
        if (state.callouts[i].life <= 0) state.callouts.splice(i, 1);
      }
    }

    // ---- Rendering (Persian Turquoise-Glazed Miniature Painting) ----
    function rr(x, y, w, h, r) {
      c.beginPath();
      c.roundRect(x, y, w, h, r);
    }

    function drawPalmCluster(x, y, bloom, royal, ownerCol) {
      const r = 21;
      // Oasis basin
      c.fillStyle = bloom > 0.2 ? PAL.waterDeep : PAL.sandDry;
      c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
      c.strokeStyle = royal ? PAL.goldBright : (bloom > 0.2 ? ownerCol : '#8f7242');
      c.lineWidth = royal ? 3.2 : 2.2;
      c.stroke();

      if (bloom > 0.15) {
        // Turquoise pool sheen
        c.fillStyle = PAL.waterGlaze;
        c.globalAlpha = bloom * 0.7;
        c.beginPath(); c.arc(x, y, r * 0.72, 0, TAU); c.fill();
        c.globalAlpha = 1;

        // Swaying emerald date-palm fronds
        const sway = Math.sin(state.time * 2.8 + x * 0.05) * 0.12;
        c.save();
        c.translate(x, y);
        c.scale(bloom, bloom);
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * TAU + sway;
          c.fillStyle = k % 2 === 0 ? PAL.palm : PAL.palmBright;
          c.beginPath();
          c.ellipse(Math.cos(a) * 11, Math.sin(a) * 11, 10, 4.2, a, 0, TAU);
          c.fill();
        }
        // Royal golden saffron center or dates
        c.fillStyle = royal ? PAL.goldBright : '#d97706';
        c.beginPath(); c.arc(0, 0, royal ? 6 : 4, 0, TAU); c.fill();
        c.restore();
      } else {
        // Parched cracked desert plot
        c.strokeStyle = '#6f532b';
        c.lineWidth = 1.4;
        c.beginPath();
        c.moveTo(x - 10, y - 5); c.lineTo(x + 2, y + 1); c.lineTo(x + 11, y - 4);
        c.moveTo(x + 2, y + 1); c.lineTo(x - 3, y + 11);
        c.stroke();
        if (royal) {
          c.fillStyle = PAL.gold;
          c.font = `900 12px ${FONT}`;
          c.textAlign = 'center'; c.textBaseline = 'middle';
          c.fillText('★2', x, y + 1);
        }
      }
    }

    function render() {
      c.save();
      c.fillStyle = PAL.lapis;
      c.fillRect(0, 0, W, H);
      c.translate(VM.ox, VM.oy);
      c.scale(VM.s, VM.s);

      if (state.shake > 0.1) {
        c.translate(Math.sin(state.time * 73) * state.shake, Math.cos(state.time * 89) * state.shake);
      }

      // Ornate Persian Lapis & Gold Illuminated Miniature Frame
      c.strokeStyle = PAL.gold;
      c.lineWidth = 3;
      rr(BOARD_X - 18, BOARD_Y - 18, BOARD_W + 36, BOARD_H + 36, 16);
      c.stroke();
      c.fillStyle = PAL.sand;
      rr(BOARD_X - 8, BOARD_Y - 8, BOARD_W + 16, BOARD_H + 16, 10);
      c.fill();
      c.strokeStyle = PAL.goldBright;
      c.lineWidth = 2;
      c.stroke();

      // Subtle painted sand dune ripples
      c.strokeStyle = 'rgba(184, 148, 87, 0.28)';
      c.lineWidth = 2;
      for (const d of duneArcs) {
        c.beginPath();
        c.moveTo(d.x - d.w * 0.5, d.y);
        c.quadraticCurveTo(d.x, d.y - d.h, d.x + d.w * 0.5, d.y);
        c.stroke();
      }

      // Subtle grid tiles
      c.strokeStyle = 'rgba(138, 106, 56, 0.14)';
      c.lineWidth = 1;
      for (let gx = 1; gx < COLS; gx++) {
        c.beginPath(); c.moveTo(BOARD_X + gx * CELL, BOARD_Y); c.lineTo(BOARD_X + gx * CELL, BOARD_Y + BOARD_H); c.stroke();
      }
      for (let gy = 1; gy < ROWS; gy++) {
        c.beginPath(); c.moveTo(BOARD_X, BOARD_Y + gy * CELL); c.lineTo(BOARD_X + BOARD_W, BOARD_Y + gy * CELL); c.stroke();
      }

      // Draw Canal Connections & Flowing Persian Turquoise Water Glaze
      const grid = state.grid;
      c.lineCap = 'round';
      for (let r = 0; r < ROWS; r++) {
        for (let c0 = 0; c0 < COLS; c0++) {
          const cur = grid[idxOf(c0, r)];
          if (cur.type === 'sand' || cur.type === 'dam') continue;
          const x1 = cellCx(c0), y1 = cellCy(r);
          for (const [dc, dr] of [[1, 0], [0, 1]]) {
            const nc = c0 + dc, nr = r + dr;
            if (!inGrid(nc, nr)) continue;
            const nb = grid[idxOf(nc, nr)];
            if (nb.type === 'sand' || nb.type === 'dam') continue;
            const x2 = cellCx(nc), y2 = cellCy(nr);
            const wet = cur.wet && nb.wet;
            // Carved sand bank trough
            c.strokeStyle = PAL.sandDry;
            c.lineWidth = 24;
            c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
            // Owner ceramic canal inlay OR flowing turquoise water!
            c.strokeStyle = wet ? PAL.water : '#c8a66a';
            c.lineWidth = wet ? 17 : 13;
            c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
            if (wet) {
              c.strokeStyle = state.monsoonT > 0 ? '#a8fffb' : PAL.waterGlaze;
              c.lineWidth = 4;
              c.setLineDash([10, 10]);
              c.lineDashOffset = -state.time * (state.monsoonT > 0 ? 85 : 44);
              c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
              c.setLineDash([]);
            }
          }
        }
      }

      // Draw Individual Grid Features (Spring, Canals, Dams, Oases)
      for (let i = 0; i < grid.length; i++) {
        const cell = grid[i];
        const cx = cellCx(cell.col);
        const cy = cellCy(cell.row);

        if (cell.type === 'spring') {
          const pulse = 1 + Math.sin(state.time * 4.5) * 0.08;
          c.fillStyle = PAL.waterDeep;
          c.beginPath(); c.arc(cx, cy, 26, 0, TAU); c.fill();
          c.fillStyle = PAL.waterGlaze;
          c.beginPath(); c.arc(cx, cy, 19 * pulse, 0, TAU); c.fill();
          c.strokeStyle = PAL.goldBright;
          c.lineWidth = 3;
          c.stroke();
          c.fillStyle = PAL.lapis;
          c.font = `900 13px ${FONT}`;
          c.textAlign = 'center'; c.textBaseline = 'middle';
          c.fillText('圣泉', cx, cy + 1);
        } else if (cell.type === 'canal') {
          const ownCol = cell.owner === 1 ? PAL.p1 : PAL.p2;
          c.fillStyle = cell.wet ? PAL.water : '#c8a66a';
          c.beginPath(); c.arc(cx, cy, 10, 0, TAU); c.fill();
          // Ceramic owner mosaic dot
          c.strokeStyle = ownCol;
          c.lineWidth = 2.6;
          c.beginPath(); c.arc(cx, cy, 11.5, 0, TAU); c.stroke();
        } else if (cell.type === 'dam') {
          const ownCol = cell.owner === 1 ? PAL.p1 : PAL.p2;
          c.fillStyle = 'rgba(45, 34, 20, 0.45)';
          rr(cx - 20, cy - 16, 44, 38, 6);
          c.fill();
          c.fillStyle = PAL.stone;
          rr(cx - 21, cy - 20, 42, 36, 6);
          c.fill();
          c.strokeStyle = ownCol;
          c.lineWidth = 3;
          c.stroke();
          // Masonry blocks
          c.strokeStyle = PAL.stoneLight;
          c.lineWidth = 1.6;
          c.beginPath();
          c.moveTo(cx - 18, cy - 2); c.lineTo(cx + 18, cy - 2);
          c.moveTo(cx, cy - 18); c.lineTo(cx, cy - 2);
          c.moveTo(cx - 8, cy - 2); c.lineTo(cx - 8, cy + 14);
          c.moveTo(cx + 8, cy - 2); c.lineTo(cx + 8, cy + 14);
          c.stroke();
        } else if (cell.type === 'oasis') {
          const oCol = cell.waterOwner === 1 ? PAL.p1 : cell.waterOwner === 2 ? PAL.p2 : PAL.gold;
          drawPalmCluster(cx, cy, cell.bloom, cell.royal, oCol);
        }
      }

      // Draw Water Architects (wrapped in smoothNet!)
      for (const p of state.players) {
        const vx = sm(p.id === 1 ? 'p1x' : 'p2x', p.x, 18, 220);
        const vy = sm(p.id === 1 ? 'p1y' : 'p2y', p.y, 18, 220);
        const tx = BOARD_X + p.col * CELL;
        const ty = BOARD_Y + p.row * CELL;

        c.strokeStyle = p.color;
        c.lineWidth = 2.6;
        rr(tx + 4, ty + 4, CELL - 8, CELL - 8, 8);
        c.stroke();

        // Persian Turbaned Vizier medallion
        c.fillStyle = 'rgba(22, 41, 71, 0.35)';
        c.beginPath(); c.ellipse(vx, vy + 12, 14, 7, 0, 0, TAU); c.fill();
        c.fillStyle = p.color;
        c.beginPath(); c.arc(vx, vy, 15, 0, TAU); c.fill();
        c.strokeStyle = PAL.goldBright;
        c.lineWidth = 2.8;
        c.stroke();
        c.fillStyle = '#ffffff';
        c.font = `900 12px ${FONT}`;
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
        c.font = `900 18px ${FONT}`;
        c.textAlign = 'center';
        c.strokeStyle = PAL.lapis;
        c.lineWidth = 4;
        c.strokeText(co.text, co.x, co.y - p * 24);
        c.fillStyle = co.col;
        c.fillText(co.text, co.x, co.y - p * 24);
      }
      c.globalAlpha = 1;

      // Top Illuminated HUD Banner (leaves top-right clear)
      const p1 = state.players[0], p2 = state.players[1];
      c.fillStyle = 'rgba(22, 41, 71, 0.94)';
      rr(115, 12, 860, 54, 14);
      c.fill();
      c.strokeStyle = PAL.gold;
      c.lineWidth = 2;
      c.stroke();

      c.textBaseline = 'middle';
      c.font = `900 20px ${FONT}`;
      c.textAlign = 'left'; c.fillStyle = PAL.p1Trim; c.fillText(`P1 ${p1.score}分 · 绿洲${p1.activeOases} · 闸${p1.dams.length}/${MAX_DAMS}`, 140, 39);
      c.textAlign = 'right'; c.fillStyle = PAL.p2Trim; c.fillText(`闸${p2.dams.length}/${MAX_DAMS} · 绿洲${p2.activeOases} · ${p2.score}分 P2`, 950, 39);
      c.textAlign = 'center';
      c.fillStyle = state.monsoonT > 0 ? PAL.waterGlaze : PAL.goldBright;
      c.font = `900 18px ${FONT}`;
      c.fillText(
        state.monsoonT > 0 ? `💧 圣泉丰水×2 · ${Math.ceil(state.timeLeft)}s` : `🌴 沙丘灌溉·引水夺绿洲 · ${Math.ceil(state.timeLeft)}s (目标${getTargetScore()})`,
        545, 39
      );

      // Bottom controls strip
      c.fillStyle = '#0e1b30';
      c.fillRect(0, FH - 34, FW, 34);
      c.fillStyle = PAL.sand;
      c.font = `600 13.5px ${FONT}`;
      c.fillText('P1: WASD行进自动挖渠 · F/Space落石筑坝/破坝  ｜  P2: IJKL/方向键挖渠 · O/Enter落石筑坝/破坝  ｜  引中央圣泉水浇灌绿洲丰收，用石坝截断对手水源!', FW * 0.5, FH - 17);

      // Opening quick card
      if (state.cardT > 0) {
        c.globalAlpha = clamp(state.cardT / 0.4, 0, 0.95);
        c.fillStyle = 'rgba(22, 41, 71, 0.96)';
        rr(FW * 0.5 - 295, 122, 590, 126, 14);
        c.fill();
        c.strokeStyle = PAL.goldBright;
        c.lineWidth = 2.5;
        c.stroke();
        c.fillStyle = PAL.goldBright;
        c.font = `900 20px ${FONT}`;
        c.fillText('🌴 沙丘灌溉·引水夺绿洲', FW * 0.5, 150);
        c.fillStyle = PAL.cream;
        c.font = `600 15px ${FONT}`;
        c.fillText('① 移动即在沙丘开凿己方水渠，将中央【圣泉】绿松石活水引入干涸绿洲！', FW * 0.5, 182);
        c.fillText('② 灌溉盛开的绿洲持续产出椰枣(+1)，南北【★2皇家藏红花】产量翻倍！', FW * 0.5, 208);
        c.fillText('③ 按 F / O 投下【石闸大坝】截断对手主渠使其枯萎，再按可破坝通水！', FW * 0.5, 232);
        c.globalAlpha = 1;
      }

      // Match over modal
      if (state.phase === 'matchover') {
        const a = clamp(state.overT / 0.35, 0, 1);
        c.fillStyle = `rgba(14, 27, 48, ${0.74 * a})`;
        c.fillRect(0, 0, FW, FH);
        c.save();
        c.globalAlpha = a;
        const cw = 540, ch = 342;
        const cx0 = FW * 0.5 - cw * 0.5, cy0 = FH * 0.5 - ch * 0.5;
        c.fillStyle = PAL.lapisMid;
        rr(cx0, cy0, cw, ch, 16);
        c.fill();
        c.strokeStyle = PAL.goldBright;
        c.lineWidth = 3.5;
        c.stroke();

        c.fillStyle = state.winner === 1 ? PAL.p1Trim : PAL.p2Trim;
        c.font = `900 30px ${FONT}`;
        c.fillText(`P${state.winner} 登基沙漠绿洲之王!`, FW * 0.5, cy0 + 48);
        c.fillStyle = PAL.goldBright;
        c.font = `700 17px ${FONT}`;
        c.fillText(`${state.reason}  (${p1.score} : ${p2.score})`, FW * 0.5, cy0 + 84);

        const rows = [
          ['绿洲丰收总分', p1.score, p2.score],
          ['开凿沙渠段数', p1.stats.canals, p2.stats.canals],
          ['落石筑坝截流', p1.stats.dams, p2.stats.dams],
          ['破坝抢水次数', p1.stats.broken, p2.stats.broken],
        ];
        rows.forEach((row, idx) => {
          const ry = cy0 + 132 + idx * 31;
          c.font = `700 16px ${FONT}`;
          c.textAlign = 'left'; c.fillStyle = PAL.sand; c.fillText(row[0], cx0 + 74, ry);
          c.textAlign = 'center'; c.fillStyle = PAL.p1Trim; c.fillText(String(row[1]), cx0 + 340, ry);
          c.fillStyle = PAL.p2Trim; c.fillText(String(row[2]), cx0 + 455, ry);
        });

        const bw = 205, bh = 46;
        const bx = FW * 0.5 - bw * 0.5, by = cy0 + ch - 70;
        c.fillStyle = PAL.water;
        rr(bx, by, bw, bh, 12);
        c.fill();
        c.strokeStyle = PAL.goldBright;
        c.lineWidth = 2;
        c.stroke();
        c.fillStyle = '#ffffff';
        c.font = `900 20px ${FONT}`;
        c.textAlign = 'center';
        c.fillText('再引清泉', FW * 0.5, by + bh * 0.5 + 1);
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
      if (code === 'KeyF' || code === 'Space') triggerDamAction(state.players[0]);
      else if (code === 'Enter' || code === 'KeyO') triggerDamAction(state.players[1]);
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
