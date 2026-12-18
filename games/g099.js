// g099 - 阿尔卑斯滑雪回转 (Alpine Slalom Poster)
// Visual Style: 复古瑞士旅游海报 (Vintage Swiss Travel Poster, 1930s-60s silkscreen)

export default {
  id: 'g099',
  mount(container, ctx) {
    const { clamp, lerp, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w, H = view.h;

    const COURSE_LEN = 2600;
    const STAGES = [
      { dist: 0, name: '冰川起点', sub: 'GLACIER TOP', sky: '#bae6fd', shade: '#1e3a8a', accent: '#e11d48', treeRate: 0.35 },
      { dist: 850, name: '冷杉松林', sub: 'ALPINE PINES', sky: '#e0f2fe', shade: '#1e3a8a', accent: '#e11d48', treeRate: 0.62 },
      { dist: 1750, name: '山谷冲刺', sub: 'VALLEY SPRINT', sky: '#fef3c7', shade: '#1d4ed8', accent: '#be123c', treeRate: 0.48 },
    ];

    // Pre-generate subtle lithograph paper grain tile
    const grainCanvas = document.createElement('canvas');
    grainCanvas.width = grainCanvas.height = 96;
    const gctx = grainCanvas.getContext('2d');
    for (let i = 0; i < 900; i++) {
      gctx.fillStyle = i % 2 ? 'rgba(30,58,138,0.035)' : 'rgba(255,255,255,0.05)';
      gctx.fillRect(Math.random() * 96, Math.random() * 96, 1.5, 1.5);
    }
    let grainPat = c.createPattern(grainCanvas, 'repeat');

    const keys = { left: false, right: false, up: false, down: false, space: false };
    let pointerActive = false;
    let pointerX = W / 2;

    let state, skier, gates, obstacles, ramps, tracks, particles, popups, banners;
    let nextGateY, nextObsY, gateIndex, shake, flashAlpha, stageIdx, soundCooldown;

    function resetGame() {
      state = {
        phase: 'playing', // playing | won | gameover
        dist: 0,
        score: 0,
        combo: 0,
        maxCombo: 0,
        gatesCleared: 0,
        gatesMissed: 0,
        lives: 3,
        time: 0,
        speed: 250,
        baseSpeed: 290,
        boostTimer: 0,
        invuln: 0,
        finishSpawned: false,
      };
      skier = {
        x: 0, // normalized world X (-320 .. +320)
        vx: 0,
        angle: 0, // carving lean (-1 .. +1)
        z: 0, // height above snow when airborne
        vz: 0,
        trickDone: false,
        spin: 0,
        tucking: false,
      };
      gates = [];
      obstacles = [];
      ramps = [];
      tracks = [];
      particles = [];
      popups = [];
      banners = [];
      nextGateY = 260;
      nextObsY = 180;
      gateIndex = 0;
      shake = 0;
      flashAlpha = 0;
      stageIdx = 0;
      soundCooldown = 0;

      // Seed initial course ahead
      for (let i = 0; i < 8; i++) spawnNextGate();
      for (let i = 0; i < 16; i++) spawnObstacleCluster();

      ctx.reportState('playing');
      ctx.reportScore(0);
      updateHud();
    }

    function updateHud() {
      const rem = Math.max(0, Math.round(COURSE_LEN - state.dist));
      const kmh = Math.round(state.speed * 0.28);
      const hearts = '♥'.repeat(state.lives) + '♡'.repeat(Math.max(0, 3 - state.lives));
      ctx.setHudInfo(`${STAGES[stageIdx].name} · 剩 ${rem}m · ${kmh}km/h · 连击×${state.combo} · ${hearts}`);
    }

    function addPopup(wx, wy, text, color = '#e11d48', size = 18) {
      popups.push({ wx, wy, text, color, size, life: 1.0, vy: -55 });
    }

    function spawnSpray(wx, wy, dir, count, speedMul = 1, color = '#ffffff') {
      for (let i = 0; i < count; i++) {
        particles.push({
          wx: wx + (Math.random() - 0.5) * 14,
          wy: wy + (Math.random() - 0.5) * 8,
          vx: dir * (40 + Math.random() * 110) * speedMul + (Math.random() - 0.5) * 40,
          vy: -(30 + Math.random() * 90) * speedMul,
          r: 2 + Math.random() * 4.5,
          life: 0.35 + Math.random() * 0.4,
          maxLife: 0.75,
          color,
        });
      }
    }

    function spawnNextGate() {
      if (nextGateY > COURSE_LEN - 140) return;
      const side = gateIndex % 2 === 0 ? -1 : 1;
      const progress = clamp(nextGateY / COURSE_LEN, 0, 1);
      const halfSpan = lerp(66, 52, progress);
      const offset = side * (65 + Math.random() * 115);
      gates.push({
        y: nextGateY,
        x: clamp(offset, -210, 210),
        halfW: halfSpan,
        color: gateIndex % 2 === 0 ? '#e11d48' : '#1e3a8a',
        num: gateIndex + 1,
        status: 'pending', // pending | passed | missed
        wave: Math.random() * Math.PI * 2,
      });
      // Occasionally place an ice jump ramp between gates
      if (gateIndex > 0 && gateIndex % 3 === 1) {
        ramps.push({
          y: nextGateY - 125,
          x: clamp(-offset * 0.45 + (Math.random() - 0.5) * 90, -210, 210),
          w: 58,
          h: 44,
          used: false,
        });
      }
      gateIndex++;
      nextGateY += lerp(245, 205, progress) + Math.random() * 35;
    }

    function spawnObstacleCluster() {
      if (nextObsY > COURSE_LEN - 90) return;
      const prog = clamp(nextObsY / COURSE_LEN, 0, 1);
      const st = nextObsY > 1750 ? STAGES[2] : nextObsY > 850 ? STAGES[1] : STAGES[0];
      // Border trees flanking the slope
      for (const side of [-1, 1]) {
        obstacles.push({
          type: 'pine',
          x: side * (265 + Math.random() * 95),
          y: nextObsY + (Math.random() - 0.5) * 40,
          r: 22 + Math.random() * 12,
          scale: 0.85 + Math.random() * 0.45,
          hit: false,
        });
      }
      // Mid-slope hazards (avoid blocking gate openings)
      const count = Math.random() < st.treeRate ? (Math.random() < 0.35 + prog * 0.2 ? 2 : 1) : 0;
      for (let i = 0; i < count; i++) {
        const ox = (Math.random() - 0.5) * 440;
        const oy = nextObsY + (Math.random() - 0.5) * 55;
        const nearGate = gates.some(g => Math.abs(g.y - oy) < 75 && Math.abs(g.x - ox) < g.halfW + 48);
        const nearRamp = ramps.some(rp => Math.abs(rp.y - oy) < 70 && Math.abs(rp.x - ox) < 65);
        if (!nearGate && !nearRamp) {
          obstacles.push({
            type: Math.random() < 0.24 ? 'rock' : 'pine',
            x: ox,
            y: oy,
            r: 18 + Math.random() * 8,
            scale: 0.8 + Math.random() * 0.35,
            hit: false,
          });
        }
      }
      nextObsY += lerp(92, 68, prog);
    }

    function triggerJump(power = 285, fromRamp = false) {
      if (skier.z > 2) return;
      skier.vz = power;
      skier.z = 2;
      skier.trickDone = false;
      skier.spin = 0;
      ctx.audio.sfx('jump', 'paper');
      spawnSpray(skier.x, state.dist, 0, fromRamp ? 18 : 8, 1.2, '#bae6fd');
      if (fromRamp) {
        state.boostTimer = Math.max(state.boostTimer, 1.3);
        state.score += 120;
        addPopup(skier.x, state.dist - 20, '冰台起跳! +120', '#1e3a8a', 17);
      }
    }

    function onCrash(obs) {
      if (state.invuln > 0) return;
      obs.hit = true;
      state.lives--;
      state.combo = 0;
      state.speed = Math.max(150, state.speed * 0.45);
      state.boostTimer = 0;
      state.invuln = 1.45;
      shake = 12;
      flashAlpha = 0.38;
      ctx.audio.sfx('hit', 'wood');
      spawnSpray(skier.x, state.dist, 0, 26, 1.5, '#e0f2fe');
      addPopup(skier.x, state.dist - 24, '撞击失速!', '#e11d48', 19);
      if (state.lives <= 0) {
        state.phase = 'gameover';
        ctx.audio.sfx('lose', 'paper');
        ctx.reportScore(Math.round(state.score));
        ctx.reportState('gameover');
      }
      updateHud();
    }

    function update(dt) {
      if (state.phase !== 'playing') {
        shake = Math.max(0, shake - dt * 24);
        flashAlpha = Math.max(0, flashAlpha - dt * 1.4);
        return;
      }

      state.time += dt;
      soundCooldown = Math.max(0, soundCooldown - dt);
      state.invuln = Math.max(0, state.invuln - dt);
      state.boostTimer = Math.max(0, state.boostTimer - dt);
      shake = Math.max(0, shake - dt * 28);
      flashAlpha = Math.max(0, flashAlpha - dt * 1.6);

      // Stage transitions
      const newStage = state.dist >= 1750 ? 2 : state.dist >= 850 ? 1 : 0;
      if (newStage !== stageIdx) {
        stageIdx = newStage;
        banners.push({ text: `${STAGES[stageIdx].name} · ${STAGES[stageIdx].sub}`, life: 2.2 });
        ctx.audio.sfx('bell', 'paper');
      }

      // Input -> carving steering
      let steer = 0;
      if (keys.left) steer -= 1;
      if (keys.right) steer += 1;
      if (steer !== 0) pointerActive = false;
      else if (pointerActive) {
        const targetWorldX = ((pointerX - W * 0.5) / Math.min(W * 0.44, 320)) * 280;
        steer = clamp((targetWorldX - skier.x) / 72, -1, 1);
      }

      skier.tucking = keys.down && skier.z <= 0;
      const braking = keys.up && skier.z <= 0;
      const airborne = skier.z > 0;

      // Carving angle & lateral momentum
      const turnAccel = airborne ? 2.6 : (skier.tucking ? 5.0 : 8.2);
      skier.angle = lerp(skier.angle, steer, clamp(dt * turnAccel, 0, 1));
      const maxLatSpeed = skier.tucking ? 260 : 350;
      skier.vx = lerp(skier.vx, skier.angle * maxLatSpeed, clamp(dt * (airborne ? 2.2 : 7.5), 0, 1));
      skier.x = clamp(skier.x + skier.vx * dt, -275, 275);

      // Forward speed physics (carving hard sheds slight speed, combo & tuck & boost raise it)
      const comboBonus = Math.min(state.combo * 16, 130);
      const boostBonus = state.boostTimer > 0 ? 135 : 0;
      const tuckBonus = skier.tucking ? 85 : 0;
      const carveDrag = airborne ? 0 : Math.abs(skier.angle) * 48;
      const brakeDrag = braking ? 115 : 0;
      const targetSpeed = clamp(state.baseSpeed + comboBonus + boostBonus + tuckBonus - carveDrag - brakeDrag, 145, 560);
      state.speed = lerp(state.speed, targetSpeed, clamp(dt * 3.2, 0, 1));

      const prevDist = state.dist;
      state.dist += state.speed * dt;
      state.score += state.speed * dt * 0.12 * (1 + state.combo * 0.15);

      // Airborne jump & midair trick physics
      if (skier.z > 0 || skier.vz > 0) {
        skier.z += skier.vz * dt;
        skier.vz -= 690 * dt;
        if (keys.space && !skier.trickDone && skier.z > 24) {
          skier.trickDone = true;
          state.score += 250;
          state.boostTimer = Math.max(state.boostTimer, 1.2);
          ctx.audio.sfx('coin', 'paper');
          addPopup(skier.x, state.dist - 30, '空中回旋! +250', '#e11d48', 20);
        }
        if (skier.trickDone) skier.spin += dt * Math.PI * 5.2;
        if (skier.z <= 0) {
          skier.z = 0;
          skier.vz = 0;
          skier.spin = 0;
          spawnSpray(skier.x, state.dist, 0, 16, 1.1, '#ffffff');
          ctx.audio.playNoise(0.07, 0.18, 1200, 4800);
        }
      } else {
        // Leave dual carved ski tracks & kick up snow mist
        tracks.push({ x: skier.x, y: state.dist, angle: skier.angle });
        if (tracks.length > 130) tracks.shift();
        if (Math.abs(skier.angle) > 0.32) {
          spawnSpray(skier.x - Math.sign(skier.angle) * 8, state.dist, -Math.sign(skier.angle), 2, Math.abs(skier.angle), '#ffffff');
          if (soundCooldown <= 0 && Math.abs(skier.angle) > 0.65) {
            ctx.audio.playNoise(0.06, 0.11, 2200, 5600);
            soundCooldown = 0.16;
          }
        }
      }

      // Stream upcoming gates & obstacles
      while (nextGateY < state.dist + 1300 && nextGateY <= COURSE_LEN - 140) spawnNextGate();
      while (nextObsY < state.dist + 1200 && nextObsY <= COURSE_LEN - 90) spawnObstacleCluster();

      // Check ice ramps
      for (const rp of ramps) {
        if (!rp.used && skier.z <= 2 && Math.abs(rp.y - state.dist) < 26 && Math.abs(rp.x - skier.x) < rp.w * 0.56) {
          rp.used = true;
          triggerJump(320, true);
        }
      }

      // Check slalom gates
      for (const g of gates) {
        if (g.status === 'pending' && prevDist < g.y && state.dist >= g.y) {
          const margin = g.halfW + 10;
          if (Math.abs(skier.x - g.x) <= margin) {
            g.status = 'passed';
            state.gatesCleared++;
            state.combo++;
            state.maxCombo = Math.max(state.maxCombo, state.combo);
            state.boostTimer = Math.max(state.boostTimer, 0.95);
            const pts = 100 + state.combo * 35;
            state.score += pts;
            const pitch = 440 * Math.pow(1.06, Math.min(state.combo, 12));
            ctx.audio.playTone(pitch, 0.12, 'triangle', 0.26, pitch * 1.25);
            spawnSpray(g.x, g.y, 0, 14, 1.0, g.color === '#e11d48' ? '#fecdd3' : '#bfdbfe');
            addPopup(g.x, g.y - 16, `旗门×${state.combo} +${pts}`, g.color, 18);
          } else {
            g.status = 'missed';
            state.gatesMissed++;
            state.combo = 0;
            state.speed = Math.max(175, state.speed * 0.78);
            ctx.audio.sfx('error', 'paper');
            addPopup(skier.x, g.y - 16, '漏门!', '#64748b', 16);
          }
          ctx.reportScore(Math.round(state.score));
          updateHud();
        }
      }

      // Check obstacles (can fly cleanly over them while airborne!)
      if (skier.z < 22) {
        for (const o of obstacles) {
          if (!o.hit && Math.abs(o.y - state.dist) < 18 && Math.abs(o.x - skier.x) < o.r * 0.72 + 9) {
            onCrash(o);
          }
        }
      }

      // Cleanup passed entities
      gates = gates.filter(g => g.y > state.dist - 280);
      obstacles = obstacles.filter(o => o.y > state.dist - 280);
      ramps = ramps.filter(r => r.y > state.dist - 280);

      // Update particles & popups & banners
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.wx += p.vx * dt;
        p.wy += p.vy * dt;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }
      for (let i = popups.length - 1; i >= 0; i--) {
        const p = popups[i];
        p.wy += p.vy * dt;
        p.life -= dt * 1.15;
        if (p.life <= 0) popups.splice(i, 1);
      }
      for (let i = banners.length - 1; i >= 0; i--) {
        banners[i].life -= dt;
        if (banners[i].life <= 0) banners.splice(i, 1);
      }

      // Check finish line
      if (state.dist >= COURSE_LEN) {
        const timeBonus = Math.max(0, Math.round((75 - state.time) * 28));
        const lifeBonus = state.lives * 300;
        state.score = Math.round(state.score + timeBonus + lifeBonus);
        state.phase = 'won';
        ctx.audio.sfx('win', 'paper');
        ctx.reportScore(state.score);
        ctx.reportState('won');
        updateHud();
        return;
      }

      if (Math.floor(state.time * 6) !== Math.floor((state.time - dt) * 6)) {
        ctx.reportScore(Math.round(state.score));
        updateHud();
      }
    }

    // World -> Screen mapping (skier sits at upper-mid poster focal point, slope rushes upward)
    function worldToScreen(wx, wy) {
      const scale = Math.min(W / 680, 1.18);
      const skierScreenY = H * 0.30;
      const sx = W * 0.5 + wx * scale;
      const sy = skierScreenY + (wy - state.dist) * scale;
      return { sx, sy, scale };
    }

    function drawPine(sx, sy, scale, s) {
      const sz = 24 * scale * s;
      // Crisp cobalt poster shadow
      c.fillStyle = 'rgba(30, 58, 138, 0.22)';
      c.beginPath();
      c.ellipse(sx + sz * 0.55, sy + sz * 0.12, sz * 0.72, sz * 0.26, 0.25, 0, Math.PI * 2);
      c.fill();
      // Trunk
      c.fillStyle = '#451a03';
      c.fillRect(sx - sz * 0.12, sy - sz * 0.18, sz * 0.24, sz * 0.32);
      // 3-tier geometric silkscreen triangles (left shadow navy, right deep pine, snow cap)
      const tiers = [
        { y: -sz * 0.1, w: sz * 0.85, h: sz * 0.85 },
        { y: -sz * 0.58, w: sz * 0.68, h: sz * 0.78 },
        { y: -sz * 1.02, w: sz * 0.48, h: sz * 0.66 },
      ];
      for (const t of tiers) {
        c.fillStyle = '#0f3d4c';
        c.beginPath();
        c.moveTo(sx, sy + t.y - t.h);
        c.lineTo(sx - t.w, sy + t.y);
        c.lineTo(sx + t.w, sy + t.y);
        c.closePath();
        c.fill();
        // Lit right facet
        c.fillStyle = '#155e75';
        c.beginPath();
        c.moveTo(sx, sy + t.y - t.h);
        c.lineTo(sx + t.w, sy + t.y);
        c.lineTo(sx, sy + t.y);
        c.closePath();
        c.fill();
        // Crisp snow highlight cap
        c.fillStyle = '#f0f9ff';
        c.beginPath();
        c.moveTo(sx, sy + t.y - t.h);
        c.lineTo(sx + t.w * 0.42, sy + t.y - t.h * 0.52);
        c.lineTo(sx - t.w * 0.26, sy + t.y - t.h * 0.62);
        c.closePath();
        c.fill();
      }
    }

    function drawRock(sx, sy, scale, r) {
      const sz = r * scale;
      c.fillStyle = 'rgba(30, 58, 138, 0.24)';
      c.beginPath();
      c.ellipse(sx + sz * 0.35, sy + sz * 0.25, sz * 1.05, sz * 0.45, 0.15, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#1e3a8a';
      c.beginPath();
      c.moveTo(sx - sz, sy + sz * 0.25);
      c.lineTo(sx - sz * 0.55, sy - sz * 0.65);
      c.lineTo(sx + sz * 0.25, sy - sz * 0.8);
      c.lineTo(sx + sz, sy + sz * 0.15);
      c.lineTo(sx + sz * 0.4, sy + sz * 0.42);
      c.closePath();
      c.fill();
      c.fillStyle = '#e0f2fe';
      c.beginPath();
      c.moveTo(sx - sz * 0.55, sy - sz * 0.65);
      c.lineTo(sx + sz * 0.25, sy - sz * 0.8);
      c.lineTo(sx + sz * 0.52, sy - sz * 0.2);
      c.lineTo(sx - sz * 0.18, sy - sz * 0.15);
      c.closePath();
      c.fill();
    }

    function drawHeaderBanner() {
      const st = STAGES[stageIdx];
      const topH = Math.min(92, H * 0.15);
      // Vintage Swiss Alpine Sky Band
      const skyGrad = c.createLinearGradient(0, 0, 0, topH);
      skyGrad.addColorStop(0, '#1e3a8a');
      skyGrad.addColorStop(1, st.sky);
      c.fillStyle = skyGrad;
      c.fillRect(0, 0, W, topH);

      // Sun disc
      c.fillStyle = '#fef08a';
      c.beginPath();
      c.arc(W * 0.82, topH * 0.48, topH * 0.27, 0, Math.PI * 2);
      c.fill();

      // Stylized Swiss Matterhorn geometric peaks
      const peaks = [
        { x: W * 0.12, h: topH * 0.72, w: 110 },
        { x: W * 0.34, h: topH * 0.92, w: 130 },
        { x: W * 0.62, h: topH * 0.80, w: 145 },
        { x: W * 0.88, h: topH * 0.65, w: 120 },
      ];
      for (const pk of peaks) {
        c.fillStyle = '#1e3a8a';
        c.beginPath();
        c.moveTo(pk.x - pk.w, topH);
        c.lineTo(pk.x, topH - pk.h);
        c.lineTo(pk.x + pk.w, topH);
        c.closePath();
        c.fill();
        c.fillStyle = '#f0f9ff';
        c.beginPath();
        c.moveTo(pk.x, topH - pk.h);
        c.lineTo(pk.x + pk.w, topH);
        c.lineTo(pk.x + pk.w * 0.08, topH);
        c.closePath();
        c.fill();
      }

      // Swiss Cross badge top-left
      const bx = 24, by = 18, bs = 28;
      c.fillStyle = '#e11d48';
      c.fillRect(bx, by, bs, bs);
      c.fillStyle = '#ffffff';
      c.fillRect(bx + bs * 0.37, by + bs * 0.18, bs * 0.26, bs * 0.64);
      c.fillRect(bx + bs * 0.18, by + bs * 0.37, bs * 0.64, bs * 0.26);

      // Bold Swiss Poster Typography
      c.fillStyle = '#ffffff';
      c.font = '900 16px "Helvetica Neue", Arial, sans-serif';
      c.textAlign = 'left';
      c.fillText('ALPEN SLALOM · 1958', bx + bs + 10, by + 13);
      c.font = '700 11px "Helvetica Neue", Arial, sans-serif';
      c.fillStyle = '#e0f2fe';
      c.fillText(`${st.name} · ${st.sub}`, bx + bs + 10, by + 27);

      // Score & Progress bar right
      c.textAlign = 'right';
      c.fillStyle = '#ffffff';
      c.font = '900 20px "Helvetica Neue", Arial, sans-serif';
      c.fillText(`${Math.round(state.score)}`, W - 24, by + 16);
      const prog = clamp(state.dist / COURSE_LEN, 0, 1);
      const bw = 110, bx2 = W - 24 - bw, by2 = by + 24;
      c.fillStyle = 'rgba(255,255,255,0.3)';
      c.fillRect(bx2, by2, bw, 5);
      c.fillStyle = '#e11d48';
      c.fillRect(bx2, by2, bw * prog, 5);

      // Crisp poster horizon rule
      c.fillStyle = '#1e3a8a';
      c.fillRect(0, topH, W, 3);
    }

    function render(t) {
      c.save();
      if (shake > 0.2) c.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);

      // Crisp Alpine snow poster ground
      const snowGrad = c.createLinearGradient(0, 0, 0, H);
      snowGrad.addColorStop(0, '#e0f2fe');
      snowGrad.addColorStop(0.55, '#f0f9ff');
      snowGrad.addColorStop(1, '#dbeafe');
      c.fillStyle = snowGrad;
      c.fillRect(0, 0, W, H);

      // Subtle diagonal groomed-piste corduroy stripes scrolling with distance
      const scale = Math.min(W / 680, 1.18);
      const stripeSpacing = 56 * scale;
      const offsetY = (state.dist * scale) % stripeSpacing;
      c.strokeStyle = 'rgba(30, 58, 138, 0.055)';
      c.lineWidth = 2;
      for (let y = -stripeSpacing; y < H + stripeSpacing; y += stripeSpacing) {
        c.beginPath();
        c.moveTo(0, y - offsetY);
        c.lineTo(W, y - offsetY + 26);
        c.stroke();
      }

      // Piste side boundary ribbons
      const leftEdge = worldToScreen(-255, state.dist).sx;
      const rightEdge = worldToScreen(255, state.dist).sx;
      c.fillStyle = 'rgba(30, 58, 138, 0.06)';
      c.fillRect(0, 0, Math.max(0, leftEdge), H);
      c.fillRect(rightEdge, 0, Math.max(0, W - rightEdge), H);

      // Carved dual ski tracks
      if (tracks.length > 1) {
        c.lineWidth = 2.4 * scale;
        c.strokeStyle = 'rgba(30, 58, 138, 0.22)';
        for (const side of [-5, 5]) {
          c.beginPath();
          let started = false;
          for (const tr of tracks) {
            const p = worldToScreen(tr.x + side, tr.y);
            if (!started) { c.moveTo(p.sx, p.sy); started = true; }
            else c.lineTo(p.sx, p.sy);
          }
          c.stroke();
        }
      }

      // Draw ice jump ramps
      for (const rp of ramps) {
        const p = worldToScreen(rp.x, rp.y);
        if (p.sy < 70 || p.sy > H + 80) continue;
        const rw = rp.w * p.scale, rh = rp.h * p.scale;
        const grad = c.createLinearGradient(p.sx, p.sy - rh / 2, p.sx, p.sy + rh / 2);
        grad.addColorStop(0, '#38bdf8');
        grad.addColorStop(1, '#0284c7');
        c.fillStyle = grad;
        c.fillRect(p.sx - rw / 2, p.sy - rh / 2, rw, rh);
        c.strokeStyle = '#ffffff';
        c.lineWidth = 2;
        c.strokeRect(p.sx - rw / 2, p.sy - rh / 2, rw, rh);
        // Chevrons pointing downslope
        c.beginPath();
        for (let i = -1; i <= 1; i++) {
          const cy = p.sy + i * rh * 0.26;
          c.moveTo(p.sx - rw * 0.26, cy - 5);
          c.lineTo(p.sx, cy + 5);
          c.lineTo(p.sx + rw * 0.26, cy - 5);
        }
        c.stroke();
      }

      // Finish line banner in world space
      const fin = worldToScreen(0, COURSE_LEN);
      if (fin.sy > 70 && fin.sy < H + 80) {
        const fw = 520 * fin.scale;
        const sq = 16 * fin.scale;
        for (let x = 0; x < fw; x += sq) {
          c.fillStyle = Math.floor(x / sq) % 2 === 0 ? '#e11d48' : '#ffffff';
          c.fillRect(fin.sx - fw / 2 + x, fin.sy - 8, sq, 8);
          c.fillStyle = Math.floor(x / sq) % 2 === 0 ? '#ffffff' : '#1e3a8a';
          c.fillRect(fin.sx - fw / 2 + x, fin.sy, sq, 8);
        }
        c.fillStyle = '#1e3a8a';
        c.font = `900 ${Math.round(16 * fin.scale)}px sans-serif`;
        c.textAlign = 'center';
        c.fillText('FINISH · 终点线', fin.sx, fin.sy - 16);
      }

      // Draw Slalom Gates
      for (const g of gates) {
        const pL = worldToScreen(g.x - g.halfW, g.y);
        const pR = worldToScreen(g.x + g.halfW, g.y);
        if (pL.sy < 65 || pL.sy > H + 60) continue;
        // Gate target dashed line on snow
        c.save();
        c.setLineDash([6, 6]);
        c.strokeStyle = g.status === 'passed' ? 'rgba(22,163,74,0.45)' : g.color + '88';
        c.lineWidth = g.status === 'passed' ? 3 : 2;
        c.beginPath();
        c.moveTo(pL.sx, pL.sy);
        c.lineTo(pR.sx, pR.sy);
        c.stroke();
        c.restore();

        // Two slalom poles & waving Swiss pennants
        for (const pole of [pL, pR]) {
          const ph = 40 * pole.scale;
          c.fillStyle = 'rgba(30,58,138,0.22)';
          c.fillRect(pole.sx + 2, pole.sy - 2, ph * 0.45, 4);
          c.strokeStyle = g.color;
          c.lineWidth = 3.5 * pole.scale;
          c.beginPath();
          c.moveTo(pole.sx, pole.sy);
          c.lineTo(pole.sx, pole.sy - ph);
          c.stroke();
          // Pennant flag
          const flutter = Math.sin(t * 7 + g.wave) * 3;
          c.fillStyle = g.status === 'passed' ? '#16a34a' : g.color;
          c.beginPath();
          c.moveTo(pole.sx, pole.sy - ph);
          c.lineTo(pole.sx + 18 * pole.scale, pole.sy - ph + 6 + flutter);
          c.lineTo(pole.sx, pole.sy - ph + 14);
          c.closePath();
          c.fill();
        }
      }

      // Depth-sorted obstacles & skier
      const drawList = [];
      for (const o of obstacles) {
        const p = worldToScreen(o.x, o.y);
        if (p.sy > 50 && p.sy < H + 90) drawList.push({ y: o.y, kind: 'obs', o, p });
      }
      drawList.push({ y: state.dist, kind: 'skier' });
      drawList.sort((a, b) => a.y - b.y);

      for (const item of drawList) {
        if (item.kind === 'obs') {
          if (item.o.type === 'pine') drawPine(item.p.sx, item.p.sy, item.p.scale, item.o.scale);
          else drawRock(item.p.sx, item.p.sy, item.p.scale, item.o.r);
        } else {
          drawSkier(t);
        }
      }

      // Snow spray particles
      for (const p of particles) {
        const pos = worldToScreen(p.wx, p.wy);
        c.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        c.fillStyle = p.color;
        c.beginPath();
        c.arc(pos.sx, pos.sy, p.r * pos.scale, 0, Math.PI * 2);
        c.fill();
      }
      c.globalAlpha = 1;

      // Floating score popups
      for (const p of popups) {
        const pos = worldToScreen(p.wx, p.wy);
        c.globalAlpha = clamp(p.life, 0, 1);
        c.font = `900 ${p.size}px "Helvetica Neue", sans-serif`;
        c.textAlign = 'center';
        c.strokeStyle = '#ffffff';
        c.lineWidth = 4;
        c.strokeText(p.text, pos.sx, pos.sy);
        c.fillStyle = p.color;
        c.fillText(p.text, pos.sx, pos.sy);
      }
      c.globalAlpha = 1;

      // Subtle paper grain texture overlay
      if (grainPat) {
        c.fillStyle = grainPat;
        c.fillRect(0, 0, W, H);
      }

      // Vintage Swiss Poster Top Alpine Header
      drawHeaderBanner();

      // Stage announcement ribbon
      for (const b of banners) {
        c.save();
        c.globalAlpha = clamp(Math.min(b.life * 2, (2.2 - b.life) * 4, 1), 0, 1);
        c.fillStyle = '#e11d48';
        c.fillRect(W * 0.5 - 150, H * 0.44 - 22, 300, 44);
        c.strokeStyle = '#ffffff';
        c.lineWidth = 2;
        c.strokeRect(W * 0.5 - 146, H * 0.44 - 18, 292, 36);
        c.fillStyle = '#ffffff';
        c.font = '900 16px sans-serif';
        c.textAlign = 'center';
        c.fillText(b.text, W * 0.5, H * 0.44 + 6);
        c.restore();
      }

      // Speed boost vignette & crash flash
      if (state.boostTimer > 0) {
        c.strokeStyle = 'rgba(225, 29, 72, 0.35)';
        c.lineWidth = 6;
        c.strokeRect(10, 10, W - 20, H - 20);
      }
      if (flashAlpha > 0) {
        c.fillStyle = `rgba(225, 29, 72, ${flashAlpha})`;
        c.fillRect(0, 0, W, H);
      }

      // Vintage poster outer paper border
      c.strokeStyle = '#f8fafc';
      c.lineWidth = 10;
      c.strokeRect(5, 5, W - 10, H - 10);
      c.strokeStyle = '#1e3a8a';
      c.lineWidth = 2;
      c.strokeRect(10, 10, W - 20, H - 20);

      // Bottom subtle controls strip
      if (state.phase === 'playing' && state.time < 6) {
        c.globalAlpha = clamp(1 - (state.time - 4) * 0.5, 0, 0.85);
        c.fillStyle = 'rgba(30, 58, 138, 0.82)';
        c.fillRect(W * 0.5 - 195, H - 40, 390, 24);
        c.fillStyle = '#ffffff';
        c.font = '700 12px sans-serif';
        c.textAlign = 'center';
        c.fillText('←/→ 或鼠标刻滑 · ↓ 伏身冲刺 · 空格 跳跃/空中特技', W * 0.5, H - 24);
        c.globalAlpha = 1;
      }

      // End-of-run Swiss Travel Poster Stamp Modal
      if (state.phase !== 'playing') drawEndOverlay();
      c.restore();
    }

    function drawSkier(t) {
      const p = worldToScreen(skier.x, state.dist);
      const lift = skier.z * p.scale * 0.9;
      if (state.invuln > 0 && Math.floor(t * 14) % 2 === 0) return;

      // Ground shadow (separates when airborne)
      c.fillStyle = 'rgba(30, 58, 138, 0.28)';
      c.beginPath();
      c.ellipse(p.sx + lift * 0.35, p.sy + 4, (13 - lift * 0.06) * p.scale, 6 * p.scale, 0, 0, Math.PI * 2);
      c.fill();

      c.save();
      c.translate(p.sx, p.sy - lift);
      const visualRot = skier.angle * 0.55 + skier.spin;
      c.rotate(visualRot);
      const sc = p.scale * (1 + lift * 0.004);
      c.scale(sc, sc);

      // Pair of racing skis
      c.strokeStyle = '#1e3a8a';
      c.lineWidth = 3.2;
      c.lineCap = 'round';
      for (const sx of [-5.5, 5.5]) {
        c.beginPath();
        c.moveTo(sx, -16);
        c.lineTo(sx, 16);
        c.stroke();
      }
      // Ski poles
      c.strokeStyle = '#475569';
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(-10, -4); c.lineTo(-16, -18);
      c.moveTo(10, -4); c.lineTo(16, -18);
      c.stroke();

      // Retro Swiss Red Racing Jacket & Scarf
      const bodyH = skier.tucking ? 12 : 16;
      c.fillStyle = '#e11d48';
      c.beginPath();
      c.roundRect(-8, -bodyH * 0.6, 16, bodyH, 5);
      c.fill();
      // White Swiss stripe on jacket
      c.fillStyle = '#ffffff';
      c.fillRect(-8, -2, 16, 3.5);
      // Fluttering scarf
      c.strokeStyle = '#fbbf24';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(2, -6);
      c.quadraticCurveTo(9, -15, 6 + Math.sin(t * 16) * 4, -22);
      c.stroke();
      // Knit beanie & goggles
      c.fillStyle = '#1e3a8a';
      c.beginPath();
      c.arc(0, -bodyH * 0.65, 6.2, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#fef08a';
      c.fillRect(-4.5, -bodyH * 0.65 + 1, 9, 3);
      c.restore();
    }

    function drawEndOverlay() {
      const won = state.phase === 'won';
      c.fillStyle = 'rgba(15, 23, 42, 0.52)';
      c.fillRect(0, 0, W, H);
      const cw = Math.min(360, W - 48), ch = 250;
      const cx = (W - cw) / 2, cy = (H - ch) / 2;
      c.fillStyle = '#f8fafc';
      c.fillRect(cx, cy, cw, ch);
      c.strokeStyle = won ? '#1e3a8a' : '#e11d48';
      c.lineWidth = 4;
      c.strokeRect(cx + 6, cy + 6, cw - 12, ch - 12);

      c.fillStyle = won ? '#1e3a8a' : '#e11d48';
      c.fillRect(cx + 6, cy + 6, cw - 12, 46);
      c.fillStyle = '#ffffff';
      c.font = '900 22px sans-serif';
      c.textAlign = 'center';
      c.fillText(won ? '🏔 阿尔卑斯完赛！' : '❄ 滑雪失速退赛', W / 2, cy + 36);

      c.fillStyle = '#0f172a';
      c.font = '900 32px sans-serif';
      c.fillText(`${Math.round(state.score)} 分`, W / 2, cy + 96);
      c.font = '700 14px sans-serif';
      c.fillStyle = '#334155';
      c.fillText(`旗门通过: ${state.gatesCleared}  ·  最高连击: ×${state.maxCombo}`, W / 2, cy + 128);
      c.fillText(`用时: ${state.time.toFixed(1)}s  ·  滑行: ${Math.min(COURSE_LEN, Math.round(state.dist))}m`, W / 2, cy + 152);
      c.fillText(`历史最佳: ${ctx.getBestScore() ?? Math.round(state.score)} 分`, W / 2, cy + 176);

      // Restart button visual
      c.fillStyle = '#e11d48';
      c.fillRect(W / 2 - 90, cy + 196, 180, 36);
      c.fillStyle = '#ffffff';
      c.font = '800 15px sans-serif';
      c.fillText('点击或按空格再滑一局', W / 2, cy + 219);
    }

    // Input Listeners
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
        if (!keys.space && skier.z <= 2) triggerJump(230, false);
        keys.space = true;
      }
      if ((e.key === 'r' || e.key === 'R') && state.phase !== 'playing') resetGame();
    }, 'keydown');

    ctx.onKey((e) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = false;
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') keys.up = false;
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') keys.down = false;
      if (e.code === 'Space') keys.space = false;
    }, 'keyup');

    const onPointerMove = (e) => {
      const rect = view.canvas.getBoundingClientRect();
      pointerX = e.clientX - rect.left;
      pointerActive = true;
    };
    const onPointerDown = (e) => {
      onPointerMove(e);
      if (state.phase !== 'playing') resetGame();
      else if (skier.z > 20 && !skier.trickDone) {
        keys.space = true;
        ctx.setTimeout(() => { keys.space = false; }, 120);
      }
    };
    view.canvas.addEventListener('pointermove', onPointerMove);
    view.canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => {
      view.canvas.removeEventListener('pointermove', onPointerMove);
      view.canvas.removeEventListener('pointerdown', onPointerDown);
    });

    ctx.onResize(() => {
      const sz = view.resize();
      W = sz.w; H = sz.h;
      grainPat = c.createPattern(grainCanvas, 'repeat');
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
