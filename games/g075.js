// g075: 胡桃木滚球迷宫 (Walnut Tilt Labyrinth)
// 实木黄铜桌面迷宫 — 平滑物理倾斜木盘，引导钢珠绕过陷阱圆洞与黄铜隔板滚向终点旗

const BW = 600;
const BH = 400;
const BALL_R = 11;
const WALL_T = 10;

const LEVELS = [
  {
    name: '初试锋芒',
    start: [52, 55],
    goal: [545, 345],
    walls: [
      [150, 0, WALL_T, 275],
      [300, 125, WALL_T, 275],
      [450, 0, WALL_T, 275],
    ],
    holes: [
      [95, 195, 17],
      [225, 295, 17],
      [225, 110, 16],
      [375, 210, 17],
      [525, 130, 17],
    ],
    coins: [[75, 340], [225, 48], [375, 345], [525, 240]],
  },
  {
    name: '曲径黄铜',
    start: [48, 348],
    goal: [548, 52],
    walls: [
      [0, 260, 440, WALL_T],
      [160, 130, 440, WALL_T],
      [300, 270, WALL_T, 72],
      [260, 0, WALL_T, 72],
    ],
    holes: [
      [145, 330, 17],
      [255, 342, 16],
      [410, 325, 17],
      [525, 235, 18],
      [365, 195, 17],
      [195, 200, 17],
      [75, 140, 17],
      [205, 65, 16],
      [395, 72, 17],
    ],
    coins: [[525, 345], [82, 205], [330, 58], [470, 62]],
  },
  {
    name: '回字暗坑',
    start: [52, 52],
    goal: [300, 200],
    walls: [
      [110, 95, 380, WALL_T],
      [480, 95, WALL_T, 215],
      [110, 300, 380, WALL_T],
      [110, 175, WALL_T, 135],
      [215, 175, 170, WALL_T],
      [375, 175, WALL_T, 75],
    ],
    holes: [
      [245, 45, 17],
      [430, 45, 17],
      [542, 160, 17],
      [542, 290, 17],
      [390, 355, 17],
      [205, 355, 17],
      [52, 260, 17],
      [165, 126, 14],
      [425, 255, 16],
      [230, 252, 16],
    ],
    coins: [[542, 52], [542, 355], [52, 355], [435, 145]],
  },
  {
    name: '双桥险渡',
    start: [48, 200],
    goal: [552, 200],
    walls: [
      [130, 0, WALL_T, 152],
      [130, 248, WALL_T, 152],
      [250, 90, WALL_T, 220],
      [350, 0, WALL_T, 145],
      [350, 255, WALL_T, 145],
      [460, 100, WALL_T, 200],
    ],
    holes: [
      [90, 110, 16],
      [90, 290, 16],
      [195, 198, 19],
      [195, 52, 16],
      [195, 348, 16],
      [305, 125, 17],
      [305, 275, 17],
      [405, 198, 19],
      [410, 62, 16],
      [410, 338, 16],
      [512, 118, 16],
      [512, 282, 16],
    ],
    coins: [[195, 122], [305, 42], [305, 358], [512, 46]],
  },
  {
    name: '钟表齿轮',
    start: [52, 52],
    goal: [548, 348],
    walls: [
      [120, 0, WALL_T, 180],
      [120, 260, WALL_T, 140],
      [120, 180, 140, WALL_T],
      [250, 90, WALL_T, 180],
      [250, 260, 150, WALL_T],
      [390, 0, WALL_T, 190],
      [390, 260, WALL_T, 68],
      [490, 110, WALL_T, 290],
    ],
    holes: [
      [62, 195, 16],
      [62, 325, 17],
      [185, 72, 17],
      [185, 225, 15],
      [185, 345, 17],
      [320, 155, 18],
      [320, 50, 16],
      [320, 335, 17],
      [442, 115, 17],
      [442, 225, 16],
      [442, 350, 16],
      [545, 165, 17],
      [545, 255, 17],
    ],
    coins: [[62, 260], [185, 138], [320, 222], [442, 48], [545, 55]],
  },
  {
    name: '大师胡桃匣',
    start: [46, 352],
    goal: [552, 48],
    walls: [
      [105, 90, WALL_T, 310],
      [105, 90, 62, WALL_T],
      [225, 0, WALL_T, 240],
      [225, 315, WALL_T, 85],
      [225, 230, 145, WALL_T],
      [360, 0, WALL_T, 160],
      [480, 85, WALL_T, 235],
      [345, 310, 145, WALL_T],
    ],
    holes: [
      [52, 225, 17],
      [52, 105, 17],
      [168, 42, 16],
      [168, 175, 17],
      [168, 305, 17],
      [292, 65, 17],
      [292, 160, 17],
      [292, 280, 16],
      [292, 362, 15],
      [422, 155, 18],
      [422, 255, 17],
      [422, 360, 16],
      [545, 290, 17],
      [545, 168, 17],
    ],
    coins: [[52, 42], [168, 362], [292, 112], [422, 40], [545, 358]],
  },
];

export default {
  id: 'g075',
  mount(container, ctx) {
    const { clamp, lerp, dist } = ctx.utils;
    container.innerHTML = '';
    container.style.position = 'relative';
    container.style.overflow = 'hidden';
    container.style.userSelect = 'none';

    const hi = ctx.utils.createHiDPICanvas(container);
    const { canvas, ctx: g } = hi;
    let cw = hi.w;
    let ch = hi.h;

    const keys = { up: false, down: false, left: false, right: false };
    let pointerActive = false;
    let pointerTiltX = 0;
    let pointerTiltY = 0;
    let lastKeyTime = -10;

    let levelIdx = 0;
    let totalScore = 0;
    let levelTime = 0;
    let levelFalls = 0;
    let totalFalls = 0;
    let state = 'playing'; // playing | falling | levelclear | won
    let stateTimer = 0;

    let tiltX = 0;
    let tiltY = 0;
    let ball = { x: 50, y: 50, vx: 0, vy: 0, scale: 1 };
    let fallHole = null;
    let coins = [];
    let sparks = [];
    let clinkCooldown = 0;

    // Layout metrics
    let boardRect = { x: 0, y: 0, w: BW, h: BH, scale: 1 };
    function computeLayout() {
      const padX = Math.max(44, cw * 0.08);
      const padTop = Math.max(54, ch * 0.11);
      const padBot = Math.max(44, ch * 0.09);
      const scale = Math.min((cw - padX * 2) / BW, (ch - padTop - padBot) / BH);
      const w = BW * scale;
      const h = BH * scale;
      boardRect = {
        x: (cw - w) * 0.5,
        y: padTop + (ch - padTop - padBot - h) * 0.5,
        w,
        h,
        scale,
      };
    }
    computeLayout();

    function loadLevel(idx, keepScore = true) {
      levelIdx = idx;
      const lv = LEVELS[levelIdx];
      ball = { x: lv.start[0], y: lv.start[1], vx: 0, vy: 0, scale: 1 };
      tiltX = 0;
      tiltY = 0;
      levelTime = 0;
      levelFalls = 0;
      fallHole = null;
      state = 'playing';
      stateTimer = 0;
      coins = lv.coins.map(([x, y]) => ({ x, y, taken: false, pulse: Math.random() * 6.28 }));
      sparks = [];
      if (!keepScore) {
        totalScore = 0;
        totalFalls = 0;
      }
      ctx.reportState('playing');
      updateHud();
    }

    function updateHud() {
      const lv = LEVELS[levelIdx];
      ctx.setHudInfo(
        `第 ${levelIdx + 1}/${LEVELS.length} 关「${lv.name}」 · 用时 ${levelTime.toFixed(1)}s · 落洞 ${totalFalls} · 总分 ${totalScore}`
      );
    }

    function spawnSparks(x, y, color, count = 12, speed = 90) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = speed * (0.35 + Math.random() * 0.75);
        sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.45 + Math.random() * 0.35, max: 0.8, color, r: 2 + Math.random() * 2.5 });
      }
    }

    function updatePointerFromEvent(e) {
      const r = canvas.getBoundingClientRect();
      const px = e.clientX - r.left;
      const py = e.clientY - r.top;
      const cx = boardRect.x + boardRect.w * 0.5;
      const cy = boardRect.y + boardRect.h * 0.5;
      const dx = (px - cx) / (boardRect.w * 0.44);
      const dy = (py - cy) / (boardRect.h * 0.44);
      pointerTiltX = clamp(dx, -1, 1);
      pointerTiltY = clamp(dy, -1, 1);
      pointerActive = true;
    }

    const onPointerMove = (e) => {
      updatePointerFromEvent(e);
    };
    const onPointerDown = (e) => {
      if (state === 'levelclear') {
        loadLevel(levelIdx + 1, true);
        ctx.audio.sfx('click', 'wood');
        return;
      }
      if (state === 'won') {
        loadLevel(0, false);
        ctx.audio.sfx('click', 'wood');
        return;
      }
      updatePointerFromEvent(e);
    };
    const onPointerLeave = () => {
      pointerActive = false;
      pointerTiltX = 0;
      pointerTiltY = 0;
    };

    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointerleave', onPointerLeave);
    ctx.addCleanup(() => {
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointerleave', onPointerLeave);
    });

    ctx.onKey((e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', ' '].includes(e.key) || e.code === 'Space') {
        e.preventDefault();
      }
      if (e.code === 'Space' || e.key === 'Enter') {
        if (state === 'levelclear') { loadLevel(levelIdx + 1, true); ctx.audio.sfx('click', 'wood'); return; }
        if (state === 'won') { loadLevel(0, false); ctx.audio.sfx('click', 'wood'); return; }
      }
      if (e.key === 'r' || e.key === 'R') {
        if (state === 'playing') {
          const lv = LEVELS[levelIdx];
          ball.x = lv.start[0]; ball.y = lv.start[1]; ball.vx = 0; ball.vy = 0;
          ctx.audio.sfx('click', 'wood');
        }
        return;
      }
      const k = e.key.toLowerCase();
      if (k === 'w' || e.key === 'ArrowUp') { keys.up = true; lastKeyTime = performance.now() / 1000; }
      if (k === 's' || e.key === 'ArrowDown') { keys.down = true; lastKeyTime = performance.now() / 1000; }
      if (k === 'a' || e.key === 'ArrowLeft') { keys.left = true; lastKeyTime = performance.now() / 1000; }
      if (k === 'd' || e.key === 'ArrowRight') { keys.right = true; lastKeyTime = performance.now() / 1000; }
    }, 'keydown');

    ctx.onKey((e) => {
      const k = e.key.toLowerCase();
      if (k === 'w' || e.key === 'ArrowUp') keys.up = false;
      if (k === 's' || e.key === 'ArrowDown') keys.down = false;
      if (k === 'a' || e.key === 'ArrowLeft') keys.left = false;
      if (k === 'd' || e.key === 'ArrowRight') keys.right = false;
    }, 'keyup');

    ctx.onResize(() => {
      const s = hi.resize();
      cw = s.w;
      ch = s.h;
      computeLayout();
    });

    function resolveWall(rx, ry, rw, rh) {
      const cx = clamp(ball.x, rx, rx + rw);
      const cy = clamp(ball.y, ry, ry + rh);
      const dx = ball.x - cx;
      const dy = ball.y - cy;
      const d2 = dx * dx + dy * dy;
      if (d2 >= BALL_R * BALL_R) return;
      const d = Math.sqrt(d2);
      let nx = 0, ny = 0, pen = 0;
      if (d > 1e-4) {
        nx = dx / d; ny = dy / d; pen = BALL_R - d;
      } else {
        const dl = Math.abs(ball.x - rx), dr = Math.abs(rx + rw - ball.x);
        const dt = Math.abs(ball.y - ry), db = Math.abs(ry + rh - ball.y);
        const m = Math.min(dl, dr, dt, db);
        if (m === dl) { nx = -1; pen = BALL_R + dl; }
        else if (m === dr) { nx = 1; pen = BALL_R + dr; }
        else if (m === dt) { ny = -1; pen = BALL_R + dt; }
        else { ny = 1; pen = BALL_R + db; }
      }
      ball.x += nx * pen;
      ball.y += ny * pen;
      const vn = ball.vx * nx + ball.vy * ny;
      if (vn < 0) {
        const impact = -vn;
        ball.vx -= 1.36 * vn * nx;
        ball.vy -= 1.36 * vn * ny;
        if (impact > 58 && clinkCooldown <= 0) {
          clinkCooldown = 0.09;
          ctx.audio.playTone(520 + Math.min(400, impact * 1.4), 0.045, 'triangle', clamp(impact / 420, 0.06, 0.24));
        }
      }
    }

    function stepPhysics(dt, now) {
      const lv = LEVELS[levelIdx];
      clinkCooldown = Math.max(0, clinkCooldown - dt);

      // Determine target tilt from keys or mouse
      const keyX = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
      const keyY = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
      let targetX = 0;
      let targetY = 0;
      if (keyX !== 0 || keyY !== 0) {
        targetX = keyX * 0.88;
        targetY = keyY * 0.88;
      } else if (pointerActive && now - lastKeyTime > 0.35) {
        targetX = pointerTiltX * 0.92;
        targetY = pointerTiltY * 0.92;
      }

      const tiltLerp = 1 - Math.exp(-9.5 * dt);
      tiltX = lerp(tiltX, targetX, tiltLerp);
      tiltY = lerp(tiltY, targetY, tiltLerp);

      if (state === 'falling') {
        stateTimer += dt;
        ball.x = lerp(ball.x, fallHole[0], 1 - Math.exp(-14 * dt));
        ball.y = lerp(ball.y, fallHole[1], 1 - Math.exp(-14 * dt));
        ball.scale = Math.max(0, 1 - stateTimer * 2.4);
        if (stateTimer > 0.52) {
          ball.x = lv.start[0];
          ball.y = lv.start[1];
          ball.vx = 0;
          ball.vy = 0;
          ball.scale = 1;
          state = 'playing';
          fallHole = null;
          ctx.audio.sfx('click', 'wood');
        }
        return;
      }

      if (state !== 'playing') {
        stateTimer += dt;
        return;
      }

      levelTime += dt;
      const substeps = 4;
      const sdt = dt / substeps;
      const gravity = 560;
      const drag = Math.exp(-1.55 * sdt);

      for (let s = 0; s < substeps; s++) {
        ball.vx = (ball.vx + tiltX * gravity * sdt) * drag;
        ball.vy = (ball.vy + tiltY * gravity * sdt) * drag;

        // Subtle rim lip pull near holes
        for (const [hx, hy, hr] of lv.holes) {
          const dx = hx - ball.x;
          const dy = hy - ball.y;
          const d = Math.hypot(dx, dy);
          if (d < hr + BALL_R * 0.65 && d > 0.5) {
            const pull = ((hr + BALL_R * 0.65 - d) / (hr + BALL_R * 0.65)) * 280;
            ball.vx += (dx / d) * pull * sdt;
            ball.vy += (dy / d) * pull * sdt;
          }
        }

        const maxSp = 360;
        const sp = Math.hypot(ball.vx, ball.vy);
        if (sp > maxSp) {
          ball.vx = (ball.vx / sp) * maxSp;
          ball.vy = (ball.vy / sp) * maxSp;
        }

        ball.x += ball.vx * sdt;
        ball.y += ball.vy * sdt;

        // Outer box bounds
        if (ball.x < BALL_R) {
          ball.x = BALL_R;
          if (ball.vx < -50 && clinkCooldown <= 0) { clinkCooldown = 0.09; ctx.audio.sfx('rim', 'wood'); }
          ball.vx = Math.abs(ball.vx) * 0.38;
        } else if (ball.x > BW - BALL_R) {
          ball.x = BW - BALL_R;
          if (ball.vx > 50 && clinkCooldown <= 0) { clinkCooldown = 0.09; ctx.audio.sfx('rim', 'wood'); }
          ball.vx = -Math.abs(ball.vx) * 0.38;
        }
        if (ball.y < BALL_R) {
          ball.y = BALL_R;
          if (ball.vy < -50 && clinkCooldown <= 0) { clinkCooldown = 0.09; ctx.audio.sfx('rim', 'wood'); }
          ball.vy = Math.abs(ball.vy) * 0.38;
        } else if (ball.y > BH - BALL_R) {
          ball.y = BH - BALL_R;
          if (ball.vy > 50 && clinkCooldown <= 0) { clinkCooldown = 0.09; ctx.audio.sfx('rim', 'wood'); }
          ball.vy = -Math.abs(ball.vy) * 0.38;
        }

        // Brass walls
        for (const [wx, wy, ww, wh] of lv.walls) {
          resolveWall(wx, wy, ww, wh);
        }

        // Check holes
        for (const h of lv.holes) {
          if (dist(ball.x, ball.y, h[0], h[1]) < h[2] * 0.72) {
            state = 'falling';
            stateTimer = 0;
            fallHole = h;
            levelFalls++;
            totalFalls++;
            ctx.audio.sfx('lose', 'wood');
            updateHud();
            return;
          }
        }
      }

      // Coins
      for (const c of coins) {
        c.pulse += dt * 3.2;
        if (!c.taken && dist(ball.x, ball.y, c.x, c.y) < BALL_R + 10) {
          c.taken = true;
          totalScore += 150;
          ctx.audio.sfx('coin', 'wood');
          spawnSparks(c.x, c.y, '#f6d365', 14, 110);
          ctx.reportScore(totalScore);
          updateHud();
        }
      }

      // Goal check
      if (dist(ball.x, ball.y, lv.goal[0], lv.goal[1]) < 16) {
        const timeBonus = Math.max(0, Math.round((45 - levelTime) * 18));
        const fallPenalty = levelFalls * 120;
        const lvScore = Math.max(250, 700 + timeBonus - fallPenalty);
        totalScore += lvScore;
        ctx.reportScore(totalScore);
        spawnSparks(lv.goal[0], lv.goal[1], '#d4af37', 26, 150);
        if (levelIdx + 1 >= LEVELS.length) {
          state = 'won';
          ctx.reportState('won');
          ctx.audio.sfx('win', 'wood');
        } else {
          state = 'levelclear';
          ctx.audio.sfx('bell', 'wood');
        }
        stateTimer = 0;
        updateHud();
      }
    }

    function drawBrassScrew(x, y, r) {
      g.save();
      const rg = g.createRadialGradient(x - r * 0.3, y - r * 0.3, 1, x, y, r);
      rg.addColorStop(0, '#f8e6a0');
      rg.addColorStop(0.65, '#c89e2e');
      rg.addColorStop(1, '#6f5212');
      g.fillStyle = rg;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = 'rgba(58,36,10,0.65)';
      g.lineWidth = Math.max(1.2, r * 0.28);
      g.beginPath();
      g.moveTo(x - r * 0.55, y - r * 0.35);
      g.lineTo(x + r * 0.55, y + r * 0.35);
      g.stroke();
      g.restore();
    }

    function drawFrameAndKnobs(bx, by, bw, bh, s) {
      const f = Math.max(16, 22 * s);
      // Outer tabletop shadow
      g.save();
      g.shadowColor = 'rgba(18, 9, 4, 0.55)';
      g.shadowBlur = 26;
      g.shadowOffsetX = -tiltX * 10;
      g.shadowOffsetY = 10 - tiltY * 8;
      g.fillStyle = '#4a2c14';
      g.beginPath();
      g.roundRect(bx - f, by - f, bw + f * 2, bh + f * 2, 12 * s);
      g.fill();
      g.restore();

      // Rich walnut wood frame bevel
      const wg = g.createLinearGradient(bx - f, by - f, bx + bw + f, by + bh + f);
      wg.addColorStop(0, '#7c502b');
      wg.addColorStop(0.5, '#5d381b');
      wg.addColorStop(1, '#3e2310');
      g.fillStyle = wg;
      g.beginPath();
      g.roundRect(bx - f, by - f, bw + f * 2, bh + f * 2, 12 * s);
      g.fill();

      // Fine brass inlay line around frame
      g.strokeStyle = 'rgba(212, 175, 55, 0.55)';
      g.lineWidth = Math.max(1.2, 1.8 * s);
      g.beginPath();
      g.roundRect(bx - f * 0.55, by - f * 0.55, bw + f * 1.1, bh + f * 1.1, 7 * s);
      g.stroke();

      // 4 brass corner screws
      const sr = Math.max(3.5, 4.8 * s);
      drawBrassScrew(bx - f * 0.52, by - f * 0.52, sr);
      drawBrassScrew(bx + bw + f * 0.52, by - f * 0.52, sr);
      drawBrassScrew(bx - f * 0.52, by + bh + f * 0.52, sr);
      drawBrassScrew(bx + bw + f * 0.52, by + bh + f * 0.52, sr);

      // Mechanical brass tilt knobs on right & bottom
      const kw = Math.max(9, 13 * s);
      const kh = Math.max(28, 44 * s);
      // Right knob (controls tiltY)
      const rkx = bx + bw + f;
      const rky = by + bh * 0.5;
      const rkg = g.createLinearGradient(rkx, rky - kh * 0.5, rkx, rky + kh * 0.5);
      rkg.addColorStop(0, '#9e7920'); rkg.addColorStop(0.4, '#f3d97d'); rkg.addColorStop(1, '#7c5b14');
      g.fillStyle = rkg;
      g.beginPath();
      g.roundRect(rkx - 1, rky - kh * 0.5, kw, kh, 3);
      g.fill();
      g.strokeStyle = 'rgba(65,40,10,0.45)';
      g.lineWidth = 1;
      for (let i = -3; i <= 3; i++) {
        const yy = rky + ((i * 5 + tiltY * 14) % (kh * 0.44));
        g.beginPath(); g.moveTo(rkx + 1, yy); g.lineTo(rkx + kw - 2, yy); g.stroke();
      }
      // Bottom knob (controls tiltX)
      const bkx = bx + bw * 0.5;
      const bky = by + bh + f;
      const bkg = g.createLinearGradient(bkx - kh * 0.5, bky, bkx + kh * 0.5, bky);
      bkg.addColorStop(0, '#9e7920'); bkg.addColorStop(0.4, '#f3d97d'); bkg.addColorStop(1, '#7c5b14');
      g.fillStyle = bkg;
      g.beginPath();
      g.roundRect(bkx - kh * 0.5, bky - 1, kh, kw, 3);
      g.fill();

      // Spirit level / brass tilt gauge on top frame
      const gx = bx + bw * 0.5;
      const gy = by - f * 0.5;
      const gw = Math.max(66, 92 * s);
      const gh = Math.max(8, 10 * s);
      g.fillStyle = '#2d1a0b';
      g.beginPath();
      g.roundRect(gx - gw * 0.5, gy - gh * 0.5, gw, gh, gh * 0.5);
      g.fill();
      g.strokeStyle = '#d4af37';
      g.lineWidth = 1.2;
      g.stroke();
      // Bubble moves opposite to tilt (or with tilt as indicator)
      const bubX = gx + tiltX * (gw * 0.38);
      g.fillStyle = '#e5c158';
      g.beginPath();
      g.arc(bubX, gy, gh * 0.38, 0, Math.PI * 2);
      g.fill();
    }

    function render(now) {
      // Dark walnut library desk background
      ctx.styles.drawWood(g, cw, ch, '#3c2414', 'rgba(20, 10, 4, 0.22)');
      const vig = g.createRadialGradient(cw * 0.5, ch * 0.48, Math.min(cw, ch) * 0.25, cw * 0.5, ch * 0.5, Math.max(cw, ch) * 0.72);
      vig.addColorStop(0, 'rgba(212, 175, 55, 0.08)');
      vig.addColorStop(1, 'rgba(12, 6, 2, 0.58)');
      g.fillStyle = vig;
      g.fillRect(0, 0, cw, ch);

      const { x: bx, y: by, w: bw, h: bh, scale: s } = boardRect;
      const lv = LEVELS[levelIdx];

      // Subtle visual board shift with tilt
      const ox = tiltX * 4 * s;
      const oy = tiltY * 4 * s;
      drawFrameAndKnobs(bx + ox, by + oy, bw, bh, s);

      // Recessed walnut playfield
      g.save();
      g.translate(bx + ox, by + oy);
      g.beginPath();
      g.rect(0, 0, bw, bh);
      g.clip();

      ctx.styles.drawWood(g, bw, bh, '#8c5e35', 'rgba(68, 36, 12, 0.16)');

      // Tilt lighting sheen across polished wood
      const sheen = g.createLinearGradient(
        bw * (0.5 - tiltX * 0.5), bh * (0.5 - tiltY * 0.5),
        bw * (0.5 + tiltX * 0.5), bh * (0.5 + tiltY * 0.5)
      );
      sheen.addColorStop(0, 'rgba(255, 240, 200, 0.18)');
      sheen.addColorStop(0.5, 'rgba(255, 235, 190, 0.02)');
      sheen.addColorStop(1, 'rgba(25, 12, 4, 0.22)');
      g.fillStyle = sheen;
      g.fillRect(0, 0, bw, bh);

      // Subtle engraved guiding path grid
      g.strokeStyle = 'rgba(56, 30, 12, 0.10)';
      g.lineWidth = 1;
      for (let gx = 50; gx < BW; gx += 50) {
        g.beginPath(); g.moveTo(gx * s, 0); g.lineTo(gx * s, bh); g.stroke();
      }
      for (let gy = 50; gy < BH; gy += 50) {
        g.beginPath(); g.moveTo(0, gy * s); g.lineTo(bw, gy * s); g.stroke();
      }

      // Inner recessed border shadow
      g.strokeStyle = 'rgba(28, 14, 5, 0.45)';
      g.lineWidth = 6 * s;
      g.strokeRect(0, 0, bw, bh);

      g.scale(s, s);

      // Start brass medallion
      g.save();
      g.strokeStyle = 'rgba(212, 175, 55, 0.65)';
      g.lineWidth = 2;
      g.setLineDash([4, 3]);
      g.beginPath();
      g.arc(lv.start[0], lv.start[1], 15, 0, Math.PI * 2);
      g.stroke();
      g.restore();

      // Trap holes
      for (const [hx, hy, hr] of lv.holes) {
        // Beveled walnut lip
        const lip = g.createRadialGradient(hx - hr * 0.25, hy - hr * 0.25, hr * 0.6, hx, hy, hr + 3.5);
        lip.addColorStop(0, '#180c06');
        lip.addColorStop(0.75, '#3b2110');
        lip.addColorStop(1, '#a97748');
        g.fillStyle = lip;
        g.beginPath();
        g.arc(hx, hy, hr + 2.5, 0, Math.PI * 2);
        g.fill();

        // Deep void inside hole
        const pit = g.createRadialGradient(hx + tiltX * 4, hy + tiltY * 4, 2, hx, hy, hr);
        pit.addColorStop(0, '#070302');
        pit.addColorStop(0.72, '#140905');
        pit.addColorStop(1, '#2a160b');
        g.fillStyle = pit;
        g.beginPath();
        g.arc(hx, hy, hr, 0, Math.PI * 2);
        g.fill();

        // Thin brass warning rim
        g.strokeStyle = 'rgba(212, 175, 55, 0.35)';
        g.lineWidth = 1.2;
        g.stroke();
      }

      // Goal recess & waving flag
      const [gx0, gy0] = lv.goal;
      const gPulse = 0.5 + 0.5 * Math.sin(now * 4);
      const glow = g.createRadialGradient(gx0, gy0, 4, gx0, gy0, 26);
      glow.addColorStop(0, `rgba(212, 175, 55, ${0.42 + gPulse * 0.18})`);
      glow.addColorStop(1, 'rgba(212, 175, 55, 0)');
      g.fillStyle = glow;
      g.beginPath();
      g.arc(gx0, gy0, 26, 0, Math.PI * 2);
      g.fill();

      g.fillStyle = '#253b27';
      g.beginPath();
      g.arc(gx0, gy0, 15, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#d4af37';
      g.lineWidth = 3;
      g.stroke();

      // Pennant flag
      g.save();
      g.strokeStyle = '#f8e6a0';
      g.lineWidth = 2.2;
      g.beginPath();
      g.moveTo(gx0 - 3, gy0 + 8);
      g.lineTo(gx0 - 3, gy0 - 14);
      g.stroke();
      const wave = Math.sin(now * 6) * 2;
      g.fillStyle = '#c83e2b';
      g.beginPath();
      g.moveTo(gx0 - 2, gy0 - 14);
      g.quadraticCurveTo(gx0 + 7, gy0 - 12 + wave, gx0 + 14, gy0 - 9 - wave * 0.6);
      g.lineTo(gx0 - 2, gy0 - 4);
      g.closePath();
      g.fill();
      g.restore();

      // Collectible brass tokens
      for (const c of coins) {
        if (c.taken) continue;
        const r = 7 + Math.sin(c.pulse) * 0.8;
        g.save();
        g.shadowColor = 'rgba(0,0,0,0.35)';
        g.shadowBlur = 4;
        g.shadowOffsetX = 1.5;
        g.shadowOffsetY = 2;
        const cg = g.createRadialGradient(c.x - 2, c.y - 2, 1, c.x, c.y, r);
        cg.addColorStop(0, '#fff3b0');
        cg.addColorStop(0.55, '#d4af37');
        cg.addColorStop(1, '#8c6812');
        g.fillStyle = cg;
        g.beginPath();
        g.arc(c.x, c.y, r, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = '#5c410a';
        g.lineWidth = 1;
        g.stroke();
        g.restore();
      }

      // Brass divider walls with directional drop shadows
      const shX = 3 - tiltX * 4;
      const shY = 4 - tiltY * 4;
      for (const [wx, wy, ww, wh] of lv.walls) {
        g.fillStyle = 'rgba(22, 10, 3, 0.42)';
        g.beginPath();
        g.roundRect(wx + shX, wy + shY, ww, wh, 3);
        g.fill();

        const bg = ww > wh
          ? g.createLinearGradient(wx, wy, wx, wy + wh)
          : g.createLinearGradient(wx, wy, wx + ww, wy);
        bg.addColorStop(0, '#f4df8d');
        bg.addColorStop(0.45, '#d4af37');
        bg.addColorStop(1, '#846318');
        g.fillStyle = bg;
        g.beginPath();
        g.roundRect(wx, wy, ww, wh, 3);
        g.fill();

        g.strokeStyle = '#5c4310';
        g.lineWidth = 1;
        g.stroke();

        // Brass rivets at ends
        if (ww > wh) {
          drawBrassScrew(wx + 5, wy + wh * 0.5, 2.2);
          drawBrassScrew(wx + ww - 5, wy + wh * 0.5, 2.2);
        } else {
          drawBrassScrew(wx + ww * 0.5, wy + 5, 2.2);
          drawBrassScrew(wx + ww * 0.5, wy + wh - 5, 2.2);
        }
      }

      // Steel ball
      if (ball.scale > 0.02) {
        const br = BALL_R * ball.scale;
        // Shadow
        g.fillStyle = `rgba(18, 9, 3, ${0.46 * ball.scale})`;
        g.beginPath();
        g.ellipse(ball.x + 3 - tiltX * 5, ball.y + 4 - tiltY * 5, br * 1.02, br * 0.9, 0, 0, Math.PI * 2);
        g.fill();

        // Chrome sphere
        const hlX = ball.x - br * 0.34 - tiltX * 2.2;
        const hlY = ball.y - br * 0.36 - tiltY * 2.2;
        const sg = g.createRadialGradient(hlX, hlY, br * 0.1, ball.x, ball.y, br);
        sg.addColorStop(0, '#ffffff');
        sg.addColorStop(0.28, '#e2e8f0');
        sg.addColorStop(0.68, '#94a3b8');
        sg.addColorStop(0.92, '#475569');
        sg.addColorStop(1, '#334155');
        g.fillStyle = sg;
        g.beginPath();
        g.arc(ball.x, ball.y, br, 0, Math.PI * 2);
        g.fill();

        // Warm wood reflection on underside of chrome ball
        g.strokeStyle = 'rgba(212, 175, 55, 0.35)';
        g.lineWidth = 1.1;
        g.stroke();
      }

      // Particles
      for (let i = sparks.length - 1; i >= 0; i--) {
        const p = sparks[i];
        p.x += p.vx * 0.016;
        p.y += p.vy * 0.016;
        p.vx *= 0.94;
        p.vy *= 0.94;
        p.life -= 0.016;
        if (p.life <= 0) { sparks.splice(i, 1); continue; }
        g.globalAlpha = clamp(p.life / p.max, 0, 1);
        g.fillStyle = p.color;
        g.beginPath();
        g.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        g.fill();
      }
      g.globalAlpha = 1;
      g.restore();

      // Compact brass footer control tip
      g.save();
      g.font = '500 12px "Noto Serif SC", Georgia, serif';
      g.fillStyle = 'rgba(245, 226, 178, 0.78)';
      g.textAlign = 'center';
      g.fillText('移动鼠标微倾木盘 · 或按 WASD / 方向键精准控制 · R 重置钢珠', cw * 0.5, ch - 14);
      g.restore();

      // Overlay for level clear / all clear
      if (state === 'levelclear' || state === 'won') {
        g.save();
        g.fillStyle = 'rgba(22, 12, 6, 0.62)';
        g.fillRect(0, 0, cw, ch);
        const cardW = Math.min(360, cw - 40);
        const cardH = 195;
        const cx = (cw - cardW) * 0.5;
        const cy = (ch - cardH) * 0.5;
        g.fillStyle = '#4e2e16';
        g.beginPath();
        g.roundRect(cx, cy, cardW, cardH, 12);
        g.fill();
        g.strokeStyle = '#d4af37';
        g.lineWidth = 2.5;
        g.stroke();

        g.textAlign = 'center';
        g.fillStyle = '#f8e6a0';
        g.font = 'bold 24px "Noto Serif SC", Georgia, serif';
        g.fillText(state === 'won' ? '全盘通关 · 巧夺天工' : `第 ${levelIdx + 1} 关完成`, cw * 0.5, cy + 52);

        g.fillStyle = '#e2e8f0';
        g.font = '15px system-ui, sans-serif';
        g.fillText(`本关用时 ${levelTime.toFixed(1)}s · 累计得分 ${totalScore}`, cw * 0.5, cy + 94);
        g.fillText(`累计落洞 ${totalFalls} 次`, cw * 0.5, cy + 120);

        g.fillStyle = '#d4af37';
        g.font = 'bold 15px system-ui, sans-serif';
        g.fillText(state === 'won' ? '点击画面或按空格重新挑战' : '点击画面或按空格进入下一关 →', cw * 0.5, cy + 162);
        g.restore();
      }
    }

    loadLevel(0, false);

    let hudAccum = 0;
    ctx.raf((dt, now) => {
      stepPhysics(dt, now);
      hudAccum += dt;
      if (hudAccum > 0.12 && state === 'playing') {
        hudAccum = 0;
        updateHud();
      }
      render(now);
    });

    return {
      restart() {
        loadLevel(0, false);
      },
      destroy() {},
    };
  },
};
