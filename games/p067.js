// p067 - 长枪马上比武 (Medieval Jousting Lance)
// Visual Style: 哥特彩绘锦标织锦与阳光尘埃 (Sunlit Medieval Tournament Tilt-Yard)
// Palette: ['#f3ead8', '#991b1b', '#1d4ed8']

export default {
  id: 'p067',
  mount(container, ctx) {
    const { clamp, lerp, createHiDPICanvas, createSeededRng } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;

    const PAL = {
      ivory: '#f3ead8',
      ivoryLight: '#faf5ea',
      ivoryWarm: '#e6d6b5',
      ivoryDeep: '#d4be92',
      crimson: '#991b1b',
      crimsonBright: '#dc2626',
      crimsonDark: '#5f1111',
      crimsonTint: '#fecaca',
      blue: '#1d4ed8',
      blueBright: '#3b82f6',
      blueDark: '#122c7a',
      blueTint: '#bfdbfe',
      gold: '#c2902d',
      goldBright: '#facc15',
      goldPale: '#fef08a',
      goldDark: '#7c5612',
      wood: '#7a5230',
      woodLight: '#9f6e44',
      woodDark: '#4a2f18',
      sandTop: '#dfd0ae',
      sandMid: '#c8ae7e',
      sandDeep: '#a28554',
      sageFar: '#c9c1a0',
      sageMid: '#b2aa88',
      steel: '#eef2f6',
      steelMid: '#94a3b8',
      steelDark: '#475569',
      ink: '#221710',
      inkSoft: '#5a493b',
      white: '#ffffff',
      pine: '#d6a461',
      pineLight: '#ecc68e',
      horseP1: '#4c3222',
      horseP1Dark: '#2f1e14',
      horseP2: '#d9d5cc',
      horseP2Dark: '#9e978b',
    };

    const DEFAULT_TARGET = 5;
    function getTargetScore() {
      const cfg = ctx.getCustomScoreConfig?.();
      return cfg && cfg.targetScore > 0 ? cfg.targetScore : DEFAULT_TARGET;
    }

    // Logical tilt-yard constants (1000-unit width)
    const START_P1 = 104;
    const START_P2 = 896;
    const CENTER_X = 500;
    const MIN_SPEED = 142;
    const BASE_SPEED = 228;
    const MAX_SPEED = 328;
    const START_SPEED = 132;
    const THRUST_REACH = 184;
    const NORMAL_REACH = 144;
    const SHIELD_ACTIVE_DUR = 0.28;
    const SHIELD_REC_DUR = 0.32;
    const PERFECT_DEFLECT_WIN = 0.118;
    const THRUST_START_DUR = 0.11;
    const THRUST_ACTIVE_DUR = 0.155;
    const THRUST_REC_DUR = 0.285;
    const HIGH_AIM_Y = -116;
    const LOW_AIM_Y = -78;

    const heldKeys = new Set();
    let sparks = [];
    let splinters = [];
    let dustPuffs = [];
    let motes = [];
    let shockwaves = [];
    let callouts = [];
    let flyingPlumes = [];
    let spectators = [];
    let pebbles = [];
    let rematchRect = { x: 0, y: 0, w: 0, h: 0 };
    let hoverRematch = false;

    const viewMap = { ox: 0, scale: 1, floorY: 0 };
    function computeViewMap() {
      const sidePad = Math.max(12, W * 0.025);
      viewMap.scale = (W - sidePad * 2) / 1000;
      viewMap.ox = sidePad;
      viewMap.floorY = clamp(H * 0.755, Math.min(H - 64, 240), H - 64);
    }
    const toX = (lx) => viewMap.ox + lx * viewMap.scale;

    function initScenery() {
      const rng = createSeededRng(1467);
      spectators = [];
      const garb = ['#7f1d1d', '#1e3a8a', '#92400e', '#3f4f3c', '#6b4c35', '#b45309', '#4c1d3d', '#2b4c59'];
      for (let row = 0; row < 2; row++) {
        const count = row === 0 ? 44 : 40;
        for (let i = 0; i < count; i++) {
          const lx = 144 + (i / (count - 1)) * 712 + (rng() - 0.5) * 9;
          if (Math.abs(lx - 500) < 38 && row === 0) continue; // royal throne arch center
          spectators.push({
            lx,
            row,
            color: garb[Math.floor(rng() * garb.length)],
            hat: rng() < 0.42 ? (rng() < 0.5 ? 'wimple' : 'cap') : 'none',
            phase: rng() * Math.PI * 2,
            h: 0.88 + rng() * 0.24,
          });
        }
      }
      pebbles = [];
      for (let i = 0; i < 62; i++) {
        pebbles.push({
          lx: rng() * 1000,
          ly: rng(),
          r: 1.2 + rng() * 2.4,
          tone: rng() < 0.5 ? 'rgba(92,66,34,0.22)' : 'rgba(255,248,228,0.32)',
        });
      }
      motes = [];
      for (let i = 0; i < 38; i++) {
        motes.push({
          x: rng() * W,
          y: rng() * H * 0.82,
          r: 1.1 + rng() * 2.2,
          vx: 8 + rng() * 14,
          vy: -3 - rng() * 7,
          phase: rng() * Math.PI * 2,
          alpha: 0.2 + rng() * 0.34,
        });
      }
    }

    function makeKnight(id, dir, startX, name, shortName, color, bright, dark, horseCol, horseDark) {
      return {
        id,
        dir,
        x: startX,
        speed: 0,
        targetSpeed: 0,
        name,
        shortName,
        color,
        bright,
        dark,
        horseCol,
        horseDark,
        score: 0,
        parries: 0,
        perfects: 0,
        counters: 0,
        aim: id === 1 ? 'high' : 'low',
        aimVisual: id === 1 ? 0 : 1, // 0 = high, 1 = low
        aimCooldown: 0,
        aimFlash: 0,
        // 'idle' | 'thrustStart' | 'thrustActive' | 'thrustRec' | 'shieldActive' | 'shieldRec'
        state: 'idle',
        stateTimer: 0,
        stateElapsed: 0,
        shieldAim: 'high',
        thrustStartedAt: 0,
        counterReady: false,
        usedCounterThisPass: false,
        lanceBroken: false,
        lanceExtend: 0, // -0.25 pullback .. 1 thrust
        lanceFlex: 0,
        shieldLift: 0,  // 0..1
        recoil: 0,      // 0..1 backward jolt
        hitFlash: 0,
        gallopPhase: id === 1 ? 0 : 1.7,
        hoofStep: 0,
        spurVisual: 0,  // -1 brake .. 0 .. +1 spur
        steamTimer: 0,
        unhorsed: false,
        riderFly: null,
        plumeLost: false,
      };
    }

    let state = null;

    function resetKnightForPass(k, startX, keepCounter) {
      k.x = startX;
      k.speed = 0;
      k.targetSpeed = 0;
      k.state = 'idle';
      k.stateTimer = 0;
      k.stateElapsed = 0;
      k.aimCooldown = 0;
      k.aimFlash = 0;
      k.lanceBroken = false;
      k.lanceExtend = 0;
      k.lanceFlex = 0;
      k.shieldLift = 0;
      k.recoil = 0;
      k.hitFlash = 0;
      k.spurVisual = 0;
      k.unhorsed = false;
      k.riderFly = null;
      k.plumeLost = false;
      k.usedCounterThisPass = false;
      if (!keepCounter) k.counterReady = false;
      k.aimVisual = k.aim === 'high' ? 0 : 1;
    }

    function resetMatch() {
      heldKeys.clear();
      sparks = [];
      splinters = [];
      dustPuffs = [];
      shockwaves = [];
      callouts = [];
      flyingPlumes = [];
      hoverRematch = false;
      view.canvas.style.cursor = 'default';
      state = {
        phase: 'intro', // 'intro' | 'charge' | 'passOut' | 'unhorse' | 'matchover'
        round: 1,
        passInRound: 1,
        introTimer: 0.9,
        introMax: 0.9,
        introQuick: false,
        phaseTimer: 0,
        phaseElapsed: 0,
        hitStop: 0,
        timeScale: 1,
        shakeX: 0,
        shakeY: 0,
        shakeMag: 0,
        flashAlpha: 0,
        flashColor: PAL.white,
        crowdExcite: 0.15,
        passResolved: false,
        bannerTitle: '',
        bannerSub: '',
        bannerColor: PAL.gold,
        lastScorer: 0,
        winner: 0,
        matchOverLock: 0,
        rally: 0,
        maxRally: 0,
        clashes: 0,
        time: 0,
        p1: makeKnight(1, 1, START_P1, 'P1 绯红狮心', '绯红狮心', PAL.crimson, PAL.crimsonBright, PAL.crimsonDark, PAL.horseP1, PAL.horseP1Dark),
        p2: makeKnight(2, -1, START_P2, 'P2 皇家雄鹰', '皇家雄鹰', PAL.blue, PAL.blueBright, PAL.blueDark, PAL.horseP2, PAL.horseP2Dark),
      };
      computeViewMap();
      ctx.reportState('playing');
      ctx.reportScore(0);
      updateHud();
      playChargeHorn(false);
    }

    function startNextPass(isNewRound) {
      sparks = [];
      splinters = [];
      shockwaves = [];
      flyingPlumes = [];
      resetKnightForPass(state.p1, START_P1, !isNewRound);
      resetKnightForPass(state.p2, START_P2, !isNewRound);
      if (isNewRound) {
        state.round += 1;
        state.passInRound = 1;
        state.rally = 0;
        // Alternate fresh opening aim each round so players immediately react
        state.p1.aim = state.round % 2 === 1 ? 'high' : 'low';
        state.p2.aim = state.round % 2 === 1 ? 'low' : 'high';
        state.p1.aimVisual = state.p1.aim === 'high' ? 0 : 1;
        state.p2.aimVisual = state.p2.aim === 'high' ? 0 : 1;
        state.introQuick = false;
        state.introTimer = 0.78;
        state.introMax = 0.78;
        playChargeHorn(false);
      } else {
        state.passInRound += 1;
        state.introQuick = true;
        state.introTimer = 0.56;
        state.introMax = 0.56;
        ctx.audio.sfx('click', 'wood');
      }
      state.phase = 'intro';
      state.passResolved = false;
      state.timeScale = 1;
      state.lastScorer = 0;
      state.bannerTitle = '';
      state.bannerSub = '';
      updateHud();
    }

    function updateHud() {
      if (!state) return;
      ctx.setHudInfo(`P1 ${state.p1.score} : ${state.p2.score} P2 · 第${state.round}局 (先得${getTargetScore()}分夺冠)`);
    }

    // ---- Bespoke Multi-Oscillator Medieval Foley ----
    function playChargeHorn(go) {
      if (go) {
        ctx.audio.playTone(392, 0.11, 'sawtooth', 0.14);
        ctx.audio.playTone(392, 0.11, 'triangle', 0.18);
        ctx.setTimeout(() => {
          ctx.audio.playTone(523.25, 0.26, 'sawtooth', 0.18, 528);
          ctx.audio.playTone(523.25, 0.28, 'triangle', 0.22);
          ctx.audio.playTone(261.63, 0.26, 'triangle', 0.12);
        }, 85);
      } else {
        ctx.audio.playTone(293.66, 0.14, 'triangle', 0.14);
        ctx.audio.playTone(440, 0.18, 'triangle', 0.1);
      }
    }

    function playTrumpetFanfare(victory) {
      const notes = victory
        ? [
            [261.63, 0, 0.13],
            [392.0, 95, 0.13],
            [523.25, 190, 0.15],
            [659.25, 300, 0.15],
            [523.25, 410, 0.11],
            [783.99, 500, 0.44],
          ]
        : [
            [392.0, 40, 0.11],
            [523.25, 130, 0.11],
            [659.25, 220, 0.28],
          ];
      for (const [f, delay, dur] of notes) {
        ctx.setTimeout(() => {
          ctx.audio.playTone(f, dur, 'sawtooth', 0.12, f * 1.006);
          ctx.audio.playTone(f, dur + 0.03, 'triangle', 0.18);
          ctx.audio.playTone(f * 0.5, dur, 'triangle', 0.08);
        }, delay);
      }
    }

    function playHoofbeat(isSpur, horseId) {
      const base = horseId === 1 ? 118 : 134;
      const vol = isSpur ? 0.14 : 0.095;
      ctx.audio.playTone(base + Math.random() * 14, 0.048, 'triangle', vol, 56);
      ctx.audio.playNoise(0.032, isSpur ? 0.085 : 0.055, 240, 1050);
    }

    function playAimSwitch(isHigh) {
      ctx.audio.playTone(isHigh ? 360 : 490, 0.06, 'triangle', 0.13, isHigh ? 580 : 300);
      ctx.audio.playNoise(0.03, 0.05, 1100, 3200);
    }

    function playShieldRaise() {
      ctx.audio.playTone(680, 0.065, 'triangle', 0.15, 1040);
      ctx.audio.playNoise(0.045, 0.12, 1600, 5200);
    }

    function playThrustWindup() {
      ctx.audio.playTone(230, 0.085, 'sine', 0.13, 410);
      ctx.audio.playNoise(0.06, 0.08, 700, 2400);
    }

    function playThrustBurst() {
      ctx.audio.playNoise(0.11, 0.28, 850, 4800);
      ctx.audio.playTone(540, 0.11, 'sawtooth', 0.15, 175);
      ctx.audio.playTone(320, 0.1, 'triangle', 0.18, 120);
    }

    function playShieldClang(perfect) {
      ctx.audio.playTone(170, 0.14, 'triangle', 0.34, 52);
      ctx.audio.playTone(1380 + Math.random() * 90, perfect ? 0.38 : 0.24, 'triangle', 0.28, 1180);
      ctx.audio.playTone(2140 + Math.random() * 140, perfect ? 0.34 : 0.18, 'sine', 0.22, 1890);
      ctx.audio.playTone(3120, perfect ? 0.28 : 0.12, 'square', 0.06, 2760);
      ctx.audio.playNoise(0.08, 0.32, 1800, 7400);
      if (perfect) {
        ctx.setTimeout(() => {
          ctx.audio.playTone(2637, 0.3, 'sine', 0.2, 3136);
          ctx.audio.playTone(1760, 0.26, 'triangle', 0.16, 2093);
        }, 42);
      }
    }

    function playLanceShatter() {
      ctx.audio.playTone(145, 0.22, 'sawtooth', 0.24, 42);
      ctx.audio.playTone(110, 0.24, 'triangle', 0.34, 40);
      ctx.audio.playNoise(0.16, 0.38, 320, 4200);
      for (let i = 0; i < 4; i++) {
        ctx.setTimeout(() => {
          ctx.audio.playTone(460 + Math.random() * 440, 0.055, 'triangle', 0.16, 170);
          ctx.audio.playNoise(0.04, 0.14, 900, 3800);
        }, 35 + i * 48);
      }
    }

    function playCrowdCheer(big) {
      ctx.audio.playNoise(big ? 0.65 : 0.35, big ? 0.16 : 0.09, 420, 1750);
      if (big) {
        ctx.setTimeout(() => ctx.audio.playNoise(0.55, 0.14, 520, 2100), 110);
      }
    }

    // ---- VFX Spawners ----
    function addShake(mag, dx = 0) {
      state.shakeMag = Math.max(state.shakeMag, mag);
      state.shakeX = dx * mag * 0.7;
      state.shakeY = (Math.random() - 0.5) * mag * 0.5;
    }

    function addCallout(text, lx, yOff, color, dur = 1.05, size = 18) {
      callouts.push({ text, lx, yOff, color, life: dur, maxLife: dur, size, vy: -28 });
    }

    function spawnSparks(lx, yOff, count, color, speed = 320, biasX = 0) {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = speed * (0.35 + Math.random() * 0.9);
        sparks.push({
          lx,
          yOff,
          vx: Math.cos(ang) * spd + biasX,
          vy: Math.sin(ang) * spd - 70,
          w: 1.6 + Math.random() * 1.8,
          life: 0.24 + Math.random() * 0.34,
          maxLife: 0.58,
          color,
        });
      }
    }

    function spawnSplinters(lx, yOff, teamColor, count = 28, biasDir = 0) {
      const cols = [teamColor, PAL.ivory, PAL.pine, PAL.pineLight, PAL.gold, teamColor];
      for (let i = 0; i < count; i++) {
        const ang = -Math.PI + Math.random() * Math.PI * 1.65;
        const spd = 140 + Math.random() * 320;
        splinters.push({
          lx: lx + (Math.random() - 0.5) * 26,
          yOff: yOff + (Math.random() - 0.5) * 14,
          vx: Math.cos(ang) * spd + biasDir * (70 + Math.random() * 110),
          vy: Math.sin(ang) * spd - 145 - Math.random() * 110,
          len: 10 + Math.random() * 20,
          thick: 2.4 + Math.random() * 3.4,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 24,
          color: cols[i % cols.length],
          life: 1.15 + Math.random() * 0.75,
          maxLife: 1.9,
          bounced: false,
        });
      }
    }

    function spawnDust(lx, yOff, dir, count = 3, boost = 1) {
      for (let i = 0; i < count; i++) {
        dustPuffs.push({
          lx: lx - dir * (10 + Math.random() * 22),
          yOff: yOff - 2 - Math.random() * 6,
          vx: -dir * (38 + Math.random() * 72) * boost,
          vy: (-18 - Math.random() * 36) * boost,
          r: (4.5 + Math.random() * 6) * boost,
          life: 0.34 + Math.random() * 0.28,
          maxLife: 0.62,
          alpha: 0.52,
        });
      }
    }

    function spawnShockwave(lx, yOff, color, maxR = 88) {
      shockwaves.push({ lx, yOff, color, r: 10, maxR, life: 0.36, maxLife: 0.36 });
    }

    // ---- Player Actions ----
    function toggleAim(k) {
      if (state.phase !== 'charge' && state.phase !== 'intro') return;
      if (k.state === 'shieldActive' || k.state === 'thrustStart' || k.state === 'thrustActive' || k.aimCooldown > 0) return;
      k.aim = k.aim === 'high' ? 'low' : 'high';
      k.aimCooldown = 0.065;
      k.aimFlash = 1;
      playAimSwitch(k.aim === 'high');
    }

    function triggerShield(k) {
      if (state.phase !== 'charge' || state.passResolved) return;
      if (k.state !== 'idle') return;
      k.state = 'shieldActive';
      k.stateTimer = SHIELD_ACTIVE_DUR;
      k.stateElapsed = 0;
      k.shieldAim = k.aim;
      playShieldRaise();
      spawnDust(k.x, laneOffset(k.id), k.dir, 2, 0.75);
    }

    function triggerThrust(k) {
      if (state.phase !== 'charge' || state.passResolved) return;
      if (k.state !== 'idle') return;
      k.state = 'thrustStart';
      k.stateTimer = THRUST_START_DUR;
      k.stateElapsed = 0;
      playThrustWindup();
    }

    function laneOffset(id) {
      return id === 1 ? 10 : -5;
    }

    function aimY(aim) {
      return aim === 'high' ? HIGH_AIM_Y : LOW_AIM_Y;
    }

    // ---- Impact Resolution ----
    function resolveUnhorsing(attacker, defender, title, sub, opts = {}) {
      state.passResolved = true;
      state.phase = 'unhorse';
      state.phaseTimer = 1.62;
      state.phaseElapsed = 0;
      state.hitStop = 0.14;
      state.timeScale = 0.22;
      state.crowdExcite = 1;
      state.lastScorer = attacker.id;
      state.flashAlpha = 0.52;
      state.flashColor = opts.perfect ? PAL.goldPale : PAL.white;

      attacker.score += 1;
      if (opts.isCounter || attacker.usedCounterThisPass) attacker.counters += 1;
      if (opts.perfect) {
        attacker.parries += 1;
        attacker.perfects += 1;
      }

      if (opts.breakDefenderLance) {
        defender.lanceBroken = true;
      } else {
        attacker.lanceBroken = true;
      }
      attacker.recoil = 0.55;
      attacker.lanceFlex = 0.9;
      defender.unhorsed = true;
      defender.hitFlash = 1;
      defender.plumeLost = true;

      const hitLx = clamp(defender.x - attacker.dir * 12, 80, 920);
      const hitY = aimY(opts.hitAim || attacker.aim) + laneOffset(defender.id);

      defender.riderFly = {
        lx: defender.x,
        yOff: -96 + laneOffset(defender.id),
        vx: attacker.dir * 225,
        vy: -265,
        rot: 0,
        vrot: attacker.dir * 8.6,
        bounced: false,
      };
      flyingPlumes.push({
        lx: defender.x,
        yOff: -124 + laneOffset(defender.id),
        vx: attacker.dir * 115 + (Math.random() - 0.5) * 40,
        vy: -215,
        rot: 0,
        vrot: attacker.dir * 5.2,
        color: defender.bright,
        life: 2.2,
        maxLife: 2.2,
      });

      const splinterColor = opts.breakDefenderLance ? defender.color : attacker.color;
      spawnSplinters(hitLx, hitY, splinterColor, 28, attacker.dir);
      spawnSparks(hitLx, hitY, 32, opts.perfect ? PAL.goldBright : attacker.bright, 370, attacker.dir * 60);
      spawnSparks(hitLx, hitY, 18, PAL.goldBright, 260);
      spawnShockwave(hitLx, hitY, opts.perfect ? PAL.goldBright : attacker.bright, 112);
      spawnDust(defender.x, laneOffset(defender.id), -attacker.dir, 10, 1.35);
      addShake(15, attacker.dir);

      if (opts.perfect) playShieldClang(true);
      playLanceShatter();
      playCrowdCheer(true);
      const isWin = attacker.score >= getTargetScore();
      if (isWin) state.phaseTimer = 1.48;
      ctx.setTimeout(() => playTrumpetFanfare(isWin), 120);

      state.bannerTitle = title;
      state.bannerSub = sub || `${attacker.name} 得 1 分 (${state.p1.score} : ${state.p2.score})`;
      state.bannerColor = attacker.color;
      addCallout(opts.callout || '挑落马下!', hitLx, hitY - 46, attacker.color, 1.3, 24);

      ctx.reportScore(Math.max(state.p1.score, state.p2.score));
      updateHud();
    }

    function resolveSafePass(kind, primary, secondary, title, sub, opts = {}) {
      state.passResolved = true;
      state.phase = 'passOut';
      state.phaseTimer = 0.96;
      state.phaseElapsed = 0;
      state.rally += 1;
      if (state.rally > state.maxRally) state.maxRally = state.rally;
      state.timeScale = 0.52;
      state.crowdExcite = Math.max(state.crowdExcite, opts.perfect ? 0.85 : 0.65);

      const midLx = (state.p1.x + state.p2.x) * 0.5;
      const midY = aimY(opts.hitAim || 'high') * 0.5 + aimY('low') * 0.5;

      if (kind === 'block' || kind === 'perfect') {
        const defender = primary;
        const attacker = secondary;
        defender.parries += 1;
        defender.recoil = 0.45;
        attacker.recoil = 0.95;
        attacker.lanceFlex = -1;
        const isPerf = kind === 'perfect';
        state.hitStop = isPerf ? 0.13 : 0.105;
        state.flashAlpha = isPerf ? 0.42 : 0.24;
        state.flashColor = PAL.goldPale;
        if (isPerf) {
          defender.perfects += 1;
          defender.counterReady = true;
          attacker.lanceBroken = true;
          spawnSplinters(midLx, aimY(attacker.aim), attacker.color, 20, -attacker.dir);
          playLanceShatter();
        }
        spawnSparks(midLx, aimY(attacker.aim), isPerf ? 36 : 24, PAL.goldBright, 360);
        spawnSparks(midLx, aimY(attacker.aim), 12, PAL.white, 260);
        spawnShockwave(midLx, aimY(attacker.aim), PAL.goldBright, isPerf ? 104 : 76);
        addShake(isPerf ? 13 : 10, -attacker.dir);
        playShieldClang(isPerf);
        playCrowdCheer(false);
        addCallout(isPerf ? '完美弹反!' : 'CLANG! 格挡!', midLx, aimY(attacker.aim) - 42, PAL.goldDark, 1.0, 21);
      } else if (kind === 'clash') {
        state.clashes += 1;
        state.p1.recoil = 0.72;
        state.p2.recoil = 0.72;
        state.p1.lanceFlex = -0.85;
        state.p2.lanceFlex = -0.85;
        state.hitStop = opts.heavy ? 0.12 : 0.085;
        state.flashAlpha = opts.heavy ? 0.36 : 0.2;
        state.flashColor = PAL.white;
        if (opts.shatterBoth) {
          state.p1.lanceBroken = true;
          state.p2.lanceBroken = true;
          spawnSplinters(midLx, midY, PAL.crimson, 16, -1);
          spawnSplinters(midLx, midY, PAL.blue, 16, 1);
          playLanceShatter();
        }
        spawnSparks(midLx, midY, 26, PAL.goldBright, 330);
        spawnSparks(midLx, midY, 14, PAL.white, 240);
        spawnShockwave(midLx, midY, PAL.ivoryLight, 84);
        addShake(opts.heavy ? 12 : 8.5, 0);
        playShieldClang(false);
        playCrowdCheer(false);
        addCallout(opts.callout || 'CLASH! 双枪交鸣!', midLx, midY - 44, PAL.ink, 1.0, 20);
      } else {
        state.hitStop = 0.04;
        addShake(4, 0);
        ctx.audio.playNoise(0.08, 0.14, 600, 2800);
        addCallout(opts.callout || '错身而过!', midLx, -126, PAL.inkSoft, 0.9, 17);
      }

      state.bannerTitle = title;
      state.bannerSub = `${sub} · 连续交锋 ${state.rally} 轮`;
      state.bannerColor = opts.color || PAL.gold;
    }

    function checkSingleStrike(attacker, defender, isThrust) {
      if (defender.state === 'shieldActive') {
        if (defender.shieldAim === attacker.aim) {
          const isPerf = defender.stateElapsed <= PERFECT_DEFLECT_WIN;
          if (isPerf && isThrust) {
            resolveUnhorsing(
              defender,
              attacker,
              'PERFECT DEFLECT! 完美弹反!',
              `${defender.shortName} 瞬盾崩枪，震落 ${attacker.shortName}!`,
              { perfect: true, isCounter: true, breakDefenderLance: true, hitAim: attacker.aim, callout: '完美弹反!' }
            );
          } else if (isPerf) {
            resolveSafePass(
              'perfect',
              defender,
              attacker,
              'PERFECT DEFLECT! 完美弹反!',
              `${defender.shortName} 碎枪蓄势 · 下轮冲锋强化!`,
              { perfect: true, color: defender.color }
            );
          } else {
            resolveSafePass(
              'block',
              defender,
              attacker,
              'CLANG! 盾牌格挡!',
              `${defender.shortName} 精准封住${attacker.aim === 'high' ? '高' : '低'}位长枪`,
              { color: defender.color }
            );
          }
        } else {
          const aimTxt = attacker.aim === 'high' ? '高位头盔' : '低位胸甲';
          const shieldTxt = defender.shieldAim === 'high' ? '高' : '低';
          resolveUnhorsing(
            attacker,
            defender,
            '破盾挑落!',
            `对手举盾偏${shieldTxt} · ${attacker.shortName} 贯穿${aimTxt}!`,
            { hitAim: attacker.aim, callout: '破盾穿甲!' }
          );
        }
        return;
      }

      const exposed = defender.state === 'thrustRec' || defender.state === 'shieldRec';
      const title = exposed
        ? 'COUNTER! 破绽绝杀!'
        : attacker.usedCounterThisPass
          ? 'RIPOSTE! 蓄势反杀!'
          : isThrust
            ? 'SHATTER! 猛刺破阵!'
            : 'CHARGE! 全速挑落!';
      const sub = exposed
        ? `抓住对手${defender.state === 'shieldRec' ? '收盾空门' : '猛刺后摇'} · ${attacker.shortName} 得分!`
        : `${attacker.shortName} 贯穿${attacker.aim === 'high' ? '高位头盔' : '低位胸甲'}!`;
      resolveUnhorsing(attacker, defender, title, sub, {
        isCounter: exposed || attacker.usedCounterThisPass,
        hitAim: attacker.aim,
        callout: exposed ? '抓破绽!' : '猛刺碎枪!',
      });
    }

    function resolveCombat() {
      if (state.passResolved) return;
      const p1 = state.p1;
      const p2 = state.p2;
      const d = p2.x - p1.x;
      const p1Reach = THRUST_REACH + (p1.usedCounterThisPass ? 16 : 0);
      const p2Reach = THRUST_REACH + (p2.usedCounterThisPass ? 16 : 0);
      const p1Thr = p1.state === 'thrustActive';
      const p2Thr = p2.state === 'thrustActive';

      // Both executing couched thrust simultaneously
      if (p1Thr && p2Thr && d <= Math.max(p1Reach, p2Reach) + 14) {
        const pow1 = p1.speed + (p1.usedCounterThisPass ? 65 : 0);
        const pow2 = p2.speed + (p2.usedCounterThisPass ? 65 : 0);
        const diffPow = pow1 - pow2;
        if (p1.aim === p2.aim) {
          if (Math.abs(diffPow) >= 56) {
            const w = diffPow > 0 ? p1 : p2;
            const l = w === p1 ? p2 : p1;
            resolveUnhorsing(w, l, 'OVERPOWER! 疾驰压制!', `${w.shortName} 凭借冲锋速度压碎双枪!`, {
              hitAim: w.aim,
              callout: '极速压制!',
            });
          } else {
            resolveSafePass('clash', p1, p2, 'DOUBLE SHATTER! 双枪崩裂!', '同高度猛刺硬撼，双双震退', {
              heavy: true,
              shatterBoth: true,
              hitAim: p1.aim,
              callout: '双枪崩裂!',
            });
          }
          return;
        }
        // Different aims during simultaneous thrust: speed & timing decide
        if (Math.abs(diffPow) >= 30) {
          const w = diffPow > 0 ? p1 : p2;
          const l = w === p1 ? p2 : p1;
          resolveUnhorsing(w, l, '疾驰先机! 挑落马下!', `${w.shortName} 速度更猛抢先破阵!`, { hitAim: w.aim });
          return;
        }
        const dtThr = p1.thrustStartedAt - p2.thrustStartedAt;
        if (Math.abs(dtThr) >= 0.036) {
          const w = dtThr < 0 ? p1 : p2;
          const l = w === p1 ? p2 : p1;
          resolveUnhorsing(w, l, '先发制人! 挑落马下!', `${w.shortName} 猛刺快人一线!`, { hitAim: w.aim });
          return;
        }
        resolveSafePass('clash', p1, p2, 'CLASH! 错身硬撼!', '双枪势均力敌，木屑四溅', {
          heavy: true,
          shatterBoth: true,
          callout: 'CLASH!',
        });
        return;
      }

      // Single couched thrust check (allow 28ms grace if opponent is finishing thrustStart)
      if (p1Thr && d <= p1Reach) {
        if (!(p2.state === 'thrustStart' && p2.stateTimer <= 0.028 && d > NORMAL_REACH + 10)) {
          checkSingleStrike(p1, p2, true);
          return;
        }
      }
      if (p2Thr && d <= p2Reach) {
        if (!(p1.state === 'thrustStart' && p1.stateTimer <= 0.028 && d > NORMAL_REACH + 10)) {
          checkSingleStrike(p2, p1, true);
          return;
        }
      }

      // Normal crossing contact
      if (d <= NORMAL_REACH) {
        const p1Sh = p1.state === 'shieldActive';
        const p2Sh = p2.state === 'shieldActive';
        const p1Whiff = p1.state === 'thrustRec';
        const p2Whiff = p2.state === 'thrustRec';
        const p1Exp = p1Whiff || p1.state === 'shieldRec';
        const p2Exp = p2Whiff || p2.state === 'shieldRec';

        if (p1Sh && p2Sh) {
          resolveSafePass('clash', p1, p2, '双盾交错!', '双方同时举盾护身，安全错马', { callout: '双盾交鸣!' });
          return;
        }
        if (p2Sh) {
          if (p1Whiff) {
            resolveSafePass('glance', p2, p1, '险些落马!', `${p1.shortName} 猛刺过早，被盾阵化解`, { color: p2.color });
          } else {
            checkSingleStrike(p1, p2, false);
          }
          return;
        }
        if (p1Sh) {
          if (p2Whiff) {
            resolveSafePass('glance', p1, p2, '险些落马!', `${p2.shortName} 猛刺过早，被盾阵化解`, { color: p1.color });
          } else {
            checkSingleStrike(p2, p1, false);
          }
          return;
        }
        if (p1Exp && !p2Exp) {
          checkSingleStrike(p2, p1, false);
          return;
        }
        if (p2Exp && !p1Exp) {
          checkSingleStrike(p1, p2, false);
          return;
        }
        if (p1Exp && p2Exp) {
          resolveSafePass('glance', p1, p2, '错身而过!', '双方皆露出破绽，重新列阵', { callout: '双双失准!' });
          return;
        }

        // Both gliding with standard couched lances
        const pow1 = p1.speed + (p1.counterReady ? 62 : 0);
        const pow2 = p2.speed + (p2.counterReady ? 62 : 0);
        const diff = pow1 - pow2;
        if (Math.abs(diff) >= 48) {
          const w = diff > 0 ? p1 : p2;
          const l = w === p1 ? p2 : p1;
          if (w.counterReady) {
            w.usedCounterThisPass = true;
            w.counterReady = false;
          }
          checkSingleStrike(w, l, false);
        } else {
          resolveSafePass('clash', p1, p2, 'CLASH! 枪锋相交!', '速度相当 · 催马或按猛刺/举盾打破僵局!', {
            hitAim: p1.aim,
            callout: '枪锋相交!',
          });
        }
      }
    }

    // ---- Simulation Update ----
    function updateKnight(k, dt, simDt, brakeCode, spurCode, canControl) {
      k.aimCooldown = Math.max(0, k.aimCooldown - dt);
      k.aimFlash = Math.max(0, k.aimFlash - dt * 3.8);
      k.hitFlash = Math.max(0, k.hitFlash - dt * 2.8);
      k.recoil = Math.max(0, k.recoil - simDt * 3.1);
      k.lanceFlex *= Math.pow(0.06, simDt);
      k.aimVisual = lerp(k.aimVisual, k.aim === 'high' ? 0 : 1, clamp(dt * 18, 0, 1));

      if (canControl) {
        const braking = heldKeys.has(brakeCode);
        const spurring = heldKeys.has(spurCode);
        const bonus = k.counterReady ? 26 : 0;
        let goal = BASE_SPEED + bonus;
        let sv = 0;
        if (spurring && !braking) {
          goal = MAX_SPEED + bonus;
          sv = 1;
        } else if (braking && !spurring) {
          goal = MIN_SPEED + bonus * 0.4;
          sv = -1;
        }
        k.spurVisual = lerp(k.spurVisual, sv, clamp(dt * 10, 0, 1));
        const accel = goal > k.speed ? 295 : 340;
        if (k.speed < goal) k.speed = Math.min(goal, k.speed + accel * simDt);
        else k.speed = Math.max(goal, k.speed - accel * simDt);

        if (k.state === 'thrustActive') {
          k.speed = Math.min(MAX_SPEED + 75, k.speed + 260 * simDt);
        }
      } else if (state.phase === 'passOut' || state.phase === 'unhorse') {
        k.spurVisual = lerp(k.spurVisual, 0, clamp(dt * 6, 0, 1));
        k.speed = lerp(k.speed, 195, clamp(simDt * 1.4, 0, 1));
      } else {
        k.speed = 0;
      }

      // Combat state timers
      if (k.state !== 'idle' && state.phase === 'charge') {
        k.stateTimer -= simDt;
        k.stateElapsed += simDt;
        if (k.state === 'thrustStart') {
          k.lanceExtend = lerp(k.lanceExtend, -0.26, clamp(simDt * 28, 0, 1));
          if (k.stateTimer <= 0) {
            k.state = 'thrustActive';
            k.stateTimer = THRUST_ACTIVE_DUR;
            k.stateElapsed = 0;
            k.thrustStartedAt = state.time;
            if (k.counterReady) {
              k.usedCounterThisPass = true;
              k.counterReady = false;
            }
            playThrustBurst();
            spawnDust(k.x, laneOffset(k.id), k.dir, 6, 1.15);
          }
        } else if (k.state === 'thrustActive') {
          k.lanceExtend = lerp(k.lanceExtend, 1, clamp(simDt * 38, 0, 1));
          if (k.stateTimer <= 0) {
            k.state = 'thrustRec';
            k.stateTimer = THRUST_REC_DUR;
            k.stateElapsed = 0;
          }
        } else if (k.state === 'thrustRec') {
          k.lanceExtend = lerp(k.lanceExtend, 0.22, clamp(simDt * 10, 0, 1));
          if (k.stateTimer <= 0) k.state = 'idle';
        } else if (k.state === 'shieldActive') {
          k.shieldLift = lerp(k.shieldLift, 1, clamp(simDt * 36, 0, 1));
          k.lanceExtend = lerp(k.lanceExtend, -0.1, clamp(simDt * 18, 0, 1));
          if (k.stateTimer <= 0) {
            k.state = 'shieldRec';
            k.stateTimer = SHIELD_REC_DUR;
            k.stateElapsed = 0;
          }
        } else if (k.state === 'shieldRec') {
          k.shieldLift = lerp(k.shieldLift, 0.15, clamp(simDt * 10, 0, 1));
          if (k.stateTimer <= 0) k.state = 'idle';
        }
      } else {
        k.lanceExtend = lerp(k.lanceExtend, 0, clamp(simDt * 10, 0, 1));
        k.shieldLift = lerp(k.shieldLift, 0, clamp(simDt * 10, 0, 1));
      }

      // Advance warhorse
      k.x += k.dir * k.speed * simDt;
      if (state.phase === 'charge' || state.phase === 'passOut' || state.phase === 'unhorse') {
        const rate = 6.5 + (k.speed / MAX_SPEED) * 10.5;
        k.gallopPhase += simDt * rate;
        const step = Math.floor(k.gallopPhase / Math.PI);
        if (step !== k.hoofStep) {
          k.hoofStep = step;
          if (k.x > 0 && k.x < 1000) {
            const isSpur = k.speed > BASE_SPEED + 42;
            spawnDust(k.x - k.dir * 8, laneOffset(k.id), k.dir, isSpur ? 4 : 2, isSpur ? 1.15 : 0.85);
            if (state.phase === 'charge') playHoofbeat(isSpur, k.id);
          }
        }
        if (k.spurVisual > 0.45 && k.x > 20 && k.x < 980) {
          k.steamTimer -= simDt;
          if (k.steamTimer <= 0) {
            k.steamTimer = 0.14;
            dustPuffs.push({
              lx: k.x + k.dir * 52,
              yOff: -72 + laneOffset(k.id),
              vx: k.dir * (k.speed * 0.25),
              vy: -24,
              r: 3.2,
              life: 0.26,
              maxLife: 0.26,
              alpha: 0.45,
              white: true,
            });
          }
        }
      } else {
        k.gallopPhase += dt * 2.2;
      }

      // Unhorsed tumbling knight physics
      if (k.riderFly) {
        const rf = k.riderFly;
        rf.lx += rf.vx * simDt;
        rf.yOff += rf.vy * simDt;
        rf.vy += 510 * simDt;
        rf.rot += rf.vrot * simDt;
        const groundY = laneOffset(k.id) - 10;
        if (rf.yOff > groundY) {
          rf.yOff = groundY;
          if (!rf.bounced) {
            rf.bounced = true;
            rf.vy = -125;
            rf.vx *= 0.56;
            rf.vrot *= 0.45;
            spawnDust(rf.lx, laneOffset(k.id), 0, 12, 1.3);
            ctx.audio.playTone(92, 0.16, 'triangle', 0.24, 42);
            ctx.audio.playNoise(0.11, 0.2, 200, 1200);
          } else {
            rf.vy = 0;
            rf.vx *= Math.pow(0.02, simDt);
            rf.vrot *= Math.pow(0.02, simDt);
          }
        }
      }
    }

    function updateParticles(dt, simDt) {
      for (const m of motes) {
        m.x += (m.vx + Math.sin(state.time * 0.8 + m.phase) * 5) * dt;
        m.y += m.vy * dt;
        if (m.y < -8) { m.y = H * 0.82; m.x = Math.random() * W; }
        if (m.x > W + 8) m.x = -8;
      }
      for (let i = sparks.length - 1; i >= 0; i--) {
        const p = sparks[i];
        p.lx += p.vx * simDt;
        p.yOff += p.vy * simDt;
        p.vy += 460 * simDt;
        p.life -= simDt;
        if (p.life <= 0) sparks.splice(i, 1);
      }
      for (let i = splinters.length - 1; i >= 0; i--) {
        const p = splinters[i];
        p.lx += p.vx * simDt;
        p.yOff += p.vy * simDt;
        p.vy += 520 * simDt;
        p.rot += p.vrot * simDt;
        if (p.yOff > 12 && !p.bounced) {
          p.yOff = 12;
          p.vy = -Math.abs(p.vy) * 0.36;
          p.vx *= 0.62;
          p.vrot *= 0.5;
          p.bounced = true;
        }
        p.life -= simDt;
        if (p.life <= 0) splinters.splice(i, 1);
      }
      for (let i = dustPuffs.length - 1; i >= 0; i--) {
        const p = dustPuffs[i];
        p.lx += p.vx * simDt;
        p.yOff += p.vy * simDt;
        p.r += 11 * simDt;
        p.life -= simDt;
        if (p.life <= 0) dustPuffs.splice(i, 1);
      }
      for (let i = shockwaves.length - 1; i >= 0; i--) {
        const sw = shockwaves[i];
        sw.life -= dt;
        const t = 1 - clamp(sw.life / sw.maxLife, 0, 1);
        sw.r = lerp(10, sw.maxR, 1 - Math.pow(1 - t, 3));
        if (sw.life <= 0) shockwaves.splice(i, 1);
      }
      for (let i = flyingPlumes.length - 1; i >= 0; i--) {
        const fp = flyingPlumes[i];
        fp.lx += fp.vx * simDt;
        fp.yOff += fp.vy * simDt;
        fp.vy += 170 * simDt;
        fp.vx *= Math.pow(0.45, simDt);
        fp.rot += fp.vrot * simDt;
        fp.life -= simDt;
        if (fp.life <= 0) flyingPlumes.splice(i, 1);
      }
      for (let i = callouts.length - 1; i >= 0; i--) {
        const co = callouts[i];
        co.yOff += co.vy * dt;
        co.vy *= Math.pow(0.25, dt);
        co.life -= dt;
        if (co.life <= 0) callouts.splice(i, 1);
      }
    }

    function update(dt) {
      state.time += dt;
      state.flashAlpha = Math.max(0, state.flashAlpha - dt * 1.9);
      state.crowdExcite = lerp(state.crowdExcite, state.phase === 'charge' ? 0.34 : 0.14, clamp(dt * 1.4, 0, 1));
      state.shakeMag = Math.max(0, state.shakeMag - dt * 40);
      state.shakeX *= Math.pow(0.01, dt);
      state.shakeY *= Math.pow(0.01, dt);

      if (state.hitStop > 0) {
        state.hitStop -= dt;
        updateParticles(dt, dt * 0.04);
        return;
      }

      if (state.phase === 'unhorse') {
        state.phaseElapsed += dt;
        const targetScale = state.phaseElapsed < 0.62 ? 0.22 : 0.68;
        state.timeScale = lerp(state.timeScale, targetScale, clamp(dt * 7, 0, 1));
      } else if (state.phase === 'passOut') {
        state.phaseElapsed += dt;
        state.timeScale = lerp(state.timeScale, 1.05, clamp(dt * 4, 0, 1));
      } else {
        state.timeScale = 1;
      }

      const simDt = dt * state.timeScale;
      updateParticles(dt, simDt);

      if (state.phase === 'intro') {
        updateKnight(state.p1, dt, dt, 'KeyA', 'KeyD', false);
        updateKnight(state.p2, dt, dt, 'ArrowRight', 'ArrowLeft', false);
        state.introTimer -= dt;
        if (state.introTimer <= 0) {
          state.phase = 'charge';
          state.p1.speed = START_SPEED + (state.p1.counterReady ? 35 : 0);
          state.p2.speed = START_SPEED + (state.p2.counterReady ? 35 : 0);
          addCallout('CHARGE! 冲锋!', CENTER_X, -172, PAL.goldDark, 0.72, 24);
          spawnDust(state.p1.x, laneOffset(1), 1, 8, 1.2);
          spawnDust(state.p2.x, laneOffset(2), -1, 8, 1.2);
          playChargeHorn(true);
        }
        return;
      }

      if (state.phase === 'charge') {
        updateKnight(state.p1, dt, simDt, 'KeyA', 'KeyD', true);
        updateKnight(state.p2, dt, simDt, 'ArrowRight', 'ArrowLeft', true);
        const d = state.p2.x - state.p1.x;
        if (d < 340) state.crowdExcite = Math.max(state.crowdExcite, 0.52);
        resolveCombat();
      } else if (state.phase === 'passOut') {
        updateKnight(state.p1, dt, simDt, '', '', false);
        updateKnight(state.p2, dt, simDt, '', '', false);
        state.phaseTimer -= dt;
        if (state.phaseTimer <= 0) startNextPass(false);
      } else if (state.phase === 'unhorse') {
        updateKnight(state.p1, dt, simDt, '', '', false);
        updateKnight(state.p2, dt, simDt, '', '', false);
        state.phaseTimer -= dt;
        if (state.phaseTimer <= 0) {
          if (state.p1.score >= getTargetScore() || state.p2.score >= getTargetScore()) {
            state.phase = 'matchover';
            state.winner = state.p1.score >= getTargetScore() ? 1 : 2;
            state.matchOverLock = 0.35;
            ctx.reportState('won');
            ctx.reportScore(Math.max(state.p1.score, state.p2.score));
          } else {
            startNextPass(true);
          }
        }
      } else if (state.phase === 'matchover') {
        state.matchOverLock = Math.max(0, state.matchOverLock - dt);
      }
    }

    // ---- Drawing Helpers ----
    function roundRectPath(x, y, w, h, r) {
      const rr = Math.min(r, w * 0.5, h * 0.5);
      c.beginPath();
      c.moveTo(x + rr, y);
      c.lineTo(x + w - rr, y);
      c.quadraticCurveTo(x + w, y, x + w, y + rr);
      c.lineTo(x + w, y + h - rr);
      c.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
      c.lineTo(x + rr, y + h);
      c.quadraticCurveTo(x, y + h, x, y + h - rr);
      c.lineTo(x, y + rr);
      c.quadraticCurveTo(x, y, x + rr, y);
      c.closePath();
    }

    function drawPennant(x, y, len, h, color, phase, trim = PAL.gold) {
      const w1 = Math.sin(state.time * 5.2 + phase) * h * 0.28;
      const w2 = Math.sin(state.time * 5.2 + phase - 1.3) * h * 0.42;
      c.fillStyle = color;
      c.strokeStyle = PAL.ink;
      c.lineWidth = 1.2;
      c.beginPath();
      c.moveTo(x, y);
      c.quadraticCurveTo(x + len * 0.5, y + w1, x + len, y + h * 0.2 + w2);
      c.lineTo(x + len * 0.78, y + h * 0.5 + w2 * 0.8);
      c.lineTo(x + len, y + h * 0.82 + w2);
      c.quadraticCurveTo(x + len * 0.5, y + h + w1, x, y + h);
      c.closePath();
      c.fill();
      c.stroke();

      c.strokeStyle = trim;
      c.lineWidth = 1.4;
      c.beginPath();
      c.moveTo(x + 2, y + h * 0.5);
      c.quadraticCurveTo(x + len * 0.45, y + h * 0.5 + w1, x + len * 0.74, y + h * 0.5 + w2 * 0.8);
      c.stroke();
    }

    function drawSideTent(lx, fy, s, color, isLeft) {
      const tx = toX(lx);
      const tw = 96 * s;
      const th = 128 * s;
      const baseY = fy - 18 * s;
      const roofY = baseY - th;
      const stripes = 4;

      // Body
      for (let i = 0; i < stripes; i++) {
        c.fillStyle = i % 2 === 0 ? color : PAL.ivory;
        c.fillRect(tx - tw / 2 + (i * tw) / stripes, roofY + 38 * s, tw / stripes + 0.5, th - 38 * s);
      }
      c.strokeStyle = PAL.ink;
      c.lineWidth = 1.6;
      c.strokeRect(tx - tw / 2, roofY + 38 * s, tw, th - 38 * s);

      // Dark arched entry opening
      c.fillStyle = 'rgba(28, 17, 10, 0.72)';
      c.beginPath();
      c.moveTo(tx - tw * 0.22, baseY);
      c.lineTo(tx - tw * 0.22, baseY - 56 * s);
      c.quadraticCurveTo(tx, baseY - 76 * s, tx + tw * 0.22, baseY - 56 * s);
      c.lineTo(tx + tw * 0.22, baseY);
      c.closePath();
      c.fill();

      // Conical striped Gothic roof
      for (let i = 0; i < 6; i++) {
        const x0 = tx - tw * 0.62 + (i * tw * 1.24) / 6;
        const x1 = tx - tw * 0.62 + ((i + 1) * tw * 1.24) / 6;
        c.fillStyle = i % 2 === 0 ? color : PAL.ivoryLight;
        c.beginPath();
        c.moveTo(tx, roofY - 12 * s);
        c.lineTo(x0, roofY + 42 * s);
        c.lineTo(x1, roofY + 42 * s);
        c.closePath();
        c.fill();
      }
      c.strokeStyle = PAL.ink;
      c.lineWidth = 1.8;
      c.beginPath();
      c.moveTo(tx, roofY - 12 * s);
      c.lineTo(tx - tw * 0.62, roofY + 42 * s);
      c.lineTo(tx + tw * 0.62, roofY + 42 * s);
      c.closePath();
      c.stroke();

      // Gold finial & pennant
      c.strokeStyle = PAL.goldDark;
      c.lineWidth = 2.4;
      c.beginPath();
      c.moveTo(tx, roofY - 12 * s);
      c.lineTo(tx, roofY - 46 * s);
      c.stroke();
      c.fillStyle = PAL.goldBright;
      c.beginPath();
      c.arc(tx, roofY - 47 * s, 4 * s, 0, Math.PI * 2);
      c.fill();
      drawPennant(tx, roofY - 44 * s, 38 * s, 13 * s, color, isLeft ? 0.2 : 2.1);
    }

    function drawStage() {
      const fy = viewMap.floorY;
      const s = viewMap.scale;

      // Warm parchment sky gradient
      const sky = c.createLinearGradient(0, 0, 0, fy);
      sky.addColorStop(0, '#f7f1e3');
      sky.addColorStop(0.56, PAL.ivory);
      sky.addColorStop(1, '#e7d5b0');
      c.fillStyle = sky;
      c.fillRect(0, 0, W, fy + 2);

      // Subtle golden parchment weave lines
      c.fillStyle = 'rgba(180, 146, 88, 0.045)';
      for (let y = 14; y < fy; y += 22) c.fillRect(0, y, W, 1);

      // Sun disc & sunlit god-rays
      const sunX = W * 0.16;
      const sunY = fy * 0.2;
      const glow = c.createRadialGradient(sunX, sunY, 8, sunX, sunY, W * 0.34);
      glow.addColorStop(0, 'rgba(255, 250, 232, 0.72)');
      glow.addColorStop(0.35, 'rgba(254, 240, 198, 0.24)');
      glow.addColorStop(1, 'rgba(254, 240, 198, 0)');
      c.fillStyle = glow;
      c.fillRect(0, 0, W, fy);

      c.save();
      for (let i = 0; i < 4; i++) {
        const rx = sunX + i * W * 0.09;
        const rw = W * (0.045 + (i % 2) * 0.025);
        const ray = c.createLinearGradient(rx, 0, rx + W * 0.24, fy);
        ray.addColorStop(0, 'rgba(255, 249, 226, 0.22)');
        ray.addColorStop(1, 'rgba(255, 249, 226, 0)');
        c.fillStyle = ray;
        c.beginPath();
        c.moveTo(rx, 0);
        c.lineTo(rx + rw, 0);
        c.lineTo(rx + rw + W * 0.3, fy);
        c.lineTo(rx + W * 0.2, fy);
        c.closePath();
        c.fill();
      }
      c.restore();

      // Distant storybook Gothic castle silhouette
      const drawTower = (lx, w, h, roofCol) => {
        const tx = toX(lx);
        const base = fy - 86 * s;
        c.fillStyle = '#e0d3b8';
        c.strokeStyle = 'rgba(90, 73, 59, 0.3)';
        c.lineWidth = 1;
        c.fillRect(tx - w * s * 0.5, base - h * s, w * s, h * s);
        c.strokeRect(tx - w * s * 0.5, base - h * s, w * s, h * s);
        c.fillStyle = roofCol;
        c.beginPath();
        c.moveTo(tx, base - (h + w * 1.15) * s);
        c.lineTo(tx - w * s * 0.64, base - h * s + 2);
        c.lineTo(tx + w * s * 0.64, base - h * s + 2);
        c.closePath();
        c.fill();
      };
      drawTower(315, 28, 92, 'rgba(153, 27, 27, 0.28)');
      drawTower(500, 38, 128, 'rgba(194, 144, 45, 0.36)');
      drawTower(462, 24, 96, 'rgba(29, 78, 216, 0.24)');
      drawTower(538, 24, 96, 'rgba(153, 27, 27, 0.24)');
      drawTower(685, 28, 90, 'rgba(29, 78, 216, 0.28)');
      c.fillStyle = '#e3d7be';
      c.fillRect(toX(450), fy - 148 * s, 100 * s, 62 * s);

      // Rolling tapestry hills
      c.fillStyle = PAL.sageFar;
      c.beginPath();
      c.moveTo(0, fy);
      c.quadraticCurveTo(W * 0.22, fy - 122 * s, W * 0.5, fy - 86 * s);
      c.quadraticCurveTo(W * 0.78, fy - 124 * s, W, fy - 74 * s);
      c.lineTo(W, fy);
      c.closePath();
      c.fill();

      c.fillStyle = PAL.sageMid;
      c.beginPath();
      c.moveTo(0, fy);
      c.quadraticCurveTo(W * 0.3, fy - 78 * s, W * 0.64, fy - 58 * s);
      c.quadraticCurveTo(W * 0.86, fy - 72 * s, W, fy - 50 * s);
      c.lineTo(W, fy);
      c.closePath();
      c.fill();

      // Grand Wooden Viewing Pavilion
      const pavL = toX(122);
      const pavR = toX(878);
      const pavW = pavR - pavL;
      const pavBot = fy - 24 * s;
      const pavDeck = fy - 76 * s;
      const pavEave = fy - 154 * s;
      const pavPeak = fy - 208 * s;

      // Pavilion interior recessed shadow
      c.fillStyle = '#402c1d';
      c.fillRect(pavL, pavEave, pavW, pavBot - pavEave);

      // Cheerful medieval spectator crowd
      for (const sp of spectators) {
        const sx = toX(sp.lx);
        const hopFreq = 4.5 + state.crowdExcite * 9.5;
        const hop = Math.abs(Math.sin(state.time * hopFreq + sp.phase)) * (1.5 + state.crowdExcite * 10.5) * s;
        const sy = (sp.row === 0 ? pavDeck - 18 * s : pavDeck - 2 * s) - hop;
        const sc = s * sp.h * (sp.row === 0 ? 0.9 : 1.0);
        c.fillStyle = sp.color;
        c.beginPath();
        c.arc(sx, sy + 11 * sc, 6.2 * sc, Math.PI, 0);
        c.lineTo(sx + 6.5 * sc, sy + 20 * sc);
        c.lineTo(sx - 6.5 * sc, sy + 20 * sc);
        c.closePath();
        c.fill();
        // Raised cheering arms
        if (state.crowdExcite > 0.56 && Math.sin(state.time * 10 + sp.phase) > -0.2) {
          c.strokeStyle = sp.color;
          c.lineWidth = 2.2 * sc;
          c.beginPath();
          c.moveTo(sx - 4 * sc, sy + 9 * sc);
          c.lineTo(sx - 8 * sc, sy - 1 * sc);
          c.moveTo(sx + 4 * sc, sy + 9 * sc);
          c.lineTo(sx + 8 * sc, sy - 1 * sc);
          c.stroke();
        }
        c.fillStyle = '#f1d4b3';
        c.beginPath();
        c.arc(sx, sy + 2 * sc, 3.8 * sc, 0, Math.PI * 2);
        c.fill();
        if (sp.hat === 'wimple') {
          c.fillStyle = PAL.ivoryLight;
          c.beginPath();
          c.arc(sx, sy + 0.5 * sc, 4.4 * sc, Math.PI * 0.95, Math.PI * 2.05);
          c.fill();
        } else if (sp.hat === 'cap') {
          c.fillStyle = PAL.gold;
          c.fillRect(sx - 4.2 * sc, sy - 3.2 * sc, 8.4 * sc, 2.6 * sc);
        }
      }

      // Lower timber wall & heraldic tapestry panels
      c.fillStyle = PAL.woodDark;
      c.fillRect(pavL - 4, pavDeck, pavW + 8, pavBot - pavDeck);
      const bays = 12;
      const bayW = pavW / bays;
      for (let i = 0; i < bays; i++) {
        const bx = pavL + i * bayW;
        const isCenter = i === 5 || i === 6;
        const drapeCol = isCenter ? PAL.goldDark : i < 5 ? PAL.crimson : PAL.blue;
        c.fillStyle = drapeCol;
        c.fillRect(bx + 4, pavDeck + 5 * s, bayW - 8, pavBot - pavDeck - 11 * s);
        c.strokeStyle = PAL.gold;
        c.lineWidth = 1.4;
        c.strokeRect(bx + 4, pavDeck + 5 * s, bayW - 8, pavBot - pavDeck - 11 * s);
        // Gold heraldic diamond
        const cx = bx + bayW * 0.5;
        const cy = pavDeck + (pavBot - pavDeck) * 0.5;
        c.fillStyle = isCenter ? PAL.goldBright : PAL.ivory;
        c.beginPath();
        c.moveTo(cx, cy - 8 * s);
        c.lineTo(cx + 6 * s, cy);
        c.lineTo(cx, cy + 8 * s);
        c.lineTo(cx - 6 * s, cy);
        c.closePath();
        c.fill();

        // Timber pillar
        c.fillStyle = PAL.woodLight;
        c.fillRect(bx - 3.2 * s, pavEave, 6.4 * s, pavBot - pavEave);
        c.strokeStyle = PAL.ink;
        c.lineWidth = 1;
        c.strokeRect(bx - 3.2 * s, pavEave, 6.4 * s, pavBot - pavEave);
      }
      c.fillStyle = PAL.woodLight;
      c.fillRect(pavR - 3.2 * s, pavEave, 6.4 * s, pavBot - pavEave);
      c.fillStyle = PAL.woodLight;
      c.fillRect(pavL - 8, pavDeck - 3 * s, pavW + 16, 6 * s);

      // Striped Gothic Pavilion Roof
      const roofStripes = 24;
      const rw = (pavW + 28 * s) / roofStripes;
      for (let i = 0; i < roofStripes; i++) {
        const rx = pavL - 14 * s + i * rw;
        const isMid = i >= 10 && i <= 13;
        let col = i % 2 === 0 ? PAL.ivoryLight : i < 12 ? PAL.crimson : PAL.blue;
        if (isMid) col = i % 2 === 0 ? PAL.gold : i < 12 ? PAL.crimson : PAL.blue;
        const topX0 = pavL + 22 * s + (i / roofStripes) * (pavW - 44 * s);
        const topX1 = pavL + 22 * s + ((i + 1) / roofStripes) * (pavW - 44 * s);
        c.fillStyle = col;
        c.beginPath();
        c.moveTo(topX0, pavPeak);
        c.lineTo(topX1, pavPeak);
        c.lineTo(rx + rw + 0.4, pavEave);
        c.lineTo(rx, pavEave);
        c.closePath();
        c.fill();
      }
      c.strokeStyle = PAL.ink;
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(pavL + 22 * s, pavPeak);
      c.lineTo(pavR - 22 * s, pavPeak);
      c.lineTo(pavR + 14 * s, pavEave);
      c.lineTo(pavL - 14 * s, pavEave);
      c.closePath();
      c.stroke();

      // Gold scalloped valance under eave
      c.fillStyle = PAL.gold;
      for (let i = 0; i < roofStripes; i++) {
        const rx = pavL - 14 * s + i * rw + rw * 0.5;
        c.beginPath();
        c.arc(rx, pavEave, rw * 0.48, 0, Math.PI);
        c.fill();
      }

      // Center Royal Gothic Gable
      const midX = toX(500);
      c.fillStyle = PAL.woodDark;
      c.strokeStyle = PAL.goldBright;
      c.lineWidth = 2.2;
      c.beginPath();
      c.moveTo(midX, pavPeak - 34 * s);
      c.lineTo(midX + 54 * s, pavEave + 2);
      c.lineTo(midX - 54 * s, pavEave + 2);
      c.closePath();
      c.fill();
      c.stroke();
      // Rose medallion inside gable
      c.fillStyle = PAL.gold;
      c.beginPath();
      c.arc(midX, pavEave - 24 * s, 14 * s, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = PAL.crimson;
      c.beginPath();
      c.arc(midX, pavEave - 24 * s, 8 * s, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = PAL.ivoryLight;
      c.beginPath();
      c.arc(midX, pavEave - 24 * s, 3.2 * s, 0, Math.PI * 2);
      c.fill();

      // Fluttering heraldic roof pennants (skip far right if near top-right HUD pill on tiny screens)
      const poles = [
        [152, PAL.crimson, 0.0],
        [278, PAL.crimson, 0.9],
        [395, PAL.gold, 1.7],
        [500, PAL.gold, 2.5, true],
        [605, PAL.gold, 3.2],
        [722, PAL.blue, 4.1],
        [848, PAL.blue, 5.0],
      ];
      for (const [lx, col, ph, tall] of poles) {
        const px = toX(lx);
        const base = tall ? pavPeak - 34 * s : pavPeak;
        const top = base - (tall ? 46 : 38) * s;
        if (px > W - 204 && top < 60) continue;
        c.strokeStyle = PAL.goldDark;
        c.lineWidth = 2.2;
        c.beginPath();
        c.moveTo(px, base);
        c.lineTo(px, top);
        c.stroke();
        c.fillStyle = PAL.goldBright;
        c.beginPath();
        c.arc(px, top, 3.2 * s, 0, Math.PI * 2);
        c.fill();
        drawPennant(px, top + 2, (tall ? 42 : 34) * s, 11 * s, col, ph);
      }

      // Flanking tournament entry tents
      drawSideTent(56, fy, s, PAL.crimson, true);
      drawSideTent(944, fy, s, PAL.blue, false);

      // Sunlit sandy tilt-yard ground
      const ground = c.createLinearGradient(0, fy - 26 * s, 0, H);
      ground.addColorStop(0, PAL.sandTop);
      ground.addColorStop(0.28, PAL.sandMid);
      ground.addColorStop(1, PAL.sandDeep);
      c.fillStyle = ground;
      c.fillRect(0, fy - 26 * s, W, H - fy + 26 * s);

      // Back wooden fence edge
      c.fillStyle = PAL.wood;
      c.fillRect(0, fy - 30 * s, W, 5 * s);
      c.strokeStyle = PAL.ink;
      c.lineWidth = 1.2;
      c.beginPath();
      c.moveTo(0, fy - 30 * s);
      c.lineTo(W, fy - 30 * s);
      c.stroke();

      // Gallop lane hoof tracks
      c.fillStyle = 'rgba(116, 86, 48, 0.22)';
      c.fillRect(0, fy - 9 * s, W, 8 * s);
      c.fillRect(0, fy + 8 * s, W, 11 * s);

      // Subtle pebbles
      for (const pb of pebbles) {
        c.fillStyle = pb.tone;
        c.beginPath();
        c.ellipse(toX(pb.lx), fy - 18 * s + pb.ly * (H - fy + 10 * s), pb.r * s * 1.4, pb.r * s * 0.65, 0, 0, Math.PI * 2);
        c.fill();
      }

      // Center crossing chalk line & medallion
      c.strokeStyle = 'rgba(250, 245, 234, 0.62)';
      c.lineWidth = 3 * s;
      c.setLineDash([7 * s, 5 * s]);
      c.beginPath();
      c.moveTo(midX, fy - 25 * s);
      c.lineTo(midX, H - 46);
      c.stroke();
      c.setLineDash([]);

      c.strokeStyle = 'rgba(194, 144, 45, 0.5)';
      c.lineWidth = 2;
      c.beginPath();
      c.ellipse(midX, fy + 4 * s, 44 * s, 11 * s, 0, 0, Math.PI * 2);
      c.stroke();

      // Ambient floating golden dust motes
      for (const m of motes) {
        const a = m.alpha * (0.65 + 0.35 * Math.sin(state.time * 2.1 + m.phase));
        c.fillStyle = `rgba(255, 248, 214, ${a.toFixed(3)})`;
        c.beginPath();
        c.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        c.fill();
      }
    }

    // Low decorative timber tilt-barrier between far lane (P2) and near lane (P1)
    function drawTiltBarrier() {
      const fy = viewMap.floorY;
      const s = viewMap.scale;
      const railBase = fy + 2 * s;
      const railH = 22 * s; // strictly below saddle/chest/shield so zero occlusion!
      const lx0 = toX(24);
      const lx1 = toX(976);

      c.fillStyle = 'rgba(42, 26, 12, 0.24)';
      c.fillRect(lx0, railBase + 1, lx1 - lx0, 4 * s);

      // Painted horizontal rail beams
      c.fillStyle = PAL.woodLight;
      c.fillRect(lx0, railBase - railH, lx1 - lx0, 6 * s);
      c.fillStyle = PAL.wood;
      c.fillRect(lx0, railBase - railH * 0.52, lx1 - lx0, 5 * s);
      c.strokeStyle = PAL.ink;
      c.lineWidth = 1.1;
      c.strokeRect(lx0, railBase - railH, lx1 - lx0, 6 * s);

      // Vertical posts with gold caps
      for (let lx = 40; lx <= 960; lx += 92) {
        const px = toX(lx);
        const isMid = lx === 500;
        const pw = (isMid ? 8.5 : 6) * s;
        const ph = (isMid ? railH + 8 * s : railH + 3 * s);
        c.fillStyle = isMid ? PAL.woodDark : PAL.wood;
        c.fillRect(px - pw / 2, railBase - ph, pw, ph);
        c.strokeStyle = PAL.ink;
        c.strokeRect(px - pw / 2, railBase - ph, pw, ph);
        c.fillStyle = isMid ? PAL.goldBright : lx < 500 ? PAL.crimson : PAL.blue;
        c.beginPath();
        c.arc(px, railBase - ph, (isMid ? 4.4 : 2.8) * s, 0, Math.PI * 2);
        c.fill();
      }
    }

    function drawHorseLeg(hx, hy, phase, color, dark, s) {
      const swing = Math.sin(phase) * 0.68;
      const kneeBend = Math.max(0, Math.sin(phase - 0.9)) * 0.85;
      const kx = hx + Math.sin(swing) * 18 * s;
      const ky = hy + Math.cos(swing) * 17 * s;
      const fx = kx + Math.sin(swing - kneeBend) * 18 * s;
      const fy = ky + Math.cos(swing - kneeBend) * 17 * s;

      c.strokeStyle = PAL.ink;
      c.lineWidth = 8.4 * s;
      c.lineCap = 'round';
      c.lineJoin = 'round';
      c.beginPath();
      c.moveTo(hx, hy);
      c.lineTo(kx, ky);
      c.lineTo(fx, fy);
      c.stroke();

      c.strokeStyle = color;
      c.lineWidth = 5.4 * s;
      c.stroke();

      // Iron hoof
      c.fillStyle = dark;
      c.beginPath();
      c.ellipse(fx + 1.5 * s, fy + 1.5 * s, 4 * s, 2.7 * s, 0, 0, Math.PI * 2);
      c.fill();
    }

    function drawKiteShield(x, y, s, k, scale, glowAlpha, perfectGlow) {
      c.save();
      c.translate(x, y);
      c.scale(scale, scale);
      if (glowAlpha > 0.05) {
        c.shadowColor = perfectGlow ? PAL.white : PAL.goldBright;
        c.shadowBlur = perfectGlow ? 22 : 14;
      }
      const w = 15 * s;
      const h = 23 * s;
      c.beginPath();
      c.moveTo(0, -h);
      c.quadraticCurveTo(w * 1.08, -h * 0.88, w, -h * 0.12);
      c.quadraticCurveTo(w * 0.72, h * 0.62, 0, h);
      c.quadraticCurveTo(-w * 0.72, h * 0.62, -w, -h * 0.12);
      c.quadraticCurveTo(-w * 1.08, -h * 0.88, 0, -h);
      c.closePath();
      c.fillStyle = k.color;
      c.fill();
      c.shadowBlur = 0;

      // Heraldic emblem
      c.fillStyle = PAL.goldBright;
      if (k.id === 1) {
        // Bold golden cross
        c.fillRect(-2.4 * s, -h * 0.72, 4.8 * s, h * 1.42);
        c.fillRect(-w * 0.7, -h * 0.16, w * 1.4, 4.6 * s);
      } else {
        // Bold golden double chevron
        c.strokeStyle = PAL.goldBright;
        c.lineWidth = 3.6 * s;
        c.beginPath();
        c.moveTo(-w * 0.62, -h * 0.08);
        c.lineTo(0, -h * 0.48);
        c.lineTo(w * 0.62, -h * 0.08);
        c.moveTo(-w * 0.52, h * 0.34);
        c.lineTo(0, -h * 0.04);
        c.lineTo(w * 0.52, h * 0.34);
        c.stroke();
      }

      // Gold beveled rim & steel boss
      c.strokeStyle = perfectGlow ? PAL.white : PAL.gold;
      c.lineWidth = 2.6 * s;
      c.stroke();
      c.strokeStyle = PAL.ink;
      c.lineWidth = 1.3 * s;
      c.stroke();
      c.fillStyle = PAL.steel;
      c.beginPath();
      c.arc(0, -2 * s, 3.2 * s, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }

    function drawPlume(x, y, s, k, wave) {
      c.save();
      c.translate(x, y);
      const layers = [
        [k.dark, 0, 1.0],
        [k.bright, -3, 0.92],
        [PAL.ivoryLight, -5.5, 0.62],
      ];
      for (const [col, dy, mul] of layers) {
        c.fillStyle = col;
        c.beginPath();
        c.moveTo(0, dy * s * 0.3);
        c.quadraticCurveTo(-20 * s * mul, (-18 + dy + wave * 6) * s, -40 * s * mul, (-6 + dy + wave * 11) * s);
        c.quadraticCurveTo(-22 * s * mul, (2 + dy + wave * 5) * s, 0, (4 + dy * 0.2) * s);
        c.closePath();
        c.fill();
      }
      c.restore();
    }

    function drawKnight(k) {
      const s = viewMap.scale;
      const sx = toX(ctx.smoothNet ? ctx.smoothNet(k.id === 1 ? 'p1x' : 'p2x', k.x, 8.2, 220) : k.x);
      const baseY = viewMap.floorY + laneOffset(k.id) * s;
      const d = k.dir;
      const moving = k.speed > 10;
      const gp = k.gallopPhase;
      const bounce = moving ? Math.sin(gp * 2) * 4.5 * s : Math.sin(gp) * 1.1 * s;
      const pitch = moving ? Math.cos(gp * 2) * 0.045 - k.recoil * 0.16 : 0;
      const wave = Math.sin(state.time * 12 + k.id * 2);
      const aimT = k.aimVisual; // 0 = high, 1 = low

      // Ground shadow
      c.save();
      c.fillStyle = 'rgba(42, 26, 12, 0.28)';
      c.beginPath();
      c.ellipse(sx, baseY + 2 * s, (46 + (moving ? 5 : 0)) * s, 8 * s, 0, 0, Math.PI * 2);
      c.fill();

      c.translate(sx, baseY);
      c.scale(d, 1);

      // Far horse legs
      const hipX = -22 * s;
      const shX = 22 * s;
      const legY = -36 * s + bounce;
      drawHorseLeg(hipX - 2 * s, legY, moving ? gp + 0.95 : -0.1, k.horseDark, PAL.ink, s);
      drawHorseLeg(shX + 2 * s, legY, moving ? gp + 4.05 : 0.12, k.horseDark, PAL.ink, s);

      c.save();
      c.translate(0, -48 * s + bounce);
      c.rotate(pitch);

      // Flowing horse tail
      c.strokeStyle = k.horseDark;
      c.lineWidth = 6.5 * s;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(-36 * s, -4 * s);
      c.quadraticCurveTo(-56 * s, (-8 + wave * 6) * s, (-66 - k.speed * 0.05) * s, (8 + wave * 10) * s);
      c.stroke();

      // Horse barrel body
      c.fillStyle = k.horseCol;
      c.strokeStyle = PAL.ink;
      c.lineWidth = 2 * s;
      c.beginPath();
      c.ellipse(0, 0, 38 * s, 20 * s, 0, 0, Math.PI * 2);
      c.fill();
      c.stroke();

      // Embroidered draped caparison (barding cloth)
      const flutter = Math.sin(state.time * 14 + k.id) * (moving ? 4.5 : 1) * s;
      c.fillStyle = k.color;
      c.beginPath();
      c.moveTo(-38 * s, -8 * s);
      c.quadraticCurveTo(-44 * s - flutter * 0.5, 14 * s, -34 * s - flutter, 25 * s);
      c.lineTo(-10 * s, 21 * s + flutter * 0.3);
      c.lineTo(14 * s, 24 * s - flutter * 0.3);
      c.lineTo(36 * s, 21 * s);
      c.quadraticCurveTo(42 * s, 6 * s, 34 * s, -12 * s);
      c.quadraticCurveTo(0, -18 * s, -38 * s, -8 * s);
      c.closePath();
      c.fill();
      c.strokeStyle = PAL.gold;
      c.lineWidth = 2.4 * s;
      c.stroke();
      c.strokeStyle = PAL.ink;
      c.lineWidth = 1.4 * s;
      c.stroke();

      // Heraldic gold stripes on barding
      c.fillStyle = PAL.goldBright;
      for (const mx of [-20, 20]) {
        c.beginPath();
        c.moveTo(mx * s, 1 * s);
        c.lineTo((mx + 6) * s, 8 * s);
        c.lineTo(mx * s, 15 * s);
        c.lineTo((mx - 6) * s, 8 * s);
        c.closePath();
        c.fill();
      }

      // Arched neck & armored head (chanfron)
      c.fillStyle = k.horseCol;
      c.strokeStyle = PAL.ink;
      c.lineWidth = 2 * s;
      c.beginPath();
      c.moveTo(22 * s, -12 * s);
      c.quadraticCurveTo(38 * s, -38 * s, 50 * s, -44 * s);
      c.lineTo(56 * s, -36 * s);
      c.quadraticCurveTo(46 * s, -20 * s, 36 * s, -2 * s);
      c.closePath();
      c.fill();
      c.stroke();

      // Cloth crinet / neck drape
      c.fillStyle = k.color;
      c.beginPath();
      c.moveTo(20 * s, -12 * s);
      c.quadraticCurveTo(31 * s, -32 * s, 45 * s, -41 * s);
      c.lineTo(40 * s, -44 * s);
      c.quadraticCurveTo(25 * s, -33 * s, 14 * s, -14 * s);
      c.closePath();
      c.fill();
      c.strokeStyle = PAL.gold;
      c.lineWidth = 1.3 * s;
      c.stroke();

      // Head & steel chanfron mask
      c.fillStyle = k.horseCol;
      c.strokeStyle = PAL.ink;
      c.lineWidth = 1.8 * s;
      c.beginPath();
      c.moveTo(46 * s, -44 * s);
      c.lineTo(63 * s, -30 * s);
      c.lineTo(58 * s, -23 * s);
      c.lineTo(43 * s, -33 * s);
      c.closePath();
      c.fill();
      c.stroke();

      c.fillStyle = PAL.steel;
      c.beginPath();
      c.moveTo(47 * s, -44 * s);
      c.lineTo(62 * s, -31 * s);
      c.lineTo(56 * s, -31 * s);
      c.lineTo(45 * s, -40 * s);
      c.closePath();
      c.fill();
      c.stroke();

      // Horse head tiny plume
      c.fillStyle = k.bright;
      c.beginPath();
      c.moveTo(47 * s, -44 * s);
      c.quadraticCurveTo(38 * s, (-55 + wave * 3) * s, 30 * s, (-48 + wave * 5) * s);
      c.quadraticCurveTo(39 * s, -45 * s, 45 * s, -42 * s);
      c.closePath();
      c.fill();

      // High-cantle saddle
      c.fillStyle = PAL.woodDark;
      c.strokeStyle = PAL.gold;
      c.lineWidth = 1.6 * s;
      c.beginPath();
      c.moveTo(-16 * s, -14 * s);
      c.lineTo(-12 * s, -28 * s);
      c.quadraticCurveTo(-2 * s, -17 * s, 10 * s, -25 * s);
      c.lineTo(13 * s, -14 * s);
      c.closePath();
      c.fill();
      c.stroke();

      // Mounted Knight Body (unless unhorsed!)
      if (!k.unhorsed) {
        const lean = 0.1 + k.spurVisual * 0.14 + k.lanceExtend * 0.24 - k.recoil * 0.42;
        c.save();
        c.translate(-1 * s, -20 * s);
        c.rotate(lean);

        // Armored leg in stirrup
        c.strokeStyle = PAL.ink;
        c.lineWidth = 9 * s;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(-2 * s, 2 * s);
        c.lineTo(8 * s, 14 * s);
        c.lineTo(4 * s, 28 * s);
        c.stroke();
        c.strokeStyle = PAL.steelMid;
        c.lineWidth = 5.6 * s;
        c.stroke();

        // Steel cuirass & team tabard
        c.fillStyle = k.hitFlash > 0.2 ? PAL.white : PAL.steel;
        c.strokeStyle = PAL.ink;
        c.lineWidth = 2 * s;
        roundRectPath(-11 * s, -34 * s, 23 * s, 34 * s, 6 * s);
        c.fill();
        c.stroke();

        // Surcoat tabard sash
        c.fillStyle = k.color;
        c.fillRect(-5 * s, -32 * s, 12 * s, 31 * s);
        c.fillStyle = PAL.goldBright;
        c.fillRect(-1 * s, -32 * s, 4 * s, 31 * s);

        // Gold belt
        c.fillStyle = PAL.goldDark;
        c.fillRect(-11 * s, -7 * s, 23 * s, 4.5 * s);

        // Specular breastplate glint
        c.fillStyle = 'rgba(255,255,255,0.6)';
        c.beginPath();
        c.ellipse(5 * s, -22 * s, 2.6 * s, 8 * s, -0.2, 0, Math.PI * 2);
        c.fill();

        // Flowing helmet plume (behind helm)
        if (!k.plumeLost) drawPlume(-4 * s, -52 * s, s, k, wave);

        // Frog-mouth Gothic Great Helm
        c.fillStyle = PAL.steel;
        c.strokeStyle = PAL.ink;
        c.lineWidth = 2 * s;
        c.beginPath();
        c.moveTo(-10 * s, -35 * s);
        c.lineTo(-10 * s, -52 * s);
        c.quadraticCurveTo(0, -61 * s, 10 * s, -51 * s);
        c.lineTo(15 * s, -42 * s);
        c.lineTo(8 * s, -34 * s);
        c.closePath();
        c.fill();
        c.stroke();

        // Visor eye slit & brass crest
        c.fillStyle = PAL.ink;
        c.fillRect(2 * s, -45.5 * s, 10 * s, 2.8 * s);
        c.strokeStyle = PAL.gold;
        c.lineWidth = 1.8 * s;
        c.beginPath();
        c.moveTo(-9 * s, -36 * s);
        c.lineTo(8 * s, -35 * s);
        c.stroke();

        // Layered steel pauldron
        c.fillStyle = PAL.steelMid;
        c.strokeStyle = PAL.ink;
        c.lineWidth = 1.8 * s;
        c.beginPath();
        c.ellipse(-1 * s, -28 * s, 9.5 * s, 8 * s, 0.2, 0, Math.PI * 2);
        c.fill();
        c.stroke();

        // Counter-ready golden aura behind lance
        const isGolden = k.counterReady || k.usedCounterThisPass;
        // Couched Painted Jousting Lance (stabilized to lock onto HIGH helm vs LOW chest!)
        const shPivotX = 2 * s;
        const shPivotY = lerp(-30, -14, aimT) * s;
        const whiffDrop = k.state === 'thrustRec' ? 0.24 : k.state === 'shieldRec' ? 0.14 : 0;
        const angle = lerp(-0.17, 0.05, aimT) + whiffDrop - lean - pitch + k.lanceFlex * 0.18;
        const ext = k.lanceExtend * 42 * s;
        const lanceLen = (k.lanceBroken ? 42 : 128) * s;

        c.save();
        c.translate(shPivotX + ext, shPivotY);
        c.rotate(angle);

        // Subtle dashed aim sightline during charge for razor-sharp readability
        if (state.phase === 'charge' && !state.passResolved && !k.lanceBroken && k.state !== 'shieldActive') {
          c.strokeStyle = k.id === 1 ? 'rgba(153, 27, 27, 0.34)' : 'rgba(29, 78, 216, 0.34)';
          c.lineWidth = 2 * s;
          c.setLineDash([6 * s, 6 * s]);
          c.beginPath();
          c.moveTo(lanceLen + 6 * s, 0);
          c.lineTo(lanceLen + 88 * s, 0);
          c.stroke();
          c.setLineDash([]);
        }

        // Thrust motion streak
        if (k.state === 'thrustActive' && !k.lanceBroken) {
          const st = c.createLinearGradient(lanceLen - 90 * s, 0, lanceLen + 20 * s, 0);
          st.addColorStop(0, 'rgba(250, 204, 21, 0)');
          st.addColorStop(1, isGolden ? 'rgba(250, 204, 21, 0.72)' : 'rgba(255, 255, 255, 0.65)');
          c.fillStyle = st;
          c.beginPath();
          c.moveTo(lanceLen + 18 * s, 0);
          c.lineTo(lanceLen - 92 * s, -12 * s);
          c.lineTo(lanceLen - 92 * s, 12 * s);
          c.closePath();
          c.fill();
        }

        // Butt grip behind vamplate
        c.fillStyle = PAL.woodDark;
        c.fillRect(-20 * s, -4 * s, 26 * s, 8 * s);

        // Clipped tapered barber-pole painted lance shaft
        c.save();
        c.beginPath();
        c.moveTo(6 * s, -6.2 * s);
        c.lineTo(lanceLen, k.lanceBroken ? -3.8 * s : -2.2 * s);
        if (k.lanceBroken) {
          c.lineTo(lanceLen - 7 * s, 0);
          c.lineTo(lanceLen + 4 * s, 2.2 * s);
          c.lineTo(lanceLen - 4 * s, 4.2 * s);
        } else {
          c.lineTo(lanceLen, 2.2 * s);
        }
        c.lineTo(6 * s, 6.2 * s);
        c.closePath();
        c.clip();
        c.fillStyle = isGolden ? PAL.goldPale : PAL.ivoryLight;
        c.fillRect(4 * s, -8 * s, lanceLen + 6 * s, 16 * s);
        c.fillStyle = isGolden ? PAL.gold : k.color;
        for (let sxp = 4; sxp < 134; sxp += 18) {
          c.beginPath();
          c.moveTo(sxp * s, -9 * s);
          c.lineTo((sxp + 9) * s, -9 * s);
          c.lineTo((sxp + 16) * s, 9 * s);
          c.lineTo((sxp + 7) * s, 9 * s);
          c.closePath();
          c.fill();
        }
        c.restore();

        c.strokeStyle = isGolden ? PAL.goldBright : PAL.ink;
        c.lineWidth = (isGolden ? 2.2 : 1.5) * s;
        c.beginPath();
        c.moveTo(6 * s, -6.2 * s);
        c.lineTo(lanceLen, k.lanceBroken ? -3.8 * s : -2.2 * s);
        if (k.lanceBroken) {
          c.lineTo(lanceLen - 7 * s, 0);
          c.lineTo(lanceLen + 4 * s, 2.2 * s);
          c.lineTo(lanceLen - 4 * s, 4.2 * s);
        } else {
          c.lineTo(lanceLen, 2.2 * s);
        }
        c.lineTo(6 * s, 6.2 * s);
        c.closePath();
        c.stroke();

        // Steel vamplate cone guard
        c.fillStyle = PAL.steel;
        c.strokeStyle = PAL.ink;
        c.lineWidth = 1.6 * s;
        c.beginPath();
        c.moveTo(2 * s, -12 * s);
        c.lineTo(18 * s, -4.5 * s);
        c.lineTo(18 * s, 4.5 * s);
        c.lineTo(2 * s, 12 * s);
        c.closePath();
        c.fill();
        c.stroke();

        if (!k.lanceBroken) {
          // Tiny fluttering lance pennon near tip
          drawPennant(lanceLen - 26 * s, 2 * s, -22 * s, 10 * s, k.bright, k.id * 1.4 + 0.5);
          // 3-prong coronel steel lance tip
          c.fillStyle = PAL.steel;
          c.strokeStyle = PAL.ink;
          c.lineWidth = 1.5 * s;
          c.beginPath();
          c.moveTo(lanceLen - 2 * s, -3.5 * s);
          c.lineTo(lanceLen + 13 * s, 0);
          c.lineTo(lanceLen - 2 * s, 3.5 * s);
          c.closePath();
          c.fill();
          c.stroke();

          // Startup pullback telegraph flash!
          if (k.state === 'thrustStart') {
            const pulse = 8 + Math.sin(state.time * 60) * 3;
            c.fillStyle = PAL.goldBright;
            c.beginPath();
            c.arc(lanceLen + 12 * s, 0, pulse * s, 0, Math.PI * 2);
            c.fill();
            c.fillStyle = PAL.white;
            c.beginPath();
            c.arc(lanceLen + 12 * s, 0, pulse * 0.5 * s, 0, Math.PI * 2);
            c.fill();
          }
        }
        c.restore();

        // Heraldic Kite Shield (snaps to HIGH helm or LOW chest when raised!)
        const activeShieldAim = k.state === 'shieldActive' ? (k.shieldAim === 'high' ? 0 : 1) : aimT;
        const shXPos = lerp(12, 34, k.shieldLift) * s;
        const shYPos = lerp(lerp(-30, -14, activeShieldAim), lerp(-46, -18, activeShieldAim), k.shieldLift) * s
          + (k.state === 'shieldRec' ? 14 * s : 0);
        const isPerfectWin = k.state === 'shieldActive' && k.stateElapsed <= PERFECT_DEFLECT_WIN;
        drawKiteShield(shXPos, shYPos, s, k, 1 + k.shieldLift * 0.24, k.shieldLift, isPerfectWin);

        // Glowing curved parry arc during active shield window
        if (k.state === 'shieldActive') {
          c.save();
          c.strokeStyle = isPerfectWin ? PAL.white : PAL.goldBright;
          c.lineWidth = (isPerfectWin ? 5 : 3.5) * s;
          c.globalAlpha = 0.88;
          c.beginPath();
          c.arc(shXPos + 4 * s, shYPos, 30 * s, -0.95, 0.95);
          c.stroke();
          c.restore();
        }

        c.restore();
      }
      c.restore();

      // Near horse legs (drawn over bottom of barding for clean stride silhouette)
      drawHorseLeg(hipX + 2 * s, legY, moving ? gp : 0.08, k.horseCol, PAL.ink, s);
      drawHorseLeg(shX - 2 * s, legY, moving ? gp + 3.15 : -0.06, k.horseCol, PAL.ink, s);
      c.restore();

      // Unhorsed tumbling knight drawn in world space
      if (k.riderFly) {
        const rf = k.riderFly;
        c.save();
        c.translate(toX(rf.lx), viewMap.floorY + rf.yOff * s);
        c.rotate(rf.rot);
        c.scale(d, 1);
        c.fillStyle = PAL.steel;
        c.strokeStyle = PAL.ink;
        c.lineWidth = 2 * s;
        roundRectPath(-10 * s, -16 * s, 20 * s, 30 * s, 5 * s);
        c.fill();
        c.stroke();
        c.fillStyle = k.color;
        c.fillRect(-4 * s, -14 * s, 10 * s, 26 * s);
        // Great helm
        c.fillStyle = PAL.steel;
        c.beginPath();
        c.arc(1 * s, -24 * s, 10 * s, 0, Math.PI * 2);
        c.fill();
        c.stroke();
        c.fillStyle = PAL.ink;
        c.fillRect(2 * s, -26 * s, 8 * s, 2.6 * s);
        // Flailing limbs
        c.strokeStyle = PAL.steelMid;
        c.lineWidth = 5 * s;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(-4 * s, 12 * s);
        c.lineTo(-16 * s, 26 * s);
        c.moveTo(5 * s, 12 * s);
        c.lineTo(15 * s, 28 * s);
        c.moveTo(-6 * s, -10 * s);
        c.lineTo(-22 * s, -22 * s);
        c.moveTo(6 * s, -10 * s);
        c.lineTo(22 * s, -18 * s);
        c.stroke();
        c.restore();
      }

      // World-space un-flipped indicators (HIGH/LOW chevron, speed bar, status callout)
      if (!k.unhorsed && (state.phase === 'charge' || state.phase === 'intro') && !state.passResolved) {
        drawKnightIndicators(k, sx, baseY, s);
      }
    }

    function drawKnightIndicators(k, sx, baseY, s) {
      const isHigh = k.aim === 'high';
      const sep = Math.max(0, state.p2.x - state.p1.x);
      const reachOff = Math.min(92 + k.lanceExtend * 22, Math.max(40, sep * 0.34));
      const badgeX = clamp(sx + k.dir * reachOff * s, 30, W - 30);
      const badgeY = baseY + lerp(-124, -76, k.aimVisual) * s;
      const pulse = 1 + k.aimFlash * 0.22 + Math.sin(state.time * 9 + k.id) * 0.04;
      const r = Math.max(14, 17 * s);

      // Glowing heraldic 高 / 低 chevron badge (team-colored fill + gold HIGH / ivory LOW rim)
      c.save();
      c.translate(badgeX, badgeY);
      c.scale(pulse, pulse);
      c.shadowColor = isHigh ? PAL.goldBright : PAL.ivoryLight;
      c.shadowBlur = 10 + k.aimFlash * 10;
      c.fillStyle = isHigh ? k.color : k.dark;
      c.strokeStyle = isHigh ? PAL.goldBright : PAL.ivoryLight;
      c.lineWidth = 2.4;
      c.beginPath();
      if (isHigh) {
        c.moveTo(0, -r * 1.15);
        c.lineTo(r, -r * 0.15);
        c.lineTo(r * 0.82, r * 0.92);
        c.lineTo(-r * 0.82, r * 0.92);
        c.lineTo(-r, -r * 0.15);
      } else {
        c.moveTo(-r * 0.82, -r * 0.92);
        c.lineTo(r * 0.82, -r * 0.92);
        c.lineTo(r, r * 0.15);
        c.lineTo(0, r * 1.15);
        c.lineTo(-r, r * 0.15);
      }
      c.closePath();
      c.fill();
      c.shadowBlur = 0;
      c.stroke();

      c.fillStyle = isHigh ? PAL.goldPale : PAL.white;
      c.font = `900 ${Math.round(Math.max(11, 13 * s))}px "PingFang SC", Georgia, serif`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(isHigh ? '高' : '低', 0, isHigh ? 2 : -1);
      c.restore();

      // Compact 3-segment speed gauge below horse hooves
      if (state.phase === 'charge') {
        const ratio = clamp((k.speed - MIN_SPEED) / (MAX_SPEED - MIN_SPEED), 0, 1);
        const gw = 54 * s;
        const gh = 5 * s;
        const gx = sx - gw / 2;
        const gy = baseY + 12 * s;
        roundRectPath(gx, gy, gw, gh, 3);
        c.fillStyle = 'rgba(34, 23, 16, 0.42)';
        c.fill();
        const fw = (gw - 2) * ratio;
        if (fw > 0.5) {
          roundRectPath(gx + 1, gy + 1, fw, gh - 2, 2);
          c.fillStyle = ratio > 0.72 ? PAL.goldBright : ratio < 0.25 ? '#94a3b8' : k.bright;
          c.fill();
        }
      }

      // Status micro-label above helm
      let tag = '';
      let tagCol = PAL.goldDark;
      if (k.state === 'shieldRec') { tag = '空门!'; tagCol = PAL.crimsonBright; }
      else if (k.state === 'thrustRec') { tag = '破绽!'; tagCol = PAL.crimsonBright; }
      else if (k.state === 'thrustStart') { tag = '猛刺!'; tagCol = PAL.goldBright; }
      else if (k.counterReady) { tag = '⚡ 蓄势反击'; tagCol = PAL.goldDark; }
      else if (state.phase === 'charge' && k.speed > MAX_SPEED - 18) { tag = '» 疾驰'; tagCol = k.color; }
      if (tag) {
        c.save();
        c.font = `900 ${Math.round(Math.max(11, 13 * s))}px "PingFang SC", Georgia, serif`;
        c.textAlign = 'center';
        c.lineWidth = 3.5;
        c.strokeStyle = PAL.ivoryLight;
        c.strokeText(tag, sx, baseY - 146 * s);
        c.fillStyle = tagCol;
        c.fillText(tag, sx, baseY - 146 * s);
        c.restore();
      }
    }

    // Dynamic crossing tension bracket when both knights close in!
    function drawCrossingZone() {
      if (state.phase !== 'charge' || state.passResolved) return;
      const d = state.p2.x - state.p1.x;
      if (d > 390 || d < 40) return;
      const s = viewMap.scale;
      const midX = toX((state.p1.x + state.p2.x) * 0.5);
      const fy = viewMap.floorY;
      const inWindow = d <= 275;
      const hot = d <= 215;
      const alpha = clamp((390 - d) / 180, 0, 0.9);

      c.save();
      c.globalAlpha = alpha;
      const span = clamp((d - 110) * 0.36, 12, 95) * s;
      const cy = fy - 94 * s;
      c.strokeStyle = hot ? PAL.goldBright : inWindow ? PAL.gold : 'rgba(90, 73, 59, 0.45)';
      c.lineWidth = hot ? 3.2 : 2;
      // Left & right tightening chevrons
      c.beginPath();
      c.moveTo(midX - span - 10 * s, cy - 16 * s);
      c.lineTo(midX - span, cy);
      c.lineTo(midX - span - 10 * s, cy + 16 * s);
      c.moveTo(midX + span + 10 * s, cy - 16 * s);
      c.lineTo(midX + span, cy);
      c.lineTo(midX + span + 10 * s, cy + 16 * s);
      c.stroke();

      if (inWindow) {
        c.font = `900 ${Math.round(Math.max(11, 12.5 * s))}px "PingFang SC", Georgia, serif`;
        c.textAlign = 'center';
        c.lineWidth = 3.5;
        c.strokeStyle = PAL.ivoryLight;
        const txt = hot ? '⚡ 决胜瞬间!' : '准备交锋';
        c.strokeText(txt, midX, cy - 30 * s);
        c.fillStyle = hot ? PAL.crimson : PAL.goldDark;
        c.fillText(txt, midX, cy - 30 * s);
      }
      c.restore();
    }

    function drawEffects() {
      const fy = viewMap.floorY;
      const s = viewMap.scale;

      for (const p of dustPuffs) {
        const a = clamp(p.life / p.maxLife, 0, 1) * p.alpha;
        c.fillStyle = p.white ? `rgba(255,255,255,${a.toFixed(3)})` : `rgba(222,202,162,${a.toFixed(3)})`;
        c.beginPath();
        c.arc(toX(p.lx), fy + p.yOff * s, p.r * s, 0, Math.PI * 2);
        c.fill();
      }

      for (const sw of shockwaves) {
        const a = clamp(sw.life / sw.maxLife, 0, 1);
        c.save();
        c.globalAlpha = a * 0.85;
        c.strokeStyle = sw.color;
        c.lineWidth = (2 + a * 5) * s;
        c.beginPath();
        c.arc(toX(sw.lx), fy + sw.yOff * s, sw.r * s, 0, Math.PI * 2);
        c.stroke();
        c.restore();
      }

      for (const sp of splinters) {
        const a = clamp(sp.life / Math.min(0.45, sp.maxLife), 0, 1);
        c.save();
        c.globalAlpha = a;
        c.translate(toX(sp.lx), fy + sp.yOff * s);
        c.rotate(sp.rot);
        c.fillStyle = sp.color;
        c.strokeStyle = PAL.ink;
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(-sp.len * 0.5 * s, -sp.thick * 0.5 * s);
        c.lineTo(sp.len * 0.55 * s, 0);
        c.lineTo(-sp.len * 0.5 * s, sp.thick * 0.5 * s);
        c.closePath();
        c.fill();
        c.stroke();
        c.restore();
      }

      for (const fp of flyingPlumes) {
        const a = clamp(fp.life / 0.5, 0, 1);
        c.save();
        c.globalAlpha = a;
        c.translate(toX(fp.lx), fy + fp.yOff * s);
        c.rotate(fp.rot);
        c.fillStyle = fp.color;
        c.beginPath();
        c.ellipse(0, 0, 16 * s, 5.5 * s, 0.2, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = PAL.ivoryLight;
        c.beginPath();
        c.ellipse(4 * s, -1.5 * s, 9 * s, 2.8 * s, 0.2, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }

      for (const p of sparks) {
        const a = clamp(p.life / p.maxLife, 0, 1);
        const px = toX(p.lx);
        const py = fy + p.yOff * s;
        c.strokeStyle = p.color;
        c.globalAlpha = a;
        c.lineWidth = p.w;
        c.beginPath();
        c.moveTo(px, py);
        c.lineTo(px - p.vx * 0.03 * s, py - p.vy * 0.03 * s);
        c.stroke();
      }
      c.globalAlpha = 1;

      if (state.flashAlpha > 0.01) {
        c.fillStyle = state.flashColor;
        c.globalAlpha = state.flashAlpha;
        c.fillRect(0, 0, W, H);
        c.globalAlpha = 1;
      }

      for (const co of callouts) {
        const a = clamp(co.life / Math.min(0.35, co.maxLife), 0, 1);
        const sc = 0.92 + (1 - clamp((co.maxLife - co.life) / 0.14, 0, 1)) * 0.22;
        c.save();
        c.globalAlpha = a;
        c.translate(clamp(toX(co.lx), 86, W - 86), fy + co.yOff * s);
        c.scale(sc, sc);
        c.font = `900 ${Math.round(co.size * clamp(s, 0.85, 1.15))}px Georgia, "PingFang SC", serif`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.lineWidth = 5;
        c.strokeStyle = PAL.ivoryLight;
        c.strokeText(co.text, 0, 0);
        c.fillStyle = co.color;
        c.fillText(co.text, 0, 0);
        c.restore();
      }
    }

    function drawScoreboard() {
      const target = getTargetScore();
      const safeRight = W - 198; // Keep top-right (x > W - 190, y < 56) completely clear!
      const bw = Math.min(504, Math.max(308, safeRight - 16));
      const bh = 60;
      let bx = (W - bw) / 2;
      let by = 10;
      if (bx + bw > safeRight) {
        if (safeRight >= bw + 12) bx = Math.max(12, safeRight - bw);
        else { bx = (W - bw) / 2; by = 60; }
      }
      const midX = bx + bw * 0.5;

      c.save();
      c.shadowColor = 'rgba(34, 23, 16, 0.22)';
      c.shadowBlur = 14;
      roundRectPath(bx, by, bw, bh, 10);
      c.fillStyle = 'rgba(250, 245, 234, 0.95)';
      c.fill();
      c.shadowBlur = 0;
      c.strokeStyle = PAL.gold;
      c.lineWidth = 2.4;
      c.stroke();

      roundRectPath(bx + 4, by + 4, bw - 8, bh - 8, 7);
      c.strokeStyle = 'rgba(194, 144, 45, 0.36)';
      c.lineWidth = 1;
      c.stroke();

      // Center round crest
      c.fillStyle = PAL.woodDark;
      roundRectPath(midX - 42, by + 10, 84, 40, 7);
      c.fill();
      c.strokeStyle = PAL.gold;
      c.lineWidth = 1.4;
      c.stroke();
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = PAL.goldBright;
      c.font = '900 13px "PingFang SC", Georgia, serif';
      c.fillText(`第 ${state.round} 局`, midX, by + 23);
      c.fillStyle = PAL.ivory;
      c.font = '700 10.5px "PingFang SC", system-ui, sans-serif';
      c.fillText(state.rally > 0 ? `连战 ${state.rally} 轮` : `先得 ${target} 分`, midX, by + 39);

      const pipCount = Math.min(10, target);
      const compact = bw < 410;
      const drawSide = (isLeft, k) => {
        const edgeX = isLeft ? bx + 14 : bx + bw - 14;
        c.textAlign = isLeft ? 'left' : 'right';
        c.fillStyle = k.color;
        c.font = `900 ${compact ? 12.5 : 14}px "PingFang SC", Georgia, serif`;
        const label = compact ? `P${k.id} ${k.score}` : `${k.name}  ${k.score}`;
        c.fillText(target > 10 ? `${label}/${target}` : label, edgeX, by + 21);

        if (target <= 10) {
          const maxSpan = bw * 0.5 - 58;
          const step = Math.min(19, maxSpan / Math.max(1, pipCount));
          const rad = pipCount > 8 ? 4.0 : pipCount > 6 ? 4.8 : 5.6;
          for (let i = 0; i < pipCount; i++) {
            const px = isLeft ? edgeX + rad + 1 + i * step : edgeX - rad - 1 - i * step;
            const py = by + 42;
            const filled = i < k.score;
            c.beginPath();
            c.arc(px, py, rad, 0, Math.PI * 2);
            c.fillStyle = filled ? k.color : 'rgba(34, 23, 16, 0.12)';
            c.fill();
            c.strokeStyle = filled ? PAL.goldBright : 'rgba(194, 144, 45, 0.55)';
            c.lineWidth = 1.4;
            c.stroke();
          }
        } else {
          // Numeric score progress bar for custom target > 10
          const barW = bw * 0.5 - 66;
          const bx0 = isLeft ? edgeX : edgeX - barW;
          roundRectPath(bx0, by + 37, barW, 9, 4);
          c.fillStyle = 'rgba(34, 23, 16, 0.12)';
          c.fill();
          const fillW = barW * clamp(k.score / target, 0, 1);
          if (fillW > 0.5) {
            roundRectPath(isLeft ? bx0 : bx0 + barW - fillW, by + 37, fillW, 9, 4);
            c.fillStyle = k.color;
            c.fill();
          }
        }
      };

      drawSide(true, state.p1);
      drawSide(false, state.p2);
      c.restore();
    }

    function drawBanners() {
      const fy = viewMap.floorY;
      if (state.phase === 'intro') {
        const text = state.introQuick
          ? `第 ${state.passInRound} 轮 · 再次冲锋!`
          : state.introTimer > state.introMax * 0.48
            ? 'EN GARDE · 列阵举枪'
            : 'READY · 即将鸣号...';
        const by = Math.max(106, fy * 0.36);
        const bw = Math.min(312, W - 36);
        c.save();
        roundRectPath(W / 2 - bw / 2, by - 26, bw, 52, 10);
        c.fillStyle = 'rgba(250, 245, 234, 0.94)';
        c.fill();
        c.strokeStyle = PAL.gold;
        c.lineWidth = 2.6;
        c.stroke();
        c.fillStyle = PAL.ink;
        c.font = `900 ${bw < 280 ? 18 : 21}px Georgia, "PingFang SC", serif`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(text, W / 2, by);
        c.restore();
      } else if (state.phase === 'passOut' || state.phase === 'unhorse') {
        const bw = Math.min(410, W - 32);
        const by = Math.max(118, fy * 0.32);
        c.save();
        roundRectPath(W / 2 - bw / 2, by - 36, bw, 74, 12);
        c.fillStyle = 'rgba(250, 245, 234, 0.96)';
        c.fill();
        c.strokeStyle = state.bannerColor;
        c.lineWidth = 3;
        c.stroke();
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillStyle = state.bannerColor;
        c.font = `900 ${bw < 360 ? 18 : 22}px Georgia, "PingFang SC", serif`;
        c.fillText(state.bannerTitle, W / 2, by - 9);
        c.fillStyle = PAL.inkSoft;
        c.font = '700 12.5px "PingFang SC", system-ui, sans-serif';
        c.fillText(state.bannerSub, W / 2, by + 18);
        c.restore();
      }
    }

    function drawControlsFooter() {
      const barH = 42;
      const y = H - barH / 2;
      c.save();
      c.fillStyle = 'rgba(34, 23, 16, 0.72)';
      c.fillRect(0, H - barH, W, barH);
      c.strokeStyle = 'rgba(194, 144, 45, 0.6)';
      c.lineWidth = 1.4;
      c.beginPath();
      c.moveTo(0, H - barH);
      c.lineTo(W, H - barH);
      c.stroke();

      const fs = W < 620 ? 10 : W < 820 ? 11.5 : 12.5;
      c.font = `700 ${fs}px "PingFang SC", system-ui, sans-serif`;
      c.textBaseline = 'middle';
      if (W < 660) {
        c.textAlign = 'center';
        c.fillStyle = PAL.ivoryLight;
        c.fillText('P1: A/D控速 · W切高/低枪 · S举盾 · F猛刺 ｜ P2: J/L · I · K · O', W / 2, y);
      } else {
        c.textAlign = 'left';
        c.fillStyle = PAL.crimsonTint;
        c.fillText('P1 绯红: [A/D] 控速 · [W] 切高/低枪 · [S] 举盾 · [F] 猛刺', 18, y);
        c.textAlign = 'right';
        c.fillStyle = PAL.blueTint;
        c.fillText('P2 蓝鹰: [J/L] 控速 · [I] 切高/低枪 · [K] 举盾 · [O] 猛刺', W - 18, y);
      }
      c.restore();
    }

    function drawMatchOver() {
      if (state.phase !== 'matchover') return;
      c.save();
      c.fillStyle = 'rgba(26, 17, 11, 0.58)';
      c.fillRect(0, 0, W, H);

      const cw = Math.min(448, W - 32);
      const ch = 332;
      const cx = (W - cw) / 2;
      const cy = Math.max(12, (H - ch) / 2);
      const winCol = state.winner === 1 ? PAL.crimson : PAL.blue;
      const winTitle = state.winner === 1 ? 'P1 绯红狮心骑士 荣耀夺冠!' : 'P2 皇家雄鹰骑士 荣耀夺冠!';

      c.shadowColor = 'rgba(0, 0, 0, 0.4)';
      c.shadowBlur = 30;
      roundRectPath(cx, cy, cw, ch, 16);
      c.fillStyle = PAL.ivoryLight;
      c.fill();
      c.shadowBlur = 0;
      c.strokeStyle = PAL.gold;
      c.lineWidth = 3.2;
      c.stroke();

      roundRectPath(cx + 9, cy + 9, cw - 18, ch - 18, 11);
      c.strokeStyle = 'rgba(194, 144, 45, 0.42)';
      c.lineWidth = 1.2;
      c.stroke();

      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = PAL.goldDark;
      c.font = '900 12.5px Georgia, "PingFang SC", serif';
      c.fillText('⚜ CHAMPION DU TOURNOI · 锦标赛冠军 ⚜', W / 2, cy + 36);

      c.fillStyle = winCol;
      c.font = `900 ${cw < 360 ? 19 : 23}px Georgia, "PingFang SC", serif`;
      c.fillText(winTitle, W / 2, cy + 72);

      c.fillStyle = PAL.ink;
      c.font = '900 38px Georgia, serif';
      c.fillText(`${state.p1.score}  :  ${state.p2.score}`, W / 2, cy + 120);

      // Rich 2x2 stats panel
      const sx = cx + 24;
      const sy = cy + 150;
      const sw = cw - 48;
      const sh = 96;
      roundRectPath(sx, sy, sw, sh, 10);
      c.fillStyle = PAL.ivory;
      c.fill();
      c.strokeStyle = 'rgba(194, 144, 45, 0.38)';
      c.lineWidth = 1.2;
      c.stroke();
      c.strokeStyle = 'rgba(194, 144, 45, 0.24)';
      c.beginPath();
      c.moveTo(sx + sw * 0.5, sy + 10);
      c.lineTo(sx + sw * 0.5, sy + sh - 10);
      c.moveTo(sx + 12, sy + sh * 0.5);
      c.lineTo(sx + sw - 12, sy + sh * 0.5);
      c.stroke();

      const drawStat = (col, row, label, val) => {
        const tx = sx + sw * (col === 0 ? 0.25 : 0.75);
        const ty = sy + sh * (row === 0 ? 0.28 : 0.74);
        c.fillStyle = PAL.inkSoft;
        c.font = '700 11px "PingFang SC", system-ui, sans-serif';
        c.fillText(label, tx, ty - 9);
        c.fillStyle = PAL.ink;
        c.font = `900 ${cw < 380 ? 11.5 : 13}px "PingFang SC", Georgia, serif`;
        c.fillText(val, tx, ty + 9);
      };
      drawStat(0, 0, '盾牌格挡 (含完美弹反)', `P1 ${state.p1.parries}(${state.p1.perfects}) · P2 ${state.p2.parries}(${state.p2.perfects})`);
      drawStat(1, 0, '反击破敌', `P1 ${state.p1.counters} · P2 ${state.p2.counters}`);
      drawStat(0, 1, '双枪相交', `${state.clashes} 次`);
      drawStat(1, 1, '单局最长拉锯', `${state.maxRally} 轮`);

      // Clickable rematch button
      const bw = 216;
      const bh = 44;
      const bx = W / 2 - bw / 2;
      const by = cy + ch - 64;
      rematchRect = { x: bx, y: by, w: bw, h: bh };

      roundRectPath(bx, by, bw, bh, 10);
      c.fillStyle = hoverRematch ? (state.winner === 1 ? PAL.crimsonBright : PAL.blueBright) : winCol;
      c.fill();
      c.strokeStyle = PAL.goldBright;
      c.lineWidth = 2;
      c.stroke();
      c.fillStyle = PAL.white;
      c.font = '900 15px "PingFang SC", Georgia, serif';
      c.fillText('再来一局 (空格 / 回车)', W / 2, by + bh / 2);
      c.restore();
    }

    function render() {
      if (ctx.isHeadlessFastForward?.()) return;
      c.save();
      if (state.shakeMag > 0.1) {
        const t = state.time || 0;
        const jx = state.shakeX + Math.sin(t * 97.3) * 0.5 * state.shakeMag;
        const jy = state.shakeY + Math.cos(t * 113.7) * 0.5 * state.shakeMag * 0.7;
        c.translate(jx, jy);
      }
      drawStage();
      drawKnight(state.p2); // far lane behind tilt barrier
      drawTiltBarrier();
      drawKnight(state.p1); // near lane in front of tilt barrier
      drawCrossingZone();
      drawEffects();
      c.restore();

      drawScoreboard();
      drawBanners();
      drawControlsFooter();
      drawMatchOver();
    }

    // ---- Input Wiring (ctx.onKey only; IJKL+O transparently mapped to Arrows+Enter) ----
    const PREVENT_CODES = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

    ctx.onKey((e) => {
      if (PREVENT_CODES.has(e.code)) e.preventDefault();
      heldKeys.add(e.code);
      if (e.repeat) return;

      if (state.phase === 'matchover') {
        if (state.matchOverLock <= 0 && (e.code === 'Space' || e.code === 'Enter')) {
          resetMatch();
        }
        return;
      }

      // P1: A/D brake/spur, W toggle aim, S shield, F thrust
      if (e.code === 'KeyW') toggleAim(state.p1);
      else if (e.code === 'KeyS') triggerShield(state.p1);
      else if (e.code === 'KeyF') triggerThrust(state.p1);

      // P2: ArrowRight/Left (L/J) brake/spur, ArrowUp (I) toggle aim, ArrowDown (K) shield, Enter (O) thrust
      if (e.code === 'ArrowUp') toggleAim(state.p2);
      else if (e.code === 'ArrowDown') triggerShield(state.p2);
      else if (e.code === 'Enter') triggerThrust(state.p2);
    }, 'keydown');

    ctx.onKey((e) => {
      heldKeys.delete(e.code);
    }, 'keyup');

    const getCanvasPos = (e) => {
      const rect = view.canvas.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    };
    const inRematch = (pt) =>
      pt.x >= rematchRect.x && pt.x <= rematchRect.x + rematchRect.w &&
      pt.y >= rematchRect.y && pt.y <= rematchRect.y + rematchRect.h;

    const onPointerDown = (e) => {
      if (state.phase !== 'matchover') return;
      if (inRematch(getCanvasPos(e))) resetMatch();
    };
    const onPointerMove = (e) => {
      const over = state.phase === 'matchover' && inRematch(getCanvasPos(e));
      if (over !== hoverRematch) {
        hoverRematch = over;
        view.canvas.style.cursor = over ? 'pointer' : 'default';
      }
    };
    view.canvas.addEventListener('pointerdown', onPointerDown);
    view.canvas.addEventListener('pointermove', onPointerMove);
    ctx.addCleanup(() => {
      view.canvas.removeEventListener('pointerdown', onPointerDown);
      view.canvas.removeEventListener('pointermove', onPointerMove);
      view.canvas.style.cursor = 'default';
    });

    ctx.onResize(() => {
      const sz = view.resize();
      W = sz.w;
      H = sz.h;
      computeViewMap();
    });

    initScenery();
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
