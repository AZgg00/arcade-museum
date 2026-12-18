// p058 (#166) 双人包豪斯贪吃蛇 (2P Bauhaus Snake Clash)
// Visual Style: 包豪斯彩块几何网格 (几何与极简) | Palette: ['#f4efe6', '#d62828', '#003049']

export default {
  id: 'p058',
  mount(container, ctx) {
    const { clamp, lerp } = ctx.utils;
    const screen = ctx.utils.createHiDPICanvas(container);
    const { canvas, ctx: g } = screen;
    let W = screen.w;
    let H = screen.h;

    const COLS = 26;
    const ROWS = 16;
    const WIN_ROUNDS = 3; // Best of 5 (五局三胜)
    const BASE_STEP = 0.118;
    const BOOST_STEP = 0.068;
    const CHILI_DURATION = 3.6;

    const PAL = {
      paper: '#f4efe6',
      paperAlt: '#ece4d5',
      ink: '#141414',
      p1: '#d62828',
      p1Light: '#ff6b6b',
      p2: '#003049',
      p2Light: '#3b82a6',
      yellow: '#f4a21d',
      green: '#2a9d5c',
      white: '#fcfaf5',
      muted: '#6b655c',
    };

    const DIRS = {
      up:    { x: 0, y: -1 },
      down:  { x: 0, y: 1 },
      left:  { x: -1, y: 0 },
      right: { x: 1, y: 0 },
    };

    // 5 curated symmetric Bauhaus arena layouts
    const ARENAS = [
      {
        name: '经典画布',
        blocks: [],
      },
      {
        name: '双柱回廊',
        blocks: [
          [8, 4], [8, 5], [8, 10], [8, 11],
          [17, 4], [17, 5], [17, 10], [17, 11],
        ],
      },
      {
        name: '几何中庭',
        blocks: [
          [12, 6], [13, 6], [12, 9], [13, 9],
          [10, 7], [10, 8], [15, 7], [15, 8],
        ],
      },
      {
        name: '四隅方阵',
        blocks: [
          [5, 3], [6, 3], [5, 4],
          [20, 3], [19, 3], [20, 4],
          [5, 12], [6, 12], [5, 11],
          [20, 12], [19, 12], [20, 11],
        ],
      },
      {
        name: '包豪斯艺廊',
        blocks: [
          [7, 3], [8, 3], [9, 3],
          [16, 3], [17, 3], [18, 3],
          [7, 12], [8, 12], [9, 12],
          [16, 12], [17, 12], [18, 12],
          [12, 7], [13, 8],
        ],
      },
    ];

    let state = 'title'; // 'title' | 'countdown' | 'playing' | 'roundEnd' | 'gameover'
    let time = 0;
    let round = 1;
    let arenaIdx = 0;
    let phaseTimer = 0;
    let roundElapsed = 0;
    let shrinkLevel = 0;
    let shrinkWarn = 0;
    let shake = 0;
    let winner = 0; // 1 | 2
    let roundMsg = '';
    let roundSub = '';
    let roundColor = PAL.ink;

    let wins = [0, 0];
    let stats = [
      { apples: 0, chilis: 0, maxLen: 4 },
      { apples: 0, chilis: 0, maxLen: 4 },
    ];

    let snakes = [];
    let obstacles = new Set();
    let obstacleList = [];
    let items = []; // { type: 'apple'|'chili', x, y, born }
    let chiliTimer = 3.2;
    let particles = [];
    let shockwaves = [];
    let popups = [];
    let crashMarks = [];

    // Board layout cache (recomputed on resize)
    let layout = { cell: 24, bx: 40, by: 76, bw: 624, bh: 384, headerH: 58 };

    function computeLayout() {
      const headerH = clamp(Math.floor(H * 0.13), 52, 68);
      const padX = Math.max(26, Math.floor(W * 0.045));
      const padBottom = Math.max(22, Math.floor(H * 0.045));
      const availW = W - padX * 2;
      const availH = H - headerH - padBottom - 16;
      const cell = Math.max(12, Math.floor(Math.min(availW / COLS, availH / ROWS)));
      const bw = cell * COLS;
      const bh = cell * ROWS;
      const bx = Math.floor((W - bw) * 0.5);
      const by = Math.floor(headerH + 10 + (availH - bh) * 0.5);
      layout = { cell, bx, by, bw, bh, headerH };
    }

    function cellCenter(cx, cy) {
      return {
        x: layout.bx + (cx + 0.5) * layout.cell,
        y: layout.by + (cy + 0.5) * layout.cell,
      };
    }

    function cellKey(x, y) {
      return `${x},${y}`;
    }

    function isOpposite(a, b) {
      return a.x + b.x === 0 && a.y + b.y === 0;
    }

    function addBurst(cx, cy, color, count = 12) {
      const p = cellCenter(cx, cy);
      const shapes = ['rect', 'circle', 'tri'];
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 65 + Math.random() * 195;
        particles.push({
          x: p.x,
          y: p.y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          size: 4 + Math.random() * 6,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 10,
          color: i % 4 === 0 ? PAL.yellow : (i % 4 === 1 ? PAL.ink : color),
          shape: shapes[i % 3],
          life: 0.4 + Math.random() * 0.35,
          maxLife: 0.75,
        });
      }
    }

    function addShockwave(cx, cy, color, maxR = 64) {
      const p = cellCenter(cx, cy);
      shockwaves.push({ x: p.x, y: p.y, r: 6, maxR, color, life: 0.38, maxLife: 0.38 });
    }

    function addPopup(cx, cy, text, color) {
      const p = cellCenter(cx, cy);
      popups.push({ x: p.x, y: p.y - 6, vy: -42, text, color, life: 0.95, maxLife: 0.95 });
    }

    function makeSnake(id) {
      const isP1 = id === 1;
      const startY = isP1 ? Math.floor(ROWS * 0.5) - 1 : Math.floor(ROWS * 0.5);
      const segs = isP1
        ? [{ x: 5, y: startY }, { x: 4, y: startY }, { x: 3, y: startY }, { x: 2, y: startY }]
        : [{ x: COLS - 6, y: startY }, { x: COLS - 5, y: startY }, { x: COLS - 4, y: startY }, { x: COLS - 3, y: startY }];
      return {
        id,
        name: isP1 ? 'P1 朱红蛇' : 'P2 普蓝蛇',
        color: isP1 ? PAL.p1 : PAL.p2,
        light: isP1 ? PAL.p1Light : PAL.p2Light,
        segs,
        prevSegs: segs.map((s) => ({ ...s })),
        dir: isP1 ? DIRS.right : DIRS.left,
        queue: [],
        grow: 0,
        acc: 0,
        boost: 0,
        alive: true,
        trails: [],
      };
    }

    function isCellBlocked(x, y) {
      if (x < shrinkLevel || x >= COLS - shrinkLevel || y < shrinkLevel || y >= ROWS - shrinkLevel) return true;
      if (obstacles.has(cellKey(x, y))) return true;
      for (const s of snakes) {
        for (const seg of s.segs) {
          if (seg.x === x && seg.y === y) return true;
        }
      }
      for (const it of items) {
        if (it.x === x && it.y === y) return true;
      }
      return false;
    }

    function spawnItem(type) {
      const candidates = [];
      for (let y = shrinkLevel; y < ROWS - shrinkLevel; y++) {
        for (let x = shrinkLevel; x < COLS - shrinkLevel; x++) {
          if (!isCellBlocked(x, y)) candidates.push({ x, y });
        }
      }
      if (!candidates.length) return;
      const pick = candidates[Math.floor(Math.random() * candidates.length)];
      items.push({ type, x: pick.x, y: pick.y, born: time });
    }

    function updateHud() {
      const l1 = snakes[0] ? snakes[0].segs.length : 4;
      const l2 = snakes[1] ? snakes[1].segs.length : 4;
      ctx.setHudInfo(`P1红 ${wins[0]} - ${wins[1]} P2蓝 (五局三胜) ｜ 长度 ${l1} vs ${l2}`);
    }

    function setupRound() {
      arenaIdx = (round - 1) % ARENAS.length;
      const arena = ARENAS[arenaIdx];
      obstacles = new Set();
      obstacleList = arena.blocks.map(([x, y]) => {
        obstacles.add(cellKey(x, y));
        return { x, y };
      });

      snakes = [makeSnake(1), makeSnake(2)];
      items = [];
      crashMarks = [];
      shrinkLevel = 0;
      shrinkWarn = 0;
      roundElapsed = 0;
      chiliTimer = 3.0;

      // Always 2 apples on board at round start
      spawnItem('apple');
      spawnItem('apple');

      state = 'countdown';
      phaseTimer = 1.05;
      updateHud();
    }

    function resetMatch(startNow = true) {
      wins = [0, 0];
      stats = [
        { apples: 0, chilis: 0, maxLen: 4 },
        { apples: 0, chilis: 0, maxLen: 4 },
      ];
      round = 1;
      winner = 0;
      particles = [];
      shockwaves = [];
      popups = [];
      shake = 0;
      setupRound();
      if (!startNow) {
        state = 'title';
      } else {
        ctx.reportState('playing');
        ctx.audio.sfx('click', 'wood');
      }
      updateHud();
    }

    function queueTurn(playerIdx, dirName) {
      const s = snakes[playerIdx];
      if (!s || !s.alive) return;
      const d = DIRS[dirName];
      const refDir = s.queue.length > 0 ? s.queue[s.queue.length - 1] : s.dir;
      if (isOpposite(refDir, d)) return;
      if (refDir.x === d.x && refDir.y === d.y) return;
      if (s.queue.length < 2) {
        s.queue.push(d);
        ctx.audio.playTone(playerIdx === 0 ? 420 : 340, 0.03, 'triangle', 0.08, playerIdx === 0 ? 480 : 390);
      }
    }

    function getStepInterval(s) {
      const paceBonus = Math.min(0.02, roundElapsed * 0.0005);
      return s.boost > 0 ? BOOST_STEP : Math.max(0.094, BASE_STEP - paceBonus);
    }

    function concludeRound(p1Dead, p2Dead, reason = '') {
      shake = 9;
      ctx.audio.sfx('explosion');

      if (p1Dead && p2Dead) {
        roundMsg = '双蛇对撞 · 平局!';
        roundSub = reason || '本局不计分，即将重赛';
        roundColor = PAL.yellow;
      } else if (p2Dead) {
        wins[0] += 1;
        roundMsg = 'P1 朱红蛇赢下本局!';
        roundSub = reason || `总比分 ${wins[0]} : ${wins[1]}`;
        roundColor = PAL.p1;
      } else {
        wins[1] += 1;
        roundMsg = 'P2 普蓝蛇赢下本局!';
        roundSub = reason || `总比分 ${wins[0]} : ${wins[1]}`;
        roundColor = PAL.p2;
      }

      if (wins[0] >= WIN_ROUNDS || wins[1] >= WIN_ROUNDS) {
        winner = wins[0] >= WIN_ROUNDS ? 1 : 2;
        state = 'gameover';
        ctx.reportScore(Math.max(stats[0].maxLen, stats[1].maxLen) * 10 + Math.max(wins[0], wins[1]) * 50);
        ctx.reportState('won');
        ctx.audio.sfx('win', 'wood');
      } else {
        state = 'roundEnd';
        phaseTimer = 1.65;
        if (!p1Dead || !p2Dead) round += 1;
      }
      updateHud();
    }

    function checkOutOfBoundsOrWall(x, y) {
      if (x < shrinkLevel || x >= COLS - shrinkLevel || y < shrinkLevel || y >= ROWS - shrinkLevel) return true;
      return obstacles.has(cellKey(x, y));
    }

    function occupySetForSnake(s, willStep) {
      const set = new Set();
      const end = (willStep && s.grow === 0) ? s.segs.length - 1 : s.segs.length;
      for (let i = 0; i < end; i++) {
        set.add(cellKey(s.segs[i].x, s.segs[i].y));
      }
      return set;
    }

    function stepSnakes(stepFlags) {
      const s0 = snakes[0];
      const s1 = snakes[1];
      const nextHeads = [null, null];

      // Determine next head for each stepping snake
      for (let i = 0; i < 2; i++) {
        if (!stepFlags[i]) continue;
        const s = snakes[i];
        if (s.queue.length > 0) s.dir = s.queue.shift();
        nextHeads[i] = { x: s.segs[0].x + s.dir.x, y: s.segs[0].y + s.dir.y };
      }

      const occ0 = occupySetForSnake(s0, stepFlags[0]);
      const occ1 = occupySetForSnake(s1, stepFlags[1]);

      let dead0 = false;
      let dead1 = false;
      let reason = '';

      // 1. Check wall / obstacle / body collisions
      if (stepFlags[0]) {
        const nh = nextHeads[0];
        const k = cellKey(nh.x, nh.y);
        if (checkOutOfBoundsOrWall(nh.x, nh.y) || occ0.has(k) || occ1.has(k)) {
          dead0 = true;
          if (occ1.has(k)) reason = 'P1 撞上 P2 蛇身!';
          else if (occ0.has(k)) reason = 'P1 自咬出局!';
          else reason = 'P1 撞墙出局!';
        }
      }
      if (stepFlags[1]) {
        const nh = nextHeads[1];
        const k = cellKey(nh.x, nh.y);
        if (checkOutOfBoundsOrWall(nh.x, nh.y) || occ1.has(k) || occ0.has(k)) {
          dead1 = true;
          if (occ0.has(k)) reason = 'P2 撞上 P1 蛇身!';
          else if (occ1.has(k)) reason = 'P2 自咬出局!';
          else reason = 'P2 撞墙出局!';
        }
      }

      // 2. Check simultaneous head-to-head collision or head swap
      if (stepFlags[0] && stepFlags[1]) {
        const h0 = nextHeads[0];
        const h1 = nextHeads[1];
        const sameCell = h0.x === h1.x && h0.y === h1.y;
        const swapped = (h0.x === s1.segs[0].x && h0.y === s1.segs[0].y &&
                         h1.x === s0.segs[0].x && h1.y === s0.segs[0].y);
        if (sameCell || swapped) {
          if (s0.boost > 0 && s1.boost <= 0) {
            dead1 = true;
            reason = 'P1 辣椒冲刺撞飞对手!';
          } else if (s1.boost > 0 && s0.boost <= 0) {
            dead0 = true;
            reason = 'P2 辣椒冲刺撞飞对手!';
          } else {
            dead0 = true;
            dead1 = true;
            reason = '双蛇正面迎头相撞!';
          }
        }
      }

      if (dead0 || dead1) {
        if (dead0) {
          s0.alive = false;
          const pt = nextHeads[0] || s0.segs[0];
          crashMarks.push({ x: clamp(pt.x, 0, COLS - 1), y: clamp(pt.y, 0, ROWS - 1), color: PAL.p1 });
          addBurst(s0.segs[0].x, s0.segs[0].y, PAL.p1, 22);
          addShockwave(s0.segs[0].x, s0.segs[0].y, PAL.p1, 80);
        }
        if (dead1) {
          s1.alive = false;
          const pt = nextHeads[1] || s1.segs[0];
          crashMarks.push({ x: clamp(pt.x, 0, COLS - 1), y: clamp(pt.y, 0, ROWS - 1), color: PAL.p2 });
          addBurst(s1.segs[0].x, s1.segs[0].y, PAL.p2, 22);
          addShockwave(s1.segs[0].x, s1.segs[0].y, PAL.p2, 80);
        }
        concludeRound(dead0, dead1, reason);
        return;
      }

      // 3. Apply valid moves and check item pickups
      for (let i = 0; i < 2; i++) {
        if (!stepFlags[i]) continue;
        const s = snakes[i];
        s.prevSegs = s.segs.map((seg) => ({ ...seg }));
        if (s.boost > 0) {
          s.trails.push({ x: s.segs[0].x, y: s.segs[0].y, life: 0.24, maxLife: 0.24 });
        }
        s.segs.unshift(nextHeads[i]);
        if (s.grow > 0) {
          s.grow -= 1;
        } else {
          s.segs.pop();
        }
        stats[i].maxLen = Math.max(stats[i].maxLen, s.segs.length);

        // Item check
        const head = s.segs[0];
        for (let k = items.length - 1; k >= 0; k--) {
          const it = items[k];
          if (it.x === head.x && it.y === head.y) {
            items.splice(k, 1);
            if (it.type === 'apple') {
              s.grow += 2;
              stats[i].apples += 1;
              addBurst(head.x, head.y, PAL.yellow, 12);
              addPopup(head.x, head.y, '+2 变长', s.color);
              ctx.audio.playTone(i === 0 ? 523.25 : 440, 0.08, 'triangle', 0.22);
              ctx.setTimeout(() => ctx.audio.playTone(i === 0 ? 659.25 : 587.33, 0.11, 'sine', 0.2), 55);
              spawnItem('apple');
            } else if (it.type === 'chili') {
              s.boost = CHILI_DURATION;
              s.grow += 1;
              stats[i].chilis += 1;
              shake = Math.max(shake, 4.5);
              addBurst(head.x, head.y, PAL.p1, 18);
              addShockwave(head.x, head.y, PAL.yellow, 68);
              addPopup(head.x, head.y, '🌶 极速冲刺!', PAL.p1);
              ctx.audio.playTone(360, 0.12, 'sawtooth', 0.2, 920);
              ctx.setTimeout(() => ctx.audio.playTone(720, 0.16, 'triangle', 0.22, 1240), 75);
              chiliTimer = 5.2;
            }
            updateHud();
            break;
          }
        }
      }
    }

    function updatePlaying(dt) {
      roundElapsed += dt;

      // Progressive shrink zone after 34s to guarantee thrilling endings
      const targetShrink = roundElapsed > 34 ? Math.min(3, Math.floor((roundElapsed - 34) / 7) + 1) : 0;
      if (targetShrink > shrinkLevel) {
        shrinkWarn += dt;
        if (shrinkWarn >= 2.0) {
          shrinkLevel = targetShrink;
          shrinkWarn = 0;
          shake = Math.max(shake, 5);
          ctx.audio.sfx('drum');
          // Clear any items caught outside the new border and respawn apples
          items = items.filter((it) => it.x >= shrinkLevel && it.x < COLS - shrinkLevel && it.y >= shrinkLevel && it.y < ROWS - shrinkLevel);
          while (items.filter((it) => it.type === 'apple').length < 2) spawnItem('apple');

          // Check if either snake head was trapped in newly shrunk ring
          const p1Out = snakes[0].segs[0].x < shrinkLevel || snakes[0].segs[0].x >= COLS - shrinkLevel ||
                        snakes[0].segs[0].y < shrinkLevel || snakes[0].segs[0].y >= ROWS - shrinkLevel;
          const p2Out = snakes[1].segs[0].x < shrinkLevel || snakes[1].segs[0].x >= COLS - shrinkLevel ||
                        snakes[1].segs[0].y < shrinkLevel || snakes[1].segs[0].y >= ROWS - shrinkLevel;
          if (p1Out || p2Out) {
            concludeRound(p1Out, p2Out, '边界收缩压迫出局!');
            return;
          }
        }
      }

      // Chili pepper spawning
      const hasChili = items.some((it) => it.type === 'chili');
      if (!hasChili) {
        chiliTimer -= dt;
        if (chiliTimer <= 0) {
          spawnItem('chili');
          chiliTimer = 6.0;
        }
      }

      // Update snake boost timers, trails, and step accumulators
      const stepFlags = [false, false];
      for (let i = 0; i < 2; i++) {
        const s = snakes[i];
        if (s.boost > 0) s.boost = Math.max(0, s.boost - dt);
        for (let t = s.trails.length - 1; t >= 0; t--) {
          s.trails[t].life -= dt;
          if (s.trails[t].life <= 0) s.trails.splice(t, 1);
        }
        const iv = getStepInterval(s);
        s.acc += dt;
        if (s.acc >= iv) {
          s.acc -= iv;
          stepFlags[i] = true;
        }
      }

      if (stepFlags[0] || stepFlags[1]) {
        stepSnakes(stepFlags);
      }
    }

    function updateFX(dt) {
      if (shake > 0) shake = Math.max(0, shake - dt * 28);
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= Math.pow(0.18, dt);
        p.vy *= Math.pow(0.18, dt);
        p.rot += p.vrot * dt;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }
      for (let i = shockwaves.length - 1; i >= 0; i--) {
        const r = shockwaves[i];
        r.life -= dt;
        r.r = lerp(6, r.maxR, 1 - r.life / r.maxLife);
        if (r.life <= 0) shockwaves.splice(i, 1);
      }
      for (let i = popups.length - 1; i >= 0; i--) {
        const p = popups[i];
        p.y += p.vy * dt;
        p.life -= dt;
        if (p.life <= 0) popups.splice(i, 1);
      }
    }

    // ==================== BAUHAUS GEOMETRIC RENDERER ====================

    function drawBackground() {
      g.fillStyle = PAL.paper;
      g.fillRect(0, 0, W, H);

      // Authentic Bauhaus modernist corner geometric accents
      g.save();
      g.globalAlpha = 0.12;
      g.fillStyle = PAL.yellow;
      g.beginPath();
      g.arc(0, H, Math.min(W, H) * 0.24, -Math.PI * 0.5, 0);
      g.lineTo(0, H);
      g.closePath();
      g.fill();

      g.fillStyle = PAL.p2;
      g.fillRect(W - 38, layout.headerH + 18, 22, H - layout.headerH - 42);

      g.fillStyle = PAL.p1;
      g.fillRect(14, layout.headerH + 22, 12, 95);
      g.restore();
    }

    function drawHeader() {
      const h = layout.headerH;
      // Mondrian / Bauhaus divided top bar
      g.fillStyle = PAL.white;
      g.fillRect(0, 0, W, h);
      g.fillStyle = PAL.ink;
      g.fillRect(0, h - 3, W, 3);

      // Left P1 Color Block (Red)
      const sideW = Math.min(260, W * 0.34);
      g.fillStyle = PAL.p1;
      g.fillRect(0, 0, 14, h - 3);

      g.textAlign = 'left';
      g.fillStyle = PAL.ink;
      g.font = '900 15px system-ui, -apple-system, sans-serif';
      g.fillText('P1 朱红 · WASD', 24, 22);

      // P1 Win Dots (Best of 5 -> 3 circles)
      for (let i = 0; i < WIN_ROUNDS; i++) {
        const cx = 32 + i * 24;
        const cy = h - 18;
        g.beginPath();
        g.arc(cx, cy, 7.5, 0, Math.PI * 2);
        g.fillStyle = i < wins[0] ? PAL.p1 : PAL.paper;
        g.fill();
        g.strokeStyle = PAL.ink;
        g.lineWidth = 2;
        g.stroke();
      }
      if (snakes[0] && snakes[0].boost > 0) {
        const bw = 66 * (snakes[0].boost / CHILI_DURATION);
        g.fillStyle = PAL.yellow;
        g.fillRect(110, h - 24, bw, 11);
        g.strokeStyle = PAL.ink;
        g.lineWidth = 1.5;
        g.strokeRect(110, h - 24, 66, 11);
      } else if (snakes[0]) {
        g.fillStyle = PAL.muted;
        g.font = 'bold 12px system-ui, sans-serif';
        g.fillText(`长度 ${snakes[0].segs.length}`, 108, h - 14);
      }

      // Right P2 Color Block (Prussian Navy)
      g.fillStyle = PAL.p2;
      g.fillRect(W - 14, 0, 14, h - 3);

      g.textAlign = 'right';
      g.fillStyle = PAL.ink;
      g.font = '900 15px system-ui, -apple-system, sans-serif';
      g.fillText('IJKL · P2 普蓝', W - 24, 22);

      for (let i = 0; i < WIN_ROUNDS; i++) {
        const cx = W - 32 - i * 24;
        const cy = h - 18;
        g.beginPath();
        g.arc(cx, cy, 7.5, 0, Math.PI * 2);
        g.fillStyle = i < wins[1] ? PAL.p2 : PAL.paper;
        g.fill();
        g.strokeStyle = PAL.ink;
        g.lineWidth = 2;
        g.stroke();
      }
      if (snakes[1] && snakes[1].boost > 0) {
        const bw = 66 * (snakes[1].boost / CHILI_DURATION);
        g.fillStyle = PAL.yellow;
        g.fillRect(W - 110 - bw, h - 24, bw, 11);
        g.strokeStyle = PAL.ink;
        g.lineWidth = 1.5;
        g.strokeRect(W - 176, h - 24, 66, 11);
      } else if (snakes[1]) {
        g.fillStyle = PAL.muted;
        g.font = 'bold 12px system-ui, sans-serif';
        g.fillText(`长度 ${snakes[1].segs.length}`, W - 108, h - 14);
      }

      // Center Bauhaus Round Emblem
      const midW = Math.min(180, Math.max(120, W - sideW * 2));
      g.fillStyle = PAL.yellow;
      g.fillRect(W * 0.5 - midW * 0.5, 0, midW, h - 3);
      g.fillStyle = PAL.ink;
      g.fillRect(W * 0.5 - midW * 0.5, 0, 3, h - 3);
      g.fillRect(W * 0.5 + midW * 0.5 - 3, 0, 3, h - 3);

      g.textAlign = 'center';
      g.fillStyle = PAL.ink;
      g.font = '900 14px system-ui, sans-serif';
      g.fillText(`第 ${round} 局 · 五局三胜`, W * 0.5, 22);
      g.font = 'bold 12px system-ui, sans-serif';
      g.fillText(ARENAS[arenaIdx].name, W * 0.5, h - 14);
    }

    function drawBoard() {
      const { bx, by, bw, bh, cell } = layout;

      // Crisp Bauhaus hard offset shadow
      g.fillStyle = PAL.ink;
      g.fillRect(bx + 7, by + 7, bw, bh);

      // Grid base
      g.fillStyle = PAL.white;
      g.fillRect(bx, by, bw, bh);

      // Subtle checkerboard cream tiles + shrunk dead-zone styling
      for (let y = 0; y < ROWS; y++) {
        for (let x = 0; x < COLS; x++) {
          const px = bx + x * cell;
          const py = by + y * cell;
          const isShrunk = x < shrinkLevel || x >= COLS - shrinkLevel || y < shrinkLevel || y >= ROWS - shrinkLevel;
          if (isShrunk) {
            g.fillStyle = '#262626';
            g.fillRect(px, py, cell, cell);
            g.strokeStyle = 'rgba(244, 162, 29, 0.35)';
            g.lineWidth = 1;
            g.beginPath();
            g.moveTo(px + 2, py + 2); g.lineTo(px + cell - 2, py + cell - 2);
            g.stroke();
          } else {
            const isWarnRing = shrinkWarn > 0 && (
              x === shrinkLevel || x === COLS - 1 - shrinkLevel ||
              y === shrinkLevel || y === ROWS - 1 - shrinkLevel
            );
            if (isWarnRing && Math.floor(time * 8) % 2 === 0) {
              g.fillStyle = 'rgba(244, 162, 29, 0.35)';
              g.fillRect(px, py, cell, cell);
            } else if ((x + y) % 2 === 1) {
              g.fillStyle = PAL.paper;
              g.fillRect(px, py, cell, cell);
            }
          }
        }
      }

      // Crisp hairline architectural grid
      g.strokeStyle = 'rgba(20, 20, 20, 0.08)';
      g.lineWidth = 1;
      g.beginPath();
      for (let x = 1; x < COLS; x++) {
        g.moveTo(bx + x * cell, by);
        g.lineTo(bx + x * cell, by + bh);
      }
      for (let y = 1; y < ROWS; y++) {
        g.moveTo(bx, by + y * cell);
        g.lineTo(bx + bw, by + y * cell);
      }
      g.stroke();

      // Bauhaus Architectural Obstacles
      for (let i = 0; i < obstacleList.length; i++) {
        const ob = obstacleList[i];
        const px = bx + ob.x * cell;
        const py = by + ob.y * cell;
        g.fillStyle = PAL.ink;
        g.fillRect(px + 1, py + 1, cell - 2, cell - 2);
        // Inner Bauhaus accent motif
        g.fillStyle = i % 2 === 0 ? PAL.yellow : PAL.paper;
        if (i % 3 === 0) {
          g.beginPath();
          g.arc(px + cell * 0.5, py + cell * 0.5, cell * 0.22, 0, Math.PI * 2);
          g.fill();
        } else {
          g.fillRect(px + cell * 0.28, py + cell * 0.28, cell * 0.44, cell * 0.44);
        }
      }

      // Outer bold Bauhaus black frame
      g.strokeStyle = PAL.ink;
      g.lineWidth = 3;
      g.strokeRect(bx, by, bw, bh);

      // Subtle Swiss coordinate ticks along left/bottom edge (if room)
      if (cell >= 18) {
        g.fillStyle = PAL.muted;
        g.font = 'bold 9px monospace';
        g.textAlign = 'center';
        for (let x = 0; x < COLS; x += 2) {
          g.fillText(String.fromCharCode(65 + x), bx + (x + 0.5) * cell, by + bh + 14);
        }
      }
    }

    function drawItems() {
      const { cell } = layout;
      for (const it of items) {
        const p = cellCenter(it.x, it.y);
        const pulse = 1 + Math.sin((time - it.born) * 6.5) * 0.08;
        g.save();
        g.translate(p.x, p.y);
        g.scale(pulse, pulse);

        if (it.type === 'apple') {
          const r = cell * 0.36;
          // Bauhaus geometric apple: bright vermilion circle + yellow highlight + green leaf triangle
          g.fillStyle = PAL.p1;
          g.strokeStyle = PAL.ink;
          g.lineWidth = 2;
          g.beginPath();
          g.arc(0, 1.5, r, 0, Math.PI * 2);
          g.fill();
          g.stroke();

          g.fillStyle = PAL.yellow;
          g.beginPath();
          g.arc(-r * 0.3, -r * 0.15, r * 0.28, 0, Math.PI * 2);
          g.fill();

          // Geometric leaf
          g.fillStyle = PAL.green;
          g.beginPath();
          g.moveTo(0, -r + 1);
          g.lineTo(r * 0.72, -r * 1.15);
          g.lineTo(r * 0.28, -r * 0.45);
          g.closePath();
          g.fill();
          g.stroke();
        } else if (it.type === 'chili') {
          const r = cell * 0.42;
          // Glowing ochre geometric diamond aura
          g.save();
          g.rotate(time * 2.4);
          g.strokeStyle = PAL.yellow;
          g.lineWidth = 2;
          g.strokeRect(-r * 0.78, -r * 0.78, r * 1.56, r * 1.56);
          g.restore();

          // Stylized Bauhaus Chili Pepper (curved fiery crescent + green stem)
          g.fillStyle = '#ea580c';
          g.strokeStyle = PAL.ink;
          g.lineWidth = 2;
          g.beginPath();
          g.moveTo(-r * 0.65, r * 0.45);
          g.quadraticCurveTo(r * 0.1, r * 0.8, r * 0.72, -r * 0.15);
          g.quadraticCurveTo(r * 0.22, -r * 0.6, -r * 0.35, -r * 0.1);
          g.quadraticCurveTo(-r * 0.15, r * 0.22, -r * 0.65, r * 0.45);
          g.closePath();
          g.fill();
          g.stroke();

          // Highlight + green stem
          g.fillStyle = PAL.yellow;
          g.beginPath();
          g.arc(r * 0.18, r * 0.05, r * 0.16, 0, Math.PI * 2);
          g.fill();

          g.strokeStyle = PAL.green;
          g.lineWidth = 2.6;
          g.beginPath();
          g.moveTo(r * 0.52, -r * 0.28);
          g.lineTo(r * 0.8, -r * 0.68);
          g.stroke();
        }
        g.restore();
      }
    }

    function drawSnake(s) {
      const { bx, by, cell } = layout;
      const pad = Math.max(1.5, cell * 0.08);
      const size = cell - pad * 2;
      const iv = getStepInterval(s);
      const t = (state === 'playing' && s.alive) ? clamp(s.acc / iv, 0, 1) : 1;

      // Speed boost trails
      for (const tr of s.trails) {
        g.save();
        g.globalAlpha = (tr.life / tr.maxLife) * 0.35;
        g.fillStyle = PAL.yellow;
        g.fillRect(bx + tr.x * cell + pad, by + tr.y * cell + pad, size, size);
        g.restore();
      }

      // Draw from tail to head so head sits cleanly on top
      for (let i = s.segs.length - 1; i >= 0; i--) {
        const cur = s.segs[i];
        const prev = s.prevSegs[Math.min(i, s.prevSegs.length - 1)] || cur;
        const gx = lerp(prev.x, cur.x, t);
        const gy = lerp(prev.y, cur.y, t);
        const px = bx + gx * cell + pad;
        const py = by + gy * cell + pad;

        if (i === 0) {
          // Head block with bold Bauhaus geometry
          if (s.boost > 0) {
            g.fillStyle = PAL.yellow;
            g.fillRect(px - 3, py - 3, size + 6, size + 6);
          }
          g.fillStyle = s.color;
          g.fillRect(px, py, size, size);
          g.strokeStyle = PAL.ink;
          g.lineWidth = 2;
          g.strokeRect(px, py, size, size);

          // Crisp geometric eyes + direction triangle
          const cx = px + size * 0.5;
          const cy = py + size * 0.5;
          const dx = s.dir.x;
          const dy = s.dir.y;
          const perpX = -dy;
          const perpY = dx;
          const eyeOff = size * 0.22;
          const eyeFwd = size * 0.16;

          for (const sign of [-1, 1]) {
            const ex = cx + dx * eyeFwd + perpX * eyeOff * sign;
            const ey = cy + dy * eyeFwd + perpY * eyeOff * sign;
            g.fillStyle = PAL.white;
            g.beginPath();
            g.arc(ex, ey, Math.max(2.4, size * 0.14), 0, Math.PI * 2);
            g.fill();
            g.fillStyle = PAL.ink;
            g.beginPath();
            g.arc(ex + dx * 1.1, ey + dy * 1.1, Math.max(1.3, size * 0.075), 0, Math.PI * 2);
            g.fill();
          }

          // Directional nose chevron
          g.fillStyle = s.boost > 0 ? PAL.yellow : PAL.white;
          g.beginPath();
          g.moveTo(cx + dx * (size * 0.45), cy + dy * (size * 0.45));
          g.lineTo(cx + dx * (size * 0.22) + perpX * (size * 0.14), cy + dy * (size * 0.22) + perpY * (size * 0.14));
          g.lineTo(cx + dx * (size * 0.22) - perpX * (size * 0.14), cy + dy * (size * 0.22) - perpY * (size * 0.14));
          g.closePath();
          g.fill();
        } else {
          // Modular Bauhaus body tiles
          const isTail = i === s.segs.length - 1;
          const inset = isTail ? size * 0.14 : 0;
          g.fillStyle = s.color;
          g.fillRect(px + inset, py + inset, size - inset * 2, size - inset * 2);
          g.strokeStyle = PAL.ink;
          g.lineWidth = 1.6;
          g.strokeRect(px + inset, py + inset, size - inset * 2, size - inset * 2);

          // Repeating modernist geometric rhythm on body segments
          if (!isTail) {
            if (i % 4 === 0) {
              g.fillStyle = PAL.yellow;
              g.beginPath();
              g.arc(px + size * 0.5, py + size * 0.5, size * 0.22, 0, Math.PI * 2);
              g.fill();
            } else if (i % 4 === 2) {
              g.fillStyle = PAL.paper;
              g.fillRect(px + size * 0.34, py + size * 0.34, size * 0.32, size * 0.32);
            }
          }
        }
      }
    }

    function drawEffects() {
      // Crash X marks
      for (const cm of crashMarks) {
        const p = cellCenter(cm.x, cm.y);
        const r = layout.cell * 0.52;
        g.save();
        g.strokeStyle = PAL.ink;
        g.lineWidth = 6;
        g.beginPath();
        g.moveTo(p.x - r, p.y - r); g.lineTo(p.x + r, p.y + r);
        g.moveTo(p.x + r, p.y - r); g.lineTo(p.x - r, p.y + r);
        g.stroke();
        g.strokeStyle = PAL.yellow;
        g.lineWidth = 3;
        g.stroke();
        g.restore();
      }

      // Geometric shockwave squares
      for (const r of shockwaves) {
        g.save();
        g.globalAlpha = clamp(r.life / r.maxLife, 0, 1);
        g.strokeStyle = r.color;
        g.lineWidth = 3;
        g.strokeRect(r.x - r.r, r.y - r.r, r.r * 2, r.r * 2);
        g.restore();
      }

      // Bauhaus confetti particles
      for (const p of particles) {
        g.save();
        g.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        g.translate(p.x, p.y);
        g.rotate(p.rot);
        g.fillStyle = p.color;
        if (p.shape === 'rect') {
          g.fillRect(-p.size * 0.5, -p.size * 0.5, p.size, p.size);
        } else if (p.shape === 'circle') {
          g.beginPath();
          g.arc(0, 0, p.size * 0.5, 0, Math.PI * 2);
          g.fill();
        } else {
          g.beginPath();
          g.moveTo(0, -p.size * 0.6);
          g.lineTo(p.size * 0.55, p.size * 0.5);
          g.lineTo(-p.size * 0.55, p.size * 0.5);
          g.closePath();
          g.fill();
        }
        g.restore();
      }

      // Floating text popups
      for (const p of popups) {
        g.save();
        g.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        g.textAlign = 'center';
        g.font = '900 14px system-ui, sans-serif';
        g.lineWidth = 3.5;
        g.strokeStyle = PAL.white;
        g.strokeText(p.text, p.x, p.y);
        g.fillStyle = p.color;
        g.fillText(p.text, p.x, p.y);
        g.restore();
      }
    }

    function drawBannersAndCards() {
      const cx = W * 0.5;
      const cy = layout.by + layout.bh * 0.5;

      if (state === 'countdown') {
        const bw = 240, bh = 86;
        g.fillStyle = PAL.ink;
        g.fillRect(cx - bw * 0.5 + 6, cy - bh * 0.5 + 6, bw, bh);
        g.fillStyle = PAL.yellow;
        g.fillRect(cx - bw * 0.5, cy - bh * 0.5, bw, bh);
        g.strokeStyle = PAL.ink;
        g.lineWidth = 3;
        g.strokeRect(cx - bw * 0.5, cy - bh * 0.5, bw, bh);
        g.textAlign = 'center';
        g.fillStyle = PAL.ink;
        g.font = '900 15px system-ui, sans-serif';
        g.fillText(`第 ${round} 局 · ${ARENAS[arenaIdx].name}`, cx, cy - 10);
        g.font = '900 28px system-ui, sans-serif';
        g.fillText(phaseTimer > 0.35 ? '准备!' : '出发!', cx, cy + 26);
        return;
      }

      if (state === 'roundEnd') {
        const bw = 340, bh = 96;
        g.fillStyle = PAL.ink;
        g.fillRect(cx - bw * 0.5 + 7, cy - bh * 0.5 + 7, bw, bh);
        g.fillStyle = PAL.white;
        g.fillRect(cx - bw * 0.5, cy - bh * 0.5, bw, bh);
        g.fillStyle = roundColor;
        g.fillRect(cx - bw * 0.5, cy - bh * 0.5, 14, bh);
        g.strokeStyle = PAL.ink;
        g.lineWidth = 3;
        g.strokeRect(cx - bw * 0.5, cy - bh * 0.5, bw, bh);
        g.textAlign = 'center';
        g.fillStyle = PAL.ink;
        g.font = '900 22px system-ui, sans-serif';
        g.fillText(roundMsg, cx + 6, cy - 4);
        g.fillStyle = PAL.muted;
        g.font = 'bold 14px system-ui, sans-serif';
        g.fillText(roundSub, cx + 6, cy + 24);
        return;
      }

      if (state !== 'title' && state !== 'gameover') return;

      // Bauhaus Poster Modal Overlay
      g.fillStyle = 'rgba(244, 239, 230, 0.78)';
      g.fillRect(0, layout.headerH, W, H - layout.headerH);

      const cw = Math.min(500, W - 36);
      const ch = Math.min(300, H - layout.headerH - 28);
      const x0 = cx - cw * 0.5;
      const y0 = cy - ch * 0.5;

      // Hard architectural drop shadow
      g.fillStyle = PAL.ink;
      g.fillRect(x0 + 8, y0 + 8, cw, ch);
      g.fillStyle = PAL.white;
      g.fillRect(x0, y0, cw, ch);
      g.strokeStyle = PAL.ink;
      g.lineWidth = 3.5;
      g.strokeRect(x0, y0, cw, ch);

      // Decorative Bauhaus top tricolor bar
      g.fillStyle = PAL.p1;
      g.fillRect(x0, y0, cw * 0.34, 12);
      g.fillStyle = PAL.yellow;
      g.fillRect(x0 + cw * 0.34, y0, cw * 0.32, 12);
      g.fillStyle = PAL.p2;
      g.fillRect(x0 + cw * 0.66, y0, cw * 0.34, 12);
      g.fillStyle = PAL.ink;
      g.fillRect(x0, y0 + 12, cw, 2.5);

      g.textAlign = 'center';
      if (state === 'title') {
        g.fillStyle = PAL.ink;
        g.font = '900 28px system-ui, sans-serif';
        g.fillText('双人包豪斯贪吃蛇', cx, y0 + 54);
        g.fillStyle = PAL.muted;
        g.font = 'bold 13px system-ui, sans-serif';
        g.fillText('吃苹果变长 · 吃辣椒极速冲刺 · 用蛇身围杀对手赢下五局三胜！', cx, y0 + 80);

        // Dual player Bauhaus blocks
        const boxW = (cw - 56) * 0.5;
        const boxY = y0 + 100;
        const boxH = 88;

        g.fillStyle = PAL.p1;
        g.fillRect(x0 + 20, boxY, boxW, boxH);
        g.strokeStyle = PAL.ink;
        g.lineWidth = 2.5;
        g.strokeRect(x0 + 20, boxY, boxW, boxH);
        g.fillStyle = PAL.white;
        g.font = '900 16px system-ui, sans-serif';
        g.fillText('P1 朱红蛇', x0 + 20 + boxW * 0.5, boxY + 32);
        g.font = 'bold 14px system-ui, sans-serif';
        g.fillText('W / A / S / D 转向', x0 + 20 + boxW * 0.5, boxY + 60);

        g.fillStyle = PAL.p2;
        g.fillRect(x0 + 36 + boxW, boxY, boxW, boxH);
        g.strokeRect(x0 + 36 + boxW, boxY, boxW, boxH);
        g.fillStyle = PAL.white;
        g.font = '900 16px system-ui, sans-serif';
        g.fillText('P2 普蓝蛇', x0 + 36 + boxW * 1.5, boxY + 32);
        g.font = 'bold 14px system-ui, sans-serif';
        g.fillText('I / J / K / L (方向键)', x0 + 36 + boxW * 1.5, boxY + 60);

        g.fillStyle = PAL.ink;
        g.font = 'bold 12px system-ui, sans-serif';
        g.fillText('提示：辣椒冲刺状态下迎头对撞可直接撞飞对手！', cx, y0 + 216);

        // Start CTA button
        g.fillStyle = PAL.yellow;
        g.fillRect(cx - 122, y0 + ch - 62, 244, 42);
        g.strokeStyle = PAL.ink;
        g.lineWidth = 2.5;
        g.strokeRect(cx - 122, y0 + ch - 62, 244, 42);
        g.fillStyle = PAL.ink;
        g.font = '900 16px system-ui, sans-serif';
        g.fillText('按任意方向 / 空格 / 点击开赛', cx, y0 + ch - 35);
      } else {
        const winCol = winner === 1 ? PAL.p1 : PAL.p2;
        const winName = winner === 1 ? 'P1 朱红蛇称王！' : 'P2 普蓝蛇称王！';

        g.fillStyle = winCol;
        g.font = '900 30px system-ui, sans-serif';
        g.fillText(winName, cx, y0 + 62);

        g.fillStyle = PAL.ink;
        g.font = '900 22px system-ui, sans-serif';
        g.fillText(`最终比分  ${wins[0]}  :  ${wins[1]}`, cx, y0 + 100);

        // Match stats
        const boxW = (cw - 56) * 0.5;
        const boxY = y0 + 120;
        const drawStat = (bx, title, st, col) => {
          g.fillStyle = PAL.paper;
          g.fillRect(bx, boxY, boxW, 82);
          g.fillStyle = col;
          g.fillRect(bx, boxY, 8, 82);
          g.strokeStyle = PAL.ink;
          g.lineWidth = 2;
          g.strokeRect(bx, boxY, boxW, 82);
          g.fillStyle = PAL.ink;
          g.font = '900 14px system-ui, sans-serif';
          g.fillText(title, bx + boxW * 0.5 + 4, boxY + 26);
          g.fillStyle = PAL.muted;
          g.font = 'bold 12px system-ui, sans-serif';
          g.fillText(`苹果 ${st.apples} · 辣椒 ${st.chilis}`, bx + boxW * 0.5 + 4, boxY + 48);
          g.fillText(`最长蛇身 ${st.maxLen} 节`, bx + boxW * 0.5 + 4, boxY + 68);
        };
        drawStat(x0 + 20, 'P1 朱红蛇', stats[0], PAL.p1);
        drawStat(x0 + 36 + boxW, 'P2 普蓝蛇', stats[1], PAL.p2);

        g.fillStyle = PAL.yellow;
        g.fillRect(cx - 122, y0 + ch - 62, 244, 42);
        g.strokeStyle = PAL.ink;
        g.lineWidth = 2.5;
        g.strokeRect(cx - 122, y0 + ch - 62, 244, 42);
        g.fillStyle = PAL.ink;
        g.font = '900 16px system-ui, sans-serif';
        g.fillText('按 F / O / 回车 / 点击再来一局', cx, y0 + ch - 35);
      }
    }

    function render() {
      drawBackground();

      g.save();
      if (shake > 0) {
        g.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
      }
      drawBoard();
      drawItems();
      for (const s of snakes) drawSnake(s);
      drawEffects();
      g.restore();

      drawHeader();
      drawBannersAndCards();
    }

    // ==================== INPUT & LIFECYCLE ====================

    ctx.onKey((e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if (e.repeat) return;

      if (state === 'title') {
        if (['Space', 'Enter', 'KeyF', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
          resetMatch(true);
        }
        return;
      }

      if (state === 'gameover') {
        if (['Space', 'Enter', 'KeyF'].includes(e.code)) {
          resetMatch(true);
        }
        return;
      }

      if (state === 'playing' || state === 'countdown') {
        // P1 WASD
        if (e.code === 'KeyW') queueTurn(0, 'up');
        else if (e.code === 'KeyS') queueTurn(0, 'down');
        else if (e.code === 'KeyA') queueTurn(0, 'left');
        else if (e.code === 'KeyD') queueTurn(0, 'right');
        // P2 IJKL (mapped to Arrows by ctx.onKey) & Arrows
        else if (e.code === 'ArrowUp') queueTurn(1, 'up');
        else if (e.code === 'ArrowDown') queueTurn(1, 'down');
        else if (e.code === 'ArrowLeft') queueTurn(1, 'left');
        else if (e.code === 'ArrowRight') queueTurn(1, 'right');
      }
    }, 'keydown');

    const onPointerDown = () => {
      if (state === 'title' || state === 'gameover') {
        resetMatch(true);
      }
    };
    canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => canvas.removeEventListener('pointerdown', onPointerDown));

    ctx.onResize(() => {
      const s = screen.resize();
      W = s.w;
      H = s.h;
      computeLayout();
    });

    computeLayout();
    resetMatch(false);

    ctx.raf((dt) => {
      time += dt;
      if (state === 'countdown') {
        phaseTimer -= dt;
        if (phaseTimer <= 0) {
          state = 'playing';
          ctx.audio.playTone(660, 0.09, 'triangle', 0.22, 880);
        }
      } else if (state === 'playing') {
        updatePlaying(dt);
      } else if (state === 'roundEnd') {
        phaseTimer -= dt;
        if (phaseTimer <= 0) {
          setupRound();
        }
      }
      updateFX(dt);
      render();
    });

    return {
      destroy() {},
      restart() {
        resetMatch(true);
      },
    };
  },
};
