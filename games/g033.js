// g033 — 复古美式弹珠台 (1970s Diner Pinball)
// 真物理竖版弹珠机：弹簧发射器、弹力蘑菇墩、倍增靶、顶道滚灯与多球狂热

export default {
  id: 'g033',
  mount(container, ctx) {
    container.innerHTML = '';
    container.style.cssText = 'position:relative;width:100%;height:100%;overflow:hidden;background:#120924;user-select:none;touch-action:none;font-family:"Impact","Trebuchet MS","PingFang SC","Microsoft YaHei",sans-serif;';

    const hi = ctx.utils.createHiDPICanvas(container);
    let { canvas, ctx: g, w, h } = hi;
    const { clamp, dist } = ctx.utils;

    // Logical playfield dimensions (portrait pinball cabinet)
    const PW = 440, PH = 740;
    const BALL_R = 9.2;
    const LANE_X = 398; // Shooter lane inner wall x
    const WALL_L = 22, WALL_R = 424, WALL_T = 22;

    // Geometry: static line segments [x1, y1, x2, y2, restitution, kind]
    const WALLS = [
      // Left outer & right outer
      [WALL_L, 120, WALL_L, 585, 0.72, 'rail'],
      [WALL_R, 120, WALL_R, 718, 0.72, 'rail'],
      // Shooter lane inner divider
      [LANE_X, 170, LANE_X, 718, 0.7, 'rail'],
      // Plunger floor
      [LANE_X, 706, WALL_R, 706, 0.3, 'rail'],
      // Left & right inlane funnels to flippers
      [WALL_L, 585, 108, 636, 0.65, 'rail'],
      [LANE_X, 585, 312, 636, 0.65, 'rail'],
      // Left & right inlane inner guides
      [60, 498, 60, 566, 0.72, 'guide'],
      [60, 566, 114, 606, 0.65, 'guide'],
      [360, 498, 360, 566, 0.72, 'guide'],
      [360, 566, 306, 606, 0.65, 'guide'],
      // Top rollover dividers (3 lanes: D-I-N)
      [158, 78, 158, 134, 0.75, 'divider'],
      [212, 78, 212, 134, 0.75, 'divider'],
      [266, 78, 266, 134, 0.75, 'divider'],
      // Upper left deflecting arch guide
      [WALL_L, 198, 52, 232, 0.8, 'rail'],
      [52, 232, 46, 336, 0.75, 'rail'],
      // Slingshots (bouncy triangular kickers above flippers)
      [84, 466, 84, 540, 0.75, 'guide'],
      [84, 540, 140, 574, 0.75, 'guide'],
      [84, 466, 140, 574, 1.48, 'sling'], // active bouncy face
      [336, 466, 336, 540, 0.75, 'guide'],
      [336, 540, 280, 574, 0.75, 'guide'],
      [336, 466, 280, 574, 1.48, 'sling'], // active bouncy face
    ];

    // Smooth curved top arch segments (left 180 deg to right shooter lane)
    const ARCH_SEGS = [];
    const ARCH_CX = 223, ARCH_CY = 120, ARCH_RX = 201, ARCH_RY = 98;
    for (let i = 0; i < 24; i++) {
      const a1 = Math.PI + (Math.PI * i) / 24;
      const a2 = Math.PI + (Math.PI * (i + 1)) / 24;
      ARCH_SEGS.push([
        ARCH_CX + Math.cos(a1) * ARCH_RX, ARCH_CY + Math.sin(a1) * ARCH_RY,
        ARCH_CX + Math.cos(a2) * ARCH_RX, ARCH_CY + Math.sin(a2) * ARCH_RY,
        0.78, 'arch',
      ]);
    }
    // Inner curve guiding out of shooter lane into top rollover lanes
    const INNER_ARCH = [
      [398, 170, 384, 122, 0.75, 'arch'],
      [384, 122, 344, 78, 0.75, 'arch'],
    ];

    const ALL_WALLS = [...WALLS, ...ARCH_SEGS, ...INNER_ARCH];

    // Pop Bumpers (弹力蘑菇墩)
    const BUMPERS = [
      { x: 158, y: 222, r: 27, pts: 150, color: '#ff595e', rim: '#ffca3a', label: '150', flash: 0 },
      { x: 266, y: 222, r: 27, pts: 150, color: '#ffca3a', rim: '#ff595e', label: '150', flash: 0 },
      { x: 212, y: 298, r: 29, pts: 250, color: '#2ec4b6', rim: '#fff3d6', label: '250', flash: 0 },
      { x: 112, y: 318, r: 19, pts: 100, color: '#ff9f1c', rim: '#fff3d6', label: '100', flash: 0 },
      { x: 314, y: 318, r: 19, pts: 100, color: '#ff595e', rim: '#2ec4b6', label: '100', flash: 0 },
    ];

    // Top Rollover Lanes (D - I - N)
    const ROLLOVERS = [
      { x: 185, y: 106, letter: 'D', lit: false, cd: 0 },
      { x: 239, y: 106, letter: 'I', lit: false, cd: 0 },
      { x: 294, y: 106, letter: 'N', lit: false, cd: 0 },
    ];

    // Left Drop Targets (倍增靶) + Right Multiball Lock Target
    const TARGETS = [
      { x: 36, y: 356, r: 12, label: 'X', lit: false, flash: 0, kind: 'bank' },
      { x: 36, y: 392, r: 12, label: '2', lit: false, flash: 0, kind: 'bank' },
      { x: 36, y: 428, r: 12, label: '★', lit: false, flash: 0, kind: 'bank' },
      { x: 382, y: 254, r: 14, label: '多球', lit: false, flash: 0, kind: 'lock' },
    ];

    // Mechanical Flippers
    const createFlippers = () => ([
      { side: -1, px: 112, py: 636, len: 76, r: 8.5, rest: 0.44, active: -0.52, angle: 0.44, prev: 0.44, pressed: false },
      { side: 1, px: 308, py: 636, len: 76, r: 8.5, rest: Math.PI - 0.44, active: Math.PI + 0.52, angle: Math.PI - 0.44, prev: Math.PI - 0.44, pressed: false },
    ]);

    // Game State
    let balls = [];
    let flippers = createFlippers();
    let score = 0, bestScore = ctx.getBestScore() || 0;
    let ballsLeft = 3, mult = 1, feverTimer = 0, ballSaveTimer = 0;
    let extraBallAwarded = false, gameOver = false;
    let plungerPull = 0, plungerCharging = false, plungerDragging = false, plungerDragStartY = 0;
    let shake = 0, slingFlashL = 0, slingFlashR = 0, bannerText = '', bannerTimer = 0;
    let particles = [], popups = [];
    let layout = { ox: 0, oy: 0, scale: 1 };

    function computeLayout() {
      const pad = 12;
      const scale = Math.min((w - pad * 2) / PW, (h - pad * 2) / PH);
      layout = {
        scale,
        ox: (w - PW * scale) * 0.5,
        oy: (h - PH * scale) * 0.5,
      };
    }

    function toField(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      return {
        x: (clientX - rect.left - layout.ox) / layout.scale,
        y: (clientY - rect.top - layout.oy) / layout.scale,
      };
    }

    function showBanner(text, dur = 1.9) {
      bannerText = text;
      bannerTimer = dur;
    }

    function spawnParticles(x, y, color, count = 10, spd = 190) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = spd * (0.35 + Math.random() * 0.85);
        particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, r: 2 + Math.random() * 3, color, life: 0.35 + Math.random() * 0.3, max: 0.65 });
      }
    }

    function addScore(pts, x, y, label = null) {
      const total = pts * mult * (feverTimer > 0 ? 2 : 1);
      score += total;
      if (score > bestScore) bestScore = score;
      ctx.reportScore(score);
      if (x !== undefined && y !== undefined) {
        popups.push({ x, y, text: label || `+${total}`, color: feverTimer > 0 ? '#ffca3a' : '#fff3d6', life: 0.85 });
      }
      if (!extraBallAwarded && score >= 15000) {
        extraBallAwarded = true;
        ballsLeft++;
        showBanner('★ 满15000分！奖励加球 +1 ★', 2.4);
        ctx.audio.sfx('win', 'retro');
      }
      updateHud();
    }

    function updateHud() {
      const mode = feverTimer > 0 ? ` · 多球狂热2X (${Math.ceil(feverTimer)}s)` : '';
      ctx.setHudInfo(`得分 ${score} · 倍率 ${mult}x · 剩余球 ${ballsLeft}${mode}`);
    }

    function spawnShooterBall() {
      balls.push({ x: 411, y: 678, vx: 0, vy: 0, inLane: true, trail: [] });
    }

    function triggerMultiball() {
      feverTimer = 18;
      ballSaveTimer = Math.max(ballSaveTimer, 6);
      showBanner('⚡ 多球狂热 MULTIBALL 2X ⚡', 2.6);
      ctx.audio.sfx('win', 'retro');
      shake = 10;
      const toAdd = Math.max(1, 3 - balls.length);
      for (let i = 0; i < toAdd; i++) {
        balls.push({
          x: 212 + (i - 0.5) * 44,
          y: 158 + i * 16,
          vx: (i % 2 === 0 ? -1 : 1) * (160 + Math.random() * 90),
          vy: -120 - Math.random() * 80,
          inLane: false,
          trail: [],
        });
        spawnParticles(212, 165, '#ffca3a', 14, 240);
      }
      updateHud();
    }

    function launchShooterBalls(power) {
      let launched = false;
      for (const b of balls) {
        if (b.inLane && b.y > 540) {
          const v = 920 + power * 640 + (Math.random() - 0.5) * 45;
          b.vy = -v;
          b.vx = -6;
          launched = true;
        }
      }
      if (launched) {
        ballSaveTimer = 7.5;
        ctx.audio.playTone(190, 0.14, 'triangle', 0.35, 560);
        ctx.audio.sfx('jump', 'retro');
      }
    }

    function rotateRollovers(dir) {
      if (dir > 0) {
        const last = ROLLOVERS[ROLLOVERS.length - 1].lit;
        for (let i = ROLLOVERS.length - 1; i > 0; i--) ROLLOVERS[i].lit = ROLLOVERS[i - 1].lit;
        ROLLOVERS[0].lit = last;
      } else {
        const first = ROLLOVERS[0].lit;
        for (let i = 0; i < ROLLOVERS.length - 1; i++) ROLLOVERS[i].lit = ROLLOVERS[i + 1].lit;
        ROLLOVERS[ROLLOVERS.length - 1].lit = first;
      }
    }

    function resetGame() {
      balls = [];
      flippers = createFlippers();
      score = 0;
      ballsLeft = 3;
      mult = 1;
      feverTimer = 0;
      ballSaveTimer = 0;
      extraBallAwarded = false;
      gameOver = false;
      plungerPull = 0;
      plungerCharging = false;
      particles = [];
      popups = [];
      ROLLOVERS.forEach((r) => { r.lit = false; r.cd = 0; });
      TARGETS.forEach((t) => { t.lit = false; t.flash = 0; });
      BUMPERS.forEach((b) => { b.flash = 0; });
      spawnShooterBall();
      showBanner('按住空格或拖动右侧拉杆发球！', 2.4);
      ctx.reportState('playing');
      ctx.reportScore(0);
      updateHud();
    }

    // Collision: circle vs segment with optional velocity at contact
    function resolveSegment(ball, x1, y1, x2, y2, restitution, kind) {
      const dx = x2 - x1, dy = y2 - y1;
      const lenSq = dx * dx + dy * dy;
      if (lenSq < 1e-6) return false;
      const t = clamp(((ball.x - x1) * dx + (ball.y - y1) * dy) / lenSq, 0, 1);
      const cx = x1 + dx * t, cy = y1 + dy * t;
      const nx = ball.x - cx, ny = ball.y - cy;
      const d = Math.hypot(nx, ny);
      const minD = BALL_R + (kind === 'divider' ? 3.5 : 2.5);
      if (d < minD && d > 1e-5) {
        const ux = nx / d, uy = ny / d;
        ball.x += ux * (minD - d);
        ball.y += uy * (minD - d);
        const vn = ball.vx * ux + ball.vy * uy;
        if (vn < 0) {
          const impulse = -(1 + restitution) * vn;
          ball.vx += ux * impulse;
          ball.vy += uy * impulse;
          if (kind === 'sling') {
            const kick = 360;
            ball.vx += ux * kick;
            ball.vy += uy * kick;
            if (x1 < 200) slingFlashL = 1; else slingFlashR = 1;
            addScore(80, cx, cy);
            spawnParticles(cx, cy, '#ffca3a', 8, 200);
            ctx.audio.sfx('rim', 'retro');
            shake = Math.max(shake, 4);
          } else if (Math.abs(vn) > 170) {
            ctx.audio.playTone(320, 0.035, 'triangle', 0.14, 210);
          }
        }
        return true;
      }
      return false;
    }

    function resolveFlipper(ball, f, dtStep) {
      const x1 = f.px, y1 = f.py;
      const x2 = x1 + Math.cos(f.angle) * f.len;
      const y2 = y1 + Math.sin(f.angle) * f.len;
      const dx = x2 - x1, dy = y2 - y1;
      const lenSq = dx * dx + dy * dy;
      const t = clamp(((ball.x - x1) * dx + (ball.y - y1) * dy) / lenSq, 0, 1);
      const cx = x1 + dx * t, cy = y1 + dy * t;
      const nx = ball.x - cx, ny = ball.y - cy;
      const d = Math.hypot(nx, ny);
      const minD = BALL_R + f.r * (1 - t * 0.25);
      if (d < minD && d > 1e-5) {
        const ux = nx / d, uy = ny / d;
        ball.x += ux * (minD - d + 0.4);
        ball.y += uy * (minD - d + 0.4);

        const angVel = (f.angle - f.prev) / dtStep;
        const rContact = t * f.len;
        // Velocity of flipper surface at contact point
        const svx = -Math.sin(f.angle) * angVel * rContact;
        const svy = Math.cos(f.angle) * angVel * rContact;

        const rvx = ball.vx - svx;
        const rvy = ball.vy - svy;
        const rvn = rvx * ux + rvy * uy;
        if (rvn < 0) {
          const rest = Math.abs(angVel) > 2 ? 0.85 : 0.45;
          const j = -(1 + rest) * rvn;
          ball.vx += ux * j;
          ball.vy += uy * j;
          if (Math.abs(angVel) > 3) {
            // Extra crisp flipper transfer for responsive shots
            ball.vx += svx * 0.34;
            ball.vy += svy * 0.34;
            spawnParticles(cx, cy, '#fff3d6', 5, 130);
            ctx.audio.playTone(460, 0.055, 'triangle', 0.22, 680);
          }
        }
      }
    }

    function stepPhysics(dt) {
      const SUB = 6;
      const hdt = dt / SUB;
      const GRAVITY = 880;
      const MAX_SPD = 1480;

      // Plunger charge logic
      if (plungerCharging && !gameOver) {
        plungerPull = clamp(plungerPull + dt * 1.35, 0, 1);
      } else if (!plungerDragging && plungerPull > 0) {
        plungerPull = Math.max(0, plungerPull - dt * 8);
      }

      for (let s = 0; s < SUB; s++) {
        // Update flipper angles smoothly
        for (const f of flippers) {
          f.prev = f.angle;
          const target = f.pressed ? f.active : f.rest;
          const diff = target - f.angle;
          const speed = f.pressed ? 24 : 15;
          const maxStep = speed * hdt;
          f.angle += clamp(diff, -maxStep, maxStep);
        }

        for (const b of balls) {
          b.vy += GRAVITY * hdt;
          b.vx *= 0.9994;
          b.vy *= 0.9994;

          // Clamp speed
          const spd = Math.hypot(b.vx, b.vy);
          if (spd > MAX_SPD) {
            b.vx = (b.vx / spd) * MAX_SPD;
            b.vy = (b.vy / spd) * MAX_SPD;
          }

          b.x += b.vx * hdt;
          b.y += b.vy * hdt;

          // Check if ball exited shooter lane
          if (b.inLane && b.x < LANE_X - BALL_R - 3) {
            b.inLane = false;
          }
          // One-way gate at top of shooter lane so playfield balls don't re-enter
          if (!b.inLane) {
            resolveSegment(b, LANE_X, 94, LANE_X, 174, 0.72, 'rail');
          }

          // Walls & arch
          for (const seg of ALL_WALLS) {
            resolveSegment(b, seg[0], seg[1], seg[2], seg[3], seg[4], seg[5]);
          }

          // Keep inside outer safety bounds
          if (b.x < WALL_L + BALL_R) { b.x = WALL_L + BALL_R; b.vx = Math.abs(b.vx) * 0.7; }
          if (b.x > WALL_R - BALL_R) { b.x = WALL_R - BALL_R; b.vx = -Math.abs(b.vx) * 0.7; }
          if (b.y < WALL_T + BALL_R) { b.y = WALL_T + BALL_R; b.vy = Math.abs(b.vy) * 0.7; }

          // Flippers
          for (const f of flippers) resolveFlipper(b, f, hdt);

          // Pop Bumpers
          for (const bmp of BUMPERS) {
            const dx = b.x - bmp.x, dy = b.y - bmp.y;
            const d = Math.hypot(dx, dy);
            const minD = BALL_R + bmp.r;
            if (d < minD && d > 1e-5) {
              const ux = dx / d, uy = dy / d;
              b.x = bmp.x + ux * (minD + 0.5);
              b.y = bmp.y + uy * (minD + 0.5);
              const outSpd = Math.max(460, Math.hypot(b.vx, b.vy) * 1.12);
              b.vx = ux * outSpd;
              b.vy = uy * outSpd;
              bmp.flash = 1;
              shake = Math.max(shake, 5.5);
              addScore(bmp.pts, bmp.x, bmp.y - bmp.r);
              spawnParticles(bmp.x + ux * bmp.r, bmp.y + uy * bmp.r, bmp.color, 12, 230);
              ctx.audio.sfx('bell', 'retro');
            }
          }

          // Multiplier & Lock Targets
          for (const tgt of TARGETS) {
            const dx = b.x - tgt.x, dy = b.y - tgt.y;
            const d = Math.hypot(dx, dy);
            const minD = BALL_R + tgt.r;
            if (d < minD && d > 1e-5) {
              const ux = dx / d, uy = dy / d;
              b.x = tgt.x + ux * (minD + 0.5);
              b.y = tgt.y + uy * (minD + 0.5);
              const vn = b.vx * ux + b.vy * uy;
              if (vn < 0) {
                b.vx -= 1.85 * vn * ux;
                b.vy -= 1.85 * vn * uy;
              }
              tgt.flash = 1;
              if (tgt.kind === 'bank') {
                if (!tgt.lit) {
                  tgt.lit = true;
                  addScore(200, tgt.x + 18, tgt.y);
                  ctx.audio.sfx('coin', 'retro');
                  const bank = TARGETS.filter((t) => t.kind === 'bank');
                  if (bank.every((t) => t.lit)) {
                    bank.forEach((t) => { t.lit = false; });
                    mult = Math.min(8, mult + 1);
                    TARGETS.find((t) => t.kind === 'lock').lit = true;
                    addScore(600, 140, 380, `倍率 ${mult}X!`);
                    showBanner(`倍增靶全亮！倍率升至 ${mult}X · 多球锁已开启！`, 2.2);
                    ctx.audio.sfx('win', 'retro');
                  }
                } else {
                  addScore(100, tgt.x + 18, tgt.y);
                  ctx.audio.sfx('click', 'retro');
                }
              } else if (tgt.kind === 'lock') {
                if (tgt.lit || feverTimer > 0) {
                  tgt.lit = false;
                  addScore(500, tgt.x - 24, tgt.y, 'MULTIBALL!');
                  triggerMultiball();
                } else {
                  tgt.lit = true;
                  addScore(300, tgt.x - 24, tgt.y, 'LOCK!');
                  showBanner('多球锁已预热！再次击中启动多球狂热！', 1.8);
                  ctx.audio.sfx('coin', 'retro');
                }
              }
              spawnParticles(tgt.x, tgt.y, '#ff595e', 10, 190);
            }
          }

          // Top Rollovers
          for (const ro of ROLLOVERS) {
            if (ro.cd <= 0 && dist(b.x, b.y, ro.x, ro.y) < 18) {
              ro.cd = 0.55;
              ro.lit = true;
              addScore(120, ro.x, ro.y - 12);
              ctx.audio.playTone(740, 0.08, 'triangle', 0.22, 1020);
              if (ROLLOVERS.every((r) => r.lit)) {
                ROLLOVERS.forEach((r) => { r.lit = false; });
                mult = Math.min(8, mult + 1);
                addScore(500, 235, 118, `D-I-N ${mult}X!`);
                showBanner(`D-I-N 全亮！倍率提升至 ${mult}X！`, 2.0);
                ctx.audio.sfx('score', 'retro');
              }
            }
          }
        }

        // Ball-vs-Ball collisions (during Multiball!)
        for (let i = 0; i < balls.length; i++) {
          for (let j = i + 1; j < balls.length; j++) {
            const a = balls[i], b = balls[j];
            const dx = b.x - a.x, dy = b.y - a.y;
            const d = Math.hypot(dx, dy);
            const minD = BALL_R * 2;
            if (d < minD && d > 1e-5) {
              const ux = dx / d, uy = dy / d;
              const overlap = (minD - d) * 0.5;
              a.x -= ux * overlap; a.y -= uy * overlap;
              b.x += ux * overlap; b.y += uy * overlap;
              const rvx = b.vx - a.vx, rvy = b.vy - a.vy;
              const vn = rvx * ux + rvy * uy;
              if (vn < 0) {
                const imp = -0.94 * vn;
                a.vx -= ux * imp; a.vy -= uy * imp;
                b.vx += ux * imp; b.vy += uy * imp;
                ctx.audio.playTone(900, 0.03, 'sine', 0.16, 620);
              }
            }
          }
        }
      }

      // Trails & Drain handling
      for (let i = balls.length - 1; i >= 0; i--) {
        const b = balls[i];
        b.trail.push({ x: b.x, y: b.y });
        if (b.trail.length > 9) b.trail.shift();

        if (b.y > PH + 20) {
          balls.splice(i, 1);
          if (ballSaveTimer > 0) {
            showBanner('★ 救球保护生效！自动重发 ★', 1.6);
            ctx.audio.sfx('jump', 'retro');
            balls.push({ x: 411, y: 678, vx: 0, vy: -1240, inLane: true, trail: [] });
          } else if (balls.length === 0) {
            ballsLeft--;
            mult = 1;
            feverTimer = 0;
            if (ballsLeft > 0) {
              ctx.audio.sfx('lose', 'retro');
              spawnShooterBall();
              showBanner(`剩余 ${ballsLeft} 颗弹珠 · 拉杆继续！`, 1.8);
              updateHud();
            } else {
              gameOver = true;
              ctx.reportScore(score);
              ctx.reportState('gameover');
              ctx.audio.sfx('lose', 'retro');
              updateHud();
            }
          }
        }
      }
    }

    function drawPlayfield(t) {
      // Backdrop: 70s retro diner purple night + subtle checkerboard glow
      const bgGrad = g.createRadialGradient(w * 0.5, h * 0.4, 30, w * 0.5, h * 0.5, Math.max(w, h) * 0.75);
      bgGrad.addColorStop(0, '#2a164d');
      bgGrad.addColorStop(0.65, '#1d1135');
      bgGrad.addColorStop(1, '#0e071c');
      g.fillStyle = bgGrad;
      g.fillRect(0, 0, w, h);

      // Subtle retro diner checkerboard side strips
      g.save();
      g.globalAlpha = 0.08;
      const sq = 22;
      for (let y = 0; y < h; y += sq) {
        for (let x = 0; x < w; x += sq) {
          if (((x / sq + y / sq) | 0) % 2 === 0) {
            g.fillStyle = '#ffca3a';
            g.fillRect(x, y, sq, sq);
          }
        }
      }
      g.restore();

      g.save();
      const sx = shake > 0.2 ? (Math.random() - 0.5) * shake : 0;
      const sy = shake > 0.2 ? (Math.random() - 0.5) * shake : 0;
      g.translate(layout.ox + sx, layout.oy + sy);
      g.scale(layout.scale, layout.scale);

      // Cabinet outer chrome frame
      g.fillStyle = '#150b29';
      g.strokeStyle = '#ffca3a';
      g.lineWidth = 4;
      g.beginPath();
      g.roundRect(8, 8, PW - 16, PH - 16, 28);
      g.fill();
      g.stroke();

      // Playfield base artwork (70s diner sunburst)
      g.save();
      g.beginPath();
      g.roundRect(14, 14, PW - 28, PH - 28, 22);
      g.clip();

      const pfGrad = g.createLinearGradient(0, 0, 0, PH);
      pfGrad.addColorStop(0, '#261447');
      pfGrad.addColorStop(0.55, '#1d1135');
      pfGrad.addColorStop(1, '#120926');
      g.fillStyle = pfGrad;
      g.fillRect(14, 14, PW - 28, PH - 28);

      // Rotating 70s starburst rays behind center decal
      g.save();
      g.translate(212, 392);
      g.rotate(t * (feverTimer > 0 ? 1.2 : 0.14));
      const rayCount = 16;
      for (let i = 0; i < rayCount; i++) {
        g.beginPath();
        g.moveTo(0, 0);
        g.arc(0, 0, 320, (i * Math.PI * 2) / rayCount, ((i + 0.5) * Math.PI * 2) / rayCount);
        g.closePath();
        g.fillStyle = feverTimer > 0
          ? (i % 2 === 0 ? 'rgba(255,89,94,0.14)' : 'rgba(255,202,58,0.12)')
          : 'rgba(255,202,58,0.045)';
        g.fill();
      }
      g.restore();

      // Center Diner Decal & Multiplier Dial
      g.save();
      g.translate(212, 412);
      g.strokeStyle = feverTimer > 0 ? '#ff595e' : 'rgba(255,202,58,0.45)';
      g.lineWidth = 2.5;
      g.beginPath(); g.arc(0, 0, 62, 0, Math.PI * 2); g.stroke();
      g.fillStyle = 'rgba(29,17,53,0.75)';
      g.fill();
      g.fillStyle = '#ff595e';
      g.font = '900 13px sans-serif';
      g.textAlign = 'center';
      g.fillText('70s DINER', 0, -24);
      g.fillStyle = '#ffca3a';
      g.font = '900 32px Impact, sans-serif';
      g.fillText(`${mult}X`, 0, 12);
      g.fillStyle = ballSaveTimer > 0 && Math.floor(t * 8) % 2 === 0 ? '#2ec4b6' : 'rgba(255,243,214,0.55)';
      g.font = '700 11px sans-serif';
      g.fillText(ballSaveTimer > 0 ? '★ BALL SAVE ★' : 'RETRO PINBALL', 0, 34);
      g.restore();

      // Top Score & Marquee Lights embedded in upper arch
      g.fillStyle = 'rgba(14,7,28,0.82)';
      g.beginPath();
      g.roundRect(116, 26, 192, 38, 10);
      g.fill();
      g.strokeStyle = '#ff595e';
      g.lineWidth = 2;
      g.stroke();
      g.fillStyle = '#ffca3a';
      g.font = '900 22px "Courier New", monospace';
      g.textAlign = 'center';
      g.fillText(String(score).padStart(7, '0'), 212, 52);

      // Marquee chase bulbs along top arch
      for (let i = 0; i < 11; i++) {
        const a = Math.PI + ((i + 1) / 12) * Math.PI;
        const bx = ARCH_CX + Math.cos(a) * (ARCH_RX - 10);
        const by = ARCH_CY + Math.sin(a) * (ARCH_RY - 10);
        const lit = ((Math.floor(t * 6) + i) % 3) === 0 || feverTimer > 0;
        g.fillStyle = lit ? (i % 2 === 0 ? '#ffca3a' : '#ff595e') : 'rgba(255,202,58,0.22)';
        g.beginPath(); g.arc(bx, by, lit ? 4 : 2.8, 0, Math.PI * 2); g.fill();
      }

      // Rollover Lamps (D-I-N)
      for (const ro of ROLLOVERS) {
        g.save();
        g.fillStyle = ro.lit ? '#ffca3a' : 'rgba(255,202,58,0.16)';
        g.strokeStyle = '#ffca3a';
        g.lineWidth = 2;
        if (ro.lit) { g.shadowColor = '#ffca3a'; g.shadowBlur = 14; }
        g.beginPath(); g.arc(ro.x, ro.y, 13, 0, Math.PI * 2); g.fill(); g.stroke();
        g.fillStyle = ro.lit ? '#1d1135' : '#ffca3a';
        g.font = '900 13px sans-serif';
        g.textAlign = 'center';
        g.fillText(ro.letter, ro.x, ro.y + 5);
        g.restore();
      }

      // Draw Walls, Rails, Dividers & Slingshots
      // Slingshot neon triangle fills
      const drawSling = (pts, flash) => {
        g.save();
        g.beginPath();
        g.moveTo(pts[0][0], pts[0][1]);
        g.lineTo(pts[1][0], pts[1][1]);
        g.lineTo(pts[2][0], pts[2][1]);
        g.closePath();
        g.fillStyle = flash > 0.05 ? '#ffca3a' : 'rgba(255,89,94,0.26)';
        g.fill();
        g.strokeStyle = flash > 0.05 ? '#fff3d6' : '#ff595e';
        g.lineWidth = 4;
        g.stroke();
        g.restore();
      };
      drawSling([[84, 466], [84, 540], [140, 574]], slingFlashL);
      drawSling([[336, 466], [336, 540], [280, 574]], slingFlashR);

      g.lineCap = 'round';
      for (const seg of ALL_WALLS) {
        const [x1, y1, x2, y2, , kind] = seg;
        if (kind === 'sling') continue;
        g.strokeStyle = kind === 'guide' ? '#2ec4b6' : (kind === 'divider' ? '#ffca3a' : '#ff595e');
        g.lineWidth = kind === 'divider' ? 6 : 4.5;
        g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
        g.strokeStyle = 'rgba(255,243,214,0.45)';
        g.lineWidth = 1.5;
        g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
      }

      // Targets (Multiplier Bank & Multiball Lock)
      for (const tgt of TARGETS) {
        g.save();
        const active = tgt.lit || tgt.flash > 0.1;
        g.fillStyle = active ? (tgt.kind === 'lock' ? '#2ec4b6' : '#ffca3a') : '#2f1a55';
        g.strokeStyle = tgt.kind === 'lock' ? '#2ec4b6' : '#ff595e';
        g.lineWidth = 2.5;
        if (active) { g.shadowColor = g.fillStyle; g.shadowBlur = 16; }
        g.beginPath(); g.arc(tgt.x, tgt.y, tgt.r + tgt.flash * 3, 0, Math.PI * 2); g.fill(); g.stroke();
        g.fillStyle = active ? '#1d1135' : '#fff3d6';
        g.font = tgt.kind === 'lock' ? '900 10px sans-serif' : '900 12px sans-serif';
        g.textAlign = 'center';
        g.fillText(tgt.label, tgt.x, tgt.y + 4);
        g.restore();
      }

      // Pop Bumpers (弹力蘑菇墩)
      for (const bmp of BUMPERS) {
        g.save();
        const scale = 1 + bmp.flash * 0.18;
        g.translate(bmp.x, bmp.y);
        g.scale(scale, scale);
        // Outer glow ring
        g.shadowColor = bmp.color;
        g.shadowBlur = bmp.flash > 0.05 ? 24 : 10;
        g.fillStyle = bmp.color;
        g.beginPath(); g.arc(0, 0, bmp.r, 0, Math.PI * 2); g.fill();
        // Chrome skirt
        g.shadowBlur = 0;
        g.strokeStyle = '#fff3d6';
        g.lineWidth = 3;
        g.beginPath(); g.arc(0, 0, bmp.r - 3, 0, Math.PI * 2); g.stroke();
        // Inner 70s starburst cap
        g.fillStyle = bmp.flash > 0.2 ? '#ffffff' : bmp.rim;
        g.beginPath(); g.arc(0, 0, bmp.r * 0.56, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#1d1135';
        g.font = '900 11px sans-serif';
        g.textAlign = 'center';
        g.fillText(bmp.label, 0, 4);
        g.restore();
      }

      // Spring Plunger (右侧弹簧发射器)
      const plungerTop = 688 + plungerPull * 18;
      g.strokeStyle = '#ffca3a';
      g.lineWidth = 3;
      g.beginPath();
      const coils = 7;
      for (let i = 0; i <= coils; i++) {
        const cy = plungerTop + ((722 - plungerTop) * i) / coils;
        const cx = 411 + (i % 2 === 0 ? -7 : 7);
        if (i === 0) g.moveTo(411, plungerTop);
        else g.lineTo(cx, cy);
      }
      g.stroke();
      g.fillStyle = '#ff595e';
      g.fillRect(401, plungerTop - 7, 20, 9);
      g.fillStyle = '#fff3d6';
      g.fillRect(404, plungerTop - 6, 14, 3);

      // Mechanical Flippers
      for (const f of flippers) {
        g.save();
        g.translate(f.px, f.py);
        g.rotate(f.angle);
        const grad = g.createLinearGradient(0, -f.r, 0, f.r);
        grad.addColorStop(0, '#fff3d6');
        grad.addColorStop(0.5, '#ffca3a');
        grad.addColorStop(1, '#ff595e');
        g.fillStyle = grad;
        g.strokeStyle = '#1d1135';
        g.lineWidth = 2;
        g.beginPath();
        g.arc(0, 0, f.r, Math.PI * 0.5, Math.PI * 1.5);
        g.lineTo(f.len, -f.r * 0.72);
        g.arc(f.len, 0, f.r * 0.72, -Math.PI * 0.5, Math.PI * 0.5);
        g.closePath();
        g.fill();
        g.stroke();
        // Chrome pivot bolt
        g.fillStyle = '#1d1135';
        g.beginPath(); g.arc(0, 0, 4, 0, Math.PI * 2); g.fill();
        g.restore();
      }

      // Chrome Steel Balls & Trails
      for (const b of balls) {
        for (let i = 0; i < b.trail.length; i++) {
          const tr = b.trail[i];
          const alpha = (i / b.trail.length) * (feverTimer > 0 ? 0.45 : 0.22);
          g.fillStyle = feverTimer > 0 ? `rgba(255,202,58,${alpha})` : `rgba(255,243,214,${alpha})`;
          g.beginPath(); g.arc(tr.x, tr.y, BALL_R * (0.4 + 0.55 * (i / b.trail.length)), 0, Math.PI * 2); g.fill();
        }
        const bGrad = g.createRadialGradient(b.x - 3, b.y - 3, 1.5, b.x, b.y, BALL_R);
        bGrad.addColorStop(0, '#ffffff');
        bGrad.addColorStop(0.35, '#e2e8f0');
        bGrad.addColorStop(0.8, '#94a3b8');
        bGrad.addColorStop(1, '#334155');
        g.fillStyle = bGrad;
        g.beginPath(); g.arc(b.x, b.y, BALL_R, 0, Math.PI * 2); g.fill();
      }

      // Particles & Floating Popups
      for (const p of particles) {
        g.globalAlpha = clamp(p.life / p.max, 0, 1);
        g.fillStyle = p.color;
        g.beginPath(); g.arc(p.x, p.y, p.r, 0, Math.PI * 2); g.fill();
      }
      g.globalAlpha = 1;
      for (const pop of popups) {
        g.globalAlpha = clamp(pop.life / 0.85, 0, 1);
        g.fillStyle = pop.color;
        g.font = '900 15px sans-serif';
        g.textAlign = 'center';
        g.fillText(pop.text, pop.x, pop.y);
      }
      g.globalAlpha = 1;

      // Bottom Control Legend + Remaining Balls Indicator
      g.fillStyle = 'rgba(255,243,214,0.72)';
      g.font = '600 11px sans-serif';
      g.textAlign = 'left';
      g.fillText('Z / 左键: 左挡板   M / 右键: 右挡板   空格: 拉杆', 24, 718);
      for (let i = 0; i < Math.min(ballsLeft, 5); i++) {
        g.fillStyle = '#e2e8f0';
        g.beginPath(); g.arc(365 - i * 16, 714, 5, 0, Math.PI * 2); g.fill();
      }

      // Banner Announcement
      if (bannerTimer > 0) {
        g.save();
        g.globalAlpha = clamp(bannerTimer * 1.4, 0, 1);
        g.fillStyle = 'rgba(29,17,53,0.92)';
        g.strokeStyle = '#ffca3a';
        g.lineWidth = 2;
        g.beginPath(); g.roundRect(44, 342, 336, 42, 12); g.fill(); g.stroke();
        g.fillStyle = '#ffca3a';
        g.font = '900 15px sans-serif';
        g.textAlign = 'center';
        g.fillText(bannerText, 212, 368);
        g.restore();
      }

      // Game Over Overlay
      if (gameOver) {
        g.fillStyle = 'rgba(14,7,28,0.84)';
        g.fillRect(14, 14, PW - 28, PH - 28);
        g.strokeStyle = '#ff595e';
        g.lineWidth = 3;
        g.beginPath(); g.roundRect(62, 240, 316, 226, 18); g.fill(); g.stroke();
        g.fillStyle = '#ffca3a';
        g.font = '900 30px sans-serif';
        g.textAlign = 'center';
        g.fillText('GAME OVER', 220, 294);
        g.fillStyle = '#fff3d6';
        g.font = '700 20px sans-serif';
        g.fillText(`最终得分: ${score}`, 220, 340);
        g.fillStyle = '#2ec4b6';
        g.font = '700 15px sans-serif';
        g.fillText(`最高纪录: ${bestScore}`, 220, 372);
        g.fillStyle = '#ff595e';
        g.beginPath(); g.roundRect(136, 400, 168, 42, 10); g.fill();
        g.fillStyle = '#ffffff';
        g.font = '900 16px sans-serif';
        g.fillText('再来一局 (空格)', 220, 427);
      }

      g.restore();
      g.restore();
    }

    // Input Handling: Keyboard + Mouse (Left/Right Flippers + Plunger Drag)
    ctx.onKey((e) => {
      if (['Space', 'ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp'].includes(e.code)) e.preventDefault();
      if (gameOver) {
        if (e.code === 'Space' || e.code === 'Enter') resetGame();
        return;
      }
      if (e.code === 'KeyZ' || e.code === 'ArrowLeft' || e.code === 'ShiftLeft') {
        if (!flippers[0].pressed) {
          flippers[0].pressed = true;
          rotateRollovers(-1);
          ctx.audio.playTone(220, 0.04, 'triangle', 0.16, 360);
        }
      }
      if (e.code === 'KeyM' || e.code === 'Slash' || e.code === 'ArrowRight' || e.code === 'ShiftRight') {
        if (!flippers[1].pressed) {
          flippers[1].pressed = true;
          rotateRollovers(1);
          ctx.audio.playTone(240, 0.04, 'triangle', 0.16, 390);
        }
      }
      if (e.code === 'Space' || e.code === 'ArrowDown') {
        plungerCharging = true;
      }
    }, 'keydown');

    ctx.onKey((e) => {
      if (e.code === 'KeyZ' || e.code === 'ArrowLeft' || e.code === 'ShiftLeft') flippers[0].pressed = false;
      if (e.code === 'KeyM' || e.code === 'Slash' || e.code === 'ArrowRight' || e.code === 'ShiftRight') flippers[1].pressed = false;
      if (e.code === 'Space' || e.code === 'ArrowDown') {
        if (plungerCharging) {
          const pwr = Math.max(0.32, plungerPull);
          plungerCharging = false;
          launchShooterBalls(pwr);
        }
      }
    }, 'keyup');

    const onContext = (e) => e.preventDefault();
    const onPointerDown = (e) => {
      if (gameOver) {
        resetGame();
        return;
      }
      const pt = toField(e.clientX, e.clientY);
      // Right click -> right flipper
      if (e.button === 2) {
        flippers[1].pressed = true;
        rotateRollovers(1);
        ctx.audio.playTone(240, 0.04, 'triangle', 0.16, 390);
        return;
      }
      // Click on right shooter lane -> drag plunger
      if (pt.x >= LANE_X - 8 && pt.y > 500) {
        plungerDragging = true;
        plungerDragStartY = pt.y;
        return;
      }
      // Left click: left half = left flipper (also supports touch on right half = right flipper)
      if (e.pointerType === 'touch' && pt.x > PW * 0.5) {
        flippers[1].pressed = true;
        rotateRollovers(1);
      } else {
        flippers[0].pressed = true;
        rotateRollovers(-1);
      }
      ctx.audio.playTone(220, 0.04, 'triangle', 0.16, 360);
    };

    const onPointerMove = (e) => {
      if (!plungerDragging) return;
      const pt = toField(e.clientX, e.clientY);
      plungerPull = clamp((pt.y - plungerDragStartY) / 70, 0, 1);
    };

    const onPointerUp = (e) => {
      if (plungerDragging) {
        plungerDragging = false;
        launchShooterBalls(Math.max(0.35, plungerPull));
      }
      if (e.button === 2) flippers[1].pressed = false;
      else {
        flippers[0].pressed = false;
        if (e.pointerType === 'touch') flippers[1].pressed = false;
      }
    };

    canvas.addEventListener('contextmenu', onContext);
    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    ctx.addCleanup(() => {
      canvas.removeEventListener('contextmenu', onContext);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    });

    ctx.onResize(() => {
      const sz = hi.resize();
      w = sz.w; h = sz.h;
      computeLayout();
    });

    computeLayout();
    resetGame();

    ctx.raf((dt, t) => {
      if (!gameOver) stepPhysics(dt);

      // Timers & animations
      if (feverTimer > 0) {
        feverTimer = Math.max(0, feverTimer - dt);
        if (feverTimer === 0) updateHud();
      }
      if (ballSaveTimer > 0) ballSaveTimer = Math.max(0, ballSaveTimer - dt);
      if (bannerTimer > 0) bannerTimer = Math.max(0, bannerTimer - dt);
      shake = Math.max(0, shake - dt * 26);
      slingFlashL = Math.max(0, slingFlashL - dt * 5);
      slingFlashR = Math.max(0, slingFlashR - dt * 5);
      for (const bmp of BUMPERS) bmp.flash = Math.max(0, bmp.flash - dt * 4.5);
      for (const tgt of TARGETS) tgt.flash = Math.max(0, tgt.flash - dt * 4);
      for (const ro of ROLLOVERS) ro.cd = Math.max(0, ro.cd - dt);

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 320 * dt;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }
      for (let i = popups.length - 1; i >= 0; i--) {
        const pop = popups[i];
        pop.y -= 38 * dt; pop.life -= dt;
        if (pop.life <= 0) popups.splice(i, 1);
      }

      drawPlayfield(t);
    });

    return {
      destroy() {},
      restart() { resetGame(); },
    };
  },
};
