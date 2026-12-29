// g104 - 夜视瞬镜靶场 (Night-Vision Quick Scope)
// Visual Style: 战术微光夜视仪 (工业与科技) | Palette: ['#06190d', '#4ade80', '#f43f5e']

export default {
  id: 'g104',
  mount(container, ctx) {
    const { clamp, lerp, dist, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;

    const PAL = {
      bg: '#06190d',
      phosphor: '#4ade80',
      phosphorDim: '#166534',
      phosphorBright: '#bbf7d0',
      danger: '#f43f5e',
      amber: '#fbbf24',
      civ: '#67e8f9',
    };

    const TOTAL_HOSTILES = 16;
    const MAX_LIVES = 3;

    // 8 tactical pop-up cover slots (normalized coords + depth scale)
    const SLOTS = [
      { nx: 0.19, ny: 0.44, scale: 0.78, cover: 'window', label: 'W-01' },
      { nx: 0.39, ny: 0.41, scale: 0.76, cover: 'catwalk', label: 'C-02' },
      { nx: 0.61, ny: 0.41, scale: 0.76, cover: 'catwalk', label: 'C-03' },
      { nx: 0.81, ny: 0.44, scale: 0.78, cover: 'window', label: 'W-04' },
      { nx: 0.16, ny: 0.74, scale: 1.04, cover: 'crate', label: 'B-05' },
      { nx: 0.38, ny: 0.72, scale: 0.98, cover: 'barrier', label: 'B-06' },
      { nx: 0.62, ny: 0.72, scale: 0.98, cover: 'barrier', label: 'B-07' },
      { nx: 0.84, ny: 0.74, scale: 1.04, cover: 'crate', label: 'B-08' },
    ];

    // Pre-generate static phosphor grain canvas for fast NVG noise overlay
    const noiseCanvas = document.createElement('canvas');
    noiseCanvas.width = 128;
    noiseCanvas.height = 128;
    const nctx = noiseCanvas.getContext('2d');
    const nImg = nctx.createImageData(128, 128);
    for (let i = 0; i < nImg.data.length; i += 4) {
      const v = Math.random() > 0.5 ? 180 : 30;
      nImg.data[i] = 40;
      nImg.data[i + 1] = v;
      nImg.data[i + 2] = 70;
      nImg.data[i + 3] = Math.floor(Math.random() * 26);
    }
    nctx.putImageData(nImg, 0, 0);

    let state = null;
    const pointer = { x: W * 0.5, y: H * 0.5, inside: false };

    function getRank(avgMs, headRate, lives, accuracy) {
      if (lives <= 0) return { grade: 'C', title: '任务中止 · 仍需特训', color: PAL.danger };
      if (avgMs <= 340 && headRate >= 0.55 && lives === MAX_LIVES) {
        return { grade: 'S+', title: '幽灵狙神 · 极速清场', color: '#fef08a' };
      }
      if (avgMs <= 430 && accuracy >= 0.75) {
        return { grade: 'S', title: '夜视王牌 · 闪电手', color: PAL.phosphorBright };
      }
      if (avgMs <= 560 && accuracy >= 0.6) {
        return { grade: 'A', title: '精锐特勤 · 稳准狠', color: PAL.phosphor };
      }
      if (avgMs <= 720) {
        return { grade: 'B', title: '合格射手 · 戒急戒躁', color: PAL.amber };
      }
      return { grade: 'C', title: '新兵入列 · 提升反应', color: PAL.danger };
    }

    function reactLabel(ms, isHead) {
      if (ms < 250) return isHead ? '神速爆头!' : '闪电拔枪!';
      if (ms < 360) return isHead ? '瞬镜爆头!' : '极速命中!';
      if (ms < 500) return isHead ? '精准爆头' : '利落击倒';
      return isHead ? '稳健爆头' : '有效命中';
    }

    function resetState(startImmediately = false) {
      state = {
        phase: startImmediately ? 'playing' : 'title', // title | playing | won | gameover
        score: 0,
        lives: MAX_LIVES,
        combo: 0,
        maxCombo: 0,
        hostilesSpawned: 0,
        hostilesEliminated: 0,
        headshots: 0,
        shotsFired: 0,
        shotsHit: 0,
        hostagesSaved: 0,
        hostagesHit: 0,
        reactionTimes: [],
        lastMs: null,
        targets: [],
        particles: [],
        popups: [],
        bulletHoles: [],
        nextSpawnTimer: 0.75,
        hitStop: 0,
        shake: 0,
        nvgFlash: 0,
        damageFlash: 0,
        recoilY: 0,
        recoilSpread: 0,
        radarAngle: 0,
        elapsed: 0,
        bannerText: startImmediately ? 'WAVE 1 · 敌我识别校准' : '',
        bannerTimer: startImmediately ? 1.5 : 0,
        lastWave: 1,
      };
      updateHud();
      view.canvas.style.cursor = startImmediately ? 'none' : 'pointer';
      if (startImmediately) {
        ctx.reportState('playing');
        ctx.reportScore(0);
      }
    }

    function currentWave() {
      const done = state.hostilesSpawned;
      if (done < 4) return 1;
      if (done < 8) return 2;
      if (done < 12) return 3;
      return 4;
    }

    function updateHud() {
      if (!state) return;
      const avg = state.reactionTimes.length
        ? Math.round(state.reactionTimes.reduce((a, b) => a + b, 0) / state.reactionTimes.length)
        : 0;
      const hearts = '♥'.repeat(Math.max(0, state.lives)) + '♡'.repeat(Math.max(0, MAX_LIVES - state.lives));
      const msTxt = avg ? `均速 ${avg}ms` : '待击发';
      ctx.setHudInfo(`${hearts} · 清除 ${state.hostilesEliminated}/${TOTAL_HOSTILES} · ${msTxt}`);
    }

    function slotGeom(slotIdx) {
      const s = SLOTS[slotIdx];
      const base = Math.min(W, H) * 0.145 * s.scale;
      const cx = s.nx * W;
      const baseY = s.ny * H;
      return { cx, baseY, size: base, scale: s.scale, cover: s.cover, label: s.label };
    }

    function spawnBurst(x, y, color, count = 14, speed = 180) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = speed * (0.35 + Math.random() * 0.85);
        state.particles.push({
          x,
          y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 35,
          life: 0.25 + Math.random() * 0.35,
          maxLife: 0.6,
          r: 1.5 + Math.random() * 2.8,
          color,
        });
      }
    }

    function addPopup(x, y, text, sub, color, big = false) {
      state.popups.push({
        x: clamp(x, 85, W - 85),
        y: clamp(y, 64, H - 64),
        text,
        sub,
        color,
        big,
        life: 1.05,
        maxLife: 1.05,
      });
    }

    function pickFreeSlots(count) {
      const busy = new Set(state.targets.map((t) => t.slotIdx));
      const free = SLOTS.map((_, i) => i).filter((i) => !busy.has(i));
      const picked = [];
      while (picked.length < count && free.length > 0) {
        const idx = Math.floor(Math.random() * free.length);
        picked.push(free.splice(idx, 1)[0]);
      }
      return picked;
    }

    function spawnWaveEvent() {
      if (state.hostilesSpawned >= TOTAL_HOSTILES) return;

      const wave = currentWave();
      if (wave !== state.lastWave) {
        state.lastWave = wave;
        const titles = {
          2: 'WAVE 2 · 人质掩护警戒',
          3: 'WAVE 3 · 双靶闪现与虚晃',
          4: 'WAVE 4 · 午夜突袭极限速',
        };
        state.bannerText = titles[wave] || '';
        state.bannerTimer = 1.4;
        ctx.audio.playTone(620, 0.08, 'triangle', 0.2, 880);
      }

      // Chance for a pure hostage feint event in waves 2-4
      const canFeint = wave >= 2 && state.targets.length === 0 && Math.random() < (wave === 2 ? 0.22 : 0.28);
      if (canFeint) {
        const slots = pickFreeSlots(1);
        if (slots.length) {
          const ttl = Math.max(0.85, 1.25 - wave * 0.08);
          state.targets.push({
            slotIdx: slots[0],
            kind: 'hostage',
            elite: false,
            pop: 0,
            age: 0,
            ttl,
            spawnPerf: performance.now(),
            state: 'up', // up | hit | down
            hitAnim: 0,
          });
          ctx.audio.playTone(340, 0.06, 'sine', 0.14, 480);
          state.nextSpawnTimer = ttl * 0.72;
          return;
        }
      }

      // Spawn a hostile (possibly alongside a hostage decoy in waves 2-4)
      const withHostage = wave >= 2 && Math.random() < (wave === 2 ? 0.45 : 0.65);
      const want = withHostage ? 2 : 1;
      const slots = pickFreeSlots(want);
      if (!slots.length) {
        state.nextSpawnTimer = 0.25;
        return;
      }

      const elite = wave >= 3 && Math.random() < (wave === 4 ? 0.45 : 0.25);
      const baseTtl = wave === 1 ? 1.55 : wave === 2 ? 1.32 : wave === 3 ? 1.12 : 0.96;
      const ttl = elite ? baseTtl * 0.84 : baseTtl;

      state.hostilesSpawned++;
      state.targets.push({
        slotIdx: slots[0],
        kind: 'hostile',
        elite,
        pop: 0,
        age: 0,
        ttl,
        spawnPerf: performance.now(),
        state: 'up',
        hitAnim: 0,
      });

      if (slots.length > 1) {
        state.targets.push({
          slotIdx: slots[1],
          kind: 'hostage',
          elite: false,
          pop: 0,
          age: 0,
          ttl: ttl + 0.15,
          spawnPerf: performance.now(),
          state: 'up',
          hitAnim: 0,
        });
      }

      // Subtle mechanical target pop-up sound
      ctx.audio.playNoise(0.04, 0.15, 900, 3200);
      ctx.audio.playTone(elite ? 740 : 480, 0.055, 'triangle', 0.15, elite ? 520 : 320);

      // Delay before next encounter
      const gapBase = wave === 1 ? 0.65 : wave === 2 ? 0.52 : wave === 3 ? 0.42 : 0.34;
      state.nextSpawnTimer = gapBase + Math.random() * 0.35;
    }

    function targetHitboxes(t) {
      const g = slotGeom(t.slotIdx);
      const popEase = clamp(t.pop, 0, 1);
      const rise = (1 - popEase) * g.size * 1.15;
      const topY = g.baseY - g.size * 1.08 + rise;
      const headR = g.size * 0.22;
      const headX = g.cx;
      const headY = topY + headR * 1.15;
      const bodyW = g.size * 0.68;
      const bodyH = g.size * 0.72;
      const bodyX = g.cx - bodyW / 2;
      const bodyY = headY + headR * 0.85;
      return { g, headX, headY, headR, bodyX, bodyY, bodyW, bodyH, topY };
    }

    function finishGame(won) {
      state.phase = won ? 'won' : 'gameover';
      view.canvas.style.cursor = 'pointer';
      ctx.reportScore(state.score);
      ctx.reportState(won ? 'won' : 'gameover');
      ctx.audio.sfx(won ? 'win' : 'lose', 'retro');
      updateHud();
    }

    function takeDamage(reason, x, y) {
      state.lives = Math.max(0, state.lives - 1);
      state.combo = 0;
      state.damageFlash = 1;
      state.shake = Math.max(state.shake, 16);
      ctx.audio.sfx('error');
      addPopup(x, y, reason, '生命 -1', PAL.danger, true);
      updateHud();
      if (state.lives <= 0) {
        finishGame(false);
      }
    }

    function fireShot(x, y) {
      if (state.phase === 'title') {
        resetState(true);
        ctx.audio.sfx('click', 'retro');
        return;
      }
      if (state.phase !== 'playing') {
        resetState(true);
        ctx.audio.sfx('click', 'retro');
        return;
      }

      state.shotsFired++;
      state.recoilY = -14;
      state.recoilSpread = 16;
      state.nvgFlash = 0.42;
      state.shake = Math.max(state.shake, 5.5);

      // Suppressed tactical rifle shot SFX
      ctx.audio.playNoise(0.065, 0.28, 700, 4800);
      ctx.audio.playTone(210, 0.07, 'sawtooth', 0.22, 65);

      // Check front-to-back (higher scale / lower ny first)
      const active = state.targets
        .filter((t) => t.state === 'up' && t.pop > 0.22)
        .sort((a, b) => SLOTS[b.slotIdx].ny - SLOTS[a.slotIdx].ny);

      let hitTarget = null;
      let isHead = false;

      for (const t of active) {
        const hb = targetHitboxes(t);
        // Slightly generous headshot radius for juicy crisp feel
        if (dist(x, y, hb.headX, hb.headY) <= hb.headR * 1.24) {
          hitTarget = t;
          isHead = true;
          break;
        }
        if (
          x >= hb.bodyX - 6 &&
          x <= hb.bodyX + hb.bodyW + 6 &&
          y >= hb.bodyY - 4 &&
          y <= hb.bodyY + hb.bodyH + 4
        ) {
          hitTarget = t;
          isHead = false;
          break;
        }
      }

      if (!hitTarget) {
        state.bulletHoles.push({ x, y, life: 1.4 });
        spawnBurst(x, y, PAL.phosphorDim, 6, 90);
        state.combo = 0;
        addPopup(x, y - 10, 'MISS', '空枪', '#86efac', false);
        updateHud();
        return;
      }

      const hb = targetHitboxes(hitTarget);
      if (hitTarget.kind === 'hostage') {
        hitTarget.state = 'hit';
        hitTarget.hitAnim = 0;
        state.hostagesHit++;
        spawnBurst(x, y, PAL.danger, 18, 220);
        takeDamage('误伤人质!', hb.headX, hb.headY - 14);
        return;
      }

      // Hostile eliminated!
      const rt = Math.max(85, Math.round(performance.now() - hitTarget.spawnPerf));
      hitTarget.state = 'hit';
      hitTarget.hitAnim = 0;
      state.shotsHit++;
      state.hostilesEliminated++;
      state.reactionTimes.push(rt);
      state.lastMs = rt;
      state.combo++;
      state.maxCombo = Math.max(state.maxCombo, state.combo);

      const speedScore = Math.round(clamp(680 - rt, 80, 560) * 0.55);
      const basePts = isHead ? 260 : 140;
      const eliteBonus = hitTarget.elite ? 120 : 0;
      const comboMult = 1 + Math.min(state.combo - 1, 8) * 0.12;
      const gained = Math.round((basePts + speedScore + eliteBonus) * comboMult);
      state.score += gained;
      ctx.reportScore(state.score);

      if (isHead) {
        state.headshots++;
        state.hitStop = 0.042;
        state.shake = Math.max(state.shake, 10);
        // Metallic helmet headshot dink!
        ctx.audio.playTone(1380, 0.09, 'triangle', 0.34, 980);
        ctx.audio.playTone(2150, 0.06, 'sine', 0.22, 1650);
        spawnBurst(hb.headX, hb.headY, '#fef08a', 22, 260);
        spawnBurst(hb.headX, hb.headY, PAL.phosphor, 12, 160);
        addPopup(
          hb.headX,
          hb.headY - 16,
          `${rt} ms · ${reactLabel(rt, true)}`,
          `HEADSHOT +${gained}${state.combo >= 3 ? ` · ${state.combo}x` : ''}`,
          '#fef08a',
          true
        );
      } else {
        ctx.audio.sfx('hit');
        spawnBurst(x, y, PAL.phosphor, 14, 190);
        addPopup(
          x,
          y - 12,
          `${rt} ms · ${reactLabel(rt, false)}`,
          `+${gained}${state.combo >= 3 ? ` · ${state.combo}x` : ''}`,
          PAL.phosphorBright,
          false
        );
      }

      // Dismiss paired hostage immediately once hostile is down
      for (const other of state.targets) {
        if (other !== hitTarget && other.kind === 'hostage' && other.state === 'up') {
          other.state = 'down';
          state.hostagesSaved++;
        }
      }

      updateHud();
    }

    function update(dt) {
      state.elapsed += dt;
      state.radarAngle = (state.radarAngle + dt * 1.35) % (Math.PI * 2);
      state.shake = Math.max(0, state.shake - dt * 42);
      state.nvgFlash = Math.max(0, state.nvgFlash - dt * 2.4);
      state.damageFlash = Math.max(0, state.damageFlash - dt * 2.8);
      state.recoilY = lerp(state.recoilY, 0, Math.min(1, dt * 16));
      state.recoilSpread = lerp(state.recoilSpread, 0, Math.min(1, dt * 14));
      if (state.bannerTimer > 0) state.bannerTimer = Math.max(0, state.bannerTimer - dt);

      if (state.hitStop > 0) {
        state.hitStop = Math.max(0, state.hitStop - dt);
        return;
      }

      // Particles & popups update in all phases
      for (let i = state.particles.length - 1; i >= 0; i--) {
        const p = state.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 320 * dt;
        p.life -= dt;
        if (p.life <= 0) state.particles.splice(i, 1);
      }
      for (let i = state.popups.length - 1; i >= 0; i--) {
        const pop = state.popups[i];
        pop.y -= 28 * dt;
        pop.life -= dt;
        if (pop.life <= 0) state.popups.splice(i, 1);
      }
      for (let i = state.bulletHoles.length - 1; i >= 0; i--) {
        state.bulletHoles[i].life -= dt;
        if (state.bulletHoles[i].life <= 0) state.bulletHoles.splice(i, 1);
      }

      if (state.phase !== 'playing') return;

      // Update targets
      for (let i = state.targets.length - 1; i >= 0; i--) {
        const t = state.targets[i];
        t.age += dt;
        if (t.state === 'up') {
          t.pop = Math.min(1, t.pop + dt * 11.5);
          if (t.age >= t.ttl) {
            if (t.kind === 'hostile') {
              // Enemy fired back!
              const hb = targetHitboxes(t);
              t.state = 'down';
              spawnBurst(hb.headX, hb.bodyY + 10, PAL.danger, 16, 200);
              ctx.audio.playNoise(0.14, 0.35, 300, 2400);
              takeDamage('敌方开火!', hb.headX, hb.headY - 12);
            } else {
              t.state = 'down';
              state.hostagesSaved++;
              const hb = targetHitboxes(t);
              addPopup(hb.headX, hb.headY - 8, '人质安全', '+30 纪律分', PAL.civ, false);
              state.score += 30;
              ctx.reportScore(state.score);
            }
          }
        } else if (t.state === 'hit') {
          t.hitAnim += dt * 5.2;
          t.pop = Math.max(0, t.pop - dt * 7);
          if (t.hitAnim >= 1) state.targets.splice(i, 1);
        } else if (t.state === 'down') {
          t.pop = Math.max(0, t.pop - dt * 8.5);
          if (t.pop <= 0) state.targets.splice(i, 1);
        }
      }

      // Check victory when all hostiles spawned and cleared
      if (state.hostilesSpawned >= TOTAL_HOSTILES && state.targets.length === 0 && state.lives > 0) {
        finishGame(true);
        return;
      }

      // Spawn next encounter when clear (or overlapping in wave 4)
      const activeHostiles = state.targets.filter((t) => t.kind === 'hostile' && t.state === 'up').length;
      if (state.hostilesSpawned < TOTAL_HOSTILES && activeHostiles === 0) {
        state.nextSpawnTimer -= dt;
        if (state.nextSpawnTimer <= 0) {
          spawnWaveEvent();
        }
      }
    }

    function drawKillhouseBg() {
      ctx.styles.drawCRT(c, W, H, '#082614', 'rgba(74, 222, 128, 0.055)');

      // Distant tactical range architecture (upper catwalk + lower cover room)
      const horizonY = H * 0.47;
      c.save();
      // Back wall panels
      c.strokeStyle = 'rgba(74, 222, 128, 0.12)';
      c.lineWidth = 1;
      for (let x = 0; x <= W; x += W / 10) {
        c.beginPath();
        c.moveTo(x, 0);
        c.lineTo(x, horizonY);
        c.stroke();
      }
      // Catwalk deck floor
      c.fillStyle = '#04140a';
      c.fillRect(0, horizonY - 4, W, 14);
      c.strokeStyle = 'rgba(74, 222, 128, 0.32)';
      c.beginPath();
      c.moveTo(0, horizonY - 4);
      c.lineTo(W, horizonY - 4);
      c.moveTo(0, horizonY + 10);
      c.lineTo(W, horizonY + 10);
      c.stroke();

      // Perspective floor grid in foreground
      c.strokeStyle = 'rgba(74, 222, 128, 0.09)';
      for (let i = -5; i <= 5; i++) {
        c.beginPath();
        c.moveTo(W * 0.5 + i * W * 0.08, horizonY + 10);
        c.lineTo(W * 0.5 + i * W * 0.22, H);
        c.stroke();
      }
      for (let r = 1; r <= 4; r++) {
        const gy = horizonY + 10 + Math.pow(r / 4, 1.55) * (H - horizonY - 10);
        c.beginPath();
        c.moveTo(0, gy);
        c.lineTo(W, gy);
        c.stroke();
      }
      c.restore();
    }

    function drawCoverProp(slotIdx) {
      const g = slotGeom(slotIdx);
      const cw = g.size * 1.18;
      const ch = g.size * 0.54;
      const x = g.cx - cw / 2;
      const y = g.baseY - ch * 0.14;

      c.save();
      c.fillStyle = '#041209';
      c.strokeStyle = 'rgba(74, 222, 128, 0.42)';
      c.lineWidth = 1.6;

      if (g.cover === 'window') {
        // Window sill frame
        c.fillRect(x, y, cw, ch * 0.55);
        c.strokeRect(x, y, cw, ch * 0.55);
        c.strokeStyle = 'rgba(74, 222, 128, 0.18)';
        c.strokeRect(x - 4, g.baseY - g.size * 1.25, cw + 8, g.size * 1.25);
      } else if (g.cover === 'crate') {
        // Tactical steel crate with diagonal X ribs
        c.fillRect(x, y, cw, ch);
        c.strokeRect(x, y, cw, ch);
        c.strokeStyle = 'rgba(74, 222, 128, 0.22)';
        c.beginPath();
        c.moveTo(x + 6, y + 6);
        c.lineTo(x + cw - 6, y + ch - 6);
        c.moveTo(x + cw - 6, y + 6);
        c.lineTo(x + 6, y + ch - 6);
        c.stroke();
      } else {
        // Slanted tactical barricade
        c.beginPath();
        c.moveTo(x + 8, y);
        c.lineTo(x + cw - 8, y);
        c.lineTo(x + cw, y + ch * 0.85);
        c.lineTo(x, y + ch * 0.85);
        c.closePath();
        c.fill();
        c.stroke();
      }

      // Stencil slot code
      c.fillStyle = 'rgba(74, 222, 128, 0.45)';
      c.font = 'bold 10px monospace';
      c.textAlign = 'center';
      c.fillText(g.label, g.cx, y + 14);
      c.restore();
    }

    function drawTarget(t) {
      const hb = targetHitboxes(t);
      const { g, headX, headY, headR, bodyX, bodyY, bodyW, bodyH } = hb;

      c.save();
      // Clip below cover top edge so targets physically pop up from behind cover
      c.beginPath();
      c.rect(g.cx - g.size * 1.1, g.baseY - g.size * 1.8, g.size * 2.2, g.size * 1.72);
      c.clip();

      if (t.state === 'hit') {
        c.globalAlpha = clamp(1 - t.hitAnim, 0, 1);
      }

      const isHostile = t.kind === 'hostile';
      const urgent = isHostile && t.state === 'up' && t.age / t.ttl > 0.65;

      // Subtle thermal glow behind silhouette
      const glow = c.createRadialGradient(headX, bodyY + bodyH * 0.2, 4, headX, bodyY + bodyH * 0.2, g.size * 0.9);
      if (isHostile) {
        glow.addColorStop(0, t.elite ? 'rgba(244, 63, 94, 0.36)' : 'rgba(74, 222, 128, 0.28)');
        glow.addColorStop(1, 'rgba(0,0,0,0)');
      } else {
        glow.addColorStop(0, 'rgba(103, 232, 249, 0.25)');
        glow.addColorStop(1, 'rgba(0,0,0,0)');
      }
      c.fillStyle = glow;
      c.fillRect(g.cx - g.size, g.baseY - g.size * 1.5, g.size * 2, g.size * 1.6);

      // Silhouette body
      c.fillStyle = isHostile ? '#0b2f19' : '#0b2b34';
      c.strokeStyle = isHostile
        ? (urgent ? PAL.danger : t.elite ? '#fb7185' : PAL.phosphor)
        : PAL.civ;
      c.lineWidth = isHostile ? 2.2 : 2;

      // Torso
      c.beginPath();
      c.roundRect(bodyX, bodyY, bodyW, bodyH, 8);
      c.fill();
      c.stroke();

      // Head
      c.beginPath();
      c.arc(headX, headY, headR, 0, Math.PI * 2);
      c.fill();
      c.stroke();

      if (isHostile) {
        // Tactical helmet visor & crimson NVG/thermal eyes
        c.fillStyle = '#041209';
        c.fillRect(headX - headR * 0.72, headY - headR * 0.22, headR * 1.44, headR * 0.42);
        c.fillStyle = PAL.danger;
        c.shadowColor = PAL.danger;
        c.shadowBlur = 10;
        c.beginPath();
        c.arc(headX - headR * 0.32, headY, 2.8, 0, Math.PI * 2);
        c.arc(headX + headR * 0.32, headY, 2.8, 0, Math.PI * 2);
        c.fill();
        c.shadowBlur = 0;

        // Rifle silhouette across shoulder (unmistakable hostile IFF)
        c.strokeStyle = PAL.phosphorBright;
        c.lineWidth = 3.2;
        c.beginPath();
        c.moveTo(bodyX - g.size * 0.12, bodyY + bodyH * 0.56);
        c.lineTo(bodyX + bodyW + g.size * 0.22, bodyY + bodyH * 0.18);
        c.stroke();
        // Laser dot on muzzle when about to shoot
        if (urgent) {
          c.fillStyle = PAL.danger;
          c.beginPath();
          c.arc(bodyX + bodyW + g.size * 0.22, bodyY + bodyH * 0.18, 4 + Math.sin(state.elapsed * 40) * 1.8, 0, Math.PI * 2);
          c.fill();
        }

        // Chest hostile chevron / bullseye
        c.strokeStyle = PAL.danger;
        c.lineWidth = 1.6;
        c.beginPath();
        c.moveTo(headX - 8, bodyY + bodyH * 0.36);
        c.lineTo(headX, bodyY + bodyH * 0.52);
        c.lineTo(headX + 8, bodyY + bodyH * 0.36);
        c.stroke();

        // Tension countdown arc around head
        if (t.state === 'up') {
          const rem = clamp(1 - t.age / t.ttl, 0, 1);
          c.strokeStyle = rem < 0.35 ? PAL.danger : 'rgba(74, 222, 128, 0.75)';
          c.lineWidth = 2.2;
          c.beginPath();
          c.arc(headX, headY, headR + 5, -Math.PI / 2, -Math.PI / 2 + rem * Math.PI * 2);
          c.stroke();
        }
      } else {
        // HOSTAGE: raised hands in surrender pose + CIV badge
        c.strokeStyle = PAL.civ;
        c.lineWidth = 3.2;
        c.lineCap = 'round';
        c.beginPath();
        // Left raised arm
        c.moveTo(bodyX + 4, bodyY + 12);
        c.lineTo(bodyX - g.size * 0.2, bodyY - g.size * 0.08);
        c.lineTo(bodyX - g.size * 0.18, headY - headR * 0.4);
        // Right raised arm
        c.moveTo(bodyX + bodyW - 4, bodyY + 12);
        c.lineTo(bodyX + bodyW + g.size * 0.2, bodyY - g.size * 0.08);
        c.lineTo(bodyX + bodyW + g.size * 0.18, headY - headR * 0.4);
        c.stroke();
        c.lineCap = 'butt';

        // Clear "CIV" chest tag
        c.fillStyle = PAL.civ;
        c.font = `bold ${Math.max(10, Math.round(g.size * 0.16))}px monospace`;
        c.textAlign = 'center';
        c.fillText('CIV', headX, bodyY + bodyH * 0.48);
        c.font = `bold ${Math.max(8, Math.round(g.size * 0.12))}px sans-serif`;
        c.fillText('勿射', headX, bodyY + bodyH * 0.72);
      }

      c.restore();
    }

    function drawNVGOverlay() {
      // Animated phosphor grain
      c.save();
      c.globalAlpha = 0.42;
      const ox = Math.floor(Math.random() * 128);
      const oy = Math.floor(Math.random() * 128);
      const pat = c.createPattern(noiseCanvas, 'repeat');
      if (pat) {
        c.translate(-ox, -oy);
        c.fillStyle = pat;
        c.fillRect(ox, oy, W, H);
      }
      c.restore();

      // NVG auto-gating bright muzzle flash
      if (state.nvgFlash > 0) {
        c.fillStyle = `rgba(187, 247, 208, ${state.nvgFlash * 0.26})`;
        c.fillRect(0, 0, W, H);
      }
      if (state.damageFlash > 0) {
        c.fillStyle = `rgba(244, 63, 94, ${state.damageFlash * 0.34})`;
        c.fillRect(0, 0, W, H);
      }

      // Binocular/Monocular optical vignette
      const rOuter = Math.hypot(W * 0.5, H * 0.5) * 1.02;
      const rInner = Math.min(W, H) * 0.42;
      const vig = c.createRadialGradient(W * 0.5, H * 0.5, rInner, W * 0.5, H * 0.5, rOuter);
      vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
      vig.addColorStop(0.76, 'rgba(2, 12, 6, 0.36)');
      vig.addColorStop(1, 'rgba(1, 5, 2, 0.88)');
      c.fillStyle = vig;
      c.fillRect(0, 0, W, H);

      // Tactical HUD corner brackets & telemetry
      c.save();
      c.strokeStyle = 'rgba(74, 222, 128, 0.55)';
      c.lineWidth = 1.5;
      const m = 18;
      const bLen = 22;
      // 4 corners
      const corners = [
        [m, m, 1, 1],
        [W - m, m, -1, 1],
        [m, H - m, 1, -1],
        [W - m, H - m, -1, -1],
      ];
      for (const [cx, cy, dx, dy] of corners) {
        c.beginPath();
        c.moveTo(cx + dx * bLen, cy);
        c.lineTo(cx, cy);
        c.lineTo(cx, cy + dy * bLen);
        c.stroke();
      }

      // Top-left telemetry
      c.fillStyle = PAL.phosphor;
      c.font = 'bold 12px monospace';
      c.textAlign = 'left';
      const blink = Math.floor(state.elapsed * 2) % 2 === 0;
      c.fillStyle = blink ? PAL.danger : 'rgba(244,63,94,0.3)';
      c.beginPath();
      c.arc(m + 14, m + 16, 4.5, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = PAL.phosphor;
      c.fillText(`REC · NVG-GEN3 · W${state.lastWave}`, m + 25, m + 20);
      c.fillStyle = 'rgba(74, 222, 128, 0.72)';
      c.font = '11px monospace';
      c.fillText(`SCORE ${String(state.score).padStart(5, '0')}  COMBO x${state.combo}`, m + 12, m + 38);

      // Top-right mini radar + lives
      c.textAlign = 'right';
      c.fillStyle = state.lives === 1 ? PAL.danger : PAL.phosphor;
      c.font = 'bold 13px monospace';
      c.fillText(`ARMOR ${'■'.repeat(state.lives)}${'□'.repeat(MAX_LIVES - state.lives)}`, W - m - 12, m + 20);
      c.fillStyle = 'rgba(74, 222, 128, 0.72)';
      c.font = '11px monospace';
      const lastStr = state.lastMs ? `LAST ${state.lastMs} ms` : 'READY';
      c.fillText(`HOSTILES ${state.hostilesEliminated}/${TOTAL_HOSTILES} · ${lastStr}`, W - m - 12, m + 38);

      // Bottom-left compass scale
      c.textAlign = 'left';
      c.fillStyle = 'rgba(74, 222, 128, 0.6)';
      c.font = '10px monospace';
      c.fillText('IFF: [RED-GLINT + RIFLE = SHOOT]   [CYAN + HANDS UP = HOLD FIRE]', m + 12, H - m - 10);

      // Wave banner
      if (state.bannerTimer > 0 && state.phase === 'playing') {
        const a = clamp(state.bannerTimer * 1.4, 0, 1);
        c.globalAlpha = a;
        c.fillStyle = 'rgba(6, 25, 13, 0.85)';
        c.strokeStyle = PAL.phosphor;
        c.lineWidth = 1.5;
        const bw = 270;
        c.fillRect(W / 2 - bw / 2, 54, bw, 32);
        c.strokeRect(W / 2 - bw / 2, 54, bw, 32);
        c.fillStyle = PAL.phosphorBright;
        c.font = 'bold 14px monospace';
        c.textAlign = 'center';
        c.fillText(state.bannerText, W / 2, 75);
      }
      c.restore();
    }

    function drawScopeReticle() {
      const rx = pointer.x;
      const ry = pointer.y + state.recoilY;
      const spread = 14 + state.recoilSpread;

      c.save();
      // Subtle circular magnified optic ring
      c.strokeStyle = 'rgba(74, 222, 128, 0.45)';
      c.lineWidth = 1.5;
      c.beginPath();
      c.arc(rx, ry, 34 + state.recoilSpread * 0.5, 0, Math.PI * 2);
      c.stroke();

      // Mil-dot crosshair arms
      c.strokeStyle = PAL.phosphor;
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(rx - 44, ry);
      c.lineTo(rx - spread, ry);
      c.moveTo(rx + spread, ry);
      c.lineTo(rx + 44, ry);
      c.moveTo(rx, ry - 44);
      c.lineTo(rx, ry - spread);
      c.moveTo(rx, ry + spread);
      c.lineTo(rx, ry + 44);
      c.stroke();

      // Glowing red center dot
      c.fillStyle = PAL.danger;
      c.shadowColor = PAL.danger;
      c.shadowBlur = 8;
      c.beginPath();
      c.arc(rx, ry, 2.4, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }

    function drawOverlayCard() {
      if (state.phase === 'playing') return;

      c.save();
      c.fillStyle = 'rgba(3, 14, 7, 0.78)';
      c.fillRect(0, 0, W, H);

      const cw = Math.min(460, W - 40);
      const ch = state.phase === 'title' ? 280 : 330;
      const cx = (W - cw) / 2;
      const cy = (H - ch) / 2;

      c.fillStyle = '#06190d';
      c.strokeStyle = PAL.phosphor;
      c.lineWidth = 2;
      c.fillRect(cx, cy, cw, ch);
      c.strokeRect(cx, cy, cw, ch);

      // Corner accent ticks
      c.fillStyle = PAL.phosphor;
      c.fillRect(cx - 2, cy - 2, 16, 4);
      c.fillRect(cx + cw - 14, cy - 2, 16, 4);
      c.fillRect(cx - 2, cy + ch - 2, 16, 4);
      c.fillRect(cx + cw - 14, cy + ch - 2, 16, 4);

      c.textAlign = 'center';

      if (state.phase === 'title') {
        c.fillStyle = PAL.phosphor;
        c.font = 'bold 12px monospace';
        c.fillText('TACTICAL NVG REFLEX DRILL // G-104', W / 2, cy + 34);

        c.fillStyle = PAL.phosphorBright;
        c.font = 'bold 28px sans-serif';
        c.fillText('夜视瞬镜靶场', W / 2, cy + 74);

        c.fillStyle = 'rgba(187, 247, 208, 0.85)';
        c.font = '14px sans-serif';
        c.fillText('红眼持枪敌靶瞬间弹起，极速点击爆头清场', W / 2, cy + 114);
        c.fillStyle = PAL.civ;
        c.fillText('举手人质 [CIV 勿射] 切勿误伤 · 考验毫秒敌我识别', W / 2, cy + 142);

        c.fillStyle = 'rgba(74, 222, 128, 0.65)';
        c.font = '12px monospace';
        c.fillText(`共 ${TOTAL_HOSTILES} 名敌靶 · 3 点护甲 · 爆头享 2x 与瞬镜加分`, W / 2, cy + 178);

        // Start button visual
        const bw = 210;
        const bh = 44;
        const bx = W / 2 - bw / 2;
        const by = cy + ch - 72;
        c.fillStyle = PAL.phosphor;
        c.fillRect(bx, by, bw, bh);
        c.fillStyle = '#04140a';
        c.font = 'bold 16px sans-serif';
        c.fillText('点击屏幕 / 空格 开始', W / 2, by + 28);
      } else {
        const avg = state.reactionTimes.length
          ? Math.round(state.reactionTimes.reduce((a, b) => a + b, 0) / state.reactionTimes.length)
          : 0;
        const bestMs = state.reactionTimes.length ? Math.min(...state.reactionTimes) : 0;
        const acc = state.shotsFired ? state.shotsHit / state.shotsFired : 0;
        const headRate = state.hostilesEliminated ? state.headshots / state.hostilesEliminated : 0;
        const rank = getRank(avg || 999, headRate, state.lives, acc);

        c.fillStyle = state.phase === 'won' ? PAL.phosphor : PAL.danger;
        c.font = 'bold 13px monospace';
        c.fillText(state.phase === 'won' ? 'MISSION ACCOMPLISHED // 靶场肃清' : 'MISSION FAILED // 行动中止', W / 2, cy + 32);

        c.fillStyle = rank.color;
        c.font = 'bold 54px monospace';
        c.fillText(rank.grade, W / 2, cy + 92);

        c.fillStyle = PAL.phosphorBright;
        c.font = 'bold 16px sans-serif';
        c.fillText(rank.title, W / 2, cy + 122);

        // Stats grid
        const stats = [
          ['总分', `${state.score}`],
          ['平均反应', avg ? `${avg} ms` : '--'],
          ['最快一枪', bestMs ? `${bestMs} ms` : '--'],
          ['爆头率', `${Math.round(headRate * 100)}% (${state.headshots})`],
          ['命中率', `${Math.round(acc * 100)}%`],
          ['最高连击', `${state.maxCombo}x`],
        ];
        c.font = '13px monospace';
        stats.forEach(([k, v], idx) => {
          const col = idx % 2;
          const row = Math.floor(idx / 2);
          const sx = cx + 36 + col * (cw * 0.48);
          const sy = cy + 162 + row * 28;
          c.textAlign = 'left';
          c.fillStyle = 'rgba(74, 222, 128, 0.65)';
          c.fillText(k, sx, sy);
          c.textAlign = 'right';
          c.fillStyle = '#fefce8';
          c.fillText(v, sx + cw * 0.42, sy);
        });

        // Restart button visual
        const bw = 210;
        const bh = 42;
        const bx = W / 2 - bw / 2;
        const by = cy + ch - 62;
        c.fillStyle = PAL.phosphor;
        c.fillRect(bx, by, bw, bh);
        c.fillStyle = '#04140a';
        c.textAlign = 'center';
        c.font = 'bold 15px sans-serif';
        c.fillText('点击 / 空格 再来一局', W / 2, by + 26);
      }

      c.restore();
    }

    function render() {
      c.save();
      if (state.shake > 0.2) {
        c.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
      }

      drawKillhouseBg();

      // Back row (slots 0..3): draw targets then cover props
      for (const t of state.targets) {
        if (t.slotIdx < 4) drawTarget(t);
      }
      for (let i = 0; i < 4; i++) drawCoverProp(i);

      // Front row (slots 4..7): draw targets then cover props
      for (const t of state.targets) {
        if (t.slotIdx >= 4) drawTarget(t);
      }
      for (let i = 4; i < 8; i++) drawCoverProp(i);

      // Bullet spark holes
      for (const h of state.bulletHoles) {
        c.fillStyle = `rgba(187, 247, 208, ${clamp(h.life * 0.6, 0, 0.7)})`;
        c.beginPath();
        c.arc(h.x, h.y, 2.5, 0, Math.PI * 2);
        c.fill();
      }

      // Particles
      for (const p of state.particles) {
        c.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        c.fillStyle = p.color;
        c.fillRect(p.x - p.r / 2, p.y - p.r / 2, p.r, p.r);
      }
      c.globalAlpha = 1;

      // Floating reaction-time popups
      for (const pop of state.popups) {
        const a = clamp(pop.life / 0.35, 0, 1);
        c.save();
        c.globalAlpha = a;
        c.textAlign = 'center';
        c.fillStyle = pop.color;
        c.font = pop.big ? 'bold 18px monospace' : 'bold 14px monospace';
        c.fillText(pop.text, pop.x, pop.y);
        if (pop.sub) {
          c.font = 'bold 11px monospace';
          c.fillStyle = PAL.phosphorBright;
          c.fillText(pop.sub, pop.x, pop.y + 15);
        }
        c.restore();
      }

      drawNVGOverlay();
      if (state.phase === 'playing') {
        drawScopeReticle();
      }
      drawOverlayCard();
      c.restore();
    }

    // Pointer & keyboard handlers
    const canvas = view.canvas;
    canvas.style.cursor = 'none';

    function getCanvasXY(e) {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((e.clientX - rect.left) / rect.width) * W,
        y: ((e.clientY - rect.top) / rect.height) * H,
      };
    }

    const onPointerMove = (e) => {
      const p = getCanvasXY(e);
      pointer.x = p.x;
      pointer.y = p.y;
      pointer.inside = true;
    };

    const onPointerDown = (e) => {
      e.preventDefault();
      const p = getCanvasXY(e);
      pointer.x = p.x;
      pointer.y = p.y;
      fireShot(p.x, p.y);
    };

    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => {
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.style.cursor = '';
    });

    ctx.onKey((e) => {
      const code = e.code;
      if (code === 'Space' || code === 'Enter') {
        e.preventDefault();
        if (e.repeat) return;
        if (state.phase !== 'playing') {
          resetState(true);
          ctx.audio.sfx('click', 'retro');
        }
      }
    });

    ctx.onResize(() => {
      const s = view.resize();
      W = s.w;
      H = s.h;
    });

    resetState(false);

    ctx.raf((dt) => {
      update(dt);
      render();
    });

    return {
      destroy() {},
      restart() {
        resetState(true);
      },
    };
  },
};
