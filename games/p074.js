// p074 - 柔道一本·日光榻榻米 (Judo Ippon: Sunlit Tatami)
// Visual Style: 温暖阳光日式榻榻米道场 (Sunlit Traditional Japanese Dojo)
// Palette: ['#f4ecd8', '#1e3a8a', '#b45309']

export default {
  id: 'p074',
  mount(container, ctx) {
    const { clamp, lerp, createHiDPICanvas, createSeededRng } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;

    const PAL = {
      washi: '#f4ecd8',
      washiLight: '#fbf7ec',
      washiShade: '#e1d4b7',
      washiDeep: '#cbb994',
      indigo: '#1e3a8a',
      indigoBright: '#2c54bd',
      indigoDark: '#132559',
      indigoGlow: '#93c5fd',
      amber: '#b45309',
      amberBright: '#f59e0b',
      amberPale: '#fde68a',
      crimson: '#991b1b',
      crimsonBright: '#dc2626',
      crimsonSoft: '#fca5a5',
      vermilion: '#b91c1c',
      tatamiA: '#cdd0a4',
      tatamiB: '#c2c697',
      tatamiStraw: '#b3b784',
      tatamiHeri: '#292e2b',
      tatamiEdge: '#7f1d1d',
      woodLight: '#8c5a32',
      woodMid: '#643d1f',
      woodDark: '#3c2310',
      woodWall: '#7a5233',
      bamboo: 'rgba(104, 122, 82, 0.22)',
      ink: '#1c1917',
      inkSoft: '#574c42',
      skin: '#efc7a4',
      skinShade: '#d5a47d',
      obi: '#171717',
      obiShade: '#2e2b29',
      white: '#ffffff',
    };

    const DEFAULT_TARGET = 5;
    function getTargetScore() {
      const cfg = ctx.getCustomScoreConfig?.();
      return cfg && cfg.targetScore > 0 ? cfg.targetScore : DEFAULT_TARGET;
    }

    // 1000-unit logical dojo arena
    const MAT_MIN = 88;
    const MAT_MAX = 912;
    const MAT_CENTER = 500;
    const DANGER_WIDTH = 86;
    const WALK_MIN = MAT_MIN + 24;
    const WALK_MAX = MAT_MAX - 24;
    const RINGOUT_MIN = MAT_MIN - 14;
    const RINGOUT_MAX = MAT_MAX + 14;
    const P1_START = 355;
    const P2_START = 645;
    const MIN_SEP = 68;

    // Signature close-range frame data & reach
    const GRAB_START = 0.100;
    const GRAB_ACTIVE = 0.130;
    const GRAB_REC = 0.270;
    const GRAB_REACH = 135;

    const COUNTER_ACTIVE = 0.235;
    const COUNTER_REC = 0.285;
    const COUNTER_RANGE = 152;

    const SHOVE_START = 0.145;
    const SHOVE_ACTIVE = 0.120;
    const SHOVE_REC = 0.240;
    const SHOVE_REACH = 140;

    const STAGGER_DUR = 0.720;
    const CLASH_WINDOW = 0.045;
    const THROW_DUR = 0.500;
    const BUFFER_DUR = 0.095;
    const PREVENT_CODES = new Set(['Space', 'Enter', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

    const heldKeys = new Set();
    let motes = [];
    let puffs = [];
    let sparks = [];
    let rings = [];
    let ghosts = [];
    let callouts = [];
    let rematchRect = { x: 0, y: 0, w: 0, h: 0 };
    let rematchHover = false;

    const viewMap = { ox: 0, scale: 1, floorY: 0, fScale: 1 };
    function computeViewMap() {
      const sidePad = Math.max(14, W * 0.025);
      viewMap.scale = (W - sidePad * 2) / 1000;
      viewMap.ox = sidePad;
      viewMap.floorY = H * 0.73;
      viewMap.fScale = clamp(Math.min(viewMap.scale * 1.12, H / 540), 0.66, 1.34);
    }
    const toX = (lx) => viewMap.ox + lx * viewMap.scale;

    // Seeded static bamboo silhouettes outside the shoji doors
    const bambooRng = createSeededRng(7402);
    const bambooStalks = Array.from({ length: 14 }, (_, i) => ({
      slot: i % 4,
      u: 0.14 + bambooRng() * 0.72,
      lean: (bambooRng() - 0.5) * 0.12,
      w: 2.5 + bambooRng() * 3,
      phase: bambooRng() * Math.PI * 2,
      leaves: Array.from({ length: 5 }, () => ({
        v: 0.15 + bambooRng() * 0.65,
        side: bambooRng() < 0.5 ? -1 : 1,
        len: 16 + bambooRng() * 20,
        ang: 0.25 + bambooRng() * 0.55,
      })),
    }));

    function initMotes() {
      motes = [];
      for (let i = 0; i < 38; i++) {
        motes.push({
          x: Math.random() * W,
          y: Math.random() * H * 0.82,
          r: 1.0 + Math.random() * 2.2,
          vx: 5 + Math.random() * 10,
          vy: -3 - Math.random() * 7,
          phase: Math.random() * Math.PI * 2,
          alpha: 0.16 + Math.random() * 0.32,
        });
      }
    }

    function makeFighter(id, dir, startX, name, giMain, giLight, giDark, accent) {
      return {
        id, dir, x: startX, vx: 0, name,
        giMain, giLight, giDark, accent,
        score: 0, throws: 0, counters: 0, guardBreaks: 0, ringOuts: 0,
        // 'idle'|'grabStart'|'grabActive'|'grabRec'|'counterActive'|'counterRec'
        // |'shoveStart'|'shoveActive'|'shoveRec'|'stagger'|'shoved'|'throwing'|'thrown'|'down'|'out'
        state: 'idle',
        stateTimer: 0,
        stateDur: 0,
        actionStartedAt: 0,
        shoveHit: false,
        bufferAction: null,
        bufferTimer: 0,
        // Smooth pose interpolants
        stepPhase: 0,
        reach: 0,
        crouch: 0,
        shoveAmt: 0,
        lean: 0,
        bow: 0,
        counterAura: 0,
        beltSway: 0,
        beltVel: 0,
        hitFlash: 0,
        // Airborne throw / slam kinematics
        yOff: 0,
        rot: 0,
        slamBounce: 0,
        outVy: 0,
        outRotVel: 0,
      };
    }

    let state = null;

    function resetMatch() {
      puffs = []; sparks = []; rings = []; ghosts = []; callouts = [];
      rematchHover = false;
      view.canvas.style.cursor = 'default';
      state = {
        phase: 'intro', // 'intro'|'fight'|'throw'|'ippon'|'matchover'
        round: 1,
        introTimer: 0.88,
        ipponTimer: 0,
        matchOverGuard: 0,
        hitStop: 0,
        shakeX: 0,
        shakeY: 0,
        shakeRot: 0,
        impactFlash: 0,
        speedLines: 0,
        speedLx: MAT_CENTER,
        speedYOff: -20,
        timeScale: 1,
        camZoom: 1,
        camFocusX: MAT_CENTER,
        camFocusY: -55,
        throwInfo: null,
        roundWinner: 0,
        bannerTitle: '',
        bannerStamp: '',
        bannerSub: '',
        bannerColor: PAL.crimson,
        bannerAge: 0,
        winner: 0,
        clashes: 0,
        rally: 0,
        maxRally: 0,
        exchangeTimer: 0,
        longestExchange: 0,
        time: 0,
        p1: makeFighter(1, 1, P1_START, 'P1 白道服', PAL.washi, PAL.washiLight, '#d8cab0', PAL.amber),
        p2: makeFighter(2, -1, P2_START, 'P2 蓝道服', PAL.indigo, PAL.indigoBright, PAL.indigoDark, PAL.indigoGlow),
      };
      state.p1.bow = 0.85;
      state.p2.bow = 0.85;
      computeViewMap();
      ctx.reportState('playing');
      updateHud();
      ctx.reportScore(0);
      playHyoshigi(false);
    }

    function resetRound() {
      puffs = []; sparks = []; rings = []; ghosts = [];
      const prep = (f, sx) => {
        f.x = sx; f.vx = 0; f.yOff = 0; f.rot = 0; f.slamBounce = 0;
        f.outVy = 0; f.outRotVel = 0;
        f.state = 'idle'; f.stateTimer = 0; f.stateDur = 0;
        f.shoveHit = false; f.bufferAction = null; f.bufferTimer = 0;
        f.reach = 0; f.crouch = 0; f.shoveAmt = 0; f.lean = 0; f.bow = 0;
        f.counterAura = 0; f.beltSway = 0; f.beltVel = 0; f.hitFlash = 0;
      };
      prep(state.p1, P1_START);
      prep(state.p2, P2_START);
      state.round += 1;
      state.phase = 'intro';
      state.introTimer = 0.78;
      state.throwInfo = null;
      state.roundWinner = 0;
      state.timeScale = 1;
      state.rally = 0;
      state.exchangeTimer = 0;
      updateHud();
      playHyoshigi(false);
    }

    function updateHud() {
      if (!state) return;
      ctx.setHudInfo(`P1 ${state.p1.score} : ${state.p2.score} P2 · 第${state.round}局 (先得${getTargetScore()}分夺冠)`);
    }

    function bumpRally() {
      state.rally += 1;
      if (state.rally > state.maxRally) state.maxRally = state.rally;
    }

    function addShake(x, y, rot = 0) {
      state.shakeX = Math.max(state.shakeX, x);
      state.shakeY = Math.max(state.shakeY, y);
      state.shakeRot = Math.max(state.shakeRot, rot);
    }

    // ---- Bespoke Sunlit Dojo Web Audio Foley ----
    function playHyoshigi(double = true) {
      // Crisp ceremonial hardwood clappers
      ctx.audio.playTone(1380, 0.055, 'triangle', 0.34, 980);
      ctx.audio.playTone(2160, 0.04, 'sine', 0.16, 1720);
      ctx.audio.playNoise(0.035, 0.24, 1400, 5200);
      if (double) {
        ctx.setTimeout(() => {
          ctx.audio.playTone(1460, 0.065, 'triangle', 0.38, 1020);
          ctx.audio.playTone(2280, 0.045, 'sine', 0.18, 1800);
          ctx.audio.playNoise(0.035, 0.28, 1500, 5600);
        }, 115);
      }
    }

    function playGiWhoosh(heavy = false) {
      ctx.audio.playNoise(heavy ? 0.13 : 0.09, heavy ? 0.34 : 0.22, 700, 3600);
      ctx.audio.playTone(heavy ? 240 : 320, heavy ? 0.12 : 0.08, 'triangle', 0.14, heavy ? 110 : 190);
    }

    function playGripSnap() {
      ctx.audio.playNoise(0.065, 0.42, 900, 4600);
      ctx.audio.playTone(520, 0.07, 'triangle', 0.28, 180);
      ctx.audio.playTone(180, 0.09, 'sine', 0.25, 85);
    }

    function playCounterStance() {
      ctx.audio.playTone(528, 0.16, 'sine', 0.14, 660);
      ctx.audio.playTone(1056, 0.12, 'triangle', 0.07, 1188);
    }

    function playKaeshiCatch() {
      // Resonant golden redirect bell + flowing wind whip
      ctx.audio.playTone(587.33, 0.34, 'sine', 0.34, 880);
      ctx.audio.playTone(1174.66, 0.28, 'triangle', 0.22, 1318.5);
      ctx.audio.playNoise(0.11, 0.36, 1100, 6200);
      ctx.audio.playTone(220, 0.18, 'triangle', 0.3, 120);
    }

    function playShoveWindup() {
      ctx.audio.playTone(190, 0.11, 'sawtooth', 0.08, 390);
      ctx.audio.playNoise(0.06, 0.12, 400, 1800);
    }

    function playShoveBlast() {
      ctx.audio.playNoise(0.11, 0.38, 320, 3200);
      ctx.audio.playTone(260, 0.11, 'triangle', 0.32, 88);
    }

    function playGuardBreak() {
      ctx.audio.playNoise(0.16, 0.52, 220, 4800);
      ctx.audio.playTone(170, 0.22, 'sawtooth', 0.28, 56);
      ctx.audio.playTone(760, 0.14, 'triangle', 0.26, 210);
      ctx.setTimeout(() => ctx.audio.playTone(420, 0.16, 'sine', 0.14, 180), 45);
    }

    function playTaikoIppon(isCounter = false) {
      // Thunderous multi-layered Odaiko drum boom + tatami ukemi slap
      ctx.audio.playTone(138, 0.64, 'sine', 0.85, 42);
      ctx.audio.playTone(98, 0.54, 'triangle', 0.55, 44);
      ctx.audio.playTone(215, 0.22, 'triangle', 0.28, 76);
      ctx.audio.playNoise(0.09, 0.62, 120, 1900);
      ctx.audio.playNoise(0.16, 0.44, 550, 4400);
      ctx.setTimeout(() => {
        ctx.audio.playTone(74, 0.48, 'sine', 0.32, 42);
        ctx.audio.playNoise(0.18, 0.18, 80, 750);
      }, 95);
      if (isCounter) {
        // Victorious Yo-scale shamisen/koto flourish
        [293.66, 440, 587.33, 880].forEach((freq, i) => {
          ctx.setTimeout(() => ctx.audio.playTone(freq, 0.26, 'triangle', 0.22), 140 + i * 65);
        });
      } else {
        ctx.setTimeout(() => ctx.audio.playTone(440, 0.22, 'triangle', 0.16, 432), 160);
      }
    }

    function playRingOut() {
      ctx.audio.playTone(165, 0.26, 'sine', 0.48, 58);
      ctx.audio.playNoise(0.14, 0.34, 180, 1800);
      playHyoshigi(true);
    }

    // ---- Particles & Visual Effects ----
    function addCallout(text, lx, yOff, color = PAL.ink, dur = 1.0, size = 18) {
      callouts.push({ text, lx, yOff, color, life: dur, maxLife: dur, size, age: 0 });
    }

    function spawnPuff(lx, yOff, vx, vy, r, life, color = 'rgba(232, 224, 196, 1)') {
      puffs.push({ lx, yOff, vx, vy, r, life, maxLife: life, color });
    }

    function spawnFootPuff(lx, dir, count = 4) {
      for (let i = 0; i < count; i++) {
        spawnPuff(
          lx - dir * (4 + Math.random() * 12),
          -2 - Math.random() * 4,
          -dir * (28 + Math.random() * 55) + (Math.random() - 0.5) * 18,
          -10 - Math.random() * 26,
          3 + Math.random() * 4.5,
          0.24 + Math.random() * 0.2
        );
      }
    }

    function spawnSparks(lx, yOff, count, color, speed = 260, grav = 420) {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = speed * (0.3 + Math.random() * 0.9);
        sparks.push({
          lx, yOff,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 65,
          life: 0.2 + Math.random() * 0.26,
          maxLife: 0.46,
          color, grav,
          w: 1.8 + Math.random() * 1.8,
        });
      }
    }

    function spawnRing(lx, yOff, maxRx, maxRy, color, dur = 0.36, lineW = 4) {
      rings.push({ lx, yOff, rx: 10, ry: 4, maxRx, maxRy, color, life: dur, maxLife: dur, lineW });
    }

    function swirlMotes(centerLx, strength) {
      const cx = toX(centerLx);
      const cy = viewMap.floorY - 30;
      for (const m of motes) {
        const dx = m.x - cx;
        const dy = m.y - cy;
        const d = Math.max(40, Math.hypot(dx, dy));
        if (d < 420) {
          const push = (1 - d / 420) * strength;
          m.vx += (dx / d) * push;
          m.vy += (dy / d) * push - push * 0.25;
        }
      }
    }

    // ---- Combat Actions ----
    function queueAction(f, action) {
      if (state.phase === 'intro' && state.introTimer <= BUFFER_DUR) {
        f.bufferAction = action;
        f.bufferTimer = BUFFER_DUR + state.introTimer;
        return;
      }
      if (state.phase !== 'fight') return;
      if (f.state === 'idle' && state.hitStop <= 0) {
        executeAction(f, action);
      } else {
        f.bufferAction = action;
        f.bufferTimer = BUFFER_DUR + Math.max(0, state.hitStop);
      }
    }

    function executeAction(f, action) {
      f.bufferAction = null;
      f.bufferTimer = 0;
      if (action === 'grab') {
        f.state = 'grabStart';
        f.stateDur = GRAB_START;
        f.stateTimer = GRAB_START;
        f.vx *= 0.25;
        spawnFootPuff(f.x, f.dir, 5);
        playGiWhoosh(false);
      } else if (action === 'counter') {
        f.state = 'counterActive';
        f.stateDur = COUNTER_ACTIVE;
        f.stateTimer = COUNTER_ACTIVE;
        f.vx *= 0.18;
        playCounterStance();
        spawnRing(f.x, -4, 48, 12, 'rgba(245, 158, 11, 0.72)', 0.24, 2.5);
      } else if (action === 'shove') {
        f.state = 'shoveStart';
        f.stateDur = SHOVE_START;
        f.stateTimer = SHOVE_START;
        f.shoveHit = false;
        f.vx *= 0.22;
        playShoveWindup();
      }
    }

    function beginThrow(thrower, victim, type, customCallout = null) {
      const isCounter = type === 'counter';
      bumpRally();
      if (isCounter) thrower.counters += 1;
      else thrower.throws += 1;

      // Ensure thrower has generous clearance to whip victim in victim.dir direction
      const throwDir = victim.dir;
      let throwerEndX = thrower.x + thrower.dir * (isCounter ? 18 : 28);
      if (throwDir < 0) throwerEndX = clamp(throwerEndX, MAT_MIN + 122, MAT_MAX - 58);
      else throwerEndX = clamp(throwerEndX, MAT_MIN + 58, MAT_MAX - 122);

      const arcDist = isCounter ? 132 : 114;
      const landX = clamp(throwerEndX + throwDir * arcDist, MAT_MIN - 26, MAT_MAX + 26);

      thrower.state = 'throwing';
      thrower.stateTimer = THROW_DUR;
      thrower.stateDur = THROW_DUR;
      thrower.vx = 0;

      victim.state = 'thrown';
      victim.stateTimer = THROW_DUR;
      victim.stateDur = THROW_DUR;
      victim.vx = 0;
      victim.yOff = 0;
      victim.rot = 0;

      const midLx = (thrower.x + victim.x) * 0.5;
      state.phase = 'throw';
      state.hitStop = isCounter ? 0.115 : 0.075;
      addShake(isCounter ? 11 : 7, isCounter ? 9 : 6, isCounter ? 0.012 : 0.006);
      state.speedLines = isCounter ? 0.28 : 0.18;
      state.speedLx = midLx;
      state.speedYOff = -66;
      state.throwInfo = {
        thrower, victim, type, isCounter,
        timer: THROW_DUR,
        dur: THROW_DUR,
        throwerStartX: thrower.x,
        throwerEndX,
        startX: victim.x,
        landX,
        apexH: isCounter ? 186 : 148,
        endRot: victim.dir * Math.PI * (isCounter ? 3.5 : 1.5),
        ghostAccum: 0,
      };

      if (isCounter) {
        playKaeshiCatch();
        spawnRing(midLx, -58, 92, 92, PAL.amberBright, 0.34, 5);
        spawnSparks(midLx, -62, 24, PAL.amberBright, 300, 120);
        spawnSparks(midLx, -62, 12, PAL.white, 220, 80);
        addCallout('化劲! 借力打力!', midLx, -148, PAL.amber, 1.05, 22);
      } else {
        playGripSnap();
        spawnRing(midLx, -62, 58, 58, PAL.washiLight, 0.22, 3.5);
        spawnSparks(midLx, -64, 14, PAL.amberPale, 220, 180);
        addCallout(customCallout || '抢把! 过肩摔!', midLx, -140, thrower.id === 1 ? PAL.amber : PAL.indigo, 0.9, 20);
      }
      swirlMotes(midLx, 110);
    }

    function completeIpponSlam() {
      const ti = state.throwInfo;
      const { thrower, victim, isCounter, landX } = ti;
      victim.x = landX;
      victim.yOff = 0;
      victim.rot = ti.endRot;
      victim.state = 'down';
      victim.slamBounce = 1;
      victim.hitFlash = 1;

      thrower.score += 1;
      state.roundWinner = thrower.id;
      if (state.exchangeTimer > state.longestExchange) {
        state.longestExchange = state.exchangeTimer;
      }

      // Massive visceral Ippon impact!
      state.phase = 'ippon';
      state.ipponTimer = thrower.score >= getTargetScore() ? 1.45 : 1.60;
      state.hitStop = 0.140;
      state.timeScale = 0.26;
      state.impactFlash = isCounter ? 0.62 : 0.48;
      state.speedLines = 0.34;
      state.speedLx = landX;
      state.speedYOff = -16;
      state.bannerAge = 0;
      addShake(isCounter ? 22 : 17, isCounter ? 24 : 19, isCounter ? 0.022 : 0.016);

      // Billowing tatami dust rings & horizontal shock clouds
      spawnRing(landX, 0, isCounter ? 220 : 175, isCounter ? 34 : 26, 'rgba(244, 236, 216, 0.92)', 0.48, 6);
      spawnRing(landX, 0, isCounter ? 150 : 120, isCounter ? 22 : 18, PAL.amberBright, 0.34, 4);
      for (let i = 0; i < 34; i++) {
        const side = i % 2 === 0 ? 1 : -1;
        spawnPuff(
          landX + (Math.random() - 0.5) * 44,
          -4 - Math.random() * 10,
          side * (65 + Math.random() * 240),
          -24 - Math.random() * 135,
          6 + Math.random() * 11,
          0.38 + Math.random() * 0.42,
          i % 3 === 0 ? 'rgba(218, 214, 174, 1)' : 'rgba(246, 240, 224, 1)'
        );
      }
      spawnSparks(landX, -14, isCounter ? 30 : 20, PAL.amberBright, 360, 520);
      spawnSparks(landX, -14, 12, PAL.white, 290, 400);
      swirlMotes(landX, 260);
      playTaikoIppon(isCounter);

      state.bannerStamp = isCounter ? '反摔一本!' : '一本!';
      state.bannerTitle = 'IPPON!';
      state.bannerColor = isCounter ? PAL.amber : PAL.vermilion;
      state.bannerSub = `${thrower.name} · ${isCounter ? '化劲反摔得分' : '过肩摔制胜'} (${state.p1.score} : ${state.p2.score})`;

      updateHud();
      ctx.reportScore(Math.max(state.p1.score, state.p2.score));
    }

    function scoreRingOut(loser) {
      const winner = loser.id === 1 ? state.p2 : state.p1;
      winner.score += 1;
      winner.ringOuts += 1;
      loser.state = 'out';
      loser.vx = loser.x <= MAT_CENTER ? -260 : 260;
      loser.outVy = -190;
      loser.outRotVel = loser.x <= MAT_CENTER ? -5.8 : 5.8;

      state.roundWinner = winner.id;
      if (state.exchangeTimer > state.longestExchange) {
        state.longestExchange = state.exchangeTimer;
      }
      state.phase = 'ippon';
      state.ipponTimer = winner.score >= getTargetScore() ? 1.45 : 1.60;
      state.hitStop = 0.095;
      state.timeScale = 0.48;
      state.impactFlash = 0.30;
      state.bannerAge = 0;
      addShake(14, 11, 0.012);

      spawnRing(loser.x, 0, 96, 20, PAL.crimsonBright, 0.36, 4);
      spawnSparks(loser.x, -42, 18, PAL.crimsonSoft, 260, 420);
      spawnFootPuff(loser.x, loser.x <= MAT_CENTER ? 1 : -1, 12);
      playRingOut();

      state.bannerStamp = '場外!';
      state.bannerTitle = 'OUT OF BOUNDS';
      state.bannerColor = PAL.crimson;
      state.bannerSub = `${winner.name} · 推掌逼出红线 (${state.p1.score} : ${state.p2.score})`;

      updateHud();
      ctx.reportScore(Math.max(state.p1.score, state.p2.score));
    }

    function handleClash(a, b, isShove) {
      const midLx = (a.x + b.x) * 0.5;
      state.clashes += 1;
      bumpRally();
      for (const f of [a, b]) {
        f.state = isShove ? 'shoveRec' : 'grabRec';
        f.stateDur = 0.19;
        f.stateTimer = 0.19;
        f.shoveHit = true;
        f.vx = -f.dir * (isShove ? 345 : 370);
      }
      state.hitStop = isShove ? 0.065 : 0.072;
      addShake(8, 5, 0.008);
      spawnRing(midLx, -64, 78, 78, isShove ? PAL.amberBright : PAL.white, 0.25, 4);
      spawnSparks(midLx, -64, 18, isShove ? PAL.amberBright : PAL.washiLight, 290, 260);
      spawnSparks(midLx, -64, 10, '#bae6fd', 240, 480); // flying sweat droplets
      spawnFootPuff(a.x, a.dir, 5);
      spawnFootPuff(b.x, b.dir, 5);
      swirlMotes(midLx, 140);
      playGripSnap();
      addCallout(isShove ? '掌劲相撞!' : '組み手! 抢把僵持!', midLx, -142, PAL.ink, 0.88, 19);
    }

    function handleShoveHit(attacker, defender) {
      attacker.shoveHit = true;
      bumpRally();
      const brokeCounter = defender.state === 'counterActive' || defender.state === 'counterRec';
      const hitLx = defender.x - attacker.dir * 18;
      defender.hitFlash = 0.85;
      defender.bufferAction = null;

      if (brokeCounter) {
        attacker.guardBreaks += 1;
        // Brief hit-confirm recovery so Grab Ippon follow-up is reliably guaranteed!
        attacker.state = 'shoveRec';
        attacker.stateDur = 0.19;
        attacker.stateTimer = 0.19;
        attacker.vx = attacker.dir * 115;

        defender.state = 'stagger';
        defender.stateDur = STAGGER_DUR;
        defender.stateTimer = STAGGER_DUR;
        defender.vx = attacker.dir * 310;

        state.hitStop = 0.095;
        addShake(11, 7, 0.011);
        spawnRing(hitLx, -60, 104, 72, PAL.crimsonBright, 0.30, 4.5);
        spawnSparks(hitLx, -60, 24, PAL.amberBright, 320, 320);
        spawnSparks(hitLx, -60, 12, PAL.crimsonBright, 260, 240);
        spawnFootPuff(defender.x, -attacker.dir, 9);
        playGuardBreak();
        addCallout('破架! 硬直!', defender.x, -142, PAL.crimsonBright, 0.95, 22);
      } else {
        // Strong knockback toward the red tatami ring-out edge!
        defender.state = 'shoved';
        defender.stateDur = 0.31;
        defender.stateTimer = 0.31;
        defender.vx = attacker.dir * 610;
        attacker.vx = -attacker.dir * 55;

        state.hitStop = 0.055;
        addShake(7.5, 4, 0.006);
        spawnRing(hitLx, -60, 74, 52, PAL.amberBright, 0.24, 3.5);
        spawnSparks(hitLx, -60, 14, PAL.amberPale, 250, 280);
        spawnFootPuff(defender.x, -attacker.dir, 10);
        playShoveBlast();
        addCallout('推掌逼退!', defender.x, -132, PAL.amber, 0.72, 17);
      }
      swirlMotes(hitLx, 130);
    }

    // ---- Fighter State Machine & Simulation ----
    function updateFighter(f, dt, leftCode, rightCode) {
      f.hitFlash = Math.max(0, f.hitFlash - dt * 3.0);
      f.slamBounce = Math.max(0, f.slamBounce - dt * 3.8);

      // Spring-damped cloth sway for black obi tails & hachimaki ribbons
      const targetSway = clamp(-f.vx * 0.0022, -1.15, 1.15);
      f.beltVel += (targetSway - f.beltSway) * 95 * dt;
      f.beltVel *= Math.pow(0.015, dt);
      f.beltSway += f.beltVel * dt;

      if (f.bufferTimer > 0) {
        f.bufferTimer -= dt;
        if (f.bufferTimer <= 0) f.bufferAction = null;
      }

      if (state.phase === 'intro') {
        const wantBow = state.round === 1 && state.introTimer > 0.38 ? 0.85 : 0;
        f.bow = lerp(f.bow, wantBow, clamp(dt * 12, 0, 1));
        f.crouch = lerp(f.crouch, wantBow > 0.2 ? 0.1 : 0.22, clamp(dt * 10, 0, 1));
        f.lean = lerp(f.lean, wantBow > 0.2 ? 0.45 : 0.1, clamp(dt * 10, 0, 1));
        return;
      }

      f.bow = lerp(f.bow, 0, clamp(dt * 14, 0, 1));
      if (f.state === 'throwing' || f.state === 'thrown' || f.state === 'down') return;

      if (f.state === 'out') {
        f.outVy += 920 * dt;
        f.x += f.vx * dt;
        f.yOff += f.outVy * dt;
        f.rot += f.outRotVel * dt;
        if (f.yOff > 28) {
          f.yOff = 28;
          f.outVy *= -0.28;
          f.vx *= 0.72;
          f.outRotVel *= 0.55;
        }
        return;
      }

      const k = clamp(dt * 20, 0, 1);
      if (f.state === 'idle') {
        if (state.phase === 'fight' && f.bufferAction) {
          executeAction(f, f.bufferAction);
          return;
        }
        let moveDir = 0;
        if (state.phase === 'fight') {
          const ml = heldKeys.has(leftCode);
          const mr = heldKeys.has(rightCode);
          if (ml && !mr) moveDir = -1;
          else if (mr && !ml) moveDir = 1;
        }
        if (moveDir !== 0) {
          const spd = moveDir === f.dir ? 268 : 244;
          f.vx = lerp(f.vx, moveDir * spd, clamp(dt * 19, 0, 1));
          const prev = Math.sin(f.stepPhase);
          f.stepPhase += dt * 13.5;
          if (prev < 0 && Math.sin(f.stepPhase) >= 0) {
            spawnFootPuff(f.x, moveDir, 2);
            ctx.audio.playNoise(0.03, 0.05, 600, 2200);
          }
        } else {
          f.vx *= Math.pow(0.0008, dt);
        }
        f.reach = lerp(f.reach, 0, clamp(dt * 15, 0, 1));
        f.crouch = lerp(f.crouch, 0.24, clamp(dt * 12, 0, 1));
        f.shoveAmt = lerp(f.shoveAmt, 0, clamp(dt * 15, 0, 1));
        f.lean = lerp(f.lean, 0.14 + (moveDir === f.dir ? 0.08 : -moveDir * f.dir * 0.04), clamp(dt * 12, 0, 1));
        f.counterAura = lerp(f.counterAura, 0, clamp(dt * 14, 0, 1));
      } else {
        f.stateTimer -= dt;
        if (f.state === 'grabStart') {
          f.vx *= Math.pow(0.03, dt);
          f.reach = lerp(f.reach, -0.32, k * 1.2);
          f.crouch = lerp(f.crouch, 0.56, k);
          f.lean = lerp(f.lean, 0.08, k);
          f.shoveAmt = lerp(f.shoveAmt, 0, k);
          f.counterAura = lerp(f.counterAura, 0, k);
          if (f.stateTimer <= 0) {
            f.state = 'grabActive';
            f.stateDur = GRAB_ACTIVE;
            f.stateTimer = GRAB_ACTIVE;
            f.actionStartedAt = state.time;
            f.vx = f.dir * 525;
            spawnFootPuff(f.x, f.dir, 6);
            playGiWhoosh(true);
          }
        } else if (f.state === 'grabActive') {
          f.vx *= Math.pow(0.06, dt);
          f.reach = lerp(f.reach, 1.0, clamp(dt * 36, 0, 1));
          f.crouch = lerp(f.crouch, 0.42, k);
          f.lean = lerp(f.lean, 0.36, k * 1.2);
          if (f.stateTimer <= 0) {
            f.state = 'grabRec';
            f.stateDur = GRAB_REC;
            f.stateTimer = GRAB_REC;
          }
        } else if (f.state === 'grabRec') {
          f.vx *= Math.pow(0.008, dt);
          f.reach = lerp(f.reach, 0.28, clamp(dt * 9, 0, 1));
          f.crouch = lerp(f.crouch, 0.18, clamp(dt * 8, 0, 1));
          f.lean = lerp(f.lean, 0.32, clamp(dt * 8, 0, 1));
          if (f.stateTimer <= 0) f.state = 'idle';
        } else if (f.state === 'counterActive') {
          f.vx *= Math.pow(0.015, dt);
          f.reach = lerp(f.reach, 0.18, k);
          f.crouch = lerp(f.crouch, 0.72, clamp(dt * 24, 0, 1));
          f.lean = lerp(f.lean, -0.06, k);
          f.shoveAmt = lerp(f.shoveAmt, 0, k);
          f.counterAura = lerp(f.counterAura, 1, clamp(dt * 28, 0, 1));
          if (f.stateTimer <= 0) {
            f.state = 'counterRec';
            f.stateDur = COUNTER_REC;
            f.stateTimer = COUNTER_REC;
          }
        } else if (f.state === 'counterRec') {
          f.vx *= Math.pow(0.02, dt);
          f.crouch = lerp(f.crouch, 0.12, clamp(dt * 8, 0, 1));
          f.counterAura = lerp(f.counterAura, 0, clamp(dt * 12, 0, 1));
          f.lean = lerp(f.lean, -0.02, clamp(dt * 8, 0, 1));
          if (f.stateTimer <= 0) f.state = 'idle';
        } else if (f.state === 'shoveStart') {
          f.vx *= Math.pow(0.025, dt);
          f.shoveAmt = lerp(f.shoveAmt, -0.45, k * 1.1);
          f.crouch = lerp(f.crouch, 0.48, k);
          f.lean = lerp(f.lean, -0.14, k);
          f.reach = lerp(f.reach, -0.1, k);
          f.counterAura = lerp(f.counterAura, 0, k);
          if (f.stateTimer <= 0) {
            f.state = 'shoveActive';
            f.stateDur = SHOVE_ACTIVE;
            f.stateTimer = SHOVE_ACTIVE;
            f.actionStartedAt = state.time;
            f.vx = f.dir * 270;
            spawnFootPuff(f.x, f.dir, 6);
            spawnRing(f.x + f.dir * 42, -62, 62, 46, PAL.amberBright, 0.18, 3);
            playShoveBlast();
          }
        } else if (f.state === 'shoveActive') {
          f.vx *= Math.pow(0.04, dt);
          f.shoveAmt = lerp(f.shoveAmt, 1.0, clamp(dt * 38, 0, 1));
          f.crouch = lerp(f.crouch, 0.34, k);
          f.lean = lerp(f.lean, 0.28, k * 1.2);
          if (f.stateTimer <= 0) {
            f.state = 'shoveRec';
            f.stateDur = SHOVE_REC;
            f.stateTimer = SHOVE_REC;
          }
        } else if (f.state === 'shoveRec') {
          f.vx *= Math.pow(0.01, dt);
          f.shoveAmt = lerp(f.shoveAmt, 0.2, clamp(dt * 9, 0, 1));
          f.crouch = lerp(f.crouch, 0.2, clamp(dt * 8, 0, 1));
          f.lean = lerp(f.lean, 0.16, clamp(dt * 8, 0, 1));
          if (f.stateTimer <= 0) f.state = 'idle';
        } else if (f.state === 'stagger' || f.state === 'shoved') {
          f.vx *= Math.pow(f.state === 'stagger' ? 0.03 : 0.035, dt);
          f.reach = lerp(f.reach, -0.35, clamp(dt * 12, 0, 1));
          f.shoveAmt = lerp(f.shoveAmt, 0, k);
          f.crouch = lerp(f.crouch, f.state === 'stagger' ? 0.06 : 0.18, clamp(dt * 10, 0, 1));
          f.lean = lerp(f.lean, f.state === 'stagger' ? -0.32 + Math.sin(state.time * 22) * 0.08 : -0.26, clamp(dt * 14, 0, 1));
          f.counterAura = lerp(f.counterAura, 0, k);
          if (Math.abs(f.vx) > 120 && Math.random() < dt * 28) spawnFootPuff(f.x, -f.dir, 1);
          if (f.stateTimer <= 0) f.state = 'idle';
        }
      }

      f.x += f.vx * dt;

      // Walking stays inside the red border; knockback can blast rivals off for a Ring-Out!
      if (f.state === 'shoved' || f.state === 'stagger') {
        if (f.x <= RINGOUT_MIN || f.x >= RINGOUT_MAX) {
          scoreRingOut(f);
        }
      } else {
        f.x = clamp(f.x, WALK_MIN, WALK_MAX);
      }
    }

    function resolveCombat() {
      const p1 = state.p1;
      const p2 = state.p2;
      const d = p2.x - p1.x;

      const p1Grab = p1.state === 'grabActive';
      const p2Grab = p2.state === 'grabActive';
      const p1Shove = p1.state === 'shoveActive' && !p1.shoveHit;
      const p2Shove = p2.state === 'shoveActive' && !p2.shoveHit;

      // 1. Simultaneous Grab Clash (組み手)
      if (p1Grab && p2Grab && d <= GRAB_REACH + 20) {
        const diff = p1.actionStartedAt - p2.actionStartedAt;
        if (Math.abs(diff) <= CLASH_WINDOW) {
          handleClash(p1, p2, false);
          return;
        }
        if (diff < 0 && d <= GRAB_REACH) { beginThrow(p1, p2, 'seoi'); return; }
        if (diff > 0 && d <= GRAB_REACH) { beginThrow(p2, p1, 'seoi'); return; }
      }

      // 2. Grab vs Counter-Throw (Kaeshi wins!) or Grab vs anything else (Seoi-Nage wins!)
      if (p1Grab) {
        if (p2.state === 'counterActive' && d <= COUNTER_RANGE) {
          beginThrow(p2, p1, 'counter');
          return;
        }
        if (d <= GRAB_REACH) {
          const note = p2.state === 'shoveStart' || p2.state === 'shoveActive' ? '破招抢把!'
            : p2.state === 'stagger' ? '顺势过肩摔!' : null;
          beginThrow(p1, p2, 'seoi', note);
          return;
        }
      }
      if (p2Grab) {
        if (p1.state === 'counterActive' && d <= COUNTER_RANGE) {
          beginThrow(p1, p2, 'counter');
          return;
        }
        if (d <= GRAB_REACH) {
          const note = p1.state === 'shoveStart' || p1.state === 'shoveActive' ? '破招抢把!'
            : p1.state === 'stagger' ? '顺势过肩摔!' : null;
          beginThrow(p2, p1, 'seoi', note);
          return;
        }
      }

      // 3. Simultaneous Palm Shove Clash
      if (p1Shove && p2Shove && d <= SHOVE_REACH + 16) {
        handleClash(p1, p2, true);
        return;
      }

      // 4. Palm Shove hits (beats Counter-Throw stance & pushes rivals back!)
      if (p1Shove && d <= SHOVE_REACH) {
        handleShoveHit(p1, p2);
        return;
      }
      if (p2Shove && d <= SHOVE_REACH) {
        handleShoveHit(p2, p1);
      }
    }

    function updateEffects(dt) {
      for (const m of motes) {
        m.vx = lerp(m.vx, 7 + Math.sin(state.time * 0.7 + m.phase) * 4, clamp(dt * 1.8, 0, 1));
        m.vy = lerp(m.vy, -5, clamp(dt * 1.8, 0, 1));
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        if (m.y < -8) { m.y = H * 0.82; m.x = Math.random() * W; }
        if (m.x > W + 8) m.x = -8;
        if (m.x < -8) m.x = W + 8;
      }
      for (let i = puffs.length - 1; i >= 0; i--) {
        const p = puffs[i];
        p.lx += p.vx * dt;
        p.yOff += p.vy * dt;
        p.vx *= Math.pow(0.08, dt);
        p.vy *= Math.pow(0.18, dt);
        p.r += 16 * dt;
        p.life -= dt;
        if (p.life <= 0) puffs.splice(i, 1);
      }
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.lx += s.vx * dt;
        s.yOff += s.vy * dt;
        s.vy += s.grav * dt;
        s.life -= dt;
        if (s.life <= 0) sparks.splice(i, 1);
      }
      for (let i = rings.length - 1; i >= 0; i--) {
        const r = rings[i];
        r.life -= dt;
        if (r.life <= 0) { rings.splice(i, 1); continue; }
        const t = 1 - r.life / r.maxLife;
        const e = 1 - Math.pow(1 - t, 3);
        r.rx = lerp(12, r.maxRx, e);
        r.ry = lerp(4, r.maxRy, e);
      }
      for (let i = ghosts.length - 1; i >= 0; i--) {
        ghosts[i].life -= dt;
        if (ghosts[i].life <= 0) ghosts.splice(i, 1);
      }
      for (let i = callouts.length - 1; i >= 0; i--) {
        callouts[i].age += dt;
        callouts[i].yOff -= 20 * dt;
        callouts[i].life -= dt;
        if (callouts[i].life <= 0) callouts.splice(i, 1);
      }
    }

    function update(rawDt) {
      const dt = Math.min(0.05, rawDt);
      state.time += dt;
      state.shakeX = Math.max(0, state.shakeX - dt * 52);
      state.shakeY = Math.max(0, state.shakeY - dt * 56);
      state.shakeRot = Math.max(0, state.shakeRot - dt * 0.065);
      state.impactFlash = Math.max(0, state.impactFlash - dt * 2.2);
      state.speedLines = Math.max(0, state.speedLines - dt);

      updateEffects(dt * (state.hitStop > 0 ? 0.12 : state.timeScale));

      if (state.phase === 'matchover') {
        state.matchOverGuard = Math.max(0, state.matchOverGuard - dt);
        state.camZoom = lerp(state.camZoom, 1, clamp(dt * 5, 0, 1));
        return;
      }

      if (state.hitStop > 0) {
        state.hitStop -= dt;
        return;
      }

      // Smoothly update dynamic camera focus & zoom
      let wantZoom = 1;
      let wantFx = MAT_CENTER;
      let wantFy = -56;
      if (state.phase === 'throw' && state.throwInfo) {
        wantZoom = state.throwInfo.isCounter ? 1.11 : 1.07;
        wantFx = lerp(MAT_CENTER, (state.throwInfo.thrower.x + state.throwInfo.victim.x) * 0.5, 0.45);
        wantFy = -92;
      } else if (state.phase === 'ippon') {
        wantZoom = state.bannerAge < 0.35 ? 1.12 : 1.04;
        const w = state.roundWinner === 1 ? state.p1 : state.p2;
        const l = state.roundWinner === 1 ? state.p2 : state.p1;
        wantFx = lerp(MAT_CENTER, (w.x + l.x) * 0.5, 0.42);
        wantFy = -48;
      }
      state.camZoom = lerp(state.camZoom, wantZoom, clamp(dt * 8, 0, 1));
      state.camFocusX = lerp(state.camFocusX, wantFx, clamp(dt * 7, 0, 1));
      state.camFocusY = lerp(state.camFocusY, wantFy, clamp(dt * 7, 0, 1));

      if (state.phase === 'intro') {
        state.introTimer -= dt;
        updateFighter(state.p1, dt, 'KeyA', 'KeyD');
        updateFighter(state.p2, dt, 'ArrowLeft', 'ArrowRight');
        if (state.introTimer <= 0) {
          state.phase = 'fight';
          addCallout('始め! 开始!', MAT_CENTER, -168, PAL.vermilion, 0.72, 24);
          playHyoshigi(true);
        }
        return;
      }

      if (state.phase === 'fight') {
        state.exchangeTimer += dt;
        updateFighter(state.p1, dt, 'KeyA', 'KeyD');
        if (state.phase !== 'fight') return;
        updateFighter(state.p2, dt, 'ArrowLeft', 'ArrowRight');
        if (state.phase !== 'fight') return;

        if (state.p2.x - state.p1.x < MIN_SEP) {
          const mid = (state.p1.x + state.p2.x) * 0.5;
          const p1Knock = state.p1.state === 'shoved' || state.p1.state === 'stagger';
          const p2Knock = state.p2.state === 'shoved' || state.p2.state === 'stagger';
          state.p1.x = clamp(mid - MIN_SEP * 0.5, p1Knock ? RINGOUT_MIN + 2 : WALK_MIN, WALK_MAX - MIN_SEP);
          state.p2.x = clamp(state.p1.x + MIN_SEP, WALK_MIN + MIN_SEP, p2Knock ? RINGOUT_MAX - 2 : WALK_MAX);
        }
        resolveCombat();
      } else if (state.phase === 'throw') {
        const ti = state.throwInfo;
        ti.timer -= dt;
        const t = clamp(1 - ti.timer / ti.dur, 0, 1);
        // Weighty heave -> high apex -> violent whip slam!
        const horiz = t < 0.25
          ? 0.16 * (t / 0.25) * (t / 0.25)
          : 0.16 + 0.84 * Math.pow((t - 0.25) / 0.75, 1.28);
        ti.victim.x = lerp(ti.startX, ti.landX, horiz);
        ti.victim.yOff = -Math.sin(Math.pow(t, 0.82) * Math.PI) * ti.apexH;
        ti.victim.rot = ti.endRot * Math.pow(t, 1.08);
        ti.thrower.x = lerp(ti.throwerStartX, ti.throwerEndX, Math.min(1, t * 1.45));
        ti.thrower.crouch = t < 0.45 ? lerp(0.5, 0.92, t / 0.45) : lerp(0.92, 0.62, (t - 0.45) / 0.55);
        ti.thrower.lean = t < 0.4 ? lerp(0.2, 0.62, t / 0.4) : lerp(0.62, -0.45, (t - 0.4) / 0.6);
        ti.thrower.beltSway = -ti.victim.dir * Math.sin(t * Math.PI) * 1.1;

        ti.ghostAccum += dt;
        if (ti.ghostAccum >= 0.042 && t < 0.92) {
          ti.ghostAccum = 0;
          ghosts.push({
            x: ti.victim.x, yOff: ti.victim.yOff, rot: ti.victim.rot,
            color: ti.isCounter ? PAL.amberBright : ti.victim.giMain,
            life: 0.22, maxLife: 0.22,
          });
        }
        if (ti.timer <= 0) {
          completeIpponSlam();
        }
      } else if (state.phase === 'ippon') {
        state.bannerAge += dt;
        state.timeScale = lerp(state.timeScale, 1, clamp(dt * 3.4, 0, 1));
        const sdt = dt * state.timeScale;
        updateFighter(state.p1, sdt, '__', '__');
        updateFighter(state.p2, sdt, '__', '__');
        state.ipponTimer -= dt;
        if (state.ipponTimer <= 0) {
          const target = getTargetScore();
          if (state.p1.score >= target || state.p2.score >= target) {
            state.phase = 'matchover';
            state.matchOverGuard = 0.40;
            state.winner = state.p1.score >= target ? 1 : 2;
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
    function roundRect(x, y, w, h, r) {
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

    function drawShojiPanel(x, y, w, h, slotIdx) {
      c.save();
      const glow = c.createLinearGradient(x, y, x + w * 0.4, y + h);
      glow.addColorStop(0, '#fffdf4');
      glow.addColorStop(0.55, '#f9f1db');
      glow.addColorStop(1, '#ede0be');
      c.fillStyle = glow;
      c.fillRect(x, y, w, h);

      // Soft swaying bamboo silhouettes behind translucent washi
      c.beginPath();
      c.rect(x, y, w, h);
      c.clip();
      for (const b of bambooStalks) {
        if (b.slot !== slotIdx) continue;
        const sway = Math.sin(state.time * 0.85 + b.phase) * 0.018;
        const bx = x + b.u * w;
        const topX = bx + (b.lean + sway) * h;
        c.strokeStyle = PAL.bamboo;
        c.lineWidth = b.w;
        c.beginPath();
        c.moveTo(bx, y + h + 6);
        c.lineTo(topX, y - 6);
        c.stroke();
        c.fillStyle = PAL.bamboo;
        for (const lf of b.leaves) {
          const lx = lerp(bx, topX, lf.v);
          const ly = lerp(y + h, y, lf.v);
          c.save();
          c.translate(lx, ly);
          c.rotate(lf.side * lf.ang + sway * 1.4);
          c.beginPath();
          c.ellipse(lf.side * lf.len * 0.5, 0, lf.len * 0.5, 3.2, 0, 0, Math.PI * 2);
          c.fill();
          c.restore();
        }
      }

      // Fine cedar kumiko lattice grid
      c.strokeStyle = 'rgba(100, 61, 31, 0.52)';
      c.lineWidth = 1.6;
      const cols = 4;
      const rows = 7;
      for (let i = 1; i < cols; i++) {
        const gx = x + (w * i) / cols;
        c.beginPath(); c.moveTo(gx, y); c.lineTo(gx, y + h); c.stroke();
      }
      for (let j = 1; j < rows; j++) {
        const gy = y + (h * j) / rows;
        c.beginPath(); c.moveTo(x, gy); c.lineTo(x + w, gy); c.stroke();
      }
      c.restore();

      c.strokeStyle = PAL.woodMid;
      c.lineWidth = 4;
      c.strokeRect(x, y, w, h);
    }

    function drawDojoStage() {
      const fy = viewMap.floorY;

      // Upper warm plaster wall
      const wallGrad = c.createLinearGradient(0, 0, 0, fy);
      wallGrad.addColorStop(0, '#e3d5b8');
      wallGrad.addColorStop(0.6, '#efe6cf');
      wallGrad.addColorStop(1, '#dfd0b0');
      c.fillStyle = wallGrad;
      c.fillRect(-120, -100, W + 240, fy + 100);

      // Overhead cedar beam (kamoi) & slatted wooden transom (ranma)
      const ranmaY = Math.max(66, H * 0.13);
      c.fillStyle = PAL.woodDark;
      c.fillRect(-120, -100, W + 240, ranmaY + 100);
      c.fillStyle = '#523219';
      c.fillRect(-120, ranmaY - 22, W + 240, 18);
      c.strokeStyle = 'rgba(244, 236, 216, 0.18)';
      c.lineWidth = 1.5;
      for (let rx = -40; rx < W + 40; rx += 16) {
        c.beginPath(); c.moveTo(rx, ranmaY - 22); c.lineTo(rx, ranmaY - 4); c.stroke();
      }

      // Shoji sliding doors (2 left, 2 right)
      const alcoveW = clamp(W * 0.20, 148, 224);
      const alcoveX = (W - alcoveW) * 0.5;
      const wainscotH = clamp(H * 0.19, 98, 142);
      const shojiTop = ranmaY + 6;
      const shojiBot = fy - wainscotH;
      const shojiH = Math.max(70, shojiBot - shojiTop);

      const leftInner = alcoveX - 10;
      const panelW = Math.max(58, (leftInner - 18 - 6) * 0.5);
      drawShojiPanel(18, shojiTop, panelW, shojiH, 0);
      drawShojiPanel(18 + panelW + 6, shojiTop, panelW, shojiH, 1);

      const rightStart = alcoveX + alcoveW + 10;
      const rPanelW = Math.max(58, (W - 18 - rightStart - 6) * 0.5);
      drawShojiPanel(rightStart, shojiTop, rPanelW, shojiH, 2);
      drawShojiPanel(rightStart + rPanelW + 6, shojiTop, rPanelW, shojiH, 3);

      // Central Tokonoma alcove with 「一本」 hanging calligraphy scroll (kakejiku)
      c.fillStyle = '#d9c8a6';
      c.fillRect(alcoveX, ranmaY, alcoveW, fy - ranmaY);
      c.fillStyle = 'rgba(60, 35, 16, 0.16)';
      c.fillRect(alcoveX, ranmaY, alcoveW, 18);

      // Vertical hinoki timber pillars framing the alcove & outer walls
      const drawPillar = (px, pw) => {
        const pg = c.createLinearGradient(px, 0, px + pw, 0);
        pg.addColorStop(0, PAL.woodDark);
        pg.addColorStop(0.45, PAL.woodLight);
        pg.addColorStop(1, PAL.woodDark);
        c.fillStyle = pg;
        c.fillRect(px, ranmaY - 4, pw, fy - ranmaY + 8);
      };
      c.fillStyle = PAL.woodDark;
      c.fillRect(-120, ranmaY - 4, 120, fy - ranmaY + 8);
      c.fillRect(W, ranmaY - 4, 120, fy - ranmaY + 8);
      drawPillar(0, 18);
      drawPillar(alcoveX - 10, 14);
      drawPillar(alcoveX + alcoveW - 4, 14);
      drawPillar(W - 18, 18);

      // Horizontal cedar wainscot (koshi-ita) behind fighters for crisp white-gi contrast!
      const wg = c.createLinearGradient(0, shojiBot, 0, fy);
      wg.addColorStop(0, '#784e2e');
      wg.addColorStop(0.5, '#664023');
      wg.addColorStop(1, '#4d2f18');
      c.fillStyle = wg;
      c.fillRect(18, shojiBot, alcoveX - 28, wainscotH);
      c.fillRect(alcoveX + alcoveW + 10, shojiBot, W - (alcoveX + alcoveW + 28), wainscotH);
      c.strokeStyle = 'rgba(35, 18, 6, 0.34)';
      c.lineWidth = 1.2;
      for (let py = shojiBot + 18; py < fy; py += 20) {
        c.beginPath();
        c.moveTo(18, py); c.lineTo(alcoveX - 10, py);
        c.moveTo(alcoveX + alcoveW + 10, py); c.lineTo(W - 18, py);
        c.stroke();
      }
      // Subtle dark dado shelf inside tokonoma too (keeps P1 white gi readable at center!)
      c.fillStyle = '#5c391f';
      c.fillRect(alcoveX + 4, fy - wainscotH * 0.56, alcoveW - 8, wainscotH * 0.56);
      c.fillStyle = PAL.woodDark;
      c.fillRect(alcoveX + 4, fy - wainscotH * 0.56 - 4, alcoveW - 8, 5);

      // Hanging Scroll (Kakejiku): 「一本」
      const sw = clamp(alcoveW * 0.44, 62, 92);
      const sh = clamp((fy - ranmaY) * 0.62, 118, 198);
      const sx = W * 0.5 - sw * 0.5;
      const sy = ranmaY + clamp(H * 0.035, 16, 30);
      c.save();
      c.shadowColor = 'rgba(28, 25, 23, 0.25)';
      c.shadowBlur = 10;
      c.fillStyle = '#3d4f43'; // muted silk brocade border
      c.fillRect(sx - 6, sy - 8, sw + 12, sh + 16);
      c.shadowColor = 'transparent';
      c.fillStyle = '#f8f2e2';
      c.fillRect(sx, sy, sw, sh);
      c.strokeStyle = 'rgba(180, 83, 9, 0.45)';
      c.lineWidth = 1.2;
      c.strokeRect(sx + 3, sy + 3, sw - 6, sh - 6);
      // Wooden roller rods
      c.fillStyle = PAL.woodDark;
      c.fillRect(sx - 10, sy - 11, sw + 20, 4);
      c.fillRect(sx - 12, sy + sh + 7, sw + 24, 6);
      c.fillStyle = PAL.amberBright;
      c.fillRect(sx - 12, sy + sh + 7, 4, 6);
      c.fillRect(sx + sw + 8, sy + sh + 7, 4, 6);

      // Bold vertical brush calligraphy: 一 本
      c.fillStyle = PAL.ink;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      const fontSz = Math.round(clamp(sw * 0.56, 30, 48));
      c.font = `900 ${fontSz}px "Songti SC", "STKaiti", "Hiragino Mincho ProN", Georgia, serif`;
      c.fillText('一', W * 0.5, sy + sh * 0.34);
      c.fillText('本', W * 0.5, sy + sh * 0.70);
      // Tiny vermilion hanko seal
      c.fillStyle = PAL.vermilion;
      c.fillRect(sx + sw - 18, sy + sh - 22, 10, 14);
      c.restore();

      // Flanking subtle dojo spirit plaques (礼 / 道)
      if (alcoveW >= 165) {
        for (const [px, ch] of [[alcoveX + 20, '礼'], [alcoveX + alcoveW - 20, '道']]) {
          c.fillStyle = 'rgba(60, 35, 16, 0.82)';
          roundRect(px - 10, sy + 18, 20, 46, 3);
          c.fill();
          c.fillStyle = PAL.washi;
          c.font = '700 13px "Songti SC", "PingFang SC", serif';
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.fillText(ch, px, sy + 41);
        }
      }

      // Soft diagonal golden sunbeams from shoji doors
      const beamPulse = 0.92 + Math.sin(state.time * 0.9) * 0.08;
      const beamXs = [18 + panelW * 0.5, 18 + panelW * 1.5, rightStart + rPanelW * 0.5, rightStart + rPanelW * 1.5];
      for (const bx of beamXs) {
        const bg = c.createLinearGradient(bx, shojiTop, bx + 150, fy + 65);
        bg.addColorStop(0, `rgba(255, 246, 210, ${0.24 * beamPulse})`);
        bg.addColorStop(0.6, `rgba(253, 232, 174, ${0.11 * beamPulse})`);
        bg.addColorStop(1, 'rgba(253, 232, 174, 0)');
        c.fillStyle = bg;
        c.beginPath();
        c.moveTo(bx - panelW * 0.42, shojiTop);
        c.lineTo(bx + panelW * 0.42, shojiTop);
        c.lineTo(bx + panelW * 0.42 + 165, fy + 75);
        c.lineTo(bx - panelW * 0.42 + 125, fy + 75);
        c.closePath();
        c.fill();
      }

      // Outer polished hinoki wooden dojo floor
      const woodFloor = c.createLinearGradient(0, fy, 0, H);
      woodFloor.addColorStop(0, '#784d2a');
      woodFloor.addColorStop(0.35, '#59371c');
      woodFloor.addColorStop(1, '#341e0d');
      c.fillStyle = woodFloor;
      c.fillRect(-120, fy, W + 240, H - fy + 100);

      // Perspective hinoki plank lines
      c.strokeStyle = 'rgba(28, 14, 4, 0.28)';
      c.lineWidth = 1;
      for (let i = -9; i <= 9; i++) {
        c.beginPath();
        c.moveTo(W * 0.5 + i * 72, fy);
        c.lineTo(W * 0.5 + i * 145, H + 40);
        c.stroke();
      }

      // Raised woven Tatami Mat platform (3D beveled perspective)
      const mLeft = toX(MAT_MIN);
      const mRight = toX(MAT_MAX);
      const mTop = fy - 14;
      const mBot = fy + 38;
      const skew = 16 * viewMap.scale;

      // Ground drop shadow under raised tatami
      c.fillStyle = 'rgba(20, 10, 4, 0.45)';
      c.fillRect(mLeft - skew - 6, mBot + 10, (mRight - mLeft) + skew * 2 + 12, 12);

      // Tatami top surface clipped to trapezoid
      c.save();
      c.beginPath();
      c.moveTo(mLeft, mTop);
      c.lineTo(mRight, mTop);
      c.lineTo(mRight + skew, mBot);
      c.lineTo(mLeft - skew, mBot);
      c.closePath();
      const tatGrad = c.createLinearGradient(0, mTop, 0, mBot);
      tatGrad.addColorStop(0, '#d8daa8');
      tatGrad.addColorStop(0.55, PAL.tatamiA);
      tatGrad.addColorStop(1, PAL.tatamiStraw);
      c.fillStyle = tatGrad;
      c.fill();
      c.clip();

      // Alternating rectangular woven tatami tiles & dark cloth heri borders
      const tiles = 8;
      const tileSpan = (MAT_MAX - MAT_MIN) / tiles;
      for (let i = 0; i < tiles; i++) {
        const lx0 = MAT_MIN + i * tileSpan;
        const lx1 = lx0 + tileSpan;
        const tx0 = toX(lx0);
        const tx1 = toX(lx1);
        const bx0 = tx0 - skew + (2 * skew * i) / tiles;
        const bx1 = tx1 - skew + (2 * skew * (i + 1)) / tiles;
        if (i % 2 === 1) {
          c.fillStyle = 'rgba(130, 138, 86, 0.16)';
          c.beginPath();
          c.moveTo(tx0, mTop); c.lineTo(tx1, mTop); c.lineTo(bx1, mBot); c.lineTo(bx0, mBot);
          c.closePath(); c.fill();
        }
        if (i > 0) {
          c.strokeStyle = 'rgba(41, 46, 43, 0.45)';
          c.lineWidth = 2.6;
          c.beginPath(); c.moveTo(tx0, mTop); c.lineTo(bx0, mBot); c.stroke();
        }
      }
      // Subtle horizontal woven igusa rush lines
      c.strokeStyle = 'rgba(105, 110, 68, 0.16)';
      c.lineWidth = 1;
      for (let ty = mTop + 4; ty < mBot; ty += 5) {
        c.beginPath(); c.moveTo(mLeft - skew, ty); c.lineTo(mRight + skew, ty); c.stroke();
      }
      // Middle horizontal seam
      c.strokeStyle = 'rgba(41, 46, 43, 0.35)';
      c.lineWidth = 2;
      c.beginPath(); c.moveTo(mLeft - skew, (mTop + mBot) * 0.5); c.lineTo(mRight + skew, (mTop + mBot) * 0.5); c.stroke();

      // Dark crimson competition boundary border (場外赤線)
      const p1Danger = state.phase === 'fight' && state.p1.x < MAT_MIN + DANGER_WIDTH + 10;
      const p2Danger = state.phase === 'fight' && state.p2.x > MAT_MAX - DANGER_WIDTH - 10;
      const pulse = 0.72 + Math.sin(state.time * 14) * 0.28;

      const drawDangerZone = (lx0, lx1, isLeft, active) => {
        const x0 = isLeft ? mLeft - skew : toX(lx0);
        const x1 = isLeft ? toX(lx1) : mRight + skew;
        c.fillStyle = active ? `rgba(185, 28, 28, ${0.80 * pulse})` : 'rgba(140, 32, 32, 0.62)';
        c.fillRect(x0, mTop, x1 - x0, mBot - mTop);
      };
      drawDangerZone(MAT_MIN, MAT_MIN + DANGER_WIDTH, true, p1Danger);
      drawDangerZone(MAT_MAX - DANGER_WIDTH, MAT_MAX, false, p2Danger);
      // Thin crimson front & back border strips
      c.fillStyle = 'rgba(136, 28, 28, 0.55)';
      c.fillRect(mLeft - skew, mBot - 7, (mRight - mLeft) + skew * 2, 7);
      c.fillRect(mLeft, mTop, mRight - mLeft, 5);

      // Sunlit golden specular patches across the tatami
      for (const bx of beamXs) {
        c.fillStyle = `rgba(255, 248, 218, ${0.18 * beamPulse})`;
        c.beginPath();
        c.moveTo(bx + 85, mTop);
        c.lineTo(bx + 185, mTop);
        c.lineTo(bx + 215, mBot);
        c.lineTo(bx + 115, mBot);
        c.closePath();
        c.fill();
      }

      // Starting stance tapes (P1 amber-crimson, P2 indigo, subtle center line)
      const drawTape = (lx, w, col) => {
        const tx = toX(lx);
        c.fillStyle = col;
        c.fillRect(tx - w * 0.5, mTop + 14, w, 24);
      };
      drawTape(MAT_CENTER, 2.5, 'rgba(180, 83, 9, 0.45)');
      drawTape(P1_START, 5, 'rgba(180, 83, 9, 0.78)');
      drawTape(P2_START, 5, 'rgba(30, 58, 138, 0.82)');
      c.restore();

      // Tatami front 3D bevel edge
      const bevelGrad = c.createLinearGradient(0, mBot, 0, mBot + 12);
      bevelGrad.addColorStop(0, '#5f1818');
      bevelGrad.addColorStop(1, '#300b0b');
      c.fillStyle = bevelGrad;
      c.fillRect(mLeft - skew, mBot, (mRight - mLeft) + skew * 2, 12);
      c.strokeStyle = PAL.tatamiHeri;
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(mLeft, mTop); c.lineTo(mRight, mTop);
      c.lineTo(mRight + skew, mBot); c.lineTo(mLeft - skew, mBot);
      c.closePath(); c.stroke();

      // Subtle grip-range tension bracket (间合) when inside electric range!
      if (state.phase === 'fight') {
        const d = state.p2.x - state.p1.x;
        if (d <= SHOVE_REACH + 42) {
          const inGrab = d <= GRAB_REACH;
          const x1 = toX(state.p1.x);
          const x2 = toX(state.p2.x);
          const by = fy + 16;
          c.save();
          c.strokeStyle = inGrab ? 'rgba(185, 28, 28, 0.78)' : 'rgba(180, 83, 9, 0.42)';
          c.lineWidth = inGrab ? 3 : 2;
          c.beginPath();
          c.moveTo(x1, by - 5); c.lineTo(x1, by); c.lineTo(x2, by); c.lineTo(x2, by - 5);
          c.stroke();
          if (inGrab) {
            c.fillStyle = 'rgba(153, 27, 27, 0.85)';
            c.font = '900 11px "PingFang SC", serif';
            c.textAlign = 'center';
            c.fillText('间合!', (x1 + x2) * 0.5, by + 13);
          }
          c.restore();
        }
        // Danger zone label on red edge
        c.font = '900 11px "PingFang SC", serif';
        c.textAlign = 'center';
        if (p1Danger) {
          c.fillStyle = '#fecaca';
          c.fillText('⚠ 場外危', toX(MAT_MIN + DANGER_WIDTH * 0.5), mBot - 15);
        }
        if (p2Danger) {
          c.fillStyle = '#fecaca';
          c.fillText('⚠ 場外危', toX(MAT_MAX - DANGER_WIDTH * 0.5), mBot - 15);
        }
      }

      // Drifting sunlit golden dust motes
      for (const m of motes) {
        c.fillStyle = `rgba(255, 247, 214, ${m.alpha})`;
        c.beginPath();
        c.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        c.fill();
      }
    }

    function drawJudoka(f) {
      const s = viewMap.fScale;
      const sx = toX(ctx.smoothNet ? ctx.smoothNet(f.id === 1 ? 'p1x' : 'p2x', f.x, 6.2, 195) : f.x);
      const fy = viewMap.floorY + 12;
      const d = f.dir;

      const isAirborne = f.state === 'thrown' || f.state === 'out';
      const isDown = f.state === 'down';
      const bounceY = isDown ? -Math.abs(Math.sin(f.slamBounce * Math.PI)) * 16 * f.slamBounce : 0;

      // Grounded shadow shrinks with airborne height
      const alt = Math.max(0, -(f.yOff + bounceY));
      const shScale = clamp(1 - alt / 260, 0.35, 1);
      c.save();
      c.fillStyle = `rgba(28, 22, 16, ${0.32 * shScale})`;
      c.beginPath();
      c.ellipse(sx + d * f.reach * 10 * s, fy + 3 * s, (isDown ? 48 : 34 + f.crouch * 12) * s * shScale, 7.5 * s * shScale, 0, 0, Math.PI * 2);
      c.fill();
      c.restore();

      c.save();
      if (isAirborne || isDown) {
        const pivotY = isDown ? fy + (bounceY - 11) * s : fy + (f.yOff - 46) * s;
        c.translate(sx, pivotY);
        c.rotate(f.rot);
        c.translate(0, 46 * s);
      } else {
        c.translate(sx, fy);
      }

      // Counter-Throw golden circular Enso redirection aura!
      if (f.counterAura > 0.04) {
        const a = f.counterAura;
        const rot = state.time * 5.2 * d;
        c.save();
        c.translate(0, -48 * s);
        c.rotate(rot);
        c.strokeStyle = `rgba(245, 158, 11, ${0.85 * a})`;
        c.lineWidth = 4.5 * s;
        c.lineCap = 'round';
        c.beginPath();
        c.arc(0, 0, 44 * s, 0.25, Math.PI * 1.68);
        c.stroke();
        c.strokeStyle = `rgba(254, 243, 199, ${0.72 * a})`;
        c.lineWidth = 2 * s;
        c.beginPath();
        c.arc(0, 0, 34 * s, Math.PI * 0.4, Math.PI * 1.9);
        c.stroke();
        c.restore();
      }

      const stride = f.state === 'idle' ? Math.sin(f.stepPhase) : 0;
      const crouch = isDown || isAirborne ? 0.25 : f.crouch;
      const tilt = isDown || isAirborne ? 0 : d * (f.lean + f.bow * 0.42);

      const hipX = d * (f.reach * 14 + f.shoveAmt * 9 - f.bow * 6) * s;
      const hipY = (-42 + crouch * 17) * s;
      const torsoLen = 36 * s;
      const shX = hipX + Math.sin(tilt) * torsoLen;
      const shY = hipY - Math.cos(tilt) * torsoLen;

      // Grounded wide bare-foot Judo legs (suri-ashi)
      const stanceW = (isDown ? 8 : 21 + crouch * 12 + Math.max(0, f.reach) * 14 + Math.max(0, f.shoveAmt) * 10) * s;
      const backFootX = (-stanceW * 0.9 - stride * 7 * s) * d;
      const frontFootX = (stanceW + stride * 7 * s) * d;
      const backFootY = (isAirborne ? -10 : -2) * s;
      const frontFootY = (isDown ? -12 : isAirborne ? -16 : -2) * s;
      const backKneeX = lerp(hipX, backFootX, 0.5) - d * (4 + crouch * 6) * s;
      const backKneeY = lerp(hipY, backFootY, 0.52) - (2 + crouch * 5) * s;
      const frontKneeX = lerp(hipX, frontFootX, 0.52) + d * (8 + crouch * 8) * s;
      const frontKneeY = lerp(hipY, frontFootY, 0.5) - (2 + crouch * 5) * s;

      const drawLeg = (kx, ky, fx, fyLocal, isBack) => {
        // Wide judogi pants
        c.lineCap = 'round';
        c.lineJoin = 'round';
        c.strokeStyle = PAL.ink;
        c.lineWidth = 15.5 * s;
        c.beginPath(); c.moveTo(hipX, hipY); c.lineTo(kx, ky); c.lineTo(lerp(kx, fx, 0.82), lerp(ky, fyLocal, 0.82)); c.stroke();
        c.strokeStyle = isBack ? f.giDark : f.giMain;
        c.lineWidth = 12 * s;
        c.beginPath(); c.moveTo(hipX, hipY); c.lineTo(kx, ky); c.lineTo(lerp(kx, fx, 0.82), lerp(ky, fyLocal, 0.82)); c.stroke();
        // Bare foot
        c.fillStyle = isBack ? PAL.skinShade : PAL.skin;
        c.strokeStyle = PAL.ink;
        c.lineWidth = 1.4 * s;
        c.beginPath();
        c.ellipse(fx + d * 4 * s, fyLocal, 8.5 * s, 4 * s, 0, 0, Math.PI * 2);
        c.fill(); c.stroke();
      };
      drawLeg(backKneeX, backKneeY, backFootX, backFootY, true);
      drawLeg(frontKneeX, frontKneeY, frontFootX, frontFootY, false);

      // Helper for wide-sleeved Judo arms
      const drawArm = (hx, hy, isFront, handGlow = null) => {
        const ex = lerp(shX, hx, 0.5) - d * (isFront ? 2 : 5) * s;
        const ey = lerp(shY, hy, 0.54) + (isFront ? 7 : 5) * s * (1 - Math.max(0, f.reach, f.shoveAmt) * 0.65);
        c.lineCap = 'round';
        c.lineJoin = 'round';
        // Sleeved upper & mid arm
        c.strokeStyle = PAL.ink;
        c.lineWidth = 13.5 * s;
        c.beginPath(); c.moveTo(shX, shY + 3 * s); c.lineTo(ex, ey); c.lineTo(lerp(ex, hx, 0.72), lerp(ey, hy, 0.72)); c.stroke();
        c.strokeStyle = isFront ? f.giLight : f.giDark;
        c.lineWidth = 10 * s;
        c.beginPath(); c.moveTo(shX, shY + 3 * s); c.lineTo(ex, ey); c.lineTo(lerp(ex, hx, 0.72), lerp(ey, hy, 0.72)); c.stroke();
        // Forearm skin
        c.strokeStyle = isFront ? PAL.skin : PAL.skinShade;
        c.lineWidth = 6.2 * s;
        c.beginPath(); c.moveTo(lerp(ex, hx, 0.7), lerp(ey, hy, 0.7)); c.lineTo(hx, hy); c.stroke();
        // Open palm / gripping hand
        c.fillStyle = isFront ? PAL.skin : PAL.skinShade;
        c.strokeStyle = PAL.ink;
        c.lineWidth = 1.4 * s;
        c.beginPath();
        c.arc(hx, hy, 4.6 * s, 0, Math.PI * 2);
        c.fill(); c.stroke();
        if (handGlow) {
          c.save();
          c.fillStyle = handGlow;
          c.shadowColor = handGlow;
          c.shadowBlur = 14 * s;
          c.beginPath();
          c.arc(hx, hy, 7.5 * s, 0, Math.PI * 2);
          c.fill();
          c.restore();
        }
      };

      // Compute expressive hand targets for both arms
      let fHx = shX + d * (24 + f.reach * 26 + f.shoveAmt * 22) * s;
      let fHy = shY + (8 - f.reach * 6 - f.shoveAmt * 4) * s;
      let bHx = shX + d * (18 + f.reach * 30 - Math.max(0, -f.shoveAmt) * 26 + Math.max(0, f.shoveAmt) * 26) * s;
      let bHy = shY + (14 - f.reach * 10 - f.shoveAmt * 2) * s;
      if (f.state === 'counterActive') {
        fHx = shX + d * 24 * s; fHy = shY + 14 * s;
        bHx = shX - d * 10 * s; bHy = shY + 2 * s;
      } else if (f.state === 'stagger' || isAirborne) {
        fHx = shX + d * 14 * s; fHy = shY - 22 * s;
        bHx = shX - d * 18 * s; bHy = shY - 16 * s;
      } else if (isDown) {
        fHx = shX + d * 10 * s; fHy = shY + 24 * s;
        bHx = shX - d * 16 * s; bHy = shY + 22 * s;
      } else if (f.state === 'throwing') {
        const pull = f.lean < 0 ? -1 : 1;
        fHx = shX + d * pull * 28 * s; fHy = shY + (pull < 0 ? 14 : -14) * s;
        bHx = shX + d * pull * 20 * s; bHy = shY + (pull < 0 ? 6 : -22) * s;
      } else if (f.bow > 0.25) {
        fHx = shX + d * 4 * s; fHy = shY + 28 * s;
        bHx = shX - d * 2 * s; bHy = shY + 28 * s;
      }

      const backGlow = f.state === 'shoveStart' ? PAL.crimsonBright : f.state === 'grabStart' ? PAL.washiLight : null;
      const frontGlow = f.state === 'grabStart' ? PAL.amberPale : f.state === 'shoveStart' ? PAL.amberBright : null;

      // Back arm
      drawArm(bHx, bHy, false, backGlow);

      // Trailing black Obi belt tails (behind/beside waist)
      const sway = f.beltSway;
      c.save();
      c.strokeStyle = PAL.obi;
      c.lineCap = 'round';
      for (const [len, off, thick] of [[24, -4, 5.2], [20, 3, 4.6]]) {
        c.lineWidth = thick * s;
        c.beginPath();
        c.moveTo(hipX + d * off * s, hipY + 1 * s);
        c.quadraticCurveTo(
          hipX + (sway * 18 + d * off) * s, hipY + len * 0.55 * s,
          hipX + (sway * 30 - d * 6 + d * off) * s, hipY + len * s
        );
        c.stroke();
      }
      c.restore();

      // Judogi Jacket Torso + Flared Skirt Hem
      c.save();
      c.translate((hipX + shX) * 0.5, (hipY + shY) * 0.5);
      c.rotate(tilt);
      // Lower skirt flap below obi
      c.fillStyle = f.giDark;
      c.strokeStyle = PAL.ink;
      c.lineWidth = 1.8 * s;
      c.beginPath();
      c.moveTo(-14 * s, 10 * s); c.lineTo(14 * s, 10 * s);
      c.lineTo(18 * s, 27 * s); c.lineTo(-18 * s, 27 * s);
      c.closePath(); c.fill(); c.stroke();

      // Main quilted torso
      roundRect(-14.5 * s, -21 * s, 29 * s, 36 * s, 9 * s);
      c.fillStyle = f.hitFlash > 0.25 ? PAL.crimsonSoft : f.giMain;
      c.fill(); c.stroke();

      // Crossed wrap-around V-neck lapel
      c.fillStyle = PAL.skinShade;
      c.beginPath();
      c.moveTo(d * -2 * s, -20 * s); c.lineTo(d * 8 * s, -20 * s); c.lineTo(d * 4 * s, -8 * s);
      c.closePath(); c.fill();
      c.strokeStyle = f.id === 1 ? PAL.amber : PAL.indigoGlow;
      c.lineWidth = 3.2 * s;
      c.beginPath();
      c.moveTo(d * -4 * s, -19 * s); c.lineTo(d * 8 * s, 8 * s);
      c.moveTo(d * 9 * s, -19 * s); c.lineTo(d * -2 * s, 4 * s);
      c.stroke();

      // Thick Black Obi (黒帯) & Center Knot
      roundRect(-16 * s, 9 * s, 32 * s, 7.5 * s, 3 * s);
      c.fillStyle = PAL.obi;
      c.fill();
      c.strokeStyle = PAL.obiShade;
      c.lineWidth = 1 * s;
      c.stroke();
      // Gold dan bar on obi
      c.fillStyle = PAL.amberBright;
      c.fillRect(d * 9 * s, 10 * s, d * 2.5 * s, 5.5 * s);
      // Obi knot
      c.fillStyle = PAL.obi;
      c.beginPath();
      c.arc(d * 2 * s, 12.8 * s, 4.4 * s, 0, Math.PI * 2);
      c.fill();
      c.restore();

      // Head, Hair & Hachimaki Headband with fluttering tails
      const headX = shX + d * (3 + f.bow * 5) * s;
      const headY = shY - 16 * s;
      // Fluttering hachimaki ribbon tails behind head
      c.save();
      c.strokeStyle = f.id === 1 ? PAL.vermilion : PAL.amberBright;
      c.lineWidth = 3.4 * s;
      c.lineCap = 'round';
      for (const [rl, dy] of [[24, -1], [17, 4]]) {
        c.beginPath();
        c.moveTo(headX - d * 10 * s, headY - 3 * s + dy * s);
        c.quadraticCurveTo(
          headX - d * (20 - sway * 6) * s, headY + dy * s + Math.sin(state.time * 11 + rl) * 4 * s,
          headX - d * (10 + rl - sway * 10) * s, headY + (dy + 6) * s + Math.cos(state.time * 11 + rl) * 4 * s
        );
        c.stroke();
      }
      c.restore();

      // Head ellipse
      c.fillStyle = PAL.skin;
      c.strokeStyle = PAL.ink;
      c.lineWidth = 1.8 * s;
      c.beginPath();
      c.ellipse(headX, headY, 12 * s, 13.5 * s, d * 0.1, 0, Math.PI * 2);
      c.fill(); c.stroke();

      // Dark martial artist hair cap
      c.fillStyle = '#1f1b18';
      c.beginPath();
      c.arc(headX - d * 1 * s, headY - 2 * s, 12.2 * s, Math.PI * 0.92, Math.PI * 2.08);
      c.closePath(); c.fill();

      // Hachimaki headband
      c.strokeStyle = f.id === 1 ? PAL.vermilion : PAL.amberBright;
      c.lineWidth = 4 * s;
      c.beginPath();
      c.moveTo(headX - 11.5 * s, headY - 4.5 * s);
      c.lineTo(headX + 11.5 * s, headY - 4.5 * s);
      c.stroke();

      // Determined eye / dazed expression
      c.strokeStyle = PAL.ink;
      c.lineWidth = 2 * s;
      const ex = headX + d * 6 * s;
      const ey = headY + 1 * s;
      if (f.state === 'stagger' || isDown || isAirborne) {
        c.beginPath();
        c.moveTo(ex - 2.5 * s, ey - 2 * s); c.lineTo(ex + 2.5 * s, ey + 2 * s);
        c.moveTo(ex + 2.5 * s, ey - 2 * s); c.lineTo(ex - 2.5 * s, ey + 2 * s);
        c.stroke();
      } else {
        c.beginPath();
        c.moveTo(ex - d * 3 * s, ey - 1.2 * s); c.lineTo(ex + d * 2.5 * s, ey + 0.5 * s);
        c.stroke();
      }

      // Front arm
      drawArm(fHx, fHy, true, frontGlow);

      // Grab active lunge claw-motion streaks
      if (f.state === 'grabActive') {
        const g = c.createLinearGradient(fHx - d * 54 * s, fHy, fHx + d * 14 * s, fHy);
        g.addColorStop(0, 'rgba(255,255,255,0)');
        g.addColorStop(1, f.id === 1 ? 'rgba(253, 230, 138, 0.85)' : 'rgba(147, 197, 253, 0.85)');
        c.strokeStyle = g;
        c.lineWidth = 5.5 * s;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(fHx - d * 48 * s, fHy - 6 * s); c.lineTo(fHx + d * 12 * s, fHy - 4 * s);
        c.moveTo(fHx - d * 42 * s, fHy + 8 * s); c.lineTo(fHx + d * 10 * s, fHy + 6 * s);
        c.stroke();
      }

      // Palm Shove active crimson-amber shockwave cone!
      if (f.state === 'shoveActive') {
        c.save();
        for (const [rad, lw, col] of [[24, 5, PAL.crimsonBright], [38, 4, PAL.amberBright], [52, 2.5, PAL.amberPale]]) {
          c.strokeStyle = col;
          c.lineWidth = lw * s;
          c.lineCap = 'round';
          c.beginPath();
          c.arc(fHx - d * 4 * s, fHy, rad * s, d > 0 ? -0.68 : Math.PI - 0.68, d > 0 ? 0.68 : Math.PI + 0.68);
          c.stroke();
        }
        c.restore();
      }

      // Stagger orbiting golden dizziness stars
      if (f.state === 'stagger') {
        for (let i = 0; i < 3; i++) {
          const a = state.time * 10 + (i * Math.PI * 2) / 3;
          c.fillStyle = PAL.amberBright;
          c.beginPath();
          c.arc(headX + Math.cos(a) * 19 * s, headY - 22 * s + Math.sin(a) * 5 * s, 3.6 * s, 0, Math.PI * 2);
          c.fill();
        }
      }

      c.restore();

      // Upright subtle status cue above fighter
      if (!isAirborne && !isDown && state.phase === 'fight') {
        const labelY = fy - 114 * s;
        c.save();
        c.textAlign = 'center';
        if (f.state === 'stagger') {
          c.fillStyle = PAL.crimsonBright;
          c.font = `900 ${Math.round(13 * s)}px "PingFang SC", serif`;
          c.fillText('💫 快摔! 破架硬直', sx, labelY);
        } else if (f.state === 'grabRec' || f.state === 'counterRec' || f.state === 'shoveRec') {
          c.fillStyle = 'rgba(87, 76, 66, 0.86)';
          c.font = `700 ${Math.round(11 * s)}px "PingFang SC", serif`;
          c.fillText('破绽', sx, labelY + 8 * s);
        }
        c.restore();
      }
    }

    function drawThrowArcAndGhosts() {
      const fy = viewMap.floorY + 12;
      const s = viewMap.fScale;

      // Sweeping sumi-gold trajectory ribbon during airborne throw
      if (state.phase === 'throw' && state.throwInfo) {
        const ti = state.throwInfo;
        const curT = clamp(1 - ti.timer / ti.dur, 0, 1);
        c.save();
        c.strokeStyle = ti.isCounter ? 'rgba(245, 158, 11, 0.55)' : 'rgba(255, 248, 224, 0.52)';
        c.lineWidth = (ti.isCounter ? 10 : 7) * s;
        c.lineCap = 'round';
        c.beginPath();
        const steps = 18;
        for (let i = 0; i <= steps; i++) {
          const u = (curT * i) / steps;
          const h = u < 0.25 ? 0.16 * (u / 0.25) ** 2 : 0.16 + 0.84 * Math.pow((u - 0.25) / 0.75, 1.28);
          const gx = toX(lerp(ti.startX, ti.landX, h));
          const gy = fy + (-Math.sin(Math.pow(u, 0.82) * Math.PI) * ti.apexH - 46) * s;
          if (i === 0) c.moveTo(gx, gy); else c.lineTo(gx, gy);
        }
        c.stroke();
        c.restore();
      }

      // Soft translucent motion afterimages
      for (const g of ghosts) {
        const a = clamp(g.life / g.maxLife, 0, 1) * 0.36;
        c.save();
        c.globalAlpha = a;
        c.translate(toX(g.x), fy + (g.yOff - 46) * s);
        c.rotate(g.rot);
        c.fillStyle = g.color;
        roundRect(-16 * s, -34 * s, 32 * s, 68 * s, 12 * s);
        c.fill();
        c.restore();
      }
    }

    function drawWorldEffects() {
      const fy = viewMap.floorY + 12;
      const s = viewMap.scale;

      // Expanding shockwave / tatami dust rings
      for (const r of rings) {
        const a = clamp(r.life / r.maxLife, 0, 1);
        c.save();
        c.globalAlpha = a;
        c.strokeStyle = r.color;
        c.lineWidth = r.lineW * a;
        c.beginPath();
        c.ellipse(toX(r.lx), fy + r.yOff * s, r.rx * s, r.ry * s, 0, 0, Math.PI * 2);
        c.stroke();
        c.restore();
      }

      // Billowing dust puffs
      for (const p of puffs) {
        const a = clamp(p.life / p.maxLife, 0, 1) * 0.68;
        c.save();
        c.globalAlpha = a;
        c.fillStyle = p.color;
        c.beginPath();
        c.arc(toX(p.lx), fy + p.yOff * s, p.r * s, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }

      // Impact sparks & sweat droplets
      for (const sp of sparks) {
        const a = clamp(sp.life / sp.maxLife, 0, 1);
        const sx = toX(sp.lx);
        const sy = fy + sp.yOff * s;
        c.save();
        c.globalAlpha = a;
        c.strokeStyle = sp.color;
        c.lineWidth = sp.w;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(sx, sy);
        c.lineTo(sx - sp.vx * 0.03 * s, sy - sp.vy * 0.03 * s);
        c.stroke();
        c.restore();
      }

      // Floating punchy callouts
      for (const co of callouts) {
        const a = clamp(co.life / Math.min(0.32, co.maxLife), 0, 1);
        const pop = co.age < 0.09 ? lerp(0.55, 1.16, co.age / 0.09) : lerp(1.16, 1, clamp((co.age - 0.09) / 0.12, 0, 1));
        c.save();
        c.globalAlpha = a;
        c.translate(toX(co.lx), fy + co.yOff * viewMap.fScale);
        c.scale(pop, pop);
        c.font = `900 ${co.size}px "PingFang SC", "Songti SC", serif`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.lineWidth = 4.5;
        c.strokeStyle = PAL.washiLight;
        c.strokeText(co.text, 0, 0);
        c.fillStyle = co.color;
        c.fillText(co.text, 0, 0);
        c.restore();
      }
    }

    function drawImpactOverlay() {
      // Dynamic radial manga-ink speedlines on big hits & slams
      if (state.speedLines > 0) {
        const a = clamp(state.speedLines / 0.34, 0, 1) * 0.28;
        const cx = toX(state.speedLx);
        const cy = viewMap.floorY + state.speedYOff;
        const maxR = Math.hypot(W, H);
        c.save();
        c.strokeStyle = `rgba(28, 25, 23, ${a})`;
        c.lineWidth = 2.2;
        for (let i = 0; i < 28; i++) {
          const ang = (i * Math.PI * 2) / 28 + (i % 2) * 0.04;
          const r0 = 155 + (i % 4) * 38;
          c.beginPath();
          c.moveTo(cx + Math.cos(ang) * r0, cy + Math.sin(ang) * r0);
          c.lineTo(cx + Math.cos(ang) * maxR, cy + Math.sin(ang) * maxR);
          c.stroke();
        }
        c.restore();
      }
      if (state.impactFlash > 0) {
        c.fillStyle = `rgba(255, 250, 235, ${state.impactFlash * 0.65})`;
        c.fillRect(0, 0, W, H);
      }
    }

    function drawScoreboard() {
      const target = getTargetScore();
      const pipCount = Math.min(10, target);
      const showNumericRatio = target > 10;

      // Keep top-right corner (x > W - 190, y < 56) strictly clear for the Hub pill!
      const safeRight = W - 196;
      let by = 8;
      let bw;
      let bx;
      if (safeRight - 20 >= 380) {
        const maxCentered = Math.min(520, (safeRight - W * 0.5) * 2);
        if (maxCentered >= 410) {
          bw = maxCentered;
          bx = (W - bw) * 0.5;
        } else {
          bw = Math.min(480, safeRight - 20);
          bx = Math.max(10, safeRight - bw);
        }
      } else {
        // Very narrow viewport: tuck neatly below the top-right pill
        by = 58;
        bw = Math.min(440, W - 20);
        bx = (W - bw) * 0.5;
      }
      const bh = 46;
      const midX = bx + bw * 0.5;

      c.save();
      c.shadowColor = 'rgba(28, 25, 23, 0.24)';
      c.shadowBlur = 12;
      roundRect(bx, by, bw, bh, 8);
      c.fillStyle = 'rgba(251, 247, 236, 0.95)';
      c.fill();
      c.shadowColor = 'transparent';
      c.strokeStyle = PAL.amber;
      c.lineWidth = 2.2;
      c.stroke();

      roundRect(bx + 3, by + 3, bw - 6, bh - 6, 6);
      c.strokeStyle = 'rgba(100, 61, 31, 0.35)';
      c.lineWidth = 1;
      c.stroke();

      // Center round seal
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = PAL.ink;
      c.font = '900 12px "PingFang SC", "Songti SC", serif';
      c.fillText(`第${state.round}局`, midX, by + 17);
      c.fillStyle = PAL.amber;
      c.font = '700 10px "PingFang SC", system-ui, sans-serif';
      c.fillText(`先得${target}分`, midX, by + 32);

      // Left (P1) & Right (P2) score columns
      const sideW = bw * 0.5 - 42;
      const drawSide = (isLeft, f, col) => {
        const edgeX = isLeft ? bx + 13 : bx + bw - 13;
        c.textAlign = isLeft ? 'left' : 'right';
        c.fillStyle = col;
        c.font = '900 13px "PingFang SC", "Songti SC", serif';
        const scoreTxt = showNumericRatio ? `${f.score}/${target}` : `${f.score}`;
        c.fillText(isLeft ? `${f.name}  ${scoreTxt}` : `${scoreTxt}  ${f.name}`, edgeX, by + 16);

        const step = Math.min(18, (sideW - 6) / Math.max(1, pipCount));
        const r = clamp(step * 0.34, 3.6, 5.4);
        for (let i = 0; i < pipCount; i++) {
          const px = isLeft ? edgeX + r + i * step : edgeX - r - i * step;
          const py = by + 33;
          const filled = showNumericRatio ? i < Math.floor((f.score / target) * pipCount) : i < f.score;
          c.beginPath();
          c.arc(px, py, r, 0, Math.PI * 2);
          c.fillStyle = filled ? col : 'rgba(28, 25, 23, 0.12)';
          c.fill();
          c.strokeStyle = filled ? PAL.amberBright : 'rgba(180, 83, 9, 0.45)';
          c.lineWidth = 1.2;
          c.stroke();
        }
      };
      drawSide(true, state.p1, PAL.amber);
      drawSide(false, state.p2, PAL.indigo);

      // Subtle compact RPS counter hint directly below the scoreboard
      if (H >= 340) {
        roundRect(midX - 96, by + bh + 3, 192, 16, 8);
        c.fillStyle = 'rgba(32, 20, 10, 0.56)';
        c.fill();
        c.fillStyle = 'rgba(251, 247, 236, 0.90)';
        c.font = '700 10px "PingFang SC", system-ui, sans-serif';
        c.textAlign = 'center';
        c.fillText('抢把摔 ≻ 推掌 ≻ 化劲 ≻ 抢把摔', midX, by + bh + 11);
      }
      c.restore();
    }

    function drawBanners() {
      const fy = viewMap.floorY;
      if (state.phase === 'intro') {
        const text = state.introTimer > 0.40
          ? (state.round === 1 ? '礼 · 互相敬礼' : `第${state.round}局 · 構え`)
          : '構え · 准备...';
        c.save();
        roundRect(W * 0.5 - 140, fy * 0.44 - 24, 280, 48, 8);
        c.fillStyle = 'rgba(251, 247, 236, 0.94)';
        c.fill();
        c.strokeStyle = PAL.amber;
        c.lineWidth = 2.4;
        c.stroke();
        c.fillStyle = PAL.ink;
        c.font = '900 22px "Songti SC", "PingFang SC", serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(text, W * 0.5, fy * 0.44);
        c.restore();
      } else if (state.phase === 'ippon') {
        // Elastic brushed calligraphy stamp「一本! IPPON!」
        const t = state.bannerAge;
        const sc = t < 0.08 ? lerp(2.15, 0.94, t / 0.08)
          : t < 0.16 ? lerp(0.94, 1.0, (t - 0.08) / 0.08) : 1.0;
        c.save();
        c.translate(W * 0.5, fy * 0.38);
        c.scale(sc, sc);
        c.rotate(-0.045);

        const sw = clamp(W * 0.36, 250, 360);
        const sh = 104;
        c.shadowColor = 'rgba(28, 25, 23, 0.32)';
        c.shadowBlur = 20;
        roundRect(-sw * 0.5, -sh * 0.5, sw, sh, 10);
        c.fillStyle = 'rgba(251, 247, 236, 0.96)';
        c.fill();
        c.shadowColor = 'transparent';
        c.strokeStyle = state.bannerColor;
        c.lineWidth = 5;
        c.stroke();
        roundRect(-sw * 0.5 + 6, -sh * 0.5 + 6, sw - 12, sh - 12, 6);
        c.strokeStyle = state.bannerColor;
        c.lineWidth = 1.6;
        c.stroke();

        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillStyle = state.bannerColor;
        c.font = `900 ${state.bannerStamp.length > 3 ? 34 : 42}px "Songti SC", "STKaiti", "PingFang SC", serif`;
        c.fillText(`${state.bannerStamp} ${state.bannerTitle === 'IPPON!' ? 'IPPON!' : ''}`.trim(), 0, -10);

        c.fillStyle = PAL.inkSoft;
        c.font = '700 13px "PingFang SC", system-ui, sans-serif';
        c.fillText(state.bannerSub, 0, 28);
        c.restore();
      }
    }

    function drawControlsFooter() {
      const barH = 38;
      const y = H - barH * 0.5;
      c.save();
      c.fillStyle = 'rgba(32, 20, 10, 0.72)';
      c.fillRect(0, H - barH, W, barH);
      c.strokeStyle = 'rgba(245, 158, 11, 0.45)';
      c.lineWidth = 1;
      c.beginPath(); c.moveTo(0, H - barH); c.lineTo(W, H - barH); c.stroke();

      c.textBaseline = 'middle';
      c.textAlign = 'center';
      const fontSize = clamp(W / 44, 8.5, 12.5);
      c.font = `700 ${fontSize}px "PingFang SC", system-ui, sans-serif`;
      c.fillStyle = PAL.washi;
      c.fillText('P1: A/D进退 · W抢把过肩摔 · S化劲反摔 · F推掌破架 ｜ P2: J/L · I · K · O', W * 0.5, y);
      c.restore();
    }

    function drawMatchOver() {
      if (state.phase !== 'matchover') return;
      c.save();
      c.fillStyle = 'rgba(24, 17, 11, 0.62)';
      c.fillRect(0, 0, W, H);

      const cw = Math.min(448, W - 32);
      const ch = 330;
      const cx = (W - cw) * 0.5;
      const cy = (H - ch) * 0.5;
      const winCol = state.winner === 1 ? PAL.amber : PAL.indigo;
      const winTitle = state.winner === 1 ? 'P1 白道服 制霸道场!' : 'P2 蓝道服 制霸道场!';

      c.shadowColor = 'rgba(0, 0, 0, 0.42)';
      c.shadowBlur = 28;
      roundRect(cx, cy, cw, ch, 14);
      c.fillStyle = PAL.washiLight;
      c.fill();
      c.shadowColor = 'transparent';
      c.strokeStyle = PAL.amber;
      c.lineWidth = 3.2;
      c.stroke();
      roundRect(cx + 8, cy + 8, cw - 16, ch - 16, 10);
      c.strokeStyle = 'rgba(100, 61, 31, 0.35)';
      c.lineWidth = 1.2;
      c.stroke();

      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = PAL.vermilion;
      c.font = '900 13px "Songti SC", "PingFang SC", serif';
      c.fillText('【 柔道一本 · 日光榻榻米 终局 】', W * 0.5, cy + 34);

      c.fillStyle = winCol;
      c.font = '900 26px "Songti SC", "PingFang SC", serif';
      c.fillText(winTitle, W * 0.5, cy + 72);

      c.fillStyle = PAL.ink;
      c.font = '900 38px Georgia, serif';
      c.fillText(`${state.p1.score}  :  ${state.p2.score}`, W * 0.5, cy + 120);

      // Rich match statistics panel
      roundRect(cx + 22, cy + 150, cw - 44, 98, 10);
      c.fillStyle = PAL.washi;
      c.fill();
      c.strokeStyle = 'rgba(180, 83, 9, 0.35)';
      c.lineWidth = 1;
      c.stroke();

      c.fillStyle = PAL.inkSoft;
      c.font = '700 12.5px "PingFang SC", system-ui, sans-serif';
      c.fillText(`过肩摔一本：P1 ${state.p1.throws} 次   ｜   P2 ${state.p2.throws} 次`, W * 0.5, cy + 170);
      c.fillText(`化劲反摔：P1 ${state.p1.counters} 次   ｜   P2 ${state.p2.counters} 次`, W * 0.5, cy + 192);
      c.fillText(`推掌破架：P1 ${state.p1.guardBreaks} 次   ｜   P2 ${state.p2.guardBreaks} 次`, W * 0.5, cy + 214);
      const roNote = (state.p1.ringOuts + state.p2.ringOuts) > 0
        ? ` · 場外 ${state.p1.ringOuts + state.p2.ringOuts}次` : '';
      c.fillText(`抢把僵持 ${state.clashes} 次 · 最高交锋 ${state.maxRally} 合 · 最长 ${state.longestExchange.toFixed(1)}s${roNote}`, W * 0.5, cy + 235);

      // Clickable「再来一局」button
      const bw = 216;
      const bh = 44;
      const bx = W * 0.5 - bw * 0.5;
      const by = cy + ch - 62;
      rematchRect = { x: bx, y: by, w: bw, h: bh };

      roundRect(bx, by, bw, bh, 10);
      c.fillStyle = rematchHover ? PAL.vermilion : winCol;
      c.fill();
      c.strokeStyle = PAL.amberPale;
      c.lineWidth = 1.8;
      c.stroke();
      c.fillStyle = PAL.white;
      c.font = '900 15.5px "PingFang SC", "Songti SC", serif';
      c.fillText('再来一局 (空格 / 回车)', W * 0.5, by + bh * 0.5);
      c.restore();
    }

    function render() {
      if (ctx.isHeadlessFastForward?.()) return;
      c.save();
      // Dynamic camera zoom + directional hit/slam shake
      const t = state.time || 0;
      const sx = Math.sin(t * 97.3) * state.shakeX;
      const sy = Math.cos(t * 113.7) * state.shakeY;
      const sr = Math.sin(t * 83.1) * state.shakeRot;
      const fx = toX(state.camFocusX);
      const fy = viewMap.floorY + state.camFocusY;
      c.translate(fx + sx, fy + sy);
      c.rotate(sr);
      c.scale(state.camZoom, state.camZoom);
      c.translate(-fx, -fy);

      drawDojoStage();
      drawThrowArcAndGhosts();

      // Draw throwing/standing fighter cleanly behind the airborne victim
      if (state.phase === 'throw' && state.throwInfo) {
        drawJudoka(state.throwInfo.thrower);
        drawJudoka(state.throwInfo.victim);
      } else {
        drawJudoka(state.p1);
        drawJudoka(state.p2);
      }

      drawWorldEffects();
      c.restore();

      // Screen-space overlays & HUD
      drawImpactOverlay();
      drawScoreboard();
      drawBanners();
      drawControlsFooter();
      drawMatchOver();
    }

    // ---- Input Handling (ctx.onKey transparently maps P2 IJKL+O -> Arrows+Enter) ----
    ctx.onKey((e) => {
      if (PREVENT_CODES.has(e.code)) e.preventDefault();
      heldKeys.add(e.code);
      if (e.repeat) return;

      if (state.phase === 'matchover') {
        if (state.matchOverGuard <= 0 && (e.code === 'Space' || e.code === 'Enter')) {
          resetMatch();
        }
        return;
      }

      if (state.phase === 'fight' || state.phase === 'intro') {
        // P1: W Grab, S Counter, F Palm Shove
        if (e.code === 'KeyW') queueAction(state.p1, 'grab');
        else if (e.code === 'KeyS') queueAction(state.p1, 'counter');
        else if (e.code === 'KeyF') queueAction(state.p1, 'shove');
        // P2: ArrowUp(I) Grab, ArrowDown(K) Counter, Enter(O) Palm Shove
        if (e.code === 'ArrowUp') queueAction(state.p2, 'grab');
        else if (e.code === 'ArrowDown') queueAction(state.p2, 'counter');
        else if (e.code === 'Enter') queueAction(state.p2, 'shove');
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
      if (state.phase !== 'matchover') return;
      const over = hitRematch(e);
      if (over !== rematchHover) {
        rematchHover = over;
        view.canvas.style.cursor = over ? 'pointer' : 'default';
      }
    };
    view.canvas.addEventListener('pointerdown', onPointerDown);
    view.canvas.addEventListener('pointermove', onPointerMove);
    ctx.addCleanup(() => {
      view.canvas.removeEventListener('pointerdown', onPointerDown);
      view.canvas.removeEventListener('pointermove', onPointerMove);
    });

    ctx.onResize(() => {
      const sz = view.resize();
      W = sz.w;
      H = sz.h;
      computeViewMap();
    });

    initMotes();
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
