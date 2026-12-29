// p019 - 双人雨夜屋顶跑酷 (2P Rooftop Parkour)
// Visual Style: 赛博雨夜剪影天际线 (Cyberpunk Rainy Neon Skyline)
// Palette: ['#0c1222', '#22d3ee', '#fb7185']

export default {
  id: 'p019',
  mount(container, ctx) {
    const { clamp, lerp, createSeededRng, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w, H = view.h;

    const PAL = {
      bg: '#0c1222',
      bgMid: '#131d36',
      bgLow: '#1b2848',
      p1: '#22d3ee',
      p1Glow: 'rgba(34, 211, 238, 0.45)',
      p2: '#fb7185',
      p2Glow: 'rgba(251, 113, 133, 0.45)',
      amber: '#fbbf24',
      violet: '#a78bfa',
      roof: '#070b15',
      roofEdge: '#273659',
      ink: '#040710',
      white: '#f8fafc',
    };

    const FINISH_M = 1000;
    const WINS_NEEDED = 2; // BO3 (三局两胜)
    const PX_PER_M = 11.5;
    const BASE_SPD = 34; // m/s
    const MAX_SPD = 56;  // m/s
    const GRAVITY = 2150;
    const JUMP_VEL = -710;
    const FAST_FALL_VEL = 880;
    const SLIDE_DUR = 0.46;

    const SIGN_LABELS = ['夜城', '电玩', '24H', '赛博', '拉面', '霓虹', '极速', '雨夜'];
    const heldKeys = new Set();

    let state = null;
    let rainDrops = [];
    let ripples = [];
    let bgBuildings = [];
    let midBuildings = [];
    let rematchBtn = { x: 0, y: 0, w: 0, h: 0 };
    let roundBtn = { x: 0, y: 0, w: 0, h: 0 };
    let hoveredBtn = '';

    function initBackdrop() {
      const rng = createSeededRng(19019);
      rainDrops = [];
      for (let i = 0; i < 110; i++) {
        rainDrops.push({
          x: rng() * 1400,
          y: rng() * 900,
          len: 12 + rng() * 18,
          spd: 620 + rng() * 380,
          alpha: 0.14 + rng() * 0.28,
        });
      }
      bgBuildings = [];
      for (let x = 0; x < 2200; ) {
        const w = 44 + rng() * 78;
        const h = 48 + rng() * 130;
        const winSeed = Math.floor(rng() * 10000);
        bgBuildings.push({ x, w, h, winSeed, beacon: rng() < 0.35, accent: rng() < 0.5 ? PAL.p1 : PAL.p2 });
        x += w + 6 + rng() * 14;
      }
      midBuildings = [];
      for (let x = 0; x < 2600; ) {
        const w = 64 + rng() * 96;
        const h = 36 + rng() * 92;
        midBuildings.push({
          x, w, h,
          sign: rng() < 0.52 ? SIGN_LABELS[Math.floor(rng() * SIGN_LABELS.length)] : null,
          signColor: rng() < 0.45 ? PAL.p1 : (rng() < 0.78 ? PAL.p2 : PAL.amber),
          signSide: rng() < 0.5 ? 0 : 1,
        });
        x += w + 18 + rng() * 34;
      }
    }

    function generateCourse(seed) {
      const rng = createSeededRng(seed);
      const obstacles = [];
      const orbs = [];
      let m = 58;
      let id = 0;

      while (m < FINISH_M - 34) {
        const progress = m / FINISH_M;
        const roll = rng();

        // Combo sequence after 220m
        if (progress > 0.22 && roll < 0.24) {
          if (rng() < 0.5) {
            // Low billboard then close high drone (rewards fast-fall into slide!)
            obstacles.push({
              id: id++, type: 'low', m, len: 3.0, h: 42,
              label: SIGN_LABELS[Math.floor(rng() * SIGN_LABELS.length)],
              color: rng() < 0.5 ? PAL.p1 : PAL.amber,
            });
            orbs.push({ id: id++, m: m + 1.5, yOff: 92 });
            m += 18 + (1 - progress) * 4;
            obstacles.push({
              id: id++, type: 'high', m, len: 4.8, h: 32, clearH: 38,
              color: PAL.p2,
            });
            orbs.push({ id: id++, m: m + 2.4, yOff: 18 });
          } else {
            // High drone then close low barrier (rewards jump-cancel out of slide!)
            obstacles.push({
              id: id++, type: 'high', m, len: 4.6, h: 32, clearH: 38,
              color: PAL.amber,
            });
            orbs.push({ id: id++, m: m + 2.2, yOff: 18 });
            m += 17.5 + (1 - progress) * 3.5;
            obstacles.push({
              id: id++, type: 'low', m, len: 2.8, h: 40,
              label: SIGN_LABELS[Math.floor(rng() * SIGN_LABELS.length)],
              color: PAL.p2,
            });
          }
        } else if (roll < 0.46) {
          // Neon signboard (jump)
          obstacles.push({
            id: id++, type: 'low', m, len: 2.9 + rng() * 1.4, h: 38 + rng() * 12,
            label: SIGN_LABELS[Math.floor(rng() * SIGN_LABELS.length)],
            color: rng() < 0.5 ? PAL.p1 : (rng() < 0.8 ? PAL.p2 : PAL.amber),
          });
          if (rng() < 0.65) orbs.push({ id: id++, m: m + 1.4, yOff: 88 });
        } else if (roll < 0.78) {
          // Security hover drone / laser beam (slide)
          obstacles.push({
            id: id++, type: 'high', m, len: 4.5 + rng() * 2.2, h: 34, clearH: 38,
            color: rng() < 0.5 ? PAL.p2 : PAL.amber,
          });
          if (rng() < 0.65) orbs.push({ id: id++, m: m + 2.4, yOff: 18 });
        } else {
          // Rooftop chasm gap (jump!)
          const gapLen = 7.2 + rng() * 3.0 + progress * 1.8;
          obstacles.push({
            id: id++, type: 'gap', m, len: gapLen, h: 0, color: PAL.p1,
          });
          orbs.push({ id: id++, m: m + gapLen * 0.5, yOff: 84 });
        }

        const spacing = lerp(28, 19, progress) + rng() * lerp(14, 7, progress);
        m += spacing;
      }

      return { obstacles, orbs };
    }

    function createRunner(id, color, glow) {
      return {
        id,
        color,
        glow,
        m: 0,
        speed: BASE_SPD,
        y: 0,        // height above roof (0 = on roof, negative = up, positive = fallen into gap)
        vy: 0,
        grounded: true,
        coyote: 0,
        jumpBuf: 0,
        slideBuf: 0,
        slideTimer: 0,
        slideHeldTime: 0,
        stumbleTimer: 0,
        invulnTimer: 0,
        fallen: false,
        streak: 0,
        maxStreak: 0,
        orbs: 0,
        finished: false,
        finishTime: 0,
        runPhase: 0,
        afterimages: [],
        particles: [],
        popups: [],
        clearedIds: new Set(),
        hitIds: new Set(),
        collectedOrbs: new Set(),
        shake: 0,
        flash: 0,
      };
    }

    function startRound(roundNum, seedBase) {
      const course = generateCourse(seedBase + roundNum * 7919);
      state.round = roundNum;
      state.phase = 'countdown'; // 'countdown' | 'racing' | 'roundover' | 'matchover'
      state.countdown = 2.4;
      state.lastCountBeep = 4;
      state.raceTime = 0;
      state.course = course;
      state.roundWinner = 0;
      state.hitStop = 0;
      state.lightning = 0;
      state.nextLightning = 2.5 + Math.random() * 4;
      state.p1 = createRunner(1, PAL.p1, PAL.p1Glow);
      state.p2 = createRunner(2, PAL.p2, PAL.p2Glow);
      ripples = [];
      ctx.reportState('playing');
      updateHud();
    }

    function resetMatch() {
      state = {
        scores: [0, 0],
        seedBase: Math.floor(Math.random() * 100000) + 100,
        round: 1,
        phase: 'countdown',
        matchWinner: 0,
        p1: null,
        p2: null,
        course: null,
      };
      ctx.reportScore(0);
      startRound(1, state.seedBase);
    }

    function updateHud() {
      if (!state || !state.p1) return;
      const m1 = Math.min(FINISH_M, Math.floor(state.p1.m));
      const m2 = Math.min(FINISH_M, Math.floor(state.p2.m));
      ctx.setHudInfo(`P1 ${state.scores[0]}:${state.scores[1]} P2 · 第${state.round}局(三局两胜) · P1 ${m1}m vs P2 ${m2}m`);
    }

    function addParticles(runner, x, y, count, color, spreadY = 140) {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 60 + Math.random() * 240;
        runner.particles.push({
          x, y,
          vx: Math.cos(ang) * spd - runner.speed * 2.2,
          vy: Math.sin(ang) * spreadY - 40,
          life: 0.25 + Math.random() * 0.35,
          maxLife: 0.6,
          r: 1.8 + Math.random() * 3,
          color,
        });
      }
    }

    function addPopup(runner, text, color) {
      runner.popups.push({ text, color, y: -74, life: 0.78, maxLife: 0.78 });
    }

    function triggerJump(runner) {
      if (state.phase !== 'racing' || runner.finished || runner.fallen) return;
      runner.jumpBuf = 0.14;
    }

    function triggerSlide(runner) {
      if (state.phase !== 'racing' || runner.finished || runner.fallen) return;
      if (!runner.grounded && runner.y < -8) {
        // Fast-fall slam straight into slide!
        runner.vy = Math.max(runner.vy, FAST_FALL_VEL);
        runner.slideBuf = 0.24;
        ctx.audio.playTone(320, 0.08, 'sawtooth', 0.18, 120);
      } else {
        runner.slideTimer = SLIDE_DUR;
        runner.slideBuf = 0;
        ctx.audio.playNoise(0.08, 0.2, 1200, 4800);
        addParticles(runner, 0, -4, 7, runner.color, 60);
      }
    }

    function updateRunner(runner, dt, slideHeld) {
      // Decay visual timers
      runner.shake = Math.max(0, runner.shake - dt * 28);
      runner.flash = Math.max(0, runner.flash - dt * 3.2);
      runner.stumbleTimer = Math.max(0, runner.stumbleTimer - dt);
      runner.invulnTimer = Math.max(0, runner.invulnTimer - dt);
      runner.jumpBuf = Math.max(0, runner.jumpBuf - dt);
      runner.slideBuf = Math.max(0, runner.slideBuf - dt);

      // Update particles & popups
      for (let i = runner.particles.length - 1; i >= 0; i--) {
        const p = runner.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 480 * dt;
        p.life -= dt;
        if (p.life <= 0) runner.particles.splice(i, 1);
      }
      for (let i = runner.popups.length - 1; i >= 0; i--) {
        const pp = runner.popups[i];
        pp.y -= 48 * dt;
        pp.life -= dt;
        if (pp.life <= 0) runner.popups.splice(i, 1);
      }
      for (let i = runner.afterimages.length - 1; i >= 0; i--) {
        runner.afterimages[i].alpha -= dt * 3.8;
        runner.afterimages[i].dx -= runner.speed * PX_PER_M * dt;
        if (runner.afterimages[i].alpha <= 0) runner.afterimages.splice(i, 1);
      }

      if (state.phase !== 'racing') {
        runner.runPhase += dt * 4;
        return;
      }

      if (runner.finished) {
        runner.speed = lerp(runner.speed, 10, dt * 3.2);
        runner.m += runner.speed * dt;
        runner.runPhase += dt * runner.speed * 0.28;
        return;
      }

      // Target speed scales with distance + combo streak
      const progress = clamp(runner.m / FINISH_M, 0, 1);
      const streakBonus = Math.min(runner.streak, 8) * 1.45;
      const targetSpd = clamp(BASE_SPD + progress * 12 + streakBonus, BASE_SPD, MAX_SPD);
      const accel = runner.stumbleTimer > 0 ? 4.5 : 11.5;
      runner.speed = lerp(runner.speed, runner.stumbleTimer > 0 ? BASE_SPD * 0.62 : targetSpd, clamp(dt * accel * 0.25, 0, 1));
      runner.m += runner.speed * dt;
      runner.runPhase += dt * runner.speed * 0.42;

      // Check if currently over a rooftop gap
      let overGap = null;
      for (const obs of state.course.obstacles) {
        if (obs.type === 'gap' && runner.m > obs.m + 0.5 && runner.m < obs.m + obs.len - 0.5) {
          overGap = obs;
          break;
        }
      }

      // Grounding & coyote time
      if (runner.grounded && overGap) {
        runner.grounded = false;
        runner.coyote = 0.11;
      } else if (runner.grounded) {
        runner.coyote = 0.11;
      } else {
        runner.coyote = Math.max(0, runner.coyote - dt);
      }

      // Execute buffered jump (even cancels slide!)
      if (runner.jumpBuf > 0 && (runner.grounded || runner.coyote > 0) && !runner.fallen) {
        runner.vy = JUMP_VEL;
        runner.grounded = false;
        runner.coyote = 0;
        runner.jumpBuf = 0;
        runner.slideTimer = 0;
        ctx.audio.sfx('jump', 'retro');
        addParticles(runner, 0, 0, 10, runner.color, 90);
      }

      // Slide timer handling (capped max hold to prevent infinite slide cheese)
      if (!slideHeld) runner.slideHeldTime = 0;
      if (runner.slideTimer > 0) {
        runner.slideTimer -= dt;
        if (slideHeld && runner.grounded && runner.slideHeldTime < 0.28) {
          runner.slideHeldTime += dt;
          runner.slideTimer = Math.max(runner.slideTimer, 0.05);
        }
        if (Math.random() < 0.55) {
          addParticles(runner, -10, -2, 1, runner.color, 35);
        }
      }

      // Vertical physics
      if (!runner.grounded) {
        runner.vy += GRAVITY * dt;
        runner.y += runner.vy * dt;
        if (!overGap && !runner.fallen && runner.y >= 0) {
          runner.y = 0;
          runner.vy = 0;
          runner.grounded = true;
          addParticles(runner, 0, 0, 8, PAL.white, 50);
          if (runner.slideBuf > 0 || slideHeld) {
            runner.slideTimer = SLIDE_DUR;
            runner.slideBuf = 0;
            ctx.audio.playNoise(0.08, 0.22, 1400, 5200);
          }
        }
        // Fallen into chasm -> grapple-recover onto next rooftop with penalty
        if (overGap && runner.y > 76) {
          runner.fallen = false;
          runner.m = overGap.m + overGap.len + 0.8;
          runner.y = -48;
          runner.vy = -120;
          runner.grounded = false;
          runner.speed = BASE_SPD * 0.52;
          runner.stumbleTimer = 0.72;
          runner.invulnTimer = 0.9;
          runner.streak = 0;
          runner.shake = 12;
          runner.flash = 0.85;
          ctx.audio.sfx('hit', 'retro');
          addPopup(runner, '抓钩拉回! -速度', PAL.amber);
          addParticles(runner, 0, -20, 16, PAL.amber, 160);
        }
      }

      // Overdrive afterimages
      if (runner.speed > 44 && Math.random() < 0.45) {
        runner.afterimages.push({
          dx: 0,
          y: runner.y,
          sliding: runner.slideTimer > 0,
          alpha: 0.48,
        });
      }

      // Player hitbox (relative to runner.m & roof y=0)
      const isSliding = runner.slideTimer > 0 && runner.grounded;
      const pTop = runner.y - (isSliding ? 24 : 54);
      const pBot = runner.y;
      const pHalfM = 0.75;

      // Collect orbs
      for (const orb of state.course.orbs) {
        if (runner.collectedOrbs.has(orb.id)) continue;
        if (Math.abs(orb.m - runner.m) < 1.9) {
          const orbY = -orb.yOff;
          if (orbY >= pTop - 16 && orbY <= pBot + 16) {
            runner.collectedOrbs.add(orb.id);
            runner.orbs += 1;
            runner.streak += 1;
            runner.maxStreak = Math.max(runner.maxStreak, runner.streak);
            runner.speed = Math.min(MAX_SPD, runner.speed + 3.2);
            ctx.audio.sfx('coin', 'retro');
            addParticles(runner, 0, orbY, 12, PAL.amber, 140);
            if (runner.streak % 3 === 0) {
              addPopup(runner, `⚡ 连击 x${runner.streak}`, runner.color);
            }
          }
        }
      }

      // Obstacle collisions & clean-clear bonuses
      for (const obs of state.course.obstacles) {
        if (obs.type === 'gap') {
          if (!runner.clearedIds.has(obs.id) && runner.m > obs.m + obs.len + 0.4 && runner.stumbleTimer <= 0) {
            runner.clearedIds.add(obs.id);
            runner.streak += 1;
            runner.maxStreak = Math.max(runner.maxStreak, runner.streak);
          }
          continue;
        }
        if (obs.m > runner.m + 4) break;
        if (obs.m + obs.len < runner.m - 2) {
          if (!runner.clearedIds.has(obs.id) && !runner.hitIds.has(obs.id)) {
            runner.clearedIds.add(obs.id);
            runner.streak += 1;
            runner.maxStreak = Math.max(runner.maxStreak, runner.streak);
            if (obs.type === 'high' && isSliding) {
              runner.speed = Math.min(MAX_SPD, runner.speed + 2.4);
              addPopup(runner, '贴地滑过 +加速', runner.color);
            }
          }
          continue;
        }

        if (runner.hitIds.has(obs.id) || runner.invulnTimer > 0) continue;

        const overlapX = runner.m + pHalfM > obs.m + 0.35 && runner.m - pHalfM < obs.m + obs.len - 0.35;
        if (!overlapX) continue;

        let hit = false;
        if (obs.type === 'low') {
          // Occupies roof y from -obs.h to 0
          if (pBot > -obs.h + 8) hit = true;
        } else if (obs.type === 'high') {
          // Drone/laser hovers from -(obs.clearH + obs.h) to -obs.clearH
          if (pTop < -obs.clearH + 4 && pBot > -(obs.clearH + obs.h)) hit = true;
        }

        if (hit) {
          runner.hitIds.add(obs.id);
          runner.speed = Math.max(18, runner.speed * 0.48);
          runner.stumbleTimer = 0.65;
          runner.invulnTimer = 0.72;
          runner.streak = 0;
          runner.shake = 14;
          runner.flash = 0.9;
          state.hitStop = 0.04;
          ctx.audio.sfx('hit', 'retro');
          addParticles(runner, 10, -28, 18, PAL.amber, 180);
          addPopup(runner, obs.type === 'high' ? '撞击无人机!' : '撞翻霓虹牌!', '#fb7185');
        }
      }

      // Finish line check!
      if (runner.m >= FINISH_M && !runner.finished) {
        runner.finished = true;
        runner.finishTime = state.raceTime;
        addParticles(runner, 0, -35, 32, runner.color, 220);
        if (state.roundWinner === 0) {
          state.roundWinner = runner.id;
          state.scores[runner.id - 1] += 1;
          ctx.audio.sfx('win', 'retro');
          ctx.reportScore(Math.max(state.scores[0], state.scores[1]) * 1000 + Math.max(0, Math.floor((40 - state.raceTime) * 20)));
          if (state.scores[runner.id - 1] >= WINS_NEEDED) {
            state.phase = 'matchover';
            state.matchWinner = runner.id;
            ctx.reportState('won');
          } else {
            state.phase = 'roundover';
          }
          updateHud();
        }
      }
    }

    function update(dt) {
      // Rain animation
      for (const r of rainDrops) {
        r.x -= r.spd * 0.28 * dt;
        r.y += r.spd * dt;
        if (r.y > H + 30) {
          r.y = -20;
          r.x = Math.random() * (W + 260);
        }
        if (r.x < -30) r.x += W + 260;
      }

      // Ambient lightning
      state.nextLightning -= dt;
      if (state.nextLightning <= 0) {
        state.lightning = 0.45 + Math.random() * 0.3;
        state.nextLightning = 4.5 + Math.random() * 6.5;
      }
      state.lightning = Math.max(0, state.lightning - dt * 2.8);

      // Puddle ripples
      if (Math.random() < 0.22) {
        ripples.push({ x: Math.random() * W, lane: Math.random() < 0.5 ? 0 : 1, r: 2, maxR: 12 + Math.random() * 14, life: 0.45 });
      }
      for (let i = ripples.length - 1; i >= 0; i--) {
        ripples[i].r += 28 * dt;
        ripples[i].life -= dt;
        if (ripples[i].life <= 0) ripples.splice(i, 1);
      }

      if (state.hitStop > 0) {
        state.hitStop -= dt;
        return;
      }

      if (state.phase === 'countdown') {
        state.countdown -= dt;
        const sec = Math.ceil(state.countdown);
        if (sec < state.lastCountBeep && sec >= 1) {
          state.lastCountBeep = sec;
          ctx.audio.playTone(sec === 1 ? 660 : 440, 0.11, 'triangle', 0.25);
        }
        if (state.countdown <= 0) {
          state.phase = 'racing';
          ctx.audio.playTone(880, 0.22, 'sawtooth', 0.28, 1180);
          addPopup(state.p1, '全速冲刺!', PAL.p1);
          addPopup(state.p2, '全速冲刺!', PAL.p2);
        }
      }

      if (state.phase === 'racing') {
        state.raceTime += dt;
        updateRunner(state.p1, dt, heldKeys.has('KeyS'));
        updateRunner(state.p2, dt, heldKeys.has('ArrowDown'));
        if (Math.floor(state.raceTime * 6) !== Math.floor((state.raceTime - dt) * 6)) {
          updateHud();
        }
      } else if (state.phase === 'roundover' || state.phase === 'matchover') {
        updateRunner(state.p1, dt * 0.45, false);
        updateRunner(state.p2, dt * 0.45, false);
      }
    }

    function drawSkyline(xOffset, laneTop, laneH, accent) {
      // Deep cyber night gradient
      const sky = c.createLinearGradient(0, laneTop, 0, laneTop + laneH);
      sky.addColorStop(0, '#070c18');
      sky.addColorStop(0.58, PAL.bg);
      sky.addColorStop(1, '#16213e');
      c.fillStyle = sky;
      c.fillRect(0, laneTop, W, laneH);

      // Subtle lightning sheet glow
      if (state.lightning > 0.02) {
        c.fillStyle = `rgba(186, 230, 253, ${state.lightning * 0.14})`;
        c.fillRect(0, laneTop, W, laneH);
      }

      // Far skyline parallax
      const roofY = laneTop + laneH * 0.78;
      const farShift = (xOffset * 0.12) % 2200;
      for (let rep = -1; rep <= 1; rep++) {
        for (const b of bgBuildings) {
          const bx = b.x - farShift + rep * 2200;
          if (bx + b.w < -20 || bx > W + 20) continue;
          const bh = Math.min(b.h * (laneH / 260), laneH * 0.62);
          const by = roofY - bh;
          c.fillStyle = '#0c1529';
          c.fillRect(bx, by, b.w, bh + 40);
          if (b.beacon) {
            c.fillStyle = b.accent;
            c.globalAlpha = 0.55 + Math.sin(performance.now() * 0.005 + b.winSeed) * 0.35;
            c.fillRect(bx + b.w * 0.5 - 1.5, by - 12, 3, 12);
            c.beginPath();
            c.arc(bx + b.w * 0.5, by - 13, 2.5, 0, Math.PI * 2);
            c.fill();
            c.globalAlpha = 1;
          }
          // Tiny lit windows
          c.fillStyle = 'rgba(148, 163, 184, 0.14)';
          for (let wy = by + 8; wy < roofY - 12; wy += 11) {
            for (let wx = bx + 6; wx < bx + b.w - 8; wx += 9) {
              if (((wx * 13 + wy * 7 + b.winSeed) & 7) < 2) {
                c.fillRect(wx, wy, 4, 5);
              }
            }
          }
        }
      }

      // Mid skyline with vertical glowing neon signs
      const midShift = (xOffset * 0.28) % 2600;
      for (let rep = -1; rep <= 1; rep++) {
        for (const b of midBuildings) {
          const bx = b.x - midShift + rep * 2600;
          if (bx + b.w < -40 || bx > W + 40) continue;
          const bh = Math.min(b.h * (laneH / 240), laneH * 0.46);
          const by = roofY - bh;
          c.fillStyle = '#091020';
          c.fillRect(bx, by, b.w, bh + 40);
          c.strokeStyle = 'rgba(56, 189, 248, 0.08)';
          c.lineWidth = 1;
          c.strokeRect(bx + 0.5, by + 0.5, b.w - 1, bh);

          if (b.sign) {
            const sx = b.signSide ? bx + b.w - 16 : bx + 4;
            const sy = by + 10;
            c.save();
            c.fillStyle = 'rgba(6, 10, 20, 0.86)';
            c.strokeStyle = b.signColor;
            c.shadowColor = b.signColor;
            c.shadowBlur = 8;
            c.lineWidth = 1.2;
            c.fillRect(sx, sy, 14, 34);
            c.strokeRect(sx, sy, 14, 34);
            c.fillStyle = b.signColor;
            c.font = 'bold 9px sans-serif';
            c.textAlign = 'center';
            c.textBaseline = 'middle';
            c.fillText(b.sign[0], sx + 7, sy + 10);
            c.fillText(b.sign[1] || '', sx + 7, sy + 24);
            c.restore();
          }
        }
      }

      // Atmospheric horizon mist glow
      const mist = c.createLinearGradient(0, roofY - 40, 0, roofY + 12);
      mist.addColorStop(0, 'rgba(12, 18, 34, 0)');
      mist.addColorStop(1, accent === PAL.p1 ? 'rgba(34, 211, 238, 0.11)' : 'rgba(251, 113, 133, 0.11)');
      c.fillStyle = mist;
      c.fillRect(0, roofY - 40, W, 52);
    }

    function drawRunnerSprite(x, roofY, runner, alpha = 1, overrideY = null, overrideSlide = null) {
      const rawY = overrideY !== null ? overrideY : runner.y;
      const visY = overrideY === null && ctx.smoothNet
        ? ctx.smoothNet(runner.id === 1 ? 'p1y' : 'p2y', rawY, 7.5, 180)
        : rawY;
      const y = roofY + visY;
      const sliding = overrideSlide !== null ? overrideSlide : (runner.slideTimer > 0 && runner.grounded);
      const inAir = !runner.grounded && overrideY === null;
      const ph = runner.runPhase;

      c.save();
      c.translate(x, y);
      c.globalAlpha = alpha * (runner.invulnTimer > 0 && Math.floor(performance.now() / 65) % 2 === 0 ? 0.45 : 1);

      // Wet rooftop reflection below feet
      if (alpha === 1 && y <= roofY + 2) {
        c.save();
        c.scale(1, -0.35);
        c.globalAlpha = 0.22;
        c.fillStyle = runner.color;
        c.beginPath();
        c.ellipse(0, 12, sliding ? 22 : 12, 16, 0, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }

      // Flowing neon scarf / ribbon trail
      c.strokeStyle = runner.color;
      c.shadowColor = runner.color;
      c.shadowBlur = 12;
      c.lineWidth = sliding ? 3.5 : 4;
      c.lineCap = 'round';
      c.beginPath();
      const neckX = sliding ? -6 : 2;
      const neckY = sliding ? -17 : -39;
      c.moveTo(neckX, neckY);
      const wave = Math.sin(ph * 1.4) * 5;
      c.quadraticCurveTo(neckX - 18, neckY - 4 + wave, neckX - 34, neckY + 4 - wave);
      c.stroke();

      c.shadowBlur = 8;
      c.strokeStyle = PAL.ink;
      c.fillStyle = PAL.ink;

      if (sliding) {
        // Sleek cyber knee-slide silhouette
        c.fillStyle = '#050914';
        c.strokeStyle = runner.color;
        c.lineWidth = 2.4;
        // Reclined torso
        c.beginPath();
        c.moveTo(-14, -14);
        c.lineTo(12, -5);
        c.lineTo(24, -7);
        c.stroke();
        // Body capsule
        c.lineWidth = 8;
        c.strokeStyle = '#070d1c';
        c.beginPath();
        c.moveTo(-12, -16);
        c.lineTo(6, -7);
        c.stroke();
        // Neon trim on leg & chest
        c.lineWidth = 2.5;
        c.strokeStyle = runner.color;
        c.beginPath();
        c.moveTo(-10, -17);
        c.lineTo(18, -5);
        c.stroke();
        // Head + glowing visor
        c.fillStyle = '#070d1c';
        c.beginPath();
        c.arc(-14, -22, 7.5, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = runner.color;
        c.lineWidth = 2;
        c.stroke();
        c.fillStyle = runner.color;
        c.fillRect(-12, -24, 7, 3);
      } else {
        // Upright running / mid-air parkour silhouette
        const lean = inAir ? 0.25 : 0.18;
        c.rotate(lean);

        const legSwing = inAir ? 0.65 : Math.sin(ph) * 0.9;
        const armSwing = inAir ? -0.8 : -Math.sin(ph) * 0.85;

        // Back leg
        c.strokeStyle = '#0b1428';
        c.lineWidth = 5.5;
        c.beginPath();
        c.moveTo(0, -24);
        c.lineTo(-Math.sin(legSwing) * 14, -11);
        c.lineTo(-Math.sin(legSwing) * 18 - 4, -1);
        c.stroke();

        // Front leg with neon cyber stripe
        c.strokeStyle = '#050a16';
        c.lineWidth = 6;
        c.beginPath();
        c.moveTo(0, -24);
        c.lineTo(Math.sin(legSwing) * 15, -11);
        c.lineTo(Math.sin(legSwing) * 19, -1);
        c.stroke();
        c.strokeStyle = runner.color;
        c.lineWidth = 1.8;
        c.stroke();

        // Torso
        c.fillStyle = '#050a16';
        c.beginPath();
        c.roundRect(-6, -42, 13, 21, 5);
        c.fill();
        c.strokeStyle = runner.color;
        c.lineWidth = 1.8;
        c.stroke();

        // Arms
        c.strokeStyle = runner.color;
        c.lineWidth = 3.2;
        c.beginPath();
        c.moveTo(2, -37);
        c.lineTo(Math.sin(armSwing) * 13 + 4, -27);
        c.stroke();

        // Head + glowing cyber visor
        c.fillStyle = '#050a16';
        c.beginPath();
        c.arc(2, -49, 7.5, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = runner.color;
        c.lineWidth = 1.8;
        c.stroke();
        c.fillStyle = runner.color;
        c.fillRect(3, -51, 7, 3.2);
      }

      c.restore();
    }

    function drawLane(runner, laneTop, laneH, label, keysHint) {
      c.save();
      c.beginPath();
      c.rect(0, laneTop, W, laneH);
      c.clip();

      const shakeX = runner.shake > 0 ? (Math.random() - 0.5) * runner.shake : 0;
      const shakeY = runner.shake > 0 ? (Math.random() - 0.5) * runner.shake * 0.6 : 0;
      c.translate(shakeX, shakeY);

      const runnerScreenX = Math.max(108, W * 0.2);
      const roofY = laneTop + laneH * 0.78;
      const visM = ctx.smoothNet ? ctx.smoothNet(runner.id === 1 ? 'p1x' : 'p2x', runner.m, 6.8, 200) : runner.m;
      const worldX = visM * PX_PER_M;

      drawSkyline(worldX, laneTop, laneH, runner.color);

      // Draw continuous wet rooftop surface with gaps cut out
      const visStartM = visM - runnerScreenX / PX_PER_M - 4;
      const visEndM = visM + (W - runnerScreenX) / PX_PER_M + 8;

      const gaps = state.course.obstacles.filter(
        (o) => o.type === 'gap' && o.m + o.len > visStartM && o.m < visEndM
      );

      // Build rooftop solid segments
      let segStart = -40;
      const drawRoofSegment = (x1, x2) => {
        if (x2 <= x1) return;
        const rw = x2 - x1;
        // Dark building roof body
        const rg = c.createLinearGradient(0, roofY, 0, laneTop + laneH);
        rg.addColorStop(0, '#101a33');
        rg.addColorStop(0.18, PAL.roof);
        rg.addColorStop(1, '#03060d');
        c.fillStyle = rg;
        c.fillRect(x1, roofY, rw, laneTop + laneH - roofY + 20);

        // Glowing wet neon top edge
        c.fillStyle = runner.color;
        c.globalAlpha = 0.65;
        c.fillRect(x1, roofY, rw, 2.5);
        c.globalAlpha = 1;

        // Subtle roof concrete seams & water specular strips
        c.strokeStyle = 'rgba(148, 163, 184, 0.12)';
        c.lineWidth = 1;
        const firstSeam = Math.floor((worldX + x1 - runnerScreenX) / 90) * 90;
        for (let wx = firstSeam; wx < worldX + x2 - runnerScreenX + 90; wx += 90) {
          const sx = runnerScreenX + (wx - worldX);
          if (sx > x1 + 4 && sx < x2 - 4) {
            c.beginPath();
            c.moveTo(sx, roofY + 3);
            c.lineTo(sx - 12, laneTop + laneH);
            c.stroke();
          }
        }
      };

      for (const g of gaps) {
        const gx1 = runnerScreenX + (g.m - visM) * PX_PER_M;
        const gx2 = runnerScreenX + (g.m + g.len - visM) * PX_PER_M;
        drawRoofSegment(segStart, gx1);

        // Hazard warning strips at chasm edges
        c.fillStyle = PAL.amber;
        c.fillRect(gx1 - 8, roofY, 8, 5);
        c.fillRect(gx2, roofY, 8, 5);

        // Abyss vertical mist glow
        const abyss = c.createLinearGradient(0, roofY, 0, laneTop + laneH);
        abyss.addColorStop(0, 'rgba(34, 211, 238, 0.08)');
        abyss.addColorStop(1, 'rgba(251, 113, 133, 0.16)');
        c.fillStyle = abyss;
        c.fillRect(gx1, roofY, gx2 - gx1, laneTop + laneH - roofY);

        segStart = gx2;
      }
      drawRoofSegment(segStart, W + 40);

      // Puddle ripples on rooftop
      const laneIdx = runner.id === 1 ? 0 : 1;
      c.strokeStyle = runner.color;
      c.lineWidth = 1;
      for (const rp of ripples) {
        if (rp.lane !== laneIdx) continue;
        c.globalAlpha = (rp.life / 0.45) * 0.35;
        c.beginPath();
        c.ellipse(rp.x, roofY + 7, rp.r, rp.r * 0.28, 0, 0, Math.PI * 2);
        c.stroke();
      }
      c.globalAlpha = 1;

      // Finish line holographic gate at 1000m
      const finX = runnerScreenX + (FINISH_M - visM) * PX_PER_M;
      if (finX > -60 && finX < W + 80) {
        c.save();
        c.strokeStyle = PAL.amber;
        c.shadowColor = PAL.amber;
        c.shadowBlur = 16;
        c.lineWidth = 4;
        c.beginPath();
        c.moveTo(finX, roofY);
        c.lineTo(finX, roofY - 125);
        c.stroke();
        // Checkered neon banner
        for (let r = 0; r < 3; r++) {
          for (let col = 0; col < 5; col++) {
            c.fillStyle = (r + col) % 2 === 0 ? PAL.amber : PAL.ink;
            c.fillRect(finX - 24 + col * 10, roofY - 126 + r * 8, 10, 8);
          }
        }
        c.fillStyle = PAL.white;
        c.font = 'bold 11px monospace';
        c.textAlign = 'center';
        c.fillText('1000M FINISH', finX, roofY - 134);
        c.restore();
      }

      // Draw data orbs
      const now = performance.now() * 0.006;
      for (const orb of state.course.orbs) {
        if (runner.collectedOrbs.has(orb.id)) continue;
        if (orb.m < visStartM || orb.m > visEndM) continue;
        const ox = runnerScreenX + (orb.m - visM) * PX_PER_M;
        const oy = roofY - orb.yOff + Math.sin(now + orb.id) * 4;
        c.save();
        c.translate(ox, oy);
        c.rotate(Math.PI / 4);
        c.fillStyle = PAL.amber;
        c.shadowColor = PAL.amber;
        c.shadowBlur = 12;
        c.fillRect(-5.5, -5.5, 11, 11);
        c.fillStyle = '#fffbeb';
        c.fillRect(-2.5, -2.5, 5, 5);
        c.restore();
      }

      // Draw obstacles
      for (const obs of state.course.obstacles) {
        if (obs.type === 'gap') continue;
        if (obs.m + obs.len < visStartM || obs.m > visEndM) continue;
        const ox = runnerScreenX + (obs.m - visM) * PX_PER_M;
        const ow = obs.len * PX_PER_M;

        if (obs.type === 'low') {
          // Neon signboard hurdle
          c.save();
          // Metal stand legs
          c.fillStyle = '#1e293b';
          c.fillRect(ox + 4, roofY - 10, 4, 10);
          c.fillRect(ox + ow - 8, roofY - 10, 4, 10);
          // Signboard box
          c.fillStyle = '#090f20';
          c.strokeStyle = obs.color;
          c.shadowColor = obs.color;
          c.shadowBlur = 12;
          c.lineWidth = 2.4;
          c.beginPath();
          c.roundRect(ox, roofY - obs.h, ow, obs.h - 6, 4);
          c.fill();
          c.stroke();
          // Glowing neon label
          c.fillStyle = obs.color;
          c.font = 'bold 13px sans-serif';
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.fillText(obs.label || '霓虹', ox + ow * 0.5, roofY - obs.h * 0.5 - 2);
          // Wet reflection on roof
          c.shadowBlur = 0;
          c.globalAlpha = 0.24;
          c.fillStyle = obs.color;
          c.fillRect(ox + 2, roofY + 3, ow - 4, 7);
          c.restore();
        } else if (obs.type === 'high') {
          // Hover security drone + sweeping beam
          const botY = roofY - obs.clearH;
          const topY = botY - obs.h;
          const bob = Math.sin(now * 1.4 + obs.id) * 2.5;
          c.save();
          // Danger scan cone below drone (shows slide clearance zone!)
          const cone = c.createLinearGradient(0, botY, 0, roofY);
          cone.addColorStop(0, 'rgba(251, 113, 133, 0.24)');
          cone.addColorStop(1, 'rgba(251, 113, 133, 0.03)');
          c.fillStyle = cone;
          c.fillRect(ox + 3, botY + bob, ow - 6, obs.clearH - bob);

          // Drone chassis
          c.fillStyle = '#0b1224';
          c.strokeStyle = obs.color;
          c.shadowColor = obs.color;
          c.shadowBlur = 12;
          c.lineWidth = 2.2;
          c.beginPath();
          c.roundRect(ox, topY + bob, ow, obs.h, 8);
          c.fill();
          c.stroke();

          // Red/amber scanning eye + rotor lines
          c.fillStyle = obs.color;
          c.fillRect(ox + 6, botY - 8 + bob, ow - 12, 3.5);
          c.fillStyle = '#fff';
          c.beginPath();
          c.arc(ox + 10, topY + obs.h * 0.45 + bob, 3.5, 0, Math.PI * 2);
          c.fill();

          // "SLIDE" down-chevron indicator
          c.shadowBlur = 0;
          c.fillStyle = 'rgba(255,255,255,0.65)';
          c.font = 'bold 10px monospace';
          c.textAlign = 'center';
          c.fillText('▼ SLIDE', ox + ow * 0.5, topY - 6 + bob);
          c.restore();
        }
      }

      // Draw runner afterimages (overdrive trail)
      for (const ai of runner.afterimages) {
        drawRunnerSprite(runnerScreenX + ai.dx, roofY, runner, ai.alpha * 0.55, ai.y, ai.sliding);
      }

      // Draw runner
      drawRunnerSprite(runnerScreenX, roofY, runner, 1);

      // Draw runner particles
      for (const p of runner.particles) {
        c.save();
        c.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        c.fillStyle = p.color;
        c.shadowColor = p.color;
        c.shadowBlur = 6;
        c.beginPath();
        c.arc(runnerScreenX + p.x, roofY + p.y, p.r, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }

      // Floating callout popups
      for (const pp of runner.popups) {
        c.save();
        c.globalAlpha = clamp(pp.life / pp.maxLife, 0, 1);
        c.fillStyle = pp.color;
        c.font = 'bold 13px sans-serif';
        c.textAlign = 'center';
        c.shadowColor = '#000';
        c.shadowBlur = 6;
        c.fillText(pp.text, runnerScreenX + 12, roofY + pp.y);
        c.restore();
      }

      // Rain streaks inside lane
      c.strokeStyle = 'rgba(186, 230, 253, 0.32)';
      c.lineWidth = 1.1;
      c.beginPath();
      for (const r of rainDrops) {
        if (r.y < laneTop - 25 || r.y > laneTop + laneH + 25) continue;
        c.moveTo(r.x, r.y);
        c.lineTo(r.x - r.len * 0.28, r.y + r.len);
      }
      c.stroke();

      // Impact red glitch flash
      if (runner.flash > 0.02) {
        c.fillStyle = `rgba(251, 113, 133, ${runner.flash * 0.22})`;
        c.fillRect(0, laneTop, W, laneH);
      }

      // Lane Corner HUD Badge (Player, Speed, Streak, Keycaps)
      const pad = 12;
      c.save();
      c.fillStyle = 'rgba(7, 11, 21, 0.78)';
      c.strokeStyle = runner.color;
      c.lineWidth = 1.5;
      c.beginPath();
      c.roundRect(pad, laneTop + pad, 178, 36, 8);
      c.fill();
      c.stroke();

      c.fillStyle = runner.color;
      c.font = 'bold 13px monospace';
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(label, pad + 10, laneTop + pad + 18);

      c.fillStyle = PAL.white;
      c.font = 'bold 13px monospace';
      c.fillText(`${Math.min(FINISH_M, Math.floor(runner.m))}m`, pad + 62, laneTop + pad + 18);

      c.fillStyle = runner.speed > 45 ? PAL.amber : '#94a3b8';
      c.font = 'bold 11px monospace';
      c.fillText(`${Math.round(runner.speed * 3.6)}km/h`, pad + 114, laneTop + pad + 18);

      // Streak pill
      if (runner.streak >= 2) {
        c.fillStyle = runner.color;
        c.font = 'bold 12px monospace';
        c.fillText(`COMBO x${runner.streak}`, pad + 188, laneTop + pad + 18);
      }

      // Interactive keycap hints on right
      const k1Held = runner.id === 1 ? heldKeys.has('KeyW') : heldKeys.has('ArrowUp');
      const k2Held = runner.id === 1 ? heldKeys.has('KeyS') : heldKeys.has('ArrowDown');
      drawKeycap(W - 146, laneTop + pad + 4, keysHint[0], '跳', k1Held, runner.color);
      drawKeycap(W - 76, laneTop + pad + 4, keysHint[1], '滑', k2Held, runner.color);

      c.restore();
      c.restore();
    }

    function drawKeycap(x, y, keyText, actText, active, accent) {
      c.save();
      c.fillStyle = active ? accent : 'rgba(12, 18, 34, 0.85)';
      c.strokeStyle = active ? PAL.white : accent;
      c.lineWidth = 1.4;
      c.beginPath();
      c.roundRect(x, y, 62, 26, 6);
      c.fill();
      c.stroke();
      c.fillStyle = active ? PAL.ink : PAL.white;
      c.font = 'bold 11px monospace';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(`${keyText} ${actText}`, x + 31, y + 13.5);
      c.restore();
    }

    function drawDividerBar(divY, divH) {
      c.save();
      c.fillStyle = '#050914';
      c.fillRect(0, divY, W, divH);

      // Neon top & bottom borders
      c.fillStyle = PAL.p1;
      c.fillRect(0, divY, W, 2);
      c.fillStyle = PAL.p2;
      c.fillRect(0, divY + divH - 2, W, 2);

      // Left: Match score badge
      c.fillStyle = PAL.p1;
      c.font = 'bold 13px monospace';
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(`P1 ★${state.scores[0]}`, 14, divY + divH * 0.5);

      c.fillStyle = '#64748b';
      c.fillText('VS', 70, divY + divH * 0.5);

      c.fillStyle = PAL.p2;
      c.fillText(`★${state.scores[1]} P2`, 96, divY + divH * 0.5);

      // Center: Live 0m -> 1000m race progress bar
      const barX = 170;
      const barW = Math.max(120, W - 300);
      const barY = divY + divH * 0.5;

      c.strokeStyle = '#1e293b';
      c.lineWidth = 6;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(barX, barY);
      c.lineTo(barX + barW, barY);
      c.stroke();

      // Quarter markers
      c.fillStyle = '#475569';
      for (const frac of [0.25, 0.5, 0.75, 1]) {
        c.fillRect(barX + barW * frac - 1, barY - 6, 2, 12);
      }

      // P1 & P2 markers
      const p1x = barX + clamp(state.p1.m / FINISH_M, 0, 1) * barW;
      const p2x = barX + clamp(state.p2.m / FINISH_M, 0, 1) * barW;

      c.fillStyle = PAL.p1;
      c.shadowColor = PAL.p1;
      c.shadowBlur = 8;
      c.beginPath();
      c.arc(p1x, barY - 4, 5.5, 0, Math.PI * 2);
      c.fill();

      c.fillStyle = PAL.p2;
      c.shadowColor = PAL.p2;
      c.beginPath();
      c.arc(p2x, barY + 4, 5.5, 0, Math.PI * 2);
      c.fill();
      c.shadowBlur = 0;

      // Right: Round & Timer
      c.fillStyle = PAL.amber;
      c.font = 'bold 12px monospace';
      c.textAlign = 'right';
      c.fillText(`R${state.round}/${WINS_NEEDED * 2 - 1} · ${state.raceTime.toFixed(1)}s`, W - 14, barY);

      c.restore();
    }

    function drawButton(rect, label, accent, isHover) {
      c.save();
      c.fillStyle = isHover ? accent : 'rgba(12, 18, 34, 0.92)';
      c.strokeStyle = accent;
      c.shadowColor = accent;
      c.shadowBlur = isHover ? 18 : 10;
      c.lineWidth = 2.2;
      c.beginPath();
      c.roundRect(rect.x, rect.y, rect.w, rect.h, 10);
      c.fill();
      c.stroke();
      c.shadowBlur = 0;
      c.fillStyle = isHover ? PAL.ink : PAL.white;
      c.font = 'bold 15px sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(label, rect.x + rect.w * 0.5, rect.y + rect.h * 0.5);
      c.restore();
    }

    function drawOverlay() {
      if (state.phase === 'countdown') {
        const sec = Math.max(1, Math.ceil(state.countdown));
        const frac = state.countdown - Math.floor(state.countdown);
        const scale = 1 + frac * 0.35;
        c.save();
        c.translate(W * 0.5, H * 0.5);
        c.scale(scale, scale);
        c.fillStyle = 'rgba(7, 11, 21, 0.78)';
        c.strokeStyle = sec === 1 ? PAL.amber : PAL.p1;
        c.shadowColor = sec === 1 ? PAL.amber : PAL.p1;
        c.shadowBlur = 20;
        c.lineWidth = 3;
        c.beginPath();
        c.arc(0, 0, 44, 0, Math.PI * 2);
        c.fill();
        c.stroke();
        c.fillStyle = PAL.white;
        c.font = 'bold 42px monospace';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(String(sec), 0, 2);
        c.restore();
        return;
      }

      if (state.phase === 'roundover' || state.phase === 'matchover') {
        const isMatch = state.phase === 'matchover';
        const winId = isMatch ? state.matchWinner : state.roundWinner;
        const winColor = winId === 1 ? PAL.p1 : PAL.p2;
        const winner = winId === 1 ? state.p1 : state.p2;
        const loser = winId === 1 ? state.p2 : state.p1;

        c.save();
        c.fillStyle = 'rgba(4, 7, 16, 0.76)';
        c.fillRect(0, 0, W, H);

        const cw = Math.min(430, W - 40);
        const ch = isMatch ? 245 : 220;
        const cx = (W - cw) * 0.5;
        const cy = (H - ch) * 0.5;

        c.fillStyle = '#0c1222';
        c.strokeStyle = winColor;
        c.shadowColor = winColor;
        c.shadowBlur = 24;
        c.lineWidth = 3;
        c.beginPath();
        c.roundRect(cx, cy, cw, ch, 16);
        c.fill();
        c.stroke();
        c.shadowBlur = 0;

        c.fillStyle = winColor;
        c.font = 'bold 26px sans-serif';
        c.textAlign = 'center';
        c.fillText(isMatch ? `🏆 P${winId} 夺得雨夜屋顶冠军!` : `⚡ P${winId} 率先冲过 1000M!`, W * 0.5, cy + 44);

        c.fillStyle = PAL.white;
        c.font = 'bold 16px monospace';
        c.fillText(`比分  P1  ${state.scores[0]} : ${state.scores[1]}  P2`, W * 0.5, cy + 82);

        c.fillStyle = '#cbd5e1';
        c.font = '13px monospace';
        c.fillText(
          `胜者用时 ${winner.finishTime.toFixed(2)}s · 最高连击 x${winner.maxStreak} · 对手冲刺 ${Math.floor(loser.m)}m`,
          W * 0.5,
          cy + 116
        );

        const bw = 200, bh = 42;
        if (isMatch) {
          rematchBtn = { x: W * 0.5 - bw * 0.5, y: cy + ch - 68, w: bw, h: bh };
          roundBtn = { x: 0, y: 0, w: 0, h: 0 };
          drawButton(rematchBtn, '再来一局 (空格/回车)', winColor, hoveredBtn === 'rematch');
        } else {
          roundBtn = { x: W * 0.5 - bw * 0.5, y: cy + ch - 68, w: bw, h: bh };
          rematchBtn = { x: 0, y: 0, w: 0, h: 0 };
          drawButton(roundBtn, '下一回合 (空格/回车)', winColor, hoveredBtn === 'round');
        }
        c.restore();
      }
    }

    function render() {
      c.clearRect(0, 0, W, H);
      const divH = 38;
      const laneH = (H - divH) * 0.5;
      drawLane(state.p1, 0, laneH, 'P1', ['W', 'S']);
      drawLane(state.p2, laneH + divH, laneH, 'P2', ['↑', '↓']);
      drawDividerBar(laneH, divH);
      drawOverlay();
    }

    // Input handling (strictly e.code so IME/CapsLock never breaks 2P!)
    ctx.onKey((e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      heldKeys.add(e.code);
      if (e.repeat) return;

      if (state.phase === 'roundover' && (e.code === 'Space' || e.code === 'Enter')) {
        ctx.audio.sfx('click', 'retro');
        startRound(state.round + 1, state.seedBase);
        return;
      }
      if (state.phase === 'matchover' && (e.code === 'Space' || e.code === 'Enter')) {
        ctx.audio.sfx('click', 'retro');
        resetMatch();
        return;
      }

      if (e.code === 'KeyW') triggerJump(state.p1);
      else if (e.code === 'KeyS') triggerSlide(state.p1);
      else if (e.code === 'ArrowUp') triggerJump(state.p2);
      else if (e.code === 'ArrowDown') triggerSlide(state.p2);
    }, 'keydown');

    ctx.onKey((e) => {
      heldKeys.delete(e.code);
    }, 'keyup');

    function getCanvasPt(e) {
      const r = view.canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    }

    function hitRect(pt, r) {
      return r.w > 0 && pt.x >= r.x && pt.x <= r.x + r.w && pt.y >= r.y && pt.y <= r.y + r.h;
    }

    const onMove = (e) => {
      const pt = getCanvasPt(e);
      if (hitRect(pt, rematchBtn)) hoveredBtn = 'rematch';
      else if (hitRect(pt, roundBtn)) hoveredBtn = 'round';
      else hoveredBtn = '';
      view.canvas.style.cursor = hoveredBtn ? 'pointer' : 'default';
    };

    const onClick = (e) => {
      const pt = getCanvasPt(e);
      if (state.phase === 'matchover' && hitRect(pt, rematchBtn)) {
        ctx.audio.sfx('click', 'retro');
        resetMatch();
      } else if (state.phase === 'roundover' && hitRect(pt, roundBtn)) {
        ctx.audio.sfx('click', 'retro');
        startRound(state.round + 1, state.seedBase);
      }
    };

    view.canvas.addEventListener('mousemove', onMove);
    view.canvas.addEventListener('click', onClick);
    ctx.addCleanup(() => {
      view.canvas.removeEventListener('mousemove', onMove);
      view.canvas.removeEventListener('click', onClick);
    });

    ctx.onResize(() => {
      const sz = view.resize();
      W = sz.w;
      H = sz.h;
    });

    initBackdrop();
    resetMatch();

    ctx.raf((dt) => {
      update(dt);
      render();
    });

    return {
      destroy() {},
      restart() {
        resetMatch();
      },
    };
  },
};
