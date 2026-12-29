// p026 - 双人复古拳击擂台 (2P 1950s Boxing Ring)
// Visual Style: 1950年代复古拳击海报 (纸艺与印刷 / 1950s Vintage Letterpress Boxing Poster)
// Palette: ['#261714', '#dc2626', '#facc15']

export default {
  id: 'p026',
  mount(container, ctx) {
    const { clamp, lerp, createHiDPICanvas, createSeededRng } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;

    const PAL = {
      bg: '#261714',
      bgDeep: '#160c0a',
      bgWarm: '#3a221c',
      red: '#dc2626',
      redDark: '#991b1b',
      redGlow: '#fca5a5',
      gold: '#facc15',
      goldDark: '#ca8a04',
      goldPale: '#fef08a',
      cream: '#f5ebd6',
      creamDark: '#d9c8a7',
      ink: '#1a0f0c',
      skin1: '#e0a97c',
      skin1Shade: '#b87d52',
      skin2: '#c98e62',
      skin2Shade: '#9a643d',
      white: '#ffffff',
    };

    const TOTAL_ROUNDS = 3;
    const ROUND_SECONDS = 45;
    const MAX_HP = 100;
    const MAX_STAM = 100;
    const RING_MIN = 115;
    const RING_MAX = 885;
    const MIN_SEP = 74;

    const heldKeys = new Set();
    let halftonePattern = null;
    let rematchRect = { x: 0, y: 0, w: 0, h: 0 };

    // Logical 1000-unit ring projection
    const viewMap = { ox: 0, scale: 1, floorY: 0 };
    function computeViewMap() {
      const pad = Math.max(18, W * 0.035);
      viewMap.scale = (W - pad * 2) / 1000;
      viewMap.ox = pad;
      viewMap.floorY = H * 0.77;
    }
    const toX = (lx) => viewMap.ox + lx * viewMap.scale;

    function buildHalftonePattern() {
      const oc = document.createElement('canvas');
      oc.width = 48;
      oc.height = 48;
      const g = oc.getContext('2d');
      const rng = createSeededRng(195409);
      g.clearRect(0, 0, 48, 48);
      // Vintage halftone print dots + subtle paper grain
      g.fillStyle = 'rgba(245, 235, 214, 0.045)';
      for (let y = 0; y < 48; y += 6) {
        for (let x = 0; x < 48; x += 6) {
          const ox = (y / 6) % 2 === 0 ? 0 : 3;
          g.beginPath();
          g.arc(x + ox, y, 0.9, 0, Math.PI * 2);
          g.fill();
        }
      }
      for (let i = 0; i < 70; i++) {
        g.fillStyle = rng() > 0.5 ? 'rgba(0,0,0,0.08)' : 'rgba(250,204,21,0.04)';
        g.fillRect(rng() * 48, rng() * 48, 1.2, 1.2);
      }
      halftonePattern = c.createPattern(oc, 'repeat');
    }

    function createCrowd() {
      const rng = createSeededRng(1955);
      const crowd = [];
      for (let i = 0; i < 34; i++) {
        crowd.push({
          rx: (i + 0.5) / 34 + (rng() - 0.5) * 0.015,
          h: 22 + rng() * 20,
          w: 18 + rng() * 10,
          hat: rng() > 0.42,
          bobPhase: rng() * Math.PI * 2,
        });
      }
      return crowd;
    }

    function makeBoxer(id, startX, name, cornerTag, color, darkColor, skin, skinShade) {
      return {
        id,
        name,
        cornerTag,
        color,
        darkColor,
        skin,
        skinShade,
        x: startX,
        vx: 0,
        dir: id === 1 ? 1 : -1,
        hp: MAX_HP,
        stamina: MAX_STAM,
        roundsWon: 0,
        kos: 0,
        parries: 0,
        hitsLanded: 0,
        // State: 'idle' | 'guard' | 'jabStart' | 'jabAct' | 'jabRec' | 'hookStart' | 'hookAct' | 'hookRec' | 'hit' | 'stagger' | 'ko'
        state: 'idle',
        timer: 0,
        dur: 0,
        hitDealt: false,
        guardHeld: false,
        parryWindow: 0,
        exhausted: 0,
        bobPhase: id === 1 ? 0 : 1.7,
        punchExtend: 0,
        punchKind: 'jab',
        hitFlash: 0,
        recoil: 0,
        koFall: 0, // 0..1 knockdown fall animation
      };
    }

    let state = null;

    function resetBoxersForRound() {
      const resetOne = (b, sx, dir) => {
        b.x = sx;
        b.vx = 0;
        b.dir = dir;
        b.hp = MAX_HP;
        b.stamina = MAX_STAM;
        b.state = 'idle';
        b.timer = 0;
        b.dur = 0;
        b.hitDealt = false;
        b.guardHeld = false;
        b.parryWindow = 0;
        b.exhausted = 0;
        b.punchExtend = 0;
        b.hitFlash = 0;
        b.recoil = 0;
        b.koFall = 0;
      };
      resetOne(state.p1, 355, 1);
      resetOne(state.p2, 645, -1);
    }

    function resetMatch() {
      state = {
        phase: 'intro', // 'intro' | 'fight' | 'koSlowmo' | 'roundend' | 'matchover'
        round: 1,
        isSuddenDeath: false,
        roundTimer: ROUND_SECONDS,
        phaseTimer: 1.15,
        time: 0,
        timeScale: 1,
        hitStop: 0,
        shake: 0,
        ropeWaveL: 0,
        ropeWaveR: 0,
        banner: 'ROUND 1 · 铃响开战!',
        bannerSub: '防反破招触发暴击 · 三回合制争夺拳王金腰带',
        roundLog: [],
        winner: null,
        p1: makeBoxer(1, 355, 'P1 红拳王', 'RED CORNER', PAL.red, PAL.redDark, PAL.skin1, PAL.skin1Shade),
        p2: makeBoxer(2, 645, 'P2 金拳王', 'GOLD CORNER', PAL.gold, PAL.goldDark, PAL.skin2, PAL.skin2Shade),
        particles: [],
        flashes: [],
        stamps: [],
        crowd: createCrowd(),
      };
      ctx.reportState('playing');
      syncHud();
    }

    function syncHud() {
      if (!state) return;
      const { p1, p2 } = state;
      ctx.reportScore(Math.max(p1.roundsWon, p2.roundsWon));
      const rLabel = state.isSuddenDeath ? '加时金腰带决胜局' : `第 ${state.round}/${TOTAL_ROUNDS} 回合`;
      ctx.setHudInfo(`${rLabel} · 红拳王 ${p1.roundsWon} : ${p2.roundsWon} 金拳王`);
    }

    // ---- Vintage Boxing Audio ----
    function ringBell(count = 2) {
      for (let i = 0; i < count; i++) {
        ctx.setTimeout(() => {
          ctx.audio.playTone(980, 0.55, 'triangle', 0.28);
          ctx.audio.playTone(1485, 0.42, 'sine', 0.16);
          ctx.audio.playTone(2210, 0.25, 'sine', 0.08);
        }, i * 190);
      }
    }

    function playWhoosh(heavy) {
      ctx.audio.playNoise(heavy ? 0.11 : 0.06, heavy ? 0.24 : 0.14, heavy ? 300 : 800, heavy ? 1900 : 3200);
      ctx.audio.playTone(heavy ? 180 : 310, heavy ? 0.1 : 0.05, 'sine', 0.1, heavy ? 85 : 160);
    }

    function playPunchImpact(kind, isCounter) {
      if (kind === 'block') {
        ctx.audio.playNoise(0.06, 0.24, 240, 1400);
        ctx.audio.playTone(130, 0.08, 'triangle', 0.25, 65);
        return;
      }
      if (kind === 'parry') {
        ctx.audio.playTone(880, 0.16, 'triangle', 0.3, 1320);
        ctx.audio.playTone(1320, 0.2, 'sine', 0.22);
        ctx.audio.playNoise(0.05, 0.26, 1800, 6000);
        return;
      }
      const heavy = kind === 'hook' || isCounter;
      ctx.audio.playTone(heavy ? 115 : 165, heavy ? 0.2 : 0.11, 'sawtooth', heavy ? 0.38 : 0.26, 42);
      ctx.audio.playNoise(heavy ? 0.14 : 0.08, heavy ? 0.42 : 0.28, 220, heavy ? 2800 : 2200);
      if (isCounter) {
        ctx.audio.playTone(520, 0.18, 'square', 0.18, 210);
      }
    }

    // ---- FX Spawners ----
    function spawnCameraFlashes(count = 3) {
      for (let i = 0; i < count; i++) {
        state.flashes.push({
          x: W * (0.08 + Math.random() * 0.84),
          y: viewMap.floorY - H * (0.12 + Math.random() * 0.26),
          r: 18 + Math.random() * 26,
          life: 0.22 + Math.random() * 0.14,
          maxLife: 0.36,
        });
      }
    }

    function spawnSweatAndSparks(lx, lyOffset, dir, color, count, power = 1) {
      const sx = toX(lx);
      const sy = viewMap.floorY + lyOffset * viewMap.scale;
      for (let i = 0; i < count; i++) {
        const ang = (dir > 0 ? 0 : Math.PI) + (Math.random() - 0.5) * 1.45;
        const spd = (95 + Math.random() * 210) * power;
        state.particles.push({
          x: sx,
          y: sy,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 65 * power,
          r: 2 + Math.random() * 3.2,
          color: i % 3 === 0 ? PAL.cream : color,
          life: 0.35 + Math.random() * 0.35,
          maxLife: 0.7,
        });
      }
    }

    function addPosterStamp(lx, lyOffset, text, color, scale = 1, rot = null) {
      state.stamps.push({
        x: toX(lx),
        y: viewMap.floorY + lyOffset * viewMap.scale,
        text,
        color,
        scale,
        rot: rot !== null ? rot : (Math.random() - 0.5) * 0.24,
        life: 0.92,
        maxLife: 0.92,
      });
    }

    // ---- Combat Actions ----
    function canAct(b) {
      return b.state === 'idle' || b.state === 'guard';
    }

    function startPunch(b, kind) {
      if (state.phase !== 'fight' || !canAct(b)) return;
      const cost = kind === 'hook' ? 25 : 11;
      if (b.exhausted > 0) {
        addPosterStamp(b.x, -148, '体能不足!', PAL.creamDark, 0.75, 0);
        ctx.audio.playTone(170, 0.08, 'sine', 0.14, 110);
        return;
      }
      b.stamina = Math.max(0, b.stamina - cost);
      if (b.stamina <= 0) b.exhausted = 1.05;

      b.punchKind = kind;
      b.hitDealt = false;
      b.guardHeld = false;
      if (kind === 'jab') {
        b.state = 'jabStart';
        b.dur = 0.085;
      } else {
        b.state = 'hookStart';
        b.dur = 0.225;
      }
      b.timer = b.dur;
      playWhoosh(kind === 'hook');
    }

    function startGuard(b) {
      if (state.phase !== 'fight') return;
      b.guardHeld = true;
      if (b.state === 'idle') {
        b.state = 'guard';
        b.parryWindow = 0.19; // Tight, rewarding Perfect Parry window!
      }
    }

    function resolveHit(att, def) {
      const isHook = att.punchKind === 'hook';
      const reach = isHook ? 128 : 116;
      const dx = (def.x - att.x) * att.dir;
      if (dx < 20 || dx > reach) return;

      att.hitDealt = true;
      const midX = (att.x + def.x) * 0.5;

      // 1. Check Perfect Parry!
      if (def.state === 'guard' && def.parryWindow > 0 && def.exhausted <= 0) {
        def.parries++;
        def.stamina = Math.min(MAX_STAM, def.stamina + 26);
        def.parryWindow = 0;
        att.state = 'stagger';
        att.dur = 0.72;
        att.timer = att.dur;
        att.vx = -att.dir * 165;
        state.hitStop = 0.095;
        state.shake = Math.max(state.shake, 10);
        playPunchImpact('parry', false);
        spawnSweatAndSparks(midX, -98, -att.dir, PAL.gold, 20, 1.1);
        spawnCameraFlashes(3);
        addPosterStamp(def.x, -158, '防反破招! PARRY!', PAL.gold, 1.15);
        return;
      }

      // 2. Check Normal Guard Block
      if (def.state === 'guard' && def.exhausted <= 0) {
        const chip = isHook ? 5 : 2;
        const stamDrain = isHook ? 28 : 10;
        def.hp = Math.max(1, def.hp - chip);
        def.stamina = Math.max(0, def.stamina - stamDrain);
        def.vx = att.dir * (isHook ? 210 : 95);
        def.recoil = isHook ? 0.7 : 0.35;
        state.hitStop = isHook ? 0.045 : 0.025;
        state.shake = Math.max(state.shake, isHook ? 7 : 3.5);
        playPunchImpact('block', false);
        spawnSweatAndSparks(midX, -96, att.dir, PAL.cream, isHook ? 10 : 5, 0.7);
        if (def.stamina <= 0) {
          // Guard Break!
          def.exhausted = 1.15;
          def.state = 'stagger';
          def.dur = 0.65;
          def.timer = def.dur;
          addPosterStamp(def.x, -152, '破防! GUARD BREAK!', PAL.red, 1.05);
        } else {
          addPosterStamp(def.x, -142, '格挡', PAL.creamDark, 0.8);
        }
        return;
      }

      // 3. Clean Hit or Counter Crush!
      const isCounter = def.state === 'stagger' || def.state === 'hookStart';
      let dmg = isHook ? 24 : 9;
      if (isCounter) dmg = Math.round(dmg * 1.42);
      if (def.exhausted > 0) dmg = Math.round(dmg * 1.15);

      att.hitsLanded++;
      def.hp = Math.max(0, def.hp - dmg);
      def.hitFlash = 1;
      def.recoil = isHook || isCounter ? 1.0 : 0.55;
      def.vx = att.dir * (isHook || isCounter ? 320 : 145);

      // Interrupt defender if hit by hook, counter, or during hook windup
      if (def.hp <= 0) {
        triggerKO(att, def, isCounter);
        return;
      }

      if (isHook || isCounter || def.state === 'hookStart') {
        def.state = 'hit';
        def.dur = isHook || isCounter ? 0.34 : 0.20;
        def.timer = def.dur;
      }

      state.hitStop = isCounter ? 0.095 : isHook ? 0.07 : 0.032;
      state.shake = Math.max(state.shake, isCounter ? 14 : isHook ? 11 : 5);
      playPunchImpact(isHook ? 'hook' : 'jab', isCounter);
      spawnSweatAndSparks(def.x - att.dir * 12, -104, att.dir, isCounter ? PAL.gold : att.color, isCounter ? 24 : isHook ? 18 : 9, isHook || isCounter ? 1.25 : 0.85);
      if (isHook || isCounter) spawnCameraFlashes(isCounter ? 4 : 2);

      if (isCounter) {
        addPosterStamp(def.x, -162, isHook ? '防反暴击! POW!' : '迎击打断! COUNTER!', PAL.gold, 1.2);
      } else if (isHook) {
        addPosterStamp(def.x, -154, '重勾拳! BAM!', att.color, 1.1);
      }
    }

    function triggerKO(winner, loser, isCounter) {
      loser.state = 'ko';
      loser.hp = 0;
      loser.koFall = 0;
      loser.vx = winner.dir * 380;
      winner.kos++;
      state.phase = 'koSlowmo';
      state.phaseTimer = 1.05;
      state.timeScale = 0.20; // Dramatic slow-motion KO!
      state.hitStop = 0.12;
      state.shake = 18;
      playPunchImpact('hook', true);
      ringBell(3);
      spawnSweatAndSparks(loser.x, -104, winner.dir, PAL.gold, 34, 1.5);
      spawnSweatAndSparks(loser.x, -94, winner.dir, PAL.red, 20, 1.3);
      spawnCameraFlashes(7);
      addPosterStamp((winner.x + loser.x) * 0.5, -168, isCounter ? 'COUNTER K.O.!!' : 'K.O.!!', PAL.gold, 1.45, -0.08);
      state.koWinner = winner;
    }

    function finishRound(winner, method) {
      state.timeScale = 1;
      if (winner) {
        winner.roundsWon++;
        state.roundLog.push(`R${state.round}: ${winner.name} (${method})`);
      } else {
        state.roundLog.push(`R${state.round}: 平局`);
      }
      syncHud();

      const p1 = state.p1;
      const p2 = state.p2;
      const needed = 2;
      const matchDone =
        (p1.roundsWon >= needed && p1.roundsWon > p2.roundsWon) ||
        (p2.roundsWon >= needed && p2.roundsWon > p1.roundsWon) ||
        (state.isSuddenDeath && winner !== null) ||
        (state.round >= TOTAL_ROUNDS && p1.roundsWon !== p2.roundsWon);

      if (matchDone) {
        state.phase = 'matchover';
        state.winner = p1.roundsWon > p2.roundsWon ? p1 : p2;
        ctx.reportState('won');
        ctx.audio.sfx('win', 'retro');
      } else {
        state.phase = 'roundend';
        state.phaseTimer = 1.85;
        state.banner = winner ? `${winner.name} 赢下第 ${state.round} 回合!` : `第 ${state.round} 回合平局!`;
        state.bannerSub = `${method}  ·  总比分 ${p1.roundsWon} : ${p2.roundsWon}`;
      }
    }

    function updateBoxer(b, opp, dt, ctrl) {
      b.bobPhase += dt * (b.state === 'idle' ? 7.2 : 3.5);
      if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - dt * 4.5);
      if (b.recoil > 0) b.recoil = Math.max(0, b.recoil - dt * 3.8);
      if (b.parryWindow > 0) b.parryWindow = Math.max(0, b.parryWindow - dt);
      if (b.exhausted > 0) b.exhausted = Math.max(0, b.exhausted - dt);

      // Always face opponent unless KO'd
      if (b.state !== 'ko') {
        b.dir = opp.x >= b.x ? 1 : -1;
      }

      // Guard hold transition
      if (b.state === 'guard' && !ctrl.guard) {
        b.state = 'idle';
        b.guardHeld = false;
      } else if (b.state === 'idle' && ctrl.guard && state.phase === 'fight') {
        b.state = 'guard';
        b.guardHeld = true;
      }

      // Stamina regeneration
      if (b.state === 'idle') {
        b.stamina = Math.min(MAX_STAM, b.stamina + 26 * dt);
      } else if (b.state === 'guard') {
        b.stamina = Math.min(MAX_STAM, b.stamina + 6 * dt);
      }

      // Footwork movement
      const move = (ctrl.right ? 1 : 0) - (ctrl.left ? 1 : 0);
      if (state.phase === 'fight' && (b.state === 'idle' || b.state === 'guard')) {
        const spd = b.state === 'guard' ? 120 : b.exhausted > 0 ? 155 : 245;
        b.vx = lerp(b.vx, move * spd, clamp(dt * 15, 0, 1));
      } else {
        b.vx *= Math.pow(0.06, dt);
      }

      // Combat state machine
      if (b.state === 'ko') {
        b.koFall = clamp(b.koFall + dt * 2.1, 0, 1);
      } else if (b.timer > 0) {
        b.timer -= dt;
        if (b.state === 'jabAct' || b.state === 'hookAct') {
          if (!b.hitDealt) resolveHit(b, opp);
        }
        if (b.timer <= 0) {
          if (b.state === 'jabStart') {
            b.state = 'jabAct';
            b.dur = 0.085;
            b.timer = b.dur;
            b.vx += b.dir * 115;
          } else if (b.state === 'jabAct') {
            b.state = 'jabRec';
            b.dur = 0.135;
            b.timer = b.dur;
          } else if (b.state === 'hookStart') {
            b.state = 'hookAct';
            b.dur = 0.095;
            b.timer = b.dur;
            b.vx += b.dir * 185;
          } else if (b.state === 'hookAct') {
            b.state = 'hookRec';
            b.dur = 0.27;
            b.timer = b.dur;
          } else {
            b.state = ctrl.guard ? 'guard' : 'idle';
          }
        }
      }

      // Visual punch extension interpolation
      const targetExt =
        b.state === 'jabAct' ? 1 :
        b.state === 'hookAct' ? 1.15 :
        b.state === 'hookStart' ? -0.55 :
        b.state === 'jabStart' ? -0.2 : 0;
      b.punchExtend = lerp(b.punchExtend, targetExt, clamp(dt * 26, 0, 1));

      // Integrate X & ring rope bounce
      b.x += b.vx * dt;
      if (b.x < RING_MIN) {
        if (Math.abs(b.vx) > 90) state.ropeWaveL = Math.min(18, Math.abs(b.vx) * 0.055);
        b.x = RING_MIN;
        b.vx = Math.max(0, -b.vx * 0.25);
      } else if (b.x > RING_MAX) {
        if (Math.abs(b.vx) > 90) state.ropeWaveR = Math.min(18, Math.abs(b.vx) * 0.055);
        b.x = RING_MAX;
        b.vx = Math.min(0, -b.vx * 0.25);
      }
    }

    function update(rawDt) {
      state.time += rawDt;
      if (state.shake > 0) state.shake = Math.max(0, state.shake - rawDt * 40);
      state.ropeWaveL *= Math.pow(0.05, rawDt);
      state.ropeWaveR *= Math.pow(0.05, rawDt);

      if (state.hitStop > 0) {
        state.hitStop -= rawDt;
        return;
      }

      const dt = rawDt * state.timeScale;

      // Update particles, flashes, stamps
      for (let i = state.particles.length - 1; i >= 0; i--) {
        const p = state.particles[i];
        p.vy += 420 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        if (p.life <= 0) state.particles.splice(i, 1);
      }
      for (let i = state.flashes.length - 1; i >= 0; i--) {
        state.flashes[i].life -= rawDt;
        if (state.flashes[i].life <= 0) state.flashes.splice(i, 1);
      }
      for (let i = state.stamps.length - 1; i >= 0; i--) {
        const st = state.stamps[i];
        st.y -= 26 * rawDt;
        st.life -= rawDt;
        if (st.life <= 0) state.stamps.splice(i, 1);
      }

      if (state.phase === 'intro') {
        state.phaseTimer -= rawDt;
        if (state.phaseTimer <= 0) {
          state.phase = 'fight';
          state.banner = '';
          ringBell(2);
        }
        return;
      }

      if (state.phase === 'koSlowmo') {
        updateBoxer(state.p1, state.p2, dt, {});
        updateBoxer(state.p2, state.p1, dt, {});
        state.phaseTimer -= rawDt;
        if (state.phaseTimer <= 0) {
          finishRound(state.koWinner, '重拳 K.O.');
        }
        return;
      }

      if (state.phase === 'roundend') {
        state.phaseTimer -= rawDt;
        if (state.phaseTimer <= 0) {
          state.round++;
          if (state.round > TOTAL_ROUNDS) state.isSuddenDeath = true;
          state.roundTimer = ROUND_SECONDS;
          state.phase = 'intro';
          state.phaseTimer = 1.05;
          state.banner = state.isSuddenDeath
            ? '加时金腰带决胜局 · SUDDEN DEATH!'
            : `ROUND ${state.round} · 拳套碰拳!`;
          state.bannerSub = `当前回合比分  红拳王 ${state.p1.roundsWon} : ${state.p2.roundsWon} 金拳王`;
          resetBoxersForRound();
          syncHud();
        }
        return;
      }

      if (state.phase === 'matchover') return;

      // Fight round timer
      state.roundTimer = Math.max(0, state.roundTimer - dt);
      if (state.roundTimer <= 0) {
        ringBell(3);
        const p1 = state.p1;
        const p2 = state.p2;
        if (p1.hp > p2.hp) finishRound(p1, '点数判定胜');
        else if (p2.hp > p1.hp) finishRound(p2, '点数判定胜');
        else if (p1.hitsLanded > p2.hitsLanded) finishRound(p1, '有效命中胜');
        else if (p2.hitsLanded > p1.hitsLanded) finishRound(p2, '有效命中胜');
        else finishRound(null, '平分秋色');
        return;
      }

      // Simultaneous 2P boxer updates
      updateBoxer(state.p1, state.p2, dt, {
        left: heldKeys.has('KeyA'),
        right: heldKeys.has('KeyD'),
        guard: heldKeys.has('KeyS'),
      });
      if (state.phase !== 'fight') return;

      updateBoxer(state.p2, state.p1, dt, {
        left: heldKeys.has('ArrowLeft'),
        right: heldKeys.has('ArrowRight'),
        guard: heldKeys.has('ArrowDown'),
      });
      if (state.phase !== 'fight') return;

      // Keep fighters from overlapping
      const sep = state.p2.x - state.p1.x;
      if (Math.abs(sep) < MIN_SEP) {
        const push = (MIN_SEP - Math.abs(sep)) * 0.5;
        const sign = sep >= 0 ? 1 : -1;
        state.p1.x = clamp(state.p1.x - sign * push, RING_MIN, RING_MAX);
        state.p2.x = clamp(state.p2.x + sign * push, RING_MIN, RING_MAX);
      }
    }

    // ---- Rendering (1950s Vintage Letterpress Boxing Poster) ----
    function drawRoundRect(x, y, w, h, r) {
      c.beginPath();
      c.roundRect(x, y, w, h, r);
    }

    function drawVintageArena() {
      // Espresso dark poster ground
      const bg = c.createRadialGradient(W * 0.5, H * 0.34, 30, W * 0.5, H * 0.45, Math.max(W, H) * 0.78);
      bg.addColorStop(0, PAL.bgWarm);
      bg.addColorStop(0.55, PAL.bg);
      bg.addColorStop(1, PAL.bgDeep);
      c.fillStyle = bg;
      c.fillRect(0, 0, W, H);

      // Vintage 1950s sunburst poster rays behind the ring
      c.save();
      const sunX = W * 0.5;
      const sunY = viewMap.floorY - H * 0.25;
      c.translate(sunX, sunY);
      const rays = 16;
      const rayR = Math.max(W, H) * 0.9;
      for (let i = 0; i < rays; i++) {
        const a0 = (i / rays) * Math.PI * 2 + state.time * 0.03;
        const a1 = a0 + (Math.PI / rays) * 0.85;
        c.fillStyle = i % 2 === 0 ? 'rgba(250, 204, 21, 0.045)' : 'rgba(220, 38, 38, 0.035)';
        c.beginPath();
        c.moveTo(0, 0);
        c.arc(0, 0, rayR, a0, a1);
        c.closePath();
        c.fill();
      }
      c.restore();

      // Overhead smoky spotlight beams
      const drawBeam = (bx, spread) => {
        const g = c.createLinearGradient(bx, 0, bx, viewMap.floorY);
        g.addColorStop(0, 'rgba(254, 240, 138, 0.20)');
        g.addColorStop(0.7, 'rgba(250, 204, 21, 0.06)');
        g.addColorStop(1, 'rgba(250, 204, 21, 0)');
        c.fillStyle = g;
        c.beginPath();
        c.moveTo(bx - 16, 0);
        c.lineTo(bx + 16, 0);
        c.lineTo(bx + spread, viewMap.floorY + 10);
        c.lineTo(bx - spread, viewMap.floorY + 10);
        c.closePath();
        c.fill();
      };
      drawBeam(W * 0.34, W * 0.22);
      drawBeam(W * 0.66, W * 0.22);

      // Subtle poster headline watermark in arena backdrop
      c.save();
      c.textAlign = 'center';
      c.fillStyle = 'rgba(245, 235, 214, 0.075)';
      c.font = `900 ${Math.round(clamp(W * 0.062, 28, 56))}px Impact, "Arial Black", sans-serif`;
      c.fillText('CHAMPIONSHIP BOUT · 1954', W * 0.5, viewMap.floorY - H * 0.31);
      c.restore();

      // Silhouetted 1950s fedora audience along lower background
      const crowdY = viewMap.floorY - 12;
      c.fillStyle = '#140b09';
      for (const m of state.crowd) {
        const cx = m.rx * W;
        const excitement = state.phase === 'koSlowmo' ? 7 : 1.5;
        const bob = Math.abs(Math.sin(state.time * 4 + m.bobPhase)) * excitement;
        // Shoulders
        c.beginPath();
        c.ellipse(cx, crowdY + 8 - bob * 0.4, m.w * 0.65, m.h * 0.55, 0, Math.PI, 0);
        c.fill();
        // Head
        c.beginPath();
        c.arc(cx, crowdY - m.h * 0.45 - bob, m.w * 0.3, 0, Math.PI * 2);
        c.fill();
        // 1950s Fedora hat brim
        if (m.hat) {
          c.fillRect(cx - m.w * 0.46, crowdY - m.h * 0.68 - bob, m.w * 0.92, 3);
          c.fillRect(cx - m.w * 0.27, crowdY - m.h * 0.92 - bob, m.w * 0.54, m.h * 0.25);
        }
      }

      // Vintage camera flashbulbs in crowd!
      for (const fl of state.flashes) {
        const t = clamp(fl.life / fl.maxLife, 0, 1);
        const grd = c.createRadialGradient(fl.x, fl.y, 1, fl.x, fl.y, fl.r * (1.4 - t * 0.4));
        grd.addColorStop(0, `rgba(255, 255, 245, ${t * 0.95})`);
        grd.addColorStop(0.45, `rgba(254, 240, 138, ${t * 0.45})`);
        grd.addColorStop(1, 'rgba(254, 240, 138, 0)');
        c.fillStyle = grd;
        c.beginPath();
        c.arc(fl.x, fl.y, fl.r * 1.4, 0, Math.PI * 2);
        c.fill();
      }

      // Boxing Ring Posts & Ropes
      const leftPostX = toX(RING_MIN - 46);
      const rightPostX = toX(RING_MAX + 46);
      const postTopY = viewMap.floorY - 122 * viewMap.scale;

      // Ropes (Red, Cream, Gold) with elastic wave on bounce
      const ropeColors = [PAL.red, PAL.cream, PAL.gold];
      const ropeHeights = [104, 68, 34];
      for (let i = 0; i < 3; i++) {
        const ry = viewMap.floorY - ropeHeights[i] * viewMap.scale;
        const vibL = Math.sin(state.time * 42 + i) * state.ropeWaveL;
        const vibR = Math.sin(state.time * 42 + i + 1) * state.ropeWaveR;
        c.strokeStyle = PAL.ink;
        c.lineWidth = 6;
        c.beginPath();
        c.moveTo(leftPostX, ry);
        c.bezierCurveTo(
          lerp(leftPostX, rightPostX, 0.28), ry + vibL,
          lerp(leftPostX, rightPostX, 0.72), ry + vibR,
          rightPostX, ry
        );
        c.stroke();

        c.strokeStyle = ropeColors[i];
        c.lineWidth = 3.2;
        c.stroke();
      }

      // Ring corner posts + padded turnbuckles
      const drawPost = (px, padColor) => {
        c.fillStyle = '#3b261e';
        c.strokeStyle = PAL.ink;
        c.lineWidth = 2;
        c.fillRect(px - 7, postTopY, 14, viewMap.floorY - postTopY + 12);
        c.strokeRect(px - 7, postTopY, 14, viewMap.floorY - postTopY + 12);
        // Corner turnbuckle pad
        c.fillStyle = padColor;
        drawRoundRect(px - 10, postTopY + 12, 20, 82 * viewMap.scale, 5);
        c.fill();
        c.stroke();
        // Brass top finial
        c.fillStyle = PAL.gold;
        c.beginPath();
        c.arc(px, postTopY, 7.5, 0, Math.PI * 2);
        c.fill();
        c.stroke();
      };
      drawPost(leftPostX, PAL.red);
      drawPost(rightPostX, PAL.gold);

      // Ring Canvas Deck (perspective cream mat)
      const deckGrad = c.createLinearGradient(0, viewMap.floorY - 12, 0, viewMap.floorY + 38);
      deckGrad.addColorStop(0, PAL.creamDark);
      deckGrad.addColorStop(0.28, PAL.cream);
      deckGrad.addColorStop(1, '#cbb68e');
      c.fillStyle = deckGrad;
      c.beginPath();
      c.moveTo(leftPostX - 10, viewMap.floorY - 8);
      c.lineTo(rightPostX + 10, viewMap.floorY - 8);
      c.lineTo(W - 8, viewMap.floorY + 34);
      c.lineTo(8, viewMap.floorY + 34);
      c.closePath();
      c.fill();
      c.strokeStyle = PAL.ink;
      c.lineWidth = 2.5;
      c.stroke();

      // Ring Apron Skirt with vintage championship banner stripe
      c.fillStyle = PAL.redDark;
      c.fillRect(0, viewMap.floorY + 34, W, H - (viewMap.floorY + 34));
      c.fillStyle = PAL.gold;
      c.fillRect(0, viewMap.floorY + 34, W, 5);
      c.fillStyle = PAL.ink;
      c.fillRect(0, viewMap.floorY + 39, W, 2);

      // Halftone paper grain over entire arena
      if (halftonePattern) {
        c.fillStyle = halftonePattern;
        c.fillRect(0, 0, W, H);
      }

      // Vintage letterpress poster outer border
      c.strokeStyle = PAL.gold;
      c.lineWidth = 2;
      c.strokeRect(7, 7, W - 14, H - 14);
    }

    function drawBoxer(b) {
      const s = clamp(viewMap.scale * 1.1, 0.72, 1.32);
      const vx = ctx.smoothNet ? ctx.smoothNet(b.id === 1 ? 'p1x' : 'p2x', b.x, 7.2, 200) : b.x;
      const sx = toX(vx);
      const fy = viewMap.floorY + 8;
      const d = b.dir;

      c.save();
      c.translate(sx, fy);

      // Ground shadow
      c.fillStyle = 'rgba(22, 12, 10, 0.36)';
      c.beginPath();
      c.ellipse(0, 3, (34 + b.koFall * 30) * s, 7 * s, 0, 0, Math.PI * 2);
      c.fill();

      // Knockdown rotation
      if (b.state === 'ko') {
        const fallAng = -d * b.koFall * (Math.PI * 0.48);
        c.translate(-d * b.koFall * 24 * s, -b.koFall * 6 * s);
        c.rotate(fallAng);
      }

      const bob = b.state === 'idle' ? Math.abs(Math.sin(b.bobPhase)) * 5 * s : 0;
      const lean =
        b.state === 'stagger' ? -d * 0.25 :
        b.state === 'hit' ? -d * 0.28 :
        b.state === 'hookStart' ? -d * 0.22 :
        b.state === 'hookAct' ? d * 0.28 :
        b.state === 'jabAct' ? d * 0.16 :
        b.state === 'guard' ? -d * 0.06 : 0;

      const hipY = (-54 - bob) * s;
      const shX = Math.sin(lean) * 44 * s;
      const shY = hipY - Math.cos(lean) * 44 * s;

      // Legs & vintage laced boxing boots
      const drawLeg = (footX, isFront) => {
        const kneeX = footX * 0.55 + d * 4 * s;
        const kneeY = hipY * 0.48;
        c.strokeStyle = isFront ? b.skin : b.skinShade;
        c.lineWidth = 11.5 * s;
        c.lineCap = 'round';
        c.lineJoin = 'round';
        c.beginPath();
        c.moveTo(0, hipY);
        c.lineTo(kneeX, kneeY);
        c.lineTo(footX, -6 * s);
        c.stroke();

        // High-top boxing boot
        c.strokeStyle = PAL.ink;
        c.lineWidth = 12.5 * s;
        c.beginPath();
        c.moveTo(lerp(kneeX, footX, 0.52), lerp(kneeY, -6 * s, 0.52));
        c.lineTo(footX, -4 * s);
        c.stroke();
        c.fillStyle = PAL.ink;
        c.beginPath();
        c.ellipse(footX + d * 5 * s, -2 * s, 10 * s, 4.5 * s, 0, 0, Math.PI * 2);
        c.fill();
        // Cream boot trim
        c.strokeStyle = b.color;
        c.lineWidth = 2.2 * s;
        c.beginPath();
        c.moveTo(footX - 4 * s, -15 * s);
        c.lineTo(footX + 4 * s, -15 * s);
        c.stroke();
      };
      drawLeg(-22 * d * s, false);
      drawLeg(24 * d * s, true);

      // Vintage satin boxing trunks
      c.save();
      c.translate(0, hipY);
      drawRoundRect(-19 * s, -6 * s, 38 * s, 26 * s, 6 * s);
      c.fillStyle = b.color;
      c.fill();
      c.strokeStyle = PAL.ink;
      c.lineWidth = 2 * s;
      c.stroke();
      // Wide waistband & side stripe
      c.fillStyle = b.id === 1 ? PAL.cream : PAL.ink;
      c.fillRect(-19 * s, -6 * s, 38 * s, 7 * s);
      c.fillStyle = PAL.cream;
      c.fillRect(-3 * s, 2 * s, 6 * s, 17 * s);
      c.restore();

      // Broad 1950s Heavyweight Torso
      c.save();
      c.translate(shX * 0.45, (hipY + shY) * 0.5);
      c.rotate(lean);
      c.beginPath();
      c.moveTo(-16 * s, 22 * s);
      c.lineTo(-22 * s, -20 * s);
      c.quadraticCurveTo(0, -26 * s, 22 * s, -20 * s);
      c.lineTo(16 * s, 22 * s);
      c.closePath();
      c.fillStyle = b.hitFlash > 0.25 ? PAL.white : b.skin;
      c.fill();
      c.strokeStyle = PAL.ink;
      c.lineWidth = 2.2 * s;
      c.stroke();
      // Chest contour ink line
      c.strokeStyle = b.skinShade;
      c.lineWidth = 1.6 * s;
      c.beginPath();
      c.moveTo(-10 * s, -6 * s);
      c.quadraticCurveTo(0, -2 * s, 12 * s, -6 * s);
      c.stroke();
      c.restore();

      // Head & classic 1950s haircut / sweatband
      const headX = shX + d * 4 * s - d * b.recoil * 9 * s;
      const headY = shY - 19 * s;
      c.save();
      c.translate(headX, headY);
      c.rotate(-d * b.recoil * 0.42);
      c.fillStyle = b.hitFlash > 0.25 ? PAL.white : b.skin;
      c.strokeStyle = PAL.ink;
      c.lineWidth = 2.2 * s;
      c.beginPath();
      c.ellipse(0, 0, 14 * s, 16 * s, 0, 0, Math.PI * 2);
      c.fill();
      c.stroke();

      // Hair / headband
      c.fillStyle = PAL.ink;
      c.beginPath();
      c.arc(0, -4 * s, 14 * s, Math.PI * 1.05, Math.PI * 1.95);
      c.closePath();
      c.fill();
      if (b.id === 2) {
        c.fillStyle = PAL.gold;
        c.fillRect(-13.5 * s, -9 * s, 27 * s, 4.5 * s);
      }
      // Determined brow & eye
      c.fillStyle = PAL.ink;
      c.fillRect(d * 3 * s, -3 * s, d * 6 * s, 2.2 * s);
      c.beginPath();
      c.arc(d * 6 * s, 1.5 * s, 1.8 * s, 0, Math.PI * 2);
      c.fill();
      // Mouthguard
      c.fillStyle = PAL.cream;
      c.fillRect(d * 3 * s, 7 * s, d * 6 * s, 2.8 * s);
      c.restore();

      // Guard / Parry aura
      if (b.state === 'guard') {
        const isParry = b.parryWindow > 0;
        c.strokeStyle = isParry ? PAL.gold : 'rgba(245, 235, 214, 0.45)';
        c.lineWidth = isParry ? 3.5 * s : 2 * s;
        c.beginPath();
        c.arc(shX + d * 24 * s, shY - 6 * s, 24 * s, -Math.PI * 0.45, Math.PI * 0.45, d < 0);
        c.stroke();
      }

      // Draw Arms & Oversized Vintage Leather Gloves
      const drawGloveArm = (isLead) => {
        let gx = shX + d * (isLead ? 24 : 12) * s;
        let gy = shY + (isLead ? 0 : 8) * s;

        if (b.state === 'guard') {
          gx = shX + d * (isLead ? 22 : 16) * s;
          gy = shY - (isLead ? 12 : 4) * s;
        } else if (b.state === 'stagger' || b.state === 'hit') {
          gx = shX - d * (isLead ? 10 : 18) * s;
          gy = shY + 14 * s;
        } else if (isLead && b.punchKind === 'jab') {
          gx += d * b.punchExtend * 66 * s;
          gy -= b.punchExtend * 10 * s;
        } else if (!isLead && b.punchKind === 'hook') {
          gx += d * b.punchExtend * 74 * s;
          gy -= Math.abs(b.punchExtend) * 14 * s;
        }

        const elbowX = lerp(shX, gx, 0.48) - d * 6 * s;
        const elbowY = lerp(shY, gy, 0.5) + 12 * s;

        // Arm
        c.strokeStyle = isLead ? b.skin : b.skinShade;
        c.lineWidth = 10 * s;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(shX, shY + 4 * s);
        c.lineTo(elbowX, elbowY);
        c.lineTo(gx, gy);
        c.stroke();

        // White wrist tape
        c.strokeStyle = PAL.cream;
        c.lineWidth = 9 * s;
        c.beginPath();
        c.moveTo(lerp(elbowX, gx, 0.72), lerp(elbowY, gy, 0.72));
        c.lineTo(gx, gy);
        c.stroke();

        // Heavy hook windup telegraph glint!
        if (!isLead && b.state === 'hookStart') {
          const pulse = 0.7 + Math.sin(state.time * 40) * 0.3;
          c.strokeStyle = `rgba(250, 204, 21, ${pulse})`;
          c.lineWidth = 3 * s;
          c.beginPath();
          c.arc(gx, gy, 18 * s, 0, Math.PI * 2);
          c.stroke();
        }

        // Motion smear lines during active punch
        if ((isLead && b.state === 'jabAct') || (!isLead && b.state === 'hookAct')) {
          c.strokeStyle = b.punchKind === 'hook' ? PAL.gold : PAL.cream;
          c.lineWidth = b.punchKind === 'hook' ? 4 * s : 2.5 * s;
          for (let k = -1; k <= 1; k++) {
            c.beginPath();
            c.moveTo(gx - d * 48 * s, gy + k * 7 * s);
            c.lineTo(gx - d * 10 * s, gy + k * 5 * s);
            c.stroke();
          }
        }

        // Oversized Boxing Glove
        c.save();
        c.translate(gx, gy);
        c.fillStyle = b.color;
        c.strokeStyle = PAL.ink;
        c.lineWidth = 2.2 * s;
        c.beginPath();
        c.ellipse(0, 0, 13.5 * s, 11 * s, 0, 0, Math.PI * 2);
        c.fill();
        c.stroke();
        // Leather highlight
        c.fillStyle = 'rgba(255,255,255,0.28)';
        c.beginPath();
        c.ellipse(d * 3 * s, -3.5 * s, 5 * s, 3 * s, -0.3, 0, Math.PI * 2);
        c.fill();
        c.restore();
      };

      drawGloveArm(false);
      drawGloveArm(true);

      // Spinning dizzy stars when Staggered!
      if (b.state === 'stagger') {
        for (let k = 0; k < 3; k++) {
          const ang = state.time * 8 + (k * Math.PI * 2) / 3;
          const stX = headX + Math.cos(ang) * 20 * s;
          const stY = headY - 22 * s + Math.sin(ang) * 6 * s;
          c.fillStyle = PAL.gold;
          c.strokeStyle = PAL.ink;
          c.lineWidth = 1.2;
          c.beginPath();
          c.arc(stX, stY, 4.2 * s, 0, Math.PI * 2);
          c.fill();
          c.stroke();
        }
      }

      // Exhausted sweat indicator
      if (b.exhausted > 0 && b.state !== 'ko') {
        c.fillStyle = PAL.cream;
        c.font = `900 ${Math.round(11 * s)}px "PingFang SC", sans-serif`;
        c.textAlign = 'center';
        c.fillText('力竭!', headX, headY - 24 * s);
      }

      c.restore();
    }

    function drawSlowmoSpeedLines() {
      if (state.phase !== 'koSlowmo') return;
      c.save();
      c.translate(W * 0.5, H * 0.45);
      const count = 28;
      const rInner = Math.min(W, H) * 0.28;
      const rOuter = Math.max(W, H) * 0.8;
      c.strokeStyle = 'rgba(250, 204, 21, 0.35)';
      c.lineWidth = 3;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2 + state.time * 0.8;
        c.beginPath();
        c.moveTo(Math.cos(a) * rInner, Math.sin(a) * rInner);
        c.lineTo(Math.cos(a) * rOuter, Math.sin(a) * rOuter);
        c.stroke();
      }
      c.restore();
    }

    function drawEffects() {
      for (const p of state.particles) {
        const a = clamp(p.life / p.maxLife, 0, 1);
        c.save();
        c.globalAlpha = a;
        c.fillStyle = p.color;
        c.beginPath();
        c.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }

      for (const st of state.stamps) {
        const a = clamp(st.life / st.maxLife, 0, 1);
        const pop = st.life > st.maxLife * 0.8 ? 1.2 : 1;
        c.save();
        c.translate(st.x, st.y);
        c.rotate(st.rot);
        c.scale(st.scale * pop, st.scale * pop);
        c.globalAlpha = a;
        c.font = '900 20px Impact, "PingFang SC", sans-serif';
        c.textAlign = 'center';
        c.lineWidth = 4.5;
        c.strokeStyle = PAL.ink;
        c.strokeText(st.text, 0, 0);
        c.fillStyle = st.color;
        c.fillText(st.text, 0, 0);
        c.restore();
      }
    }

    function drawPosterHUD() {
      const p1 = state.p1;
      const p2 = state.p2;
      const topY = 15;
      const barW = clamp(W * 0.33, 180, 310);

      const drawFighterHud = (x, b, isRight) => {
        c.save();
        // Corner badge & Name
        c.textAlign = isRight ? 'right' : 'left';
        c.fillStyle = b.color;
        c.font = '900 15px "PingFang SC", Impact, sans-serif';
        c.fillText(b.name, isRight ? x + barW : x, topY + 14);

        // Round win belt medallions
        for (let r = 0; r < 2; r++) {
          const mx = isRight ? x + 10 + r * 18 : x + barW - 10 - (1 - r) * 18;
          c.fillStyle = r < b.roundsWon ? PAL.gold : 'rgba(245, 235, 214, 0.16)';
          c.strokeStyle = PAL.ink;
          c.lineWidth = 1.5;
          c.beginPath();
          c.arc(mx, topY + 9, 6.2, 0, Math.PI * 2);
          c.fill();
          c.stroke();
        }

        // HP Bar (bold vintage letterpress bar)
        const hpY = topY + 21;
        const hpH = 16;
        c.fillStyle = PAL.bgDeep;
        c.fillRect(x, hpY, barW, hpH);
        const hpFillW = barW * (b.hp / MAX_HP);
        c.fillStyle = b.hitFlash > 0.2 ? PAL.white : b.color;
        c.fillRect(isRight ? x + (barW - hpFillW) : x, hpY, hpFillW, hpH);
        c.strokeStyle = PAL.cream;
        c.lineWidth = 2;
        c.strokeRect(x, hpY, barW, hpH);

        // Stamina Bar
        const stY = hpY + hpH + 5;
        const stH = 8;
        c.fillStyle = PAL.bgDeep;
        c.fillRect(x, stY, barW, stH);
        const stFillW = barW * (b.stamina / MAX_STAM);
        c.fillStyle = b.exhausted > 0 ? '#78716c' : PAL.goldPale;
        c.fillRect(isRight ? x + (barW - stFillW) : x, stY, stFillW, stH);
        c.strokeStyle = 'rgba(245, 235, 214, 0.65)';
        c.lineWidth = 1.2;
        c.strokeRect(x, stY, barW, stH);

        c.fillStyle = PAL.creamDark;
        c.font = '700 9px "Courier New", monospace';
        c.fillText(b.exhausted > 0 ? 'EXHAUSTED' : 'STAMINA', isRight ? x + barW : x, stY + 18);
        c.restore();
      };

      drawFighterHud(20, p1, false);
      drawFighterHud(W - 20 - barW, p2, true);

      // Center vintage round clock plaque
      const cw = 98;
      const ch = 56;
      const cx = W * 0.5 - cw * 0.5;
      c.save();
      drawRoundRect(cx, topY, cw, ch, 6);
      c.fillStyle = PAL.cream;
      c.fill();
      c.strokeStyle = PAL.gold;
      c.lineWidth = 2.6;
      c.stroke();
      c.strokeStyle = PAL.ink;
      c.lineWidth = 1.2;
      c.strokeRect(cx + 3, topY + 3, cw - 6, ch - 6);

      c.textAlign = 'center';
      c.fillStyle = PAL.red;
      c.font = '900 10px Impact, "PingFang SC", sans-serif';
      c.fillText(state.isSuddenDeath ? 'FINAL ROUND' : `ROUND ${state.round} / ${TOTAL_ROUNDS}`, W * 0.5, topY + 16);

      c.fillStyle = PAL.ink;
      c.font = '900 26px Impact, "Courier New", monospace';
      const secs = Math.ceil(state.roundTimer);
      c.fillText(String(secs).padStart(2, '0'), W * 0.5, topY + 45);
      c.restore();
    }

    function drawControlsFooter() {
      const y = H - 20;
      c.save();
      drawRoundRect(16, y - 14, W - 32, 24, 5);
      c.fillStyle = 'rgba(22, 12, 10, 0.85)';
      c.fill();
      c.strokeStyle = 'rgba(250, 204, 21, 0.45)';
      c.lineWidth = 1.2;
      c.stroke();

      c.font = '700 11px "PingFang SC", "Courier New", monospace';
      c.textBaseline = 'middle';
      c.textAlign = 'left';
      c.fillStyle = PAL.redGlow;
      c.fillText('P1: [A/D]步法  [W]刺拳  [F]重勾  [S]防御/瞬防反', 26, y - 2);
      c.textAlign = 'right';
      c.fillStyle = PAL.goldPale;
      c.fillText('P2: [J/L]步法  [I]刺拳  [回车]重勾  [K]防御/瞬防反', W - 26, y - 2);
      c.restore();
    }

    function drawCenterBanner() {
      if (!state.banner || state.phase === 'matchover') return;
      c.save();
      const bw = Math.min(440, W - 60);
      const bh = 74;
      const bx = W * 0.5 - bw * 0.5;
      const by = H * 0.25;
      drawRoundRect(bx, by, bw, bh, 6);
      c.fillStyle = PAL.cream;
      c.fill();
      c.strokeStyle = PAL.red;
      c.lineWidth = 4;
      c.stroke();
      c.strokeStyle = PAL.ink;
      c.lineWidth = 1.5;
      c.strokeRect(bx + 5, by + 5, bw - 10, bh - 10);

      c.textAlign = 'center';
      c.fillStyle = PAL.ink;
      c.font = '900 22px Impact, "PingFang SC", sans-serif';
      c.fillText(state.banner, W * 0.5, by + 33);
      c.fillStyle = PAL.redDark;
      c.font = '700 12px "PingFang SC", sans-serif';
      c.fillText(state.bannerSub, W * 0.5, by + 55);
      c.restore();
    }

    function drawChampionshipBelt(cx, cy) {
      c.save();
      c.translate(cx, cy);
      // Leather strap
      c.fillStyle = PAL.ink;
      drawRoundRect(-88, -12, 176, 24, 5);
      c.fill();
      c.strokeStyle = PAL.goldDark;
      c.lineWidth = 1.5;
      c.stroke();
      // Side gold plates
      c.fillStyle = PAL.gold;
      c.fillRect(-62, -9, 22, 18);
      c.fillRect(40, -9, 22, 18);
      c.strokeRect(-62, -9, 22, 18);
      c.strokeRect(40, -9, 22, 18);
      // Center Heavyweight Championship Gold Medallion
      c.beginPath();
      c.ellipse(0, 0, 30, 20, 0, 0, Math.PI * 2);
      c.fillStyle = PAL.gold;
      c.fill();
      c.strokeStyle = PAL.ink;
      c.lineWidth = 2;
      c.stroke();
      c.beginPath();
      c.ellipse(0, 0, 22, 13, 0, 0, Math.PI * 2);
      c.fillStyle = PAL.red;
      c.fill();
      c.fillStyle = PAL.goldPale;
      c.font = '900 11px Impact, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('CHAMP', 0, 0.5);
      c.restore();
    }

    function drawMatchOverOverlay() {
      if (state.phase !== 'matchover' || !state.winner) return;
      const win = state.winner;
      c.save();
      c.fillStyle = 'rgba(22, 12, 10, 0.72)';
      c.fillRect(0, 0, W, H);

      const pw = Math.min(440, W - 40);
      const ph = 310;
      const px = W * 0.5 - pw * 0.5;
      const py = H * 0.5 - ph * 0.5;

      // 1950s Championship Poster Card
      drawRoundRect(px, py, pw, ph, 8);
      c.fillStyle = PAL.cream;
      c.fill();
      c.strokeStyle = PAL.gold;
      c.lineWidth = 4;
      c.stroke();
      c.strokeStyle = PAL.red;
      c.lineWidth = 2;
      c.strokeRect(px + 8, py + 8, pw - 16, ph - 16);

      c.textAlign = 'center';
      c.fillStyle = PAL.red;
      c.font = '900 12px Impact, "Courier New", monospace';
      c.fillText('★ WORLD HEAVYWEIGHT TITLE · 1954 ★', W * 0.5, py + 30);

      c.fillStyle = PAL.ink;
      c.font = '900 28px Impact, "PingFang SC", sans-serif';
      c.fillText(`${win.name} 夺得金腰带!`, W * 0.5, py + 66);

      drawChampionshipBelt(W * 0.5, py + 106);

      c.fillStyle = PAL.redDark;
      c.font = '900 24px Impact, "Courier New", monospace';
      c.fillText(`回合比分  ${state.p1.roundsWon} : ${state.p2.roundsWon}`, W * 0.5, py + 150);

      // Bout stats
      c.fillStyle = PAL.ink;
      c.font = '700 12px "PingFang SC", monospace';
      c.fillText(`P1 红拳王  KO ${state.p1.kos}  ·  防反 ${state.p1.parries}  ·  命中 ${state.p1.hitsLanded}`, W * 0.5, py + 180);
      c.fillText(`P2 金拳王  KO ${state.p2.kos}  ·  防反 ${state.p2.parries}  ·  命中 ${state.p2.hitsLanded}`, W * 0.5, py + 201);

      // Rematch button
      const bw = 224;
      const bh = 44;
      const bx = W * 0.5 - bw * 0.5;
      const by = py + ph - 66;
      rematchRect = { x: bx, y: by, w: bw, h: bh };

      drawRoundRect(bx, by, bw, bh, 6);
      c.fillStyle = PAL.red;
      c.fill();
      c.strokeStyle = PAL.ink;
      c.lineWidth = 2.2;
      c.stroke();

      c.fillStyle = PAL.goldPale;
      c.font = '900 16px "PingFang SC", Impact, sans-serif';
      c.textBaseline = 'middle';
      c.fillText('再战卫冕赛 (空格 / 回车)', W * 0.5, by + bh * 0.5);
      c.restore();
    }

    function render() {
      c.save();
      if (state.shake > 0.1) {
        c.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
      }
      drawVintageArena();
      drawSlowmoSpeedLines();
      drawBoxer(state.p1);
      drawBoxer(state.p2);
      drawEffects();
      drawPosterHUD();
      drawCenterBanner();
      drawControlsFooter();
      drawMatchOverOverlay();
      c.restore();
    }

    // ---- Input (e.code, IME-safe, simultaneous 2P) ----
    const PREVENT_CODES = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

    ctx.onKey((e) => {
      if (PREVENT_CODES.has(e.code)) e.preventDefault();
      heldKeys.add(e.code);
      if (e.repeat) return;

      if (state.phase === 'matchover') {
        if (e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter') {
          resetMatch();
        }
        return;
      }

      if (state.phase === 'fight') {
        // P1: W jab, F heavy hook, S guard/parry
        if (e.code === 'KeyW') startPunch(state.p1, 'jab');
        else if (e.code === 'KeyF') startPunch(state.p1, 'hook');
        else if (e.code === 'KeyS') startGuard(state.p1);

        // P2: ArrowUp jab, Enter heavy hook, ArrowDown guard/parry
        if (e.code === 'ArrowUp') startPunch(state.p2, 'jab');
        else if (e.code === 'Enter' || e.code === 'NumpadEnter') startPunch(state.p2, 'hook');
        else if (e.code === 'ArrowDown') startGuard(state.p2);
      }
    }, 'keydown');

    ctx.onKey((e) => {
      heldKeys.delete(e.code);
    }, 'keyup');

    const onBlur = () => heldKeys.clear();
    window.addEventListener('blur', onBlur);
    ctx.addCleanup(() => window.removeEventListener('blur', onBlur));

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

    computeViewMap();
    buildHalftonePattern();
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
