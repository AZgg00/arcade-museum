// g057 - 黑色电影潜行盗 (Noir Silhouette Heist)
// Visual Style: 黑色电影剪影侦探 (几何与极简) | Palette: #121214, #eab308, #ef4444

export default {
  id: 'g057',
  mount(container, ctx) {
    const { clamp, lerp, dist } = ctx.utils;
    const view = ctx.utils.createHiDPICanvas(container);
    const { canvas } = view;
    const g = view.ctx;
    let W = view.w;
    let H = view.h;

    const LEVELS = [
      {
        name: '第一幕 · 档案室初试',
        coins: 2,
        map: [
          '################',
          '#P..#......#..E#',
          '#...#..CC..#...#',
          '#..............#',
          '###.##....##.###',
          '#......CC......#',
          '#..CC......CC..#',
          '#..............#',
          '#..#..F..F..#..#',
          '#..#........#..#',
          '################',
        ],
        guards: [
          { path: [[2.5, 3.5], [13.5, 3.5]], speed: 2.0, range: 4.6, fov: 0.78, pause: 0.7 },
          { path: [[13.5, 7.5], [2.5, 7.5]], speed: 2.1, range: 4.6, fov: 0.78, pause: 0.7 },
        ],
      },
      {
        name: '第二幕 · 双廊金库',
        coins: 2,
        map: [
          '################',
          '#P....#..F.#..E#',
          '#.CC..#....#...#',
          '#..........#...#',
          '#..###..####...#',
          '#..............#',
          '#..####..###...#',
          '#...#......#...#',
          '#.F.#..CC..#.F.#',
          '#...#......#...#',
          '################',
        ],
        guards: [
          { path: [[2.5, 5.5], [13.5, 5.5]], speed: 2.3, range: 4.8, fov: 0.8, pause: 0.6 },
          { path: [[7.5, 2.5], [10.5, 2.5], [10.5, 3.5], [7.5, 3.5]], speed: 1.8, range: 4.3, fov: 0.78, pause: 0.5 },
          { path: [[5.5, 7.5], [10.5, 7.5], [10.5, 9.5], [5.5, 9.5]], speed: 2.0, range: 4.5, fov: 0.8, pause: 0.5 },
        ],
      },
      {
        name: '第三幕 · 探照灯大厅',
        coins: 2,
        map: [
          '################',
          '#P.#........#.E#',
          '#..#..C..C..#..#',
          '#..............#',
          '#..C........C..#',
          '#......CC......#',
          '#..C........C..#',
          '#..............#',
          '#..#..C..C..#..#',
          '#F.#....F...#.F#',
          '################',
        ],
        guards: [
          { path: [[4.5, 3.5], [11.5, 3.5], [11.5, 7.5], [4.5, 7.5]], speed: 2.25, range: 4.8, fov: 0.8, pause: 0.4 },
          { path: [[11.5, 7.5], [4.5, 7.5], [4.5, 3.5], [11.5, 3.5]], speed: 2.25, range: 4.8, fov: 0.8, pause: 0.4 },
          { path: [[5.5, 1.5], [10.5, 1.5]], speed: 1.9, range: 4.4, fov: 0.82, pause: 0.8 },
          { path: [[10.5, 9.5], [5.5, 9.5]], speed: 1.9, range: 4.4, fov: 0.82, pause: 0.8 },
        ],
      },
      {
        name: '第四幕 · 交叉巡逻局',
        coins: 3,
        map: [
          '################',
          '#P..#...F..#..E#',
          '#...#..##..#...#',
          '#..............#',
          '###.##....##.###',
          '#...#......#...#',
          '#.F.#..CC..#.F.#',
          '#...#......#...#',
          '###.##....##.###',
          '#......F.......#',
          '################',
        ],
        guards: [
          { path: [[2.5, 3.5], [13.5, 3.5]], speed: 2.4, range: 4.8, fov: 0.8, pause: 0.5 },
          { path: [[13.5, 9.5], [2.5, 9.5]], speed: 2.4, range: 4.8, fov: 0.8, pause: 0.5 },
          { path: [[6.5, 3.5], [6.5, 9.5]], speed: 2.1, range: 4.5, fov: 0.78, pause: 0.6 },
          { path: [[9.5, 9.5], [9.5, 3.5]], speed: 2.1, range: 4.5, fov: 0.78, pause: 0.6 },
        ],
      },
      {
        name: '第五幕 · 总督密室',
        coins: 3,
        map: [
          '################',
          '#P.#.F....F.#.E#',
          '#..#..C..C..#..#',
          '#..............#',
          '#.##..####..##.#',
          '#..C..#FF#..C..#',
          '#.....#..#.....#',
          '#.##........##.#',
          '#..............#',
          '#..C..C..C..C..#',
          '################',
        ],
        guards: [
          { path: [[2.5, 3.5], [13.5, 3.5]], speed: 2.5, range: 5.0, fov: 0.82, pause: 0.45 },
          { path: [[13.5, 8.5], [2.5, 8.5]], speed: 2.5, range: 5.0, fov: 0.82, pause: 0.45 },
          { path: [[4.5, 3.5], [4.5, 8.5]], speed: 2.1, range: 4.6, fov: 0.78, pause: 0.6 },
          { path: [[11.5, 8.5], [11.5, 3.5]], speed: 2.1, range: 4.6, fov: 0.78, pause: 0.6 },
          { path: [[7.5, 7.5]], speed: 0, range: 4.5, fov: 0.85, sweep: [0.35, 2.79], sweepSpeed: 1.05 },
        ],
      },
    ];

    const COLS = 16;
    const ROWS = 11;
    const keys = new Set();

    let levelIdx = 0;
    let score = 0;
    let lives = 3;
    let gameState = 'playing'; // playing | caught | levelclear | won | gameover
    let stateTimer = 0;
    let ghostFloor = true;
    let floorTime = 0;
    let alarmFlash = 0;
    let bannerText = '';
    let bannerSub = '';

    let grid = [];
    let player = { x: 1.5, y: 1.5, r: 0.3, angle: 0, stepCd: 0, coins: 2, moving: false, sneak: false };
    let files = [];
    let exitPos = { x: 14.5, y: 1.5 };
    let guards = [];
    let ripples = [];
    let particles = [];
    let tossedCoins = [];

    function isSolid(tx, ty) {
      if (tx < 0 || ty < 0 || tx >= COLS || ty >= ROWS) return true;
      const ch = grid[ty][tx];
      return ch === '#' || ch === 'C';
    }

    function hasLOS(x1, y1, x2, y2) {
      const d = Math.hypot(x2 - x1, y2 - y1);
      const steps = Math.max(1, Math.ceil(d / 0.08));
      const dx = (x2 - x1) / steps;
      const dy = (y2 - y1) / steps;
      let cx = x1;
      let cy = y1;
      for (let i = 1; i < steps; i++) {
        cx += dx;
        cy += dy;
        if (isSolid(Math.floor(cx), Math.floor(cy))) return false;
      }
      return true;
    }

    function castRay(ox, oy, ang, maxDist) {
      const dx = Math.cos(ang) * 0.07;
      const dy = Math.sin(ang) * 0.07;
      let cx = ox;
      let cy = oy;
      let tr = 0;
      while (tr < maxDist) {
        cx += dx;
        cy += dy;
        tr += 0.07;
        if (isSolid(Math.floor(cx), Math.floor(cy))) {
          return { x: cx - dx, y: cy - dy };
        }
      }
      return { x: ox + Math.cos(ang) * maxDist, y: oy + Math.sin(ang) * maxDist };
    }

    function angleDiff(a, b) {
      let d = b - a;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      return d;
    }

    function loadLevel(idx, keepLives = true) {
      levelIdx = idx;
      const def = LEVELS[idx];
      grid = def.map.map((r) => r.split(''));
      files = [];
      ripples = [];
      particles = [];
      tossedCoins = [];
      ghostFloor = true;
      floorTime = 0;
      alarmFlash = 0;
      if (!keepLives) {
        lives = 3;
        score = 0;
      }

      for (let y = 0; y < ROWS; y++) {
        for (let x = 0; x < COLS; x++) {
          const ch = grid[y][x];
          if (ch === 'P') {
            player.x = x + 0.5;
            player.y = y + 0.5;
            player.angle = 0;
            player.stepCd = 0;
            player.coins = def.coins;
          } else if (ch === 'F') {
            files.push({ x: x + 0.5, y: y + 0.5, taken: false, pulse: Math.random() * 6 });
          } else if (ch === 'E') {
            exitPos = { x: x + 0.5, y: y + 0.5 };
          }
        }
      }

      guards = def.guards.map((gd) => {
        const p0 = gd.path[0];
        const p1 = gd.path[1] || p0;
        const initAng = gd.sweep ? gd.sweep[0] : Math.atan2(p1[1] - p0[1], p1[0] - p0[0]);
        return {
          x: p0[0],
          y: p0[1],
          path: gd.path,
          wp: gd.path.length > 1 ? 1 : 0,
          speed: gd.speed,
          range: gd.range,
          fov: gd.fov,
          pauseMax: gd.pause || 0.5,
          pause: 0,
          angle: initAng,
          sweep: gd.sweep || null,
          sweepSpeed: gd.sweepSpeed || 1,
          sweepT: 0,
          alert: 0, // 0..1
          investigate: null, // {x, y, timer}
          seeing: false,
        };
      });

      gameState = 'playing';
      bannerText = def.name;
      bannerSub = '窃取全部机密档案并撤离';
      stateTimer = 1.6;
      updateHud();
    }

    function updateHud() {
      const taken = files.filter((f) => f.taken).length;
      const status = taken === files.length ? '出口已解锁' : `档案 ${taken}/${files.length}`;
      ctx.setHudInfo(`第 ${levelIdx + 1}/${LEVELS.length} 幕 · ${status} · 硬币 ${player.coins} · 生命 ${lives}`);
    }

    function spawnBurst(x, y, color, count = 12) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 1.2 + Math.random() * 3.0;
        particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.45 + Math.random() * 0.35, max: 0.8, color });
      }
    }

    function emitNoise(x, y, radius, strong = false) {
      ripples.push({ x, y, r: 0.15, maxR: radius, life: 1, strong });
      for (const gd of guards) {
        if (dist(gd.x, gd.y, x, y) <= radius + 0.6) {
          gd.investigate = { x, y, timer: strong ? 3.2 : 1.9 };
          if (!strong && gd.alert < 0.25) gd.alert = 0.25;
        }
      }
    }

    function tossCoin() {
      if (gameState !== 'playing' || player.coins <= 0) return;
      player.coins--;
      const dirX = Math.cos(player.angle);
      const dirY = Math.sin(player.angle);
      let tx = player.x;
      let ty = player.y;
      for (let s = 0; s < 35; s++) {
        const nx = tx + dirX * 0.1;
        const ny = ty + dirY * 0.1;
        if (isSolid(Math.floor(nx), Math.floor(ny))) break;
        tx = nx;
        ty = ny;
      }
      tossedCoins.push({ x: tx, y: ty, life: 4.0 });
      emitNoise(tx, ty, 5.2, true);
      ctx.audio.sfx('coin', 'default');
      updateHud();
    }

    function moveEntity(ent, dx, dy, r) {
      const nx = ent.x + dx;
      if (!collides(nx, ent.y, r)) ent.x = nx;
      const ny = ent.y + dy;
      if (!collides(ent.x, ny, r)) ent.y = ny;
    }

    function collides(cx, cy, r) {
      const minX = Math.floor(cx - r);
      const maxX = Math.floor(cx + r);
      const minY = Math.floor(cy - r);
      const maxY = Math.floor(cy + r);
      for (let ty = minY; ty <= maxY; ty++) {
        for (let tx = minX; tx <= maxX; tx++) {
          if (isSolid(tx, ty)) {
            const nearX = clamp(cx, tx, tx + 1);
            const nearY = clamp(cy, ty, ty + 1);
            if (Math.hypot(cx - nearX, cy - nearY) < r) return true;
          }
        }
      }
      return false;
    }

    function triggerCaught() {
      if (gameState !== 'playing') return;
      ghostFloor = false;
      lives--;
      alarmFlash = 1.0;
      ctx.audio.sfx('lose', 'default');
      ctx.audio.playTone(620, 0.22, 'sawtooth', 0.22, 420);
      spawnBurst(player.x, player.y, '#ef4444', 18);
      if (lives <= 0) {
        gameState = 'gameover';
        bannerText = '行动败露';
        bannerSub = `最终得分 ${score} · 按 R 或点击重新潜入`;
        ctx.reportScore(score);
        ctx.reportState('gameover');
      } else {
        gameState = 'caught';
        stateTimer = 1.35;
        bannerText = '已被发现！';
        bannerSub = `剩余潜行机会：${lives}`;
      }
      updateHud();
    }

    function update(dt) {
      if (stateTimer > 0) stateTimer = Math.max(0, stateTimer - dt);
      alarmFlash = Math.max(0, alarmFlash - dt * 1.4);

      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i];
        rp.r += dt * (rp.strong ? 7.5 : 4.2);
        rp.life = 1 - rp.r / rp.maxR;
        if (rp.life <= 0) ripples.splice(i, 1);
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
      for (let i = tossedCoins.length - 1; i >= 0; i--) {
        tossedCoins[i].life -= dt;
        if (tossedCoins[i].life <= 0) tossedCoins.splice(i, 1);
      }

      if (gameState === 'caught') {
        if (stateTimer <= 0) loadLevel(levelIdx, true);
        return;
      }
      if (gameState === 'levelclear') {
        if (stateTimer <= 0) loadLevel(levelIdx + 1, true);
        return;
      }
      if (gameState !== 'playing') return;

      floorTime += dt;

      // Player movement
      let ix = 0;
      let iy = 0;
      if (keys.has('KeyW') || keys.has('ArrowUp')) iy -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) iy += 1;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) ix -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) ix += 1;

      const sneak = keys.has('ShiftLeft') || keys.has('ShiftRight');
      player.sneak = sneak;
      player.moving = ix !== 0 || iy !== 0;

      if (player.moving) {
        const len = Math.hypot(ix, iy);
        ix /= len;
        iy /= len;
        const speed = sneak ? 2.15 : 4.05;
        moveEntity(player, ix * speed * dt, iy * speed * dt, player.r);
        const targetAng = Math.atan2(iy, ix);
        player.angle += angleDiff(player.angle, targetAng) * clamp(dt * 14, 0, 1);

        if (!sneak) {
          player.stepCd -= dt;
          if (player.stepCd <= 0) {
            player.stepCd = 0.34;
            emitNoise(player.x, player.y, 2.35, false);
            ctx.audio.playNoise(0.03, 0.08, 600, 1800);
          }
        }
      }

      // Collect dossiers
      let allTaken = true;
      for (const f of files) {
        f.pulse += dt * 3.5;
        if (!f.taken) {
          if (dist(player.x, player.y, f.x, f.y) < 0.62) {
            f.taken = true;
            score += 250;
            ctx.reportScore(score);
            ctx.audio.sfx('score', 'paper');
            spawnBurst(f.x, f.y, '#eab308', 14);
            updateHud();
          } else {
            allTaken = false;
          }
        }
      }

      // Check extraction door
      if (allTaken && dist(player.x, player.y, exitPos.x, exitPos.y) < 0.68) {
        const timeBonus = Math.max(50, Math.round(300 - floorTime * 4));
        const ghostBonus = ghostFloor ? 300 : 0;
        score += 400 + timeBonus + ghostBonus;
        ctx.reportScore(score);
        ctx.audio.sfx('win', 'default');
        spawnBurst(exitPos.x, exitPos.y, '#eab308', 24);
        if (levelIdx + 1 >= LEVELS.length) {
          gameState = 'won';
          bannerText = '完美脱逃 · 传奇神偷';
          bannerSub = `总分 ${score} · 全部五幕机密尽入囊中`;
          ctx.reportState('won');
        } else {
          gameState = 'levelclear';
          stateTimer = 1.5;
          bannerText = '档案得手！';
          bannerSub = ghostBonus ? `幽灵潜行 +${ghostBonus} · 进入下一幕` : `耗时奖励 +${timeBonus} · 进入下一幕`;
        }
        return;
      }

      // Update guards & real raycasted LOS
      for (const gd of guards) {
        const dPlayer = dist(gd.x, gd.y, player.x, player.y);
        const angToPlayer = Math.atan2(player.y - gd.y, player.x - gd.x);
        const inCone = dPlayer <= gd.range && Math.abs(angleDiff(gd.angle, angToPlayer)) <= gd.fov * 0.5;
        const canSee = (inCone || dPlayer < 0.72) && hasLOS(gd.x, gd.y, player.x, player.y);
        gd.seeing = canSee;

        if (canSee) {
          const proximity = clamp(1.35 - dPlayer / gd.range, 0.45, 1.5);
          const sneakFactor = player.sneak ? 0.68 : 1.05;
          gd.alert = clamp(gd.alert + dt * 1.9 * proximity * sneakFactor, 0, 1);
          gd.angle += angleDiff(gd.angle, angToPlayer) * clamp(dt * 8, 0, 1);
          gd.investigate = { x: player.x, y: player.y, timer: 2.2 };
          if (gd.alert > 0.35) ghostFloor = false;
          if (gd.alert >= 1 || dPlayer < 0.58) {
            triggerCaught();
            return;
          }
        } else {
          gd.alert = Math.max(0, gd.alert - dt * 0.55);

          if (gd.investigate) {
            const inv = gd.investigate;
            const dInv = dist(gd.x, gd.y, inv.x, inv.y);
            const tAng = Math.atan2(inv.y - gd.y, inv.x - gd.x);
            gd.angle += angleDiff(gd.angle, tAng) * clamp(dt * 6, 0, 1);
            if (gd.speed > 0 && dInv > 0.55) {
              moveEntity(gd, Math.cos(tAng) * gd.speed * 0.85 * dt, Math.sin(tAng) * gd.speed * 0.85 * dt, 0.28);
            }
            inv.timer -= dt;
            if (inv.timer <= 0) gd.investigate = null;
          } else if (gd.sweep) {
            gd.sweepT += dt * gd.sweepSpeed;
            const t = (Math.sin(gd.sweepT) + 1) * 0.5;
            gd.angle = lerp(gd.sweep[0], gd.sweep[1], t);
          } else if (gd.path.length > 1) {
            if (gd.pause > 0) {
              gd.pause -= dt;
              const nextWp = gd.path[gd.wp];
              const targetAng = Math.atan2(nextWp[1] - gd.y, nextWp[0] - gd.x);
              gd.angle += angleDiff(gd.angle, targetAng) * clamp(dt * 4.5, 0, 1);
            } else {
              const target = gd.path[gd.wp];
              const dx = target[0] - gd.x;
              const dy = target[1] - gd.y;
              const d = Math.hypot(dx, dy);
              if (d < 0.08) {
                gd.x = target[0];
                gd.y = target[1];
                gd.wp = (gd.wp + 1) % gd.path.length;
                gd.pause = gd.pauseMax;
              } else {
                const move = Math.min(d, gd.speed * dt);
                const tAng = Math.atan2(dy, dx);
                gd.angle += angleDiff(gd.angle, tAng) * clamp(dt * 9, 0, 1);
                moveEntity(gd, (dx / d) * move, (dy / d) * move, 0.28);
              }
            }
          }
        }
      }
    }

    function draw(t) {
      // Noir charcoal backdrop
      g.fillStyle = '#0c0c0e';
      g.fillRect(0, 0, W, H);

      const padX = 24;
      const padTop = 46;
      const padBot = 34;
      const tile = Math.floor(Math.min((W - padX * 2) / COLS, (H - padTop - padBot) / ROWS));
      const bw = tile * COLS;
      const bh = tile * ROWS;
      const ox = Math.floor((W - bw) / 2);
      const oy = Math.floor(padTop + (H - padTop - padBot - bh) / 2);

      // Floor surface with subtle Noir architectural grid
      g.fillStyle = '#18181c';
      g.fillRect(ox, oy, bw, bh);

      g.strokeStyle = 'rgba(255, 255, 255, 0.035)';
      g.lineWidth = 1;
      g.beginPath();
      for (let x = 0; x <= COLS; x++) {
        g.moveTo(ox + x * tile, oy);
        g.lineTo(ox + x * tile, oy + bh);
      }
      for (let y = 0; y <= ROWS; y++) {
        g.moveTo(ox, oy + y * tile);
        g.lineTo(ox + bw, oy + y * tile);
      }
      g.stroke();

      // Diagonal Venetian-blind moonlight shafts across the room
      g.save();
      g.beginPath();
      g.rect(ox, oy, bw, bh);
      g.clip();
      g.fillStyle = 'rgba(234, 179, 8, 0.035)';
      const drift = (t * 8) % 44;
      for (let i = -bh; i < bw + bh; i += 44) {
        g.beginPath();
        g.moveTo(ox + i + drift, oy);
        g.lineTo(ox + i + 18 + drift, oy);
        g.lineTo(ox + i - bh * 0.45 + 18 + drift, oy + bh);
        g.lineTo(ox + i - bh * 0.45 + drift, oy + bh);
        g.closePath();
        g.fill();
      }
      g.restore();

      // Extraction door
      const allTaken = files.every((f) => f.taken);
      const ex = ox + exitPos.x * tile;
      const ey = oy + exitPos.y * tile;
      g.save();
      const doorPulse = 0.65 + 0.35 * Math.sin(t * 5);
      g.fillStyle = allTaken ? `rgba(234, 179, 8, ${0.22 + 0.14 * doorPulse})` : 'rgba(239, 68, 68, 0.14)';
      g.fillRect(ox + Math.floor(exitPos.x) * tile + 2, oy + Math.floor(exitPos.y) * tile + 2, tile - 4, tile - 4);
      g.strokeStyle = allTaken ? '#eab308' : '#ef4444';
      g.lineWidth = 2;
      g.strokeRect(ox + Math.floor(exitPos.x) * tile + 3, oy + Math.floor(exitPos.y) * tile + 3, tile - 6, tile - 6);
      g.fillStyle = allTaken ? '#facc15' : '#ef4444';
      g.font = `700 ${Math.max(9, Math.floor(tile * 0.27))}px "Georgia", serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(allTaken ? '撤离' : '锁定', ex, ey);
      g.restore();

      // Sound ripples
      for (const rp of ripples) {
        g.save();
        g.strokeStyle = rp.strong
          ? `rgba(234, 179, 8, ${rp.life * 0.75})`
          : `rgba(244, 241, 234, ${rp.life * 0.45})`;
        g.lineWidth = rp.strong ? 2 : 1.5;
        g.beginPath();
        g.arc(ox + rp.x * tile, oy + rp.y * tile, rp.r * tile, 0, Math.PI * 2);
        g.stroke();
        g.restore();
      }

      // Tossed coins
      for (const c of tossedCoins) {
        const cx = ox + c.x * tile;
        const cy = oy + c.y * tile;
        g.fillStyle = '#eab308';
        g.beginPath();
        g.arc(cx, cy, Math.max(3, tile * 0.12), 0, Math.PI * 2);
        g.fill();
      }

      // Guard raycasted vision cones (real occlusion!)
      for (const gd of guards) {
        const gx = ox + gd.x * tile;
        const gy = oy + gd.y * tile;
        const rays = 34;
        g.save();
        g.beginPath();
        g.moveTo(gx, gy);
        for (let i = 0; i <= rays; i++) {
          const a = gd.angle - gd.fov * 0.5 + (gd.fov * i) / rays;
          const hit = castRay(gd.x, gd.y, a, gd.range);
          g.lineTo(ox + hit.x * tile, oy + hit.y * tile);
        }
        g.closePath();

        const coneGrad = g.createRadialGradient(gx, gy, tile * 0.15, gx, gy, gd.range * tile);
        if (gd.alert > 0.25) {
          coneGrad.addColorStop(0, `rgba(239, 68, 68, ${0.48 + gd.alert * 0.2})`);
          coneGrad.addColorStop(1, 'rgba(239, 68, 68, 0.04)');
        } else if (gd.investigate) {
          coneGrad.addColorStop(0, 'rgba(245, 158, 11, 0.42)');
          coneGrad.addColorStop(1, 'rgba(245, 158, 11, 0.04)');
        } else {
          coneGrad.addColorStop(0, 'rgba(234, 179, 8, 0.34)');
          coneGrad.addColorStop(1, 'rgba(234, 179, 8, 0.03)');
        }
        g.fillStyle = coneGrad;
        g.fill();
        g.strokeStyle = gd.alert > 0.25 ? 'rgba(239,68,68,0.55)' : 'rgba(234,179,8,0.28)';
        g.lineWidth = 1;
        g.stroke();
        g.restore();
      }

      // Walls & Noir cover cabinets
      for (let y = 0; y < ROWS; y++) {
        for (let x = 0; x < COLS; x++) {
          const ch = grid[y][x];
          const px = ox + x * tile;
          const py = oy + y * tile;
          if (ch === '#') {
            g.fillStyle = '#09090b';
            g.fillRect(px, py, tile, tile);
            g.fillStyle = '#1f1f25';
            g.fillRect(px + 1, py + 1, tile - 2, Math.max(3, tile * 0.14));
            g.strokeStyle = 'rgba(255,255,255,0.06)';
            g.strokeRect(px + 0.5, py + 0.5, tile - 1, tile - 1);
          } else if (ch === 'C') {
            // Filing cabinet / desk cover
            g.fillStyle = '#24242b';
            g.fillRect(px + 2, py + 2, tile - 4, tile - 4);
            g.strokeStyle = '#eab30855';
            g.lineWidth = 1.2;
            g.strokeRect(px + 2.5, py + 2.5, tile - 5, tile - 5);
            g.fillStyle = '#151519';
            g.fillRect(px + 5, py + 5, tile - 10, tile - 10);
          }
        }
      }

      // Confidential Dossiers (glowing amber manila folders)
      for (const f of files) {
        if (f.taken) continue;
        const fx = ox + f.x * tile;
        const fy = oy + f.y * tile;
        const glow = 0.65 + 0.35 * Math.sin(f.pulse);
        g.save();
        g.fillStyle = `rgba(234, 179, 8, ${0.18 * glow})`;
        g.beginPath();
        g.arc(fx, fy, tile * 0.42, 0, Math.PI * 2);
        g.fill();

        const fw = tile * 0.44;
        const fh = tile * 0.34;
        g.fillStyle = '#eab308';
        g.fillRect(fx - fw / 2, fy - fh / 2, fw, fh);
        g.fillStyle = '#ca8a04';
        g.fillRect(fx - fw / 2, fy - fh / 2 - fh * 0.2, fw * 0.45, fh * 0.22);
        g.fillStyle = '#121214';
        g.fillRect(fx - fw * 0.28, fy - 1, fw * 0.56, 2);
        g.restore();
      }

      // Guards (Noir silhouette with peaked cap & alert gauge)
      for (const gd of guards) {
        const gx = ox + gd.x * tile;
        const gy = oy + gd.y * tile;
        g.save();
        g.translate(gx, gy);
        g.rotate(gd.angle);
        // Trenchcoat shoulders
        g.fillStyle = '#09090b';
        g.strokeStyle = gd.alert > 0.25 ? '#ef4444' : '#eab308';
        g.lineWidth = 1.6;
        g.beginPath();
        g.ellipse(0, 0, tile * 0.22, tile * 0.32, 0, 0, Math.PI * 2);
        g.fill();
        g.stroke();
        // Peaked cap visor
        g.fillStyle = gd.alert > 0.25 ? '#ef4444' : '#d4d4d8';
        g.fillRect(tile * 0.06, -tile * 0.14, tile * 0.18, tile * 0.28);
        g.fillStyle = '#18181b';
        g.beginPath();
        g.arc(0, 0, tile * 0.17, 0, Math.PI * 2);
        g.fill();
        g.restore();

        // Alert meter / state icon above guard
        if (gd.alert > 0.04 || gd.investigate) {
          g.save();
          g.font = `700 ${Math.max(12, Math.floor(tile * 0.42))}px "Georgia", serif`;
          g.textAlign = 'center';
          g.fillStyle = gd.alert > 0.35 ? '#ef4444' : '#eab308';
          g.fillText(gd.alert > 0.35 ? '!' : '?', gx, gy - tile * 0.48);
          if (gd.alert > 0.04) {
            const bw2 = tile * 0.64;
            g.fillStyle = 'rgba(0,0,0,0.75)';
            g.fillRect(gx - bw2 / 2, gy - tile * 0.42, bw2, 4);
            g.fillStyle = gd.alert > 0.6 ? '#ef4444' : '#eab308';
            g.fillRect(gx - bw2 / 2, gy - tile * 0.42, bw2 * gd.alert, 4);
          }
          g.restore();
        }
      }

      // Player (Noir Detective/Thief silhouette in fedora hat + coat)
      const px = ox + player.x * tile;
      const py = oy + player.y * tile;
      g.save();
      g.translate(px, py);
      // Stealth aura ring when sneaking
      if (player.sneak) {
        g.strokeStyle = 'rgba(234, 179, 8, 0.45)';
        g.setLineDash([4, 4]);
        g.lineWidth = 1.4;
        g.beginPath();
        g.arc(0, 0, tile * 0.42, 0, Math.PI * 2);
        g.stroke();
        g.setLineDash([]);
      }
      g.rotate(player.angle);
      // Coat shoulders
      g.fillStyle = '#f4f1ea';
      g.beginPath();
      g.ellipse(0, 0, tile * 0.2, tile * 0.3, 0, 0, Math.PI * 2);
      g.fill();
      // Fedora brim & ribbon
      g.fillStyle = '#121214';
      g.strokeStyle = '#eab308';
      g.lineWidth = 1.8;
      g.beginPath();
      g.arc(0, 0, tile * 0.23, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      // Fedora crown crease pointing forward
      g.fillStyle = '#eab308';
      g.fillRect(tile * 0.04, -tile * 0.05, tile * 0.14, tile * 0.1);
      g.restore();

      // Particles
      for (const p of particles) {
        g.globalAlpha = clamp(p.life / p.max, 0, 1);
        g.fillStyle = p.color;
        g.fillRect(ox + p.x * tile - 2, oy + p.y * tile - 2, 4, 4);
      }
      g.globalAlpha = 1;

      // Noir vignette & red siren edge flash
      const vig = g.createRadialGradient(W / 2, H / 2, Math.min(bw, bh) * 0.32, W / 2, H / 2, Math.max(W, H) * 0.72);
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, alarmFlash > 0 ? `rgba(239, 68, 68, ${0.42 * alarmFlash + 0.2})` : 'rgba(0,0,0,0.58)');
      g.fillStyle = vig;
      g.fillRect(0, 0, W, H);

      // Cinema frame border & top noir bar
      g.strokeStyle = 'rgba(234, 179, 8, 0.38)';
      g.lineWidth = 1.5;
      g.strokeRect(ox - 1, oy - 1, bw + 2, bh + 2);

      g.fillStyle = '#eab308';
      g.font = '700 14px "Georgia", serif';
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      g.fillText(`${LEVELS[levelIdx].name}`, ox, Math.max(22, oy / 2));

      g.fillStyle = '#d4d4d8';
      g.font = '500 13px system-ui, sans-serif';
      g.textAlign = 'right';
      const sneakTag = player.sneak ? '【静步潜行中】' : '按住 Shift 静步';
      g.fillText(`得分 ${score}  ·  ${sneakTag}`, ox + bw, Math.max(22, oy / 2));

      g.fillStyle = 'rgba(212, 212, 216, 0.65)';
      g.font = '12px system-ui, sans-serif';
      g.textAlign = 'center';
      g.fillText('WASD / 方向键移动 · Shift 静步消音 · 空格抛硬币诱敌 · R 重试本幕', W / 2, Math.min(H - 14, oy + bh + 18));

      // Center Noir Title Card / Overlay
      if (stateTimer > 0 || gameState === 'won' || gameState === 'gameover') {
        const alpha = gameState === 'playing' ? clamp(stateTimer / 0.5, 0, 1) * 0.82 : 0.88;
        g.save();
        g.fillStyle = `rgba(12, 12, 14, ${alpha})`;
        const cw = Math.min(400, W - 40);
        const ch = 104;
        g.fillRect(W / 2 - cw / 2, H / 2 - ch / 2, cw, ch);
        g.strokeStyle = gameState === 'gameover' || gameState === 'caught' ? '#ef4444' : '#eab308';
        g.lineWidth = 2;
        g.strokeRect(W / 2 - cw / 2, H / 2 - ch / 2, cw, ch);

        g.fillStyle = gameState === 'gameover' || gameState === 'caught' ? '#ef4444' : '#eab308';
        g.font = '700 22px "Georgia", serif';
        g.textAlign = 'center';
        g.fillText(bannerText, W / 2, H / 2 - 14);
        g.fillStyle = '#f4f1ea';
        g.font = '14px system-ui, sans-serif';
        g.fillText(bannerSub, W / 2, H / 2 + 20);
        g.restore();
      }
    }

    ctx.onKey((e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      keys.add(e.code);
      if (e.code === 'Space' && !e.repeat) {
        if (gameState === 'won' || gameState === 'gameover') {
          loadLevel(0, false);
        } else {
          tossCoin();
        }
      }
      if (e.code === 'KeyR' && !e.repeat) {
        if (gameState === 'won' || gameState === 'gameover') loadLevel(0, false);
        else loadLevel(levelIdx, true);
      }
    }, 'keydown');

    ctx.onKey((e) => {
      keys.delete(e.code);
    }, 'keyup');

    const onClick = () => {
      if (gameState === 'won' || gameState === 'gameover') loadLevel(0, false);
    };
    canvas.addEventListener('click', onClick);
    ctx.addCleanup(() => canvas.removeEventListener('click', onClick));

    ctx.onResize(() => {
      const s = view.resize();
      W = s.w;
      H = s.h;
    });

    loadLevel(0, false);
    ctx.reportState('playing');

    ctx.raf((dt, t) => {
      update(dt);
      draw(t);
    });

    return {
      restart() {
        loadLevel(0, false);
        ctx.reportState('playing');
      },
      destroy() {},
    };
  },
};
