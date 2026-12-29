// g107 - 赤月瞬身弹反 (Blood Moon Parry Flash)
// Visual Style: 浮世绘赤月夜刃 (Ukiyo-e Blood Moon Katana Night)
// Palette: ['#1a0b0e', '#dc2626', '#f8fafc']

export default {
  id: 'g107',
  mount(container, ctx) {
    const { clamp, lerp, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w, H = view.h;

    // Ukiyo-e palette
    const PAL = {
      bgDeep: '#1a0b0e',
      bgMid: '#2c0d13',
      crimson: '#dc2626',
      crimsonBright: '#ef4444',
      crimsonDark: '#7f1d1d',
      ink: '#0d0608',
      white: '#f8fafc',
      gold: '#fca5a5',
      mist: 'rgba(220, 38, 38, 0.14)',
    };

    const WAVES = [
      { name: '初夜 · 孤影', minKills: 0, windowMs: 520, feintChance: 0.0, twinChance: 0.0 },
      { name: '血雾 · 诡步', minKills: 4, windowMs: 440, feintChance: 0.28, twinChance: 0.12 },
      { name: '鬼影 · 瞬杀', minKills: 9, windowMs: 370, feintChance: 0.36, twinChance: 0.28 },
      { name: '修罗 · 血月', minKills: 15, windowMs: 320, feintChance: 0.42, twinChance: 0.42 },
      { name: '无双 · 一闪', minKills: 22, windowMs: 275, feintChance: 0.45, twinChance: 0.55 },
    ];

    let state = null;
    let petals = [];
    let particles = [];
    let slashes = [];
    let popups = [];
    let clouds = [];

    function initBackdrop() {
      petals = Array.from({ length: 28 }, () => ({
        x: Math.random() * W,
        y: Math.random() * H,
        vx: -24 - Math.random() * 48,
        vy: 18 + Math.random() * 34,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 3.2,
        size: 3 + Math.random() * 4.5,
        bright: Math.random() > 0.35,
      }));
      clouds = Array.from({ length: 5 }, (_, i) => ({
        x: (i / 5) * W * 1.2,
        y: H * (0.14 + (i % 3) * 0.09),
        w: 150 + (i % 3) * 70,
        h: 18 + (i % 2) * 10,
        speed: 8 + i * 3.5,
      }));
    }

    function getWave(kills) {
      let w = WAVES[0];
      for (const item of WAVES) {
        if (kills >= item.minKills) w = item;
      }
      return w;
    }

    function resetGame() {
      particles = [];
      slashes = [];
      popups = [];
      state = {
        phase: 'playing', // 'playing' | 'gameover'
        hp: 3,
        maxHp: 3,
        score: 0,
        kills: 0,
        combo: 0,
        maxCombo: 0,
        perfects: 0,
        feintsDodged: 0,
        rts: [],
        bestRt: null,
        facing: 1, // -1 left, 1 right
        roninRecoil: 0,
        roninSlashAnim: 0,
        roninHurtAnim: 0,
        hitStop: 0,
        bulletTime: 0,
        invertFlash: 0,
        redFlash: 0,
        shake: 0,
        waveBanner: { text: '第一夜 · 初夜孤影', sub: '见刃白闪，按 A/← 或 D/→ 瞬身弹反', life: 2.3 },
        waveIdx: 0,
        // Current encounter state machine
        enc: {
          stage: 'cooldown', // 'cooldown' | 'approach' | 'feint_pause' | 'flash' | 'resolve'
          timer: 0.75,
          side: 1, // -1 left, 1 right
          dist: 1.0, // 1.0 edge -> 0.0 strike range
          isFeint: false,
          feintDone: false,
          twinPending: false,
          flashAt: 0,
          windowMs: 520,
          assassinAlive: false,
          assassinCut: 0, // > 0 when bisected
          lastSide: 0,
        },
      };
      ctx.reportState('playing');
      ctx.reportScore(0);
      updateHud();
    }

    function updateHud() {
      if (!state) return;
      const w = getWave(state.kills);
      const bestText = state.bestRt ? `${state.bestRt}ms` : '--';
      const hearts = '♥'.repeat(state.hp) + '♡'.repeat(Math.max(0, state.maxHp - state.hp));
      ctx.setHudInfo(`${hearts} · ${w.name} · 斩杀 ${state.kills} · 连击 x${state.combo} · 最快 ${bestText}`);
    }

    function addPopup(text, sub, x, y, color = PAL.white, scale = 1) {
      popups.push({ text, sub, x, y, color, scale, life: 1.15, maxLife: 1.15, vy: -38 });
    }

    function spawnSparks(x, y, count, color, speedMul = 1) {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = (90 + Math.random() * 340) * speedMul;
        particles.push({
          x, y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 40,
          life: 0.25 + Math.random() * 0.45,
          maxLife: 0.7,
          r: 1.6 + Math.random() * 3.2,
          color,
          streak: Math.random() > 0.35,
        });
      }
    }

    function startEncounter(forcedSide = null, isTwinFollowup = false) {
      const wave = getWave(state.kills);
      const enc = state.enc;
      const side = forcedSide ?? (Math.random() < 0.5 ? -1 : 1);
      const willFeint = !isTwinFollowup && Math.random() < wave.feintChance;
      enc.stage = 'approach';
      enc.side = side;
      enc.lastSide = side;
      enc.dist = 1.0;
      enc.isFeint = willFeint;
      enc.feintDone = false;
      enc.twinPending = !isTwinFollowup && Math.random() < wave.twinChance;
      enc.windowMs = wave.windowMs;
      enc.assassinAlive = true;
      enc.assassinCut = 0;
      enc.timer = isTwinFollowup ? 0.36 + Math.random() * 0.22 : 0.65 + Math.random() * 0.75;
      // Whispering wind / footstep cue
      ctx.audio.playNoise(0.08, 0.14, 1400, 4800);
    }

    function triggerFlash() {
      const enc = state.enc;
      enc.stage = 'flash';
      enc.flashAt = performance.now();
      enc.timer = enc.windowMs / 1000;
      enc.dist = 0.22;
      // Sharp katana glint chime
      ctx.audio.playTone(1760, 0.08, 'sine', 0.34, 2480);
      ctx.audio.playTone(880, 0.11, 'triangle', 0.22, 1320);
      ctx.audio.sfx('rim', 'ink');
    }

    function triggerFeint() {
      const enc = state.enc;
      enc.stage = 'feint_pause';
      enc.feintDone = true;
      enc.dist = 0.46;
      enc.timer = 0.48 + Math.random() * 0.34;
      // Dull low cloth/smoke feint sound — deliberately distinct from white flash!
      ctx.audio.playTone(185, 0.12, 'sawtooth', 0.18, 120);
      ctx.audio.playNoise(0.11, 0.22, 300, 1200);
      const ax = W * 0.5 + enc.side * W * 0.22;
      spawnSparks(ax, H * 0.64, 10, '#7f1d1d', 0.55);
      addPopup('虚招!', '勿动', ax, H * 0.50, '#fca5a5', 0.85);
    }

    function hurtPlayer(reason, sub = '') {
      if (state.phase !== 'playing') return;
      state.hp -= 1;
      state.combo = 0;
      state.roninHurtAnim = 0.42;
      state.redFlash = 0.32;
      state.shake = 18;
      state.hitStop = 0.08;
      ctx.audio.sfx('slash', 'ink');
      ctx.audio.sfx('error', 'ink');
      spawnSparks(W * 0.5, H * 0.64, 24, PAL.crimsonBright, 1.15);
      addPopup(reason, sub, W * 0.5, H * 0.40, PAL.crimsonBright, 1.1);

      state.enc.assassinAlive = false;
      state.enc.stage = 'cooldown';
      state.enc.timer = 0.95;

      if (state.hp <= 0) {
        state.phase = 'gameover';
        ctx.reportScore(state.score);
        ctx.reportState('gameover');
        ctx.audio.sfx('lose', 'ink');
      }
      updateHud();
    }

    function handleParryInput(inputSide) {
      if (!state) return;
      if (state.phase === 'gameover') {
        resetGame();
        return;
      }
      const enc = state.enc;
      state.facing = inputSide;
      state.roninSlashAnim = 0.24;

      if (enc.stage === 'flash') {
        const rt = Math.max(1, Math.round(performance.now() - enc.flashAt));
        if (inputSide !== enc.side) {
          hurtPlayer('方向错误!', `敌在${enc.side < 0 ? '左' : '右'}侧`);
          return;
        }
        // Successful Parry!
        state.rts.push(rt);
        if (state.bestRt === null || rt < state.bestRt) state.bestRt = rt;
        state.kills += 1;
        state.combo += 1;
        if (state.combo > state.maxCombo) state.maxCombo = state.combo;

        const mult = 1 + Math.min(4, Math.floor((state.combo - 1) / 3)) * 0.5;
        let pts = 100;
        let label = '险胜格挡';
        let rankTag = 'B';
        let col = '#fca5a5';

        if (rt <= 170) {
          pts = 300;
          label = '神速一闪!';
          rankTag = 'S';
          col = PAL.white;
          state.perfects += 1;
          state.hitStop = 0.095;
          state.bulletTime = 0.44;
          state.invertFlash = 0.085;
          state.shake = 16;
          ctx.audio.sfx('bell', 'ink');
          ctx.audio.sfx('slash', 'ink');
          ctx.audio.playTone(1318, 0.24, 'triangle', 0.26, 2093);
          if (state.combo % 10 === 0 && state.hp < state.maxHp) {
            state.hp += 1;
            addPopup('心神合一 +1♥', '十连完美回复', W * 0.5, H * 0.30, '#fde047', 0.95);
          }
        } else if (rt <= 265) {
          pts = 200;
          label = '精准弹反';
          rankTag = 'A';
          col = '#fef08a';
          state.hitStop = 0.06;
          state.bulletTime = 0.20;
          state.shake = 11;
          ctx.audio.sfx('slash', 'ink');
          ctx.audio.sfx('score', 'guzheng');
        } else {
          state.hitStop = 0.04;
          state.shake = 7;
          ctx.audio.sfx('slash', 'ink');
          ctx.audio.sfx('click', 'wood');
        }

        const gained = Math.round(pts * mult);
        state.score += gained;
        state.roninRecoil = inputSide * 28;
        enc.assassinCut = 0.55;
        enc.stage = 'resolve';
        enc.timer = enc.twinPending ? 0.28 : 0.52;

        const ex = W * 0.5 + enc.side * W * 0.13;
        const ey = H * 0.64;
        slashes.push({
          x1: W * 0.5 - enc.side * 34,
          y1: ey + 34,
          x2: ex + enc.side * 120,
          y2: ey - 68,
          life: 0.36,
          maxLife: 0.36,
          perfect: rt <= 170,
        });
        spawnSparks(ex, ey, rt <= 170 ? 34 : 20, PAL.white, rt <= 170 ? 1.4 : 1.0);
        spawnSparks(ex, ey, 16, PAL.crimsonBright, 0.9);
        addPopup(`${rt} ms · ${label}`, `+${gained} (${rankTag})`, ex, ey - 86, col, rt <= 170 ? 1.18 : 1.0);

        // Wave progression check
        const newWave = getWave(state.kills);
        const newIdx = WAVES.indexOf(newWave);
        if (newIdx > state.waveIdx) {
          state.waveIdx = newIdx;
          state.waveBanner = {
            text: `第${newIdx + 1}夜 · ${newWave.name}`,
            sub: newIdx === 1 ? '警惕红烟虚招，只斩白闪!' : '双影瞬杀加速！',
            life: 2.2,
          };
          ctx.audio.sfx('drum', 'ink');
        }

        ctx.reportScore(state.score);
        updateHud();
        return;
      }

      // Premature slash or baited by feint!
      if (enc.stage === 'feint_pause') {
        hurtPlayer('中了虚招!', '见纯白刀光再出刀');
      } else if (enc.stage === 'approach') {
        hurtPlayer('提前挥刀破防!', '耐心等待白闪');
      } else {
        // Harmless shadow swing during cooldown
        ctx.audio.sfx('click', 'paper');
      }
    }

    function update(dt) {
      // Backdrop animation always runs
      const slowMul = state.bulletTime > 0 ? 0.16 : 1.0;
      const adt = dt * slowMul;

      for (const cl of clouds) {
        cl.x += cl.speed * adt;
        if (cl.x - cl.w > W + 40) cl.x = -cl.w - 30;
      }
      for (const p of petals) {
        p.x += p.vx * adt;
        p.y += p.vy * adt;
        p.rot += p.vrot * adt;
        if (p.x < -20) p.x = W + 20;
        if (p.y > H + 20) {
          p.y = -15;
          p.x = Math.random() * (W + 120);
        }
      }

      // Decay flashes & timers in real dt
      if (state.hitStop > 0) {
        state.hitStop = Math.max(0, state.hitStop - dt);
        return;
      }
      if (state.bulletTime > 0) state.bulletTime = Math.max(0, state.bulletTime - dt);
      if (state.invertFlash > 0) state.invertFlash = Math.max(0, state.invertFlash - dt);
      if (state.redFlash > 0) state.redFlash = Math.max(0, state.redFlash - dt);
      if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 42);
      if (state.roninSlashAnim > 0) state.roninSlashAnim = Math.max(0, state.roninSlashAnim - dt);
      if (state.roninHurtAnim > 0) state.roninHurtAnim = Math.max(0, state.roninHurtAnim - dt);
      state.roninRecoil = lerp(state.roninRecoil, 0, Math.min(1, dt * 10));
      if (state.waveBanner && state.waveBanner.life > 0) {
        state.waveBanner.life = Math.max(0, state.waveBanner.life - dt);
      }

      // Particles & slashes & popups
      for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.x += pt.vx * adt;
        pt.y += pt.vy * adt;
        pt.vy += 320 * adt;
        pt.life -= dt * (state.bulletTime > 0 ? 0.35 : 1);
        if (pt.life <= 0) particles.splice(i, 1);
      }
      for (let i = slashes.length - 1; i >= 0; i--) {
        slashes[i].life -= dt;
        if (slashes[i].life <= 0) slashes.splice(i, 1);
      }
      for (let i = popups.length - 1; i >= 0; i--) {
        const pp = popups[i];
        pp.y += pp.vy * dt * 0.6;
        pp.life -= dt;
        if (pp.life <= 0) popups.splice(i, 1);
      }

      if (state.phase !== 'playing') return;

      // Encounter state machine (uses bullet-time slowed dt for resolve)
      const enc = state.enc;
      if (enc.assassinCut > 0) enc.assassinCut = Math.max(0, enc.assassinCut - adt);

      if (enc.stage === 'cooldown') {
        enc.timer -= dt;
        if (enc.timer <= 0) startEncounter();
      } else if (enc.stage === 'approach') {
        enc.timer -= dt;
        enc.dist = clamp(lerp(enc.dist, 0.38, dt * 3.4), 0.32, 1.0);
        if (enc.timer <= 0) {
          if (enc.isFeint && !enc.feintDone) {
            triggerFeint();
          } else {
            triggerFlash();
          }
        }
      } else if (enc.stage === 'feint_pause') {
        enc.timer -= dt;
        enc.dist = lerp(enc.dist, 0.56, dt * 4.5);
        if (enc.timer <= 0) {
          // Player successfully held nerve through feint!
          state.feintsDodged += 1;
          // Either strike from same side or shadow-swap opposite side
          if (Math.random() < 0.45) {
            enc.side = -enc.side;
            enc.dist = 0.72;
          }
          enc.isFeint = false;
          enc.stage = 'approach';
          enc.timer = 0.32 + Math.random() * 0.35;
        }
      } else if (enc.stage === 'flash') {
        const elapsedMs = performance.now() - enc.flashAt;
        const frac = clamp(elapsedMs / enc.windowMs, 0, 1);
        enc.dist = lerp(0.24, 0.06, frac);
        if (elapsedMs >= enc.windowMs) {
          hurtPlayer('弹反超时!', `${enc.windowMs}ms 窗口已过`);
        }
      } else if (enc.stage === 'resolve') {
        enc.timer -= adt;
        if (enc.timer <= 0) {
          if (enc.twinPending) {
            enc.twinPending = false;
            startEncounter(-enc.lastSide, true);
          } else {
            enc.assassinAlive = false;
            enc.stage = 'cooldown';
            enc.timer = clamp(0.65 - state.waveIdx * 0.08, 0.28, 0.68);
          }
        }
      }
    }

    function drawRonin(x, y, facing, slashAnim, hurtAnim) {
      c.save();
      c.translate(x, y);
      if (hurtAnim > 0) c.translate(Math.sin(hurtAnim * 48) * 6, 0);
      c.scale(facing, 1);

      // Shadow on bridge
      c.fillStyle = 'rgba(0,0,0,0.48)';
      c.beginPath();
      c.ellipse(0, 52, 34, 9, 0, 0, Math.PI * 2);
      c.fill();

      // Flowing crimson scarf
      const scarfWave = Math.sin(performance.now() * 0.008) * 8;
      c.fillStyle = PAL.crimson;
      c.beginPath();
      c.moveTo(-6, -12);
      c.quadraticCurveTo(-34, -18 + scarfWave, -64, -4 - scarfWave * 0.7);
      c.lineTo(-56, 7 - scarfWave * 0.5);
      c.quadraticCurveTo(-28, -4 + scarfWave * 0.6, -4, -3);
      c.closePath();
      c.fill();

      // Haori coat & hakama body
      c.fillStyle = PAL.ink;
      c.beginPath();
      c.moveTo(-16, -16);
      c.lineTo(14, -16);
      c.lineTo(24, 48);
      c.lineTo(-24, 48);
      c.closePath();
      c.fill();

      // White collar trim
      c.strokeStyle = PAL.white;
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(-6, -15);
      c.lineTo(4, 2);
      c.lineTo(11, -15);
      c.stroke();

      // Straw Kasa hat (conical Ukiyo-e silhouette)
      c.fillStyle = PAL.ink;
      c.strokeStyle = PAL.crimson;
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(-34, -22);
      c.quadraticCurveTo(0, -45, 34, -22);
      c.quadraticCurveTo(0, -16, -34, -22);
      c.fill();
      c.stroke();

      // Katana stance (iaido vs active parry slash)
      c.save();
      if (slashAnim > 0) {
        c.rotate(-0.65 + (1 - slashAnim / 0.24) * 1.4);
        c.strokeStyle = PAL.white;
        c.lineWidth = 4;
        c.shadowColor = PAL.white;
        c.shadowBlur = 12;
        c.beginPath();
        c.moveTo(6, -6);
        c.lineTo(74, -28);
        c.stroke();
      } else {
        c.strokeStyle = '#cbd5e1';
        c.lineWidth = 3;
        c.beginPath();
        c.moveTo(-22, 12);
        c.lineTo(38, 2);
        c.stroke();
        // Crimson hilt wrap
        c.strokeStyle = PAL.crimson;
        c.lineWidth = 4;
        c.beginPath();
        c.moveTo(-22, 12);
        c.lineTo(-6, 9);
        c.stroke();
      }
      c.restore();
      c.restore();
    }

    function drawAssassin(enc) {
      if (!enc.assassinAlive) return;
      const side = enc.side; // -1 left, 1 right
      const ax = W * 0.5 + side * (enc.dist * W * 0.44 + 48);
      const ay = H * 0.65;
      const cutProg = enc.assassinCut > 0 ? 1 - enc.assassinCut / 0.55 : 0;

      c.save();
      c.translate(ax, ay);

      if (cutProg > 0) {
        // Bisected Ukiyo-e fade-out split!
        c.globalAlpha = clamp(1 - cutProg, 0, 1);
        for (const half of [-1, 1]) {
          c.save();
          c.translate(half * cutProg * 28, half * cutProg * 14);
          c.rotate(half * cutProg * 0.35);
          c.fillStyle = PAL.ink;
          c.fillRect(-14, half < 0 ? -36 : 0, 28, 36);
          c.restore();
        }
        c.restore();
        return;
      }

      c.scale(-side, 1); // Face center ronin

      // Mist trail
      const mist = c.createRadialGradient(-24, 10, 4, -24, 10, 54);
      mist.addColorStop(0, enc.stage === 'feint_pause' ? 'rgba(220, 38, 38, 0.38)' : 'rgba(13, 6, 8, 0.55)');
      mist.addColorStop(1, 'rgba(13, 6, 8, 0)');
      c.fillStyle = mist;
      c.beginPath();
      c.arc(-24, 10, 54, 0, Math.PI * 2);
      c.fill();

      // Forward-leaning crouching ninja/assassin body
      c.fillStyle = PAL.ink;
      c.beginPath();
      c.moveTo(-22, 46);
      c.lineTo(-6, -18);
      c.lineTo(20, -12);
      c.lineTo(14, 46);
      c.closePath();
      c.fill();

      // Assassin hood & glowing red eye slit
      c.beginPath();
      c.arc(10, -24, 13, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = enc.stage === 'flash' ? PAL.white : PAL.crimsonBright;
      c.fillRect(12, -27, 8, 3);

      // Drawn blade pointing at player
      const bladeTipX = 64;
      const bladeTipY = -16;
      c.strokeStyle = enc.stage === 'flash' ? PAL.white : '#94a3b8';
      c.lineWidth = enc.stage === 'flash' ? 4 : 2.5;
      c.beginPath();
      c.moveTo(8, -2);
      c.lineTo(bladeTipX, bladeTipY);
      c.stroke();

      // PURE WHITE PARRY FLASH GLINT (the unmistakable visual trigger!)
      if (enc.stage === 'flash') {
        const elapsedMs = performance.now() - enc.flashAt;
        const frac = clamp(elapsedMs / enc.windowMs, 0, 1);
        const pulse = 1 - frac * 0.35;

        c.save();
        c.translate(bladeTipX, bladeTipY);

        // Contracting timing ring
        const ringR = lerp(58, 12, frac);
        c.strokeStyle = `rgba(248, 250, 252, ${0.95 - frac * 0.3})`;
        c.lineWidth = 3;
        c.beginPath();
        c.arc(0, 0, ringR, 0, Math.PI * 2);
        c.stroke();

        // Blazing 4-point star glint
        c.fillStyle = PAL.white;
        c.shadowColor = PAL.white;
        c.shadowBlur = 24;
        const longArm = 58 * pulse;
        const shortArm = 26 * pulse;
        c.beginPath();
        c.moveTo(0, -shortArm);
        c.lineTo(5, -5);
        c.lineTo(longArm, 0);
        c.lineTo(5, 5);
        c.lineTo(0, shortArm);
        c.lineTo(-5, 5);
        c.lineTo(-longArm, 0);
        c.lineTo(-5, -5);
        c.closePath();
        c.fill();
        c.restore();
      }

      c.restore();
    }

    function drawBackdrop() {
      // Deep crimson-lacquer night sky gradient
      const sky = c.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, '#0f0508');
      sky.addColorStop(0.55, PAL.bgDeep);
      sky.addColorStop(1, '#3b0c14');
      c.fillStyle = sky;
      c.fillRect(0, 0, W, H);

      // Giant Ukiyo-e Blood Moon
      const moonR = Math.min(W, H) * 0.25;
      const mx = W * 0.5;
      const my = H * 0.36;
      const aura = c.createRadialGradient(mx, my, moonR * 0.5, mx, my, moonR * 2.1);
      aura.addColorStop(0, 'rgba(220, 38, 38, 0.34)');
      aura.addColorStop(0.55, 'rgba(220, 38, 38, 0.09)');
      aura.addColorStop(1, 'rgba(26, 11, 14, 0)');
      c.fillStyle = aura;
      c.fillRect(0, 0, W, H);

      const moonGrad = c.createRadialGradient(mx - moonR * 0.15, my - moonR * 0.15, moonR * 0.1, mx, my, moonR);
      moonGrad.addColorStop(0, '#ef4444');
      moonGrad.addColorStop(0.7, PAL.crimson);
      moonGrad.addColorStop(1, '#991b1b');
      c.fillStyle = moonGrad;
      c.beginPath();
      c.arc(mx, my, moonR, 0, Math.PI * 2);
      c.fill();

      // Subtle Ukiyo-e woodblock moon clouds
      c.fillStyle = 'rgba(26, 11, 14, 0.72)';
      for (const cl of clouds) {
        c.beginPath();
        c.roundRect(cl.x, cl.y, cl.w, cl.h, cl.h / 2);
        c.fill();
      }

      // Distant Torii Gate silhouette centered on moon horizon
      const gy = H * 0.74;
      c.fillStyle = '#12070a';
      c.fillRect(mx - 62, gy - 110, 10, 110);
      c.fillRect(mx + 52, gy - 110, 10, 110);
      c.beginPath();
      c.moveTo(mx - 88, gy - 118);
      c.quadraticCurveTo(mx, gy - 104, mx + 88, gy - 118);
      c.lineTo(mx + 82, gy - 104);
      c.quadraticCurveTo(mx, gy - 94, mx - 82, gy - 104);
      c.closePath();
      c.fill();
      c.fillRect(mx - 70, gy - 84, 140, 8);

      // Distant ink mountain ridge
      c.beginPath();
      c.moveTo(0, gy);
      c.lineTo(W * 0.18, gy - 68);
      c.lineTo(W * 0.36, gy - 24);
      c.lineTo(W * 0.68, gy - 32);
      c.lineTo(W * 0.85, gy - 78);
      c.lineTo(W, gy - 20);
      c.lineTo(W, gy);
      c.closePath();
      c.fill();

      // Wooden bridge deck & crimson railing posts
      c.fillStyle = '#14080b';
      c.fillRect(0, gy, W, H - gy);
      c.strokeStyle = 'rgba(220, 38, 38, 0.35)';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(0, gy);
      c.lineTo(W, gy);
      c.stroke();

      // Bridge reflection shimmer
      c.fillStyle = 'rgba(220, 38, 38, 0.10)';
      for (let i = 0; i < 6; i++) {
        const rw = moonR * (1.2 - i * 0.16);
        c.fillRect(mx - rw * 0.5, gy + 14 + i * 14, rw, 3);
      }

      // Falling crimson maple leaves
      for (const p of petals) {
        c.save();
        c.translate(p.x, p.y);
        c.rotate(p.rot);
        c.fillStyle = p.bright ? PAL.crimsonBright : '#991b1b';
        c.beginPath();
        c.ellipse(0, 0, p.size, p.size * 0.48, 0, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }
    }

    function drawHUDAndControls() {
      // Ukiyo-e vertical crimson stamp (top-left)
      c.save();
      c.strokeStyle = PAL.crimson;
      c.lineWidth = 2;
      c.fillStyle = 'rgba(26, 11, 14, 0.72)';
      c.fillRect(18, 16, 36, 78);
      c.strokeRect(18, 16, 36, 78);
      c.fillStyle = PAL.crimsonBright;
      c.font = 'bold 18px "Songti SC", "Noto Serif SC", serif';
      c.textAlign = 'center';
      c.fillText('赤', 36, 40);
      c.fillText('月', 36, 63);
      c.fillText('闪', 36, 86);
      c.restore();

      // Hearts & Score (top-right)
      c.save();
      c.textAlign = 'right';
      c.font = 'bold 22px system-ui, sans-serif';
      for (let i = 0; i < state.maxHp; i++) {
        c.fillStyle = i < state.hp ? PAL.crimsonBright : 'rgba(248,250,252,0.22)';
        c.fillText('♥', W - 20 - i * 26, 38);
      }
      c.fillStyle = PAL.white;
      c.font = 'bold 26px "SF Mono", ui-monospace, monospace';
      c.fillText(`${state.score}`, W - 20, 70);
      if (state.combo >= 2) {
        c.fillStyle = '#fef08a';
        c.font = 'bold 15px system-ui, sans-serif';
        c.fillText(`${state.combo} 连斩`, W - 20, 92);
      }
      c.restore();

      // Bottom left/right tactile keycap guides
      const drawKeyHint = (x, label, sub, active) => {
        c.save();
        c.fillStyle = active ? 'rgba(248, 250, 252, 0.92)' : 'rgba(26, 11, 14, 0.75)';
        c.strokeStyle = active ? PAL.white : 'rgba(220, 38, 38, 0.55)';
        c.lineWidth = 2;
        c.beginPath();
        c.roundRect(x - 62, H - 56, 124, 38, 8);
        c.fill();
        c.stroke();
        c.fillStyle = active ? PAL.ink : PAL.white;
        c.font = 'bold 14px system-ui, sans-serif';
        c.textAlign = 'center';
        c.fillText(label, x, H - 36);
        c.fillStyle = active ? PAL.crimsonDark : '#fca5a5';
        c.font = '11px system-ui, sans-serif';
        c.fillText(sub, x, H - 23);
        c.restore();
      };
      const enc = state.enc;
      drawKeyHint(Math.max(84, W * 0.2), 'A / ← 左弹反', '或点击左屏', enc.stage === 'flash' && enc.side === -1);
      drawKeyHint(Math.min(W - 84, W * 0.8), 'D / → 右弹反', '或点击右屏', enc.stage === 'flash' && enc.side === 1);

      // Wave banner
      if (state.waveBanner && state.waveBanner.life > 0) {
        const a = clamp(state.waveBanner.life, 0, 1);
        c.save();
        c.globalAlpha = a;
        c.textAlign = 'center';
        c.fillStyle = PAL.white;
        c.font = 'bold 28px "Songti SC", serif';
        c.fillText(state.waveBanner.text, W * 0.5, H * 0.22);
        c.fillStyle = '#fca5a5';
        c.font = '14px system-ui, sans-serif';
        c.fillText(state.waveBanner.sub, W * 0.5, H * 0.22 + 26);
        c.restore();
      }
    }

    function computeRank() {
      const avg = state.rts.length ? state.rts.reduce((a, b) => a + b, 0) / state.rts.length : 999;
      if (state.kills >= 18 && avg <= 215) return { grade: '神', title: '赤月剑圣', color: '#fef08a' };
      if (state.kills >= 12 && avg <= 255) return { grade: 'S', title: '无双瞬身', color: PAL.white };
      if (state.kills >= 7) return { grade: 'A', title: '夜刃大师', color: '#fca5a5' };
      if (state.kills >= 3) return { grade: 'B', title: '见习浪人', color: '#f87171' };
      return { grade: 'C', title: '初入赤月', color: '#94a3b8' };
    }

    function drawGameOver() {
      c.save();
      c.fillStyle = 'rgba(13, 6, 8, 0.82)';
      c.fillRect(0, 0, W, H);

      const cw = Math.min(400, W - 36);
      const ch = 285;
      const cx = (W - cw) / 2;
      const cy = (H - ch) / 2;

      c.fillStyle = '#1e0b10';
      c.strokeStyle = PAL.crimson;
      c.lineWidth = 2.5;
      c.beginPath();
      c.roundRect(cx, cy, cw, ch, 12);
      c.fill();
      c.stroke();

      const rank = computeRank();
      const avgRt = state.rts.length
        ? Math.round(state.rts.reduce((a, b) => a + b, 0) / state.rts.length)
        : '--';

      c.textAlign = 'center';
      c.fillStyle = PAL.crimsonBright;
      c.font = 'bold 14px system-ui, sans-serif';
      c.fillText('赤 月 落 幕 · DUEL ENDED', W * 0.5, cy + 32);

      // Rank Seal
      c.strokeStyle = rank.color;
      c.lineWidth = 3;
      c.strokeRect(W * 0.5 - 32, cy + 48, 64, 64);
      c.fillStyle = rank.color;
      c.font = 'bold 42px "Songti SC", serif';
      c.fillText(rank.grade, W * 0.5, cy + 95);

      c.fillStyle = PAL.white;
      c.font = 'bold 18px system-ui, sans-serif';
      c.fillText(`${rank.title} · 得分 ${state.score}`, W * 0.5, cy + 140);

      c.fillStyle = '#e2e8f0';
      c.font = '14px "SF Mono", ui-monospace, monospace';
      c.fillText(`斩杀: ${state.kills}   最大连斩: ${state.maxCombo}   神速一闪: ${state.perfects}`, W * 0.5, cy + 174);
      c.fillText(`最快反应: ${state.bestRt ?? '--'} ms   平均反应: ${avgRt} ms`, W * 0.5, cy + 200);

      // Restart button
      c.fillStyle = PAL.crimson;
      c.beginPath();
      c.roundRect(W * 0.5 - 92, cy + 224, 184, 40, 8);
      c.fill();
      c.fillStyle = PAL.white;
      c.font = 'bold 15px system-ui, sans-serif';
      c.fillText('按 空格 / 点击 再战', W * 0.5, cy + 249);
      c.restore();
    }

    function render() {
      c.save();
      if (state.shake > 0) {
        c.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
      }

      drawBackdrop();

      // Bullet-time cinematic dark vignette bars
      if (state.bulletTime > 0) {
        const barH = Math.min(46, H * 0.1) * clamp(state.bulletTime / 0.25, 0, 1);
        c.fillStyle = '#000000';
        c.fillRect(0, 0, W, barH);
        c.fillRect(0, H - barH, W, barH);
      }

      // Draw Assassin & Ronin
      drawAssassin(state.enc);
      drawRonin(W * 0.5 + state.roninRecoil, H * 0.65, state.facing, state.roninSlashAnim, state.roninHurtAnim);

      // Katana Slash Arcs
      for (const s of slashes) {
        const a = clamp(s.life / s.maxLife, 0, 1);
        c.save();
        c.globalAlpha = a;
        c.lineCap = 'round';
        c.strokeStyle = PAL.crimsonBright;
        c.lineWidth = s.perfect ? 16 * a : 10 * a;
        c.beginPath();
        c.moveTo(s.x1, s.y1);
        c.lineTo(s.x2, s.y2);
        c.stroke();

        c.strokeStyle = PAL.white;
        c.lineWidth = s.perfect ? 6 * a : 3.5 * a;
        c.beginPath();
        c.moveTo(s.x1, s.y1);
        c.lineTo(s.x2, s.y2);
        c.stroke();
        c.restore();
      }

      // Sparks & Ink Particles
      for (const pt of particles) {
        const a = clamp(pt.life / pt.maxLife, 0, 1);
        c.save();
        c.globalAlpha = a;
        c.fillStyle = pt.color;
        c.strokeStyle = pt.color;
        if (pt.streak) {
          c.lineWidth = pt.r * 0.85;
          c.beginPath();
          c.moveTo(pt.x, pt.y);
          c.lineTo(pt.x - pt.vx * 0.032, pt.y - pt.vy * 0.032);
          c.stroke();
        } else {
          c.beginPath();
          c.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
          c.fill();
        }
        c.restore();
      }

      // Floating Reaction MS Popups
      for (const pp of popups) {
        const a = clamp(pp.life / pp.maxLife, 0, 1);
        c.save();
        c.globalAlpha = a;
        c.textAlign = 'center';
        c.fillStyle = pp.color;
        c.font = `bold ${Math.round(22 * pp.scale)}px "SF Mono", system-ui, sans-serif`;
        c.shadowColor = '#000';
        c.shadowBlur = 8;
        c.fillText(pp.text, pp.x, pp.y);
        if (pp.sub) {
          c.fillStyle = '#fca5a5';
          c.font = 'bold 13px system-ui, sans-serif';
          c.fillText(pp.sub, pp.x, pp.y + 20);
        }
        c.restore();
      }

      // Ukiyo-e Perfect Parry Invert Impact Flash
      if (state.invertFlash > 0) {
        c.fillStyle = `rgba(248, 250, 252, ${clamp(state.invertFlash * 5, 0, 0.45)})`;
        c.fillRect(0, 0, W, H);
      }
      if (state.redFlash > 0) {
        c.fillStyle = `rgba(220, 38, 38, ${clamp(state.redFlash * 1.4, 0, 0.42)})`;
        c.fillRect(0, 0, W, H);
      }

      c.restore();

      drawHUDAndControls();
      if (state.phase === 'gameover') drawGameOver();
    }

    // Input handlers (case-insensitive & IME-safe via e.code + e.key)
    ctx.onKey((e) => {
      if (e.code === 'ArrowLeft' || e.code === 'ArrowRight' || e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'ArrowDown') {
        e.preventDefault();
      }
      if (e.repeat) return;
      const k = (e.key || '').toLowerCase();
      if (state.phase === 'gameover') {
        if (e.code === 'Space' || e.code === 'Enter') resetGame();
        return;
      }
      if (e.code === 'KeyA' || e.code === 'ArrowLeft' || k === 'a') {
        handleParryInput(-1);
      } else if (e.code === 'KeyD' || e.code === 'ArrowRight' || k === 'd') {
        handleParryInput(1);
      }
    });

    const onPointerDown = (e) => {
      const rect = view.canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      if (state.phase === 'gameover') {
        resetGame();
        return;
      }
      handleParryInput(px < rect.width * 0.5 ? -1 : 1);
    };
    view.canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => view.canvas.removeEventListener('pointerdown', onPointerDown));

    ctx.onResize(() => {
      const sz = view.resize();
      W = sz.w;
      H = sz.h;
    });

    initBackdrop();
    resetGame();
    ctx.raf((dt) => {
      update(dt);
      render();
    });

    return {
      destroy() {},
      restart() {
        resetGame();
      },
    };
  },
};
