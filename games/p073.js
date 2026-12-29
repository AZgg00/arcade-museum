// p073 - 红幕飞刀·徒手接刃 (Knife Thrower: Velvet Stage)
// Visual Style: 复古法式红丝绒剧院 (Vintage Parisian Velvet Circus Theater)
// Palette: ['#2a0f14', '#f59e0b', '#faf5eb']

export default {
  id: 'p073',
  mount(container, ctx) {
    const { clamp, lerp, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;

    const PAL = {
      bgDeep: '#18060a',
      velvetDark: '#2a0f14',
      velvetMid: '#4c1420',
      velvetRich: '#721b2c',
      velvetBright: '#9b2238',
      gold: '#f59e0b',
      goldDeep: '#b45309',
      goldBright: '#fde68a',
      goldPale: '#fef3c7',
      cream: '#faf5eb',
      creamMid: '#e6dcc8',
      p1Main: '#c81e3a',
      p1Dark: '#7f1125',
      p1Bright: '#fb7185',
      p2Main: '#faf5eb',
      p2Dark: '#1e3a5f',
      p2Bright: '#60a5fa',
      p2Accent: '#2563eb',
      woodTop: '#6b3a24',
      woodMid: '#4d2717',
      woodDark: '#2a120a',
      steel: '#f1f5f9',
      steelDark: '#94a3b8',
      ink: '#1a0b0e',
      white: '#ffffff',
    };

    const VOLLEY_TIERS = [
      { speed: 580, mult: '×1.0', core: '#f8fafc', glow: '#cbd5e1', trail: 'rgba(241,245,249,', label: '银刃' },
      { speed: 780, mult: '×1.4', core: '#fbbf24', glow: '#fde68a', trail: 'rgba(245,158,11,', label: '金芒' },
      { speed: 980, mult: '×1.8', core: '#fb923c', glow: '#fed7aa', trail: 'rgba(249,115,22,', label: '烈焰' },
      { speed: 1200, mult: '×2.2', core: '#ef4444', glow: '#fca5a5', trail: 'rgba(239,68,68,', label: '绯红' },
      { speed: 1420, mult: '×2.6', core: '#ffffff', glow: '#7dd3fc', trail: 'rgba(186,230,253,', label: '白炽雷刃' },
    ];
    const getTier = (v) => VOLLEY_TIERS[clamp(v - 1, 0, VOLLEY_TIERS.length - 1)];

    const DEFAULT_TARGET = 5;
    function getTargetScore() {
      const cfg = ctx.getCustomScoreConfig?.();
      return cfg && cfg.targetScore > 0 ? cfg.targetScore : DEFAULT_TARGET;
    }

    // 1000-unit logical stage geometry
    const STAGE_MIN = 96;
    const STAGE_MAX = 904;
    const CENTER = 500;
    const P1_MAX = 446;
    const P2_MIN = 554;
    const TARGET_L = 56;
    const TARGET_R = 944;
    const P1_START = 272;
    const P2_START = 728;
    const KNIFE_Y = -58;

    // Frame-data tuning (seconds)
    const THROW_WINDUP = 0.090;
    const INSTANT_WINDUP = 0.066;
    const THROW_FOLLOW = 0.145;
    const CATCH_ACTIVE = 0.240;
    const CATCH_REC = 0.260;
    const ROLL_ACTIVE = 0.240;
    const ROLL_REC = 0.135;
    const ROLL_CD = 0.60;
    const CATCH_HOLD_MAX = 1.20;
    const INSTANT_WINDOW = 0.25;
    const SERVE_HOLD_MAX = 4.20;
    const BUFFER_DUR = 0.095;
    const FAKE_DUR = 0.13;
    const FAKE_CD = 0.42;

    const heldKeys = new Set();
    let sparks = [];
    let dustMotes = [];
    let puffs = [];
    let rings = [];
    let afterimages = [];
    let confetti = [];
    let callouts = [];
    let flyingHat = null;
    let targetMarks = { l: [], r: [] };
    let targetShake = { l: 0, r: 0 };
    let rematchRect = { x: 0, y: 0, w: 0, h: 0 };
    let rematchHover = false;
    let lastTargetScore = getTargetScore();
    let state = null;

    const viewMap = { ox: 0, scale: 1, charScale: 1, floorY: 0 };
    function computeViewMap() {
      const sidePad = Math.max(12, W * 0.024);
      viewMap.scale = (W - sidePad * 2) / 1000;
      viewMap.ox = sidePad;
      viewMap.floorY = H * 0.76;
      viewMap.charScale = clamp(Math.min(viewMap.scale * 1.12, H / 520), 0.62, 1.32);
    }
    const toX = (lx) => viewMap.ox + lx * viewMap.scale;
    const toY = (yOff) => viewMap.floorY + yOff * viewMap.charScale;

    function initDustMotes() {
      dustMotes = [];
      for (let i = 0; i < 42; i++) {
        dustMotes.push({
          x: Math.random() * W,
          y: Math.random() * H * 0.82,
          r: 0.9 + Math.random() * 2.1,
          vx: (Math.random() - 0.45) * 10,
          vy: -3 - Math.random() * 9,
          phase: Math.random() * Math.PI * 2,
          alpha: 0.14 + Math.random() * 0.34,
        });
      }
    }

    // ---- Particle & FX Helpers ----
    function clearTransientFx() {
      sparks = [];
      puffs = [];
      rings = [];
      afterimages = [];
      callouts = [];
      flyingHat = null;
    }

    function addCallout(text, lx, yOff, color = PAL.goldBright, dur = 1.0, size = 19, sub = '') {
      callouts.push({ text, sub, lx, yOff, color, life: dur, maxLife: dur, size });
    }

    function addRing(lx, yOff, maxR, color, dur = 0.28, lw = 3.5) {
      rings.push({ lx, yOff, r: 8, maxR, color, life: dur, maxLife: dur, lw });
    }

    function spawnSparks(lx, yOff, count, color, speed = 280, dirBias = 0, grav = 460) {
      for (let i = 0; i < count; i++) {
        const ang = dirBias !== 0
          ? (dirBias > 0 ? 0 : Math.PI) + (Math.random() - 0.5) * 1.9
          : Math.random() * Math.PI * 2;
        const spd = speed * (0.3 + Math.random() * 0.95);
        sparks.push({
          lx, yOff,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 45,
          grav,
          color,
          w: 1.6 + Math.random() * 2.2,
          life: 0.18 + Math.random() * 0.28,
          maxLife: 0.46,
        });
      }
    }

    function spawnPuff(lx, dir, count = 4, scale = 1) {
      for (let i = 0; i < count; i++) {
        puffs.push({
          lx: lx - dir * (4 + Math.random() * 12),
          yOff: -3 - Math.random() * 5,
          vx: -dir * (28 + Math.random() * 68) * scale,
          vy: (-14 - Math.random() * 32) * scale,
          r: (3.5 + Math.random() * 4.5) * scale,
          life: 0.24 + Math.random() * 0.2,
          maxLife: 0.44,
        });
      }
    }

    function spawnConfetti(lx, count = 48, primary = PAL.gold) {
      const cols = [PAL.gold, PAL.goldBright, primary, PAL.cream, '#e11d48'];
      for (let i = 0; i < count; i++) {
        confetti.push({
          x: toX(lx) + (Math.random() - 0.5) * 160,
          y: toY(-120) - Math.random() * 180,
          vx: (Math.random() - 0.5) * 260,
          vy: -140 - Math.random() * 240,
          rot: Math.random() * Math.PI * 2,
          vr: (Math.random() - 0.5) * 11,
          w: 5 + Math.random() * 6,
          h: 3 + Math.random() * 4,
          color: cols[i % cols.length],
          life: 2.2 + Math.random() * 1.8,
          maxLife: 4.0,
        });
      }
    }

    // ---- Bespoke Vintage Parisian Theater Web Audio Foley ----
    function playCurtainBell(isStart = false) {
      const base = isStart ? 987.77 : 783.99;
      ctx.audio.playTone(base, 0.42, 'sine', 0.26);
      ctx.audio.playTone(base * 1.5, 0.34, 'triangle', 0.14);
      if (isStart) ctx.setTimeout(() => ctx.audio.playTone(1479.98, 0.32, 'sine', 0.18), 55);
    }

    function playThrowGlint(isInstant) {
      ctx.audio.playTone(isInstant ? 1680 : 1240, 0.08, 'sine', 0.14, isInstant ? 2520 : 1780);
    }

    function playThrowWhip(volley, isInstant) {
      const boost = Math.min(volley - 1, 5);
      ctx.audio.playNoise(0.11, 0.26 + boost * 0.03, 900 + boost * 240, 6200);
      ctx.audio.playTone(460 + boost * 130, 0.11, 'triangle', 0.22, 180 + boost * 40);
      if (isInstant) {
        ctx.audio.playTone(1320 + boost * 160, 0.14, 'sawtooth', 0.16, 2400);
        ctx.audio.playNoise(0.06, 0.28, 2600, 7800);
      }
    }

    function playCatchWhiff() {
      ctx.audio.playNoise(0.075, 0.14, 1400, 4200);
      ctx.audio.playTone(360, 0.07, 'sine', 0.1, 220);
    }

    function playCatchSnap(volley) {
      const k = Math.min(volley - 1, 6);
      const root = 1046 * Math.pow(1.12, k);
      // Leather-glove snap + crisp ringing steel harmonic
      ctx.audio.playNoise(0.065, 0.38, 1800, 7600);
      ctx.audio.playTone(180 + k * 24, 0.09, 'sine', 0.34, 72);
      ctx.audio.playTone(root, 0.34, 'triangle', 0.32, root * 0.96);
      ctx.audio.playTone(root * 1.498, 0.3, 'sine', 0.22, root * 1.48);
      ctx.audio.playTone(root * 2.0, 0.22, 'sine', 0.14);
      if (volley >= 5) {
        ctx.setTimeout(() => ctx.audio.playTone(root * 2.5, 0.2, 'sawtooth', 0.1, root * 2.8), 35);
      }
    }

    function playPumpFake() {
      ctx.audio.playTone(1480, 0.055, 'sine', 0.12, 1920);
      ctx.audio.playNoise(0.035, 0.1, 2800, 6800);
    }

    function playRoll() {
      ctx.audio.playNoise(0.14, 0.18, 350, 2100);
      ctx.audio.playTone(230, 0.11, 'sine', 0.14, 120);
    }

    function playTargetThwack() {
      ctx.audio.playTone(165, 0.13, 'triangle', 0.42, 68);
      ctx.audio.playNoise(0.08, 0.28, 320, 2400);
      ctx.setTimeout(() => ctx.audio.playTone(740, 0.18, 'triangle', 0.14, 520), 28);
    }

    function playPickup() {
      ctx.audio.playTone(920, 0.07, 'sine', 0.18, 1380);
      ctx.setTimeout(() => ctx.audio.playTone(1560, 0.1, 'triangle', 0.14), 40);
    }

    function playCrowdGasp(intensity = 1) {
      const dur = 0.28 + intensity * 0.14;
      ctx.audio.playNoise(dur, Math.min(0.24, 0.09 + intensity * 0.05), 520, 1950);
      ctx.audio.playTone(290 + intensity * 45, dur * 0.75, 'sine', 0.07, 460 + intensity * 60);
    }

    function playKillBoom(highVolley) {
      ctx.audio.playTone(138, 0.42, 'sine', 0.55, 42);
      ctx.audio.playNoise(0.28, 0.42, 140, 3400);
      ctx.audio.playTone(highVolley ? 1560 : 1120, 0.36, 'triangle', 0.24, 620);
      // Theatrical brass chord + cheering swell
      const chord = [261.63, 329.63, 392.0, 523.25];
      chord.forEach((f, i) => {
        ctx.setTimeout(() => ctx.audio.playTone(f, 0.55, 'triangle', 0.16), 95 + i * 28);
      });
      ctx.setTimeout(() => ctx.audio.playNoise(0.95, 0.22, 650, 2900), 140);
    }

    // ---- State Factories ----
    function makePlayer(id, dir, startX, name, shortName, color, bright) {
      return {
        id, dir, x: startX, vx: 0,
        minX: id === 1 ? STAGE_MIN : P2_MIN,
        maxX: id === 1 ? P1_MAX : STAGE_MAX,
        name, shortName, color, bright,
        score: 0, catches: 0, instantReturns: 0, dodges: 0,
        // 'idle' | 'throwStart' | 'throwFollow' | 'catchActive' | 'catchRec' | 'rollActive' | 'rollRec' | 'hit' | 'victory'
        state: 'idle',
        stateTimer: 0, stateDur: 0,
        rollDir: dir, rollCd: 0, rollSpin: 0,
        catchHoldTime: 0, isCaughtHold: false, lastTickStep: -1,
        pendingInstant: false,
        fakeTimer: 0, fakeCd: 0,
        buffers: { throw: 0, catch: 0, roll: 0 },
        stepPhase: 0, armPose: 0, catchPose: 0, windPose: 0, lean: 0,
        hitFlash: 0, hasHat: true,
        handX: toX(startX + dir * 20), handY: toY(KNIFE_Y),
        scarf: [
          { x: startX - dir * 10, y: -74 },
          { x: startX - dir * 24, y: -66 },
          { x: startX - dir * 38, y: -58 },
        ],
      };
    }

    function makeKnife() {
      return {
        // 'introDrop' | 'held' | 'flying' | 'stuck' | 'dropped' | 'dead'
        state: 'introDrop',
        x: CENTER, yOff: -420, prevX: CENTER,
        vx: 0, vy: 0, dir: 1, rot: Math.PI * 0.5,
        holder: 0, owner: 0,
        volley: 1, speed: 580, isInstant: false,
        stuckTimer: 0, vibrate: 0, dropAge: 0, dropOwner: 0,
        grazedId: 0,
        trail: [],
      };
    }

    function updateHud() {
      if (!state) return;
      ctx.setHudInfo(`P1 ${state.p1.score} : ${state.p2.score} P2 · 第${state.round}局 (先得${getTargetScore()}分夺冠)`);
    }

    function resetMatch() {
      clearTransientFx();
      confetti = [];
      targetMarks = { l: [], r: [] };
      targetShake = { l: 0, r: 0 };
      lastTargetScore = getTargetScore();
      computeViewMap();
      state = {
        phase: 'intro', // 'intro' | 'fight' | 'kill' | 'matchover'
        round: 1,
        nextServer: 0, // 0 = round 1 center drop, then alternates 1/2
        introTimer: 0.90,
        killTimer: 0,
        overTimer: 0,
        hitStop: 0,
        shakeX: 0, shakeY: 0,
        spotFlash: 0,
        blackout: 0,
        crowdHype: 0,
        badgePulse: 0,
        roundWinner: 0,
        winner: 0,
        killLabel: '',
        killSub: '',
        maxVolley: 1,
        peakSpeed: 0,
        clashes: 0,
        time: 0,
        p1: makePlayer(1, 1, P1_START, 'P1 红绒伯爵', 'P1 红绒', PAL.p1Main, PAL.p1Bright),
        p2: makePlayer(2, -1, P2_START, 'P2 象牙幻术师', 'P2 象牙', PAL.p2Main, PAL.p2Bright),
        knife: makeKnife(),
      };
      ctx.reportState('playing');
      ctx.reportScore(0);
      updateHud();
      playCurtainBell(false);
    }

    function resetRound() {
      clearTransientFx();
      const resetP = (p, sx) => {
        p.x = sx; p.vx = 0; p.state = 'idle'; p.stateTimer = 0; p.stateDur = 0;
        p.rollCd = 0; p.rollSpin = 0; p.catchHoldTime = 0; p.isCaughtHold = false;
        p.lastTickStep = -1; p.pendingInstant = false; p.fakeTimer = 0; p.fakeCd = 0;
        p.buffers.throw = 0; p.buffers.catch = 0; p.buffers.roll = 0;
        p.armPose = 0; p.catchPose = 0; p.windPose = 0; p.lean = 0;
        p.hitFlash = 0; p.hasHat = true;
        p.scarf[0] = { x: sx - p.dir * 10, y: -74 };
        p.scarf[1] = { x: sx - p.dir * 24, y: -66 };
        p.scarf[2] = { x: sx - p.dir * 38, y: -58 };
      };
      resetP(state.p1, P1_START);
      resetP(state.p2, P2_START);
      state.round += 1;
      state.phase = 'intro';
      state.introTimer = 0.78;
      state.roundWinner = 0;
      state.blackout = 0;
      state.spotFlash = 0;
      state.crowdHype = 0;
      state.knife = makeKnife();
      const srv = state.nextServer === 1 ? state.p1 : state.p2;
      state.nextServer = srv.id === 1 ? 2 : 1;
      state.knife.state = 'held';
      state.knife.holder = srv.id;
      state.knife.owner = srv.id;
      state.knife.x = srv.x + srv.dir * 28;
      state.knife.yOff = KNIFE_Y;
      updateHud();
      ctx.audio.sfx('click', 'wood');
    }

    const getPlayer = (id) => (id === 1 ? state.p1 : state.p2);

    // ---- Combat Actions ----
    function claimKnife(p, fromDrop = true) {
      const k = state.knife;
      k.state = 'held';
      k.holder = p.id;
      k.owner = p.id;
      k.volley = 1;
      k.isInstant = false;
      k.trail = [];
      k.grazedId = 0;
      k.vibrate = 0;
      p.isCaughtHold = false;
      p.catchHoldTime = 0;
      p.lastTickStep = -1;
      p.fakeCd = 0;
      p.buffers.catch = 0;
      if (state.nextServer === 0) state.nextServer = p.id === 1 ? 2 : 1;
      if (fromDrop) {
        playPickup();
        addRing(p.x + p.dir * 18, KNIFE_Y, 38, PAL.goldBright, 0.22, 2.5);
        spawnSparks(p.x + p.dir * 18, KNIFE_Y, 10, PAL.goldBright, 180);
        addCallout('夺刃!', p.x, -124, PAL.goldBright, 0.65, 16);
      }
    }

    function handleCenterClash() {
      const { p1, p2, knife: k } = state;
      state.clashes += 1;
      p1.vx = -310; p2.vx = 310;
      k.state = 'dropped';
      k.x = CENTER; k.yOff = -28; k.vx = 0; k.vy = -340;
      k.dropAge = 0; k.dropOwner = 0; k.rot = Math.PI * 0.5;
      state.hitStop = 0.08;
      state.shakeX = 7; state.shakeY = 5;
      addRing(CENTER, -40, 68, PAL.goldBright, 0.3, 4);
      spawnSparks(CENTER, -40, 22, PAL.goldBright, 300);
      playCatchSnap(2);
      addCallout('争刀弹开!', CENTER, -148, PAL.goldBright, 0.9, 21);
    }

    function tryThrow(p, forced = false) {
      const k = state.knife;
      if (k.state !== 'held' || k.holder !== p.id) {
        // Snatch nearby dropped knife right into hand when pressing throw
        if (!forced && k.state === 'dropped' && Math.abs(k.x - p.x) <= 78 && k.yOff >= -65 && p.state === 'idle') {
          claimKnife(p, true);
        }
        return false;
      }
      if (!forced && p.state !== 'idle' && !(p.state === 'rollRec' && p.stateTimer < 0.06)) return false;
      const instant = !forced && p.isCaughtHold && p.catchHoldTime <= INSTANT_WINDOW;
      p.pendingInstant = instant;
      p.state = 'throwStart';
      p.stateDur = instant ? INSTANT_WINDUP : THROW_WINDUP;
      p.stateTimer = p.stateDur;
      p.fakeTimer = 0;
      p.vx *= 0.35;
      playThrowGlint(instant);
      spawnPuff(p.x, p.dir, 5, instant ? 1.25 : 0.9);
      return true;
    }

    function launchKnife(p) {
      const k = state.knife;
      const tier = getTier(k.volley);
      const extraVolley = Math.max(0, k.volley - 5) * 40;
      const instantBonus = p.pendingInstant ? 120 : 0;
      const spd = Math.min(1680, tier.speed + extraVolley + instantBonus);
      k.state = 'flying';
      k.holder = 0;
      k.owner = p.id;
      k.dir = p.dir;
      k.x = p.x + p.dir * 32;
      k.prevX = p.x + p.dir * 12;
      k.yOff = KNIFE_Y;
      k.vx = p.dir * spd;
      k.vy = 0;
      k.speed = spd;
      k.isInstant = p.pendingInstant;
      k.rot = p.dir > 0 ? 0 : Math.PI;
      k.grazedId = 0;
      k.trail = [{ x: k.prevX, yOff: KNIFE_Y }, { x: k.x, yOff: KNIFE_Y }];
      state.peakSpeed = Math.max(state.peakSpeed, spd);

      p.state = 'throwFollow';
      p.stateDur = THROW_FOLLOW;
      p.stateTimer = THROW_FOLLOW;
      p.vx = p.dir * (p.pendingInstant ? 160 : 95);
      p.isCaughtHold = false;
      p.catchHoldTime = 0;

      playThrowWhip(k.volley, p.pendingInstant);
      spawnSparks(k.x, KNIFE_Y, p.pendingInstant ? 20 : 9 + Math.min(k.volley, 7) * 2, p.pendingInstant ? PAL.goldBright : tier.core, 260, p.dir, 220);
      if (p.pendingInstant) {
        p.instantReturns += 1;
        state.shakeX += p.dir * 7;
        addRing(k.x, KNIFE_Y, 58, PAL.goldBright, 0.26, 4);
        addCallout('瞬反!', p.x + p.dir * 42, -138, PAL.goldBright, 0.9, 22, 'INSTANT RETURN!');
      } else if (k.volley >= 3) {
        addRing(k.x, KNIFE_Y, 44, tier.core, 0.22, 3);
      }
      p.pendingInstant = false;
    }

    function tryCatch(p) {
      const k = state.knife;
      // Holding knife? Perform a sneaky theatrical pump-fake to bait the rival's catch!
      if (k.state === 'held' && k.holder === p.id) {
        if (p.state === 'idle' && p.fakeCd <= 0) {
          p.fakeTimer = FAKE_DUR;
          p.fakeCd = FAKE_CD;
          p.vx += p.dir * 55;
          playPumpFake();
          spawnSparks(p.x + p.dir * 26, KNIFE_Y - 10, 7, PAL.goldPale, 150, p.dir, 140);
          addCallout('佯掷!', p.x + p.dir * 16, -126, PAL.creamMid, 0.55, 14);
          return true;
        }
        return false;
      }
      const canAct = p.state === 'idle' || (p.state === 'throwFollow' && p.stateTimer <= THROW_FOLLOW - 0.055);
      if (!canAct) return false;

      // Reach-snatch a loose dropped knife right in front of you
      if ((k.state === 'dropped' || (k.state === 'stuck' && k.stuckTimer < 0.16))
        && Math.abs(k.x - p.x) <= 84 && k.yOff >= -82) {
        claimKnife(p, true);
        return true;
      }

      p.state = 'catchActive';
      p.stateDur = CATCH_ACTIVE;
      p.stateTimer = CATCH_ACTIVE;
      p.vx *= 0.22;
      ctx.audio.playTone(980, 0.055, 'sine', 0.1, 1320);
      addRing(p.x + p.dir * 28, KNIFE_Y, 32, 'rgba(254,243,199,0.75)', 0.16, 2);
      return true;
    }

    function tryRoll(p, leftCode, rightCode) {
      const canAct = p.state === 'idle' || (p.state === 'throwFollow' && p.stateTimer <= THROW_FOLLOW - 0.055);
      if (!canAct || p.rollCd > 0) return false;
      const ml = heldKeys.has(leftCode);
      const mr = heldKeys.has(rightCode);
      let rDir = 0;
      if (ml && !mr) rDir = -1;
      else if (mr && !ml) rDir = 1;
      else {
        const k = state.knife;
        if (k.state === 'flying' && k.owner !== p.id) rDir = -p.dir;
        else if (k.state === 'dropped') rDir = k.x >= p.x ? 1 : -1;
        else rDir = p.dir;
      }
      p.state = 'rollActive';
      p.stateDur = ROLL_ACTIVE;
      p.stateTimer = ROLL_ACTIVE;
      p.rollDir = rDir;
      p.rollCd = ROLL_CD;
      p.rollSpin = 0;
      p.vx = rDir * 560;
      playRoll();
      spawnPuff(p.x, rDir, 7, 1.15);
      return true;
    }

    function handleCatchSuccess(defender) {
      const k = state.knife;
      k.volley += 1;
      k.state = 'held';
      k.holder = defender.id;
      k.owner = defender.id;
      k.isInstant = false;
      k.trail = [];
      k.grazedId = 0;
      const tier = getTier(k.volley);

      defender.catches += 1;
      defender.state = 'idle';
      defender.stateTimer = 0;
      defender.catchPose = 1.0;
      defender.isCaughtHold = true;
      defender.catchHoldTime = 0;
      defender.lastTickStep = -1;
      defender.fakeCd = 0.22;
      defender.buffers.catch = 0;
      defender.vx = -defender.dir * Math.min(360, 175 + k.volley * 36);

      state.maxVolley = Math.max(state.maxVolley, k.volley);
      state.hitStop = Math.min(0.14, 0.11 + Math.max(0, k.volley - 3) * 0.01);
      state.spotFlash = 1.0;
      state.badgePulse = 1.0;
      state.shakeX = -defender.dir * (9.5 + k.volley * 2.2);
      state.shakeY = (Math.random() - 0.5) * 6;
      state.crowdHype = Math.min(1.6, 0.45 + k.volley * 0.24);

      const vk = Math.min(k.volley, 7);
      const cx = defender.x + defender.dir * 26;
      addRing(cx, KNIFE_Y, 54 + vk * 10, PAL.goldBright, 0.3, 4.5);
      addRing(cx, KNIFE_Y, 34 + vk * 6, tier.core, 0.22, 2.5);
      spawnSparks(cx, KNIFE_Y, 22 + vk * 4, tier.core, 340, -defender.dir, 300);
      spawnSparks(cx, KNIFE_Y, 12, PAL.white, 260, 0, 260);
      spawnPuff(defender.x, -defender.dir, 7, 1.2);
      playCatchSnap(k.volley);
      if (k.volley >= 3) playCrowdGasp(Math.min(3, k.volley - 2));

      addCallout(`接刃! ${tier.mult}`, cx, -138, tier.core === '#ffffff' ? '#bae6fd' : tier.core, 0.95, 22);
    }

    function handleLethalHit(attacker, defender) {
      const k = state.knife;
      const tier = getTier(k.volley);
      attacker.score += 1;
      attacker.state = 'victory';
      attacker.vx *= 0.2;
      defender.state = 'hit';
      defender.hitFlash = 1.0;
      defender.vx = attacker.dir * 310;
      defender.hasHat = false;

      flyingHat = {
        x: defender.x, yOff: -102,
        vx: attacker.dir * 165, vy: -310,
        rot: 0, vr: attacker.dir * 10.5,
        id: defender.id,
      };

      k.state = 'dead';
      k.holder = 0;
      k.vx = -attacker.dir * 95;
      k.vy = -210;

      state.roundWinner = attacker.id;
      state.phase = 'kill';
      state.killTimer = attacker.score >= getTargetScore() ? 1.50 : 1.72;
      state.hitStop = 0.14;
      state.spotFlash = 1.0;
      state.crowdHype = 1.8;
      state.shakeX = attacker.dir * 16;
      state.shakeY = 9;

      const hx = defender.x - attacker.dir * 10;
      addRing(hx, KNIFE_Y, 110, PAL.goldBright, 0.45, 5);
      addRing(hx, KNIFE_Y, 68, tier.core, 0.34, 3);
      spawnSparks(hx, KNIFE_Y, 34, PAL.goldBright, 420, attacker.dir, 340);
      spawnSparks(hx, KNIFE_Y, 18, PAL.white, 320, 0, 280);
      spawnConfetti(attacker.x, 58, attacker.id === 1 ? PAL.p1Main : PAL.p2Bright);
      playKillBoom(k.volley >= 3);

      state.killLabel = k.volley >= 4
        ? `飞刀绝杀! ×${k.volley} 暴走!`
        : (k.isInstant ? '瞬反! 飞刀绝杀!' : '飞刀绝杀!');
      state.killSub = `${attacker.name} 赢得第${state.round}幕  (${state.p1.score} : ${state.p2.score})`;
      addCallout('飞刀绝杀!', hx, -152, PAL.goldBright, 1.35, 26);

      ctx.reportScore(Math.max(state.p1.score, state.p2.score));
      updateHud();
    }

    // ---- Update Loop ----
    function updateScarf(p, dt) {
      const anchorX = p.x - p.dir * 6;
      const anchorY = -72 + (p.state === 'rollActive' ? 28 : Math.abs(Math.sin(p.stepPhase)) * 3);
      let px = anchorX;
      let py = anchorY;
      for (let i = 0; i < p.scarf.length; i++) {
        const seg = p.scarf[i];
        const wave = Math.sin(state.time * (7 + i * 2.1) - i * 1.4 + p.id) * (3 + i * 2.2);
        const tx = px - p.dir * (12 + Math.min(10, Math.abs(p.vx) * 0.024)) - p.vx * 0.018;
        const ty = py + 5 + wave;
        seg.x = lerp(seg.x, tx, clamp(dt * 16, 0, 1));
        seg.y = lerp(seg.y, ty, clamp(dt * 16, 0, 1));
        px = seg.x;
        py = seg.y;
      }
    }

    function updatePlayer(p, dt, leftCode, rightCode, allowInput) {
      p.rollCd = Math.max(0, p.rollCd - dt);
      p.fakeCd = Math.max(0, p.fakeCd - dt);
      p.fakeTimer = Math.max(0, p.fakeTimer - dt);
      p.hitFlash = Math.max(0, p.hitFlash - dt * 2.6);
      p.catchPose = Math.max(0, p.catchPose - dt * 4.2);

      // Decay input buffers
      p.buffers.throw = Math.max(0, p.buffers.throw - dt);
      p.buffers.catch = Math.max(0, p.buffers.catch - dt);
      p.buffers.roll = Math.max(0, p.buffers.roll - dt);

      if (allowInput) {
        if (p.buffers.catch > 0 && tryCatch(p)) p.buffers.catch = 0;
        else if (p.buffers.throw > 0 && tryThrow(p)) p.buffers.throw = 0;
        else if (p.buffers.roll > 0 && tryRoll(p, leftCode, rightCode)) p.buffers.roll = 0;
      }

      const holding = state.knife.state === 'held' && state.knife.holder === p.id;

      // Hold-timer countdown (1.2s for caught rally knife, 4.2s anti-stall for serve)
      if (allowInput && holding && p.state !== 'throwStart') {
        p.catchHoldTime += dt;
        const limit = p.isCaughtHold ? CATCH_HOLD_MAX : SERVE_HOLD_MAX;
        const rem = limit - p.catchHoldTime;
        if (p.isCaughtHold && rem <= 0.42 && rem > 0) {
          const step = Math.floor(rem / 0.14);
          if (step !== p.lastTickStep) {
            p.lastTickStep = step;
            ctx.audio.playTone(1180 + (3 - step) * 220, 0.035, 'sine', 0.08);
          }
        }
        if (rem <= 0) {
          tryThrow(p, true);
        }
      }

      if (p.state === 'idle' || p.state === 'victory') {
        let moveDir = 0;
        if (allowInput && p.state === 'idle') {
          const ml = heldKeys.has(leftCode);
          const mr = heldKeys.has(rightCode);
          if (ml && !mr) moveDir = -1;
          else if (mr && !ml) moveDir = 1;
        }
        if (moveDir !== 0) {
          const spd = holding ? (p.isCaughtHold ? 305 : 340) : 385;
          p.vx = lerp(p.vx, moveDir * spd, clamp(dt * 20, 0, 1));
          const prev = Math.sin(p.stepPhase);
          p.stepPhase += dt * 15;
          if (prev < 0 && Math.sin(p.stepPhase) >= 0) spawnPuff(p.x, moveDir, 2, 0.65);
        } else {
          p.vx *= Math.pow(0.0005, dt);
        }
        p.windPose = lerp(p.windPose, p.fakeTimer > 0 ? 0.85 : (holding ? 0.25 : 0), clamp(dt * 18, 0, 1));
        p.armPose = lerp(p.armPose, holding ? 0.2 : 0, clamp(dt * 14, 0, 1));
        p.lean = lerp(p.lean, (p.vx / 380) * 0.16, clamp(dt * 14, 0, 1));
      } else {
        p.stateTimer -= dt;
        if (p.state === 'throwStart') {
          p.vx *= Math.pow(0.02, dt);
          p.windPose = lerp(p.windPose, 1, clamp(dt * 34, 0, 1));
          p.lean = lerp(p.lean, -p.dir * 0.26, clamp(dt * 28, 0, 1));
          if (p.stateTimer <= 0) launchKnife(p);
        } else if (p.state === 'throwFollow') {
          p.vx *= Math.pow(0.015, dt);
          p.windPose = lerp(p.windPose, -0.45, clamp(dt * 26, 0, 1));
          p.armPose = lerp(p.armPose, 1, clamp(dt * 30, 0, 1));
          p.lean = lerp(p.lean, p.dir * 0.22, clamp(dt * 20, 0, 1));
          if (p.stateTimer <= 0) p.state = 'idle';
        } else if (p.state === 'catchActive') {
          p.vx *= Math.pow(0.02, dt);
          p.armPose = lerp(p.armPose, 0.92, clamp(dt * 30, 0, 1));
          p.lean = lerp(p.lean, p.dir * 0.16, clamp(dt * 22, 0, 1));
          if (p.stateTimer <= 0) {
            p.state = 'catchRec';
            p.stateDur = CATCH_REC;
            p.stateTimer = CATCH_REC;
            playCatchWhiff();
          }
        } else if (p.state === 'catchRec') {
          p.vx *= Math.pow(0.02, dt);
          p.armPose = lerp(p.armPose, 0.15, clamp(dt * 10, 0, 1));
          p.lean = lerp(p.lean, -p.dir * 0.1, clamp(dt * 12, 0, 1));
          if (p.stateTimer <= 0) p.state = 'idle';
        } else if (p.state === 'rollActive') {
          p.vx = lerp(p.vx, p.rollDir * 440, clamp(dt * 4, 0, 1));
          p.rollSpin += p.rollDir * (Math.PI * 2 / ROLL_ACTIVE) * dt;
          if (Math.random() < dt * 28) {
            afterimages.push({ x: p.x, spin: p.rollSpin, id: p.id, life: 0.16, maxLife: 0.16 });
          }
          if (p.stateTimer <= 0) {
            p.state = 'rollRec';
            p.stateDur = ROLL_REC;
            p.stateTimer = ROLL_REC;
            spawnPuff(p.x, p.rollDir, 4, 0.8);
          }
        } else if (p.state === 'rollRec') {
          p.vx *= Math.pow(0.004, dt);
          p.rollSpin = lerp(p.rollSpin, 0, clamp(dt * 24, 0, 1));
          if (p.stateTimer <= 0) { p.state = 'idle'; p.rollSpin = 0; }
        } else if (p.state === 'hit') {
          p.vx *= Math.pow(0.04, dt);
          p.lean = lerp(p.lean, -p.dir * 0.62, clamp(dt * 10, 0, 1));
        }
      }

      p.x = clamp(p.x + p.vx * dt, p.minX, p.maxX);
      updateScarf(p, dt);
    }

    function segOverlap(a0, a1, b0, b1) {
      return Math.max(Math.min(a0, a1), Math.min(b0, b1)) <= Math.min(Math.max(a0, a1), Math.max(b0, b1));
    }

    function updateKnife(dt) {
      const k = state.knife;
      if (k.state === 'held') {
        const h = getPlayer(k.holder);
        const pull = h.windPose * 28;
        k.x = h.x + h.dir * (22 - pull);
        k.yOff = KNIFE_Y - h.windPose * 14 + (h.state === 'rollActive' ? 24 : 0);
        k.rot = h.dir > 0 ? -0.18 - h.windPose * 0.35 : Math.PI + 0.18 + h.windPose * 0.35;
        return;
      }

      if (k.state === 'flying') {
        k.prevX = k.x;
        k.x += k.vx * dt;
        k.rot += k.dir * (k.volley >= 4 ? 38 : 24 + k.volley * 4) * dt;
        k.trail.push({ x: k.x, yOff: k.yOff });
        if (k.trail.length > 14) k.trail.shift();

        if (k.volley >= 3 && Math.random() < dt * (18 + k.volley * 10)) {
          const tier = getTier(k.volley);
          spawnSparks(k.x, k.yOff + (Math.random() - 0.5) * 10, 1, tier.core, 90, -k.dir, 80);
        }

        const opp = getPlayer(k.owner === 1 ? 2 : 1);
        const cLo = Math.min(opp.x - opp.dir * 16, opp.x + opp.dir * 58);
        const cHi = Math.max(opp.x - opp.dir * 16, opp.x + opp.dir * 58);
        // Priority 1: Bare-hand catch window!
        if (opp.state === 'catchActive' && segOverlap(k.prevX, k.x, cLo, cHi)) {
          handleCatchSuccess(opp);
          return;
        }
        // Priority 2: Dodge roll i-frame graze or lethal hit!
        if (segOverlap(k.prevX, k.x, opp.x - 20, opp.x + 20)) {
          if (opp.state === 'rollActive') {
            if (k.grazedId !== opp.id) {
              k.grazedId = opp.id;
              opp.dodges += 1;
              spawnSparks(opp.x, KNIFE_Y + 8, 8, PAL.goldPale, 170, k.dir, 140);
              addCallout('极限闪避!', opp.x, -118, PAL.goldPale, 0.72, 16);
              state.crowdHype = Math.max(state.crowdHype, 0.55);
              if (k.volley >= 3) playCrowdGasp(1);
            }
          } else if (opp.state !== 'hit') {
            handleLethalHit(getPlayer(k.owner), opp);
            return;
          }
        }

        // Hit wooden circus bullseye target at either wing
        if ((k.dir < 0 && k.x <= TARGET_L + 10) || (k.dir > 0 && k.x >= TARGET_R - 10)) {
          const isLeft = k.dir < 0;
          k.state = 'stuck';
          k.x = isLeft ? TARGET_L + 10 : TARGET_R - 10;
          k.rot = isLeft ? Math.PI : 0;
          k.stuckTimer = 0.28;
          k.vibrate = 1.0;
          k.volley = 1;
          k.isInstant = false;
          k.trail = [];
          const side = isLeft ? 'l' : 'r';
          targetShake[side] = 1.0;
          if (targetMarks[side].length < 10) {
            targetMarks[side].push({ dy: (Math.random() - 0.5) * 18, a: (Math.random() - 0.5) * 0.4 });
          }
          state.shakeX = k.dir * 5;
          spawnSparks(k.x, KNIFE_Y, 12, '#d97706', 210, -k.dir, 480);
          spawnSparks(k.x, KNIFE_Y, 6, PAL.creamMid, 170, -k.dir, 420);
          playTargetThwack();
        }
        return;
      }

      if (k.state === 'stuck') {
        k.vibrate = Math.max(0, k.vibrate - dt * 3.8);
        k.stuckTimer -= dt;
        if (k.stuckTimer <= 0) {
          const isLeft = k.x < CENTER;
          k.state = 'dropped';
          k.vx = isLeft ? 210 : -210;
          k.vy = -175;
          k.dropAge = 0;
          k.dropOwner = isLeft ? 1 : 2;
        }
        return;
      }

      if (k.state === 'dropped') {
        k.dropAge += dt;
        if (k.yOff < -16 || k.vy < 0) {
          k.x = clamp(k.x + k.vx * dt, STAGE_MIN + 24, STAGE_MAX - 24);
          k.vy += 980 * dt;
          k.yOff += k.vy * dt;
          k.rot += (k.vx >= 0 ? 1 : -1) * 9 * dt;
          if (k.yOff >= -16) {
            k.yOff = -16;
            if (Math.abs(k.vy) > 130) {
              k.vy = -k.vy * 0.34;
              k.vx *= 0.52;
              ctx.audio.playTone(1120, 0.05, 'sine', 0.09, 1380);
            } else {
              k.vy = 0;
              k.vx = 0;
              k.rot = Math.PI * 0.5;
            }
          }
        }
        // Anti-stall: hop gently toward owning player if untouched for 3.6s
        if (k.dropAge > 3.6 && k.vy === 0) {
          k.dropAge = 0.8;
          const targetP = k.dropOwner ? getPlayer(k.dropOwner) : null;
          const tx = targetP ? targetP.x : CENTER;
          k.vx = clamp((tx - k.x) * 1.4, -260, 260);
          k.vy = -260;
        }
        // Check pickup (simultaneous center grab triggers clash!)
        if (state.phase === 'fight' && k.yOff >= -52) {
          const d1 = Math.abs(state.p1.x - k.x);
          const d2 = Math.abs(state.p2.x - k.x);
          const p1Can = d1 <= 62 && state.p1.state !== 'hit';
          const p2Can = d2 <= 62 && state.p2.state !== 'hit';
          if (p1Can && p2Can && Math.abs(d1 - d2) <= 6) {
            handleCenterClash();
          } else if (p1Can && (!p2Can || d1 < d2)) {
            claimKnife(state.p1, true);
          } else if (p2Can) {
            claimKnife(state.p2, true);
          }
        }
        return;
      }

      if (k.state === 'dead') {
        if (k.yOff < -6) {
          k.x += k.vx * dt;
          k.vy += 860 * dt;
          k.yOff = Math.min(-6, k.yOff + k.vy * dt);
          k.rot += 12 * dt;
        }
      }
    }

    function update(dt) {
      state.time += dt;
      const curTarget = getTargetScore();
      if (curTarget !== lastTargetScore) {
        lastTargetScore = curTarget;
        updateHud();
      }

      // Ambient spotlight dust motes
      for (const m of dustMotes) {
        m.x += (m.vx + Math.sin(state.time * 0.8 + m.phase) * 5) * dt;
        m.y += m.vy * dt;
        if (m.y < -8) { m.y = H * 0.8; m.x = Math.random() * W; }
        if (m.x < -8) m.x = W + 8;
        if (m.x > W + 8) m.x = -8;
      }

      // Decay camera & lighting pulses
      state.shakeX *= Math.pow(0.0004, dt);
      state.shakeY *= Math.pow(0.0004, dt);
      state.spotFlash = Math.max(0, state.spotFlash - dt * 3.4);
      state.badgePulse = Math.max(0, state.badgePulse - dt * 4.2);
      state.crowdHype = Math.max(0, state.crowdHype - dt * 0.9);
      targetShake.l = Math.max(0, targetShake.l - dt * 4.5);
      targetShake.r = Math.max(0, targetShake.r - dt * 4.5);
      const targetBlackout = state.phase === 'kill' ? 0.72 : (state.phase === 'matchover' ? 0.56 : 0);
      state.blackout = lerp(state.blackout, targetBlackout, clamp(dt * 8, 0, 1));

      // FX particles always animate smoothly
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.lx += s.vx * dt; s.yOff += s.vy * dt; s.vy += s.grav * dt; s.life -= dt;
        if (s.life <= 0) sparks.splice(i, 1);
      }
      for (let i = puffs.length - 1; i >= 0; i--) {
        const p = puffs[i];
        p.lx += p.vx * dt; p.yOff += p.vy * dt; p.r += 10 * dt; p.life -= dt;
        if (p.life <= 0) puffs.splice(i, 1);
      }
      for (let i = rings.length - 1; i >= 0; i--) {
        const r = rings[i];
        r.life -= dt;
        r.r = lerp(r.maxR, 6, clamp(r.life / r.maxLife, 0, 1));
        if (r.life <= 0) rings.splice(i, 1);
      }
      for (let i = afterimages.length - 1; i >= 0; i--) {
        afterimages[i].life -= dt;
        if (afterimages[i].life <= 0) afterimages.splice(i, 1);
      }
      for (let i = confetti.length - 1; i >= 0; i--) {
        const cf = confetti[i];
        cf.x += (cf.vx + Math.sin(state.time * 4 + i) * 28) * dt;
        cf.y += cf.vy * dt;
        cf.vy = Math.min(180, cf.vy + 260 * dt);
        cf.vx *= Math.pow(0.25, dt);
        cf.rot += cf.vr * dt;
        cf.life -= dt;
        if (cf.life <= 0) confetti.splice(i, 1);
      }
      for (let i = callouts.length - 1; i >= 0; i--) {
        callouts[i].yOff -= 24 * dt;
        callouts[i].life -= dt;
        if (callouts[i].life <= 0) callouts.splice(i, 1);
      }
      if (flyingHat) {
        flyingHat.x += flyingHat.vx * dt;
        flyingHat.vy += 880 * dt;
        flyingHat.yOff += flyingHat.vy * dt;
        flyingHat.rot += flyingHat.vr * dt;
        if (flyingHat.yOff >= -6) {
          flyingHat.yOff = -6;
          flyingHat.vy = -flyingHat.vy * 0.36;
          flyingHat.vx *= 0.62;
          flyingHat.vr *= 0.55;
        }
      }

      if (state.hitStop > 0) {
        state.hitStop -= dt;
        return;
      }

      if (state.phase === 'intro') {
        state.introTimer -= dt;
        if (state.round === 1 && state.knife.state === 'introDrop') {
          const t = clamp(1 - state.introTimer / 0.90, 0, 1);
          const ease = t * t * t;
          state.knife.yOff = lerp(-380, -16, ease);
          state.knife.rot = Math.PI * 0.5;
        }
        updatePlayer(state.p1, dt, '__', '__', false);
        updatePlayer(state.p2, dt, '__', '__', false);
        if (state.knife.state === 'held') updateKnife(dt);
        if (state.introTimer <= 0) {
          state.phase = 'fight';
          if (state.round === 1 && state.knife.state === 'introDrop') {
            state.knife.state = 'dropped';
            state.knife.x = CENTER;
            state.knife.yOff = -16;
            state.knife.vy = 0;
            state.knife.dropAge = 0;
            state.shakeY = 5;
            addRing(CENTER, -8, 66, PAL.goldBright, 0.35, 3.5);
            spawnSparks(CENTER, -8, 16, PAL.goldBright, 220, 0, 360);
            playTargetThwack();
            addCallout('开演! 抢夺飞刀!', CENTER, -162, PAL.goldBright, 0.85, 22);
          } else {
            addCallout('EN SCÈNE! 开演!', CENTER, -162, PAL.goldBright, 0.78, 22);
          }
          playCurtainBell(true);
        }
        return;
      }

      if (state.phase === 'fight') {
        updatePlayer(state.p1, dt, 'KeyA', 'KeyD', true);
        updatePlayer(state.p2, dt, 'ArrowLeft', 'ArrowRight', true);
        updateKnife(dt);
      } else if (state.phase === 'kill') {
        const ts = lerp(0.24, 0.62, clamp(1 - state.killTimer / 1.6, 0, 1));
        updatePlayer(state.p1, dt * ts, '__', '__', false);
        updatePlayer(state.p2, dt * ts, '__', '__', false);
        updateKnife(dt * ts);
        state.killTimer -= dt;
        if (state.killTimer <= 0) {
          const target = getTargetScore();
          if (state.p1.score >= target || state.p2.score >= target) {
            state.phase = 'matchover';
            state.overTimer = 0;
            state.winner = state.p1.score >= state.p2.score ? 1 : 2;
            ctx.reportState('won');
            ctx.reportScore(Math.max(state.p1.score, state.p2.score));
            ctx.audio.sfx('win', 'default');
            spawnConfetti(CENTER, 70, PAL.gold);
          } else {
            resetRound();
          }
        }
      } else if (state.phase === 'matchover') {
        state.overTimer += dt;
        if (Math.random() < dt * 10) {
          spawnConfetti(180 + Math.random() * 640, 2, state.winner === 1 ? PAL.p1Bright : PAL.p2Bright);
        }
      }
    }

    // ---- Drawing Helpers ----
    function drawRoundRect(x, y, w, h, r) {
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

    function drawStarGlint(x, y, r, color) {
      c.save();
      c.fillStyle = color;
      c.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        const rad = i % 2 === 0 ? r : r * 0.24;
        if (i === 0) c.moveTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
        else c.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
      }
      c.closePath();
      c.fill();
      c.restore();
    }

    function drawSpotlightCone(sx, sy, tx, ty, spread, alpha, tint = '254, 240, 199') {
      const g = c.createLinearGradient(sx, sy, tx, ty);
      g.addColorStop(0, `rgba(${tint}, ${alpha * 0.85})`);
      g.addColorStop(0.55, `rgba(${tint}, ${alpha * 0.34})`);
      g.addColorStop(1, `rgba(${tint}, 0.02)`);
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(sx - 12, sy);
      c.lineTo(sx + 12, sy);
      c.lineTo(tx + spread, ty);
      c.lineTo(tx - spread, ty);
      c.closePath();
      c.fill();
    }

    function drawTargetWheel(lx, side) {
      const s = viewMap.charScale;
      const shk = targetShake[side];
      const wx = toX(lx) + Math.sin(state.time * 58) * shk * 6;
      const wy = toY(KNIFE_Y);
      const ry = 54 * s;
      const rx = 20 * s;

      // Wooden easel stand behind target
      c.strokeStyle = PAL.woodDark;
      c.lineWidth = 4.5 * s;
      c.beginPath();
      c.moveTo(wx, wy + ry * 0.4);
      c.lineTo(wx + (side === 'l' ? -14 : 14) * s, toY(6));
      c.moveTo(wx, wy + ry * 0.4);
      c.lineTo(wx + (side === 'l' ? 10 : -10) * s, toY(4));
      c.stroke();

      // Thick mahogany rim
      c.fillStyle = '#3b180e';
      c.beginPath();
      c.ellipse(wx + (side === 'l' ? -5 : 5) * s, wy, rx, ry, 0, 0, Math.PI * 2);
      c.fill();

      // Concentric vintage cream & crimson rings
      const ringsDef = [
        [1.0, '#78350f'], [0.9, PAL.cream], [0.7, '#991b1b'],
        [0.5, PAL.cream], [0.3, '#b91c1c'], [0.14, PAL.gold],
      ];
      for (const [f, col] of ringsDef) {
        c.fillStyle = col;
        c.beginPath();
        c.ellipse(wx, wy, rx * f, ry * f, 0, 0, Math.PI * 2);
        c.fill();
      }
      c.strokeStyle = PAL.gold;
      c.lineWidth = 1.6 * s;
      c.beginPath();
      c.ellipse(wx, wy, rx * 0.92, ry * 0.92, 0, 0, Math.PI * 2);
      c.stroke();

      // Tiny knife nick marks left by missed throws
      c.strokeStyle = 'rgba(26,11,14,0.65)';
      c.lineWidth = 1.5;
      for (const m of targetMarks[side]) {
        c.beginPath();
        c.moveTo(wx - 3 * s, wy + m.dy * s);
        c.lineTo(wx + 3 * s, wy + (m.dy + 2) * s);
        c.stroke();
      }
    }

    function drawStageBackdrop() {
      const fy = viewMap.floorY;

      // Rich crimson velvet pleated backdrop
      const bg = c.createRadialGradient(W * 0.5, fy * 0.58, 30, W * 0.5, fy * 0.5, Math.max(W * 0.68, fy));
      bg.addColorStop(0, '#5e1a28');
      bg.addColorStop(0.5, PAL.velvetDark);
      bg.addColorStop(1, PAL.bgDeep);
      c.fillStyle = bg;
      c.fillRect(0, 0, W, fy);

      // Subtle vertical velvet pleats
      const pleatCount = 26;
      const pw = W / pleatCount;
      for (let i = 0; i < pleatCount; i++) {
        const shade = i % 2 === 0 ? 'rgba(0,0,0,0.16)' : 'rgba(255,215,170,0.03)';
        c.fillStyle = shade;
        c.fillRect(i * pw, 0, pw * 0.58, fy);
      }

      // Luminous Art Deco golden sunburst arch behind center stage (boosts silhouette contrast!)
      const archCx = W * 0.5;
      const archCy = fy * 0.72;
      const archR = Math.min(W * 0.34, fy * 0.66);
      const hype = clamp((state.knife.volley - 1) * 0.16, 0, 0.55);
      const glow = c.createRadialGradient(archCx, archCy - 20, 12, archCx, archCy, archR * 1.15);
      glow.addColorStop(0, `rgba(251, 191, 36, ${0.26 + hype * 0.18 + state.spotFlash * 0.18})`);
      glow.addColorStop(0.55, `rgba(245, 158, 11, ${0.10 + hype * 0.08})`);
      glow.addColorStop(1, 'rgba(42, 15, 20, 0)');
      c.fillStyle = glow;
      c.beginPath();
      c.arc(archCx, archCy, archR * 1.15, 0, Math.PI * 2);
      c.fill();

      c.save();
      c.strokeStyle = `rgba(245, 158, 11, ${0.20 + hype * 0.18})`;
      c.lineWidth = 1.6;
      c.beginPath();
      c.arc(archCx, fy, archR, Math.PI, 0);
      c.stroke();
      c.beginPath();
      c.arc(archCx, fy, archR * 0.78, Math.PI, 0);
      c.stroke();
      for (let i = 1; i < 12; i++) {
        const a = Math.PI + (i * Math.PI) / 12;
        c.beginPath();
        c.moveTo(archCx + Math.cos(a) * archR * 0.78, fy + Math.sin(a) * archR * 0.78);
        c.lineTo(archCx + Math.cos(a) * archR, fy + Math.sin(a) * archR);
        c.stroke();
      }
      c.restore();

      // Golden brass wainscoting back rail
      const railY = fy - Math.min(54, H * 0.09);
      c.fillStyle = 'rgba(24, 6, 10, 0.35)';
      c.fillRect(0, railY, W, fy - railY);
      c.strokeStyle = 'rgba(245, 158, 11, 0.48)';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(0, railY); c.lineTo(W, railY);
      c.stroke();

      // Twin wooden circular knife-thrower bullseye targets
      drawTargetWheel(TARGET_L, 'l');
      drawTargetWheel(TARGET_R, 'r');

      // Polished mahogany stage floor
      const fg = c.createLinearGradient(0, fy, 0, H);
      fg.addColorStop(0, PAL.woodTop);
      fg.addColorStop(0.22, PAL.woodMid);
      fg.addColorStop(0.68, PAL.woodDark);
      fg.addColorStop(1, '#140608');
      c.fillStyle = fg;
      c.fillRect(0, fy, W, H - fy);

      // Perspective stage floor planks
      c.strokeStyle = 'rgba(20, 6, 8, 0.38)';
      c.lineWidth = 1;
      for (let i = -9; i <= 9; i++) {
        c.beginPath();
        c.moveTo(W * 0.5 + i * 54, fy);
        c.lineTo(W * 0.5 + i * 118, H);
        c.stroke();
      }
      for (let py = fy + 14; py < H; py += 18) {
        c.beginPath();
        c.moveTo(0, py); c.lineTo(W, py);
        c.stroke();
      }

      // Luminous stage-edge brass lip
      c.strokeStyle = 'rgba(245, 158, 11, 0.65)';
      c.lineWidth = 2.2;
      c.beginPath();
      c.moveTo(0, fy); c.lineTo(W, fy);
      c.stroke();

      // Velvet-and-brass performance carpet & center caution zone
      const cL = toX(STAGE_MIN - 22);
      const cR = toX(STAGE_MAX + 22);
      const zL = toX(P1_MAX);
      const zR = toX(P2_MIN);
      c.fillStyle = 'rgba(245, 158, 11, 0.08)';
      c.fillRect(cL, fy - 2, cR - cL, 26);
      // Center caution strip between P1_MAX and P2_MIN
      c.fillStyle = 'rgba(155, 34, 56, 0.42)';
      c.fillRect(zL, fy - 2, zR - zL, 26);
      c.strokeStyle = 'rgba(245, 158, 11, 0.72)';
      c.lineWidth = 1.8;
      c.strokeRect(zL, fy - 2, zR - zL, 26);
      // Ornate center medallion diamond
      const mx = toX(CENTER);
      c.fillStyle = PAL.gold;
      c.beginPath();
      c.moveTo(mx, fy + 3); c.lineTo(mx + 12, fy + 11);
      c.lineTo(mx, fy + 19); c.lineTo(mx - 12, fy + 11);
      c.closePath();
      c.fill();

      // Soft warm spotlight pools reflected on the polished floor
      const drawPool = (x, rad, a) => {
        const pg = c.createRadialGradient(x, fy + 10, 6, x, fy + 10, rad);
        pg.addColorStop(0, `rgba(254, 240, 199, ${a})`);
        pg.addColorStop(1, 'rgba(254, 240, 199, 0)');
        c.fillStyle = pg;
        c.beginPath();
        c.ellipse(x, fy + 10, rad, 18, 0, 0, Math.PI * 2);
        c.fill();
      };
      drawPool(toX(state.p1.x), 96, 0.24);
      drawPool(toX(state.p2.x), 96, 0.24);
      drawPool(mx, 140, 0.14 + state.spotFlash * 0.14);

      // Twin golden theatrical spotlights cutting through warm haze
      const k = state.knife;
      const trackX = k.state === 'flying' ? toX(k.x) : W * 0.5;
      const sAlpha = 0.22 + hype * 0.14 + state.spotFlash * 0.24;
      const tint = k.volley >= 5 ? '224, 242, 254' : (k.volley >= 4 ? '254, 215, 170' : '254, 240, 199');
      drawSpotlightCone(W * 0.22, 0, lerp(toX(state.p1.x) + 40, trackX, 0.35), fy + 24, 155, sAlpha, tint);
      drawSpotlightCone(W * 0.78, 0, lerp(toX(state.p2.x) - 40, trackX, 0.35), fy + 24, 155, sAlpha, tint);

      // Ambient warm dust motes drifting inside spotlights
      for (const m of dustMotes) {
        c.fillStyle = `rgba(254, 243, 199, ${m.alpha})`;
        c.beginPath();
        c.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        c.fill();
      }
    }

    function drawCurtainsAndFootlights() {
      const fy = viewMap.floorY;
      // Heavy draped side velvet curtains framing the proscenium
      const cw = Math.max(24, W * 0.055);
      for (const isLeft of [true, false]) {
        const sx = isLeft ? 0 : W;
        const dir = isLeft ? 1 : -1;
        const cg = c.createLinearGradient(sx, 0, sx + dir * cw * 1.4, 0);
        cg.addColorStop(0, '#3a0b15');
        cg.addColorStop(0.5, PAL.velvetRich);
        cg.addColorStop(1, '#2a0910');
        c.fillStyle = cg;
        c.beginPath();
        c.moveTo(sx, 0);
        c.lineTo(sx + dir * cw * 1.45, 0);
        c.quadraticCurveTo(sx + dir * cw * 1.25, fy * 0.42, sx + dir * cw * 0.58, fy * 0.62);
        c.quadraticCurveTo(sx + dir * cw * 1.05, fy * 0.85, sx + dir * cw * 0.88, H);
        c.lineTo(sx, H);
        c.closePath();
        c.fill();
        // Gold tie-back cord & trim edge
        c.strokeStyle = PAL.gold;
        c.lineWidth = 2.6;
        c.beginPath();
        c.moveTo(sx, fy * 0.58);
        c.quadraticCurveTo(sx + dir * cw * 0.35, fy * 0.65, sx + dir * cw * 0.6, fy * 0.62);
        c.stroke();
      }

      // Scalloped crimson velvet top valance with golden fringe
      const swags = 7;
      const sw = W / swags;
      const vh = clamp(H * 0.048, 22, 34);
      for (let i = 0; i < swags; i++) {
        const x0 = i * sw;
        const vg = c.createLinearGradient(x0, 0, x0, vh);
        vg.addColorStop(0, '#320811');
        vg.addColorStop(1, PAL.velvetRich);
        c.fillStyle = vg;
        c.beginPath();
        c.moveTo(x0 - 2, 0);
        c.lineTo(x0 + sw + 2, 0);
        c.lineTo(x0 + sw + 2, vh * 0.48);
        c.quadraticCurveTo(x0 + sw * 0.5, vh * 1.35, x0 - 2, vh * 0.48);
        c.closePath();
        c.fill();
        c.strokeStyle = PAL.gold;
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(x0, vh * 0.48);
        c.quadraticCurveTo(x0 + sw * 0.5, vh * 1.35, x0 + sw, vh * 0.48);
        c.stroke();
      }

      // Glowing vintage warm-bulb footlights along the front apron
      const flY = fy + Math.max(46, (H - fy) * 0.46);
      const bulbCount = clamp(Math.floor(W / 108), 6, 12);
      for (let i = 0; i < bulbCount; i++) {
        const bx = (W / (bulbCount + 1)) * (i + 1);
        const flicker = 0.88 + Math.sin(state.time * 6 + i * 1.9) * 0.12;
        const hg = c.createRadialGradient(bx, flY - 4, 2, bx, flY - 12, 36);
        hg.addColorStop(0, `rgba(253, 224, 71, ${0.42 * flicker})`);
        hg.addColorStop(1, 'rgba(245, 158, 11, 0)');
        c.fillStyle = hg;
        c.beginPath();
        c.arc(bx, flY - 8, 36, 0, Math.PI * 2);
        c.fill();
        // Brass hood
        c.fillStyle = '#78350f';
        c.beginPath();
        c.arc(bx, flY + 2, 7.5, Math.PI, 0);
        c.fill();
        c.fillStyle = PAL.goldPale;
        c.beginPath();
        c.arc(bx, flY - 1, 3.2, 0, Math.PI * 2);
        c.fill();
      }

      // Subtle silhouetted theater audience heads reacting to rallies & kills
      const audY = H - 36;
      const headCount = Math.floor(W / 44);
      c.fillStyle = 'rgba(16, 4, 7, 0.82)';
      for (let i = 0; i <= headCount; i++) {
        const hx = i * 44 + (i % 2) * 10;
        const hop = Math.abs(Math.sin(state.time * (5 + (i % 3)) + i * 1.3)) * state.crowdHype * 9;
        const r = 13 + (i % 3) * 2.5;
        c.beginPath();
        c.arc(hx, audY - hop, r, Math.PI, 0);
        c.fill();
      }
    }

    function drawTopHat(x, y, rot, s, id) {
      c.save();
      c.translate(x, y);
      c.rotate(rot);
      const isP1 = id === 1;
      // Brim
      c.fillStyle = isP1 ? '#200a0e' : '#1e293b';
      c.beginPath();
      c.ellipse(0, 0, 17 * s, 3.8 * s, 0, 0, Math.PI * 2);
      c.fill();
      // Crown
      c.fillStyle = isP1 ? '#2b0d13' : PAL.cream;
      drawRoundRect(-11 * s, -22 * s, 22 * s, 22 * s, 3 * s);
      c.fill();
      c.strokeStyle = isP1 ? PAL.gold : PAL.p2Dark;
      c.lineWidth = 1.2 * s;
      c.stroke();
      // Ribbon band
      c.fillStyle = isP1 ? PAL.p1Main : PAL.p2Accent;
      c.fillRect(-11 * s, -6 * s, 22 * s, 5 * s);
      // P2 sleek feather plume / P1 gold buckle
      if (isP1) {
        c.fillStyle = PAL.goldBright;
        c.fillRect(-3.5 * s, -6 * s, 7 * s, 5 * s);
      } else {
        c.strokeStyle = PAL.p2Bright;
        c.lineWidth = 2.6 * s;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(6 * s, -6 * s);
        c.quadraticCurveTo(15 * s, -18 * s, 10 * s, -27 * s);
        c.stroke();
      }
      c.restore();
    }

    function drawPlayer(p) {
      const s = viewMap.charScale;
      const sx = toX(ctx.smoothNet ? ctx.smoothNet(p.id === 1 ? 'p1x' : 'p2x', p.x, 6.2, 200) : p.x);
      const fy = viewMap.floorY + 10;
      const d = p.dir;
      const isP1 = p.id === 1;

      c.save();

      // Floor contact shadow
      c.fillStyle = 'rgba(10, 2, 4, 0.45)';
      c.beginPath();
      c.ellipse(sx, fy + 2, 32 * s, 7.5 * s, 0, 0, Math.PI * 2);
      c.fill();

      // Flowing silk scarf (world coordinates)
      if (p.state !== 'rollActive') {
        c.strokeStyle = isP1 ? PAL.gold : PAL.p2Bright;
        c.lineWidth = 6 * s;
        c.lineCap = 'round';
        c.lineJoin = 'round';
        c.beginPath();
        c.moveTo(toX(p.x - d * 4), fy - 72 * s);
        for (const seg of p.scarf) c.lineTo(toX(seg.x), fy + seg.y * s);
        c.stroke();
        c.strokeStyle = isP1 ? PAL.p1Main : PAL.cream;
        c.lineWidth = 3 * s;
        c.stroke();
      }

      c.translate(sx, fy);

      // Acrobat roll tumble
      if (p.state === 'rollActive') {
        c.save();
        c.translate(0, -32 * s);
        c.rotate(p.rollSpin);
        c.fillStyle = isP1 ? PAL.p1Main : PAL.cream;
        c.strokeStyle = PAL.gold;
        c.lineWidth = 2.4 * s;
        c.beginPath();
        c.ellipse(0, 0, 22 * s, 26 * s, 0, 0, Math.PI * 2);
        c.fill();
        c.stroke();
        c.fillStyle = isP1 ? PAL.gold : PAL.p2Dark;
        c.beginPath();
        c.arc(6 * s, -8 * s, 9 * s, 0, Math.PI * 2);
        c.fill();
        c.restore();
        c.restore();
        return;
      }

      const bob = p.state === 'idle' ? Math.abs(Math.sin(p.stepPhase)) * 3.5 * s : 0;
      const stride = p.state === 'idle' ? Math.sin(p.stepPhase) * Math.min(1, Math.abs(p.vx) / 140) * 14 * s : 0;
      const hipY = (-42 - bob + (p.state === 'catchActive' ? 5 : 0)) * s;
      const tilt = p.lean;
      const shX = Math.sin(tilt) * 34 * s;
      const shY = hipY - Math.cos(tilt) * 34 * s;

      // Tailcoat fluttering coattails
      c.fillStyle = isP1 ? PAL.p1Dark : PAL.creamMid;
      c.beginPath();
      c.moveTo(-d * 4 * s, hipY + 4 * s);
      c.lineTo(-d * (22 + Math.abs(p.vx) * 0.025) * s, hipY + 34 * s);
      c.lineTo(-d * 6 * s, hipY + 26 * s);
      c.closePath();
      c.fill();

      // Articulated legs
      const drawLeg = (fx, front) => {
        const kx = fx * 0.52 + d * 4 * s;
        const ky = hipY * 0.48 - 3 * s;
        c.strokeStyle = isP1 ? (front ? '#261116' : '#18090c') : (front ? PAL.p2Dark : '#132640');
        c.lineWidth = 9 * s;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(0, hipY); c.lineTo(kx, ky); c.lineTo(fx, -4 * s);
        c.stroke();
        // Vintage polished boot
        c.fillStyle = PAL.ink;
        c.beginPath();
        c.ellipse(fx + d * 4 * s, -2 * s, 8 * s, 3.8 * s, 0, 0, Math.PI * 2);
        c.fill();
      };
      drawLeg(-d * 18 * s - stride, false);
      drawLeg(d * 18 * s + stride, true);

      // Trailing balance arm (swings forward to clap-catch during bare-hand catchActive!)
      const catching = p.state === 'catchActive';
      const bHandX = catching ? shX + d * 34 * s : shX - d * (24 + p.armPose * 10) * s;
      const bHandY = catching ? shY + 14 * s : shY + (8 - p.windPose * 16 - (p.state === 'victory' ? 32 : 0)) * s;
      c.strokeStyle = isP1 ? PAL.p1Dark : PAL.creamMid;
      c.lineWidth = 6.8 * s;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(shX, shY + 3 * s); c.lineTo(bHandX, bHandY);
      c.stroke();
      c.fillStyle = PAL.cream;
      c.beginPath();
      c.arc(bHandX, bHandY, (catching ? 6.6 : 4.4) * s, 0, Math.PI * 2);
      c.fill();

      // Tailcoat torso
      c.save();
      c.translate(shX * 0.5, (hipY + shY) * 0.5);
      c.rotate(tilt);
      drawRoundRect(-13 * s, -20 * s, 26 * s, 39 * s, 8 * s);
      c.fillStyle = p.hitFlash > 0.25 ? PAL.white : (isP1 ? PAL.p1Main : PAL.cream);
      c.fill();
      c.strokeStyle = isP1 ? PAL.gold : PAL.p2Dark;
      c.lineWidth = 1.8 * s;
      c.stroke();
      // Vest V-front & shirt
      c.fillStyle = isP1 ? PAL.cream : PAL.p2Dark;
      c.beginPath();
      c.moveTo(-6 * s, -17 * s); c.lineTo(6 * s, -17 * s); c.lineTo(0, 6 * s);
      c.closePath();
      c.fill();
      // Gold lapels / epaulette gleam
      c.fillStyle = PAL.gold;
      c.fillRect(-14 * s, -19 * s, 7 * s, 4 * s);
      c.fillRect(7 * s, -19 * s, 7 * s, 4 * s);
      // Bowtie
      c.fillStyle = isP1 ? PAL.p1Dark : PAL.p2Accent;
      c.beginPath();
      c.ellipse(0, -14 * s, 5 * s, 2.8 * s, 0, 0, Math.PI * 2);
      c.fill();
      c.restore();

      // Head & vintage masquerade expression
      const hx = shX + d * 2 * s;
      const hy = shY - 14 * s;
      c.fillStyle = '#f5d0b5';
      c.beginPath();
      c.arc(hx, hy, 11.5 * s, 0, Math.PI * 2);
      c.fill();
      // Sleek masquerade domino mask
      c.fillStyle = isP1 ? '#2b0d13' : PAL.p2Dark;
      drawRoundRect(hx + (d > 0 ? -3 : -9) * s, hy - 4.5 * s, 12 * s, 5.2 * s, 2.5 * s);
      c.fill();
      // Glowing eye slit
      c.fillStyle = PAL.white;
      c.beginPath();
      c.arc(hx + d * 5 * s, hy - 1.8 * s, 1.7 * s, 0, Math.PI * 2);
      c.fill();

      if (p.hasHat) drawTopHat(hx, hy - 10 * s, tilt + d * 0.08, s, p.id);

      // Lead throwing / catching arm with gleaming white glove
      const reach = (20 + p.armPose * 22 - p.windPose * 28 + p.catchPose * 14) * s;
      const fHandX = shX + d * reach;
      const fHandY = shY + (catching ? -6 : 2 - p.windPose * 16 - (p.state === 'victory' ? 34 : 0) - p.catchPose * 6) * s;
      p.handX = sx + fHandX;
      p.handY = fy + fHandY;
      c.strokeStyle = isP1 ? PAL.p1Main : PAL.cream;
      c.lineWidth = 7.4 * s;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(shX, shY + 3 * s);
      c.lineTo(lerp(shX, fHandX, 0.5), lerp(shY, fHandY, 0.5) + 5 * s);
      c.lineTo(fHandX, fHandY);
      c.stroke();
      // White magician glove (larger open palm during catchActive!)
      const gloveR = (p.state === 'catchActive' ? 7.8 : 5) * s;
      c.fillStyle = PAL.white;
      c.strokeStyle = p.state === 'catchActive' ? PAL.goldBright : PAL.ink;
      c.lineWidth = 1.6 * s;
      c.beginPath();
      c.arc(fHandX, fHandY, gloveR, 0, Math.PI * 2);
      c.fill();
      c.stroke();

      // Gleaming bare-hand catch arc crescent (240ms window!)
      if (p.state === 'catchActive') {
        const a0 = d > 0 ? -1.18 : Math.PI - 0.72;
        const a1 = d > 0 ? 0.72 : Math.PI + 1.18;
        c.strokeStyle = 'rgba(245, 158, 11, 0.42)';
        c.lineWidth = 12 * s;
        c.beginPath();
        c.arc(d * 18 * s, -68 * s, 38 * s, a0, a1);
        c.stroke();
        c.strokeStyle = PAL.goldBright;
        c.lineWidth = 4.2 * s;
        c.stroke();
        c.strokeStyle = PAL.white;
        c.lineWidth = 1.8 * s;
        c.stroke();
      }

      // Throw windup telegraph star glint!
      if (p.state === 'throwStart' || p.fakeTimer > 0) {
        const pulse = p.state === 'throwStart' ? 1 - p.stateTimer / p.stateDur : p.fakeTimer / FAKE_DUR;
        drawStarGlint(fHandX, fHandY - 4 * s, (10 + pulse * 14) * s, p.pendingInstant ? PAL.goldBright : PAL.white);
      }

      // Radial hold-timer gauge when holding a charged caught knife (1.2s) or late serve
      const holding = state.knife.state === 'held' && state.knife.holder === p.id;
      if (holding && (p.isCaughtHold || p.catchHoldTime > 1.8)) {
        const limit = p.isCaughtHold ? CATCH_HOLD_MAX : SERVE_HOLD_MAX;
        const frac = clamp(1 - p.catchHoldTime / limit, 0, 1);
        const tier = getTier(state.knife.volley);
        c.strokeStyle = 'rgba(255,255,255,0.22)';
        c.lineWidth = 3.5 * s;
        c.beginPath();
        c.arc(0, -118 * s, 14 * s, 0, Math.PI * 2);
        c.stroke();
        c.strokeStyle = frac < 0.3 ? '#ef4444' : (p.isCaughtHold ? tier.core : PAL.gold);
        c.beginPath();
        c.arc(0, -118 * s, 14 * s, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
        c.stroke();
        if (p.isCaughtHold && p.catchHoldTime <= INSTANT_WINDOW) {
          c.fillStyle = PAL.goldBright;
          c.font = `900 ${Math.round(10 * s)}px "PingFang SC", sans-serif`;
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.fillText('⚡', 0, -118 * s);
        }
      }

      // Tiny roll cooldown bar tucked under feet
      if (p.rollCd > 0) {
        const frac = clamp(1 - p.rollCd / ROLL_CD, 0, 1);
        c.fillStyle = 'rgba(0,0,0,0.45)';
        c.fillRect(-16 * s, 10 * s, 32 * s, 3.5 * s);
        c.fillStyle = isP1 ? PAL.gold : PAL.p2Bright;
        c.fillRect(-16 * s, 10 * s, 32 * s * frac, 3.5 * s);
      }

      // Mini state badge
      c.textBaseline = 'middle';
      if (p.state === 'catchRec') {
        c.fillStyle = '#fca5a5';
        c.font = `800 ${Math.round(11 * s)}px "PingFang SC", sans-serif`;
        c.textAlign = 'center';
        c.fillText('破绽', 0, -118 * s);
      } else if (holding && state.phase === 'fight' && !p.isCaughtHold && p.catchHoldTime < 0.9) {
        c.fillStyle = PAL.goldPale;
        c.font = `800 ${Math.round(11 * s)}px "PingFang SC", sans-serif`;
        c.textAlign = 'center';
        c.fillText(isP1 ? '持刀 [W]' : '持刀 [I]', 0, -118 * s);
      }

      c.restore();
    }

    function drawKnife() {
      const k = state.knife;
      const s = viewMap.charScale;
      const tier = getTier(k.volley);
      let kx = toX(k.x);
      let ky = toY(k.yOff);
      if (k.state === 'held') {
        const h = getPlayer(k.holder);
        if (h.state === 'rollActive') return;
        kx = h.handX;
        ky = h.handY;
      }

      // Dramatic vertical golden streak during Round 1 opening drop
      if (k.state === 'introDrop') {
        const dg = c.createLinearGradient(kx, ky - 140 * s, kx, ky);
        dg.addColorStop(0, 'rgba(253, 224, 71, 0)');
        dg.addColorStop(1, 'rgba(253, 224, 71, 0.72)');
        c.strokeStyle = dg;
        c.lineWidth = 5 * s;
        c.beginPath();
        c.moveTo(kx, ky - 140 * s); c.lineTo(kx, ky);
        c.stroke();
      }

      // Tapered blazing motion ribbon trail while flying
      const vk = Math.min(k.volley, 7);
      if (k.state === 'flying' && k.trail.length > 1) {
        for (let i = 1; i < k.trail.length; i++) {
          const a = i / k.trail.length;
          const p0 = k.trail[i - 1];
          const p1 = k.trail[i];
          c.strokeStyle = `${tier.trail}${(a * 0.78).toFixed(2)})`;
          c.lineWidth = (2 + a * (6 + vk * 2.2)) * s;
          c.lineCap = 'round';
          c.beginPath();
          c.moveTo(toX(p0.x), toY(p0.yOff));
          c.lineTo(toX(p1.x), toY(p1.yOff));
          c.stroke();
        }
        // Volley 5+ crackling white-hot lightning arcs!
        if (k.volley >= 5) {
          c.strokeStyle = '#e0f2fe';
          c.lineWidth = 1.8 * s;
          c.beginPath();
          const tail = k.trail[0];
          const tx = toX(tail.x);
          c.moveTo(kx, ky);
          for (let j = 1; j <= 4; j++) {
            c.lineTo(lerp(kx, tx, j / 4), ky + Math.sin((state.time || 0) * 140 + j * 2.7) * 13 * s);
          }
          c.stroke();
        }
      }

      // Golden vertical pickup beacon & ring when dropped on stage
      if (k.state === 'dropped') {
        const pulse = 0.6 + Math.sin(state.time * 8) * 0.4;
        const bg = c.createLinearGradient(kx, ky - 110 * s, kx, ky + 8);
        bg.addColorStop(0, 'rgba(253, 224, 71, 0)');
        bg.addColorStop(1, `rgba(253, 224, 71, ${0.42 * pulse})`);
        c.fillStyle = bg;
        c.fillRect(kx - 16 * s, ky - 110 * s, 32 * s, 118 * s);
        c.strokeStyle = `rgba(253, 224, 71, ${0.85 * pulse})`;
        c.lineWidth = 2.2 * s;
        c.beginPath();
        c.ellipse(kx, viewMap.floorY + 10, (22 + pulse * 10) * s, 7 * s, 0, 0, Math.PI * 2);
        c.stroke();
        drawStarGlint(kx, ky - 24 * s, (8 + pulse * 5) * s, PAL.goldBright);
        if (state.phase === 'fight' && k.vy === 0) {
          c.save();
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.font = `900 ${Math.round(11 * s)}px "PingFang SC", sans-serif`;
          c.lineWidth = 3;
          c.strokeStyle = 'rgba(20,6,8,0.85)';
          const lbl = state.nextServer === 0 ? '抢夺!' : '拾取';
          c.strokeText(lbl, kx, ky - 46 * s);
          c.fillStyle = PAL.goldBright;
          c.fillText(lbl, kx, ky - 46 * s);
          c.restore();
        }
      }

      // Charged aura glow around the Master Dagger
      if (k.state === 'flying' || (k.state === 'held' && k.volley >= 2)) {
        const r = (18 + vk * 5) * s;
        const gg = c.createRadialGradient(kx, ky, 2, kx, ky, r);
        gg.addColorStop(0, tier.glow);
        gg.addColorStop(1, 'rgba(255,255,255,0)');
        c.save();
        c.globalAlpha = k.state === 'flying' ? 0.85 : 0.45 + Math.sin(state.time * 18) * 0.2;
        c.fillStyle = gg;
        c.beginPath();
        c.arc(kx, ky, r, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }

      // Ornate Parisian Master Dagger silhouette
      c.save();
      const vib = k.state === 'stuck' ? Math.sin(state.time * 75) * k.vibrate * 0.24 : 0;
      c.translate(kx, ky);
      c.rotate(k.rot + vib);
      const scaleK = (k.state === 'flying' ? 1.18 : 1.0) * s;
      c.scale(scaleK, scaleK);

      // Blade (double-edged stiletto with dark fuller & bright core)
      c.fillStyle = tier.core;
      c.strokeStyle = PAL.ink;
      c.lineWidth = 1.4;
      c.beginPath();
      c.moveTo(26, 0);
      c.lineTo(-4, -5.2);
      c.lineTo(-7, 0);
      c.lineTo(-4, 5.2);
      c.closePath();
      c.fill();
      c.stroke();

      c.strokeStyle = PAL.white;
      c.lineWidth = 1.2;
      c.beginPath();
      c.moveTo(-2, 0); c.lineTo(22, 0);
      c.stroke();

      // Ornate gilded S-crossguard & crimson-wrapped grip
      c.fillStyle = PAL.gold;
      c.fillRect(-9, -9.5, 4, 19);
      c.fillStyle = '#5c1422';
      drawRoundRect(-21, -2.8, 12, 5.6, 2);
      c.fill();
      c.fillStyle = PAL.goldBright;
      c.beginPath();
      c.arc(-22, 0, 3.6, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }

    function drawKillBlackoutSpotlight() {
      if (state.blackout <= 0.02) return;
      c.save();
      c.fillStyle = `rgba(12, 3, 5, ${state.blackout})`;
      c.fillRect(0, 0, W, H);
      if (state.roundWinner) {
        const win = getPlayer(state.roundWinner);
        const wx = toX(win.x);
        const fy = viewMap.floorY;
        drawSpotlightCone(W * 0.5, -20, wx, fy + 40, 145, 0.42, '254, 240, 199');
        const pg = c.createRadialGradient(wx, fy + 10, 10, wx, fy + 10, 118);
        pg.addColorStop(0, 'rgba(253, 224, 71, 0.48)');
        pg.addColorStop(1, 'rgba(253, 224, 71, 0)');
        c.fillStyle = pg;
        c.beginPath();
        c.ellipse(wx, fy + 10, 118, 24, 0, 0, Math.PI * 2);
        c.fill();
      }
      c.restore();
    }

    function drawEffects() {
      const s = viewMap.charScale;
      // Roll afterimages
      for (const a of afterimages) {
        c.save();
        c.globalAlpha = clamp(a.life / a.maxLife, 0, 1) * 0.36;
        c.translate(toX(a.x), viewMap.floorY + 10 - 32 * s);
        c.rotate(a.spin);
        c.fillStyle = a.id === 1 ? PAL.p1Bright : PAL.p2Bright;
        c.beginPath();
        c.ellipse(0, 0, 20 * s, 24 * s, 0, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }
      // Dust puffs
      for (const p of puffs) {
        c.fillStyle = `rgba(250, 240, 220, ${clamp(p.life / p.maxLife, 0, 1) * 0.52})`;
        c.beginPath();
        c.arc(toX(p.lx), toY(p.yOff + 10), p.r * s, 0, Math.PI * 2);
        c.fill();
      }
      // Expanding shockwave rings
      for (const r of rings) {
        c.save();
        c.globalAlpha = clamp(r.life / r.maxLife, 0, 1);
        c.strokeStyle = r.color;
        c.lineWidth = r.lw * s;
        c.beginPath();
        c.arc(toX(r.lx), toY(r.yOff), r.r * s, 0, Math.PI * 2);
        c.stroke();
        c.restore();
      }
      // Sparks
      for (const sp of sparks) {
        c.save();
        c.globalAlpha = clamp(sp.life / sp.maxLife, 0, 1);
        c.strokeStyle = sp.color;
        c.lineWidth = sp.w;
        c.lineCap = 'round';
        const sx = toX(sp.lx);
        const sy = toY(sp.yOff);
        c.beginPath();
        c.moveTo(sx, sy);
        c.lineTo(sx - sp.vx * 0.026 * viewMap.scale, sy - sp.vy * 0.026 * s);
        c.stroke();
        c.restore();
      }
      // Floating punchy callouts
      for (const co of callouts) {
        const a = clamp(co.life / Math.min(0.32, co.maxLife), 0, 1);
        const pop = 1 + Math.max(0, 1 - (co.maxLife - co.life) * 8) * 0.25;
        c.save();
        c.globalAlpha = a;
        c.translate(toX(co.lx), toY(co.yOff));
        c.scale(pop, pop);
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.font = `900 ${Math.round(co.size * clamp(s, 0.82, 1.18))}px Georgia, "PingFang SC", serif`;
        c.lineWidth = 4.5;
        c.strokeStyle = 'rgba(20, 6, 8, 0.88)';
        c.strokeText(co.text, 0, 0);
        c.fillStyle = co.color;
        c.fillText(co.text, 0, 0);
        if (co.sub) {
          c.font = `800 ${Math.round(10.5 * clamp(s, 0.85, 1.15))}px Georgia, sans-serif`;
          c.lineWidth = 3;
          c.strokeText(co.sub, 0, 18);
          c.fillStyle = PAL.white;
          c.fillText(co.sub, 0, 18);
        }
        c.restore();
      }
    }

    function drawConfetti() {
      for (const cf of confetti) {
        c.save();
        c.globalAlpha = clamp(cf.life / 0.8, 0, 1);
        c.translate(cf.x, cf.y);
        c.rotate(cf.rot);
        c.fillStyle = cf.color;
        c.fillRect(-cf.w * 0.5, -cf.h * 0.5, cf.w, cf.h);
        c.restore();
      }
    }

    function drawScoreboard() {
      // Strictly keep top-right corner (x > W - 190, y < 56) clear for the Hub custom-score pill!
      const rightSafe = W - 204;
      const bw = W >= 820 ? clamp(W - 424, 396, 510) : clamp(rightSafe - 16, 250, 440);
      const bh = 60;
      const bx = W >= 820 ? (W - bw) * 0.5 : Math.max(10, Math.min((W - bw) * 0.5, rightSafe - bw));
      const by = 10;
      const midX = bx + bw * 0.5;
      const target = getTargetScore();

      c.save();
      drawRoundRect(bx, by, bw, bh, 10);
      c.fillStyle = 'rgba(36, 11, 16, 0.93)';
      c.fill();
      c.strokeStyle = PAL.gold;
      c.lineWidth = 2.2;
      c.stroke();

      drawRoundRect(bx + 4, by + 4, bw - 8, bh - 8, 7);
      c.strokeStyle = 'rgba(245, 158, 11, 0.34)';
      c.lineWidth = 1;
      c.stroke();

      // Corner marquee bulbs
      for (const [mx, my] of [[bx + 9, by + 9], [bx + bw - 9, by + 9], [bx + 9, by + bh - 9], [bx + bw - 9, by + bh - 9]]) {
        c.fillStyle = PAL.goldPale;
        c.beginPath();
        c.arc(mx, my, 2, 0, Math.PI * 2);
        c.fill();
      }

      // Center act & target plate
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = PAL.goldBright;
      c.font = '900 13px Georgia, "PingFang SC", serif';
      c.fillText(`第${state.round}幕`, midX, by + 22);
      c.fillStyle = 'rgba(250, 245, 235, 0.72)';
      c.font = '700 10px "PingFang SC", sans-serif';
      c.fillText(`先得${target}分`, midX, by + 41);

      const drawSide = (isLeft, p) => {
        const edge = isLeft ? bx + 18 : bx + bw - 18;
        const dir = isLeft ? 1 : -1;
        const holding = state.knife.state === 'held' && state.knife.holder === p.id;
        c.textAlign = isLeft ? 'left' : 'right';
        c.fillStyle = isLeft ? PAL.p1Bright : PAL.cream;
        c.font = `900 ${bw < 330 ? 12 : 14}px "PingFang SC", Georgia, serif`;
        const tag = holding ? (isLeft ? `${p.shortName} ✦` : `✦ ${p.shortName}`) : p.shortName;
        c.fillText(tag, edge, by + 21);

        // Big score numeral near center
        c.textAlign = 'center';
        c.fillStyle = PAL.cream;
        c.font = '900 22px Georgia, serif';
        c.fillText(`${p.score}`, midX - dir * 48, by + 31);

        // Score pips (clamped to 10; numeric label if target > 10 or too narrow)
        if (target > 10 || (bw < 340 && target > 6)) {
          c.textAlign = isLeft ? 'left' : 'right';
          c.fillStyle = 'rgba(250,245,235,0.75)';
          c.font = '700 11px "PingFang SC", sans-serif';
          c.fillText(`${p.score} / ${target}`, edge, by + 42);
        } else {
          const pipCount = Math.min(10, target);
          const maxSpan = bw * 0.5 - 82;
          const step = pipCount > 1 ? Math.min(16, maxSpan / pipCount) : 16;
          const r = clamp(step * 0.34, 3.6, 5.2);
          for (let i = 0; i < pipCount; i++) {
            const px = edge + dir * (r + i * step);
            const py = by + 42;
            const filled = i < p.score;
            c.beginPath();
            c.arc(px, py, r, 0, Math.PI * 2);
            c.fillStyle = filled ? (isLeft ? PAL.gold : PAL.p2Bright) : 'rgba(250,245,235,0.14)';
            c.fill();
            c.strokeStyle = filled ? PAL.goldPale : 'rgba(245,158,11,0.42)';
            c.lineWidth = 1.2;
            c.stroke();
          }
        }
      };

      drawSide(true, state.p1);
      drawSide(false, state.p2);
      c.restore();
    }

    function drawRallyBadge() {
      const k = state.knife;
      if (state.phase !== 'fight' || k.volley < 2 || (k.state !== 'flying' && k.state !== 'held')) return;
      const tier = getTier(k.volley);
      const scale = 1 + state.badgePulse * 0.34 + Math.sin(state.time * 12) * 0.03;
      const cx = W * 0.5;
      const cy = 104;
      c.save();
      c.translate(cx, cy);
      c.scale(scale, scale);
      drawRoundRect(-88, -20, 176, 40, 20);
      c.fillStyle = 'rgba(26, 8, 12, 0.88)';
      c.fill();
      c.strokeStyle = tier.core === '#ffffff' ? '#7dd3fc' : tier.core;
      c.lineWidth = 2.6;
      c.stroke();
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = tier.core === '#ffffff' ? '#e0f2fe' : tier.core;
      c.font = '900 17px Georgia, "PingFang SC", serif';
      c.fillText(`连弹 ×${k.volley}!  ${tier.mult}`, 0, -2);
      c.fillStyle = 'rgba(250,245,235,0.78)';
      c.font = '700 10px "PingFang SC", sans-serif';
      c.fillText(`${tier.label} · ${k.state === 'flying' ? k.speed : tier.speed} u/s`, 0, 12);
      c.restore();
    }

    function drawBanners() {
      const fy = viewMap.floorY;
      if (state.phase === 'intro') {
        const sub = state.round === 1
          ? '飞刀将落于中央 · 抢先夺刃!'
          : `${getPlayer(state.knife.holder).name} 率先发刀`;
        const main = state.introTimer > 0.38 ? `第 ${state.round} 幕 · 预备` : 'PRÊTS · 准备...';
        c.save();
        drawRoundRect(W * 0.5 - 165, fy * 0.4 - 30, 330, 64, 12);
        c.fillStyle = 'rgba(34, 10, 15, 0.92)';
        c.fill();
        c.strokeStyle = PAL.gold;
        c.lineWidth = 2.4;
        c.stroke();
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillStyle = PAL.goldBright;
        c.font = '900 22px Georgia, "PingFang SC", serif';
        c.fillText(main, W * 0.5, fy * 0.4 - 8);
        c.fillStyle = PAL.cream;
        c.font = '700 12px "PingFang SC", sans-serif';
        c.fillText(sub, W * 0.5, fy * 0.4 + 17);
        c.restore();
      } else if (state.phase === 'kill') {
        const winCol = state.roundWinner === 1 ? PAL.gold : PAL.p2Bright;
        c.save();
        drawRoundRect(W * 0.5 - 190, fy * 0.32 - 36, 380, 76, 14);
        c.fillStyle = 'rgba(28, 8, 12, 0.94)';
        c.fill();
        c.strokeStyle = winCol;
        c.lineWidth = 2.8;
        c.stroke();
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillStyle = PAL.goldBright;
        c.font = '900 25px Georgia, "PingFang SC", serif';
        c.fillText(state.killLabel, W * 0.5, fy * 0.32 - 8);
        c.fillStyle = PAL.cream;
        c.font = '700 13px "PingFang SC", sans-serif';
        c.fillText(state.killSub, W * 0.5, fy * 0.32 + 20);
        c.restore();
      }
    }

    function drawControlsBar() {
      const h = 36;
      const y = H - h * 0.5;
      c.save();
      c.fillStyle = 'rgba(18, 5, 8, 0.86)';
      c.fillRect(0, H - h, W, h);
      c.strokeStyle = 'rgba(245, 158, 11, 0.45)';
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(0, H - h); c.lineTo(W, H - h);
      c.stroke();
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      const fs = clamp(Math.floor(W / 54), 10, 12);
      c.font = `700 ${fs}px "PingFang SC", system-ui, sans-serif`;
      const p1Txt = 'P1: A/D走位 · W掷飞刀 · S徒手接刃 · F翻滚';
      const sepTxt = ' ｜ ';
      const p2Txt = 'P2: J/L · I · K · O';
      const w1 = c.measureText(p1Txt).width;
      const ws = c.measureText(sepTxt).width;
      const w2 = c.measureText(p2Txt).width;
      let sx = (W - (w1 + ws + w2)) * 0.5;
      c.textAlign = 'left';
      c.fillStyle = '#fecdd3';
      c.fillText(p1Txt, sx, y);
      sx += w1;
      c.fillStyle = PAL.gold;
      c.fillText(sepTxt, sx, y);
      sx += ws;
      c.fillStyle = '#dbeafe';
      c.fillText(p2Txt, sx, y);
      c.restore();
    }

    function drawMatchOver() {
      if (state.phase !== 'matchover') return;
      const cw = Math.min(448, W - 28);
      const ch = 336;
      const cx = (W - cw) * 0.5;
      const cy = (H - ch) * 0.5;
      const isP1 = state.winner === 1;
      const accent = isP1 ? PAL.gold : PAL.p2Bright;
      const title = isP1 ? 'P1 红绒伯爵 耀眼夺冠!' : 'P2 象牙幻术师 耀眼夺冠!';

      c.save();
      drawRoundRect(cx, cy, cw, ch, 16);
      c.fillStyle = 'rgba(34, 10, 15, 0.96)';
      c.fill();
      c.strokeStyle = PAL.gold;
      c.lineWidth = 3;
      c.stroke();
      drawRoundRect(cx + 8, cy + 8, cw - 16, ch - 16, 12);
      c.strokeStyle = 'rgba(245, 158, 11, 0.36)';
      c.lineWidth = 1.2;
      c.stroke();

      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = PAL.gold;
      c.font = '900 12px Georgia, "PingFang SC", serif';
      c.fillText('✦ FINALE · 红幕剧院之王 ✦', W * 0.5, cy + 34);

      c.fillStyle = isP1 ? PAL.p1Bright : PAL.cream;
      c.font = `900 ${cw < 360 ? 20 : 24}px Georgia, "PingFang SC", serif`;
      c.fillText(title, W * 0.5, cy + 70);

      c.fillStyle = PAL.goldBright;
      c.font = '900 38px Georgia, serif';
      c.fillText(`${state.p1.score}  :  ${state.p2.score}`, W * 0.5, cy + 116);

      // Rich stats card (4 crisp centered rows — never overflows on narrow screens)
      drawRoundRect(cx + 22, cy + 144, cw - 44, 106, 10);
      c.fillStyle = 'rgba(20, 6, 9, 0.72)';
      c.fill();
      c.strokeStyle = 'rgba(245, 158, 11, 0.32)';
      c.lineWidth = 1;
      c.stroke();

      c.font = `700 ${cw < 360 ? 11.5 : 12.5}px "PingFang SC", sans-serif`;
      c.fillStyle = PAL.creamMid;
      c.fillText(`徒手接刃: P1 ${state.p1.catches} 次  |  P2 ${state.p2.catches} 次`, W * 0.5, cy + 165);
      c.fillText(`极限瞬反: P1 ${state.p1.instantReturns} 次  |  P2 ${state.p2.instantReturns} 次`, W * 0.5, cy + 188);
      c.fillText(`翻滚闪避: P1 ${state.p1.dodges} 次  |  P2 ${state.p2.dodges} 次`, W * 0.5, cy + 211);
      const clashTxt = state.clashes > 0 ? ` · 争刀 ${state.clashes} 次` : '';
      c.fillStyle = PAL.goldBright;
      c.fillText(`最高连弹: ×${state.maxVolley} · 极速 ${state.peakSpeed || 580} u/s${clashTxt}`, W * 0.5, cy + 234);

      // Rematch button
      const bw = 216;
      const bh = 44;
      const bx = W * 0.5 - bw * 0.5;
      const by = cy + ch - 64;
      rematchRect = { x: bx, y: by, w: bw, h: bh };
      drawRoundRect(bx, by, bw, bh, 10);
      c.fillStyle = rematchHover ? PAL.goldBright : (isP1 ? PAL.p1Main : PAL.p2Dark);
      c.fill();
      c.strokeStyle = accent;
      c.lineWidth = 2;
      c.stroke();
      c.fillStyle = rematchHover ? PAL.ink : PAL.cream;
      c.font = '900 15px "PingFang SC", Georgia, serif';
      c.fillText('再来一局 (空格 / 回车)', W * 0.5, by + bh * 0.5);
      c.restore();
    }

    function render() {
      if (ctx.isHeadlessFastForward?.()) return;
      c.save();
      if (Math.abs(state.shakeX) > 0.1 || Math.abs(state.shakeY) > 0.1) {
        const t = state.time || 0;
        c.translate(
          state.shakeX * (0.7 + Math.sin(t * 97.3) * 0.3),
          Math.cos(t * 113.7) * Math.abs(state.shakeY) * 0.7,
        );
      }

      drawStageBackdrop();

      if ((state.phase === 'kill' || state.phase === 'matchover') && state.roundWinner) {
        const loser = getPlayer(state.roundWinner === 1 ? 2 : 1);
        const winner = getPlayer(state.roundWinner);
        drawPlayer(loser);
        if (flyingHat) drawTopHat(toX(flyingHat.x), toY(flyingHat.yOff), flyingHat.rot, viewMap.charScale, flyingHat.id);
        drawKnife();
        drawCurtainsAndFootlights();
        drawKillBlackoutSpotlight();
        drawPlayer(winner);
        drawEffects();
      } else {
        drawPlayer(state.p1);
        drawPlayer(state.p2);
        if (flyingHat) drawTopHat(toX(flyingHat.x), toY(flyingHat.yOff), flyingHat.rot, viewMap.charScale, flyingHat.id);
        drawKnife();
        drawEffects();
        drawCurtainsAndFootlights();
        if (state.blackout > 0.02) drawKillBlackoutSpotlight();
      }

      // High-rally rim tension flash on Volley 4+
      if (state.phase === 'fight' && state.knife.volley >= 4) {
        const a = 0.14 + Math.sin(state.time * 14) * 0.06;
        const vg = c.createRadialGradient(W * 0.5, H * 0.5, Math.min(W, H) * 0.34, W * 0.5, H * 0.5, Math.max(W, H) * 0.68);
        vg.addColorStop(0, 'rgba(0,0,0,0)');
        vg.addColorStop(1, state.knife.volley >= 5 ? `rgba(125,211,252,${a})` : `rgba(239,68,68,${a})`);
        c.fillStyle = vg;
        c.fillRect(0, 0, W, H);
      }

      drawConfetti();
      drawScoreboard();
      drawRallyBadge();
      drawBanners();
      drawControlsBar();
      drawMatchOver();
      c.restore();
    }

    // ---- Input Handling (ctx.onKey only — IJKL+O & iPad touch mapped by engine) ----
    const PREVENT = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter']);

    ctx.onKey((e) => {
      if (PREVENT.has(e.code)) e.preventDefault();
      heldKeys.add(e.code);
      if (e.repeat) return;

      if (state.phase === 'matchover') {
        if (state.overTimer >= 0.32 && (e.code === 'Space' || e.code === 'Enter')) resetMatch();
        return;
      }

      if (state.phase === 'fight') {
        // P1: A/D move, W throw, S catch, F roll
        if (e.code === 'KeyW') {
          if (state.hitStop > 0 || !tryThrow(state.p1)) state.p1.buffers.throw = BUFFER_DUR;
        } else if (e.code === 'KeyS') {
          if (state.hitStop > 0 || !tryCatch(state.p1)) state.p1.buffers.catch = BUFFER_DUR;
        } else if (e.code === 'KeyF') {
          if (state.hitStop > 0 || !tryRoll(state.p1, 'KeyA', 'KeyD')) state.p1.buffers.roll = BUFFER_DUR;
        }
        // P2: ArrowLeft/Right (J/L), ArrowUp (I) throw, ArrowDown (K) catch, Enter (O) roll
        if (e.code === 'ArrowUp') {
          if (state.hitStop > 0 || !tryThrow(state.p2)) state.p2.buffers.throw = BUFFER_DUR;
        } else if (e.code === 'ArrowDown') {
          if (state.hitStop > 0 || !tryCatch(state.p2)) state.p2.buffers.catch = BUFFER_DUR;
        } else if (e.code === 'Enter') {
          if (state.hitStop > 0 || !tryRoll(state.p2, 'ArrowLeft', 'ArrowRight')) state.p2.buffers.roll = BUFFER_DUR;
        }
      }
    }, 'keydown');

    ctx.onKey((e) => {
      heldKeys.delete(e.code);
    }, 'keyup');

    const hitRematch = (e) => {
      const rect = view.canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      const r = rematchRect;
      return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
    };
    const onPointerDown = (e) => {
      if (state.phase === 'matchover' && hitRematch(e)) resetMatch();
    };
    const onPointerMove = (e) => {
      rematchHover = state.phase === 'matchover' && hitRematch(e);
      view.canvas.style.cursor = rematchHover ? 'pointer' : 'default';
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
