// p062 - 双人蒸汽铁路抢铺 (2P Steam Rail Race)
// Visual Style: 维多利亚黄铜铁路图 (工业与科技) | Palette: ['#efe2c4', '#b45309', '#1e3a5f']

export default {
  id: 'p062',
  mount(container, ctx) {
    const { clamp, lerp, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w, H = view.h;

    const PAL = {
      paper: '#efe2c4',
      paperDark: '#dfcc9e',
      paperTile: '#f6ecd3',
      brass: '#b45309',
      brassBright: '#f59e0b',
      brassGold: '#fde68a',
      brassDark: '#78350f',
      navy: '#1e3a5f',
      navyDark: '#0f223a',
      navySoft: 'rgba(30, 58, 95, 0.16)',
      p1: '#b91c1c',
      p1Glow: '#f97316',
      p2: '#1e3a5f',
      p2Glow: '#38bdf8',
      railSteel: '#475569',
      sleeper: '#7c4a21',
      ink: '#291d12',
    };

    const COLS = 6;
    const ROWS = 5;
    const DR = [-1, 0, 1, 0]; // 0:N, 1:E, 2:S, 3:W
    const DC = [0, 1, 0, -1];
    const EDGE_PT = [
      { x: 0, y: -0.5 },
      { x: 0.5, y: 0 },
      { x: 0, y: 0.5 },
      { x: -0.5, y: 0 },
    ];
    const TARGET_WINS = 2; // BO3

    let match = { p1Wins: 0, p2Wins: 0, round: 1 };
    let phase = 'playing'; // 'playing' | 'roundover' | 'matchover'
    let roundWinner = 0; // 0 tie, 1 P1, 2 P2
    let roundReason = '';
    let roundTimer = 0;
    let countdown = 7.5;
    let countdownMax = 7.5;
    let startRow = 2;
    let goalRow = 2;
    let clock = 0;
    let shakeT = 0, shakeMag = 0;

    let players = [];
    let particles = [];
    let callouts = [];
    let lay = { topH: 64, botH: 40, cell: 56, bw: 336, bh: 280, p1x: 20, p2x: 400, by: 90 };
    const rematchBtn = { x: 0, y: 0, w: 184, h: 46 };

    function getTilePairs(tile) {
      const r = ((tile.rot % 4) + 4) % 4;
      if (tile.type === 'straight') return [[(1 + r) & 3, (3 + r) & 3]];
      if (tile.type === 'curve') return [[(0 + r) & 3, (1 + r) & 3]];
      if (tile.type === 'cross') return [[0, 2], [1, 3]];
      return [];
    }

    function getExitDir(tile, entryDir) {
      if (!tile || tile.type === 'rock') return -1;
      for (const [a, b] of getTilePairs(tile)) {
        if (a === entryDir) return b;
        if (b === entryDir) return a;
      }
      return -1;
    }

    function wrapAngle(a) {
      while (a > Math.PI) a -= Math.PI * 2;
      while (a < -Math.PI) a += Math.PI * 2;
      return a;
    }

    function evalTilePos(entryDir, exitDir, u) {
      const p0 = EDGE_PT[entryDir];
      const p1 = EDGE_PT[exitDir];
      if (((entryDir + 2) & 3) === exitDir) {
        return {
          x: lerp(p0.x, p1.x, u),
          y: lerp(p0.y, p1.y, u),
          angle: Math.atan2(p1.y - p0.y, p1.x - p0.x),
        };
      }
      const cx = p0.x + p1.x;
      const cy = p0.y + p1.y;
      const a0 = Math.atan2(p0.y - cy, p0.x - cx);
      const a1 = Math.atan2(p1.y - cy, p1.x - cx);
      const da = wrapAngle(a1 - a0);
      const ang = a0 + da * u;
      return {
        x: cx + Math.cos(ang) * 0.5,
        y: cy + Math.sin(ang) * 0.5,
        angle: ang + (da > 0 ? Math.PI * 0.5 : -Math.PI * 0.5),
      };
    }

    function traceRoute(grid, sRow, gRow) {
      let r = sRow, col = 0, entry = 3;
      const visited = new Set();
      const connected = new Set();
      let reachedGoal = false;
      let steps = 0;

      while (r >= 0 && r < ROWS && col >= 0 && col < COLS) {
        const key = `${r},${col},${entry}`;
        if (visited.has(key)) break;
        visited.add(key);
        const exit = getExitDir(grid[r][col], entry);
        if (exit === -1) break;
        connected.add(`${r},${col}`);
        steps++;
        if (r === gRow && col === COLS - 1 && exit === 1) {
          reachedGoal = true;
          break;
        }
        r += DR[exit];
        col += DC[exit];
        entry = (exit + 2) & 3;
      }
      return { connected, reachedGoal, steps };
    }

    // Generate a winding guaranteed-solvable 6x5 railway map
    function generatePuzzle() {
      const sRow = Math.floor(Math.random() * ROWS);
      const gRow = Math.floor(Math.random() * ROWS);
      let bestPath = null;

      for (let attempt = 0; attempt < 80; attempt++) {
        const used = Array.from({ length: ROWS }, () => Array(COLS).fill(false));
        const path = [];
        let found = false;

        const dfs = (r, col) => {
          if (found) return;
          used[r][col] = true;
          path.push({ r, c: col });
          if (r === gRow && col === COLS - 1 && path.length >= 9) {
            found = true;
            return;
          }
          if (path.length < 15) {
            const dirs = [0, 1, 2, 3];
            for (let i = dirs.length - 1; i > 0; i--) {
              const j = Math.floor(Math.random() * (i + 1));
              [dirs[i], dirs[j]] = [dirs[j], dirs[i]];
            }
            for (const d of dirs) {
              const nr = r + DR[d], nc = col + DC[d];
              if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS && !used[nr][nc]) {
                if (nr === gRow && nc === COLS - 1 && path.length < 8) continue;
                dfs(nr, nc);
                if (found) return;
              }
            }
          }
          if (!found) {
            used[r][col] = false;
            path.pop();
          }
        };
        dfs(sRow, 0);
        if (found && path.length >= 9 && path.length <= 15) {
          bestPath = path;
          break;
        }
      }

      // Deterministic fallback winding path if random DFS misses
      if (!bestPath) {
        bestPath = [];
        for (let c0 = 0; c0 <= 2; c0++) bestPath.push({ r: sRow, c: c0 });
        const midR = sRow === 0 ? 1 : sRow - 1;
        bestPath.push({ r: midR, c: 2 }, { r: midR, c: 3 });
        let curR = midR;
        while (curR !== gRow) {
          curR += curR < gRow ? 1 : -1;
          bestPath.push({ r: curR, c: 3 });
        }
        bestPath.push({ r: gRow, c: 4 }, { r: gRow, c: 5 });
      }

      const grid = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
      const onPath = new Set(bestPath.map(p => `${p.r},${p.c}`));

      for (let i = 0; i < bestPath.length; i++) {
        const cur = bestPath[i];
        const prevDir = i === 0
          ? 3
          : DR.findIndex((dr, d) => cur.r + dr === bestPath[i - 1].r && cur.c + DC[d] === bestPath[i - 1].c);
        const nextDir = i === bestPath.length - 1
          ? 1
          : DR.findIndex((dr, d) => cur.r + dr === bestPath[i + 1].r && cur.c + DC[d] === bestPath[i + 1].c);

        let type = 'curve', solvedRot = 0;
        if (((prevDir + 2) & 3) === nextDir) {
          type = 'straight';
          solvedRot = (prevDir === 1 || prevDir === 3) ? 0 : 1;
        } else {
          type = 'curve';
          for (let rot = 0; rot < 4; rot++) {
            const a = rot & 3, b = (rot + 1) & 3;
            if ((a === prevDir && b === nextDir) || (b === prevDir && a === nextDir)) {
              solvedRot = rot;
              break;
            }
          }
        }
        // Scramble almost every path tile so players actively solve the route
        const scramble = type === 'straight'
          ? (Math.random() < 0.72 ? 1 : 0)
          : (Math.random() < 0.85 ? 1 + Math.floor(Math.random() * 3) : 0);
        const rot = (solvedRot + scramble) & 3;
        grid[cur.r][cur.c] = { type, rot, visualRot: rot, flash: 0 };
      }

      // Fill non-path cells with Victorian mountains & decoy rails
      let rocksLeft = 3;
      const freeCells = [];
      for (let r = 0; r < ROWS; r++) {
        for (let col = 0; col < COLS; col++) {
          if (!onPath.has(`${r},${col}`)) freeCells.push({ r, c: col });
        }
      }
      for (let i = freeCells.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [freeCells[i], freeCells[j]] = [freeCells[j], freeCells[i]];
      }
      for (const cell of freeCells) {
        if (rocksLeft > 0) {
          grid[cell.r][cell.c] = { type: 'rock', rot: 0, visualRot: 0, flash: 0 };
          rocksLeft--;
        } else {
          const rnd = Math.random();
          const type = rnd < 0.56 ? 'curve' : rnd < 0.9 ? 'straight' : 'cross';
          const rot = Math.floor(Math.random() * 4);
          grid[cell.r][cell.c] = { type, rot, visualRot: rot, flash: 0 };
        }
      }

      // Guarantee puzzle is NOT already solved at start
      if (traceRoute(grid, sRow, gRow).reachedGoal) {
        const mid = bestPath[Math.floor(bestPath.length * 0.5)];
        const t = grid[mid.r][mid.c];
        t.rot = (t.rot + 1) & 3;
        t.visualRot = t.rot;
      }

      return { grid, startRow: sRow, goalRow: gRow };
    }

    function cloneGrid(g) {
      return g.map(row => row.map(t => ({ ...t })));
    }

    function makePlayerState(id, grid, sRow) {
      return {
        id,
        grid,
        curR: sRow,
        curC: 0,
        connected: new Set(),
        reachedGoal: false,
        turbo: false,
        state: 'waiting', // 'waiting' | 'running' | 'won' | 'derailed'
        train: {
          r: sRow,
          c: -1,
          entry: 3,
          exit: 1,
          u: 0, // progress within current cell 0..1
          x: -0.75,
          y: sRow + 0.5,
          angle: 0,
          tilesDone: 0,
          smokeTimer: 0,
        },
      };
    }

    function startRound() {
      const puz = generatePuzzle();
      startRow = puz.startRow;
      goalRow = puz.goalRow;
      countdownMax = Math.max(5.5, 8.2 - (match.round - 1) * 0.8);
      countdown = countdownMax;
      phase = 'playing';
      roundWinner = 0;
      roundReason = '';
      roundTimer = 0;
      particles = [];
      callouts = [];

      players = [
        makePlayerState(1, cloneGrid(puz.grid), startRow),
        makePlayerState(2, cloneGrid(puz.grid), startRow),
      ];
      for (const pl of players) refreshPlayerRoute(pl, false);
      ctx.reportState('playing');
      updateHud();
    }

    function resetMatch() {
      match = { p1Wins: 0, p2Wins: 0, round: 1 };
      startRound();
    }

    function updateHud() {
      if (phase === 'matchover') {
        const champ = match.p1Wins > match.p2Wins ? 'P1 蒸汽红翼夺冠！' : 'P2 皇家蓝盾夺冠！';
        ctx.setHudInfo(`🏆 ${champ}  |  比分 ${match.p1Wins} : ${match.p2Wins}`);
        return;
      }
      if (phase === 'roundover') {
        ctx.setHudInfo(`第 ${match.round} 局结束 · ${roundReason}  |  比分 ${match.p1Wins} : ${match.p2Wins}`);
        return;
      }
      const status = countdown > 0 ? `汽压蓄能 ${countdown.toFixed(1)}s` : '🚂 蒸汽列车全线疾驰！';
      ctx.setHudInfo(`第 ${match.round} 局 (BO3)  |  P1 ${match.p1Wins}:${match.p2Wins} P2  |  ${status}`);
    }

    function boardOrigin(playerId) {
      return { x: playerId === 1 ? lay.p1x : lay.p2x, y: lay.by };
    }

    function tileCenterPx(playerId, r, col) {
      const o = boardOrigin(playerId);
      return { x: o.x + (col + 0.5) * lay.cell, y: o.y + (r + 0.5) * lay.cell };
    }

    function spawnSparks(x, y, color, count = 14, speed = 130, gravity = 200) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const v = speed * (0.3 + Math.random() * 0.85);
        particles.push({
          x, y,
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v - 25,
          life: 0,
          maxLife: 0.4 + Math.random() * 0.4,
          r: 2 + Math.random() * 3.5,
          color,
          gravity,
        });
      }
    }

    function spawnSmoke(x, y, dark = false) {
      particles.push({
        x: x + (Math.random() - 0.5) * 6,
        y: y + (Math.random() - 0.5) * 6,
        vx: (Math.random() - 0.5) * 18,
        vy: -26 - Math.random() * 24,
        life: 0,
        maxLife: 0.65 + Math.random() * 0.4,
        r: 4 + Math.random() * 5,
        color: dark ? 'rgba(40, 35, 32, 0.65)' : 'rgba(255, 250, 240, 0.72)',
        gravity: -15,
        expand: true,
      });
    }

    function addCallout(text, x, y, color = PAL.brassGold) {
      callouts.push({ text, x, y, color, life: 0, maxLife: 1.3 });
    }

    function triggerShake(mag, dur = 0.25) {
      shakeMag = Math.max(shakeMag, mag);
      shakeT = Math.max(shakeT, dur);
    }

    function playWhistle() {
      ctx.audio.playTone(587.3, 0.28, 'triangle', 0.22);
      ctx.audio.playTone(739.9, 0.32, 'sine', 0.18);
    }

    function launchTrain(pl) {
      if (pl.state !== 'waiting') return;
      const firstTile = pl.grid[startRow][0];
      const exit = getExitDir(firstTile, 3);
      if (exit === -1) {
        derailPlayer(pl, false);
        return;
      }
      pl.state = 'running';
      pl.train.r = startRow;
      pl.train.c = 0;
      pl.train.entry = 3;
      pl.train.exit = exit;
      pl.train.u = 0;
      playWhistle();
    }

    function refreshPlayerRoute(pl, allowTurbo = true) {
      const wasSolved = pl.reachedGoal;
      const res = traceRoute(pl.grid, startRow, goalRow);
      pl.connected = res.connected;
      pl.reachedGoal = res.reachedGoal;
      pl.turbo = res.reachedGoal;
      if (allowTurbo && !wasSolved && res.reachedGoal && (pl.state === 'waiting' || pl.state === 'running')) {
        const o = boardOrigin(pl.id);
        addCallout('⚡ 全线贯通！全速冲刺！', o.x + lay.bw * 0.5, o.y + lay.bh * 0.48, PAL.brassGold);
        ctx.audio.sfx('bell');
        spawnSparks(o.x + lay.bw - 8, o.y + (goalRow + 0.5) * lay.cell, PAL.brassGold, 22, 160);
        if (pl.state === 'waiting') launchTrain(pl);
      }
    }

    function rotateTile(pl, r, col) {
      if (phase !== 'playing') return;
      if (pl.state === 'won' || pl.state === 'derailed') return;
      const tile = pl.grid[r][col];
      if (!tile || tile.type === 'rock') {
        ctx.audio.playTone(170, 0.06, 'sawtooth', 0.14);
        return;
      }
      // Lock tile currently occupied by the moving locomotive
      if (pl.state === 'running' && pl.train.r === r && pl.train.c === col) {
        const pt = tileCenterPx(pl.id, r, col);
        addCallout('🔒 火车行驶中', pt.x, pt.y - 16, '#fca5a5');
        ctx.audio.playTone(190, 0.07, 'square', 0.14);
        return;
      }
      tile.rot += 1;
      tile.flash = 1;
      const pt = tileCenterPx(pl.id, r, col);
      spawnSparks(pt.x, pt.y, pl.id === 1 ? PAL.p1Glow : PAL.p2Glow, 6, 75, 90);
      ctx.audio.playTone(pl.id === 1 ? 520 : 620, 0.045, 'triangle', 0.22, pl.id === 1 ? 390 : 480);
      refreshPlayerRoute(pl, true);
    }

    function derailPlayer(pl, resolveNow = true) {
      if (pl.state === 'derailed' || pl.state === 'won') return;
      pl.state = 'derailed';
      const o = boardOrigin(pl.id);
      const tx = o.x + clamp(pl.train.x, 0, COLS) * lay.cell;
      const ty = o.y + clamp(pl.train.y, 0, ROWS) * lay.cell;
      spawnSparks(tx, ty, '#ef4444', 28, 190, 260);
      spawnSparks(tx, ty, PAL.brassBright, 20, 150, 240);
      for (let i = 0; i < 8; i++) spawnSmoke(tx, ty, true);
      addCallout('💥 脱轨！', tx, ty - 20, '#fca5a5');
      triggerShake(9, 0.34);
      ctx.audio.sfx('explosion');

      if (resolveNow && phase === 'playing') {
        const other = players[pl.id === 1 ? 1 : 0];
        if (other.state === 'derailed') {
          finishRound(0, '双方同时脱轨 · 本局平手重赛！');
        } else {
          finishRound(other.id, `P${pl.id} 铁轨未接通脱轨 · P${other.id} 胜！`);
        }
      }
    }

    function finishRound(winId, reason) {
      if (phase !== 'playing') return;
      roundWinner = winId;
      roundReason = reason;
      if (winId === 1) match.p1Wins++;
      else if (winId === 2) match.p2Wins++;

      const o = winId ? boardOrigin(winId) : { x: W * 0.5 - lay.bw * 0.5, y: lay.by };
      spawnSparks(o.x + lay.bw * 0.5, o.y + lay.bh * 0.5, PAL.brassGold, 36, 220, 210);
      ctx.audio.sfx('win');
      ctx.reportScore(Math.max(match.p1Wins, match.p2Wins));

      if (match.p1Wins >= TARGET_WINS || match.p2Wins >= TARGET_WINS) {
        phase = 'matchover';
        ctx.reportState('won');
      } else {
        phase = 'roundover';
        roundTimer = 2.4;
      }
      updateHud();
    }

    function updateTrain(pl, dt) {
      const tr = pl.train;
      const o = boardOrigin(pl.id);
      tr.smokeTimer += dt;

      if (pl.state === 'waiting') {
        tr.x = -0.32;
        tr.y = startRow + 0.5;
        tr.angle = 0;
        if (tr.smokeTimer > 0.24) {
          tr.smokeTimer = 0;
          spawnSmoke(o.x - 10, o.y + (startRow + 0.32) * lay.cell, false);
        }
        return;
      }
      if (pl.state !== 'running') return;

      const baseSpeed = 0.72 + (match.round - 1) * 0.08; // tiles per second
      const speed = pl.turbo ? 3.1 : baseSpeed;
      tr.u += speed * dt;

      while (tr.u >= 1 && pl.state === 'running') {
        tr.u -= 1;
        tr.tilesDone++;
        // Check Golden Station arrival!
        if (tr.r === goalRow && tr.c === COLS - 1 && tr.exit === 1) {
          pl.state = 'won';
          tr.x = COLS + 0.25;
          tr.y = goalRow + 0.5;
          tr.angle = 0;
          addCallout('🏆 抵达黄金车站！', o.x + lay.bw * 0.5, o.y + lay.bh * 0.45, PAL.brassGold);
          finishRound(pl.id, `P${pl.id} 率先驶入黄金车站！`);
          return;
        }
        const nr = tr.r + DR[tr.exit];
        const nc = tr.c + DC[tr.exit];
        const nextEntry = (tr.exit + 2) & 3;
        if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS) {
          derailPlayer(pl);
          return;
        }
        const nextExit = getExitDir(pl.grid[nr][nc], nextEntry);
        if (nextExit === -1) {
          derailPlayer(pl);
          return;
        }
        tr.r = nr;
        tr.c = nc;
        tr.entry = nextEntry;
        tr.exit = nextExit;
      }

      if (pl.state === 'running') {
        const loc = evalTilePos(tr.entry, tr.exit, clamp(tr.u, 0, 1));
        tr.x = tr.c + 0.5 + loc.x;
        tr.y = tr.r + 0.5 + loc.y;
        tr.angle = loc.angle;
        if (tr.smokeTimer > (pl.turbo ? 0.07 : 0.16)) {
          tr.smokeTimer = 0;
          spawnSmoke(o.x + tr.x * lay.cell, o.y + tr.y * lay.cell - 4, false);
        }
      }
    }

    function updateLayout() {
      lay.topH = clamp(H * 0.135, 58, 78);
      lay.botH = clamp(H * 0.085, 34, 48);
      const sidePad = clamp(W * 0.045, 22, 42);
      const midGap = clamp(W * 0.08, 44, 86);
      const maxBoardW = (W - sidePad * 2 - midGap) * 0.5;
      const maxBoardH = H - lay.topH - lay.botH - 28;
      lay.cell = Math.max(26, Math.floor(Math.min(maxBoardW / COLS, maxBoardH / ROWS)));
      lay.bw = lay.cell * COLS;
      lay.bh = lay.cell * ROWS;
      const totalW = lay.bw * 2 + midGap;
      lay.p1x = Math.floor((W - totalW) * 0.5);
      lay.p2x = lay.p1x + lay.bw + midGap;
      lay.by = Math.floor(lay.topH + (H - lay.topH - lay.botH - lay.bh) * 0.5 + 8);
      rematchBtn.x = W * 0.5 - rematchBtn.w * 0.5;
      rematchBtn.y = H * 0.5 + 50;
    }

    // Input: Keyboard (WASD+F for P1, IJKL+O transparently mapped to Arrow+Enter by ctx.onKey for P2)
    ctx.onKey((e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if (phase === 'matchover') {
        if (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyF') resetMatch();
        return;
      }
      if (phase === 'roundover') {
        if (e.code === 'Space' || e.code === 'Enter') {
          if (roundWinner !== 0) match.round++;
          startRound();
        }
        return;
      }
      const p1 = players[0];
      const p2 = players[1];
      if (!p1 || !p2) return;

      // P1 Controls: WASD + F / Space
      if (e.code === 'KeyW') p1.curR = (p1.curR + ROWS - 1) % ROWS;
      else if (e.code === 'KeyS') p1.curR = (p1.curR + 1) % ROWS;
      else if (e.code === 'KeyA') p1.curC = (p1.curC + COLS - 1) % COLS;
      else if (e.code === 'KeyD') p1.curC = (p1.curC + 1) % COLS;
      else if (e.code === 'KeyF' || e.code === 'Space') rotateTile(p1, p1.curR, p1.curC);

      // P2 Controls: IJKL + O (mapped to Arrow* + Enter by ctx.onKey)
      else if (e.code === 'ArrowUp') p2.curR = (p2.curR + ROWS - 1) % ROWS;
      else if (e.code === 'ArrowDown') p2.curR = (p2.curR + 1) % ROWS;
      else if (e.code === 'ArrowLeft') p2.curC = (p2.curC + COLS - 1) % COLS;
      else if (e.code === 'ArrowRight') p2.curC = (p2.curC + 1) % COLS;
      else if (e.code === 'Enter') rotateTile(p2, p2.curR, p2.curC);
    }, 'keydown');

    // Direct Multi-Touch & Mouse Click on Canvas (simultaneous 2P iPad play!)
    function onPointerDown(e) {
      e.preventDefault();
      const rect = view.canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;

      if (phase === 'matchover') {
        resetMatch();
        return;
      }
      if (phase === 'roundover') {
        if (roundWinner !== 0) match.round++;
        startRound();
        return;
      }

      for (const pl of players) {
        const o = boardOrigin(pl.id);
        if (x >= o.x && x < o.x + lay.bw && y >= o.y && y < o.y + lay.bh) {
          const col = Math.floor((x - o.x) / lay.cell);
          const r = Math.floor((y - o.y) / lay.cell);
          if (r >= 0 && r < ROWS && col >= 0 && col < COLS) {
            pl.curR = r;
            pl.curC = col;
            rotateTile(pl, r, col);
          }
          return;
        }
      }
    }

    view.canvas.style.touchAction = 'none';
    view.canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => view.canvas.removeEventListener('pointerdown', onPointerDown));

    // ---- Rendering ----
    function drawParchmentMap() {
      ctx.styles.drawParchment(c, W, H);
      // Victorian railway survey grid lines
      c.save();
      c.strokeStyle = 'rgba(30, 58, 95, 0.08)';
      c.lineWidth = 1;
      for (let x = 28; x < W; x += 48) {
        c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke();
      }
      for (let y = 28; y < H; y += 48) {
        c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke();
      }
      // Ornate Victorian double outer border
      c.strokeStyle = PAL.navy;
      c.lineWidth = 3;
      c.strokeRect(6, 6, W - 12, H - 12);
      c.strokeStyle = PAL.brass;
      c.lineWidth = 1.2;
      c.strokeRect(11, 11, W - 22, H - 22);

      // Center compass rose & vertical divider
      const mx = W * 0.5;
      const my = lay.by + lay.bh * 0.5;
      c.strokeStyle = 'rgba(180, 83, 9, 0.25)';
      c.setLineDash([4, 5]);
      c.beginPath();
      c.moveTo(mx, lay.by - 6);
      c.lineTo(mx, lay.by + lay.bh + 6);
      c.stroke();
      c.setLineDash([]);

      c.translate(mx, my);
      c.strokeStyle = 'rgba(30, 58, 95, 0.22)';
      c.lineWidth = 1.4;
      c.beginPath(); c.arc(0, 0, 16, 0, Math.PI * 2); c.stroke();
      for (let i = 0; i < 4; i++) {
        c.rotate(Math.PI * 0.5);
        c.fillStyle = i % 2 === 0 ? 'rgba(180, 83, 9, 0.45)' : 'rgba(30, 58, 95, 0.35)';
        c.beginPath(); c.moveTo(0, -18); c.lineTo(4, 0); c.lineTo(-4, 0); c.closePath(); c.fill();
      }
      c.restore();
    }

    function drawTopGaugeBar() {
      const barW = Math.min(W - 36, 680);
      const barH = clamp(lay.topH - 14, 44, 58);
      const x = (W - barW) * 0.5;
      const y = 14;

      c.save();
      c.beginPath();
      c.roundRect(x, y, barW, barH, 10);
      c.fillStyle = PAL.navyDark;
      c.fill();
      c.strokeStyle = PAL.brassBright;
      c.lineWidth = 2;
      c.stroke();

      // P1 brass badge
      c.textBaseline = 'middle';
      c.textAlign = 'left';
      c.fillStyle = '#fca5a5';
      c.font = '800 14px system-ui, sans-serif';
      c.fillText('P1 红翼号', x + 16, y + barH * 0.35);
      for (let i = 0; i < TARGET_WINS; i++) {
        c.fillStyle = i < match.p1Wins ? PAL.brassBright : 'rgba(239,226,196,0.22)';
        c.beginPath();
        c.arc(x + 24 + i * 18, y + barH * 0.72, 5.5, 0, Math.PI * 2);
        c.fill();
      }

      // P2 brass badge
      c.textAlign = 'right';
      c.fillStyle = '#7dd3fc';
      c.font = '800 14px system-ui, sans-serif';
      c.fillText('P2 蓝盾号', x + barW - 16, y + barH * 0.35);
      for (let i = 0; i < TARGET_WINS; i++) {
        c.fillStyle = i < match.p2Wins ? PAL.brassBright : 'rgba(239,226,196,0.22)';
        c.beginPath();
        c.arc(x + barW - 24 - i * 18, y + barH * 0.72, 5.5, 0, Math.PI * 2);
        c.fill();
      }

      // Center Steam Pressure Gauge & Round Counter
      const cx = W * 0.5;
      c.textAlign = 'center';
      c.fillStyle = PAL.paper;
      c.font = '800 13px system-ui, sans-serif';
      const label = countdown > 0
        ? `⚙ 蒸汽蓄压 ${countdown.toFixed(1)}s · 第 ${match.round} 局`
        : `🚂 列车全线出发！· 第 ${match.round} 局`;
      c.fillText(label, cx, y + barH * 0.34);

      // Pressure bar
      const pw = Math.min(220, barW * 0.36);
      const ph = 9;
      const px = cx - pw * 0.5;
      const py = y + barH * 0.65;
      const ratio = countdown > 0 ? 1 - countdown / countdownMax : 1;
      c.fillStyle = 'rgba(239, 226, 196, 0.16)';
      c.beginPath(); c.roundRect(px, py, pw, ph, 4); c.fill();
      const g = c.createLinearGradient(px, py, px + pw, py);
      g.addColorStop(0, '#f59e0b');
      g.addColorStop(0.75, '#ea580c');
      g.addColorStop(1, '#ef4444');
      c.fillStyle = g;
      c.beginPath(); c.roundRect(px, py, pw * clamp(ratio, 0, 1), ph, 4); c.fill();
      c.strokeStyle = 'rgba(253, 230, 138, 0.55)';
      c.lineWidth = 1;
      c.strokeRect(px, py, pw, ph);
      c.restore();
    }

    function drawRailTrack(type, s, isConnected) {
      const sleeperCol = isConnected ? '#92400e' : PAL.sleeper;
      const railCol = isConnected ? '#fef08a' : PAL.railSteel;
      const railBase = isConnected ? '#b45309' : '#1e293b';
      const gauge = s * 0.16;

      const drawStraight = (horiz) => {
        c.save();
        if (!horiz) c.rotate(Math.PI * 0.5);
        // Wooden sleepers
        c.fillStyle = sleeperCol;
        for (let i = -2; i <= 2; i++) {
          c.fillRect(i * s * 0.19 - s * 0.035, -gauge * 1.45, s * 0.07, gauge * 2.9);
        }
        // Dual rails
        for (const dy of [-gauge, gauge]) {
          c.fillStyle = railBase;
          c.fillRect(-s * 0.5, dy - 2.3, s, 4.6);
          c.fillStyle = railCol;
          c.fillRect(-s * 0.5, dy - 1.2, s, 2.2);
        }
        c.restore();
      };

      if (type === 'straight') {
        drawStraight(true);
      } else if (type === 'cross') {
        drawStraight(true);
        drawStraight(false);
        // Brass center crossing plate
        c.fillStyle = isConnected ? PAL.brassBright : PAL.brass;
        c.fillRect(-gauge * 0.7, -gauge * 0.7, gauge * 1.4, gauge * 1.4);
      } else if (type === 'curve') {
        // Curve connects North (0, -s/2) to East (s/2, 0), center at (+s/2, -s/2)
        const cx = s * 0.5, cy = -s * 0.5;
        const R = s * 0.5;
        // Sleepers radially along arc
        c.strokeStyle = sleeperCol;
        c.lineWidth = Math.max(2.5, s * 0.065);
        for (let i = 1; i <= 4; i++) {
          const a = Math.PI * 0.5 + (i / 5) * Math.PI * 0.5;
          c.beginPath();
          c.moveTo(cx + Math.cos(a) * (R - gauge * 1.45), cy + Math.sin(a) * (R - gauge * 1.45));
          c.lineTo(cx + Math.cos(a) * (R + gauge * 1.45), cy + Math.sin(a) * (R + gauge * 1.45));
          c.stroke();
        }
        // Outer & inner rails
        for (const rOff of [R - gauge, R + gauge]) {
          c.strokeStyle = railBase;
          c.lineWidth = 4.6;
          c.beginPath();
          c.arc(cx, cy, rOff, Math.PI * 0.5, Math.PI);
          c.stroke();
          c.strokeStyle = railCol;
          c.lineWidth = 2.2;
          c.beginPath();
          c.arc(cx, cy, rOff, Math.PI * 0.5, Math.PI);
          c.stroke();
        }
      }
    }

    function drawMountainTile(s) {
      c.fillStyle = '#d6c298';
      c.fillRect(-s * 0.48, -s * 0.48, s * 0.96, s * 0.96);
      // Inked Victorian alpine peaks
      c.fillStyle = '#7c6244';
      c.beginPath();
      c.moveTo(-s * 0.38, s * 0.32);
      c.lineTo(-s * 0.08, -s * 0.28);
      c.lineTo(s * 0.2, s * 0.32);
      c.closePath();
      c.fill();
      c.fillStyle = '#5c4630';
      c.beginPath();
      c.moveTo(-s * 0.04, s * 0.32);
      c.lineTo(s * 0.18, -s * 0.16);
      c.lineTo(s * 0.38, s * 0.32);
      c.closePath();
      c.fill();
      // Snow caps
      c.fillStyle = PAL.paper;
      c.beginPath();
      c.moveTo(-s * 0.16, -s * 0.1);
      c.lineTo(-s * 0.08, -s * 0.28);
      c.lineTo(s * 0.01, -s * 0.1);
      c.closePath();
      c.fill();
    }

    function drawLocomotive(x, y, angle, s, isP1, turbo) {
      c.save();
      c.translate(x, y);
      c.rotate(angle);
      const len = s * 0.56;
      const wid = s * 0.32;

      // Headlight beam
      const beam = c.createRadialGradient(len * 0.5, 0, 2, len * 1.1, 0, s * 0.65);
      beam.addColorStop(0, turbo ? 'rgba(254, 240, 138, 0.72)' : 'rgba(253, 230, 138, 0.42)');
      beam.addColorStop(1, 'rgba(253, 230, 138, 0)');
      c.fillStyle = beam;
      c.beginPath();
      c.moveTo(len * 0.45, -wid * 0.3);
      c.lineTo(len * 1.6, -wid * 1.3);
      c.lineTo(len * 1.6, wid * 1.3);
      c.lineTo(len * 0.45, wid * 0.3);
      c.closePath();
      c.fill();

      // Shadow
      c.fillStyle = 'rgba(0,0,0,0.34)';
      c.beginPath();
      c.roundRect(-len * 0.5, -wid * 0.5 + 3, len, wid, 5);
      c.fill();

      // Cowcatcher
      c.fillStyle = PAL.brassBright;
      c.beginPath();
      c.moveTo(len * 0.42, -wid * 0.45);
      c.lineTo(len * 0.66, 0);
      c.lineTo(len * 0.42, wid * 0.45);
      c.closePath();
      c.fill();

      // Boiler body
      c.fillStyle = isP1 ? PAL.p1 : PAL.p2;
      c.beginPath();
      c.roundRect(-len * 0.52, -wid * 0.52, len * 0.98, wid * 1.04, 5);
      c.fill();
      c.strokeStyle = PAL.brassGold;
      c.lineWidth = 1.6;
      c.stroke();

      // Cab roof & brass steam dome
      c.fillStyle = PAL.navyDark;
      c.fillRect(-len * 0.48, -wid * 0.46, len * 0.34, wid * 0.92);
      c.fillStyle = PAL.brassBright;
      c.beginPath();
      c.arc(len * 0.04, 0, wid * 0.25, 0, Math.PI * 2);
      c.fill();
      // Smokestack
      c.fillStyle = '#1e293b';
      c.beginPath();
      c.arc(len * 0.3, 0, wid * 0.2, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = PAL.brassGold;
      c.lineWidth = 1.2;
      c.stroke();
      c.restore();
    }

    function drawPlayerBoard(pl) {
      const o = boardOrigin(pl.id);
      const s = lay.cell;
      const isP1 = pl.id === 1;
      const accent = isP1 ? PAL.p1 : PAL.p2;
      const glow = isP1 ? PAL.p1Glow : PAL.p2Glow;

      // Board Header tag
      c.save();
      c.fillStyle = accent;
      c.font = '800 13px system-ui, sans-serif';
      c.textAlign = 'left';
      c.fillText(isP1 ? 'P1 红翼铁路局 · WASD+F / 点击' : 'P2 蓝盾铁路局 · IJKL+O / 点击', o.x, o.y - 10);
      c.textAlign = 'right';
      c.fillStyle = pl.reachedGoal ? PAL.brass : 'rgba(41, 29, 18, 0.72)';
      c.font = '700 12px system-ui, sans-serif';
      const statusTxt = pl.state === 'derailed' ? '💥 已脱轨' : pl.reachedGoal ? '⚡ 全线贯通!' : `已连通 ${pl.connected.size} 格`;
      c.fillText(statusTxt, o.x + lay.bw, o.y - 10);

      // Brass board housing frame
      c.fillStyle = 'rgba(15, 34, 58, 0.22)';
      c.beginPath(); c.roundRect(o.x - 4, o.y - 2, lay.bw + 12, lay.bh + 10, 10); c.fill();
      c.fillStyle = PAL.navyDark;
      c.beginPath(); c.roundRect(o.x - 6, o.y - 6, lay.bw + 12, lay.bh + 12, 9); c.fill();
      c.strokeStyle = pl.reachedGoal ? PAL.brassGold : PAL.brass;
      c.lineWidth = pl.reachedGoal ? 2.8 : 2;
      c.stroke();

      // Departure Depot on left edge
      const depY = o.y + (startRow + 0.5) * s;
      c.fillStyle = accent;
      c.beginPath();
      c.roundRect(o.x - 24, depY - s * 0.36, 20, s * 0.72, 4);
      c.fill();
      c.strokeStyle = PAL.brassGold;
      c.lineWidth = 1.6;
      c.stroke();
      c.fillStyle = PAL.brassGold;
      c.font = '800 10px system-ui, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('始', o.x - 14, depY);

      // Golden Station on right edge
      const stY = o.y + (goalRow + 0.5) * s;
      const stPulse = 0.5 + 0.5 * Math.sin(clock * 6);
      const stGrad = c.createLinearGradient(o.x + lay.bw + 4, stY - s * 0.4, o.x + lay.bw + 24, stY + s * 0.4);
      stGrad.addColorStop(0, '#fde68a');
      stGrad.addColorStop(1, '#d97706');
      c.fillStyle = stGrad;
      c.beginPath();
      c.roundRect(o.x + lay.bw + 4, stY - s * 0.38, 22, s * 0.76, 5);
      c.fill();
      c.strokeStyle = pl.reachedGoal ? '#fffbeb' : PAL.navyDark;
      c.lineWidth = pl.reachedGoal ? 2.2 : 1.5;
      c.stroke();
      c.fillStyle = PAL.navyDark;
      c.font = '900 11px system-ui, sans-serif';
      c.fillText('金', o.x + lay.bw + 15, stY);
      if (pl.reachedGoal) {
        c.strokeStyle = `rgba(254, 240, 138, ${0.45 + stPulse * 0.5})`;
        c.lineWidth = 2.5;
        c.beginPath();
        c.arc(o.x + lay.bw + 15, stY, s * 0.46 + stPulse * 4, 0, Math.PI * 2);
        c.stroke();
      }

      // Draw all 6x5 tiles
      for (let r = 0; r < ROWS; r++) {
        for (let col = 0; col < COLS; col++) {
          const tile = pl.grid[r][col];
          const tx = o.x + col * s;
          const ty = o.y + r * s;
          const isConn = pl.connected.has(`${r},${col}`);
          const isLocked = pl.state === 'running' && pl.train.r === r && pl.train.c === col;

          // Drafting tile plate
          c.fillStyle = isConn ? '#f9e7b7' : PAL.paperTile;
          c.fillRect(tx + 1, ty + 1, s - 2, s - 2);
          if (tile.flash > 0) {
            c.fillStyle = `rgba(245, 158, 11, ${tile.flash * 0.32})`;
            c.fillRect(tx + 1, ty + 1, s - 2, s - 2);
          }
          c.strokeStyle = isConn ? 'rgba(180, 83, 9, 0.55)' : 'rgba(30, 58, 95, 0.22)';
          c.lineWidth = 1;
          c.strokeRect(tx + 1, ty + 1, s - 2, s - 2);

          // Corner brass rivets
          c.fillStyle = 'rgba(180, 83, 9, 0.32)';
          c.fillRect(tx + 3, ty + 3, 2, 2);
          c.fillRect(tx + s - 5, ty + 3, 2, 2);
          c.fillRect(tx + 3, ty + s - 5, 2, 2);
          c.fillRect(tx + s - 5, ty + s - 5, 2, 2);

          c.save();
          c.translate(tx + s * 0.5, ty + s * 0.5);
          if (tile.type === 'rock') {
            drawMountainTile(s);
          } else {
            c.rotate(tile.visualRot * Math.PI * 0.5);
            drawRailTrack(tile.type, s, isConn);
          }
          c.restore();

          // Locked indicator if locomotive is on this tile
          if (isLocked) {
            c.strokeStyle = '#ef4444';
            c.lineWidth = 2;
            c.strokeRect(tx + 2.5, ty + 2.5, s - 5, s - 5);
          }
        }
      }

      // Entry / Exit directional arrows on edge tiles
      c.fillStyle = PAL.brassBright;
      c.beginPath();
      c.moveTo(o.x - 3, depY - 5); c.lineTo(o.x + 6, depY); c.lineTo(o.x - 3, depY + 5);
      c.closePath(); c.fill();
      c.beginPath();
      c.moveTo(o.x + lay.bw - 4, stY - 5); c.lineTo(o.x + lay.bw + 5, stY); c.lineTo(o.x + lay.bw - 4, stY + 5);
      c.closePath(); c.fill();

      // Active player cursor bracket
      if (phase === 'playing') {
        const cx = o.x + pl.curC * s;
        const cy = o.y + pl.curR * s;
        const pulse = 0.65 + 0.35 * Math.sin(clock * 8);
        c.strokeStyle = glow;
        c.lineWidth = 3;
        c.globalAlpha = pulse;
        c.strokeRect(cx + 2, cy + 2, s - 4, s - 4);
        c.globalAlpha = 1;
      }

      // Locomotive
      const tr = pl.train;
      drawLocomotive(o.x + tr.x * s, o.y + tr.y * s, tr.angle, s, isP1, pl.turbo);
      c.restore();
    }

    function drawFooterControls() {
      c.save();
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = 'rgba(30, 58, 95, 0.85)';
      c.font = '700 12px system-ui, sans-serif';
      c.fillText('P1: WASD 选格 + F 旋轨  ｜  P2: IJKL 选格 + O/回车 旋轨  ｜  支持双人直接点击铁轨旋转', W * 0.5, H - lay.botH * 0.45);
      c.restore();
    }

    function drawVfx() {
      for (const p of particles) {
        const u = p.life / p.maxLife;
        c.save();
        c.globalAlpha = 1 - u;
        c.fillStyle = p.color;
        c.beginPath();
        const rad = p.expand ? p.r * (1 + u * 1.4) : p.r * (1 - u * 0.5);
        c.arc(p.x, p.y, rad, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }
      for (const co of callouts) {
        const u = co.life / co.maxLife;
        c.save();
        c.globalAlpha = u < 0.15 ? u / 0.15 : 1 - Math.max(0, (u - 0.65) / 0.35);
        c.font = '800 17px system-ui, sans-serif';
        c.textAlign = 'center';
        c.strokeStyle = PAL.navyDark;
        c.lineWidth = 4;
        c.strokeText(co.text, co.x, co.y - u * 24);
        c.fillStyle = co.color;
        c.fillText(co.text, co.x, co.y - u * 24);
        c.restore();
      }
    }

    function drawOverlays() {
      if (phase === 'playing') return;
      c.save();
      c.fillStyle = 'rgba(15, 34, 58, 0.68)';
      c.fillRect(0, 0, W, H);

      const cw = Math.min(W - 36, 400);
      const ch = phase === 'matchover' ? 228 : 176;
      const cx = (W - cw) * 0.5;
      const cy = (H - ch) * 0.5;

      c.beginPath();
      c.roundRect(cx, cy, cw, ch, 14);
      c.fillStyle = PAL.paper;
      c.fill();
      c.strokeStyle = PAL.brass;
      c.lineWidth = 3;
      c.stroke();
      c.strokeStyle = PAL.navy;
      c.lineWidth = 1.2;
      c.strokeRect(cx + 6, cy + 6, cw - 12, ch - 12);

      c.textAlign = 'center';
      if (phase === 'roundover') {
        c.fillStyle = PAL.navyDark;
        c.font = '900 24px system-ui, sans-serif';
        const rTitle = roundWinner === 0 ? `💥 第 ${match.round} 局 · 双方平局` : `🚂 第 ${match.round} 局 · P${roundWinner} 获胜！`;
        c.fillText(rTitle, W * 0.5, cy + 54);
        c.fillStyle = PAL.brassDark;
        c.font = '700 14px system-ui, sans-serif';
        c.fillText(roundReason, W * 0.5, cy + 92);
        c.fillStyle = PAL.navy;
        c.font = '700 13px system-ui, sans-serif';
        c.fillText(`当前总比分 P1 ${match.p1Wins} : ${match.p2Wins} P2  ·  即将进入下一局...`, W * 0.5, cy + 132);
      } else {
        const champ = match.p1Wins > match.p2Wins ? '🏆 P1 红翼蒸汽局夺冠！' : '🏆 P2 蓝盾蒸汽局夺冠！';
        c.fillStyle = PAL.navyDark;
        c.font = '900 25px system-ui, sans-serif';
        c.fillText(champ, W * 0.5, cy + 54);
        c.fillStyle = PAL.brassDark;
        c.font = '700 15px system-ui, sans-serif';
        c.fillText(`最终比分  P1 ${match.p1Wins} : ${match.p2Wins} P2`, W * 0.5, cy + 92);
        c.fillStyle = PAL.navy;
        c.font = '600 13px system-ui, sans-serif';
        c.fillText(roundReason, W * 0.5, cy + 122);

        rematchBtn.x = W * 0.5 - rematchBtn.w * 0.5;
        rematchBtn.y = cy + 150;
        c.beginPath();
        c.roundRect(rematchBtn.x, rematchBtn.y, rematchBtn.w, rematchBtn.h, 10);
        c.fillStyle = PAL.navy;
        c.fill();
        c.strokeStyle = PAL.brassBright;
        c.lineWidth = 2;
        c.stroke();
        c.fillStyle = PAL.brassGold;
        c.font = '800 16px system-ui, sans-serif';
        c.fillText('再来一局 (点击/回车)', W * 0.5, rematchBtn.y + rematchBtn.h * 0.5 + 1);
      }
      c.restore();
    }

    function update(dt) {
      clock += dt;
      if (shakeT > 0) {
        shakeT = Math.max(0, shakeT - dt);
        if (shakeT === 0) shakeMag = 0;
      }

      // Smooth monotonic clockwise tile rotation & flash decay
      for (const pl of players) {
        for (let r = 0; r < ROWS; r++) {
          for (let col = 0; col < COLS; col++) {
            const tile = pl.grid[r][col];
            const diff = tile.rot - tile.visualRot;
            if (Math.abs(diff) > 0.004) {
              tile.visualRot += diff * Math.min(1, dt * 22);
            } else {
              tile.visualRot = tile.rot;
            }
            if (tile.flash > 0) tile.flash = Math.max(0, tile.flash - dt * 4);
          }
        }
      }

      if (phase === 'playing') {
        if (countdown > 0) {
          const prevCeil = Math.ceil(countdown);
          countdown = Math.max(0, countdown - dt);
          if (Math.ceil(countdown) < prevCeil && countdown <= 3 && countdown > 0) {
            ctx.audio.playTone(440 + (3 - Math.ceil(countdown)) * 90, 0.08, 'triangle', 0.16);
          }
          if (countdown === 0) {
            // Launch both waiting trains simultaneously and resolve simultaneous derailment fairly
            for (const pl of players) launchTrain(pl);
            const p1Dead = players[0].state === 'derailed';
            const p2Dead = players[1].state === 'derailed';
            if (p1Dead && p2Dead) {
              finishRound(0, '双方始发轨均未接通 · 本局平手重赛！');
            } else if (p1Dead) {
              finishRound(2, 'P1 始发轨未接通脱轨 · P2 胜！');
            } else if (p2Dead) {
              finishRound(1, 'P2 始发轨未接通脱轨 · P1 胜！');
            }
            updateHud();
          }
        }
        if (phase === 'playing') {
          for (const pl of players) updateTrain(pl, dt);
        }
        if (Math.floor(clock * 4) !== Math.floor((clock - dt) * 4)) updateHud();
      } else if (phase === 'roundover') {
        roundTimer -= dt;
        if (roundTimer <= 0) {
          if (roundWinner !== 0) match.round++;
          startRound();
        }
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life += dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += (p.gravity || 0) * dt;
        if (p.life >= p.maxLife) particles.splice(i, 1);
      }
      for (let i = callouts.length - 1; i >= 0; i--) {
        callouts[i].life += dt;
        if (callouts[i].life >= callouts[i].maxLife) callouts.splice(i, 1);
      }
    }

    function render() {
      c.save();
      if (shakeT > 0) {
        const s = shakeMag * (shakeT / 0.34);
        c.translate((Math.random() * 2 - 1) * s, (Math.random() * 2 - 1) * s);
      }
      drawParchmentMap();
      drawTopGaugeBar();
      for (const pl of players) drawPlayerBoard(pl);
      drawFooterControls();
      drawVfx();
      drawOverlays();
      c.restore();
    }

    ctx.onResize(() => {
      const sz = view.resize();
      W = sz.w;
      H = sz.h;
      updateLayout();
    });

    updateLayout();
    resetMatch();
    ctx.raf((dt) => {
      update(dt);
      render();
    });

    return {
      destroy() {},
      restart() {
        resetMatch();
      },
    };
  },
};
