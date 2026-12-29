// p032 - 双人藏宝图迷宫赛 (2P Treasure Maze Race)
// Visual Style: 古代羊皮藏宝图 (古典与桌游 / Ancient Parchment Treasure Map)
// Palette: ['#e9d8b4', '#9a3412', '#1e3a5f']

export default {
  id: 'p032',
  mount(container, ctx) {
    const { clamp, lerp, dist, createSeededRng, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;

    const PAL = {
      parchment: '#e9d8b4',
      parchmentLight: '#f6ebd0',
      parchmentDark: '#c9ae7a',
      wallFill: '#4e341e',
      wallTop: '#6c492c',
      wallBorder: '#2e1d10',
      ink: '#2d1e12',
      inkSoft: 'rgba(45, 30, 18, 0.55)',
      p1: '#9a3412',
      p1Bright: '#dc4a1c',
      p1Tint: '#fed7aa',
      p2: '#1e3a5f',
      p2Bright: '#2c5b96',
      p2Tint: '#bfdbfe',
      gold: '#d49b1a',
      goldBright: '#fcd34d',
      goldDeep: '#854d0e',
      waxCream: '#fff7e6',
    };

    const COLS = 19;
    const ROWS = 13;
    const CENTER_C = 9;
    const CENTER_R = 6;
    const RELICS_NEEDED = 5;
    const TARGET_WINS = 2; // BO3 (三局两胜)
    const FOG_CD = 5.2;
    const FOG_DUR = 3.8;
    const FOG_RADIUS_CELLS = 3.35;

    const held = new Set();
    let rematchRect = { x: 0, y: 0, w: 0, h: 0 };
    let hoverRematch = false;

    const layout = { ox: 0, oy: 0, cell: 32, mapW: 0, mapH: 0 };
    function computeLayout() {
      const topPad = 76;
      const botPad = 42;
      const sidePad = 26;
      const availW = Math.max(260, W - sidePad * 2);
      const availH = Math.max(180, H - topPad - botPad);
      layout.cell = Math.floor(Math.min(availW / COLS, availH / ROWS));
      layout.mapW = layout.cell * COLS;
      layout.mapH = layout.cell * ROWS;
      layout.ox = Math.floor((W - layout.mapW) / 2);
      layout.oy = Math.floor(topPad + (availH - layout.mapH) / 2);
    }

    function cellCenter(col, row) {
      return {
        x: layout.ox + (col + 0.5) * layout.cell,
        y: layout.oy + (row + 0.5) * layout.cell,
      };
    }

    // ==================== PROCEDURAL FAIR TOMB MAZE ====================

    function generateMaze(seed, roundNum) {
      const rng = createSeededRng(seed);
      // 1 = wall, 0 = floor
      const grid = Array.from({ length: ROWS }, () => Array(COLS).fill(1));

      // Recursive backtracker on odd coordinates
      const stack = [[1, 1]];
      grid[1][1] = 0;
      const dirs = [
        [2, 0],
        [-2, 0],
        [0, 2],
        [0, -2],
      ];

      while (stack.length > 0) {
        const [cx, cy] = stack[stack.length - 1];
        const choices = [];
        for (const [dx, dy] of dirs) {
          const nx = cx + dx;
          const ny = cy + dy;
          if (nx > 0 && nx < COLS - 1 && ny > 0 && ny < ROWS - 1 && grid[ny][nx] === 1) {
            choices.push([nx, ny, cx + dx / 2, cy + dy / 2]);
          }
        }
        if (choices.length === 0) {
          stack.pop();
        } else {
          const pick = choices[Math.floor(rng() * choices.length)];
          grid[pick[3]][pick[2]] = 0;
          grid[pick[1]][pick[0]] = 0;
          stack.push([pick[0], pick[1]]);
        }
      }

      // Carve 3x3 Central Exit Sanctum + 4 cardinal gates
      for (let r = CENTER_R - 1; r <= CENTER_R + 1; r++) {
        for (let col = CENTER_C - 1; col <= CENTER_C + 1; col++) {
          grid[r][col] = 0;
        }
      }
      grid[CENTER_R - 2][CENTER_C] = 0;
      grid[CENTER_R + 2][CENTER_C] = 0;
      grid[CENTER_R][CENTER_C - 2] = 0;
      grid[CENTER_R][CENTER_C + 2] = 0;

      // Braid maze: remove ~20% internal divider walls to create rich loops & flanking routes
      for (let r = 1; r < ROWS - 1; r++) {
        for (let col = 1; col < COLS - 1; col++) {
          if (grid[r][col] !== 1) continue;
          const horizOpen = grid[r][col - 1] === 0 && grid[r][col + 1] === 0;
          const vertOpen = grid[r - 1][col] === 0 && grid[r + 1][col] === 0;
          if ((horizOpen && !vertOpen) || (vertOpen && !horizOpen)) {
            if (rng() < 0.21) {
              grid[r][col] = 0;
            }
          }
        }
      }

      // Enforce rotational symmetry on spawns & guarantee corners open
      const swapCorners = roundNum % 2 === 0;
      const p1Spawn = swapCorners ? { col: 1, row: ROWS - 2 } : { col: 1, row: 1 };
      const p2Spawn = swapCorners ? { col: COLS - 2, row: 1 } : { col: COLS - 2, row: ROWS - 2 };
      grid[p1Spawn.row][p1Spawn.col] = 0;
      grid[p2Spawn.row][p2Spawn.col] = 0;

      // BFS distance maps from P1 and P2 to place 11 fair Golden Relics
      const d1 = bfsDistances(grid, p1Spawn.col, p1Spawn.row);
      const d2 = bfsDistances(grid, p2Spawn.col, p2Spawn.row);

      const candidates = [];
      for (let r = 1; r < ROWS - 1; r++) {
        for (let col = 1; col < COLS - 1; col++) {
          if (grid[r][col] !== 0) continue;
          if (Math.abs(col - CENTER_C) <= 1 && Math.abs(r - CENTER_R) <= 1) continue;
          if (d1[r][col] < 3 || d2[r][col] < 3) continue;
          if (d1[r][col] === Infinity || d2[r][col] === Infinity) continue;
          candidates.push({ col, row: r, d1: d1[r][col], d2: d2[r][col] });
        }
      }

      // Shuffle deterministically
      for (let i = candidates.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
      }

      // Pick 5 P1-side, 5 P2-side, and 1 contested neutral relic spaced nicely apart
      const chosen = [];
      const minSpacing = 2.6;
      const isSpaced = (cand) =>
        chosen.every((other) => Math.hypot(other.col - cand.col, other.row - cand.row) >= minSpacing);

      const p1Side = candidates.filter((x) => x.d1 + 2 <= x.d2);
      const p2Side = candidates.filter((x) => x.d2 + 2 <= x.d1);
      const neutral = candidates.filter((x) => Math.abs(x.d1 - x.d2) <= 3);

      const pickFrom = (list, count) => {
        let taken = 0;
        for (const cand of list) {
          if (taken >= count) break;
          if (isSpaced(cand)) {
            chosen.push(cand);
            taken++;
          }
        }
      };

      pickFrom(p1Side, 5);
      pickFrom(p2Side, 5);
      pickFrom(neutral, 1);

      // Fallback fill if spacing was tight
      for (const cand of candidates) {
        if (chosen.length >= 11) break;
        if (!chosen.includes(cand) && chosen.every((o) => Math.hypot(o.col - cand.col, o.row - cand.row) >= 1.5)) {
          chosen.push(cand);
        }
      }

      const relicTypes = ['scarab', 'chalice', 'crown', 'sun', 'ankh'];
      const relics = chosen.map((pt, idx) => ({
        id: idx,
        col: pt.col,
        row: pt.row,
        type: relicTypes[idx % relicTypes.length],
        collected: false,
        phase: rng() * Math.PI * 2,
      }));

      return { grid, p1Spawn, p2Spawn, relics };
    }

    function bfsDistances(grid, startC, startR) {
      const distMap = Array.from({ length: ROWS }, () => Array(COLS).fill(Infinity));
      const q = [[startC, startR]];
      distMap[startR][startC] = 0;
      let head = 0;
      const dirs = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ];
      while (head < q.length) {
        const [cx, cy] = q[head++];
        const cur = distMap[cy][cx];
        for (const [dx, dy] of dirs) {
          const nx = cx + dx;
          const ny = cy + dy;
          if (nx >= 0 && nx < COLS && ny >= 0 && ny < ROWS && grid[ny][nx] === 0 && distMap[ny][nx] === Infinity) {
            distMap[ny][nx] = cur + 1;
            q.push([nx, ny]);
          }
        }
      }
      return distMap;
    }

    // ==================== GAME STATE ====================

    let state = null;
    let seedCounter = Math.floor(Math.random() * 100000);

    function createPlayer(id, name, spawn, color, bright, tint) {
      return {
        id,
        name,
        gx: spawn.col + 0.5, // grid units (cell coordinates)
        gy: spawn.row + 0.5,
        facingX: id === 1 ? 1 : -1,
        facingY: 0,
        color,
        bright,
        tint,
        relics: 0,
        fogCd: 0,
        stepAcc: 0,
        walkBob: 0,
        trail: [],
        slowed: false,
      };
    }

    function startRound(roundNum) {
      seedCounter = (seedCounter + 7919) % 999999;
      const { grid, p1Spawn, p2Spawn, relics } = generateMaze(seedCounter + roundNum * 131, roundNum);
      state.round = roundNum;
      state.phase = 'countdown';
      state.countdown = 1.65;
      state.lastBeep = 3;
      state.roundTime = 0;
      state.roundEndTimer = 0;
      state.roundWinner = 0;
      state.shake = 0;
      state.grid = grid;
      state.relics = relics;
      state.projectiles = [];
      state.fogs = [];
      state.particles = [];
      state.callouts = [];
      state.sanctumPulse = 0;
      state.players = [
        createPlayer(1, 'P1 朱砂探险家', p1Spawn, PAL.p1, PAL.p1Bright, PAL.p1Tint),
        createPlayer(2, 'P2 靛蓝航海家', p2Spawn, PAL.p2, PAL.p2Bright, PAL.p2Tint),
      ];
      updateHud();
    }

    function resetMatch() {
      state = {
        scores: [0, 0],
        round: 1,
        phase: 'countdown',
        countdown: 1.65,
        lastBeep: 3,
        roundTime: 0,
        roundEndTimer: 0,
        roundWinner: 0,
        matchWinner: 0,
        matchOverLock: 0,
        totalRelics: [0, 0],
        fogsThrown: [0, 0],
        shake: 0,
        sanctumPulse: 0,
        grid: [],
        relics: [],
        projectiles: [],
        fogs: [],
        particles: [],
        callouts: [],
        players: [],
      };
      ctx.reportState('playing');
      startRound(1);
    }

    function updateHud() {
      const [s1, s2] = state.scores;
      const r1 = state.players[0]?.relics || 0;
      const r2 = state.players[1]?.relics || 0;
      ctx.setHudInfo(`P1 ${s1}胜(${r1}/5圣物) : P2 ${s2}胜(${r2}/5圣物) ｜ 第${state.round}局 (三局两胜)`);
      ctx.reportScore(Math.max(s1, s2));
    }

    function addCallout(text, gx, gy, color = PAL.ink, size = 17) {
      state.callouts.push({ text, gx, gy, vy: -1.15, life: 1.1, maxLife: 1.1, color, size });
    }

    function spawnParticles(gx, gy, color, count = 12, speed = 2.6, size = 3.2) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = speed * (0.35 + Math.random() * 0.85);
        state.particles.push({
          gx,
          gy,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          r: size * (0.55 + Math.random() * 0.7),
          color,
          life: 0.35 + Math.random() * 0.4,
          maxLife: 0.75,
        });
      }
    }

    // ==================== FOG BOMB MECHANIC ====================

    function castFogBomb(playerIndex) {
      if (!state || state.phase !== 'play') return;
      const caster = state.players[playerIndex];
      const target = state.players[1 - playerIndex];
      if (!caster || !target || caster.fogCd > 0) return;

      caster.fogCd = FOG_CD;
      state.fogsThrown[playerIndex]++;

      state.projectiles.push({
        owner: caster.id,
        sx: caster.gx,
        sy: caster.gy,
        tx: target.gx,
        ty: target.gy,
        t: 0,
        dur: 0.36,
        color: caster.color,
        tint: caster.tint,
      });

      addCallout('迷雾弹!', caster.gx, caster.gy - 0.55, caster.color, 15);
      ctx.audio.playTone(playerIndex === 0 ? 460 : 520, 0.14, 'triangle', 0.24, 240);
      ctx.audio.sfx('click', 'paper');
    }

    function detonateFog(proj) {
      const puffs = Array.from({ length: 16 }, (_, i) => {
        const a = (i * Math.PI * 2) / 16 + Math.random() * 0.4;
        const distR = i < 4 ? Math.random() * 0.55 : 0.6 + Math.random() * (FOG_RADIUS_CELLS - 0.95);
        return {
          dx: Math.cos(a) * distR,
          dy: Math.sin(a) * distR,
          r: 0.85 + Math.random() * 0.75,
          phase: Math.random() * Math.PI * 2,
          orbit: (Math.random() - 0.5) * 0.7,
        };
      });

      state.fogs.push({
        owner: proj.owner,
        gx: proj.tx,
        gy: proj.ty,
        radius: FOG_RADIUS_CELLS,
        life: FOG_DUR,
        maxLife: FOG_DUR,
        color: proj.color,
        puffs,
      });

      state.shake = Math.max(state.shake, 7);
      spawnParticles(proj.tx, proj.ty, proj.color, 18, 3.8, 4.2);
      spawnParticles(proj.tx, proj.ty, '#574434', 14, 3.0, 5.0);
      addCallout('迷雾弥漫!', proj.tx, proj.ty - 0.5, proj.color, 18);
      ctx.audio.playNoise(0.28, 0.32, 220, 1400);
      ctx.audio.playTone(170, 0.22, 'sine', 0.25, 72);
    }

    // ==================== SMOOTH CORNER-ASSISTED MOVEMENT ====================

    function isWall(col, row) {
      if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return true;
      return state.grid[row][col] === 1;
    }

    function collidesAt(gx, gy, r) {
      const minC = Math.floor(gx - r);
      const maxC = Math.floor(gx + r);
      const minR = Math.floor(gy - r);
      const maxR = Math.floor(gy + r);
      for (let rr = minR; rr <= maxR; rr++) {
        for (let cc = minC; cc <= maxC; cc++) {
          if (isWall(cc, rr)) return true;
        }
      }
      return false;
    }

    function readInput(playerIndex) {
      let ix = 0;
      let iy = 0;
      if (playerIndex === 0) {
        if (held.has('KeyA')) ix -= 1;
        if (held.has('KeyD')) ix += 1;
        if (held.has('KeyW')) iy -= 1;
        if (held.has('KeyS')) iy += 1;
      } else {
        if (held.has('ArrowLeft')) ix -= 1;
        if (held.has('ArrowRight')) ix += 1;
        if (held.has('ArrowUp')) iy -= 1;
        if (held.has('ArrowDown')) iy += 1;
      }
      return { ix, iy };
    }

    function movePlayer(p, ix, iy, dt) {
      const baseSpeed = p.relics >= RELICS_NEEDED ? 4.85 : 4.55;
      const speed = p.slowed ? baseSpeed * 0.76 : baseSpeed;
      const radius = 0.32;

      if (ix === 0 && iy === 0) return;

      const len = Math.hypot(ix, iy);
      let vx = (ix / len) * speed;
      let vy = (iy / len) * speed;

      // Corner assist: if player presses purely horizontally or vertically and hits a corner,
      // gently nudge them toward the open corridor lane center!
      const cellC = Math.floor(p.gx);
      const cellR = Math.floor(p.gy);
      const centerX = cellC + 0.5;
      const centerY = cellR + 0.5;

      if (ix !== 0 && iy === 0) {
        const targetC = cellC + Math.sign(ix);
        if (!isWall(targetC, cellR) && Math.abs(p.gy - centerY) > 0.02) {
          const nudge = clamp((centerY - p.gy) * 9, -speed * 0.9, speed * 0.9);
          vy += nudge;
        }
      } else if (iy !== 0 && ix === 0) {
        const targetR = cellR + Math.sign(iy);
        if (!isWall(cellC, targetR) && Math.abs(p.gx - centerX) > 0.02) {
          const nudge = clamp((centerX - p.gx) * 9, -speed * 0.9, speed * 0.9);
          vx += nudge;
        }
      }

      // Separate axis resolution with sub-stepping for crisp, zero-snag sliding
      const stepX = vx * dt;
      const stepY = vy * dt;

      if (!collidesAt(p.gx + stepX, p.gy, radius)) {
        p.gx += stepX;
      } else if (stepX !== 0) {
        // Snap flush to corridor wall edge & try perpendicular corner-slide
        const dir = Math.sign(stepX);
        const wallEdge = dir > 0 ? Math.floor(p.gx + radius + stepX) - radius - 0.001 : Math.floor(p.gx - radius + stepX) + 1 + radius + 0.001;
        if (!collidesAt(wallEdge, p.gy, radius)) p.gx = wallEdge;
        // Assist around nearby open vertical corridor if player is off-center
        const checkC = cellC + dir;
        if (!isWall(checkC, cellR)) {
          const assist = Math.sign(centerY - p.gy) * speed * 0.85 * dt;
          if (!collidesAt(p.gx, p.gy + assist, radius)) p.gy += assist;
        }
      }

      if (!collidesAt(p.gx, p.gy + stepY, radius)) {
        p.gy += stepY;
      } else if (stepY !== 0) {
        const dir = Math.sign(stepY);
        const wallEdge = dir > 0 ? Math.floor(p.gy + radius + stepY) - radius - 0.001 : Math.floor(p.gy - radius + stepY) + 1 + radius + 0.001;
        if (!collidesAt(p.gx, wallEdge, radius)) p.gy = wallEdge;
        const checkR = cellR + dir;
        if (!isWall(cellC, checkR)) {
          const assist = Math.sign(centerX - p.gx) * speed * 0.85 * dt;
          if (!collidesAt(p.gx + assist, p.gy, radius)) p.gx += assist;
        }
      }

      p.facingX = ix !== 0 ? Math.sign(ix) : p.facingX;
      p.facingY = iy !== 0 ? Math.sign(iy) : p.facingY;
      p.walkBob += dt * 13;
      p.stepAcc += Math.hypot(stepX, stepY);

      if (p.stepAcc >= 0.42) {
        p.stepAcc = 0;
        p.trail.push({ gx: p.gx, gy: p.gy, life: 2.6, maxLife: 2.6 });
        if (p.trail.length > 26) p.trail.shift();
      }
    }

    function update(dt) {
      state.shake = Math.max(0, state.shake - dt * 30);
      state.sanctumPulse += dt * 3.4;

      // Update particles & callouts
      for (const pt of state.particles) {
        pt.gx += pt.vx * dt;
        pt.gy += pt.vy * dt;
        pt.vx *= Math.exp(-4 * dt);
        pt.vy *= Math.exp(-4 * dt);
        pt.life -= dt;
      }
      state.particles = state.particles.filter((pt) => pt.life > 0);

      for (const co of state.callouts) {
        co.gy += co.vy * dt;
        co.vy *= Math.exp(-2.8 * dt);
        co.life -= dt;
      }
      state.callouts = state.callouts.filter((co) => co.life > 0);

      for (const p of state.players) {
        for (const tr of p.trail) tr.life -= dt;
        p.trail = p.trail.filter((tr) => tr.life > 0);
      }

      if (state.phase === 'countdown') {
        state.countdown -= dt;
        const sec = Math.ceil(state.countdown);
        if (sec < state.lastBeep && sec >= 1) {
          state.lastBeep = sec;
          ctx.audio.playTone(392 + (3 - sec) * 75, 0.1, 'triangle', 0.22);
        }
        if (state.countdown <= 0) {
          state.phase = 'play';
          addCallout('夺宝启程!', CENTER_C + 0.5, CENTER_R + 0.2, PAL.p1, 24);
          ctx.audio.sfx('bell', 'wood');
        }
        return;
      }

      if (state.phase === 'matchover') {
        state.matchOverLock = Math.max(0, state.matchOverLock - dt);
        return;
      }

      if (state.phase === 'roundend') {
        state.roundEndTimer -= dt;
        if (state.roundEndTimer <= 0) {
          if (state.scores[0] >= TARGET_WINS || state.scores[1] >= TARGET_WINS) {
            state.phase = 'matchover';
            state.matchWinner = state.scores[0] >= TARGET_WINS ? 1 : 2;
            state.matchOverLock = 0.65;
            ctx.reportState('won');
            ctx.audio.sfx('win', 'guzheng');
          } else {
            startRound(state.round + 1);
          }
        }
        return;
      }

      // Active gameplay ('play')
      state.roundTime += dt;

      // Update flying fog bomb canisters
      for (const proj of state.projectiles) {
        proj.t += dt;
        if (proj.t >= proj.dur) {
          detonateFog(proj);
        }
      }
      state.projectiles = state.projectiles.filter((proj) => proj.t < proj.dur);

      // Update active fog clouds
      for (const f of state.fogs) {
        f.life -= dt;
      }
      state.fogs = state.fogs.filter((f) => f.life > 0);

      // Move explorers & check fog slows, relic pickups, and exit victory
      for (let i = 0; i < 2; i++) {
        const p = state.players[i];
        p.fogCd = Math.max(0, p.fogCd - dt);

        // Slowed if standing in dense core of ENEMY fog
        p.slowed = state.fogs.some(
          (f) => f.owner !== p.id && f.life > 0.25 && dist(p.gx, p.gy, f.gx, f.gy) < f.radius * 0.72
        );

        const { ix, iy } = readInput(i);
        movePlayer(p, ix, iy, dt);

        // Check golden relic collection
        for (const rel of state.relics) {
          if (rel.collected) continue;
          if (dist(p.gx, p.gy, rel.col + 0.5, rel.row + 0.5) < 0.62) {
            rel.collected = true;
            p.relics++;
            state.totalRelics[i]++;
            spawnParticles(rel.col + 0.5, rel.row + 0.5, PAL.goldBright, 16, 3.2, 3.8);
            spawnParticles(rel.col + 0.5, rel.row + 0.5, p.bright, 10, 2.4, 2.8);

            if (p.relics === RELICS_NEEDED) {
              state.shake = Math.max(state.shake, 9);
              addCallout(`★ 集齐5圣物! 冲向中心!`, p.gx, p.gy - 0.6, PAL.goldDeep, 20);
              ctx.audio.sfx('bell', 'guzheng');
              ctx.audio.sfx('score', 'guzheng');
            } else {
              addCallout(`+${p.relics}/5 圣物`, rel.col + 0.5, rel.row + 0.1, PAL.goldDeep, 16);
              ctx.audio.sfx('coin', 'guzheng');
            }
            updateHud();
          }
        }

        // Check center Exit Sanctum win condition!
        if (p.relics >= RELICS_NEEDED) {
          const dExit = dist(p.gx, p.gy, CENTER_C + 0.5, CENTER_R + 0.5);
          if (dExit < 0.78) {
            state.phase = 'roundend';
            state.roundEndTimer = 1.9;
            state.roundWinner = p.id;
            state.scores[i]++;
            state.shake = 10;
            spawnParticles(CENTER_C + 0.5, CENTER_R + 0.5, PAL.goldBright, 34, 4.5, 4.5);
            spawnParticles(CENTER_C + 0.5, CENTER_R + 0.5, p.bright, 22, 3.8, 3.8);
            addCallout(`${p.name} 率先脱出!`, CENTER_C + 0.5, CENTER_R - 0.5, p.color, 26);
            ctx.audio.sfx('win', 'guzheng');
            updateHud();
            break;
          }
        }
      }
    }

    // ==================== RENDERING (ANCIENT PARCHMENT TREASURE MAP) ====================

    function drawParchmentBackdrop() {
      ctx.styles.drawParchment(c, W, H);

      // Aged burnt vignette edge
      const vig = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.36, W / 2, H / 2, Math.max(W, H) * 0.72);
      vig.addColorStop(0, 'rgba(90, 52, 20, 0)');
      vig.addColorStop(1, 'rgba(66, 36, 12, 0.32)');
      c.fillStyle = vig;
      c.fillRect(0, 0, W, H);

      // Antique cartographic rhumb lines radiating from center sanctum
      const sc = cellCenter(CENTER_C, CENTER_R);
      c.save();
      c.strokeStyle = 'rgba(104, 68, 34, 0.11)';
      c.lineWidth = 1;
      for (let i = 0; i < 16; i++) {
        const a = (i * Math.PI * 2) / 16;
        c.beginPath();
        c.moveTo(sc.x, sc.y);
        c.lineTo(sc.x + Math.cos(a) * Math.max(W, H), sc.y + Math.sin(a) * Math.max(W, H));
        c.stroke();
      }
      c.restore();

      // Double-ruled antique map border with latitude/longitude ticks around maze
      const pad = 10;
      const fx = layout.ox - pad;
      const fy = layout.oy - pad;
      const fw = layout.mapW + pad * 2;
      const fh = layout.mapH + pad * 2;

      c.save();
      c.strokeStyle = PAL.ink;
      c.lineWidth = 2.5;
      c.strokeRect(fx, fy, fw, fh);
      c.lineWidth = 1;
      c.strokeRect(fx + 4, fy + 4, fw - 8, fh - 8);

      // Alternating black-and-parchment cartography scale ticks along outer frame
      const tick = layout.cell;
      for (let x = layout.ox; x < layout.ox + layout.mapW; x += tick) {
        const idx = Math.floor((x - layout.ox) / tick);
        if (idx % 2 === 0) {
          c.fillStyle = 'rgba(45, 30, 18, 0.72)';
          c.fillRect(x, fy, Math.min(tick, layout.ox + layout.mapW - x), 4);
          c.fillRect(x, fy + fh - 4, Math.min(tick, layout.ox + layout.mapW - x), 4);
        }
      }
      for (let y = layout.oy; y < layout.oy + layout.mapH; y += tick) {
        const idx = Math.floor((y - layout.oy) / tick);
        if (idx % 2 === 0) {
          c.fillStyle = 'rgba(45, 30, 18, 0.72)';
          c.fillRect(fx, y, 4, Math.min(tick, layout.oy + layout.mapH - y));
          c.fillRect(fx + fw - 4, y, 4, Math.min(tick, layout.oy + layout.mapH - y));
        }
      }

      // Cardinal compass letters on map margin
      c.fillStyle = PAL.ink;
      c.font = 'italic 700 11px Georgia, serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('N', layout.ox + layout.mapW / 2, fy - 7);
      c.fillText('S', layout.ox + layout.mapW / 2, fy + fh + 9);
      c.fillText('W', fx - 9, layout.oy + layout.mapH / 2);
      c.fillText('E', fx + fw + 9, layout.oy + layout.mapH / 2);
      c.restore();
    }

    function drawMaze(t) {
      const cell = layout.cell;

      // Subtle stone-floor parchment grid & central compass rose watermark
      c.save();
      c.fillStyle = 'rgba(246, 235, 208, 0.42)';
      c.fillRect(layout.ox, layout.oy, layout.mapW, layout.mapH);

      // Subtle floor tile ink ruling
      c.strokeStyle = 'rgba(92, 61, 30, 0.1)';
      c.lineWidth = 1;
      for (let col = 0; col <= COLS; col++) {
        c.beginPath();
        c.moveTo(layout.ox + col * cell, layout.oy);
        c.lineTo(layout.ox + col * cell, layout.oy + layout.mapH);
        c.stroke();
      }
      for (let row = 0; row <= ROWS; row++) {
        c.beginPath();
        c.moveTo(layout.ox, layout.oy + row * cell);
        c.lineTo(layout.ox + layout.mapW, layout.oy + row * cell);
        c.stroke();
      }

      // Central Exit Sanctum Compass Rose & Seal
      drawExitSanctum(t);

      // Tomb Walls: carved sepia stone blocks with ink crosshatching & drop shadow
      for (let r = 0; r < ROWS; r++) {
        for (let col = 0; col < COLS; col++) {
          if (state.grid[r][col] !== 1) continue;
          const x = layout.ox + col * cell;
          const y = layout.oy + r * cell;

          // Cast shadow on floor below/right
          c.fillStyle = 'rgba(45, 25, 10, 0.24)';
          c.fillRect(x + 3, y + 4, cell, cell);

          // Main carved stone body
          c.fillStyle = PAL.wallFill;
          c.fillRect(x, y, cell, cell);

          // Top bevel highlight
          c.fillStyle = PAL.wallTop;
          c.fillRect(x + 1.5, y + 1.5, cell - 3, Math.max(3, cell * 0.22));

          // Hand-inked diagonal stone crosshatch lines
          c.strokeStyle = 'rgba(28, 16, 8, 0.35)';
          c.lineWidth = 1;
          c.beginPath();
          c.moveTo(x + 3, y + cell - 4);
          c.lineTo(x + cell - 4, y + 3);
          c.stroke();

          // Outer ink border
          c.strokeStyle = PAL.wallBorder;
          c.lineWidth = 1.2;
          c.strokeRect(x + 0.5, y + 0.5, cell - 1, cell - 1);
        }
      }

      c.restore();
    }

    function drawExitSanctum(t) {
      const sc = cellCenter(CENTER_C, CENTER_R);
      const cell = layout.cell;
      const unlocked = state.players.some((p) => p.relics >= RELICS_NEEDED);
      const pulse = 0.5 + 0.5 * Math.sin(t * 5.2);

      c.save();
      c.translate(sc.x, sc.y);

      // Sanctum golden radiant halo when unlocked
      if (unlocked) {
        const glow = c.createRadialGradient(0, 0, cell * 0.2, 0, 0, cell * 1.65);
        glow.addColorStop(0, `rgba(252, 211, 77, ${(0.55 + pulse * 0.25).toFixed(3)})`);
        glow.addColorStop(0.55, 'rgba(212, 155, 26, 0.22)');
        glow.addColorStop(1, 'rgba(212, 155, 26, 0)');
        c.fillStyle = glow;
        c.beginPath();
        c.arc(0, 0, cell * 1.65, 0, Math.PI * 2);
        c.fill();
      }

      // Outer antique compass ring
      c.strokeStyle = unlocked ? PAL.goldDeep : 'rgba(92, 61, 30, 0.45)';
      c.lineWidth = unlocked ? 2.5 : 1.5;
      c.beginPath();
      c.arc(0, 0, cell * 1.12, 0, Math.PI * 2);
      c.stroke();

      c.beginPath();
      c.arc(0, 0, cell * 0.88, 0, Math.PI * 2);
      c.stroke();

      // 8-point hand-drawn compass star
      c.save();
      if (unlocked) c.rotate(t * 0.65);
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        const longR = i % 2 === 0 ? cell * 1.04 : cell * 0.68;
        c.save();
        c.rotate(a);
        c.fillStyle = i % 2 === 0 ? (unlocked ? PAL.gold : 'rgba(92, 61, 30, 0.48)') : 'rgba(154, 52, 18, 0.32)';
        c.beginPath();
        c.moveTo(0, -longR);
        c.lineTo(cell * 0.16, 0);
        c.lineTo(0, 0);
        c.closePath();
        c.fill();
        c.fillStyle = unlocked ? PAL.goldBright : 'rgba(233, 216, 180, 0.7)';
        c.beginPath();
        c.moveTo(0, -longR);
        c.lineTo(-cell * 0.16, 0);
        c.lineTo(0, 0);
        c.closePath();
        c.fill();
        c.restore();
      }
      c.restore();

      // Center sun-seal emblem
      c.fillStyle = unlocked ? PAL.goldBright : PAL.parchmentDark;
      c.beginPath();
      c.arc(0, 0, cell * 0.38, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = PAL.ink;
      c.lineWidth = 1.8;
      c.stroke();

      c.fillStyle = PAL.ink;
      c.font = `900 ${Math.max(10, Math.floor(cell * 0.3))}px Georgia, serif`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(unlocked ? '出口' : '封', 0, 1);
      c.restore();
    }

    function drawRelics(t) {
      const cell = layout.cell;
      for (const rel of state.relics) {
        if (rel.collected) continue;
        const pos = cellCenter(rel.col, rel.row);
        const bob = Math.sin(t * 3.8 + rel.phase) * 2.5;
        const glow = 0.5 + 0.5 * Math.sin(t * 4.5 + rel.phase);

        c.save();
        c.translate(pos.x, pos.y + bob);

        // Warm golden halo
        const hg = c.createRadialGradient(0, 0, 2, 0, 0, cell * 0.56);
        hg.addColorStop(0, `rgba(252, 211, 77, ${(0.45 + glow * 0.25).toFixed(3)})`);
        hg.addColorStop(1, 'rgba(252, 211, 77, 0)');
        c.fillStyle = hg;
        c.beginPath();
        c.arc(0, 0, cell * 0.56, 0, Math.PI * 2);
        c.fill();

        const r = cell * 0.27;
        c.fillStyle = PAL.goldBright;
        c.strokeStyle = PAL.goldDeep;
        c.lineWidth = 1.8;

        if (rel.type === 'scarab') {
          c.beginPath();
          c.ellipse(0, 0, r * 0.85, r * 1.08, 0, 0, Math.PI * 2);
          c.fill();
          c.stroke();
          c.beginPath();
          c.moveTo(-r * 0.6, -r * 0.2);
          c.lineTo(r * 0.6, -r * 0.2);
          c.moveTo(0, -r * 0.2);
          c.lineTo(0, r);
          c.stroke();
        } else if (rel.type === 'chalice') {
          c.beginPath();
          c.moveTo(-r * 0.85, -r * 0.85);
          c.lineTo(r * 0.85, -r * 0.85);
          c.lineTo(r * 0.45, 0);
          c.lineTo(r * 0.16, r * 0.15);
          c.lineTo(r * 0.16, r * 0.72);
          c.lineTo(r * 0.65, r * 0.92);
          c.lineTo(-r * 0.65, r * 0.92);
          c.lineTo(-r * 0.16, r * 0.72);
          c.lineTo(-r * 0.16, r * 0.15);
          c.lineTo(-r * 0.45, 0);
          c.closePath();
          c.fill();
          c.stroke();
        } else if (rel.type === 'crown') {
          c.beginPath();
          c.moveTo(-r, r * 0.65);
          c.lineTo(-r, -r * 0.45);
          c.lineTo(-r * 0.4, r * 0.1);
          c.lineTo(0, -r * 0.85);
          c.lineTo(r * 0.4, r * 0.1);
          c.lineTo(r, -r * 0.45);
          c.lineTo(r, r * 0.65);
          c.closePath();
          c.fill();
          c.stroke();
        } else if (rel.type === 'ankh') {
          c.beginPath();
          c.arc(0, -r * 0.45, r * 0.42, 0, Math.PI * 2);
          c.fill();
          c.stroke();
          c.lineWidth = 3;
          c.beginPath();
          c.moveTo(0, -r * 0.05);
          c.lineTo(0, r * 0.95);
          c.moveTo(-r * 0.65, r * 0.3);
          c.lineTo(r * 0.65, r * 0.3);
          c.stroke();
        } else {
          // Sun-disk artifact
          c.beginPath();
          for (let i = 0; i < 8; i++) {
            const a = (i * Math.PI) / 4;
            const rad = i % 2 === 0 ? r * 1.1 : r * 0.55;
            if (i === 0) c.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
            else c.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
          }
          c.closePath();
          c.fill();
          c.stroke();
        }

        // Tiny ruby/gold sparkle glint
        c.fillStyle = PAL.waxCream;
        c.beginPath();
        c.arc(-r * 0.28, -r * 0.28, 1.8, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }
    }

    function drawPlayers(t) {
      const cell = layout.cell;
      const sc = cellCenter(CENTER_C, CENTER_R);

      for (const p of state.players) {
        // Dotted antique ink trail footsteps
        for (const tr of p.trail) {
          const px = layout.ox + tr.gx * cell;
          const py = layout.oy + tr.gy * cell;
          c.save();
          c.globalAlpha = (tr.life / tr.maxLife) * 0.42;
          c.fillStyle = p.color;
          c.beginPath();
          c.arc(px, py, Math.max(2, cell * 0.08), 0, Math.PI * 2);
          c.fill();
          c.restore();
        }

        const px = layout.ox + p.gx * cell;
        const py = layout.oy + p.gy * cell;

        // If explorer has collected all 5 relics, draw an animated golden compass pointer toward Center Exit!
        if (p.relics >= RELICS_NEEDED) {
          const ang = Math.atan2(sc.y - py, sc.x - px);
          const arrowD = cell * 0.65 + Math.sin(t * 9) * 3;
          c.save();
          c.translate(px + Math.cos(ang) * arrowD, py + Math.sin(ang) * arrowD);
          c.rotate(ang);
          c.fillStyle = PAL.goldBright;
          c.strokeStyle = PAL.ink;
          c.lineWidth = 1.6;
          c.beginPath();
          c.moveTo(8, 0);
          c.lineTo(-5, -5);
          c.lineTo(-2, 0);
          c.lineTo(-5, 5);
          c.closePath();
          c.fill();
          c.stroke();
          c.restore();
        }

        const r = cell * 0.34;
        const bob = Math.sin(p.walkBob) * 1.5;

        c.save();
        c.translate(px, py + bob);

        // Fog bomb readiness ring beneath explorer
        const fogRatio = clamp(1 - p.fogCd / FOG_CD, 0, 1);
        c.strokeStyle = fogRatio >= 0.999 ? p.bright : 'rgba(45, 30, 18, 0.22)';
        c.lineWidth = fogRatio >= 0.999 ? 2.4 : 1.5;
        c.beginPath();
        c.arc(0, 0, r + 4.5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * fogRatio);
        c.stroke();

        // Ground shadow
        c.fillStyle = 'rgba(45, 25, 10, 0.32)';
        c.beginPath();
        c.ellipse(0, r * 0.72, r * 0.95, r * 0.42, 0, 0, Math.PI * 2);
        c.fill();

        // Wax-seal explorer medallion body
        c.fillStyle = p.color;
        c.beginPath();
        c.arc(0, 0, r, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = p.relics >= RELICS_NEEDED ? PAL.goldBright : PAL.waxCream;
        c.lineWidth = p.relics >= RELICS_NEEDED ? 3 : 2;
        c.stroke();

        // Explorer pith/adventurer hat brim & crown
        c.fillStyle = p.tint;
        c.beginPath();
        c.ellipse(0, -r * 0.25, r * 0.78, r * 0.34, 0, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = PAL.ink;
        c.lineWidth = 1.2;
        c.stroke();

        // Crisp P1 / P2 monogram inside token
        c.fillStyle = PAL.waxCream;
        c.font = `900 ${Math.max(9, Math.floor(r * 0.95))}px Georgia, serif`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(p.id === 1 ? 'P1' : 'P2', 0, r * 0.2);

        // Slowed indicator swirls if inside enemy fog
        if (p.slowed) {
          c.strokeStyle = 'rgba(255, 247, 230, 0.85)';
          c.lineWidth = 1.6;
          c.beginPath();
          c.arc(0, -r - 6, 4.5, t * 5, t * 5 + Math.PI * 1.4);
          c.stroke();
        }

        c.restore();
      }
    }

    function drawProjectilesAndFogs(t) {
      const cell = layout.cell;

      // Flying wax-sealed fog bomb canisters
      for (const proj of state.projectiles) {
        const u = clamp(proj.t / proj.dur, 0, 1);
        const gx = lerp(proj.sx, proj.tx, u);
        const gy = lerp(proj.sy, proj.ty, u);
        const arcHeight = Math.sin(u * Math.PI) * cell * 2.1;
        const px = layout.ox + gx * cell;
        const py = layout.oy + gy * cell;

        // Target warning reticle on floor
        const tx = layout.ox + proj.tx * cell;
        const ty = layout.oy + proj.ty * cell;
        c.save();
        c.strokeStyle = proj.color;
        c.globalAlpha = 0.55;
        c.setLineDash([5, 4]);
        c.lineWidth = 2;
        c.beginPath();
        c.arc(tx, ty, cell * (0.45 + (1 - u) * 0.9), 0, Math.PI * 2);
        c.stroke();
        c.setLineDash([]);

        // Shadow on floor
        c.fillStyle = 'rgba(30, 18, 10, 0.28)';
        c.beginPath();
        c.ellipse(px, py, 7, 4, 0, 0, Math.PI * 2);
        c.fill();

        // Canister flask in air
        c.globalAlpha = 1;
        c.fillStyle = proj.color;
        c.beginPath();
        c.arc(px, py - arcHeight, 7.5, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = PAL.waxCream;
        c.lineWidth = 2;
        c.stroke();
        c.restore();
      }

      // Dense swirling ancient ink-parchment fog clouds!
      for (const f of state.fogs) {
        const fadeIn = clamp((f.maxLife - f.life) / 0.28, 0, 1);
        const fadeOut = clamp(f.life / 0.55, 0, 1);
        const alpha = Math.min(fadeIn, fadeOut);
        const cx = layout.ox + f.gx * cell;
        const cy = layout.oy + f.gy * cell;
        const radPx = f.radius * cell * (0.7 + 0.3 * fadeIn);

        c.save();
        // Clip fog neatly to map interior
        c.beginPath();
        c.rect(layout.ox, layout.oy, layout.mapW, layout.mapH);
        c.clip();

        // Base thick parchment-sepia obscuring veil
        const veil = c.createRadialGradient(cx, cy, radPx * 0.15, cx, cy, radPx * 1.15);
        if (f.owner === 1) {
          veil.addColorStop(0, `rgba(74, 30, 18, ${(0.95 * alpha).toFixed(3)})`);
          veil.addColorStop(0.65, `rgba(116, 56, 32, ${(0.92 * alpha).toFixed(3)})`);
          veil.addColorStop(1, 'rgba(116, 56, 32, 0)');
        } else {
          veil.addColorStop(0, `rgba(22, 42, 68, ${(0.95 * alpha).toFixed(3)})`);
          veil.addColorStop(0.65, `rgba(38, 66, 98, ${(0.92 * alpha).toFixed(3)})`);
          veil.addColorStop(1, 'rgba(38, 66, 98, 0)');
        }
        c.fillStyle = veil;
        c.beginPath();
        c.arc(cx, cy, radPx * 1.15, 0, Math.PI * 2);
        c.fill();

        // Stylized antique woodcut swirling cloud puffs
        for (const pf of f.puffs) {
          const ang = t * pf.orbit + pf.phase;
          const px = cx + (pf.dx * Math.cos(ang * 0.25) - pf.dy * Math.sin(ang * 0.25)) * cell;
          const py = cy + (pf.dx * Math.sin(ang * 0.25) + pf.dy * Math.cos(ang * 0.25)) * cell;
          const pr = pf.r * cell * (0.85 + 0.12 * Math.sin(t * 2.5 + pf.phase));

          c.fillStyle =
            f.owner === 1
              ? `rgba(148, 72, 44, ${(0.62 * alpha).toFixed(3)})`
              : `rgba(48, 82, 118, ${(0.62 * alpha).toFixed(3)})`;
          c.beginPath();
          c.arc(px, py, pr, 0, Math.PI * 2);
          c.fill();

          // Woodcut swirl curl
          c.strokeStyle = `rgba(233, 216, 180, ${(0.28 * alpha).toFixed(3)})`;
          c.lineWidth = 1.6;
          c.beginPath();
          c.arc(px, py, pr * 0.55, pf.phase + t * 0.8, pf.phase + t * 0.8 + Math.PI * 1.15);
          c.stroke();
        }

        // Countdown timer arc subtly etched on fog center
        c.strokeStyle = `rgba(246, 235, 208, ${(0.45 * alpha).toFixed(3)})`;
        c.lineWidth = 2;
        c.beginPath();
        c.arc(cx, cy, 14, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (f.life / f.maxLife));
        c.stroke();

        c.restore();
      }
    }

    function drawParticlesAndCallouts() {
      const cell = layout.cell;
      for (const pt of state.particles) {
        c.save();
        c.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
        c.fillStyle = pt.color;
        c.beginPath();
        c.arc(layout.ox + pt.gx * cell, layout.oy + pt.gy * cell, pt.r, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }

      for (const co of state.callouts) {
        c.save();
        c.globalAlpha = clamp((co.life / co.maxLife) * 1.35, 0, 1);
        const x = layout.ox + co.gx * cell;
        const y = layout.oy + co.gy * cell;
        c.font = `900 ${co.size}px Georgia, "Songti SC", serif`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.lineWidth = 4;
        c.strokeStyle = PAL.parchmentLight;
        c.strokeText(co.text, x, y);
        c.fillStyle = co.color;
        c.fillText(co.text, x, y);
        c.restore();
      }
    }

    function drawHUD() {
      const barW = Math.min(W - 28, 740);
      const barH = 56;
      const bx = (W - barW) / 2;
      const by = 10;

      c.save();
      // Antique parchment banner strip
      roundRectPath(bx, by, barW, barH, 10);
      c.fillStyle = 'rgba(246, 235, 208, 0.92)';
      c.fill();
      c.strokeStyle = PAL.ink;
      c.lineWidth = 2;
      c.stroke();

      const p1 = state.players[0];
      const p2 = state.players[1];
      drawExplorerHud(bx + 14, by + 7, barW * 0.37, 42, 'P1 朱砂探险家', PAL.p1, PAL.p1Bright, state.scores[0], p1, 'left');
      drawExplorerHud(bx + barW - 14 - barW * 0.37, by + 7, barW * 0.37, 42, 'P2 靛蓝航海家', PAL.p2, PAL.p2Bright, state.scores[1], p2, 'right');

      // Center expedition crest
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = PAL.ink;
      c.font = '800 13px Georgia, "Songti SC", serif';
      c.fillText(`第 ${state.round} 局`, W / 2, by + 20);
      c.fillStyle = PAL.p1;
      c.font = '700 11px Georgia, serif';
      const remaining = state.relics.filter((r) => !r.collected).length;
      c.fillText(`剩余圣物 ${remaining}`, W / 2, by + 39);

      // Bottom keycap controls legend
      const pillY = H - 18;
      c.font = '700 12px system-ui, sans-serif';
      c.textBaseline = 'middle';
      c.textAlign = 'left';
      c.fillStyle = PAL.p1;
      c.fillText('P1: [W A S D] 移动  [F] 迷雾弹', 16, pillY);
      c.textAlign = 'right';
      c.fillStyle = PAL.p2;
      c.fillText('P2: [I K J L] 移动  [Enter] 迷雾弹', W - 16, pillY);

      // Countdown stamp
      if (state.phase === 'countdown') {
        const num = Math.max(1, Math.ceil(state.countdown));
        const pulse = 1 + (state.countdown % 1) * 0.25;
        c.save();
        c.translate(W / 2, H / 2);
        c.scale(pulse, pulse);
        roundRectPath(-125, -48, 250, 96, 14);
        c.fillStyle = 'rgba(246, 235, 208, 0.95)';
        c.fill();
        c.strokeStyle = PAL.p1;
        c.lineWidth = 3;
        c.stroke();
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillStyle = PAL.ink;
        c.font = '800 15px Georgia, "Songti SC", serif';
        c.fillText(`古墓探险 第 ${state.round} 局 · 集齐5圣物进中心`, 0, -19);
        c.fillStyle = PAL.p1;
        c.font = '900 40px Georgia, serif';
        c.fillText(`${num}`, 0, 19);
        c.restore();
      }

      if (state.phase === 'matchover') {
        drawMatchOverOverlay();
      }
      c.restore();
    }

    function drawExplorerHud(x, y, w, h, label, color, bright, wins, player, align) {
      c.save();
      const isLeft = align === 'left';
      c.textAlign = isLeft ? 'left' : 'right';
      c.textBaseline = 'top';
      c.fillStyle = color;
      c.font = '800 13px Georgia, "Songti SC", serif';
      c.fillText(label, isLeft ? x : x + w, y);

      // BO3 Wax-Seal Win Medallions (2 wins to claim match)
      for (let i = 0; i < TARGET_WINS; i++) {
        const sx = isLeft ? x + w - 10 - i * 20 : x + 10 + i * 20;
        const sy = y + 7;
        const won = i < wins;
        c.fillStyle = won ? color : 'rgba(45, 30, 18, 0.14)';
        c.beginPath();
        c.arc(sx, sy, 6.5, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = won ? PAL.goldBright : 'rgba(45, 30, 18, 0.35)';
        c.lineWidth = 1.5;
        c.stroke();
      }

      // 5 Golden Relic Slots
      const relics = player ? player.relics : 0;
      const slotY = y + 29;
      for (let i = 0; i < RELICS_NEEDED; i++) {
        const rx = isLeft ? x + 8 + i * 18 : x + w - 8 - i * 18;
        const got = i < relics;
        c.fillStyle = got ? PAL.goldBright : 'rgba(45, 30, 18, 0.12)';
        c.strokeStyle = got ? PAL.goldDeep : 'rgba(45, 30, 18, 0.35)';
        c.lineWidth = 1.5;
        c.beginPath();
        c.moveTo(rx, slotY - 6);
        c.lineTo(rx + 6, slotY);
        c.lineTo(rx, slotY + 6);
        c.lineTo(rx - 6, slotY);
        c.closePath();
        c.fill();
        c.stroke();
      }

      // Fog Bomb readiness pill
      const fogReady = player ? player.fogCd <= 0 : true;
      const fogText = fogReady ? '💨 迷雾就绪' : `💨 ${player.fogCd.toFixed(1)}s`;
      c.textAlign = isLeft ? 'right' : 'left';
      c.textBaseline = 'middle';
      c.font = '700 11px system-ui, sans-serif';
      c.fillStyle = fogReady ? bright : PAL.inkSoft;
      c.fillText(fogText, isLeft ? x + w : x, slotY);
      c.restore();
    }

    function drawMatchOverOverlay() {
      c.save();
      c.fillStyle = 'rgba(34, 21, 10, 0.65)';
      c.fillRect(0, 0, W, H);

      const cw = Math.min(440, W - 36);
      const ch = 264;
      const cx = (W - cw) / 2;
      const cy = (H - ch) / 2;

      const winCol = state.matchWinner === 1 ? PAL.p1 : PAL.p2;
      const winName = state.matchWinner === 1 ? 'P1 朱砂探险家夺魁!' : 'P2 靛蓝航海家夺魁!';

      roundRectPath(cx, cy, cw, ch, 16);
      c.fillStyle = PAL.parchmentLight;
      c.fill();
      c.strokeStyle = PAL.ink;
      c.lineWidth = 3.5;
      c.stroke();
      c.strokeStyle = winCol;
      c.lineWidth = 1.5;
      c.strokeRect(cx + 8, cy + 8, cw - 16, ch - 16);

      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = winCol;
      c.font = '900 28px Georgia, "Songti SC", serif';
      c.fillText(`👑 ${winName}`, W / 2, cy + 58);

      c.fillStyle = PAL.ink;
      c.font = '900 26px Georgia, serif';
      c.fillText(`${state.scores[0]}  :  ${state.scores[1]}`, W / 2, cy + 106);

      c.fillStyle = PAL.inkSoft;
      c.font = '700 13px system-ui, sans-serif';
      c.fillText(
        `累计圣物 P1 ${state.totalRelics[0]} 枚 vs P2 ${state.totalRelics[1]} 枚 · 迷雾弹 ${state.fogsThrown[0] + state.fogsThrown[1]} 次`,
        W / 2,
        cy + 146
      );

      // Rematch button
      const bw = 210;
      const bh = 46;
      const bx = (W - bw) / 2;
      const by = cy + 184;
      rematchRect = { x: bx, y: by, w: bw, h: bh };

      roundRectPath(bx, by, bw, bh, 12);
      c.fillStyle = hoverRematch ? PAL.gold : winCol;
      c.fill();
      c.strokeStyle = PAL.ink;
      c.lineWidth = 2;
      c.stroke();
      c.fillStyle = PAL.waxCream;
      c.font = '800 16px Georgia, "Songti SC", serif';
      c.fillText('重开寻宝 (Space/Enter)', W / 2, by + bh / 2 + 1);
      c.restore();
    }

    function roundRectPath(x, y, w, h, r) {
      c.beginPath();
      c.moveTo(x + r, y);
      c.arcTo(x + w, y, x + w, y + h, r);
      c.arcTo(x + w, y + h, x, y + h, r);
      c.arcTo(x, y + h, x, y, r);
      c.arcTo(x, y, x + w, y, r);
      c.closePath();
    }

    function render(t) {
      drawParchmentBackdrop();

      c.save();
      const sx = state.shake > 0 ? (Math.random() - 0.5) * state.shake * 1.2 : 0;
      const sy = state.shake > 0 ? (Math.random() - 0.5) * state.shake * 1.2 : 0;
      c.translate(sx, sy);

      drawMaze(t);
      drawRelics(t);
      drawPlayers(t);
      drawProjectilesAndFogs(t);
      drawParticlesAndCallouts();
      c.restore();

      drawHUD();
    }

    // ==================== INPUT & LIFECYCLE ====================

    const preventCodes = new Set([
      'Space',
      'ArrowUp',
      'ArrowDown',
      'ArrowLeft',
      'ArrowRight',
    ]);

    ctx.onKey((e) => {
      if (preventCodes.has(e.code)) e.preventDefault();
      held.add(e.code);

      if (e.repeat) return;

      if (state.phase === 'matchover' && state.matchOverLock <= 0) {
        if (e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter') {
          ctx.audio.sfx('click', 'wood');
          resetMatch();
          return;
        }
      }

      if (e.code === 'KeyF') {
        castFogBomb(0);
      } else if (e.code === 'Enter' || e.code === 'NumpadEnter') {
        castFogBomb(1);
      }
    }, 'keydown');

    ctx.onKey((e) => {
      held.delete(e.code);
    }, 'keyup');

    const onBlur = () => held.clear();
    window.addEventListener('blur', onBlur);
    ctx.addCleanup(() => window.removeEventListener('blur', onBlur));

    const getCanvasPos = (e) => {
      const rect = view.canvas.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    };

    const onPointerMove = (e) => {
      if (state.phase !== 'matchover') {
        hoverRematch = false;
        view.canvas.style.cursor = 'default';
        return;
      }
      const p = getCanvasPos(e);
      hoverRematch =
        p.x >= rematchRect.x &&
        p.x <= rematchRect.x + rematchRect.w &&
        p.y >= rematchRect.y &&
        p.y <= rematchRect.y + rematchRect.h;
      view.canvas.style.cursor = hoverRematch ? 'pointer' : 'default';
    };

    const onPointerDown = (e) => {
      if (state.phase !== 'matchover' || state.matchOverLock > 0) return;
      const p = getCanvasPos(e);
      if (
        p.x >= rematchRect.x &&
        p.x <= rematchRect.x + rematchRect.w &&
        p.y >= rematchRect.y &&
        p.y <= rematchRect.y + rematchRect.h
      ) {
        ctx.audio.sfx('click', 'wood');
        resetMatch();
      }
    };

    view.canvas.addEventListener('pointermove', onPointerMove);
    view.canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => {
      view.canvas.removeEventListener('pointermove', onPointerMove);
      view.canvas.removeEventListener('pointerdown', onPointerDown);
    });

    ctx.onResize(() => {
      const s = view.resize();
      W = s.w;
      H = s.h;
      computeLayout();
    });

    computeLayout();
    resetMatch();

    ctx.raf((dt, t) => {
      update(dt);
      render(t);
    });

    return {
      destroy() {},
      restart() {
        resetMatch();
      },
    };
  },
};
