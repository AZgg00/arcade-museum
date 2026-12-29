// g043 - 禅意一闪拔刀 (Samurai Quick-Draw)
// Style: 黑泽明黑白武士片 (东方美学) | Palette: ['#111111', '#e5e5e5', '#dc2626']

export default {
  id: 'g043',
  mount(container, ctx) {
    const { clamp, lerp, createHiDPICanvas } = ctx.utils;
    container.style.position = 'relative';
    container.style.overflow = 'hidden';
    container.style.userSelect = 'none';
    container.style.background = '#111111';

    const surface = createHiDPICanvas(container);
    const { canvas, ctx: g } = surface;
    let W = surface.w;
    let H = surface.h;

    // 7 Sword Masters with escalating reaction windows (ms) and fake-out styles
    const MASTERS = [
      { rank: '一之太刀', title: '浪人「枯叶」', windowMs: 470, fakes: 0, hat: 'ronin', quote: '「风起之时，莫忘呼吸。」' },
      { rank: '二之太刀', title: '笠客「听雨」', windowMs: 385, fakes: 1, hat: 'kasa', quote: '「落叶非刃，妄动者亡。」' },
      { rank: '三之太刀', title: '盲侠「闻风」', windowMs: 325, fakes: 1, hat: 'blind', quote: '「无目视形，唯听杀意。」' },
      { rank: '四之太刀', title: '鬼面「夜叉」', windowMs: 280, fakes: 2, hat: 'oni', quote: '「刀柄微颤，汝心可乱？」' },
      { rank: '五之太刀', title: '绯影「孤雁」', windowMs: 245, fakes: 2, hat: 'scarf', quote: '「刹那迟疑，即是生死。」' },
      { rank: '六之太刀', title: '剑圣「无明」', windowMs: 215, fakes: 2, hat: 'kensei', quote: '「无念无想，一闪破空。」' },
      { rank: '七之太刀', title: '天魔「修罗」', windowMs: 190, fakes: 3, hat: 'shura', quote: '「血月之下，唯快不破！」' },
    ];

    const FAKE_TYPES = ['leaf', 'twitch', 'decoy', 'crow'];
    const DECOY_WORDS = ['风', '静', '影', '叶'];

    // State machine
    // 'title' | 'intro' | 'standoff' | 'signal' | 'clash' | 'foul' | 'hit' | 'victory' | 'gameover'
    let phase = 'title';
    let stage = 0; // 0..6
    let lives = 3;
    let score = 0;
    let cleanStreak = 0;
    let records = []; // reaction ms per defeated master

    let phaseTimer = 0;
    let signalStartPerf = 0;
    let waitTotal = 0;
    let waitElapsed = 0;
    let scheduledFakes = []; // [{ at, type, triggered }]
    let activeFake = null; // { type, timer, word, x, y }
    let heartbeatTimer = 0;

    let lastReactionMs = 0;
    let outcomeLabel = '';
    let outcomeSub = '';
    let invertFlash = 0;
    let slashAnim = 0;
    let playerSwapped = false;
    let enemyFall = 0;
    let enemyTwitch = 0;
    let windGust = 0;
    let shake = 0;

    // Atmosphere objects
    const leaves = Array.from({ length: 24 }, () => ({
      x: Math.random() * 900,
      y: Math.random() * 600,
      vx: -30 - Math.random() * 55,
      vy: 14 + Math.random() * 24,
      rot: Math.random() * Math.PI * 2,
      vr: (Math.random() - 0.5) * 3.2,
      size: 4 + Math.random() * 5,
      crimson: false,
    }));
    const splatters = []; // crimson ink drops on decisive slash
    const bamboos = Array.from({ length: 14 }, (_, i) => ({
      xRatio: (i + 0.35 + (Math.sin(i * 17.3) * 0.25)) / 14,
      width: 6 + (i % 4) * 3.5,
      alpha: 0.1 + (i % 3) * 0.06,
      lean: Math.sin(i * 2.7) * 0.04,
    }));

    function updateHud() {
      const m = MASTERS[Math.min(stage, MASTERS.length - 1)];
      const hearts = '●'.repeat(lives) + '○'.repeat(Math.max(0, 3 - lives));
      const bestMs = records.length ? `最快${Math.min(...records)}ms` : '屏息待斩';
      ctx.setHudInfo(`第${stage + 1}/7战 ${m.title} · 心眼${hearts} · ${bestMs}`);
    }

    function resetGame() {
      stage = 0;
      lives = 3;
      score = 0;
      cleanStreak = 0;
      records = [];
      splatters.length = 0;
      ctx.reportState('playing');
      ctx.reportScore(0);
      beginBout();
    }

    function beginBout() {
      const m = MASTERS[stage];
      phase = 'intro';
      phaseTimer = 1.35;
      playerSwapped = false;
      enemyFall = 0;
      enemyTwitch = 0;
      activeFake = null;
      splatters.length = 0;
      invertFlash = 0;
      slashAnim = 0;
      windGust = 0.2;

      // Schedule standoff duration & fake-outs
      const baseWait = 1.8 + m.fakes * 0.7 + Math.random() * 1.4;
      waitTotal = baseWait;
      waitElapsed = 0;
      scheduledFakes = [];
      for (let i = 0; i < m.fakes; i++) {
        const slotStart = 0.65 + (i * (waitTotal - 1.2)) / Math.max(1, m.fakes);
        const at = clamp(slotStart + Math.random() * 0.45, 0.6, waitTotal - 0.58);
        const type = FAKE_TYPES[(stage + i + Math.floor(Math.random() * 2)) % FAKE_TYPES.length];
        scheduledFakes.push({ at, type, triggered: false });
      }
      scheduledFakes.sort((a, b) => a.at - b.at);

      // Cinematic wooden clapper (hyoshigi)
      ctx.audio.playTone(980, 0.055, 'triangle', 0.26, 760);
      ctx.setTimeout(() => {
        if (phase === 'intro') ctx.audio.playTone(1040, 0.06, 'triangle', 0.24, 820);
      }, 160);
      updateHud();
    }

    function triggerFake(f) {
      f.triggered = true;
      activeFake = {
        type: f.type,
        timer: 0.62,
        word: DECOY_WORDS[Math.floor(Math.random() * DECOY_WORDS.length)],
        x: W * 0.72,
        y: H * 0.3,
      };
      if (f.type === 'leaf') {
        windGust = 1.6;
        ctx.audio.playNoise(0.22, 0.16, 1200, 4200);
        // Swoop several leaves rapidly
        for (let i = 0; i < 6; i++) {
          leaves[i].x = W * 0.75 + Math.random() * 140;
          leaves[i].y = H * (0.28 + Math.random() * 0.34);
          leaves[i].vx = -420 - Math.random() * 180;
          leaves[i].vy = 45 + Math.random() * 60;
        }
      } else if (f.type === 'twitch') {
        enemyTwitch = 1;
        ctx.audio.playTone(320, 0.06, 'triangle', 0.22, 220);
      } else if (f.type === 'decoy') {
        ctx.audio.playTone(510, 0.08, 'sine', 0.18, 430);
      } else if (f.type === 'crow') {
        ctx.audio.playTone(620, 0.14, 'sawtooth', 0.12, 410);
      }
    }

    function spawnBloodInk(cx, cy) {
      for (let i = 0; i < 34; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 80 + Math.random() * 260;
        splatters.push({
          x: cx,
          y: cy,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - 45,
          r: 2 + Math.random() * 5.5,
          life: 1.2 + Math.random() * 0.8,
          maxLife: 2.0,
        });
      }
    }

    function handleDrawInput() {
      if (phase === 'title') {
        resetGame();
        return;
      }
      if (phase === 'victory' || phase === 'gameover') {
        resetGame();
        return;
      }
      if (phase === 'intro') return; // Wait for standoff to start

      if (phase === 'standoff') {
        // Foul! Drew too early
        phase = 'foul';
        phaseTimer = 1.45;
        lives--;
        cleanStreak = 0;
        shake = 0.35;
        outcomeLabel = '心浮气躁 · 抢招犯规';
        outcomeSub = lives > 0 ? '宁神屏息，静待红「斩」现世' : '心神已乱，败于自身';
        ctx.audio.sfx('error', 'ink');
        updateHud();
        return;
      }

      if (phase === 'signal') {
        const ms = Math.max(1, Math.round(performance.now() - signalStartPerf));
        const m = MASTERS[stage];
        lastReactionMs = ms;

        if (ms <= m.windowMs) {
          // Player wins the draw!
          phase = 'clash';
          phaseTimer = 1.65;
          invertFlash = 1.0;
          slashAnim = 1.0;
          playerSwapped = true;
          shake = 0.45;
          cleanStreak++;
          records.push(ms);

          const speedBonus = Math.max(0, Math.round((m.windowMs - ms) * 3.5));
          const stageBase = 400 + stage * 150;
          const streakBonus = cleanStreak * 80;
          score += stageBase + speedBonus + streakBonus;
          ctx.reportScore(score);

          const tier = ms < 170 ? '神速一闪!!' : ms < 240 ? '极意居合!' : '一刀两断';
          outcomeLabel = `${ms} ms · ${tier}`;
          outcomeSub = `斩落 ${m.title} (+${stageBase + speedBonus + streakBonus}分)`;

          ctx.audio.sfx('slash');
          ctx.audio.playTone(1320, 0.32, 'sine', 0.24, 980);
          spawnBloodInk(W * 0.65, H * 0.56);
          updateHud();
        } else {
          triggerPlayerHit(ms);
        }
      }
    }

    function triggerPlayerHit(ms) {
      phase = 'hit';
      phaseTimer = 1.55;
      lives--;
      cleanStreak = 0;
      invertFlash = 0.7;
      slashAnim = 1.0;
      shake = 0.5;
      const m = MASTERS[stage];
      outcomeLabel = ms ? `${ms} ms · 慢了一瞬！` : '未及拔刀 · 遭敌先斩！';
      outcomeSub = lives > 0 ? `${m.title} 斩速 ${m.windowMs}ms · 尚余 ${lives} 心眼` : `殒命于 ${m.title} 刀下`;
      ctx.audio.sfx('hit');
      ctx.audio.playTone(150, 0.28, 'sawtooth', 0.22, 65);
      spawnBloodInk(W * 0.34, H * 0.56);
      updateHud();
    }

    // Inputs
    ctx.onKey((e) => {
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault();
      }
      if (e.repeat) return;
      if (e.code === 'Space' || e.code === 'Enter') {
        handleDrawInput();
      }
    });

    function onPointerDown() {
      handleDrawInput();
    }
    canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => canvas.removeEventListener('pointerdown', onPointerDown));

    ctx.onResize(() => {
      const s = surface.resize();
      W = s.w;
      H = s.h;
    });

    // Drawing Helpers
    function drawSamurai(x, y, facing, stance, hatType, t, fallen = 0, twitch = 0) {
      g.save();
      g.translate(x, y);
      g.scale(facing, 1);

      if (fallen > 0) {
        // Dramatic topple after freeze-frame
        const f = clamp((fallen - 0.38) / 0.55, 0, 1);
        g.translate(f * -18, f * 26);
        g.rotate(-f * 1.15);
      }

      const breathe = Math.sin(t * 2.6 + (facing > 0 ? 0 : 2)) * 1.6;
      const crouch = stance === 'ready' ? 8 : stance === 'post' ? 14 : 0;

      // Ground ink shadow
      g.fillStyle = 'rgba(0,0,0,0.42)';
      g.beginPath();
      g.ellipse(0, 6, 36, 7, 0, 0, Math.PI * 2);
      g.fill();

      // Flowing scarf / haori ribbon in wind
      g.fillStyle = hatType === 'shura' ? '#dc2626' : '#18181b';
      g.beginPath();
      const sy = -54 + crouch + breathe;
      g.moveTo(-8, sy);
      const wave1 = Math.sin(t * 7 + windGust * 5) * (7 + windGust * 8);
      const wave2 = Math.cos(t * 6.2) * (10 + windGust * 10);
      g.quadraticCurveTo(-34, sy + wave1, -56 - windGust * 12, sy + 10 + wave2);
      g.lineTo(-50 - windGust * 10, sy + 18 + wave2);
      g.quadraticCurveTo(-28, sy + 12 + wave1, -6, sy + 10);
      g.closePath();
      g.fill();

      // Hakama wide samurai pants & legs
      g.fillStyle = '#0c0c0e';
      g.beginPath();
      g.moveTo(-14, -34 + crouch);
      g.lineTo(14, -34 + crouch);
      g.lineTo(24, 2);
      g.lineTo(6, 2);
      g.lineTo(0, -16 + crouch * 0.5);
      g.lineTo(-6, 2);
      g.lineTo(-24, 2);
      g.closePath();
      g.fill();

      // Torso / kimono
      g.beginPath();
      g.moveTo(-16, -64 + crouch + breathe);
      g.lineTo(15, -62 + crouch + breathe);
      g.lineTo(14, -30 + crouch);
      g.lineTo(-14, -30 + crouch);
      g.closePath();
      g.fill();

      // White sash / obi accent
      g.fillStyle = '#d4d4d8';
      g.fillRect(-14, -36 + crouch, 28, 5);

      // Head
      g.fillStyle = '#0c0c0e';
      g.beginPath();
      g.arc(1, -74 + crouch + breathe, 11, 0, Math.PI * 2);
      g.fill();

      // Distinct Headgear per swordsman
      const hy = -78 + crouch + breathe;
      if (hatType === 'kasa' || hatType === 'ronin') {
        const hatDrop = fallen > 0.38 ? (fallen - 0.38) * 34 : 0;
        g.save();
        g.translate(0, -hatDrop * 0.25);
        g.fillStyle = '#111111';
        g.strokeStyle = '#e5e5e5';
        g.lineWidth = 1.2;
        g.beginPath();
        g.moveTo(-34, hy + 4);
        g.quadraticCurveTo(0, hy - 18, 34, hy + 4);
        g.closePath();
        g.fill();
        g.stroke();
        g.restore();
      } else if (hatType === 'blind') {
        // White blindfold band
        g.fillStyle = '#e5e5e5';
        g.fillRect(-10, hy + 1, 22, 4);
      } else if (hatType === 'oni') {
        // Twin demon horns
        g.fillStyle = '#e5e5e5';
        g.beginPath();
        g.moveTo(2, hy - 5); g.lineTo(12, hy - 22); g.lineTo(9, hy - 4);
        g.moveTo(-4, hy - 5); g.lineTo(-10, hy - 20); g.lineTo(-1, hy - 4);
        g.fill();
      } else if (hatType === 'kensei') {
        // Classic chonmage topknot
        g.fillStyle = '#0c0c0e';
        g.beginPath();
        g.ellipse(-8, hy - 8, 9, 4, -0.4, 0, Math.PI * 2);
        g.fill();
      } else if (hatType === 'shura') {
        // Blazing crimson eye glint + wild hair spikes
        g.fillStyle = '#0c0c0e';
        for (let i = -2; i <= 2; i++) {
          g.beginPath();
          g.moveTo(i * 4, hy - 4);
          g.lineTo(i * 9 - 6, hy - 22 - Math.abs(i) * 2);
          g.lineTo(i * 4 + 5, hy - 4);
          g.fill();
        }
        g.fillStyle = '#dc2626';
        g.beginPath();
        g.arc(6, hy + 3, 2.5, 0, Math.PI * 2);
        g.fill();
      }

      // Katana Scabbard & Blade
      const tx = twitch > 0 ? Math.sin(t * 95) * twitch * 5 : 0;
      g.save();
      g.translate(tx, crouch + breathe);
      if (stance === 'post') {
        // Drawn katana extended dramatically behind/forward
        g.strokeStyle = '#f5f5f5';
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(10, -48);
        g.lineTo(74, -64);
        g.stroke();
        g.strokeStyle = '#dc2626';
        g.lineWidth = 1.2;
        g.beginPath();
        g.moveTo(42, -56);
        g.lineTo(74, -64);
        g.stroke();
      } else {
        // Sheathed at hip, hand on hilt
        g.strokeStyle = '#e5e5e5';
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(-34, -22);
        g.lineTo(22, -40);
        g.stroke();
        // Hilt glint on twitch
        if (twitch > 0.25) {
          g.strokeStyle = '#e5e5e5';
          g.lineWidth = 2;
          g.beginPath();
          g.moveTo(22, -48); g.lineTo(22, -32);
          g.moveTo(14, -40); g.lineTo(30, -40);
          g.stroke();
        }
      }
      g.restore();
      g.restore();
    }

    function drawCinemaScene(t) {
      const barH = clamp(Math.round(H * 0.115), 34, 58);
      const groundY = H - barH - Math.round((H - barH * 2) * 0.16);
      const sx = shake > 0 ? (Math.random() - 0.5) * shake * 18 : 0;
      const sy = shake > 0 ? (Math.random() - 0.5) * shake * 12 : 0;

      g.save();
      g.translate(sx, sy);

      // Monochrome Kurosawa sky wash
      const sky = g.createLinearGradient(0, barH, 0, groundY);
      const isFinal = stage === MASTERS.length - 1;
      sky.addColorStop(0, '#c8c8c8');
      sky.addColorStop(0.6, '#e5e5e5');
      sky.addColorStop(1, '#d4d4d4');
      g.fillStyle = sky;
      g.fillRect(0, barH, W, H - barH * 2);

      // Large Moon behind bamboo (Crimson blood moon for Stage 7!)
      const moonR = clamp(Math.min(W, H) * 0.16, 48, 86);
      g.fillStyle = isFinal ? 'rgba(220, 38, 38, 0.85)' : 'rgba(255, 255, 255, 0.78)';
      g.beginPath();
      g.arc(W * 0.5, groundY - (groundY - barH) * 0.52, moonR, 0, Math.PI * 2);
      g.fill();

      // Misty bamboo grove silhouettes
      for (const b of bamboos) {
        const bx = b.xRatio * W;
        const sway = Math.sin(t * 1.3 + b.xRatio * 10) * (5 + windGust * 9);
        g.strokeStyle = `rgba(17, 17, 17, ${b.alpha})`;
        g.lineWidth = b.width;
        g.beginPath();
        g.moveTo(bx, groundY + 6);
        g.quadraticCurveTo(bx + sway * 0.5, (barH + groundY) * 0.5, bx + sway + b.lean * 80, barH);
        g.stroke();
      }

      // Drifting low mist band
      const mist = g.createLinearGradient(0, groundY - 60, 0, groundY + 12);
      mist.addColorStop(0, 'rgba(229, 229, 229, 0)');
      mist.addColorStop(1, 'rgba(245, 245, 245, 0.65)');
      g.fillStyle = mist;
      g.fillRect(0, groundY - 60, W, 72);

      // Stark black ink earth ground
      g.fillStyle = '#111111';
      g.fillRect(0, groundY, W, H - groundY);
      // Ink grass blades along horizon
      g.strokeStyle = '#111111';
      g.lineWidth = 1.6;
      for (let gx = 10; gx < W; gx += 18) {
        const h = 5 + ((gx * 37) % 11);
        g.beginPath();
        g.moveTo(gx, groundY + 2);
        g.lineTo(gx - 3 - windGust * 4, groundY - h);
        g.stroke();
      }

      // Samurai Fighters
      const m = MASTERS[Math.min(stage, MASTERS.length - 1)];
      const pX = playerSwapped ? W * 0.74 : W * 0.27;
      const eX = playerSwapped ? W * 0.30 : W * 0.73;
      const pFace = playerSwapped ? -1 : 1;
      const eFace = playerSwapped ? 1 : -1;
      const pStance = phase === 'clash' ? 'post' : (phase === 'standoff' || phase === 'signal') ? 'ready' : 'idle';
      const eStance = phase === 'hit' ? 'post' : (phase === 'standoff' || phase === 'signal') ? 'ready' : 'idle';

      drawSamurai(pX, groundY, pFace, pStance, 'ronin', t, phase === 'hit' ? 0.5 : 0, 0);
      drawSamurai(eX, groundY, eFace, eStance, m.hat, t, enemyFall, enemyTwitch);

      // Drifting bamboo/maple leaves
      for (const l of leaves) {
        g.save();
        g.translate(l.x, l.y);
        g.rotate(l.rot);
        g.fillStyle = l.crimson ? '#dc2626' : '#18181b';
        g.beginPath();
        g.ellipse(0, 0, l.size, l.size * 0.36, 0, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }

      // Crow fake-out silhouette
      if (activeFake && activeFake.type === 'crow' && activeFake.timer > 0) {
        const u = 1 - activeFake.timer / 0.62;
        const cx = lerp(W * 0.85, W * 0.12, u);
        const cy = barH + (groundY - barH) * (0.28 + Math.sin(u * Math.PI * 3) * 0.05);
        const flap = Math.sin(t * 28) * 10;
        g.strokeStyle = '#111111';
        g.lineWidth = 3.5;
        g.beginPath();
        g.moveTo(cx - 18, cy + flap);
        g.quadraticCurveTo(cx - 6, cy - 8, cx, cy);
        g.quadraticCurveTo(cx + 6, cy - 8, cx + 18, cy + flap);
        g.stroke();
      }

      // Decoy gray stamp fake-out (NOT crimson!)
      if (activeFake && activeFake.type === 'decoy' && activeFake.timer > 0) {
        const a = clamp(activeFake.timer / 0.62, 0, 1);
        g.save();
        g.globalAlpha = a * 0.65;
        g.fillStyle = '#3f3f46';
        g.font = '900 54px serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(activeFake.word, W * 0.5, (barH + groundY) * 0.46);
        g.restore();
      }

      // Crimson ink splatters
      for (const s of splatters) {
        g.globalAlpha = clamp(s.life / s.maxLife, 0, 1);
        g.fillStyle = '#dc2626';
        g.beginPath();
        g.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        g.fill();
      }
      g.globalAlpha = 1;

      // Diagonal Iaijutsu katana slash streak
      if (slashAnim > 0) {
        g.save();
        g.globalAlpha = clamp(slashAnim, 0, 1);
        g.strokeStyle = '#dc2626';
        g.lineWidth = 10 * slashAnim;
        g.beginPath();
        g.moveTo(W * 0.08, groundY - 12);
        g.lineTo(W * 0.92, barH + 28);
        g.stroke();
        g.strokeStyle = '#ffffff';
        g.lineWidth = 3.5 * slashAnim;
        g.beginPath();
        g.moveTo(W * 0.08, groundY - 12);
        g.lineTo(W * 0.92, barH + 28);
        g.stroke();
        g.restore();
      }

      // TRUE SIGNAL: Stark Crimson 「斩」 Seal!
      if (phase === 'signal') {
        const cy = (barH + groundY) * 0.46;
        g.save();
        // Crimson brush ring
        g.strokeStyle = '#dc2626';
        g.lineWidth = 7;
        g.beginPath();
        g.arc(W * 0.5, cy, 52, 0, Math.PI * 2);
        g.stroke();
        g.fillStyle = 'rgba(220, 38, 38, 0.14)';
        g.fill();

        g.fillStyle = '#dc2626';
        g.font = '900 66px serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText('斩', W * 0.5, cy + 3);
        g.restore();
      }

      // Dramatic B/W invert flash on strike
      if (invertFlash > 0) {
        g.fillStyle = `rgba(255, 255, 255, ${invertFlash * 0.85})`;
        g.fillRect(0, barH, W, H - barH * 2);
      }

      // 35mm Film grain & occasional vertical film scratch
      g.fillStyle = 'rgba(17, 17, 17, 0.06)';
      for (let i = 0; i < 45; i++) {
        g.fillRect(Math.random() * W, barH + Math.random() * (H - barH * 2), 2, 2);
      }
      if (Math.random() < 0.22) {
        g.fillStyle = 'rgba(255, 255, 255, 0.14)';
        g.fillRect(Math.random() * W, barH, 1, H - barH * 2);
      }

      g.restore();

      // Widescreen Kurosawa Letterbox Bars
      g.fillStyle = '#09090b';
      g.fillRect(0, 0, W, barH);
      g.fillRect(0, H - barH, W, barH);

      // Top bar: Duel chapter & Zen lives
      g.fillStyle = '#e5e5e5';
      g.font = 'bold 14px serif';
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      g.fillText(`${m.rank} · ${m.title}`, 20, barH * 0.5);

      g.textAlign = 'right';
      g.fillStyle = '#e5e5e5';
      g.fillText(`分数 ${score}   心眼 `, W - 76, barH * 0.5);
      for (let i = 0; i < 3; i++) {
        g.fillStyle = i < lives ? '#dc2626' : '#3f3f46';
        g.beginPath();
        g.arc(W - 60 + i * 18, barH * 0.5, 5.5, 0, Math.PI * 2);
        g.fill();
      }

      // Bottom bar: Prompt / quote
      g.textAlign = 'center';
      g.fillStyle = 'rgba(229, 229, 229, 0.78)';
      g.font = '13px serif';
      const footer =
        phase === 'standoff' ? '屏息凝神……莫为落叶与假动作所惑，见红「斩」刹那按空格 / 点击！' :
        phase === 'signal' ? '就是现在！！拔刀斩！！' :
        phase === 'intro' ? m.quote :
        '空格 / 鼠标点击 拔刀一闪';
      g.fillText(footer, W * 0.5, H - barH * 0.5);

      // Center Overlays for intro / clash / foul / hit / title / end
      drawOverlayText(barH, groundY);
    }

    function drawOverlayText(barH, groundY) {
      const cx = W * 0.5;
      const cy = (barH + groundY) * 0.48;
      const m = MASTERS[Math.min(stage, MASTERS.length - 1)];

      if (phase === 'title') {
        g.fillStyle = 'rgba(17, 17, 17, 0.78)';
        g.fillRect(0, barH, W, H - barH * 2);
        g.fillStyle = '#e5e5e5';
        g.font = '900 40px serif';
        g.textAlign = 'center';
        g.fillText('禅 意 一 闪', cx, cy - 38);
        g.fillStyle = '#dc2626';
        g.font = 'bold 16px serif';
        g.fillText('— 七位剑豪 · 黑白居合道对决 —', cx, cy + 4);
        g.fillStyle = '#d4d4d8';
        g.font = '14px sans-serif';
        g.fillText('无视落叶与假动作，唯见赤红「斩」字刹那按 空格 / 点击 拔刀', cx, cy + 44);
        g.fillStyle = '#e5e5e5';
        g.font = 'bold 16px serif';
        g.fillText('[ 按空格或点击屏幕拔刀入阵 ]', cx, cy + 92);
      } else if (phase === 'intro') {
        g.fillStyle = 'rgba(17, 17, 17, 0.56)';
        g.fillRect(cx - 180, cy - 52, 360, 104);
        g.strokeStyle = '#dc2626';
        g.lineWidth = 2;
        g.strokeRect(cx - 180, cy - 52, 360, 104);
        g.fillStyle = '#dc2626';
        g.font = 'bold 15px serif';
        g.textAlign = 'center';
        g.fillText(m.rank, cx, cy - 22);
        g.fillStyle = '#e5e5e5';
        g.font = '900 28px serif';
        g.fillText(m.title, cx, cy + 12);
        g.fillStyle = '#a1a1aa';
        g.font = '12px sans-serif';
        g.fillText(`拔刀阈值 ${m.windowMs}ms · 假动作 ${m.fakes}次`, cx, cy + 38);
      } else if (phase === 'clash' || phase === 'foul' || phase === 'hit') {
        g.fillStyle = 'rgba(17, 17, 17, 0.72)';
        g.fillRect(cx - 195, cy - 42, 390, 84);
        g.fillStyle = phase === 'clash' ? '#dc2626' : '#e5e5e5';
        g.font = '900 26px serif';
        g.textAlign = 'center';
        g.fillText(outcomeLabel, cx, cy - 8);
        g.fillStyle = '#d4d4d8';
        g.font = '14px sans-serif';
        g.fillText(outcomeSub, cx, cy + 22);
      } else if (phase === 'victory' || phase === 'gameover') {
        g.fillStyle = 'rgba(17, 17, 17, 0.86)';
        g.fillRect(0, barH, W, H - barH * 2);
        const avg = records.length ? Math.round(records.reduce((a, b) => a + b, 0) / records.length) : 0;
        const best = records.length ? Math.min(...records) : 0;

        g.fillStyle = phase === 'victory' ? '#dc2626' : '#e5e5e5';
        g.font = '900 34px serif';
        g.textAlign = 'center';
        g.fillText(phase === 'victory' ? '剑禅合一 · 斩尽七豪' : '刀折心乱 · 败北收刃', cx, cy - 66);

        g.fillStyle = '#e5e5e5';
        g.font = 'bold 22px monospace';
        g.fillText(`总分 ${score}`, cx, cy - 22);

        g.fillStyle = '#d4d4d8';
        g.font = '14px sans-serif';
        g.fillText(
          records.length
            ? `斩落 ${records.length}/7 位剑豪 · 平均 ${avg}ms · 最快一闪 ${best}ms`
            : '尚未斩落剑豪，静心再试！',
          cx,
          cy + 14
        );

        if (records.length) {
          g.fillStyle = '#a1a1aa';
          g.font = '12px monospace';
          g.fillText(records.map((r, i) => `第${i + 1}战:${r}ms`).join('  '), cx, cy + 44);
        }

        g.fillStyle = '#dc2626';
        g.font = 'bold 16px serif';
        g.fillText('[ 按空格或点击再入剑道 ]', cx, cy + 88);
      }
    }

    // Main RAF loop
    ctx.raf((dt, t) => {
      invertFlash = Math.max(0, invertFlash - dt * 3.8);
      slashAnim = Math.max(0, slashAnim - dt * 2.4);
      enemyTwitch = Math.max(0, enemyTwitch - dt * 3.2);
      windGust = lerp(windGust, 0, dt * 1.8);
      shake = Math.max(0, shake - dt * 2.2);
      if (activeFake) activeFake.timer -= dt;

      // Update leaves
      for (const l of leaves) {
        l.x += (l.vx - windGust * 140) * dt;
        l.y += (l.vy + Math.sin(t * 2 + l.rot) * 14) * dt;
        l.rot += l.vr * dt;
        if (l.x < -30 || l.y > H + 20) {
          l.x = W + 20 + Math.random() * 120;
          l.y = Math.random() * H * 0.72;
          l.vx = -30 - Math.random() * 55;
          l.vy = 14 + Math.random() * 24;
          l.crimson = phase === 'clash' || stage === MASTERS.length - 1;
        }
      }

      // Update ink splatters
      for (let i = splatters.length - 1; i >= 0; i--) {
        const s = splatters[i];
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vy += 380 * dt;
        s.vx *= 0.97;
        s.life -= dt;
        if (s.life <= 0) splatters.splice(i, 1);
      }

      // Phase state transitions
      if (phase === 'intro') {
        phaseTimer -= dt;
        if (phaseTimer <= 0) {
          phase = 'standoff';
          heartbeatTimer = 0.35;
        }
      } else if (phase === 'standoff') {
        waitElapsed += dt;
        heartbeatTimer -= dt;
        if (heartbeatTimer <= 0) {
          heartbeatTimer = clamp(0.75 - (waitElapsed / Math.max(1, waitTotal)) * 0.3, 0.35, 0.75);
          ctx.audio.playTone(68, 0.08, 'sine', 0.16, 48);
        }
        for (const f of scheduledFakes) {
          if (!f.triggered && waitElapsed >= f.at) {
            triggerFake(f);
          }
        }
        if (waitElapsed >= waitTotal) {
          phase = 'signal';
          signalStartPerf = performance.now();
          ctx.audio.sfx('bell');
          ctx.audio.playTone(1760, 0.14, 'triangle', 0.24, 1320);
        }
      } else if (phase === 'signal') {
        const elapsedMs = performance.now() - signalStartPerf;
        const m = MASTERS[stage];
        if (elapsedMs > m.windowMs + 45) {
          triggerPlayerHit(0);
        }
      } else if (phase === 'clash') {
        enemyFall += dt;
        phaseTimer -= dt;
        if (phaseTimer <= 0) {
          stage++;
          if (stage >= MASTERS.length) {
            phase = 'victory';
            ctx.reportScore(score);
            ctx.reportState('won');
            ctx.audio.sfx('win', 'guzheng');
            updateHud();
          } else {
            beginBout();
          }
        }
      } else if (phase === 'foul' || phase === 'hit') {
        phaseTimer -= dt;
        if (phaseTimer <= 0) {
          if (lives <= 0) {
            phase = 'gameover';
            ctx.reportScore(score);
            ctx.reportState('gameover');
            ctx.audio.sfx('lose', 'ink');
            updateHud();
          } else {
            beginBout();
          }
        }
      }

      drawCinemaScene(t);
    });

    ctx.setHudInfo('见红「斩」字刹那按空格 / 点击');

    return {
      destroy() {},
      restart() {
        resetGame();
      },
    };
  },
};
