// g058 - 街机迷宫吃豆人 (Arcade Pellet Chase)
// Visual Style: 经典街机霓虹机台 (霓虹与幻彩) | Palette: #050516, #facc15, #3b82f6

export default {
  id: 'g058',
  mount(container, ctx) {
    const { clamp, dist } = ctx.utils;
    const view = ctx.utils.createHiDPICanvas(container);
    const { canvas } = view;
    const g = view.ctx;
    let W = view.w;
    let H = view.h;

    const MAZE_TEMPLATE = [
      '###################',
      '#........#........#',
      '#o##.###.#.###.##o#',
      '#.................#',
      '#.##.#.#####.#.##.#',
      '#....#...#...#....#',
      '####.###.#.###.####',
      '####.#       #.####',
      '####.# ##-## #.####',
      'T   .  #   #  .   T',
      '####.# ##### #.####',
      '####.#       #.####',
      '####.# ##### #.####',
      '#........#........#',
      '#.##.###.#.###.##.#',
      '#o.#..... .....#.o#',
      '##.#.#.#####.#.#.##',
      '#....#...#...#....#',
      '#.######.#.######.#',
      '#.................#',
      '###################',
    ];

    const COLS = 19;
    const ROWS = 21;
    const DIRS = [
      { x: 0, y: -1, name: 'up' },
      { x: -1, y: 0, name: 'left' },
      { x: 0, y: 1, name: 'down' },
      { x: 1, y: 0, name: 'right' },
    ];

    const GHOST_SPECS = [
      { id: 'blinky', name: '赤影', color: '#ff3b5c', scatter: [17, 1], start: [9.5, 7.5], delay: 0, startMode: 'active' },
      { id: 'pinky', name: '粉魅', color: '#ff77d9', scatter: [1, 1], start: [9.5, 9.5], delay: 2.0, startMode: 'house' },
      { id: 'inky', name: '青算', color: '#22e5ff', scatter: [17, 19], start: [8.5, 9.5], delay: 5.0, startMode: 'house' },
      { id: 'clyde', name: '橙游', color: '#ff9f1c', scatter: [1, 19], start: [10.5, 9.5], delay: 8.0, startMode: 'house' },
    ];

    let grid = [];
    let pelletsLeft = 0;
    let pelletsTotal = 0;
    let stage = 1;
    let score = 0;
    let lives = 3;
    let wonOnce = false;

    let state = 'ready'; // ready | playing | dying | stageclear | gameover
    let stateTimer = 0;
    let freezeTimer = 0;
    let frightTimer = 0;
    let frightMax = 7.5;
    let ghostCombo = 0;
    let waveTimer = 0;
    let stageElapsed = 0;
    let chompTick = 0;

    let player = {};
    let ghosts = [];
    let fruit = null;
    let fruitSpawns = 0;
    let popups = [];
    let particles = [];

    function cellAt(c, r) {
      if (r < 0 || r >= ROWS) return '#';
      if (c < 0 || c >= COLS) return r === 9 ? 'T' : '#';
      return grid[r][c];
    }

    function walkablePlayer(c, r) {
      const ch = cellAt(c, r);
      return ch !== '#' && ch !== '-';
    }

    function walkableGhost(c, r, allowGate) {
      const ch = cellAt(c, r);
      if (ch === '#') return false;
      if (ch === '-' && !allowGate) return false;
      return true;
    }

    function buildStage(st, resetAll = false) {
      stage = st;
      if (resetAll) {
        score = 0;
        lives = 3;
        wonOnce = false;
      }
      grid = MAZE_TEMPLATE.map((row) => row.split(''));
      pelletsLeft = 0;
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          if (grid[r][c] === '.' || grid[r][c] === 'o') pelletsLeft++;
        }
      }
      pelletsTotal = pelletsLeft;
      fruit = null;
      fruitSpawns = 0;
      popups = [];
      particles = [];
      stageElapsed = 0;
      resetPositions();
      state = 'ready';
      stateTimer = 1.25;
      updateHud();
    }

    function resetPositions() {
      frightTimer = 0;
      ghostCombo = 0;
      waveTimer = 0;
      player = {
        x: 9.5,
        y: 15.5,
        dir: { x: -1, y: 0 },
        nextDir: { x: -1, y: 0 },
        mouth: 0,
        moving: false,
      };
      ghosts = GHOST_SPECS.map((sp) => ({
        ...sp,
        x: sp.start[0],
        y: sp.start[1],
        dir: { x: sp.id === 'blinky' ? -1 : 0, y: sp.id === 'blinky' ? 0 : -1 },
        mode: sp.startMode,
        release: Math.max(0, sp.delay - (stage - 1) * 0.6),
        frightened: false,
        lastTileKey: '',
      }));
    }

    function updateHud() {
      const frightStr = frightTimer > 0 ? ` · 能量反杀 ${frightTimer.toFixed(1)}s` : '';
      ctx.setHudInfo(`第 ${stage} 关 · 剩余豆子 ${pelletsLeft} · 生命 ${lives}${frightStr}`);
    }

    function spawnSparks(x, y, color, count = 10) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = 1.8 + Math.random() * 4.5;
        particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.45, color });
      }
    }

    function addPopup(x, y, text, color = '#facc15') {
      popups.push({ x, y, text, color, life: 0.95 });
    }

    function currentWaveIsScatter() {
      const t = waveTimer % 27;
      return t < 6.5;
    }

    function stepPlayer(dt) {
      const speed = 6.3 + Math.min(1.4, (stage - 1) * 0.25);
      // Allow instant 180-degree reversal
      if (player.nextDir.x === -player.dir.x && player.nextDir.y === -player.dir.y) {
        player.dir = { ...player.nextDir };
      }

      const col = Math.floor(player.x);
      const row = Math.floor(player.y);
      const cx = col + 0.5;
      const cy = row + 0.5;

      // Try turning if near tile center
      const distToCenter = Math.hypot(player.x - cx, player.y - cy);
      if (distToCenter < 0.16 && (player.nextDir.x !== player.dir.x || player.nextDir.y !== player.dir.y)) {
        if (walkablePlayer(col + player.nextDir.x, row + player.nextDir.y)) {
          player.x = cx;
          player.y = cy;
          player.dir = { ...player.nextDir };
        }
      }

      const nx = player.x + player.dir.x * speed * dt;
      const ny = player.y + player.dir.y * speed * dt;

      // Check forward wall collision relative to tile center
      const crossingCenter =
        (player.dir.x > 0 && player.x <= cx && nx >= cx) ||
        (player.dir.x < 0 && player.x >= cx && nx <= cx) ||
        (player.dir.y > 0 && player.y <= cy && ny >= cy) ||
        (player.dir.y < 0 && player.y >= cy && ny <= cy);

      if (crossingCenter && (player.nextDir.x !== player.dir.x || player.nextDir.y !== player.dir.y)) {
        if (walkablePlayer(col + player.nextDir.x, row + player.nextDir.y)) {
          player.x = cx;
          player.y = cy;
          player.dir = { ...player.nextDir };
          return;
        }
      }

      const aheadCol = col + player.dir.x;
      const aheadRow = row + player.dir.y;
      if (!walkablePlayer(aheadCol, aheadRow)) {
        const pastCenter =
          (player.dir.x > 0 && nx > cx) ||
          (player.dir.x < 0 && nx < cx) ||
          (player.dir.y > 0 && ny > cy) ||
          (player.dir.y < 0 && ny < cy);
        if (pastCenter) {
          player.x = cx;
          player.y = cy;
          player.moving = false;
          return;
        }
      }

      player.x = nx;
      player.y = ny;
      player.moving = true;

      // Bidirectional Wormhole Wrap on Row 9!
      if (row === 9) {
        if (player.x < 0.25) {
          player.x = COLS - 0.35;
          spawnSparks(0.5, 9.5, '#22e5ff', 10);
          spawnSparks(COLS - 0.5, 9.5, '#a78bfa', 10);
          ctx.audio.playTone(520, 0.08, 'sine', 0.16, 880);
        } else if (player.x > COLS - 0.25) {
          player.x = 0.35;
          spawnSparks(COLS - 0.5, 9.5, '#22e5ff', 10);
          spawnSparks(0.5, 9.5, '#a78bfa', 10);
          ctx.audio.playTone(520, 0.08, 'sine', 0.16, 880);
        }
      }

      // Eat pellets
      const pc = clamp(Math.floor(player.x), 0, COLS - 1);
      const pr = clamp(Math.floor(player.y), 0, ROWS - 1);
      const tile = grid[pr][pc];
      if (tile === '.' || tile === 'o') {
        grid[pr][pc] = ' ';
        pelletsLeft--;
        if (tile === '.') {
          score += 10;
          chompTick++;
          ctx.audio.playTone(chompTick % 2 === 0 ? 310 : 410, 0.045, 'triangle', 0.14, 240);
        } else {
          score += 50;
          frightMax = Math.max(3.8, 7.8 - (stage - 1) * 0.7);
          frightTimer = frightMax;
          ghostCombo = 0;
          for (const gh of ghosts) {
            if (gh.mode === 'active') {
              gh.frightened = true;
              gh.dir = { x: -gh.dir.x, y: -gh.dir.y };
              gh.lastTileKey = '';
            }
          }
          spawnSparks(pc + 0.5, pr + 0.5, '#facc15', 16);
          addPopup(pc + 0.5, pr + 0.5, '能量反杀!', '#22e5ff');
          ctx.audio.sfx('coin', 'retro');
        }
        ctx.reportScore(score);

        // Spawn bonus neon fruit at 35% and 70% eaten
        const eaten = pelletsTotal - pelletsLeft;
        if ((fruitSpawns === 0 && eaten >= Math.floor(pelletsTotal * 0.35)) ||
            (fruitSpawns === 1 && eaten >= Math.floor(pelletsTotal * 0.72))) {
          fruitSpawns++;
          fruit = { x: 9.5, y: 11.5, timer: 11.0, value: 400 + stage * 100 };
        }

        if (pelletsLeft <= 0) {
          score += 500 * stage;
          ctx.reportScore(score);
          ctx.audio.sfx('win', 'retro');
          if (!wonOnce) {
            wonOnce = true;
            ctx.reportState('won');
          }
          state = 'stageclear';
          stateTimer = 2.0;
        }
        updateHud();
      }

      // Bonus fruit pickup
      if (fruit && dist(player.x, player.y, fruit.x, fruit.y) < 0.65) {
        score += fruit.value;
        ctx.reportScore(score);
        addPopup(fruit.x, fruit.y, `+${fruit.value}`, '#ff77d9');
        spawnSparks(fruit.x, fruit.y, '#ff77d9', 14);
        ctx.audio.sfx('score', 'retro');
        fruit = null;
      }
    }

    function ghostTarget(gh) {
      if (gh.mode === 'eyes') return [9, 7];
      if (currentWaveIsScatter()) return gh.scatter;

      const pc = Math.floor(player.x);
      const pr = Math.floor(player.y);
      if (gh.id === 'blinky') return [pc, pr];
      if (gh.id === 'pinky') return [pc + player.dir.x * 4, pr + player.dir.y * 4];
      if (gh.id === 'inky') {
        const blinky = ghosts[0];
        const pivX = pc + player.dir.x * 2;
        const pivY = pr + player.dir.y * 2;
        return [pivX + (pivX - Math.floor(blinky.x)), pivY + (pivY - Math.floor(blinky.y))];
      }
      // Clyde: chases when > 6 tiles away, retreats to bottom-left corner when close
      return dist(gh.x, gh.y, player.x, player.y) > 6 ? [pc, pr] : gh.scatter;
    }

    function stepGhost(gh, dt) {
      if (gh.mode === 'house') {
        gh.release -= dt;
        gh.y = 9.5 + Math.sin(stageElapsed * 6 + gh.delay) * 0.16;
        if (gh.release <= 0) {
          gh.mode = 'exiting';
        }
        return;
      }

      if (gh.mode === 'exiting') {
        const sp = 4.2 * dt;
        if (Math.abs(gh.x - 9.5) > 0.06) {
          gh.x += Math.sign(9.5 - gh.x) * Math.min(sp, Math.abs(9.5 - gh.x));
        } else {
          gh.x = 9.5;
          gh.y -= sp;
          gh.dir = { x: 0, y: -1 };
          if (gh.y <= 7.5) {
            gh.y = 7.5;
            gh.mode = 'active';
            gh.dir = { x: Math.random() < 0.5 ? -1 : 1, y: 0 };
            gh.lastTileKey = '';
          }
        }
        return;
      }

      if (gh.mode === 'entering') {
        const sp = 7.5 * dt;
        gh.x = 9.5;
        gh.y += sp;
        if (gh.y >= 9.5) {
          gh.y = 9.5;
          gh.frightened = false;
          gh.mode = 'exiting';
        }
        return;
      }

      const baseSpeed = 5.45 + Math.min(1.6, (stage - 1) * 0.3);
      let speed = baseSpeed;
      if (gh.mode === 'eyes') speed = baseSpeed * 1.85;
      else if (gh.frightened) speed = baseSpeed * 0.58;
      else if (Math.floor(gh.y) === 9 && (gh.x < 3 || gh.x > COLS - 3)) speed = baseSpeed * 0.65;

      const col = Math.floor(gh.x);
      const row = Math.floor(gh.y);
      const cx = col + 0.5;
      const cy = row + 0.5;
      const tileKey = `${col},${row}`;

      // Eyes reached above gate -> enter ghost house to regenerate
      if (gh.mode === 'eyes' && col === 9 && row === 7 && Math.hypot(gh.x - 9.5, gh.y - 7.5) < 0.2) {
        gh.x = 9.5;
        gh.y = 7.5;
        gh.mode = 'entering';
        return;
      }

      // Decide turn at tile center
      const dCenter = Math.hypot(gh.x - cx, gh.y - cy);
      if (dCenter < 0.14 && gh.lastTileKey !== tileKey) {
        gh.lastTileKey = tileKey;
        const choices = [];
        for (const d of DIRS) {
          if (d.x === -gh.dir.x && d.y === -gh.dir.y) continue;
          if (walkableGhost(col + d.x, row + d.y, false)) choices.push(d);
        }
        if (choices.length === 0) {
          const rev = { x: -gh.dir.x, y: -gh.dir.y };
          if (walkableGhost(col + rev.x, row + rev.y, false)) choices.push(rev);
        }
        if (choices.length > 0) {
          let best = choices[0];
          if (gh.frightened && gh.mode !== 'eyes') {
            best = choices[Math.floor(Math.random() * choices.length)];
          } else {
            const [tx, ty] = ghostTarget(gh);
            let bestD = Infinity;
            for (const c of choices) {
              const d2 = Math.hypot(col + c.x - tx, row + c.y - ty);
              if (d2 < bestD) {
                bestD = d2;
                best = c;
              }
            }
          }
          if (best.x !== gh.dir.x || best.y !== gh.dir.y) {
            gh.x = cx;
            gh.y = cy;
            gh.dir = { x: best.x, y: best.y };
          }
        }
      }

      const nx = gh.x + gh.dir.x * speed * dt;
      const ny = gh.y + gh.dir.y * speed * dt;
      if (!walkableGhost(col + gh.dir.x, row + gh.dir.y, false)) {
        const hitWall =
          (gh.dir.x > 0 && nx > cx) ||
          (gh.dir.x < 0 && nx < cx) ||
          (gh.dir.y > 0 && ny > cy) ||
          (gh.dir.y < 0 && ny < cy);
        if (hitWall) {
          gh.x = cx;
          gh.y = cy;
          gh.lastTileKey = '';
          return;
        }
      }
      gh.x = nx;
      gh.y = ny;

      if (row === 9) {
        if (gh.x < 0.2) {
          gh.x = COLS - 0.3;
          gh.lastTileKey = '';
        } else if (gh.x > COLS - 0.2) {
          gh.x = 0.3;
          gh.lastTileKey = '';
        }
      }
    }

    function update(dt) {
      stageElapsed += dt;
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }
      for (let i = popups.length - 1; i >= 0; i--) {
        const pop = popups[i];
        pop.y -= dt * 1.1;
        pop.life -= dt;
        if (pop.life <= 0) popups.splice(i, 1);
      }

      if (freezeTimer > 0) {
        freezeTimer -= dt;
        return;
      }

      if (state === 'ready') {
        stateTimer -= dt;
        if (stateTimer <= 0) state = 'playing';
        return;
      }
      if (state === 'dying') {
        stateTimer -= dt;
        if (stateTimer <= 0) {
          if (lives <= 0) {
            state = 'gameover';
            ctx.reportScore(score);
            ctx.reportState('gameover');
          } else {
            resetPositions();
            state = 'ready';
            stateTimer = 1.1;
          }
          updateHud();
        }
        return;
      }
      if (state === 'stageclear') {
        stateTimer -= dt;
        if (stateTimer <= 0) buildStage(stage + 1, false);
        return;
      }
      if (state !== 'playing') return;

      waveTimer += dt;
      if (frightTimer > 0) {
        frightTimer = Math.max(0, frightTimer - dt);
        if (frightTimer <= 0) {
          for (const gh of ghosts) gh.frightened = false;
        }
        updateHud();
      }

      if (fruit) {
        fruit.timer -= dt;
        if (fruit.timer <= 0) fruit = null;
      }

      const subSteps = Math.max(1, Math.ceil(dt / 0.015));
      const sdt = dt / subSteps;
      for (let s = 0; s < subSteps; s++) {
        stepPlayer(sdt);
        if (state !== 'playing') return;
        for (const gh of ghosts) {
          stepGhost(gh, sdt);
          if (gh.mode !== 'active') continue;
          if (dist(player.x, player.y, gh.x, gh.y) < 0.56) {
            if (gh.frightened) {
              gh.mode = 'eyes';
              gh.frightened = false;
              ghostCombo++;
              const pts = 200 * Math.pow(2, Math.min(3, ghostCombo - 1));
              score += pts;
              ctx.reportScore(score);
              freezeTimer = 0.24;
              addPopup(gh.x, gh.y, `+${pts}`, '#22e5ff');
              spawnSparks(gh.x, gh.y, '#3b82f6', 16);
              ctx.audio.sfx('score', 'retro');
              ctx.audio.playTone(680, 0.14, 'square', 0.18, 1280);
            } else {
              lives--;
              state = 'dying';
              stateTimer = 1.25;
              spawnSparks(player.x, player.y, '#facc15', 22);
              ctx.audio.sfx('lose', 'retro');
              updateHud();
              return;
            }
          }
        }
      }
      if (player.moving) player.mouth += dt * 15;
    }

    function drawWallTile(x, y, px, py, tile) {
      const r = Math.max(3, tile * 0.24);
      const inset = tile * 0.12;
      g.fillStyle = '#091130';
      g.fillRect(px + 1, py + 1, tile - 2, tile - 2);
      g.strokeStyle = '#3b82f6';
      g.lineWidth = Math.max(1.5, tile * 0.09);
      // Draw borders only where adjacent tile is NOT a wall for crisp neon arcade tube look
      g.beginPath();
      const top = cellAt(x, y - 1) !== '#';
      const bot = cellAt(x, y + 1) !== '#';
      const lft = cellAt(x - 1, y) !== '#';
      const rgt = cellAt(x + 1, y) !== '#';
      if (top) { g.moveTo(px + inset, py + inset); g.lineTo(px + tile - inset, py + inset); }
      if (bot) { g.moveTo(px + inset, py + tile - inset); g.lineTo(px + tile - inset, py + tile - inset); }
      if (lft) { g.moveTo(px + inset, py + inset); g.lineTo(px + inset, py + tile - inset); }
      if (rgt) { g.moveTo(px + tile - inset, py + inset); g.lineTo(px + tile - inset, py + tile - inset); }
      g.stroke();

      // Subtle inner neon cyan highlight
      if (top || lft) {
        g.strokeStyle = 'rgba(147, 197, 253, 0.35)';
        g.lineWidth = 1;
        g.beginPath();
        if (top) { g.moveTo(px + r, py + inset + 2); g.lineTo(px + tile - r, py + inset + 2); }
        g.stroke();
      }
    }

    function drawGhost(gh, ox, oy, tile, t) {
      const gx = ox + gh.x * tile;
      const gy = oy + gh.y * tile;
      const rad = tile * 0.42;

      const flashing = gh.frightened && frightTimer < 2.2 && Math.floor(t * 9) % 2 === 0;
      const bodyColor = gh.frightened ? (flashing ? '#f8fafc' : '#2563eb') : gh.color;

      if (gh.mode !== 'eyes') {
        g.save();
        g.shadowColor = bodyColor;
        g.shadowBlur = 10;
        g.fillStyle = bodyColor;
        g.beginPath();
        g.arc(gx, gy - rad * 0.1, rad, Math.PI, 0, false);
        g.lineTo(gx + rad, gy + rad * 0.85);
        // Wavy arcade skirt
        const wave = Math.sin(t * 14 + gh.delay) * rad * 0.14;
        for (let i = 3; i >= 0; i--) {
          const sx = gx - rad + (i * 2 * rad) / 3;
          const sy = gy + rad * (i % 2 === 0 ? 0.85 : 0.56) + (i % 2 === 0 ? wave : -wave);
          g.lineTo(sx, sy);
        }
        g.closePath();
        g.fill();
        g.restore();
      }

      // Expressive eyes tracking travel direction
      if (gh.frightened && gh.mode !== 'eyes') {
        g.fillStyle = flashing ? '#ef4444' : '#fde047';
        g.beginPath();
        g.arc(gx - rad * 0.32, gy - rad * 0.1, rad * 0.14, 0, Math.PI * 2);
        g.arc(gx + rad * 0.32, gy - rad * 0.1, rad * 0.14, 0, Math.PI * 2);
        g.fill();
        // Zigzag scared mouth
        g.strokeStyle = flashing ? '#ef4444' : '#fde047';
        g.lineWidth = 1.5;
        g.beginPath();
        for (let i = 0; i <= 4; i++) {
          const mx = gx - rad * 0.45 + i * rad * 0.225;
          const my = gy + rad * 0.3 + (i % 2 === 0 ? -2 : 2);
          if (i === 0) g.moveTo(mx, my);
          else g.lineTo(mx, my);
        }
        g.stroke();
      } else {
        const exOff = gh.dir.x * rad * 0.16;
        const eyOff = gh.dir.y * rad * 0.16;
        for (const side of [-1, 1]) {
          const ex = gx + side * rad * 0.34;
          const ey = gy - rad * 0.12;
          g.fillStyle = '#ffffff';
          g.beginPath();
          g.arc(ex, ey, rad * 0.24, 0, Math.PI * 2);
          g.fill();
          g.fillStyle = '#0f172a';
          g.beginPath();
          g.arc(ex + exOff, ey + eyOff, rad * 0.12, 0, Math.PI * 2);
          g.fill();
        }
      }
    }

    function draw(t) {
      // Deep midnight neon arcade backdrop
      const bg = g.createRadialGradient(W / 2, H / 2, 20, W / 2, H / 2, Math.max(W, H) * 0.72);
      bg.addColorStop(0, '#0a0b29');
      bg.addColorStop(1, '#050516');
      g.fillStyle = bg;
      g.fillRect(0, 0, W, H);

      const padTop = 38;
      const padBot = 36;
      const tile = Math.floor(Math.min((W - 28) / COLS, (H - padTop - padBot) / ROWS));
      const bw = tile * COLS;
      const bh = tile * ROWS;
      const ox = Math.floor((W - bw) / 2);
      const oy = Math.floor(padTop + (H - padTop - padBot - bh) / 2);

      // Cabinet bezel glow
      g.save();
      g.strokeStyle = 'rgba(59, 130, 246, 0.45)';
      g.shadowColor = '#3b82f6';
      g.shadowBlur = 14;
      g.lineWidth = 2;
      g.strokeRect(ox - 4, oy - 4, bw + 8, bh + 8);
      g.restore();

      // Maze walls, gate, wormholes & pellets
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const ch = grid[r][c];
          const px = ox + c * tile;
          const py = oy + r * tile;
          if (ch === '#') {
            drawWallTile(c, r, px, py, tile);
          } else if (ch === '-') {
            g.fillStyle = '#f472b6';
            g.fillRect(px + 2, py + tile * 0.42, tile - 4, Math.max(3, tile * 0.16));
          } else if (ch === '.') {
            g.fillStyle = '#fef08a';
            g.beginPath();
            g.arc(px + tile / 2, py + tile / 2, Math.max(2, tile * 0.12), 0, Math.PI * 2);
            g.fill();
          } else if (ch === 'o') {
            const pulse = 0.78 + 0.25 * Math.sin(t * 7);
            g.save();
            g.shadowColor = '#facc15';
            g.shadowBlur = 12;
            g.fillStyle = '#facc15';
            g.beginPath();
            g.arc(px + tile / 2, py + tile / 2, tile * 0.27 * pulse, 0, Math.PI * 2);
            g.fill();
            g.restore();
          } else if (ch === 'T') {
            // Bidirectional neon wormhole portal
            const cx = px + tile / 2;
            const cy = py + tile / 2;
            g.save();
            g.strokeStyle = '#22e5ff';
            g.lineWidth = 2;
            g.beginPath();
            g.arc(cx, cy, tile * 0.36, t * 4, t * 4 + Math.PI * 1.3);
            g.stroke();
            g.strokeStyle = '#a78bfa';
            g.beginPath();
            g.arc(cx, cy, tile * 0.22, -t * 5, -t * 5 + Math.PI * 1.4);
            g.stroke();
            g.restore();
          }
        }
      }

      // Bonus neon cherry
      if (fruit) {
        const fx = ox + fruit.x * tile;
        const fy = oy + fruit.y * tile;
        g.save();
        g.shadowColor = '#ff3b5c';
        g.shadowBlur = 10;
        g.strokeStyle = '#4ade80';
        g.lineWidth = 1.6;
        g.beginPath();
        g.moveTo(fx - 3, fy + 2);
        g.quadraticCurveTo(fx, fy - 7, fx + 4, fy + 2);
        g.stroke();
        g.fillStyle = '#ff3b5c';
        g.beginPath();
        g.arc(fx - 4, fy + 3, tile * 0.18, 0, Math.PI * 2);
        g.arc(fx + 4, fy + 3, tile * 0.18, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }

      // Ghosts
      for (const gh of ghosts) drawGhost(gh, ox, oy, tile, t);

      // Player Pac-runner
      if (state !== 'gameover') {
        const px = ox + player.x * tile;
        const py = oy + player.y * tile;
        const rad = tile * 0.43;
        const faceAng = Math.atan2(player.dir.y, player.dir.x);
        const mouth = state === 'dying'
          ? clamp((1.25 - stateTimer) * 2.5, 0.2, Math.PI)
          : 0.08 + Math.abs(Math.sin(player.mouth)) * 0.56;

        g.save();
        g.translate(px, py);
        g.rotate(faceAng);
        g.shadowColor = '#facc15';
        g.shadowBlur = 12;
        g.fillStyle = '#facc15';
        g.beginPath();
        g.moveTo(0, 0);
        g.arc(0, 0, rad, mouth, Math.PI * 2 - mouth);
        g.closePath();
        g.fill();
        g.restore();
      }

      // Sparks & floating score popups
      for (const p of particles) {
        g.globalAlpha = clamp(p.life / 0.45, 0, 1);
        g.fillStyle = p.color;
        g.fillRect(ox + p.x * tile - 2, oy + p.y * tile - 2, 4, 4);
      }
      g.globalAlpha = 1;

      for (const pop of popups) {
        g.save();
        g.globalAlpha = clamp(pop.life / 0.95, 0, 1);
        g.fillStyle = pop.color;
        g.font = '700 13px monospace';
        g.textAlign = 'center';
        g.fillText(pop.text, ox + pop.x * tile, oy + pop.y * tile);
        g.restore();
      }

      // Subtle arcade CRT scanlines
      g.fillStyle = 'rgba(255, 255, 255, 0.025)';
      for (let y = 0; y < H; y += 3) g.fillRect(0, y, W, 1);

      // Top arcade marquee HUD
      g.fillStyle = '#facc15';
      g.font = '700 14px monospace';
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      g.fillText(`SCORE ${String(score).padStart(6, '0')}`, ox, Math.max(18, oy / 2));

      g.fillStyle = '#38bdf8';
      g.textAlign = 'right';
      const best = Math.max(score, ctx.getBestScore() || 0);
      g.fillText(`HI ${String(best).padStart(6, '0')} · STAGE ${stage}`, ox + bw, Math.max(18, oy / 2));

      // Bottom cabinet info: lives + 4 ghost badges
      const botY = Math.min(H - 16, oy + bh + 18);
      for (let i = 0; i < lives; i++) {
        const lx = ox + 10 + i * 20;
        g.fillStyle = '#facc15';
        g.beginPath();
        g.moveTo(lx, botY);
        g.arc(lx, botY, 7, 0.4, Math.PI * 2 - 0.4);
        g.closePath();
        g.fill();
      }
      g.font = '12px system-ui, sans-serif';
      g.textAlign = 'right';
      g.fillStyle = 'rgba(148, 163, 184, 0.85)';
      g.fillText('方向键/WASD 转向 · 左右虫洞可双向瞬移', ox + bw, botY);

      // Overlay banners
      if (state === 'ready' || state === 'stageclear' || state === 'gameover') {
        g.save();
        g.fillStyle = 'rgba(5, 5, 22, 0.82)';
        const cw = Math.min(340, W - 40);
        const ch = 84;
        g.fillRect(W / 2 - cw / 2, H / 2 - ch / 2, cw, ch);
        g.strokeStyle = state === 'gameover' ? '#ff3b5c' : '#facc15';
        g.lineWidth = 2;
        g.strokeRect(W / 2 - cw / 2, H / 2 - ch / 2, cw, ch);

        g.textAlign = 'center';
        g.fillStyle = state === 'gameover' ? '#ff3b5c' : '#facc15';
        g.font = '700 22px monospace';
        const title = state === 'ready' ? `STAGE ${stage} READY!` : state === 'stageclear' ? '迷宫全清！' : 'GAME OVER';
        g.fillText(title, W / 2, H / 2 - 10);
        g.fillStyle = '#e2e8f0';
        g.font = '13px system-ui, sans-serif';
        const sub = state === 'ready'
          ? '吃掉能量豆可反杀四只幽灵'
          : state === 'stageclear'
            ? `关卡通关奖励 +${500 * stage} · 进入第 ${stage + 1} 关`
            : `最终得分 ${score} · 按空格/R 或点击投币重来`;
        g.fillText(sub, W / 2, H / 2 + 18);
        g.restore();
      }
    }

    ctx.onKey((e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if (e.code === 'ArrowUp' || e.code === 'KeyW') player.nextDir = { x: 0, y: -1 };
      else if (e.code === 'ArrowDown' || e.code === 'KeyS') player.nextDir = { x: 0, y: 1 };
      else if (e.code === 'ArrowLeft' || e.code === 'KeyA') player.nextDir = { x: -1, y: 0 };
      else if (e.code === 'ArrowRight' || e.code === 'KeyD') player.nextDir = { x: 1, y: 0 };
      else if ((e.code === 'Space' || e.code === 'KeyR') && state === 'gameover') {
        buildStage(1, true);
        ctx.reportState('playing');
      }
    }, 'keydown');

    const onClick = () => {
      if (state === 'gameover') {
        buildStage(1, true);
        ctx.reportState('playing');
      }
    };
    canvas.addEventListener('click', onClick);
    ctx.addCleanup(() => canvas.removeEventListener('click', onClick));

    ctx.onResize(() => {
      const s = view.resize();
      W = s.w;
      H = s.h;
    });

    buildStage(1, true);
    ctx.reportState('playing');

    ctx.raf((dt, t) => {
      update(dt);
      draw(t);
    });

    return {
      restart() {
        buildStage(1, true);
        ctx.reportState('playing');
      },
      destroy() {},
    };
  },
};
