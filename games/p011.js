// p011 - 双人光迹摩托争霸 (2P Tron Lightcycles)
// Visual Style: 1982光迹网格竞技场 (霓虹与幻彩)
// Palette: ['#050814', '#22d3ee', '#fb923c']

export default {
  id: 'p011',
  mount(container, ctx) {
    const { clamp, lerp, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w, H = view.h;

    const PAL = {
      bg: '#050814',
      gridBg: '#070d1f',
      gridLine: 'rgba(34, 211, 238, 0.085)',
      gridMajor: 'rgba(34, 211, 238, 0.19)',
      p1: '#22d3ee',
      p1Glow: '#67e8f9',
      p1Dark: '#0e7490',
      p2: '#fb923c',
      p2Glow: '#fdba74',
      p2Dark: '#c2410c',
      wall: '#6366f1',
      wallGlow: '#a5b4fc',
      white: '#f8fafc',
      gold: '#fde047',
    };

    const COLS = 78;
    const ROWS = 48;
    const WINS_NEEDED = 5;
    const BASE_SPEED = 20;     // cells / sec
    const BOOST_SPEED = 35;    // cells / sec
    const MAX_NITRO = 100;

    // 0: empty, 1: P1 trail, 2: P2 trail, 3: arena obstacle
    let grid = new Uint8Array(COLS * ROWS);
    const heldBoost = { 1: false, 2: false };

    let state = null;
    let particles = [];
    let shockwaves = [];
    let sparks = [];
    let pickups = [];
    let arenaRect = { x: 0, y: 0, w: 0, h: 0, cell: 10 };
    let rematchBtn = { x: 0, y: 0, w: 0, h: 0 };

    function computeLayout() {
      const topBar = clamp(H * 0.145, 68, 92);
      const botBar = clamp(H * 0.095, 42, 58);
      const padX = clamp(W * 0.035, 16, 40);
      const availW = Math.max(200, W - padX * 2);
      const availH = Math.max(140, H - topBar - botBar);
      const cell = Math.max(4, Math.floor(Math.min(availW / COLS, availH / ROWS)));
      const gw = cell * COLS;
      const gh = cell * ROWS;
      arenaRect = {
        x: Math.floor((W - gw) / 2),
        y: Math.floor(topBar + (availH - gh) / 2),
        w: gw,
        h: gh,
        cell,
      };
    }

    function cellIndex(gx, gy) {
      return gy * COLS + gx;
    }

    function cellCenter(gx, gy) {
      return {
        x: arenaRect.x + (gx + 0.5) * arenaRect.cell,
        y: arenaRect.y + (gy + 0.5) * arenaRect.cell,
      };
    }

    function buildObstacles(roundNum) {
      grid.fill(0);
      const mode = (roundNum - 1) % 3;
      const blocks = [];
      if (mode === 1) {
        // Twin central cyber pylons
        const cx = Math.floor(COLS / 2);
        const cy = Math.floor(ROWS / 2);
        blocks.push({ x: cx - 1, y: cy - 12, w: 2, h: 7 });
        blocks.push({ x: cx - 1, y: cy + 5, w: 2, h: 7 });
      } else if (mode === 2) {
        // Four symmetric corner monoliths
        const ox = 16, oy = 11;
        blocks.push({ x: ox, y: oy, w: 3, h: 3 });
        blocks.push({ x: COLS - ox - 3, y: oy, w: 3, h: 3 });
        blocks.push({ x: ox, y: ROWS - oy - 3, w: 3, h: 3 });
        blocks.push({ x: COLS - ox - 3, y: ROWS - oy - 3, w: 3, h: 3 });
      }
      for (const b of blocks) {
        for (let y = b.y; y < b.y + b.h; y++) {
          for (let x = b.x; x < b.x + b.w; x++) {
            if (x >= 0 && x < COLS && y >= 0 && y < ROWS) {
              grid[cellIndex(x, y)] = 3;
            }
          }
        }
      }
      return { mode, blocks };
    }

    function makeCycle(id) {
      const isP1 = id === 1;
      const gx = isP1 ? 11 : COLS - 12;
      const gy = Math.floor(ROWS / 2);
      const dir = isP1 ? { x: 1, y: 0 } : { x: -1, y: 0 };
      return {
        id,
        name: isP1 ? 'P1 青光领航' : 'P2 炽橙猎手',
        color: isP1 ? PAL.p1 : PAL.p2,
        glow: isP1 ? PAL.p1Glow : PAL.p2Glow,
        dark: isP1 ? PAL.p1Dark : PAL.p2Dark,
        gx, gy,
        prevX: gx, prevY: gy,
        dx: dir.x, dy: dir.y,
        queue: [],
        trail: [{ x: gx, y: gy }],
        stepAccum: 0,
        nitro: MAX_NITRO,
        boosting: false,
        exhausted: false,
        grazing: false,
        alive: true,
        score: 0,
      };
    }

    function resetMatch() {
      particles = [];
      shockwaves = [];
      sparks = [];
      pickups = [];
      heldBoost[1] = false;
      heldBoost[2] = false;
      const p1 = makeCycle(1);
      const p2 = makeCycle(2);
      state = {
        phase: 'countdown', // 'countdown' | 'playing' | 'roundover' | 'matchover'
        round: 1,
        countdown: 2.1,
        lastCountNum: 3,
        roundTimer: 0,
        hitStop: 0,
        shake: 0,
        flash: 0,
        pickupTimer: 3.5,
        winner: 0,
        roundWinner: 0, // 0 tie, 1 p1, 2 p2
        roundMsg: '',
        roundSub: '',
        p1,
        p2,
        arenaMode: 0,
        obstacles: [],
      };
      setupRound(1);
      ctx.reportState('playing');
      ctx.reportScore(0);
      updateHud();
    }

    function setupRound(roundNum) {
      particles = [];
      shockwaves = [];
      sparks = [];
      pickups = [];
      const built = buildObstacles(roundNum);
      state.arenaMode = built.mode;
      state.obstacles = built.blocks;

      const s1 = state.p1.score;
      const s2 = state.p2.score;
      state.p1 = makeCycle(1);
      state.p2 = makeCycle(2);
      state.p1.score = s1;
      state.p2.score = s2;

      grid[cellIndex(state.p1.gx, state.p1.gy)] = 1;
      grid[cellIndex(state.p2.gx, state.p2.gy)] = 2;

      state.phase = 'countdown';
      state.countdown = 2.0;
      state.lastCountNum = 3;
      state.roundTimer = 0;
      state.pickupTimer = 3.2;
      state.roundWinner = 0;
      state.roundMsg = '';
      state.roundSub = '';
      updateHud();
    }

    function updateHud() {
      if (!state) return;
      const arenaNames = ['经典网格', '双塔通道', '四象要塞'];
      ctx.setHudInfo(`P1 ${state.p1.score} : ${state.p2.score} P2 · 第${state.round}局 (${arenaNames[state.arenaMode]} · 先胜${WINS_NEEDED}局)`);
    }

    function spawnExplosion(gx, gy, color, glowColor) {
      const pos = cellCenter(gx, gy);
      shockwaves.push({ x: pos.x, y: pos.y, r: 4, maxR: arenaRect.cell * 11, color, life: 0.55, maxLife: 0.55 });
      shockwaves.push({ x: pos.x, y: pos.y, r: 2, maxR: arenaRect.cell * 6, color: PAL.white, life: 0.35, maxLife: 0.35 });
      for (let i = 0; i < 42; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 70 + Math.random() * 340;
        particles.push({
          x: pos.x,
          y: pos.y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          life: 0.45 + Math.random() * 0.55,
          maxLife: 1.0,
          size: 2 + Math.random() * 4,
          color: i % 3 === 0 ? PAL.white : (i % 2 === 0 ? glowColor : color),
        });
      }
    }

    function spawnTrailSpark(gx, gy, color, dirX, dirY) {
      const pos = cellCenter(gx, gy);
      const a = Math.atan2(-dirY, -dirX) + (Math.random() - 0.5) * 1.1;
      const spd = 65 + Math.random() * 140;
      sparks.push({
        x: pos.x,
        y: pos.y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        life: 0.18 + Math.random() * 0.16,
        maxLife: 0.34,
        color,
      });
    }

    function spawnPickup() {
      if (pickups.length >= 2) return;
      for (let tries = 0; tries < 40; tries++) {
        const gx = 6 + Math.floor(Math.random() * (COLS - 12));
        const gy = 5 + Math.floor(Math.random() * (ROWS - 10));
        if (grid[cellIndex(gx, gy)] !== 0) continue;
        if (pickups.some(p => Math.abs(p.gx - gx) + Math.abs(p.gy - gy) < 8)) continue;
        pickups.push({ gx, gy, pulse: Math.random() * Math.PI * 2 });
        ctx.audio.playTone(680, 0.08, 'sine', 0.15, 1080);
        return;
      }
    }

    function queueTurn(cycle, nx, ny) {
      if (!cycle || !cycle.alive) return;
      const last = cycle.queue.length > 0 ? cycle.queue[cycle.queue.length - 1] : { x: cycle.dx, y: cycle.dy };
      // Prevent 180-degree self-collision or duplicate
      if ((nx === last.x && ny === last.y) || (nx === -last.x && ny === -last.y)) return;
      if (cycle.queue.length < 2) {
        cycle.queue.push({ x: nx, y: ny });
      } else {
        cycle.queue[1] = { x: nx, y: ny };
      }
    }

    function isGrazingWall(cycle) {
      const opp = cycle.id === 1 ? 2 : 1;
      const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      for (const [ox, oy] of dirs) {
        const tx = cycle.gx + ox;
        const ty = cycle.gy + oy;
        if (tx >= 0 && tx < COLS && ty >= 0 && ty < ROWS) {
          if (grid[cellIndex(tx, ty)] === opp) return true;
        }
      }
      return false;
    }

    function resolveCrash(p1Dead, p2Dead) {
      state.hitStop = 0.15;
      state.shake = 14;
      state.flash = 0.55;
      ctx.audio.sfx('explosion');

      if (p1Dead) {
        state.p1.alive = false;
        spawnExplosion(state.p1.gx, state.p1.gy, PAL.p1, PAL.p1Glow);
      }
      if (p2Dead) {
        state.p2.alive = false;
        spawnExplosion(state.p2.gx, state.p2.gy, PAL.p2, PAL.p2Glow);
      }

      if (p1Dead && p2Dead) {
        state.roundWinner = 0;
        state.roundMsg = '双车同归于尽!';
        state.roundSub = '本局平局 · 双方均不得分';
      } else if (p2Dead) {
        state.p1.score += 1;
        state.roundWinner = 1;
        state.roundMsg = 'P1 青光封锁制胜!';
        state.roundSub = 'P2 撞毁于能量光墙';
        ctx.audio.sfx('score', 'retro');
      } else {
        state.p2.score += 1;
        state.roundWinner = 2;
        state.roundMsg = 'P2 炽橙封锁制胜!';
        state.roundSub = 'P1 撞毁于能量光墙';
        ctx.audio.sfx('score', 'retro');
      }

      ctx.reportScore(Math.max(state.p1.score, state.p2.score));
      updateHud();

      if (state.p1.score >= WINS_NEEDED || state.p2.score >= WINS_NEEDED) {
        state.phase = 'matchover';
        state.winner = state.p1.score >= WINS_NEEDED ? 1 : 2;
        ctx.reportState('won');
        ctx.setTimeout(() => ctx.audio.sfx('win', 'retro'), 220);
      } else {
        state.phase = 'roundover';
        state.roundTimer = 1.95;
      }
    }

    function stepPlaying(dt) {
      // Spawn energy discs
      state.pickupTimer -= dt;
      if (state.pickupTimer <= 0) {
        spawnPickup();
        state.pickupTimer = 4.6 + Math.random() * 2.5;
      }

      // Update nitro & speed for both cycles
      for (const cyc of [state.p1, state.p2]) {
        const wantBoost = heldBoost[cyc.id];
        if (wantBoost && !cyc.exhausted && cyc.nitro > 0) {
          cyc.boosting = true;
          cyc.nitro = Math.max(0, cyc.nitro - 52 * dt);
          if (cyc.nitro <= 0.1) {
            cyc.exhausted = true;
            cyc.boosting = false;
          }
          if (Math.random() < 0.65) spawnTrailSpark(cyc.gx, cyc.gy, cyc.glow, cyc.dx, cyc.dy);
        } else {
          cyc.boosting = false;
          const grazeBonus = cyc.grazing ? 34 : 0;
          cyc.nitro = Math.min(MAX_NITRO, cyc.nitro + (16 + grazeBonus) * dt);
          if (cyc.exhausted && cyc.nitro >= 24) cyc.exhausted = false;
          if (cyc.grazing && Math.random() < 0.45) spawnTrailSpark(cyc.gx, cyc.gy, PAL.gold, cyc.dx, cyc.dy);
        }
        const spd = cyc.boosting ? BOOST_SPEED : BASE_SPEED;
        cyc.stepAccum += spd * dt;
      }

      // Advance grid steps safely in small substeps so simultaneous collisions are fair
      let guard = 0;
      while ((state.p1.stepAccum >= 1 || state.p2.stepAccum >= 1) && guard++ < 6) {
        const move1 = state.p1.stepAccum >= 1;
        const move2 = state.p2.stepAccum >= 1;
        let next1 = null;
        let next2 = null;

        if (move1) {
          state.p1.stepAccum -= 1;
          if (state.p1.queue.length > 0) {
            const turn = state.p1.queue.shift();
            state.p1.dx = turn.x;
            state.p1.dy = turn.y;
            ctx.audio.playTone(540, 0.032, 'square', 0.11, 660);
          }
          state.p1.prevX = state.p1.gx;
          state.p1.prevY = state.p1.gy;
          next1 = { x: state.p1.gx + state.p1.dx, y: state.p1.gy + state.p1.dy };
        }

        if (move2) {
          state.p2.stepAccum -= 1;
          if (state.p2.queue.length > 0) {
            const turn = state.p2.queue.shift();
            state.p2.dx = turn.x;
            state.p2.dy = turn.y;
            ctx.audio.playTone(420, 0.032, 'square', 0.11, 510);
          }
          state.p2.prevX = state.p2.gx;
          state.p2.prevY = state.p2.gy;
          next2 = { x: state.p2.gx + state.p2.dx, y: state.p2.gy + state.p2.dy };
        }

        const outOfBounds = (p) => p.x < 0 || p.x >= COLS || p.y < 0 || p.y >= ROWS;
        let dead1 = false;
        let dead2 = false;

        // Head-on same-cell collision check
        if (next1 && next2 && next1.x === next2.x && next1.y === next2.y) {
          state.p1.gx = next1.x; state.p1.gy = next1.y;
          state.p2.gx = next2.x; state.p2.gy = next2.y;
          dead1 = true;
          dead2 = true;
        } else {
          if (next1) {
            if (outOfBounds(next1) || grid[cellIndex(next1.x, next1.y)] !== 0) {
              dead1 = true;
            }
          }
          if (next2) {
            if (outOfBounds(next2) || grid[cellIndex(next2.x, next2.y)] !== 0) {
              dead2 = true;
            }
          }
        }

        if (dead1 || dead2) {
          if (next1 && !outOfBounds(next1)) { state.p1.gx = next1.x; state.p1.gy = next1.y; }
          if (next2 && !outOfBounds(next2)) { state.p2.gx = next2.x; state.p2.gy = next2.y; }
          resolveCrash(dead1, dead2);
          return;
        }

        // Commit valid steps
        if (next1) {
          state.p1.gx = next1.x;
          state.p1.gy = next1.y;
          grid[cellIndex(next1.x, next1.y)] = 1;
          state.p1.trail.push({ x: next1.x, y: next1.y });
          state.p1.grazing = isGrazingWall(state.p1);
          checkPickup(state.p1);
        }
        if (next2) {
          state.p2.gx = next2.x;
          state.p2.gy = next2.y;
          grid[cellIndex(next2.x, next2.y)] = 2;
          state.p2.trail.push({ x: next2.x, y: next2.y });
          state.p2.grazing = isGrazingWall(state.p2);
          checkPickup(state.p2);
        }
      }
    }

    function checkPickup(cyc) {
      for (let i = pickups.length - 1; i >= 0; i--) {
        const p = pickups[i];
        if (Math.abs(cyc.gx - p.gx) <= 1 && Math.abs(cyc.gy - p.gy) <= 1) {
          pickups.splice(i, 1);
          cyc.nitro = Math.min(MAX_NITRO, cyc.nitro + 50);
          cyc.exhausted = false;
          const pos = cellCenter(p.gx, p.gy);
          shockwaves.push({ x: pos.x, y: pos.y, r: 3, maxR: arenaRect.cell * 4.5, color: PAL.gold, life: 0.32, maxLife: 0.32 });
          ctx.audio.sfx('coin', 'retro');
        }
      }
    }

    // Input Handling (supports e.code + case-insensitive e.key for CapsLock/IME resilience)
    ctx.onKey((e) => {
      const code = e.code || '';
      const key = (e.key || '').toLowerCase();

      if (code.startsWith('Arrow') || code === 'Space' || key === ' ') {
        e.preventDefault();
      }

      if (code === 'ShiftLeft' || (key === 'shift' && e.location === 1)) {
        if (!heldBoost[1] && state?.phase === 'playing' && state.p1.nitro > 5 && !state.p1.exhausted) {
          ctx.audio.playTone(320, 0.1, 'sawtooth', 0.12, 620);
        }
        heldBoost[1] = true;
        return;
      }
      if (code === 'ShiftRight' || (key === 'shift' && e.location === 2)) {
        if (!heldBoost[2] && state?.phase === 'playing' && state.p2.nitro > 5 && !state.p2.exhausted) {
          ctx.audio.playTone(260, 0.1, 'sawtooth', 0.12, 540);
        }
        heldBoost[2] = true;
        return;
      }

      if (e.repeat) return;

      if (state?.phase === 'matchover' && (code === 'Space' || code === 'Enter' || code === 'KeyR' || key === 'r')) {
        ctx.audio.sfx('click', 'retro');
        resetMatch();
        return;
      }
      if (state?.phase === 'roundover' && (code === 'Space' || code === 'Enter')) {
        state.round += 1;
        setupRound(state.round);
        return;
      }

      if (!state || (state.phase !== 'playing' && state.phase !== 'countdown')) return;

      // P1: WASD
      if (code === 'KeyW' || key === 'w') queueTurn(state.p1, 0, -1);
      else if (code === 'KeyS' || key === 's') queueTurn(state.p1, 0, 1);
      else if (code === 'KeyA' || key === 'a') queueTurn(state.p1, -1, 0);
      else if (code === 'KeyD' || key === 'd') queueTurn(state.p1, 1, 0);

      // P2: Arrow Keys
      if (code === 'ArrowUp' || key === 'arrowup') queueTurn(state.p2, 0, -1);
      else if (code === 'ArrowDown' || key === 'arrowdown') queueTurn(state.p2, 0, 1);
      else if (code === 'ArrowLeft' || key === 'arrowleft') queueTurn(state.p2, -1, 0);
      else if (code === 'ArrowRight' || key === 'arrowright') queueTurn(state.p2, 1, 0);
    }, 'keydown');

    ctx.onKey((e) => {
      const code = e.code || '';
      const key = (e.key || '').toLowerCase();
      if (code === 'ShiftLeft' || (key === 'shift' && e.location === 1)) heldBoost[1] = false;
      if (code === 'ShiftRight' || (key === 'shift' && e.location === 2)) heldBoost[2] = false;
    }, 'keyup');

    const onPointerDown = (e) => {
      if (!state || state.phase !== 'matchover') return;
      const rect = view.canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      if (mx >= rematchBtn.x && mx <= rematchBtn.x + rematchBtn.w && my >= rematchBtn.y && my <= rematchBtn.y + rematchBtn.h) {
        ctx.audio.sfx('click', 'retro');
        resetMatch();
      }
    };
    view.canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => view.canvas.removeEventListener('pointerdown', onPointerDown));

    ctx.onResize(() => {
      const s = view.resize();
      W = s.w;
      H = s.h;
      computeLayout();
    });

    // Drawing Helpers
    function drawKeycap(x, y, label, accent) {
      c.save();
      c.font = 'bold 11px monospace';
      const tw = c.measureText(label).width;
      const bw = Math.max(22, tw + 12);
      const bh = 20;
      c.fillStyle = 'rgba(10, 18, 38, 0.92)';
      c.strokeStyle = accent;
      c.lineWidth = 1.2;
      c.beginPath();
      c.roundRect(x, y, bw, bh, 4);
      c.fill();
      c.stroke();
      c.fillStyle = PAL.white;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(label, x + bw / 2, y + bh / 2 + 0.5);
      c.restore();
      return bw;
    }

    function drawBackground(t) {
      // Deep obsidian space + subtle retro CRT scanlines
      c.fillStyle = PAL.bg;
      c.fillRect(0, 0, W, H);

      // Ambient dual neon radial glow on left (cyan) and right (orange)
      const g1 = c.createRadialGradient(W * 0.16, H * 0.5, 10, W * 0.16, H * 0.5, W * 0.48);
      g1.addColorStop(0, 'rgba(34, 211, 238, 0.08)');
      g1.addColorStop(1, 'rgba(5, 8, 20, 0)');
      c.fillStyle = g1;
      c.fillRect(0, 0, W, H);

      const g2 = c.createRadialGradient(W * 0.84, H * 0.5, 10, W * 0.84, H * 0.5, W * 0.48);
      g2.addColorStop(0, 'rgba(251, 146, 60, 0.08)');
      g2.addColorStop(1, 'rgba(5, 8, 20, 0)');
      c.fillStyle = g2;
      c.fillRect(0, 0, W, H);

      // Arena interior
      const { x, y, w, h, cell } = arenaRect;
      c.fillStyle = PAL.gridBg;
      c.fillRect(x, y, w, h);

      // Minor & Major Tron Grid lines
      c.lineWidth = 1;
      c.strokeStyle = PAL.gridLine;
      c.beginPath();
      for (let gx = 0; gx <= COLS; gx += 2) {
        const px = x + gx * cell + 0.5;
        c.moveTo(px, y);
        c.lineTo(px, y + h);
      }
      for (let gy = 0; gy <= ROWS; gy += 2) {
        const py = y + gy * cell + 0.5;
        c.moveTo(x, py);
        c.lineTo(x + w, py);
      }
      c.stroke();

      c.strokeStyle = PAL.gridMajor;
      c.beginPath();
      for (let gx = 0; gx <= COLS; gx += 6) {
        const px = x + gx * cell + 0.5;
        c.moveTo(px, y);
        c.lineTo(px, y + h);
      }
      for (let gy = 0; gy <= ROWS; gy += 6) {
        const py = y + gy * cell + 0.5;
        c.moveTo(x, py);
        c.lineTo(x + w, py);
      }
      c.stroke();

      // Subtle center radar ring
      const cx = x + w / 2, cy = y + h / 2;
      c.save();
      c.strokeStyle = `rgba(34, 211, 238, ${0.12 + Math.sin(t * 2.2) * 0.04})`;
      c.lineWidth = 1.5;
      c.beginPath();
      c.arc(cx, cy, Math.min(w, h) * 0.22, 0, Math.PI * 2);
      c.stroke();
      c.restore();

      // Glowing arena perimeter border + corner brackets
      c.save();
      c.shadowColor = PAL.p1;
      c.shadowBlur = 14;
      c.strokeStyle = 'rgba(103, 232, 249, 0.72)';
      c.lineWidth = 2;
      c.strokeRect(x - 1, y - 1, w + 2, h + 2);
      c.restore();

      // Corner laser brackets
      const br = 16;
      c.strokeStyle = PAL.white;
      c.lineWidth = 2.5;
      const corners = [
        [x - 4, y - 4, 1, 1],
        [x + w + 4, y - 4, -1, 1],
        [x - 4, y + h + 4, 1, -1],
        [x + w + 4, y + h + 4, -1, -1],
      ];
      for (const [cx0, cy0, sx, sy] of corners) {
        c.beginPath();
        c.moveTo(cx0, cy0 + sy * br);
        c.lineTo(cx0, cy0);
        c.lineTo(cx0 + sx * br, cy0);
        c.stroke();
      }
    }

    function drawObstacles(t) {
      const { x, y, cell } = arenaRect;
      for (const b of state.obstacles) {
        const bx = x + b.x * cell;
        const by = y + b.y * cell;
        const bw = b.w * cell;
        const bh = b.h * cell;
        c.save();
        c.fillStyle = 'rgba(99, 102, 241, 0.28)';
        c.fillRect(bx, by, bw, bh);
        c.shadowColor = PAL.wallGlow;
        c.shadowBlur = 10 + Math.sin(t * 4) * 3;
        c.strokeStyle = PAL.wallGlow;
        c.lineWidth = 2;
        c.strokeRect(bx + 1, by + 1, bw - 2, bh - 2);
        // Diagonal hazard hash
        c.strokeStyle = 'rgba(165, 180, 252, 0.38)';
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(bx, by);
        c.lineTo(bx + bw, by + bh);
        c.moveTo(bx + bw, by);
        c.lineTo(bx, by + bh);
        c.stroke();
        c.restore();
      }
    }

    function drawPickups(t) {
      for (const p of pickups) {
        const pos = cellCenter(p.gx, p.gy);
        const r = arenaRect.cell * (0.75 + Math.sin(t * 6 + p.pulse) * 0.16);
        c.save();
        c.translate(pos.x, pos.y);
        c.rotate(t * 2.5 + p.pulse);
        c.shadowColor = PAL.gold;
        c.shadowBlur = 14;
        c.strokeStyle = PAL.gold;
        c.lineWidth = 2;
        c.strokeRect(-r * 0.7, -r * 0.7, r * 1.4, r * 1.4);
        c.fillStyle = PAL.white;
        c.beginPath();
        c.arc(0, 0, r * 0.32, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }
    }

    function drawCycleAndTrail(cyc) {
      const { x, y, cell } = arenaRect;
      const frac = state.phase === 'playing' && cyc.alive ? clamp(cyc.stepAccum, 0, 1) : 0;
      const kPre = cyc.id === 1 ? 'p1' : 'p2';
      const rawHeadX = x + (cyc.gx + cyc.dx * frac + 0.5) * cell;
      const rawHeadY = y + (cyc.gy + cyc.dy * frac + 0.5) * cell;
      const headX = ctx.smoothNet ? ctx.smoothNet(kPre + 'x', rawHeadX, 7.5, 180) : rawHeadX;
      const headY = ctx.smoothNet ? ctx.smoothNet(kPre + 'y', rawHeadY, 7.5, 180) : rawHeadY;

      // Draw continuous glowing ribbon trail
      if (cyc.trail.length > 0) {
        c.save();
        c.lineCap = 'square';
        c.lineJoin = 'miter';

        // Outer neon bloom
        c.shadowColor = cyc.color;
        c.shadowBlur = cyc.boosting ? 20 : 12;
        c.strokeStyle = cyc.color;
        c.lineWidth = Math.max(3, cell * 0.62);
        c.beginPath();
        const p0 = cyc.trail[0];
        c.moveTo(x + (p0.x + 0.5) * cell, y + (p0.y + 0.5) * cell);
        for (let i = 1; i < cyc.trail.length; i++) {
          const pt = cyc.trail[i];
          c.lineTo(x + (pt.x + 0.5) * cell, y + (pt.y + 0.5) * cell);
        }
        if (cyc.alive) c.lineTo(headX, headY);
        c.stroke();

        // Bright plasma core
        c.shadowBlur = 0;
        c.strokeStyle = cyc.boosting ? PAL.white : cyc.glow;
        c.lineWidth = Math.max(1.5, cell * 0.24);
        c.stroke();
        c.restore();
      }

      if (!cyc.alive) return;

      // Draw sleek 1982 Lightcycle chassis
      c.save();
      c.translate(headX, headY);
      c.rotate(Math.atan2(cyc.dy, cyc.dx));
      const len = cell * 1.45;
      const wid = cell * 0.85;

      if (cyc.boosting) {
        // Nitro jet plume
        c.fillStyle = PAL.white;
        c.shadowColor = cyc.glow;
        c.shadowBlur = 16;
        c.beginPath();
        c.moveTo(-len * 0.5, -wid * 0.35);
        c.lineTo(-len * 1.35 - Math.random() * 5, 0);
        c.lineTo(-len * 0.5, wid * 0.35);
        c.closePath();
        c.fill();
      }

      c.shadowColor = cyc.glow;
      c.shadowBlur = 14;
      c.fillStyle = PAL.bg;
      c.strokeStyle = PAL.white;
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(len * 0.62, 0);
      c.lineTo(len * 0.12, -wid * 0.52);
      c.lineTo(-len * 0.55, -wid * 0.42);
      c.lineTo(-len * 0.55, wid * 0.42);
      c.lineTo(len * 0.12, wid * 0.52);
      c.closePath();
      c.fill();
      c.stroke();

      // Cockpit visor stripe
      c.fillStyle = cyc.color;
      c.beginPath();
      c.moveTo(len * 0.42, 0);
      c.lineTo(0, -wid * 0.26);
      c.lineTo(-len * 0.22, 0);
      c.lineTo(0, wid * 0.26);
      c.closePath();
      c.fill();

      // Graze electricity halo
      if (cyc.grazing) {
        c.strokeStyle = PAL.gold;
        c.lineWidth = 1.5;
        c.beginPath();
        c.arc(0, 0, cell * 1.15, 0, Math.PI * 2);
        c.stroke();
      }
      c.restore();
    }

    function drawTopHUD() {
      const barH = arenaRect.y - 10;
      const midX = W / 2;

      // Score panel center
      c.save();
      c.fillStyle = 'rgba(7, 13, 31, 0.88)';
      c.strokeStyle = 'rgba(34, 211, 238, 0.32)';
      c.lineWidth = 1.2;
      const centerW = 148;
      c.beginPath();
      c.roundRect(midX - centerW / 2, 10, centerW, Math.max(46, barH - 12), 10);
      c.fill();
      c.stroke();

      c.font = 'bold 26px "Orbitron", ui-monospace, monospace';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = PAL.p1;
      c.fillText(String(state.p1.score), midX - 38, 32);
      c.fillStyle = 'rgba(248, 250, 252, 0.55)';
      c.font = 'bold 18px monospace';
      c.fillText(':', midX, 31);
      c.fillStyle = PAL.p2;
      c.font = 'bold 26px "Orbitron", ui-monospace, monospace';
      c.fillText(String(state.p2.score), midX + 38, 32);

      c.fillStyle = 'rgba(203, 213, 225, 0.72)';
      c.font = '11px system-ui, sans-serif';
      c.fillText(`第 ${state.round} 局 · 先胜 ${WINS_NEEDED} 局`, midX, Math.min(54, barH - 11));

      // Draw P1 & P2 panels (name, round pips, nitro gauge)
      const sideW = Math.min(250, Math.max(125, midX - centerW / 2 - arenaRect.x - 16));

      // P1 Left
      drawPlayerPanel(arenaRect.x, 12, sideW, state.p1, false);
      // P2 Right
      drawPlayerPanel(arenaRect.x + arenaRect.w - sideW, 12, sideW, state.p2, true);
      c.restore();
    }

    function drawPlayerPanel(px, py, pw, cyc, alignRight) {
      c.save();
      c.textAlign = alignRight ? 'right' : 'left';
      c.textBaseline = 'top';
      c.font = 'bold 14px system-ui, sans-serif';
      c.fillStyle = cyc.color;
      c.fillText(cyc.name, alignRight ? px + pw : px, py);

      // Round win pips
      const pipR = 4.5;
      const pipGap = 13;
      for (let i = 0; i < WINS_NEEDED; i++) {
        const cx = alignRight ? (px + pw - i * pipGap - pipR) : (px + i * pipGap + pipR);
        const cy = py + 24;
        c.beginPath();
        c.arc(cx, cy, pipR, 0, Math.PI * 2);
        if (i < cyc.score) {
          c.fillStyle = cyc.color;
          c.shadowColor = cyc.color;
          c.shadowBlur = 8;
          c.fill();
          c.shadowBlur = 0;
        } else {
          c.strokeStyle = 'rgba(148, 163, 184, 0.45)';
          c.lineWidth = 1.2;
          c.stroke();
        }
      }

      // Nitro bar
      const barY = py + 36;
      const barH = 9;
      c.fillStyle = 'rgba(15, 23, 42, 0.9)';
      c.strokeStyle = cyc.exhausted ? '#ef4444' : 'rgba(148, 163, 184, 0.35)';
      c.lineWidth = 1;
      c.beginPath();
      c.roundRect(px, barY, pw, barH, 4);
      c.fill();
      c.stroke();

      const fillW = Math.max(0, (pw - 2) * (cyc.nitro / MAX_NITRO));
      c.fillStyle = cyc.exhausted ? '#ef4444' : (cyc.grazing ? PAL.gold : cyc.color);
      const fx = alignRight ? px + pw - 1 - fillW : px + 1;
      c.beginPath();
      c.roundRect(fx, barY + 1, fillW, barH - 2, 3);
      c.fill();

      c.font = '10px monospace';
      c.fillStyle = cyc.grazing ? PAL.gold : 'rgba(226, 232, 240, 0.72)';
      const tag = cyc.grazing ? '⚡ 贴墙充能!' : (cyc.boosting ? 'NITRO 加速中' : 'NITRO');
      c.fillText(tag, alignRight ? px + pw : px, barY + 12);
      c.restore();
    }

    function drawBottomControls() {
      const y = arenaRect.y + arenaRect.h + Math.max(10, (H - (arenaRect.y + arenaRect.h) - 20) / 2);
      // P1 Left
      let x1 = arenaRect.x;
      c.font = 'bold 12px system-ui, sans-serif';
      c.fillStyle = PAL.p1;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText('P1', x1, y + 10);
      x1 += 24;
      x1 += drawKeycap(x1, y, 'WASD', PAL.p1) + 6;
      x1 += drawKeycap(x1, y, '左Shift 氮气', PAL.p1) + 6;

      // Center tip
      if (W > 640) {
        c.fillStyle = 'rgba(148, 163, 184, 0.72)';
        c.font = '11px system-ui, sans-serif';
        c.textAlign = 'center';
        c.fillText('贴近敌方光墙可快速充能 · 拾取金核+50氮气', W / 2, y + 10);
      }

      // P2 Right
      const k2b = '右Shift 氮气';
      const k2a = 'IKJL';
      c.font = 'bold 11px monospace';
      const w2b = Math.max(22, c.measureText(k2b).width + 12);
      const w2a = Math.max(22, c.measureText(k2a).width + 12);
      let x2 = arenaRect.x + arenaRect.w - w2b;
      drawKeycap(x2, y, k2b, PAL.p2);
      x2 -= (w2a + 6);
      drawKeycap(x2, y, k2a, PAL.p2);
      c.font = 'bold 12px system-ui, sans-serif';
      c.fillStyle = PAL.p2;
      c.textAlign = 'right';
      c.fillText('P2', x2 - 8, y + 10);
    }

    function drawOverlays(t) {
      const cx = arenaRect.x + arenaRect.w / 2;
      const cy = arenaRect.y + arenaRect.h / 2;

      if (state.phase === 'countdown') {
        const num = Math.ceil(state.countdown * 1.5);
        const label = num > 0 ? String(Math.min(3, num)) : 'GO!';
        const frac = (state.countdown * 1.5) % 1;
        c.save();
        c.fillStyle = 'rgba(5, 8, 20, 0.42)';
        c.fillRect(arenaRect.x, arenaRect.y, arenaRect.w, arenaRect.h);
        c.strokeStyle = PAL.p1;
        c.lineWidth = 3;
        c.shadowColor = PAL.p1;
        c.shadowBlur = 18;
        c.beginPath();
        c.arc(cx, cy, 38 + (1 - frac) * 26, 0, Math.PI * 2);
        c.stroke();

        c.font = 'bold 58px "Orbitron", monospace';
        c.fillStyle = PAL.white;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(label, cx, cy);
        c.font = 'bold 13px system-ui, sans-serif';
        c.fillStyle = PAL.p1Glow;
        c.fillText(`ROUND ${state.round} · 准备切入光迹网格`, cx, cy + 56);
        c.restore();
      } else if (state.phase === 'roundover') {
        const accent = state.roundWinner === 1 ? PAL.p1 : (state.roundWinner === 2 ? PAL.p2 : PAL.gold);
        c.save();
        const bw = Math.min(380, arenaRect.w * 0.76);
        const bh = 104;
        c.fillStyle = 'rgba(5, 8, 20, 0.86)';
        c.strokeStyle = accent;
        c.lineWidth = 2.2;
        c.shadowColor = accent;
        c.shadowBlur = 18;
        c.beginPath();
        c.roundRect(cx - bw / 2, cy - bh / 2, bw, bh, 12);
        c.fill();
        c.stroke();

        c.shadowBlur = 0;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.font = 'bold 26px system-ui, sans-serif';
        c.fillStyle = accent;
        c.fillText(state.roundMsg, cx, cy - 14);
        c.font = '13px system-ui, sans-serif';
        c.fillStyle = PAL.white;
        c.fillText(state.roundSub, cx, cy + 20);
        c.restore();
      } else if (state.phase === 'matchover') {
        const winColor = state.winner === 1 ? PAL.p1 : PAL.p2;
        const winTitle = state.winner === 1 ? 'P1 青光领航 · 称霸网格!' : 'P2 炽橙猎手 · 称霸网格!';
        c.save();
        c.fillStyle = 'rgba(5, 8, 20, 0.78)';
        c.fillRect(0, 0, W, H);

        const bw = Math.min(440, W * 0.84);
        const bh = 228;
        c.fillStyle = '#091126';
        c.strokeStyle = winColor;
        c.lineWidth = 3;
        c.shadowColor = winColor;
        c.shadowBlur = 24;
        c.beginPath();
        c.roundRect(W / 2 - bw / 2, H / 2 - bh / 2, bw, bh, 16);
        c.fill();
        c.stroke();
        c.shadowBlur = 0;

        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.font = 'bold 12px monospace';
        c.fillStyle = 'rgba(203, 213, 225, 0.75)';
        c.fillText('1982 TRON LIGHTCYCLE CHAMPION', W / 2, H / 2 - 76);

        c.font = 'bold 28px system-ui, sans-serif';
        c.fillStyle = winColor;
        c.fillText(winTitle, W / 2, H / 2 - 38);

        c.font = 'bold 34px "Orbitron", monospace';
        c.fillStyle = PAL.p1;
        c.fillText(String(state.p1.score), W / 2 - 44, H / 2 + 12);
        c.fillStyle = PAL.white;
        c.font = 'bold 22px monospace';
        c.fillText(':', W / 2, H / 2 + 10);
        c.fillStyle = PAL.p2;
        c.font = 'bold 34px "Orbitron", monospace';
        c.fillText(String(state.p2.score), W / 2 + 44, H / 2 + 12);

        // Rematch Button
        const btnW = 190, btnH = 44;
        const bx = W / 2 - btnW / 2;
        const by = H / 2 + 52;
        rematchBtn = { x: bx, y: by, w: btnW, h: btnH };
        const pulse = 0.85 + Math.sin(t * 5) * 0.15;
        c.fillStyle = winColor;
        c.globalAlpha = pulse;
        c.beginPath();
        c.roundRect(bx, by, btnW, btnH, 10);
        c.fill();
        c.globalAlpha = 1;
        c.fillStyle = PAL.bg;
        c.font = 'bold 16px system-ui, sans-serif';
        c.fillText('⚡ 再战一局 (Space)', W / 2, by + btnH / 2 + 1);
        c.restore();
      }

      // Subtle CRT scanlines across whole screen
      c.fillStyle = 'rgba(0, 0, 0, 0.14)';
      for (let sy = 0; sy < H; sy += 4) {
        c.fillRect(0, sy, W, 1);
      }
    }

    function updateParticles(dt) {
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= Math.pow(0.18, dt);
        p.vy *= Math.pow(0.18, dt);
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.life -= dt;
        if (s.life <= 0) sparks.splice(i, 1);
      }
      for (let i = shockwaves.length - 1; i >= 0; i--) {
        const sw = shockwaves[i];
        sw.life -= dt;
        const p = 1 - sw.life / sw.maxLife;
        sw.r = lerp(4, sw.maxR, 1 - Math.pow(1 - p, 3));
        if (sw.life <= 0) shockwaves.splice(i, 1);
      }
    }

    function drawParticles() {
      for (const sw of shockwaves) {
        const alpha = clamp(sw.life / sw.maxLife, 0, 1);
        c.save();
        c.globalAlpha = alpha;
        c.strokeStyle = sw.color;
        c.lineWidth = 3 * alpha + 1;
        c.shadowColor = sw.color;
        c.shadowBlur = 12;
        c.beginPath();
        c.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
        c.stroke();
        c.restore();
      }
      for (const p of particles) {
        const alpha = clamp(p.life / p.maxLife, 0, 1);
        c.save();
        c.globalAlpha = alpha;
        c.fillStyle = p.color;
        c.shadowColor = p.color;
        c.shadowBlur = 8;
        c.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
        c.restore();
      }
      for (const s of sparks) {
        const alpha = clamp(s.life / s.maxLife, 0, 1);
        c.save();
        c.globalAlpha = alpha;
        c.fillStyle = s.color;
        c.fillRect(s.x - 1.5, s.y - 1.5, 3, 3);
        c.restore();
      }
    }

    computeLayout();
    resetMatch();

    ctx.raf((dt, t) => {
      if (state.hitStop > 0) {
        state.hitStop -= dt;
      } else {
        if (state.phase === 'countdown') {
          state.countdown -= dt;
          const n = Math.ceil(state.countdown * 1.5);
          if (n < state.lastCountNum && n > 0) {
            state.lastCountNum = n;
            ctx.audio.playTone(440 + (3 - n) * 120, 0.09, 'square', 0.16);
          }
          if (state.countdown <= 0) {
            state.phase = 'playing';
            ctx.audio.playTone(880, 0.18, 'square', 0.22, 1180);
          }
        } else if (state.phase === 'playing') {
          stepPlaying(dt);
        } else if (state.phase === 'roundover') {
          state.roundTimer -= dt;
          if (state.roundTimer <= 0) {
            state.round += 1;
            setupRound(state.round);
          }
        }
        updateParticles(dt);
      }

      if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 36);
      if (state.flash > 0) state.flash = Math.max(0, state.flash - dt * 2.2);

      c.save();
      if (state.shake > 0.2) {
        c.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
      }
      drawBackground(t);
      drawObstacles(t);
      drawPickups(t);
      drawCycleAndTrail(state.p1);
      drawCycleAndTrail(state.p2);
      drawParticles();
      c.restore();

      if (state.flash > 0.01) {
        c.fillStyle = `rgba(255, 255, 255, ${state.flash * 0.35})`;
        c.fillRect(0, 0, W, H);
      }

      drawTopHUD();
      drawBottomControls();
      drawOverlays(t);
    });

    return {
      restart() {
        resetMatch();
      },
      destroy() {},
    };
  },
};
