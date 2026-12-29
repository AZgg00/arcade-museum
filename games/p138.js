// p138 - 像素地牢建筑师 (Dungeon Architect Versus)
// Visual Style: 16-Bit Stone Dungeon Pixel Art (beveled dungeon bricks, flickering wall torches, slimes, spikes, locked crystal switch & ruby/sapphire knights)

export default {
  id: 'p138',
  mount(container, ctx) {
    const { clamp, lerp, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container, { pixelated: true });
    const c = view.ctx;
    let W = view.w;
    let H = view.h;

    const PAL = {
      voidBg: '#120e19',
      floorA: '#241e30',
      floorB: '#2b2438',
      wallTop: '#5b5073',
      wallFace: '#3e3652',
      wallDark: '#262033',
      torch: '#fbbf24',
      spikeMetal: '#cbd5e1',
      spikeDanger: '#ef4444',
      slime: '#4ade80',
      slimeDark: '#166534',
      switchCol: '#38bdf8',
      chestGold: '#facc15',
      exitGlow: '#a855f7',
      p1: '#f43f5e',
      p2: '#38bdf8',
      cream: '#f8fafc',
      muted: 'rgba(248, 250, 252, 0.56)',
    };

    const FONT = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, sans-serif';
    const MONO = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace';

    const DEFAULT_TARGET = 3;
    function getTargetScore() {
      const cfg = ctx.getCustomScoreConfig?.();
      return cfg && cfg.targetScore > 0 ? cfg.targetScore : DEFAULT_TARGET;
    }

    const COLS = 9;
    const ROWS = 7;
    const TILE = 44;
    const MAP_W = COLS * TILE;
    const MAP_H = ROWS * TILE;
    const START_CELL = { c: 0, r: 3 };
    const EXIT_CELL = { c: 8, r: 3 };
    const BUILD_TIME = 15;
    const RAID_TIME = 30;
    const MAX_BUDGET = 10;

    const TOOLS = ['wall', 'spike', 'slime', 'switch'];
    const TOOL_COST = { wall: 1, spike: 1, slime: 2, switch: 2 };
    const TOOL_NAME = { wall: '石墙(1)', spike: '地刺(1)', slime: '史莱姆(2)', switch: '机关锁(2)' };

    const layout = { leftX: 0, rightX: 0, mapY: 0, scale: 1, footerH: 28 };
    let rematchRect = { x: 0, y: 0, w: 0, h: 0 };

    function computeLayout() {
      const topH = 74;
      const availH = Math.max(200, H - topH - layout.footerH - 22);
      const availW = Math.max(300, W - 40);
      const gap = 36;
      layout.scale = Math.min((availW - gap) / (MAP_W * 2), availH / MAP_H);
      const mw = MAP_W * layout.scale;
      const mh = MAP_H * layout.scale;
      const total = mw * 2 + gap;
      layout.leftX = (W - total) * 0.5;
      layout.rightX = layout.leftX + mw + gap;
      layout.mapY = topH + (availH - mh) * 0.5;
    }

    function mapOriginX(sideIdx) { return sideIdx === 0 ? layout.leftX : layout.rightX; }
    function toSX(sideIdx, lx) { return mapOriginX(sideIdx) + lx * layout.scale; }
    function toSY(ly) { return layout.mapY + ly * layout.scale; }

    // ---- 16-bit Retro Dungeon Audio ----
    function playPixelPlace(kind) {
      const f = kind === 'wall' ? 280 : kind === 'spike' ? 520 : kind === 'slime' ? 420 : 740;
      ctx.audio.playTone(f, 0.06, 'square', 0.14, f * 1.15);
    }

    function playErrorBuzz() {
      ctx.audio.playTone(150, 0.1, 'sawtooth', 0.16, 120);
    }

    function playDash() {
      ctx.audio.playTone(340, 0.08, 'square', 0.14, 680);
    }

    function playHitDamage() {
      ctx.audio.playTone(180, 0.12, 'sawtooth', 0.22, 80);
      ctx.audio.playNoise(0.06, 0.2, 400, 2400);
    }

    function playSwitchUnlock() {
      [523.25, 659.25, 1046.5].forEach((f, i) => {
        ctx.setTimeout(() => ctx.audio.playTone(f, 0.12, 'square', 0.16), i * 55);
      });
    }

    function playChestPickup() {
      ctx.audio.playTone(784, 0.09, 'square', 0.16, 1174);
    }

    // ---- BFS Fairness Path Validator ----
    function isMapFair(grid) {
      // Every non-wall path must reach Exit AND any Switch!
      const vis = Array.from({ length: ROWS }, () => new Array(COLS).fill(false));
      const q = [[START_CELL.r, START_CELL.c]];
      vis[START_CELL.r][START_CELL.c] = true;
      const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
      while (q.length > 0) {
        const [r, col] = q.shift();
        for (const [dr, dc] of dirs) {
          const nr = r + dr, nc = col + dc;
          if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS) continue;
          if (vis[nr][nc] || grid[nr][nc] === 'wall') continue;
          vis[nr][nc] = true;
          q.push([nr, nc]);
        }
      }
      if (!vis[EXIT_CELL.r][EXIT_CELL.c]) return false;
      for (let r = 0; r < ROWS; r++) {
        for (let col = 0; col < COLS; col++) {
          if (grid[r][col] === 'switch' && !vis[r][col]) return false;
        }
      }
      return true;
    }

    function calcBudgetUsed(grid) {
      let sum = 0;
      for (let r = 0; r < ROWS; r++) {
        for (let col = 0; col < COLS; col++) {
          const t = grid[r][col];
          if (t && TOOL_COST[t]) sum += TOOL_COST[t];
        }
      }
      return sum;
    }

    // ---- State ----
    const held = new Set();
    let state = null;
    let particles = [];
    let warns = [];

    function spawnSparks(sideIdx, lx, ly, color, count = 12) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = 40 + Math.random() * 130;
        particles.push({
          sideIdx, x: lx, y: ly,
          vx: Math.cos(a) * s, vy: Math.sin(a) * s,
          r: 3, color,
          life: 0.28 + Math.random() * 0.24,
          maxLife: 0.52,
        });
      }
    }

    function addWarn(sideIdx, text) {
      warns.push({ sideIdx, text, life: 1.15, maxLife: 1.15 });
    }

    function makeBlueprint(builderId) {
      const grid = Array.from({ length: ROWS }, () => new Array(COLS).fill(null));
      return {
        builderId,
        grid,
        cursor: { c: 4, r: 3 },
        toolIdx: 0,
      };
    }

    function makeRaider(id, dungeonGrid) {
      // Spawn patrolling slimes from dungeonGrid
      const slimes = [];
      let hasSwitch = false;
      for (let r = 0; r < ROWS; r++) {
        for (let col = 0; col < COLS; col++) {
          if (dungeonGrid[r][col] === 'slime') {
            slimes.push({
              id: state.seq++,
              x: (col + 0.5) * TILE,
              y: (r + 0.5) * TILE,
              dir: (r + col) % 2 === 0 ? 1 : -1,
              axis: (r % 2 === 0) ? 'y' : 'x',
              spd: 88,
            });
          } else if (dungeonGrid[r][col] === 'switch') {
            hasSwitch = true;
          }
        }
      }

      // Place one optional golden speed chest on a free middle tile
      let chest = null;
      const candidates = [[1, 4], [5, 4], [2, 5], [4, 3], [3, 4]];
      for (const [cr, cc] of candidates) {
        if (!dungeonGrid[cr][cc]) {
          chest = { r: cr, c: cc, taken: false };
          break;
        }
      }

      return {
        id,
        grid: dungeonGrid,
        x: (START_CELL.c + 0.5) * TILE,
        y: (START_CELL.r + 0.5) * TILE,
        facingX: 1, facingY: 0,
        dashTimer: 0,
        dashCd: 0,
        stun: 0,
        invuln: 0,
        speedBoost: 0,
        gateLocked: hasSwitch,
        slimes,
        chest,
      };
    }

    function updateHud() {
      if (!state) return;
      const pTxt = state.subPhase === 'build'
        ? `地牢构筑 ${Math.ceil(state.phaseTimer)}s`
        : state.subPhase === 'raid'
          ? `互换闯关 ${Math.ceil(state.phaseTimer)}s`
          : '回合结算';
      ctx.setHudInfo(`P1 ${state.scores[1]} : ${state.scores[2]} P2 · 地牢建筑师 第${state.round}局 · ${pTxt} (先得${getTargetScore()}分)`);
    }

    function initRound() {
      state.blueprints = [makeBlueprint(1), makeBlueprint(2)];
      state.raiders = [null, null];
      state.subPhase = 'build'; // 'build' | 'raid' | 'roundover'
      state.phaseTimer = BUILD_TIME;
      state.phase = 'play';
      state.banner = `第 ${state.round} 局 · 在己方蓝图设计陷阱，稍后互换闯关!`;
      state.bannerTimer = 1.7;
      updateHud();
    }

    function resetMatch() {
      held.clear();
      particles = [];
      warns = [];
      state = {
        time: 0,
        phase: 'play',
        round: 1,
        scores: { 1: 0, 2: 0 },
        winner: 0,
        blueprints: [],
        raiders: [null, null],
        subPhase: 'build',
        phaseTimer: BUILD_TIME,
        seq: 1,
        banner: '',
        bannerTimer: 0,
        shake: 0,
      };
      initRound();
      ctx.reportState('playing');
      ctx.reportScore(0);
      ctx.audio.sfx('bell', 'retro');
    }

    function toggleBlueprintTile(sideIdx, r, col) {
      if (!state || state.phase !== 'play' || state.subPhase !== 'build') return;
      if ((r === START_CELL.r && col === START_CELL.c) || (r === EXIT_CELL.r && col === EXIT_CELL.c)) {
        playErrorBuzz();
        addWarn(sideIdx, '起点与出口不可封堵!');
        return;
      }

      const bp = state.blueprints[sideIdx];
      const grid = bp.grid;
      const cur = grid[r][col];
      const used = calcBudgetUsed(grid);

      // Determine next candidate type
      const tryList = cur === null
        ? [TOOLS[bp.toolIdx]]
        : TOOLS.slice(TOOLS.indexOf(cur) + 1).concat([null]);

      for (const nextType of tryList) {
        if (nextType === null) {
          grid[r][col] = null;
          ctx.audio.playTone(220, 0.05, 'square', 0.12, 160);
          return;
        }
        // Only 1 switch per dungeon
        if (nextType === 'switch') {
          let hasSw = false;
          for (let rr = 0; rr < ROWS; rr++) {
            for (let cc = 0; cc < COLS; cc++) {
              if ((rr !== r || cc !== col) && grid[rr][cc] === 'switch') hasSw = true;
            }
          }
          if (hasSw) continue;
        }
        const curCost = cur ? TOOL_COST[cur] : 0;
        const nextCost = TOOL_COST[nextType];
        if (used - curCost + nextCost > MAX_BUDGET) {
          if (cur === null) {
            playErrorBuzz();
            addWarn(sideIdx, `陷阱点数不足 (${used}/${MAX_BUDGET})`);
            return;
          }
          continue;
        }
        const prev = grid[r][col];
        grid[r][col] = nextType;
        if (!isMapFair(grid)) {
          grid[r][col] = prev;
          playErrorBuzz();
          addWarn(sideIdx, '必须保留通往出口与机关的路径!');
          if (cur === null) return;
          continue;
        }
        playPixelPlace(nextType);
        spawnSparks(sideIdx, (col + 0.5) * TILE, (r + 0.5) * TILE, PAL.torch, 7);
        return;
      }
      // Fallback: clear tile
      grid[r][col] = null;
      ctx.audio.playTone(220, 0.05, 'square', 0.12, 160);
    }

    function beginRaidPhase() {
      // SWAP! P1 (left, idx 0) raids P2's blueprint (blueprints[1]); P2 (right, idx 1) raids P1's blueprint (blueprints[0])!
      state.raiders = [
        makeRaider(1, state.blueprints[1].grid),
        makeRaider(2, state.blueprints[0].grid),
      ];
      state.subPhase = 'raid';
      state.phaseTimer = RAID_TIME;
      state.banner = '⚔️ 地牢互换完成! 冲向右侧紫色传送门! (F/O 翻滚闪避)';
      state.bannerTimer = 1.8;
      ctx.audio.sfx('bell', 'retro');
      updateHud();
    }

    function triggerDash(sideIdx) {
      if (!state || state.phase !== 'play' || state.subPhase !== 'raid') return;
      const rd = state.raiders[sideIdx];
      if (!rd || rd.dashCd > 0 || rd.stun > 0) return;
      rd.dashTimer = 0.22;
      rd.dashCd = 1.7;
      rd.invuln = 0.28;
      playDash();
      spawnSparks(sideIdx, rd.x, rd.y, sideIdx === 0 ? PAL.p1 : PAL.p2, 10);
    }

    function canOccupy(grid, x, y, rad) {
      if (x - rad < 2 || x + rad > MAP_W - 2 || y - rad < 2 || y + rad > MAP_H - 2) return false;
      const minC = clamp(Math.floor((x - rad) / TILE), 0, COLS - 1);
      const maxC = clamp(Math.floor((x + rad) / TILE), 0, COLS - 1);
      const minR = clamp(Math.floor((y - rad) / TILE), 0, ROWS - 1);
      const maxR = clamp(Math.floor((y + rad) / TILE), 0, ROWS - 1);
      for (let r = minR; r <= maxR; r++) {
        for (let col = minC; col <= maxC; col++) {
          if (grid[r][col] === 'wall') return false;
        }
      }
      return true;
    }

    function finishRound(winnerId, msg) {
      state.scores[winnerId] += 1;
      state.shake = 7;
      ctx.audio.sfx('win', 'retro');
      ctx.reportScore(Math.max(state.scores[1], state.scores[2]));
      updateHud();

      if (state.scores[winnerId] >= getTargetScore()) {
        state.phase = 'matchover';
        state.winner = winnerId;
        ctx.reportState('won');
      } else {
        state.subPhase = 'roundover';
        state.phaseTimer = 2.0;
        state.banner = msg;
        state.bannerTimer = 1.9;
      }
    }

    function update(dt) {
      if (!state) return;
      state.time += dt;
      if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 20);
      if (state.bannerTimer > 0) state.bannerTimer = Math.max(0, state.bannerTimer - dt);

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt; p.y += p.vy * dt;
        p.vx *= 0.9; p.vy *= 0.9;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }
      for (let i = warns.length - 1; i >= 0; i--) {
        warns[i].life -= dt;
        if (warns[i].life <= 0) warns.splice(i, 1);
      }

      if (state.phase !== 'play') return;

      const prevSec = Math.ceil(state.phaseTimer);
      state.phaseTimer = Math.max(0, state.phaseTimer - dt);
      if (Math.ceil(state.phaseTimer) !== prevSec) updateHud();

      if (state.subPhase === 'build') {
        if (state.phaseTimer <= 0) beginRaidPhase();
        return;
      }
      if (state.subPhase === 'roundover') {
        if (state.phaseTimer <= 0) {
          state.round += 1;
          initRound();
        }
        return;
      }

      // Raid Phase!
      const spikesUp = (state.time % 1.6) < 0.72;
      const knightR = 12;

      for (let sideIdx = 0; sideIdx < 2; sideIdx++) {
        const rd = state.raiders[sideIdx];
        if (!rd) continue;
        if (rd.dashTimer > 0) rd.dashTimer = Math.max(0, rd.dashTimer - dt);
        if (rd.dashCd > 0) rd.dashCd = Math.max(0, rd.dashCd - dt);
        if (rd.stun > 0) rd.stun = Math.max(0, rd.stun - dt);
        if (rd.invuln > 0) rd.invuln = Math.max(0, rd.invuln - dt);
        if (rd.speedBoost > 0) rd.speedBoost = Math.max(0, rd.speedBoost - dt);

        // Update patrolling slimes
        for (const sl of rd.slimes) {
          const step = sl.dir * sl.spd * dt;
          const nx = sl.axis === 'x' ? sl.x + step : sl.x;
          const ny = sl.axis === 'y' ? sl.y + step : sl.y;
          if (canOccupy(rd.grid, nx, ny, 12)) {
            sl.x = nx; sl.y = ny;
          } else {
            sl.dir *= -1;
          }
        }

        // Knight movement with corner sliding
        let ix = 0, iy = 0;
        if (sideIdx === 0) {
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
        if (ix !== 0 || iy !== 0) {
          const m = Math.hypot(ix, iy);
          ix /= m; iy /= m;
          rd.facingX = ix; rd.facingY = iy;
        }

        if (rd.stun <= 0) {
          const baseSpd = rd.dashTimer > 0 ? 310 : (rd.speedBoost > 0 ? 225 : 168);
          const mx = (rd.dashTimer > 0 ? rd.facingX : ix) * baseSpd * dt;
          const my = (rd.dashTimer > 0 ? rd.facingY : iy) * baseSpd * dt;
          if (canOccupy(rd.grid, rd.x + mx, rd.y, knightR)) rd.x += mx;
          if (canOccupy(rd.grid, rd.x, rd.y + my, knightR)) rd.y += my;
        }

        const curC = clamp(Math.floor(rd.x / TILE), 0, COLS - 1);
        const curR = clamp(Math.floor(rd.y / TILE), 0, ROWS - 1);

        // Crystal switch unlock
        if (rd.gateLocked && rd.grid[curR][curC] === 'switch') {
          rd.gateLocked = false;
          playSwitchUnlock();
          spawnSparks(sideIdx, (curC + 0.5) * TILE, (curR + 0.5) * TILE, PAL.switchCol, 18);
          addWarn(sideIdx, '机关解锁! 传送门开启!');
        }

        // Golden chest boost
        if (rd.chest && !rd.chest.taken && rd.chest.r === curR && rd.chest.c === curC) {
          rd.chest.taken = true;
          rd.speedBoost = 4.0;
          playChestPickup();
          spawnSparks(sideIdx, rd.x, rd.y, PAL.chestGold, 14);
          addWarn(sideIdx, '宝箱疾跑加速!');
        }

        // Spike or Slime hit (ignored during invuln / dash)
        if (rd.invuln <= 0) {
          let hit = false;
          if (spikesUp && rd.grid[curR][curC] === 'spike') hit = true;
          for (const sl of rd.slimes) {
            if (Math.hypot(rd.x - sl.x, rd.y - sl.y) < 22) { hit = true; break; }
          }
          if (hit) {
            rd.stun = 0.55;
            rd.invuln = 1.1;
            const backX = rd.x - rd.facingX * 26;
            const backY = rd.y - rd.facingY * 26;
            if (canOccupy(rd.grid, backX, backY, knightR)) {
              rd.x = backX; rd.y = backY;
            }
            state.shake = Math.max(state.shake, 5);
            playHitDamage();
            spawnSparks(sideIdx, rd.x, rd.y, PAL.spikeDanger, 14);
          }
        }

        // Reach Exit Staircase!
        const exitX = (EXIT_CELL.c + 0.5) * TILE;
        const exitY = (EXIT_CELL.r + 0.5) * TILE;
        if (Math.hypot(rd.x - exitX, rd.y - exitY) < 20) {
          if (rd.gateLocked) {
            addWarn(sideIdx, '出口已锁! 先踩蓝色机关!');
          } else {
            spawnSparks(sideIdx, exitX, exitY, PAL.exitGlow, 24);
            finishRound(rd.id, `P${rd.id} 突破敌方地牢率先逃生!`);
            return;
          }
        }
      }

      if (state.phaseTimer <= 0) {
        const exitX = (EXIT_CELL.c + 0.5) * TILE;
        const exitY = (EXIT_CELL.r + 0.5) * TILE;
        const r1 = state.raiders[0];
        const r2 = state.raiders[1];
        const score1 = (r1.gateLocked ? 300 : 0) + Math.hypot(r1.x - exitX, r1.y - exitY);
        const score2 = (r2.gateLocked ? 300 : 0) + Math.hypot(r2.x - exitX, r2.y - exitY);
        const w = score1 <= score2 ? 1 : 2;
        finishRound(w, `时间到! P${w} 更接近地牢出口获胜!`);
      }
    }

    // ---- Rendering (16-Bit Pixel Dungeon) ----
    function drawDungeon(sideIdx) {
      const ox = mapOriginX(sideIdx);
      const oy = layout.mapY;
      const s = layout.scale;
      const mw = MAP_W * s;
      const mh = MAP_H * s;
      const grid = state.subPhase === 'build' ? state.blueprints[sideIdx].grid : state.raiders[sideIdx].grid;
      const spikesUp = state.subPhase === 'build' || (state.time % 1.6) < 0.72;

      c.save();
      // Dungeon stone border frame
      c.fillStyle = PAL.wallDark;
      c.strokeStyle = sideIdx === 0 ? PAL.p1 : PAL.p2;
      c.lineWidth = 3;
      c.beginPath(); c.roundRect(ox - 5, oy - 5, mw + 10, mh + 10, 6); c.fill(); c.stroke();

      // Tiles
      for (let r = 0; r < ROWS; r++) {
        for (let col = 0; col < COLS; col++) {
          const tx = ox + col * TILE * s;
          const ty = oy + r * TILE * s;
          const tw = TILE * s;

          // Flagstone floor
          c.fillStyle = (r + col) % 2 === 0 ? PAL.floorA : PAL.floorB;
          c.fillRect(tx, ty, tw + 0.5, tw + 0.5);

          // Start & Exit markers
          if (r === START_CELL.r && col === START_CELL.c) {
            c.fillStyle = 'rgba(74, 222, 128, 0.22)';
            c.fillRect(tx + 3, ty + 3, tw - 6, tw - 6);
            c.fillStyle = '#86efac';
            c.font = `900 ${Math.round(11 * s)}px ${MONO}`;
            c.textAlign = 'center'; c.textBaseline = 'middle';
            c.fillText('START', tx + tw * 0.5, ty + tw * 0.5);
          } else if (r === EXIT_CELL.r && col === EXIT_CELL.c) {
            const locked = state.subPhase === 'raid' && state.raiders[sideIdx]?.gateLocked;
            c.fillStyle = locked ? 'rgba(100, 116, 139, 0.4)' : 'rgba(168, 85, 247, 0.35)';
            c.fillRect(tx + 2, ty + 2, tw - 4, tw - 4);
            c.strokeStyle = locked ? PAL.spikeMetal : PAL.exitGlow;
            c.lineWidth = 2.5;
            c.strokeRect(tx + 4, ty + 4, tw - 8, tw - 8);
            c.fillStyle = PAL.cream;
            c.font = `900 ${Math.round(12 * s)}px ${FONT}`;
            c.textAlign = 'center'; c.textBaseline = 'middle';
            c.fillText(locked ? '🔒门' : '出口', tx + tw * 0.5, ty + tw * 0.5);
          }

          const cell = grid[r][col];
          if (cell === 'wall') {
            c.fillStyle = PAL.wallFace;
            c.fillRect(tx + 1, ty + 1, tw - 2, tw - 2);
            c.fillStyle = PAL.wallTop;
            c.fillRect(tx + 1, ty + 1, tw - 2, tw * 0.42);
            // Brick mortar line
            c.strokeStyle = PAL.wallDark;
            c.lineWidth = 1.5;
            c.strokeRect(tx + 1.5, ty + 1.5, tw - 3, tw - 3);
          } else if (cell === 'spike') {
            c.fillStyle = '#181322';
            c.fillRect(tx + 5 * s, ty + 5 * s, tw - 10 * s, tw - 10 * s);
            const pts = [[0.28, 0.28], [0.72, 0.28], [0.28, 0.72], [0.72, 0.72]];
            for (const [fx, fy] of pts) {
              const px = tx + tw * fx;
              const py = ty + tw * fy;
              c.fillStyle = spikesUp ? PAL.spikeDanger : '#475569';
              c.beginPath();
              if (spikesUp) {
                c.moveTo(px, py - 6 * s);
                c.lineTo(px + 5 * s, py + 5 * s);
                c.lineTo(px - 5 * s, py + 5 * s);
              } else {
                c.arc(px, py, 2.5 * s, 0, Math.PI * 2);
              }
              c.fill();
            }
          } else if (cell === 'switch') {
            const pressed = state.subPhase === 'raid' && !state.raiders[sideIdx]?.gateLocked;
            c.fillStyle = pressed ? '#0284c7' : PAL.switchCol;
            c.beginPath();
            c.moveTo(tx + tw * 0.5, ty + 6 * s);
            c.lineTo(tx + tw - 8 * s, ty + tw * 0.5);
            c.lineTo(tx + tw * 0.5, ty + tw - 6 * s);
            c.lineTo(tx + 8 * s, ty + tw * 0.5);
            c.closePath();
            c.fill();
          } else if (cell === 'slime' && state.subPhase === 'build') {
            c.fillStyle = PAL.slime;
            c.beginPath();
            c.arc(tx + tw * 0.5, ty + tw * 0.54, 12 * s, Math.PI, 0);
            c.lineTo(tx + tw * 0.5 + 12 * s, ty + tw * 0.74);
            c.lineTo(tx + tw * 0.5 - 12 * s, ty + tw * 0.74);
            c.closePath();
            c.fill();
          }
        }
      }

      // Header bar
      const colAccent = sideIdx === 0 ? PAL.p1 : PAL.p2;
      c.fillStyle = '#1b1526';
      c.beginPath(); c.roundRect(ox, oy - 28, mw, 22, 6); c.fill();
      c.fillStyle = colAccent;
      c.beginPath(); c.arc(ox + 12, oy - 17, 5, 0, Math.PI * 2); c.fill();
      c.fillStyle = PAL.cream;
      c.font = `800 11px ${FONT}`;
      c.textAlign = 'left'; c.textBaseline = 'middle';
      if (state.subPhase === 'build') {
        const bp = state.blueprints[sideIdx];
        const used = calcBudgetUsed(bp.grid);
        c.fillText(`P${sideIdx + 1} 构筑蓝图 (给P${2 - sideIdx}闯关) · 点数 ${used}/${MAX_BUDGET} · ${TOOL_NAME[TOOLS[bp.toolIdx]]}`, ox + 22, oy - 17);
      } else {
        const rd = state.raiders[sideIdx];
        c.fillText(`P${sideIdx + 1} 闯关中 (P${2 - sideIdx}设计) · ${rd.gateLocked ? '🔒需先踩机关' : '✦出口已开!'}`, ox + 22, oy - 17);
      }

      // Build cursor
      if (state.subPhase === 'build') {
        const cur = state.blueprints[sideIdx].cursor;
        c.strokeStyle = PAL.torch;
        c.lineWidth = 3;
        c.strokeRect(ox + cur.c * TILE * s + 2, oy + cur.r * TILE * s + 2, TILE * s - 4, TILE * s - 4);
      }

      // Raid dynamic entities (chest, slimes, knight)
      if (state.subPhase === 'raid' && state.raiders[sideIdx]) {
        const rd = state.raiders[sideIdx];

        if (rd.chest && !rd.chest.taken) {
          const cx = toSX(sideIdx, (rd.chest.c + 0.5) * TILE);
          const cy = toSY((rd.chest.r + 0.5) * TILE);
          c.fillStyle = '#92400e';
          c.strokeStyle = PAL.chestGold;
          c.lineWidth = 2;
          c.fillRect(cx - 10 * s, cy - 8 * s, 20 * s, 16 * s);
          c.strokeRect(cx - 10 * s, cy - 8 * s, 20 * s, 16 * s);
          c.fillStyle = PAL.chestGold;
          c.fillRect(cx - 3 * s, cy - 2 * s, 6 * s, 5 * s);
        }

        for (const sl of rd.slimes) {
          const slx = ctx.smoothNet ? ctx.smoothNet(`sl${sl.id}x`, sl.x, 12, 160) : sl.x;
          const sly = ctx.smoothNet ? ctx.smoothNet(`sl${sl.id}y`, sl.y, 12, 160) : sl.y;
          const sx = toSX(sideIdx, slx);
          const sy = toSY(sly);
          const bounce = Math.abs(Math.sin(state.time * 7 + sl.id)) * 4 * s;
          c.fillStyle = PAL.slime;
          c.strokeStyle = PAL.slimeDark;
          c.lineWidth = 2;
          c.beginPath();
          c.arc(sx, sy - bounce, 12 * s, Math.PI, 0);
          c.lineTo(sx + 12 * s, sy + 7 * s - bounce);
          c.lineTo(sx - 12 * s, sy + 7 * s - bounce);
          c.closePath();
          c.fill();
          c.stroke();
          // Eyes
          c.fillStyle = '#0f172a';
          c.fillRect(sx - 5 * s, sy - 4 * s - bounce, 3 * s, 3 * s);
          c.fillRect(sx + 2 * s, sy - 4 * s - bounce, 3 * s, 3 * s);
        }

        // Knight Sprite
        const kx = ctx.smoothNet ? ctx.smoothNet(`kn${rd.id}x`, rd.x, 15, 180) : rd.x;
        const ky = ctx.smoothNet ? ctx.smoothNet(`kn${rd.id}y`, rd.y, 15, 180) : rd.y;
        const sx = toSX(sideIdx, kx);
        const sy = toSY(ky);
        c.save();
        if (rd.invuln > 0 && Math.floor(state.time * 20) % 2 === 0) c.globalAlpha = 0.5;
        // Dash ring
        if (rd.dashTimer > 0) {
          c.strokeStyle = PAL.torch;
          c.lineWidth = 3;
          c.beginPath(); c.arc(sx, sy, 16 * s, 0, Math.PI * 2); c.stroke();
        }
        c.fillStyle = sideIdx === 0 ? PAL.p1 : PAL.p2;
        c.strokeStyle = PAL.cream;
        c.lineWidth = 2;
        c.fillRect(sx - 10 * s, sy - 11 * s, 20 * s, 22 * s);
        c.strokeRect(sx - 10 * s, sy - 11 * s, 20 * s, 22 * s);
        // Visor slit
        c.fillStyle = '#0f172a';
        c.fillRect(sx - 7 * s, sy - 5 * s, 14 * s, 5 * s);
        c.fillStyle = PAL.torch;
        c.fillRect(sx - 4 * s, sy - 4 * s, 3 * s, 3 * s);
        c.fillRect(sx + 2 * s, sy - 4 * s, 3 * s, 3 * s);
        c.restore();
      }

      // Local warning text on this panel
      for (const wn of warns) {
        if (wn.sideIdx !== sideIdx) continue;
        c.save();
        c.globalAlpha = clamp(wn.life / wn.maxLife, 0, 1);
        c.fillStyle = PAL.torch;
        c.font = `900 13px ${FONT}`;
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(wn.text, ox + mw * 0.5, oy + mh - 18);
        c.restore();
      }

      c.restore();
    }

    function render() {
      c.save();
      if (state.shake > 0.1) {
        c.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
      }

      c.fillStyle = PAL.voidBg;
      c.fillRect(0, 0, W, H);

      // Flickering corner dungeon torch glow
      const flicker = 0.08 + 0.03 * Math.sin(state.time * 17);
      const tg = c.createRadialGradient(W * 0.5, H * 0.5, 40, W * 0.5, H * 0.5, W * 0.65);
      tg.addColorStop(0, `rgba(251, 191, 36, ${flicker})`);
      tg.addColorStop(1, 'rgba(18, 14, 25, 0)');
      c.fillStyle = tg;
      c.fillRect(0, 0, W, H);

      // Top HUD (leaving top-right clean)
      c.textBaseline = 'middle';
      c.textAlign = 'left';
      c.fillStyle = PAL.torch;
      c.font = `900 19px ${FONT}`;
      c.fillText('像素地牢建筑师', 18, 22);
      c.fillStyle = PAL.muted;
      c.font = `700 11px ${MONO}`;
      c.fillText(`16-BIT DUNGEON ARCHITECT · 第 ${state.round} 局 · 目标 ${getTargetScore()} 分`, 18, 43);

      const midX = W * 0.5;
      c.fillStyle = '#1f182c';
      c.strokeStyle = PAL.wallTop;
      c.lineWidth = 2;
      c.beginPath(); c.roundRect(midX - 160, 8, 320, 42, 8); c.fill(); c.stroke();
      c.font = `900 17px ${MONO}`;
      c.fillStyle = PAL.p1; c.textAlign = 'left'; c.fillText(`P1 ${state.scores[1]}`, midX - 144, 29);
      c.fillStyle = PAL.p2; c.textAlign = 'right'; c.fillText(`${state.scores[2]} P2`, midX + 144, 29);
      c.fillStyle = state.subPhase === 'build' ? PAL.torch : PAL.slime;
      c.font = `900 14px ${FONT}`;
      c.textAlign = 'center';
      c.fillText(state.subPhase === 'build' ? `构筑 ${Math.ceil(state.phaseTimer)}s` : `闯关 ${Math.ceil(state.phaseTimer)}s`, midX, 29);

      drawDungeon(0);
      drawDungeon(1);

      for (const p of particles) {
        c.save();
        c.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        c.fillStyle = p.color;
        c.fillRect(toSX(p.sideIdx, p.x) - 2, toSY(p.y) - 2, 4, 4);
        c.restore();
      }

      if (state.bannerTimer > 0 && state.phase !== 'matchover') {
        c.save();
        c.globalAlpha = clamp(state.bannerTimer * 1.4, 0, 1);
        c.fillStyle = 'rgba(18, 14, 25, 0.92)';
        c.strokeStyle = PAL.torch;
        c.lineWidth = 2;
        c.beginPath(); c.roundRect(W * 0.5 - 230, H * 0.5 - 26, 460, 52, 10); c.fill(); c.stroke();
        c.fillStyle = PAL.cream;
        c.font = `900 16px ${FONT}`;
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(state.banner, W * 0.5, H * 0.5);
        c.restore();
      }

      // Footer
      c.fillStyle = '#0b0811';
      c.fillRect(0, H - layout.footerH, W, layout.footerH);
      c.fillStyle = PAL.muted;
      c.font = `700 12px ${FONT}`;
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('阶段1(构筑): WASD/IJKL选格 + F/O放置或切换陷阱(石墙/地刺/史莱姆/机关锁) ｜ 阶段2(互换闯关): 移动 + F/O无敌翻滚冲向出口!', W * 0.5, H - layout.footerH * 0.5);

      if (state.phase === 'matchover') {
        c.save();
        c.fillStyle = 'rgba(10, 7, 15, 0.8)';
        c.fillRect(0, 0, W, H);
        const cw = Math.min(420, W - 36), ch = 250;
        const cx = (W - cw) * 0.5, cy = (H - ch) * 0.5;
        const winCol = state.winner === 1 ? PAL.p1 : PAL.p2;

        c.fillStyle = '#1d1729';
        c.strokeStyle = winCol;
        c.lineWidth = 4;
        c.beginPath(); c.roundRect(cx, cy, cw, ch, 14); c.fill(); c.stroke();

        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillStyle = PAL.torch;
        c.font = `900 13px ${MONO}`;
        c.fillText('MASTER DUNGEON ARCHITECT', W * 0.5, cy + 34);

        c.fillStyle = winCol;
        c.font = `900 25px ${FONT}`;
        c.fillText(`P${state.winner} 成为终极地牢大师!`, W * 0.5, cy + 76);

        c.fillStyle = PAL.cream;
        c.font = `900 38px ${MONO}`;
        c.fillText(`${state.scores[1]}  :  ${state.scores[2]}`, W * 0.5, cy + 124);

        const bw = 210, bh = 44;
        const bx = W * 0.5 - bw * 0.5, by = cy + ch - 58;
        rematchRect = { x: bx, y: by, w: bw, h: bh };
        c.fillStyle = winCol;
        c.beginPath(); c.roundRect(bx, by, bw, bh, 10); c.fill();
        c.fillStyle = PAL.cream;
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
      held.add(e.code);
      if (e.repeat || !state) return;

      if (state.phase === 'matchover') {
        if (e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter') resetMatch();
        return;
      }

      if (state.subPhase === 'build') {
        const b1 = state.blueprints[0];
        const b2 = state.blueprints[1];
        if (e.code === 'KeyW') b1.cursor.r = (b1.cursor.r + ROWS - 1) % ROWS;
        else if (e.code === 'KeyS') b1.cursor.r = (b1.cursor.r + 1) % ROWS;
        else if (e.code === 'KeyA') b1.cursor.c = (b1.cursor.c + COLS - 1) % COLS;
        else if (e.code === 'KeyD') b1.cursor.c = (b1.cursor.c + 1) % COLS;
        else if (e.code === 'KeyQ' || e.code === 'KeyE') b1.toolIdx = (b1.toolIdx + 1) % TOOLS.length;
        else if (e.code === 'KeyF' || e.code === 'Space') toggleBlueprintTile(0, b1.cursor.r, b1.cursor.c);

        else if (e.code === 'ArrowUp' || e.code === 'KeyI') b2.cursor.r = (b2.cursor.r + ROWS - 1) % ROWS;
        else if (e.code === 'ArrowDown' || e.code === 'KeyK') b2.cursor.r = (b2.cursor.r + 1) % ROWS;
        else if (e.code === 'ArrowLeft' || e.code === 'KeyJ') b2.cursor.c = (b2.cursor.c + COLS - 1) % COLS;
        else if (e.code === 'ArrowRight' || e.code === 'KeyL') b2.cursor.c = (b2.cursor.c + 1) % COLS;
        else if (e.code === 'KeyU' || e.code === 'KeyP') b2.toolIdx = (b2.toolIdx + 1) % TOOLS.length;
        else if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'KeyO') toggleBlueprintTile(1, b2.cursor.r, b2.cursor.c);
      } else if (state.subPhase === 'raid') {
        if (e.code === 'KeyF' || e.code === 'Space') triggerDash(0);
        else if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'KeyO') triggerDash(1);
      }
    }, 'keydown');

    ctx.onKey((e) => { held.delete(e.code); }, 'keyup');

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

      if (state.phase !== 'play' || state.subPhase !== 'build') return;
      const mw = MAP_W * layout.scale;
      const mh = MAP_H * layout.scale;
      const inLeft = px >= layout.leftX && px < layout.leftX + mw && py >= layout.mapY && py < layout.mapY + mh;
      const inRight = px >= layout.rightX && px < layout.rightX + mw && py >= layout.mapY && py < layout.mapY + mh;
      if (!inLeft && !inRight) return;

      const sideIdx = inLeft ? 0 : 1; // P1 always owns Left (0), P2 always owns Right (1)
      // Strict online side isolation!
      if (e.__arcadeSide && ((e.__arcadeSide === 'P1' && sideIdx !== 0) || (e.__arcadeSide === 'P2' && sideIdx !== 1))) {
        return;
      }

      const lx = (px - mapOriginX(sideIdx)) / layout.scale;
      const ly = (py - layout.mapY) / layout.scale;
      const col = clamp(Math.floor(lx / TILE), 0, COLS - 1);
      const r = clamp(Math.floor(ly / TILE), 0, ROWS - 1);
      state.blueprints[sideIdx].cursor = { c: col, r };
      toggleBlueprintTile(sideIdx, r, col);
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

    const cleanup = () => { held.clear(); };
    cleanup.destroy = cleanup;
    cleanup.restart = () => { held.clear(); resetMatch(); };
    return cleanup;
  },
};
