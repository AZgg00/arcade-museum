// g039: 阿波罗登月舱 (Apollo Lunar Lander) — 1969阿波罗仪表盘
export default {
  id: 'g039',
  mount(container, ctx) {
    const { clamp, lerp, createSeededRng, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const g = view.ctx;
    let W = view.w, H = view.h;

    // Virtual world coordinate space
    const VW = 1000, VH = 600;
    const MISSIONS = [
      { name: '阿波罗11 · 静海基地', seed: 196911, gravity: 24, fuel: 100, startVx: 18, rough: 0.7, pads: [{ x: 260, w: 120, mult: 1 }, { x: 740, w: 72, mult: 2 }] },
      { name: '阿波罗12 · 风暴洋', seed: 196912, gravity: 27, fuel: 95, startVx: 28, rough: 1.0, pads: [{ x: 210, w: 96, mult: 1 }, { x: 640, w: 66, mult: 2 }, { x: 860, w: 54, mult: 3 }] },
      { name: '阿波罗14 · 弗拉毛罗高地', seed: 197114, gravity: 30, fuel: 92, startVx: -26, rough: 1.25, pads: [{ x: 350, w: 84, mult: 1 }, { x: 780, w: 58, mult: 3 }] },
      { name: '阿波罗15 · 哈德利溪谷', seed: 197115, gravity: 33, fuel: 88, startVx: 36, rough: 1.45, pads: [{ x: 180, w: 76, mult: 2 }, { x: 520, w: 56, mult: 3 }, { x: 840, w: 68, mult: 2 }] },
      { name: '阿波罗17 · 陶拉斯利特罗谷', seed: 197217, gravity: 36, fuel: 85, startVx: -42, rough: 1.65, pads: [{ x: 290, w: 62, mult: 2 }, { x: 700, w: 50, mult: 3 }] },
    ];

    const SAFE_VY = 36;    // displayed as 4.5 m/s (divide by 8)
    const SAFE_VX = 28;    // displayed as 3.5 m/s
    const SAFE_DEG = 12;   // degrees
    const THRUST_ACC = 72; // upward main engine acceleration

    const keys = { up: false, left: false, right: false };
    const touch = { up: false, left: false, right: false };

    let missionIdx = 0;
    let totalScore = 0;
    let phase = 'flying'; // flying | landed | crashed | victory
    let statusMsg = '';
    let statusSub = '';
    let terrain = [];
    let pads = [];
    let stars = [];
    let particles = [];
    let debris = [];
    let shake = 0;
    let soundTimer = 0;
    let missionTimer = 0;
    let lastGrade = '';

    const ship = { x: 160, y: 110, vx: 0, vy: 0, angle: 0, angVel: 0, fuel: 100, thrusting: false, rcs: 0 };

    function buildStars() {
      const rng = createSeededRng(19690720);
      stars = Array.from({ length: 85 }, () => ({
        x: rng() * VW,
        y: rng() * (VH * 0.72),
        r: 0.6 + rng() * 1.4,
        a: 0.25 + rng() * 0.75,
        tw: rng() * Math.PI * 2,
      }));
    }

    function buildTerrain(m) {
      const rng = createSeededRng(m.seed);
      const pts = [];
      const steps = 64;
      const dx = VW / steps;
      pads = m.pads.map((p) => {
        const py = clamp(VH - 95 - rng() * 130 * m.rough * 0.65, 360, VH - 68);
        return { x1: p.x - p.w / 2, x2: p.x + p.w / 2, cx: p.x, w: p.w, y: Math.round(py), mult: p.mult };
      });

      for (let i = 0; i <= steps; i++) {
        const x = i * dx;
        let y = VH - 115 - Math.sin(x * 0.011 + m.seed) * 65 * m.rough - Math.cos(x * 0.029) * 36 * m.rough + (rng() - 0.5) * 44 * m.rough;
        y = clamp(y, 240, VH - 55);
        pts.push({ x, y });
      }

      // Carve flat pads cleanly into terrain polyline
      for (const pad of pads) {
        for (let i = 0; i < pts.length; i++) {
          const p = pts[i];
          if (p.x >= pad.x1 - 14 && p.x <= pad.x2 + 14) {
            if (p.x >= pad.x1 && p.x <= pad.x2) {
              p.y = pad.y;
            } else {
              const distEdge = p.x < pad.x1 ? pad.x1 - p.x : p.x - pad.x2;
              p.y = lerp(pad.y, p.y, clamp(distEdge / 22, 0, 1));
            }
          }
        }
        // Insert exact pad endpoints
        pts.push({ x: pad.x1, y: pad.y }, { x: pad.x2, y: pad.y });
      }
      pts.sort((a, b) => a.x - b.x);
      // Deduplicate close x
      terrain = [];
      for (const p of pts) {
        if (!terrain.length || Math.abs(p.x - terrain[terrain.length - 1].x) > 1.5) terrain.push(p);
        else terrain[terrain.length - 1].y = p.y;
      }
      // Re-flatten strictly inside pads
      for (const pad of pads) {
        for (const p of terrain) {
          if (p.x >= pad.x1 - 0.5 && p.x <= pad.x2 + 0.5) p.y = pad.y;
        }
      }
    }

    function terrainYAt(x) {
      const cx = clamp(x, 0, VW);
      for (let i = 0; i < terrain.length - 1; i++) {
        const a = terrain[i], b = terrain[i + 1];
        if (cx >= a.x && cx <= b.x) {
          const t = (cx - a.x) / Math.max(0.001, b.x - a.x);
          return lerp(a.y, b.y, t);
        }
      }
      return VH - 60;
    }

    function loadMission(idx) {
      missionIdx = idx;
      const m = MISSIONS[missionIdx];
      buildTerrain(m);
      ship.x = m.startVx >= 0 ? 150 : VW - 150;
      ship.y = 105;
      ship.vx = m.startVx;
      ship.vy = 6;
      ship.angle = 0;
      ship.angVel = 0;
      ship.fuel = m.fuel;
      ship.thrusting = false;
      ship.rcs = 0;
      particles = [];
      debris = [];
      shake = 0;
      missionTimer = 0;
      phase = 'flying';
      statusMsg = '';
      statusSub = '';
      lastGrade = '';
      ctx.reportState('playing');
      ctx.setHudInfo(`任务 ${missionIdx + 1}/${MISSIONS.length} · ${m.name}`);
    }

    function resetAll() {
      totalScore = 0;
      ctx.reportScore(0);
      loadMission(0);
    }

    function emitParticle(x, y, vx, vy, life, size, color) {
      if (particles.length > 220) return;
      particles.push({ x, y, vx, vy, life, maxLife: life, size, color });
    }

    function crashShip(reason) {
      phase = 'crashed';
      statusMsg = '着陆失败 · 登月舱损毁';
      statusSub = reason;
      shake = 16;
      ctx.audio.sfx('explosion');
      ctx.reportState('gameover');
      const cols = ['#f59e0b', '#e2e8f0', '#ef4444', '#fde68a'];
      for (let i = 0; i < 42; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 25 + Math.random() * 145;
        emitParticle(ship.x, ship.y, Math.cos(a) * sp, Math.sin(a) * sp - 30, 0.7 + Math.random() * 0.9, 2 + Math.random() * 4, cols[i % cols.length]);
      }
      for (let i = 0; i < 9; i++) {
        const a = Math.random() * Math.PI * 2;
        debris.push({
          x: ship.x, y: ship.y,
          vx: Math.cos(a) * (30 + Math.random() * 90),
          vy: -30 - Math.random() * 90,
          rot: Math.random() * 6, vr: (Math.random() - 0.5) * 9,
          w: 5 + Math.random() * 7, h: 3 + Math.random() * 4,
          col: i % 2 === 0 ? '#f59e0b' : '#cbd5e1',
        });
      }
    }

    function succeedLanding(pad) {
      const deg = Math.abs((ship.angle * 180) / Math.PI);
      const perfect = Math.abs(ship.vy) < 16 && Math.abs(ship.vx) < 12 && deg < 5;
      const fuelBonus = Math.round(ship.fuel * 6);
      const softBonus = Math.round(Math.max(0, SAFE_VY - Math.abs(ship.vy)) * 10);
      const gain = Math.round((300 + softBonus) * pad.mult + fuelBonus + (perfect ? 250 : 0));
      totalScore += gain;
      ctx.reportScore(totalScore);
      lastGrade = perfect ? '完美着陆 (EAGLE HAS LANDED!)' : '安全着陆 (CONTACT LIGHT)';
      ship.vx = 0; ship.vy = 0; ship.angVel = 0; ship.angle = 0; ship.thrusting = false;
      ship.y = pad.y - 16;

      if (missionIdx + 1 >= MISSIONS.length) {
        phase = 'victory';
        statusMsg = '阿波罗全系列登月任务圆满完成!';
        statusSub = `本关 +${gain} 分 (平台 ${pad.mult}x · 剩余燃料 ${Math.round(ship.fuel)}%)`;
        ctx.audio.sfx('win');
        ctx.reportState('won');
      } else {
        phase = 'landed';
        statusMsg = lastGrade;
        statusSub = `本关 +${gain} 分 (平台 ${pad.mult}x · 燃料奖励 +${fuelBonus})`;
        ctx.audio.sfx('bell');
        ctx.audio.sfx('score');
      }
    }

    function evaluateTouchdown() {
      const cos = Math.cos(ship.angle), sin = Math.sin(ship.angle);
      // Left and right footpads in world coords
      const lx = ship.x + (-13 * cos - 16 * sin);
      const ly = ship.y + (-13 * sin + 16 * cos);
      const rx = ship.x + (13 * cos - 16 * sin);
      const ry = ship.y + (13 * sin + 16 * cos);
      const topY = ship.y + (-14 * cos);

      const gL = terrainYAt(lx);
      const gR = terrainYAt(rx);
      const gC = terrainYAt(ship.x);
      if (ly < gL && ry < gR && ship.y + 12 < gC && topY < gC) return;

      const deg = Math.abs((ship.angle * 180) / Math.PI);
      const pad = pads.find((p) => lx >= p.x1 - 4 && rx <= p.x2 + 4 && Math.abs(Math.max(ly, ry) - p.y) < 20);

      if (!pad) return crashShip('偏离平整着陆区，触碰崎岖月岩');
      if (deg > SAFE_DEG) return crashShip(`姿态倾角过大 (${deg.toFixed(1)}° > ${SAFE_DEG}°)`);
      if (ship.vy > SAFE_VY) return crashShip(`垂直下降过快 (${(ship.vy / 8).toFixed(1)} > ${(SAFE_VY / 8).toFixed(1)} m/s)`);
      if (Math.abs(ship.vx) > SAFE_VX) return crashShip(`水平滑移过快 (${(Math.abs(ship.vx) / 8).toFixed(1)} > ${(SAFE_VX / 8).toFixed(1)} m/s)`);

      succeedLanding(pad);
    }

    function update(dt) {
      const m = MISSIONS[missionIdx];
      if (shake > 0) shake = Math.max(0, shake - dt * 34);

      // Update particles & debris
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += m.gravity * 0.25 * dt;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }
      for (const d of debris) {
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.vy += m.gravity * 1.4 * dt;
        d.rot += d.vr * dt;
        const gy = terrainYAt(d.x);
        if (d.y > gy - 2) { d.y = gy - 2; d.vy *= -0.35; d.vx *= 0.72; d.vr *= 0.7; }
      }

      if (phase !== 'flying') return;
      missionTimer += dt;

      const thr = (keys.up || touch.up) && ship.fuel > 0;
      const rotL = keys.left || touch.left;
      const rotR = keys.right || touch.right;
      ship.thrusting = thr;
      ship.rcs = (rotR ? 1 : 0) - (rotL ? 1 : 0);

      // Attitude control (smooth RCS with subtle stabilization)
      if (ship.rcs !== 0 && ship.fuel > 0) {
        ship.angVel += ship.rcs * 3.1 * dt;
        ship.fuel = Math.max(0, ship.fuel - 1.2 * dt);
        // Side RCS puff
        const side = -ship.rcs;
        const cos = Math.cos(ship.angle), sin = Math.sin(ship.angle);
        const px = ship.x + side * 12 * cos - (-6) * sin;
        const py = ship.y + side * 12 * sin + (-6) * cos;
        emitParticle(px, py, ship.vx + side * cos * 55, ship.vy + side * sin * 55, 0.16, 1.8, '#e2e8f0');
      } else {
        ship.angVel *= Math.pow(0.18, dt);
      }
      ship.angVel = clamp(ship.angVel, -2.1, 2.1);
      ship.angle = clamp(ship.angle + ship.angVel * dt, -Math.PI * 0.48, Math.PI * 0.48);

      // Gravity & Main Descent Engine
      ship.vy += m.gravity * dt;
      if (thr) {
        ship.vx += Math.sin(ship.angle) * THRUST_ACC * dt;
        ship.vy -= Math.cos(ship.angle) * THRUST_ACC * dt;
        ship.fuel = Math.max(0, ship.fuel - 11.5 * dt);

        // Exhaust plume
        const ex = ship.x - Math.sin(ship.angle) * 14;
        const ey = ship.y + Math.cos(ship.angle) * 14;
        for (let k = 0; k < 2; k++) {
          const spread = (Math.random() - 0.5) * 0.36;
          const spd = 95 + Math.random() * 85;
          emitParticle(
            ex + (Math.random() - 0.5) * 3,
            ey,
            ship.vx - Math.sin(ship.angle + spread) * spd,
            ship.vy + Math.cos(ship.angle + spread) * spd,
            0.22 + Math.random() * 0.18,
            2.2 + Math.random() * 2.5,
            Math.random() > 0.35 ? '#f59e0b' : '#fef3c7'
          );
        }
        // Lunar dust blowback when close to ground
        const alt = terrainYAt(ship.x) - (ship.y + 16);
        if (alt < 75 && alt > 0) {
          const gy = terrainYAt(ship.x);
          const dir = Math.random() > 0.5 ? 1 : -1;
          emitParticle(ship.x + (Math.random() - 0.5) * 14, gy - 2, dir * (35 + Math.random() * 70), -10 - Math.random() * 25, 0.45, 2.1, '#94a3b8');
        }

        soundTimer -= dt;
        if (soundTimer <= 0) {
          soundTimer = 0.085;
          ctx.audio.playNoise(0.09, 0.11, 140, 820);
        }
      } else {
        soundTimer = 0;
      }

      ship.x += ship.vx * dt;
      ship.y += ship.vy * dt;

      // Soft horizontal orbital wrap / boundary wall
      if (ship.x < 22) { ship.x = 22; ship.vx = Math.abs(ship.vx) * 0.4; }
      if (ship.x > VW - 22) { ship.x = VW - 22; ship.vx = -Math.abs(ship.vx) * 0.4; }
      if (ship.y < 36) { ship.y = 36; ship.vy = Math.max(0, ship.vy); }

      evaluateTouchdown();
    }

    function drawLander(c, x, y, angle, thrusting) {
      c.save();
      c.translate(x, y);
      c.rotate(angle);

      // Landing legs & footpads
      c.strokeStyle = '#cbd5e1';
      c.lineWidth = 1.8;
      c.beginPath();
      c.moveTo(-7, 4); c.lineTo(-13, 15);
      c.moveTo(7, 4); c.lineTo(13, 15);
      c.moveTo(-10, 10); c.lineTo(-4, 9);
      c.moveTo(10, 10); c.lineTo(4, 9);
      c.stroke();
      c.fillStyle = '#f59e0b';
      c.fillRect(-16, 14.5, 6, 2.2);
      c.fillRect(10, 14.5, 6, 2.2);

      // Engine bell
      c.fillStyle = '#475569';
      c.beginPath();
      c.moveTo(-4, 8); c.lineTo(4, 8); c.lineTo(6.5, 13.5); c.lineTo(-6.5, 13.5);
      c.closePath();
      c.fill();

      // Gold Kapton descent stage
      c.fillStyle = '#d97706';
      c.strokeStyle = '#fbbf24';
      c.lineWidth = 1.2;
      c.beginPath();
      c.moveTo(-9, 1); c.lineTo(9, 1); c.lineTo(10.5, 8.5); c.lineTo(-10.5, 8.5);
      c.closePath();
      c.fill();
      c.stroke();

      // Ascent cabin (Apollo metallic octagon)
      c.fillStyle = '#e2e8f0';
      c.strokeStyle = '#64748b';
      c.lineWidth = 1.1;
      c.beginPath();
      c.moveTo(-6, -11); c.lineTo(6, -11); c.lineTo(9, -5); c.lineTo(7, 1); c.lineTo(-7, 1); c.lineTo(-9, -5);
      c.closePath();
      c.fill();
      c.stroke();

      // Triangular Apollo cockpit windows
      c.fillStyle = '#0b0f14';
      c.beginPath();
      c.moveTo(-5.5, -7.5); c.lineTo(-1.2, -7.5); c.lineTo(-3.5, -4); c.closePath();
      c.moveTo(5.5, -7.5); c.lineTo(1.2, -7.5); c.lineTo(3.5, -4); c.closePath();
      c.fill();

      // Top radar dish / antenna
      c.strokeStyle = '#f59e0b';
      c.lineWidth = 1.2;
      c.beginPath();
      c.moveTo(0, -11); c.lineTo(0, -16);
      c.arc(0, -17, 2.4, 0.2 * Math.PI, 0.8 * Math.PI);
      c.stroke();

      // Active glow cone when thrusting
      if (thrusting) {
        const fl = 14 + Math.random() * 14;
        const grad = c.createLinearGradient(0, 13, 0, 13 + fl);
        grad.addColorStop(0, '#fef3c7');
        grad.addColorStop(0.5, '#f59e0b');
        grad.addColorStop(1, 'rgba(245,158,11,0)');
        c.fillStyle = grad;
        c.beginPath();
        c.moveTo(-5, 13.5); c.lineTo(5, 13.5); c.lineTo(0, 13.5 + fl);
        c.closePath();
        c.fill();
      }
      c.restore();
    }

    function drawFDAI(c, cx, cy, r) {
      c.save();
      c.beginPath();
      c.arc(cx, cy, r, 0, Math.PI * 2);
      c.fillStyle = '#111827';
      c.fill();
      c.clip();

      // Rotating horizon ball
      c.translate(cx, cy);
      c.rotate(-ship.angle);
      c.fillStyle = '#1e293b';
      c.fillRect(-r, -r, r * 2, r);
      c.fillStyle = '#090d12';
      c.fillRect(-r, 0, r * 2, r);
      c.strokeStyle = '#f59e0b';
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(-r, 0); c.lineTo(r, 0);
      c.stroke();
      // Pitch ticks
      c.strokeStyle = 'rgba(226,232,240,0.45)';
      c.lineWidth = 1;
      for (const dy of [-10, 10]) {
        c.beginPath(); c.moveTo(-7, dy); c.lineTo(7, dy); c.stroke();
      }
      c.restore();

      // Bezel & safe angle arc
      c.save();
      c.strokeStyle = '#475569';
      c.lineWidth = 2;
      c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.stroke();
      const deg = Math.abs((ship.angle * 180) / Math.PI);
      c.strokeStyle = deg <= SAFE_DEG ? '#22c55e' : '#ef4444';
      c.lineWidth = 2.5;
      c.beginPath(); c.arc(cx, cy, r + 2, -Math.PI / 2 - 0.21, -Math.PI / 2 + 0.21); c.stroke();
      // Fixed aircraft reticle
      c.strokeStyle = '#f59e0b';
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(cx - 10, cy); c.lineTo(cx - 3, cy);
      c.moveTo(cx + 3, cy); c.lineTo(cx + 10, cy);
      c.stroke();
      c.restore();
    }

    function render(t) {
      g.fillStyle = '#0b0f14';
      g.fillRect(0, 0, W, H);

      const hudH = 66;
      const playH = H - hudH;
      const scale = Math.min(W / VW, playH / VH);
      const ox = (W - VW * scale) / 2;
      const oy = hudH + (playH - VH * scale) / 2;

      // World viewport
      g.save();
      if (shake > 0) g.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
      g.beginPath();
      g.rect(0, hudH, W, playH);
      g.clip();

      g.translate(ox, oy);
      g.scale(scale, scale);

      // Subtle Apollo CRT radar graticule
      g.strokeStyle = 'rgba(245, 158, 11, 0.055)';
      g.lineWidth = 1;
      for (let x = 100; x < VW; x += 100) {
        g.beginPath(); g.moveTo(x, 0); g.lineTo(x, VH); g.stroke();
      }
      for (let y = 100; y < VH; y += 100) {
        g.beginPath(); g.moveTo(0, y); g.lineTo(VW, y); g.stroke();
      }

      // Starfield
      for (const s of stars) {
        const a = s.a * (0.72 + 0.28 * Math.sin(t * 2.1 + s.tw));
        g.fillStyle = `rgba(226,232,240,${a.toFixed(2)})`;
        g.beginPath(); g.arc(s.x, s.y, s.r, 0, Math.PI * 2); g.fill();
      }

      // Distant crescent Earth
      const ex = VW * 0.82, ey = 92;
      g.save();
      g.beginPath(); g.arc(ex, ey, 26, 0, Math.PI * 2);
      g.fillStyle = '#1d4ed8'; g.fill();
      g.beginPath(); g.arc(ex - 6, ey - 3, 24, 0, Math.PI * 2);
      g.fillStyle = 'rgba(226,232,240,0.22)'; g.fill();
      g.beginPath(); g.arc(ex + 9, ey + 5, 25, 0, Math.PI * 2);
      g.fillStyle = '#0b0f14'; g.fill();
      g.restore();

      // Lunar terrain fill & ridge contour
      g.beginPath();
      g.moveTo(0, VH + 40);
      for (const p of terrain) g.lineTo(p.x, p.y);
      g.lineTo(VW, VH + 40);
      g.closePath();
      const moonGrad = g.createLinearGradient(0, 260, 0, VH);
      moonGrad.addColorStop(0, '#334155');
      moonGrad.addColorStop(0.45, '#1e293b');
      moonGrad.addColorStop(1, '#0f172a');
      g.fillStyle = moonGrad;
      g.fill();
      g.strokeStyle = '#cbd5e1';
      g.lineWidth = 2;
      g.beginPath();
      terrain.forEach((p, i) => (i === 0 ? g.moveTo(p.x, p.y) : g.lineTo(p.x, p.y)));
      g.stroke();

      // Landing Pads with Apollo beacons
      const pulse = 0.55 + 0.45 * Math.sin(t * 6);
      for (const pad of pads) {
        g.fillStyle = '#f59e0b';
        g.fillRect(pad.x1, pad.y - 3, pad.w, 5);
        // Beacon posts
        g.fillStyle = `rgba(245, 158, 11, ${pulse.toFixed(2)})`;
        g.beginPath();
        g.arc(pad.x1 + 3, pad.y - 5, 3.2, 0, Math.PI * 2);
        g.arc(pad.x2 - 3, pad.y - 5, 3.2, 0, Math.PI * 2);
        g.fill();
        // Guide beam upward
        const beam = g.createLinearGradient(0, pad.y - 55, 0, pad.y);
        beam.addColorStop(0, 'rgba(245,158,11,0)');
        beam.addColorStop(1, `rgba(245,158,11,${(0.11 * pulse).toFixed(3)})`);
        g.fillStyle = beam;
        g.fillRect(pad.x1, pad.y - 55, pad.w, 55);
        // Multiplier badge
        g.fillStyle = '#f59e0b';
        g.font = '700 13px ui-monospace, Menlo, monospace';
        g.textAlign = 'center';
        g.fillText(`${pad.mult}X 平台`, pad.cx, pad.y + 18);
      }

      // Altitude laser drop-line directly under lander
      if (phase === 'flying') {
        const gy = terrainYAt(ship.x);
        g.save();
        g.setLineDash([4, 5]);
        g.strokeStyle = 'rgba(245,158,11,0.35)';
        g.lineWidth = 1.2;
        g.beginPath();
        g.moveTo(ship.x, ship.y + 18);
        g.lineTo(ship.x, gy);
        g.stroke();
        g.restore();
      }

      // Particles & Debris
      for (const p of particles) {
        g.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        g.fillStyle = p.color;
        g.beginPath();
        g.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        g.fill();
      }
      g.globalAlpha = 1;
      for (const d of debris) {
        g.save();
        g.translate(d.x, d.y);
        g.rotate(d.rot);
        g.fillStyle = d.col;
        g.fillRect(-d.w / 2, -d.h / 2, d.w, d.h);
        g.restore();
      }

      if (phase !== 'crashed') {
        drawLander(g, ship.x, ship.y, ship.angle, ship.thrusting);
      }

      g.restore();

      // === 1969 Apollo DSKY Top Telemetry Bezel ===
      g.fillStyle = '#11161d';
      g.fillRect(0, 0, W, hudH);
      g.strokeStyle = '#334155';
      g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(0, hudH - 0.5); g.lineTo(W, hudH - 0.5); g.stroke();

      const altM = Math.max(0, Math.round((terrainYAt(ship.x) - (ship.y + 16)) * 0.45));
      const vyMs = ship.vy / 8;
      const vxMs = ship.vx / 8;
      const deg = (ship.angle * 180) / Math.PI;
      const vySafe = vyMs <= SAFE_VY / 8;
      const vxSafe = Math.abs(vxMs) <= SAFE_VX / 8;
      const degSafe = Math.abs(deg) <= SAFE_DEG;
      const lowFuel = ship.fuel < 22;

      drawFDAI(g, 36, hudH / 2, 21);

      const cols = [
        { label: '高度 ALT', val: `${altM} m`, ok: true },
        { label: '垂速 V-SPD', val: `${vyMs >= 0 ? '↓' : '↑'}${Math.abs(vyMs).toFixed(1)}`, ok: vySafe },
        { label: '横速 H-SPD', val: `${vxMs >= 0 ? '→' : '←'}${Math.abs(vxMs).toFixed(1)}`, ok: vxSafe },
        { label: '倾角 TILT', val: `${deg.toFixed(0)}°`, ok: degSafe },
      ];
      const startX = 76;
      const colW = Math.min(118, (W - 220) / 4);
      cols.forEach((cItem, i) => {
        const cx = startX + i * colW;
        g.fillStyle = '#64748b';
        g.font = '600 10px ui-monospace, Menlo, monospace';
        g.textAlign = 'left';
        g.fillText(cItem.label, cx, 22);
        g.fillStyle = cItem.ok ? '#f59e0b' : '#ef4444';
        g.font = '700 18px ui-monospace, Menlo, monospace';
        g.fillText(cItem.val, cx, 46);
      });

      // Fuel gauge on right
      const fx = Math.max(startX + colW * 4 + 6, W - 180);
      const fw = Math.min(120, W - fx - 46);
      if (fw > 45) {
        g.fillStyle = '#64748b';
        g.font = '600 10px ui-monospace, Menlo, monospace';
        g.textAlign = 'left';
        g.fillText(`燃料 FUEL ${Math.round(ship.fuel)}%`, fx, 22);
        g.fillStyle = '#1e293b';
        g.fillRect(fx, 30, fw, 14);
        g.fillStyle = lowFuel ? (Math.sin(t * 10) > 0 ? '#ef4444' : '#f59e0b') : '#f59e0b';
        g.fillRect(fx + 2, 32, (fw - 4) * clamp(ship.fuel / 100, 0, 1), 10);
        g.strokeStyle = '#475569';
        g.strokeRect(fx, 30, fw, 14);
      }

      // Master Alarm Lamp
      const alarm = (!vySafe && altM < 70) || lowFuel;
      g.fillStyle = alarm && Math.sin(t * 12) > 0 ? '#ef4444' : '#1e293b';
      g.fillRect(W - 38, 16, 26, 32);
      g.strokeStyle = '#475569';
      g.strokeRect(W - 38, 16, 26, 32);
      g.fillStyle = alarm ? '#fef2f2' : '#475569';
      g.font = '700 9px ui-monospace, Menlo, monospace';
      g.textAlign = 'center';
      g.fillText('警报', W - 25, 36);

      // Subtle CRT scanline sheen across viewport
      g.fillStyle = 'rgba(226, 232, 240, 0.025)';
      for (let y = hudH; y < H; y += 4) g.fillRect(0, y, W, 1);

      // Safe landing hint bar at bottom-left while flying
      if (phase === 'flying') {
        g.fillStyle = 'rgba(11,15,20,0.72)';
        g.fillRect(12, H - 30, 315, 22);
        g.fillStyle = '#94a3b8';
        g.font = '11px ui-monospace, Menlo, monospace';
        g.textAlign = 'left';
        g.fillText('安全着陆标准: 垂速≤4.5  横速≤3.5  倾角≤12°  [↑推进 ←→调平]', 18, H - 15);
      }

      // Phase overlay modal (landed / crashed / victory)
      if (phase !== 'flying') {
        const bw = Math.min(440, W - 40), bh = 166;
        const bx = (W - bw) / 2, by = hudH + (playH - bh) / 2;
        g.fillStyle = 'rgba(11, 15, 20, 0.92)';
        g.fillRect(bx, by, bw, bh);
        g.strokeStyle = phase === 'crashed' ? '#ef4444' : '#f59e0b';
        g.lineWidth = 2;
        g.strokeRect(bx, by, bw, bh);

        g.textAlign = 'center';
        g.fillStyle = phase === 'crashed' ? '#fca5a5' : '#f59e0b';
        g.font = '700 20px system-ui, sans-serif';
        g.fillText(statusMsg, W / 2, by + 44);

        g.fillStyle = '#e2e8f0';
        g.font = '14px system-ui, sans-serif';
        g.fillText(statusSub, W / 2, by + 76);

        g.fillStyle = '#94a3b8';
        g.font = '13px ui-monospace, Menlo, monospace';
        const prompt = phase === 'landed'
          ? '按 [空格 / 回车 / 点击] 进入下一登月任务'
          : phase === 'victory'
          ? `最终任务总分: ${totalScore} · 按 [空格 / 点击] 再次执行阿波罗计划`
          : '按 [空格 / 回车 / 点击] 重试当前任务 · [R] 从首关重来';
        g.fillText(prompt, W / 2, by + 126);
      }
    }

    // Touch / Click mini-console on bottom-right for accessibility
    const padBar = document.createElement('div');
    padBar.style.cssText = 'position:absolute;right:12px;bottom:10px;display:flex;gap:6px;z-index:5;user-select:none;';
    const mkBtn = (label, prop) => {
      const b = document.createElement('button');
      b.textContent = label;
      b.style.cssText = 'padding:6px 11px;border-radius:6px;border:1px solid #475569;background:rgba(15,23,42,0.85);color:#f59e0b;font:700 12px monospace;cursor:pointer;';
      const dn = (e) => { e.stopPropagation(); touch[prop] = true; };
      const up = (e) => { e.stopPropagation(); touch[prop] = false; };
      b.addEventListener('pointerdown', dn);
      b.addEventListener('pointerup', up);
      b.addEventListener('pointerleave', up);
      return b;
    };
    padBar.append(mkBtn('↺ 左倾', 'left'), mkBtn('▲ 主推进', 'up'), mkBtn('右倾 ↻', 'right'));
    container.appendChild(padBar);
    ctx.addCleanup(() => padBar.remove());

    function handleContinue() {
      if (phase === 'landed') loadMission(missionIdx + 1);
      else if (phase === 'crashed') loadMission(missionIdx);
      else if (phase === 'victory') resetAll();
    }

    const onCanvasClick = () => { if (phase !== 'flying') handleContinue(); };
    view.canvas.addEventListener('click', onCanvasClick);
    ctx.addCleanup(() => view.canvas.removeEventListener('click', onCanvasClick));

    ctx.onKey((e) => {
      if (['ArrowUp', 'ArrowLeft', 'ArrowRight', 'ArrowDown', 'Space', ' '].includes(e.key) || e.code === 'Space') {
        e.preventDefault();
      }
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W' || e.code === 'Space') {
        if (phase !== 'flying' && e.code === 'Space') { handleContinue(); return; }
        keys.up = true;
      }
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = true;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = true;
      if (e.key === 'Enter' && phase !== 'flying') handleContinue();
      if ((e.key === 'r' || e.key === 'R') && phase === 'crashed') resetAll();
    }, 'keydown');

    ctx.onKey((e) => {
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W' || e.code === 'Space') keys.up = false;
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = false;
    }, 'keyup');

    ctx.onResize(() => {
      const sz = view.resize();
      W = sz.w; H = sz.h;
    });

    buildStars();
    resetAll();

    ctx.raf((dt, t) => {
      update(dt);
      render(t);
    });

    return {
      restart() { resetAll(); },
      destroy() {},
    };
  },
};
