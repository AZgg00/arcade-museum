// g009: 沧海贪吃龙 (Ukiyo-e Sea Dragon)
// Visual Style: 浮世绘木刻版画 | Palette: ['#ece2c8', '#1d4e89', '#c83e2b']

export default {
  id: 'g009',
  mount(container, ctx) {
    container.innerHTML = '';
    const { clamp, lerp, dist } = ctx.utils;
    const view = ctx.utils.createHiDPICanvas(container);
    const { canvas, ctx: g } = view;
    let W = view.w;
    let H = view.h;

    const PAD = 26;
    const PAL = {
      paper: '#ece2c8',
      paperDark: '#dfd0ae',
      indigo: '#1d4e89',
      indigoDeep: '#102f57',
      indigoLight: '#3b73b0',
      vermilion: '#c83e2b',
      gold: '#d8a23e',
      foam: '#f7f3e6',
      ink: '#191d24',
    };

    // Cached woodblock grain pattern
    const grainCanvas = document.createElement('canvas');
    grainCanvas.width = 96;
    grainCanvas.height = 96;
    const gg = grainCanvas.getContext('2d');
    gg.fillStyle = 'rgba(25,29,36,0.035)';
    for (let y = 0; y < 96; y += 3) {
      gg.fillRect(0, y, 96, 1);
    }
    for (let i = 0; i < 240; i++) {
      gg.fillStyle = i % 2 ? 'rgba(29,78,137,0.03)' : 'rgba(92,66,38,0.04)';
      gg.fillRect((i * 37) % 96, (i * 53) % 96, 2, 1);
    }
    const grainPat = g.createPattern(grainCanvas, 'repeat');

    const keys = { left: false, right: false, dash: false };
    let mouse = { x: W * 0.65, y: H * 0.5, active: false, down: false };
    let controlMode = 'mouse';

    let state = 'playing'; // 'playing' | 'gameover'
    let score = 0;
    let pearlsEaten = 0;
    let combo = 1;
    let comboTimer = 0;
    let time = 0;
    let shake = 0;
    let flashAlpha = 0;

    let dragon = null;
    let pearls = [];
    let elixirs = [];
    let storms = [];
    let particles = [];
    let ripples = [];
    let popups = [];
    let elixirTimer = 9;
    let stormSpawnTimer = 2.6;

    function rand(a, b) {
      return a + Math.random() * (b - a);
    }

    function addPopup(x, y, text, color = PAL.vermilion) {
      popups.push({ x, y, text, color, life: 1.0, vy: -34 });
    }

    function addRipple(x, y, maxR, color = PAL.foam) {
      ripples.push({ x, y, r: 6, maxR, color, life: 1.0 });
    }

    function emitBurst(x, y, count, color, speed = 120) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = rand(speed * 0.35, speed);
        particles.push({
          x,
          y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          r: rand(2.2, 5.2),
          color,
          life: rand(0.45, 0.9),
          maxLife: 0.9,
        });
      }
    }

    function safeSpawnPoint(minHeadDist = 130) {
      const m = PAD + 44;
      for (let tries = 0; tries < 28; tries++) {
        const x = rand(m, Math.max(m + 20, W - m));
        const y = rand(m + 24, Math.max(m + 44, H - m));
        if (!dragon || dist(x, y, dragon.x, dragon.y) >= minHeadDist) {
          let clear = true;
          for (const s of storms) {
            if (dist(x, y, s.x, s.y) < s.r + 48) {
              clear = false;
              break;
            }
          }
          if (clear) return { x, y };
        }
      }
      return { x: W * 0.5, y: H * 0.5 };
    }

    function spawnPearl() {
      const pt = safeSpawnPoint(110);
      pearls.push({
        x: pt.x,
        y: pt.y,
        r: 11,
        phase: Math.random() * Math.PI * 2,
      });
      addRipple(pt.x, pt.y, 38, PAL.foam);
    }

    function spawnElixir() {
      const pt = safeSpawnPoint(150);
      elixirs.push({
        x: pt.x,
        y: pt.y,
        r: 13,
        life: 9.5,
        maxLife: 9.5,
        phase: Math.random() * Math.PI * 2,
      });
      addRipple(pt.x, pt.y, 46, PAL.vermilion);
    }

    function spawnStorm() {
      const pt = safeSpawnPoint(185);
      const ang = Math.random() * Math.PI * 2;
      const spd = rand(18, 36 + Math.min(28, pearlsEaten * 1.1));
      storms.push({
        x: pt.x,
        y: pt.y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        r: rand(24, 31),
        warmup: 1.65,
        life: rand(12, 18),
        seed: Math.random() * 100,
        boltTimer: rand(0.1, 0.4),
      });
      ctx.audio.playNoise(0.11, 0.14, 180, 900);
    }

    function initGame() {
      state = 'playing';
      score = 0;
      pearlsEaten = 0;
      combo = 1;
      comboTimer = 0;
      shake = 0;
      flashAlpha = 0;
      pearls = [];
      elixirs = [];
      storms = [];
      particles = [];
      ripples = [];
      popups = [];
      elixirTimer = 7.5;
      stormSpawnTimer = 2.4;

      const startX = W * 0.35;
      const startY = H * 0.54;
      const trail = [];
      const initSegs = 16;
      const segGap = 9.5;
      for (let i = 0; i < initSegs * 4; i++) {
        trail.push({ x: startX - i * (segGap / 4), y: startY });
      }
      dragon = {
        x: startX,
        y: startY,
        angle: 0,
        baseSpeed: 158,
        segCount: initSegs,
        segGap,
        trail,
        segments: [],
        stamina: 1,
        dashing: false,
        shield: 0,
        invuln: 0.6,
        borderCooldown: 0,
      };
      rebuildSegments();
      spawnPearl();
      spawnPearl();
      ctx.reportScore(0);
      ctx.reportState('playing');
      syncHud();
    }

    function syncHud() {
      const shieldTxt = dragon.shield > 0 ? ` · 金身 ${dragon.shield.toFixed(1)}s` : '';
      ctx.setHudInfo(`明珠 ${pearlsEaten} · 龙身 ${dragon.segCount}节 · 连击 x${combo}${shieldTxt}`);
    }

    function rebuildSegments() {
      const segs = [{ x: dragon.x, y: dragon.y, angle: dragon.angle }];
      let accum = 0;
      let prev = dragon.trail[0];
      let targetDist = dragon.segGap;
      for (let i = 1; i < dragon.trail.length && segs.length < dragon.segCount; i++) {
        const cur = dragon.trail[i];
        const d = dist(prev.x, prev.y, cur.x, cur.y);
        if (d > 0.0001) {
          while (accum + d >= targetDist && segs.length < dragon.segCount) {
            const t = (targetDist - accum) / d;
            const sx = lerp(prev.x, cur.x, t);
            const sy = lerp(prev.y, cur.y, t);
            const lastSeg = segs[segs.length - 1];
            const ang = Math.atan2(lastSeg.y - sy, lastSeg.x - sx);
            segs.push({ x: sx, y: sy, angle: ang });
            targetDist += dragon.segGap;
          }
          accum += d;
        }
        prev = cur;
      }
      // Trim excess trail
      const maxTrailLen = dragon.segCount * 10 + 40;
      if (dragon.trail.length > maxTrailLen) {
        dragon.trail.length = maxTrailLen;
      }
      dragon.segments = segs;
    }

    function triggerGameOver(reason) {
      if (state === 'gameover') return;
      state = 'gameover';
      shake = 12;
      flashAlpha = 0.55;
      emitBurst(dragon.x, dragon.y, 28, PAL.vermilion, 210);
      emitBurst(dragon.x, dragon.y, 20, PAL.foam, 170);
      ctx.audio.sfx('explosion', 'ink');
      ctx.reportScore(score);
      ctx.reportState('gameover');
      ctx.setHudInfo(`${reason} · 共吞 ${pearlsEaten} 颗夜明珠`);
      dragon.deathReason = reason;
    }

    function angleDiff(a, b) {
      let d = b - a;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      return d;
    }

    function update(dt) {
      time += dt;
      if (shake > 0) shake = Math.max(0, shake - dt * 26);
      if (flashAlpha > 0) flashAlpha = Math.max(0, flashAlpha - dt * 1.8);

      // Update ambient particles & ripples even on game over
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.94;
        p.vy *= 0.94;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }
      for (let i = ripples.length - 1; i >= 0; i--) {
        const r = ripples[i];
        r.life -= dt * 1.15;
        r.r = lerp(r.maxR, 6, Math.max(0, r.life));
        if (r.life <= 0) ripples.splice(i, 1);
      }
      for (let i = popups.length - 1; i >= 0; i--) {
        const p = popups[i];
        p.y += p.vy * dt;
        p.life -= dt * 1.05;
        if (p.life <= 0) popups.splice(i, 1);
      }

      if (state !== 'playing') return;

      if (dragon.invuln > 0) dragon.invuln = Math.max(0, dragon.invuln - dt);
      if (dragon.shield > 0) dragon.shield = Math.max(0, dragon.shield - dt);
      if (dragon.borderCooldown > 0) dragon.borderCooldown = Math.max(0, dragon.borderCooldown - dt);

      if (comboTimer > 0) {
        comboTimer -= dt;
        if (comboTimer <= 0) {
          combo = 1;
          syncHud();
        }
      }

      // Steering
      const turnSpeed = 4.35;
      if (keys.left || keys.right) {
        controlMode = 'key';
        const dir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
        dragon.angle += dir * turnSpeed * dt;
      } else if (controlMode === 'mouse' && mouse.active) {
        const dMouse = dist(dragon.x, dragon.y, mouse.x, mouse.y);
        if (dMouse > 16) {
          const desired = Math.atan2(mouse.y - dragon.y, mouse.x - dragon.x);
          const diff = angleDiff(dragon.angle, desired);
          const maxTurn = (turnSpeed + 0.9) * dt;
          dragon.angle += clamp(diff, -maxTurn, maxTurn);
        }
      }

      // Dash mechanics
      const wantDash = keys.dash || mouse.down;
      if (wantDash && dragon.stamina > 0.08) {
        dragon.dashing = true;
        dragon.stamina = Math.max(0, dragon.stamina - dt * 0.62);
      } else {
        dragon.dashing = false;
        dragon.stamina = Math.min(1, dragon.stamina + dt * 0.28);
      }

      const speedBoost = Math.min(82, pearlsEaten * 2.6);
      const speed = (dragon.baseSpeed + speedBoost) * (dragon.dashing ? 1.58 : 1.0);
      dragon.x += Math.cos(dragon.angle) * speed * dt;
      dragon.y += Math.sin(dragon.angle) * speed * dt;

      // Smooth wave bounce against carved scroll frame
      const minX = PAD + 14;
      const maxX = W - PAD - 14;
      const minY = PAD + 34;
      const maxY = H - PAD - 14;
      let bounced = false;
      if (dragon.x < minX) {
        dragon.x = minX;
        dragon.angle = Math.atan2(Math.sin(dragon.angle), Math.abs(Math.cos(dragon.angle)));
        bounced = true;
      } else if (dragon.x > maxX) {
        dragon.x = maxX;
        dragon.angle = Math.atan2(Math.sin(dragon.angle), -Math.abs(Math.cos(dragon.angle)));
        bounced = true;
      }
      if (dragon.y < minY) {
        dragon.y = minY;
        dragon.angle = Math.atan2(Math.abs(Math.sin(dragon.angle)), Math.cos(dragon.angle));
        bounced = true;
      } else if (dragon.y > maxY) {
        dragon.y = maxY;
        dragon.angle = Math.atan2(-Math.abs(Math.sin(dragon.angle)), Math.cos(dragon.angle));
        bounced = true;
      }
      if (bounced && dragon.borderCooldown <= 0) {
        dragon.borderCooldown = 0.25;
        addRipple(dragon.x, dragon.y, 40, PAL.foam);
        emitBurst(dragon.x, dragon.y, 8, PAL.foam, 95);
        ctx.audio.playNoise(0.06, 0.14, 900, 3800);
      }

      // Record trail & wake
      const headPrev = dragon.trail[0];
      if (!headPrev || dist(dragon.x, dragon.y, headPrev.x, headPrev.y) >= 2.2) {
        dragon.trail.unshift({ x: dragon.x, y: dragon.y });
      }
      if (Math.random() < (dragon.dashing ? 0.85 : 0.24)) {
        particles.push({
          x: dragon.x - Math.cos(dragon.angle) * 10 + rand(-4, 4),
          y: dragon.y - Math.sin(dragon.angle) * 10 + rand(-4, 4),
          vx: -Math.cos(dragon.angle) * rand(14, 42),
          vy: -Math.sin(dragon.angle) * rand(14, 42),
          r: dragon.dashing ? rand(2.6, 4.8) : rand(1.6, 3.0),
          color: dragon.shield > 0 ? PAL.gold : dragon.dashing ? PAL.vermilion : PAL.foam,
          life: 0.48,
          maxLife: 0.48,
        });
      }
      rebuildSegments();

      // Eat pearls
      for (let i = pearls.length - 1; i >= 0; i--) {
        const p = pearls[i];
        p.phase += dt * 3.5;
        if (dist(dragon.x, dragon.y, p.x, p.y) < p.r + 16) {
          pearls.splice(i, 1);
          pearlsEaten++;
          combo = Math.min(8, comboTimer > 0 ? combo + 1 : 1);
          comboTimer = 4.6;
          const pts = 100 * combo;
          score += pts;
          dragon.segCount = Math.min(72, dragon.segCount + 2);
          dragon.stamina = Math.min(1, dragon.stamina + 0.35);
          addRipple(p.x, p.y, 52, PAL.gold);
          emitBurst(p.x, p.y, 14, PAL.foam, 130);
          addPopup(p.x, p.y - 10, `+${pts}${combo > 1 ? ` ×${combo}` : ''}`, PAL.indigoDeep);
          ctx.audio.sfx('score', 'guzheng');
          ctx.reportScore(score);
          syncHud();
          spawnPearl();
        }
      }

      // Vermilion Elixir spawning & pickup
      elixirTimer -= dt;
      if (elixirTimer <= 0 && elixirs.length < 1) {
        spawnElixir();
        elixirTimer = rand(11, 16);
      }
      for (let i = elixirs.length - 1; i >= 0; i--) {
        const e = elixirs[i];
        e.life -= dt;
        e.phase += dt * 5;
        if (dist(dragon.x, dragon.y, e.x, e.y) < e.r + 16) {
          elixirs.splice(i, 1);
          const pts = 250 * combo;
          score += pts;
          dragon.shield = 5.5;
          dragon.stamina = 1;
          shake = 5;
          addRipple(e.x, e.y, 68, PAL.vermilion);
          emitBurst(e.x, e.y, 20, PAL.vermilion, 165);
          emitBurst(e.x, e.y, 12, PAL.gold, 140);
          addPopup(e.x, e.y - 12, `破浪金身 +${pts}`, PAL.vermilion);
          ctx.audio.sfx('bell', 'guzheng');
          ctx.reportScore(score);
          syncHud();
        } else if (e.life <= 0) {
          elixirs.splice(i, 1);
        }
      }

      // Storm clouds spawning & behavior
      const maxStorms = Math.min(6, 2 + Math.floor(pearlsEaten / 4));
      stormSpawnTimer -= dt;
      if (stormSpawnTimer <= 0 && storms.length < maxStorms) {
        spawnStorm();
        stormSpawnTimer = Math.max(2.0, 4.2 - pearlsEaten * 0.08);
      }
      for (let i = storms.length - 1; i >= 0; i--) {
        const s = storms[i];
        if (s.warmup > 0) {
          s.warmup = Math.max(0, s.warmup - dt);
        } else {
          s.life -= dt;
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          if (s.x < PAD + s.r + 12 || s.x > W - PAD - s.r - 12) s.vx *= -1;
          if (s.y < PAD + s.r + 34 || s.y > H - PAD - s.r - 12) s.vy *= -1;
          s.boltTimer -= dt;
          if (s.boltTimer <= 0) {
            s.boltTimer = rand(0.18, 0.42);
            s.seed = Math.random() * 100;
          }

          if (dist(dragon.x, dragon.y, s.x, s.y) < s.r + 9) {
            if (dragon.shield > 0) {
              // Smash thunderstorm with golden shield!
              storms.splice(i, 1);
              score += 250;
              shake = 7;
              addRipple(s.x, s.y, 70, PAL.gold);
              emitBurst(s.x, s.y, 20, PAL.gold, 180);
              addPopup(s.x, s.y - 8, '劈雷 +250!', PAL.vermilion);
              ctx.audio.sfx('drum', 'ink');
              ctx.reportScore(score);
              continue;
            } else if (dragon.invuln <= 0) {
              triggerGameOver('误触沧海雷暴');
              return;
            }
          }
        }
        if (s.life <= 0) {
          addRipple(s.x, s.y, 44, PAL.indigoLight);
          storms.splice(i, 1);
        }
      }

      // Self-tail collision (skip neck segments 0..13 for forgiving sharp coils)
      if (dragon.invuln <= 0) {
        for (let i = 14; i < dragon.segments.length; i++) {
          const seg = dragon.segments[i];
          if (dist(dragon.x, dragon.y, seg.x, seg.y) < 11.5) {
            if (dragon.shield > 0) {
              dragon.shield = 0;
              dragon.invuln = 1.0;
              shake = 6;
              addPopup(dragon.x, dragon.y - 16, '金身护体!', PAL.gold);
              ctx.audio.sfx('rim', 'ink');
              syncHud();
              break;
            } else {
              triggerGameOver('苍龙自噬其尾');
              return;
            }
          }
        }
      }
    }

    // --- Ukiyo-e Woodblock Renderer ---
    function drawBackdrop() {
      // Aged washi paper sky top + Prussian indigo sea gradient
      const skyH = Math.min(115, H * 0.24);
      const skyGrad = g.createLinearGradient(0, 0, 0, skyH);
      skyGrad.addColorStop(0, PAL.paper);
      skyGrad.addColorStop(1, '#dfd1b0');
      g.fillStyle = skyGrad;
      g.fillRect(0, 0, W, H);

      // Vermilion sun behind mist
      g.save();
      g.fillStyle = PAL.vermilion;
      g.globalAlpha = 0.85;
      g.beginPath();
      g.arc(W * 0.82, skyH * 0.56, Math.min(34, H * 0.065), 0, Math.PI * 2);
      g.fill();
      g.restore();

      // Distant Mt. Fuji woodblock silhouette
      g.save();
      const fx = W * 0.24;
      const fy = skyH + 8;
      g.fillStyle = PAL.indigoDeep;
      g.globalAlpha = 0.22;
      g.beginPath();
      g.moveTo(fx - 130, fy);
      g.quadraticCurveTo(fx - 36, fy - 24, fx - 14, fy - 66);
      g.lineTo(fx + 14, fy - 66);
      g.quadraticCurveTo(fx + 36, fy - 24, fx + 130, fy);
      g.closePath();
      g.fill();
      // Snow cap
      g.fillStyle = PAL.foam;
      g.globalAlpha = 0.65;
      g.beginPath();
      g.moveTo(fx - 14, fy - 66);
      g.lineTo(fx + 14, fy - 66);
      g.lineTo(fx + 27, fy - 42);
      g.lineTo(fx + 10, fy - 48);
      g.lineTo(fx, fy - 38);
      g.lineTo(fx - 12, fy - 48);
      g.lineTo(fx - 26, fy - 42);
      g.closePath();
      g.fill();
      g.restore();

      // Deep indigo ocean playfield inside scroll frame
      const seaGrad = g.createLinearGradient(0, PAD + 26, 0, H - PAD);
      seaGrad.addColorStop(0, '#d8cfb8');
      seaGrad.addColorStop(0.14, '#799bbd');
      seaGrad.addColorStop(0.32, '#2d5f96');
      seaGrad.addColorStop(0.75, '#1d4e89');
      seaGrad.addColorStop(1, '#12345e');
      g.fillStyle = seaGrad;
      g.fillRect(PAD, PAD + 22, W - PAD * 2, H - PAD * 2 - 22);

      // Animated Seigaiha (青海波) woodblock arcs subtly across the sea
      g.save();
      g.beginPath();
      g.rect(PAD, PAD + 22, W - PAD * 2, H - PAD * 2 - 22);
      g.clip();
      g.strokeStyle = 'rgba(236, 226, 200, 0.11)';
      g.lineWidth = 1.2;
      const rad = 34;
      const drift = (time * 12) % (rad * 2);
      for (let row = 0; row < Math.ceil(H / (rad * 0.72)) + 2; row++) {
        const cy = PAD + 56 + row * rad * 0.72;
        const offsetX = (row % 2) * rad - drift;
        for (let col = -1; col < Math.ceil(W / (rad * 2)) + 2; col++) {
          const cx = PAD + col * rad * 2 + offsetX;
          for (let k = 1; k <= 3; k++) {
            g.beginPath();
            g.arc(cx, cy, (rad * k) / 3, Math.PI * 1.05, Math.PI * 1.95);
            g.stroke();
          }
        }
      }

      // Stylized Hokusai wave crests along bottom border
      for (let layer = 0; layer < 2; layer++) {
        g.beginPath();
        const baseY = H - PAD - 8 - layer * 10;
        g.moveTo(PAD, H - PAD);
        for (let x = PAD; x <= W - PAD; x += 28) {
          const waveY = baseY - Math.sin(x * 0.025 + time * (1.5 + layer * 0.6) + layer * 2) * (6 + layer * 3);
          g.lineTo(x, waveY);
        }
        g.lineTo(W - PAD, H - PAD);
        g.closePath();
        g.fillStyle = layer === 0 ? 'rgba(16, 47, 87, 0.65)' : 'rgba(247, 243, 230, 0.22)';
        g.fill();
      }
      g.restore();

      // Woodgrain overlay
      if (grainPat) {
        g.fillStyle = grainPat;
        g.fillRect(0, 0, W, H);
      }

      // Double ink-line woodblock border frame
      g.strokeStyle = PAL.ink;
      g.lineWidth = 2.6;
      g.strokeRect(PAD, PAD + 22, W - PAD * 2, H - PAD * 2 - 22);
      g.strokeStyle = PAL.vermilion;
      g.lineWidth = 1.1;
      g.strokeRect(PAD - 4, PAD + 18, W - PAD * 2 + 8, H - PAD * 2 - 14);

      // Traditional vertical Hanko vermilion seal stamp (top-right inside frame)
      const sx = W - PAD - 28;
      const sy = PAD + 34;
      g.save();
      g.fillStyle = PAL.vermilion;
      g.fillRect(sx, sy, 18, 44);
      g.strokeStyle = PAL.paper;
      g.lineWidth = 1.2;
      g.strokeRect(sx + 2, sy + 2, 14, 40);
      g.fillStyle = PAL.paper;
      g.font = 'bold 11px "STKaiti", "KaiTi", serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('沧', sx + 9, sy + 11);
      g.fillText('海', sx + 9, sy + 23);
      g.fillText('龙', sx + 9, sy + 35);
      g.restore();
    }

    function drawPearls() {
      for (const p of pearls) {
        const pulse = Math.sin(p.phase) * 2.2;
        g.save();
        g.translate(p.x, p.y);
        // Concentric wave ring
        g.strokeStyle = 'rgba(247, 243, 230, 0.52)';
        g.lineWidth = 1.4;
        g.beginPath();
        g.arc(0, 0, p.r + 6 + pulse, 0, Math.PI * 2);
        g.stroke();

        // Pearl body
        const grad = g.createRadialGradient(-3, -3, 2, 0, 0, p.r + 2);
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(0.55, '#ece2c8');
        grad.addColorStop(1, '#9fc4c8');
        g.fillStyle = grad;
        g.beginPath();
        g.arc(0, 0, p.r, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = PAL.ink;
        g.lineWidth = 2;
        g.stroke();

        // Highlight dot
        g.fillStyle = '#ffffff';
        g.beginPath();
        g.arc(-3.5, -3.5, 2.8, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }

      // Vermilion elixirs
      for (const e of elixirs) {
        const ratio = clamp(e.life / e.maxLife, 0, 1);
        g.save();
        g.translate(e.x, e.y);
        // Timer arc
        g.strokeStyle = PAL.gold;
        g.lineWidth = 3;
        g.beginPath();
        g.arc(0, 0, e.r + 7, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
        g.stroke();

        // Flame petals
        g.fillStyle = PAL.gold;
        for (let k = 0; k < 6; k++) {
          const a = e.phase * 0.4 + (k * Math.PI) / 3;
          g.beginPath();
          g.arc(Math.cos(a) * (e.r + 1), Math.sin(a) * (e.r + 1), 3.4, 0, Math.PI * 2);
          g.fill();
        }

        const grad = g.createRadialGradient(-3, -3, 2, 0, 0, e.r);
        grad.addColorStop(0, '#ffd485');
        grad.addColorStop(0.45, PAL.vermilion);
        grad.addColorStop(1, '#7c1a12');
        g.fillStyle = grad;
        g.beginPath();
        g.arc(0, 0, e.r, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = PAL.ink;
        g.lineWidth = 2.1;
        g.stroke();

        g.fillStyle = PAL.foam;
        g.font = 'bold 11px serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText('丹', 0, 1);
        g.restore();
      }
    }

    function drawStorms() {
      for (const s of storms) {
        g.save();
        g.translate(s.x, s.y);
        if (s.warmup > 0) {
          // Telegraph ring
          const prog = 1 - s.warmup / 1.65;
          g.strokeStyle = PAL.vermilion;
          g.lineWidth = 2;
          g.setLineDash([6, 4]);
          g.beginPath();
          g.arc(0, 0, s.r, 0, Math.PI * 2);
          g.stroke();
          g.setLineDash([]);

          g.fillStyle = 'rgba(25, 29, 36, 0.25)';
          g.beginPath();
          g.arc(0, 0, s.r * prog, 0, Math.PI * 2);
          g.fill();

          g.fillStyle = PAL.vermilion;
          g.font = 'bold 14px serif';
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          g.fillText('雷', 0, 1);
        } else {
          // Swirling Ukiyo-e sumi thundercloud
          const fade = Math.min(1, s.life / 1.5);
          g.globalAlpha = fade;
          g.rotate(time * 0.9 + s.seed);
          g.fillStyle = '#1b2029';
          g.strokeStyle = PAL.ink;
          g.lineWidth = 2.2;
          g.beginPath();
          for (let k = 0; k < 8; k++) {
            const a = (k * Math.PI) / 4;
            const px = Math.cos(a) * (s.r * 0.54);
            const py = Math.sin(a) * (s.r * 0.54);
            g.moveTo(px + s.r * 0.48, py);
            g.arc(px, py, s.r * 0.48, 0, Math.PI * 2);
          }
          g.fill();
          g.stroke();

          // Inner storm eye
          g.fillStyle = dragon.shield > 0 ? PAL.gold : '#2d3748';
          g.beginPath();
          g.arc(0, 0, s.r * 0.45, 0, Math.PI * 2);
          g.fill();

          // Jagged woodblock lightning arc
          g.strokeStyle = dragon.shield > 0 ? PAL.foam : PAL.gold;
          g.lineWidth = 2.3;
          g.beginPath();
          g.moveTo(-s.r * 0.65, -4);
          g.lineTo(-s.r * 0.15, 7);
          g.lineTo(s.r * 0.12, -8);
          g.lineTo(s.r * 0.68, 5);
          g.stroke();

          // Outer danger rim
          g.strokeStyle = dragon.shield > 0 ? PAL.gold : PAL.vermilion;
          g.lineWidth = 1.6;
          g.beginPath();
          g.arc(0, 0, s.r + 3 + Math.sin(time * 12) * 1.5, 0, Math.PI * 2);
          g.stroke();
        }
        g.restore();
      }
    }

    function drawDragon() {
      const segs = dragon.segments;
      if (!segs.length) return;
      const shielded = dragon.shield > 0;
      const bodyMain = shielded ? PAL.gold : '#1c5d99';
      const bodyDark = shielded ? '#9e6816' : PAL.indigoDeep;
      const finColor = shielded ? PAL.vermilion : PAL.vermilion;

      // Tail fin at end
      const tail = segs[segs.length - 1];
      g.save();
      g.translate(tail.x, tail.y);
      g.rotate(tail.angle + Math.PI);
      g.fillStyle = finColor;
      g.strokeStyle = PAL.ink;
      g.lineWidth = 1.8;
      g.beginPath();
      g.moveTo(0, 0);
      g.quadraticCurveTo(12, -12, 22, -6);
      g.quadraticCurveTo(14, 0, 22, 6);
      g.quadraticCurveTo(12, 12, 0, 0);
      g.fill();
      g.stroke();
      g.restore();

      // Body segments from tail to neck
      for (let i = segs.length - 1; i >= 1; i--) {
        const s = segs[i];
        const t = i / Math.max(1, segs.length - 1);
        const radius = lerp(12.2, 4.4, Math.pow(t, 0.85));
        const sway = Math.sin(time * 9 - i * 0.45) * 1.2;

        g.save();
        g.translate(s.x, s.y);
        g.rotate(s.angle);

        // Dorsal woodblock spikes every 2 segments
        if (i % 2 === 0 && i < segs.length - 1) {
          g.fillStyle = finColor;
          g.strokeStyle = PAL.ink;
          g.lineWidth = 1.4;
          g.beginPath();
          g.moveTo(-4, -radius * 0.85);
          g.lineTo(-10, -radius - 5.5 + sway * 0.5);
          g.lineTo(3, -radius * 0.65);
          g.closePath();
          g.fill();
          g.stroke();
        }

        // Main scale body
        g.fillStyle = i % 2 === 0 ? bodyMain : bodyDark;
        g.strokeStyle = PAL.ink;
        g.lineWidth = 1.9;
        g.beginPath();
        g.ellipse(0, 0, radius * 1.12, radius, 0, 0, Math.PI * 2);
        g.fill();
        g.stroke();

        // Cream belly ridge line
        g.fillStyle = PAL.paper;
        g.beginPath();
        g.ellipse(1, radius * 0.36, radius * 0.65, radius * 0.32, 0, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }

      // Dragon Head
      g.save();
      g.translate(dragon.x, dragon.y);
      g.rotate(dragon.angle);

      if (shielded) {
        g.strokeStyle = 'rgba(216, 162, 62, 0.72)';
        g.lineWidth = 3;
        g.beginPath();
        g.arc(0, 0, 22 + Math.sin(time * 14) * 2, 0, Math.PI * 2);
        g.stroke();
      }

      // Flowing whiskers
      const wWave = Math.sin(time * 11) * 5;
      g.strokeStyle = PAL.foam;
      g.lineWidth = 2.2;
      for (const side of [-1, 1]) {
        g.beginPath();
        g.moveTo(10, side * 6);
        g.bezierCurveTo(2, side * (17 + wWave), -10, side * (16 - wWave), -20, side * (22 + wWave * 0.6));
        g.stroke();
      }

      // Antler horns
      g.strokeStyle = PAL.paper;
      g.lineWidth = 2.6;
      for (const side of [-1, 1]) {
        g.beginPath();
        g.moveTo(-4, side * 7);
        g.lineTo(-15, side * 15);
        g.lineTo(-21, side * 12);
        g.moveTo(-11, side * 12);
        g.lineTo(-15, side * 19);
        g.stroke();
      }

      // Vermilion mane collar
      g.fillStyle = PAL.vermilion;
      g.strokeStyle = PAL.ink;
      g.lineWidth = 1.8;
      g.beginPath();
      g.moveTo(-11, -12);
      g.lineTo(-4, -15);
      g.lineTo(-2, 0);
      g.lineTo(-4, 15);
      g.lineTo(-11, 12);
      g.closePath();
      g.fill();
      g.stroke();

      // Head silhouette
      g.fillStyle = bodyMain;
      g.strokeStyle = PAL.ink;
      g.lineWidth = 2.2;
      g.beginPath();
      g.moveTo(19, 0);
      g.quadraticCurveTo(14, -11, -4, -12);
      g.quadraticCurveTo(-13, 0, -4, 12);
      g.quadraticCurveTo(14, 11, 19, 0);
      g.closePath();
      g.fill();
      g.stroke();

      // Snout crest & nostrils
      g.fillStyle = PAL.vermilion;
      g.beginPath();
      g.arc(13, -3.5, 2, 0, Math.PI * 2);
      g.arc(13, 3.5, 2, 0, Math.PI * 2);
      g.fill();

      // Fierce eyes
      for (const side of [-1, 1]) {
        g.fillStyle = PAL.gold;
        g.strokeStyle = PAL.ink;
        g.lineWidth = 1.5;
        g.beginPath();
        g.ellipse(4, side * 6.5, 3.6, 2.5, side * 0.25, 0, Math.PI * 2);
        g.fill();
        g.stroke();
        g.fillStyle = PAL.ink;
        g.beginPath();
        g.arc(5, side * 6.5, 1.3, 0, Math.PI * 2);
        g.fill();
      }
      g.restore();
    }

    function drawEffectsAndHud() {
      // Ripples
      for (const r of ripples) {
        g.save();
        g.globalAlpha = Math.max(0, r.life * 0.65);
        g.strokeStyle = r.color;
        g.lineWidth = 2;
        g.beginPath();
        g.arc(r.x, r.y, r.r, 0, Math.PI * 2);
        g.stroke();
        g.restore();
      }

      // Particles
      for (const p of particles) {
        g.save();
        g.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        g.fillStyle = p.color;
        g.beginPath();
        g.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }

      // Floating score popups
      for (const p of popups) {
        g.save();
        g.globalAlpha = clamp(p.life, 0, 1);
        g.font = 'bold 15px "PingFang SC", "Hiragino Sans GB", serif';
        g.textAlign = 'center';
        g.lineWidth = 3;
        g.strokeStyle = PAL.paper;
        g.strokeText(p.text, p.x, p.y);
        g.fillStyle = p.color;
        g.fillText(p.text, p.x, p.y);
        g.restore();
      }

      // Top scroll header bar (above frame)
      g.save();
      g.fillStyle = PAL.ink;
      g.font = 'bold 13px "PingFang SC", serif';
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      g.fillText(`得分 ${score}   连击 ×${combo}`, PAD, 24);

      // Dash stamina gauge in top-right header
      const barW = 112;
      const barH = 10;
      const bx = W - PAD - barW;
      const by = 19;
      g.fillStyle = PAL.ink;
      g.font = '12px "PingFang SC", serif';
      g.textAlign = 'right';
      g.fillText('御浪冲刺', bx - 8, 24);
      g.fillStyle = PAL.paperDark;
      g.fillRect(bx, by, barW, barH);
      g.fillStyle = dragon.shield > 0 ? PAL.gold : dragon.dashing ? PAL.vermilion : PAL.indigo;
      g.fillRect(bx, by, barW * dragon.stamina, barH);
      g.strokeStyle = PAL.ink;
      g.lineWidth = 1.5;
      g.strokeRect(bx, by, barW, barH);
      g.restore();

      // Mouse guide indicator
      if (state === 'playing' && controlMode === 'mouse' && mouse.active) {
        g.save();
        g.strokeStyle = 'rgba(247, 243, 230, 0.55)';
        g.lineWidth = 1.4;
        g.beginPath();
        g.arc(mouse.x, mouse.y, 8, 0, Math.PI * 2);
        g.stroke();
        g.restore();
      }

      if (flashAlpha > 0) {
        g.fillStyle = `rgba(200, 62, 43, ${flashAlpha * 0.45})`;
        g.fillRect(0, 0, W, H);
      }

      // Game over woodblock scroll cartouche
      if (state === 'gameover') {
        g.save();
        g.fillStyle = 'rgba(16, 47, 87, 0.58)';
        g.fillRect(0, 0, W, H);

        const cw = Math.min(340, W - 48);
        const ch = 205;
        const cx = (W - cw) / 2;
        const cy = (H - ch) / 2;

        g.fillStyle = PAL.paper;
        g.fillRect(cx, cy, cw, ch);
        g.strokeStyle = PAL.ink;
        g.lineWidth = 3;
        g.strokeRect(cx, cy, cw, ch);
        g.strokeStyle = PAL.vermilion;
        g.lineWidth = 1.5;
        g.strokeRect(cx + 6, cy + 6, cw - 12, ch - 12);

        g.fillStyle = PAL.vermilion;
        g.font = 'bold 26px "STKaiti", "PingFang SC", serif';
        g.textAlign = 'center';
        g.fillText('沧海龙陨', W / 2, cy + 48);

        g.fillStyle = PAL.ink;
        g.font = '14px "PingFang SC", serif';
        g.fillText(`${dragon.deathReason || '修行止步'} · 吞噬 ${pearlsEaten} 颗夜明珠`, W / 2, cy + 82);

        g.fillStyle = PAL.indigoDeep;
        g.font = 'bold 20px "PingFang SC", serif';
        g.fillText(`本局得分 ${score}  |  最高 ${Math.max(score, ctx.getBestScore())}`, W / 2, cy + 120);

        // Restart button block
        const bw = 156;
        const bh = 38;
        const rbx = W / 2 - bw / 2;
        const rby = cy + 144;
        g.fillStyle = PAL.vermilion;
        g.fillRect(rbx, rby, bw, bh);
        g.strokeStyle = PAL.ink;
        g.lineWidth = 2;
        g.strokeRect(rbx, rby, bw, bh);
        g.fillStyle = PAL.foam;
        g.font = 'bold 15px "PingFang SC", serif';
        g.fillText('再战沧海 (空格)', W / 2, rby + 24);
        g.restore();
      }
    }

    function render() {
      g.save();
      if (shake > 0.2) {
        g.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
      }
      drawBackdrop();
      drawPearls();
      drawStorms();
      drawDragon();
      drawEffectsAndHud();
      g.restore();
    }

    // Pointer & keyboard listeners
    function toLocal(e) {
      const rect = canvas.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    }

    const onPointerMove = (e) => {
      const p = toLocal(e);
      mouse.x = p.x;
      mouse.y = p.y;
      mouse.active = true;
      controlMode = 'mouse';
    };
    const onPointerDown = (e) => {
      const p = toLocal(e);
      mouse.x = p.x;
      mouse.y = p.y;
      mouse.active = true;
      if (state === 'gameover') {
        initGame();
        ctx.audio.sfx('click', 'ink');
        return;
      }
      mouse.down = true;
      controlMode = 'mouse';
    };
    const onPointerUp = () => {
      mouse.down = false;
    };

    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointerup', onPointerUp);
    ctx.addCleanup(() => {
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
    });

    ctx.onKey((e) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', ' '].includes(e.key) || e.code === 'Space') {
        e.preventDefault();
      }
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = true;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = true;
      if (e.code === 'Space') {
        if (state === 'gameover') {
          initGame();
          ctx.audio.sfx('click', 'ink');
        } else {
          keys.dash = true;
        }
      }
      if ((e.key === 'r' || e.key === 'R') && state === 'gameover') {
        initGame();
      }
    }, 'keydown');

    ctx.onKey((e) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = false;
      if (e.code === 'Space') keys.dash = false;
    }, 'keyup');

    ctx.onResize(() => {
      const s = view.resize();
      W = s.w;
      H = s.h;
      if (dragon) {
        dragon.x = clamp(dragon.x, PAD + 18, W - PAD - 18);
        dragon.y = clamp(dragon.y, PAD + 36, H - PAD - 18);
      }
    });

    initGame();
    ctx.raf((dt) => {
      update(dt);
      render();
    });

    return {
      restart() {
        initGame();
      },
      destroy() {},
    };
  },
};
