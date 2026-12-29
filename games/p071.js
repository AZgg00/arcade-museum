// p071 (#179) - 雨夜光剑·黑曜回廊 (Saber Duel: Obsidian Rain)
// Visual Style: 极简黑曜石雨幕与双色光剑 (Dark Obsidian Bridge in Pouring Rain)
// Palette: ['#0b0f19', '#38bdf8', '#ef4444']

export default {
  id: 'p071',
  mount(container, ctx) {
    const { clamp, lerp, createHiDPICanvas, createSeededRng } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;

    const PAL = {
      bg: '#0b0f19',
      void: '#03050a',
      skyTop: '#04070f',
      skyMid: '#0b1220',
      skyLow: '#142034',
      obsidian: '#0c111d',
      obsidianMid: '#151e30',
      obsidianEdge: '#273652',
      cyan: '#38bdf8',
      cyanDeep: '#0284c7',
      cyanPale: '#bae6fd',
      crimson: '#ef4444',
      crimsonDeep: '#b91c1c',
      crimsonPale: '#fecaca',
      violet: '#a855f7',
      violetBright: '#d8b4fe',
      gold: '#facc15',
      goldPale: '#fef08a',
      amber: '#f59e0b',
      slate: '#94a3b8',
      white: '#ffffff',
    };

    const DEFAULT_TARGET = 5;
    function getTargetScore() {
      const cfg = ctx.getCustomScoreConfig?.();
      return cfg && cfg.targetScore > 0 ? cfg.targetScore : DEFAULT_TARGET;
    }

    // Logical 1000-unit obsidian catwalk over an open abyss
    const BRIDGE_LEFT = 106;
    const BRIDGE_RIGHT = 894;
    const EDGE_PAD = 10;
    const DANGER_ZONE = 118;
    const CENTER_X = 500;
    const P1_SPAWN = 358;
    const P2_SPAWN = 642;
    const MIN_SEPARATION = 64;

    // Frame data & duel triangle constants
    const SLASH_START = 0.09;
    const RIPOSTE_START = 0.045;
    const SLASH_ACTIVE = 0.13;
    const SLASH_REC = 0.255;
    const SLASH_REACH = 154;
    const RIPOSTE_REACH = 176;
    const PARRY_ACTIVE = 0.235;
    const PARRY_REC = 0.27;
    const PARRY_CATCH = 176;
    const PARRY_HITSTOP = 0.115;
    const STAGGER_DUR = 0.65;
    const RIPOSTE_WINDOW = 0.7;
    const FORCE_START = 0.185;
    const FORCE_REC = 0.21;
    const FORCE_REACH = 210;
    const FORCE_COOLDOWN = 1.4;
    const PUSH_DIST = 230;
    const PUSH_BREAK_DIST = 252;
    const PUSH_DUR = 0.42;
    const PUSH_BREAK_DUR = 0.56;
    const PUSH_DAMP = 4.6;
    const CLASH_WINDOW = 0.048;
    const BUFFER_DUR = 0.085;
    const ROUND_RESET_DUR = 1.4;
    const CLOAK_NODES = 6;
    const CLOAK_SEG = 10.5;
    const PREVENT_CODES = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
    const FONT_UI = '"PingFang SC", "Noto Sans SC", system-ui, -apple-system, sans-serif';
    const FONT_DISPLAY = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif';

    const viewMap = { ox: 0, scale: 1, floorY: 0, deckH: 108 };
    function computeViewMap() {
      const sidePad = Math.max(10, W * 0.02);
      const sx = (W - sidePad * 2) / 1000;
      const sy = H / 470;
      viewMap.scale = Math.min(sx, sy);
      viewMap.ox = (W - 1000 * viewMap.scale) * 0.5;
      viewMap.floorY = Math.round(H * 0.7);
      viewMap.deckH = clamp(H - viewMap.floorY - 40, 74, 152);
    }
    const toX = (lx) => viewMap.ox + lx * viewMap.scale;
    const toY = (lyOff) => viewMap.floorY + lyOff * viewMap.scale;

    // Seeded monolithic obsidian skyline silhouettes
    const rng = createSeededRng(71179);
    const farTowers = [];
    const midTowers = [];
    const cloudBands = [];
    for (let i = 0; i < 19; i++) {
      farTowers.push({
        u: i / 18 + (rng() - 0.5) * 0.05,
        w: 0.026 + rng() * 0.055,
        h: 0.24 + rng() * 0.42,
        spire: rng() > 0.52 ? 0.05 + rng() * 0.14 : 0,
        slit: rng() > 0.48,
        slitTint: rng() > 0.5 ? PAL.cyan : PAL.crimson,
        slitY: 0.2 + rng() * 0.45,
      });
    }
    for (let i = 0; i < 10; i++) {
      midTowers.push({
        u: i / 9 + (rng() - 0.5) * 0.06,
        w: 0.04 + rng() * 0.055,
        h: 0.34 + rng() * 0.36,
        slant: (rng() - 0.5) * 0.028,
        arch: rng() > 0.55,
      });
    }
    for (let i = 0; i < 7; i++) {
      cloudBands.push({
        u: rng(),
        v: 0.08 + rng() * 0.34,
        rx: 0.18 + rng() * 0.22,
        ry: 0.04 + rng() * 0.065,
        spd: 0.004 + rng() * 0.007,
        alpha: 0.12 + rng() * 0.16,
      });
    }

    // Rain & particle pools
    let rain = [];
    let sparks = [];
    let ripples = [];
    let splashes = [];
    let steam = [];
    let shockRings = [];
    let forceWaves = [];
    let shards = [];
    let callouts = [];
    let lightningBolts = [];
    let slashScar = null;
    const heldKeys = new Set();
    let rematchRect = { x: 0, y: 0, w: 0, h: 0 };
    let rematchHover = false;
    let lastKnownTarget = getTargetScore();

    function makeRainDrop(randomY = false) {
      const near = Math.random() > 0.52;
      const spd = near ? 760 + Math.random() * 290 : 490 + Math.random() * 210;
      const vx = -spd * (near ? 0.185 : 0.16);
      return {
        x: Math.random() * (W + 260) - 40,
        y: randomY ? Math.random() * H : -20 - Math.random() * 140,
        vx,
        vy: spd,
        len: near ? 19 + Math.random() * 15 : 11 + Math.random() * 9,
        alpha: near ? 0.28 + Math.random() * 0.2 : 0.11 + Math.random() * 0.12,
        near,
      };
    }
    function initRain() {
      rain = [];
      for (let i = 0; i < 126; i++) rain.push(makeRainDrop(true));
    }

    function spawnLightningBolt(startX, endY, branches = 2) {
      const segs = [];
      const build = (x0, y0, x1, y1, spread, depth, width) => {
        const steps = depth === 0 ? 11 : 6;
        let px = x0;
        let py = y0;
        for (let i = 1; i <= steps; i++) {
          const t = i / steps;
          const jitter = i === steps ? 0 : (Math.random() - 0.5) * spread * (1 - t * 0.25);
          const nx = lerp(x0, x1, t) + jitter;
          const ny = lerp(y0, y1, t);
          segs.push({ x0: px, y0: py, x1: nx, y1: ny, w: width });
          if (depth < branches && i > 2 && i < steps - 1 && Math.random() < 0.42) {
            const bDir = Math.random() > 0.5 ? 1 : -1;
            build(nx, ny, nx + bDir * (48 + Math.random() * 78), ny + (52 + Math.random() * 95), spread * 0.55, depth + 1, width * 0.52);
          }
          px = nx;
          py = ny;
        }
      };
      build(startX, -10, startX + (Math.random() - 0.5) * 140, endY, 76, 0, 2.8);
      lightningBolts.push({ segs, life: 0.26, maxLife: 0.26 });
    }

    // ---- Bespoke Web Audio Lightsaber & Storm Foley ----
    let lastSizzleAt = -1;
    let amb = null;
    function ensureAmbience() {
      if (amb || ctx.audio?.muted) return;
      try {
        const ac = ctx.audio.ctx;
        const dest = ctx.audio.masterGain;
        if (!ac || !dest || ac.state !== 'running') return;
        const bus = ac.createGain();
        bus.gain.value = 0.0001;
        bus.connect(dest);
        // Dual detuned lightsaber hum (low-passed sawtooth pair)
        const humFilter = ac.createBiquadFilter();
        humFilter.type = 'lowpass';
        humFilter.frequency.value = 215;
        const humGain = ac.createGain();
        humGain.gain.value = 0.075;
        humFilter.connect(humGain);
        humGain.connect(bus);
        const o1 = ac.createOscillator();
        const o2 = ac.createOscillator();
        o1.type = 'sawtooth';
        o2.type = 'sawtooth';
        o1.frequency.value = 88;
        o2.frequency.value = 91.4;
        o1.connect(humFilter);
        o2.connect(humFilter);
        o1.start();
        o2.start();
        // Soft continuous rain bed
        const len = Math.floor(ac.sampleRate * 1.5);
        const buf = ac.createBuffer(1, len, ac.sampleRate);
        const d = buf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
        const noise = ac.createBufferSource();
        noise.buffer = buf;
        noise.loop = true;
        const hp = ac.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 1100;
        const lp = ac.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 4600;
        const rGain = ac.createGain();
        rGain.gain.value = 0.055;
        noise.connect(hp);
        hp.connect(lp);
        lp.connect(rGain);
        rGain.connect(bus);
        noise.start();
        amb = { ac, bus, humGain, o1, o2, noise };
      } catch {}
    }
    function updateAmbience() {
      if (!amb) return;
      try {
        const active = state && (state.phase === 'fight' || state.phase === 'intro' || state.phase === 'touch');
        const targetBus = ctx.audio?.muted ? 0.0001 : active ? 1 : 0.32;
        const targetHum = state && state.phase === 'fight' ? 0.08 : 0.04;
        const now = amb.ac.currentTime;
        amb.bus.gain.setTargetAtTime(targetBus, now, 0.08);
        amb.humGain.gain.setTargetAtTime(targetHum, now, 0.08);
      } catch {}
    }
    function stopAmbience() {
      if (!amb) return;
      try {
        amb.o1.stop();
        amb.o2.stop();
        amb.noise.stop();
        amb.bus.disconnect();
      } catch {}
      amb = null;
    }

    const playTone = (f, d, t, v, s) => ctx.audio.playTone(Math.max(40, f), Math.max(0.025, d), t, v, s ? Math.max(40, s) : null);
    const playNoise = (d, v, hp, lp) => ctx.audio.playNoise(Math.max(0.02, d), v, hp, lp);

    function playIgnite(pitch = 1) {
      playNoise(0.16, 0.24, 1500, 7200);
      playTone(64 * pitch, 0.22, 'sawtooth', 0.14, 198 * pitch);
      playTone(102 * pitch, 0.26, 'sawtooth', 0.09, 142 * pitch);
      playTone(340 * pitch, 0.09, 'triangle', 0.08, 120 * pitch);
    }
    function playSwing(isRiposte = false) {
      const p = isRiposte ? 1.38 : 0.96 + Math.random() * 0.09;
      playTone(108 * p, 0.14, 'sawtooth', isRiposte ? 0.18 : 0.13, 212 * p);
      playTone(114 * p, 0.18, 'sawtooth', isRiposte ? 0.14 : 0.1, 84 * p);
      playTone(230 * p, 0.12, 'triangle', 0.11, isRiposte ? 520 : 120);
      playNoise(0.11, isRiposte ? 0.24 : 0.15, 700, 4200);
      ctx.setTimeout(() => playTone(168 * p, 0.1, 'sawtooth', 0.07, 78 * p), 58);
    }
    function playParryRaise() {
      playTone(138, 0.085, 'sawtooth', 0.08, 196);
      playTone(540, 0.07, 'triangle', 0.09, 860);
      playNoise(0.045, 0.09, 1600, 5600);
    }
    function playParryClash() {
      playNoise(0.12, 0.38, 1200, 8200);
      playTone(1240, 0.14, 'sawtooth', 0.2, 340);
      playTone(174, 0.28, 'sawtooth', 0.2, 118);
      playTone(197, 0.26, 'square', 0.1, 132);
      playTone(1760, 0.24, 'sine', 0.16, 1320);
      ctx.setTimeout(() => playNoise(0.06, 0.22, 2400, 9000), 36);
      ctx.setTimeout(() => playNoise(0.05, 0.15, 3000, 9500), 78);
    }
    function playSaberClash() {
      playNoise(0.16, 0.42, 900, 7800);
      playTone(96, 0.42, 'sawtooth', 0.22, 54);
      playTone(139, 0.38, 'sawtooth', 0.16, 82);
      playTone(880, 0.2, 'sawtooth', 0.15, 220);
      playThunder(0.95);
    }
    function playKillSlash(isRiposte) {
      playNoise(0.22, 0.4, 800, 6800);
      playTone(isRiposte ? 1480 : 920, 0.16, 'sawtooth', 0.2, 110);
      playTone(118, 0.34, 'sine', 0.34, 42);
      playTone(215, 0.22, 'sawtooth', 0.14, 62);
      if (isRiposte) ctx.setTimeout(() => playTone(1046, 0.24, 'triangle', 0.16, 1568), 65);
    }
    function playForceCharge() {
      playTone(88, 0.19, 'sine', 0.16, 265);
      playTone(136, 0.19, 'triangle', 0.12, 410);
      playNoise(0.17, 0.12, 900, 3800);
    }
    function playForceBlast() {
      playTone(155, 0.32, 'sine', 0.42, 40);
      playTone(98, 0.28, 'sawtooth', 0.18, 40);
      playNoise(0.28, 0.34, 80, 1900);
    }
    function playGuardBreak() {
      playNoise(0.16, 0.34, 1600, 8400);
      playTone(1460, 0.18, 'triangle', 0.22, 290);
      playTone(960, 0.2, 'sawtooth', 0.14, 190);
      playTone(110, 0.26, 'sine', 0.3, 42);
    }
    function playRingOut() {
      playTone(310, 0.55, 'sine', 0.26, 44);
      playTone(185, 0.48, 'triangle', 0.15, 42);
      playNoise(0.54, 0.28, 120, 1600);
      playThunder(0.75);
    }
    function playThunder(intensity = 0.5) {
      playNoise(0.55 + intensity * 0.45, 0.14 * intensity, 45, 420);
      playTone(62, 0.5 + intensity * 0.3, 'sine', 0.16 * intensity, 40);
    }
    function playSizzle() {
      if (!state || state.time - lastSizzleAt < 0.11) return;
      lastSizzleAt = state.time;
      playNoise(0.028, 0.045, 4200, 9200);
    }
    function playFootstep() {
      playNoise(0.026, 0.038, 1000, 3600);
    }

    // ---- Particle & FX Helpers ----
    function addCallout(text, lx, lyOff, color, dur = 1.0, size = 18) {
      callouts.push({ text, lx, lyOff, color, life: dur, maxLife: dur, size });
    }
    function addShake(mag, kickX = 0, kickY = 0) {
      state.shake = Math.max(state.shake, mag);
      state.shakeKickX += kickX;
      state.shakeKickY += kickY;
    }
    function spawnSparks(lx, lyOff, count, color, speed = 320, dirBias = 0) {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = speed * (0.3 + Math.random() * 0.95);
        sparks.push({
          lx,
          lyOff,
          vx: Math.cos(ang) * spd + dirBias,
          vy: Math.sin(ang) * spd - 70,
          life: 0.16 + Math.random() * 0.28,
          maxLife: 0.44,
          color,
          w: 1.5 + Math.random() * 1.8,
        });
      }
    }
    function spawnSizzlePop(lx, lyOff, color) {
      sparks.push({
        lx,
        lyOff,
        vx: (Math.random() - 0.5) * 150,
        vy: -40 - Math.random() * 95,
        life: 0.09 + Math.random() * 0.1,
        maxLife: 0.19,
        color: Math.random() > 0.35 ? PAL.white : color,
        w: 1.4,
      });
      if (steam.length < 48) {
        steam.push({
          lx,
          lyOff,
          vx: -18 + (Math.random() - 0.5) * 28,
          vy: -24 - Math.random() * 26,
          r: 2.5 + Math.random() * 2.5,
          life: 0.28 + Math.random() * 0.22,
          maxLife: 0.5,
        });
      }
    }
    function spawnSplash(lx, count = 4, moveDir = 0, power = 1) {
      for (let i = 0; i < count; i++) {
        splashes.push({
          lx: lx + (Math.random() - 0.5) * 10,
          lyOff: -1,
          vx: (-moveDir * (45 + Math.random() * 75) + (Math.random() - 0.5) * 55) * power,
          vy: -(38 + Math.random() * 72) * power,
          r: 1.3 + Math.random() * 1.4,
          life: 0.18 + Math.random() * 0.18,
          maxLife: 0.36,
        });
      }
    }
    function spawnRipple(lx, maxR = 14) {
      if (ripples.length > 42) ripples.shift();
      ripples.push({ lx, r: 1.5, maxR, life: 0.42, maxLife: 0.42, yJitter: (Math.random() - 0.2) * 12 });
    }
    function spawnRing(lx, lyOff, maxR, color, dur = 0.28, lw = 3.5) {
      shockRings.push({ lx, lyOff, r: 6, maxR, color, life: dur, maxLife: dur, lw });
    }
    function spawnShards(lx, lyOff, dir, color, count = 12) {
      for (let i = 0; i < count; i++) {
        shards.push({
          lx: lx + (Math.random() - 0.5) * 18,
          lyOff: lyOff + (Math.random() - 0.5) * 38,
          vx: dir * (130 + Math.random() * 280),
          vy: -140 + Math.random() * 220,
          ang: Math.random() * Math.PI * 2,
          spin: (Math.random() - 0.5) * 14,
          sz: 5 + Math.random() * 7,
          life: 0.34 + Math.random() * 0.26,
          maxLife: 0.6,
          color,
        });
      }
    }

    // ---- Duelist State & Pose ----
    function makeCloak(x, y) {
      const nodes = [];
      for (let i = 0; i < CLOAK_NODES; i++) nodes.push({ x: x - i * 4, y: y + i * CLOAK_SEG * 0.85 });
      return nodes;
    }

    function makeDuelist(id, dir, startX, name, color, deep, pale) {
      return {
        id,
        dir,
        x: startX,
        yOff: 0,
        vx: 0,
        vy: 0,
        name,
        color,
        deep,
        pale,
        score: 0,
        parries: 0,
        ripostes: 0,
        guardBreaks: 0,
        ringOuts: 0,
        forceHits: 0,
        state: 'idle',
        stateTimer: 0,
        stateDur: 0,
        slashStartedAt: 0,
        prevSwingU: 0,
        isRiposte: false,
        riposteWindow: 0,
        forceCd: 0,
        fallUnlocked: false,
        fallAngle: 0,
        fallSpin: 0,
        bladeIgnite: 0,
        bladeAng: -0.42,
        lungeExtend: 0,
        guardLift: 0,
        forceCharge: 0,
        stepPhase: 0,
        hitFlash: 0,
        bufferedAction: null,
        bufferTimer: 0,
        trail: [],
        cloak: makeCloak(startX, -76),
        bladeSeg: null,
      };
    }

    let state = null;

    function resetFighter(f, startX, igniteNow = 0) {
      f.x = startX;
      f.yOff = 0;
      f.vx = 0;
      f.vy = 0;
      f.state = 'idle';
      f.stateTimer = 0;
      f.stateDur = 0;
      f.prevSwingU = 0;
      f.isRiposte = false;
      f.riposteWindow = 0;
      f.forceCd = 0;
      f.fallUnlocked = false;
      f.fallAngle = 0;
      f.fallSpin = 0;
      f.bladeIgnite = igniteNow;
      f.bladeAng = -0.42;
      f.lungeExtend = 0;
      f.guardLift = 0;
      f.forceCharge = 0;
      f.stepPhase = 0;
      f.hitFlash = 0;
      f.bufferedAction = null;
      f.bufferTimer = 0;
      f.trail = [];
      f.cloak = makeCloak(startX, -76);
      f.bladeSeg = null;
    }

    function updateHud() {
      if (!state) return;
      lastKnownTarget = getTargetScore();
      ctx.setHudInfo(`P1 ${state.p1.score} : ${state.p2.score} P2 · 第${state.round}局 (先得${lastKnownTarget}分夺冠)`);
    }

    function resetMatch() {
      sparks = [];
      splashes = [];
      steam = [];
      shockRings = [];
      forceWaves = [];
      shards = [];
      callouts = [];
      lightningBolts = [];
      slashScar = null;
      state = {
        phase: 'intro',
        round: 1,
        introTimer: 0.88,
        touchTimer: 0,
        matchOverLock: 0,
        hitStop: 0,
        timeScale: 1,
        shake: 0,
        shakeKickX: 0,
        shakeKickY: 0,
        lightningFlash: 0,
        clashFlash: 0,
        nextLightning: 3.4 + Math.random() * 4.2,
        roundWinner: 0,
        koType: '',
        bannerTitle: '',
        bannerSub: '',
        winner: 0,
        clashes: 0,
        rally: 0,
        maxRally: 0,
        time: 0,
        p1: makeDuelist(1, 1, P1_SPAWN, 'P1 苍蓝剑客', PAL.cyan, PAL.cyanDeep, PAL.cyanPale),
        p2: makeDuelist(2, -1, P2_SPAWN, 'P2 绯红裁决', PAL.crimson, PAL.crimsonDeep, PAL.crimsonPale),
      };
      computeViewMap();
      ctx.reportState('playing');
      ctx.reportScore(0);
      updateHud();
      playIgnite(1.04);
      ctx.setTimeout(() => playIgnite(0.88), 110);
    }

    function resetRound() {
      sparks = [];
      splashes = [];
      steam = [];
      shockRings = [];
      forceWaves = [];
      shards = [];
      slashScar = null;
      resetFighter(state.p1, P1_SPAWN, 0.15);
      resetFighter(state.p2, P2_SPAWN, 0.15);
      state.round += 1;
      state.phase = 'intro';
      state.introTimer = 0.78;
      state.timeScale = 1;
      state.roundWinner = 0;
      state.koType = '';
      state.rally = 0;
      updateHud();
      playIgnite(1.02);
      ctx.setTimeout(() => playIgnite(0.9), 75);
    }

    function bumpRally() {
      state.rally += 1;
      if (state.rally > state.maxRally) state.maxRally = state.rally;
    }

    function computePose(f, overrideSwingU = null) {
      const d = f.dir;
      const lunge = f.lungeExtend;
      const bob = f.state === 'idle' ? Math.abs(Math.sin(f.stepPhase)) * 3.2 : 0;
      const breath = f.state === 'idle' ? Math.sin(state.time * 3.2 + f.id * 1.7) * 1.2 : 0;
      let lean = d * lunge * 0.24;
      if (f.state === 'parryActive') lean = -d * 0.08;
      else if (f.state === 'forceStart') lean = d * (0.08 + f.forceCharge * 0.12);
      else if (f.state === 'forceRec') lean = -d * 0.12;
      else if (f.state === 'stagger') lean = -d * 0.3;
      else if (f.state === 'pushed') lean = -d * 0.42;
      else if (f.state === 'hit') lean = -d * 0.46;

      const hipX = d * lunge * 17;
      const hipY = -43 + Math.max(0, lunge) * 10 - bob + breath * 0.4;
      const shX = hipX + Math.sin(lean) * 34;
      const shY = hipY - Math.cos(lean) * 34;
      const headX = shX + d * 2.5;
      const headY = shY - 15.5;

      let handX = shX + d * (24 + lunge * 22 - f.guardLift * 4);
      let handY = shY + (9 - f.guardLift * 14);
      let bladeAng = f.bladeAng;

      if (f.state === 'slashStart') {
        handX = shX - d * 10;
        handY = shY - 18;
      } else if (f.state === 'slashActive') {
        const u = overrideSwingU !== null ? overrideSwingU : clamp(1 - f.stateTimer / Math.max(0.001, f.stateDur), 0, 1);
        const eased = 1 - Math.pow(1 - u, 3);
        bladeAng = lerp(-2.38, 0.56, eased);
        handX = shX + d * lerp(4, 42, eased);
        handY = shY + lerp(-16, 12, eased);
      } else if (f.state === 'forceStart' || f.state === 'forceRec') {
        handX = shX - d * 22;
        handY = shY + 12;
      } else if (f.state === 'stagger') {
        handX = shX + d * 8;
        handY = shY - 18;
      } else if (f.state === 'pushed') {
        handX = shX + d * 16;
        handY = shY - 6;
      }

      const bladeLen = (f.isRiposte && f.state === 'slashActive' ? 114 : 96) * f.bladeIgnite;
      const hx = handX + d * Math.cos(bladeAng) * 9;
      const hy = handY + Math.sin(bladeAng) * 9;
      const tx = hx + d * Math.cos(bladeAng) * bladeLen;
      const ty = hy + Math.sin(bladeAng) * bladeLen;
      return { lean, hipX, hipY, shX, shY, headX, headY, handX, handY, bladeAng, bladeLen, hx, hy, tx, ty };
    }

    function pushTrailSample(f, u = null) {
      if (f.bladeIgnite < 0.35) return;
      const p = computePose(f, u);
      const isGold = f.isRiposte && (f.state === 'slashActive' || f.state === 'slashStart');
      f.trail.push({
        hx: f.x + p.hx,
        hy: f.yOff + p.hy,
        tx: f.x + p.tx,
        ty: f.yOff + p.ty,
        life: f.state === 'slashActive' ? 0.19 : 0.085,
        maxLife: f.state === 'slashActive' ? 0.19 : 0.085,
        color: isGold ? PAL.gold : f.color,
        pale: isGold ? PAL.goldPale : f.pale,
        strong: f.state === 'slashActive',
      });
      if (f.trail.length > 30) f.trail.shift();
    }

    // ---- Combat Actions & Resolution ----
    function queueAction(f, act) {
      if (state.phase !== 'fight') return;
      if (f.state === 'idle' && state.hitStop <= 0) {
        execAction(f, act);
      } else {
        f.bufferedAction = act;
        f.bufferTimer = BUFFER_DUR;
      }
    }

    function execAction(f, act) {
      if (f.state !== 'idle') return;
      if (act === 'slash') {
        const riposte = f.riposteWindow > 0;
        f.isRiposte = riposte;
        f.riposteWindow = 0;
        f.state = 'slashStart';
        f.stateDur = riposte ? RIPOSTE_START : SLASH_START;
        f.stateTimer = f.stateDur;
        f.prevSwingU = 0;
        f.bladeAng = -2.35;
        playSwing(riposte);
        spawnSplash(f.x, 6, f.dir, 1.25);
        if (riposte) {
          f.ripostes += 1;
          addCallout('瞬斩反击!', f.x + f.dir * 26, -132, PAL.gold, 0.85, 19);
        }
      } else if (act === 'parry') {
        f.state = 'parryActive';
        f.stateDur = PARRY_ACTIVE;
        f.stateTimer = PARRY_ACTIVE;
        f.vx *= 0.2;
        playParryRaise();
      } else if (act === 'force') {
        if (f.forceCd > 0) return;
        f.forceCd = FORCE_COOLDOWN;
        f.state = 'forceStart';
        f.stateDur = FORCE_START;
        f.stateTimer = FORCE_START;
        f.forceCharge = 0;
        f.vx *= 0.25;
        playForceCharge();
        spawnRing(f.x + f.dir * 34, -76, 46, PAL.violetBright, 0.2, 2.2);
      }
    }

    function spawnForceWave(f) {
      const originX = f.x + f.dir * 20;
      forceWaves.push({
        ownerId: f.id,
        dir: f.dir,
        ownerStartX: f.x,
        originX,
        headX: originX + f.dir * 26,
        maxReach: FORCE_REACH,
        speed: 1760,
        life: 0.34,
        maxLife: 0.34,
        hitDone: false,
        cancelled: false,
      });
      f.vx = -f.dir * 165;
      playForceBlast();
      addShake(6.5, f.dir * 6, 0);
      spawnRing(originX + f.dir * 10, -76, 62, PAL.violetBright, 0.26, 3.2);
      spawnSplash(f.x + f.dir * 30, 8, -f.dir, 1.35);
      // Push nearby rain streaks outward for tactile atmosphere
      const sx = toX(originX);
      for (const r of rain) {
        if (Math.abs(r.x - sx) < 180 && r.y > viewMap.floorY - 220) {
          r.vx += f.dir * 520;
        }
      }
    }

    function handleParrySuccess(attacker, defender) {
      defender.parries += 1;
      bumpRally();
      defender.state = 'idle';
      defender.stateTimer = 0;
      defender.riposteWindow = RIPOSTE_WINDOW;
      defender.vx = -attacker.dir * 55;
      attacker.state = 'stagger';
      attacker.stateDur = STAGGER_DUR;
      attacker.stateTimer = STAGGER_DUR;
      attacker.isRiposte = false;
      attacker.vx = -attacker.dir * 255;

      const midX = (attacker.x + defender.x) * 0.5;
      state.hitStop = PARRY_HITSTOP;
      state.lightningFlash = Math.max(state.lightningFlash, 0.42);
      addShake(11, defender.dir * 7, -2);
      spawnSparks(midX, -80, 28, PAL.white, 390);
      spawnSparks(midX, -80, 18, PAL.gold, 310);
      spawnSparks(midX, -80, 10, attacker.color, 250);
      spawnRing(midX, -80, 96, PAL.white, 0.28, 4.5);
      spawnRing(midX, -80, 68, PAL.gold, 0.34, 2.8);
      playParryClash();
      addCallout('PARRY! 完美招架!', midX, -150, PAL.gold, 1.0, 20);
      addCallout('硬直!', attacker.x, -124, PAL.crimsonPale, 0.78, 16);
    }

    function handleSaberClash(a, b) {
      state.clashes += 1;
      bumpRally();
      const midX = (a.x + b.x) * 0.5;
      for (const f of [a, b]) {
        f.state = 'slashRec';
        f.stateDur = 0.19;
        f.stateTimer = 0.19;
        f.isRiposte = false;
        f.vx = -f.dir * 320;
      }
      state.hitStop = 0.125;
      state.clashFlash = 1.0;
      state.lightningFlash = 1.0;
      addShake(14, 0, -4);
      spawnLightningBolt(toX(midX), viewMap.floorY + 12, 3);
      spawnSparks(midX, -78, 30, PAL.white, 430);
      spawnSparks(midX, -78, 16, PAL.cyan, 340);
      spawnSparks(midX, -78, 16, PAL.crimson, 340);
      spawnRing(midX, -78, 130, PAL.white, 0.34, 5);
      spawnRing(midX, -78, 92, PAL.cyanPale, 0.28, 2.5);
      playSaberClash();
      addCallout('CLASH! 光刃相交!', midX, -156, PAL.white, 1.05, 22);
    }

    function handleForceClash(w1, w2) {
      w1.cancelled = true;
      w2.cancelled = true;
      bumpRally();
      const midX = (w1.headX + w2.headX) * 0.5;
      state.hitStop = 0.08;
      state.lightningFlash = Math.max(state.lightningFlash, 0.35);
      addShake(10, 0, 0);
      spawnRing(midX, -76, 118, PAL.violetBright, 0.34, 4.5);
      spawnSparks(midX, -76, 22, PAL.violetBright, 320);
      spawnSparks(midX, -76, 10, PAL.white, 260);
      playForceBlast();
      addCallout('原力对冲!', midX, -148, PAL.violetBright, 0.95, 20);
    }

    function handleForceHit(w, attacker, victim) {
      w.hitDone = true;
      const brokeParry = victim.state === 'parryActive';
      const interrupted = victim.state === 'forceStart';
      attacker.forceHits += 1;
      const dur = brokeParry ? PUSH_BREAK_DUR : PUSH_DUR;
      const dist = brokeParry ? PUSH_BREAK_DIST : PUSH_DIST;
      const v0 = (dist * PUSH_DAMP) / (1 - Math.exp(-PUSH_DAMP * dur));

      victim.state = 'pushed';
      victim.stateDur = dur;
      victim.stateTimer = dur;
      victim.vx = w.dir * v0;
      victim.isRiposte = false;
      victim.riposteWindow = 0;
      victim.fallUnlocked = true;
      victim.hitFlash = 0.85;
      // Whip cloak violently backward
      for (let i = 1; i < CLOAK_NODES; i++) {
        victim.cloak[i].x += w.dir * (10 + i * 5);
        victim.cloak[i].y -= i * 2.5;
      }

      spawnSparks(victim.x - w.dir * 12, -74, brokeParry ? 24 : 16, PAL.violetBright, 330, w.dir * 140);
      spawnRing(victim.x, -74, brokeParry ? 92 : 68, PAL.violetBright, 0.28, 3.6);
      spawnSplash(victim.x, 10, -w.dir, 1.5);

      if (brokeParry) {
        attacker.guardBreaks += 1;
        state.hitStop = 0.105;
        addShake(11.5, w.dir * 11, 0);
        spawnShards(victim.x - w.dir * 14, -76, w.dir, victim.pale, 14);
        playGuardBreak();
        addCallout('GUARD BREAK! 破防!', victim.x, -148, PAL.violetBright, 1.0, 20);
      } else {
        state.hitStop = 0.062;
        addShake(8.5, w.dir * 9, 0);
        addCallout(interrupted ? '打断震退!' : '原力震退!', victim.x, -138, PAL.violetBright, 0.82, 17);
      }
    }

    function finishRound(attacker, title, sub, koType, hitStop, timeScale) {
      attacker.score += 1;
      state.roundWinner = attacker.id;
      state.koType = koType;
      state.bannerTitle = title;
      state.bannerSub = sub;
      state.phase = 'touch';
      state.touchSimTick = ctx.getSimTick ? ctx.getSimTick() : 0;
      state.touchTimer = ROUND_RESET_DUR;
      state.hitStop = hitStop;
      state.timeScale = timeScale;
      ctx.reportScore(Math.max(state.p1.score, state.p2.score));
      updateHud();
    }

    function scoreSlashKO(attacker, defender) {
      const interruptedForce = defender.state === 'forceStart';
      defender.state = 'hit';
      defender.stateTimer = 1.4;
      defender.hitFlash = 1;
      defender.vx = attacker.dir * 260;
      defender.riposteWindow = 0;
      defender.fallUnlocked = false;
      const hitX = defender.x - attacker.dir * 10;
      const cutColor = attacker.isRiposte ? PAL.gold : attacker.color;
      slashScar = { lx: hitX, lyOff: -66, dir: attacker.dir, color: cutColor, life: 1.15, maxLife: 1.15 };
      spawnSparks(hitX, -70, 32, cutColor, 380, attacker.dir * 110);
      spawnSparks(hitX, -70, 18, PAL.white, 290, attacker.dir * 60);
      spawnRing(hitX, -70, 118, cutColor, 0.34, 4.5);
      state.lightningFlash = Math.max(state.lightningFlash, attacker.isRiposte ? 0.65 : 0.32);
      if (attacker.isRiposte) spawnLightningBolt(toX(hitX), viewMap.floorY, 2);
      addShake(attacker.isRiposte ? 14 : 11, attacker.dir * 12, 2);
      playKillSlash(attacker.isRiposte);
      const title = attacker.isRiposte
        ? 'RIPOSTE! 瞬斩反杀!'
        : interruptedForce
          ? 'COUNTER! 斩断蓄力!'
          : 'SLASH KO! 一击必杀!';
      addCallout(attacker.isRiposte ? '瞬斩反杀!' : interruptedForce ? '破招必杀!' : '一击必杀!', hitX, -150, cutColor, 1.25, 22);
      finishRound(attacker, title, `${attacker.name} 得一分 (${state.p1.score} : ${state.p2.score})`, 'slash', 0.135, 0.24);
    }

    function scoreRingOut(attacker, victim) {
      attacker.ringOuts += 1;
      victim.state = 'falling';
      victim.fallUnlocked = true;
      victim.vy = -125;
      victim.vx = (victim.x < CENTER_X ? -1 : 1) * Math.max(190, Math.abs(victim.vx) * 0.62);
      victim.fallAngle = 0;
      victim.fallSpin = (victim.x < CENTER_X ? -1 : 1) * 5.4;
      const edgeX = victim.x < CENTER_X ? BRIDGE_LEFT : BRIDGE_RIGHT;
      spawnSparks(edgeX, -12, 20, PAL.violetBright, 260);
      spawnSplash(edgeX, 12, victim.x < CENTER_X ? 1 : -1, 1.5);
      state.lightningFlash = Math.max(state.lightningFlash, 0.45);
      addShake(10, victim.x < CENTER_X ? -9 : 9, 4);
      playRingOut();
      addCallout('深渊坠落!', clamp(edgeX, 160, 840), -135, PAL.violetBright, 1.25, 24);
      finishRound(attacker, 'RING OUT! 深渊坠落!', `${attacker.name} 原力坠渊 (${state.p1.score} : ${state.p2.score})`, 'ringout', 0.08, 0.72);
    }

    // ---- Update Loop ----
    function updateCloak(f, dt) {
      const p = computePose(f);
      const ax = f.x + p.shX - f.dir * 3;
      const ay = f.yOff + p.shY + 3;
      const nodes = f.cloak;
      nodes[0].x = ax;
      nodes[0].y = ay;
      let waveWind = 0;
      for (const w of forceWaves) {
        if (!w.cancelled && Math.abs(w.headX - f.x) < 130) waveWind += w.dir * 420;
      }
      const wind = -72 + waveWind - f.vx * 0.55;
      for (let i = 1; i < CLOAK_NODES; i++) {
        const flutter = Math.sin(state.time * 10 + i * 1.15 + f.id * 2) * (16 + i * 6);
        nodes[i].x += (wind + flutter) * dt;
        nodes[i].y += (f.state === 'falling' ? -180 : 210) * dt;
      }
      for (let iter = 0; iter < 2; iter++) {
        for (let i = 1; i < CLOAK_NODES; i++) {
          const prev = nodes[i - 1];
          const cur = nodes[i];
          const dx = cur.x - prev.x;
          const dy = cur.y - prev.y;
          const dist = Math.hypot(dx, dy) || 0.001;
          const diff = (dist - CLOAK_SEG) / dist;
          cur.x -= dx * diff;
          cur.y -= dy * diff;
        }
      }
    }

    function updateDuelist(f, dt, leftCode, rightCode) {
      f.riposteWindow = Math.max(0, f.riposteWindow - dt);
      f.forceCd = Math.max(0, f.forceCd - dt);
      f.hitFlash = Math.max(0, f.hitFlash - dt * 2.4);
      if (f.bufferTimer > 0) {
        f.bufferTimer -= dt;
        if (f.bufferTimer <= 0) f.bufferedAction = null;
      }
      const targetIgnite = f.state === 'falling' ? Math.max(0.25, f.bladeIgnite - dt * 1.1) : 1;
      if (state.phase !== 'intro') f.bladeIgnite = lerp(f.bladeIgnite, targetIgnite, clamp(dt * 18, 0, 1));

      // Decay blade trail
      for (let i = f.trail.length - 1; i >= 0; i--) {
        f.trail[i].life -= dt;
        if (f.trail[i].life <= 0) f.trail.splice(i, 1);
      }

      if (f.state === 'falling') {
        f.vy += 1280 * dt;
        f.x += f.vx * dt;
        f.yOff += f.vy * dt;
        f.fallAngle += f.fallSpin * dt;
        updateCloak(f, dt);
        f.bladeSeg = null;
        return;
      }

      if (f.state === 'idle') {
        f.fallUnlocked = false;
        if (f.bufferedAction && state.phase === 'fight') {
          const act = f.bufferedAction;
          f.bufferedAction = null;
          f.bufferTimer = 0;
          execAction(f, act);
        }
      }

      if (f.state === 'idle') {
        let moveDir = 0;
        if (state.phase === 'fight') {
          const ml = heldKeys.has(leftCode);
          const mr = heldKeys.has(rightCode);
          if (ml && !mr) moveDir = -1;
          else if (mr && !ml) moveDir = 1;
        }
        if (moveDir !== 0) {
          const spd = moveDir === f.dir ? 255 : 276;
          f.vx = lerp(f.vx, moveDir * spd, clamp(dt * 20, 0, 1));
          const prev = Math.sin(f.stepPhase);
          f.stepPhase += dt * 13.5;
          if (prev < 0 && Math.sin(f.stepPhase) >= 0) {
            spawnSplash(f.x, 4, moveDir, 0.9);
            spawnRipple(f.x, 12);
            playFootstep();
          }
          if (Math.abs(f.vx) > 190) pushTrailSample(f);
        } else {
          f.vx *= Math.pow(0.0008, dt);
        }
        f.lungeExtend = lerp(f.lungeExtend, 0, clamp(dt * 15, 0, 1));
        f.guardLift = lerp(f.guardLift, 0, clamp(dt * 15, 0, 1));
        f.forceCharge = lerp(f.forceCharge, 0, clamp(dt * 16, 0, 1));
        f.bladeAng = lerp(f.bladeAng, -0.42 + Math.sin(state.time * 2.8 + f.id) * 0.03, clamp(dt * 14, 0, 1));
      } else {
        f.stateTimer -= dt;
        if (f.state === 'slashStart') {
          f.vx *= Math.pow(0.03, dt);
          f.lungeExtend = lerp(f.lungeExtend, -0.26, clamp(dt * 28, 0, 1));
          f.bladeAng = lerp(f.bladeAng, -2.38, clamp(dt * 32, 0, 1));
          pushTrailSample(f);
          if (f.stateTimer <= 0) {
            f.state = 'slashActive';
            f.stateDur = SLASH_ACTIVE;
            f.stateTimer = SLASH_ACTIVE;
            f.slashStartedAt = state.time;
            f.prevSwingU = 0;
            f.vx = f.dir * (f.isRiposte ? 655 : 555);
          }
        } else if (f.state === 'slashActive') {
          f.vx *= Math.pow(0.045, dt);
          f.lungeExtend = lerp(f.lungeExtend, 1, clamp(dt * 36, 0, 1));
          const u = clamp(1 - Math.max(0, f.stateTimer) / SLASH_ACTIVE, 0, 1);
          for (let k = 1; k <= 3; k++) pushTrailSample(f, lerp(f.prevSwingU, u, k / 3));
          f.prevSwingU = u;
          f.bladeAng = lerp(-2.38, 0.56, 1 - Math.pow(1 - u, 3));
          if (Math.random() < 0.75) spawnSplash(f.x - f.dir * 14, 1, f.dir, 0.75);
          if (f.stateTimer <= 0) {
            f.state = 'slashRec';
            f.stateDur = SLASH_REC;
            f.stateTimer = SLASH_REC;
          }
        } else if (f.state === 'slashRec') {
          f.vx *= Math.pow(0.008, dt);
          f.lungeExtend = lerp(f.lungeExtend, 0.22, clamp(dt * 8, 0, 1));
          f.bladeAng = lerp(f.bladeAng, 0.68, clamp(dt * 12, 0, 1));
          if (f.stateTimer <= 0) {
            f.state = 'idle';
            f.isRiposte = false;
          }
        } else if (f.state === 'parryActive') {
          f.vx *= Math.pow(0.015, dt);
          f.guardLift = lerp(f.guardLift, 1, clamp(dt * 34, 0, 1));
          f.lungeExtend = lerp(f.lungeExtend, -0.05, clamp(dt * 20, 0, 1));
          f.bladeAng = lerp(f.bladeAng, -1.22, clamp(dt * 34, 0, 1));
          if (f.stateTimer <= 0) {
            f.state = 'parryRec';
            f.stateDur = PARRY_REC;
            f.stateTimer = PARRY_REC;
          }
        } else if (f.state === 'parryRec') {
          f.vx *= Math.pow(0.02, dt);
          f.guardLift = lerp(f.guardLift, 0.2, clamp(dt * 9, 0, 1));
          f.bladeAng = lerp(f.bladeAng, 0.45, clamp(dt * 12, 0, 1));
          if (f.stateTimer <= 0) f.state = 'idle';
        } else if (f.state === 'forceStart') {
          f.vx *= Math.pow(0.02, dt);
          f.forceCharge = clamp(1 - f.stateTimer / FORCE_START, 0, 1);
          f.bladeAng = lerp(f.bladeAng, -2.55, clamp(dt * 18, 0, 1));
          f.lungeExtend = lerp(f.lungeExtend, -0.1, clamp(dt * 18, 0, 1));
          if (f.stateTimer <= 0) {
            spawnForceWave(f);
            f.state = 'forceRec';
            f.stateDur = FORCE_REC;
            f.stateTimer = FORCE_REC;
            f.forceCharge = 0;
          }
        } else if (f.state === 'forceRec') {
          f.vx *= Math.pow(0.01, dt);
          f.bladeAng = lerp(f.bladeAng, -2.2, clamp(dt * 10, 0, 1));
          if (f.stateTimer <= 0) f.state = 'idle';
        } else if (f.state === 'stagger') {
          f.vx *= Math.pow(0.035, dt);
          f.lungeExtend = lerp(f.lungeExtend, -0.34, clamp(dt * 14, 0, 1));
          f.guardLift = lerp(f.guardLift, 0, clamp(dt * 14, 0, 1));
          f.bladeAng = lerp(f.bladeAng, -1.92, clamp(dt * 14, 0, 1));
          if (f.stateTimer <= 0) f.state = 'idle';
        } else if (f.state === 'pushed') {
          f.vx *= Math.exp(-PUSH_DAMP * dt);
          f.lungeExtend = lerp(f.lungeExtend, -0.45, clamp(dt * 16, 0, 1));
          f.guardLift = lerp(f.guardLift, 0, clamp(dt * 16, 0, 1));
          f.bladeAng = lerp(f.bladeAng, -1.55, clamp(dt * 14, 0, 1));
          if (Math.abs(f.vx) > 220 && Math.random() < 0.8) spawnSplash(f.x, 2, -f.dir, 1.15);
          if (f.stateTimer <= 0) {
            if (f.x < BRIDGE_LEFT - 2 || f.x > BRIDGE_RIGHT + 2) {
              f.stateTimer = 0.1;
            } else {
              f.state = 'idle';
              f.fallUnlocked = false;
            }
          }
        } else if (f.state === 'hit') {
          f.vx *= Math.pow(0.025, dt);
          f.lungeExtend = lerp(f.lungeExtend, -0.42, clamp(dt * 10, 0, 1));
          f.bladeAng = lerp(f.bladeAng, 0.95, clamp(dt * 10, 0, 1));
        }
      }

      f.x += f.vx * dt;
      if (!f.fallUnlocked) {
        f.x = clamp(f.x, BRIDGE_LEFT + EDGE_PAD, BRIDGE_RIGHT - EDGE_PAD);
      }
      updateCloak(f, dt);
      if (f.bladeIgnite > 0.25) {
        const p = computePose(f);
        f.bladeSeg = {
          x1: toX(f.x + p.hx),
          y1: toY(f.yOff + p.hy),
          x2: toX(f.x + p.tx),
          y2: toY(f.yOff + p.ty),
          color: (f.riposteWindow > 0 || (f.isRiposte && f.state === 'slashActive')) ? PAL.gold : f.color,
        };
      } else {
        f.bladeSeg = null;
      }
    }

    function segHitDistSq(px, py, x1, y1, x2, y2) {
      const dx = x2 - x1;
      const dy = y2 - y1;
      const lenSq = dx * dx + dy * dy || 1;
      const t = clamp(((px - x1) * dx + (py - y1) * dy) / lenSq, 0, 1);
      const cx = x1 + dx * t;
      const cy = y1 + dy * t;
      return (px - cx) * (px - cx) + (py - cy) * (py - cy);
    }

    function resolveCombat() {
      const { p1, p2 } = state;
      if (p1.fallUnlocked && p1.x < BRIDGE_LEFT - 2) return scoreRingOut(p2, p1);
      if (p2.fallUnlocked && p2.x > BRIDGE_RIGHT + 2) return scoreRingOut(p1, p2);

      const d = p2.x - p1.x;
      const p1Act = p1.state === 'slashActive';
      const p2Act = p2.state === 'slashActive';
      const p1Reach = p1.isRiposte ? RIPOSTE_REACH : SLASH_REACH;
      const p2Reach = p2.isRiposte ? RIPOSTE_REACH : SLASH_REACH;

      if (p1Act && p2Act && d <= Math.max(p1Reach, p2Reach) + 22) {
        const diff = p1.slashStartedAt - p2.slashStartedAt;
        if (Math.abs(diff) < CLASH_WINDOW) return handleSaberClash(p1, p2);
        if (diff < 0 && d <= p1Reach) return scoreSlashKO(p1, p2);
        if (diff > 0 && d <= p2Reach) return scoreSlashKO(p2, p1);
      }
      if (p1Act) {
        if (p2.state === 'parryActive' && d <= PARRY_CATCH) return handleParrySuccess(p1, p2);
        if (d <= p1Reach) return scoreSlashKO(p1, p2);
      }
      if (p2Act) {
        if (p1.state === 'parryActive' && d <= PARRY_CATCH) return handleParrySuccess(p2, p1);
        if (d <= p2Reach) return scoreSlashKO(p2, p1);
      }

      // Active Force Push waves (clash or hit)
      if (forceWaves.length >= 2) {
        for (let i = 0; i < forceWaves.length; i++) {
          const a = forceWaves[i];
          if (a.cancelled || a.hitDone) continue;
          for (let j = i + 1; j < forceWaves.length; j++) {
            const b = forceWaves[j];
            if (b.cancelled || b.hitDone || a.ownerId === b.ownerId) continue;
            const left = a.dir > 0 ? a : b;
            const right = a.dir > 0 ? b : a;
            if (left.headX + 16 >= right.headX - 16) handleForceClash(a, b);
          }
        }
      }
      for (const w of forceWaves) {
        if (w.cancelled || w.hitDone) continue;
        const attacker = w.ownerId === 1 ? p1 : p2;
        const victim = w.ownerId === 1 ? p2 : p1;
        const distFromOwner = (victim.x - w.ownerStartX) * w.dir;
        const headDist = (w.headX - w.ownerStartX) * w.dir;
        if (distFromOwner >= -10 && distFromOwner <= FORCE_REACH && headDist >= distFromOwner - 14) {
          handleForceHit(w, attacker, victim);
        }
      }
    }

    function update(rawDt) {
      if (getTargetScore() !== lastKnownTarget) updateHud();
      state.time += rawDt;
      updateAmbience();

      // Lightning & ambient storm
      state.lightningFlash = Math.max(0, state.lightningFlash - rawDt * 3.1);
      state.clashFlash = Math.max(0, state.clashFlash - rawDt * 5.2);
      state.nextLightning -= rawDt;
      if (state.nextLightning <= 0) {
        state.nextLightning = 4.2 + Math.random() * 5.6;
        state.lightningFlash = Math.max(state.lightningFlash, 0.28 + Math.random() * 0.28);
        spawnLightningBolt(W * (0.12 + Math.random() * 0.76), viewMap.floorY * (0.55 + Math.random() * 0.4), 2);
        ctx.setTimeout(() => playThunder(0.45 + Math.random() * 0.35), 140);
      }
      for (let i = lightningBolts.length - 1; i >= 0; i--) {
        lightningBolts[i].life -= rawDt;
        if (lightningBolts[i].life <= 0) lightningBolts.splice(i, 1);
      }
      for (const cb of cloudBands) {
        cb.u += cb.spd * rawDt;
        if (cb.u > 1.3) cb.u = -0.3;
      }

      // Directional shake decay
      state.shake = Math.max(0, state.shake - rawDt * 38);
      state.shakeKickX *= Math.pow(0.0005, rawDt);
      state.shakeKickY *= Math.pow(0.0005, rawDt);

      const envScale = state.hitStop > 0 ? 0.16 : state.phase === 'touch' ? state.timeScale : 1;
      const fxDt = rawDt * envScale;
      const bLeftPx = toX(BRIDGE_LEFT);
      const bRightPx = toX(BRIDGE_RIGHT);
      const fy = viewMap.floorY;
      const segs = [state.p1.bladeSeg, state.p2.bladeSeg].filter(Boolean);

      // Rain streaks + wet-floor ripples + sizzling blade collision
      for (let i = 0; i < rain.length; i++) {
        const r = rain[i];
        r.x += r.vx * fxDt;
        r.y += r.vy * fxDt;
        r.vx = lerp(r.vx, -r.vy * (r.near ? 0.185 : 0.16), clamp(rawDt * 4, 0, 1));
        if (r.near && state.phase !== 'matchover') {
          let sizzled = false;
          for (const seg of segs) {
            if (segHitDistSq(r.x, r.y, seg.x1, seg.y1, seg.x2, seg.y2) < 42) {
              const lx = (r.x - viewMap.ox) / viewMap.scale;
              const lyOff = (r.y - fy) / viewMap.scale;
              spawnSizzlePop(lx, lyOff, seg.color);
              playSizzle();
              rain[i] = makeRainDrop(false);
              sizzled = true;
              break;
            }
          }
          if (sizzled) continue;
        }
        if (r.near && r.y >= fy && r.y <= fy + 24 && r.x >= bLeftPx && r.x <= bRightPx) {
          const lx = (r.x - viewMap.ox) / viewMap.scale;
          if (Math.random() < 0.42) spawnRipple(lx, 8 + Math.random() * 10);
          if (Math.random() < 0.28) spawnSplash(lx, 1, 0, 0.45);
          rain[i] = makeRainDrop(false);
          continue;
        }
        if (r.y > H + 30 || r.x < -80 || r.x > W + 280) rain[i] = makeRainDrop(false);
      }

      // Particles
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.lx += s.vx * fxDt;
        s.lyOff += s.vy * fxDt;
        s.vy += 460 * fxDt;
        s.life -= fxDt;
        if (s.life <= 0) sparks.splice(i, 1);
      }
      for (let i = splashes.length - 1; i >= 0; i--) {
        const s = splashes[i];
        s.lx += s.vx * fxDt;
        s.lyOff += s.vy * fxDt;
        s.vy += 420 * fxDt;
        s.life -= fxDt;
        if (s.life <= 0) splashes.splice(i, 1);
      }
      for (let i = steam.length - 1; i >= 0; i--) {
        const st = steam[i];
        st.lx += st.vx * rawDt;
        st.lyOff += st.vy * rawDt;
        st.r += 9 * rawDt;
        st.life -= rawDt;
        if (st.life <= 0) steam.splice(i, 1);
      }
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i];
        rp.life -= rawDt;
        rp.r = lerp(rp.maxR, 1.5, clamp(rp.life / rp.maxLife, 0, 1));
        if (rp.life <= 0) ripples.splice(i, 1);
      }
      for (let i = shockRings.length - 1; i >= 0; i--) {
        const sr = shockRings[i];
        sr.life -= rawDt;
        const u = 1 - clamp(sr.life / sr.maxLife, 0, 1);
        sr.r = lerp(6, sr.maxR, 1 - Math.pow(1 - u, 3));
        if (sr.life <= 0) shockRings.splice(i, 1);
      }
      for (let i = shards.length - 1; i >= 0; i--) {
        const sh = shards[i];
        sh.lx += sh.vx * fxDt;
        sh.lyOff += sh.vy * fxDt;
        sh.vy += 520 * fxDt;
        sh.ang += sh.spin * fxDt;
        sh.life -= fxDt;
        if (sh.life <= 0) shards.splice(i, 1);
      }
      for (let i = callouts.length - 1; i >= 0; i--) {
        callouts[i].lyOff -= 24 * rawDt;
        callouts[i].life -= rawDt;
        if (callouts[i].life <= 0) callouts.splice(i, 1);
      }
      if (slashScar) {
        slashScar.life -= rawDt;
        if (slashScar.life <= 0) slashScar = null;
      }

      if (state.hitStop > 0) {
        state.hitStop -= rawDt;
        return;
      }

      if (state.phase === 'intro') {
        state.introTimer -= rawDt;
        const ig = clamp(1 - (state.introTimer - 0.16) / 0.56, 0, 1);
        state.p1.bladeIgnite = ig;
        state.p2.bladeIgnite = ig;
        updateDuelist(state.p1, rawDt, '__none', '__none');
        updateDuelist(state.p2, rawDt, '__none', '__none');
        if (state.introTimer <= 0) {
          state.phase = 'fight';
          state.p1.bladeIgnite = 1;
          state.p2.bladeIgnite = 1;
          addCallout('DUEL! 出刃!', CENTER_X, -172, PAL.white, 0.72, 22);
          playTone(580, 0.14, 'triangle', 0.18, 920);
        }
        return;
      }

      if (state.phase === 'fight') {
        for (let i = forceWaves.length - 1; i >= 0; i--) {
          const w = forceWaves[i];
          if (!w.cancelled) {
            const moved = (w.headX - w.ownerStartX) * w.dir;
            if (moved < w.maxReach) w.headX += w.dir * w.speed * rawDt;
          }
          w.life -= rawDt;
          if (w.life <= 0) forceWaves.splice(i, 1);
        }
        updateDuelist(state.p1, rawDt, 'KeyA', 'KeyD');
        updateDuelist(state.p2, rawDt, 'ArrowLeft', 'ArrowRight');

        // Keep duelists from passing through each other (unless one is falling)
        if (state.p1.state !== 'falling' && state.p2.state !== 'falling') {
          const gap = state.p2.x - state.p1.x;
          if (gap < MIN_SEPARATION) {
            const mid = (state.p1.x + state.p2.x) * 0.5;
            if (!state.p1.fallUnlocked) state.p1.x = Math.max(BRIDGE_LEFT + EDGE_PAD, mid - MIN_SEPARATION * 0.5);
            if (!state.p2.fallUnlocked) state.p2.x = Math.min(BRIDGE_RIGHT - EDGE_PAD, state.p1.x + MIN_SEPARATION);
            if (!state.p1.fallUnlocked && state.p2.x - state.p1.x < MIN_SEPARATION) {
              state.p1.x = state.p2.x - MIN_SEPARATION;
            }
          }
        }
        resolveCombat();
      } else if (state.phase === 'touch') {
        state.timeScale = lerp(state.timeScale, state.koType === 'ringout' ? 1.0 : 0.68, clamp(rawDt * 2.1, 0, 1));
        const sdt = rawDt * state.timeScale;
        for (let i = forceWaves.length - 1; i >= 0; i--) {
          forceWaves[i].life -= rawDt;
          if (forceWaves[i].life <= 0) forceWaves.splice(i, 1);
        }
        updateDuelist(state.p1, sdt, '__none', '__none');
        updateDuelist(state.p2, sdt, '__none', '__none');
        state.touchTimer -= rawDt;
        if (state.touchTimer <= 0) {
          const target = getTargetScore();
          if (state.p1.score >= target || state.p2.score >= target) {
            state.phase = 'matchover';
            state.matchOverLock = 0.45;
            state.winner = state.p1.score >= target ? 1 : 2;
            ctx.reportState('won');
            ctx.reportScore(Math.max(state.p1.score, state.p2.score));
            ctx.audio.sfx('win', 'default');
          } else {
            resetRound();
          }
        }
      } else if (state.phase === 'matchover') {
        state.matchOverLock = Math.max(0, state.matchOverLock - rawDt);
        updateDuelist(state.p1, rawDt * 0.45, '__none', '__none');
        updateDuelist(state.p2, rawDt * 0.45, '__none', '__none');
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

    function drawBackdrop() {
      const fy = viewMap.floorY;
      const fl = state.lightningFlash;
      const sky = c.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, PAL.skyTop);
      sky.addColorStop(0.45, PAL.skyMid);
      sky.addColorStop(0.7, PAL.skyLow);
      sky.addColorStop(0.86, '#070b14');
      sky.addColorStop(1, PAL.void);
      c.fillStyle = sky;
      c.fillRect(-24, -24, W + 48, H + 48);

      // Lightning illumination wash (dramatic silhouette flash on clash!)
      if (fl > 0.01) {
        c.fillStyle = `rgba(210, 232, 255, ${clamp(fl * (state.clashFlash > 0.2 ? 0.52 : 0.26), 0, 0.58)})`;
        c.fillRect(-24, -24, W + 48, H + 48);
      }

      // Subtle storm clouds
      for (const cb of cloudBands) {
        const cx = cb.u * W;
        const cy = cb.v * fy;
        const g = c.createRadialGradient(cx, cy, 4, cx, cy, cb.rx * W);
        g.addColorStop(0, `rgba(110, 145, 195, ${cb.alpha + fl * 0.14})`);
        g.addColorStop(1, 'rgba(11, 15, 25, 0)');
        c.fillStyle = g;
        c.beginPath();
        c.ellipse(cx, cy, cb.rx * W, cb.ry * fy, 0, 0, Math.PI * 2);
        c.fill();
      }

      // Forked lightning bolts
      for (const b of lightningBolts) {
        const a = clamp(b.life / b.maxLife, 0, 1);
        c.save();
        c.globalCompositeOperation = 'lighter';
        c.lineCap = 'round';
        for (const s of b.segs) {
          c.strokeStyle = `rgba(165, 210, 255, ${a * 0.35})`;
          c.lineWidth = s.w * 4.2;
          c.beginPath();
          c.moveTo(s.x0, s.y0);
          c.lineTo(s.x1, s.y1);
          c.stroke();
          c.strokeStyle = `rgba(255, 255, 255, ${a * 0.92})`;
          c.lineWidth = s.w;
          c.stroke();
        }
        c.restore();
      }

      // Distant monolithic citadel towers
      c.fillStyle = '#080d18';
      for (const t of farTowers) {
        const tx = t.u * W;
        const tw = t.w * W;
        const th = t.h * fy;
        const top = fy + 28 - th;
        c.fillRect(tx - tw * 0.5, top, tw, th + 120);
        if (t.spire > 0) {
          c.beginPath();
          c.moveTo(tx - tw * 0.25, top);
          c.lineTo(tx, top - t.spire * fy);
          c.lineTo(tx + tw * 0.25, top);
          c.closePath();
          c.fill();
        }
        if (t.slit) {
          c.fillStyle = t.slitTint;
          c.globalAlpha = 0.22 + fl * 0.2;
          c.fillRect(tx - 1, top + th * t.slitY, 2, Math.min(34, th * 0.24));
          c.globalAlpha = 1;
          c.fillStyle = '#080d18';
        }
      }

      // Midground brutalist obsidian monoliths
      for (const t of midTowers) {
        const tx = t.u * W;
        const tw = t.w * W;
        const th = t.h * fy;
        const top = fy + 40 - th;
        c.fillStyle = '#060a13';
        c.beginPath();
        c.moveTo(tx - tw * 0.52, fy + 160);
        c.lineTo(tx - tw * 0.44 + t.slant * W, top);
        c.lineTo(tx + tw * 0.44, top);
        c.lineTo(tx + tw * 0.52, fy + 160);
        c.closePath();
        c.fill();
        c.strokeStyle = `rgba(148, 185, 235, ${0.06 + fl * 0.28})`;
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(tx - tw * 0.44 + t.slant * W, top);
        c.lineTo(tx - tw * 0.52, fy + 120);
        c.stroke();
      }

      // Misty abyss fog rising behind the bridge
      const mist = c.createLinearGradient(0, fy - 110, 0, H);
      mist.addColorStop(0, 'rgba(20, 32, 52, 0)');
      mist.addColorStop(0.45, `rgba(24, 40, 66, ${0.42 + fl * 0.22})`);
      mist.addColorStop(0.62, 'rgba(10, 16, 28, 0.72)');
      mist.addColorStop(1, 'rgba(3, 5, 10, 0.96)');
      c.fillStyle = mist;
      c.fillRect(0, fy - 110, W, H - fy + 110);

      // Subtle chasm edge ambient aura on left & right abyss
      const chasmL = c.createLinearGradient(0, fy, toX(BRIDGE_LEFT) + 40, fy);
      chasmL.addColorStop(0, 'rgba(2, 4, 9, 0.85)');
      chasmL.addColorStop(1, 'rgba(2, 4, 9, 0)');
      c.fillStyle = chasmL;
      c.fillRect(0, fy - 40, toX(BRIDGE_LEFT) + 40, H - fy + 40);
      const chasmR = c.createLinearGradient(W, fy, toX(BRIDGE_RIGHT) - 40, fy);
      chasmR.addColorStop(0, 'rgba(2, 4, 9, 0.85)');
      chasmR.addColorStop(1, 'rgba(2, 4, 9, 0)');
      c.fillStyle = chasmR;
      c.fillRect(toX(BRIDGE_RIGHT) - 40, fy - 40, W - toX(BRIDGE_RIGHT) + 40, H - fy + 40);
    }

    function drawBridgeBase() {
      const lx = toX(BRIDGE_LEFT);
      const rx = toX(BRIDGE_RIGHT);
      const bw = rx - lx;
      const fy = viewMap.floorY;
      const dh = viewMap.deckH;
      const s = viewMap.scale;

      // Support piers plunging into the void
      for (const px of [toX(220), toX(CENTER_X), toX(780)]) {
        const pw = 24 * s;
        const pg = c.createLinearGradient(px - pw, fy, px + pw, fy);
        pg.addColorStop(0, '#04060c');
        pg.addColorStop(0.5, '#0e1524');
        pg.addColorStop(1, '#04060c');
        c.fillStyle = pg;
        c.fillRect(px - pw * 0.5, fy + 16, pw, H - fy);
      }

      // Sleek beveled obsidian mirror deck
      const deckGrad = c.createLinearGradient(0, fy - 8, 0, fy + dh);
      deckGrad.addColorStop(0, '#121b2d');
      deckGrad.addColorStop(0.14, '#0c1220');
      deckGrad.addColorStop(0.58, '#080c16');
      deckGrad.addColorStop(1, '#04060c');
      c.fillStyle = deckGrad;
      c.beginPath();
      c.moveTo(lx + 8 * s, fy - 8);
      c.lineTo(rx - 8 * s, fy - 8);
      c.lineTo(rx, fy + 4);
      c.lineTo(rx - 14 * s, fy + dh);
      c.lineTo(lx + 14 * s, fy + dh);
      c.lineTo(lx, fy + 4);
      c.closePath();
      c.fill();

      // Subtle architectural seam lines on obsidian slabs
      c.strokeStyle = 'rgba(148, 179, 224, 0.08)';
      c.lineWidth = 1;
      for (let gx = BRIDGE_LEFT + 64; gx < BRIDGE_RIGHT; gx += 64) {
        const sx = toX(gx);
        c.beginPath();
        c.moveTo(sx, fy - 8);
        c.lineTo(sx + (gx - CENTER_X) * 0.035 * s, fy + dh);
        c.stroke();
      }
      c.beginPath();
      c.moveTo(lx + 2, fy + 16);
      c.lineTo(rx - 2, fy + 16);
      c.stroke();

      // Danger zone chevrons at left & right open chasm edges
      const drawDanger = (isLeft, fighter) => {
        const distToEdge = isLeft ? fighter.x - BRIDGE_LEFT : BRIDGE_RIGHT - fighter.x;
        const warn = clamp(1 - distToEdge / DANGER_ZONE, 0, 1);
        const pulse = 0.45 + 0.55 * Math.sin(state.time * (5 + warn * 11));
        const alpha = 0.14 + warn * 0.62 * pulse;
        const zx = isLeft ? lx : toX(BRIDGE_RIGHT - 86);
        const zw = 86 * s;
        const zg = c.createLinearGradient(isLeft ? lx : rx, 0, isLeft ? lx + zw : rx - zw, 0);
        zg.addColorStop(0, `rgba(245, 158, 11, ${alpha})`);
        zg.addColorStop(1, 'rgba(245, 158, 11, 0)');
        c.fillStyle = zg;
        c.fillRect(zx, fy - 7, zw, 22);
        c.strokeStyle = `rgba(251, 191, 36, ${alpha + 0.12})`;
        c.lineWidth = 2;
        for (let i = 0; i < 3; i++) {
          const cx = isLeft ? lx + (14 + i * 20) * s : rx - (14 + i * 20) * s;
          const dir = isLeft ? -1 : 1;
          c.beginPath();
          c.moveTo(cx - dir * 5 * s, fy - 3);
          c.lineTo(cx + dir * 4 * s, fy + 4);
          c.lineTo(cx - dir * 5 * s, fy + 11);
          c.stroke();
        }
        // Crisp glowing lip line
        c.fillStyle = warn > 0.05 ? `rgba(251, 191, 36, ${0.55 + 0.4 * pulse})` : 'rgba(148, 163, 184, 0.35)';
        c.fillRect(isLeft ? lx : rx - 3, fy - 6, 3, 28);
      };
      drawDanger(true, state.p1);
      drawDanger(false, state.p2);

      // Subtle top wet horizon sheen & recessed cyan/crimson center conduit
      const trim = c.createLinearGradient(lx, 0, rx, 0);
      trim.addColorStop(0, 'rgba(245, 158, 11, 0.5)');
      trim.addColorStop(0.22, 'rgba(56, 189, 248, 0.45)');
      trim.addColorStop(0.5, 'rgba(226, 232, 240, 0.5)');
      trim.addColorStop(0.78, 'rgba(239, 68, 68, 0.45)');
      trim.addColorStop(1, 'rgba(245, 158, 11, 0.5)');
      c.strokeStyle = trim;
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(lx + 4, fy - 7);
      c.lineTo(rx - 4, fy - 7);
      c.stroke();

      // Center dueling rune line & spawn ticks
      c.strokeStyle = 'rgba(226, 232, 240, 0.28)';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(toX(CENTER_X), fy - 7);
      c.lineTo(toX(CENTER_X), fy + 16);
      c.stroke();
      for (const [mx, col] of [[P1_SPAWN, PAL.cyan], [P2_SPAWN, PAL.crimson]]) {
        c.strokeStyle = col;
        c.globalAlpha = 0.42;
        c.beginPath();
        c.moveTo(toX(mx), fy - 6);
        c.lineTo(toX(mx), fy + 14);
        c.stroke();
      }
      c.globalAlpha = 1;
      // Subtle under-edge line
      c.strokeStyle = 'rgba(56, 82, 122, 0.26)';
      c.lineWidth = 1.2;
      c.beginPath();
      c.moveTo(lx + 14 * s, fy + dh);
      c.lineTo(lx + 14 * s + bw - 28 * s, fy + dh);
      c.stroke();
    }

    function drawBladeGlow(x1, y1, x2, y2, color, pale, s, flicker = 1, alphaMul = 1) {
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.lineCap = 'round';
      const passes = [
        [24 * s * flicker, color, 0.13 * alphaMul],
        [13.5 * s * flicker, color, 0.29 * alphaMul],
        [6.8 * s * flicker, pale, 0.78 * alphaMul],
        [2.9 * s, PAL.white, 0.98 * alphaMul],
      ];
      for (const [lw, col, a] of passes) {
        c.strokeStyle = col;
        c.globalAlpha = a;
        c.lineWidth = lw;
        c.beginPath();
        c.moveTo(x1, y1);
        c.lineTo(x2, y2);
        c.stroke();
      }
      c.restore();
    }

    function drawBladeTrail(f, alphaMul = 1) {
      const tr = f.trail;
      if (tr.length < 2) return;
      const s = viewMap.scale;
      c.save();
      c.globalCompositeOperation = 'lighter';
      for (let i = 1; i < tr.length; i++) {
        const a = tr[i - 1];
        const b = tr[i];
        const life = clamp(b.life / b.maxLife, 0, 1);
        const alpha = life * life * (b.strong ? 0.42 : 0.18) * alphaMul;
        const ax1 = toX(a.hx), ay1 = toY(a.hy), ax2 = toX(a.tx), ay2 = toY(a.ty);
        const bx1 = toX(b.hx), by1 = toY(b.hy), bx2 = toX(b.tx), by2 = toY(b.ty);
        c.fillStyle = b.color;
        c.globalAlpha = alpha;
        c.beginPath();
        c.moveTo(ax1, ay1);
        c.lineTo(ax2, ay2);
        c.lineTo(bx2, by2);
        c.lineTo(bx1, by1);
        c.closePath();
        c.fill();
        if (b.strong) {
          c.strokeStyle = b.pale;
          c.globalAlpha = life * 0.72 * alphaMul;
          c.lineWidth = 4.2 * s;
          c.beginPath();
          c.moveTo(ax2, ay2);
          c.lineTo(bx2, by2);
          c.stroke();
        }
      }
      c.restore();
    }

    function drawDuelist(f, isReflection = false) {
      const s = viewMap.scale;
      const sx = toX(isReflection || !ctx.smoothNet ? f.x : ctx.smoothNet(f.id === 1 ? 'p1x' : 'p2x', f.x, 6.2, 200));
      const sy = toY(f.yOff) + 3;
      const d = f.dir;
      const p = computePose(f);
      const isGold = f.riposteWindow > 0 || (f.isRiposte && (f.state === 'slashStart' || f.state === 'slashActive'));
      const bladeCol = isGold ? PAL.gold : f.color;
      const bladePale = isGold ? PAL.goldPale : f.pale;
      const silMode = state.clashFlash > 0.35 && !isReflection;

      c.save();
      if (f.state === 'falling') {
        const fade = clamp(1 - f.yOff / 260, 0, 1);
        c.globalAlpha *= fade;
      }

      // Flowing simulated cloak (drawn in world coords behind fighter)
      const nodes = f.cloak;
      if (nodes.length >= 2) {
        c.beginPath();
        c.moveTo(toX(nodes[0].x), toY(nodes[0].y));
        for (let i = 1; i < nodes.length; i++) c.lineTo(toX(nodes[i].x), toY(nodes[i].y));
        for (let i = nodes.length - 1; i >= 0; i--) {
          c.lineTo(toX(nodes[i].x - d * (4 + i * 2.1)), toY(nodes[i].y + i * 0.9));
        }
        c.closePath();
        c.fillStyle = silMode ? '#020307' : '#0b101b';
        c.fill();
        if (!silMode) {
          c.save();
          c.strokeStyle = f.color;
          c.globalAlpha *= 0.48;
          c.lineWidth = 1.6 * s;
          c.beginPath();
          c.moveTo(toX(nodes[0].x), toY(nodes[0].y));
          for (let i = 1; i < nodes.length; i++) c.lineTo(toX(nodes[i].x), toY(nodes[i].y));
          c.stroke();
          c.restore();
        }
      }

      c.translate(sx, sy);
      if (f.state === 'falling') {
        c.translate(0, -45 * s);
        c.rotate(f.fallAngle);
        c.translate(0, 45 * s);
      }
      const lunge = f.lungeExtend;

      // Ground contact shadow
      if (!isReflection && f.state !== 'falling') {
        c.fillStyle = 'rgba(0, 0, 0, 0.55)';
        c.beginPath();
        c.ellipse(d * lunge * 14 * s, 2, (30 + Math.abs(lunge) * 14) * s, 5.5 * s, 0, 0, Math.PI * 2);
        c.fill();
        // Subtle Force Push ready pip arc beneath feet
        if (f.forceCd <= 0 && state.phase === 'fight') {
          c.strokeStyle = `rgba(216, 180, 254, ${0.32 + Math.sin(state.time * 6) * 0.16})`;
          c.lineWidth = 1.6 * s;
          c.beginPath();
          c.ellipse(0, 2, 24 * s, 4.2 * s, 0, 0, Math.PI * 2);
          c.stroke();
        }
      }

      // Riposte golden halo
      if (f.riposteWindow > 0 && !isReflection) {
        const pulse = 0.65 + Math.sin(state.time * 26) * 0.35;
        c.strokeStyle = `rgba(250, 204, 21, ${0.78 * pulse})`;
        c.lineWidth = 2.6 * s;
        c.beginPath();
        c.ellipse(0, -56 * s, 32 * s, 56 * s, 0, 0, Math.PI * 2);
        c.stroke();
      }

      // Legs
      const hipX = p.hipX * s, hipY = p.hipY * s;
      const shX = p.shX * s, shY = p.shY * s;
      const drawLeg = (fx, kxOff, kyOff, dark) => {
        const footX = fx * d * s;
        const kx = lerp(hipX, footX, 0.52) + d * kxOff * s;
        const ky = lerp(hipY, 0, 0.5) + kyOff * s;
        c.strokeStyle = silMode ? '#020307' : dark ? '#0b101b' : '#141c2c';
        c.lineWidth = 9 * s;
        c.lineCap = 'round';
        c.lineJoin = 'round';
        c.beginPath();
        c.moveTo(hipX, hipY);
        c.lineTo(kx, ky);
        c.lineTo(footX, -3 * s);
        c.stroke();
        if (!silMode && !dark) {
          c.save();
          c.strokeStyle = f.color;
          c.globalAlpha *= 0.48;
          c.lineWidth = 1.5 * s;
          c.beginPath();
          c.moveTo(lerp(kx, footX, 0.4), lerp(ky, -3 * s, 0.4));
          c.lineTo(footX, -4 * s);
          c.stroke();
          c.restore();
        }
      };
      drawLeg(-25 - Math.max(0, lunge) * 16, -4, -3, true);
      drawLeg(24 + Math.max(0, lunge) * 29, 7 + Math.max(0, lunge) * 5, -2, false);

      // Off-hand (outstretched forward during Force Push!)
      const isForce = f.state === 'forceStart' || f.state === 'forceRec';
      const offHandX = isForce ? shX + d * (36 + f.forceCharge * 8) * s : shX - d * (18 + Math.max(0, lunge) * 10) * s;
      const offHandY = isForce ? shY + 2 * s : shY - (4 + Math.max(0, lunge) * 8) * s;
      c.strokeStyle = silMode ? '#020307' : '#111827';
      c.lineWidth = 6.8 * s;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(shX, shY + 2 * s);
      c.lineTo(lerp(shX, offHandX, 0.5), lerp(shY, offHandY, 0.5) + (isForce ? 2 : 6) * s);
      c.lineTo(offHandX, offHandY);
      c.stroke();

      // Force charge violet/white shimmer at outstretched palm
      if (f.state === 'forceStart') {
        c.save();
        c.globalCompositeOperation = 'lighter';
        const r = (10 + f.forceCharge * 18) * s;
        const g = c.createRadialGradient(offHandX, offHandY, 1, offHandX, offHandY, r * 1.9);
        g.addColorStop(0, PAL.white);
        g.addColorStop(0.4, PAL.violetBright);
        g.addColorStop(1, 'rgba(168, 85, 247, 0)');
        c.fillStyle = g;
        c.beginPath();
        c.arc(offHandX, offHandY, r * 1.9, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = `rgba(216, 180, 254, ${0.4 + f.forceCharge * 0.6})`;
        c.lineWidth = 2 * s;
        c.beginPath();
        c.arc(offHandX, offHandY, (28 - f.forceCharge * 16) * s, 0, Math.PI * 2);
        c.stroke();
        c.restore();
      }

      // Armored obsidian torso
      c.save();
      c.translate((hipX + shX) * 0.5, (hipY + shY) * 0.5);
      c.rotate(p.lean);
      drawRoundRect(-11.5 * s, -19 * s, 23 * s, 39 * s, 7 * s);
      c.fillStyle = silMode ? '#020307' : f.hitFlash > 0.2 ? PAL.white : '#111827';
      c.fill();
      if (!silMode) {
        c.strokeStyle = 'rgba(148, 179, 224, 0.28)';
        c.lineWidth = 1.3 * s;
        c.stroke();
        // Glowing sash / chest core accent
        c.strokeStyle = bladeCol;
        c.lineWidth = 2.2 * s;
        c.beginPath();
        c.moveTo(d * -7 * s, -14 * s);
        c.lineTo(d * 6 * s, 8 * s);
        c.stroke();
        // Distinct belt + shoulder silhouette (P2 sharper inquisitor pauldron)
        if (f.id === 2) {
          c.fillStyle = '#090d16';
          c.beginPath();
          c.moveTo(-14 * s, -18 * s);
          c.lineTo(14 * s, -18 * s);
          c.lineTo(18 * s, -8 * s);
          c.lineTo(-18 * s, -8 * s);
          c.closePath();
          c.fill();
        }
      }
      c.restore();

      // Head: P1 sleek ronin cowl vs P2 sharp crested inquisitor helm
      const headX = p.headX * s, headY = p.headY * s;
      c.fillStyle = silMode ? '#020307' : '#0b101b';
      c.beginPath();
      if (f.id === 1) {
        c.moveTo(headX - d * 13 * s, headY + 10 * s);
        c.quadraticCurveTo(headX - d * 14 * s, headY - 14 * s, headX + d * 4 * s, headY - 14 * s);
        c.lineTo(headX + d * 14 * s, headY - 4 * s);
        c.lineTo(headX + d * 9 * s, headY + 10 * s);
      } else {
        c.moveTo(headX - d * 11 * s, headY + 10 * s);
        c.lineTo(headX - d * 12 * s, headY - 9 * s);
        c.lineTo(headX - d * 3 * s, headY - 19 * s);
        c.lineTo(headX + d * 8 * s, headY - 11 * s);
        c.lineTo(headX + d * 12 * s, headY + 1 * s);
        c.lineTo(headX + d * 7 * s, headY + 11 * s);
      }
      c.closePath();
      c.fill();
      if (!silMode) {
        // Subtle rain rim light
        c.strokeStyle = 'rgba(186, 230, 253, 0.25)';
        c.lineWidth = 1.1 * s;
        c.stroke();
        // Glowing visor slit
        c.strokeStyle = bladeCol;
        c.lineWidth = 2.4 * s;
        c.beginPath();
        c.moveTo(headX + d * 1 * s, headY - 2 * s);
        c.lineTo(headX + d * 9.5 * s, headY - 1 * s);
        c.stroke();
      }

      // Stagger crackle arcs
      if (f.state === 'stagger' && !isReflection) {
        c.strokeStyle = PAL.gold;
        c.lineWidth = 1.6 * s;
        for (let i = 0; i < 3; i++) {
          const a = state.time * 14 + i * 2.1;
          const rx = headX + Math.cos(a) * 18 * s;
          const ry = headY - 16 * s + Math.sin(a) * 5 * s;
          c.beginPath();
          c.moveTo(rx - 4 * s, ry);
          c.lineTo(rx, ry - 4 * s);
          c.lineTo(rx + 4 * s, ry + 2 * s);
          c.stroke();
        }
      }

      // Saber arm & metallic hilt
      const handX = p.handX * s, handY = p.handY * s;
      c.strokeStyle = silMode ? '#020307' : '#162033';
      c.lineWidth = 7.2 * s;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(shX, shY + 2 * s);
      c.lineTo(lerp(shX, handX, 0.48), lerp(shY, handY, 0.5) + 5 * s);
      c.lineTo(handX, handY);
      c.stroke();

      const cosA = Math.cos(p.bladeAng), sinA = Math.sin(p.bladeAng);
      const pomX = handX - d * cosA * 10 * s, pomY = handY - sinA * 10 * s;
      const hx = p.hx * s, hy = p.hy * s;
      const tx = p.tx * s, ty = p.ty * s;
      c.strokeStyle = '#94a3b8';
      c.lineWidth = 4.2 * s;
      c.beginPath();
      c.moveTo(pomX, pomY);
      c.lineTo(hx, hy);
      c.stroke();
      c.strokeStyle = '#1e293b';
      c.lineWidth = 2.4 * s;
      c.beginPath();
      c.moveTo(lerp(pomX, hx, 0.25), lerp(pomY, hy, 0.25));
      c.lineTo(lerp(pomX, hx, 0.72), lerp(pomY, hy, 0.72));
      c.stroke();

      // Defensive Parry crescent guard arc
      if (f.state === 'parryActive') {
        c.save();
        c.globalCompositeOperation = 'lighter';
        const arcX = handX + d * 14 * s;
        const arcY = handY - 12 * s;
        const a0 = d > 0 ? -1.15 : Math.PI - 0.65;
        const a1 = d > 0 ? 0.65 : Math.PI + 1.15;
        c.strokeStyle = f.color;
        c.globalAlpha = isReflection ? 0.28 : 0.62;
        c.lineWidth = 9 * s;
        c.beginPath();
        c.arc(arcX, arcY, 44 * s, a0, a1);
        c.stroke();
        c.strokeStyle = PAL.white;
        c.globalAlpha = isReflection ? 0.35 : 0.9;
        c.lineWidth = 2.4 * s;
        c.stroke();
        c.restore();
      }

      // Multi-pass additive glowing plasma blade
      if (f.bladeIgnite > 0.03) {
        const flicker = (0.93 + Math.sin(state.time * 58 + f.id * 9) * 0.07) * (isGold ? 1.15 : 1);
        const stutter = f.state === 'stagger' ? (Math.sin(state.time * 65) > 0 ? 1 : 0.55) : 1;
        drawBladeGlow(hx, hy, tx, ty, bladeCol, bladePale, s, flicker * stutter, isReflection ? 0.78 : 1);
      }

      // Slash telegraph gleam at emitter/tip
      if (f.state === 'slashStart' && !isReflection) {
        c.save();
        c.globalCompositeOperation = 'lighter';
        const u = 1 - f.stateTimer / Math.max(0.001, f.stateDur);
        const r = (9 + u * 13) * s;
        c.strokeStyle = isGold ? PAL.gold : PAL.white;
        c.lineWidth = 2.2 * s;
        c.beginPath();
        c.moveTo(tx - r, ty);
        c.lineTo(tx + r, ty);
        c.moveTo(tx, ty - r);
        c.lineTo(tx, ty + r);
        c.stroke();
        c.restore();
      }

      // Micro tactical status above head
      if (!isReflection) {
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        if (f.riposteWindow > 0) {
          c.fillStyle = PAL.gold;
          c.font = `900 ${Math.round(12 * s)}px ${FONT_DISPLAY}`;
          c.fillText('⚡ 瞬斩时机', 0, -114 * s);
        } else if (f.state === 'parryRec' || f.state === 'slashRec') {
          c.fillStyle = 'rgba(148, 163, 184, 0.72)';
          c.font = `700 ${Math.round(10.5 * s)}px ${FONT_UI}`;
          c.fillText('破绽', 0, -108 * s);
        } else if (f.state === 'forceStart') {
          c.fillStyle = PAL.violetBright;
          c.font = `900 ${Math.round(11.5 * s)}px ${FONT_DISPLAY}`;
          c.fillText('原力蓄力!', 0, -112 * s);
        }
      }
      c.restore();
    }

    function drawForceWaves(isReflection = false) {
      const s = viewMap.scale;
      c.save();
      c.globalCompositeOperation = 'lighter';
      for (const w of forceWaves) {
        const a = clamp(w.life / w.maxLife, 0, 1) * (isReflection ? 0.36 : 1);
        const ox = toX(w.originX);
        const hx = toX(w.headX);
        const cy = toY(-72);
        const span = Math.max(20, Math.abs(hx - ox));
        // Translucent pulsing energy cone
        const cg = c.createLinearGradient(ox, cy, hx, cy);
        cg.addColorStop(0, `rgba(168, 85, 247, ${0.06 * a})`);
        cg.addColorStop(0.7, `rgba(216, 180, 254, ${0.26 * a})`);
        cg.addColorStop(1, `rgba(255, 255, 255, ${0.42 * a})`);
        c.fillStyle = cg;
        c.beginPath();
        c.moveTo(ox, cy - 10 * s);
        c.lineTo(hx, cy - (26 + span * 0.24));
        c.lineTo(hx, cy + (26 + span * 0.24));
        c.lineTo(ox, cy + 10 * s);
        c.closePath();
        c.fill();
        // 3 layered distortion arcs
        for (let k = 0; k < 3; k++) {
          const frac = 1 - k * 0.24;
          const rx = ox + (hx - ox) * frac;
          const rad = (24 + span * 0.28 * frac);
          const a0 = w.dir > 0 ? -0.95 : Math.PI - 0.95;
          const a1 = w.dir > 0 ? 0.95 : Math.PI + 0.95;
          c.strokeStyle = k === 0 ? PAL.white : PAL.violetBright;
          c.globalAlpha = a * (k === 0 ? 0.92 : 0.55 - k * 0.14);
          c.lineWidth = (k === 0 ? 4.5 : 2.5) * s;
          c.beginPath();
          c.arc(rx - w.dir * rad * 0.45, cy, rad, a0, a1);
          c.stroke();
        }
      }
      c.restore();
    }

    function drawReflections() {
      const lx = toX(BRIDGE_LEFT);
      const rx = toX(BRIDGE_RIGHT);
      const fy = viewMap.floorY;
      const dh = viewMap.deckH;
      const s = viewMap.scale;

      c.save();
      c.beginPath();
      c.rect(lx, fy - 4, rx - lx, dh + 4);
      c.clip();

      // Dynamic colored wet-floor light pools beneath active plasma blades
      c.save();
      c.globalCompositeOperation = 'lighter';
      for (const f of [state.p1, state.p2]) {
        if (f.bladeIgnite <= 0.05 || f.state === 'falling') continue;
        const p = computePose(f);
        const bx = toX(f.x + (p.hx + p.tx) * 0.5);
        const isGold = f.riposteWindow > 0 || (f.isRiposte && f.state === 'slashActive');
        const col = isGold ? '250, 204, 21' : f.id === 1 ? '56, 189, 248' : '239, 68, 68';
        const rad = (95 + (f.state === 'slashActive' ? 45 : 0)) * s;
        const g = c.createRadialGradient(bx, fy + 18, 4, bx, fy + 28, rad);
        g.addColorStop(0, `rgba(${col}, 0.28)`);
        g.addColorStop(0.55, `rgba(${col}, 0.09)`);
        g.addColorStop(1, `rgba(${col}, 0)`);
        c.fillStyle = g;
        c.beginPath();
        c.ellipse(bx, fy + 26, rad * 1.15, dh * 0.72, 0, 0, Math.PI * 2);
        c.fill();
      }
      c.restore();

      // Mirrored inverted duelists, trails & Force waves on the glossy wet deck
      c.save();
      c.translate(0, fy * 2 + 8);
      c.scale(1, -0.58);
      c.globalAlpha = 0.34;
      drawBladeTrail(state.p1, 0.75);
      drawBladeTrail(state.p2, 0.75);
      if (state.p1.state !== 'falling') drawDuelist(state.p1, true);
      if (state.p2.state !== 'falling') drawDuelist(state.p2, true);
      drawForceWaves(true);
      c.restore();

      // Dark fade gradient & subtle horizontal wet-ripple lines
      const fade = c.createLinearGradient(0, fy, 0, fy + dh);
      fade.addColorStop(0, 'rgba(8, 12, 22, 0.12)');
      fade.addColorStop(0.65, 'rgba(6, 9, 17, 0.56)');
      fade.addColorStop(1, 'rgba(3, 5, 10, 0.94)');
      c.fillStyle = fade;
      c.fillRect(lx, fy, rx - lx, dh);

      // Subtle rain streaks reflected horizontally on wet surface
      c.strokeStyle = 'rgba(186, 215, 250, 0.05)';
      c.lineWidth = 1;
      for (let i = 0; i < 6; i++) {
        const ry = fy + 10 + i * (dh * 0.14);
        const shift = Math.sin(state.time * 4 + i * 1.7) * 18;
        c.beginPath();
        c.moveTo(lx + 40 + shift, ry);
        c.lineTo(rx - 40 + shift, ry);
        c.stroke();
      }

      // Expanding elliptical raindrop puddle ripples
      for (const rp of ripples) {
        const a = clamp(rp.life / rp.maxLife, 0, 1) * 0.34;
        c.strokeStyle = `rgba(186, 218, 252, ${a})`;
        c.lineWidth = 1;
        c.beginPath();
        c.ellipse(toX(rp.lx), fy + 6 + rp.yJitter, rp.r * s, rp.r * s * 0.24, 0, 0, Math.PI * 2);
        c.stroke();
      }
      c.restore();
    }

    function drawRainAndFX() {
      const s = viewMap.scale;
      // Slanted rain streaks
      c.save();
      c.lineCap = 'round';
      for (const r of rain) {
        const mag = Math.hypot(r.vx, r.vy) || 1;
        const dx = (r.vx / mag) * r.len;
        const dy = (r.vy / mag) * r.len;
        c.strokeStyle = `rgba(195, 222, 255, ${r.alpha + state.lightningFlash * 0.18})`;
        c.lineWidth = r.near ? 1.25 : 0.75;
        c.beginPath();
        c.moveTo(r.x, r.y);
        c.lineTo(r.x - dx, r.y - dy);
        c.stroke();
      }
      c.restore();

      // Steam wisps from sizzling rain
      for (const st of steam) {
        const a = clamp(st.life / st.maxLife, 0, 1) * 0.32;
        c.fillStyle = `rgba(220, 236, 255, ${a})`;
        c.beginPath();
        c.arc(toX(st.lx), toY(st.lyOff), st.r * s, 0, Math.PI * 2);
        c.fill();
      }
      // Wet-floor splash droplets
      for (const sp of splashes) {
        c.fillStyle = `rgba(190, 220, 255, ${clamp(sp.life / sp.maxLife, 0, 1) * 0.65})`;
        c.beginPath();
        c.arc(toX(sp.lx), toY(sp.lyOff), sp.r * s, 0, Math.PI * 2);
        c.fill();
      }
      // Guard-break shattering parry shards
      for (const sh of shards) {
        c.save();
        c.translate(toX(sh.lx), toY(sh.lyOff));
        c.rotate(sh.ang);
        c.globalAlpha = clamp(sh.life / sh.maxLife, 0, 1);
        c.fillStyle = sh.color;
        c.beginPath();
        c.moveTo(0, -sh.sz * s);
        c.lineTo(sh.sz * 0.55 * s, sh.sz * 0.4 * s);
        c.lineTo(-sh.sz * 0.45 * s, sh.sz * 0.6 * s);
        c.closePath();
        c.fill();
        c.restore();
      }
      // Shock rings & molten sparks (additive)
      c.save();
      c.globalCompositeOperation = 'lighter';
      for (const sr of shockRings) {
        c.strokeStyle = sr.color;
        c.globalAlpha = clamp(sr.life / sr.maxLife, 0, 1) * 0.85;
        c.lineWidth = sr.lw * s * clamp(sr.life / sr.maxLife, 0.2, 1);
        c.beginPath();
        c.arc(toX(sr.lx), toY(sr.lyOff), sr.r * s, 0, Math.PI * 2);
        c.stroke();
      }
      for (const sp of sparks) {
        const a = clamp(sp.life / sp.maxLife, 0, 1);
        const sx = toX(sp.lx), sy = toY(sp.lyOff);
        c.strokeStyle = sp.color;
        c.globalAlpha = a;
        c.lineWidth = sp.w * s;
        c.beginPath();
        c.moveTo(sx, sy);
        c.lineTo(sx - sp.vx * 0.026 * s, sy - sp.vy * 0.026 * s);
        c.stroke();
      }
      // Searing diagonal slash scar on lethal kill
      if (slashScar) {
        const a = clamp(slashScar.life / slashScar.maxLife, 0, 1);
        const cx = toX(slashScar.lx), cy = toY(slashScar.lyOff);
        const len = 34 * s;
        drawBladeGlow(cx - slashScar.dir * len, cy - len * 0.72, cx + slashScar.dir * len, cy + len * 0.72, slashScar.color, PAL.white, s * 0.7, 1, a);
      }
      c.restore();

      // Bold punchy floating callouts
      for (const co of callouts) {
        const a = clamp(co.life / Math.min(0.32, co.maxLife), 0, 1);
        const pop = 1 + Math.max(0, 1 - (co.maxLife - co.life) / 0.12) * 0.22;
        c.save();
        c.globalAlpha = a;
        c.translate(clamp(toX(co.lx), 90, W - 90), toY(co.lyOff));
        c.scale(pop, pop);
        c.font = `900 ${Math.round(co.size * clamp(s, 0.8, 1.1))}px ${FONT_DISPLAY}`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.lineWidth = 4.5;
        c.strokeStyle = 'rgba(4, 7, 15, 0.9)';
        c.strokeText(co.text, 0, 0);
        c.fillStyle = co.color;
        c.fillText(co.text, 0, 0);
        c.restore();
      }
    }

    function drawScoreboard() {
      // Strictly keep top-right corner (x > W - 190, y < 56) clear for the Hub's custom-score pill
      const safeRight = W - 198;
      const maxCentered = (safeRight - W * 0.5) * 2;
      let bw = Math.min(532, W - 28);
      let bx = (W - bw) * 0.5;
      if (bx + bw > safeRight) {
        if (maxCentered >= 360) {
          bw = Math.min(bw, maxCentered);
          bx = (W - bw) * 0.5;
        } else {
          bw = Math.min(400, Math.max(296, safeRight - 14));
          bx = 12;
        }
      }
      const by = 10;
      const bh = 64;
      const midX = bx + bw * 0.5;
      const target = getTargetScore();

      c.save();
      drawRoundRect(bx, by, bw, bh, 11);
      c.fillStyle = 'rgba(7, 11, 20, 0.84)';
      c.fill();
      c.strokeStyle = 'rgba(148, 179, 224, 0.28)';
      c.lineWidth = 1.4;
      c.stroke();

      // Side glowing plasma trims
      c.fillStyle = PAL.cyan;
      drawRoundRect(bx + 2, by + 8, 3.5, bh - 16, 2);
      c.fill();
      c.fillStyle = PAL.crimson;
      drawRoundRect(bx + bw - 5.5, by + 8, 3.5, bh - 16, 2);
      c.fill();

      // Center round badge
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = PAL.slate;
      c.font = `700 10px ${FONT_UI}`;
      c.fillText(`先得 ${target} 分`, midX, by + 20);
      c.fillStyle = PAL.white;
      c.font = `900 14px ${FONT_DISPLAY}`;
      c.fillText(`第 ${state.round} 局`, midX, by + 39);

      const wingW = bw * 0.5 - 48;
      const drawSide = (isLeft, f) => {
        const edge = isLeft ? bx + 16 : bx + bw - 16;
        c.textAlign = isLeft ? 'left' : 'right';
        c.fillStyle = f.pale;
        c.font = `900 13px ${FONT_DISPLAY}`;
        c.fillText(bw < 410 ? (isLeft ? 'P1 苍蓝' : 'P2 绯红') : f.name, edge, by + 19);
        c.textAlign = isLeft ? 'right' : 'left';
        c.fillStyle = f.color;
        c.font = `900 ${target > 10 ? 14 : 17}px ${FONT_DISPLAY}`;
        c.fillText(target > 10 ? `${f.score}/${target}` : `${f.score}`, isLeft ? midX - 42 : midX + 42, by + 20);

        // Score pips (clamped to <=10; numeric progress bar if target > 10)
        if (target <= 10) {
          const count = Math.min(10, target);
          const step = Math.min(18, (wingW - 8) / Math.max(1, count));
          for (let i = 0; i < count; i++) {
            const px = isLeft ? edge + 6 + i * step : edge - 6 - i * step;
            const py = by + 38;
            const filled = i < f.score;
            c.beginPath();
            c.arc(px, py, Math.min(5.2, step * 0.34), 0, Math.PI * 2);
            c.fillStyle = filled ? f.color : 'rgba(148, 163, 184, 0.16)';
            c.fill();
            c.strokeStyle = filled ? PAL.white : 'rgba(148, 163, 184, 0.35)';
            c.lineWidth = filled ? 1.3 : 1;
            c.stroke();
          }
        } else {
          const barW = Math.max(60, wingW - 10);
          const barX = isLeft ? edge : edge - barW;
          drawRoundRect(barX, by + 34, barW, 7, 3.5);
          c.fillStyle = 'rgba(148, 163, 184, 0.18)';
          c.fill();
          const fillW = barW * clamp(f.score / target, 0, 1);
          if (fillW > 0) {
            drawRoundRect(isLeft ? barX : barX + barW - fillW, by + 34, fillW, 7, 3.5);
            c.fillStyle = f.color;
            c.fill();
          }
        }

        // Integrated Force Push cooldown gauge
        const ready = 1 - clamp(f.forceCd / FORCE_COOLDOWN, 0, 1);
        const fw = Math.min(120, Math.max(58, wingW - 44));
        const fx = isLeft ? edge + 34 : edge - 34 - fw;
        const fy = by + 51;
        c.textAlign = isLeft ? 'left' : 'right';
        c.fillStyle = ready >= 1 ? PAL.violetBright : 'rgba(148, 163, 184, 0.65)';
        c.font = `700 10px ${FONT_UI}`;
        c.fillText('原力', edge, fy + 2);
        drawRoundRect(fx, fy, fw, 4.5, 2);
        c.fillStyle = 'rgba(148, 163, 184, 0.16)';
        c.fill();
        if (ready > 0) {
          drawRoundRect(isLeft ? fx : fx + fw * (1 - ready), fy, fw * ready, 4.5, 2);
          c.fillStyle = ready >= 1 ? PAL.violetBright : PAL.violet;
          c.fill();
        }
      };
      drawSide(true, state.p1);
      drawSide(false, state.p2);

      // Live rally badge when an intense exchange breaks out
      if (state.phase === 'fight' && state.rally >= 2) {
        c.textAlign = 'center';
        c.fillStyle = PAL.gold;
        c.font = `900 12px ${FONT_DISPLAY}`;
        c.fillText(`⚡ 激斗连交 ×${state.rally}`, midX, by + bh + 15);
      }
      c.restore();
    }

    function drawCenterBanners() {
      const fy = viewMap.floorY;
      if (state.phase === 'intro') {
        const text = state.introTimer > 0.36 ? 'IGNITE · 引刃' : 'READY · 凝神';
        c.save();
        drawRoundRect(W * 0.5 - 146, fy * 0.42 - 26, 292, 52, 10);
        c.fillStyle = 'rgba(7, 11, 20, 0.88)';
        c.fill();
        c.strokeStyle = 'rgba(186, 230, 253, 0.45)';
        c.lineWidth = 1.8;
        c.stroke();
        c.fillStyle = PAL.white;
        c.font = `900 22px ${FONT_DISPLAY}`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(text, W * 0.5, fy * 0.42);
        c.restore();
      } else if (state.phase === 'touch' && !(ctx.isTickUnconfirmed && ctx.isTickUnconfirmed(state.touchSimTick || 0, 2))) {
        const winCol = state.roundWinner === 1 ? PAL.cyan : PAL.crimson;
        c.save();
        drawRoundRect(W * 0.5 - 188, fy * 0.36 - 38, 376, 76, 12);
        c.fillStyle = 'rgba(7, 11, 20, 0.9)';
        c.fill();
        c.strokeStyle = state.koType === 'ringout' ? PAL.violetBright : winCol;
        c.lineWidth = 2.6;
        c.stroke();
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillStyle = state.koType === 'ringout' ? PAL.violetBright : winCol;
        c.font = `900 23px ${FONT_DISPLAY}`;
        c.fillText(state.bannerTitle, W * 0.5, fy * 0.36 - 9);
        c.fillStyle = PAL.slate;
        c.font = `700 13px ${FONT_UI}`;
        c.fillText(state.bannerSub, W * 0.5, fy * 0.36 + 19);
        c.restore();
      }
    }

    function drawControlsFooter() {
      const h = 34;
      const y = H - h;
      c.save();
      c.fillStyle = 'rgba(5, 8, 15, 0.78)';
      c.fillRect(0, y, W, h);
      c.strokeStyle = 'rgba(148, 179, 224, 0.18)';
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(0, y);
      c.lineTo(W, y);
      c.stroke();
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = `700 ${W < 640 ? 11 : 12}px ${FONT_UI}`;
      c.fillStyle = '#cbd5e1';
      c.fillText('P1: A/D滑步 · W光剑劈斩 · S招架 · F原力推 ｜ P2: J/L · I · K · O', W * 0.5, y + h * 0.5);
      c.restore();
    }

    function drawMatchOverOverlay() {
      if (state.phase !== 'matchover') return;
      const winCol = state.winner === 1 ? PAL.cyan : PAL.crimson;
      const winTitle = state.winner === 1 ? 'P1 苍蓝剑客 · 决斗夺冠!' : 'P2 绯红裁决 · 决斗夺冠!';
      const cw = Math.min(448, W - 32);
      const ch = 336;
      const cx = (W - cw) * 0.5;
      const cy = (H - ch) * 0.5;

      c.save();
      c.fillStyle = 'rgba(3, 5, 10, 0.72)';
      c.fillRect(0, 0, W, H);
      drawRoundRect(cx, cy, cw, ch, 16);
      c.fillStyle = 'rgba(9, 14, 25, 0.96)';
      c.fill();
      c.strokeStyle = winCol;
      c.lineWidth = 2.4;
      c.stroke();

      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = PAL.slate;
      c.font = `700 12px ${FONT_UI}`;
      c.fillText('雨夜光剑 · 黑曜回廊', W * 0.5, cy + 32);
      c.fillStyle = winCol;
      c.font = `900 24px ${FONT_DISPLAY}`;
      c.fillText(winTitle, W * 0.5, cy + 66);
      c.fillStyle = PAL.white;
      c.font = `900 38px ${FONT_DISPLAY}`;
      c.fillText(`${state.p1.score}  :  ${state.p2.score}`, W * 0.5, cy + 114);

      // Rich duel stats box
      drawRoundRect(cx + 22, cy + 144, cw - 44, 110, 10);
      c.fillStyle = 'rgba(15, 23, 42, 0.85)';
      c.fill();
      c.strokeStyle = 'rgba(148, 179, 224, 0.22)';
      c.lineWidth = 1;
      c.stroke();
      const rows = [
        ['完美招架', `${state.p1.parries} 次`, `${state.p2.parries} 次`],
        ['瞬斩反击', `${state.p1.ripostes} 次`, `${state.p2.ripostes} 次`],
        ['破防 / 坠渊', `${state.p1.guardBreaks} / ${state.p1.ringOuts}`, `${state.p2.guardBreaks} / ${state.p2.ringOuts}`],
      ];
      c.font = `700 12.5px ${FONT_UI}`;
      rows.forEach(([label, v1, v2], i) => {
        const ry = cy + 165 + i * 24;
        c.textAlign = 'left';
        c.fillStyle = PAL.cyanPale;
        c.fillText(`P1  ${v1}`, cx + 40, ry);
        c.textAlign = 'center';
        c.fillStyle = PAL.slate;
        c.fillText(label, W * 0.5, ry);
        c.textAlign = 'right';
        c.fillStyle = PAL.crimsonPale;
        c.fillText(`${v2}  P2`, cx + cw - 40, ry);
      });
      c.textAlign = 'center';
      c.fillStyle = PAL.goldPale;
      c.font = `700 12px ${FONT_UI}`;
      c.fillText(`光刃相交 ${state.clashes} 次   ·   最长交锋 ${state.maxRally} 连击`, W * 0.5, cy + 238);

      // Clickable rematch button
      const bw = 210;
      const bh = 44;
      const bx = W * 0.5 - bw * 0.5;
      const by = cy + ch - 62;
      rematchRect = { x: bx, y: by, w: bw, h: bh };
      drawRoundRect(bx, by, bw, bh, 10);
      c.fillStyle = rematchHover ? PAL.white : winCol;
      c.fill();
      c.fillStyle = rematchHover ? PAL.bg : PAL.white;
      c.font = `900 15px ${FONT_DISPLAY}`;
      c.fillText('再来一局 (空格 / 回车)', W * 0.5, by + bh * 0.5);
      c.restore();
    }

    function render() {
      if (ctx.isHeadlessFastForward?.()) return;
      c.save();
      if (state.shake > 0.1 || Math.abs(state.shakeKickX) > 0.2) {
        const t = state.time || 0;
        const jx = Math.sin(t * 97.3) * 0.5 * state.shake + state.shakeKickX;
        const jy = Math.cos(t * 113.7) * 0.5 * state.shake * 0.65 + state.shakeKickY;
        c.translate(jx, jy);
      }
      drawBackdrop();
      drawBridgeBase();
      drawReflections();
      drawBladeTrail(state.p1);
      drawBladeTrail(state.p2);
      drawDuelist(state.p1, false);
      drawDuelist(state.p2, false);
      drawForceWaves(false);
      drawRainAndFX();
      c.restore();
      drawScoreboard();
      drawCenterBanners();
      drawControlsFooter();
      drawMatchOverOverlay();
    }

    // ---- Input & Lifecycle ----
    ctx.onKey((e) => {
      ensureAmbience();
      if (PREVENT_CODES.has(e.code)) e.preventDefault();
      heldKeys.add(e.code);
      if (e.repeat) return;

      if (state.phase === 'matchover') {
        if (state.matchOverLock <= 0 && (e.code === 'Space' || e.code === 'Enter')) resetMatch();
        return;
      }
      if (state.phase === 'fight') {
        if (e.code === 'KeyW') queueAction(state.p1, 'slash');
        else if (e.code === 'KeyS') queueAction(state.p1, 'parry');
        else if (e.code === 'KeyF') queueAction(state.p1, 'force');
        if (e.code === 'ArrowUp') queueAction(state.p2, 'slash');
        else if (e.code === 'ArrowDown') queueAction(state.p2, 'parry');
        else if (e.code === 'Enter') queueAction(state.p2, 'force');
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
      ensureAmbience();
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
      heldKeys.clear();
      stopAmbience();
    });

    ctx.onResize(() => {
      const sz = view.resize();
      W = sz.w;
      H = sz.h;
      computeViewMap();
    });

    computeViewMap();
    initRain();
    resetMatch();

    ctx.raf((dt) => {
      update(dt);
      render();
    });

    return {
      destroy() {
        stopAmbience();
        heldKeys.clear();
      },
      restart() {
        resetMatch();
      },
    };
  },
};
