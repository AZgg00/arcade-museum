// g100 - 1986落日公路冲浪 (Outrun 1986 Highway)
// Visual Style: 80年代落日公路 Outrun (Synthwave Sunset Pseudo-3D Arcade Racer)

export default {
  id: 'g100',
  mount(container, ctx) {
    const { clamp, lerp, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w, H = view.h;

    const SEG_LEN = 200;
    const ROAD_W = 1400;
    const CAM_H = 1060;
    const CAM_D = 0.84;
    const PLAYER_Z_OFF = 1200; // exact road dz matching player car screen Y (0.87*H)
    const DRAW_DIST = 145;
    const TOTAL_SEGS = 1600;
    const MAX_SPEED = 13200;
    const NITRO_SPEED = 17800;

    const STAGES = [
      { seg: 0, name: '落日棕榈大道', sub: 'SUNSET PALMS', skyTop: '#160030', skyMid: '#4c0b7a', skyLow: '#ff007f', horizon: '#ffbe0b', groundA: '#240046', groundB: '#1c0038' },
      { seg: 400, name: '霓虹海湾弯道', sub: 'NEON BAY', skyTop: '#100028', skyMid: '#3c096c', skyLow: '#e6007e', horizon: '#ff9e00', groundA: '#1e0440', groundB: '#15022e' },
      { seg: 800, name: '午夜起伏山道', sub: 'MIDNIGHT HILLS', skyTop: '#0d0020', skyMid: '#2f075c', skyLow: '#ff007f', horizon: '#ffbe0b', groundA: '#220042', groundB: '#180030' },
      { seg: 1200, name: '黄金终点冲刺', sub: 'GOLDEN FINALE', skyTop: '#1a0036', skyMid: '#6b0f6b', skyLow: '#ff007f', horizon: '#ffd60a', groundA: '#29004d', groundB: '#1f003b' },
    ];

    const keys = { left: false, right: false, up: false, down: false, nitro: false };
    let segments = [];
    let cars = [];
    let particles = [];
    let popups = [];
    let stars = [];
    let state;

    for (let i = 0; i < 65; i++) {
      stars.push({ x: Math.random(), y: Math.random() * 0.42, r: 0.7 + Math.random() * 1.4, phase: Math.random() * 6.28 });
    }

    function buildTrack() {
      segments = [];
      let y = 0;
      const addSection = (enter, hold, leave, curve, hillH) => {
        const startY = y;
        const total = enter + hold + leave;
        const endY = startY + hillH * SEG_LEN;
        for (let n = 0; n < total; n++) {
          let cv = 0;
          if (n < enter) cv = curve * (n / Math.max(1, enter));
          else if (n < enter + hold) cv = curve;
          else cv = curve * (1 - (n - enter - hold) / Math.max(1, leave));
          const p = (n + 1) / total;
          const nextY = startY + (endY - startY) * (0.5 - Math.cos(p * Math.PI) * 0.5);
          const idx = segments.length;
          const dark = Math.floor(idx / 3) % 2 === 0;
          segments.push({
            index: idx,
            p1: { world: { x: 0, y, z: idx * SEG_LEN }, screen: { x: 0, y: 0, w: 0, s: 0 } },
            p2: { world: { x: 0, y: nextY, z: (idx + 1) * SEG_LEN }, screen: { x: 0, y: 0, w: 0, s: 0 } },
            curve: cv,
            dark,
            clip: H,
            sprites: [],
          });
          y = nextY;
        }
      };

      // Stage 1: Sunset Palms (0..400)
      addSection(20, 50, 20, 0, 0);
      addSection(25, 55, 25, 2.2, 16);
      addSection(20, 45, 20, -2.0, -14);
      addSection(25, 55, 25, 2.8, 12);
      addSection(15, 20, 15, 0, -14);
      // Stage 2: Neon Bay (400..800)
      addSection(20, 45, 20, -3.2, 22);
      addSection(20, 50, 20, 3.4, -22);
      addSection(25, 55, 25, -2.6, 18);
      addSection(20, 50, 20, 2.9, -18);
      addSection(15, 30, 15, 0, 0);
      // Stage 3: Midnight Hills (800..1200)
      addSection(20, 40, 20, 1.8, 34);
      addSection(20, 40, 20, -2.4, -36);
      addSection(20, 55, 20, 3.8, 28);
      addSection(20, 55, 20, -3.8, -26);
      addSection(15, 45, 15, 1.6, 0);
      // Stage 4: Golden Sprint + runout past finish (1200..1760)
      addSection(20, 50, 20, -3.5, 22);
      addSection(20, 50, 20, 3.5, -22);
      addSection(25, 65, 25, -2.8, 16);
      addSection(25, 70, 25, 2.4, -16);
      addSection(20, 130, 20, 0, 0);

      // Decorate roadside with palms, billboards, neon arches, checkpoints & finish
      const labels = ['1986', 'OUTRUN', 'TURBO', 'SUNSET', 'NEON 86'];
      for (let i = 12; i < segments.length - 10; i++) {
        const s = segments[i];
        if (i === 400 || i === 800 || i === 1200) {
          s.sprites.push({ type: 'checkpoint', offset: 0, label: `CHECKPOINT ${i / 400}` });
          continue;
        }
        if (i === TOTAL_SEGS) {
          s.sprites.push({ type: 'finish', offset: 0, label: 'FINISH · 1986' });
          continue;
        }
        if (i % 11 === 0) {
          s.sprites.push({ type: 'palm', offset: -1.32 - (i % 3) * 0.14 });
          s.sprites.push({ type: 'palm', offset: 1.32 + ((i + 1) % 3) * 0.14 });
        }
        if (i % 48 === 20) {
          const side = (i % 96 === 20) ? -1.48 : 1.48;
          s.sprites.push({ type: 'billboard', offset: side, label: labels[(i / 48 | 0) % labels.length] });
        }
        if (i > 380 && i % 65 === 0) {
          s.sprites.push({ type: 'arch', offset: 0, color: i % 130 === 0 ? '#00f5ff' : '#ff007f' });
        }
      }
    }

    function spawnTraffic() {
      cars = [];
      const palette = ['#00f5ff', '#ffbe0b', '#a855f7', '#fb7185', '#38bdf8'];
      const lanes = [-0.62, 0, 0.62];
      for (let i = 0; i < 42; i++) {
        const z = (45 + i * 36 + Math.random() * 14) * SEG_LEN;
        if (z >= TOTAL_SEGS * SEG_LEN - 4000) continue;
        cars.push({
          z,
          offset: lanes[i % 3] + (Math.random() - 0.5) * 0.08,
          speed: 3800 + Math.random() * 3400,
          color: palette[i % palette.length],
          passed: false,
          wide: i % 5 === 0 ? 1.12 : 0.96,
        });
      }
    }

    function resetGame() {
      buildTrack();
      spawnTraffic();
      particles = [];
      popups = [];
      state = {
        phase: 'playing',
        pos: 0,
        playerX: 0,
        steer: 0,
        speed: 3600, // immediate smooth rolling start
        nitro: 100,
        nitroActive: false,
        timeLeft: 26.0,
        elapsed: 0,
        score: 0,
        stage: 0,
        nextCheckpoint: 400,
        nearMisses: 0,
        maxKmh: 0,
        skyOffset: 0,
        shake: 0,
        invuln: 0,
        banner: { text: 'STAGE 1 · 落日棕榈大道', sub: '冲向检查点！', life: 2.2 },
        beepTimer: 0,
        engineTick: 0,
      };
      ctx.reportState('playing');
      ctx.reportScore(0);
      updateHud();
    }

    function updateHud() {
      const kmh = Math.round((state.speed / MAX_SPEED) * 290);
      const pct = Math.min(100, Math.round((state.pos / (TOTAL_SEGS * SEG_LEN)) * 100));
      ctx.setHudInfo(`${STAGES[state.stage].name} · ${kmh}km/h · 剩余 ${state.timeLeft.toFixed(1)}s · 进度 ${pct}%`);
    }

    function addPopup(text, color = '#ffbe0b', yRatio = 0.42) {
      popups.push({ text, color, y: H * yRatio, life: 1.15 });
    }

    function spawnSparks(count, color = '#ffbe0b') {
      for (let i = 0; i < count; i++) {
        particles.push({
          x: W * 0.5 + (Math.random() - 0.5) * 70,
          y: H * 0.84 + (Math.random() - 0.5) * 18,
          vx: (Math.random() - 0.5) * 420,
          vy: -(80 + Math.random() * 220),
          life: 0.35 + Math.random() * 0.35,
          color,
          r: 2 + Math.random() * 3,
        });
      }
    }

    function update(dt) {
      if (state.phase !== 'playing') {
        state.shake = Math.max(0, state.shake - dt * 20);
        return;
      }

      state.elapsed += dt;
      state.timeLeft = Math.max(0, state.timeLeft - dt);
      state.invuln = Math.max(0, state.invuln - dt);
      state.shake = Math.max(0, state.shake - dt * 26);

      if (state.timeLeft <= 5.5 && state.timeLeft > 0) {
        state.beepTimer -= dt;
        if (state.beepTimer <= 0) {
          ctx.audio.playTone(880, 0.06, 'square', 0.14);
          state.beepTimer = 1.0;
        }
      }
      if (state.timeLeft <= 0) {
        state.phase = 'gameover';
        ctx.audio.sfx('lose', 'retro');
        ctx.reportScore(Math.round(state.score));
        ctx.reportState('gameover');
        updateHud();
        return;
      }

      const curIdx = clamp(Math.floor(state.pos / SEG_LEN), 0, segments.length - 1);
      const curSeg = segments[curIdx];
      const speedRatio = clamp(state.speed / MAX_SPEED, 0, 1.35);

      // Nitro logic
      const wantsNitro = keys.nitro && state.nitro > 4;
      if (wantsNitro) {
        if (!state.nitroActive) ctx.audio.sfx('laser', 'retro');
        state.nitroActive = true;
        state.nitro = Math.max(0, state.nitro - dt * 36);
      } else {
        state.nitroActive = false;
        state.nitro = Math.min(100, state.nitro + dt * 7.5);
      }

      // Throttle / Brake / Natural Cruise
      const topSpd = state.nitroActive ? NITRO_SPEED : MAX_SPEED;
      if (keys.down) {
        state.speed -= 12500 * dt;
      } else if (keys.up || state.nitroActive) {
        const accel = state.nitroActive ? 11500 : lerp(6800, 3200, clamp(speedRatio, 0, 1));
        state.speed += accel * dt;
      } else {
        // Auto-cruise to comfortable highway pace so car never feels stuck
        const cruise = MAX_SPEED * 0.64;
        if (state.speed < cruise) state.speed += 3600 * dt;
        else state.speed -= 2400 * dt;
      }

      // Off-road sand drag & rumble
      const offRoad = Math.abs(state.playerX) > 1.02;
      if (offRoad && state.speed > MAX_SPEED * 0.42) {
        state.speed -= 7800 * dt;
        state.shake = Math.max(state.shake, 3.5);
        if (Math.random() < 0.45) spawnSparks(1, '#ff007f');
      }
      state.speed = clamp(state.speed, 0, topSpd);

      // Steering + centrifugal force on curves
      const steerInput = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
      state.steer = lerp(state.steer, steerInput, clamp(dt * 11, 0, 1));
      const dx = dt * 2.15 * clamp(speedRatio, 0.25, 1.15);
      state.playerX += state.steer * dx;
      state.playerX -= curSeg.curve * speedRatio * speedRatio * dt * 0.48;
      state.playerX = clamp(state.playerX, -2.05, 2.05);

      // Parallax background rotation by curve
      state.skyOffset = (state.skyOffset + curSeg.curve * speedRatio * dt * 0.28) % 1;

      // Advance down track
      const prevPos = state.pos;
      state.pos += state.speed * dt;
      const kmh = Math.round((state.speed / MAX_SPEED) * 290);
      state.maxKmh = Math.max(state.maxKmh, kmh);
      state.score += (state.speed * dt) * 0.026 * (state.nitroActive ? 1.5 : 1);

      // Subtle retro engine pulse sound
      state.engineTick -= dt;
      if (state.engineTick <= 0 && state.speed > 1800) {
        const freq = 62 + speedRatio * 95 + (state.nitroActive ? 45 : 0);
        ctx.audio.playTone(freq, 0.05, 'sawtooth', 0.045, freq * 1.04);
        state.engineTick = lerp(0.14, 0.065, clamp(speedRatio, 0, 1));
      }

      // Checkpoints & Stage transitions
      const segNow = Math.floor(state.pos / SEG_LEN);
      if (state.nextCheckpoint <= 1200 && segNow >= state.nextCheckpoint) {
        state.stage = Math.min(3, state.nextCheckpoint / 400);
        state.nextCheckpoint += 400;
        state.timeLeft += 16.0;
        state.nitro = Math.min(100, state.nitro + 35);
        state.score += 1000;
        ctx.audio.sfx('win', 'retro');
        state.banner = { text: `CHECKPOINT! +16s`, sub: `${STAGES[state.stage].name} · ${STAGES[state.stage].sub}`, life: 2.3 };
        addPopup('+1000 检查点奖励!', '#00f5ff', 0.36);
      }

      // Finish line victory
      if (segNow >= TOTAL_SEGS) {
        const timeBonus = Math.round(state.timeLeft * 250);
        state.score = Math.round(state.score + timeBonus + state.nearMisses * 150);
        state.phase = 'won';
        ctx.audio.sfx('win', 'retro');
        ctx.reportScore(state.score);
        ctx.reportState('won');
        updateHud();
        return;
      }

      // Traffic AI & Collision / Near-Miss detection
      const playerZ = state.pos + PLAYER_Z_OFF;
      for (const car of cars) {
        car.z += car.speed * dt;
        const dz = car.z - playerZ;
        // Collision check
        if (state.invuln <= 0 && Math.abs(dz) < 240 && Math.abs(state.playerX - car.offset) < 0.32 * car.wide) {
          state.speed = Math.max(1800, state.speed * 0.36);
          state.playerX += (state.playerX >= car.offset ? 0.28 : -0.28);
          state.invuln = 1.05;
          state.shake = 14;
          ctx.audio.sfx('explosion', 'retro');
          spawnSparks(20, '#ffbe0b');
          addPopup('碰撞减速!', '#ff007f', 0.44);
        }
        // Near-miss overtake bonus!
        if (!car.passed && prevPos + PLAYER_Z_OFF < car.z && playerZ >= car.z) {
          car.passed = true;
          const gap = Math.abs(state.playerX - car.offset);
          if (gap > 0.30 && gap < 0.78 && state.speed > MAX_SPEED * 0.55) {
            state.nearMisses++;
            state.score += 200;
            state.nitro = Math.min(100, state.nitro + 18);
            ctx.audio.sfx('coin', 'retro');
            addPopup(`擦身超车! +200 · 氮气↑`, '#00f5ff', 0.48);
          }
        }
      }

      // Particles, popups, banner updates
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 420 * dt; p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }
      for (let i = popups.length - 1; i >= 0; i--) {
        const p = popups[i];
        p.y -= 36 * dt; p.life -= dt;
        if (p.life <= 0) popups.splice(i, 1);
      }
      if (state.banner) {
        state.banner.life -= dt;
        if (state.banner.life <= 0) state.banner = null;
      }

      if (Math.floor(state.elapsed * 8) !== Math.floor((state.elapsed - dt) * 8)) {
        ctx.reportScore(Math.round(state.score));
        updateHud();
      }
    }

    function project(p, camX, camY, camZ) {
      const dz = Math.max(1, p.world.z - camZ);
      const scale = CAM_D / dz;
      p.screen.s = scale;
      p.screen.x = W * 0.5 + scale * (p.world.x - camX) * (W * 0.5);
      p.screen.y = H * 0.5 - scale * (p.world.y - camY) * (H * 0.5);
      p.screen.w = scale * ROAD_W * (W * 0.5);
    }

    function drawPoly(x1, y1, x2, y2, x3, y3, x4, y4, color) {
      c.fillStyle = color;
      c.beginPath();
      c.moveTo(x1, y1); c.lineTo(x2, y2); c.lineTo(x3, y3); c.lineTo(x4, y4);
      c.closePath();
      c.fill();
    }

    function drawBackground(t, horizonY) {
      const st = STAGES[state.stage];
      const hy = clamp(horizonY, H * 0.25, H * 0.68);
      // Outrun Sunset Sky Gradient + base ground fill (prevents any downhill horizon gap)
      c.fillStyle = st.groundA;
      c.fillRect(0, 0, W, H);
      const sky = c.createLinearGradient(0, 0, 0, hy + 16);
      sky.addColorStop(0, st.skyTop);
      sky.addColorStop(0.45, st.skyMid);
      sky.addColorStop(0.84, st.skyLow);
      sky.addColorStop(1, st.horizon);
      c.fillStyle = sky;
      c.fillRect(0, 0, W, hy + 16);

      // Twinkling retro starfield
      for (const s of stars) {
        const sx = ((s.x - state.skyOffset * 0.5 + 2) % 1) * W;
        const sy = s.y * hy * 1.6;
        c.fillStyle = `rgba(255,255,255,${0.35 + 0.45 * Math.sin(t * 2.5 + s.phase)})`;
        c.fillRect(sx, sy, s.r, s.r);
      }

      // Giant 1986 Sliced Outrun Sun
      const sunR = Math.min(W, H) * 0.175;
      const sunX = W * 0.5 - Math.sin(state.skyOffset * Math.PI * 2) * W * 0.16;
      const sunY = hy - sunR * 0.32;
      c.save();
      c.beginPath();
      c.arc(sunX, sunY, sunR, 0, Math.PI * 2);
      c.clip();
      const sunGrad = c.createLinearGradient(0, sunY - sunR, 0, sunY + sunR);
      sunGrad.addColorStop(0, '#fff3b0');
      sunGrad.addColorStop(0.45, '#ffbe0b');
      sunGrad.addColorStop(1, '#ff007f');
      c.fillStyle = sunGrad;
      c.fillRect(sunX - sunR, sunY - sunR, sunR * 2, sunR * 2);
      // Iconic synthwave horizontal slice cutouts
      c.fillStyle = st.skyLow;
      for (let k = 0; k < 7; k++) {
        const sliceY = sunY + sunR * (0.08 + k * 0.13);
        c.fillRect(sunX - sunR, sliceY, sunR * 2, 2 + k * 1.4);
      }
      c.restore();

      // Parallax Twilight Mountains
      const drawRidge = (color, amp, freq, shift, baseOff) => {
        c.fillStyle = color;
        c.beginPath();
        c.moveTo(0, hy + 14);
        for (let x = 0; x <= W + 24; x += 24) {
          const u = (x / W) * freq + state.skyOffset * shift;
          const h = Math.abs(Math.sin(u * 6.28) * 0.6 + Math.sin(u * 13.7) * 0.4) * amp;
          c.lineTo(x, hy - baseOff - h);
        }
        c.lineTo(W, hy + 14);
        c.closePath();
        c.fill();
      };
      drawRidge('#2b0652', 78, 1.5, 1.0, 6);
      drawRidge('#1a0036', 44, 2.3, 1.8, 0);

      // Horizon neon glow bar
      const glow = c.createLinearGradient(0, hy - 14, 0, hy + 20);
      glow.addColorStop(0, 'rgba(255,190,11,0)');
      glow.addColorStop(0.5, 'rgba(255,0,127,0.45)');
      glow.addColorStop(1, 'rgba(36,0,70,0)');
      c.fillStyle = glow;
      c.fillRect(0, hy - 14, W, 34);
    }

    function drawSprite(sp, seg) {
      const s = seg.p1.screen;
      const sx = s.x + sp.offset * s.w;
      const sy = s.y;
      const sc = s.w / 240;
      if (sc < 0.04 || sc > 8) return;

      c.save();
      c.beginPath();
      c.rect(0, 0, W, seg.clip);
      c.clip();

      if (sp.type === 'palm') {
        const h = 155 * sc;
        const lean = sp.offset < 0 ? -18 * sc : 18 * sc;
        // Curved palm trunk
        c.strokeStyle = '#140028';
        c.lineWidth = Math.max(1.5, 9 * sc);
        c.beginPath();
        c.moveTo(sx, sy);
        c.quadraticCurveTo(sx + lean * 0.4, sy - h * 0.55, sx + lean, sy - h);
        c.stroke();
        // Neon rim highlight
        c.strokeStyle = '#ff007f';
        c.lineWidth = Math.max(1, 2 * sc);
        c.stroke();
        // Palm fronds
        const tx = sx + lean, ty = sy - h;
        const angles = [-2.7, -2.1, -1.3, -0.5, 0.2, 0.8];
        for (const a of angles) {
          const len = 54 * sc;
          c.strokeStyle = '#120024';
          c.lineWidth = Math.max(1.5, 5.5 * sc);
          c.beginPath();
          c.moveTo(tx, ty);
          c.quadraticCurveTo(tx + Math.cos(a) * len * 0.6, ty + Math.sin(a) * len * 0.4 - 14 * sc, tx + Math.cos(a) * len, ty + Math.sin(a) * len + 18 * sc);
          c.stroke();
          c.strokeStyle = '#ffbe0b';
          c.lineWidth = Math.max(0.8, 1.2 * sc);
          c.stroke();
        }
      } else if (sp.type === 'billboard') {
        const bw = 96 * sc, bh = 52 * sc, py = sy - 72 * sc;
        c.fillStyle = '#3b0764';
        c.fillRect(sx - 4 * sc, py + bh, 8 * sc, 72 * sc);
        c.fillStyle = '#160030';
        c.fillRect(sx - bw / 2, py, bw, bh);
        c.strokeStyle = '#00f5ff';
        c.lineWidth = Math.max(1.2, 3 * sc);
        c.strokeRect(sx - bw / 2, py, bw, bh);
        if (sc > 0.22) {
          c.fillStyle = '#ffbe0b';
          c.font = `900 ${Math.round(20 * sc)}px "Helvetica Neue", sans-serif`;
          c.textAlign = 'center';
          c.fillText(sp.label, sx, py + bh * 0.65);
        }
      } else if (sp.type === 'arch' || sp.type === 'checkpoint' || sp.type === 'finish') {
        const rw = s.w * 1.15;
        const ah = (sp.type === 'arch' ? 140 : 165) * sc;
        const col = sp.type === 'finish' ? '#ffbe0b' : sp.type === 'checkpoint' ? '#00f5ff' : sp.color;
        c.strokeStyle = col;
        c.lineWidth = Math.max(2, (sp.type === 'arch' ? 6 : 9) * sc);
        c.beginPath();
        c.moveTo(s.x - rw, sy);
        c.lineTo(s.x - rw, sy - ah);
        c.lineTo(s.x + rw, sy - ah);
        c.lineTo(s.x + rw, sy);
        c.stroke();
        if (sp.label && sc > 0.14) {
          const bh = 38 * sc;
          c.fillStyle = sp.type === 'finish' ? '#ff007f' : '#240046';
          c.fillRect(s.x - rw * 0.88, sy - ah - bh * 0.5, rw * 1.76, bh);
          c.strokeStyle = col;
          c.lineWidth = Math.max(1.5, 2.5 * sc);
          c.strokeRect(s.x - rw * 0.88, sy - ah - bh * 0.5, rw * 1.76, bh);
          c.fillStyle = '#ffffff';
          c.font = `900 ${Math.max(9, Math.round(24 * sc))}px sans-serif`;
          c.textAlign = 'center';
          c.fillText(sp.label, s.x, sy - ah + bh * 0.22);
        }
      }
      c.restore();
    }

    function drawTrafficCar(car, seg) {
      const pct = clamp((car.z - seg.p1.world.z) / SEG_LEN, 0, 1);
      const s1 = seg.p1.screen, s2 = seg.p2.screen;
      const sx = lerp(s1.x, s2.x, pct);
      const sy = lerp(s1.y, s2.y, pct);
      const sw = lerp(s1.w, s2.w, pct);
      const sc = sw / 240;
      if (sc < 0.05 || sc > 4.2) return;
      const cx = sx + car.offset * sw;
      const cy = sy;
      const cw = 72 * sc * car.wide;
      const ch = 34 * sc;

      c.save();
      c.beginPath();
      c.rect(0, 0, W, seg.clip);
      c.clip();
      // Shadow
      c.fillStyle = 'rgba(0,0,0,0.45)';
      c.fillRect(cx - cw * 0.56, cy - 3 * sc, cw * 1.12, 6 * sc);
      // Tires
      c.fillStyle = '#09090b';
      c.fillRect(cx - cw * 0.48, cy - ch * 0.35, cw * 0.18, ch * 0.38);
      c.fillRect(cx + cw * 0.30, cy - ch * 0.35, cw * 0.18, ch * 0.38);
      // Lower chassis
      c.fillStyle = car.color;
      c.fillRect(cx - cw * 0.5, cy - ch * 0.72, cw, ch * 0.55);
      // Rear cabin greenhouse
      c.fillStyle = '#1e1b4b';
      c.beginPath();
      c.moveTo(cx - cw * 0.38, cy - ch * 0.72);
      c.lineTo(cx - cw * 0.27, cy - ch * 1.18);
      c.lineTo(cx + cw * 0.27, cy - ch * 1.18);
      c.lineTo(cx + cw * 0.38, cy - ch * 0.72);
      c.closePath();
      c.fill();
      // Glowing red retro tail light bar
      c.fillStyle = '#ff0055';
      c.fillRect(cx - cw * 0.45, cy - ch * 0.60, cw * 0.22, ch * 0.16);
      c.fillRect(cx + cw * 0.23, cy - ch * 0.60, cw * 0.22, ch * 0.16);
      c.restore();
    }

    function drawPlayerCar(t) {
      if (state.invuln > 0 && Math.floor(t * 16) % 2 === 0) return;
      const cx = W * 0.5;
      const bounce = state.speed > 500 ? Math.sin(t * 36) * (Math.abs(state.playerX) > 1 ? 3.2 : 1.1) : 0;
      const cy = H * 0.87 + bounce;
      const sc = clamp(W / 760, 0.78, 1.25);

      c.save();
      c.translate(cx, cy);
      c.rotate(state.steer * 0.055);
      c.scale(sc, sc);

      // Ground neon underglow & shadow
      c.fillStyle = state.nitroActive ? 'rgba(0, 245, 255, 0.38)' : 'rgba(255, 0, 127, 0.25)';
      c.beginPath();
      c.ellipse(0, 10, 74, 14, 0, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = 'rgba(0,0,0,0.6)';
      c.fillRect(-62, 2, 124, 12);

      // Wide 1986 sports tires
      c.fillStyle = '#09090b';
      c.fillRect(-60, -14, 22, 24);
      c.fillRect(38, -14, 22, 24);

      // Iconic Testarossa red-magenta wedge body
      const bodyGrad = c.createLinearGradient(0, -48, 0, 4);
      bodyGrad.addColorStop(0, '#ff2a85');
      bodyGrad.addColorStop(0.55, '#e11d48');
      bodyGrad.addColorStop(1, '#881337');
      c.fillStyle = bodyGrad;
      c.beginPath();
      c.moveTo(-64, 2);
      c.lineTo(-58, -28);
      c.lineTo(58, -28);
      c.lineTo(64, 2);
      c.closePath();
      c.fill();

      // Convertible cockpit & tinted windshield + driver silhouette
      c.fillStyle = '#1e1b4b';
      c.beginPath();
      c.moveTo(-42, -28);
      c.lineTo(-32, -48);
      c.lineTo(32, -48);
      c.lineTo(42, -28);
      c.closePath();
      c.fill();
      c.strokeStyle = '#00f5ff';
      c.lineWidth = 2;
      c.stroke();
      // Driver & passenger silhouettes
      c.fillStyle = '#090218';
      c.beginPath(); c.arc(-13, -37, 6, 0, Math.PI * 2); c.fill();
      c.beginPath(); c.arc(13, -36, 5.5, 0, Math.PI * 2); c.fill();

      // Rear horizontal louvered grille
      c.fillStyle = '#180828';
      c.fillRect(-52, -22, 104, 13);
      c.fillStyle = '#ff007f';
      for (let ly = -19; ly <= -11; ly += 4) c.fillRect(-50, ly, 100, 1.5);

      // Glowing tail lamps (bright golden-red flare when braking)
      const brakeBoost = keys.down ? 1 : 0;
      c.fillStyle = brakeBoost ? '#ffbe0b' : '#ff3864';
      c.fillRect(-50, -20, 22, 9);
      c.fillRect(28, -20, 22, 9);
      if (brakeBoost) {
        c.fillStyle = 'rgba(255, 190, 11, 0.35)';
        c.beginPath(); c.arc(-39, -15, 18, 0, Math.PI * 2); c.fill();
        c.beginPath(); c.arc(39, -15, 18, 0, Math.PI * 2); c.fill();
      }

      // License plate "1986"
      c.fillStyle = '#ffbe0b';
      c.fillRect(-14, -10, 28, 10);
      c.fillStyle = '#240046';
      c.font = '900 8px monospace';
      c.textAlign = 'center';
      c.fillText('1986', 0, -2);

      // Dual exhaust pipes & Nitro blue/gold afterburner flames!
      c.fillStyle = '#94a3b8';
      c.fillRect(-34, -2, 10, 6);
      c.fillRect(24, -2, 10, 6);
      if (state.nitroActive) {
        const fl = 22 + Math.sin(t * 60) * 10;
        for (const ex of [-29, 29]) {
          c.fillStyle = '#00f5ff';
          c.beginPath(); c.moveTo(ex - 6, 4); c.lineTo(ex + 6, 4); c.lineTo(ex, 4 + fl); c.closePath(); c.fill();
          c.fillStyle = '#ffbe0b';
          c.beginPath(); c.moveTo(ex - 3, 4); c.lineTo(ex + 3, 4); c.lineTo(ex, 4 + fl * 0.65); c.closePath(); c.fill();
        }
      }
      c.restore();
    }

    function drawHUD() {
      const kmh = Math.round((state.speed / MAX_SPEED) * 290);
      const pad = 16;

      // Top-left TIME box (classic arcade digital display)
      c.fillStyle = 'rgba(20, 0, 44, 0.78)';
      c.fillRect(pad, pad, 132, 56);
      c.strokeStyle = state.timeLeft < 6 ? '#ff007f' : '#ffbe0b';
      c.lineWidth = 2;
      c.strokeRect(pad, pad, 132, 56);
      c.fillStyle = '#ff007f';
      c.font = '800 11px monospace';
      c.textAlign = 'left';
      c.fillText('TIME 倒计时', pad + 10, pad + 16);
      c.fillStyle = state.timeLeft < 6 && Math.floor(state.elapsed * 8) % 2 === 0 ? '#ff007f' : '#ffbe0b';
      c.font = '900 28px monospace';
      c.fillText(state.timeLeft.toFixed(1), pad + 10, pad + 47);

      // Top-center Course Progress Bar & Stage Label
      const pw = Math.min(240, W * 0.34);
      const px = (W - pw) * 0.5;
      c.fillStyle = 'rgba(20, 0, 44, 0.72)';
      c.fillRect(px - 10, pad, pw + 20, 42);
      c.strokeStyle = '#00f5ff';
      c.lineWidth = 1.5;
      c.strokeRect(px - 10, pad, pw + 20, 42);
      c.fillStyle = '#ffffff';
      c.font = '800 12px sans-serif';
      c.textAlign = 'center';
      c.fillText(`${STAGES[state.stage].name} · STAGE ${state.stage + 1}/4`, W * 0.5, pad + 16);
      // Track line + 3 checkpoint ticks
      c.fillStyle = 'rgba(255,255,255,0.22)';
      c.fillRect(px, pad + 26, pw, 6);
      const prog = clamp(state.pos / (TOTAL_SEGS * SEG_LEN), 0, 1);
      c.fillStyle = '#ff007f';
      c.fillRect(px, pad + 26, pw * prog, 6);
      c.fillStyle = '#ffbe0b';
      for (const frac of [0.25, 0.5, 0.75, 1]) c.fillRect(px + pw * frac - 1, pad + 23, 2, 12);

      // Top-right SCORE
      c.fillStyle = 'rgba(20, 0, 44, 0.78)';
      c.fillRect(W - pad - 142, pad, 142, 56);
      c.strokeStyle = '#ff007f';
      c.lineWidth = 2;
      c.strokeRect(W - pad - 142, pad, 142, 56);
      c.fillStyle = '#00f5ff';
      c.font = '800 11px monospace';
      c.textAlign = 'right';
      c.fillText('SCORE 积分', W - pad - 10, pad + 16);
      c.fillStyle = '#ffffff';
      c.font = '900 24px monospace';
      c.fillText(`${Math.round(state.score)}`, W - pad - 10, pad + 45);

      // Bottom-right Speedometer & Nitro Gauge
      const sw = 166, sh = 66;
      const sx = W - pad - sw, sy = H - pad - sh;
      c.fillStyle = 'rgba(20, 0, 44, 0.8)';
      c.fillRect(sx, sy, sw, sh);
      c.strokeStyle = state.nitroActive ? '#00f5ff' : '#ffbe0b';
      c.lineWidth = 2;
      c.strokeRect(sx, sy, sw, sh);
      c.fillStyle = state.nitroActive ? '#00f5ff' : '#ffbe0b';
      c.font = '900 26px monospace';
      c.textAlign = 'right';
      c.fillText(`${kmh}`, sx + sw - 48, sy + 30);
      c.font = '700 11px monospace';
      c.fillStyle = '#f8fafc';
      c.fillText('KM/H', sx + sw - 10, sy + 30);
      // Nitro bar
      c.textAlign = 'left';
      c.fillStyle = '#00f5ff';
      c.font = '800 10px monospace';
      c.fillText('NITRO [SPACE]', sx + 10, sy + 46);
      c.fillStyle = 'rgba(255,255,255,0.18)';
      c.fillRect(sx + 10, sy + 51, sw - 20, 8);
      c.fillStyle = state.nitroActive ? '#00f5ff' : '#ff007f';
      c.fillRect(sx + 10, sy + 51, (sw - 20) * (state.nitro / 100), 8);

      // Stage / Checkpoint Banner
      if (state.banner) {
        c.save();
        c.globalAlpha = clamp(Math.min(state.banner.life * 2, 1), 0, 1);
        c.fillStyle = 'rgba(36, 0, 70, 0.88)';
        c.fillRect(W * 0.5 - 175, H * 0.22, 350, 58);
        c.strokeStyle = '#ffbe0b';
        c.lineWidth = 2.5;
        c.strokeRect(W * 0.5 - 175, H * 0.22, 350, 58);
        c.fillStyle = '#ffbe0b';
        c.font = '900 20px sans-serif';
        c.textAlign = 'center';
        c.fillText(state.banner.text, W * 0.5, H * 0.22 + 27);
        c.fillStyle = '#00f5ff';
        c.font = '700 13px sans-serif';
        c.fillText(state.banner.sub, W * 0.5, H * 0.22 + 48);
        c.restore();
      }

      // Floating popups
      for (const p of popups) {
        c.globalAlpha = clamp(p.life, 0, 1);
        c.font = '900 19px sans-serif';
        c.textAlign = 'center';
        c.strokeStyle = '#240046';
        c.lineWidth = 4;
        c.strokeText(p.text, W * 0.5, p.y);
        c.fillStyle = p.color;
        c.fillText(p.text, W * 0.5, p.y);
      }
      c.globalAlpha = 1;

      // Initial controls reminder
      if (state.phase === 'playing' && state.elapsed < 5.5) {
        c.globalAlpha = clamp(1 - (state.elapsed - 3.5) * 0.5, 0, 0.85);
        c.fillStyle = 'rgba(36, 0, 70, 0.82)';
        c.fillRect(pad, H - pad - 28, 300, 26);
        c.fillStyle = '#ffbe0b';
        c.font = '700 12px sans-serif';
        c.textAlign = 'left';
        c.fillText('←/→ 转向 · ↑ 加速 · ↓ 刹车 · 空格 氮气冲刺', pad + 10, H - pad - 11);
        c.globalAlpha = 1;
      }
    }

    function drawEndOverlay() {
      const won = state.phase === 'won';
      c.fillStyle = 'rgba(12, 0, 28, 0.72)';
      c.fillRect(0, 0, W, H);
      const cw = Math.min(380, W - 40), ch = 264;
      const cx = (W - cw) / 2, cy = (H - ch) / 2;
      c.fillStyle = '#1a0036';
      c.fillRect(cx, cy, cw, ch);
      c.strokeStyle = won ? '#ffbe0b' : '#ff007f';
      c.lineWidth = 3;
      c.strokeRect(cx, cy, cw, ch);

      c.fillStyle = won ? '#ffbe0b' : '#ff007f';
      c.font = '900 26px sans-serif';
      c.textAlign = 'center';
      c.fillText(won ? '🌅 1986 冲线制霸！' : '⏱ CHECKPOINT 超时', W / 2, cy + 44);

      c.fillStyle = '#ffffff';
      c.font = '900 34px monospace';
      c.fillText(`${Math.round(state.score)}`, W / 2, cy + 96);
      c.font = '700 14px sans-serif';
      c.fillStyle = '#00f5ff';
      c.fillText(`最高时速: ${state.maxKmh} km/h  ·  擦身超车: ${state.nearMisses}`, W / 2, cy + 132);
      c.fillStyle = '#e9d5ff';
      c.fillText(`剩余时间: ${state.timeLeft.toFixed(1)}s  ·  总用时: ${state.elapsed.toFixed(1)}s`, W / 2, cy + 158);
      c.fillText(`历史最佳: ${ctx.getBestScore() ?? Math.round(state.score)}`, W / 2, cy + 184);

      c.fillStyle = '#ff007f';
      c.fillRect(W / 2 - 95, cy + 204, 190, 38);
      c.fillStyle = '#ffffff';
      c.font = '800 15px sans-serif';
      c.fillText('按空格或点击再次出发', W / 2, cy + 228);
    }

    function render(t) {
      c.save();
      if (state.shake > 0.2) c.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);

      const baseIdx = clamp(Math.floor(state.pos / SEG_LEN), 0, segments.length - 1);
      const baseSeg = segments[baseIdx];
      const basePct = (state.pos % SEG_LEN) / SEG_LEN;
      const playerY = lerp(baseSeg.p1.world.y, baseSeg.p2.world.y, basePct);

      // Pre-compute horizon height based on hill slope
      const slopeShift = (baseSeg.p2.world.y - baseSeg.p1.world.y) * 0.12;
      drawBackground(t, H * 0.5 + slopeShift);

      // Bucket traffic cars onto visible segments
      const segCars = new Map();
      for (const car of cars) {
        const ci = Math.floor(car.z / SEG_LEN);
        if (ci >= baseIdx && ci < baseIdx + DRAW_DIST) {
          if (!segCars.has(ci)) segCars.set(ci, []);
          segCars.get(ci).push(car);
        }
      }

      // Forward pass: project & draw road segments bottom-to-top with hill occlusion
      let x = 0;
      let dx = -(baseSeg.curve * basePct);
      let maxY = H;
      const st = STAGES[state.stage];

      for (let n = 0; n < DRAW_DIST; n++) {
        const idx = baseIdx + n;
        if (idx >= segments.length) break;
        const seg = segments[idx];
        const camX1 = state.playerX * ROAD_W - x;
        const camX2 = state.playerX * ROAD_W - x - dx;
        const camY = playerY + CAM_H;

        project(seg.p1, camX1, camY, state.pos);
        project(seg.p2, camX2, camY, state.pos);
        x += dx;
        dx += seg.curve;

        seg.clip = maxY;
        const s1 = seg.p1.screen, s2 = seg.p2.screen;
        if (seg.p1.world.z - state.pos <= CAM_D || s2.y >= s1.y || s2.y >= maxY) continue;

        // Ground synthwave plane
        c.fillStyle = seg.dark ? st.groundA : st.groundB;
        c.fillRect(0, s2.y, W, s1.y - s2.y + 1);
        // Subtle neon horizontal grid line on ground every 3rd band
        if (seg.dark && idx % 6 === 0) {
          c.fillStyle = 'rgba(255, 0, 127, 0.22)';
          c.fillRect(0, s2.y, W, Math.max(1, (s1.y - s2.y) * 0.14));
        }

        const r1 = s1.w * 1.16, r2 = s2.w * 1.16;
        // Rumble curbs
        const curbCol = seg.dark ? '#ff007f' : '#f8fafc';
        drawPoly(s1.x - r1, s1.y, s1.x - s1.w, s1.y, s2.x - s2.w, s2.y, s2.x - r2, s2.y, curbCol);
        drawPoly(s1.x + s1.w, s1.y, s1.x + r1, s1.y, s2.x + r2, s2.y, s2.x + s2.w, s2.y, curbCol);
        // Asphalt road
        const isFinishBand = idx >= TOTAL_SEGS - 1 && idx <= TOTAL_SEGS + 1;
        const roadCol = isFinishBand ? (seg.dark ? '#ffbe0b' : '#ffffff') : (seg.dark ? '#1d1430' : '#261a3d');
        drawPoly(s1.x - s1.w, s1.y, s1.x + s1.w, s1.y, s2.x + s2.w, s2.y, s2.x - s2.w, s2.y, roadCol);

        // 3-lane golden dashed road lines
        if (seg.dark && !isFinishBand) {
          const lw1 = s1.w * 0.025, lw2 = s2.w * 0.025;
          for (const lane of [-0.33, 0.33]) {
            const lx1 = s1.x + s1.w * lane, lx2 = s2.x + s2.w * lane;
            drawPoly(lx1 - lw1, s1.y, lx1 + lw1, s1.y, lx2 + lw2, s2.y, lx2 - lw2, s2.y, '#ffbe0b');
          }
        }
        maxY = s2.y;
      }

      // Backward pass: draw roadside sprites & distant traffic cars back-to-front clipped by hills
      const playerSegOffset = Math.floor(PLAYER_Z_OFF / SEG_LEN);
      for (let n = DRAW_DIST - 1; n >= 1; n--) {
        const idx = baseIdx + n;
        if (idx >= segments.length) continue;
        const seg = segments[idx];
        for (const sp of seg.sprites) drawSprite(sp, seg);
        if (n >= playerSegOffset) {
          const list = segCars.get(idx);
          if (list) for (const car of list) drawTrafficCar(car, seg);
        }
      }

      // Nitro speedlines around viewport edges
      if (state.nitroActive) {
        c.strokeStyle = 'rgba(0, 245, 255, 0.35)';
        c.lineWidth = 2;
        for (let i = 0; i < 14; i++) {
          const ang = (i / 14) * Math.PI * 2 + (t * 3 % 0.4);
          const r0 = Math.min(W, H) * 0.36, r1 = Math.max(W, H) * 0.65;
          c.beginPath();
          c.moveTo(W / 2 + Math.cos(ang) * r0, H / 2 + Math.sin(ang) * r0);
          c.lineTo(W / 2 + Math.cos(ang) * r1, H / 2 + Math.sin(ang) * r1);
          c.stroke();
        }
      }

      drawPlayerCar(t);

      // Foreground traffic cars that just passed behind player car
      for (let n = playerSegOffset - 1; n >= 1; n--) {
        const idx = baseIdx + n;
        if (idx >= segments.length) continue;
        const list = segCars.get(idx);
        if (list) for (const car of list) drawTrafficCar(car, segments[idx]);
      }

      // Collision / drift sparks
      for (const p of particles) {
        c.globalAlpha = clamp(p.life * 2, 0, 1);
        c.fillStyle = p.color;
        c.fillRect(p.x, p.y, p.r, p.r);
      }
      c.globalAlpha = 1;

      // Subtle CRT scanlines for authentic 1986 arcade warmth
      c.fillStyle = 'rgba(0, 0, 0, 0.08)';
      for (let y = 0; y < H; y += 4) c.fillRect(0, y, W, 1);

      drawHUD();
      if (state.phase !== 'playing') drawEndOverlay();
      c.restore();
    }

    // Keyboard & Pointer Controls
    ctx.onKey((e) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', ' '].includes(e.key) || e.code === 'Space') {
        e.preventDefault();
      }
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = true;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = true;
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') keys.up = true;
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') keys.down = true;
      if (e.code === 'Space') {
        if (state.phase !== 'playing') { resetGame(); return; }
        keys.nitro = true;
      }
      if ((e.key === 'r' || e.key === 'R') && state.phase !== 'playing') resetGame();
    }, 'keydown');

    ctx.onKey((e) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = false;
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') keys.up = false;
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') keys.down = false;
      if (e.code === 'Space') keys.nitro = false;
    }, 'keyup');

    const onClick = () => {
      if (state.phase !== 'playing') resetGame();
    };
    view.canvas.addEventListener('pointerdown', onClick);
    ctx.addCleanup(() => view.canvas.removeEventListener('pointerdown', onClick));

    ctx.onResize(() => {
      const sz = view.resize();
      W = sz.w; H = sz.h;
    });

    resetGame();
    ctx.raf((dt, t) => {
      update(dt);
      render(t);
    });

    return {
      restart() { resetGame(); },
      destroy() {},
    };
  },
};
