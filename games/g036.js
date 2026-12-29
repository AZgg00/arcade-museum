// g036: 铜管蒸汽打砖块 (Steampunk Breakout)
// Style: 铜管蒸汽朋克 | Palette: ['#241a15', '#d97706', '#67e8f9']
export default {
  id: 'g036',
  mount(container, ctx) {
    const { clamp, lerp } = ctx.utils;
    const view = ctx.utils.createHiDPICanvas(container);
    const { canvas, ctx: c } = view;
    let W = view.w, H = view.h;

    // 10 handcrafted steampunk levels (12 cols x 8 rows)
    // Legend: . empty, C copper(1hp), B brass(2hp), I boiler-iron(3hp),
    //         E aether-cell(explosive), G gear(bonus), S steel(unbreakable unless laser/pierce)
    const LEVELS = [
      { name: '锅炉启航', grid: [
        '............',
        '..CCCCCCCC..',
        '.CBBBBBBBBC.',
        '.CBECCCCEBC.',
        '..CCGGGGCC..',
        '...CCCCCC...',
        '............',
        '............',
      ]},
      { name: '齿轮工房', grid: [
        '....BBBB....',
        '..BBG..GBB..',
        '.BGC.EE.CGB.',
        '.BC.BIIB.CB.',
        '.BGC.EE.CGB.',
        '..BBG..GBB..',
        '....CCCC....',
        '............',
      ]},
      { name: '蒸汽管道', grid: [
        '.C..B..B..C.',
        '.C..E..E..C.',
        '.B..C..C..B.',
        '.B..G..G..B.',
        '.I..B..B..I.',
        '.C..E..E..C.',
        '.CC.CCCC.CC.',
        '............',
      ]},
      { name: '铆钉堡垒', grid: [
        '.IIIIIIIIII.',
        '.ICCEGGECII.',
        '.ICBBBBBBCI.',
        '.ICB.EE.BCI.',
        '.S..CCCC..S.',
        '..CC....CC..',
        '............',
        '............',
      ]},
      { name: '钟表发条', grid: [
        '.BBBBBBBBBB.',
        '.B........B.',
        '.B.CCCCCC.B.',
        '.B.C.EE.C.B.',
        '.B.C.GG.C.B.',
        '.B.C....C.B.',
        '.B.CCCCCC.B.',
        '............',
      ]},
      { name: '双核反应堆', grid: [
        '.BBB....BBB.',
        'BIEIB..BIEIB',
        'BEGEB..BEGEB',
        'BIEIB..BIEIB',
        '.BBB.GG.BBB.',
        '..CCCCCCCC..',
        '............',
        '............',
      ]},
      { name: '飞艇龙骨', grid: [
        'I..........I',
        'IB........BI',
        '.IBC.GG.CBI.',
        '..IBCEECBI..',
        '...IBBBBI...',
        '....SCCS....',
        '.....CC.....',
        '............',
      ]},
      { name: '熔炉矩阵', grid: [
        '.C.I.E.E.I.C',
        '.I.C.B.B.C.I',
        '.E.B.G.G.B.E',
        '.B.E.I.I.E.B',
        '.C.B.C.C.B.C',
        '..S..CC..S..',
        '............',
        '............',
      ]},
      { name: '压力迷宫', grid: [
        '.GGGGGGGGGG.',
        '.S..E..E..S.',
        '.CBBBBBBBBC.',
        '.C..S..S..C.',
        '.IE.CCCC.EI.',
        '.C..B..B..C.',
        '..CC....CC..',
        '............',
      ]},
      { name: '大时钟核心', grid: [
        '...IIIIII...',
        '..IBBGGGBI..',
        '.IBCE..ECBI.',
        '.IGB.II.BGI.',
        '.IBCE..ECBI.',
        '..IBBBBBBI..',
        '...SCCCCS...',
        '....EEEE....',
      ]},
    ];

    const POWERUPS = [
      { id: 'multi', label: '分', name: '多球分裂', color: '#67e8f9' },
      { id: 'wide', label: '宽', name: '扩宽活塞', color: '#f59e0b' },
      { id: 'magnet', label: '磁', name: '电磁吸附', color: '#c084fc' },
      { id: 'laser', label: '炮', name: '以太激光', color: '#fb7185' },
      { id: 'pierce', label: '穿', name: '炽热穿甲', color: '#fb923c' },
      { id: 'life', label: '+', name: '备用气囊', color: '#4ade80' },
    ];

    // Playfield rect computed on resize
    let pf = { x: 0, y: 0, w: 600, h: 480 };
    const computeLayout = () => {
      const padX = Math.max(18, W * 0.04);
      const padY = Math.max(18, H * 0.04);
      const availW = W - padX * 2;
      const availH = H - padY * 2;
      const aspect = 1.22;
      let pw = availW, ph = availW / aspect;
      if (ph > availH) { ph = availH; pw = ph * aspect; }
      pf = { x: (W - pw) / 2, y: (H - ph) / 2, w: pw, h: ph };
    };

    // Game state
    let state = 'playing'; // playing | levelclear | gameover | won
    let levelIdx = 0;
    let score = 0;
    let lives = 3;
    let combo = 0;
    let shake = 0;
    let bannerTimer = 0;
    let bannerText = '';
    let bannerSub = '';
    let keys = { left: false, right: false };
    let pointerX = null;

    let paddle = { x: 0.5, w: 0.17, baseW: 0.17, y: 0.92, h: 0.028 };
    let timers = { wide: 0, magnet: 0, laser: 0, pierce: 0, laserCd: 0 };
    let bricks = [];
    let balls = [];
    let drops = [];
    let lasers = [];
    let particles = [];
    let floaters = [];
    let gears = [];

    const initGears = () => {
      gears = [
        { rx: 0.12, ry: 0.22, r: 54, teeth: 12, spd: 0.32 },
        { rx: 0.22, ry: 0.35, r: 34, teeth: 8, spd: -0.51 },
        { rx: 0.86, ry: 0.28, r: 62, teeth: 14, spd: -0.25 },
        { rx: 0.78, ry: 0.74, r: 46, teeth: 10, spd: 0.38 },
        { rx: 0.16, ry: 0.78, r: 40, teeth: 9, spd: -0.42 },
      ];
    };

    const spawnParticles = (x, y, color, count = 10, speed = 150, steam = false) => {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const v = (0.3 + Math.random() * 0.85) * speed;
        particles.push({
          x, y,
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v - (steam ? 35 : 0),
          r: steam ? 3 + Math.random() * 6 : 2 + Math.random() * 3,
          life: 0.35 + Math.random() * 0.4,
          maxLife: 0.75,
          color,
          steam,
        });
      }
    };

    const addFloater = (x, y, text, color = '#fef3c7') => {
      floaters.push({ x, y, text, color, life: 0.9, maxLife: 0.9 });
    };

    const resetBallOnPaddle = () => {
      balls = [{
        x: pf.x + paddle.x * pf.w,
        y: pf.y + paddle.y * pf.h - 14,
        vx: 0, vy: 0,
        r: Math.max(6, pf.w * 0.0115),
        stuck: true,
        offset: 0,
        trail: [],
      }];
    };

    const loadLevel = (idx) => {
      levelIdx = idx;
      const lvl = LEVELS[idx];
      bricks = [];
      drops = [];
      lasers = [];
      combo = 0;
      const cols = 12, rows = 8;
      const marginX = pf.w * 0.04;
      const topY = pf.y + pf.h * 0.095;
      const gap = Math.max(3, pf.w * 0.006);
      const bw = (pf.w - marginX * 2 - gap * (cols - 1)) / cols;
      const bh = Math.max(15, pf.h * 0.046);

      for (let r = 0; r < rows; r++) {
        const rowStr = lvl.grid[r] || '............';
        for (let col = 0; col < cols; col++) {
          const ch = rowStr[col];
          if (!ch || ch === '.') continue;
          let hp = 1, maxHp = 1, kind = ch, pts = 50;
          if (ch === 'B') { hp = maxHp = 2; pts = 90; }
          else if (ch === 'I') { hp = maxHp = 3; pts = 140; }
          else if (ch === 'E') { hp = maxHp = 1; pts = 120; }
          else if (ch === 'G') { hp = maxHp = 1; pts = 160; }
          else if (ch === 'S') { hp = maxHp = 99; pts = 200; }
          bricks.push({
            col, row: r,
            rx: (marginX + col * (bw + gap)) / pf.w,
            ry: (topY - pf.y + r * (bh + gap)) / pf.h,
            rw: bw / pf.w,
            rh: bh / pf.h,
            kind, hp, maxHp, pts, flash: 0,
          });
        }
      }
      resetBallOnPaddle();
      bannerText = `第 ${idx + 1} 关 · ${lvl.name}`;
      bannerSub = '按空格或点击发射蒸汽球';
      bannerTimer = 2.0;
      updateHud();
    };

    const updateHud = () => {
      const buffs = [];
      if (timers.wide > 0) buffs.push(`宽板 ${Math.ceil(timers.wide)}s`);
      if (timers.magnet > 0) buffs.push(`磁吸 ${Math.ceil(timers.magnet)}s`);
      if (timers.laser > 0) buffs.push(`激光 ${Math.ceil(timers.laser)}s`);
      if (timers.pierce > 0) buffs.push(`穿甲 ${Math.ceil(timers.pierce)}s`);
      const hearts = '♥'.repeat(Math.max(0, lives));
      const lvlName = LEVELS[levelIdx]?.name || '';
      ctx.setHudInfo(`第 ${levelIdx + 1}/${LEVELS.length} 关「${lvlName}」 | 生命 ${hearts} | ${buffs.length ? buffs.join(' · ') : '空格发射/开火'}`);
    };

    const launchStuckBalls = () => {
      let launched = false;
      const baseSpeed = Math.hypot(pf.w, pf.h) * (0.56 + levelIdx * 0.022);
      for (const b of balls) {
        if (b.stuck) {
          const ang = -Math.PI / 2 + clamp(b.offset / (paddle.w * pf.w * 0.5), -0.85, 0.85) * 0.65 + (Math.random() - 0.5) * 0.08;
          b.vx = Math.cos(ang) * baseSpeed;
          b.vy = Math.sin(ang) * baseSpeed;
          b.stuck = false;
          launched = true;
          spawnParticles(b.x, b.y + 4, '#67e8f9', 8, 90, true);
        }
      }
      if (launched) ctx.audio.sfx('jump', 'retro');
      return launched;
    };

    const fireLasers = () => {
      if (timers.laser <= 0 || timers.laserCd > 0) return;
      const px = pf.x + paddle.x * pf.w;
      const pw = paddle.w * pf.w;
      const py = pf.y + paddle.y * pf.h - 6;
      const spd = pf.h * 1.35;
      lasers.push({ x: px - pw * 0.42, y: py, vy: -spd });
      lasers.push({ x: px + pw * 0.42, y: py, vy: -spd });
      timers.laserCd = 0.24;
      ctx.audio.sfx('laser');
      spawnParticles(px - pw * 0.42, py, '#67e8f9', 4, 70, true);
      spawnParticles(px + pw * 0.42, py, '#67e8f9', 4, 70, true);
    };

    const brickRect = (br) => ({
      x: pf.x + br.rx * pf.w,
      y: pf.y + br.ry * pf.h,
      w: br.rw * pf.w,
      h: br.rh * pf.h,
    });

    const destroyBrick = (br, byExplosion = false) => {
      const idx = bricks.indexOf(br);
      if (idx === -1) return;
      bricks.splice(idx, 1);
      const r = brickRect(br);
      const cx = r.x + r.w / 2, cy = r.y + r.h / 2;

      combo++;
      const mult = Math.min(5, 1 + Math.floor(combo / 4) * 0.5);
      const gain = Math.round(br.pts * mult);
      score += gain;
      ctx.reportScore(score);

      const pColor = br.kind === 'E' ? '#67e8f9' : br.kind === 'G' ? '#fbbf24' : '#d97706';
      spawnParticles(cx, cy, pColor, br.kind === 'E' ? 20 : 11, br.kind === 'E' ? 240 : 150, false);
      spawnParticles(cx, cy, 'rgba(203,213,225,0.65)', 5, 65, true);
      addFloater(cx, cy, `+${gain}`, br.kind === 'G' ? '#fde68a' : '#67e8f9');

      // Chain explosion for Aether Cells
      if (br.kind === 'E' && !byExplosion) {
        shake = Math.min(12, shake + 7);
        ctx.audio.sfx('explosion');
        const blastR = Math.max(r.w, r.h) * 2.15;
        const nearby = [...bricks].filter((o) => {
          const or = brickRect(o);
          return Math.hypot(or.x + or.w / 2 - cx, or.y + or.h / 2 - cy) <= blastR;
        });
        for (const o of nearby) {
          if (o.kind === 'S') { o.hp -= 40; if (o.hp <= 0) destroyBrick(o, true); else o.flash = 0.2; }
          else destroyBrick(o, true);
        }
      } else {
        ctx.audio.playTone(320 + Math.min(14, combo) * 42, 0.08, 'triangle', 0.22, 480 + combo * 28);
      }

      // Drop powerup
      const dropChance = br.kind === 'G' ? 0.85 : 0.2;
      if (Math.random() < dropChance) {
        const pool = lives >= 5 ? POWERUPS.slice(0, 5) : POWERUPS;
        const p = pool[Math.floor(Math.random() * pool.length)];
        drops.push({ x: cx, y: cy, vy: pf.h * 0.28, r: Math.max(12, pf.w * 0.019), def: p });
      }
    };

    const damageBrick = (br, dmg = 1, canBreakSteel = false) => {
      if (br.kind === 'S' && !canBreakSteel) {
        br.flash = 0.16;
        ctx.audio.sfx('rim');
        const r = brickRect(br);
        spawnParticles(r.x + r.w / 2, r.y + r.h / 2, '#94a3b8', 5, 90, false);
        return;
      }
      br.hp -= dmg;
      br.flash = 0.16;
      if (br.hp <= 0) {
        destroyBrick(br);
      } else {
        ctx.audio.sfx('hit');
        const r = brickRect(br);
        spawnParticles(r.x + r.w / 2, r.y + r.h / 2, '#fbbf24', 6, 110, false);
      }
    };

    const applyPowerup = (def, x, y) => {
      ctx.audio.sfx('coin');
      addFloater(x, y - 10, def.name, def.color);
      score += 100;
      ctx.reportScore(score);
      if (def.id === 'wide') {
        timers.wide = 14;
      } else if (def.id === 'magnet') {
        timers.magnet = 15;
      } else if (def.id === 'laser') {
        timers.laser = 12;
      } else if (def.id === 'pierce') {
        timers.pierce = 9;
      } else if (def.id === 'life') {
        lives = Math.min(5, lives + 1);
      } else if (def.id === 'multi') {
        const active = balls.filter((b) => !b.stuck);
        const src = active[0] || balls[0];
        if (src) {
          if (src.stuck) launchStuckBalls();
          const spd = Math.hypot(src.vx, src.vy) || Math.hypot(pf.w, pf.h) * 0.58;
          const baseAng = Math.atan2(src.vy || -1, src.vx || 0.2);
          for (const dAng of [-0.32, 0.32]) {
            if (balls.length >= 6) break;
            balls.push({
              x: src.x, y: src.y,
              vx: Math.cos(baseAng + dAng) * spd,
              vy: Math.sin(baseAng + dAng) * spd,
              r: src.r, stuck: false, offset: 0, trail: [],
            });
          }
        }
      }
      updateHud();
    };

    const checkLevelComplete = () => {
      const remaining = bricks.some((b) => b.kind !== 'S');
      if (!remaining && state === 'playing') {
        score += 500 + levelIdx * 150;
        ctx.reportScore(score);
        if (levelIdx + 1 >= LEVELS.length) {
          state = 'won';
          ctx.reportState('won');
          ctx.audio.sfx('win');
        } else {
          state = 'levelclear';
          bannerText = `关卡完成！+${500 + levelIdx * 150}`;
          bannerSub = `准备进入第 ${levelIdx + 2} 关...`;
          bannerTimer = 1.65;
          ctx.audio.sfx('win');
        }
      }
    };

    // Input handlers
    ctx.onKey((e) => {
      if (['ArrowLeft', 'ArrowRight', 'Space', ' '].includes(e.key) || e.code === 'Space') {
        e.preventDefault();
      }
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = true;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = true;
      if (e.code === 'Space') {
        if (state === 'gameover' || state === 'won') { restart(); return; }
        if (!launchStuckBalls()) fireLasers();
      }
    }, 'keydown');

    ctx.onKey((e) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = false;
    }, 'keyup');

    const onPointerMove = (e) => {
      const rect = canvas.getBoundingClientRect();
      pointerX = e.clientX - rect.left;
    };
    const onPointerDown = (e) => {
      const rect = canvas.getBoundingClientRect();
      pointerX = e.clientX - rect.left;
      if (state === 'gameover' || state === 'won') { restart(); return; }
      if (!launchStuckBalls()) fireLasers();
    };
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => {
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerdown', onPointerDown);
    });

    ctx.onResize(() => {
      const prevPf = { ...pf };
      const sz = view.resize();
      W = sz.w; H = sz.h;
      computeLayout();
      for (const b of balls) {
        b.x = pf.x + ((b.x - prevPf.x) / Math.max(1, prevPf.w)) * pf.w;
        b.y = pf.y + ((b.y - prevPf.y) / Math.max(1, prevPf.h)) * pf.h;
        b.r = Math.max(6, pf.w * 0.0115);
      }
    });

    const restart = () => {
      score = 0;
      lives = 3;
      state = 'playing';
      timers = { wide: 0, magnet: 0, laser: 0, pierce: 0, laserCd: 0 };
      paddle.x = 0.5;
      paddle.w = paddle.baseW;
      particles = [];
      floaters = [];
      ctx.reportScore(0);
      ctx.reportState('playing');
      loadLevel(0);
    };

    const update = (dt) => {
      if (shake > 0) shake = Math.max(0, shake - dt * 28);
      if (bannerTimer > 0) {
        bannerTimer -= dt;
        if (bannerTimer <= 0 && state === 'levelclear') {
          state = 'playing';
          loadLevel(levelIdx + 1);
        }
      }

      // Particles & floaters always animate
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (!p.steam) p.vy += 260 * dt;
        else p.r += dt * 7;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }
      for (let i = floaters.length - 1; i >= 0; i--) {
        const f = floaters[i];
        f.y -= 38 * dt;
        f.life -= dt;
        if (f.life <= 0) floaters.splice(i, 1);
      }

      if (state !== 'playing') return;

      // Update timers
      const hadBuffs = timers.wide > 0 || timers.magnet > 0 || timers.laser > 0 || timers.pierce > 0;
      timers.wide = Math.max(0, timers.wide - dt);
      timers.magnet = Math.max(0, timers.magnet - dt);
      timers.laser = Math.max(0, timers.laser - dt);
      timers.pierce = Math.max(0, timers.pierce - dt);
      timers.laserCd = Math.max(0, timers.laserCd - dt);
      const targetW = timers.wide > 0 ? 0.255 : paddle.baseW;
      paddle.w = lerp(paddle.w, targetW, Math.min(1, dt * 10));
      if (hadBuffs) updateHud();

      // Move paddle
      const keyDir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
      if (keyDir !== 0) {
        paddle.x += keyDir * 0.92 * dt;
        pointerX = null;
      } else if (pointerX !== null) {
        const target = (pointerX - pf.x) / pf.w;
        paddle.x = lerp(paddle.x, target, Math.min(1, dt * 24));
      }
      paddle.x = clamp(paddle.x, paddle.w / 2 + 0.015, 1 - paddle.w / 2 - 0.015);

      const px = pf.x + paddle.x * pf.w;
      const pw = paddle.w * pf.w;
      const py = pf.y + paddle.y * pf.h;
      const ph = paddle.h * pf.h;

      // Update lasers
      for (let i = lasers.length - 1; i >= 0; i--) {
        const l = lasers[i];
        l.y += l.vy * dt;
        if (l.y < pf.y) { lasers.splice(i, 1); continue; }
        let hit = false;
        for (const br of bricks) {
          const r = brickRect(br);
          if (l.x >= r.x && l.x <= r.x + r.w && l.y <= r.y + r.h && l.y + 14 >= r.y) {
            damageBrick(br, br.kind === 'S' ? 25 : 1, true);
            hit = true;
            break;
          }
        }
        if (hit) lasers.splice(i, 1);
      }

      // Update drops
      for (let i = drops.length - 1; i >= 0; i--) {
        const d = drops[i];
        d.y += d.vy * dt;
        if (d.y + d.r >= py - ph / 2 && d.y - d.r <= py + ph / 2 && d.x >= px - pw / 2 - d.r && d.x <= px + pw / 2 + d.r) {
          applyPowerup(d.def, d.x, d.y);
          drops.splice(i, 1);
        } else if (d.y - d.r > pf.y + pf.h) {
          drops.splice(i, 1);
        }
      }

      // Update brick flash
      for (const br of bricks) if (br.flash > 0) br.flash = Math.max(0, br.flash - dt);

      // Sub-step balls for crisp collision
      const steps = 3;
      const sdt = dt / steps;
      for (let bi = balls.length - 1; bi >= 0; bi--) {
        const b = balls[bi];
        if (b.stuck) {
          b.x = px + clamp(b.offset, -pw * 0.42, pw * 0.42);
          b.y = py - ph / 2 - b.r - 1;
          continue;
        }
        b.trail.push({ x: b.x, y: b.y });
        if (b.trail.length > 10) b.trail.shift();

        for (let s = 0; s < steps; s++) {
          b.x += b.vx * sdt;
          b.y += b.vy * sdt;

          // Wall bounce
          if (b.x - b.r < pf.x) {
            b.x = pf.x + b.r; b.vx = Math.abs(b.vx);
            ctx.audio.playTone(240, 0.04, 'triangle', 0.14);
          } else if (b.x + b.r > pf.x + pf.w) {
            b.x = pf.x + pf.w - b.r; b.vx = -Math.abs(b.vx);
            ctx.audio.playTone(240, 0.04, 'triangle', 0.14);
          }
          if (b.y - b.r < pf.y) {
            b.y = pf.y + b.r; b.vy = Math.abs(b.vy);
            ctx.audio.playTone(280, 0.04, 'triangle', 0.14);
          }

          // Paddle bounce
          if (b.vy > 0 && b.y + b.r >= py - ph / 2 && b.y - b.r <= py + ph / 2 &&
              b.x + b.r >= px - pw / 2 && b.x - b.r <= px + pw / 2) {
            combo = 0;
            const rel = clamp((b.x - px) / (pw / 2), -1, 1);
            if (timers.magnet > 0) {
              b.stuck = true;
              b.offset = b.x - px;
              b.vx = 0; b.vy = 0;
              ctx.audio.sfx('click', 'wood');
              break;
            }
            const spd = Math.min(Math.hypot(pf.w, pf.h) * 0.88, Math.hypot(b.vx, b.vy) * 1.015);
            const ang = -Math.PI / 2 + rel * 1.08;
            b.vx = Math.cos(ang) * spd;
            b.vy = Math.sin(ang) * spd;
            b.y = py - ph / 2 - b.r - 0.5;
            ctx.audio.sfx('click', 'wood');
            spawnParticles(b.x, py - ph / 2, '#67e8f9', 6, 85, true);
          }

          // Brick collision
          for (let j = bricks.length - 1; j >= 0; j--) {
            const br = bricks[j];
            const r = brickRect(br);
            const nearX = clamp(b.x, r.x, r.x + r.w);
            const nearY = clamp(b.y, r.y, r.y + r.h);
            const dx = b.x - nearX, dy = b.y - nearY;
            if (dx * dx + dy * dy <= b.r * b.r) {
              const pierceActive = timers.pierce > 0 && br.kind !== 'S';
              if (!pierceActive) {
                const overlapL = (b.x + b.r) - r.x;
                const overlapR = (r.x + r.w) - (b.x - b.r);
                const overlapT = (b.y + b.r) - r.y;
                const overlapB = (r.y + r.h) - (b.y - b.r);
                const minX = Math.min(overlapL, overlapR);
                const minY = Math.min(overlapT, overlapB);
                if (minX < minY) b.vx = -b.vx;
                else b.vy = -b.vy;
                // Keep vertical velocity healthy to avoid horizontal loops
                const spd = Math.hypot(b.vx, b.vy);
                if (Math.abs(b.vy) < spd * 0.22) {
                  b.vy = (b.vy >= 0 ? 1 : -1) * spd * 0.25;
                  b.vx = (b.vx >= 0 ? 1 : -1) * Math.sqrt(Math.max(1, spd * spd - b.vy * b.vy));
                }
              }
              damageBrick(br, timers.pierce > 0 ? 2 : 1, timers.pierce > 0);
              break;
            }
          }
        }

        // Ball lost
        if (b.y - b.r > pf.y + pf.h + 10) {
          balls.splice(bi, 1);
        }
      }

      if (balls.length === 0) {
        lives--;
        combo = 0;
        shake = 8;
        ctx.audio.sfx('lose');
        if (lives <= 0) {
          state = 'gameover';
          ctx.reportState('gameover');
        } else {
          timers.magnet = 0;
          resetBallOnPaddle();
        }
        updateHud();
      }

      checkLevelComplete();
    };

    const drawGear = (x, y, r, teeth, rot, color) => {
      c.save();
      c.translate(x, y);
      c.rotate(rot);
      c.fillStyle = color;
      c.beginPath();
      for (let i = 0; i < teeth * 2; i++) {
        const a = (i / (teeth * 2)) * Math.PI * 2;
        const rad = i % 2 === 0 ? r : r * 0.82;
        const px = Math.cos(a) * rad, py = Math.sin(a) * rad;
        if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
      }
      c.closePath();
      c.fill();
      c.fillStyle = '#241a15';
      c.beginPath();
      c.arc(0, 0, r * 0.34, 0, Math.PI * 2);
      c.fill();
      c.restore();
    };

    const draw = (t) => {
      c.save();
      // Deep soot-iron backdrop
      const bg = c.createRadialGradient(W * 0.5, H * 0.45, 30, W * 0.5, H * 0.5, Math.max(W, H) * 0.8);
      bg.addColorStop(0, '#33241c');
      bg.addColorStop(1, '#18110e');
      c.fillStyle = bg;
      c.fillRect(0, 0, W, H);

      if (shake > 0.2) {
        c.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
      }

      // Playfield interior
      c.save();
      c.beginPath();
      c.rect(pf.x, pf.y, pf.w, pf.h);
      c.clip();

      c.fillStyle = '#241a15';
      c.fillRect(pf.x, pf.y, pf.w, pf.h);

      // Subtle riveted iron plates grid
      c.strokeStyle = 'rgba(217, 119, 6, 0.08)';
      c.lineWidth = 1;
      for (let gx = pf.x; gx < pf.x + pf.w; gx += 48) {
        c.beginPath(); c.moveTo(gx, pf.y); c.lineTo(gx, pf.y + pf.h); c.stroke();
      }
      for (let gy = pf.y; gy < pf.y + pf.h; gy += 48) {
        c.beginPath(); c.moveTo(pf.x, gy); c.lineTo(pf.x + pf.w, gy); c.stroke();
      }

      // Turning background brass gears
      for (const g of gears) {
        drawGear(pf.x + g.rx * pf.w, pf.y + g.ry * pf.h, g.r, g.teeth, t * g.spd, 'rgba(217, 119, 6, 0.09)');
      }

      // Draw bricks
      for (const br of bricks) {
        const r = brickRect(br);
        const grad = c.createLinearGradient(r.x, r.y, r.x, r.y + r.h);
        if (br.kind === 'C') { grad.addColorStop(0, '#ea8c2e'); grad.addColorStop(1, '#9a4711'); }
        else if (br.kind === 'B') { grad.addColorStop(0, '#f59e0b'); grad.addColorStop(1, '#b45309'); }
        else if (br.kind === 'I') { grad.addColorStop(0, '#78716c'); grad.addColorStop(1, '#3f3a36'); }
        else if (br.kind === 'E') { grad.addColorStop(0, '#67e8f9'); grad.addColorStop(1, '#0e7490'); }
        else if (br.kind === 'G') { grad.addColorStop(0, '#fde047'); grad.addColorStop(1, '#ca8a04'); }
        else { grad.addColorStop(0, '#57534e'); grad.addColorStop(1, '#292524'); }

        c.fillStyle = br.flash > 0 ? '#fef3c7' : grad;
        c.beginPath();
        c.roundRect(r.x, r.y, r.w, r.h, 3);
        c.fill();

        // Bevel & rivets
        c.strokeStyle = br.kind === 'E' ? '#cffafe' : 'rgba(255,235,200,0.35)';
        c.lineWidth = 1;
        c.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
        c.fillStyle = 'rgba(36,26,21,0.55)';
        c.fillRect(r.x + 3, r.y + 3, 2, 2);
        c.fillRect(r.x + r.w - 5, r.y + 3, 2, 2);
        c.fillRect(r.x + 3, r.y + r.h - 5, 2, 2);
        c.fillRect(r.x + r.w - 5, r.y + r.h - 5, 2, 2);

        // Crack lines if damaged
        if (br.hp < br.maxHp && br.kind !== 'S') {
          c.strokeStyle = '#1c120d';
          c.lineWidth = 1.4;
          c.beginPath();
          c.moveTo(r.x + r.w * 0.3, r.y + 2);
          c.lineTo(r.x + r.w * 0.52, r.y + r.h * 0.55);
          c.lineTo(r.x + r.w * 0.72, r.y + r.h - 2);
          c.stroke();
        }
        if (br.kind === 'E') {
          c.fillStyle = '#ecfeff';
          c.beginPath();
          c.arc(r.x + r.w / 2, r.y + r.h / 2, Math.min(r.w, r.h) * 0.22 + Math.sin(t * 7) * 1.2, 0, Math.PI * 2);
          c.fill();
        } else if (br.kind === 'G') {
          drawGear(r.x + r.w / 2, r.y + r.h / 2, Math.min(r.w, r.h) * 0.34, 6, t * 2.2, '#451a03');
        }
      }

      // Draw lasers
      c.shadowColor = '#67e8f9';
      c.shadowBlur = 10;
      c.fillStyle = '#67e8f9';
      for (const l of lasers) {
        c.fillRect(l.x - 2, l.y, 4, 16);
      }
      c.shadowBlur = 0;

      // Draw falling brass power-up capsules
      for (const d of drops) {
        c.save();
        c.translate(d.x, d.y);
        c.fillStyle = '#2b1d16';
        c.strokeStyle = d.def.color;
        c.lineWidth = 2.2;
        c.beginPath();
        c.arc(0, 0, d.r, 0, Math.PI * 2);
        c.fill();
        c.stroke();
        c.fillStyle = d.def.color;
        c.font = `bold ${Math.round(d.r * 1.1)}px "PingFang SC", sans-serif`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(d.def.label, 0, 1);
        c.restore();
      }

      // Draw Steampunk Brass Piston Paddle
      const px = pf.x + paddle.x * pf.w;
      const pw = paddle.w * pf.w;
      const py = pf.y + paddle.y * pf.h;
      const ph = paddle.h * pf.h;

      const pGrad = c.createLinearGradient(px - pw / 2, py - ph / 2, px - pw / 2, py + ph / 2);
      pGrad.addColorStop(0, '#fbbf24');
      pGrad.addColorStop(0.5, '#d97706');
      pGrad.addColorStop(1, '#78350f');
      c.fillStyle = pGrad;
      c.beginPath();
      c.roundRect(px - pw / 2, py - ph / 2, pw, ph, ph * 0.45);
      c.fill();
      c.strokeStyle = '#fef3c7';
      c.lineWidth = 1.2;
      c.stroke();

      // Center cyan aether pressure core
      c.fillStyle = timers.pierce > 0 ? '#fb923c' : '#67e8f9';
      c.beginPath();
      c.roundRect(px - pw * 0.22, py - ph * 0.24, pw * 0.44, ph * 0.48, 3);
      c.fill();

      // Magnet coil arcs
      if (timers.magnet > 0) {
        c.strokeStyle = `rgba(192, 132, 252, ${0.5 + 0.4 * Math.sin(t * 12)})`;
        c.lineWidth = 2;
        c.beginPath();
        c.arc(px, py - ph * 0.4, pw * 0.32, Math.PI * 1.12, Math.PI * 1.88);
        c.stroke();
      }
      // Twin laser turrets
      if (timers.laser > 0) {
        c.fillStyle = '#fb7185';
        c.fillRect(px - pw * 0.44, py - ph * 0.95, 5, ph * 0.65);
        c.fillRect(px + pw * 0.44 - 5, py - ph * 0.95, 5, ph * 0.65);
      }

      // Draw Balls & Steam Trails
      for (const b of balls) {
        for (let i = 0; i < b.trail.length; i++) {
          const tp = b.trail[i];
          const a = (i + 1) / b.trail.length;
          c.fillStyle = timers.pierce > 0
            ? `rgba(251, 146, 60, ${a * 0.35})`
            : `rgba(103, 232, 249, ${a * 0.32})`;
          c.beginPath();
          c.arc(tp.x, tp.y, b.r * (0.4 + a * 0.5), 0, Math.PI * 2);
          c.fill();
        }
        const bgBall = c.createRadialGradient(b.x - b.r * 0.3, b.y - b.r * 0.3, 1, b.x, b.y, b.r);
        if (timers.pierce > 0) {
          bgBall.addColorStop(0, '#fef08a');
          bgBall.addColorStop(0.5, '#f97316');
          bgBall.addColorStop(1, '#9a3412');
        } else {
          bgBall.addColorStop(0, '#ecfeff');
          bgBall.addColorStop(0.45, '#67e8f9');
          bgBall.addColorStop(1, '#0e7490');
        }
        c.fillStyle = bgBall;
        c.beginPath();
        c.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = '#fbbf24';
        c.lineWidth = 1.4;
        c.stroke();
      }

      // Particles & floaters
      for (const p of particles) {
        c.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        c.fillStyle = p.color;
        c.beginPath();
        c.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        c.fill();
      }
      c.globalAlpha = 1;
      for (const f of floaters) {
        c.globalAlpha = clamp(f.life / f.maxLife, 0, 1);
        c.fillStyle = f.color;
        c.font = 'bold 14px "PingFang SC", sans-serif';
        c.textAlign = 'center';
        c.fillText(f.text, f.x, f.y);
      }
      c.globalAlpha = 1;

      // Top pressure gauge strip inside playfield
      c.fillStyle = 'rgba(20, 14, 11, 0.72)';
      c.fillRect(pf.x, pf.y, pf.w, 28);
      c.fillStyle = '#fbbf24';
      c.font = 'bold 13px "PingFang SC", sans-serif';
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(`第 ${levelIdx + 1}/${LEVELS.length} 关 · ${LEVELS[levelIdx].name}`, pf.x + 12, pf.y + 14);
      c.textAlign = 'center';
      c.fillStyle = '#67e8f9';
      c.fillText(`得分 ${score}${combo >= 3 ? ` · 连击×${combo}` : ''}`, pf.x + pf.w / 2, pf.y + 14);
      c.textAlign = 'right';
      c.fillStyle = '#fb7185';
      c.fillText('♥ '.repeat(Math.max(0, lives)).trim(), pf.x + pf.w - 12, pf.y + 14);

      // Banner
      if (bannerTimer > 0 && state !== 'gameover' && state !== 'won') {
        c.fillStyle = 'rgba(24, 17, 14, 0.82)';
        c.beginPath();
        c.roundRect(pf.x + pf.w * 0.18, pf.y + pf.h * 0.44, pf.w * 0.64, 72, 8);
        c.fill();
        c.strokeStyle = '#d97706';
        c.lineWidth = 2;
        c.stroke();
        c.fillStyle = '#fef3c7';
        c.font = 'bold 22px "PingFang SC", sans-serif';
        c.textAlign = 'center';
        c.fillText(bannerText, pf.x + pf.w / 2, pf.y + pf.h * 0.44 + 27);
        c.fillStyle = '#67e8f9';
        c.font = '13px "PingFang SC", sans-serif';
        c.fillText(bannerSub, pf.x + pf.w / 2, pf.y + pf.h * 0.44 + 52);
      }

      // Game Over / Victory Overlay
      if (state === 'gameover' || state === 'won') {
        c.fillStyle = 'rgba(20, 14, 11, 0.84)';
        c.fillRect(pf.x, pf.y, pf.w, pf.h);
        c.strokeStyle = state === 'won' ? '#67e8f9' : '#d97706';
        c.lineWidth = 3;
        c.strokeRect(pf.x + pf.w * 0.16, pf.y + pf.h * 0.3, pf.w * 0.68, pf.h * 0.38);
        c.fillStyle = state === 'won' ? '#67e8f9' : '#fbbf24';
        c.font = 'bold 30px "PingFang SC", sans-serif';
        c.textAlign = 'center';
        c.fillText(state === 'won' ? '蒸汽工坊大捷！' : '锅炉失压停机', pf.x + pf.w / 2, pf.y + pf.h * 0.42);
        c.fillStyle = '#fef3c7';
        c.font = '18px "PingFang SC", sans-serif';
        c.fillText(`最终得分：${score}  |  最高纪录：${Math.max(score, ctx.getBestScore() || 0)}`, pf.x + pf.w / 2, pf.y + pf.h * 0.52);
        c.fillStyle = '#a8a29e';
        c.font = '14px "PingFang SC", sans-serif';
        c.fillText('点击屏幕或按空格重新点火', pf.x + pf.w / 2, pf.y + pf.h * 0.61);
      }

      c.restore(); // end clip

      // Outer Copper Pipe Frame with corner valves
      const pipe = 8;
      c.strokeStyle = '#b45309';
      c.lineWidth = pipe;
      c.strokeRect(pf.x - pipe / 2, pf.y - pipe / 2, pf.w + pipe, pf.h + pipe);
      c.strokeStyle = '#fbbf24';
      c.lineWidth = 1.6;
      c.strokeRect(pf.x - pipe + 2, pf.y - pipe + 2, pf.w + pipe * 2 - 4, pf.h + pipe * 2 - 4);
      const corners = [
        [pf.x - pipe / 2, pf.y - pipe / 2],
        [pf.x + pf.w + pipe / 2, pf.y - pipe / 2],
        [pf.x - pipe / 2, pf.y + pf.h + pipe / 2],
        [pf.x + pf.w + pipe / 2, pf.y + pf.h + pipe / 2],
      ];
      for (const [cx, cy] of corners) {
        c.fillStyle = '#d97706';
        c.beginPath(); c.arc(cx, cy, 8, 0, Math.PI * 2); c.fill();
        c.strokeStyle = '#fef3c7'; c.lineWidth = 1.5; c.stroke();
        c.fillStyle = '#67e8f9';
        c.beginPath(); c.arc(cx, cy, 2.5, 0, Math.PI * 2); c.fill();
      }

      c.restore();
    };

    computeLayout();
    initGears();
    restart();

    ctx.raf((dt, t) => {
      update(dt);
      draw(t);
    });

    return {
      restart,
      destroy() {},
    };
  },
};
