// p024 - 双人古典击剑决斗 (2P Classical Fencing)
// Visual Style: 凡尔赛古典击剑厅 (古典与桌游 / Versailles Classical Salle d'Armes)
// Palette: ['#f4efe6', '#991b1b', '#1e3a5f']

export default {
  id: 'p024',
  mount(container, ctx) {
    const { clamp, lerp, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;

    const PAL = {
      ivory: '#f4efe6',
      ivoryLight: '#faf7f1',
      ivoryDark: '#e4dac7',
      crimson: '#991b1b',
      crimsonBright: '#dc2626',
      crimsonGlow: '#fca5a5',
      navy: '#1e3a5f',
      navyBright: '#2563eb',
      navyGlow: '#93c5fd',
      gold: '#b88a3b',
      goldBright: '#eab308',
      goldPale: '#f5e4b8',
      woodLight: '#9e7c58',
      woodMid: '#7c5d3e',
      woodDark: '#4f3823',
      ink: '#1f1a17',
      inkSoft: '#5c5045',
      steel: '#e2e8f0',
      steelDark: '#64748b',
      white: '#ffffff',
    };

    const DEFAULT_TARGET_SCORE = 5;
    function getTargetScore() {
      const cfg = ctx.getCustomScoreConfig?.();
      return cfg && cfg.targetScore > 0 ? cfg.targetScore : DEFAULT_TARGET_SCORE;
    }
    const PISTE_MIN = 84;
    const PISTE_MAX = 916;
    const PISTE_CENTER = 500;
    const MIN_SEPARATION = 66;
    const LUNGE_REACH = 148;
    const RIPOSTE_REACH = 166;
    const PARRY_CATCH_RANGE = 168;

    const heldKeys = new Set();
    let sparks = [];
    let dustMotes = [];
    let stepPuffs = [];
    let callouts = [];
    let rematchRect = { x: 0, y: 0, w: 0, h: 0 };

    // Logical-to-screen mapping for the 1000-wide Versailles hall
    const viewMap = { ox: 0, scale: 1, floorY: 0 };
    function computeViewMap() {
      const sidePad = Math.max(16, W * 0.03);
      viewMap.scale = (W - sidePad * 2) / 1000;
      viewMap.ox = sidePad;
      viewMap.floorY = H * 0.74;
    }

    function toX(lx) {
      return viewMap.ox + lx * viewMap.scale;
    }

    function initDustMotes() {
      dustMotes = [];
      for (let i = 0; i < 34; i++) {
        dustMotes.push({
          x: Math.random() * W,
          y: Math.random() * H * 0.78,
          r: 1 + Math.random() * 2,
          vy: -4 - Math.random() * 8,
          vx: 3 + Math.random() * 7,
          phase: Math.random() * Math.PI * 2,
          alpha: 0.16 + Math.random() * 0.28,
        });
      }
    }

    function makeFencer(id, dir, startX, name, color, brightColor) {
      return {
        id,
        dir, // +1 faces right, -1 faces left
        x: startX,
        vx: 0,
        name,
        color,
        brightColor,
        score: 0,
        parries: 0,
        ripostes: 0,
        // Combat state machine: 'idle' | 'lungeStart' | 'lungeActive' | 'lungeRec' | 'parryActive' | 'parryRec' | 'stagger' | 'hit'
        state: 'idle',
        stateTimer: 0,
        stateDur: 0,
        lungeStartedAt: 0,
        isRiposte: false,
        riposteWindow: 0,
        bladeFlex: 0,
        bladeTipOffset: 0,
        stepPhase: 0,
        lungeExtend: 0, // 0..1 smooth visual lunge extension
        guardLift: 0,   // 0..1 smooth visual parry raise
        hitFlash: 0,
      };
    }

    let state = null;

    function resetMatch() {
      sparks = [];
      stepPuffs = [];
      callouts = [];
      state = {
        phase: 'intro', // 'intro' | 'fight' | 'touch' | 'matchover'
        round: 1,
        introTimer: 1.05,
        touchTimer: 0,
        hitStop: 0,
        shake: 0,
        lampWinner: 0, // 0, 1, 2
        touchLabel: '',
        touchSub: '',
        winner: 0,
        exchangeTimer: 0,
        longestExchange: 0,
        time: 0,
        p1: makeFencer(1, 1, 340, 'P1 红缨剑士', PAL.crimson, PAL.crimsonBright),
        p2: makeFencer(2, -1, 660, 'P2 蓝缎剑士', PAL.navy, PAL.navyBright),
      };
      computeViewMap();
      ctx.reportState('playing');
      ctx.reportScore(0);
      updateHud();
      ctx.audio.sfx('bell', 'default');
    }

    function resetRound() {
      sparks = [];
      stepPuffs = [];
      const resetOne = (f, startX) => {
        f.x = startX;
        f.vx = 0;
        f.state = 'idle';
        f.stateTimer = 0;
        f.stateDur = 0;
        f.isRiposte = false;
        f.riposteWindow = 0;
        f.bladeFlex = 0;
        f.lungeExtend = 0;
        f.guardLift = 0;
        f.hitFlash = 0;
      };
      resetOne(state.p1, 340);
      resetOne(state.p2, 660);
      state.round += 1;
      state.phase = 'intro';
      state.introTimer = 0.78;
      state.lampWinner = 0;
      state.exchangeTimer = 0;
      updateHud();
      ctx.audio.sfx('click', 'wood');
    }

    function updateHud() {
      if (!state) return;
      ctx.setHudInfo(`P1 ${state.p1.score} : ${state.p2.score} P2 · 第${state.round}剑 (先得${getTargetScore()}剑夺冠)`);
    }

    function addCallout(text, lx, yOff, color = PAL.ink, dur = 1.1) {
      callouts.push({ text, lx, yOff, color, life: dur, maxLife: dur });
    }

    function spawnSparks(lx, yOff, count, color = PAL.goldBright, speed = 260) {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = speed * (0.35 + Math.random() * 0.95);
        sparks.push({
          lx,
          yOff,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 65,
          len: 5 + Math.random() * 9,
          life: 0.22 + Math.random() * 0.28,
          maxLife: 0.5,
          color,
        });
      }
    }

    function spawnFootPuff(lx, dir) {
      for (let i = 0; i < 4; i++) {
        stepPuffs.push({
          lx: lx - dir * (6 + Math.random() * 10),
          yOff: -3 - Math.random() * 4,
          vx: -dir * (25 + Math.random() * 45),
          vy: -12 - Math.random() * 24,
          r: 3 + Math.random() * 4,
          life: 0.26 + Math.random() * 0.18,
          maxLife: 0.44,
        });
      }
    }

    // ---- Synthesized Versailles Fencing Audio ----
    function playFoilWhoosh(isRiposte = false) {
      ctx.audio.playNoise(0.08, isRiposte ? 0.26 : 0.18, 1600, 5800);
      ctx.audio.playTone(isRiposte ? 680 : 480, 0.085, 'triangle', 0.14, isRiposte ? 1180 : 280);
    }

    function playFoilClang(heavy = true) {
      ctx.audio.playTone(1760 + Math.random() * 180, heavy ? 0.26 : 0.15, 'triangle', 0.3, 1480);
      ctx.audio.playTone(2680 + Math.random() * 240, heavy ? 0.22 : 0.12, 'sine', 0.2, 2320);
      ctx.audio.playNoise(0.055, 0.28, 2200, 7200);
    }

    function playTouchBuzzer() {
      ctx.audio.playTone(880, 0.16, 'triangle', 0.32);
      ctx.audio.playTone(1320, 0.24, 'sine', 0.24);
      ctx.audio.playNoise(0.06, 0.2, 900, 3200);
    }

    // ---- Combat Actions ----
    function triggerLunge(f) {
      if (state.phase !== 'fight') return;
      if (f.state !== 'idle') return;
      const riposte = f.riposteWindow > 0;
      f.isRiposte = riposte;
      f.riposteWindow = 0;
      f.state = 'lungeStart';
      f.stateDur = riposte ? 0.048 : 0.095;
      f.stateTimer = f.stateDur;
      playFoilWhoosh(riposte);
      spawnFootPuff(f.x, f.dir);
      if (riposte) {
        f.ripostes += 1;
        addCallout('反击突刺!', f.x + f.dir * 34, -124, PAL.gold, 0.85);
      }
    }

    function triggerParry(f) {
      if (state.phase !== 'fight') return;
      if (f.state !== 'idle') return;
      f.state = 'parryActive';
      f.stateDur = 0.24;
      f.stateTimer = f.stateDur;
      f.vx *= 0.25;
      ctx.audio.playTone(1120, 0.055, 'sine', 0.11, 1420);
    }

    function scoreTouch(attacker, defender) {
      attacker.score += 1;
      defender.state = 'hit';
      defender.stateTimer = 0.7;
      defender.hitFlash = 1;
      defender.vx = attacker.dir * 190;
      attacker.bladeFlex = 1;
      state.lampWinner = attacker.id;
      state.touchSimTick = ctx.getSimTick ? ctx.getSimTick() : 0;
      state.hitStop = 0.13;
      state.shake = 10;
      state.phase = 'touch';
      state.touchTimer = 1.65;
      if (state.exchangeTimer > state.longestExchange) {
        state.longestExchange = state.exchangeTimer;
      }

      const hitLx = defender.x - attacker.dir * 16;
      spawnSparks(hitLx, -78, 22, attacker.brightColor, 310);
      spawnSparks(hitLx, -78, 12, PAL.goldBright, 220);
      if (ctx.onTickConfirmed) {
        ctx.onTickConfirmed(state.touchSimTick, () => playTouchBuzzer());
      } else {
        playTouchBuzzer();
      }

      state.touchLabel = attacker.isRiposte ? 'RIPOSTE! 格挡反杀!' : 'TOUCHÉ! 精准刺中!';
      state.touchSub = `${attacker.name} 得一剑 (${state.p1.score} : ${state.p2.score})`;
      addCallout(attacker.isRiposte ? '反杀得剑!' : 'TOUCHÉ!', hitLx, -135, attacker.color, 1.3);

      ctx.reportScore(Math.max(state.p1.score, state.p2.score));
      updateHud();

      if (attacker.score >= getTargetScore()) {
        state.touchTimer = 1.35;
      }
    }

    function handleParrySuccess(attacker, defender) {
      defender.parries += 1;
      defender.state = 'idle';
      defender.stateTimer = 0;
      defender.riposteWindow = 0.68;
      defender.vx = -attacker.dir * 40;

      attacker.state = 'stagger';
      attacker.stateDur = 0.62;
      attacker.stateTimer = attacker.stateDur;
      attacker.vx = -attacker.dir * 270;
      attacker.bladeFlex = -0.9;

      const clashLx = (attacker.x + defender.x) * 0.5;
      spawnSparks(clashLx, -82, 24, PAL.goldBright, 320);
      spawnSparks(clashLx, -82, 10, PAL.white, 240);
      playFoilClang(true);
      state.hitStop = 0.095;
      state.shake = 8.5;

      addCallout('PARADE! 完美格挡!', clashLx, -142, PAL.gold, 1.05);
      addCallout('硬直!', attacker.x, -118, PAL.crimson, 0.85);
    }

    function handleBladeClash(a, b) {
      const midLx = (a.x + b.x) * 0.5;
      a.state = 'lungeRec';
      a.stateDur = 0.2;
      a.stateTimer = 0.2;
      a.vx = -a.dir * 280;
      b.state = 'lungeRec';
      b.stateDur = 0.2;
      b.stateTimer = 0.2;
      b.vx = -b.dir * 280;
      spawnSparks(midLx, -80, 20, PAL.white, 290);
      spawnSparks(midLx, -80, 12, PAL.goldBright, 220);
      playFoilClang(false);
      state.hitStop = 0.065;
      state.shake = 6;
      addCallout('CLASH! 剑锋相交!', midLx, -138, PAL.ink, 0.9);
    }

    function updateFencer(f, dt, leftCode, rightCode) {
      f.riposteWindow = Math.max(0, f.riposteWindow - dt);
      f.hitFlash = Math.max(0, f.hitFlash - dt * 2.5);
      f.bladeFlex *= Math.pow(0.08, dt);

      if (f.state === 'idle') {
        const moveLeft = heldKeys.has(leftCode);
        const moveRight = heldKeys.has(rightCode);
        let moveDir = 0;
        if (moveLeft && !moveRight) moveDir = -1;
        else if (moveRight && !moveLeft) moveDir = 1;

        if (moveDir !== 0 && state.phase === 'fight') {
          const isAdvancing = moveDir === f.dir;
          const spd = isAdvancing ? 235 : 258;
          f.vx = lerp(f.vx, moveDir * spd, clamp(dt * 18, 0, 1));
          const prevSin = Math.sin(f.stepPhase);
          f.stepPhase += dt * 13;
          if (prevSin < 0 && Math.sin(f.stepPhase) >= 0) {
            spawnFootPuff(f.x, moveDir);
          }
        } else {
          f.vx *= Math.pow(0.001, dt);
        }
        f.lungeExtend = lerp(f.lungeExtend, 0, clamp(dt * 14, 0, 1));
        f.guardLift = lerp(f.guardLift, 0, clamp(dt * 14, 0, 1));
      } else {
        f.stateTimer -= dt;
        if (f.state === 'lungeStart') {
          f.vx *= Math.pow(0.04, dt);
          f.lungeExtend = lerp(f.lungeExtend, -0.22, clamp(dt * 24, 0, 1));
          f.guardLift = lerp(f.guardLift, 0, clamp(dt * 20, 0, 1));
          if (f.stateTimer <= 0) {
            f.state = 'lungeActive';
            f.stateDur = 0.135;
            f.stateTimer = f.stateDur;
            f.lungeStartedAt = state.time;
            f.vx = f.dir * (f.isRiposte ? 640 : 545);
          }
        } else if (f.state === 'lungeActive') {
          f.vx *= Math.pow(0.05, dt);
          f.lungeExtend = lerp(f.lungeExtend, 1, clamp(dt * 34, 0, 1));
          if (f.stateTimer <= 0) {
            f.state = 'lungeRec';
            f.stateDur = 0.255;
            f.stateTimer = f.stateDur;
          }
        } else if (f.state === 'lungeRec') {
          f.vx *= Math.pow(0.008, dt);
          f.lungeExtend = lerp(f.lungeExtend, 0.25, clamp(dt * 8, 0, 1));
          if (f.stateTimer <= 0) {
            f.state = 'idle';
            f.isRiposte = false;
          }
        } else if (f.state === 'parryActive') {
          f.vx *= Math.pow(0.02, dt);
          f.guardLift = lerp(f.guardLift, 1, clamp(dt * 30, 0, 1));
          f.lungeExtend = lerp(f.lungeExtend, 0, clamp(dt * 18, 0, 1));
          if (f.stateTimer <= 0) {
            f.state = 'parryRec';
            f.stateDur = 0.27;
            f.stateTimer = f.stateDur;
          }
        } else if (f.state === 'parryRec') {
          f.vx *= Math.pow(0.02, dt);
          f.guardLift = lerp(f.guardLift, 0.25, clamp(dt * 9, 0, 1));
          if (f.stateTimer <= 0) {
            f.state = 'idle';
          }
        } else if (f.state === 'stagger') {
          f.vx *= Math.pow(0.04, dt);
          f.lungeExtend = lerp(f.lungeExtend, -0.35, clamp(dt * 12, 0, 1));
          f.guardLift = lerp(f.guardLift, 0, clamp(dt * 14, 0, 1));
          if (f.stateTimer <= 0) {
            f.state = 'idle';
            f.isRiposte = false;
          }
        } else if (f.state === 'hit') {
          f.vx *= Math.pow(0.03, dt);
          f.lungeExtend = lerp(f.lungeExtend, -0.4, clamp(dt * 10, 0, 1));
        }
      }

      f.x += f.vx * dt;
      f.x = clamp(f.x, PISTE_MIN, PISTE_MAX);
    }

    function resolveCombat() {
      const p1 = state.p1;
      const p2 = state.p2;
      const d = p2.x - p1.x;

      const p1Active = p1.state === 'lungeActive';
      const p2Active = p2.state === 'lungeActive';
      const p1Reach = p1.isRiposte ? RIPOSTE_REACH : LUNGE_REACH;
      const p2Reach = p2.isRiposte ? RIPOSTE_REACH : LUNGE_REACH;

      // Both lunging simultaneously?
      if (p1Active && p2Active) {
        if (d <= Math.max(p1Reach, p2Reach) + 18) {
          const diff = p1.lungeStartedAt - p2.lungeStartedAt;
          if (Math.abs(diff) < 0.045) {
            handleBladeClash(p1, p2);
            return;
          }
          if (diff < 0 && d <= p1Reach) {
            scoreTouch(p1, p2);
            return;
          }
          if (diff > 0 && d <= p2Reach) {
            scoreTouch(p2, p1);
            return;
          }
        }
      }

      // P1 attacking P2
      if (p1Active) {
        if (p2.state === 'parryActive' && d <= PARRY_CATCH_RANGE) {
          handleParrySuccess(p1, p2);
          return;
        }
        if (d <= p1Reach) {
          scoreTouch(p1, p2);
          return;
        }
      }

      // P2 attacking P1
      if (p2Active) {
        if (p1.state === 'parryActive' && d <= PARRY_CATCH_RANGE) {
          handleParrySuccess(p2, p1);
          return;
        }
        if (d <= p2Reach) {
          scoreTouch(p2, p1);
          return;
        }
      }
    }

    function update(dt) {
      state.time += dt;

      // Ambient golden Versailles dust motes
      for (const m of dustMotes) {
        m.x += (m.vx + Math.sin(state.time * 0.9 + m.phase) * 4) * dt;
        m.y += m.vy * dt;
        if (m.y < -6) { m.y = H * 0.78; m.x = Math.random() * W; }
        if (m.x > W + 6) m.x = -6;
      }

      // Sparks & step puffs
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.lx += s.vx * dt;
        s.yOff += s.vy * dt;
        s.vy += 420 * dt;
        s.life -= dt;
        if (s.life <= 0) sparks.splice(i, 1);
      }
      for (let i = stepPuffs.length - 1; i >= 0; i--) {
        const p = stepPuffs[i];
        p.lx += p.vx * dt;
        p.yOff += p.vy * dt;
        p.r += 7 * dt;
        p.life -= dt;
        if (p.life <= 0) stepPuffs.splice(i, 1);
      }
      for (let i = callouts.length - 1; i >= 0; i--) {
        callouts[i].yOff -= 22 * dt;
        callouts[i].life -= dt;
        if (callouts[i].life <= 0) callouts.splice(i, 1);
      }

      state.shake = Math.max(0, state.shake - dt * 32);

      if (state.hitStop > 0) {
        state.hitStop -= dt;
        return;
      }

      if (state.phase === 'intro') {
        state.introTimer -= dt;
        if (state.introTimer <= 0) {
          state.phase = 'fight';
          addCallout('ALLEZ! 开始!', PISTE_CENTER, -165, PAL.gold, 0.75);
          ctx.audio.sfx('bell', 'wood');
        }
        return;
      }

      if (state.phase === 'fight') {
        state.exchangeTimer += dt;
        updateFencer(state.p1, dt, 'KeyA', 'KeyD');
        updateFencer(state.p2, dt, 'ArrowLeft', 'ArrowRight');

        // Prevent fencers from passing through each other
        if (state.p2.x - state.p1.x < MIN_SEPARATION) {
          const mid = (state.p1.x + state.p2.x) * 0.5;
          state.p1.x = clamp(mid - MIN_SEPARATION * 0.5, PISTE_MIN, PISTE_MAX - MIN_SEPARATION);
          state.p2.x = clamp(state.p1.x + MIN_SEPARATION, PISTE_MIN + MIN_SEPARATION, PISTE_MAX);
        }

        resolveCombat();
      } else if (state.phase === 'touch') {
        // Gentle slow-mo settle during touch banner
        updateFencer(state.p1, dt * 0.35, '__none', '__none');
        updateFencer(state.p2, dt * 0.35, '__none', '__none');
        state.touchTimer -= dt;
        if (state.touchTimer <= 0) {
          if (state.p1.score >= getTargetScore() || state.p2.score >= getTargetScore()) {
            state.phase = 'matchover';
            state.winner = state.p1.score >= getTargetScore() ? 1 : 2;
            ctx.reportState('won');
            ctx.reportScore(Math.max(state.p1.score, state.p2.score));
            ctx.audio.sfx('win', 'default');
          } else {
            resetRound();
          }
        }
      }
    }

    // ---- Drawing Helpers ----

    function drawRoundRect(x, y, w, h, r) {
      c.beginPath();
      c.moveTo(x + r, y);
      c.lineTo(x + w - r, y);
      c.quadraticCurveTo(x + w, y, x + w, y + r);
      c.lineTo(x + w, y + h - r);
      c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      c.lineTo(x + r, y + h);
      c.quadraticCurveTo(x, y + h, x, y + h - r);
      c.lineTo(x, y + r);
      c.quadraticCurveTo(x, y, x + r, y);
      c.closePath();
    }

    function drawVersaillesHall() {
      const fy = viewMap.floorY;

      // Warm parchment-ivory classical palace wall
      const wallGrad = c.createLinearGradient(0, 0, 0, fy);
      wallGrad.addColorStop(0, '#ebe3d3');
      wallGrad.addColorStop(0.55, PAL.ivory);
      wallGrad.addColorStop(1, '#e6dcc8');
      c.fillStyle = wallGrad;
      c.fillRect(0, 0, W, fy);

      // Tall arched Versailles French windows (3 grand arches)
      const archCount = 3;
      const archSpan = W / (archCount + 0.5);
      const archW = Math.min(130, archSpan * 0.52);
      const archTop = H * 0.16;
      const archBot = fy - 24;

      for (let i = 0; i < archCount; i++) {
        const cx = W * (0.22 + i * 0.28);
        c.save();
        // Arched recess
        c.beginPath();
        c.moveTo(cx - archW / 2, archBot);
        c.lineTo(cx - archW / 2, archTop + archW / 2);
        c.arc(cx, archTop + archW / 2, archW / 2, Math.PI, 0, false);
        c.lineTo(cx + archW / 2, archBot);
        c.closePath();

        const winGrad = c.createLinearGradient(cx, archTop, cx, archBot);
        winGrad.addColorStop(0, '#fffcf2');
        winGrad.addColorStop(0.6, '#f8eed4');
        winGrad.addColorStop(1, '#ede0c0');
        c.fillStyle = winGrad;
        c.fill();

        // Gilded Baroque arch molding
        c.strokeStyle = 'rgba(184, 138, 59, 0.55)';
        c.lineWidth = 3;
        c.stroke();

        // French muntin grid lines inside window
        c.clip();
        c.strokeStyle = 'rgba(184, 138, 59, 0.28)';
        c.lineWidth = 1.5;
        c.beginPath();
        c.moveTo(cx, archTop);
        c.lineTo(cx, archBot);
        for (let wy = archTop + archW * 0.5; wy < archBot; wy += 42) {
          c.moveTo(cx - archW / 2, wy);
          c.lineTo(cx + archW / 2, wy);
        }
        c.stroke();
        c.restore();

        // Angled golden afternoon sunbeam spilling onto the hall floor
        c.save();
        const beamGrad = c.createLinearGradient(cx, archTop, cx + 110, fy + 40);
        beamGrad.addColorStop(0, 'rgba(255, 244, 210, 0.26)');
        beamGrad.addColorStop(0.7, 'rgba(250, 232, 180, 0.10)');
        beamGrad.addColorStop(1, 'rgba(250, 232, 180, 0)');
        c.fillStyle = beamGrad;
        c.beginPath();
        c.moveTo(cx - archW * 0.42, archTop + 20);
        c.lineTo(cx + archW * 0.42, archTop + 20);
        c.lineTo(cx + archW * 0.95, fy + 26);
        c.lineTo(cx - archW * 0.05, fy + 26);
        c.closePath();
        c.fill();
        c.restore();
      }

      // Classical boiserie wall paneling & gilded wainscoting dado rail
      const dadoY = fy - Math.min(72, H * 0.13);
      c.fillStyle = 'rgba(184, 138, 59, 0.11)';
      c.fillRect(0, dadoY, W, fy - dadoY);
      c.strokeStyle = 'rgba(184, 138, 59, 0.5)';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(0, dadoY);
      c.lineTo(W, dadoY);
      c.stroke();

      // Subtle classical drapery banners on far left (Crimson) & far right (Navy)
      const drawBanner = (bx, color) => {
        c.save();
        c.fillStyle = color;
        c.globalAlpha = 0.82;
        c.beginPath();
        c.moveTo(bx - 16, 76);
        c.lineTo(bx + 16, 76);
        c.lineTo(bx + 16, 174);
        c.lineTo(bx, 192);
        c.lineTo(bx - 16, 174);
        c.closePath();
        c.fill();
        c.globalAlpha = 1;
        c.strokeStyle = PAL.gold;
        c.lineWidth = 1.8;
        c.stroke();
        // Fleur-de-lis / diamond emblem
        c.fillStyle = PAL.goldPale;
        c.beginPath();
        c.moveTo(bx, 118);
        c.lineTo(bx + 7, 130);
        c.lineTo(bx, 142);
        c.lineTo(bx - 7, 130);
        c.closePath();
        c.fill();
        c.restore();
      };
      drawBanner(32, PAL.crimson);
      drawBanner(W - 32, PAL.navy);

      // Polished walnut herringbone parquet floor
      const floorGrad = c.createLinearGradient(0, fy, 0, H);
      floorGrad.addColorStop(0, '#8d6c49');
      floorGrad.addColorStop(0.28, '#755638');
      floorGrad.addColorStop(1, '#4c3520');
      c.fillStyle = floorGrad;
      c.fillRect(0, fy, W, H - fy);

      // Perspective parquet plank lines
      c.strokeStyle = 'rgba(42, 24, 10, 0.25)';
      c.lineWidth = 1;
      for (let i = -8; i <= 8; i++) {
        c.beginPath();
        c.moveTo(W / 2 + i * 56, fy);
        c.lineTo(W / 2 + i * 115, H);
        c.stroke();
      }
      for (let py = fy + 16; py < H; py += 20) {
        c.beginPath();
        c.moveTo(0, py);
        c.lineTo(W, py);
        c.stroke();
      }

      // Ceremonial Fencing Piste (metallic-woven ivory & gold runner strip)
      const pLeft = toX(PISTE_MIN - 24);
      const pRight = toX(PISTE_MAX + 24);
      const stripTop = fy - 4;
      const stripH = 26;
      const stripGrad = c.createLinearGradient(pLeft, stripTop, pRight, stripTop);
      stripGrad.addColorStop(0, 'rgba(153, 27, 27, 0.42)');
      stripGrad.addColorStop(0.11, '#dfd4be');
      stripGrad.addColorStop(0.5, '#ede4d2');
      stripGrad.addColorStop(0.89, '#dfd4be');
      stripGrad.addColorStop(1, 'rgba(30, 58, 95, 0.42)');
      c.fillStyle = stripGrad;
      c.fillRect(pLeft, stripTop, pRight - pLeft, stripH);

      c.strokeStyle = PAL.gold;
      c.lineWidth = 2;
      c.strokeRect(pLeft, stripTop, pRight - pLeft, stripH);

      // Piste markings: Center line & En-Garde lines
      const drawMark = (lx, thick, col) => {
        const sx = toX(lx);
        c.strokeStyle = col;
        c.lineWidth = thick;
        c.beginPath();
        c.moveTo(sx, stripTop);
        c.lineTo(sx, stripTop + stripH);
        c.stroke();
      };
      drawMark(PISTE_CENTER, 2.5, PAL.gold);
      drawMark(340, 2, PAL.crimson);
      drawMark(660, 2, PAL.navy);
      drawMark(150, 1.5, 'rgba(153, 27, 27, 0.55)');
      drawMark(850, 1.5, 'rgba(30, 58, 95, 0.55)');

      // Ornate brass end stanchions at both ends of the piste
      for (const endLx of [PISTE_MIN - 24, PISTE_MAX + 24]) {
        const sx = toX(endLx);
        c.strokeStyle = PAL.gold;
        c.lineWidth = 3;
        c.beginPath();
        c.moveTo(sx, fy + 6);
        c.lineTo(sx, fy - 44);
        c.stroke();
        c.fillStyle = PAL.goldBright;
        c.beginPath();
        c.arc(sx, fy - 46, 5, 0, Math.PI * 2);
        c.fill();
      }

      // Drifting golden dust motes in sunlight
      for (const m of dustMotes) {
        c.fillStyle = `rgba(255, 245, 210, ${m.alpha})`;
        c.beginPath();
        c.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        c.fill();
      }
    }

    function drawFencer(f) {
      const s = clamp(viewMap.scale * 1.05, 0.65, 1.25);
      const visLx = ctx.smoothNet ? ctx.smoothNet(f.id === 1 ? 'p1x' : 'p2x', f.x, 5.9, 190) : f.x;
      const sx = toX(visLx);
      const fy = viewMap.floorY + 8;
      const d = f.dir;

      c.save();
      c.translate(sx, fy);

      // Floor reflection & soft shadow
      c.fillStyle = 'rgba(31, 26, 23, 0.28)';
      c.beginPath();
      c.ellipse(d * f.lungeExtend * 14 * s, 2, (34 + Math.abs(f.lungeExtend) * 16) * s, 7 * s, 0, 0, Math.PI * 2);
      c.fill();

      // Riposte golden aura when parry counter window is open!
      if (f.riposteWindow > 0) {
        const pulse = 0.65 + Math.sin(state.time * 24) * 0.35;
        c.strokeStyle = `rgba(234, 179, 8, ${0.75 * pulse})`;
        c.lineWidth = 3 * s;
        c.beginPath();
        c.ellipse(0, -58 * s, 34 * s, 58 * s, 0, 0, Math.PI * 2);
        c.stroke();
      }

      const bob = f.state === 'idle' ? Math.abs(Math.sin(f.stepPhase)) * 3.5 * s : 0;
      const lunge = f.lungeExtend;
      const staggerTilt = f.state === 'stagger' ? -d * 0.24 : f.state === 'hit' ? -d * 0.32 : d * lunge * 0.18;

      // Hip & torso coordinates
      const hipX = d * lunge * 16 * s;
      const hipY = (-44 + Math.max(0, lunge) * 9 - bob) * s;
      const shX = hipX + Math.sin(staggerTilt) * 34 * s;
      const shY = hipY - Math.cos(staggerTilt) * 34 * s;

      // Back leg
      const backFootX = (-26 - Math.max(0, lunge) * 16) * d * s;
      const backKneeX = lerp(hipX, backFootX, 0.55) - d * 5 * s;
      const backKneeY = lerp(hipY, 0, 0.52) - 4 * s;
      // Front leg
      const frontFootX = (24 + Math.max(0, lunge) * 30) * d * s;
      const frontKneeX = lerp(hipX, frontFootX, 0.52) + d * (8 + Math.max(0, lunge) * 6) * s;
      const frontKneeY = lerp(hipY, 0, 0.48) - 2 * s;

      const drawLeg = (kx, ky, fx, dark) => {
        c.strokeStyle = dark ? '#d9d0be' : PAL.ivoryLight;
        c.lineWidth = 9.5 * s;
        c.lineCap = 'round';
        c.lineJoin = 'round';
        c.beginPath();
        c.moveTo(hipX, hipY);
        c.lineTo(kx, ky);
        c.lineTo(fx, -4 * s);
        c.stroke();
        // Fencing sock trim
        c.strokeStyle = f.color;
        c.lineWidth = 9.5 * s;
        c.beginPath();
        c.moveTo(lerp(kx, fx, 0.55), lerp(ky, -4 * s, 0.55));
        c.lineTo(fx, -4 * s);
        c.stroke();
        // Leather shoe
        c.fillStyle = PAL.ink;
        c.beginPath();
        c.ellipse(fx + d * 4 * s, -2 * s, 8 * s, 3.8 * s, 0, 0, Math.PI * 2);
        c.fill();
      };

      drawLeg(backKneeX, backKneeY, backFootX, true);
      drawLeg(frontKneeX, frontKneeY, frontFootX, false);

      // Trailing balance arm (classic high curve)
      const backElbowX = shX - d * (18 + Math.max(0, lunge) * 12) * s;
      const backElbowY = shY - (6 + Math.max(0, lunge) * 10) * s;
      const backHandX = backElbowX - d * 12 * s;
      const backHandY = backElbowY - 14 * s;
      c.strokeStyle = '#e5ddce';
      c.lineWidth = 7 * s;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(shX, shY + 2 * s);
      c.lineTo(backElbowX, backElbowY);
      c.lineTo(backHandX, backHandY);
      c.stroke();

      // Quilted Classical Fencing Jacket (Torso)
      c.save();
      c.translate((hipX + shX) * 0.5, (hipY + shY) * 0.5);
      c.rotate(staggerTilt);
      drawRoundRect(-12 * s, -20 * s, 24 * s, 40 * s, 9 * s);
      c.fillStyle = f.hitFlash > 0.2 ? PAL.crimsonGlow : PAL.ivoryLight;
      c.fill();
      c.strokeStyle = PAL.ink;
      c.lineWidth = 1.6 * s;
      c.stroke();

      // Team Sash / Plastron Emblem
      c.fillStyle = f.color;
      c.beginPath();
      c.moveTo(-11 * s, -15 * s);
      c.lineTo(11 * s, -15 * s);
      c.lineTo(11 * s, 10 * s);
      c.lineTo(0, 17 * s);
      c.lineTo(-11 * s, 10 * s);
      c.closePath();
      c.fill();
      // Gold filigree stripe
      c.strokeStyle = PAL.goldBright;
      c.lineWidth = 1.4 * s;
      c.beginPath();
      c.moveTo(0, -14 * s);
      c.lineTo(0, 14 * s);
      c.stroke();
      c.restore();

      // Fencing Mask (Head)
      const headX = shX + d * 2 * s;
      const headY = shY - 16 * s;
      // Collar bib
      c.fillStyle = f.color;
      c.beginPath();
      c.ellipse(shX, shY - 2 * s, 10 * s, 6 * s, 0, 0, Math.PI * 2);
      c.fill();
      // Helmet shell
      c.fillStyle = '#2d2a28';
      c.beginPath();
      c.ellipse(headX, headY, 12.5 * s, 14.5 * s, d * 0.12, 0, Math.PI * 2);
      c.fill();
      // Wire mesh face highlight
      c.fillStyle = '#4a4643';
      c.beginPath();
      c.ellipse(headX + d * 3 * s, headY - 1 * s, 7.5 * s, 10 * s, d * 0.1, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = f.color;
      c.lineWidth = 2.2 * s;
      c.beginPath();
      c.arc(headX, headY, 13 * s, d > 0 ? Math.PI * 0.75 : -Math.PI * 0.25, d > 0 ? Math.PI * 1.45 : Math.PI * 0.45);
      c.stroke();

      // Stagger spinning gold stars above mask
      if (f.state === 'stagger') {
        for (let i = 0; i < 3; i++) {
          const a = state.time * 9 + (i * Math.PI * 2) / 3;
          const starX = headX + Math.cos(a) * 18 * s;
          const starY = headY - 22 * s + Math.sin(a) * 5 * s;
          c.fillStyle = PAL.goldBright;
          c.beginPath();
          c.arc(starX, starY, 3.2 * s, 0, Math.PI * 2);
          c.fill();
        }
      }

      // Sword Arm & Classical Foil
      const armReach = (26 + lunge * 24 - f.guardLift * 6) * s;
      const handX = shX + d * armReach;
      const handY = shY + (4 - f.guardLift * 14 - (f.state === 'stagger' ? 18 : 0)) * s;
      const elbowX = lerp(shX, handX, 0.48);
      const elbowY = lerp(shY, handY, 0.5) + (1 - Math.max(0, lunge)) * 7 * s;

      c.strokeStyle = PAL.ivoryLight;
      c.lineWidth = 7.5 * s;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(shX, shY + 2 * s);
      c.lineTo(elbowX, elbowY);
      c.lineTo(handX, handY);
      c.stroke();
      // Glove cuff
      c.fillStyle = f.color;
      c.beginPath();
      c.arc(handX, handY, 4.5 * s, 0, Math.PI * 2);
      c.fill();

      // Blade tip calculation
      const baseBladeLen = (f.isRiposte && f.state === 'lungeActive' ? 114 : 96) * s;
      let bladeAng = -0.04;
      if (f.state === 'lungeStart') bladeAng = 0.14;
      else if (f.state === 'lungeActive') bladeAng = 0;
      else if (f.state === 'parryActive') bladeAng = -0.78;
      else if (f.state === 'parryRec') bladeAng = 0.25;
      else if (f.state === 'stagger') bladeAng = -1.25;
      else if (f.state === 'hit') bladeAng = 0.65;

      const tipX = handX + d * Math.cos(bladeAng) * baseBladeLen;
      const tipY = handY + Math.sin(bladeAng) * baseBladeLen;
      const midX = (handX + tipX) * 0.5;
      const midY = (handY + tipY) * 0.5 - f.bladeFlex * 24 * s;

      // Bell guard (gilded brass cup)
      c.fillStyle = PAL.gold;
      c.strokeStyle = PAL.ink;
      c.lineWidth = 1.2 * s;
      c.beginPath();
      c.ellipse(handX + d * 5 * s, handY, 3.8 * s, 9.5 * s, d * bladeAng, 0, Math.PI * 2);
      c.fill();
      c.stroke();

      // Lunge motion streak trail
      if (f.state === 'lungeActive') {
        const trailGrad = c.createLinearGradient(handX - d * 34 * s, handY, tipX, tipY);
        trailGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
        trailGrad.addColorStop(1, f.isRiposte ? 'rgba(234, 179, 8, 0.72)' : 'rgba(255, 255, 255, 0.65)');
        c.strokeStyle = trailGrad;
        c.lineWidth = (f.isRiposte ? 7 : 4.5) * s;
        c.beginPath();
        c.moveTo(handX - d * 28 * s, handY);
        c.lineTo(tipX, tipY);
        c.stroke();
      }

      // Defensive Parry Arc Crescent!
      if (f.state === 'parryActive') {
        c.save();
        c.strokeStyle = PAL.goldBright;
        c.lineWidth = 4 * s;
        c.beginPath();
        c.arc(handX + d * 12 * s, handY - 8 * s, 38 * s, d > 0 ? -1.05 : Math.PI - 0.55, d > 0 ? 0.55 : Math.PI + 1.05);
        c.stroke();
        c.strokeStyle = 'rgba(255, 255, 255, 0.7)';
        c.lineWidth = 2 * s;
        c.stroke();
        c.restore();
      }

      // Flexible steel foil blade
      c.strokeStyle = PAL.ink;
      c.lineWidth = 3.2 * s;
      c.beginPath();
      c.moveTo(handX + d * 6 * s, handY);
      c.quadraticCurveTo(midX, midY, tipX, tipY);
      c.stroke();

      c.strokeStyle = f.isRiposte ? PAL.goldBright : PAL.steel;
      c.lineWidth = 1.8 * s;
      c.beginPath();
      c.moveTo(handX + d * 6 * s, handY);
      c.quadraticCurveTo(midX, midY, tipX, tipY);
      c.stroke();

      // Startup telegraph gleam at foil tip
      if (f.state === 'lungeStart') {
        c.fillStyle = f.isRiposte ? PAL.goldBright : PAL.white;
        c.beginPath();
        c.arc(tipX, tipY, 5.5 * s, 0, Math.PI * 2);
        c.fill();
      }

      // State mini status label above fencer
      if (f.riposteWindow > 0) {
        c.fillStyle = PAL.gold;
        c.font = `900 ${Math.round(12 * s)}px "PingFang SC", Georgia, serif`;
        c.textAlign = 'center';
        c.fillText('⚡ 反击时机!', 0, -116 * s);
      } else if (f.state === 'parryRec') {
        c.fillStyle = PAL.inkSoft;
        c.font = `700 ${Math.round(11 * s)}px "PingFang SC", Georgia, serif`;
        c.textAlign = 'center';
        c.fillText('破绽', 0, -110 * s);
      }

      c.restore();
    }

    function drawScoreboard() {
      const bw = Math.min(540, W - 28);
      const bh = 62;
      const bx = (W - bw) / 2;
      const by = 10;

      c.save();
      c.shadowColor = 'rgba(31, 26, 23, 0.22)';
      c.shadowBlur = 14;
      drawRoundRect(bx, by, bw, bh, 10);
      c.fillStyle = PAL.ivoryLight;
      c.fill();
      c.shadowColor = 'transparent';
      c.strokeStyle = PAL.gold;
      c.lineWidth = 2.4;
      c.stroke();

      // Inner filigree frame
      drawRoundRect(bx + 4, by + 4, bw - 8, bh - 8, 7);
      c.strokeStyle = 'rgba(184, 138, 59, 0.38)';
      c.lineWidth = 1;
      c.stroke();

      const midX = W / 2;

      // Electric Fencing Touch Lamps (left = P1 crimson, right = P2 navy)
      const drawLamp = (lx, color, bright, lit) => {
        c.save();
        drawRoundRect(lx - 18, by + 13, 36, 36, 6);
        c.fillStyle = lit ? bright : 'rgba(31, 26, 23, 0.1)';
        c.fill();
        c.strokeStyle = lit ? PAL.goldBright : 'rgba(184, 138, 59, 0.45)';
        c.lineWidth = lit ? 2.5 : 1.2;
        c.stroke();
        if (lit) {
          c.shadowColor = bright;
          c.shadowBlur = 16;
          c.fillStyle = PAL.white;
          c.beginPath();
          c.arc(lx, by + 31, 7, 0, Math.PI * 2);
          c.fill();
        }
        c.restore();
      };
      const unconfTouch = state.phase === 'touch' && ctx.isTickUnconfirmed && ctx.isTickUnconfirmed(state.touchSimTick || 0, 2);
      drawLamp(midX - 42, PAL.crimson, PAL.crimsonBright, !unconfTouch && state.lampWinner === 1);
      drawLamp(midX + 42, PAL.navy, PAL.navyBright, !unconfTouch && state.lampWinner === 2);

      // Center crest
      c.fillStyle = PAL.ink;
      c.font = '700 11px Georgia, "Times New Roman", serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('BO9', midX, by + 23);
      c.fillStyle = PAL.gold;
      c.font = '900 13px Georgia, serif';
      c.fillText(`第${state.round}剑`, midX, by + 40);

      // Player Names & 5 Touch Pips
      const drawSide = (isLeft, f) => {
        const edgeX = isLeft ? bx + 16 : bx + bw - 16;
        c.textAlign = isLeft ? 'left' : 'right';
        c.fillStyle = f.color;
        c.font = '900 14px "PingFang SC", Georgia, serif';
        c.fillText(`${f.name}  ${f.score}`, edgeX, by + 22);

        // 5 score pips
        for (let i = 0; i < Math.min(10, getTargetScore()); i++) {
          const px = isLeft ? edgeX + 7 + i * 20 : edgeX - 7 - i * 20;
          const py = by + 44;
          const filled = i < f.score;
          c.beginPath();
          c.arc(px, py, 6, 0, Math.PI * 2);
          c.fillStyle = filled ? f.color : 'rgba(31, 26, 23, 0.12)';
          c.fill();
          c.strokeStyle = filled ? PAL.goldBright : 'rgba(184, 138, 59, 0.5)';
          c.lineWidth = 1.4;
          c.stroke();
        }
      };

      drawSide(true, state.p1);
      drawSide(false, state.p2);
      c.restore();
    }

    function drawControlsFooter() {
      const y = H - 24;
      c.save();
      c.fillStyle = 'rgba(31, 26, 23, 0.55)';
      c.fillRect(0, H - 44, W, 44);
      c.strokeStyle = 'rgba(184, 138, 59, 0.45)';
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(0, H - 44);
      c.lineTo(W, H - 44);
      c.stroke();

      c.textBaseline = 'middle';
      c.font = '700 12px "PingFang SC", system-ui, sans-serif';

      c.textAlign = 'left';
      c.fillStyle = '#fecaca';
      c.fillText('P1 红缨: [A/D] 进退  ·  [W] 突刺  ·  [S] 格挡反击', 18, y);

      c.textAlign = 'right';
      c.fillStyle = '#bfdbfe';
      c.fillText('P2 蓝缎: [J/L] 进退  ·  [I] 突刺  ·  [K] 格挡反击', W - 18, y);
      c.restore();
    }

    function drawCenterBanners() {
      const fy = viewMap.floorY;

      // Intro referee call (EN GARDE -> PRÊTS)
      if (state.phase === 'intro') {
        const text = state.introTimer > 0.42 ? 'EN GARDE · 预备' : 'PRÊTS · 准备...';
        c.save();
        drawRoundRect(W / 2 - 150, fy * 0.42 - 26, 300, 52, 10);
        c.fillStyle = 'rgba(250, 247, 241, 0.94)';
        c.fill();
        c.strokeStyle = PAL.gold;
        c.lineWidth = 2.4;
        c.stroke();
        c.fillStyle = PAL.ink;
        c.font = '900 22px Georgia, "PingFang SC", serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(text, W / 2, fy * 0.42);
        c.restore();
      }

      // Touch scored banner (only shown once touch tick is confirmed so last-millisecond remote parries never flash a fake banner!)
      if (state.phase === 'touch' && !(ctx.isTickUnconfirmed && ctx.isTickUnconfirmed(state.touchSimTick || 0, 2))) {
        const winCol = state.lampWinner === 1 ? PAL.crimson : PAL.navy;
        c.save();
        drawRoundRect(W / 2 - 180, fy * 0.36 - 36, 360, 76, 12);
        c.fillStyle = 'rgba(250, 247, 241, 0.96)';
        c.fill();
        c.strokeStyle = winCol;
        c.lineWidth = 3;
        c.stroke();
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillStyle = winCol;
        c.font = '900 24px Georgia, "PingFang SC", serif';
        c.fillText(state.touchLabel, W / 2, fy * 0.36 - 8);
        c.fillStyle = PAL.inkSoft;
        c.font = '700 13px "PingFang SC", system-ui, sans-serif';
        c.fillText(state.touchSub, W / 2, fy * 0.36 + 20);
        c.restore();
      }
    }

    function drawEffects() {
      const fy = viewMap.floorY + 8;
      const s = viewMap.scale;

      // Footwork dust puffs
      for (const p of stepPuffs) {
        c.fillStyle = `rgba(235, 224, 200, ${clamp(p.life / p.maxLife, 0, 1) * 0.65})`;
        c.beginPath();
        c.arc(toX(p.lx), fy + p.yOff * s, p.r * s, 0, Math.PI * 2);
        c.fill();
      }

      // Steel sparks
      for (const sp of sparks) {
        const alpha = clamp(sp.life / sp.maxLife, 0, 1);
        const sx = toX(sp.lx);
        const sy = fy + sp.yOff * s;
        c.strokeStyle = sp.color;
        c.globalAlpha = alpha;
        c.lineWidth = 2.2;
        c.beginPath();
        c.moveTo(sx, sy);
        c.lineTo(sx - sp.vx * 0.028 * s, sy - sp.vy * 0.028 * s);
        c.stroke();
      }
      c.globalAlpha = 1;

      // Floating callouts
      for (const co of callouts) {
        const alpha = clamp(co.life / Math.min(0.4, co.maxLife), 0, 1);
        c.save();
        c.globalAlpha = alpha;
        c.font = '900 17px Georgia, "PingFang SC", serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.lineWidth = 4;
        c.strokeStyle = PAL.ivoryLight;
        c.strokeText(co.text, toX(co.lx), fy + co.yOff * s);
        c.fillStyle = co.color;
        c.fillText(co.text, toX(co.lx), fy + co.yOff * s);
        c.restore();
      }
    }

    function drawMatchOverOverlay() {
      if (state.phase !== 'matchover') return;
      c.save();
      c.fillStyle = 'rgba(31, 26, 23, 0.56)';
      c.fillRect(0, 0, W, H);

      const cw = Math.min(430, W - 36);
      const ch = 296;
      const cx = (W - cw) / 2;
      const cy = (H - ch) / 2;
      const winColor = state.winner === 1 ? PAL.crimson : PAL.navy;
      const winTitle = state.winner === 1 ? 'P1 红缨剑士 荣耀夺冠!' : 'P2 蓝缎剑士 荣耀夺冠!';

      c.shadowColor = 'rgba(0, 0, 0, 0.35)';
      c.shadowBlur = 28;
      drawRoundRect(cx, cy, cw, ch, 16);
      c.fillStyle = PAL.ivoryLight;
      c.fill();
      c.shadowColor = 'transparent';
      c.strokeStyle = PAL.gold;
      c.lineWidth = 3;
      c.stroke();

      drawRoundRect(cx + 8, cy + 8, cw - 16, ch - 16, 12);
      c.strokeStyle = 'rgba(184, 138, 59, 0.4)';
      c.lineWidth = 1.2;
      c.stroke();

      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = PAL.gold;
      c.font = '900 13px Georgia, serif';
      c.fillText('⚜ MAÎTRE D\'ARMES · 凡尔赛决斗冠军 ⚜', W / 2, cy + 36);

      c.fillStyle = winColor;
      c.font = '900 24px Georgia, "PingFang SC", serif';
      c.fillText(winTitle, W / 2, cy + 74);

      c.fillStyle = PAL.ink;
      c.font = '900 36px Georgia, serif';
      c.fillText(`${state.p1.score}  :  ${state.p2.score}`, W / 2, cy + 122);

      // Stats card
      drawRoundRect(cx + 24, cy + 150, cw - 48, 62, 10);
      c.fillStyle = PAL.ivory;
      c.fill();
      c.strokeStyle = 'rgba(184, 138, 59, 0.35)';
      c.lineWidth = 1;
      c.stroke();
      c.fillStyle = PAL.inkSoft;
      c.font = '700 12px "PingFang SC", system-ui, sans-serif';
      c.fillText(`完美格挡: P1 ${state.p1.parries} 次  |  P2 ${state.p2.parries} 次`, W / 2, cy + 171);
      c.fillText(`反击突刺: P1 ${state.p1.ripostes} 次  |  P2 ${state.p2.ripostes} 次`, W / 2, cy + 195);

      // Rematch button
      const bw = 204;
      const bh = 44;
      const bx = W / 2 - bw / 2;
      const by = cy + ch - 64;
      rematchRect = { x: bx, y: by, w: bw, h: bh };

      drawRoundRect(bx, by, bw, bh, 10);
      c.fillStyle = winColor;
      c.fill();
      c.strokeStyle = PAL.goldBright;
      c.lineWidth = 1.6;
      c.stroke();
      c.fillStyle = PAL.white;
      c.font = '900 15px "PingFang SC", Georgia, serif';
      c.fillText('再战一场 (空格 / 回车)', W / 2, by + bh / 2);
      c.restore();
    }

    function render() {
      if (ctx.isHeadlessFastForward?.()) return;
      c.save();
      if (state.shake > 0.1) {
        c.translate(Math.sin(state.time * 97) * 0.5 * state.shake, Math.cos(state.time * 131) * 0.5 * state.shake);
      }
      drawVersaillesHall();
      drawFencer(state.p1);
      drawFencer(state.p2);
      drawEffects();
      drawScoreboard();
      drawCenterBanners();
      drawControlsFooter();
      drawMatchOverOverlay();
      c.restore();
    }

    // ---- Input Handling (e.code, true simultaneous 2P, IME-safe) ----
    const PREVENT_CODES = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

    ctx.onKey((e) => {
      if (PREVENT_CODES.has(e.code)) e.preventDefault();
      heldKeys.add(e.code);
      if (e.repeat) return;

      if (state.phase === 'matchover') {
        if (e.code === 'Space' || e.code === 'Enter') resetMatch();
        return;
      }

      if (state.phase === 'fight') {
        // P1 actions
        if (e.code === 'KeyW') triggerLunge(state.p1);
        else if (e.code === 'KeyS') triggerParry(state.p1);
        // P2 actions
        if (e.code === 'ArrowUp') triggerLunge(state.p2);
        else if (e.code === 'ArrowDown') triggerParry(state.p2);
      }
    }, 'keydown');

    ctx.onKey((e) => {
      heldKeys.delete(e.code);
    }, 'keyup');

    const onPointerDown = (e) => {
      if (state.phase !== 'matchover') return;
      const rect = view.canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      const r = rematchRect;
      if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) {
        resetMatch();
      }
    };
    view.canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => view.canvas.removeEventListener('pointerdown', onPointerDown));

    ctx.onResize(() => {
      const sz = view.resize();
      W = sz.w;
      H = sz.h;
      computeViewMap();
    });

    initDustMotes();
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
