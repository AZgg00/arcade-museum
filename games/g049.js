// g049 — 夏夜捕萤火虫 (Firefly Twilight Catch)
// Visual Style: 仲夏夜森林微光 (自然与水彩) | Palette: ['#0c1c2c', '#bef264', '#f472b6']

const COLORS = [
  { key: 'lime', name: '嫩芽绿', hex: '#bef264', glow: 'rgba(190, 242, 100, 0.55)', core: '#f7fee7' },
  { key: 'pink', name: '晚霞粉', hex: '#f472b6', glow: 'rgba(244, 114, 182, 0.55)', core: '#fdf2f8' },
  { key: 'cyan', name: '星湖蓝', hex: '#38bdf8', glow: 'rgba(56, 189, 248, 0.55)', core: '#f0f9ff' },
  { key: 'gold', name: '蜜糖金', hex: '#fde047', glow: 'rgba(253, 224, 71, 0.55)', core: '#fefce8' },
];

const PENTATONIC = [329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0];

export default {
  id: 'g049',
  mount(container, ctx) {
    container.innerHTML = '';
    container.style.position = 'relative';
    container.style.overflow = 'hidden';
    container.style.userSelect = 'none';

    const view = ctx.utils.createHiDPICanvas(container);
    const { canvas, ctx: g } = view;
    canvas.style.cursor = 'none';
    let W = view.w;
    let H = view.h;

    const { clamp, dist } = ctx.utils;
    const rng = ctx.utils.createSeededRng(49049);

    // Pre-generate static forest scenery (stars, pine ridges, foreground reeds)
    const stars = Array.from({ length: 48 }, () => ({
      rx: rng(),
      ry: rng() * 0.58,
      r: 0.7 + rng() * 1.4,
      ph: rng() * Math.PI * 2,
    }));
    const farTrees = Array.from({ length: 24 }, (_, i) => ({
      rx: i / 23,
      h: 0.16 + rng() * 0.16,
      w: 0.045 + rng() * 0.04,
    }));
    const nearReeds = Array.from({ length: 34 }, (_, i) => ({
      rx: (i + rng() * 0.6) / 34,
      h: 44 + rng() * 68,
      lean: (rng() - 0.5) * 26,
      ph: rng() * Math.PI * 2,
      hasLeaf: rng() > 0.45,
    }));
    const bokeh = Array.from({ length: 14 }, () => ({
      rx: rng(),
      ry: 0.25 + rng() * 0.65,
      r: 24 + rng() * 48,
      spd: 0.15 + rng() * 0.25,
      ph: rng() * Math.PI * 2,
    }));

    let state = 'playing'; // 'playing' | 'gameover'
    let score = 0;
    let timeLeft = 60;
    let lives = 3;
    let wave = 1;
    let combo = 0;
    let maxCombo = 0;
    let caughtTotal = 0;

    let targetIdx = 0;
    let prevTargetIdx = -1;
    let graceTimer = 0; // Forgiving 1.0s window after color switch
    let jarCount = 0;
    let jarGoal = 5;
    let colorShiftTimer = 14;
    let slowMoTimer = 0;
    let feverTimer = 0;
    let stingFlash = 0;
    let jarPulse = 0;
    let elapsed = 0;

    let bugs = [];
    let nextBugId = 1;
    let spawnAccum = 0;
    let queenTimer = 14;
    let particles = [];
    let flyingOrbs = [];
    let ripples = [];
    let floaters = [];

    let pointer = { x: W * 0.5, y: H * 0.5, inside: false, swing: 0 };
    let restartBtn = { x: 0, y: 0, w: 0, h: 0 };

    function activePaletteCount() {
      return wave >= 3 ? 4 : wave >= 2 ? 3 : 2;
    }

    function pickNewTargetColor() {
      const n = activePaletteCount();
      prevTargetIdx = targetIdx;
      graceTimer = 1.0;
      let next = targetIdx;
      while (next === targetIdx) next = Math.floor(Math.random() * n);
      targetIdx = next;
      jarCount = 0;
      jarGoal = Math.min(7, 4 + Math.floor(wave / 2));
      colorShiftTimer = Math.max(9.5, 14.5 - wave * 0.5);
      jarPulse = 1;
      ctx.audio.sfx('bell', 'guzheng');
      addFloater(W * 0.5, 108, `目标切换：${COLORS[targetIdx].name}`, COLORS[targetIdx].hex, 16);
      updateHud();
    }

    function spawnBug(forceKind = null) {
      const margin = 46;
      const fromEdge = Math.random() < 0.72;
      let x, y;
      if (fromEdge) {
        const side = Math.floor(Math.random() * 3);
        if (side === 0) { x = -18; y = 110 + Math.random() * (H - 180); }
        else if (side === 1) { x = W + 18; y = 110 + Math.random() * (H - 180); }
        else { x = margin + Math.random() * (W - margin * 2); y = H + 14; }
      } else {
        x = margin + Math.random() * (W - margin * 2);
        y = 120 + Math.random() * (H - 210);
      }

      let kind = forceKind;
      if (!kind) {
        const waspChance = clamp(0.16 + wave * 0.032, 0.16, 0.34);
        const existingTargets = bugs.filter((b) => b.kind === 'firefly' && b.colorIdx === targetIdx).length;
        if (existingTargets < 3) kind = 'target';
        else kind = Math.random() < waspChance ? 'wasp' : 'firefly';
      }

      let colorIdx = targetIdx;
      if (kind === 'firefly') {
        const n = activePaletteCount();
        // Slight bias toward target color so screen stays fun & responsive
        colorIdx = Math.random() < 0.45 ? targetIdx : Math.floor(Math.random() * n);
      } else if (kind === 'target') {
        kind = 'firefly';
        colorIdx = targetIdx;
      }

      const speedBase = (kind === 'wasp' ? 92 : kind === 'queen' ? 120 : 54) + wave * 6;
      const ang = Math.atan2(H * 0.52 - y, W * 0.5 - x) + (Math.random() - 0.5) * 1.1;

      bugs.push({
        id: nextBugId++,
        kind, // 'firefly' | 'wasp' | 'queen'
        colorIdx,
        x,
        y,
        vx: Math.cos(ang) * speedBase,
        vy: Math.sin(ang) * speedBase,
        baseSpeed: speedBase,
        r: kind === 'wasp' ? 18 : kind === 'queen' ? 17 : 15,
        wingPh: Math.random() * Math.PI * 2,
        turnPh: Math.random() * Math.PI * 2,
        turnFreq: kind === 'wasp' ? 3.8 + Math.random() * 2.2 : 1.1 + Math.random() * 1.2,
        glowPh: Math.random() * Math.PI * 2,
        life: kind === 'queen' ? 7.5 : 13 + Math.random() * 7,
        maxLife: 20,
        trail: [],
      });
    }

    function addParticles(x, y, color, count = 14, speed = 120) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = (0.25 + Math.random() * 0.85) * speed;
        particles.push({
          x,
          y,
          vx: Math.cos(a) * s,
          vy: Math.sin(a) * s,
          r: 2 + Math.random() * 3.5,
          color,
          life: 0.45 + Math.random() * 0.45,
          maxLife: 0.9,
        });
      }
    }

    function addFloater(x, y, text, color, size = 16) {
      floaters.push({ x, y, text, color, size, life: 1.0, maxLife: 1.0 });
    }

    function updateHud() {
      const c = COLORS[targetIdx];
      const hearts = '♥'.repeat(Math.max(0, lives)) + '♡'.repeat(Math.max(0, 3 - lives));
      ctx.setHudInfo(`目标:${c.name} (${jarCount}/${jarGoal}) · 剩余 ${Math.ceil(timeLeft)}s · 连击 ${combo} · 提灯 ${hearts} · 波次 ${wave}`);
    }

    function resetGame() {
      state = 'playing';
      score = 0;
      timeLeft = 60;
      lives = 3;
      wave = 1;
      combo = 0;
      maxCombo = 0;
      caughtTotal = 0;
      targetIdx = 0;
      prevTargetIdx = -1;
      graceTimer = 0;
      jarCount = 0;
      jarGoal = 5;
      colorShiftTimer = 14;
      slowMoTimer = 0;
      feverTimer = 0;
      stingFlash = 0;
      jarPulse = 0;
      bugs = [];
      particles = [];
      flyingOrbs = [];
      ripples = [];
      floaters = [];
      queenTimer = 12;
      for (let i = 0; i < 8; i++) spawnBug(i < 4 ? 'target' : null);
      ctx.reportState('playing');
      ctx.reportScore(0);
      updateHud();
    }

    function handleCatchClick(px, py) {
      if (state === 'gameover') {
        if (
          px >= restartBtn.x && px <= restartBtn.x + restartBtn.w &&
          py >= restartBtn.y && py <= restartBtn.y + restartBtn.h
        ) {
          resetGame();
        }
        return;
      }

      pointer.swing = 1;
      ripples.push({ x: px, y: py, r: 10, maxR: 54, color: COLORS[targetIdx].hex, life: 0.38 });

      // Find closest bug within generous net catch radius (prioritize queen/target over overlapping hazards only if closer)
      const catchRadius = 38;
      let hit = null;
      let bestD = Infinity;
      for (const b of bugs) {
        const d = dist(px, py, b.x, b.y);
        const rad = b.kind === 'wasp' ? 28 : catchRadius;
        if (d <= rad && d < bestD) {
          bestD = d;
          hit = b;
        }
      }

      if (!hit) {
        ctx.audio.playNoise(0.05, 0.14, 900, 3200);
        return;
      }

      bugs = bugs.filter((b) => b.id !== hit.id);

      if (hit.kind === 'wasp') {
        // Stung by red wasp!
        lives--;
        combo = 0;
        feverTimer = 0;
        stingFlash = 1;
        ctx.audio.playTone(190, 0.22, 'sawtooth', 0.26, 95);
        ctx.audio.playNoise(0.16, 0.3, 400, 2400);
        addParticles(hit.x, hit.y, '#ef4444', 22, 170);
        addFloater(hit.x, hit.y - 12, '蛰伤! -1提灯', '#f87171', 18);
        if (lives <= 0) {
          endGame();
        } else {
          updateHud();
        }
        return;
      }

      if (hit.kind === 'queen') {
        combo++;
        if (combo > maxCombo) maxCombo = combo;
        caughtTotal++;
        const pts = 200 + combo * 15;
        score += pts;
        timeLeft = Math.min(75, timeLeft + 4.5);
        slowMoTimer = 4.2;
        ctx.audio.sfx('win', 'guzheng');
        addParticles(hit.x, hit.y, '#fef08a', 26, 170);
        addFloater(hit.x, hit.y - 14, `★ 稀世金萤 +${pts} (+4.5s)`, '#fef08a', 17);
        flyingOrbs.push({ sx: hit.x, sy: hit.y, t: 0, color: '#fef08a' });
        ctx.reportScore(score);
        updateHud();
        return;
      }

      // Regular firefly: check if matches target (or within grace window of previous target)
      const isMatch = hit.colorIdx === targetIdx || (graceTimer > 0 && hit.colorIdx === prevTargetIdx);
      if (isMatch) {
        combo++;
        if (combo > maxCombo) maxCombo = combo;
        caughtTotal++;
        if (combo >= 8) feverTimer = Math.max(feverTimer, 4.5);
        const mult = (1 + Math.min(2.5, combo * 0.15)) * (feverTimer > 0 ? 1.5 : 1);
        const pts = Math.round(50 * mult);
        score += pts;
        jarCount++;
        jarPulse = 0.7;

        const note = PENTATONIC[(combo - 1) % PENTATONIC.length];
        ctx.audio.playTone(note, 0.22, 'triangle', 0.24);
        ctx.audio.playTone(note * 1.5, 0.16, 'sine', 0.12);

        const col = COLORS[hit.colorIdx].hex;
        addParticles(hit.x, hit.y, col, 16, 140);
        addFloater(hit.x, hit.y - 10, `+${pts}${combo >= 5 ? ` ×${combo}` : ''}`, col, 16);
        flyingOrbs.push({ sx: hit.x, sy: hit.y, t: 0, color: col });

        if (jarCount >= jarGoal) {
          wave++;
          const bonus = 150 + wave * 25;
          score += bonus;
          timeLeft = Math.min(75, timeLeft + 6);
          addFloater(W * 0.5, 84, `满瓶奖励 +${bonus} · +6秒!`, '#bef264', 18);
          addParticles(W * 0.5, 48, COLORS[targetIdx].hex, 24, 160);
          pickNewTargetColor();
        }
        ctx.reportScore(score);
        updateHud();
      } else {
        // Wrong color firefly
        combo = 0;
        feverTimer = 0;
        timeLeft = Math.max(0, timeLeft - 2);
        ctx.audio.playTone(250, 0.14, 'triangle', 0.2, 180);
        addParticles(hit.x, hit.y, COLORS[hit.colorIdx].hex, 10, 90);
        addFloater(hit.x, hit.y - 10, '误捕异色 -2s', '#cbd5e1', 15);
        updateHud();
      }
    }

    function endGame() {
      state = 'gameover';
      ctx.audio.sfx('lose', 'ink');
      ctx.reportScore(score);
      ctx.reportState('gameover');
      updateHud();
    }

    function onPointerMove(e) {
      const rect = canvas.getBoundingClientRect();
      pointer.x = e.clientX - rect.left;
      pointer.y = e.clientY - rect.top;
      pointer.inside = true;
    }
    function onPointerLeave() {
      pointer.inside = false;
    }
    function onPointerDown(e) {
      const rect = canvas.getBoundingClientRect();
      pointer.x = e.clientX - rect.left;
      pointer.y = e.clientY - rect.top;
      pointer.inside = true;
      handleCatchClick(pointer.x, pointer.y);
    }

    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerleave', onPointerLeave);
    canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => {
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerleave', onPointerLeave);
      canvas.removeEventListener('pointerdown', onPointerDown);
    });

    ctx.onKey((e) => {
      if (e.key === ' ' || e.key === 'Enter' || e.key.startsWith('Arrow')) e.preventDefault();
      if (state === 'gameover' && (e.key === 'Enter' || e.key === ' ')) {
        resetGame();
      }
    });

    ctx.onResize(() => {
      const s = view.resize();
      W = s.w;
      H = s.h;
    });

    function drawForestBackdrop(t) {
      // Twilight indigo-teal watercolor gradient
      const sky = g.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, '#07111d');
      sky.addColorStop(0.42, '#0c1c2c');
      sky.addColorStop(0.8, '#132c3d');
      sky.addColorStop(1, '#091822');
      g.fillStyle = sky;
      g.fillRect(0, 0, W, H);

      // Soft watercolor atmospheric washes
      const wash1 = g.createRadialGradient(W * 0.24, H * 0.28, 10, W * 0.24, H * 0.28, W * 0.45);
      wash1.addColorStop(0, 'rgba(190, 242, 100, 0.06)');
      wash1.addColorStop(1, 'rgba(12, 28, 44, 0)');
      g.fillStyle = wash1;
      g.fillRect(0, 0, W, H);

      const wash2 = g.createRadialGradient(W * 0.78, H * 0.35, 10, W * 0.78, H * 0.35, W * 0.42);
      wash2.addColorStop(0, 'rgba(244, 114, 182, 0.07)');
      wash2.addColorStop(1, 'rgba(12, 28, 44, 0)');
      g.fillStyle = wash2;
      g.fillRect(0, 0, W, H);

      // Twinkling stars
      for (const s of stars) {
        const a = 0.28 + 0.55 * Math.abs(Math.sin(t * 1.4 + s.ph));
        g.fillStyle = `rgba(240, 249, 255, ${a})`;
        g.beginPath();
        g.arc(s.rx * W, s.ry * H, s.r, 0, Math.PI * 2);
        g.fill();
      }

      // Crescent moon
      const mx = W * 0.84;
      const my = H * 0.16;
      const mGlow = g.createRadialGradient(mx, my, 8, mx, my, 76);
      mGlow.addColorStop(0, 'rgba(254, 249, 195, 0.28)');
      mGlow.addColorStop(1, 'rgba(254, 249, 195, 0)');
      g.fillStyle = mGlow;
      g.beginPath();
      g.arc(mx, my, 76, 0, Math.PI * 2);
      g.fill();

      g.save();
      g.fillStyle = '#fef9c3';
      g.beginPath();
      g.arc(mx, my, 20, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#0a1726';
      g.beginPath();
      g.arc(mx + 8, my - 4, 18, 0, Math.PI * 2);
      g.fill();
      g.restore();

      // Distant soft bokeh forest glow
      for (const b of bokeh) {
        const bx = b.rx * W + Math.sin(t * b.spd + b.ph) * 20;
        const by = b.ry * H + Math.cos(t * b.spd * 0.8 + b.ph) * 12;
        const bg = g.createRadialGradient(bx, by, 2, bx, by, b.r);
        bg.addColorStop(0, feverTimer > 0 ? 'rgba(244, 114, 182, 0.08)' : 'rgba(190, 242, 100, 0.055)');
        bg.addColorStop(1, 'rgba(12, 28, 44, 0)');
        g.fillStyle = bg;
        g.beginPath();
        g.arc(bx, by, b.r, 0, Math.PI * 2);
        g.fill();
      }

      // Far misty pine silhouettes
      g.fillStyle = '#091724';
      for (const tr of farTrees) {
        const tx = tr.rx * W;
        const th = tr.h * H;
        const tw = tr.w * W;
        const sway = Math.sin(t * 0.7 + tx * 0.01) * 3;
        g.beginPath();
        g.moveTo(tx - tw, H);
        g.lineTo(tx + sway, H - th);
        g.lineTo(tx + tw, H);
        g.closePath();
        g.fill();
      }
    }

    function drawForegroundReeds(t) {
      g.save();
      g.strokeStyle = '#06101a';
      g.fillStyle = '#06101a';
      g.lineWidth = 2.4;
      for (const rd of nearReeds) {
        const bx = rd.rx * W;
        const sway = Math.sin(t * 1.6 + rd.ph) * 8;
        const tipX = bx + rd.lean + sway;
        const tipY = H - rd.h;
        g.beginPath();
        g.moveTo(bx, H + 4);
        g.quadraticCurveTo(bx + rd.lean * 0.35, H - rd.h * 0.55, tipX, tipY);
        g.stroke();
        if (rd.hasLeaf) {
          g.beginPath();
          g.ellipse(tipX, tipY + 6, 3.2, 8, (rd.lean + sway) * 0.02, 0, Math.PI * 2);
          g.fill();
        }
      }
      g.restore();
    }

    function drawBug(b, t) {
      const ang = Math.atan2(b.vy, b.vx);
      const wingFlap = Math.sin(t * (b.kind === 'wasp' ? 42 : 24) + b.wingPh);

      // Trail motes
      if (b.trail.length > 1) {
        for (let i = 0; i < b.trail.length; i++) {
          const tp = b.trail[i];
          const frac = (i + 1) / b.trail.length;
          const col = b.kind === 'wasp' ? '239, 68, 68' : b.kind === 'queen' ? '254, 240, 138' : null;
          g.fillStyle = col
            ? `rgba(${col}, ${frac * 0.25})`
            : COLORS[b.colorIdx].glow.replace('0.55', (frac * 0.24).toFixed(2));
          g.beginPath();
          g.arc(tp.x, tp.y, frac * (b.kind === 'queen' ? 5 : 3.5), 0, Math.PI * 2);
          g.fill();
        }
      }

      g.save();
      g.translate(b.x, b.y);

      if (b.kind === 'wasp') {
        // Menacing crimson glow aura
        const pulse = 0.75 + 0.25 * Math.sin(t * 12 + b.glowPh);
        const halo = g.createRadialGradient(0, 0, 2, 0, 0, 34 * pulse);
        halo.addColorStop(0, 'rgba(239, 68, 68, 0.7)');
        halo.addColorStop(0.5, 'rgba(239, 68, 68, 0.22)');
        halo.addColorStop(1, 'rgba(239, 68, 68, 0)');
        g.fillStyle = halo;
        g.beginPath();
        g.arc(0, 0, 34 * pulse, 0, Math.PI * 2);
        g.fill();

        g.rotate(ang);
        // Sharp swept buzzing wings
        g.fillStyle = 'rgba(254, 202, 202, 0.55)';
        g.beginPath();
        g.ellipse(-1, -7 - wingFlap * 4, 8, 3.2, -0.5, 0, Math.PI * 2);
        g.ellipse(-1, 7 + wingFlap * 4, 8, 3.2, 0.5, 0, Math.PI * 2);
        g.fill();

        // Wasp body + dark stripes + stinger
        g.fillStyle = '#ef4444';
        g.beginPath();
        g.ellipse(0, 0, 10, 5.2, 0, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = '#1f0707';
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(-4, -4.5); g.lineTo(-4, 4.5);
        g.moveTo(1, -5); g.lineTo(1, 5);
        g.stroke();
        // Stinger tip
        g.fillStyle = '#fecaca';
        g.beginPath();
        g.moveTo(-10, -2); g.lineTo(-15, 0); g.lineTo(-10, 2); g.closePath();
        g.fill();
      } else {
        const isQueen = b.kind === 'queen';
        const c = isQueen
          ? { hex: '#fef08a', glow: 'rgba(254, 240, 138, 0.72)', core: '#ffffff' }
          : COLORS[b.colorIdx];
        const isTarget = !isQueen && b.colorIdx === targetIdx;
        const pulse = 0.8 + 0.22 * Math.sin(t * (isQueen ? 9 : 5) + b.glowPh);
        const glowR = (isQueen ? 44 : isTarget ? 38 : 28) * pulse;

        const halo = g.createRadialGradient(0, 0, 2, 0, 0, glowR);
        halo.addColorStop(0, c.core);
        halo.addColorStop(0.28, c.glow);
        halo.addColorStop(1, 'rgba(12, 28, 44, 0)');
        g.fillStyle = halo;
        g.beginPath();
        g.arc(0, 0, glowR, 0, Math.PI * 2);
        g.fill();

        // Subtle delicate target ring for target-color fireflies
        if (isTarget || isQueen) {
          g.strokeStyle = isQueen ? 'rgba(254, 240, 138, 0.55)' : c.glow;
          g.lineWidth = 1.2;
          g.beginPath();
          g.arc(0, 0, 16 + pulse * 3, 0, Math.PI * 2);
          g.stroke();
        }

        g.rotate(ang);
        // Translucent watercolor wings
        g.fillStyle = 'rgba(255, 255, 255, 0.42)';
        g.beginPath();
        g.ellipse(1, -6 - wingFlap * 3, 7, 3.6, -0.4, 0, Math.PI * 2);
        g.ellipse(1, 6 + wingFlap * 3, 7, 3.6, 0.4, 0, Math.PI * 2);
        g.fill();

        // Glowing lantern abdomen
        g.fillStyle = c.hex;
        g.beginPath();
        g.ellipse(-3, 0, isQueen ? 7.5 : 6, isQueen ? 4.8 : 4, 0, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = c.core;
        g.beginPath();
        g.arc(-4, 0, 2.8, 0, Math.PI * 2);
        g.fill();
        // Head
        g.fillStyle = '#0f172a';
        g.beginPath();
        g.arc(4.5, 0, 2.5, 0, Math.PI * 2);
        g.fill();
      }
      g.restore();
    }

    function drawTopJarHud() {
      const cx = W * 0.5;
      const cy = 46;
      const col = COLORS[targetIdx];

      // Watercolor HUD banner pill
      g.save();
      const panelW = Math.min(430, W - 24);
      const px = cx - panelW / 2;
      g.fillStyle = 'rgba(9, 22, 35, 0.72)';
      g.beginPath();
      g.roundRect(px, 12, panelW, 66, 16);
      g.fill();
      g.strokeStyle = 'rgba(190, 242, 100, 0.24)';
      g.lineWidth = 1.2;
      g.stroke();

      // Mason Jar icon in center
      const jScale = 1 + jarPulse * 0.16;
      g.save();
      g.translate(cx, cy + 2);
      g.scale(jScale, jScale);
      const jGlow = g.createRadialGradient(0, 0, 3, 0, 0, 28);
      jGlow.addColorStop(0, col.glow);
      jGlow.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = jGlow;
      g.beginPath();
      g.arc(0, 0, 28, 0, Math.PI * 2);
      g.fill();

      // Jar body
      g.fillStyle = 'rgba(255,255,255,0.12)';
      g.strokeStyle = col.hex;
      g.lineWidth = 1.8;
      g.beginPath();
      g.roundRect(-13, -15, 26, 30, 7);
      g.fill();
      g.stroke();
      // Cork lid
      g.fillStyle = '#b48a5a';
      g.fillRect(-9, -20, 18, 5);
      // Glowing fill level inside jar
      const fillRatio = clamp(jarCount / jarGoal, 0, 1);
      if (fillRatio > 0) {
        const fh = 24 * fillRatio;
        g.fillStyle = col.hex;
        g.globalAlpha = 0.72;
        g.beginPath();
        g.roundRect(-10, 12 - fh, 20, fh, 4);
        g.fill();
        g.globalAlpha = 1;
      }
      // Target color name below
      g.fillStyle = col.core;
      g.font = 'bold 11px sans-serif';
      g.textAlign = 'center';
      g.fillText(`${col.name} ${jarCount}/${jarGoal}`, 0, 26);
      g.restore();

      // Left side: Time & Score
      g.fillStyle = timeLeft <= 10 ? '#f87171' : '#e2e8f0';
      g.font = 'bold 15px sans-serif';
      g.textAlign = 'left';
      g.fillText(`⏱ ${Math.ceil(timeLeft)}s`, px + 16, 36);
      g.fillStyle = '#bef264';
      g.font = 'bold 13px sans-serif';
      g.fillText(`得分 ${score}`, px + 16, 59);

      // Right side: Lantern lives & Combo
      g.textAlign = 'right';
      const lanterns = '🏮'.repeat(Math.max(0, lives)) + '○'.repeat(Math.max(0, 3 - lives));
      g.fillStyle = '#fde68a';
      g.font = '14px sans-serif';
      g.fillText(lanterns, px + panelW - 16, 36);
      g.fillStyle = feverTimer > 0 ? '#f472b6' : '#94a3b8';
      g.font = 'bold 13px sans-serif';
      g.fillText(feverTimer > 0 ? `萤潮狂热 ×${combo}` : `连击 ×${combo}`, px + panelW - 16, 59);

      // Thin color-shift progress bar along bottom edge of HUD
      const shiftRatio = clamp(colorShiftTimer / Math.max(9.5, 14.5 - wave * 0.5), 0, 1);
      g.fillStyle = 'rgba(255,255,255,0.1)';
      g.fillRect(px + 20, 74, panelW - 40, 2.5);
      g.fillStyle = col.hex;
      g.fillRect(px + 20, 74, (panelW - 40) * shiftRatio, 2.5);

      g.restore();
    }

    function drawNetCursor() {
      if (!pointer.inside || state !== 'playing') return;
      g.save();
      g.translate(pointer.x, pointer.y);
      const sw = pointer.swing * 0.45;
      g.rotate(-0.4 + sw);

      // Bamboo handle
      g.strokeStyle = '#d6b482';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(14, 14);
      g.lineTo(36, 36);
      g.stroke();

      // Delicate woven hoop
      const col = COLORS[targetIdx].hex;
      g.strokeStyle = col;
      g.lineWidth = 2;
      g.fillStyle = 'rgba(255, 255, 255, 0.08)';
      g.beginPath();
      g.arc(0, 0, 22 - pointer.swing * 4, 0, Math.PI * 2);
      g.fill();
      g.stroke();

      // Mesh crosshairs
      g.strokeStyle = 'rgba(255,255,255,0.22)';
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(-14, 0); g.lineTo(14, 0);
      g.moveTo(0, -14); g.lineTo(0, 14);
      g.stroke();
      g.restore();
    }

    function drawGameOverOverlay() {
      g.save();
      g.fillStyle = 'rgba(6, 15, 25, 0.72)';
      g.fillRect(0, 0, W, H);

      const cw = Math.min(360, W - 36);
      const ch = 250;
      const cx = (W - cw) / 2;
      const cy = (H - ch) / 2;

      g.fillStyle = '#0f2336';
      g.beginPath();
      g.roundRect(cx, cy, cw, ch, 20);
      g.fill();
      g.strokeStyle = '#bef264';
      g.lineWidth = 2;
      g.stroke();

      g.fillStyle = '#bef264';
      g.font = 'bold 24px sans-serif';
      g.textAlign = 'center';
      g.fillText(lives <= 0 ? '提灯熄灭 · 仲夏夜终' : '黎明微露 · 捕萤收官', W / 2, cy + 48);

      const best = Math.max(score, ctx.getBestScore() || 0);
      g.fillStyle = '#e2e8f0';
      g.font = 'bold 15px sans-serif';
      g.fillText(`最终得分：${score}   最佳纪录：${best}`, W / 2, cy + 94);
      g.fillText(`捕获流萤：${caughtTotal} 只   最高连击：×${maxCombo}`, W / 2, cy + 126);
      g.fillStyle = '#f472b6';
      g.fillText(`抵达波次：第 ${wave} 夜`, W / 2, cy + 156);

      const bw = 176;
      const bh = 42;
      const bx = W / 2 - bw / 2;
      const by = cy + ch - 62;
      restartBtn = { x: bx, y: by, w: bw, h: bh };
      g.fillStyle = '#bef264';
      g.beginPath();
      g.roundRect(bx, by, bw, bh, 12);
      g.fill();
      g.fillStyle = '#0c1c2c';
      g.font = 'bold 15px sans-serif';
      g.fillText('再入夏夜林', W / 2, by + 26);
      g.restore();
    }

    ctx.raf((dt, t) => {
      elapsed += dt;
      if (state === 'playing') {
        const speedMul = slowMoTimer > 0 ? 0.52 : 1;
        slowMoTimer = Math.max(0, slowMoTimer - dt);
        feverTimer = Math.max(0, feverTimer - dt);
        graceTimer = Math.max(0, graceTimer - dt);
        timeLeft -= dt;
        colorShiftTimer -= dt;
        queenTimer -= dt;

        if (timeLeft <= 0) {
          timeLeft = 0;
          endGame();
        } else {
          if (colorShiftTimer <= 0) {
            pickNewTargetColor();
          }
          if (queenTimer <= 0) {
            spawnBug('queen');
            queenTimer = 15 + Math.random() * 8;
          }

          // Maintain lush firefly population
          const desiredCount = Math.min(20, 10 + wave * 2);
          spawnAccum += dt;
          if (bugs.length < desiredCount && spawnAccum >= 0.32) {
            spawnAccum = 0;
            spawnBug();
          }

          // Update bug organic flight
          for (let i = bugs.length - 1; i >= 0; i--) {
            const b = bugs[i];
            b.life -= dt;
            b.turnPh += dt * b.turnFreq;

            const turnRate = b.kind === 'wasp' ? 2.6 : 1.35;
            const curAng = Math.atan2(b.vy, b.vx) + Math.sin(b.turnPh) * turnRate * dt;
            const spd = b.baseSpeed * speedMul * (feverTimer > 0 && b.kind === 'firefly' ? 0.85 : 1);
            b.vx = Math.cos(curAng) * spd;
            b.vy = Math.sin(curAng) * spd;

            // Gentle steering back into forest bounds
            if (b.x < 42) b.vx += 130 * dt;
            if (b.x > W - 42) b.vx -= 130 * dt;
            if (b.y < 105) b.vy += 140 * dt;
            if (b.y > H - 56) b.vy -= 140 * dt;

            b.x += b.vx * dt;
            b.y += b.vy * dt;

            b.trail.push({ x: b.x, y: b.y });
            if (b.trail.length > (b.kind === 'queen' ? 12 : 7)) b.trail.shift();

            if (b.life <= 0) bugs.splice(i, 1);
          }
          updateHud();
        }
      }

      // Decay UI / VFX
      pointer.swing = Math.max(0, pointer.swing - dt * 6);
      stingFlash = Math.max(0, stingFlash - dt * 2.8);
      jarPulse = Math.max(0, jarPulse - dt * 3.5);

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.96;
        p.vy *= 0.96;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i];
        rp.r += (rp.maxR - rp.r) * dt * 10;
        rp.life -= dt;
        if (rp.life <= 0) ripples.splice(i, 1);
      }
      for (let i = flyingOrbs.length - 1; i >= 0; i--) {
        flyingOrbs[i].t += dt * 2.6;
        if (flyingOrbs[i].t >= 1) flyingOrbs.splice(i, 1);
      }
      for (let i = floaters.length - 1; i >= 0; i--) {
        floaters[i].y -= 28 * dt;
        floaters[i].life -= dt;
        if (floaters[i].life <= 0) floaters.splice(i, 1);
      }

      // Render scene
      drawForestBackdrop(elapsed);

      // Slow-mo cool breeze tint
      if (slowMoTimer > 0) {
        g.fillStyle = 'rgba(56, 189, 248, 0.08)';
        g.fillRect(0, 0, W, H);
      }

      for (const rp of ripples) {
        g.save();
        g.strokeStyle = rp.color;
        g.globalAlpha = clamp(rp.life * 2.2, 0, 0.75);
        g.lineWidth = 2;
        g.beginPath();
        g.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
        g.stroke();
        g.restore();
      }

      for (const b of bugs) drawBug(b, elapsed);

      // Caught glowing orbs spiraling into the mason jar
      for (const orb of flyingOrbs) {
        const u = orb.t;
        const inv = 1 - u;
        const cpx = (orb.sx + W * 0.5) * 0.5 + (orb.sx < W * 0.5 ? -60 : 60);
        const cpy = Math.min(orb.sy, 120) - 40;
        const ox = inv * inv * orb.sx + 2 * inv * u * cpx + u * u * (W * 0.5);
        const oy = inv * inv * orb.sy + 2 * inv * u * cpy + u * u * 46;
        g.fillStyle = orb.color;
        g.beginPath();
        g.arc(ox, oy, 6 * (1 - u * 0.4), 0, Math.PI * 2);
        g.fill();
      }

      for (const p of particles) {
        g.save();
        g.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        g.fillStyle = p.color;
        g.beginPath();
        g.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }

      drawForegroundReeds(elapsed);
      drawTopJarHud();

      if (stingFlash > 0) {
        g.fillStyle = `rgba(239, 68, 68, ${stingFlash * 0.34})`;
        g.fillRect(0, 0, W, H);
      }

      for (const f of floaters) {
        g.save();
        g.globalAlpha = clamp(f.life / f.maxLife, 0, 1);
        g.fillStyle = f.color;
        g.font = `bold ${f.size}px sans-serif`;
        g.textAlign = 'center';
        g.fillText(f.text, f.x, f.y);
        g.restore();
      }

      drawNetCursor();
      if (state === 'gameover') drawGameOverOverlay();
    });

    resetGame();

    return {
      destroy() {},
      restart: resetGame,
    };
  },
};
