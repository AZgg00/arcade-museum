// p040 (#148) 双人课桌弹瓶盖足球 (2P Flick Bottle-Cap Soccer)
// Visual Style: 怀旧教室课桌木纹 | Palette: ['#d7b485', '#dc2626', '#2563eb']

export default {
  id: 'p040',
  mount(container, ctx) {
    const { clamp, lerp, dist } = ctx.utils;
    const screen = ctx.utils.createHiDPICanvas(container);
    const { canvas, ctx: g } = screen;
    canvas.style.touchAction = 'none';
    let W = screen.w;
    let H = screen.h;

    const WIN_GOALS = 3;
    const keys = new Set();

    let pitch = { x: 80, y: 74, w: 600, h: 360, goalH: 120, goalTop: 194, goalBot: 314 };
    let goalPosts = [];
    let phase = 'title'; // 'title' | 'aim' | 'moving' | 'goal' | 'over'
    let turn = 1; // 1 = P1 Red, 2 = P2 Blue
    let scores = [0, 0];
    let selectedIdx = 0; // 0..2 within active team
    let aimAngle = 0;
    let charging = false;
    let chargeVal = 0;
    let chargeDir = 1;
    let dragState = null; // { cap, sx, sy, cx, cy }
    let moveTimer = 0;
    let goalTimer = 0;
    let goalBanner = '';
    let goalColor = '#dc2626';
    let lastKickTeam = 1;
    let shake = 0;
    let time = 0;
    let winnerText = '';

    let caps = [];
    let ball = null;
    let trail = [];
    let particles = [];
    let popups = [];

    function computePitch() {
      const topPad = 68;
      const botPad = 30;
      const sidePad = clamp(W * 0.09, 54, 96);
      const pw = Math.max(240, W - sidePad * 2);
      const ph = Math.max(180, H - topPad - botPad);
      const goalH = clamp(ph * 0.36, 92, 152);
      const goalTop = topPad + (ph - goalH) * 0.5;
      const goalBot = goalTop + goalH;
      pitch = { x: sidePad, y: topPad, w: pw, h: ph, goalH, goalTop, goalBot };
      goalPosts = [
        { x: pitch.x, y: goalTop, r: 7 },
        { x: pitch.x, y: goalBot, r: 7 },
        { x: pitch.x + pitch.w, y: goalTop, r: 7 },
        { x: pitch.x + pitch.w, y: goalBot, r: 7 },
      ];
    }

    function capRadius() {
      return clamp(Math.min(pitch.w, pitch.h) * 0.056, 17, 25);
    }

    function ballRadius() {
      return clamp(Math.min(pitch.w, pitch.h) * 0.032, 10, 14);
    }

    function setupKickoff(kickTeam) {
      const r = capRadius();
      const br = ballRadius();
      const cx = pitch.x + pitch.w * 0.5;
      const cy = pitch.y + pitch.h * 0.5;
      const dx1 = pitch.w * 0.37;
      const dx2 = pitch.w * 0.2;
      const dy2 = pitch.h * 0.24;

      caps = [
        // P1 Red Cola caps (left)
        { team: 1, num: 1, x: cx - dx1, y: cy, vx: 0, vy: 0, r, mass: 2.5, spin: 0, angle: 0 },
        { team: 1, num: 2, x: cx - dx2, y: cy - dy2, vx: 0, vy: 0, r, mass: 2.5, spin: 0, angle: 0 },
        { team: 1, num: 3, x: cx - dx2, y: cy + dy2, vx: 0, vy: 0, r, mass: 2.5, spin: 0, angle: 0 },
        // P2 Blue Soda caps (right)
        { team: 2, num: 1, x: cx + dx1, y: cy, vx: 0, vy: 0, r, mass: 2.5, spin: 0, angle: 0 },
        { team: 2, num: 2, x: cx + dx2, y: cy - dy2, vx: 0, vy: 0, r, mass: 2.5, spin: 0, angle: 0 },
        { team: 2, num: 3, x: cx + dx2, y: cy + dy2, vx: 0, vy: 0, r, mass: 2.5, spin: 0, angle: 0 },
      ];
      ball = { x: cx, y: cy, vx: 0, vy: 0, r: br, mass: 1.0, rot: 0 };
      trail = [];
      turn = kickTeam;
      charging = false;
      chargeVal = 0;
      dragState = null;
      autoSelectBestCap();
    }

    function teamCaps(t) {
      return caps.filter((c) => c.team === t);
    }

    function activeCap() {
      const list = teamCaps(turn);
      return list[clamp(selectedIdx, 0, list.length - 1)] || caps[0];
    }

    function autoSelectBestCap() {
      const list = teamCaps(turn);
      if (!list.length || !ball) return;
      let bestI = 0;
      let bestD = Infinity;
      for (let i = 0; i < list.length; i++) {
        const d = dist(list[i].x, list[i].y, ball.x, ball.y);
        if (d < bestD) { bestD = d; bestI = i; }
      }
      selectedIdx = bestI;
      aimAngle = Math.atan2(ball.y - list[bestI].y, ball.x - list[bestI].x);
    }

    function cycleCap(dir) {
      if (phase !== 'aim' || charging) return;
      selectedIdx = (selectedIdx + dir + 3) % 3;
      const c = activeCap();
      if (c && ball) aimAngle = Math.atan2(ball.y - c.y, ball.x - c.x);
      ctx.audio.sfx('click', 'wood');
    }

    function addParticles(x, y, color, count = 12, spd = 180) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = spd * (0.3 + Math.random() * 0.8);
        particles.push({
          x, y,
          vx: Math.cos(a) * s,
          vy: Math.sin(a) * s,
          size: 2.5 + Math.random() * 4,
          color,
          life: 0.35 + Math.random() * 0.4,
          maxLife: 0.75,
        });
      }
    }

    function addPopup(x, y, text, color = '#ffffff', scale = 1) {
      popups.push({ x, y, text, color, scale, life: 1.0, maxLife: 1.0 });
    }

    function updateHud() {
      const turnLabel = phase === 'aim' || phase === 'moving'
        ? (turn === 1 ? '🔴红队回合' : '🔵蓝队回合')
        : '课桌弹瓶盖';
      ctx.setHudInfo(`🔴 P1红盖 ${scores[0]} : ${scores[1]} P2蓝盖 🔵  ｜  ${turnLabel} (先满${WIN_GOALS}球胜)`);
      ctx.reportScore(Math.max(scores[0], scores[1]));
    }

    function launchCap(cap, angle, power01) {
      const maxSpd = clamp(pitch.w * 1.45, 760, 1060);
      const spd = lerp(240, maxSpd, clamp(power01, 0.12, 1));
      cap.vx = Math.cos(angle) * spd;
      cap.vy = Math.sin(angle) * spd;
      cap.spin = (Math.random() - 0.5) * 14 * power01;
      lastKickTeam = cap.team;
      phase = 'moving';
      moveTimer = 0;
      charging = false;
      chargeVal = 0;
      dragState = null;

      ctx.audio.playTone(180 + power01 * 240, 0.08, 'triangle', 0.35, 95);
      ctx.audio.playNoise(0.05, 0.22, 900, 3800);
      addParticles(cap.x, cap.y, cap.team === 1 ? '#fca5a5' : '#93c5fd', 9, 130);
      if (power01 > 0.86) {
        shake = Math.max(shake, 6);
        addPopup(cap.x, cap.y - 22, '大力抽射! 🔥', '#fef08a', 1.05);
      }
    }

    function startMatch() {
      scores = [0, 0];
      particles = [];
      popups = [];
      computePitch();
      setupKickoff(1);
      phase = 'aim';
      ctx.reportState('playing');
      ctx.audio.sfx('bell');
      updateHud();
    }

    function triggerGoal(scoringTeam) {
      if (phase === 'goal' || phase === 'over') return;
      scores[scoringTeam - 1]++;
      const isOwnGoal = scoringTeam !== lastKickTeam;
      const ballSpd = Math.hypot(ball.vx, ball.vy);
      goalColor = scoringTeam === 1 ? '#dc2626' : '#2563eb';
      goalBanner = isOwnGoal
        ? `😂 乌龙球!! ${scoringTeam === 1 ? '红队' : '蓝队'}笑纳大礼!`
        : ballSpd > 480
        ? `🔥 超级世界波!! ${scoringTeam === 1 ? 'P1 红队' : 'P2 蓝队'}进球!`
        : `⚽ GOAL!! ${scoringTeam === 1 ? 'P1 红队' : 'P2 蓝队'}破门!`;

      shake = 15;
      ctx.audio.sfx('win');
      ctx.audio.playTone(320, 0.16, 'square', 0.16, 160); // Tin case clang!
      const gx = scoringTeam === 1 ? pitch.x + pitch.w : pitch.x;
      addParticles(gx, ball.y, goalColor, 30, 320);
      addParticles(gx, ball.y, '#fde047', 22, 260);
      updateHud();

      if (scores[scoringTeam - 1] >= WIN_GOALS) {
        phase = 'over';
        winnerText = scoringTeam === 1 ? '🏆 P1 红瓶盖战神夺冠！' : '🏆 P2 蓝瓶盖球王夺冠！';
        ctx.reportScore(scores[scoringTeam - 1]);
        ctx.reportState('won');
      } else {
        phase = 'goal';
        goalTimer = 1.9;
      }
    }

    function resolveCirclePair(a, b, isBallHit) {
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const minD = a.r + b.r;
      if (d >= minD || d < 0.0001) return;

      const nx = dx / d;
      const ny = dy / d;
      const overlap = minD - d;
      const invA = 1 / a.mass;
      const invB = 1 / b.mass;
      const invSum = invA + invB;

      a.x -= nx * overlap * (invA / invSum);
      a.y -= ny * overlap * (invA / invSum);
      b.x += nx * overlap * (invB / invSum);
      b.y += ny * overlap * (invB / invSum);

      const rvx = b.vx - a.vx;
      const rvy = b.vy - a.vy;
      const velAlongNormal = rvx * nx + rvy * ny;
      if (velAlongNormal > 0) return;

      const restitution = isBallHit ? 0.94 : 0.84;
      const j = (-(1 + restitution) * velAlongNormal) / invSum;
      a.vx -= j * invA * nx;
      a.vy -= j * invA * ny;
      b.vx += j * invB * nx;
      b.vy += j * invB * ny;

      const impact = Math.abs(velAlongNormal);
      if (impact > 75) {
        const mx = a.x + nx * a.r;
        const my = a.y + ny * a.r;
        if (isBallHit) {
          // Crisp glass marble CLINK!
          ctx.audio.playTone(1350 + Math.min(600, impact * 0.7), 0.06, 'sine', 0.25, 920);
          addParticles(mx, my, '#67e8f9', 8, 170);
          if (impact > 420) {
            shake = Math.max(shake, 8);
            addPopup(mx, my - 14, '清脆爆射! ✨', '#67e8f9', 1.0);
          }
        } else {
          // Plastic/metal bottle-cap CLACK!
          ctx.audio.sfx('rim');
          addParticles(mx, my, '#fef3c7', 7, 130);
          if (impact > 360) {
            shake = Math.max(shake, 6);
            addPopup(mx, my - 14, '咣当撞飞!', '#fde047', 0.95);
          }
        }
      }
    }

    function resolvePostCollision(ent, post, isBall) {
      const dx = ent.x - post.x;
      const dy = ent.y - post.y;
      const d = Math.hypot(dx, dy);
      const minD = ent.r + post.r;
      if (d >= minD || d < 0.0001) return;

      const nx = dx / d;
      const ny = dy / d;
      ent.x = post.x + nx * minD;
      ent.y = post.y + ny * minD;
      const vn = ent.vx * nx + ent.vy * ny;
      if (vn < 0) {
        ent.vx -= 1.85 * vn * nx;
        ent.vy -= 1.85 * vn * ny;
        if (isBall && Math.abs(vn) > 110) {
          ctx.audio.playTone(880, 0.14, 'square', 0.18, 440);
          shake = Math.max(shake, 7);
          addParticles(post.x, post.y, '#fde047', 12, 190);
          addPopup(post.x, post.y - 18, '门柱惊魂!! 😱', '#fde047', 1.15);
        }
      }
    }

    function stepPhysics(dt) {
      const sub = 6;
      const sdt = dt / sub;
      const all = [...caps, ball];
      const capDamp = Math.pow(0.16, sdt);
      const ballDamp = Math.pow(0.32, sdt);
      const bevel = 20;

      for (let s = 0; s < sub; s++) {
        // Integrate positions
        for (const c of caps) {
          c.x += c.vx * sdt;
          c.y += c.vy * sdt;
          c.vx *= capDamp;
          c.vy *= capDamp;
          c.angle += c.spin * sdt;
          c.spin *= capDamp;
        }
        ball.x += ball.vx * sdt;
        ball.y += ball.vy * sdt;
        ball.vx *= ballDamp;
        ball.vy *= ballDamp;
        ball.rot += Math.hypot(ball.vx, ball.vy) * sdt * 0.04;

        // Circle-circle collisions
        for (let i = 0; i < all.length; i++) {
          for (let j = i + 1; j < all.length; j++) {
            resolveCirclePair(all[i], all[j], all[j] === ball);
          }
        }

        // Goalpost collisions
        for (const post of goalPosts) {
          for (const c of caps) resolvePostCollision(c, post, false);
          resolvePostCollision(ball, post, true);
        }

        // Walls for bottle caps (always inside desk boundary)
        for (const c of caps) {
          if (c.x - c.r < pitch.x) { c.x = pitch.x + c.r; c.vx = Math.abs(c.vx) * 0.78; }
          if (c.x + c.r > pitch.x + pitch.w) { c.x = pitch.x + pitch.w - c.r; c.vx = -Math.abs(c.vx) * 0.78; }
          if (c.y - c.r < pitch.y) { c.y = pitch.y + c.r; c.vy = Math.abs(c.vy) * 0.78; }
          if (c.y + c.r > pitch.y + pitch.h) { c.y = pitch.y + pitch.h - c.r; c.vy = -Math.abs(c.vy) * 0.78; }
        }

        // Walls & Goal mouths for glass marble
        const inGoalY = ball.y > pitch.goalTop + ball.r * 0.45 && ball.y < pitch.goalBot - ball.r * 0.45;
        if (ball.y - ball.r < pitch.y) {
          ball.y = pitch.y + ball.r;
          ball.vy = Math.abs(ball.vy) * 0.86;
          ctx.audio.sfx('click', 'wood');
        }
        if (ball.y + ball.r > pitch.y + pitch.h) {
          ball.y = pitch.y + pitch.h - ball.r;
          ball.vy = -Math.abs(ball.vy) * 0.86;
          ctx.audio.sfx('click', 'wood');
        }
        if (!inGoalY) {
          if (ball.x - ball.r < pitch.x) {
            ball.x = pitch.x + ball.r;
            ball.vx = Math.abs(ball.vx) * 0.86;
            ctx.audio.sfx('click', 'wood');
          }
          if (ball.x + ball.r > pitch.x + pitch.w) {
            ball.x = pitch.x + pitch.w - ball.r;
            ball.vx = -Math.abs(ball.vx) * 0.86;
            ctx.audio.sfx('click', 'wood');
          }
        } else {
          // Check Goal Scored!
          if (ball.x < pitch.x - ball.r * 0.5) {
            triggerGoal(2);
            return;
          }
          if (ball.x > pitch.x + pitch.w + ball.r * 0.5) {
            triggerGoal(1);
            return;
          }
        }

        // Soft corner erasers push ball out of dead corners
        const corners = [
          [pitch.x, pitch.y, 1, 1],
          [pitch.x + pitch.w, pitch.y, -1, 1],
          [pitch.x, pitch.y + pitch.h, 1, -1],
          [pitch.x + pitch.w, pitch.y + pitch.h, -1, -1],
        ];
        for (const [cx, cy, sx, sy] of corners) {
          if (Math.abs(ball.x - cx) < bevel && Math.abs(ball.y - cy) < bevel) {
            ball.vx += sx * 45 * sdt * 60;
            ball.vy += sy * 45 * sdt * 60;
          }
        }
      }
    }

    function update(dt) {
      time += dt;
      shake = Math.max(0, shake - dt * 26);

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.93;
        p.vy *= 0.93;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }
      for (let i = popups.length - 1; i >= 0; i--) {
        const pop = popups[i];
        pop.y -= 34 * dt;
        pop.life -= dt;
        if (pop.life <= 0) popups.splice(i, 1);
      }

      if (phase === 'aim') {
        const rotSpd = 2.55;
        if (turn === 1) {
          if (keys.has('KeyA')) aimAngle -= rotSpd * dt;
          if (keys.has('KeyD')) aimAngle += rotSpd * dt;
        } else {
          if (keys.has('ArrowLeft')) aimAngle -= rotSpd * dt;
          if (keys.has('ArrowRight')) aimAngle += rotSpd * dt;
        }
        if (charging) {
          chargeVal += chargeDir * dt * 1.45;
          if (chargeVal >= 1) { chargeVal = 1; chargeDir = -1; }
          if (chargeVal <= 0.1) { chargeVal = 0.1; chargeDir = 1; }
        }
      } else if (phase === 'moving') {
        moveTimer += dt;
        stepPhysics(dt);
        if (phase !== 'moving') return;

        const bSpd = Math.hypot(ball.vx, ball.vy);
        if (bSpd > 110) {
          trail.push({ x: ball.x, y: ball.y, a: 0.7 });
          if (trail.length > 16) trail.shift();
        }
        for (const tr of trail) tr.a *= 0.88;

        // Check if everything settled
        let maxSpd = bSpd;
        for (const c of caps) maxSpd = Math.max(maxSpd, Math.hypot(c.vx, c.vy));
        if ((maxSpd < 14 && moveTimer > 0.28) || moveTimer > 3.6) {
          for (const c of caps) { c.vx = 0; c.vy = 0; c.spin = 0; }
          ball.vx = 0; ball.vy = 0;
          turn = turn === 1 ? 2 : 1;
          phase = 'aim';
          autoSelectBestCap();
          updateHud();
        }
      } else if (phase === 'goal') {
        goalTimer -= dt;
        if (goalTimer <= 0) {
          // Conceding team kicks off next!
          const nextKick = goalColor === '#dc2626' ? 2 : 1;
          setupKickoff(nextKick);
          phase = 'aim';
          updateHud();
        }
      }
    }

    // ---- RENDERING ----
    function drawSchoolDesk() {
      // Warm nostalgic classroom desk wood grain
      ctx.styles.drawWood(g, W, H, '#d7b485', 'rgba(105, 62, 24, 0.11)');

      // Subtle watercolor edge vignette
      const vig = g.createRadialGradient(W * 0.5, H * 0.5, Math.min(W, H) * 0.25, W * 0.5, H * 0.5, Math.max(W, H) * 0.75);
      vig.addColorStop(0, 'rgba(255, 246, 224, 0.14)');
      vig.addColorStop(1, 'rgba(92, 54, 18, 0.26)');
      g.fillStyle = vig;
      g.fillRect(0, 0, W, H);

      // Carved nostalgia desk scratches ("三八线" subtle pencil doodle outside field)
      g.save();
      g.strokeStyle = 'rgba(255, 252, 240, 0.62)';
      g.lineWidth = 2.5;
      g.setLineDash([7, 5]);
      // Pitch border
      g.strokeRect(pitch.x, pitch.y, pitch.w, pitch.h);
      g.setLineDash([]);

      // Halfway line ("三八线") & center circle
      const cx = pitch.x + pitch.w * 0.5;
      const cy = pitch.y + pitch.h * 0.5;
      g.beginPath();
      g.moveTo(cx, pitch.y);
      g.lineTo(cx, pitch.y + pitch.h);
      g.stroke();

      g.beginPath();
      g.arc(cx, cy, Math.min(pitch.w, pitch.h) * 0.16, 0, Math.PI * 2);
      g.stroke();

      // Penalty boxes
      const boxW = pitch.w * 0.15;
      const boxH = pitch.goalH * 1.48;
      const boxY = cy - boxH * 0.5;
      g.strokeRect(pitch.x, boxY, boxW, boxH);
      g.strokeRect(pitch.x + pitch.w - boxW, boxY, boxW, boxH);

      // Cute chalk label
      g.fillStyle = 'rgba(110, 68, 30, 0.22)';
      g.font = 'italic 12px serif';
      g.textAlign = 'center';
      g.fillText('— 三八线 —', cx, pitch.y + 18);
      g.restore();

      // Yellow #2 wooden pencils lining top & bottom desk pitch rails!
      drawPencilRail(pitch.x, pitch.y - 10, pitch.w, 10);
      drawPencilRail(pitch.x, pitch.y + pitch.h, pitch.w, 10);

      // Pink classroom erasers in corners (prevents ball trapping visually too!)
      drawCornerErasers();

      // Left & Right Tin Pencil-Case Goals (文具盒球门!)
      drawPencilCaseGoal(true);
      drawPencilCaseGoal(false);
    }

    function drawPencilRail(x, y, w, h) {
      g.save();
      // Yellow lacquered barrel
      g.fillStyle = '#eab308';
      g.strokeStyle = '#854d0e';
      g.lineWidth = 1.5;
      g.fillRect(x + 24, y, w - 48, h);
      g.strokeRect(x + 24, y, w - 48, h);
      // Pink eraser end on left
      g.fillStyle = '#f472b6';
      g.fillRect(x, y, 16, h);
      g.fillStyle = '#cbd5e1';
      g.fillRect(x + 16, y, 8, h);
      // Sharpened wood cone & graphite tip on right
      g.fillStyle = '#fde68a';
      g.beginPath();
      g.moveTo(x + w - 24, y);
      g.lineTo(x + w, y + h * 0.5);
      g.lineTo(x + w - 24, y + h);
      g.closePath();
      g.fill();
      g.fillStyle = '#1e293b';
      g.beginPath();
      g.moveTo(x + w - 7, y + h * 0.35);
      g.lineTo(x + w, y + h * 0.5);
      g.lineTo(x + w - 7, y + h * 0.65);
      g.closePath();
      g.fill();
      g.restore();
    }

    function drawCornerErasers() {
      const sz = 16;
      const pts = [
        [pitch.x, pitch.y],
        [pitch.x + pitch.w - sz, pitch.y],
        [pitch.x, pitch.y + pitch.h - sz],
        [pitch.x + pitch.w - sz, pitch.y + pitch.h - sz],
      ];
      g.save();
      for (const [ex, ey] of pts) {
        g.fillStyle = '#f8fafc';
        g.strokeStyle = '#64748b';
        g.lineWidth = 1.2;
        g.fillRect(ex, ey, sz, sz);
        g.fillStyle = '#ef4444';
        g.fillRect(ex, ey + sz * 0.55, sz, sz * 0.45);
        g.strokeRect(ex, ey, sz, sz);
      }
      g.restore();
    }

    function drawPencilCaseGoal(isLeft) {
      const depth = clamp(pitch.x - 12, 34, 52);
      const gx = isLeft ? pitch.x - depth : pitch.x + pitch.w;
      const gy = pitch.goalTop;
      const gh = pitch.goalH;
      const mainCol = isLeft ? '#dc2626' : '#2563eb';
      const darkCol = isLeft ? '#991b1b' : '#1e40af';

      g.save();
      // Shadow under tin case
      g.fillStyle = 'rgba(45, 25, 10, 0.25)';
      g.fillRect(gx + 3, gy + 5, depth, gh);

      // Inside dark cavity of open pencil case
      g.fillStyle = '#1e293b';
      g.fillRect(gx, gy, depth, gh);

      // Net / ruled notebook interior lines
      g.strokeStyle = 'rgba(255,255,255,0.22)';
      g.lineWidth = 1;
      for (let yy = gy + 12; yy < gy + gh; yy += 14) {
        g.beginPath(); g.moveTo(gx, yy); g.lineTo(gx + depth, yy); g.stroke();
      }
      for (let xx = gx + 10; xx < gx + depth; xx += 12) {
        g.beginPath(); g.moveTo(xx, gy); g.lineTo(xx, gy + gh); g.stroke();
      }

      // Metallic tin walls
      g.strokeStyle = mainCol;
      g.lineWidth = 6;
      g.beginPath();
      if (isLeft) {
        g.moveTo(gx + depth, gy);
        g.lineTo(gx, gy);
        g.lineTo(gx, gy + gh);
        g.lineTo(gx + depth, gy + gh);
      } else {
        g.moveTo(gx, gy);
        g.lineTo(gx + depth, gy);
        g.lineTo(gx + depth, gy + gh);
        g.lineTo(gx, gy + gh);
      }
      g.stroke();

      // Label on outer lid
      g.fillStyle = darkCol;
      g.fillRect(isLeft ? gx - 4 : gx + depth - 4, gy + gh * 0.25, 8, gh * 0.5);

      // Shiny metallic goalposts
      for (const post of goalPosts) {
        g.fillStyle = '#f8fafc';
        g.strokeStyle = '#334155';
        g.lineWidth = 2;
        g.beginPath();
        g.arc(post.x, post.y, post.r, 0, Math.PI * 2);
        g.fill();
        g.stroke();
      }
      g.restore();
    }

    function drawBottleCap(cap, isSelected) {
      g.save();
      g.translate(cap.x, cap.y);

      // Selection pulse ring during active turn
      if (isSelected && phase === 'aim') {
        const pulse = cap.r + 7 + Math.sin(time * 9) * 2.5;
        g.strokeStyle = cap.team === 1 ? '#dc2626' : '#2563eb';
        g.lineWidth = 3;
        g.setLineDash([6, 4]);
        g.beginPath();
        g.arc(0, 0, pulse, 0, Math.PI * 2);
        g.stroke();
        g.setLineDash([]);
      }

      // Drop shadow on wood desk
      g.fillStyle = 'rgba(42, 24, 10, 0.34)';
      g.beginPath();
      g.arc(3, 5, cap.r, 0, Math.PI * 2);
      g.fill();

      // Rotate corrugated crimped edges
      g.save();
      g.rotate(cap.angle);
      const teeth = 18;
      g.fillStyle = cap.team === 1 ? '#991b1b' : '#1e3a8a';
      g.beginPath();
      for (let i = 0; i < teeth * 2; i++) {
        const a = (i / (teeth * 2)) * Math.PI * 2;
        const rr = i % 2 === 0 ? cap.r + 1.8 : cap.r - 1.5;
        const px = Math.cos(a) * rr;
        const py = Math.sin(a) * rr;
        if (i === 0) g.moveTo(px, py);
        else g.lineTo(px, py);
      }
      g.closePath();
      g.fill();

      // Enamel top cap face
      const faceCol = cap.team === 1 ? '#dc2626' : '#2563eb';
      const hiCol = cap.team === 1 ? '#f87171' : '#60a5fa';
      const grad = g.createRadialGradient(-cap.r * 0.3, -cap.r * 0.3, 2, 0, 0, cap.r);
      grad.addColorStop(0, hiCol);
      grad.addColorStop(0.7, faceCol);
      grad.addColorStop(1, cap.team === 1 ? '#991b1b' : '#1d4ed8');
      g.fillStyle = grad;
      g.beginPath();
      g.arc(0, 0, cap.r * 0.84, 0, Math.PI * 2);
      g.fill();

      // White inner retro soda ring
      g.strokeStyle = 'rgba(255, 255, 255, 0.72)';
      g.lineWidth = 1.8;
      g.beginPath();
      g.arc(0, 0, cap.r * 0.64, 0, Math.PI * 2);
      g.stroke();
      g.restore();

      // Number badge upright
      g.fillStyle = '#ffffff';
      g.font = `bold ${Math.round(cap.r * 0.65)}px sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(`${cap.num}`, 0, 1);

      // Glossy metallic crescent highlight
      g.fillStyle = 'rgba(255,255,255,0.28)';
      g.beginPath();
      g.ellipse(-cap.r * 0.25, -cap.r * 0.32, cap.r * 0.36, cap.r * 0.16, -0.5, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }

    function drawGlassMarble() {
      // Motion sparkle trail
      for (let i = 0; i < trail.length; i++) {
        const tr = trail[i];
        g.fillStyle = `rgba(103, 232, 249, ${tr.a * 0.38})`;
        g.beginPath();
        g.arc(tr.x, tr.y, ball.r * (0.35 + (i / trail.length) * 0.55), 0, Math.PI * 2);
        g.fill();
      }

      g.save();
      g.translate(ball.x, ball.y);

      // Desk shadow
      g.fillStyle = 'rgba(40, 24, 10, 0.32)';
      g.beginPath();
      g.arc(2.5, 4, ball.r, 0, Math.PI * 2);
      g.fill();

      // Translucent glass sphere
      const mg = g.createRadialGradient(-ball.r * 0.32, -ball.r * 0.32, 1, 0, 0, ball.r);
      mg.addColorStop(0, '#ecfeff');
      mg.addColorStop(0.45, '#67e8f9');
      mg.addColorStop(0.85, '#0284c7');
      mg.addColorStop(1, '#0c4a6e');
      g.fillStyle = mg;
      g.beginPath();
      g.arc(0, 0, ball.r, 0, Math.PI * 2);
      g.fill();

      // Cat's-eye swirling ribbon inside marble
      g.save();
      g.rotate(ball.rot);
      g.fillStyle = 'rgba(253, 224, 71, 0.85)';
      g.beginPath();
      g.ellipse(0, 0, ball.r * 0.72, ball.r * 0.24, 0.35, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = 'rgba(255, 255, 255, 0.7)';
      g.beginPath();
      g.ellipse(0, 0, ball.r * 0.55, ball.r * 0.14, -0.5, 0, Math.PI * 2);
      g.fill();
      g.restore();

      // Crisp specular pinpoint reflection
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.arc(-ball.r * 0.34, -ball.r * 0.34, ball.r * 0.24, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }

    function drawAimGuide() {
      if (phase !== 'aim') return;
      const cap = dragState ? dragState.cap : activeCap();
      if (!cap) return;

      let ang = aimAngle;
      let pwr = charging ? chargeVal : 0.42;
      if (dragState) {
        const dx = cap.x - dragState.cx;
        const dy = cap.y - dragState.cy;
        const d = Math.hypot(dx, dy);
        if (d < 12) return;
        ang = Math.atan2(dy, dx);
        pwr = clamp(d / 135, 0.12, 1);

        // Draw rubber-band pull line behind cap
        g.save();
        g.strokeStyle = 'rgba(92, 54, 18, 0.55)';
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(cap.x, cap.y);
        g.lineTo(dragState.cx, dragState.cy);
        g.stroke();
        g.restore();
      }

      const len = 46 + pwr * 115;
      const col = pwr > 0.8 ? '#ef4444' : pwr > 0.5 ? '#f59e0b' : (cap.team === 1 ? '#dc2626' : '#2563eb');
      const ex = cap.x + Math.cos(ang) * len;
      const ey = cap.y + Math.sin(ang) * len;

      g.save();
      // Dotted chalk trajectory arrow
      g.strokeStyle = col;
      g.lineWidth = 4;
      g.setLineDash([8, 6]);
      g.beginPath();
      g.moveTo(cap.x + Math.cos(ang) * (cap.r + 4), cap.y + Math.sin(ang) * (cap.r + 4));
      g.lineTo(ex, ey);
      g.stroke();
      g.setLineDash([]);

      // Arrowhead
      g.fillStyle = col;
      g.beginPath();
      g.moveTo(ex + Math.cos(ang) * 10, ey + Math.sin(ang) * 10);
      g.lineTo(ex + Math.cos(ang + 2.45) * 11, ey + Math.sin(ang + 2.45) * 11);
      g.lineTo(ex + Math.cos(ang - 2.45) * 11, ey + Math.sin(ang - 2.45) * 11);
      g.closePath();
      g.fill();

      // Power bar beside cap when charging or dragging
      if (charging || dragState) {
        const bw = 54;
        const bh = 8;
        const bx = cap.x - bw * 0.5;
        const by = cap.y + cap.r + 12;
        g.fillStyle = 'rgba(30, 20, 10, 0.72)';
        g.beginPath();
        g.roundRect(bx - 2, by - 2, bw + 4, bh + 4, 4);
        g.fill();
        g.fillStyle = col;
        g.fillRect(bx, by, bw * pwr, bh);
      }
      g.restore();
    }

    function drawTopScoreboard() {
      g.save();
      // Notebook paper style top bar
      g.fillStyle = 'rgba(60, 36, 16, 0.85)';
      g.fillRect(0, 0, W, 54);
      g.strokeStyle = 'rgba(255, 240, 205, 0.3)';
      g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(0, 54); g.lineTo(W, 54); g.stroke();

      g.textBaseline = 'middle';
      // P1 Red badge
      const p1Active = turn === 1 && (phase === 'aim' || phase === 'moving');
      g.fillStyle = p1Active ? '#dc2626' : 'rgba(220, 38, 38, 0.35)';
      g.beginPath(); g.roundRect(14, 9, 152, 36, 9); g.fill();
      g.fillStyle = '#ffffff';
      g.font = 'bold 17px sans-serif';
      g.textAlign = 'left';
      g.fillText(`🔴 P1 红盖  ${scores[0]}`, 26, 28);

      // P2 Blue badge
      const p2Active = turn === 2 && (phase === 'aim' || phase === 'moving');
      g.fillStyle = p2Active ? '#2563eb' : 'rgba(37, 99, 235, 0.35)';
      g.beginPath(); g.roundRect(W - 166, 9, 152, 36, 9); g.fill();
      g.fillStyle = '#ffffff';
      g.textAlign = 'right';
      g.fillText(`${scores[1]}  P2 蓝盖 🔵`, W - 26, 28);

      // Center turn hint
      g.textAlign = 'center';
      g.font = 'bold 15px sans-serif';
      if (phase === 'aim') {
        g.fillStyle = turn === 1 ? '#fca5a5' : '#93c5fd';
        const hint = turn === 1
          ? '🔴 红队回合：A/D调向 W/S换盖 空格/F蓄力（或拖拽）'
          : '🔵 蓝队回合：J/L调向 I/K换盖 O/回车蓄力（或拖拽）';
        g.fillText(W < 620 ? (turn === 1 ? '🔴 红队回合 (拖拽/蓄力)' : '🔵 蓝队回合 (拖拽/蓄力)') : hint, W * 0.5, 28);
      } else if (phase === 'moving') {
        g.fillStyle = '#fde68a';
        g.fillText('⚡ 玻璃弹珠狂飙中…', W * 0.5, 28);
      } else {
        g.fillStyle = '#fef3c7';
        g.fillText(`🏆 先得 ${WIN_GOALS} 球获胜`, W * 0.5, 28);
      }
      g.restore();
    }

    function drawOverlays() {
      if (phase === 'goal') {
        g.save();
        const bw = Math.min(440, W - 36);
        g.fillStyle = 'rgba(28, 18, 10, 0.88)';
        g.strokeStyle = goalColor;
        g.lineWidth = 4;
        g.beginPath();
        g.roundRect(W * 0.5 - bw * 0.5, H * 0.5 - 42, bw, 84, 16);
        g.fill();
        g.stroke();
        g.fillStyle = '#ffffff';
        g.font = 'bold 24px sans-serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(goalBanner, W * 0.5, H * 0.5);
        g.restore();
      }

      if (phase === 'title' || phase === 'over') {
        g.save();
        g.fillStyle = 'rgba(35, 22, 10, 0.68)';
        g.fillRect(0, 54, W, H - 54);

        const cw = Math.min(470, W - 36);
        const ch = phase === 'title' ? 270 : 236;
        const cx = (W - cw) * 0.5;
        const cy = (H - ch) * 0.5 + 16;

        // Lined notebook card
        g.fillStyle = '#fdf8ec';
        g.strokeStyle = '#92400e';
        g.lineWidth = 3.5;
        g.beginPath();
        g.roundRect(cx, cy, cw, ch, 16);
        g.fill();
        g.stroke();

        g.textAlign = 'center';
        if (phase === 'title') {
          g.fillStyle = '#78350f';
          g.font = 'bold 26px sans-serif';
          g.fillText('⚽ 双人课桌弹瓶盖足球', W * 0.5, cy + 46);

          g.fillStyle = '#451a03';
          g.font = '15px sans-serif';
          g.fillText('童年课桌大作战！轮流弹射三枚汽水瓶盖，', W * 0.5, cy + 82);
          g.fillText('撞飞玻璃弹珠轰进对方文具盒球门，先满 3 球夺冠！', W * 0.5, cy + 106);

          g.fillStyle = '#dc2626';
          g.font = 'bold 14px sans-serif';
          g.fillText('🔴 P1 红盖：W/S换盖 ｜ A/D调方向 ｜ 按住 空格/F 蓄力弹射', W * 0.5, cy + 146);
          g.fillStyle = '#2563eb';
          g.fillText('🔵 P2 蓝盖：I/K换盖 ｜ J/L调方向 ｜ 按住 O/回车 蓄力弹射', W * 0.5, cy + 172);
          g.fillStyle = '#64748b';
          g.font = '13px sans-serif';
          g.fillText('💡 也支持鼠标 / iPad 触屏直接按住己方瓶盖向后拉弹射！', W * 0.5, cy + 198);

          g.fillStyle = '#dc2626';
          g.beginPath();
          g.roundRect(W * 0.5 - 106, cy + 214, 212, 42, 12);
          g.fill();
          g.fillStyle = '#ffffff';
          g.font = 'bold 17px sans-serif';
          g.fillText('点击 / 按 空格 或 O 开球', W * 0.5, cy + 241);
        } else {
          g.fillStyle = scores[0] > scores[1] ? '#dc2626' : '#2563eb';
          g.font = 'bold 26px sans-serif';
          g.fillText(winnerText, W * 0.5, cy + 56);

          g.fillStyle = '#451a03';
          g.font = 'bold 28px sans-serif';
          g.fillText(`🔴 ${scores[0]}   :   ${scores[1]} 🔵`, W * 0.5, cy + 112);

          g.fillStyle = '#2563eb';
          g.beginPath();
          g.roundRect(W * 0.5 - 110, cy + 158, 220, 46, 12);
          g.fill();
          g.fillStyle = '#ffffff';
          g.font = 'bold 17px sans-serif';
          g.fillText('🔄 再踢一局 (空格 / O / 点击)', W * 0.5, cy + 187);
        }
        g.restore();
      }
    }

    function render() {
      g.save();
      if (shake > 0.2) {
        g.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
      }
      drawSchoolDesk();

      const sel = activeCap();
      for (const c of caps) drawBottleCap(c, c === sel);
      if (ball) drawGlassMarble();
      drawAimGuide();

      for (const p of particles) {
        g.save();
        g.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        g.fillStyle = p.color;
        g.beginPath();
        g.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }
      for (const pop of popups) {
        g.save();
        g.globalAlpha = clamp(pop.life / pop.maxLife, 0, 1);
        g.font = `bold ${Math.round(16 * pop.scale)}px sans-serif`;
        g.textAlign = 'center';
        g.lineWidth = 4;
        g.strokeStyle = '#3b1d08';
        g.strokeText(pop.text, pop.x, pop.y);
        g.fillStyle = pop.color;
        g.fillText(pop.text, pop.x, pop.y);
        g.restore();
      }
      g.restore();

      drawTopScoreboard();
      drawOverlays();
    }

    // Keyboard Controls (ctx.onKey maps IJKL -> Arrows, O -> Enter automatically)
    ctx.onKey((e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if (phase === 'title' || phase === 'over') {
        if (['Space', 'KeyF', 'Enter'].includes(e.code)) startMatch();
        return;
      }
      keys.add(e.code);
      if (phase !== 'aim' || e.repeat) return;

      if (turn === 1) {
        if (e.code === 'KeyW') cycleCap(-1);
        if (e.code === 'KeyS') cycleCap(1);
        if (e.code === 'Space' || e.code === 'KeyF') {
          charging = true;
          chargeVal = 0.22;
          chargeDir = 1;
        }
      } else {
        if (e.code === 'ArrowUp') cycleCap(-1);
        if (e.code === 'ArrowDown') cycleCap(1);
        if (e.code === 'Enter') {
          charging = true;
          chargeVal = 0.22;
          chargeDir = 1;
        }
      }
    }, 'keydown');

    ctx.onKey((e) => {
      keys.delete(e.code);
      if (phase !== 'aim' || !charging) return;
      if (turn === 1 && (e.code === 'Space' || e.code === 'KeyF')) {
        launchCap(activeCap(), aimAngle, chargeVal);
      } else if (turn === 2 && e.code === 'Enter') {
        launchCap(activeCap(), aimAngle, chargeVal);
      }
    }, 'keyup');

    // Direct Pointer / iPad Touch Drag-to-Flick support
    function getCanvasPt(e) {
      const rect = canvas.getBoundingClientRect();
      return {
        x: (e.clientX - rect.left) * (W / (rect.width || W)),
        y: (e.clientY - rect.top) * (H / (rect.height || H)),
      };
    }

    const onPointerDown = (e) => {
      if (phase === 'title' || phase === 'over') {
        startMatch();
        return;
      }
      if (phase !== 'aim') return;
      if (e.__arcadeSide && ((e.__arcadeSide === 'P1' && turn !== 1) || (e.__arcadeSide === 'P2' && turn !== 2))) {
        return;
      }
      const pt = getCanvasPt(e);
      const list = teamCaps(turn);
      let picked = null;
      let pickedI = -1;
      let bestD = 54;
      for (let i = 0; i < list.length; i++) {
        const d = dist(pt.x, pt.y, list[i].x, list[i].y);
        if (d < bestD) { bestD = d; picked = list[i]; pickedI = i; }
      }
      if (picked) {
        selectedIdx = pickedI;
        dragState = { cap: picked, sx: pt.x, sy: pt.y, cx: pt.x, cy: pt.y };
        ctx.audio.sfx('click', 'wood');
      }
    };

    const onPointerMove = (e) => {
      if (!dragState) return;
      const pt = getCanvasPt(e);
      dragState.cx = pt.x;
      dragState.cy = pt.y;
    };

    const onPointerUp = () => {
      if (!dragState) return;
      const { cap, cx, cy } = dragState;
      const dx = cap.x - cx;
      const dy = cap.y - cy;
      const d = Math.hypot(dx, dy);
      dragState = null;
      if (d >= 16 && phase === 'aim') {
        aimAngle = Math.atan2(dy, dx);
        launchCap(cap, aimAngle, clamp(d / 135, 0.14, 1));
      } else if (ball) {
        aimAngle = Math.atan2(ball.y - cap.y, ball.x - cap.x);
      }
    };

    const onPointerCancel = () => {
      dragState = null;
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerCancel);
    ctx.addCleanup(() => {
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerCancel);
    });

    ctx.onResize(() => {
      const oldPitch = { ...pitch };
      const sz = screen.resize();
      W = sz.w;
      H = sz.h;
      computePitch();
      // Proportionally remap cap & marble coordinates on resize
      const remap = (ent) => {
        if (!ent || oldPitch.w <= 0) return;
        ent.x = pitch.x + ((ent.x - oldPitch.x) / oldPitch.w) * pitch.w;
        ent.y = pitch.y + ((ent.y - oldPitch.y) / oldPitch.h) * pitch.h;
      };
      for (const c of caps) { remap(c); c.r = capRadius(); }
      if (ball) { remap(ball); ball.r = ballRadius(); }
    });

    computePitch();
    setupKickoff(1);
    updateHud();

    ctx.raf((dt) => {
      update(dt);
      render();
    });

    return {
      restart() {
        startMatch();
      },
      destroy() {
        keys.clear();
        dragState = null;
      },
    };
  },
};
