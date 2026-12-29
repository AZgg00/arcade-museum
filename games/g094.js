// g094: 街头三分投篮 (Graffiti Streetball)
export default {
  id: 'g094',
  mount(container, ctx) {
    const { clamp, lerp, dist, createSeededRng, createHiDPICanvas } = ctx.utils;
    const g = createHiDPICanvas(container);
    const canvas = g.canvas;
    const c = g.ctx;
    canvas.style.touchAction = 'none';
    canvas.style.cursor = 'crosshair';

    const W = 840, H = 520;
    const FLOOR_Y = 468, BALL_R = 17, GRAVITY = 890;
    const RIM_W = 64, BOARD_H = 118;
    const GAME_TIME = 60;
    let cw = g.w, ch = g.h, viewScale = 1, offX = 0, offY = 0;

    // Pre-bake risograph halftone concrete wall texture
    const wallTex = document.createElement('canvas');
    wallTex.width = 96; wallTex.height = 96;
    const wt = wallTex.getContext('2d');
    const rng = createSeededRng(94028);
    wt.fillStyle = '#374151';
    wt.fillRect(0, 0, 96, 96);
    for (let i = 0; i < 420; i++) {
      wt.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(15,23,42,0.08)';
      wt.fillRect(Math.floor(rng() * 96), Math.floor(rng() * 96), 2, 2);
    }
    // Risograph halftone micro-dots
    wt.fillStyle = 'rgba(250, 204, 21, 0.03)';
    for (let y = 4; y < 96; y += 8) {
      for (let x = 4; x < 96; x += 8) {
        wt.beginPath(); wt.arc(x, y, 1.1, 0, Math.PI * 2); wt.fill();
      }
    }
    const wallPattern = c.createPattern(wallTex, 'repeat');

    // 5 Streetball 3-Point Spots (5 balls per rack; 5th ball is 2x Money Ball)
    const SPOTS = [
      { name: '底角三分', x: 255, y: 392 },
      { name: '45° 侧翼', x: 205, y: 374 },
      { name: '弧顶三分', x: 155, y: 386 },
      { name: '远距 LOGO', x: 112, y: 378 },
      { name: '高抛街球位', x: 185, y: 332 },
    ];

    let timeLeft = GAME_TIME, started = false, finished = false;
    let score = 0, made = 0, attempts = 0, streak = 0, bestStreak = 0, swishes = 0;
    let rackIdx = 0, rackBall = 0; // 0..4, where 4 is Money Ball
    let windX = 0, targetWindX = 0, elapsed = 0, shakeT = 0;
    let hoop = { baseX: 690, baseY: 224, x: 690, y: 224, vx: 0, vy: 0, mode: 'static', netKick: 0, netWave: 0 };

    let activeBall = null; // ready or flying ball
    let strayBalls = [];   // settled/bouncing old balls fading out
    let trail = [];
    let particles = [], popups = [];
    let windDust = Array.from({ length: 24 }, () => ({
      x: rng() * W, y: 70 + rng() * 360, len: 14 + rng() * 24, spd: 0.7 + rng() * 0.7,
    }));

    let dragging = false, pointerId = null;
    let dragStart = { x: 0, y: 0 }, dragCur = { x: 0, y: 0 };
    let keyAngle = -0.92, keyPower = 0.76, keyAimVis = 0;

    function updateLayout() {
      cw = g.w; ch = g.h;
      const pad = 10;
      viewScale = Math.min((cw - pad * 2) / W, (ch - pad * 2) / H);
      offX = (cw - W * viewScale) * 0.5;
      offY = (ch - H * viewScale) * 0.5;
    }
    updateLayout();

    function screenToWorld(clientX, clientY) {
      const rect = canvas.getBoundingClientRect();
      return {
        x: (clientX - rect.left - offX) / viewScale,
        y: (clientY - rect.top - offY) / viewScale,
      };
    }

    function pickWind() {
      const tPlayed = GAME_TIME - timeLeft;
      const maxW = tPlayed < 12 ? 32 : tPlayed < 35 ? 85 : 125;
      targetWindX = Math.round((Math.random() * 2 - 1) * maxW);
      if (Math.abs(targetWindX) < 12) targetWindX = 0;
    }

    function spawnReadyBall() {
      const sp = SPOTS[rackIdx % SPOTS.length];
      const isMoney = rackBall === 4;
      activeBall = {
        x: sp.x, y: sp.y, vx: 0, vy: 0, rot: 0, spin: 0,
        state: 'ready', money: isMoney,
        hitRim: false, hitBoard: false, scored: false,
        prevX: sp.x, prevY: sp.y, life: 0,
      };
      trail = [];
    }

    function spawnBurst(x, y, cols, n = 18, spd = 190) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = spd * (0.3 + Math.random() * 0.9);
        particles.push({
          x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40,
          r: 3 + Math.random() * 4.5,
          col: cols[i % cols.length],
          life: 0.45 + Math.random() * 0.45, max: 0.9,
          shape: Math.random() > 0.45 ? 'rect' : 'circle',
        });
      }
    }

    function addPopup(x, y, text, col = '#facc15', big = false) {
      popups.push({ x, y, text, col, big, life: 1.15, max: 1.15 });
    }

    function syncHud() {
      const pct = attempts ? Math.round((made / attempts) * 100) : 0;
      const wLabel = Math.abs(windX) < 8 ? '微风' : `${windX > 0 ? '顺风→' : '←逆风'} ${Math.abs(Math.round(windX / 10))}`;
      const status = !started ? '拖动抛物线开投' : finished ? '比赛结束' : `剩余 ${timeLeft.toFixed(1)}s`;
      ctx.setHudInfo(`${status} · 命中 ${made}/${attempts} (${pct}%) · 连中 ${streak} · ${wLabel}`);
    }

    function computeLaunchVelocity(s, cur) {
      let dx = cur.x - s.x, dy = cur.y - s.y;
      if (dx < 0) { dx = -dx; dy = -dy; } // Support both draw-forward & slingshot pull-back
      const mag = Math.hypot(dx, dy);
      if (mag < 16) return null;
      const scale = 5.45;
      let vx = dx * scale;
      let vy = dy * scale;
      const spd = Math.hypot(vx, vy);
      const maxSpd = 1040;
      if (spd > maxSpd) {
        vx = (vx / spd) * maxSpd;
        vy = (vy / spd) * maxSpd;
      }
      if (vy > -110) vy = -110;
      if (vx < 130) vx = 130;
      return { vx, vy };
    }

    function launchBall(vx, vy) {
      if (!activeBall || activeBall.state !== 'ready' || finished) return;
      if (!started) { started = true; }
      activeBall.vx = vx;
      activeBall.vy = vy;
      activeBall.spin = -vx * 0.015;
      activeBall.state = 'flying';
      activeBall.life = 0;
      attempts++;
      ctx.audio.sfx('jump', 'paper');
      spawnBurst(activeBall.x, activeBall.y, ['#facc15', '#f97316'], 6, 80);
      syncHud();
    }

    function advanceRack() {
      if (activeBall) {
        strayBalls.push({ ...activeBall, alpha: 0.75 });
        if (strayBalls.length > 4) strayBalls.shift();
      }
      if (timeLeft <= 0) {
        activeBall = null;
        finishGame();
        return;
      }
      rackBall++;
      if (rackBall >= 5) {
        rackBall = 0;
        rackIdx++;
      }
      if (attempts % 3 === 0) pickWind();
      spawnReadyBall();
      syncHud();
    }

    function finishGame() {
      if (finished) return;
      finished = true;
      ctx.reportScore(score);
      ctx.reportState(score >= 30 ? 'won' : 'gameover');
      ctx.audio.sfx(score >= 30 ? 'win' : 'bell', 'default');
      syncHud();
    }

    function collidePoint(b, px, py, rest = 0.68, mvx = 0, mvy = 0) {
      const dx = b.x - px, dy = b.y - py;
      const d = Math.hypot(dx, dy);
      const minD = BALL_R + 4;
      if (d < minD && d > 1e-4) {
        const nx = dx / d, ny = dy / d;
        b.x = px + nx * minD;
        b.y = py + ny * minD;
        const rvx = b.vx - mvx, rvy = b.vy - mvy;
        const vn = rvx * nx + rvy * ny;
        if (vn < 0) {
          b.vx -= (1 + rest) * vn * nx;
          b.vy -= (1 + rest) * vn * ny;
          b.spin += (nx * rvy - ny * rvx) * 0.012;
          return true;
        }
      }
      return false;
    }

    function stepBall(b, dt, isPrimary) {
      const STEPS = 5;
      const sdt = dt / STEPS;
      const rimLeft = hoop.x - RIM_W / 2;
      const rimRight = hoop.x + RIM_W / 2;
      const rimY = hoop.y;
      const boardX = rimRight + 7;
      const boardTop = rimY - BOARD_H + 24;
      const boardBot = rimY + 24;

      for (let s = 0; s < STEPS; s++) {
        b.prevX = b.x; b.prevY = b.y;
        b.vx += windX * sdt;
        b.vy += GRAVITY * sdt;
        b.x += b.vx * sdt;
        b.y += b.vy * sdt;
        b.rot += b.spin * sdt;

        // Backboard vertical front face collision
        if (b.y > boardTop - BALL_R && b.y < boardBot + BALL_R) {
          if (b.x + BALL_R > boardX && b.prevX + BALL_R <= boardX + 12 && b.vx > hoop.vx) {
            b.x = boardX - BALL_R;
            b.vx = hoop.vx - (b.vx - hoop.vx) * 0.72;
            b.vy *= 0.92;
            b.hitBoard = true;
            if (isPrimary) {
              ctx.audio.sfx('click', 'wood');
              spawnBurst(boardX, b.y, ['#fef08a', '#ffffff'], 5, 75);
            }
          }
        }
        // Backboard top corner
        if (collidePoint(b, boardX + 4, boardTop, 0.72, hoop.vx, hoop.vy)) {
          b.hitBoard = true;
          if (isPrimary) ctx.audio.sfx('click', 'wood');
        }

        // Rim front & back endpoints
        if (collidePoint(b, rimLeft, rimY, 0.65, hoop.vx, hoop.vy)) {
          b.hitRim = true;
          if (isPrimary) {
            ctx.audio.sfx('rim', 'default');
            spawnBurst(rimLeft, rimY, ['#f97316', '#facc15'], 4, 70);
          }
        }
        if (collidePoint(b, rimRight, rimY, 0.65, hoop.vx, hoop.vy)) {
          b.hitRim = true;
          if (isPrimary) {
            ctx.audio.sfx('rim', 'default');
            spawnBurst(rimRight, rimY, ['#f97316', '#facc15'], 4, 70);
          }
        }

        // Net funnel dampening once passing through hoop
        if (b.scored && b.y > rimY && b.y < rimY + 56 && b.x > rimLeft && b.x < rimRight) {
          b.vx = lerp(b.vx, hoop.vx, 0.14);
        }

        // Score plane check (passing downward cleanly between rimLeft & rimRight)
        if (isPrimary && !b.scored && b.vy > 0 && b.prevY < rimY + 4 && b.y >= rimY + 4) {
          if (b.x > rimLeft + 7 && b.x < rimRight - 7) {
            b.scored = true;
            made++;
            streak++;
            bestStreak = Math.max(bestStreak, streak);
            const isSwish = !b.hitRim && !b.hitBoard;
            const isBank = !b.hitRim && b.hitBoard;
            if (isSwish) swishes++;
            const basePts = b.money ? 6 : 3;
            const swishPts = isSwish ? 2 : isBank ? 1 : 0;
            const streakBonus = streak >= 3 ? Math.min(4, streak - 1) : streak === 2 ? 1 : 0;
            const gained = basePts + swishPts + streakBonus;
            score += gained;
            ctx.reportScore(score);

            hoop.netKick = isSwish ? 1.35 : 0.8;
            hoop.netWave = 0;
            shakeT = isSwish ? 0.22 : 0.1;

            if (isSwish) {
              ctx.audio.sfx('score', 'default');
              ctx.audio.playNoise(0.14, 0.24, 1500, 5200); // crisp net swish!
              spawnBurst(hoop.x, rimY + 18, ['#facc15', '#f97316', '#ffffff'], 24, 220);
              addPopup(hoop.x, rimY - 26, `空心刷网! +${gained}`, '#facc15', true);
            } else if (isBank) {
              ctx.audio.sfx('score', 'default');
              spawnBurst(hoop.x, rimY + 14, ['#f97316', '#fde047'], 16, 165);
              addPopup(hoop.x, rimY - 22, `打板进框! +${gained}`, '#fb923c', true);
            } else {
              ctx.audio.sfx('coin', 'default');
              spawnBurst(hoop.x, rimY + 14, ['#f97316', '#ffffff'], 12, 140);
              addPopup(hoop.x, rimY - 20, `${b.money ? '花球命中!' : '三分命中!'} +${gained}`, '#facc15', false);
            }
            if (streak >= 3) {
              addPopup(hoop.x - 10, rimY - 54, `🔥 ${streak} 连中暴走!`, '#f97316', true);
            }
            syncHud();
          }
        }

        // Floor bounce
        if (b.y + BALL_R > FLOOR_Y) {
          b.y = FLOOR_Y - BALL_R;
          if (Math.abs(b.vy) > 90) {
            b.vy = -b.vy * 0.58;
            b.vx *= 0.84;
            b.spin = b.vx * 0.025;
            if (isPrimary) ctx.audio.sfx('drum', 'default');
          } else {
            b.vy = 0;
            b.vx *= 0.86;
          }
        }
      }
    }

    // Pointer Events
    function onPointerDown(e) {
      if (finished) { restart(); return; }
      if (!activeBall || activeBall.state !== 'ready') return;
      dragging = true;
      pointerId = e.pointerId;
      dragStart = screenToWorld(e.clientX, e.clientY);
      dragCur = { ...dragStart };
      canvas.setPointerCapture?.(e.pointerId);
    }
    function onPointerMove(e) {
      if (!dragging || e.pointerId !== pointerId) return;
      dragCur = screenToWorld(e.clientX, e.clientY);
    }
    function onPointerUp(e) {
      if (!dragging || e.pointerId !== pointerId) return;
      dragging = false;
      pointerId = null;
      const v = computeLaunchVelocity(dragStart, dragCur);
      if (v) launchBall(v.vx, v.vy);
    }
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);
    ctx.addCleanup(() => {
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
    });

    ctx.onKey((e) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', ' '].includes(e.key)) e.preventDefault();
      if (finished && (e.key === ' ' || e.key === 'Enter')) { restart(); return; }
      if (!activeBall || activeBall.state !== 'ready') return;
      if (e.key === 'ArrowUp' || e.key === 'w') { keyAngle = clamp(keyAngle - 0.05, -1.35, -0.42); keyAimVis = 2.5; }
      if (e.key === 'ArrowDown' || e.key === 's') { keyAngle = clamp(keyAngle + 0.05, -1.35, -0.42); keyAimVis = 2.5; }
      if (e.key === 'ArrowRight' || e.key === 'd') { keyPower = clamp(keyPower + 0.04, 0.35, 1.0); keyAimVis = 2.5; }
      if (e.key === 'ArrowLeft' || e.key === 'a') { keyPower = clamp(keyPower - 0.04, 0.35, 1.0); keyAimVis = 2.5; }
      if (e.key === ' ' || e.key === 'Enter') {
        keyAimVis = 0;
        const spd = keyPower * 960;
        launchBall(Math.cos(keyAngle) * spd, Math.sin(keyAngle) * spd);
      }
    });

    ctx.onResize(() => {
      const s = g.resize();
      g.w = s.w; g.h = s.h;
      updateLayout();
    });

    function drawBasketball(b, alpha = 1) {
      c.save();
      c.globalAlpha = alpha;
      c.translate(b.x, b.y);
      // Hot streak glow
      if (streak >= 3 && b === activeBall) {
        const gGlow = c.createRadialGradient(0, 0, BALL_R * 0.5, 0, 0, BALL_R * 1.9);
        gGlow.addColorStop(0, 'rgba(250, 204, 21, 0.65)');
        gGlow.addColorStop(1, 'rgba(249, 115, 22, 0)');
        c.fillStyle = gGlow;
        c.beginPath(); c.arc(0, 0, BALL_R * 1.9, 0, Math.PI * 2); c.fill();
      }
      c.rotate(b.rot);
      // Base sphere
      const base = b.money ? '#facc15' : '#f97316';
      const shade = b.money ? '#ea580c' : '#c2410c';
      const grad = c.createRadialGradient(-5, -6, 2, 0, 0, BALL_R);
      grad.addColorStop(0, b.money ? '#fef9c3' : '#fdba74');
      grad.addColorStop(0.55, base);
      grad.addColorStop(1, shade);
      c.fillStyle = grad;
      c.beginPath(); c.arc(0, 0, BALL_R, 0, Math.PI * 2); c.fill();
      if (b.money) {
        // Tricolor streetball stripe
        c.save();
        c.beginPath(); c.arc(0, 0, BALL_R, 0, Math.PI * 2); c.clip();
        c.fillStyle = '#374151';
        c.fillRect(-BALL_R, -5, BALL_R * 2, 10);
        c.fillStyle = '#f97316';
        c.fillRect(-5, -BALL_R, 10, BALL_R * 2);
        c.restore();
      }
      // Classic seams
      c.strokeStyle = '#1f2937';
      c.lineWidth = 1.8;
      c.beginPath();
      c.arc(0, 0, BALL_R - 0.5, 0, Math.PI * 2);
      c.moveTo(-BALL_R, 0); c.lineTo(BALL_R, 0);
      c.moveTo(0, -BALL_R); c.lineTo(0, BALL_R);
      c.stroke();
      c.beginPath();
      c.arc(-BALL_R * 0.72, 0, BALL_R * 0.62, -0.95, 0.95);
      c.stroke();
      c.beginPath();
      c.arc(BALL_R * 0.72, 0, BALL_R * 0.62, Math.PI - 0.95, Math.PI + 0.95);
      c.stroke();
      c.restore();
    }

    function drawNet(rimLeft, rimRight, rimY) {
      const strands = 7;
      const netH = 54;
      const wave = Math.sin(hoop.netWave * 16) * hoop.netKick * 15;
      const flare = hoop.netKick * 8;
      c.save();
      c.strokeStyle = 'rgba(248, 250, 252, 0.88)';
      c.lineWidth = 2;
      const topPts = [], midPts = [], botPts = [];
      for (let i = 0; i <= strands; i++) {
        const t = i / strands;
        const tx = lerp(rimLeft + 3, rimRight - 3, t);
        const mx = lerp(rimLeft + 10 - flare, rimRight - 10 + flare, t) + wave * 0.55;
        const bx = lerp(rimLeft + 15 - flare * 0.6, rimRight - 15 + flare * 0.6, t) + wave;
        topPts.push([tx, rimY + 2]);
        midPts.push([mx, rimY + netH * 0.5]);
        botPts.push([bx, rimY + netH]);
      }
      for (let i = 0; i < strands; i++) {
        c.beginPath();
        c.moveTo(topPts[i][0], topPts[i][1]); c.lineTo(midPts[i + 1][0], midPts[i + 1][1]);
        c.lineTo(botPts[i][0], botPts[i][1]);
        c.moveTo(topPts[i + 1][0], topPts[i + 1][1]); c.lineTo(midPts[i][0], midPts[i][1]);
        c.lineTo(botPts[i + 1][0], botPts[i + 1][1]);
        c.stroke();
      }
      c.restore();
    }

    function drawBackground() {
      // Concrete street wall with risograph pattern
      c.fillStyle = wallPattern || '#374151';
      c.fillRect(0, 0, W, FLOOR_Y);

      // Subtle concrete slab seams
      c.strokeStyle = 'rgba(17, 24, 39, 0.28)';
      c.lineWidth = 2;
      for (let x = 140; x < W; x += 140) {
        c.beginPath(); c.moveTo(x, 0); c.lineTo(x, FLOOR_Y); c.stroke();
      }
      c.beginPath(); c.moveTo(0, 250); c.lineTo(W, 250); c.stroke();

      // Street stencil graffiti mural (risograph orange/yellow offset)
      c.save();
      c.translate(295, 195);
      c.rotate(-0.08);
      c.font = '900 84px Impact, system-ui, sans-serif';
      c.textAlign = 'center';
      c.fillStyle = 'rgba(249, 115, 22, 0.16)';
      c.fillText('STREET 3PT', 5, 5);
      c.fillStyle = 'rgba(250, 204, 21, 0.16)';
      c.fillText('STREET 3PT', 0, 0);
      c.strokeStyle = 'rgba(250, 204, 21, 0.18)';
      c.lineWidth = 2;
      c.strokeText('STREET 3PT', -3, -3);
      // Stencil crown doodle above text
      c.fillStyle = 'rgba(249, 115, 22, 0.22)';
      c.beginPath();
      c.moveTo(-42, -78); c.lineTo(-32, -104); c.lineTo(-10, -86); c.lineTo(0, -112);
      c.lineTo(12, -86); c.lineTo(34, -104); c.lineTo(42, -78); c.closePath(); c.fill();
      c.restore();

      // Chain-link fence lower band
      c.save();
      c.strokeStyle = 'rgba(203, 213, 225, 0.08)';
      c.lineWidth = 1;
      for (let x = -40; x < W + 40; x += 22) {
        c.beginPath();
        c.moveTo(x, 295); c.lineTo(x + 95, FLOOR_Y);
        c.moveTo(x + 95, 295); c.lineTo(x, FLOOR_Y);
        c.stroke();
      }
      c.strokeStyle = 'rgba(148, 163, 184, 0.22)';
      c.lineWidth = 3;
      c.beginPath(); c.moveTo(0, 295); c.lineTo(W, 295); c.stroke();
      c.restore();

      // Asphalt street court floor + chalk 3-point lines
      c.fillStyle = '#1f2937';
      c.fillRect(0, FLOOR_Y, W, H - FLOOR_Y);
      c.fillStyle = '#facc15';
      c.fillRect(0, FLOOR_Y, W, 4);
      // Painted key stripes on floor
      c.strokeStyle = 'rgba(249, 115, 22, 0.45)';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(540, FLOOR_Y + 4); c.lineTo(495, H);
      c.moveTo(285, FLOOR_Y + 4); c.lineTo(220, H);
      c.stroke();

      // Wind streaks drifting across court
      if (Math.abs(windX) > 6) {
        c.strokeStyle = 'rgba(250, 204, 21, 0.25)';
        c.lineWidth = 1.5;
        for (const d of windDust) {
          const dir = Math.sign(windX);
          c.beginPath(); c.moveTo(d.x, d.y); c.lineTo(d.x + dir * d.len, d.y); c.stroke();
        }
      }
    }

    function drawHoopBack() {
      const rimLeft = hoop.x - RIM_W / 2;
      const rimRight = hoop.x + RIM_W / 2;
      const rimY = hoop.y;
      const boardX = rimRight + 7;
      const boardTop = rimY - BOARD_H + 24;

      // Moving track rail (when moving phase active)
      if (hoop.mode !== 'static') {
        c.strokeStyle = 'rgba(250, 204, 21, 0.35)';
        c.setLineDash([6, 6]);
        c.lineWidth = 3;
        c.beginPath();
        c.moveTo(hoop.baseX + RIM_W / 2 + 12, hoop.baseY - 75);
        c.lineTo(hoop.baseX + RIM_W / 2 + 12, hoop.baseY + 75);
        c.stroke();
        c.setLineDash([]);
      }

      // Steel stanchion pole
      c.fillStyle = '#111827';
      c.fillRect(boardX + 16, boardTop + 40, 16, FLOOR_Y - (boardTop + 40));
      c.fillStyle = '#4b5563';
      c.fillRect(boardX + 19, boardTop + 40, 5, FLOOR_Y - (boardTop + 40));
      // Support arm
      c.fillStyle = '#1f2937';
      c.fillRect(boardX + 6, rimY - 12, 18, 12);

      // Backboard (street acrylic + bold orange outline & shooter's square)
      c.fillStyle = 'rgba(241, 245, 249, 0.16)';
      c.fillRect(boardX - 2, boardTop, 11, BOARD_H);
      c.fillStyle = '#f8fafc';
      c.fillRect(boardX, boardTop, 8, BOARD_H);
      c.fillStyle = '#f97316';
      c.fillRect(boardX - 1, boardTop, 10, 5);
      c.fillRect(boardX - 1, boardTop + BOARD_H - 5, 10, 5);
      c.fillRect(boardX - 1, rimY - 26, 3, 28);

      // Back rim bar
      c.strokeStyle = '#c2410c';
      c.lineWidth = 5;
      c.beginPath(); c.moveTo(rimLeft, rimY); c.lineTo(rimRight + 6, rimY); c.stroke();
    }

    function drawHoopFront() {
      const rimLeft = hoop.x - RIM_W / 2;
      const rimRight = hoop.x + RIM_W / 2;
      const rimY = hoop.y;
      drawNet(rimLeft, rimRight, rimY);
      // Front orange iron rim + rivet shine
      c.strokeStyle = '#f97316';
      c.lineWidth = 6.5;
      c.lineCap = 'round';
      c.beginPath(); c.moveTo(rimLeft, rimY); c.lineTo(rimRight, rimY); c.stroke();
      c.fillStyle = '#facc15';
      c.beginPath(); c.arc(rimLeft, rimY, 3.2, 0, Math.PI * 2); c.arc(rimRight, rimY, 3.2, 0, Math.PI * 2); c.fill();
    }

    function drawHudCards() {
      // Top-left zine-taped score & clock card
      const drawZineCard = (x, y, w, h, tilt = 0) => {
        c.save();
        c.translate(x + w / 2, y + h / 2);
        c.rotate(tilt);
        c.fillStyle = '#111827';
        c.fillRect(-w / 2 + 4, -h / 2 + 4, w, h);
        c.fillStyle = '#fefce8';
        c.fillRect(-w / 2, -h / 2, w, h);
        c.strokeStyle = '#1f2937';
        c.lineWidth = 2.5;
        c.strokeRect(-w / 2, -h / 2, w, h);
        c.restore();
      };

      // Shot clock card
      drawZineCard(18, 16, 134, 62, -0.02);
      c.fillStyle = '#374151';
      c.font = '800 11px system-ui, sans-serif';
      c.textAlign = 'left';
      c.fillText('倒计时 CLOCK', 30, 34);
      c.fillStyle = timeLeft <= 10 ? '#dc2626' : '#f97316';
      c.font = '900 30px Impact, system-ui, sans-serif';
      c.fillText(`${timeLeft.toFixed(1)}s`, 30, 66);

      // Score & Streak card
      drawZineCard(166, 16, 152, 62, 0.015);
      c.fillStyle = '#374151';
      c.font = '800 11px system-ui, sans-serif';
      c.fillText(`得分 SCORE  ·  ${SPOTS[rackIdx % SPOTS.length].name}`, 178, 34);
      c.fillStyle = '#111827';
      c.font = '900 28px Impact, system-ui, sans-serif';
      c.fillText(`${score} 分`, 178, 65);
      if (streak >= 2) {
        c.fillStyle = '#f97316';
        c.font = '900 14px system-ui, sans-serif';
        c.fillText(`🔥x${streak}`, 265, 62);
      }

      // Wind pennant badge
      drawZineCard(334, 16, 150, 62, -0.01);
      c.fillStyle = '#374151';
      c.font = '800 11px system-ui, sans-serif';
      c.fillText('街头风速 WIND', 346, 34);
      const wLvl = Math.abs(Math.round(windX / 10));
      c.fillStyle = wLvl === 0 ? '#4b5563' : '#f97316';
      c.font = '800 16px system-ui, sans-serif';
      const arrow = wLvl === 0 ? '无风 0' : windX > 0 ? `顺风 ➔ ${wLvl}` : `⬅ 逆风 ${wLvl}`;
      c.fillText(arrow, 346, 61);

      // Ball Rack Indicator (5 balls: 4 orange + 1 Money Ball)
      const rx = 508, ry = 46;
      c.fillStyle = 'rgba(17, 24, 39, 0.72)';
      c.beginPath(); c.roundRect(rx - 14, 18, 174, 56, 8); c.fill();
      c.fillStyle = '#facc15';
      c.font = '700 11px system-ui, sans-serif';
      c.fillText('本架球序 (末球花球2×)', rx - 4, 34);
      for (let i = 0; i < 5; i++) {
        const bx = rx + 6 + i * 31;
        const used = i < rackBall;
        const cur = i === rackBall;
        c.globalAlpha = used ? 0.25 : 1;
        c.fillStyle = i === 4 ? '#facc15' : '#f97316';
        c.beginPath(); c.arc(bx, ry + 11, cur ? 10 : 8, 0, Math.PI * 2); c.fill();
        if (cur) {
          c.strokeStyle = '#ffffff';
          c.lineWidth = 2;
          c.stroke();
        }
      }
      c.globalAlpha = 1;
    }

    function drawAimPreview(vx, vy) {
      if (!activeBall) return;
      let px = activeBall.x, py = activeBall.y, pvx = vx, pvy = vy;
      c.save();
      for (let i = 1; i <= 15; i++) {
        const dt = 0.035;
        pvy += GRAVITY * dt;
        px += pvx * dt;
        py += pvy * dt;
        const a = 1 - i / 16;
        c.fillStyle = activeBall.money ? `rgba(250, 204, 21, ${a})` : `rgba(249, 115, 22, ${a})`;
        c.beginPath(); c.arc(px, py, 2.5 + a * 3.5, 0, Math.PI * 2); c.fill();
      }
      c.restore();
    }

    function render() {
      c.fillStyle = '#1f2937';
      c.fillRect(0, 0, cw, ch);
      c.save();
      const sx = shakeT > 0 ? (Math.random() - 0.5) * 8 : 0;
      const sy = shakeT > 0 ? (Math.random() - 0.5) * 8 : 0;
      c.translate(offX + sx, offY + sy);
      c.scale(viewScale, viewScale);

      drawBackground();
      drawHoopBack();

      // Spot marker chalk circle
      const sp = SPOTS[rackIdx % SPOTS.length];
      c.strokeStyle = 'rgba(250, 204, 21, 0.55)';
      c.lineWidth = 2;
      c.beginPath(); c.ellipse(sp.x, FLOOR_Y + 14, 26, 7, 0, 0, Math.PI * 2); c.stroke();

      // Aim trajectory preview
      if (activeBall && activeBall.state === 'ready') {
        if (dragging) {
          const v = computeLaunchVelocity(dragStart, dragCur);
          if (v) drawAimPreview(v.vx, v.vy);
        } else if (keyAimVis > 0) {
          const spd = keyPower * 960;
          drawAimPreview(Math.cos(keyAngle) * spd, Math.sin(keyAngle) * spd);
        } else if (!started) {
          // Gentle onboarding cue
          c.fillStyle = 'rgba(250, 204, 21, 0.92)';
          c.font = '800 14px system-ui, sans-serif';
          c.textAlign = 'center';
          c.fillText('↗ 拖动绘制抛物线松手投篮', activeBall.x + 48, activeBall.y - 36 + Math.sin(elapsed * 4) * 4);
        }
      }

      // Flight trail
      if (trail.length > 1) {
        c.save();
        for (let i = 1; i < trail.length; i++) {
          const a = i / trail.length;
          c.strokeStyle = streak >= 3
            ? `rgba(250, 204, 21, ${a * 0.72})`
            : `rgba(249, 115, 22, ${a * 0.45})`;
          c.lineWidth = 3 + a * (streak >= 3 ? 12 : 7);
          c.lineCap = 'round';
          c.beginPath();
          c.moveTo(trail[i - 1].x, trail[i - 1].y);
          c.lineTo(trail[i].x, trail[i].y);
          c.stroke();
        }
        c.restore();
      }

      // Stray fading balls & active ball
      for (const sb of strayBalls) drawBasketball(sb, sb.alpha);
      if (activeBall) {
        // Ground shadow
        const hRatio = clamp(1 - (FLOOR_Y - activeBall.y) / 420, 0.25, 1);
        c.fillStyle = `rgba(15, 23, 42, ${0.42 * hRatio})`;
        c.beginPath(); c.ellipse(activeBall.x, FLOOR_Y + 6, BALL_R * 1.1 * hRatio, 5 * hRatio, 0, 0, Math.PI * 2); c.fill();
        drawBasketball(activeBall, 1);
      }

      drawHoopFront();

      // Particles
      for (const p of particles) {
        c.globalAlpha = clamp(p.life / p.max, 0, 1);
        c.fillStyle = p.col;
        if (p.shape === 'rect') c.fillRect(p.x - p.r / 2, p.y - p.r / 2, p.r, p.r);
        else { c.beginPath(); c.arc(p.x, p.y, p.r, 0, Math.PI * 2); c.fill(); }
      }
      c.globalAlpha = 1;

      // Floating comic popups
      for (const pop of popups) {
        const a = clamp(pop.life / pop.max, 0, 1);
        c.save();
        c.globalAlpha = a;
        c.font = `${pop.big ? '900 22px' : '800 17px'} system-ui, sans-serif`;
        c.textAlign = 'center';
        c.lineWidth = 4;
        c.strokeStyle = '#111827';
        c.strokeText(pop.text, pop.x, pop.y);
        c.fillStyle = pop.col;
        c.fillText(pop.text, pop.x, pop.y);
        c.restore();
      }

      drawHudCards();

      // End-of-game zine poster summary
      if (finished) {
        c.fillStyle = 'rgba(17, 24, 39, 0.78)';
        c.fillRect(0, 0, W, H);
        c.save();
        c.fillStyle = '#111827';
        c.fillRect(W / 2 - 208, 108, 424, 308);
        c.fillStyle = '#fefce8';
        c.fillRect(W / 2 - 216, 100, 424, 308);
        c.strokeStyle = '#f97316';
        c.lineWidth = 5;
        c.strokeRect(W / 2 - 216, 100, 424, 308);

        const pct = attempts ? Math.round((made / attempts) * 100) : 0;
        const title = score >= 60 ? '🏆 街头三分王' : score >= 36 ? '🔥 球场神射手' : '🏀 终场哨响';
        c.fillStyle = '#111827';
        c.font = '900 30px system-ui, sans-serif';
        c.textAlign = 'center';
        c.fillText(title, W / 2 - 4, 152);

        c.fillStyle = '#f97316';
        c.font = '900 44px Impact, system-ui, sans-serif';
        c.fillText(`${score} 分`, W / 2 - 4, 212);

        c.fillStyle = '#374151';
        c.font = '700 15px system-ui, sans-serif';
        c.fillText(`命中 ${made}/${attempts} (${pct}%)   ·   空心刷网 ${swishes}   ·   最长连中 ${bestStreak}`, W / 2 - 4, 256);
        c.fillStyle = '#6b7280';
        c.font = '600 13px system-ui, sans-serif';
        c.fillText(`历史最高分：${Math.max(score, ctx.getBestScore())} 分`, W / 2 - 4, 286);

        c.fillStyle = '#f97316';
        c.fillRect(W / 2 - 112, 322, 216, 48);
        c.strokeStyle = '#111827';
        c.lineWidth = 3;
        c.strokeRect(W / 2 - 112, 322, 216, 48);
        c.fillStyle = '#fefce8';
        c.font = '900 16px system-ui, sans-serif';
        c.fillText('点击或按空格再来一局', W / 2 - 4, 352);
        c.restore();
      }

      c.restore();
    }

    ctx.raf((dt) => {
      elapsed += dt;
      if (shakeT > 0) shakeT = Math.max(0, shakeT - dt);
      if (keyAimVis > 0) keyAimVis = Math.max(0, keyAimVis - dt);

      windX = lerp(windX, targetWindX, clamp(dt * 3, 0, 1));
      for (const d of windDust) {
        d.x += windX * 1.45 * d.spd * dt;
        if (d.x > W + 30) d.x = -30;
        if (d.x < -30) d.x = W + 30;
      }

      // Countdown & hoop movement phases
      if (started && !finished) {
        const prevSec = Math.ceil(timeLeft);
        timeLeft = Math.max(0, timeLeft - dt);
        if (timeLeft <= 5 && Math.ceil(timeLeft) < prevSec && timeLeft > 0) {
          ctx.audio.sfx('click', 'retro');
        }
        const tPlayed = GAME_TIME - timeLeft;
        const oldX = hoop.x, oldY = hoop.y;
        let tx = hoop.baseX, ty = hoop.baseY;
        if (tPlayed < 15 && score < 9) {
          hoop.mode = 'static';
        } else if (tPlayed < 38) {
          hoop.mode = 'vertical';
          ty = hoop.baseY + Math.sin(elapsed * 1.55) * 44;
        } else {
          hoop.mode = 'dynamic';
          tx = hoop.baseX + Math.sin(elapsed * 1.2) * 32;
          ty = hoop.baseY + Math.sin(elapsed * 2.05) * 42;
        }
        hoop.x = lerp(hoop.x, tx, clamp(dt * 6, 0, 1));
        hoop.y = lerp(hoop.y, ty, clamp(dt * 6, 0, 1));
        hoop.vx = (hoop.x - oldX) / dt;
        hoop.vy = (hoop.y - oldY) / dt;

        // End immediately when clock hits 0 if no ball is in mid-air
        if (timeLeft <= 0 && (!activeBall || activeBall.state === 'ready')) {
          finishGame();
        }
      }

      // Net wave damping
      if (hoop.netKick > 0.01) {
        hoop.netWave += dt;
        hoop.netKick *= Math.exp(-3.2 * dt);
      } else {
        hoop.netKick = 0;
      }

      // Active ball simulation
      if (activeBall && activeBall.state === 'flying') {
        activeBall.life += dt;
        stepBall(activeBall, dt, true);
        trail.push({ x: activeBall.x, y: activeBall.y });
        if (trail.length > 18) trail.shift();

        const outOfBounds = activeBall.x > W + 45 || activeBall.x < -45 || activeBall.life > 3.2;
        const settledOnFloor = activeBall.y >= FLOOR_Y - BALL_R - 1 && Math.abs(activeBall.vy) < 28 && activeBall.life > 0.85;
        const scoredAndDropped = activeBall.scored && activeBall.y > hoop.y + 115;

        if (outOfBounds || settledOnFloor || scoredAndDropped) {
          if (!activeBall.scored) {
            streak = 0;
            addPopup(clamp(activeBall.x, 120, W - 120), Math.min(activeBall.y - 20, FLOOR_Y - 40), '惜败打铁', '#94a3b8', false);
          }
          advanceRack();
        }
      }

      // Stray balls fade out gracefully
      for (let i = strayBalls.length - 1; i >= 0; i--) {
        const sb = strayBalls[i];
        stepBall(sb, dt, false);
        sb.alpha -= dt * 0.48;
        if (sb.alpha <= 0) strayBalls.splice(i, 1);
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.vy += 320 * dt;
        p.x += p.vx * dt; p.y += p.vy * dt;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }
      for (let i = popups.length - 1; i >= 0; i--) {
        const pop = popups[i];
        pop.y -= 36 * dt;
        pop.life -= dt;
        if (pop.life <= 0) popups.splice(i, 1);
      }

      if (started && !finished) syncHud();
      render();
    });

    function restart() {
      timeLeft = GAME_TIME;
      started = false;
      finished = false;
      score = 0; made = 0; attempts = 0; streak = 0; bestStreak = 0; swishes = 0;
      rackIdx = 0; rackBall = 0;
      windX = 0; targetWindX = 0;
      hoop = { baseX: 690, baseY: 224, x: 690, y: 224, vx: 0, vy: 0, mode: 'static', netKick: 0, netWave: 0 };
      strayBalls = []; trail = []; particles = []; popups = [];
      ctx.reportScore(0);
      ctx.reportState('playing');
      spawnReadyBall();
      syncHud();
    }

    restart();
    return {
      restart,
      destroy() {},
    };
  },
};
