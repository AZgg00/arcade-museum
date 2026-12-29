// p065 - 居合斩·枯山水 (Iaido One-Strike: Zen Garden)
// Visual Style: 晨雾枯山水与飘落红枫 (Misty Zen Garden & Red Maple)
// Palette: ['#f0ece1', '#b91c1c', '#141414']

export default {
  id: 'p065',
  mount(container, ctx) {
    const { clamp, lerp, createSeededRng, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;

    const PAL = {
      paper: '#f0ece1',
      paperLight: '#f8f5ee',
      paperMid: '#e5decb',
      gravelTop: '#ebe4d5',
      gravelMid: '#dfd6c4',
      gravelBot: '#cfc3ac',
      rakeDark: 'rgba(138, 126, 106, 0.34)',
      rakeLight: 'rgba(255, 252, 245, 0.55)',
      crimson: '#b91c1c',
      crimsonBright: '#dc2626',
      crimsonDark: '#7f1d1d',
      crimsonSoft: '#fca5a5',
      ink: '#141414',
      inkMid: '#272a2e',
      inkSoft: '#57534e',
      slate: '#263445',
      slateSoft: '#475569',
      moss: '#5c6b50',
      mossLight: '#7b8c6b',
      pine: '#2a3028',
      gold: '#c28b2c',
      goldBright: '#f5b82e',
      goldPale: '#fef3c7',
      straw: '#cbb68c',
      strawDark: '#9e885f',
      steel: '#f8fafc',
      steelMid: '#cbd5e1',
      white: '#ffffff',
    };

    const MAPLE_COLORS = ['#b91c1c', '#dc2626', '#991b1c', '#c2410c', '#cf2a2a'];

    const DEFAULT_TARGET = 5;
    function getTargetScore() {
      const cfg = ctx.getCustomScoreConfig?.();
      return cfg && cfg.targetScore > 0 ? cfg.targetScore : DEFAULT_TARGET;
    }

    // Arena & combat tuning (1000-unit logical width)
    const ARENA_MIN = 84;
    const ARENA_MAX = 916;
    const ARENA_CENTER = 500;
    const P1_START = 336;
    const P2_START = 664;
    const MIN_SEPARATION = 66;

    const SLASH_START_DUR = 0.090;
    const RIPOSTE_START_DUR = 0.045;
    const SLASH_ACTIVE_DUR = 0.125;
    const RIPOSTE_ACTIVE_DUR = 0.135;
    const SLASH_REC_DUR = 0.270;
    const RIPOSTE_REC_DUR = 0.240;
    const PARRY_ACTIVE_DUR = 0.230;
    const PARRY_REC_DUR = 0.280;
    const STAGGER_DUR = 0.650;
    const RIPOSTE_WINDOW = 0.700;
    const FEINT_DUR = 0.180;
    const FEINT_COOLDOWN = 0.550;
    const CLASH_WINDOW = 0.045;

    const SLASH_REACH = 158;
    const RIPOSTE_REACH = 192;
    const PARRY_CATCH_RANGE = 190;
    const THREAT_RANGE = 242;
    const BUFFER_WINDOW = 0.068;

    const viewMap = { ox: 0, scale: 1, floorY: 0, charScale: 1 };
    function computeViewMap() {
      const sidePad = Math.max(16, W * 0.03);
      viewMap.scale = (W - sidePad * 2) / 1000;
      viewMap.ox = sidePad;
      viewMap.floorY = H * 0.755;
      viewMap.charScale = clamp(viewMap.scale * 1.06, 0.64, 1.26);
    }
    const toX = (lx) => viewMap.ox + lx * viewMap.scale;
    const toY = (yOff) => viewMap.floorY + 10 + yOff * viewMap.charScale;

    // Deterministic decorative speckles & background geometry
    const rng = createSeededRng(65173);
    const gravelSpecks = Array.from({ length: 190 }, () => ({
      u: rng(),
      v: rng(),
      r: 0.7 + rng() * 1.4,
      dark: rng() > 0.36,
      a: 0.08 + rng() * 0.16,
    }));
    const leftCanopy = Array.from({ length: 24 }, () => ({
      ox: (rng() - 0.5) * 1.1,
      oy: (rng() - 0.5) * 0.75,
      r: 0.45 + rng() * 0.55,
      col: MAPLE_COLORS[Math.floor(rng() * MAPLE_COLORS.length)],
      a: 0.62 + rng() * 0.3,
    }));
    const rightCanopy = Array.from({ length: 34 }, () => ({
      ox: (rng() - 0.5) * 1.2,
      oy: (rng() - 0.5) * 0.85,
      r: 0.42 + rng() * 0.6,
      col: MAPLE_COLORS[Math.floor(rng() * MAPLE_COLORS.length)],
      a: 0.65 + rng() * 0.3,
    }));
    const mistBands = Array.from({ length: 5 }, (_, i) => ({
      yFrac: 0.38 + i * 0.095,
      speed: (i % 2 === 0 ? 1 : -1) * (8 + i * 3.5),
      phase: rng() * Math.PI * 2,
      hFrac: 0.08 + rng() * 0.06,
      alpha: 0.18 + (i / 5) * 0.18,
    }));

    // Dynamic pools
    const heldKeys = new Set();
    let leaves = [];
    let cutLeaves = [];
    let sparks = [];
    let inkDrops = [];
    let dustPuffs = [];
    let skidMarks = [];
    let rings = [];
    let slashArcs = [];
    let afterimages = [];
    let hatPieces = [];
    let callouts = [];
    let rematchRect = { x: 0, y: 0, w: 0, h: 0 };
    let rematchHover = false;
    let lastTargetScore = getTargetScore();
    let state = null;

    function spawnLeaf(randomY = false) {
      const s = viewMap.charScale || 1;
      const topY = -(viewMap.floorY / s) - 24;
      const inStrikeLane = Math.random() < 0.42;
      const depth = inStrikeLane ? 0.84 + Math.random() * 0.24 : 0.48 + Math.random() * 0.62;
      return {
        lx: inStrikeLane ? 150 + Math.random() * 760 : -50 + Math.random() * 1120,
        yOff: randomY ? (inStrikeLane ? -170 + Math.random() * 145 : lerp(topY, 10, Math.random())) : topY - Math.random() * 60,
        vx: -18 - Math.random() * 24,
        vy: (24 + Math.random() * 26) * (0.7 + depth * 0.35),
        size: (6.5 + Math.random() * 4.5) * depth,
        angle: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 2.6,
        flip: Math.random() * Math.PI * 2,
        flipSpd: 1.8 + Math.random() * 2.4,
        swayPhase: Math.random() * Math.PI * 2,
        swayAmp: 16 + Math.random() * 24,
        color: MAPLE_COLORS[Math.floor(Math.random() * MAPLE_COLORS.length)],
        depth,
      };
    }

    function initLeaves() {
      leaves = [];
      for (let i = 0; i < 32; i++) leaves.push(spawnLeaf(true));
    }

    function makeScarfNodes() {
      return Array.from({ length: 6 }, (_, i) => ({ x: -i * 6, y: i * 1.5 }));
    }

    function makeSamurai(id, dir, startX, name, accent, accentBright) {
      return {
        id,
        dir,
        drawDir: dir,
        x: startX,
        vx: 0,
        name,
        accent,
        accentBright,
        score: 0,
        parries: 0,
        ripostes: 0,
        riposteKills: 0,
        feints: 0,
        baits: 0,
        // 'idle' | 'slashStart' | 'slashActive' | 'slashRec' | 'parryActive' | 'parryRec' | 'feint' | 'stagger' | 'hit'
        state: 'idle',
        stateTimer: 0,
        stateDur: 0,
        slashStartedAt: -9,
        slashOriginX: startX,
        slashPrevX: startX,
        isRiposte: false,
        riposteWindow: 0,
        feintCooldown: 0,
        feintBaitTimer: 0,
        baitedTimer: 0,
        glintTimer: 0,
        glintDur: 0.090,
        glintIsRiposte: false,
        ghostCooldown: 0,
        hatLost: false,
        bufferAction: null,
        bufferTimer: 0,
        // Smooth pose interpolation
        stepPhase: 0,
        crouch: 0.65,
        lean: 0.16,
        drawExtend: 0,
        parryLift: 0,
        kneel: 0,
        hitFlash: 0,
        scarf: makeScarfNodes(),
      };
    }

    function resetSamurai(f, startX) {
      f.drawDir = f.dir;
      f.x = startX;
      f.vx = 0;
      f.state = 'idle';
      f.stateTimer = 0;
      f.stateDur = 0;
      f.slashStartedAt = -9;
      f.slashOriginX = startX;
      f.slashPrevX = startX;
      f.isRiposte = false;
      f.riposteWindow = 0;
      f.feintCooldown = 0;
      f.feintBaitTimer = 0;
      f.baitedTimer = 0;
      f.glintTimer = 0;
      f.glintIsRiposte = false;
      f.ghostCooldown = 0;
      f.hatLost = false;
      f.bufferAction = null;
      f.bufferTimer = 0;
      f.stepPhase = 0;
      f.crouch = 0.65;
      f.lean = 0.16;
      f.drawExtend = 0;
      f.parryLift = 0;
      f.kneel = 0;
      f.hitFlash = 0;
      f.scarf = makeScarfNodes();
    }

    function clearRoundVfx() {
      cutLeaves = [];
      sparks = [];
      inkDrops = [];
      dustPuffs = [];
      skidMarks = [];
      rings = [];
      slashArcs = [];
      afterimages = [];
      hatPieces = [];
      callouts = [];
    }

    function updateHud() {
      if (!state) return;
      const target = getTargetScore();
      lastTargetScore = target;
      ctx.setHudInfo(`P1 ${state.p1.score} : ${state.p2.score} P2 · 第${state.round}局 (先得${target}分夺冠)`);
    }

    function resetMatch() {
      heldKeys.clear();
      clearRoundVfx();
      rematchHover = false;
      view.canvas.style.cursor = 'default';
      state = {
        phase: 'intro', // 'intro' | 'fight' | 'kill' | 'matchover'
        round: 1,
        introTimer: 0.90,
        killTimer: 0,
        matchOverLock: 0,
        hitStop: 0,
        slowMoTimer: 0,
        timeScale: 1,
        inkFlash: 0,
        shakeX: 0,
        shakeY: 0,
        shakeMag: 0,
        killerId: 0,
        killYOff: -64,
        killBanner: '',
        killSub: '',
        winner: 0,
        clashes: 0,
        roundRally: 0,
        maxRally: 0,
        time: 0,
        sheathPlayed: false,
        p1: makeSamurai(1, 1, P1_START, 'P1 朱枫浪人', PAL.crimson, PAL.crimsonBright),
        p2: makeSamurai(2, -1, P2_START, 'P2 墨雪剑豪', PAL.slate, PAL.ink),
      };
      computeViewMap();
      initLeaves();
      ctx.reportState('playing');
      ctx.reportScore(0);
      updateHud();
      playHyoshigi(false);
    }

    function resetRound() {
      clearRoundVfx();
      resetSamurai(state.p1, P1_START);
      resetSamurai(state.p2, P2_START);
      state.round += 1;
      state.phase = 'intro';
      state.introTimer = 0.78;
      state.killTimer = 0;
      state.hitStop = 0;
      state.slowMoTimer = 0;
      state.timeScale = 1;
      state.inkFlash = 0;
      state.killerId = 0;
      state.roundRally = 0;
      state.sheathPlayed = false;
      updateHud();
      playHyoshigi(false);
    }

    // ---- Bespoke Multi-Oscillator Web Audio Foley ----
    function playHyoshigi(doubleSnap = false) {
      ctx.audio.playTone(1380, 0.048, 'triangle', 0.28, 920);
      ctx.audio.playTone(2160, 0.036, 'sine', 0.16, 1680);
      ctx.audio.playNoise(0.032, 0.22, 1900, 6200);
      if (doubleSnap) {
        ctx.setTimeout(() => {
          ctx.audio.playTone(1520, 0.06, 'triangle', 0.34, 980);
          ctx.audio.playTone(2420, 0.045, 'sine', 0.2, 1820);
          ctx.audio.playNoise(0.04, 0.26, 2200, 7000);
        }, 72);
      }
    }

    // Identical startup telegraph hiss & tsuba click for BOTH Slash and Feint Step!
    function playScabbardGlint(isRiposte = false) {
      ctx.audio.playTone(isRiposte ? 3420 : 2880, 0.075, 'sine', isRiposte ? 0.24 : 0.14, isRiposte ? 4280 : 3320);
      ctx.audio.playTone(isRiposte ? 1710 : 1440, 0.045, 'triangle', isRiposte ? 0.18 : 0.1, 1180);
      ctx.audio.playNoise(0.065, isRiposte ? 0.22 : 0.15, 3600, 9200);
    }

    function playSlashWhip(isRiposte = false) {
      ctx.audio.playNoise(0.11, isRiposte ? 0.36 : 0.27, 1400, 7800);
      ctx.audio.playTone(isRiposte ? 920 : 640, 0.10, 'sawtooth', isRiposte ? 0.14 : 0.09, isRiposte ? 220 : 180);
      ctx.audio.playTone(isRiposte ? 2960 : 2320, 0.09, 'sine', 0.13, isRiposte ? 1240 : 980);
    }

    function playParryRaise() {
      ctx.audio.playTone(1180, 0.055, 'triangle', 0.14, 1620);
      ctx.audio.playNoise(0.038, 0.12, 2600, 6800);
    }

    function playKatanaClang(isClash = false) {
      const base = isClash ? 1960 : 1680 + Math.random() * 140;
      ctx.audio.playTone(base, isClash ? 0.32 : 0.42, 'triangle', 0.34, isClash ? base * 1.18 : base * 0.92);
      ctx.audio.playTone(base * 1.498, 0.36, 'sine', 0.24, base * 1.42);
      ctx.audio.playTone(base * 2.27, 0.24, 'sine', 0.15, base * 2.1);
      ctx.audio.playTone(210, 0.09, 'sine', 0.28, 78);
      ctx.audio.playNoise(0.075, 0.34, 2400, 8800);
      if (isClash) {
        ctx.audio.playTone(3120, 0.22, 'sawtooth', 0.09, 2040);
      }
    }

    function playIssenKill(isRiposte = false) {
      // Deep taiko impact + crisp slicing shriek + resonant koto/biwa sting
      ctx.audio.playTone(148, 0.32, 'sine', 0.48, 44);
      ctx.audio.playNoise(0.16, 0.36, 120, 1400);
      ctx.audio.playNoise(0.14, 0.30, 3200, 9800);
      ctx.audio.playTone(isRiposte ? 3600 : 2980, 0.26, 'sine', 0.22, 820);
      ctx.setTimeout(() => {
        ctx.audio.playTone(293.66, 0.42, 'triangle', 0.22, 286);
        ctx.audio.playTone(440, 0.38, 'sine', 0.16, 434);
      }, 65);
    }

    function playSheathClick() {
      ctx.audio.playNoise(0.055, 0.11, 3400, 8200);
      ctx.setTimeout(() => {
        ctx.audio.playTone(1860, 0.04, 'triangle', 0.18, 1220);
        ctx.audio.playTone(2940, 0.035, 'sine', 0.11, 2400);
      }, 48);
    }

    function playVictoryChord() {
      const notes = [293.66, 349.23, 440, 587.33];
      ctx.audio.playTone(130, 0.36, 'sine', 0.42, 52);
      notes.forEach((n, i) => {
        ctx.setTimeout(() => {
          ctx.audio.playTone(n, 0.48, 'triangle', 0.2, n * 0.996);
        }, 70 + i * 95);
      });
    }

    // ---- VFX Spawners ----
    function addShake(mag, dx = 0, dy = 0) {
      state.shakeMag = Math.max(state.shakeMag, mag);
      state.shakeX = dx * mag;
      state.shakeY = dy * mag;
    }

    function addCallout(text, lx, yOff, color = PAL.ink, dur = 1.05, size = 19) {
      callouts.push({ text, lx: clamp(lx, 75, 925), yOff, color, life: dur, maxLife: dur, size });
    }

    function spawnSparks(lx, yOff, count, color, speed = 320, dirBias = 0) {
      for (let i = 0; i < count; i++) {
        const ang = dirBias !== 0 && Math.random() < 0.6
          ? (dirBias > 0 ? 0 : Math.PI) + (Math.random() - 0.5) * 1.15
          : Math.random() * Math.PI * 2;
        const spd = speed * (0.32 + Math.random() * 0.98);
        sparks.push({
          lx,
          yOff,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 55,
          life: 0.18 + Math.random() * 0.28,
          maxLife: 0.46,
          color,
          thick: 1.5 + Math.random() * 1.8,
        });
      }
    }

    function spawnInkBurst(lx, yOff, count, dir, color = PAL.ink) {
      for (let i = 0; i < count; i++) {
        const spread = (Math.random() - 0.5) * 1.05;
        const base = dir >= 0 ? 0 : Math.PI;
        const ang = Math.random() < 0.72 ? base + spread : Math.random() * Math.PI * 2;
        const spd = 90 + Math.random() * 340;
        inkDrops.push({
          lx,
          yOff,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 70,
          r: 2 + Math.random() * 5.2,
          life: 0.35 + Math.random() * 0.48,
          maxLife: 0.83,
          color,
        });
      }
    }

    function spawnDust(lx, dir, count = 4, power = 1) {
      for (let i = 0; i < count; i++) {
        dustPuffs.push({
          lx: lx - dir * (4 + Math.random() * 10),
          yOff: -2 - Math.random() * 4,
          vx: -dir * (24 + Math.random() * 58) * power,
          vy: (-10 - Math.random() * 24) * power,
          r: (3 + Math.random() * 4.5) * power,
          life: 0.24 + Math.random() * 0.22,
          maxLife: 0.46,
        });
      }
    }

    function spawnSkid(lx, len) {
      skidMarks.push({ lx, len, life: 2.6, maxLife: 2.6 });
    }

    function spawnRing(lx, yOff, maxR, color, width = 6, dur = 0.32) {
      rings.push({ lx, yOff, r: 8, maxR, color, width, life: dur, maxLife: dur });
    }

    function spawnAfterimage(f, alpha = 0.34, tint = PAL.ink) {
      afterimages.push({
        id: f.id,
        x: f.x,
        dir: f.drawDir,
        crouch: f.crouch,
        lean: f.lean,
        drawExtend: f.drawExtend,
        parryLift: f.parryLift,
        kneel: f.kneel,
        hatLost: f.hatLost,
        isRiposte: f.isRiposte,
        alpha,
        life: 0.22,
        maxLife: 0.22,
        tint,
      });
    }

    function sliceLeavesAlong(x0, x1, yOff, dir, halfBand = 32, includeAllDepth = false) {
      const lo = Math.min(x0, x1) - 18;
      const hi = Math.max(x0, x1) + 18;
      for (let i = leaves.length - 1; i >= 0; i--) {
        const lf = leaves[i];
        if (!includeAllDepth && lf.depth < 0.7) continue;
        if (lf.lx >= lo && lf.lx <= hi && Math.abs(lf.yOff - yOff) <= halfBand) {
          const cutAng = (Math.random() - 0.5) * 0.28;
          for (const side of [-1, 1]) {
            cutLeaves.push({
              lx: lf.lx,
              yOff: lf.yOff + side * 3,
              vx: lf.vx + dir * (48 + Math.random() * 55) + (Math.random() - 0.5) * 20,
              vy: side * (58 + Math.random() * 48) - 22,
              size: lf.size,
              angle: lf.angle,
              cutAng,
              side,
              spin: side * (4.5 + Math.random() * 4.5),
              color: lf.color,
              life: 1.2 + Math.random() * 0.55,
              maxLife: 1.75,
            });
          }
          spawnSparks(lf.lx, lf.yOff, 3, PAL.white, 130, dir);
          leaves.splice(i, 1);
          leaves.push(spawnLeaf(false));
        }
      }
    }

    function spawnSlicedHat(f, dir) {
      f.hatLost = true;
      const baseY = -98;
      for (const side of [-1, 1]) {
        hatPieces.push({
          isP1: f.id === 1,
          lx: f.x + side * 6,
          yOff: baseY,
          vx: dir * (72 + side * 42) + side * 52,
          vy: -175 - (side === 1 ? 45 : 10),
          angle: side * 0.14,
          spin: side * (6.2 + Math.random() * 2.4),
          side,
          bounced: false,
        });
      }
    }

    // ---- Combat Actions ----
    function queueAction(f, action) {
      if (state.phase !== 'fight') return;
      if (f.state === 'idle' && state.hitStop <= 0) {
        executeAction(f, action);
      } else if (f.state !== 'stagger' && f.state !== 'hit') {
        f.bufferAction = action;
        f.bufferTimer = BUFFER_WINDOW + Math.max(0, state.hitStop);
      }
    }

    function executeAction(f, action) {
      if (f.state !== 'idle' || state.phase !== 'fight') return;
      if (action === 'slash') {
        const riposte = f.riposteWindow > 0;
        f.isRiposte = riposte;
        f.riposteWindow = 0;
        f.state = 'slashStart';
        f.stateDur = riposte ? RIPOSTE_START_DUR : SLASH_START_DUR;
        f.stateTimer = f.stateDur;
        f.glintDur = f.stateDur;
        f.glintTimer = f.stateDur;
        f.glintIsRiposte = riposte;
        f.slashOriginX = f.x;
        playScabbardGlint(riposte);
        spawnDust(f.x, f.dir, riposte ? 7 : 4, riposte ? 1.25 : 0.9);
        if (riposte) {
          f.ripostes += 1;
          addCallout('反斩!', f.x + f.dir * 28, -126, PAL.crimsonBright, 0.72, 20);
        }
      } else if (action === 'parry') {
        f.state = 'parryActive';
        f.stateDur = PARRY_ACTIVE_DUR;
        f.stateTimer = PARRY_ACTIVE_DUR;
        f.vx *= 0.2;
        playParryRaise();
        // Check if baited by rival's recent feint step!
        const rival = f.id === 1 ? state.p2 : state.p1;
        if (rival.feintBaitTimer > 0 && Math.abs(rival.x - f.x) < 350) {
          rival.feintBaitTimer = 0;
          rival.baits += 1;
          f.baitedTimer = 0.68;
          addCallout('骗刀!', rival.x, -128, PAL.gold, 0.78, 17);
        }
      } else if (action === 'feint') {
        if (f.feintCooldown > 0) return;
        f.state = 'feint';
        f.stateDur = FEINT_DUR;
        f.stateTimer = FEINT_DUR;
        f.feintCooldown = FEINT_COOLDOWN;
        f.feintBaitTimer = 0.72;
        f.feints += 1;
        // Identical brief glint & soft draw hiss as a normal Iaido Slash!
        f.glintDur = SLASH_START_DUR;
        f.glintTimer = SLASH_START_DUR;
        f.glintIsRiposte = false;
        f.vx = f.dir * 545;
        f.ghostCooldown = 0.025;
        playScabbardGlint(false);
        spawnDust(f.x, f.dir, 4, 0.85);
      }
    }

    function handleParrySuccess(attacker, defender) {
      defender.parries += 1;
      defender.state = 'idle';
      defender.stateTimer = 0;
      defender.stateDur = 0;
      defender.riposteWindow = RIPOSTE_WINDOW;
      defender.vx = -defender.dir * 64;
      defender.parryLift = 1;
      defender.bufferAction = null;

      attacker.state = 'stagger';
      attacker.stateDur = STAGGER_DUR;
      attacker.stateTimer = STAGGER_DUR;
      attacker.isRiposte = false;
      attacker.vx = -attacker.dir * 320;
      attacker.bufferAction = null;

      state.roundRally += 1;
      if (state.roundRally > state.maxRally) state.maxRally = state.roundRally;

      const midX = (attacker.x + defender.x) * 0.5;
      spawnRing(midX, -68, 128, PAL.ink, 9, 0.36);
      spawnRing(midX, -68, 86, PAL.goldBright, 4.5, 0.26);
      spawnSparks(midX, -68, 28, PAL.goldBright, 390);
      spawnSparks(midX, -68, 14, PAL.white, 290);
      spawnInkBurst(midX, -68, 12, -attacker.dir, PAL.ink);
      spawnSkid(attacker.x, -attacker.dir * 64);
      spawnDust(attacker.x, -attacker.dir, 6, 1.1);
      sliceLeavesAlong(midX - 58, midX + 58, -68, -attacker.dir, 48);

      playKatanaClang(false);
      state.hitStop = 0.115;
      addShake(11, -attacker.dir, -0.35);

      addCallout('见切! MIKIRI!', midX, -142, PAL.gold, 1.0, 22);
      addCallout('破绽硬直', attacker.x, -114, PAL.crimson, 0.78, 15);
    }

    function handleBladeClash(a, b) {
      const midX = (a.x + b.x) * 0.5;
      for (const f of [a, b]) {
        f.state = 'slashRec';
        f.stateDur = 0.22;
        f.stateTimer = 0.22;
        f.isRiposte = false;
        f.riposteWindow = 0;
        f.glintTimer = 0;
        f.vx = -f.dir * 420;
        f.drawExtend = 0.85;
        f.bufferAction = null;
        spawnSkid(f.x, -f.dir * 58);
        spawnDust(f.x, -f.dir, 6, 1.15);
      }

      state.clashes += 1;
      state.roundRally += 1;
      if (state.roundRally > state.maxRally) state.maxRally = state.roundRally;

      spawnRing(midX, -66, 108, PAL.white, 7, 0.24);
      spawnRing(midX, -66, 132, PAL.ink, 5, 0.34);
      spawnSparks(midX, -66, 32, PAL.white, 420);
      spawnSparks(midX, -66, 18, PAL.goldBright, 320);
      sliceLeavesAlong(midX - 66, midX + 66, -66, 1, 54);

      playKatanaClang(true);
      state.hitStop = 0.095;
      addShake(10, 0.85, 0.5);
      addCallout('锷迫! CLASH!', midX, -140, PAL.ink, 0.92, 21);
    }

    function scoreKill(attacker, defender) {
      attacker.score += 1;
      if (attacker.isRiposte) attacker.riposteKills += 1;

      const wasRiposte = attacker.isRiposte;
      const wasBaited = defender.baitedTimer > 0 && defender.state === 'parryRec';
      const origX = attacker.x;
      const defX = defender.x;
      const dir = attacker.dir;
      const killY = -64;

      // Iconic pass-through zanshin flash if arena space behind victim allows
      const passX = defX + dir * 88;
      if (passX >= ARENA_MIN + 8 && passX <= ARENA_MAX - 8) {
        for (let i = 0; i < 3; i++) {
          attacker.x = lerp(origX, passX, i / 3);
          spawnAfterimage(attacker, 0.42 - i * 0.09, wasRiposte ? PAL.crimson : PAL.ink);
        }
        attacker.x = passX;
        spawnSkid(passX, -dir * 72);
      } else {
        attacker.x = clamp(defX - dir * 68, ARENA_MIN, ARENA_MAX);
        spawnSkid(attacker.x, -dir * 52);
      }

      attacker.state = 'slashRec';
      attacker.stateDur = 1.6;
      attacker.stateTimer = 1.6;
      attacker.vx = dir * 165;
      attacker.drawExtend = 1;
      attacker.crouch = 1.25;
      attacker.lean = 0.45;
      attacker.glintTimer = 0;

      defender.state = 'hit';
      defender.stateDur = 1.6;
      defender.stateTimer = 1.6;
      defender.vx = dir * 115;
      defender.hitFlash = 1;
      defender.glintTimer = 0;

      state.phase = 'kill';
      state.killSimTick = ctx.getSimTick ? ctx.getSimTick() : 0;
      state.killerId = attacker.id;
      state.killYOff = killY;
      state.hitStop = 0.135;
      state.slowMoTimer = 0.45;
      state.timeScale = 0.25;
      state.inkFlash = 1.0;
      state.killTimer = 1.4;
      state.sheathPlayed = false;

      if (wasRiposte) {
        state.killBanner = '见切反杀!';
        state.killSub = `MIKIRI RIPOSTE · ${attacker.name} 胜出`;
      } else if (wasBaited) {
        state.killBanner = '诱敌一闪!';
        state.killSub = `FEINT PUNISH · ${attacker.name} 胜出`;
      } else {
        state.killBanner = '一闪! ISSEN!';
        state.killSub = `${attacker.name} 一刀决胜 (${state.p1.score} : ${state.p2.score})`;
      }

      // Dramatic full-screen slash ribbon & sliced hat / petals / ink splatter
      slashArcs.push({
        x0: -60,
        x1: 1060,
        y0: killY + 6,
        y1: killY - 6,
        isRiposte: true,
        isKill: true,
        life: 0.52,
        maxLife: 0.52,
      });
      spawnRing(defX, killY, 155, wasRiposte ? PAL.goldBright : PAL.crimson, 7, 0.42);
      spawnSparks(defX, killY, 26, wasRiposte ? PAL.goldBright : PAL.white, 430, dir);
      spawnInkBurst(defX, killY, 18, dir, PAL.crimson);
      spawnInkBurst(defX, killY, 12, dir, PAL.ink);
      spawnSlicedHat(defender, dir);

      // Burst extra drifting crimson petals & slice leaves along the issen line
      sliceLeavesAlong(-20, 1020, killY, dir, 62, true);
      for (let i = 0; i < 14; i++) {
        cutLeaves.push({
          lx: defX + (Math.random() - 0.5) * 44,
          yOff: killY + (Math.random() - 0.5) * 32,
          vx: dir * (75 + Math.random() * 210) + (Math.random() - 0.5) * 80,
          vy: -130 + Math.random() * 190,
          size: 7 + Math.random() * 5,
          angle: Math.random() * Math.PI * 2,
          cutAng: (Math.random() - 0.5) * 0.5,
          side: i % 2 === 0 ? -1 : 1,
          spin: (Math.random() - 0.5) * 10,
          color: MAPLE_COLORS[i % MAPLE_COLORS.length],
          life: 1.3 + Math.random() * 0.5,
          maxLife: 1.8,
        });
      }

      playIssenKill(wasRiposte);
      addShake(15, dir, 0.35);
      addCallout(wasRiposte ? '见切反杀!' : '一闪!', defX, -148, PAL.crimsonBright, 1.15, 28);

      ctx.reportScore(Math.max(state.p1.score, state.p2.score));
      updateHud();
    }

    // ---- Simulation Update ----
    function updateScarf(f, dt) {
      const windX = -32 + Math.sin(state.time * 2.1 + f.id * 1.9) * 14;
      const windY = Math.cos(state.time * 3.4 + f.id) * 9;
      f.scarf[0].x = 0;
      f.scarf[0].y = 0;
      const dragX = (-f.vx * 0.055 + windX * 0.24) * f.drawDir;
      const segLen = 7.4;
      for (let i = 1; i < f.scarf.length; i++) {
        const prev = f.scarf[i - 1];
        const cur = f.scarf[i];
        const flutter = Math.sin(state.time * (9 + Math.abs(f.vx) * 0.018) - i * 1.05 + f.id) * (2.2 + i * 0.7);
        const tx = prev.x - segLen + clamp(dragX * 0.16, -5.5, 4.2);
        const ty = prev.y + 1.8 + (windY * 0.08 + flutter) * 0.45;
        const k = clamp(dt * (20 - i * 1.4), 0, 1);
        cur.x = lerp(cur.x, tx, k);
        cur.y = lerp(cur.y, ty, k);
        const dx = cur.x - prev.x;
        const dy = cur.y - prev.y;
        const d = Math.hypot(dx, dy) || 1;
        cur.x = prev.x + (dx / d) * segLen;
        cur.y = prev.y + (dy / d) * segLen;
      }
    }

    function updateSamurai(f, dt, leftCode, rightCode) {
      f.riposteWindow = Math.max(0, f.riposteWindow - dt);
      f.feintCooldown = Math.max(0, f.feintCooldown - dt);
      f.feintBaitTimer = Math.max(0, f.feintBaitTimer - dt);
      f.baitedTimer = Math.max(0, f.baitedTimer - dt);
      f.glintTimer = Math.max(0, f.glintTimer - dt);
      f.hitFlash = Math.max(0, f.hitFlash - dt * 2.8);

      if (f.bufferTimer > 0) {
        f.bufferTimer -= dt;
        if (f.bufferTimer <= 0) f.bufferAction = null;
      }

      if (f.state === 'idle' && f.bufferAction && state.phase === 'fight') {
        const act = f.bufferAction;
        f.bufferAction = null;
        f.bufferTimer = 0;
        executeAction(f, act);
      }

      const prevX = f.x;

      if (f.state === 'idle') {
        const moveL = heldKeys.has(leftCode);
        const moveR = heldKeys.has(rightCode);
        const moveDir = moveL && !moveR ? -1 : moveR && !moveL ? 1 : 0;

        if (moveDir !== 0 && state.phase === 'fight') {
          const spd = moveDir === f.dir ? 244 : 266;
          f.vx = lerp(f.vx, moveDir * spd, clamp(dt * 19, 0, 1));
          const prevSin = Math.sin(f.stepPhase);
          f.stepPhase += dt * 13.5;
          if (prevSin < 0 && Math.sin(f.stepPhase) >= 0) {
            spawnDust(f.x, moveDir, 3, 0.72);
          }
        } else {
          f.vx *= Math.pow(0.0008, dt);
        }
        f.crouch = lerp(f.crouch, 0.65, clamp(dt * 13, 0, 1));
        f.lean = lerp(f.lean, 0.16, clamp(dt * 13, 0, 1));
        f.drawExtend = lerp(f.drawExtend, 0, clamp(dt * 16, 0, 1));
        f.parryLift = lerp(f.parryLift, 0, clamp(dt * 15, 0, 1));
      } else {
        f.stateTimer -= dt;
        if (f.state === 'slashStart') {
          f.vx *= Math.pow(0.02, dt);
          f.crouch = lerp(f.crouch, 1.28, clamp(dt * 30, 0, 1));
          f.lean = lerp(f.lean, 0.36, clamp(dt * 28, 0, 1));
          f.drawExtend = lerp(f.drawExtend, -0.15, clamp(dt * 26, 0, 1));
          f.parryLift = lerp(f.parryLift, 0, clamp(dt * 24, 0, 1));
          if (f.stateTimer <= 0) {
            f.state = 'slashActive';
            f.stateDur = f.isRiposte ? RIPOSTE_ACTIVE_DUR : SLASH_ACTIVE_DUR;
            f.stateTimer = f.stateDur;
            f.slashStartedAt = state.time;
            f.slashOriginX = f.x;
            f.slashPrevX = f.x;
            f.vx = f.dir * (f.isRiposte ? 1140 : 880);
            f.ghostCooldown = 0;
            playSlashWhip(f.isRiposte);
            spawnDust(f.x, f.dir, f.isRiposte ? 8 : 5, f.isRiposte ? 1.3 : 1.0);
            spawnSkid(f.x, f.dir * (f.isRiposte ? 76 : 54));
          }
        } else if (f.state === 'slashActive') {
          f.vx *= Math.pow(0.022, dt);
          f.crouch = lerp(f.crouch, 1.32, clamp(dt * 36, 0, 1));
          f.lean = lerp(f.lean, 0.54, clamp(dt * 36, 0, 1));
          f.drawExtend = lerp(f.drawExtend, 1, clamp(dt * 42, 0, 1));
          f.ghostCooldown -= dt;
          if (f.ghostCooldown <= 0) {
            spawnAfterimage(f, f.isRiposte ? 0.36 : 0.24, f.isRiposte ? PAL.crimson : PAL.ink);
            f.ghostCooldown = 0.032;
          }
          if (f.stateTimer <= 0) {
            const reach = f.isRiposte ? RIPOSTE_REACH : SLASH_REACH;
            slashArcs.push({
              x0: f.slashOriginX - f.dir * 20,
              x1: f.x + f.dir * reach * 0.92,
              y0: -60,
              y1: -66,
              isRiposte: f.isRiposte,
              isKill: false,
              life: 0.22,
              maxLife: 0.22,
            });
            f.state = 'slashRec';
            f.stateDur = f.isRiposte ? RIPOSTE_REC_DUR : SLASH_REC_DUR;
            f.stateTimer = f.stateDur;
            f.vx *= 0.26;
          }
        } else if (f.state === 'slashRec') {
          f.vx *= Math.pow(0.0005, dt);
          f.crouch = lerp(f.crouch, state.phase === 'kill' ? 1.18 : 0.82, clamp(dt * 9, 0, 1));
          f.lean = lerp(f.lean, state.phase === 'kill' ? 0.40 : 0.20, clamp(dt * 9, 0, 1));
          f.drawExtend = lerp(f.drawExtend, state.phase === 'kill' ? 0.95 : 0.65, clamp(dt * 8, 0, 1));
          if (f.stateTimer <= 0 && state.phase === 'fight') {
            f.state = 'idle';
            f.isRiposte = false;
          }
        } else if (f.state === 'parryActive') {
          f.vx *= Math.pow(0.008, dt);
          f.crouch = lerp(f.crouch, 0.72, clamp(dt * 20, 0, 1));
          f.lean = lerp(f.lean, -0.08, clamp(dt * 24, 0, 1));
          f.parryLift = lerp(f.parryLift, 1, clamp(dt * 34, 0, 1));
          if (f.stateTimer <= 0) {
            f.state = 'parryRec';
            f.stateDur = PARRY_REC_DUR;
            f.stateTimer = PARRY_REC_DUR;
          }
        } else if (f.state === 'parryRec') {
          f.vx *= Math.pow(0.008, dt);
          f.lean = lerp(f.lean, 0.08, clamp(dt * 10, 0, 1));
          f.parryLift = lerp(f.parryLift, 0.28, clamp(dt * 9, 0, 1));
          if (f.stateTimer <= 0) f.state = 'idle';
        } else if (f.state === 'feint') {
          f.vx *= Math.pow(0.0028, dt);
          const elapsed = f.stateDur - f.stateTimer;
          // Mirror slashStart crouch tightly during first 90ms so rival truly must read it!
          if (elapsed < SLASH_START_DUR) {
            f.crouch = lerp(f.crouch, 1.24, clamp(dt * 30, 0, 1));
            f.lean = lerp(f.lean, 0.34, clamp(dt * 28, 0, 1));
            f.drawExtend = lerp(f.drawExtend, -0.15, clamp(dt * 26, 0, 1));
          } else {
            f.crouch = lerp(f.crouch, 0.72, clamp(dt * 18, 0, 1));
            f.lean = lerp(f.lean, 0.14, clamp(dt * 18, 0, 1));
            f.drawExtend = lerp(f.drawExtend, 0, clamp(dt * 22, 0, 1));
          }
          f.ghostCooldown -= dt;
          if (f.ghostCooldown <= 0 && elapsed > 0.03) {
            spawnAfterimage(f, 0.28, f.accent);
            f.ghostCooldown = 0.048;
          }
          if (f.stateTimer <= 0) f.state = 'idle';
        } else if (f.state === 'stagger') {
          f.vx *= Math.pow(0.012, dt);
          f.crouch = lerp(f.crouch, 0.35, clamp(dt * 10, 0, 1));
          f.lean = lerp(f.lean, -0.34, clamp(dt * 14, 0, 1));
          f.drawExtend = lerp(f.drawExtend, -0.3, clamp(dt * 12, 0, 1));
          f.parryLift = lerp(f.parryLift, 0, clamp(dt * 14, 0, 1));
          if (f.stateTimer <= 0) {
            f.state = 'idle';
            f.isRiposte = false;
          }
        } else if (f.state === 'hit') {
          f.vx *= Math.pow(0.008, dt);
          f.lean = lerp(f.lean, 0.26, clamp(dt * 5.5, 0, 1));
          f.kneel = lerp(f.kneel, 1, clamp(dt * 4.8, 0, 1));
        }
      }

      f.x = clamp(f.x + f.vx * dt, ARENA_MIN, ARENA_MAX);

      // Physically slice drifting maple leaves along the moving katana line!
      if (f.state === 'slashActive') {
        const reach = f.isRiposte ? RIPOSTE_REACH : SLASH_REACH;
        sliceLeavesAlong(prevX, f.x + f.dir * reach * 0.9, -63, f.dir, f.isRiposte ? 38 : 32);
        f.slashPrevX = f.x;
      }

      updateScarf(f, dt);
    }

    function resolveCombat() {
      const p1 = state.p1;
      const p2 = state.p2;
      const d = p2.x - p1.x;

      const p1Act = p1.state === 'slashActive';
      const p2Act = p2.state === 'slashActive';
      const p1Reach = p1.isRiposte ? RIPOSTE_REACH : SLASH_REACH;
      const p2Reach = p2.isRiposte ? RIPOSTE_REACH : SLASH_REACH;

      // Simultaneous Blade Clash (Tsubazeriai) within 45ms
      if (p1Act && p2Act && d <= Math.max(p1Reach, p2Reach) + 24) {
        const diff = p1.slashStartedAt - p2.slashStartedAt;
        if (Math.abs(diff) <= CLASH_WINDOW) {
          handleBladeClash(p1, p2);
          return;
        }
        if (diff < 0 && d <= p1Reach) { scoreKill(p1, p2); return; }
        if (diff > 0 && d <= p2Reach) { scoreKill(p2, p1); return; }
      }

      // Point-blank clash fairness: if one enters active while rival is <= 45ms from active
      if (p1Act && p2.state === 'slashStart' && !p1.isRiposte && d <= p1Reach + 12) {
        if ((p1.stateDur - p1.stateTimer) + p2.stateTimer <= CLASH_WINDOW) {
          handleBladeClash(p1, p2);
          return;
        }
      }
      if (p2Act && p1.state === 'slashStart' && !p2.isRiposte && d <= p2Reach + 12) {
        if ((p2.stateDur - p2.stateTimer) + p1.stateTimer <= CLASH_WINDOW) {
          handleBladeClash(p1, p2);
          return;
        }
      }

      if (p1Act) {
        if (p2.state === 'parryActive' && d <= Math.max(PARRY_CATCH_RANGE, p1Reach + 16)) {
          handleParrySuccess(p1, p2);
          return;
        }
        if (d <= p1Reach) {
          scoreKill(p1, p2);
          return;
        }
      }

      if (p2Act) {
        if (p1.state === 'parryActive' && d <= Math.max(PARRY_CATCH_RANGE, p2Reach + 16)) {
          handleParrySuccess(p2, p1);
          return;
        }
        if (d <= p2Reach) {
          scoreKill(p2, p1);
          return;
        }
      }
    }

    function updateVfx(simDt, realDt) {
      for (let i = 0; i < leaves.length; i++) {
        const lf = leaves[i];
        lf.lx += (lf.vx + Math.sin(state.time * 1.4 + lf.swayPhase) * lf.swayAmp) * simDt;
        lf.yOff += lf.vy * simDt;
        lf.angle += lf.spin * simDt;
        lf.flip += lf.flipSpd * simDt;
        if (lf.yOff > 22 || lf.lx < -90) leaves[i] = spawnLeaf(false);
      }
      for (let i = cutLeaves.length - 1; i >= 0; i--) {
        const cl = cutLeaves[i];
        cl.lx += cl.vx * simDt;
        cl.yOff += cl.vy * simDt;
        cl.vx *= Math.pow(0.28, simDt);
        cl.vy = Math.min(82, cl.vy + 150 * simDt);
        cl.angle += cl.spin * simDt;
        cl.life -= simDt;
        if (cl.yOff > 12) { cl.yOff = 12; cl.vy = 0; cl.vx *= 0.6; cl.spin *= 0.6; }
        if (cl.life <= 0) cutLeaves.splice(i, 1);
      }
      for (let i = hatPieces.length - 1; i >= 0; i--) {
        const hp = hatPieces[i];
        hp.lx += hp.vx * simDt;
        hp.yOff += hp.vy * simDt;
        hp.vy += 460 * simDt;
        hp.angle += hp.spin * simDt;
        if (hp.yOff >= -4) {
          hp.yOff = -4;
          if (!hp.bounced) {
            hp.bounced = true;
            hp.vy = -85;
            hp.vx *= 0.55;
            hp.spin *= 0.55;
            spawnDust(hp.lx, hp.side, 3, 0.7);
          } else {
            hp.vy = 0;
            hp.vx *= Math.pow(0.02, simDt);
            hp.spin *= Math.pow(0.02, simDt);
          }
        }
      }
      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i];
        sp.lx += sp.vx * simDt;
        sp.yOff += sp.vy * simDt;
        sp.vy += 480 * simDt;
        sp.life -= simDt;
        if (sp.life <= 0) sparks.splice(i, 1);
      }
      for (let i = inkDrops.length - 1; i >= 0; i--) {
        const id = inkDrops[i];
        id.lx += id.vx * simDt;
        id.yOff += id.vy * simDt;
        id.vy += 380 * simDt;
        id.life -= simDt;
        if (id.yOff > 10 || id.life <= 0) inkDrops.splice(i, 1);
      }
      for (let i = dustPuffs.length - 1; i >= 0; i--) {
        const p = dustPuffs[i];
        p.lx += p.vx * simDt;
        p.yOff += p.vy * simDt;
        p.r += 9 * simDt;
        p.life -= simDt;
        if (p.life <= 0) dustPuffs.splice(i, 1);
      }
      for (let i = skidMarks.length - 1; i >= 0; i--) {
        skidMarks[i].life -= realDt;
        if (skidMarks[i].life <= 0) skidMarks.splice(i, 1);
      }
      for (let i = rings.length - 1; i >= 0; i--) {
        rings[i].life -= realDt;
        if (rings[i].life <= 0) rings.splice(i, 1);
      }
      for (let i = slashArcs.length - 1; i >= 0; i--) {
        slashArcs[i].life -= realDt;
        if (slashArcs[i].life <= 0) slashArcs.splice(i, 1);
      }
      for (let i = afterimages.length - 1; i >= 0; i--) {
        afterimages[i].life -= realDt;
        if (afterimages[i].life <= 0) afterimages.splice(i, 1);
      }
      for (let i = callouts.length - 1; i >= 0; i--) {
        callouts[i].yOff -= 20 * realDt;
        callouts[i].life -= realDt;
        if (callouts[i].life <= 0) callouts.splice(i, 1);
      }
    }

    function update(dt) {
      if (getTargetScore() !== lastTargetScore) updateHud();

      state.shakeMag = Math.max(0, state.shakeMag - dt * 44);
      state.shakeX *= Math.pow(0.002, dt);
      state.shakeY *= Math.pow(0.002, dt);

      if (state.hitStop > 0) {
        state.hitStop = Math.max(0, state.hitStop - dt);
        if (state.inkFlash > 0.65) state.inkFlash = Math.max(0.65, state.inkFlash - dt * 1.4);
        return;
      }

      if (state.inkFlash > 0) {
        state.inkFlash = Math.max(0, state.inkFlash - dt * 4.2);
      }

      if (state.slowMoTimer > 0) {
        state.slowMoTimer = Math.max(0, state.slowMoTimer - dt);
        state.timeScale = 0.25;
      } else if (state.phase === 'kill') {
        state.timeScale = lerp(state.timeScale, 0.72, clamp(dt * 4.5, 0, 1));
      } else {
        state.timeScale = 1;
      }

      const simDt = dt * state.timeScale;
      state.time += simDt;
      updateVfx(simDt, dt);

      if (state.phase === 'intro') {
        updateScarf(state.p1, dt);
        updateScarf(state.p2, dt);
        state.introTimer -= dt;
        if (state.introTimer <= 0) {
          state.phase = 'fight';
          addCallout('斩! 开始!', ARENA_CENTER, -162, PAL.crimson, 0.72, 24);
          playHyoshigi(true);
        }
        return;
      }

      if (state.phase === 'fight') {
        updateSamurai(state.p1, dt, 'KeyA', 'KeyD');
        updateSamurai(state.p2, dt, 'ArrowLeft', 'ArrowRight');

        if (state.p2.x - state.p1.x < MIN_SEPARATION) {
          const mid = (state.p1.x + state.p2.x) * 0.5;
          state.p1.x = clamp(mid - MIN_SEPARATION * 0.5, ARENA_MIN, ARENA_MAX - MIN_SEPARATION);
          state.p2.x = clamp(state.p1.x + MIN_SEPARATION, ARENA_MIN + MIN_SEPARATION, ARENA_MAX);
        }
        resolveCombat();
      } else if (state.phase === 'kill') {
        updateSamurai(state.p1, simDt, '__none', '__none');
        updateSamurai(state.p2, simDt, '__none', '__none');
        state.killTimer -= dt;
        if (!state.sheathPlayed && state.killTimer <= 0.42) {
          state.sheathPlayed = true;
          playSheathClick();
        }
        if (state.killTimer <= 0) {
          const target = getTargetScore();
          if (state.p1.score >= target || state.p2.score >= target) {
            state.phase = 'matchover';
            state.matchOverLock = 0.35;
            state.winner = state.p1.score >= target ? 1 : 2;
            ctx.reportState('won');
            ctx.reportScore(Math.max(state.p1.score, state.p2.score));
            playVictoryChord();
          } else {
            resetRound();
          }
        }
      } else if (state.phase === 'matchover') {
        state.matchOverLock = Math.max(0, state.matchOverLock - dt);
        updateScarf(state.p1, dt * 0.6);
        updateScarf(state.p2, dt * 0.6);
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

    function traceMapleLeaf(r) {
      c.beginPath();
      c.moveTo(0, r * 0.72);
      c.lineTo(-r * 0.24, r * 0.35);
      c.lineTo(-r * 0.88, r * 0.42);
      c.lineTo(-r * 0.52, r * 0.04);
      c.lineTo(-r * 0.96, -r * 0.32);
      c.lineTo(-r * 0.32, -r * 0.22);
      c.lineTo(0, -r * 1.0);
      c.lineTo(r * 0.32, -r * 0.22);
      c.lineTo(r * 0.96, -r * 0.32);
      c.lineTo(r * 0.52, r * 0.04);
      c.lineTo(r * 0.88, r * 0.42);
      c.lineTo(r * 0.24, r * 0.35);
      c.closePath();
    }

    function drawZenGarden(isWoodblock) {
      const fy = viewMap.floorY;

      if (isWoodblock) {
        // Stark Kurosawa sumi-e freeze frame!
        c.fillStyle = PAL.paperLight;
        c.fillRect(0, 0, W, H);
        const sunR = Math.min(W, H) * 0.16;
        c.fillStyle = PAL.crimson;
        c.beginPath();
        c.arc(W * 0.5, fy * 0.48, sunR, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#e7e0d0';
        c.fillRect(0, fy, W, H - fy);
        c.strokeStyle = PAL.ink;
        c.lineWidth = 2.5;
        c.beginPath();
        c.moveTo(0, fy);
        c.lineTo(W, fy);
        c.stroke();
        return;
      }

      // 1. Warm misty morning sky
      const sky = c.createLinearGradient(0, 0, 0, fy);
      sky.addColorStop(0, '#e9e2d2');
      sky.addColorStop(0.52, PAL.paper);
      sky.addColorStop(1, '#f6efe2');
      c.fillStyle = sky;
      c.fillRect(0, 0, W, fy + 2);

      // 2. Soft vermilion-amber morning sun
      const sunX = W * 0.5;
      const sunY = fy * 0.48;
      const sunR = clamp(Math.min(W, H) * 0.145, 58, 112);
      const sunGlow = c.createRadialGradient(sunX, sunY, sunR * 0.4, sunX, sunY, sunR * 2.4);
      sunGlow.addColorStop(0, 'rgba(217, 119, 6, 0.14)');
      sunGlow.addColorStop(0.55, 'rgba(185, 28, 28, 0.05)');
      sunGlow.addColorStop(1, 'rgba(240, 236, 225, 0)');
      c.fillStyle = sunGlow;
      c.beginPath();
      c.arc(sunX, sunY, sunR * 2.4, 0, Math.PI * 2);
      c.fill();

      const sunDisc = c.createLinearGradient(sunX, sunY - sunR, sunX, sunY + sunR);
      sunDisc.addColorStop(0, 'rgba(185, 28, 28, 0.24)');
      sunDisc.addColorStop(1, 'rgba(217, 119, 6, 0.09)');
      c.fillStyle = sunDisc;
      c.beginPath();
      c.arc(sunX, sunY, sunR, 0, Math.PI * 2);
      c.fill();

      // 3. Layered ink-wash distant mountain ridges
      const drawRidge = (baseFrac, ampFrac, freq1, freq2, phase, fill) => {
        c.fillStyle = fill;
        c.beginPath();
        c.moveTo(0, fy);
        for (let x = 0; x <= W + 24; x += 24) {
          const u = x / W;
          const y = fy * baseFrac
            - Math.sin(u * Math.PI * freq1 + phase) * fy * ampFrac
            - Math.cos(u * Math.PI * freq2 + phase * 1.7) * fy * ampFrac * 0.42;
          c.lineTo(x, y);
        }
        c.lineTo(W, fy);
        c.closePath();
        c.fill();
      };
      drawRidge(0.68, 0.16, 1.8, 4.1, 0.4, 'rgba(92, 95, 88, 0.13)');
      drawRidge(0.76, 0.12, 2.3, 5.2, 1.9, 'rgba(68, 72, 66, 0.17)');
      drawRidge(0.85, 0.075, 2.9, 6.4, 3.3, 'rgba(46, 50, 44, 0.18)');

      // 4. Misty faded-vermilion Torii gate centered in distance
      const tx = W * 0.5;
      const th = clamp(fy * 0.34, 92, 185);
      const tw = th * 0.84;
      c.save();
      c.globalAlpha = 0.28;
      c.fillStyle = PAL.crimsonDark;
      // Pillars
      c.fillRect(tx - tw * 0.34, fy - th, tw * 0.085, th);
      c.fillRect(tx + tw * 0.255, fy - th, tw * 0.085, th);
      // Lower tie beam (nuki)
      c.fillRect(tx - tw * 0.48, fy - th * 0.78, tw * 0.96, th * 0.068);
      // Center tablet (gakuzuka)
      c.fillRect(tx - tw * 0.055, fy - th * 0.95, tw * 0.11, th * 0.18);
      // Curved upper lintel (kasagi)
      c.fillStyle = PAL.ink;
      c.beginPath();
      c.moveTo(tx - tw * 0.58, fy - th * 1.02);
      c.quadraticCurveTo(tx, fy - th * 0.92, tx + tw * 0.58, fy - th * 1.02);
      c.lineTo(tx + tw * 0.52, fy - th * 0.91);
      c.quadraticCurveTo(tx, fy - th * 0.85, tx - tw * 0.52, fy - th * 0.91);
      c.closePath();
      c.fill();
      c.restore();

      // 5. Left gnarled black pine silhouette & weathered stone lantern (toro)
      const ps = clamp(W / 1080, 0.58, 1.15);
      c.save();
      c.globalAlpha = 0.34;
      c.strokeStyle = PAL.pine;
      c.lineCap = 'round';
      c.lineWidth = 11 * ps;
      c.beginPath();
      c.moveTo(toX(28), fy + 2);
      c.quadraticCurveTo(toX(18), fy - 95 * ps, toX(88), fy - 178 * ps);
      c.quadraticCurveTo(toX(132), fy - 220 * ps, toX(188), fy - 210 * ps);
      c.stroke();
      c.lineWidth = 6 * ps;
      c.beginPath();
      c.moveTo(toX(66), fy - 148 * ps);
      c.quadraticCurveTo(toX(128), fy - 156 * ps, toX(170), fy - 134 * ps);
      c.stroke();
      // Pine foliage pads
      c.fillStyle = PAL.pine;
      const pads = [[96, 188, 56], [156, 208, 62], [202, 206, 44], [152, 138, 46], [52, 152, 42]];
      for (const [px, py, pr] of pads) {
        c.beginPath();
        c.ellipse(toX(px), fy - py * ps, pr * ps, pr * 0.32 * ps, -0.06, Math.PI, 0, false);
        c.quadraticCurveTo(toX(px), fy - (py - 8) * ps, toX(px) - pr * ps, fy - py * ps);
        c.fill();
      }
      c.restore();

      // Stone lantern (tōrō) near far left
      const lxToro = toX(142);
      c.save();
      c.fillStyle = '#8b8579';
      c.globalAlpha = 0.65;
      c.fillRect(lxToro - 5 * ps, fy - 42 * ps, 10 * ps, 42 * ps);
      c.fillRect(lxToro - 11 * ps, fy - 47 * ps, 22 * ps, 6 * ps);
      c.fillRect(lxToro - 8 * ps, fy - 62 * ps, 16 * ps, 15 * ps);
      c.beginPath();
      c.moveTo(lxToro - 19 * ps, fy - 61 * ps);
      c.quadraticCurveTo(lxToro, fy - 76 * ps, lxToro + 19 * ps, fy - 61 * ps);
      c.closePath();
      c.fill();
      const flicker = 0.55 + Math.sin(state.time * 7.2) * 0.2;
      c.fillStyle = `rgba(245, 184, 46, ${flicker})`;
      c.fillRect(lxToro - 3.5 * ps, fy - 58 * ps, 7 * ps, 8 * ps);
      c.restore();

      // 6. Overhanging crimson maple branches (kept well below y=56 on the right for Hub pill!)
      const drawMapleBranch = (isRight) => {
        c.save();
        const bx = isRight ? W + 6 : -6;
        const dir = isRight ? -1 : 1;
        const by = isRight ? Math.max(96, fy * 0.34) : Math.max(82, fy * 0.26);
        const span = clamp(W * (isRight ? 0.19 : 0.13), 88, 220);
        c.strokeStyle = 'rgba(28, 22, 20, 0.72)';
        c.lineCap = 'round';
        c.lineWidth = (isRight ? 5.5 : 4.2) * ps;
        c.beginPath();
        c.moveTo(bx, by);
        c.quadraticCurveTo(bx + dir * span * 0.48, by + 18 * ps, bx + dir * span, by + 56 * ps);
        c.stroke();
        c.lineWidth = 2.6 * ps;
        c.beginPath();
        c.moveTo(bx + dir * span * 0.42, by + 16 * ps);
        c.quadraticCurveTo(bx + dir * span * 0.68, by - 4 * ps, bx + dir * span * 0.88, by + 12 * ps);
        c.stroke();

        const cluster = isRight ? rightCanopy : leftCanopy;
        const sway = Math.sin(state.time * 1.1 + (isRight ? 1.5 : 0)) * 3;
        for (const cl of cluster) {
          const cx = bx + dir * (span * 0.48 + cl.ox * span * 0.56) + sway;
          const cy = Math.max(66, by + 26 * ps + cl.oy * 58 * ps);
          c.save();
          c.translate(cx, cy);
          c.rotate(cl.ox * 2.2);
          c.globalAlpha = cl.a * 0.78;
          c.fillStyle = cl.col;
          traceMapleLeaf(11 * cl.r * ps);
          c.fill();
          c.restore();
        }
        c.restore();
      };
      drawMapleBranch(false);
      drawMapleBranch(true);

      // 7. Drifting morning mist ribbons
      for (const mb of mistBands) {
        const my = fy * mb.yFrac;
        const mh = fy * mb.hFrac;
        const mg = c.createLinearGradient(0, my - mh, 0, my + mh);
        mg.addColorStop(0, 'rgba(246, 242, 233, 0)');
        mg.addColorStop(0.5, `rgba(246, 242, 233, ${mb.alpha})`);
        mg.addColorStop(1, 'rgba(246, 242, 233, 0)');
        c.fillStyle = mg;
        const offset = Math.sin(state.time * 0.18 + mb.phase) * 40;
        c.fillRect(-40 + offset, my - mh, W + 80, mh * 2);
      }

      // 8. Low garden curb wall (tsuijibei) separating mist from zen gravel
      c.fillStyle = '#d4cbb8';
      c.fillRect(0, fy - 10, W, 10);
      c.fillStyle = '#524d45';
      c.fillRect(0, fy - 13, W, 3.5);

      // 9. Mossy zen rocks (iwakura) resting behind the dueling strip
      const drawRock = (lx, rx, ry, mossBias) => {
        const sx = toX(lx);
        const s = viewMap.charScale;
        const w = rx * s;
        const h = ry * s;
        c.save();
        c.fillStyle = 'rgba(20, 20, 20, 0.16)';
        c.beginPath();
        c.ellipse(sx + 4 * s, fy + 2 * s, w * 1.12, 5 * s, 0, 0, Math.PI * 2);
        c.fill();

        const rg = c.createLinearGradient(sx, fy - h, sx, fy);
        rg.addColorStop(0, '#63605a');
        rg.addColorStop(1, '#3b3935');
        c.fillStyle = rg;
        c.beginPath();
        c.moveTo(sx - w, fy + 1);
        c.lineTo(sx - w * 0.72, fy - h * 0.72);
        c.lineTo(sx - w * 0.12, fy - h);
        c.lineTo(sx + w * 0.56, fy - h * 0.76);
        c.lineTo(sx + w, fy + 1);
        c.closePath();
        c.fill();

        // Moss cap
        c.fillStyle = PAL.moss;
        c.beginPath();
        c.ellipse(sx + mossBias * w * 0.35, fy - h * 0.68, w * 0.42, h * 0.22, mossBias * 0.2, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = PAL.mossLight;
        c.beginPath();
        c.ellipse(sx + mossBias * w * 0.3 - 2, fy - h * 0.74, w * 0.22, h * 0.1, 0, 0, Math.PI * 2);
        c.fill();
        c.restore();
      };
      drawRock(212, 30, 24, -0.4);
      drawRock(236, 17, 13, 0.4);
      drawRock(794, 34, 28, 0.35);
      drawRock(765, 19, 14, -0.5);

      // 10. Raked Zen Gravel (Karesansui) floor
      const fg = c.createLinearGradient(0, fy, 0, H);
      fg.addColorStop(0, PAL.gravelTop);
      fg.addColorStop(0.35, PAL.gravelMid);
      fg.addColorStop(1, PAL.gravelBot);
      c.fillStyle = fg;
      c.fillRect(0, fy, W, H - fy);

      // Subtle concentric zen ripple rings radiating around the background rocks
      c.save();
      c.beginPath();
      c.rect(0, fy, W, H - fy);
      c.clip();
      for (const [rlx, baseR] of [[220, 42], [786, 48]]) {
        const rsx = toX(rlx);
        for (let k = 1; k <= 4; k++) {
          c.strokeStyle = PAL.rakeDark;
          c.lineWidth = 1.2;
          c.beginPath();
          c.ellipse(rsx, fy + 2, (baseR + k * 14) * viewMap.scale, 4 + k * 5.5, 0, 0, Math.PI);
          c.stroke();
        }
      }

      // Parallel raked sand grooves with gentle wave swell
      let gy = fy + 10;
      let step = 8.5;
      let row = 0;
      while (gy < H + 8) {
        c.beginPath();
        for (let x = 0; x <= W + 24; x += 24) {
          const wave = Math.sin(x * 0.014 + row * 0.25) * 1.8;
          if (x === 0) c.moveTo(x, gy + wave);
          else c.lineTo(x, gy + wave);
        }
        c.strokeStyle = PAL.rakeDark;
        c.lineWidth = 1.3;
        c.stroke();

        c.beginPath();
        for (let x = 0; x <= W + 24; x += 24) {
          const wave = Math.sin(x * 0.014 + row * 0.25) * 1.8;
          if (x === 0) c.moveTo(x, gy + wave + 1.4);
          else c.lineTo(x, gy + wave + 1.4);
        }
        c.strokeStyle = PAL.rakeLight;
        c.lineWidth = 1;
        c.stroke();

        gy += step;
        step += 1.05;
        row += 1;
      }

      // Compacted sunlit dueling walkway band
      const laneL = toX(ARENA_MIN - 26);
      const laneR = toX(ARENA_MAX + 26);
      c.fillStyle = 'rgba(248, 244, 234, 0.42)';
      c.fillRect(laneL, fy + 1, laneR - laneL, 20);
      c.strokeStyle = 'rgba(92, 82, 68, 0.26)';
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(laneL, fy + 21);
      c.lineTo(laneR, fy + 21);
      c.stroke();

      // Subtle gravel mineral speckles
      const fh = H - fy;
      for (const sp of gravelSpecks) {
        c.fillStyle = sp.dark ? `rgba(60, 52, 42, ${sp.a})` : `rgba(255, 252, 244, ${sp.a})`;
        c.fillRect(sp.u * W, fy + sp.v * fh, sp.r, sp.r);
      }

      // Dynamic raked skid marks from dashes & knockbacks
      for (const sk of skidMarks) {
        const a = clamp(sk.life / sk.maxLife, 0, 1) * 0.36;
        c.strokeStyle = `rgba(98, 86, 70, ${a})`;
        c.lineWidth = 3.2;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(toX(sk.lx), fy + 12);
        c.lineTo(toX(sk.lx + sk.len), fy + 12);
        c.stroke();
      }
      c.restore();

      // Minimalist stance markers & center line
      const drawMark = (lx, col, w) => {
        const sx = toX(lx);
        c.strokeStyle = col;
        c.lineWidth = w;
        c.beginPath();
        c.moveTo(sx, fy + 2);
        c.lineTo(sx, fy + 20);
        c.stroke();
      };
      drawMark(ARENA_CENTER, 'rgba(185, 28, 28, 0.42)', 2.2);
      drawMark(P1_START, 'rgba(185, 28, 28, 0.3)', 1.5);
      drawMark(P2_START, 'rgba(20, 20, 20, 0.28)', 1.5);

      // Subtle lethal-range (maai / 间合) tension hairline on gravel during fight
      if (state.phase === 'fight') {
        const d = state.p2.x - state.p1.x;
        if (d <= THREAT_RANGE + 20) {
          const intensity = clamp(1 - (d - 110) / (THREAT_RANGE - 90), 0.15, 0.78);
          const pulse = 0.75 + Math.sin(state.time * 18) * 0.25;
          c.strokeStyle = `rgba(185, 28, 28, ${intensity * pulse * 0.45})`;
          c.lineWidth = 2;
          c.beginPath();
          c.moveTo(toX(state.p1.x), fy + 11);
          c.lineTo(toX(state.p2.x), fy + 11);
          c.stroke();
        }
      }

      // Low bamboo boundary posts with tiny fluttering paper shide
      for (const endLx of [ARENA_MIN - 26, ARENA_MAX + 26]) {
        const sx = toX(endLx);
        c.strokeStyle = '#6f644d';
        c.lineWidth = 3.5;
        c.beginPath();
        c.moveTo(sx, fy + 14);
        c.lineTo(sx, fy - 34);
        c.stroke();
        c.fillStyle = PAL.crimson;
        c.fillRect(sx - 3, fy - 31, 6, 3.5);
        // Tiny fluttering shide paper tassel
        const wag = Math.sin(state.time * 4.5 + endLx) * 2.5;
        c.fillStyle = PAL.paperLight;
        c.beginPath();
        c.moveTo(sx, fy - 27);
        c.lineTo(sx + 5 + wag, fy - 22);
        c.lineTo(sx + 1 + wag * 1.3, fy - 16);
        c.lineTo(sx - 3 + wag, fy - 21);
        c.closePath();
        c.fill();
      }

      // Background-depth maple leaves
      drawLeavesLayer(false);
    }

    function drawLeavesLayer(foreground) {
      const s = viewMap.charScale;
      for (const lf of leaves) {
        if ((lf.depth >= 0.7) !== foreground) continue;
        const sx = toX(lf.lx);
        const sy = toY(lf.yOff);
        const squash = 0.32 + Math.abs(Math.cos(lf.flip)) * 0.68;
        c.save();
        c.translate(sx, sy);
        c.rotate(lf.angle);
        c.scale(1, squash);
        c.globalAlpha = foreground ? 0.92 : 0.46;
        c.fillStyle = lf.color;
        traceMapleLeaf(lf.size * s * 0.9);
        c.fill();
        c.restore();
      }
    }

    function drawGlint(x, y, s, progress, isRiposte) {
      // Peaks sharply near 0.35 then pinches tight
      const env = progress < 0.35 ? progress / 0.35 : 1 - (progress - 0.35) / 0.65;
      const r = (10 + env * (isRiposte ? 34 : 26)) * s;
      c.save();
      c.translate(x, y);
      const glow = c.createRadialGradient(0, 0, 1, 0, 0, r * 0.85);
      glow.addColorStop(0, isRiposte ? 'rgba(254, 243, 199, 0.95)' : 'rgba(255, 255, 255, 0.92)');
      glow.addColorStop(0.45, isRiposte ? 'rgba(220, 38, 38, 0.55)' : 'rgba(245, 184, 46, 0.38)');
      glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
      c.fillStyle = glow;
      c.beginPath();
      c.arc(0, 0, r * 0.85, 0, Math.PI * 2);
      c.fill();

      // Razor 4-point star flare
      c.fillStyle = PAL.white;
      const w = (2.1 + env * 2.2) * s;
      const hLen = r * 1.15;
      const vLen = r * 0.88;
      c.beginPath();
      c.moveTo(-hLen, 0);
      c.quadraticCurveTo(0, -w * 0.35, 0, -vLen);
      c.quadraticCurveTo(0, -w * 0.35, hLen, 0);
      c.quadraticCurveTo(0, w * 0.35, 0, vLen);
      c.quadraticCurveTo(0, w * 0.35, -hLen, 0);
      c.fill();
      c.restore();
    }

    function drawSamurai(f, silhouette = false, ghostAlpha = 1, ghostTint = null) {
      const s = viewMap.charScale;
      const sx = toX(ghostAlpha < 1 || !ctx.smoothNet ? f.x : ctx.smoothNet(f.id === 1 ? 'p1x' : 'p2x', f.x, 6.0, 200));
      const fy = viewMap.floorY + 10;
      const d = f.drawDir;
      const isP1 = f.id === 1;
      const isGhost = ghostAlpha < 1;

      const inkCol = ghostTint || PAL.ink;
      const coatCol = silhouette ? inkCol : isGhost ? ghostTint : (isP1 ? '#181818' : '#ece6d8');
      const hakamaCol = silhouette ? inkCol : isGhost ? ghostTint : (isP1 ? '#121212' : '#1e242c');
      const sashCol = silhouette ? (isP1 ? PAL.crimson : inkCol) : isGhost ? ghostTint : (isP1 ? PAL.crimson : PAL.slate);
      const scarfCol = silhouette ? (isP1 ? PAL.crimson : '#333') : isGhost ? ghostTint : (isP1 ? PAL.crimsonBright : PAL.slate);
      const collarCol = silhouette ? inkCol : (isP1 ? PAL.paperLight : PAL.ink);

      c.save();
      c.translate(sx, fy);
      if (isGhost) c.globalAlpha = ghostAlpha;

      // Ground contact shadow
      if (!isGhost) {
        c.fillStyle = silhouette ? 'rgba(20, 20, 20, 0.35)' : 'rgba(30, 24, 18, 0.24)';
        c.beginPath();
        c.ellipse(d * f.lean * 18 * s, 2 * s, (30 + f.crouch * 12) * s, 6.2 * s, 0, 0, Math.PI * 2);
        c.fill();
      }

      // Riposte glowing aura when counter window is active
      if (!isGhost && !silhouette && f.riposteWindow > 0) {
        const pulse = 0.65 + Math.sin(state.time * 26) * 0.35;
        c.strokeStyle = `rgba(220, 38, 38, ${0.55 * pulse})`;
        c.lineWidth = 4.5 * s;
        c.beginPath();
        c.ellipse(0, -52 * s, 32 * s, 52 * s, 0, 0, Math.PI * 2);
        c.stroke();
        c.strokeStyle = `rgba(245, 184, 46, ${0.8 * pulse})`;
        c.lineWidth = 2 * s;
        c.stroke();
      }

      const breathe = f.state === 'idle' && !isGhost ? Math.sin(state.time * 3.1 + f.id) * 1.4 * s : 0;
      const stepBob = f.state === 'idle' && !isGhost ? Math.abs(Math.sin(f.stepPhase || 0)) * 2.5 * s : 0;
      const crouch = f.crouch;
      const lean = f.lean;
      const kneel = f.kneel || 0;
      const ext = f.drawExtend;

      const hipX = d * (lean * 16 + Math.max(0, ext) * 10) * s;
      const hipY = (-43 + crouch * 11 + kneel * 21 - stepBob + breathe) * s;
      const torsoLen = 32 * s;
      const shX = hipX + d * Math.sin(lean) * torsoLen;
      const shY = hipY - Math.cos(lean) * torsoLen;

      // Flowing physics-driven scarf (drawn behind torso)
      if (!isGhost && f.scarf) {
        c.save();
        c.lineCap = 'round';
        c.lineJoin = 'round';
        for (let i = 0; i < f.scarf.length - 1; i++) {
          const a = f.scarf[i];
          const b = f.scarf[i + 1];
          c.strokeStyle = scarfCol;
          c.lineWidth = (6.8 - i * 0.85) * s;
          c.beginPath();
          c.moveTo(shX - d * 3 * s + a.x * d * s, shY + 1 * s + a.y * s);
          c.lineTo(shX - d * 3 * s + b.x * d * s, shY + 1 * s + b.y * s);
          c.stroke();
        }
        c.restore();
      }

      // Feet & wide pleated hakama
      const stride = Math.sin(f.stepPhase || 0) * (f.state === 'idle' ? 6 : 0);
      const backFootX = d * (-22 - crouch * 10 - Math.max(0, ext) * 14 - stride) * s;
      const frontFootX = d * (20 + crouch * 12 + Math.max(0, ext) * 18 + stride) * s;

      // White tabi socks peeking under hakama
      if (!silhouette && !isGhost) {
        c.fillStyle = PAL.paperLight;
        c.strokeStyle = PAL.ink;
        c.lineWidth = 1.2 * s;
        for (const fx of [backFootX, frontFootX]) {
          c.beginPath();
          c.ellipse(fx + d * 3 * s, -2.5 * s, 7.2 * s, 3.2 * s, 0, 0, Math.PI * 2);
          c.fill();
          c.stroke();
        }
      }

      // Wide hakama silhouette
      c.fillStyle = hakamaCol;
      c.beginPath();
      c.moveTo(hipX - d * 13 * s, hipY - 2 * s);
      c.lineTo(backFootX - d * 11 * s, -5 * s);
      c.lineTo(backFootX + d * 9 * s, -5 * s);
      c.lineTo(hipX + d * 1 * s, hipY + (14 - kneel * 6) * s);
      c.lineTo(frontFootX - d * 9 * s, -5 * s);
      c.lineTo(frontFootX + d * 10 * s, -5 * s);
      c.lineTo(hipX + d * 13 * s, hipY - 2 * s);
      c.closePath();
      c.fill();
      if (!silhouette && !isGhost) {
        c.strokeStyle = 'rgba(255, 255, 255, 0.14)';
        c.lineWidth = 1.1 * s;
        c.beginPath();
        c.moveTo(hipX - d * 4 * s, hipY + 3 * s);
        c.lineTo(backFootX, -6 * s);
        c.moveTo(hipX + d * 5 * s, hipY + 3 * s);
        c.lineTo(frontFootX, -6 * s);
        c.stroke();
      }

      // Scabbard (saya) slung across left hip
      const sayaAng = -0.18 - crouch * 0.08;
      const sayaBaseX = hipX + d * 10 * s;
      const sayaBaseY = hipY - 3 * s;
      const sayaTipX = sayaBaseX - d * Math.cos(sayaAng) * 58 * s;
      const sayaTipY = sayaBaseY - Math.sin(sayaAng) * 58 * s;
      c.strokeStyle = silhouette ? inkCol : isGhost ? ghostTint : (isP1 ? PAL.crimsonDark : '#111418');
      c.lineWidth = 4.6 * s;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(sayaBaseX, sayaBaseY);
      c.lineTo(sayaTipX, sayaTipY);
      c.stroke();
      if (!silhouette && !isGhost) {
        c.strokeStyle = isP1 ? PAL.goldBright : PAL.steelMid;
        c.lineWidth = 1.4 * s;
        c.beginPath();
        c.moveTo(sayaBaseX - d * 1 * s, sayaBaseY - 2 * s);
        c.lineTo(sayaBaseX - d * 1 * s, sayaBaseY + 2 * s);
        c.stroke();
      }

      // Scabbard-holding / counterbalance back arm
      const backHandX = ext > 0.25 ? shX - d * (24 + ext * 10) * s : sayaBaseX - d * 2 * s;
      const backHandY = ext > 0.25 ? shY + (8 - ext * 14) * s : sayaBaseY + 1 * s;
      c.strokeStyle = isGhost ? ghostTint : silhouette ? inkCol : (isP1 ? '#111111' : '#d8d0c0');
      c.lineWidth = 7 * s;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(shX - d * 4 * s, shY + 3 * s);
      c.lineTo(lerp(shX, backHandX, 0.5) - d * 6 * s, lerp(shY, backHandY, 0.5) + 4 * s);
      c.lineTo(backHandX, backHandY);
      c.stroke();

      // Haori coat torso with dramatic flared sleeves
      c.save();
      c.translate((hipX + shX) * 0.5, (hipY + shY) * 0.5);
      c.rotate(d * lean);
      c.fillStyle = f.hitFlash > 0.25 && !silhouette ? PAL.crimsonSoft : coatCol;
      c.beginPath();
      c.moveTo(-d * 13 * s, -17 * s);
      c.lineTo(d * 13 * s, -17 * s);
      c.lineTo(d * 15 * s, 16 * s);
      c.lineTo(-d * (18 + Math.max(0, ext) * 10) * s, 18 * s);
      c.closePath();
      c.fill();
      if (!isGhost && !silhouette) {
        c.strokeStyle = PAL.ink;
        c.lineWidth = isP1 ? 1.4 * s : 2.1 * s;
        c.stroke();

        // Crisp V-collar lapel
        c.strokeStyle = collarCol;
        c.lineWidth = 3.2 * s;
        c.beginPath();
        c.moveTo(d * 1 * s, -17 * s);
        c.lineTo(d * 10 * s, -4 * s);
        c.stroke();

        // Haori vertical trim band for P1
        if (isP1) {
          c.strokeStyle = PAL.crimson;
          c.lineWidth = 2.6 * s;
          c.beginPath();
          c.moveTo(d * 10 * s, -4 * s);
          c.lineTo(d * 12 * s, 15 * s);
          c.stroke();
        } else {
          // Subtle ink shoulder crest (mon) for P2
          c.strokeStyle = PAL.slate;
          c.lineWidth = 1.6 * s;
          c.beginPath();
          c.arc(-d * 3 * s, -7 * s, 4.2 * s, 0, Math.PI * 2);
          c.stroke();
        }
      }
      // Tied obi sash
      c.fillStyle = sashCol;
      c.fillRect(-14 * s, 8 * s, 28 * s, 7.5 * s);
      c.restore();

      // Head & iconic Kasa hat
      const headX = shX + d * (3 + lean * 4) * s;
      const headY = shY - 12 * s;
      c.fillStyle = silhouette ? inkCol : isGhost ? ghostTint : '#26211e';
      c.beginPath();
      c.arc(headX, headY, 8.8 * s, 0, Math.PI * 2);
      c.fill();

      if (!f.hatLost) {
        c.save();
        c.translate(headX, headY - 4 * s);
        c.rotate(d * (lean * 0.45 - 0.04));
        const hatW = (isP1 ? 29 : 32) * s;
        const hatH = (isP1 ? 15 : 12.5) * s;
        c.fillStyle = silhouette ? inkCol : isGhost ? ghostTint : (isP1 ? PAL.straw : '#1a1f26');
        c.beginPath();
        c.moveTo(-hatW, 4 * s);
        c.quadraticCurveTo(0, -hatH * 1.45, hatW, 4 * s);
        c.quadraticCurveTo(0, 7.5 * s, -hatW, 4 * s);
        c.closePath();
        c.fill();
        if (!silhouette && !isGhost) {
          c.strokeStyle = isP1 ? PAL.crimson : PAL.ink;
          c.lineWidth = isP1 ? 2.2 * s : 1.6 * s;
          c.stroke();
          // Brim accent band & woven lines
          c.strokeStyle = isP1 ? PAL.strawDark : PAL.gold;
          c.lineWidth = 1.2 * s;
          c.beginPath();
          c.moveTo(-hatW * 0.68, 2.5 * s);
          c.quadraticCurveTo(0, -hatH * 0.55, hatW * 0.68, 2.5 * s);
          c.stroke();
          // Chin cord
          c.strokeStyle = isP1 ? PAL.crimsonBright : PAL.steelMid;
          c.lineWidth = 1.3 * s;
          c.beginPath();
          c.moveTo(-d * 4 * s, 5 * s);
          c.lineTo(0, 12 * s);
          c.lineTo(d * 4 * s, 5 * s);
          c.stroke();
        }
        c.restore();
      } else if (!isGhost) {
        // Classic samurai chonmage topknot silhouette revealed when hat is sliced off
        c.fillStyle = PAL.ink;
        c.beginPath();
        c.ellipse(headX - d * 2 * s, headY - 9 * s, 6.5 * s, 3 * s, -d * 0.3, 0, Math.PI * 2);
        c.fill();
      }

      // Stagger spinning stun marks
      if (!isGhost && !silhouette && f.state === 'stagger') {
        for (let i = 0; i < 3; i++) {
          const a = state.time * 10 + (i * Math.PI * 2) / 3;
          c.fillStyle = PAL.goldBright;
          c.beginPath();
          c.arc(headX + Math.cos(a) * 19 * s, headY - 24 * s + Math.sin(a) * 5 * s, 3.1 * s, 0, Math.PI * 2);
          c.fill();
        }
      }

      // Sword arm & curved Katana (show blazing drawn blade during riposte window too!)
      const isRiposteReady = !isGhost && f.state === 'idle' && f.riposteWindow > 0;
      const isSheathed = isGhost
        ? f.drawExtend <= 0.1
        : (!isRiposteReady && (f.state === 'idle' || f.state === 'feint' || f.state === 'slashStart' || f.state === 'hit'));
      let handX, handY, bladeAng, bladeLen;

      if (!isGhost && f.state === 'parryActive') {
        handX = shX + d * 22 * s;
        handY = shY - 2 * s;
        bladeAng = -1.24;
        bladeLen = 96 * s;
      } else if (!isGhost && f.state === 'parryRec') {
        handX = shX + d * 18 * s;
        handY = shY + 18 * s;
        bladeAng = 0.92;
        bladeLen = 92 * s;
      } else if (!isGhost && f.state === 'stagger') {
        handX = shX - d * 8 * s;
        handY = shY - 20 * s;
        bladeAng = -2.15;
        bladeLen = 94 * s;
      } else if (isRiposteReady) {
        handX = shX + d * 20 * s;
        handY = shY + 8 * s;
        bladeAng = -0.18;
        bladeLen = 96 * s;
      } else if (isSheathed) {
        handX = sayaBaseX + d * 8 * s;
        handY = sayaBaseY - 1 * s;
        bladeAng = -0.14;
        bladeLen = 0;
      } else if (f.state === 'slashActive' || (isGhost && f.drawExtend > 0.1)) {
        handX = shX + d * (34 + (f.isRiposte ? 10 : 0)) * s;
        handY = shY + 4 * s;
        bladeAng = -0.02;
        bladeLen = (f.isRiposte ? 132 : 114) * s;
      } else {
        // Low zanshin follow-through
        handX = shX + d * 24 * s;
        handY = shY + 10 * s;
        bladeAng = 0.24;
        bladeLen = 98 * s;
      }

      // Trailing sleeve arm gripping sword
      c.strokeStyle = coatCol;
      c.lineWidth = 8.2 * s;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(shX + d * 2 * s, shY + 2 * s);
      c.lineTo(lerp(shX, handX, 0.52), lerp(shY, handY, 0.52) + 5 * s);
      c.lineTo(handX, handY);
      c.stroke();

      // Hilt (tsuka) & guard (tsuba)
      const tsubaX = handX + d * Math.cos(bladeAng) * 6 * s;
      const tsubaY = handY + Math.sin(bladeAng) * 6 * s;
      c.strokeStyle = isGhost ? ghostTint : PAL.ink;
      c.lineWidth = 3.8 * s;
      c.beginPath();
      c.moveTo(handX - d * Math.cos(bladeAng) * 14 * s, handY - Math.sin(bladeAng) * 14 * s);
      c.lineTo(tsubaX, tsubaY);
      c.stroke();

      if (!isGhost) {
        c.strokeStyle = silhouette ? PAL.white : (f.riposteWindow > 0 ? PAL.goldBright : PAL.gold);
        c.lineWidth = 2.6 * s;
        const nx = d * Math.sin(bladeAng) * 5.2 * s;
        const ny = -Math.cos(bladeAng) * 5.2 * s;
        c.beginPath();
        c.moveTo(tsubaX - nx, tsubaY - ny);
        c.lineTo(tsubaX + nx, tsubaY + ny);
        c.stroke();
      }

      // Drawn curved katana blade
      if (bladeLen > 0) {
        const tipX = tsubaX + d * Math.cos(bladeAng) * bladeLen;
        const tipY = tsubaY + Math.sin(bladeAng) * bladeLen;
        const ctrlX = (tsubaX + tipX) * 0.5 + d * Math.sin(bladeAng) * 6 * s;
        const ctrlY = (tsubaY + tipY) * 0.5 - Math.cos(bladeAng) * 6 * s;

        // Riposte glowing crimson/gold blade halo when counter window is open
        if (!isGhost && !silhouette && (isRiposteReady || f.isRiposte)) {
          const glowPulse = 0.72 + Math.sin(state.time * 28) * 0.28;
          c.save();
          c.strokeStyle = `rgba(220, 38, 38, ${0.65 * glowPulse})`;
          c.lineWidth = 8.5 * s;
          c.beginPath();
          c.moveTo(tsubaX, tsubaY);
          c.quadraticCurveTo(ctrlX, ctrlY, tipX, tipY);
          c.stroke();
          c.restore();
        }

        // Active slash smear flare
        if (!isGhost && f.state === 'slashActive') {
          const smear = c.createLinearGradient(tsubaX - d * 95 * s, tsubaY, tipX, tipY);
          smear.addColorStop(0, 'rgba(20, 20, 20, 0)');
          smear.addColorStop(0.5, f.isRiposte ? 'rgba(220, 38, 38, 0.72)' : 'rgba(20, 20, 20, 0.42)');
          smear.addColorStop(1, f.isRiposte ? 'rgba(245, 184, 46, 0.96)' : 'rgba(255, 255, 255, 0.96)');
          c.strokeStyle = smear;
          c.lineWidth = (f.isRiposte ? 13 : 9) * s;
          c.beginPath();
          c.moveTo(tsubaX - d * 95 * s, tsubaY + 4 * s);
          c.quadraticCurveTo(ctrlX - d * 28 * s, ctrlY, tipX, tipY);
          c.stroke();
        }

        // Mikiri Parry glowing deflection crescent
        if (!isGhost && !silhouette && f.state === 'parryActive') {
          c.save();
          const cx = handX + d * 14 * s;
          const cy = handY - 12 * s;
          const a0 = d > 0 ? -1.25 : Math.PI - 0.65;
          const a1 = d > 0 ? 0.65 : Math.PI + 1.25;
          c.strokeStyle = 'rgba(20, 20, 20, 0.28)';
          c.lineWidth = 8.5 * s;
          c.beginPath();
          c.arc(cx, cy, 42 * s, a0, a1);
          c.stroke();
          c.strokeStyle = PAL.goldBright;
          c.lineWidth = 3.8 * s;
          c.stroke();
          c.strokeStyle = PAL.white;
          c.lineWidth = 1.6 * s;
          c.stroke();
          c.restore();
        }

        // Dark spine (mune)
        c.strokeStyle = isGhost ? ghostTint : PAL.ink;
        c.lineWidth = 3.6 * s;
        c.beginPath();
        c.moveTo(tsubaX, tsubaY);
        c.quadraticCurveTo(ctrlX, ctrlY, tipX, tipY);
        c.stroke();

        // Gleaming cutting edge (hamon)
        if (!isGhost) {
          c.strokeStyle = (f.isRiposte || f.riposteWindow > 0) ? PAL.goldBright : PAL.steel;
          c.lineWidth = 1.9 * s;
          c.beginPath();
          c.moveTo(tsubaX, tsubaY + 0.8);
          c.quadraticCurveTo(ctrlX, ctrlY + 1.0, tipX, tipY);
          c.stroke();
        }
      }

      // Signature glowing scabbard glint (identical for Slash startup & Feint Step!)
      if (!isGhost && f.glintTimer > 0) {
        const prog = 1 - f.glintTimer / (f.glintDur || SLASH_START_DUR);
        drawGlint(tsubaX, tsubaY, s, prog, f.glintIsRiposte);
      }

      // Compact overhead tactical indicator
      if (!isGhost && !silhouette) {
        if (f.riposteWindow > 0) {
          const frac = clamp(f.riposteWindow / RIPOSTE_WINDOW, 0, 1);
          c.fillStyle = PAL.crimsonBright;
          c.font = `900 ${Math.round(12 * s)}px "PingFang SC", "Hiragino Mincho ProN", serif`;
          c.textAlign = 'center';
          c.fillText('反斩时机!', 0, -116 * s);
          c.fillStyle = 'rgba(20, 20, 20, 0.25)';
          c.fillRect(-20 * s, -109 * s, 40 * s, 3.5 * s);
          c.fillStyle = PAL.goldBright;
          c.fillRect(-20 * s, -109 * s, 40 * frac * s, 3.5 * s);
        } else if (f.state === 'parryRec') {
          c.fillStyle = PAL.crimson;
          c.font = `700 ${Math.round(11 * s)}px "PingFang SC", serif`;
          c.textAlign = 'center';
          c.fillText('破绽', 0, -108 * s);
        }
      }

      c.restore();
    }

    function drawEffects(isWoodblock) {
      const s = viewMap.charScale;

      // Dust puffs
      if (!isWoodblock) {
        for (const p of dustPuffs) {
          c.fillStyle = `rgba(222, 212, 192, ${clamp(p.life / p.maxLife, 0, 1) * 0.62})`;
          c.beginPath();
          c.arc(toX(p.lx), toY(p.yOff), p.r * s, 0, Math.PI * 2);
          c.fill();
        }
      }

      // Expanding ink & gold shockwave rings
      for (const rg of rings) {
        const t = 1 - rg.life / rg.maxLife;
        const ease = 1 - Math.pow(1 - t, 3);
        c.save();
        c.globalAlpha = (1 - t) * 0.88;
        c.strokeStyle = rg.color;
        c.lineWidth = rg.width * (1 - t * 0.72) * s;
        c.beginPath();
        c.arc(toX(rg.lx), toY(rg.yOff), lerp(10, rg.maxR, ease) * s, 0, Math.PI * 2);
        c.stroke();
        c.restore();
      }

      // Lingering iaido slash arc ribbons & full-screen kill line
      for (const arc of slashArcs) {
        const a = clamp(arc.life / arc.maxLife, 0, 1);
        const x0 = toX(arc.x0);
        const x1 = toX(arc.x1);
        const y0 = toY(arc.y0);
        const y1 = toY(arc.y1);
        c.save();
        c.globalAlpha = a;
        c.strokeStyle = arc.isKill ? PAL.ink : (arc.isRiposte ? PAL.crimson : PAL.ink);
        c.lineWidth = (arc.isKill ? 14 : arc.isRiposte ? 10 : 6.5) * a * s;
        c.beginPath();
        c.moveTo(x0, y0);
        c.lineTo(x1, y1);
        c.stroke();
        c.strokeStyle = arc.isKill ? PAL.crimsonBright : (arc.isRiposte ? PAL.goldBright : PAL.white);
        c.lineWidth = (arc.isKill ? 6 : 3) * a * s;
        c.beginPath();
        c.moveTo(x0, y0);
        c.lineTo(x1, y1);
        c.stroke();
        c.strokeStyle = PAL.white;
        c.lineWidth = (arc.isKill ? 2.6 : 1.5) * a * s;
        c.beginPath();
        c.moveTo(x0, y0);
        c.lineTo(x1, y1);
        c.stroke();
        c.restore();
      }

      // Ink & crimson lacquer droplets
      for (const id of inkDrops) {
        c.save();
        c.globalAlpha = clamp(id.life / id.maxLife, 0, 1) * 0.88;
        c.fillStyle = id.color;
        c.beginPath();
        c.arc(toX(id.lx), toY(id.yOff), id.r * s, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }

      // Physically sliced maple leaf halves!
      for (const cl of cutLeaves) {
        const cr = cl.size * s;
        c.save();
        c.translate(toX(cl.lx), toY(cl.yOff));
        c.rotate(cl.angle);
        c.globalAlpha = clamp(cl.life / 0.45, 0, 1) * 0.94;
        c.beginPath();
        if (cl.side < 0) c.rect(-cr * 1.5, -cr * 1.5, cr * 3, cr * 1.5);
        else c.rect(-cr * 1.5, 0, cr * 3, cr * 1.5);
        c.clip();
        c.fillStyle = cl.color;
        traceMapleLeaf(cr * 0.92);
        c.fill();
        c.strokeStyle = 'rgba(255, 255, 255, 0.6)';
        c.lineWidth = 0.9;
        c.beginPath();
        c.moveTo(-cr, 0);
        c.lineTo(cr, 0);
        c.stroke();
        c.restore();
      }

      // Sliced kasa hat halves tumbling through the air
      for (const hp of hatPieces) {
        c.save();
        c.translate(toX(hp.lx), toY(hp.yOff));
        c.rotate(hp.angle);
        const hw = (hp.isP1 ? 29 : 32) * s;
        const hh = (hp.isP1 ? 15 : 12.5) * s;
        c.beginPath();
        if (hp.side < 0) c.rect(-hw - 4, -hh - 6, hw + 4, hh * 2 + 16);
        else c.rect(0, -hh - 6, hw + 4, hh * 2 + 16);
        c.clip();
        c.fillStyle = isWoodblock ? PAL.ink : (hp.isP1 ? PAL.straw : '#1a1f26');
        c.beginPath();
        c.moveTo(-hw, 4 * s);
        c.quadraticCurveTo(0, -hh * 1.45, hw, 4 * s);
        c.quadraticCurveTo(0, 7.5 * s, -hw, 4 * s);
        c.closePath();
        c.fill();
        c.strokeStyle = hp.isP1 ? PAL.crimson : PAL.gold;
        c.lineWidth = 1.8 * s;
        c.stroke();
        c.restore();
      }

      // Metallic sparks
      for (const sp of sparks) {
        const a = clamp(sp.life / sp.maxLife, 0, 1);
        const sx = toX(sp.lx);
        const sy = toY(sp.yOff);
        c.save();
        c.globalAlpha = a;
        c.strokeStyle = sp.color;
        c.lineWidth = sp.thick;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(sx, sy);
        c.lineTo(sx - sp.vx * 0.03 * s, sy - sp.vy * 0.03 * s);
        c.stroke();
        c.restore();
      }

      // Foreground maple leaves (in blade-slicing lane)
      if (!isWoodblock) drawLeavesLayer(true);

      // Punchy calligraphy-styled floating callouts
      for (const co of callouts) {
        const a = clamp(co.life / Math.min(0.32, co.maxLife), 0, 1);
        const pop = co.maxLife - co.life < 0.09 ? 1.18 - ((co.maxLife - co.life) / 0.09) * 0.18 : 1;
        c.save();
        c.translate(toX(co.lx), toY(co.yOff));
        c.scale(pop, pop);
        c.globalAlpha = a;
        c.font = `900 ${Math.round(co.size)}px "Songti SC", "PingFang SC", Georgia, serif`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.lineWidth = 4.5;
        c.strokeStyle = PAL.paperLight;
        c.strokeText(co.text, 0, 0);
        c.fillStyle = co.color;
        c.fillText(co.text, 0, 0);
        c.restore();
      }
    }

    function drawScoreboard() {
      // Strictly keep top-right corner (x > W - 190, y < 56) clear for the Hub custom-score pill!
      const rightSafe = W - 200;
      const bw = W >= 800
        ? clamp(W - 412, 396, 488)
        : clamp(rightSafe - 16, 240, 440);
      const bh = 62;
      const bx = W >= 800
        ? (W - bw) * 0.5
        : Math.max(8, Math.min((W - bw) * 0.5, rightSafe - bw));
      const by = 10;
      const midX = bx + bw * 0.5;
      const target = getTargetScore();

      c.save();
      c.shadowColor = 'rgba(20, 20, 20, 0.14)';
      c.shadowBlur = 12;
      drawRoundRect(bx, by, bw, bh, 8);
      c.fillStyle = 'rgba(248, 245, 238, 0.93)';
      c.fill();
      c.shadowColor = 'transparent';
      c.strokeStyle = PAL.ink;
      c.lineWidth = 1.8;
      c.stroke();

      drawRoundRect(bx + 3.5, by + 3.5, bw - 7, bh - 7, 5);
      c.strokeStyle = 'rgba(20, 20, 20, 0.18)';
      c.lineWidth = 1;
      c.stroke();

      // Center vermilion hanko-style round badge
      drawRoundRect(midX - 31, by + 10, 62, 42, 6);
      c.fillStyle = PAL.crimson;
      c.fill();
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = PAL.paperLight;
      c.font = '900 13px "Songti SC", "PingFang SC", serif';
      c.fillText(`第${state.round}局`, midX, by + 24);
      c.font = '700 10px "PingFang SC", sans-serif';
      c.fillStyle = 'rgba(248, 245, 238, 0.88)';
      c.fillText(`先${target}胜`, midX, by + 40);

      const drawSide = (isLeft, f) => {
        const edgeX = isLeft ? bx + 14 : bx + bw - 14;
        const innerX = isLeft ? midX - 44 : midX + 44;
        const label = bw < 360 ? (isLeft ? 'P1 朱枫' : 'P2 墨雪') : f.name;

        c.textAlign = isLeft ? 'left' : 'right';
        c.fillStyle = isLeft ? PAL.crimson : PAL.ink;
        c.font = `900 ${bw < 360 ? 12 : 13.5}px "Songti SC", "PingFang SC", serif`;
        c.fillText(label, edgeX, by + 22);

        // Big crisp numeric score near center seal
        c.textAlign = isLeft ? 'right' : 'left';
        c.font = '900 26px Georgia, "Songti SC", serif';
        c.fillStyle = state.killerId === f.id ? PAL.crimsonBright : (isLeft ? PAL.crimson : PAL.ink);
        c.fillText(`${f.score}`, innerX, by + 31);

        // Score pips (clamped to Math.min(10, target), numeric readout if larger)
        const py = by + 42;
        const pipCount = Math.min(10, target);
        if (target > 10) {
          c.textAlign = isLeft ? 'left' : 'right';
          c.fillStyle = PAL.inkSoft;
          c.font = '800 11px "PingFang SC", sans-serif';
          c.fillText(`${f.score} / ${target} 分`, edgeX, py);
        } else {
          const availW = Math.max(48, Math.abs(innerX - edgeX) - 34);
          const gap = Math.min(pipCount > 7 ? 12.5 : pipCount > 5 ? 15 : 17.5, availW / Math.max(1, pipCount));
          const r = clamp(gap * 0.36, 2.8, 5.2);
          for (let i = 0; i < pipCount; i++) {
            const px = isLeft ? edgeX + r + i * gap : edgeX - r - i * gap;
            const filled = i < f.score;
            c.beginPath();
            c.arc(px, py, r, 0, Math.PI * 2);
            c.fillStyle = filled ? (isLeft ? PAL.crimson : PAL.ink) : 'rgba(20, 20, 20, 0.1)';
            c.fill();
            c.strokeStyle = filled ? PAL.goldBright : 'rgba(20, 20, 20, 0.36)';
            c.lineWidth = 1.2;
            c.stroke();
          }
        }

        // Sleek Feint Step cooldown micro-bar along bottom inner edge
        const barW = 54;
        const barX = isLeft ? edgeX : edgeX - barW;
        const barY = by + bh - 8;
        const readyFrac = 1 - clamp(f.feintCooldown / FEINT_COOLDOWN, 0, 1);
        c.fillStyle = 'rgba(20, 20, 20, 0.12)';
        c.fillRect(barX, barY, barW, 2.5);
        c.fillStyle = readyFrac >= 1 ? (isLeft ? PAL.crimson : PAL.slate) : PAL.gold;
        c.fillRect(isLeft ? barX : barX + barW * (1 - readyFrac), barY, barW * readyFrac, 2.5);
      };

      drawSide(true, state.p1);
      drawSide(false, state.p2);
      c.restore();
    }

    function drawBanners() {
      const fy = viewMap.floorY;

      if (state.phase === 'intro') {
        const text = state.introTimer > 0.38 ? '拔刀预备 · 凝神' : '静候一刹...';
        const bw = 276;
        const bh = 50;
        c.save();
        drawRoundRect(W * 0.5 - bw * 0.5, fy * 0.44 - bh * 0.5, bw, bh, 6);
        c.fillStyle = 'rgba(248, 245, 238, 0.94)';
        c.fill();
        c.strokeStyle = PAL.ink;
        c.lineWidth = 2;
        c.stroke();
        // Vermilion accent bars on sides
        c.fillStyle = PAL.crimson;
        c.fillRect(W * 0.5 - bw * 0.5 + 8, fy * 0.44 - 12, 3, 24);
        c.fillRect(W * 0.5 + bw * 0.5 - 11, fy * 0.44 - 12, 3, 24);
        c.fillStyle = PAL.ink;
        c.font = '900 21px "Songti SC", "PingFang SC", Georgia, serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(text, W * 0.5, fy * 0.44);
        c.restore();
      } else if (state.phase === 'kill' && state.hitStop <= 0 && !(ctx.isTickUnconfirmed && ctx.isTickUnconfirmed(state.killSimTick || 0, 2))) {
        const bw = 340;
        const bh = 74;
        const winCol = state.killerId === 1 ? PAL.crimson : PAL.ink;
        c.save();
        drawRoundRect(W * 0.5 - bw * 0.5, fy * 0.38 - bh * 0.5, bw, bh, 8);
        c.fillStyle = 'rgba(248, 245, 238, 0.95)';
        c.fill();
        c.strokeStyle = winCol;
        c.lineWidth = 2.6;
        c.stroke();
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillStyle = winCol;
        c.font = '900 26px "Songti SC", "PingFang SC", Georgia, serif';
        c.fillText(state.killBanner, W * 0.5, fy * 0.38 - 10);
        c.fillStyle = PAL.inkSoft;
        c.font = '700 12.5px "PingFang SC", system-ui, sans-serif';
        c.fillText(state.killSub, W * 0.5, fy * 0.38 + 19);
        c.restore();
      }
    }

    function drawControlsFooter() {
      const fh = 38;
      const y = H - fh * 0.5;
      c.save();
      c.fillStyle = 'rgba(20, 20, 20, 0.72)';
      c.fillRect(0, H - fh, W, fh);
      c.strokeStyle = 'rgba(185, 28, 28, 0.55)';
      c.lineWidth = 1.2;
      c.beginPath();
      c.moveTo(0, H - fh);
      c.lineTo(W, H - fh);
      c.stroke();

      const text = 'P1: A/D步法 · W居合斩 · S见切弹刀 · F假动作垫步 ｜ P2: J/L · I · K · O';
      const fontSize = W < 620 ? 10 : W < 780 ? 11 : 12.5;
      c.font = `700 ${fontSize}px "PingFang SC", system-ui, sans-serif`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = PAL.paperLight;
      c.fillText(text, W * 0.5, y);
      c.restore();
    }

    function drawMatchOver() {
      if (state.phase !== 'matchover') return;
      c.save();
      c.fillStyle = 'rgba(20, 20, 20, 0.56)';
      c.fillRect(0, 0, W, H);

      const cw = Math.min(448, W - 36);
      const ch = 336;
      const cx = (W - cw) * 0.5;
      const cy = (H - ch) * 0.5;
      const winCol = state.winner === 1 ? PAL.crimson : PAL.ink;
      const winName = state.winner === 1 ? state.p1.name : state.p2.name;

      c.shadowColor = 'rgba(0, 0, 0, 0.36)';
      c.shadowBlur = 28;
      drawRoundRect(cx, cy, cw, ch, 12);
      c.fillStyle = PAL.paperLight;
      c.fill();
      c.shadowColor = 'transparent';
      c.strokeStyle = PAL.ink;
      c.lineWidth = 2.6;
      c.stroke();

      drawRoundRect(cx + 8, cy + 8, cw - 16, ch - 16, 8);
      c.strokeStyle = 'rgba(185, 28, 28, 0.35)';
      c.lineWidth = 1.2;
      c.stroke();

      // Vermilion hanko seal in top-right of card
      drawRoundRect(cx + cw - 52, cy + 20, 30, 30, 4);
      c.fillStyle = PAL.crimson;
      c.fill();
      c.fillStyle = PAL.paperLight;
      c.font = '900 17px "Songti SC", serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('胜', cx + cw - 37, cy + 35);

      c.fillStyle = PAL.crimson;
      c.font = '800 12px "Songti SC", "PingFang SC", serif';
      c.fillText('居合斩 · 枯山水决胜', W * 0.5, cy + 34);

      c.fillStyle = winCol;
      c.font = '900 26px "Songti SC", "PingFang SC", Georgia, serif';
      c.fillText(`${winName} 胜出!`, W * 0.5, cy + 72);

      c.fillStyle = PAL.ink;
      c.font = '900 38px Georgia, "Songti SC", serif';
      c.fillText(`${state.p1.score}  :  ${state.p2.score}`, W * 0.5, cy + 120);

      c.fillStyle = PAL.inkSoft;
      c.font = '600 11.5px "PingFang SC", sans-serif';
      c.fillText(`共 ${state.round} 局 · 先得 ${getTargetScore()} 分夺冠`, W * 0.5, cy + 148);

      // Stats scroll box
      drawRoundRect(cx + 22, cy + 164, cw - 44, 92, 8);
      c.fillStyle = PAL.paper;
      c.fill();
      c.strokeStyle = 'rgba(20, 20, 20, 0.16)';
      c.lineWidth = 1;
      c.stroke();

      c.fillStyle = PAL.inkMid;
      c.font = '700 12px "PingFang SC", system-ui, sans-serif';
      c.fillText(`见切弹刀：P1 ${state.p1.parries} 次  ｜  P2 ${state.p2.parries} 次`, W * 0.5, cy + 184);
      c.fillText(`见切反杀：P1 ${state.p1.riposteKills} 次  ｜  P2 ${state.p2.riposteKills} 次`, W * 0.5, cy + 204);
      c.fillText(`佯攻骗刀：P1 ${state.p1.baits} 次  ｜  P2 ${state.p2.baits} 次`, W * 0.5, cy + 224);
      c.fillText(`刀锋相交：${state.clashes} 次  ｜  最长交锋：${state.maxRally} 合`, W * 0.5, cy + 244);

      // Clickable rematch button
      const bw = 208;
      const bh = 44;
      const bx = W * 0.5 - bw * 0.5;
      const by = cy + ch - 62;
      rematchRect = { x: bx, y: by, w: bw, h: bh };

      drawRoundRect(bx, by, bw, bh, 8);
      c.fillStyle = rematchHover ? PAL.crimsonBright : PAL.crimson;
      c.fill();
      c.strokeStyle = PAL.ink;
      c.lineWidth = 1.6;
      c.stroke();
      c.fillStyle = PAL.paperLight;
      c.font = '900 15.5px "PingFang SC", "Songti SC", serif';
      c.fillText('再来一局 (空格 / 回车)', W * 0.5, by + bh * 0.5);
      c.restore();
    }

    function render() {
      if (ctx.isHeadlessFastForward?.()) return;
      const isWoodblock = state.inkFlash > 0.52;
      c.save();
      if (state.shakeMag > 0.15) {
        const jx = state.shakeX + Math.sin(state.time * 103) * 0.5 * state.shakeMag;
        const jy = state.shakeY + Math.cos(state.time * 137) * 0.5 * state.shakeMag;
        c.translate(jx, jy);
      }

      drawZenGarden(isWoodblock);

      // Sumi-ink feint & dash afterimages
      for (const ag of afterimages) {
        const a = clamp(ag.life / ag.maxLife, 0, 1) * ag.alpha;
        drawSamurai(
          { ...ag, drawDir: ag.dir, state: 'idle', riposteWindow: 0, glintTimer: 0, hitFlash: 0, stepPhase: 0 },
          true,
          a,
          ag.tint,
        );
      }

      // Draw defeated samurai slightly behind victorious samurai on kill
      if (state.killerId === 1) {
        drawSamurai(state.p2, isWoodblock);
        drawSamurai(state.p1, isWoodblock);
      } else {
        drawSamurai(state.p1, isWoodblock);
        drawSamurai(state.p2, isWoodblock);
      }

      drawEffects(isWoodblock);

      // Soft decaying ink-wash flash veil after woodblock freeze
      if (state.inkFlash > 0 && !isWoodblock) {
        c.fillStyle = `rgba(248, 245, 238, ${state.inkFlash * 0.55})`;
        c.fillRect(-20, -20, W + 40, H + 40);
      }
      c.restore();

      drawScoreboard();
      drawBanners();
      drawControlsFooter();
      drawMatchOver();
    }

    // ---- Input (ctx.onKey only; IJKL+O already mapped to Arrows+Enter) ----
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

      if (state.phase === 'fight') {
        if (e.code === 'KeyW') queueAction(state.p1, 'slash');
        else if (e.code === 'KeyS') queueAction(state.p1, 'parry');
        else if (e.code === 'KeyF') queueAction(state.p1, 'feint');

        if (e.code === 'ArrowUp') queueAction(state.p2, 'slash');
        else if (e.code === 'ArrowDown') queueAction(state.p2, 'parry');
        else if (e.code === 'Enter') queueAction(state.p2, 'feint');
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
      const over = state.phase === 'matchover' && hitRematch(e);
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

    computeViewMap();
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
