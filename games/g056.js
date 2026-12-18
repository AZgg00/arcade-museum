// g056 - 像素攀登塔 (Pico Mountain Climber)
// Style: PICO-8 奇幻像素 (Authentic PICO-8 16-Color Fantasy Pixel Art)
// Palette: ['#1d2b53', '#ff004d', '#29adff']

const P8 = {
  black: '#000000',
  navy: '#1d2b53',
  purple: '#7e2553',
  green: '#008751',
  brown: '#ab5236',
  slate: '#5f574f',
  silver: '#c2c3c7',
  white: '#fff1e8',
  red: '#ff004d',
  orange: '#ffa300',
  yellow: '#ffec27',
  lime: '#00e436',
  blue: '#29adff',
  indigo: '#83769c',
  pink: '#ff77a8',
  peach: '#ffccaa',
};

const LW = 160;
const LH = 120;
const TILE = 8;
const COLS = 20;
const ROWS = 15;

// 8 hand-crafted peaks (20x15 tiles each)
const LEVELS = [
  {
    name: '第一峰 · 山麓营地',
    map: [
      '####################',
      '#..................#',
      '#...............E..#',
      '#....S........######',
      '#...###............#',
      '#..................#',
      '#........###.......#',
      '#..................#',
      '#.....####.........#',
      '#..................#',
      '#..####......####..#',
      '#..................#',
      '#.P......^^^^......#',
      '####################',
      '####################',
    ],
  },
  {
    name: '第二峰 · 寒风绝壁',
    map: [
      '####################',
      '#..S...............#',
      '#..###..........E..#',
      '#.............######',
      '#.....#...#........#',
      '#.....#...#..C.....#',
      '#.....#...#........#',
      '#.....#...####.....#',
      '#.....#............#',
      '#.....#...#........#',
      '#.....#...#........#',
      '#....##...#........#',
      '#.P.......#^^^^^^^^#',
      '####################',
      '####################',
    ],
  },
  {
    name: '第三峰 · 碎冰栈道',
    map: [
      '####################',
      '#..................#',
      '#..E...............#',
      '#####..............#',
      '#.......BB....BB...#',
      '#..................#',
      '#.............S....#',
      '#............####..#',
      '#..................#',
      '#.......BB.........#',
      '#..................#',
      '#....BB......BB....#',
      '#.P..^^^^^^^^^^^^^^#',
      '####################',
      '####################',
    ],
  },
  {
    name: '第四峰 · 弹跳冰泉',
    map: [
      '####################',
      '#..................#',
      '#..S............E..#',
      '#..###........######',
      '#..................#',
      '#......###.........#',
      '#..........C.......#',
      '#......#...........#',
      '#......#.....###...#',
      '#......#...........#',
      '#......#....O......#',
      '#...O..#...####....#',
      '#.P###.#^^^^^^^^^^^#',
      '####################',
      '####################',
    ],
  },
  {
    name: '第五峰 · 水晶回廊',
    map: [
      '####################',
      '#..................#',
      '#..................#',
      '#.............S....#',
      '#..................#',
      '#..................#',
      '#..................#',
      '#...............E..#',
      '#.....C....C..######',
      '#..................#',
      '#.P.......##.......#',
      '#####..............#',
      '#....^^^^^^^^^^^^^^#',
      '####################',
      '####################',
    ],
  },
  {
    name: '第六峰 · 双壁深井',
    map: [
      '####################',
      '#........E.........#',
      '#.......####.......#',
      '#..................#',
      '#....#...C....#....#',
      '#....#........#....#',
      '#....#..BB....#....#',
      '#....#.....S..#....#',
      '#....#....###.#....#',
      '#....#........#....#',
      '#....#...O....#....#',
      '#....#..###...#....#',
      '#^^^^#.P......#^^^^#',
      '####################',
      '####################',
    ],
  },
  {
    name: '第七峰 · 暴雪尖塔',
    map: [
      '####################',
      '#..................#',
      '#..E...............#',
      '#####.....C........#',
      '#..................#',
      '#..............###.#',
      '#...........S......#',
      '#.........BB.......#',
      '#..................#',
      '#.....BB.......O...#',
      '#.............####.#',
      '#...O..............#',
      '#.P###^^^^^^^^^^^^^#',
      '####################',
      '####################',
    ],
  },
  {
    name: '第八峰 · 绯红峰顶',
    map: [
      '####################',
      '#.........E........#',
      '#........####......#',
      '#....S.............#',
      '#.............C....#',
      '#......C...........#',
      '#..................#',
      '#...BB.......###...#',
      '#..................#',
      '#...........O......#',
      '#....###...####....#',
      '#..O...............#',
      '#.P##^^^^^^^^^^^^^^#',
      '####################',
      '####################',
    ],
  },
];

export default {
  id: 'g056',
  mount(container, ctx) {
    const { clamp } = ctx.utils;
    const view = ctx.utils.createHiDPICanvas(container, { pixelated: true });
    const { canvas } = view;
    const screen = view.ctx;
    let W = view.w;
    let H = view.h;

    // Authentic low-res PICO-8 offscreen buffer (160x120)
    const buf = document.createElement('canvas');
    buf.width = LW;
    buf.height = LH;
    const g = buf.getContext('2d');
    g.imageSmoothingEnabled = false;

    const keys = new Set();
    let state = null;

    function loadLevel(idx) {
      const def = LEVELS[idx];
      const grid = [];
      const crumbles = [];
      const springs = [];
      const crystals = [];
      let spawn = { x: 16, y: 96 };
      let exit = { x: 136, y: 24 };
      let berry = null;

      for (let r = 0; r < ROWS; r++) {
        const row = [];
        for (let c = 0; c < COLS; c++) {
          const ch = def.map[r][c];
          if (ch === '#') row.push('#');
          else if (ch === '^') row.push('^');
          else if (ch === 'B') {
            row.push('B');
            crumbles.push({ c, r, state: 'idle', timer: 0 });
          } else {
            row.push('.');
            if (ch === 'P') spawn = { x: c * TILE + 1, y: r * TILE + 1 };
            else if (ch === 'E') exit = { x: c * TILE, y: r * TILE };
            else if (ch === 'O') springs.push({ x: c * TILE, y: r * TILE, anim: 0 });
            else if (ch === 'C') crystals.push({ x: c * TILE + 4, y: r * TILE + 4, cd: 0 });
            else if (ch === 'S') berry = { x: c * TILE + 4, y: r * TILE + 4, taken: state.berriesTaken.has(idx) };
          }
        }
        grid.push(row);
      }

      state.levelIdx = idx;
      state.grid = grid;
      state.crumbles = crumbles;
      state.springs = springs;
      state.crystals = crystals;
      state.spawn = spawn;
      state.exit = exit;
      state.berry = berry;
      state.bannerTimer = 1.6;
      respawnPlayer(false);
    }

    function respawnPlayer(countDeath = true) {
      if (countDeath) state.deaths++;
      state.player = {
        x: state.spawn.x,
        y: state.spawn.y,
        w: 6,
        h: 7,
        vx: 0,
        vy: 0,
        face: 1,
        onGround: false,
        wallDir: 0,
        coyote: 0,
        jumpBuf: 0,
        dashes: 1,
        dashTimer: 0,
        dashDx: 0,
        dashDy: 0,
        deadTimer: 0,
        anim: 0,
        scaleX: 1,
        scaleY: 1,
      };
      // Reset crumbling blocks & crystals on respawn
      for (const b of state.crumbles) { b.state = 'idle'; b.timer = 0; }
      for (const c of state.crystals) { c.cd = 0; }
      updateHud();
    }

    function initState() {
      const snow = [];
      for (let i = 0; i < 38; i++) {
        snow.push({
          x: Math.random() * LW,
          y: Math.random() * LH,
          spd: 14 + Math.random() * 20,
          drift: 8 + Math.random() * 14,
          sz: Math.random() > 0.75 ? 2 : 1,
        });
      }
      state = {
        phase: 'playing', // playing | won
        levelIdx: 0,
        time: 0,
        deaths: 0,
        berriesTaken: new Set(),
        score: 0,
        shake: 0,
        freeze: 0,
        bannerTimer: 0,
        particles: [],
        ghosts: [],
        snow,
      };
      loadLevel(0);
      ctx.reportState('playing');
      ctx.reportScore(0);
      updateHud();
    }

    function computeScore() {
      const peakPts = (state.phase === 'won' ? LEVELS.length : state.levelIdx) * 300;
      const berryPts = state.berriesTaken.size * 250;
      const speedBonus = state.phase === 'won' ? Math.max(0, Math.round(1200 - state.time * 5)) : 0;
      return Math.max(0, peakPts + berryPts + speedBonus - state.deaths * 15);
    }

    function updateHud() {
      if (!state) return;
      const mm = Math.floor(state.time / 60);
      const ss = String(Math.floor(state.time % 60)).padStart(2, '0');
      ctx.setHudInfo(
        `${LEVELS[state.levelIdx].name} (${state.levelIdx + 1}/${LEVELS.length}) | 草莓 ${state.berriesTaken.size}/8 | 失误 ${state.deaths} | 用时 ${mm}:${ss}`
      );
    }

    function spawnBurst(x, y, color, n = 8, spd = 55) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const v = spd * (0.35 + Math.random() * 0.85);
        state.particles.push({
          x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
          life: 0.22 + Math.random() * 0.24, maxLife: 0.46, color, sz: Math.random() > 0.5 ? 2 : 1,
        });
      }
    }

    function isSolidTile(c, r) {
      if (c < 0 || c >= COLS || r < 0) return true;
      if (r >= ROWS) return false;
      const ch = state.grid[r][c];
      if (ch === '#') return true;
      if (ch === 'B') {
        const b = state.crumbles.find((x) => x.c === c && x.r === r);
        return b && b.state !== 'gone';
      }
      return false;
    }

    function overlapsSolid(x, y, w, h) {
      const c0 = Math.floor(x / TILE);
      const c1 = Math.floor((x + w - 0.01) / TILE);
      const r0 = Math.floor(y / TILE);
      const r1 = Math.floor((y + h - 0.01) / TILE);
      for (let r = r0; r <= r1; r++) {
        for (let c = c0; c <= c1; c++) {
          if (isSolidTile(c, r)) return true;
        }
      }
      return false;
    }

    function touchesSpike(p) {
      const c0 = Math.floor((p.x + 1) / TILE);
      const c1 = Math.floor((p.x + p.w - 1) / TILE);
      const r0 = Math.floor((p.y + 2) / TILE);
      const r1 = Math.floor((p.y + p.h - 0.5) / TILE);
      for (let r = r0; r <= r1; r++) {
        for (let c = c0; c <= c1; c++) {
          if (r >= 0 && r < ROWS && c >= 0 && c < COLS && state.grid[r][c] === '^') {
            // Forgiving bottom-half spike hitbox
            if (p.y + p.h > r * TILE + 4) return true;
          }
        }
      }
      return false;
    }

    function killPlayer() {
      const p = state.player;
      if (p.deadTimer > 0) return;
      p.deadTimer = 0.34;
      state.shake = 4.5;
      spawnBurst(p.x + p.w / 2, p.y + p.h / 2, P8.red, 14, 75);
      spawnBurst(p.x + p.w / 2, p.y + p.h / 2, P8.white, 8, 55);
      ctx.audio.sfx('explosion', 'retro');
    }

    function tryJump() {
      const p = state.player;
      if (p.coyote > 0) {
        p.vy = -148;
        p.onGround = false;
        p.coyote = 0;
        p.jumpBuf = 0;
        p.dashTimer = 0;
        p.scaleX = 0.72;
        p.scaleY = 1.3;
        spawnBurst(p.x + p.w / 2, p.y + p.h, P8.white, 5, 32);
        ctx.audio.sfx('jump', 'retro');
        return true;
      }
      if (p.wallDir !== 0) {
        p.vx = -p.wallDir * 98;
        p.vy = -142;
        p.face = -p.wallDir;
        p.jumpBuf = 0;
        p.dashTimer = 0;
        p.scaleX = 0.75;
        p.scaleY = 1.25;
        spawnBurst(p.x + (p.wallDir > 0 ? p.w : 0), p.y + 4, P8.white, 6, 36);
        ctx.audio.sfx('jump', 'retro');
        return true;
      }
      return false;
    }

    function triggerDash() {
      const p = state.player;
      if (state.phase !== 'playing' || p.deadTimer > 0 || p.dashes <= 0) return;
      let dx = 0, dy = 0;
      if (keys.has('ArrowLeft') || keys.has('KeyA')) dx -= 1;
      if (keys.has('ArrowRight') || keys.has('KeyD')) dx += 1;
      if (keys.has('ArrowUp') || keys.has('KeyW')) dy -= 1;
      if (keys.has('ArrowDown') || keys.has('KeyS')) dy += 1;
      if (dx === 0 && dy === 0) dx = p.face;
      const len = Math.hypot(dx, dy) || 1;
      p.dashDx = dx / len;
      p.dashDy = dy / len;
      p.vx = p.dashDx * 205;
      p.vy = p.dashDy * 205;
      p.dashes--;
      p.dashTimer = 0.145;
      state.freeze = 0.032; // Crisp Celeste hitstop!
      state.shake = 2.8;
      p.scaleX = Math.abs(dx) > Math.abs(dy) ? 1.35 : 0.72;
      p.scaleY = Math.abs(dy) > Math.abs(dx) ? 1.35 : 0.72;
      spawnBurst(p.x + p.w / 2, p.y + p.h / 2, P8.blue, 9, 60);
      ctx.audio.sfx('laser', 'retro');
    }

    function moveAxis(p, dx, dy) {
      const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy))));
      const sx = dx / steps;
      const sy = dy / steps;
      for (let i = 0; i < steps; i++) {
        if (!overlapsSolid(p.x + sx, p.y, p.w, p.h)) p.x += sx;
        else { p.vx = 0; break; }
      }
      for (let i = 0; i < steps; i++) {
        if (!overlapsSolid(p.x, p.y + sy, p.w, p.h)) p.y += sy;
        else { p.vy = 0; break; }
      }
    }

    function update(dt) {
      if (!state) return;
      // Snow always falls
      for (const s of state.snow) {
        s.y += s.spd * dt;
        s.x -= (s.drift + state.levelIdx * 2.5) * dt;
        if (s.y > LH) { s.y = -2; s.x = Math.random() * LW; }
        if (s.x < -2) s.x = LW + 1;
      }

      if (state.phase !== 'playing') return;
      state.time += dt;
      state.bannerTimer = Math.max(0, state.bannerTimer - dt);
      state.shake = Math.max(0, state.shake - dt * 18);

      if (state.freeze > 0) {
        state.freeze -= dt;
        return;
      }

      const p = state.player;
      if (p.deadTimer > 0) {
        p.deadTimer -= dt;
        updateParticles(dt);
        if (p.deadTimer <= 0) respawnPlayer(true);
        return;
      }

      // Input horizontal
      let ix = 0;
      if (keys.has('ArrowLeft') || keys.has('KeyA')) ix -= 1;
      if (keys.has('ArrowRight') || keys.has('KeyD')) ix += 1;
      if (ix !== 0) p.face = ix;

      p.coyote = Math.max(0, p.coyote - dt);
      p.jumpBuf = Math.max(0, p.jumpBuf - dt);
      p.scaleX += (1 - p.scaleX) * Math.min(1, dt * 14);
      p.scaleY += (1 - p.scaleY) * Math.min(1, dt * 14);

      if (p.dashTimer > 0) {
        p.dashTimer -= dt;
        p.vx = p.dashDx * 205;
        p.vy = p.dashDy * 205;
        state.ghosts.push({ x: p.x, y: p.y, life: 0.14, maxLife: 0.14 });
        if (p.dashTimer <= 0) {
          p.vx *= 0.56;
          p.vy *= 0.48;
        }
      } else {
        const accel = p.onGround ? 780 : 520;
        const targetVx = ix * 78;
        if (p.vx < targetVx) p.vx = Math.min(targetVx, p.vx + accel * dt);
        else if (p.vx > targetVx) p.vx = Math.max(targetVx, p.vx - accel * dt);

        // Gravity (snappier descent)
        const jumpHeld = keys.has('Space') || keys.has('KeyZ') || keys.has('KeyJ');
        const grav = p.vy < 0 && jumpHeld ? 375 : p.vy < 0 ? 590 : 510;
        p.vy += grav * dt;

        // Wall slide check
        const touchL = overlapsSolid(p.x - 1, p.y + 1, p.w, p.h - 2);
        const touchR = overlapsSolid(p.x + 1, p.y + 1, p.w, p.h - 2);
        p.wallDir = !p.onGround ? (touchL ? -1 : touchR ? 1 : 0) : 0;
        if (p.wallDir !== 0 && p.vy > 0 && ix === p.wallDir) {
          p.vy = Math.min(p.vy, 42);
          if (Math.random() < dt * 12) {
            spawnBurst(p.x + (p.wallDir > 0 ? p.w : 0), p.y + 3, P8.white, 1, 16);
          }
        } else {
          p.vy = Math.min(p.vy, 168);
        }
      }

      const wasGrounded = p.onGround;
      moveAxis(p, p.vx * dt, p.vy * dt);

      p.onGround = overlapsSolid(p.x, p.y + 1, p.w, p.h);
      if (p.onGround) {
        if (!wasGrounded) {
          p.scaleX = 1.25;
          p.scaleY = 0.78;
          spawnBurst(p.x + p.w / 2, p.y + p.h, P8.white, 4, 24);
        }
        p.coyote = 0.11;
        if (p.dashTimer <= 0) p.dashes = 1;
        if (Math.abs(p.vx) > 8) p.anim += dt * 12;
      } else {
        const touchL = overlapsSolid(p.x - 1.5, p.y + 1, p.w, p.h - 2);
        const touchR = overlapsSolid(p.x + 1.5, p.y + 1, p.w, p.h - 2);
        p.wallDir = touchL ? -1 : touchR ? 1 : 0;
      }

      if (p.jumpBuf > 0) tryJump();

      // Crumbling ice blocks
      for (const b of state.crumbles) {
        if (b.state === 'idle' && p.onGround) {
          const bx = b.c * TILE;
          const by = b.r * TILE;
          if (p.x + p.w > bx && p.x < bx + TILE && Math.abs(p.y + p.h - by) <= 1.5) {
            b.state = 'shaking';
            b.timer = 0.44;
            ctx.audio.sfx('click', 'retro');
          }
        } else if (b.state === 'shaking') {
          b.timer -= dt;
          if (b.timer <= 0) {
            b.state = 'gone';
            b.timer = 2.3;
            spawnBurst(b.c * TILE + 4, b.r * TILE + 4, P8.blue, 7, 45);
          }
        } else if (b.state === 'gone') {
          b.timer -= dt;
          if (b.timer <= 0) {
            // Avoid reforming directly inside player
            const bx = b.c * TILE;
            const by = b.r * TILE;
            if (!(p.x + p.w > bx && p.x < bx + TILE && p.y + p.h > by && p.y < by + TILE)) {
              b.state = 'idle';
            }
          }
        }
      }

      // Springs
      for (const sp of state.springs) {
        sp.anim = Math.max(0, sp.anim - dt * 5);
        if (p.x + p.w > sp.x && p.x < sp.x + TILE && p.y + p.h > sp.y + 2 && p.y < sp.y + TILE) {
          p.vy = -225;
          p.dashTimer = 0;
          p.dashes = 1;
          p.onGround = false;
          p.coyote = 0;
          sp.anim = 1;
          p.scaleX = 0.65;
          p.scaleY = 1.4;
          spawnBurst(sp.x + 4, sp.y + 4, P8.yellow, 8, 55);
          ctx.audio.sfx('score', 'retro');
        }
      }

      // Dash-refill crystals
      for (const cr of state.crystals) {
        if (cr.cd > 0) {
          cr.cd = Math.max(0, cr.cd - dt);
          continue;
        }
        if (Math.hypot(p.x + p.w / 2 - cr.x, p.y + p.h / 2 - cr.y) < 7.5 && p.dashes < 1) {
          p.dashes = 1;
          cr.cd = 2.2;
          state.freeze = 0.025;
          spawnBurst(cr.x, cr.y, P8.lime, 9, 52);
          ctx.audio.sfx('coin', 'retro');
        }
      }

      // Strawberry collectible
      if (state.berry && !state.berry.taken) {
        if (Math.hypot(p.x + p.w / 2 - state.berry.x, p.y + p.h / 2 - state.berry.y) < 8) {
          state.berry.taken = true;
          state.berriesTaken.add(state.levelIdx);
          state.score = computeScore();
          ctx.reportScore(state.score);
          spawnBurst(state.berry.x, state.berry.y, P8.red, 12, 65);
          spawnBurst(state.berry.x, state.berry.y, P8.yellow, 6, 45);
          ctx.audio.sfx('bell', 'retro');
        }
      }

      // Hazards
      if (touchesSpike(p) || p.y > LH + 6) {
        killPlayer();
        return;
      }

      // Exit goal check
      if (
        p.x + p.w > state.exit.x &&
        p.x < state.exit.x + TILE &&
        p.y + p.h > state.exit.y - 4 &&
        p.y < state.exit.y + TILE
      ) {
        spawnBurst(state.exit.x + 4, state.exit.y + 4, P8.yellow, 14, 70);
        if (state.levelIdx + 1 < LEVELS.length) {
          ctx.audio.sfx('score', 'retro');
          loadLevel(state.levelIdx + 1);
          state.score = computeScore();
          ctx.reportScore(state.score);
        } else {
          state.phase = 'won';
          state.score = computeScore();
          ctx.reportScore(state.score);
          ctx.audio.sfx('win', 'retro');
          ctx.reportState('won');
        }
        updateHud();
        return;
      }

      updateParticles(dt);
      updateHud();
    }

    function updateParticles(dt) {
      for (let i = state.particles.length - 1; i >= 0; i--) {
        const pt = state.particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.life -= dt;
        if (pt.life <= 0) state.particles.splice(i, 1);
      }
      for (let i = state.ghosts.length - 1; i >= 0; i--) {
        state.ghosts[i].life -= dt;
        if (state.ghosts[i].life <= 0) state.ghosts.splice(i, 1);
      }
    }

    function drawLowRes() {
      // PICO-8 midnight fantasy sky + distant pixel mountain silhouettes
      g.fillStyle = P8.navy;
      g.fillRect(0, 0, LW, LH);

      // Twinkling pixel stars
      g.fillStyle = P8.indigo;
      for (let i = 0; i < 18; i++) {
        const sx = (i * 37 + state.levelIdx * 19) % LW;
        const sy = (i * 23 + 7) % 62;
        g.fillRect(sx, sy, 1, 1);
      }
      // Moon
      g.fillStyle = state.levelIdx >= 6 ? P8.red : P8.white;
      g.fillRect(132, 14, 10, 10);
      g.fillStyle = P8.navy;
      g.fillRect(136, 15, 6, 7);

      // Parallax pixel mountains
      g.fillStyle = '#151f40';
      for (let x = 0; x < LW; x += 2) {
        const h = 26 + Math.floor(Math.sin(x * 0.045 + state.levelIdx) * 14 + Math.cos(x * 0.09) * 8);
        g.fillRect(x, LH - h, 2, h);
      }

      // Tiles
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const ch = state.grid[r][c];
          const x = c * TILE;
          const y = r * TILE;
          if (ch === '#') {
            g.fillStyle = P8.slate;
            g.fillRect(x, y, TILE, TILE);
            g.fillStyle = P8.purple;
            g.fillRect(x + 1, y + 3, 2, 2);
            g.fillRect(x + 5, y + 5, 2, 2);
            // Snow cap if air above
            if (r > 0 && state.grid[r - 1][c] !== '#') {
              g.fillStyle = state.levelIdx >= 7 ? P8.pink : P8.white;
              g.fillRect(x, y, TILE, 2);
              g.fillStyle = P8.blue;
              g.fillRect(x + 1, y + 2, 2, 1);
              g.fillRect(x + 5, y + 2, 2, 1);
            }
          } else if (ch === '^') {
            // Icicle spikes
            g.fillStyle = P8.silver;
            g.fillRect(x + 1, y + 6, 2, 2);
            g.fillRect(x + 2, y + 4, 1, 2);
            g.fillRect(x + 5, y + 6, 2, 2);
            g.fillRect(x + 5, y + 4, 1, 2);
            g.fillStyle = P8.red;
            g.fillRect(x + 2, y + 3, 1, 1);
            g.fillRect(x + 5, y + 3, 1, 1);
          }
        }
      }

      // Crumbling ice blocks
      for (const b of state.crumbles) {
        if (b.state === 'gone') continue;
        const ox = b.state === 'shaking' ? Math.round((Math.random() - 0.5) * 2) : 0;
        const x = b.c * TILE + ox;
        const y = b.r * TILE;
        g.fillStyle = P8.blue;
        g.fillRect(x, y, TILE, TILE);
        g.fillStyle = P8.white;
        g.fillRect(x, y, TILE, 2);
        g.fillStyle = P8.navy;
        g.fillRect(x + 2, y + 4, 4, 1);
        g.fillRect(x + 4, y + 5, 1, 2);
      }

      // Springs
      for (const sp of state.springs) {
        const lift = Math.round(sp.anim * 3);
        g.fillStyle = P8.silver;
        g.fillRect(sp.x + 2, sp.y + 6 - lift, 4, 2 + lift);
        g.fillStyle = P8.red;
        g.fillRect(sp.x + 1, sp.y + 4 - lift, 6, 2);
        g.fillStyle = P8.yellow;
        g.fillRect(sp.x + 2, sp.y + 4 - lift, 4, 1);
      }

      // Dash Crystals
      for (const cr of state.crystals) {
        const bob = Math.round(Math.sin(state.time * 5 + cr.x) * 1.5);
        if (cr.cd > 0) {
          g.fillStyle = P8.indigo;
          g.fillRect(cr.x - 1, cr.y - 1 + bob, 2, 2);
          continue;
        }
        g.fillStyle = P8.lime;
        g.fillRect(cr.x - 2, cr.y - 1 + bob, 4, 2);
        g.fillRect(cr.x - 1, cr.y - 3 + bob, 2, 6);
        g.fillStyle = P8.white;
        g.fillRect(cr.x - 1, cr.y - 1 + bob, 1, 1);
      }

      // Strawberry
      if (state.berry && !state.berry.taken) {
        const by = Math.round(state.berry.y + Math.sin(state.time * 4.5) * 2);
        const bx = state.berry.x;
        g.fillStyle = P8.lime;
        g.fillRect(bx - 2, by - 4, 4, 2);
        g.fillStyle = P8.red;
        g.fillRect(bx - 2, by - 2, 5, 4);
        g.fillRect(bx - 1, by + 2, 3, 1);
        g.fillStyle = P8.yellow;
        g.fillRect(bx - 1, by - 1, 1, 1);
        g.fillRect(bx + 1, by, 1, 1);
      }

      // Exit Peak Beacon Flag
      const ex = state.exit.x;
      const ey = state.exit.y;
      g.fillStyle = P8.white;
      g.fillRect(ex + 3, ey - 4, 1, 12);
      const wave = Math.round(Math.sin(state.time * 7));
      g.fillStyle = state.levelIdx === LEVELS.length - 1 ? P8.yellow : P8.red;
      g.fillRect(ex + 4, ey - 4, 4, 3);
      g.fillRect(ex + 7, ey - 3 + wave, 2, 2);

      // Dash afterimage ghosts
      for (const gh of state.ghosts) {
        g.fillStyle = P8.blue;
        g.fillRect(Math.round(gh.x), Math.round(gh.y), 6, 7);
      }

      // Climber character (red hair = dash ready, cyan hair = dash spent!)
      const p = state.player;
      if (p.deadTimer <= 0) {
        const px = Math.round(p.x);
        const py = Math.round(p.y);
        const hairCol = p.dashes > 0 ? P8.red : P8.blue;
        // Flowing pixel hair pixels behind player
        g.fillStyle = hairCol;
        g.fillRect(px - p.face * 2, py + 1, 2, 3);
        // Head & hair
        g.fillStyle = hairCol;
        g.fillRect(px, py - 1, 6, 3);
        g.fillStyle = P8.peach;
        g.fillRect(px + (p.face > 0 ? 2 : 1), py + 1, 3, 2);
        // Parka body
        g.fillStyle = P8.blue;
        g.fillRect(px + 1, py + 3, 4, 3);
        // Boots (animated stride)
        g.fillStyle = P8.white;
        const step = p.onGround && Math.abs(p.vx) > 8 ? Math.floor(p.anim) % 2 : 0;
        g.fillRect(px + 1, py + 6 - step, 2, 1);
        g.fillRect(px + 3, py + 6 - (1 - step), 2, 1);
      }

      // Snow & burst particles
      g.fillStyle = P8.white;
      for (const s of state.snow) {
        g.fillRect(Math.round(s.x), Math.round(s.y), s.sz, s.sz);
      }
      for (const pt of state.particles) {
        g.fillStyle = pt.color;
        g.fillRect(Math.round(pt.x), Math.round(pt.y), pt.sz, pt.sz);
      }
    }

    function render() {
      drawLowRes();

      // CRT midnight surround
      screen.fillStyle = '#0c1226';
      screen.fillRect(0, 0, W, H);

      // Fit 160x120 cleanly with crisp pixel art scaling
      const scale = Math.max(1, Math.min((W - 24) / LW, (H - 24) / LH));
      const dw = Math.floor(LW * scale);
      const dh = Math.floor(LH * scale);
      const dx = Math.floor((W - dw) / 2 + (Math.random() - 0.5) * state.shake * scale * 0.6);
      const dy = Math.floor((H - dh) / 2 + (Math.random() - 0.5) * state.shake * scale * 0.6);

      // PICO-8 bezel frame
      screen.fillStyle = P8.black;
      screen.fillRect(dx - 6, dy - 6, dw + 12, dh + 12);
      screen.strokeStyle = P8.indigo;
      screen.lineWidth = 2;
      screen.strokeRect(dx - 6, dy - 6, dw + 12, dh + 12);

      screen.imageSmoothingEnabled = false;
      screen.drawImage(buf, 0, 0, LW, LH, dx, dy, dw, dh);

      // Subtle CRT scanlines
      screen.fillStyle = 'rgba(0,0,0,0.14)';
      for (let y = dy; y < dy + dh; y += 3) {
        screen.fillRect(dx, y, dw, 1);
      }

      // Crisp Chinese peak banner & control hint
      if (state.bannerTimer > 0 && state.phase === 'playing') {
        screen.save();
        screen.globalAlpha = clamp(state.bannerTimer, 0, 1);
        screen.fillStyle = 'rgba(29,43,83,0.88)';
        screen.fillRect(dx + dw * 0.16, dy + 14, dw * 0.68, 30);
        screen.strokeStyle = P8.blue;
        screen.strokeRect(dx + dw * 0.16, dy + 14, dw * 0.68, 30);
        screen.fillStyle = P8.white;
        screen.font = 'bold 14px monospace, system-ui';
        screen.textAlign = 'center';
        screen.fillText(LEVELS[state.levelIdx].name, dx + dw / 2, dy + 34);
        screen.restore();
      }

      // Dash status indicator pill (top-left inside screen)
      const dashReady = state.player.dashes > 0;
      screen.fillStyle = 'rgba(0,0,0,0.65)';
      screen.fillRect(dx + 10, dy + 10, 126, 22);
      screen.fillStyle = dashReady ? P8.red : P8.blue;
      screen.fillRect(dx + 15, dy + 16, 10, 10);
      screen.fillStyle = P8.white;
      screen.font = 'bold 12px monospace, system-ui';
      screen.textAlign = 'left';
      screen.fillText(dashReady ? '冲刺就绪 [X]' : '冲刺已耗', dx + 31, dy + 25);

      if (state.phase === 'won') {
        screen.fillStyle = 'rgba(13,20,42,0.84)';
        screen.fillRect(dx, dy, dw, dh);
        const bw = Math.min(340, dw - 28);
        const bh = 185;
        const bx = dx + (dw - bw) / 2;
        const by = dy + (dh - bh) / 2;
        screen.fillStyle = P8.navy;
        screen.fillRect(bx, by, bw, bh);
        screen.strokeStyle = P8.yellow;
        screen.lineWidth = 3;
        screen.strokeRect(bx, by, bw, bh);

        screen.textAlign = 'center';
        screen.fillStyle = P8.yellow;
        screen.font = 'bold 22px monospace, system-ui';
        screen.fillText('登顶成功 · 8重险峰制霸！', dx + dw / 2, by + 48);

        screen.fillStyle = P8.white;
        screen.font = '14px monospace, system-ui';
        screen.fillText(`总分 ${state.score}  ·  草莓 ${state.berriesTaken.size}/8  ·  失误 ${state.deaths}`, dx + dw / 2, by + 92);
        screen.fillText(`用时 ${state.time.toFixed(1)}s  ·  最高分 ${ctx.getBestScore() ?? state.score}`, dx + dw / 2, by + 118);

        screen.fillStyle = P8.blue;
        screen.font = 'bold 13px monospace, system-ui';
        screen.fillText('按 Enter / R 或点击画面重新攀登', dx + dw / 2, by + 156);
      }
    }

    ctx.onKey((e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      const fresh = !keys.has(e.code);
      keys.add(e.code);

      if (state.phase === 'won') {
        if (fresh && (e.code === 'Enter' || e.code === 'KeyR' || e.code === 'Space')) initState();
        return;
      }

      if (fresh) {
        if (e.code === 'Space' || e.code === 'KeyZ' || e.code === 'KeyJ') {
          state.player.jumpBuf = 0.11;
          tryJump();
        } else if (e.code === 'KeyX' || e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyK') {
          triggerDash();
        } else if (e.code === 'KeyR') {
          respawnPlayer(false);
        }
      }
    }, 'keydown');

    ctx.onKey((e) => {
      keys.delete(e.code);
    }, 'keyup');

    const onClick = () => {
      if (state.phase === 'won') initState();
    };
    canvas.addEventListener('click', onClick);
    ctx.addCleanup(() => canvas.removeEventListener('click', onClick));

    ctx.onResize(() => {
      const s = view.resize();
      W = s.w;
      H = s.h;
    });

    initState();
    ctx.raf((dt) => {
      update(dt);
      render();
    });

    return {
      restart() {
        keys.clear();
        initState();
      },
      destroy() {
        canvas.remove();
      },
    };
  },
};
