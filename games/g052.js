// g052.js — 火把3D石堡迷宫 (Torchlight 3D Raycaster)
// 中世纪阴郁石堡风格：真第一人称2.5D DDA光线投射、摇曳手持火把、程序纹理石墙、Z缓冲3D钥匙与幽灵巡逻

export default {
  id: 'g052',
  mount(container, ctx) {
    const { clamp, dist, createHiDPICanvas } = ctx.utils;

    const FLOORS = [
      { name: '地牢地窖', size: 11, keys: 3, oils: 2, ghosts: 1 },
      { name: '钟楼回廊', size: 13, keys: 3, oils: 3, ghosts: 2 },
      { name: '礼拜堂密道', size: 15, keys: 4, oils: 3, ghosts: 2 },
    ];

    container.style.background = '#141010';
    container.style.position = 'relative';
    container.style.overflow = 'hidden';

    const view = createHiDPICanvas(container);
    const c = view.ctx;

    // --- Procedural 64x64 Medieval Stone & Gate Wall Textures ---
    function makeWallTextures() {
      const makeTex = (drawFn) => {
        const cv = document.createElement('canvas');
        cv.width = 64;
        cv.height = 64;
        drawFn(cv.getContext('2d'));
        return cv;
      };

      const drawStoneBase = (g, tintA, tintB, mortar) => {
        g.fillStyle = mortar;
        g.fillRect(0, 0, 64, 64);
        const rows = 4;
        const rh = 16;
        for (let r = 0; r < rows; r++) {
          const offset = (r % 2) * 16;
          for (let col = -1; col < 3; col++) {
            const bx = col * 32 + offset;
            const by = r * rh;
            const shade = ((r * 7 + col * 13) & 3) * 6;
            g.fillStyle = r % 2 === 0 ? tintA : tintB;
            g.fillRect(bx + 1, by + 1, 30, rh - 2);
            // Stone top highlight & bottom shadow
            g.fillStyle = `rgba(148, 163, 184, ${0.14 + shade * 0.005})`;
            g.fillRect(bx + 1, by + 1, 30, 2);
            g.fillStyle = 'rgba(0,0,0,0.35)';
            g.fillRect(bx + 1, by + rh - 3, 30, 2);
            // Grain speckles
            g.fillStyle = 'rgba(20,16,16,0.22)';
            for (let k = 0; k < 10; k++) {
              const sx = bx + 3 + ((r * 19 + col * 31 + k * 17) % 25);
              const sy = by + 3 + ((r * 11 + k * 23) % 10);
              g.fillRect(sx, sy, 2, 2);
            }
          }
        }
      };

      // 1: Ashlar Castle Stone
      const stone = makeTex((g) => {
        drawStoneBase(g, '#525864', '#484e5a', '#1b1819');
      });

      // 2: Mossy / Medieval Banner Stone (landmark wall)
      const banner = makeTex((g) => {
        drawStoneBase(g, '#4b525c', '#414750', '#181617');
        // Dark iron bracket & tattered orange-crimson tapestry
        g.fillStyle = '#262121';
        g.fillRect(14, 10, 36, 4);
        g.fillStyle = '#7c2d12';
        g.fillRect(18, 14, 28, 34);
        g.fillStyle = '#f97316';
        g.fillRect(21, 14, 2, 30);
        g.fillRect(41, 14, 2, 30);
        // Crest diamond
        g.fillStyle = '#fbbf24';
        g.beginPath();
        g.moveTo(32, 22);
        g.lineTo(38, 30);
        g.lineTo(32, 38);
        g.lineTo(26, 30);
        g.closePath();
        g.fill();
        // Tattered bottom
        g.fillStyle = '#181617';
        g.fillRect(24, 44, 5, 5);
        g.fillRect(36, 45, 5, 4);
      });

      // 3: Locked Castle Iron Gate
      const gateLocked = makeTex((g) => {
        g.fillStyle = '#1b1414';
        g.fillRect(0, 0, 64, 64);
        // Stone arch frame
        g.fillStyle = '#475569';
        g.fillRect(0, 0, 8, 64);
        g.fillRect(56, 0, 8, 64);
        g.fillRect(0, 0, 64, 10);
        // Heavy oak door + iron bands
        g.fillStyle = '#3b2418';
        g.fillRect(8, 10, 48, 54);
        g.fillStyle = '#1f242c';
        for (let x = 14; x <= 50; x += 9) g.fillRect(x, 10, 3, 54);
        g.fillRect(8, 22, 48, 5);
        g.fillRect(8, 46, 48, 5);
        // Crimson keyhole seal
        g.fillStyle = '#dc2626';
        g.beginPath();
        g.arc(32, 36, 7, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#141010';
        g.fillRect(30, 34, 4, 6);
      });

      // 4: Unlocked Golden Exit Gate
      const gateOpen = makeTex((g) => {
        g.fillStyle = '#475569';
        g.fillRect(0, 0, 64, 64);
        const grad = g.createRadialGradient(32, 36, 4, 32, 36, 28);
        grad.addColorStop(0, '#fef08a');
        grad.addColorStop(0.55, '#f97316');
        grad.addColorStop(1, '#431407');
        g.fillStyle = grad;
        g.fillRect(8, 10, 48, 54);
        g.fillStyle = 'rgba(255,255,255,0.45)';
        g.fillRect(28, 14, 8, 46);
      });

      return { 1: stone, 2: banner, 3: gateLocked, 4: gateOpen };
    }

    const textures = makeWallTextures();
    const keysDown = new Set();
    let dragging = false;
    let lastDragX = 0;

    let state = null;
    let embers = [];
    let zBuffer = new Float32Array(400);

    function generateMaze(size) {
      const grid = Array.from({ length: size }, () => new Uint8Array(size).fill(1));
      const carve = (x, y) => {
        grid[y][x] = 0;
        const dirs = [[0, -2], [2, 0], [0, 2], [-2, 0]];
        for (let i = dirs.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [dirs[i], dirs[j]] = [dirs[j], dirs[i]];
        }
        for (const [dx, dy] of dirs) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx > 0 && nx < size - 1 && ny > 0 && ny < size - 1 && grid[ny][nx] === 1) {
            grid[y + dy / 2][x + dx / 2] = 0;
            carve(nx, ny);
          }
        }
      };
      carve(1, 1);

      // Add subtle loops (~18% of removable interior walls) for richer exploration & juking ghosts
      for (let y = 1; y < size - 1; y++) {
        for (let x = 1; x < size - 1; x++) {
          if (grid[y][x] === 1 && Math.random() < 0.16) {
            const horiz = grid[y][x - 1] === 0 && grid[y][x + 1] === 0;
            const vert = grid[y - 1][x] === 0 && grid[y + 1][x] === 0;
            if (horiz || vert) grid[y][x] = 0;
          }
        }
      }

      // Decorate ~18% of walls as medieval banner walls (2) for spatial landmarks
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          if (grid[y][x] === 1 && ((x * 7 + y * 13) % 11 === 0)) {
            grid[y][x] = 2;
          }
        }
      }

      // BFS from (1,1) to find reachable open cells sorted by distance
      const distMap = new Map();
      const q = [[1, 1, 0]];
      distMap.set('1,1', 0);
      const openCells = [];
      while (q.length) {
        const [cx, cy, d] = q.shift();
        openCells.push({ x: cx, y: cy, d });
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = cx + dx;
          const ny = cy + dy;
          const k = `${nx},${ny}`;
          if (nx > 0 && nx < size - 1 && ny > 0 && ny < size - 1 && grid[ny][nx] === 0 && !distMap.has(k)) {
            distMap.set(k, d + 1);
            q.push([nx, ny, d + 1]);
          }
        }
      }
      openCells.sort((a, b) => b.d - a.d);

      // Place exit gate on an adjacent wall next to the farthest open cell
      const far = openCells[0];
      let exitWall = { x: size - 1, y: far.y };
      for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
        const wx = far.x + dx;
        const wy = far.y + dy;
        if (wx >= 0 && wx < size && wy >= 0 && wy < size && grid[wy][wx] > 0) {
          exitWall = { x: wx, y: wy };
          break;
        }
      }
      grid[exitWall.y][exitWall.x] = 3; // Locked iron exit gate

      return { grid, openCells, exitWall, exitApproach: { x: far.x + 0.5, y: far.y + 0.5 } };
    }

    function setupFloor(floorIdx) {
      const cfg = FLOORS[floorIdx];
      const { grid, openCells, exitWall, exitApproach } = generateMaze(cfg.size);
      const explored = Array.from({ length: cfg.size }, () => new Uint8Array(cfg.size));

      // Initial facing direction along first open corridor from (1,1)
      let startAng = 0;
      if (grid[1][2] === 0) startAng = 0;
      else if (grid[2][1] === 0) startAng = Math.PI / 2;

      const used = new Set(['1,1', `${Math.floor(exitApproach.x)},${Math.floor(exitApproach.y)}`]);
      const pickSpacedCell = (minDistFromStart) => {
        const candidates = openCells.filter(
          (cell) => cell.d >= minDistFromStart && !used.has(`${cell.x},${cell.y}`)
        );
        if (!candidates.length) return openCells[Math.min(1, openCells.length - 1)];
        const picked = candidates[Math.floor(Math.random() * candidates.length)];
        used.add(`${picked.x},${picked.y}`);
        return picked;
      };

      const sprites = [];
      for (let i = 0; i < cfg.keys; i++) {
        const cell = pickSpacedCell(3);
        sprites.push({ kind: 'key', x: cell.x + 0.5, y: cell.y + 0.5, collected: false, phase: i * 1.7 });
      }
      for (let i = 0; i < cfg.oils; i++) {
        const cell = pickSpacedCell(3);
        sprites.push({ kind: 'oil', x: cell.x + 0.5, y: cell.y + 0.5, collected: false, phase: i * 2.1 });
      }
      for (let i = 0; i < cfg.ghosts; i++) {
        const cell = pickSpacedCell(5);
        sprites.push({
          kind: 'ghost',
          x: cell.x + 0.5,
          y: cell.y + 0.5,
          vx: 0,
          vy: 0,
          dirIdx: Math.floor(Math.random() * 4),
          phase: i * 2.4,
        });
      }

      state.floorIdx = floorIdx;
      state.size = cfg.size;
      state.grid = grid;
      state.explored = explored;
      state.exitWall = exitWall;
      state.exitApproach = exitApproach;
      state.sprites = sprites;
      state.keysCollected = 0;
      state.keysTotal = cfg.keys;
      state.gateUnlocked = false;
      state.player.x = 1.5;
      state.player.y = 1.5;
      state.player.ang = startAng;
      state.player.invuln = 1.0;
      state.bannerText = `第 ${floorIdx + 1} 层 · ${cfg.name} — 搜寻 ${cfg.keys} 把黄金钥匙`;
      state.bannerTimer = 3.2;
      revealMap();
      updateHud();
    }

    function initGame() {
      embers = [];
      for (let i = 0; i < 18; i++) {
        embers.push({ x: Math.random(), y: Math.random(), vy: 0.15 + Math.random() * 0.25, life: Math.random() });
      }
      state = {
        status: 'playing', // 'playing' | 'won' | 'gameover'
        floorIdx: 0,
        elapsed: 0,
        score: 0,
        minimapMode: 1, // 1=compact, 2=large, 0=hidden
        hurtFlash: 0,
        pickupFlash: 0,
        stepAcc: 0,
        bobPhase: 0,
        bannerText: '',
        bannerTimer: 0,
        player: { x: 1.5, y: 1.5, ang: 0, hp: 100, oil: 100, invuln: 0 },
      };
      setupFloor(0);
      ctx.reportState('playing');
    }

    function revealMap() {
      const px = Math.floor(state.player.x);
      const py = Math.floor(state.player.y);
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          const nx = px + dx;
          const ny = py + dy;
          if (nx >= 0 && nx < state.size && ny >= 0 && ny < state.size) {
            state.explored[ny][nx] = 1;
          }
        }
      }
    }

    function isWall(x, y) {
      const gx = Math.floor(x);
      const gy = Math.floor(y);
      if (gx < 0 || gx >= state.size || gy < 0 || gy >= state.size) return true;
      return state.grid[gy][gx] > 0;
    }

    function moveWithSlide(ent, dx, dy, radius = 0.24) {
      const nx = ent.x + dx;
      const ny = ent.y + dy;
      if (
        !isWall(nx - radius, ent.y - radius) &&
        !isWall(nx + radius, ent.y - radius) &&
        !isWall(nx - radius, ent.y + radius) &&
        !isWall(nx + radius, ent.y + radius)
      ) {
        ent.x = nx;
      }
      if (
        !isWall(ent.x - radius, ny - radius) &&
        !isWall(ent.x + radius, ny - radius) &&
        !isWall(ent.x - radius, ny + radius) &&
        !isWall(ent.x + radius, ny + radius)
      ) {
        ent.y = ny;
      }
    }

    function updateHud() {
      const cfg = FLOORS[state.floorIdx];
      const dirs = ['东', '东南', '南', '西南', '西', '西北', '北', '东北'];
      const normAng = ((state.player.ang % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      const compass = dirs[Math.round((normAng / (Math.PI * 2)) * 8) % 8];
      ctx.setHudInfo(
        `${cfg.name}(${state.floorIdx + 1}/${FLOORS.length}) · 钥匙 ${state.keysCollected}/${state.keysTotal} · 生命 ${Math.ceil(state.player.hp)} · 火把 ${Math.ceil(state.player.oil)}% · 朝向:${compass}`
      );
      ctx.reportScore(Math.round(state.score));
    }

    function update(dt) {
      if (state.status !== 'playing') return;
      state.elapsed += dt;
      if (state.hurtFlash > 0) state.hurtFlash = Math.max(0, state.hurtFlash - dt * 2.2);
      if (state.pickupFlash > 0) state.pickupFlash = Math.max(0, state.pickupFlash - dt * 2.5);
      if (state.bannerTimer > 0) state.bannerTimer = Math.max(0, state.bannerTimer - dt);
      if (state.player.invuln > 0) state.player.invuln = Math.max(0, state.player.invuln - dt);

      // Slow torch oil consumption (never reaches complete pitch-black; min 18%)
      state.player.oil = Math.max(18, state.player.oil - dt * 1.15);

      // Turn controls
      const turnSpeed = 2.35;
      if (keysDown.has('ArrowLeft') || keysDown.has('q') || keysDown.has('Q')) state.player.ang -= turnSpeed * dt;
      if (keysDown.has('ArrowRight') || keysDown.has('e') || keysDown.has('E')) state.player.ang += turnSpeed * dt;

      // Movement controls (WASD + Up/Down)
      let fwd = 0;
      let strafe = 0;
      if (keysDown.has('w') || keysDown.has('W') || keysDown.has('ArrowUp')) fwd += 1;
      if (keysDown.has('s') || keysDown.has('S') || keysDown.has('ArrowDown')) fwd -= 1;
      if (keysDown.has('a') || keysDown.has('A')) strafe -= 1;
      if (keysDown.has('d') || keysDown.has('D')) strafe += 1;

      const moveSpeed = 2.75;
      if (fwd !== 0 || strafe !== 0) {
        const len = Math.hypot(fwd, strafe);
        fwd /= len;
        strafe /= len;
        const cos = Math.cos(state.player.ang);
        const sin = Math.sin(state.player.ang);
        const dx = (cos * fwd - sin * strafe) * moveSpeed * dt;
        const dy = (sin * fwd + cos * strafe) * moveSpeed * dt;
        const ox = state.player.x;
        const oy = state.player.y;
        moveWithSlide(state.player, dx, dy);
        const moved = Math.hypot(state.player.x - ox, state.player.y - oy);
        state.bobPhase += moved * 5.2;
        state.stepAcc += moved;
        if (state.stepAcc > 0.85) {
          state.stepAcc = 0;
          ctx.audio.playNoise(0.035, 0.08, 120, 650);
        }
        revealMap();
      }

      // Check sprite interactions & ghost patrol
      const p = state.player;
      const dirs4 = [[1, 0], [0, 1], [-1, 0], [0, -1]];
      for (const sp of state.sprites) {
        if (sp.collected) continue;
        const d = dist(p.x, p.y, sp.x, sp.y);
        if (sp.kind === 'key' && d < 0.62) {
          sp.collected = true;
          state.keysCollected++;
          state.score += 180;
          state.pickupFlash = 1;
          ctx.audio.sfx('coin', 'default');
          if (state.keysCollected >= state.keysTotal) {
            state.gateUnlocked = true;
            state.grid[state.exitWall.y][state.exitWall.x] = 4;
            state.bannerText = '全部钥匙已集齐！金色城堡出口大门已开启！';
            state.bannerTimer = 3.5;
            ctx.audio.sfx('bell', 'default');
          } else {
            state.bannerText = `找到黄金钥匙 (${state.keysCollected}/${state.keysTotal})`;
            state.bannerTimer = 2.0;
          }
          updateHud();
        } else if (sp.kind === 'oil' && d < 0.62) {
          sp.collected = true;
          p.oil = Math.min(100, p.oil + 45);
          p.hp = Math.min(100, p.hp + 20);
          state.score += 60;
          state.pickupFlash = 0.7;
          state.bannerText = '拾取火把燃油：火光重燃，生命 +20';
          state.bannerTimer = 2.0;
          ctx.audio.sfx('score', 'default');
          updateHud();
        } else if (sp.kind === 'ghost') {
          const speed = 1.05 + state.floorIdx * 0.14;
          if (d < 4.2 && hasLineOfSight(sp.x, sp.y, p.x, p.y)) {
            const ang = Math.atan2(p.y - sp.y, p.x - sp.x);
            moveWithSlide(sp, Math.cos(ang) * speed * dt, Math.sin(ang) * speed * dt, 0.22);
          } else {
            const [vx, vy] = dirs4[sp.dirIdx];
            const prevX = sp.x;
            const prevY = sp.y;
            moveWithSlide(sp, vx * speed * 0.72 * dt, vy * speed * 0.72 * dt, 0.22);
            if (Math.hypot(sp.x - prevX, sp.y - prevY) < speed * 0.15 * dt) {
              sp.dirIdx = (sp.dirIdx + 1 + Math.floor(Math.random() * 3)) % 4;
            }
          }
          if (d < 0.52 && p.invuln <= 0) {
            p.hp = Math.max(0, p.hp - 28);
            p.invuln = 1.5;
            state.hurtFlash = 1;
            const pushAng = Math.atan2(p.y - sp.y, p.x - sp.x);
            moveWithSlide(p, Math.cos(pushAng) * 0.45, Math.sin(pushAng) * 0.45);
            ctx.audio.sfx('hit', 'default');
            state.bannerText = '遭石堡幽灵袭击！生命 -28';
            state.bannerTimer = 1.8;
            if (p.hp <= 0) {
              state.status = 'gameover';
              ctx.audio.sfx('lose', 'default');
              ctx.reportScore(Math.round(state.score));
              ctx.reportState('gameover');
            }
            updateHud();
          }
        }
      }

      // Check exit gate reach
      if (state.gateUnlocked) {
        const gateCenterX = state.exitWall.x + 0.5;
        const gateCenterY = state.exitWall.y + 0.5;
        if (dist(p.x, p.y, gateCenterX, gateCenterY) < 1.15) {
          const timeBonus = Math.max(50, Math.round(300 - state.elapsed * 2));
          state.score += 300 + timeBonus;
          ctx.audio.sfx('win', 'default');
          if (state.floorIdx + 1 < FLOORS.length) {
            p.oil = Math.min(100, p.oil + 35);
            p.hp = Math.min(100, p.hp + 25);
            setupFloor(state.floorIdx + 1);
          } else {
            state.status = 'won';
            ctx.reportScore(Math.round(state.score));
            ctx.reportState('won');
            updateHud();
          }
        }
      }

      // Periodic HUD refresh
      if (Math.floor(state.elapsed * 4) !== Math.floor((state.elapsed - dt) * 4)) {
        updateHud();
      }
    }

    function hasLineOfSight(x1, y1, x2, y2) {
      const steps = Math.ceil(dist(x1, y1, x2, y2) * 5);
      for (let i = 1; i < steps; i++) {
        const t = i / steps;
        if (isWall(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t)) return false;
      }
      return true;
    }

    function render(dt, t) {
      update(dt);
      const w = view.w;
      const h = view.h;
      const p = state.player;

      const oilFactor = 0.55 + (p.oil / 100) * 0.55;
      const flicker = oilFactor * (0.94 + Math.sin(t * 11.3) * 0.035 + Math.sin(t * 23.1) * 0.025);
      const horizon = Math.floor(h * 0.5 + Math.sin(state.bobPhase) * 4);

      // Ceiling vaulted stone gradient
      const ceilGrad = c.createLinearGradient(0, 0, 0, horizon);
      ceilGrad.addColorStop(0, '#0d0a0a');
      ceilGrad.addColorStop(0.7, '#1b1514');
      ceilGrad.addColorStop(1, '#141010');
      c.fillStyle = ceilGrad;
      c.fillRect(0, 0, w, horizon);

      // Cobblestone floor gradient with torch pool
      const floorGrad = c.createLinearGradient(0, horizon, 0, h);
      floorGrad.addColorStop(0, '#141010');
      floorGrad.addColorStop(0.38, '#281f1b');
      floorGrad.addColorStop(1, `rgba(${Math.round(78 * flicker)}, ${Math.round(52 * flicker)}, ${Math.round(36 * flicker)}, 1)`);
      c.fillStyle = floorGrad;
      c.fillRect(0, horizon, w, h - horizon);

      // --- 2.5D DDA Raycasting ---
      const fov = Math.PI / 2.85;
      const numRays = Math.min(300, Math.max(160, Math.floor(w / 2.5)));
      if (zBuffer.length !== numRays) zBuffer = new Float32Array(numRays);
      const colW = w / numRays;
      const maxVis = 6.8 * flicker;

      c.imageSmoothingEnabled = false;
      for (let i = 0; i < numRays; i++) {
        const camX = (2 * i) / numRays - 1;
        const rayAng = p.ang + Math.atan(camX * Math.tan(fov / 2));
        const rayDirX = Math.cos(rayAng);
        const rayDirY = Math.sin(rayAng);

        let mapX = Math.floor(p.x);
        let mapY = Math.floor(p.y);
        const deltaDistX = Math.abs(1 / (rayDirX || 1e-6));
        const deltaDistY = Math.abs(1 / (rayDirY || 1e-6));

        let stepX, stepY, sideDistX, sideDistY;
        if (rayDirX < 0) { stepX = -1; sideDistX = (p.x - mapX) * deltaDistX; }
        else { stepX = 1; sideDistX = (mapX + 1 - p.x) * deltaDistX; }
        if (rayDirY < 0) { stepY = -1; sideDistY = (p.y - mapY) * deltaDistY; }
        else { stepY = 1; sideDistY = (mapY + 1 - p.y) * deltaDistY; }

        let hit = 0;
        let side = 0;
        for (let step = 0; step < 32; step++) {
          if (sideDistX < sideDistY) {
            sideDistX += deltaDistX;
            mapX += stepX;
            side = 0;
          } else {
            sideDistY += deltaDistY;
            mapY += stepY;
            side = 1;
          }
          if (mapX < 0 || mapX >= state.size || mapY < 0 || mapY >= state.size) { hit = 1; break; }
          if (state.grid[mapY][mapX] > 0) { hit = state.grid[mapY][mapX]; break; }
        }

        const rawDist = side === 0 ? sideDistX - deltaDistX : sideDistY - deltaDistY;
        const perpDist = Math.max(0.08, rawDist * Math.cos(rayAng - p.ang));
        zBuffer[i] = perpDist;

        const wallH = (h * 0.92) / perpDist;
        const drawTop = horizon - wallH / 2;

        let wallX = side === 0 ? p.y + rawDist * rayDirY : p.x + rawDist * rayDirX;
        wallX -= Math.floor(wallX);
        const texX = clamp(Math.floor(wallX * 64), 0, 63);
        const tex = textures[hit] || textures[1];

        const sx = i * colW;
        c.drawImage(tex, texX, 0, 1, 64, sx, drawTop, colW + 0.8, wallH);

        // Warm torchlight & medieval darkness fog overlay
        const darkness = clamp(perpDist / maxVis + (side === 1 ? 0.14 : 0), 0, 0.94);
        if (hit === 4) {
          // Unlocked golden gate glows even in distance
          c.fillStyle = `rgba(249, 115, 22, ${0.15 + Math.sin(t * 6) * 0.08})`;
          c.fillRect(sx, drawTop, colW + 0.8, wallH);
        } else {
          // Warm torch proximity tint
          const warm = clamp(1 - perpDist / (3.4 * flicker), 0, 1);
          if (warm > 0.05) {
            c.fillStyle = `rgba(249, 115, 22, ${warm * 0.22})`;
            c.fillRect(sx, drawTop, colW + 0.8, wallH);
          }
          c.fillStyle = `rgba(20, 16, 16, ${darkness})`;
          c.fillRect(sx, drawTop, colW + 0.8, wallH);
        }
      }

      // --- 3D Sprite Billboarding with Z-Buffer ---
      const activeSprites = state.sprites
        .filter((s) => !s.collected)
        .map((s) => ({ s, d: dist(p.x, p.y, s.x, s.y) }))
        .sort((a, b) => b.d - a.d);

      const dirX = Math.cos(p.ang);
      const dirY = Math.sin(p.ang);
      const planeScale = Math.tan(fov / 2);
      const planeX = -dirY * planeScale;
      const planeY = dirX * planeScale;
      const invDet = 1 / (planeX * dirY - dirX * planeY);

      for (const { s, d } of activeSprites) {
        if (d > maxVis + 1.5 || d < 0.2) continue;
        const rx = s.x - p.x;
        const ry = s.y - p.y;
        const transX = invDet * (dirY * rx - dirX * ry);
        const transY = invDet * (-planeY * rx + planeX * ry);
        if (transY <= 0.18) continue;

        const screenX = (w / 2) * (1 + transX / transY);
        const spSize = Math.min(h * 1.1, (h * 0.65) / transY);
        const centerCol = clamp(Math.floor((screenX / w) * numRays), 0, numRays - 1);
        if (transY > zBuffer[centerCol] + 0.15) continue;

        const bob = Math.sin(t * 3.8 + s.phase) * spSize * 0.08;
        const spY = horizon + spSize * 0.15 + bob;
        const fogAlpha = clamp(1 - transY / (maxVis + 1), 0.12, 1);

        c.save();
        c.globalAlpha = fogAlpha;
        if (s.kind === 'key') {
          // Glowing medieval golden key
          const glow = c.createRadialGradient(screenX, spY, 2, screenX, spY, spSize * 0.48);
          glow.addColorStop(0, 'rgba(250, 204, 21, 0.75)');
          glow.addColorStop(1, 'rgba(249, 115, 22, 0)');
          c.fillStyle = glow;
          c.beginPath();
          c.arc(screenX, spY, spSize * 0.48, 0, Math.PI * 2);
          c.fill();

          const kw = spSize * 0.22;
          c.strokeStyle = '#fde047';
          c.fillStyle = '#f59e0b';
          c.lineWidth = Math.max(2, spSize * 0.05);
          c.beginPath();
          c.arc(screenX, spY - kw * 0.7, kw * 0.55, 0, Math.PI * 2);
          c.stroke();
          c.fillRect(screenX - kw * 0.14, spY - kw * 0.15, kw * 0.28, kw * 1.6);
          c.fillRect(screenX + kw * 0.12, spY + kw * 0.65, kw * 0.52, kw * 0.24);
          c.fillRect(screenX + kw * 0.12, spY + kw * 1.1, kw * 0.4, kw * 0.22);
        } else if (s.kind === 'oil') {
          // Glowing lantern oil flask
          const glow = c.createRadialGradient(screenX, spY, 2, screenX, spY, spSize * 0.42);
          glow.addColorStop(0, 'rgba(249, 115, 22, 0.65)');
          glow.addColorStop(1, 'rgba(249, 115, 22, 0)');
          c.fillStyle = glow;
          c.beginPath();
          c.arc(screenX, spY, spSize * 0.42, 0, Math.PI * 2);
          c.fill();

          c.fillStyle = '#f97316';
          c.beginPath();
          c.arc(screenX, spY + spSize * 0.08, spSize * 0.18, 0, Math.PI * 2);
          c.fill();
          c.fillStyle = '#94a3b8';
          c.fillRect(screenX - spSize * 0.06, spY - spSize * 0.2, spSize * 0.12, spSize * 0.14);
        } else if (s.kind === 'ghost') {
          // Hooded medieval stone-castle wraith
          const gh = spSize * 0.95;
          const gw = spSize * 0.55;
          const aura = c.createRadialGradient(screenX, spY - gh * 0.1, 3, screenX, spY, gw * 1.1);
          aura.addColorStop(0, 'rgba(148, 163, 184, 0.35)');
          aura.addColorStop(1, 'rgba(15, 23, 42, 0)');
          c.fillStyle = aura;
          c.beginPath();
          c.arc(screenX, spY, gw * 1.1, 0, Math.PI * 2);
          c.fill();

          c.fillStyle = '#1e293b';
          c.beginPath();
          c.moveTo(screenX, spY - gh * 0.48);
          c.quadraticCurveTo(screenX + gw * 0.55, spY - gh * 0.15, screenX + gw * 0.45, spY + gh * 0.45);
          c.lineTo(screenX - gw * 0.45, spY + gh * 0.45);
          c.quadraticCurveTo(screenX - gw * 0.55, spY - gh * 0.15, screenX, spY - gh * 0.48);
          c.fill();
          // Glowing pale-slate/cyan eyes
          c.fillStyle = '#38bdf8';
          c.shadowColor = '#38bdf8';
          c.shadowBlur = 10;
          const er = Math.max(2, spSize * 0.045);
          c.beginPath();
          c.arc(screenX - gw * 0.16, spY - gh * 0.16, er, 0, Math.PI * 2);
          c.arc(screenX + gw * 0.16, spY - gh * 0.16, er, 0, Math.PI * 2);
          c.fill();
          c.shadowBlur = 0;
        }
        c.restore();
      }

      // --- Foreground Flickering Handheld Torch ---
      drawHandheldTorch(w, h, t, flicker);

      // Vignette + hurt / pickup flashes
      const vig = c.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.25, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, 'rgba(10, 8, 8, 0.72)');
      c.fillStyle = vig;
      c.fillRect(0, 0, w, h);

      if (state.hurtFlash > 0) {
        c.fillStyle = `rgba(220, 38, 38, ${state.hurtFlash * 0.42})`;
        c.fillRect(0, 0, w, h);
      }
      if (state.pickupFlash > 0) {
        c.fillStyle = `rgba(249, 115, 22, ${state.pickupFlash * 0.22})`;
        c.fillRect(0, 0, w, h);
      }

      // --- Top Medieval Iron HUD Strip ---
      drawCastleHud(w, h);

      // --- Toggleable Minimap (M) ---
      if (state.minimapMode > 0) {
        drawMinimap(w, h, state.minimapMode === 2);
      }

      // Banner toast
      if (state.bannerTimer > 0 && state.status === 'playing') {
        const alpha = clamp(state.bannerTimer, 0, 1);
        c.save();
        c.globalAlpha = alpha;
        c.fillStyle = 'rgba(20, 16, 16, 0.84)';
        const bw = Math.min(w - 40, 440);
        c.fillRect((w - bw) / 2, 54, bw, 32);
        c.strokeStyle = '#f97316';
        c.strokeRect((w - bw) / 2, 54, bw, 32);
        c.fillStyle = '#fde68a';
        c.font = 'bold 14px Georgia, serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(state.bannerText, w / 2, 70);
        c.restore();
      }

      // Win / GameOver Overlay
      if (state.status !== 'playing') {
        c.fillStyle = 'rgba(14, 10, 10, 0.82)';
        c.fillRect(w * 0.18, h * 0.3, w * 0.64, h * 0.38);
        c.strokeStyle = state.status === 'won' ? '#f97316' : '#ef4444';
        c.lineWidth = 2;
        c.strokeRect(w * 0.18, h * 0.3, w * 0.64, h * 0.38);

        c.textAlign = 'center';
        c.fillStyle = state.status === 'won' ? '#fbbf24' : '#f87171';
        c.font = 'bold 24px Georgia, serif';
        c.fillText(state.status === 'won' ? '冲破石堡 · 逃出生天！' : '火把熄灭 · 困死古堡', w / 2, h * 0.4);

        c.fillStyle = '#e2e8f0';
        c.font = '15px Georgia, serif';
        c.fillText(`用时 ${Math.round(state.elapsed)} 秒   ·   最终得分 ${Math.round(state.score)}`, w / 2, h * 0.5);

        c.fillStyle = '#f97316';
        c.fillText('按 [R] 或点击画面重新闯关', w / 2, h * 0.6);
      }
    }

    function drawHandheldTorch(w, h, t, flicker) {
      const swayX = Math.cos(state.bobPhase * 0.5) * 8;
      const swayY = Math.abs(Math.sin(state.bobPhase)) * 10;
      const tx = w * 0.81 + swayX;
      const ty = h * 0.77 + swayY;

      // Ambient orange glow from torch
      const aura = c.createRadialGradient(tx, ty - 28, 6, tx, ty - 28, Math.min(w, h) * 0.42 * flicker);
      aura.addColorStop(0, 'rgba(251, 146, 60, 0.38)');
      aura.addColorStop(0.45, 'rgba(249, 115, 22, 0.14)');
      aura.addColorStop(1, 'rgba(249, 115, 22, 0)');
      c.fillStyle = aura;
      c.fillRect(0, 0, w, h);

      // Wooden handle
      c.save();
      c.translate(tx, ty);
      c.rotate(-0.14);
      c.fillStyle = '#3f2314';
      c.fillRect(-9, 0, 18, h * 0.32);
      c.fillStyle = '#5c341d';
      c.fillRect(-5, 0, 5, h * 0.32);
      // Iron cup
      c.fillStyle = '#334155';
      c.fillRect(-15, -10, 30, 14);
      c.fillStyle = '#64748b';
      c.fillRect(-15, -10, 30, 3);

      // Multi-layered flickering flame
      const fh = (42 + Math.sin(t * 17) * 6 + Math.cos(t * 29) * 4) * flicker;
      const fx = Math.sin(t * 13) * 4;
      c.fillStyle = '#ea580c';
      c.beginPath();
      c.moveTo(-14, -8);
      c.quadraticCurveTo(-18, -fh * 0.65, fx, -fh * 1.15);
      c.quadraticCurveTo(18, -fh * 0.65, 14, -8);
      c.fill();

      c.fillStyle = '#f97316';
      c.beginPath();
      c.moveTo(-10, -8);
      c.quadraticCurveTo(-11, -fh * 0.55, fx * 0.7, -fh * 0.92);
      c.quadraticCurveTo(11, -fh * 0.55, 10, -8);
      c.fill();

      c.fillStyle = '#fef08a';
      c.beginPath();
      c.moveTo(-5, -8);
      c.quadraticCurveTo(-4, -fh * 0.35, fx * 0.3, -fh * 0.58);
      c.quadraticCurveTo(4, -fh * 0.35, 5, -8);
      c.fill();
      c.restore();

      // Rising embers
      for (const e of embers) {
        e.life += 0.016 * (0.8 + e.vy);
        if (e.life > 1) {
          e.life = 0;
          e.x = (Math.random() - 0.5) * 26;
          e.y = 0;
        }
        const ex = tx + e.x + Math.sin(t * 5 + e.vy * 10) * 8;
        const ey = ty - 34 - e.life * 95;
        c.fillStyle = `rgba(251, 146, 60, ${(1 - e.life) * 0.85})`;
        c.fillRect(ex, ey, 2.5, 2.5);
      }
    }

    function drawCastleHud(w, h) {
      c.fillStyle = 'rgba(20, 16, 16, 0.78)';
      c.fillRect(0, 0, w, 42);
      c.strokeStyle = 'rgba(148, 163, 184, 0.3)';
      c.beginPath();
      c.moveTo(0, 42);
      c.lineTo(w, 42);
      c.stroke();

      const cfg = FLOORS[state.floorIdx];
      c.font = 'bold 13px Georgia, serif';
      c.textBaseline = 'middle';
      c.textAlign = 'left';
      c.fillStyle = '#e2e8f0';
      c.fillText(`${cfg.name} (${state.floorIdx + 1}/${FLOORS.length})`, 14, 21);

      // Keys indicator
      c.fillStyle = state.gateUnlocked ? '#4ade80' : '#fbbf24';
      c.fillText(`钥匙: ${state.keysCollected}/${state.keysTotal}${state.gateUnlocked ? ' [出口已开!]' : ''}`, 158, 21);

      // HP & Torch Oil bars on right
      const barW = 76;
      const hpX = w - 210;
      const oilX = w - 102;
      c.fillStyle = '#1e293b';
      c.fillRect(hpX, 14, barW, 12);
      c.fillStyle = state.player.hp > 35 ? '#ef4444' : '#f97316';
      c.fillRect(hpX, 14, barW * clamp(state.player.hp / 100, 0, 1), 12);
      c.strokeStyle = '#94a3b8';
      c.strokeRect(hpX, 14, barW, 12);

      c.fillStyle = '#1e293b';
      c.fillRect(oilX, 14, barW, 12);
      c.fillStyle = '#f97316';
      c.fillRect(oilX, 14, barW * clamp(state.player.oil / 100, 0, 1), 12);
      c.strokeRect(oilX, 14, barW, 12);

      c.font = '11px ui-monospace, monospace';
      c.textAlign = 'right';
      c.fillStyle = '#cbd5e1';
      c.fillText('HP', hpX - 5, 21);
      c.fillStyle = '#fdba74';
      c.fillText('火把', oilX - 5, 21);

      // Bottom subtle key hint
      c.textAlign = 'left';
      c.fillStyle = 'rgba(148, 163, 184, 0.78)';
      c.fillText('WASD移动 · ←→转向(或拖拽) · M切换小地图', 14, h - 14);
    }

    function drawMinimap(w, h, large) {
      const cell = large ? Math.floor(Math.min(w, h) * 0.56 / state.size) : Math.max(7, Math.floor(118 / state.size));
      const mapPx = cell * state.size;
      const mx = large ? Math.floor((w - mapPx) / 2) : w - mapPx - 14;
      const my = large ? Math.floor((h - mapPx) / 2) : 52;

      c.save();
      c.fillStyle = large ? 'rgba(20, 16, 16, 0.88)' : 'rgba(20, 16, 16, 0.72)';
      c.fillRect(mx - 6, my - 6, mapPx + 12, mapPx + 12);
      c.strokeStyle = '#94a3b8';
      c.lineWidth = 1.5;
      c.strokeRect(mx - 6, my - 6, mapPx + 12, mapPx + 12);

      for (let y = 0; y < state.size; y++) {
        for (let x = 0; x < state.size; x++) {
          if (!state.explored[y][x]) continue;
          const v = state.grid[y][x];
          if (v === 0) c.fillStyle = '#292220';
          else if (v === 3) c.fillStyle = '#dc2626';
          else if (v === 4) c.fillStyle = '#fbbf24';
          else c.fillStyle = '#64748b';
          c.fillRect(mx + x * cell, my + y * cell, cell - 0.5, cell - 0.5);
        }
      }

      // Discovered items & nearby ghosts
      for (const s of state.sprites) {
        if (s.collected) continue;
        const gx = Math.floor(s.x);
        const gy = Math.floor(s.y);
        if (!state.explored[gy]?.[gx]) continue;
        c.fillStyle = s.kind === 'key' ? '#fde047' : s.kind === 'oil' ? '#f97316' : '#38bdf8';
        c.beginPath();
        c.arc(mx + s.x * cell, my + s.y * cell, Math.max(2.5, cell * 0.28), 0, Math.PI * 2);
        c.fill();
      }

      // Player position + view cone
      const px = mx + state.player.x * cell;
      const py = my + state.player.y * cell;
      c.fillStyle = 'rgba(249, 115, 22, 0.28)';
      c.beginPath();
      c.moveTo(px, py);
      c.arc(px, py, cell * 2.4, state.player.ang - 0.55, state.player.ang + 0.55);
      c.closePath();
      c.fill();

      c.fillStyle = '#f97316';
      c.beginPath();
      c.arc(px, py, Math.max(3, cell * 0.34), 0, Math.PI * 2);
      c.fill();
      c.restore();
    }

    const onKeyDown = (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
        e.preventDefault();
      }
      keysDown.add(e.key);
      if (e.key === 'm' || e.key === 'M') {
        state.minimapMode = (state.minimapMode + 1) % 3;
        ctx.audio.sfx('click', 'paper');
      } else if ((e.key === 'r' || e.key === 'R') && state.status !== 'playing') {
        initGame();
      }
    };
    const onKeyUp = (e) => keysDown.delete(e.key);

    const onPointerDown = (e) => {
      if (state.status !== 'playing') {
        initGame();
        return;
      }
      dragging = true;
      lastDragX = e.clientX;
    };
    const onPointerMove = (e) => {
      if (!dragging || state.status !== 'playing') return;
      const dx = e.clientX - lastDragX;
      lastDragX = e.clientX;
      state.player.ang += dx * 0.006;
    };
    const onPointerUp = () => { dragging = false; };

    view.canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    ctx.addCleanup(() => {
      view.canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    });

    ctx.onKey(onKeyDown, 'keydown');
    ctx.onKey(onKeyUp, 'keyup');
    ctx.onResize(() => {
      const s = view.resize();
      view.w = s.w;
      view.h = s.h;
    });

    initGame();
    ctx.raf(render);

    return {
      restart() {
        keysDown.clear();
        initGame();
      },
      destroy() {
        keysDown.clear();
        container.innerHTML = '';
      },
    };
  },
};
