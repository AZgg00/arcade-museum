// g002 - 矢量星尘 (Vector Asteroids)
// Visual Style: 1979绿磷矢量CRT (Green Phosphor Vector CRT Oscilloscope)
// Palette: ['#041309', '#39ff7a', '#b6ffd0']

export default {
  id: 'g002',
  mount(container, ctx) {
    const { clamp, dist, createHiDPICanvas } = ctx.utils;

    container.style.position = 'relative';
    container.style.overflow = 'hidden';
    container.style.userSelect = 'none';
    container.style.background = '#041309';

    const surface = createHiDPICanvas(container);
    const { ctx: g } = surface;
    let W = surface.w;
    let H = surface.h;

    const FONT_MONO = '"SF Mono", "Courier New", "Menlo", monospace';

    const overlay = document.createElement('div');
    overlay.style.cssText = `
      position:absolute; inset:0; display:flex; align-items:center; justify-content:center;
      pointer-events:none; z-index:10; font-family:${FONT_MONO};
    `;
    container.appendChild(overlay);
    ctx.addCleanup(() => overlay.remove());

    // State
    let state = 'ready'; // 'ready' | 'playing' | 'gameover'
    let score = 0;
    let bestScore = ctx.getBestScore() || 0;
    let nextExtraLife = 5000;
    let lives = 3;
    let wave = 1;
    let waveBannerTimer = 0;
    let screenShake = 0;
    let ufoTimer = 11;
    let ufoSoundCooldown = 0;
    let thrustSoundCooldown = 0;
    let totalDestroyed = 0;

    // Input
    const keys = {
      left: false,
      right: false,
      thrust: false,
      fire: false,
      shield: false,
    };

    // Entities
    let ship = null;
    let asteroids = [];
    let bullets = [];
    let ufos = [];
    let enemyBullets = [];
    let sparks = [];
    let debrisLines = [];
    let floatPopups = [];
    let bgStars = [];

    function initStars() {
      bgStars = Array.from({ length: 55 }, () => ({
        x: Math.random() * W,
        y: Math.random() * H,
        b: 0.15 + Math.random() * 0.45,
        phase: Math.random() * Math.PI * 2,
      }));
    }
    initStars();

    function createShip() {
      return {
        x: W * 0.5,
        y: H * 0.5,
        vx: 0,
        vy: 0,
        angle: -Math.PI / 2,
        r: 14,
        invuln: 2.6,
        fireCooldown: 0,
        shieldEnergy: 100,
        shieldActive: false,
        alive: true,
        respawnTimer: 0,
        trail: [],
      };
    }

    function createAsteroid(x, y, sizeTier) {
      // sizeTier: 3 = Large, 2 = Medium, 1 = Small
      const r = sizeTier === 3 ? 42 : sizeTier === 2 ? 24 : 13;
      const spd = (sizeTier === 3 ? 52 : sizeTier === 2 ? 88 : 132) * (1 + (wave - 1) * 0.08);
      const ang = Math.random() * Math.PI * 2;
      const verts = [];
      const count = sizeTier === 3 ? 11 : sizeTier === 2 ? 9 : 7;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2;
        const jitter = 0.72 + Math.random() * 0.42;
        verts.push({ x: Math.cos(a) * r * jitter, y: Math.sin(a) * r * jitter });
      }
      return {
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * (sizeTier === 1 ? 3.2 : 1.7),
        r,
        sizeTier,
        verts,
      };
    }

    function spawnWave(waveNum) {
      wave = waveNum;
      waveBannerTimer = 2.0;
      const count = Math.min(11, 3 + waveNum);
      for (let i = 0; i < count; i++) {
        let ax, ay;
        for (let tries = 0; tries < 25; tries++) {
          ax = Math.random() * W;
          ay = Math.random() * H;
          if (!ship || dist(ax, ay, ship.x, ship.y) > 170) break;
        }
        asteroids.push(createAsteroid(ax, ay, 3));
      }
      ufoTimer = Math.max(6.5, 13 - waveNum * 0.8);
      ctx.audio.playTone(320, 0.14, 'square', 0.15, 640);
      updateHud();
    }

    function spawnUFO() {
      const elite = wave >= 2 && Math.random() < Math.min(0.65, 0.25 + wave * 0.08);
      const fromLeft = Math.random() < 0.5;
      const y = 75 + Math.random() * (H - 150);
      const speed = elite ? 145 : 95;
      ufos.push({
        x: fromLeft ? -25 : W + 25,
        y,
        vx: fromLeft ? speed : -speed,
        vy: 0,
        r: elite ? 14 : 21,
        elite,
        shootTimer: elite ? 1.0 : 1.45,
        maneuverTimer: 1.4,
      });
    }

    function addScore(pts, x, y) {
      score += pts;
      if (score >= nextExtraLife) {
        lives = Math.min(5, lives + 1);
        nextExtraLife += 5000;
        floatPopups.push({ x: W * 0.5, y: H * 0.3, text: '+1 EXTRA SHIP', life: 1.5, maxLife: 1.5 });
        ctx.audio.sfx('win', 'retro');
      }
      if (x !== undefined && y !== undefined) {
        floatPopups.push({ x, y, text: `+${pts}`, life: 0.9, maxLife: 0.9 });
      }
      ctx.reportScore(score);
      updateHud();
    }

    function spawnVectorExplosion(x, y, count = 14, shards = 5, scale = 1) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = (55 + Math.random() * 190) * scale;
        sparks.push({
          x,
          y,
          vx: Math.cos(a) * s,
          vy: Math.sin(a) * s,
          life: 0.35 + Math.random() * 0.45,
          maxLife: 0.8,
        });
      }
      for (let i = 0; i < shards; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = (40 + Math.random() * 110) * scale;
        debrisLines.push({
          x,
          y,
          vx: Math.cos(a) * s,
          vy: Math.sin(a) * s,
          angle: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 8,
          len: (8 + Math.random() * 14) * scale,
          life: 0.6 + Math.random() * 0.45,
          maxLife: 1.05,
        });
      }
    }

    function updateHud() {
      const sh = ship ? Math.round(ship.shieldEnergy) : 0;
      ctx.setHudInfo(`SCORE ${String(score).padStart(6, '0')} | SECTOR ${wave} | SHIPS ${lives} | SHIELD ${sh}%`);
    }

    function showOverlay(mode) {
      overlay.innerHTML = '';
      if (mode === 'playing') {
        overlay.style.pointerEvents = 'none';
        return;
      }
      overlay.style.pointerEvents = 'auto';
      const box = document.createElement('div');
      box.style.cssText = `
        background: rgba(4, 19, 9, 0.92);
        border: 2px solid #39ff7a;
        box-shadow: 0 0 28px rgba(57, 255, 122, 0.28), inset 0 0 20px rgba(57, 255, 122, 0.08);
        padding: 26px 34px;
        text-align: center;
        color: #b6ffd0;
        max-width: 440px;
        width: 88%;
      `;
      if (mode === 'ready') {
        box.innerHTML = `
          <div style="font-size:11px;letter-spacing:4px;color:#39ff7a;margin-bottom:8px;">// VECTOR CRT OSCILLOSCOPE 1979 //</div>
          <h2 style="margin:0 0 10px;font-size:30px;letter-spacing:4px;color:#b6ffd0;text-shadow:0 0 12px #39ff7a;">矢量星尘</h2>
          <p style="margin:0 0 16px;font-size:13px;line-height:1.75;color:#8be8ad;">
            惯性太空战机，击碎分裂陨石与巡逻飞碟。<br/>
            <span style="color:#b6ffd0;">W / ↑</span> 推进 &nbsp;|&nbsp; <span style="color:#b6ffd0;">A D / ← →</span> 转向<br/>
            <span style="color:#b6ffd0;">空格</span> 射击 &nbsp;|&nbsp; <span style="color:#b6ffd0;">S / ↓ / Shift</span> 能量护盾
          </p>
          <button style="
            background:transparent; color:#39ff7a; border:2px solid #39ff7a;
            padding:10px 30px; font-family:${FONT_MONO}; font-size:15px; font-weight:700;
            letter-spacing:3px; cursor:pointer; box-shadow:0 0 14px rgba(57,255,122,0.35);
          ">[ INSERT COIN / START ]</button>
        `;
      } else {
        box.innerHTML = `
          <div style="font-size:11px;letter-spacing:4px;color:#39ff7a;margin-bottom:6px;">SIGNAL LOST // SECTOR ${wave}</div>
          <h2 style="margin:0 0 14px;font-size:28px;letter-spacing:4px;color:#b6ffd0;text-shadow:0 0 14px #39ff7a;">战机损毁</h2>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:12px 0 20px;padding:12px;border:1px solid rgba(57,255,122,0.35);background:rgba(57,255,122,0.06);">
            <div><div style="font-size:11px;color:#62c987;">SCORE</div><div style="font-size:24px;font-weight:700;color:#b6ffd0;">${score}</div></div>
            <div><div style="font-size:11px;color:#62c987;">HI-SCORE</div><div style="font-size:24px;font-weight:700;color:#39ff7a;">${Math.max(score, bestScore)}</div></div>
            <div><div style="font-size:11px;color:#62c987;">SECTOR</div><div style="font-size:16px;">${wave}</div></div>
            <div><div style="font-size:11px;color:#62c987;">TARGETS</div><div style="font-size:16px;">${totalDestroyed}</div></div>
          </div>
          <button style="
            background:#39ff7a; color:#041309; border:none;
            padding:10px 30px; font-family:${FONT_MONO}; font-size:15px; font-weight:800;
            letter-spacing:3px; cursor:pointer; box-shadow:0 0 18px rgba(57,255,122,0.5);
          ">[ REBOOT SECTOR ]</button>
        `;
      }
      overlay.appendChild(box);
      const btn = box.querySelector('button');
      if (btn) {
        btn.addEventListener('click', () => {
          ctx.audio.sfx('click', 'retro');
          startGame();
        });
      }
    }

    function startGame() {
      state = 'playing';
      score = 0;
      nextExtraLife = 5000;
      lives = 3;
      totalDestroyed = 0;
      screenShake = 0;
      asteroids = [];
      bullets = [];
      ufos = [];
      enemyBullets = [];
      sparks = [];
      debrisLines = [];
      floatPopups = [];
      ship = createShip();
      showOverlay('playing');
      ctx.reportScore(0);
      ctx.reportState('playing');
      spawnWave(1);
    }

    function killShip() {
      if (!ship || !ship.alive || ship.invuln > 0) return;
      ship.alive = false;
      ship.respawnTimer = 1.65;
      lives--;
      screenShake = 14;
      spawnVectorExplosion(ship.x, ship.y, 26, 9, 1.35);
      ctx.audio.sfx('explosion', 'retro');
      updateHud();
      if (lives <= 0) {
        state = 'gameover';
        if (score > bestScore) bestScore = score;
        ctx.reportScore(score);
        ctx.reportState('gameover');
        showOverlay('gameover');
      }
    }

    function destroyAsteroid(idx) {
      const a = asteroids[idx];
      asteroids.splice(idx, 1);
      totalDestroyed++;
      const pts = a.sizeTier === 3 ? 20 : a.sizeTier === 2 ? 50 : 100;
      addScore(pts, a.x, a.y);
      screenShake = Math.max(screenShake, a.sizeTier * 2.5);
      spawnVectorExplosion(a.x, a.y, a.sizeTier * 6 + 4, a.sizeTier * 2 + 2, a.sizeTier * 0.35 + 0.45);
      ctx.audio.playNoise(0.14 + a.sizeTier * 0.04, 0.28, 80, 1200);
      ctx.audio.playTone(90 + (4 - a.sizeTier) * 45, 0.14, 'sawtooth', 0.18, 42);

      if (a.sizeTier > 1) {
        for (let k = 0; k < 2; k++) {
          const child = createAsteroid(a.x, a.y, a.sizeTier - 1);
          child.vx += a.vx * 0.35;
          child.vy += a.vy * 0.35;
          asteroids.push(child);
        }
      }
    }

    // Wrap coordinate helper
    function wrap(obj) {
      if (obj.x < 0) obj.x += W;
      if (obj.x > W) obj.x -= W;
      if (obj.y < 0) obj.y += H;
      if (obj.y > H) obj.y -= H;
    }

    // Key handlers
    function handleKey(e, down) {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = down;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = down;
      if (e.code === 'ArrowUp' || e.code === 'KeyW') keys.thrust = down;
      if (e.code === 'Space' || e.code === 'KeyJ') {
        keys.fire = down;
        if (down && state !== 'playing') {
          ctx.audio.sfx('click', 'retro');
          startGame();
        }
      }
      if (e.code === 'ArrowDown' || e.code === 'KeyS' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        keys.shield = down;
      }
    }

    ctx.onKey((e) => handleKey(e, true), 'keydown');
    ctx.onKey((e) => handleKey(e, false), 'keyup');

    ctx.onResize(() => {
      const s = surface.resize();
      W = s.w;
      H = s.h;
      initStars();
    });

    // Vector phosphor stroke helper (outer green glow + bright core)
    function strokePhosphor(drawPathFn, width = 1.8, bright = false) {
      g.save();
      g.strokeStyle = 'rgba(57, 255, 122, 0.34)';
      g.lineWidth = width * 3.1;
      g.lineJoin = 'round';
      g.lineCap = 'round';
      g.beginPath();
      drawPathFn();
      g.stroke();

      g.strokeStyle = bright ? '#d9ffe8' : '#39ff7a';
      g.lineWidth = width;
      g.beginPath();
      drawPathFn();
      g.stroke();
      g.restore();
    }

    // Draw wrapped ghost positions near edges
    function drawWrapped(x, y, margin, drawAt) {
      const xs = [x];
      const ys = [y];
      if (x < margin) xs.push(x + W);
      if (x > W - margin) xs.push(x - W);
      if (y < margin) ys.push(y + H);
      if (y > H - margin) ys.push(y - H);
      for (const px of xs) {
        for (const py of ys) {
          drawAt(px, py);
        }
      }
    }

    function drawShipAt(px, py, time) {
      if (!ship || !ship.alive) return;
      if (ship.invuln > 0 && Math.floor(time * 16) % 2 === 0) return;
      g.save();
      g.translate(px, py);
      g.rotate(ship.angle);

      // Classic sharp delta vector ship
      strokePhosphor(() => {
        g.moveTo(18, 0);
        g.lineTo(-13, -11);
        g.lineTo(-8, 0);
        g.lineTo(-13, 11);
        g.closePath();
      }, 2.0, true);

      // Thruster flame
      if (keys.thrust && state === 'playing') {
        const flicker = 14 + Math.sin(time * 70) * 6 + Math.random() * 5;
        strokePhosphor(() => {
          g.moveTo(-9, -5);
          g.lineTo(-9 - flicker, 0);
          g.lineTo(-9, 5);
        }, 1.6, false);
      }

      // Active energy shield hexagon
      if (ship.shieldActive) {
        strokePhosphor(() => {
          for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2 + time * 2.5;
            const sx = Math.cos(a) * 25;
            const sy = Math.sin(a) * 25;
            if (i === 0) g.moveTo(sx, sy);
            else g.lineTo(sx, sy);
          }
          g.closePath();
        }, 1.7, true);
      }
      g.restore();
    }

    function drawUFO(u) {
      const s = u.r;
      g.save();
      g.translate(u.x, u.y);
      strokePhosphor(() => {
        // Saucer hull
        g.moveTo(-s, 0);
        g.lineTo(-s * 0.55, -s * 0.42);
        g.lineTo(s * 0.55, -s * 0.42);
        g.lineTo(s, 0);
        g.lineTo(s * 0.55, s * 0.42);
        g.lineTo(-s * 0.55, s * 0.42);
        g.closePath();
        // Middle belt
        g.moveTo(-s, 0);
        g.lineTo(s, 0);
        // Dome
        g.moveTo(-s * 0.42, -s * 0.42);
        g.lineTo(-s * 0.24, -s * 0.85);
        g.lineTo(s * 0.24, -s * 0.85);
        g.lineTo(s * 0.42, -s * 0.42);
      }, 1.7, u.elite);
      g.restore();
    }

    function drawCRTHud() {
      g.save();
      // Subtle oscilloscope bezel corners
      g.strokeStyle = 'rgba(57, 255, 122, 0.35)';
      g.lineWidth = 1.5;
      const m = 12;
      const l = 22;
      g.beginPath();
      g.moveTo(m, m + l); g.lineTo(m, m); g.lineTo(m + l, m);
      g.moveTo(W - m - l, m); g.lineTo(W - m, m); g.lineTo(W - m, m + l);
      g.moveTo(m, H - m - l); g.lineTo(m, H - m); g.lineTo(m + l, H - m);
      g.moveTo(W - m - l, H - m); g.lineTo(W - m, H - m); g.lineTo(W - m, H - m - l);
      g.stroke();

      // Top-left Score & Sector
      g.fillStyle = '#b6ffd0';
      g.font = `700 22px ${FONT_MONO}`;
      g.textAlign = 'left';
      g.textBaseline = 'top';
      g.fillText(String(score).padStart(6, '0'), 24, 20);

      g.fillStyle = 'rgba(57, 255, 122, 0.8)';
      g.font = `600 12px ${FONT_MONO}`;
      g.fillText(`SECTOR ${String(wave).padStart(2, '0')}  HI ${String(Math.max(score, bestScore)).padStart(6, '0')}`, 24, 46);

      // Life icons (mini vector ships)
      for (let i = 0; i < lives; i++) {
        g.save();
        g.translate(W - 34 - i * 24, 32);
        g.rotate(-Math.PI / 2);
        g.strokeStyle = '#39ff7a';
        g.lineWidth = 1.5;
        g.beginPath();
        g.moveTo(9, 0);
        g.lineTo(-6, -5.5);
        g.lineTo(-3.5, 0);
        g.lineTo(-6, 5.5);
        g.closePath();
        g.stroke();
        g.restore();
      }

      // Shield gauge top-right below lives
      if (ship) {
        const barW = 104;
        const bx = W - 24 - barW;
        const by = 52;
        g.strokeStyle = 'rgba(57, 255, 122, 0.5)';
        g.lineWidth = 1;
        g.strokeRect(bx, by, barW, 8);
        g.fillStyle = ship.shieldActive ? '#b6ffd0' : '#39ff7a';
        g.fillRect(bx + 1.5, by + 1.5, (barW - 3) * clamp(ship.shieldEnergy / 100, 0, 1), 5);
        g.fillStyle = 'rgba(57, 255, 122, 0.75)';
        g.font = `600 10px ${FONT_MONO}`;
        g.textAlign = 'right';
        g.fillText('SHIELD [SHIFT/S]', W - 24, 65);
      }

      if (waveBannerTimer > 0 && state === 'playing') {
        g.globalAlpha = clamp(waveBannerTimer, 0, 1);
        g.fillStyle = '#b6ffd0';
        g.font = `700 26px ${FONT_MONO}`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(`-- SECTOR ${wave} --`, W * 0.5, H * 0.28);
      }
      g.restore();
    }

    // Main loop
    ctx.raf((dt, time) => {
      if (screenShake > 0) screenShake = Math.max(0, screenShake - dt * 26);
      if (waveBannerTimer > 0) waveBannerTimer = Math.max(0, waveBannerTimer - dt);

      // Update game logic
      if (state === 'playing' && ship) {
        // Ship respawn
        if (!ship.alive) {
          ship.respawnTimer -= dt;
          if (ship.respawnTimer <= 0 && lives > 0) {
            ship.x = W * 0.5;
            ship.y = H * 0.5;
            ship.vx = 0;
            ship.vy = 0;
            ship.angle = -Math.PI / 2;
            ship.invuln = 2.8;
            ship.alive = true;
            ship.shieldEnergy = 100;
            ctx.audio.playTone(260, 0.2, 'triangle', 0.2, 520);
          }
        } else {
          if (ship.invuln > 0) ship.invuln = Math.max(0, ship.invuln - dt);
          if (ship.fireCooldown > 0) ship.fireCooldown = Math.max(0, ship.fireCooldown - dt);

          // Rotation & Thrust
          const turnSpeed = 4.4;
          if (keys.left) ship.angle -= turnSpeed * dt;
          if (keys.right) ship.angle += turnSpeed * dt;

          if (keys.thrust) {
            const accel = 390;
            ship.vx += Math.cos(ship.angle) * accel * dt;
            ship.vy += Math.sin(ship.angle) * accel * dt;
            const maxSpd = 380;
            const spd = Math.hypot(ship.vx, ship.vy);
            if (spd > maxSpd) {
              ship.vx = (ship.vx / spd) * maxSpd;
              ship.vy = (ship.vy / spd) * maxSpd;
            }
            thrustSoundCooldown -= dt;
            if (thrustSoundCooldown <= 0) {
              ctx.audio.playNoise(0.06, 0.09, 120, 480);
              thrustSoundCooldown = 0.08;
            }
          }

          // Space friction (very light drag for crisp arcade feel)
          const drag = Math.pow(0.992, dt * 60);
          ship.vx *= drag;
          ship.vy *= drag;
          ship.x += ship.vx * dt;
          ship.y += ship.vy * dt;
          wrap(ship);

          // Afterglow trail
          ship.trail.push({ x: ship.x, y: ship.y, a: 0.45 });
          if (ship.trail.length > 10) ship.trail.shift();
          for (const t of ship.trail) t.a *= 0.86;

          // Shield activation
          if (keys.shield && ship.shieldEnergy > 6) {
            ship.shieldActive = true;
            ship.shieldEnergy = Math.max(0, ship.shieldEnergy - 44 * dt);
          } else {
            ship.shieldActive = false;
            ship.shieldEnergy = Math.min(100, ship.shieldEnergy + 13 * dt);
          }

          // Firing
          if (keys.fire && ship.fireCooldown <= 0 && bullets.length < 7) {
            const bSpd = 560;
            bullets.push({
              x: ship.x + Math.cos(ship.angle) * 18,
              y: ship.y + Math.sin(ship.angle) * 18,
              vx: Math.cos(ship.angle) * bSpd + ship.vx * 0.25,
              vy: Math.sin(ship.angle) * bSpd + ship.vy * 0.25,
              life: 1.05,
            });
            ship.fireCooldown = 0.16;
            ctx.audio.playTone(920, 0.07, 'square', 0.16, 260);
          }
        }

        // Spawn patrol UFOs
        ufoTimer -= dt;
        if (ufoTimer <= 0 && ufos.length === 0) {
          spawnUFO();
          ufoTimer = Math.max(9, 18 - wave * 1.1);
        }

        // Update bullets
        for (let i = bullets.length - 1; i >= 0; i--) {
          const b = bullets[i];
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          wrap(b);
          b.life -= dt;
          if (b.life <= 0) {
            bullets.splice(i, 1);
            continue;
          }

          // Hit asteroids
          let hit = false;
          for (let j = asteroids.length - 1; j >= 0; j--) {
            if (dist(b.x, b.y, asteroids[j].x, asteroids[j].y) < asteroids[j].r + 4) {
              destroyAsteroid(j);
              hit = true;
              break;
            }
          }
          if (hit) {
            bullets.splice(i, 1);
            continue;
          }

          // Hit UFOs
          for (let j = ufos.length - 1; j >= 0; j--) {
            const u = ufos[j];
            if (dist(b.x, b.y, u.x, u.y) < u.r + 5) {
              totalDestroyed++;
              addScore(u.elite ? 500 : 200, u.x, u.y);
              spawnVectorExplosion(u.x, u.y, 24, 8, 1.25);
              ctx.audio.sfx('explosion', 'retro');
              screenShake = Math.max(screenShake, 10);
              ufos.splice(j, 1);
              bullets.splice(i, 1);
              break;
            }
          }
        }

        // Update asteroids & ship collisions
        for (let i = asteroids.length - 1; i >= 0; i--) {
          const a = asteroids[i];
          a.x += a.vx * dt;
          a.y += a.vy * dt;
          a.rot += a.vrot * dt;
          wrap(a);

          if (ship.alive && dist(ship.x, ship.y, a.x, a.y) < a.r + (ship.shieldActive ? 25 : ship.r * 0.78)) {
            if (ship.shieldActive) {
              // Deflect & shatter asteroid with shield!
              const pushAng = Math.atan2(a.y - ship.y, a.x - ship.x);
              ship.vx -= Math.cos(pushAng) * 90;
              ship.vy -= Math.sin(pushAng) * 90;
              ship.shieldEnergy = Math.max(0, ship.shieldEnergy - 22);
              destroyAsteroid(i);
            } else if (ship.invuln <= 0) {
              killShip();
            }
          }
        }

        // Update UFOs
        for (let i = ufos.length - 1; i >= 0; i--) {
          const u = ufos[i];
          u.maneuverTimer -= dt;
          if (u.maneuverTimer <= 0) {
            u.vy = (Math.random() - 0.5) * (u.elite ? 140 : 80);
            u.maneuverTimer = 1.0 + Math.random() * 1.1;
          }
          u.x += u.vx * dt;
          u.y += u.vy * dt;
          if (u.y < 40) { u.y = 40; u.vy = Math.abs(u.vy); }
          if (u.y > H - 40) { u.y = H - 40; u.vy = -Math.abs(u.vy); }

          // Warble sound
          ufoSoundCooldown -= dt;
          if (ufoSoundCooldown <= 0) {
            ctx.audio.playTone(u.elite ? 620 : 420, 0.14, 'triangle', 0.08, u.elite ? 780 : 320);
            ufoSoundCooldown = u.elite ? 0.22 : 0.34;
          }

          // UFO shoot
          u.shootTimer -= dt;
          if (u.shootTimer <= 0 && ship.alive) {
            let aim = Math.random() * Math.PI * 2;
            if (u.elite) {
              aim = Math.atan2(ship.y + ship.vy * 0.25 - u.y, ship.x + ship.vx * 0.25 - u.x) + (Math.random() - 0.5) * 0.18;
            } else {
              aim = Math.atan2(ship.y - u.y, ship.x - u.x) + (Math.random() - 0.5) * 0.75;
            }
            const spd = u.elite ? 310 : 230;
            enemyBullets.push({ x: u.x, y: u.y, vx: Math.cos(aim) * spd, vy: Math.sin(aim) * spd, life: 2.2 });
            ctx.audio.playTone(540, 0.09, 'sawtooth', 0.12, 220);
            u.shootTimer = u.elite ? 1.05 : 1.55;
          }

          // Ship-UFO collision
          if (ship.alive && dist(ship.x, ship.y, u.x, u.y) < u.r + (ship.shieldActive ? 25 : ship.r)) {
            if (ship.shieldActive) {
              addScore(u.elite ? 500 : 200, u.x, u.y);
              spawnVectorExplosion(u.x, u.y, 20, 6, 1.1);
              ctx.audio.sfx('explosion', 'retro');
              ufos.splice(i, 1);
              continue;
            } else if (ship.invuln <= 0) {
              killShip();
            }
          }

          if (u.x < -60 || u.x > W + 60) ufos.splice(i, 1);
        }

        // Enemy bullets
        for (let i = enemyBullets.length - 1; i >= 0; i--) {
          const eb = enemyBullets[i];
          eb.x += eb.vx * dt;
          eb.y += eb.vy * dt;
          wrap(eb);
          eb.life -= dt;
          if (eb.life <= 0) {
            enemyBullets.splice(i, 1);
            continue;
          }
          if (ship.alive && dist(eb.x, eb.y, ship.x, ship.y) < (ship.shieldActive ? 25 : ship.r * 0.85)) {
            enemyBullets.splice(i, 1);
            if (ship.shieldActive) {
              ctx.audio.playTone(760, 0.07, 'sine', 0.16, 1080);
              spawnVectorExplosion(eb.x, eb.y, 6, 0, 0.5);
            } else if (ship.invuln <= 0) {
              killShip();
            }
          }
        }

        // Next Sector when cleared
        if (asteroids.length === 0 && ufos.length === 0) {
          addScore(wave * 150, W * 0.5, H * 0.36);
          spawnWave(wave + 1);
        }

        updateHud();
      } else if (state === 'ready') {
        // Ambient drifting asteroids on title screen
        if (asteroids.length < 6) {
          asteroids.push(createAsteroid(Math.random() * W, Math.random() * H, 3));
        }
        for (const a of asteroids) {
          a.x += a.vx * dt * 0.5;
          a.y += a.vy * dt * 0.5;
          a.rot += a.vrot * dt * 0.5;
          wrap(a);
        }
      }

      // Particles & debris
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vx *= 0.96;
        s.vy *= 0.96;
        s.life -= dt;
        if (s.life <= 0) sparks.splice(i, 1);
      }
      for (let i = debrisLines.length - 1; i >= 0; i--) {
        const d = debrisLines[i];
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.angle += d.vrot * dt;
        d.life -= dt;
        if (d.life <= 0) debrisLines.splice(i, 1);
      }
      for (let i = floatPopups.length - 1; i >= 0; i--) {
        const p = floatPopups[i];
        p.y -= 28 * dt;
        p.life -= dt;
        if (p.life <= 0) floatPopups.splice(i, 1);
      }

      // Render CRT
      g.save();
      if (screenShake > 0.2) {
        g.translate((Math.random() - 0.5) * screenShake, (Math.random() - 0.5) * screenShake);
      }

      ctx.styles.drawCRT(g, W, H, '#061f10', 'rgba(57, 255, 122, 0.055)');

      // Faint oscilloscope grid
      g.strokeStyle = 'rgba(57, 255, 122, 0.045)';
      g.lineWidth = 1;
      g.beginPath();
      for (let x = 0; x < W; x += 64) { g.moveTo(x, 0); g.lineTo(x, H); }
      for (let y = 0; y < H; y += 64) { g.moveTo(0, y); g.lineTo(W, y); }
      g.stroke();

      // Twinkling phosphor stars
      for (const st of bgStars) {
        const tw = st.b + Math.sin(time * 2.4 + st.phase) * 0.15;
        g.fillStyle = `rgba(182, 255, 208, ${clamp(tw, 0.08, 0.7)})`;
        g.fillRect(st.x, st.y, 1.5, 1.5);
      }

      // Asteroids (with wraparound ghosts)
      for (const a of asteroids) {
        drawWrapped(a.x, a.y, a.r + 6, (px, py) => {
          g.save();
          g.translate(px, py);
          g.rotate(a.rot);
          strokePhosphor(() => {
            for (let k = 0; k < a.verts.length; k++) {
              const v = a.verts[k];
              if (k === 0) g.moveTo(v.x, v.y);
              else g.lineTo(v.x, v.y);
            }
            g.closePath();
          }, 1.75, false);
          g.restore();
        });
      }

      // UFOs
      for (const u of ufos) drawUFO(u);

      // Ship persistence dots
      if (ship && ship.alive) {
        for (const tr of ship.trail) {
          g.fillStyle = `rgba(57, 255, 122, ${tr.a * 0.35})`;
          g.fillRect(tr.x - 1, tr.y - 1, 2.5, 2.5);
        }
        drawWrapped(ship.x, ship.y, 26, (px, py) => drawShipAt(px, py, time));
      }

      // Player plasma vector bolts
      for (const b of bullets) {
        strokePhosphor(() => {
          g.moveTo(b.x, b.y);
          g.lineTo(b.x - b.vx * 0.02, b.y - b.vy * 0.02);
        }, 2.4, true);
      }

      // Enemy diamond shots
      for (const eb of enemyBullets) {
        strokePhosphor(() => {
          g.moveTo(eb.x, eb.y - 4.5);
          g.lineTo(eb.x + 4.5, eb.y);
          g.lineTo(eb.x, eb.y + 4.5);
          g.lineTo(eb.x - 4.5, eb.y);
          g.closePath();
        }, 1.6, true);
      }

      // Vector debris & sparks
      for (const d of debrisLines) {
        g.save();
        g.globalAlpha = clamp(d.life / d.maxLife, 0, 1);
        g.translate(d.x, d.y);
        g.rotate(d.angle);
        strokePhosphor(() => {
          g.moveTo(-d.len / 2, 0);
          g.lineTo(d.len / 2, 0);
        }, 1.5, false);
        g.restore();
      }
      for (const s of sparks) {
        g.fillStyle = `rgba(182, 255, 208, ${clamp(s.life / s.maxLife, 0, 1)})`;
        g.fillRect(s.x - 1.5, s.y - 1.5, 3, 3);
      }

      // Score popups
      g.font = `700 14px ${FONT_MONO}`;
      g.textAlign = 'center';
      for (const p of floatPopups) {
        g.fillStyle = `rgba(182, 255, 208, ${clamp(p.life / p.maxLife, 0, 1)})`;
        g.fillText(p.text, p.x, p.y);
      }

      drawCRTHud();

      // Subtle CRT glass vignette
      const vig = g.createRadialGradient(W * 0.5, H * 0.5, Math.min(W, H) * 0.35, W * 0.5, H * 0.5, Math.max(W, H) * 0.72);
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(1, 'rgba(0, 8, 3, 0.55)');
      g.fillStyle = vig;
      g.fillRect(0, 0, W, H);

      g.restore();
    });

    updateHud();
    showOverlay('ready');

    return {
      destroy() {},
      restart() {
        startGame();
      },
    };
  },
};
