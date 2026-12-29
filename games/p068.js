// p068 - 竹林忍战·影之苦无 (Shadow Kunai: Bamboo Mist)
// Visual Style: 翡翠月夜竹林剪影 (Luminous Moonlit Jade Bamboo Forest)
// Palette: ['#e6f2ec', '#065f46', '#dc2626']

export default {
  id: 'p068',
  mount(container, ctx) {
    const { clamp, lerp, createHiDPICanvas, createSeededRng } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;

    const PAL = {
      mist: '#e6f2ec',
      mistLight: '#f4faf7',
      mistMid: '#cfe5da',
      mistDeep: '#a5ccba',
      jade: '#065f46',
      jadeBright: '#0d7a5a',
      jadeMid: '#054c38',
      jadeDark: '#033023',
      jadeRim: '#6ee7b7',
      pith: '#d8f3dc',
      crimson: '#dc2626',
      crimsonBright: '#ef4444',
      crimsonSoft: '#fca5a5',
      crimsonDark: '#7f1d1d',
      gold: '#d97706',
      goldBright: '#fbbf24',
      goldSoft: '#fde68a',
      goldDark: '#78350f',
      ink: '#0c1915',
      inkSoft: '#1a332b',
      inkMid: '#2f5246',
      steel: '#f1f5f9',
      steelEdge: '#94a3b8',
      bark: '#2c1e16',
      barkLight: '#5a3d2b',
      logCore: '#d9b991',
      white: '#ffffff',
    };

    const DEFAULT_TARGET = 5;
    function getTargetScore() {
      const cfg = ctx.getCustomScoreConfig?.();
      return cfg && cfg.targetScore > 0 ? cfg.targetScore : DEFAULT_TARGET;
    }

    // Logical arena coordinates: x in [0..1000], y = 0 is floor, negative y is UP
    const ARENA_MIN = 58;
    const ARENA_MAX = 942;
    const ARENA_CENTER = 500;
    const PLATFORMS = [
      { x1: 184, x2: 376, y: -120, side: -1 },
      { x1: 624, x2: 816, y: -120, side: 1 },
    ];

    // Tuning constants
    const GRAVITY_UP = 1920;
    const GRAVITY_DOWN = 2280;
    const RUN_SPEED = 395;
    const BACK_SPEED = 365;
    const JUMP_VEL = -765;
    const DOUBLE_JUMP_VEL = -685;
    const SLASH_START = 0.085;
    const SLASH_ACTIVE = 0.12;
    const SLASH_REC = 0.22;
    const CLASH_REC = 0.2;
    const THROW_ANIM = 0.11;
    const BASE_KUNAI_SPEED = 740;
    const DEFLECT_MULT = 1.35;
    const MAX_KUNAI_MULT = 2.2;
    const BODY_HALF_W = 15;
    const BODY_H = 58;

    const heldKeys = new Set();
    const viewMap = { ox: 0, scale: 1, floorY: 0 };
    let rematchRect = { x: 0, y: 0, w: 0, h: 0 };
    let hoverRematch = false;
    let nextSlashId = 1;

    // Static seeded background bamboo & hills
    const bgRng = createSeededRng(176068);
    const farBamboo = [];
    for (let i = 0; i < 20; i++) {
      farBamboo.push({
        lx: -120 + (i / 19) * 1240 + (bgRng() - 0.5) * 42,
        w: 5 + bgRng() * 9,
        alpha: 0.1 + bgRng() * 0.14,
        phase: bgRng() * Math.PI * 2,
        speed: 0.55 + bgRng() * 0.45,
        amp: 6 + bgRng() * 9,
        seg: 56 + bgRng() * 28,
        leaves: Array.from({ length: 4 }, () => ({
          h: 170 + bgRng() * 340,
          side: bgRng() > 0.5 ? 1 : -1,
          len: 20 + bgRng() * 18,
        })),
      });
    }

    const ambientMotes = [];
    const ambientLeaves = [];
    function initAmbient() {
      ambientMotes.length = 0;
      for (let i = 0; i < 28; i++) {
        ambientMotes.push({
          x: Math.random(),
          y: Math.random() * 0.82,
          r: 1.2 + Math.random() * 2.1,
          vx: 0.008 + Math.random() * 0.014,
          vy: -0.004 - Math.random() * 0.008,
          phase: Math.random() * Math.PI * 2,
          alpha: 0.22 + Math.random() * 0.35,
        });
      }
      ambientLeaves.length = 0;
      for (let i = 0; i < 11; i++) {
        ambientLeaves.push({
          x: Math.random(),
          y: Math.random() * 0.8,
          vx: 0.018 + Math.random() * 0.022,
          vy: 0.014 + Math.random() * 0.02,
          ang: Math.random() * Math.PI * 2,
          spin: (Math.random() - 0.5) * 1.8,
          size: 5 + Math.random() * 5,
          phase: Math.random() * Math.PI * 2,
          alpha: 0.25 + Math.random() * 0.25,
        });
      }
    }

    function computeViewMap() {
      const sidePad = Math.max(12, W * 0.022);
      const sx = (W - sidePad * 2) / 1000;
      const sy = (H - 118) / 410;
      viewMap.scale = clamp(Math.min(sx, sy), 0.5, 1.32);
      viewMap.ox = (W - 1000 * viewMap.scale) * 0.5;
      viewMap.floorY = Math.min(H - 64, Math.max(H * 0.8, 220));
    }

    function toX(lx) { return viewMap.ox + lx * viewMap.scale; }
    function toY(ly) { return viewMap.floorY + ly * viewMap.scale; }

    // 14 interactive sliceable bamboo stalks arranged cleanly around the moonlit clearing
    const BAMBOO_XS = [86, 138, 198, 268, 336, 398, 456, 544, 602, 664, 732, 802, 862, 914];
    const BAMBOO_SHADES = ['#065f46', '#054f3a', '#0a6f51', '#075840'];

    function createBambooStalks() {
      const rng = createSeededRng(680176);
      return BAMBOO_XS.map((lx, i) => {
        const isCenter = Math.abs(lx - 500) < 60;
        const w = isCenter ? 8 + rng() * 3.5 : 10 + rng() * 6.5;
        const height = 560 + rng() * 140;
        const segLen = 52 + rng() * 20;
        const leaves = [];
        for (let h = 105; h < 420; h += 58 + rng() * 38) {
          if (rng() < 0.72) {
            leaves.push({
              h,
              side: rng() > 0.5 ? 1 : -1,
              count: 2 + Math.floor(rng() * 2),
              len: 18 + rng() * 14,
              tilt: -0.35 + rng() * 0.5,
            });
          }
        }
        return {
          lx: lx + (rng() - 0.5) * 14,
          w,
          height,
          topH: height,
          cutBevel: 0,
          segLen,
          swayPhase: rng() * Math.PI * 2,
          swaySpeed: 0.9 + rng() * 0.55,
          swayAmp: 5 + rng() * 6,
          swayOff: 0,
          swayVel: 0,
          shade: BAMBOO_SHADES[i % BAMBOO_SHADES.length],
          fg: i % 5 === 0,
          lastSlashId: -1,
          leaves,
        };
      });
    }

    function bambooSwayAt(b, h, time) {
      const t = clamp(h / 420, 0, 1.3);
      const bend = t * t;
      const wind = Math.sin(time * b.swaySpeed + b.swayPhase) * b.swayAmp;
      return (wind + b.swayOff) * bend;
    }

    function makeScarf(x, y, dir) {
      return Array.from({ length: 7 }, (_, i) => ({ x: x - dir * i * 7, y: y - 46 + i * 1.2 }));
    }

    function makeNinja(id, dir, startX, name, color, bright, dark, textColor) {
      return {
        id, dir, name, color, bright, dark, textColor,
        x: startX, y: 0, prevX: startX, prevY: 0, vx: 0, vy: 0,
        grounded: true,
        jumpsLeft: 2,
        coyote: 0,
        jumpBuf: 0,
        slashBuf: 0,
        throwBuf: 0,
        hasKunai: true,
        alive: true,
        score: 0,
        deflects: 0,
        deflectKills: 0,
        kunaiKills: 0,
        katanaKills: 0,
        // 'idle' | 'slashStart' | 'slashActive' | 'slashRec' | 'clashRec' | 'throw'
        state: 'idle',
        stateTimer: 0,
        stateDur: 0,
        slashId: 0,
        slashSwing: 1, // +1 downward, -1 upward
        slashHit: false,
        stepPhase: 0,
        runBlend: 0,
        flipAng: 0,
        flipTimer: 0,
        squashX: 1,
        squashY: 1,
        emptyFlash: 0,
        scarf: makeScarf(startX, 0, dir),
      };
    }

    let state = null;
    let bamboo = [];
    let fallingBamboo = [];
    let kunais = [];
    let sparks = [];
    let leaves = [];
    let smoke = [];
    let rings = [];
    let slashArcs = [];
    let ghosts = [];
    let logs = [];
    let killLines = [];
    let callouts = [];

    function clearFx(keepCallouts = false) {
      fallingBamboo = [];
      kunais = [];
      sparks = [];
      leaves = [];
      smoke = [];
      rings = [];
      slashArcs = [];
      ghosts = [];
      logs = [];
      killLines = [];
      if (!keepCallouts) callouts = [];
    }

    function updateHud() {
      if (!state) return;
      ctx.setHudInfo(`P1 ${state.p1.score} : ${state.p2.score} P2 · 第${state.round}局 (先得${getTargetScore()}分夺冠)`);
    }

    function resetNinjaForRound(f, startX, dir) {
      f.x = startX; f.y = 0; f.prevX = startX; f.prevY = 0;
      f.vx = 0; f.vy = 0; f.dir = dir;
      f.grounded = true; f.jumpsLeft = 2; f.coyote = 0;
      f.jumpBuf = 0; f.slashBuf = 0; f.throwBuf = 0;
      f.hasKunai = true; f.alive = true;
      f.state = 'idle'; f.stateTimer = 0; f.stateDur = 0;
      f.slashSwing = 1; f.slashHit = false;
      f.stepPhase = 0; f.runBlend = 0;
      f.flipAng = 0; f.flipTimer = 0;
      f.squashX = 1; f.squashY = 1; f.emptyFlash = 0;
      f.scarf = makeScarf(startX, 0, dir);
    }

    function resetMatch() {
      clearFx();
      bamboo = createBambooStalks();
      hoverRematch = false;
      view.canvas.style.cursor = 'default';
      state = {
        phase: 'intro', // 'intro' | 'fight' | 'kill' | 'matchover'
        round: 1,
        introTimer: 0.88,
        killTimer: 0,
        matchOverLock: 0,
        hitStop: 0,
        timeScale: 1,
        shake: 0,
        shakeX: 0,
        shakeY: 0,
        flashAlpha: 0,
        flashColor: PAL.white,
        roundWinner: 0,
        killLabel: '',
        killSub: '',
        winner: 0,
        clashes: 0,
        maxRally: 0,
        bambooSliced: 0,
        time: 0,
        p1: makeNinja(1, 1, 250, 'P1 绯影', PAL.crimson, PAL.crimsonBright, PAL.crimsonDark, '#b91c1c'),
        p2: makeNinja(2, -1, 750, 'P2 金影', PAL.gold, PAL.goldBright, PAL.goldDark, '#b45309'),
      };
      computeViewMap();
      ctx.reportState('playing');
      ctx.reportScore(0);
      updateHud();
      playHyoshigi(false);
    }

    function resetRound() {
      clearFx();
      bamboo = createBambooStalks();
      resetNinjaForRound(state.p1, 250, 1);
      resetNinjaForRound(state.p2, 750, -1);
      state.round += 1;
      state.phase = 'intro';
      state.introTimer = 0.78;
      state.timeScale = 1;
      state.hitStop = 0;
      state.roundWinner = 0;
      updateHud();
      playHyoshigi(false);
    }

    // ---- Bespoke Multi-Oscillator Web Audio Foley ----
    function playHyoshigi(start) {
      ctx.audio.playTone(960, 0.055, 'triangle', 0.28, 720);
      ctx.audio.playNoise(0.025, 0.16, 1800, 6200);
      if (start) {
        ctx.setTimeout(() => {
          ctx.audio.playTone(1240, 0.065, 'triangle', 0.3, 880);
          ctx.audio.playTone(523.25, 0.22, 'sine', 0.14, 518);
          ctx.audio.playNoise(0.03, 0.18, 2000, 6800);
        }, 70);
      }
    }

    function playKatanaSlash(swing) {
      ctx.audio.playNoise(0.11, 0.26, 1400, 6600);
      const base = swing > 0 ? 520 : 640;
      ctx.audio.playTone(base, 0.1, 'triangle', 0.15, base * 0.42);
      ctx.audio.playTone(1480, 0.06, 'sine', 0.07, 920);
    }

    function playKunaiThrow() {
      ctx.audio.playNoise(0.075, 0.22, 2200, 7800);
      ctx.audio.playTone(1720, 0.09, 'sine', 0.16, 680);
    }

    function playDeflect(rally) {
      const p = 1 + Math.min(rally - 1, 5) * 0.11;
      ctx.audio.playTone(1880 * p, 0.28, 'triangle', 0.34, 1620 * p);
      ctx.audio.playTone(2960 * p, 0.26, 'sine', 0.26, 2540 * p);
      ctx.audio.playTone(4220 * p, 0.16, 'sine', 0.15, 3780 * p);
      ctx.audio.playTone(320, 0.07, 'triangle', 0.2, 110);
      ctx.audio.playNoise(0.065, 0.3, 2400, 8000);
    }

    function playClash() {
      ctx.audio.playTone(1380 + Math.random() * 140, 0.24, 'triangle', 0.32, 1120);
      ctx.audio.playTone(2040 + Math.random() * 180, 0.22, 'sine', 0.24, 1740);
      ctx.audio.playTone(2860, 0.14, 'sine', 0.16, 2420);
      ctx.audio.playNoise(0.075, 0.32, 1900, 7200);
    }

    function playBambooSlice() {
      const j = 0.92 + Math.random() * 0.18;
      ctx.audio.playTone(360 * j, 0.09, 'triangle', 0.24, 145 * j);
      ctx.audio.playTone(690 * j, 0.05, 'sine', 0.12, 320 * j);
      ctx.audio.playNoise(0.07, 0.2, 1200, 5200);
    }

    function playKunaiStick() {
      ctx.audio.playTone(290, 0.075, 'triangle', 0.24, 115);
      ctx.audio.playTone(1320, 0.09, 'sine', 0.1, 1080);
      ctx.audio.playNoise(0.04, 0.16, 900, 3400);
    }

    function playKunaiPickup() {
      ctx.audio.playTone(1180, 0.07, 'sine', 0.18, 1580);
      ctx.setTimeout(() => ctx.audio.playTone(1760, 0.09, 'triangle', 0.16, 1680), 40);
    }

    function playJump(isDouble) {
      ctx.audio.playNoise(0.065, isDouble ? 0.17 : 0.11, isDouble ? 1800 : 1000, 4800);
      ctx.audio.playTone(isDouble ? 390 : 250, 0.11, 'sine', isDouble ? 0.15 : 0.12, isDouble ? 760 : 480);
    }

    function playKill(isDeflect) {
      // Taiko thud + smoke-bomb poof + bright steel chime
      ctx.audio.playTone(142, 0.34, 'sine', 0.42, 42);
      ctx.audio.playTone(210, 0.18, 'triangle', 0.26, 58);
      ctx.audio.playNoise(0.22, 0.3, 280, 2200);
      ctx.audio.playTone(isDeflect ? 2480 : 1960, 0.32, 'sine', 0.2, isDeflect ? 1860 : 1240);
      if (isDeflect) {
        ctx.setTimeout(() => ctx.audio.playTone(1568, 0.28, 'triangle', 0.18, 1560), 65);
      }
    }

    function playWinFanfare() {
      const notes = [392.0, 440.0, 523.25, 659.25, 783.99];
      notes.forEach((n, i) => {
        ctx.setTimeout(() => {
          ctx.audio.playTone(n, i === 4 ? 0.52 : 0.2, 'triangle', 0.22);
          if (i === 4) ctx.audio.playTone(n * 0.5, 0.55, 'sine', 0.16);
        }, i * 85);
      });
    }

    // ---- Particle & FX Spawners ----
    function addCallout(text, x, y, color = PAL.ink, dur = 1.0, size = 19) {
      callouts.push({ text, x: clamp(x, 110, 890), y: clamp(y, -330, -40), color, life: dur, maxLife: dur, size });
    }

    function addRing(x, y, maxR, color, dur = 0.26, lineW = 5) {
      rings.push({ x, y, r: 6, maxR, color, life: dur, maxLife: dur, lineW });
    }

    function spawnSparks(x, y, count, color, speed = 340, baseAng = null, spread = Math.PI * 2) {
      for (let i = 0; i < count; i++) {
        const ang = baseAng === null ? Math.random() * Math.PI * 2 : baseAng + (Math.random() - 0.5) * spread;
        const spd = speed * (0.35 + Math.random() * 0.95);
        const life = 0.2 + Math.random() * 0.26;
        sparks.push({ x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd - 45, life, maxLife: life, color });
      }
    }

    function spawnLeaves(x, y, count, dir = 0) {
      for (let i = 0; i < count; i++) {
        const life = 1.1 + Math.random() * 1.1;
        leaves.push({
          x: x + (Math.random() - 0.5) * 18,
          y: y + (Math.random() - 0.5) * 24,
          vx: dir * (70 + Math.random() * 130) + (Math.random() - 0.5) * 150,
          vy: -80 - Math.random() * 130,
          ang: Math.random() * Math.PI * 2,
          spin: (Math.random() - 0.5) * 7,
          size: 7 + Math.random() * 6,
          color: Math.random() > 0.3 ? PAL.jadeBright : PAL.jade,
          phase: Math.random() * Math.PI * 2,
          life, maxLife: life,
        });
      }
    }

    function spawnSmoke(x, y, count, spread = 24, rMin = 8, rMax = 20, color = PAL.mistLight) {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = spread * (0.3 + Math.random() * 1.1);
        const life = 0.42 + Math.random() * 0.48;
        smoke.push({
          x: x + Math.cos(ang) * (spread * 0.25),
          y: y + Math.sin(ang) * (spread * 0.25),
          vx: Math.cos(ang) * spd * 2.2,
          vy: Math.sin(ang) * spd * 1.9 - 35,
          r: lerp(rMin, rMax, Math.random()),
          grow: 18 + Math.random() * 20,
          life, maxLife: life, color,
        });
      }
    }

    function spawnGhost(f, alpha = 0.32) {
      ghosts.push({
        x: f.x, y: f.y, dir: f.dir, flipAng: f.flipAng,
        color: f.bright, life: 0.16, maxLife: 0.16, alpha,
      });
    }

    function addShake(amount, dx = 0, dy = 0) {
      state.shake = Math.max(state.shake, amount);
      state.shakeX = dx * amount * 0.55;
      state.shakeY = dy * amount * 0.55;
    }

    // ---- Geometry Helpers ----
    function segmentIntersectsRect(x1, y1, x2, y2, rx, ry, rw, rh) {
      let t0 = 0;
      let t1 = 1;
      const dx = x2 - x1;
      const dy = y2 - y1;
      const checks = [
        [-dx, x1 - rx],
        [dx, rx + rw - x1],
        [-dy, y1 - ry],
        [dy, ry + rh - y1],
      ];
      for (const [p, q] of checks) {
        if (Math.abs(p) < 1e-8) {
          if (q < 0) return false;
        } else {
          const r = q / p;
          if (p < 0) {
            if (r > t1) return false;
            if (r > t0) t0 = r;
          } else {
            if (r < t0) return false;
            if (r < t1) t1 = r;
          }
        }
      }
      return t0 <= t1;
    }

    function rectsOverlap(a, b) {
      return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
    }

    function getSlashBox(f, deflect = false) {
      const back = deflect ? 30 : 12;
      const reach = deflect ? 114 : 96;
      const top = deflect ? 88 : 78;
      const bot = deflect ? 14 : 8;
      const x = f.dir > 0 ? f.x - back : f.x - reach;
      return { x, y: f.y - top, w: back + reach, h: top + bot };
    }

    function getBodyBox(f) {
      return { x: f.x - BODY_HALF_W, y: f.y - BODY_H, w: BODY_HALF_W * 2, h: BODY_H };
    }

    function segmentDistSq(ax, ay, bx, by, cx, cy) {
      const dx = bx - ax;
      const dy = by - ay;
      const lenSq = dx * dx + dy * dy;
      if (lenSq < 1e-6) return (cx - ax) ** 2 + (cy - ay) ** 2;
      const t = clamp(((cx - ax) * dx + (cy - ay) * dy) / lenSq, 0, 1);
      return (cx - (ax + t * dx)) ** 2 + (cy - (ay + t * dy)) ** 2;
    }

    // ---- Combat Actions ----
    function executeJump(f, isDouble) {
      f.vy = isDouble ? DOUBLE_JUMP_VEL : JUMP_VEL;
      f.grounded = false;
      f.coyote = 0;
      f.jumpBuf = 0;
      f.jumpsLeft = isDouble ? 0 : 1;
      f.squashX = 0.78;
      f.squashY = 1.26;
      playJump(isDouble);
      if (isDouble) {
        f.flipTimer = 0.34;
        f.flipAng = 0;
        addRing(f.x, f.y - 6, 36, PAL.mistLight, 0.22, 3);
        spawnSmoke(f.x, f.y - 4, 5, 18, 4, 9);
        spawnGhost(f, 0.28);
      } else {
        spawnSmoke(f.x, f.y - 2, 4, 16, 4, 8, PAL.mistMid);
      }
    }

    function triggerSlash(f, rival) {
      if (!f.alive || f.state !== 'idle') return;
      if (rival && Math.abs(rival.x - f.x) > 4) f.dir = rival.x > f.x ? 1 : -1;
      f.slashBuf = 0;
      f.state = 'slashStart';
      f.stateDur = SLASH_START;
      f.stateTimer = SLASH_START;
      f.slashHit = false;
      f.slashSwing *= -1;
      f.squashX = 1.18;
      f.squashY = 0.86;
      ctx.audio.playTone(1350, 0.045, 'sine', 0.07, 1780);
    }

    function triggerThrow(f, rival) {
      if (!f.alive || f.state !== 'idle') return;
      if (rival && Math.abs(rival.x - f.x) > 4) f.dir = rival.x > f.x ? 1 : -1;
      f.throwBuf = 0;
      if (!f.hasKunai) {
        f.emptyFlash = 0.35;
        ctx.audio.playTone(230, 0.055, 'triangle', 0.14, 165);
        addCallout('无苦无', f.x, f.y - 76, PAL.inkMid, 0.55, 13);
        return;
      }
      f.hasKunai = false;
      f.state = 'throw';
      f.stateDur = THROW_ANIM;
      f.stateTimer = THROW_ANIM;
      f.squashX = 1.16;
      f.squashY = 0.9;
      f.vx -= f.dir * 85;
      const kx = f.x + f.dir * 26;
      const ky = f.y - 34;
      kunais.push({
        x: kx, y: ky, prevX: kx, prevY: ky,
        vx: f.dir * BASE_KUNAI_SPEED, vy: 0,
        ang: f.dir > 0 ? 0 : Math.PI,
        owner: f.id,
        color: f.bright,
        speedMult: 1,
        rally: 0,
        lastSlashId: -1,
        state: 'flying', // 'flying' | 'tumble' | 'stuck'
        spin: 0,
        quiver: 0,
        glint: Math.random() * Math.PI * 2,
        deflectFlash: 0,
        trail: [{ x: kx, y: ky }],
      });
      spawnSparks(kx, ky, 5, f.bright, 180, f.dir > 0 ? 0 : Math.PI, 0.8);
      playKunaiThrow();
    }

    function sliceBambooAt(f) {
      const box = getSlashBox(f, false);
      const bladeH = clamp(-(f.y - 36), 34, 480);
      for (const b of bamboo) {
        if (b.lastSlashId === f.slashId) continue;
        if (bladeH >= b.topH - 28) continue;
        const bx = b.lx + bambooSwayAt(b, bladeH, state.time);
        if (bx + b.w * 0.5 >= box.x && bx - b.w * 0.5 <= box.x + box.w) {
          b.lastSlashId = f.slashId;
          const bevel = f.dir * (0.48 + Math.random() * 0.28);
          const remH = Math.min(b.topH - bladeH, 380);
          fallingBamboo.push({
            x: bx, y: -bladeH,
            vx: f.dir * (95 + Math.random() * 75),
            vy: -95 - Math.random() * 65,
            ang: 0,
            vAng: f.dir * (1.7 + Math.random() * 1.5),
            w: b.w,
            h: remH,
            cutBevel: bevel,
            segLen: b.segLen,
            shade: b.shade,
            bounced: false,
            life: 2.8,
            maxLife: 2.8,
            leaves: b.leaves.filter((lf) => lf.h > bladeH && lf.h < bladeH + remH)
              .map((lf) => ({ ...lf, h: lf.h - bladeH })),
          });
          b.topH = bladeH;
          b.cutBevel = bevel;
          b.swayVel += f.dir * 290;
          state.bambooSliced += 1;
          spawnLeaves(bx, -bladeH, 9, f.dir);
          spawnSparks(bx, -bladeH, 5, PAL.pith, 200, f.dir > 0 ? -0.3 : Math.PI + 0.3, 1.1);
          playBambooSlice();
        }
      }
    }

    function deflectKunai(f, rival, k) {
      k.owner = f.id;
      k.lastSlashId = f.slashId;
      k.rally += 1;
      k.speedMult = Math.min(MAX_KUNAI_MULT, k.speedMult * DEFLECT_MULT);
      const speed = BASE_KUNAI_SPEED * k.speedMult;

      // Rocket straight back toward rival's torso (clamped vertical angle so high jumps can still dodge!)
      let dx = rival.x - k.x;
      let dy = (rival.y - 32) - k.y;
      if (Math.abs(dx) < 28) dx = f.dir * 28;
      let ang = Math.atan2(dy, dx);
      if (dx > 0) ang = clamp(ang, -0.54, 0.54);
      else {
        const rel = Math.atan2(dy, -dx);
        ang = Math.PI - clamp(rel, -0.54, 0.54);
      }
      k.vx = Math.cos(ang) * speed;
      k.vy = Math.sin(ang) * speed;
      k.ang = ang;
      const hx = k.x;
      const hy = k.y;
      k.x = f.x + Math.cos(ang) * 34;
      k.y = clamp(k.y, -380, -12);
      k.prevX = k.x;
      k.prevY = k.y;
      k.deflectFlash = 1;
      k.color = k.rally >= 2 ? PAL.goldBright : f.bright;
      k.trail = [{ x: hx, y: hy }, { x: k.x, y: k.y }];

      // Immediately free deflector so blazing close-range tennis volleys feel crisp!
      f.state = 'idle';
      f.stateTimer = 0;
      f.vx = -Math.sign(k.vx) * 120;
      f.deflects += 1;
      state.maxRally = Math.max(state.maxRally, k.rally);

      state.hitStop = 0.1; // Crisp 100ms hit-stop
      state.flashAlpha = 0.24;
      state.flashColor = PAL.white;
      addShake(8 + Math.min(k.rally, 5) * 2.1, Math.cos(ang), Math.sin(ang));

      addRing(hx, hy, 78 + k.rally * 10, PAL.white, 0.28, 6);
      addRing(hx, hy, 48 + k.rally * 6, k.rally >= 2 ? PAL.crimsonBright : PAL.goldBright, 0.22, 3.5);
      spawnSparks(hx, hy, 18 + Math.min(k.rally * 4, 16), PAL.white, 420);
      spawnSparks(hx, hy, 12, k.rally >= 2 ? PAL.crimsonBright : PAL.goldBright, 360, ang, 1.4);
      playDeflect(k.rally);

      const label = k.rally === 1 ? '弹反! ×1.35' : `连弹 ×${k.rally}! ${k.speedMult.toFixed(1)}×`;
      addCallout(label, hx, hy - 44, k.rally >= 2 ? PAL.crimson : PAL.gold, 0.95, k.rally >= 2 ? 22 : 19);
    }

    function handleClash(p1, p2) {
      const mx = (p1.x + p2.x) * 0.5;
      const my = (p1.y + p2.y) * 0.5 - 32;
      const push = p2.x >= p1.x ? 1 : -1;
      for (const [f, sign] of [[p1, -push], [p2, push]]) {
        f.state = 'clashRec';
        f.stateDur = CLASH_REC;
        f.stateTimer = CLASH_REC;
        f.slashHit = true;
        f.vx = sign * 430;
        if (!f.grounded) f.vy = Math.min(f.vy, -190);
      }
      state.clashes += 1;
      state.hitStop = 0.085;
      state.flashAlpha = 0.16;
      state.flashColor = PAL.white;
      addShake(9, push, 0);
      addRing(mx, my, 68, PAL.white, 0.24, 5);
      spawnSparks(mx, my, 22, PAL.white, 390);
      spawnSparks(mx, my, 12, PAL.goldBright, 310);
      spawnLeaves(mx, my, 4, 0);
      playClash();
      addCallout('刃交! CLASH!', mx, my - 52, PAL.ink, 0.85, 19);
    }

    function scoreKill(attacker, victim, kind, rally = 0) {
      if (state.phase !== 'fight' || !victim.alive) return;
      attacker.score += 1;
      if (kind === 'deflect') attacker.deflectKills += 1;
      else if (kind === 'kunai') attacker.kunaiKills += 1;
      else attacker.katanaKills += 1;

      victim.alive = false;
      state.roundWinner = attacker.id;
      state.phase = 'kill';
      state.killTimer = 1.4; // Crisp 1.4s fast round reset
      state.hitStop = kind === 'deflect' ? 0.135 : 0.115;
      state.timeScale = 0.2;
      state.flashAlpha = 0.34;
      state.flashColor = PAL.white;
      const dir = attacker.x <= victim.x ? 1 : -1;
      addShake(kind === 'deflect' ? 16 : 13, dir, -0.2);

      // Ninja smoke-bomb log burst (替身木桩!)
      const vx = victim.x;
      const vy = victim.y - 30;
      spawnSmoke(vx, vy, 18, 42, 12, 26, PAL.mistLight);
      spawnSmoke(vx, vy + 6, 8, 28, 10, 18, PAL.mistMid);
      spawnSparks(vx, vy, 24, attacker.bright, 460);
      spawnSparks(vx, vy, 14, PAL.white, 380);
      spawnLeaves(vx, vy, 12, dir);
      addRing(vx, vy, 110, attacker.bright, 0.36, 6);
      killLines.push({ x: vx, y: vy, ang: kind === 'katana' ? -0.32 * dir : 0.08 * dir, color: attacker.bright, life: 0.32, maxLife: 0.32 });

      logs.push({
        x: vx, y: vy,
        vx: dir * 210 + (Math.random() - 0.5) * 60,
        vy: -340,
        ang: Math.random() * Math.PI,
        vAng: dir * 9.5,
        bounces: 0,
      });

      const isDeflect = kind === 'deflect';
      state.killLabel = isDeflect ? '弹反绝杀!' : '一击必杀!';
      state.killSub = isDeflect
        ? `${attacker.name} ${rally}连弹制胜 (${state.p1.score} : ${state.p2.score})`
        : kind === 'kunai'
          ? `${attacker.name} 影苦无命中 (${state.p1.score} : ${state.p2.score})`
          : `${attacker.name} 瞬斩得分 (${state.p1.score} : ${state.p2.score})`;
      addCallout(state.killLabel, vx, vy - 62, isDeflect ? PAL.gold : attacker.textColor, 1.35, 25);

      playKill(isDeflect);
      ctx.reportScore(Math.max(state.p1.score, state.p2.score));
      updateHud();
    }

    // ---- Update Loop ----
    function updateScarf(f, dt) {
      const neckX = f.x - f.dir * 3;
      const neckY = f.y - 44 * f.squashY;
      f.scarf[0].x = neckX;
      f.scarf[0].y = neckY;
      const windX = 52 + Math.sin(state.time * 2.8 + f.id * 1.7) * 24 - f.vx * 0.22;
      const segLen = 7.4;
      for (let i = 1; i < f.scarf.length; i++) {
        const prev = f.scarf[i - 1];
        const cur = f.scarf[i];
        cur.x += (windX - f.dir * 38) * dt;
        cur.y += (26 + Math.sin(state.time * 7.5 + i * 0.9 + f.id) * 34 - f.vy * 0.08) * dt;
        const dx = cur.x - prev.x;
        const dy = cur.y - prev.y;
        const d = Math.hypot(dx, dy) || 0.001;
        cur.x = prev.x + (dx / d) * segLen;
        cur.y = prev.y + (dy / d) * segLen;
      }
    }

    function updateNinja(f, rival, dt, leftCode, rightCode, allowInput) {
      if (!f.alive) return;
      f.prevX = f.x;
      f.prevY = f.y;
      f.squashX = lerp(f.squashX, 1, clamp(dt * 16, 0, 1));
      f.squashY = lerp(f.squashY, 1, clamp(dt * 16, 0, 1));
      f.emptyFlash = Math.max(0, f.emptyFlash - dt);
      f.coyote = f.grounded ? 0.085 : Math.max(0, f.coyote - dt);
      f.jumpBuf = Math.max(0, f.jumpBuf - dt);
      f.slashBuf = Math.max(0, f.slashBuf - dt);
      f.throwBuf = Math.max(0, f.throwBuf - dt);

      if (f.flipTimer > 0) {
        f.flipTimer = Math.max(0, f.flipTimer - dt);
        f.flipAng = (1 - f.flipTimer / 0.34) * Math.PI * 2 * f.dir;
      } else {
        f.flipAng = 0;
      }

      let move = 0;
      if (allowInput) {
        if (heldKeys.has(leftCode)) move -= 1;
        if (heldKeys.has(rightCode)) move += 1;
      }

      // Auto-face rival in idle so backpedal-deflect and cross-up jumps feel razor-sharp
      if (f.state === 'idle' && rival && rival.alive && Math.abs(rival.x - f.x) > 18) {
        f.dir = rival.x > f.x ? 1 : -1;
      }

      // Horizontal movement
      if (f.state === 'idle' || f.state === 'throw') {
        if (move !== 0) {
          const maxSpd = move === f.dir ? RUN_SPEED : BACK_SPEED;
          const accel = f.grounded ? 22 : 13;
          f.vx = lerp(f.vx, move * maxSpd, clamp(dt * accel, 0, 1));
        } else {
          f.vx *= Math.pow(f.grounded ? 0.0005 : 0.08, dt);
        }
      } else {
        f.vx *= Math.pow(f.grounded ? 0.01 : 0.14, dt);
        if (!f.grounded && move !== 0 && f.state === 'slashRec') {
          f.vx += move * 320 * dt;
        }
      }

      // Consume buffered actions when idle
      if (allowInput && f.state === 'idle') {
        if (f.slashBuf > 0) triggerSlash(f, rival);
        else if (f.throwBuf > 0) triggerThrow(f, rival);
      }

      // Jump execution (ground, coyote, or crisp double-jump)
      if (allowInput && f.jumpBuf > 0 && (f.state === 'idle' || f.state === 'throw' || f.state === 'slashRec')) {
        if (f.grounded || f.coyote > 0) executeJump(f, false);
        else if (f.jumpsLeft > 0) executeJump(f, true);
      }

      // Combat state machine
      if (f.state !== 'idle') {
        f.stateTimer -= dt;
        if (f.state === 'slashStart' && f.stateTimer <= 0) {
          if (rival && rival.alive && Math.abs(rival.x - f.x) > 4) f.dir = rival.x > f.x ? 1 : -1;
          f.state = 'slashActive';
          f.stateDur = SLASH_ACTIVE;
          f.stateTimer = SLASH_ACTIVE;
          f.slashId = nextSlashId++;
          f.vx = clamp(f.vx * 0.4 + f.dir * 260, -480, 480);
          if (!f.grounded) f.vy = Math.min(f.vy, 55); // Slight heroic aerial hang
          f.squashX = 1.24;
          f.squashY = 0.84;
          playKatanaSlash(f.slashSwing);
          spawnGhost(f, 0.36);
          slashArcs.push({
            owner: f.id,
            x: f.x + f.dir * 18,
            y: f.y - 34,
            dir: f.dir,
            swing: f.slashSwing,
            color: f.bright,
            life: 0.2,
            maxLife: 0.2,
          });
        } else if (f.state === 'slashActive') {
          if (f.stateTimer < SLASH_ACTIVE * 0.55 && f.stateTimer > SLASH_ACTIVE * 0.35) spawnGhost(f, 0.22);
          if (f.stateTimer <= 0) {
            f.state = 'slashRec';
            f.stateDur = SLASH_REC;
            f.stateTimer = SLASH_REC;
          }
        } else if (f.stateTimer <= 0) {
          f.state = 'idle';
        }
      }

      // Gravity & integrate
      const grav = f.vy < 0 ? GRAVITY_UP : GRAVITY_DOWN;
      f.vy += grav * dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;

      // Arena boundary pillars
      if (f.x < ARENA_MIN + BODY_HALF_W) {
        f.x = ARENA_MIN + BODY_HALF_W;
        f.vx = Math.max(0, f.vx);
      } else if (f.x > ARENA_MAX - BODY_HALF_W) {
        f.x = ARENA_MAX - BODY_HALF_W;
        f.vx = Math.min(0, f.vx);
      }

      // One-way branch platforms & floor landing
      const wasGrounded = f.grounded;
      f.grounded = false;
      if (f.vy >= 0) {
        for (const p of PLATFORMS) {
          if (f.prevY <= p.y + 4 && f.y >= p.y && f.x + 12 >= p.x1 && f.x - 12 <= p.x2) {
            f.y = p.y;
            f.vy = 0;
            f.grounded = true;
            break;
          }
        }
      }
      if (f.y >= 0) {
        f.y = 0;
        f.vy = 0;
        f.grounded = true;
      }

      if (f.grounded) {
        f.jumpsLeft = 2;
        if (!wasGrounded) {
          f.squashX = 1.2;
          f.squashY = 0.82;
          f.flipTimer = 0;
          f.flipAng = 0;
          spawnSmoke(f.x, f.y - 2, 4, 15, 3, 7, PAL.mistMid);
          ctx.audio.playTone(118, 0.055, 'sine', 0.09, 64);
        }
      }

      // Run cycle
      const speedRatio = clamp(Math.abs(f.vx) / RUN_SPEED, 0, 1);
      f.runBlend = lerp(f.runBlend, f.grounded ? speedRatio : 0, clamp(dt * 16, 0, 1));
      if (f.grounded && speedRatio > 0.25) {
        f.stepPhase += dt * (10 + speedRatio * 9) * (Math.sign(f.vx) === f.dir ? 1 : -1);
      }

      updateScarf(f, dt);
    }

    function updateKunaisAndCombat(dt) {
      const p1 = state.p1;
      const p2 = state.p2;

      // 1. Slice bamboo with active katana slashes
      if (p1.state === 'slashActive') sliceBambooAt(p1);
      if (p2.state === 'slashActive') sliceBambooAt(p2);

      // 2. Move kunais
      for (const k of kunais) {
        k.prevX = k.x;
        k.prevY = k.y;
        k.glint += dt * 7;
        k.deflectFlash = Math.max(0, k.deflectFlash - dt * 5);
        k.quiver = Math.max(0, k.quiver - dt * 4);
        if (k.state === 'flying') {
          k.x += k.vx * dt;
          k.y += k.vy * dt;
          k.trail.push({ x: k.x, y: k.y });
          if (k.trail.length > 15) k.trail.shift();
          // Gently rustle bamboo it passes through
          for (const b of bamboo) {
            if (-k.y < b.topH && Math.abs(b.lx - k.x) < 12) {
              b.swayVel += Math.sign(k.vx) * 28 * dt * 60;
              if (Math.random() < 0.08) spawnLeaves(b.lx, k.y, 1, Math.sign(k.vx));
            }
          }
        } else if (k.state === 'tumble') {
          k.vy += 1200 * dt;
          k.x += k.vx * dt;
          k.y += k.vy * dt;
          k.ang += k.spin * dt;
        }
      }

      // 3. Deflect check FIRST (swept segment vs generous deflect box)
      for (const [f, rival] of [[p1, p2], [p2, p1]]) {
        if (!f.alive || f.state !== 'slashActive') continue;
        const dbox = getSlashBox(f, true);
        for (const k of kunais) {
          if (k.state !== 'flying' || k.owner === f.id || k.lastSlashId === f.slashId) continue;
          if (segmentIntersectsRect(k.prevX, k.prevY, k.x, k.y, dbox.x, dbox.y, dbox.w, dbox.h)) {
            deflectKunai(f, rival, k);
            break;
          }
        }
      }

      // 4. Mid-air kunai-vs-kunai clang!
      for (let i = 0; i < kunais.length; i++) {
        const a = kunais[i];
        if (a.state !== 'flying') continue;
        for (let j = i + 1; j < kunais.length; j++) {
          const b = kunais[j];
          if (b.state !== 'flying') continue;
          // Relative motion closest approach
          const rdx = (a.x - a.prevX) - (b.x - b.prevX);
          const rdy = (a.y - a.prevY) - (b.y - b.prevY);
          const dSq = segmentDistSq(a.prevX, a.prevY, a.prevX + rdx, a.prevY + rdy, b.prevX, b.prevY);
          if (dSq <= 24 * 24) {
            const mx = (a.x + b.x) * 0.5;
            const my = (a.y + b.y) * 0.5;
            a.state = 'tumble'; b.state = 'tumble';
            a.owner = 0; b.owner = 0;
            a.vx = -Math.sign(a.vx || 1) * 140; a.vy = -240; a.spin = -12;
            b.vx = -Math.sign(b.vx || -1) * 140; b.vy = -240; b.spin = 12;
            a.trail = []; b.trail = [];
            state.hitStop = 0.055;
            addShake(5);
            addRing(mx, my, 42, PAL.white, 0.2, 4);
            spawnSparks(mx, my, 16, PAL.goldBright, 300);
            playClash();
            addCallout('弹刃!', mx, my - 30, PAL.ink, 0.7, 15);
          }
        }
      }

      // 5. Kunai-vs-player lethal hit (before clamping to wall behind them)
      for (let i = kunais.length - 1; i >= 0; i--) {
        const k = kunais[i];
        if (k.state !== 'flying') continue;
        const target = k.owner === 1 ? p2 : p1;
        const attacker = k.owner === 1 ? p1 : p2;
        if (!target.alive) continue;
        const bb = getBodyBox(target);
        if (segmentIntersectsRect(k.prevX, k.prevY, k.x, k.y, bb.x, bb.y, bb.w, bb.h)) {
          kunais.splice(i, 1);
          scoreKill(attacker, target, k.rally > 0 ? 'deflect' : 'kunai', k.rally);
          return;
        }
      }

      // 6. Kunai sticking to arena pillars / floor
      for (const k of kunais) {
        if (k.state === 'stuck') continue;
        let stuck = false;
        if (k.x <= ARENA_MIN || k.x >= ARENA_MAX) {
          const left = k.x <= ARENA_MIN;
          k.x = left ? ARENA_MIN + 2 : ARENA_MAX - 2;
          if (k.y < -284) {
            // Above the lantern pillar: deflect gently back down into the arena
            k.state = 'tumble';
            k.owner = 0;
            k.vx = (left ? 1 : -1) * 95;
            k.vy = -70;
            k.spin = left ? 11 : -11;
            k.trail = [];
          } else {
            if (k.state === 'tumble') k.ang = (left ? Math.PI : 0) + (Math.random() - 0.5) * 0.4;
            stuck = true;
          }
        } else if (k.y >= -4) {
          k.y = -4;
          k.ang = Math.PI * 0.5 + (Math.random() - 0.5) * 0.45;
          stuck = true;
        } else if (k.y < -520) {
          // If deflected steeply off top, rain back down into arena
          k.state = 'tumble';
          k.owner = 0;
          k.vy = Math.abs(k.vy) * 0.2;
          k.vx *= 0.3;
          k.spin = 10;
        }
        if (stuck) {
          k.state = 'stuck';
          k.vx = 0; k.vy = 0; k.owner = 0;
          k.rally = 0; k.speedMult = 1;
          k.quiver = 1;
          k.trail = [];
          spawnSparks(k.x, k.y, 7, PAL.mistMid, 160);
          playKunaiStick();
        }
      }

      // 7. Katana-vs-katana clash
      if (p1.state === 'slashActive' && p2.state === 'slashActive') {
        if (rectsOverlap(getSlashBox(p1, false), getSlashBox(p2, false))) {
          handleClash(p1, p2);
          return;
        }
      }

      // 8. Katana-vs-player lethal slash
      for (const [atk, def] of [[p1, p2], [p2, p1]]) {
        if (!atk.alive || !def.alive || atk.state !== 'slashActive' || atk.slashHit) continue;
        if (rectsOverlap(getSlashBox(atk, false), getBodyBox(def))) {
          atk.slashHit = true;
          scoreKill(atk, def, 'katana');
          return;
        }
      }

      // 9. Pick up stuck kunai (max 1 per ninja)
      for (let i = kunais.length - 1; i >= 0; i--) {
        const k = kunais[i];
        if (k.state !== 'stuck') continue;
        for (const f of [p1, p2]) {
          if (!f.alive || f.hasKunai) continue;
          if (Math.abs(f.x - k.x) <= 42 && Math.abs((f.y - 30) - k.y) <= 50) {
            f.hasKunai = true;
            addRing(k.x, k.y, 32, f.bright, 0.22, 3);
            spawnSparks(k.x, k.y, 8, PAL.white, 190);
            playKunaiPickup();
            kunais.splice(i, 1);
            break;
          }
        }
      }
    }

    function updateWorldFx(dt) {
      // Bamboo sway springs
      for (const b of bamboo) {
        const force = -140 * b.swayOff - 10 * b.swayVel;
        b.swayVel += force * dt;
        b.swayOff += b.swayVel * dt;
      }

      // Falling sliced bamboo tops
      for (let i = fallingBamboo.length - 1; i >= 0; i--) {
        const fb = fallingBamboo[i];
        fb.vy += 1080 * dt;
        fb.x += fb.vx * dt;
        fb.y += fb.vy * dt;
        fb.ang += fb.vAng * dt;
        if (fb.y > -4) {
          fb.y = -4;
          if (!fb.bounced) {
            fb.bounced = true;
            fb.vy = -fb.vy * 0.24;
            fb.vx *= 0.55;
            fb.vAng *= 0.45;
            spawnLeaves(fb.x, -8, 3, Math.sign(fb.vx));
          } else {
            fb.vy = 0;
            fb.vx *= 0.85;
            fb.vAng *= 0.8;
          }
        }
        fb.life -= dt;
        if (fb.life <= 0) fallingBamboo.splice(i, 1);
      }

      // Substitution logs
      for (const lg of logs) {
        lg.vy += 1350 * dt;
        lg.x += lg.vx * dt;
        lg.y += lg.vy * dt;
        lg.ang += lg.vAng * dt;
        if (lg.y > -10) {
          lg.y = -10;
          if (lg.bounces < 2) {
            lg.vy = -Math.abs(lg.vy) * 0.42;
            lg.vx *= 0.65;
            lg.vAng *= 0.58;
            lg.bounces += 1;
            spawnSmoke(lg.x, -4, 3, 10, 3, 6, PAL.mistMid);
          } else {
            lg.vy = 0; lg.vx *= 0.86; lg.vAng *= 0.82;
          }
        }
        lg.x = clamp(lg.x, ARENA_MIN + 14, ARENA_MAX - 14);
      }

      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vy += 580 * dt;
        s.life -= dt;
        if (s.life <= 0) sparks.splice(i, 1);
      }

      for (let i = leaves.length - 1; i >= 0; i--) {
        const lf = leaves[i];
        lf.vy = Math.min(125, lf.vy + 220 * dt);
        lf.vx = lerp(lf.vx, 34 + Math.sin(state.time * 4.5 + lf.phase) * 58, clamp(dt * 2.5, 0, 1));
        lf.x += lf.vx * dt;
        lf.y += lf.vy * dt;
        lf.ang += lf.spin * dt;
        if (lf.y > -2) { lf.y = -2; lf.vy = 0; lf.vx *= 0.7; lf.spin = 0; }
        lf.life -= dt;
        if (lf.life <= 0) leaves.splice(i, 1);
      }

      for (let i = smoke.length - 1; i >= 0; i--) {
        const p = smoke[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= Math.pow(0.08, dt);
        p.vy *= Math.pow(0.15, dt);
        p.r += p.grow * dt;
        p.life -= dt;
        if (p.life <= 0) smoke.splice(i, 1);
      }

      for (let i = rings.length - 1; i >= 0; i--) {
        const r = rings[i];
        r.life -= dt;
        r.r = lerp(r.maxR, 6, clamp(r.life / r.maxLife, 0, 1) ** 2);
        if (r.life <= 0) rings.splice(i, 1);
      }

      for (let i = slashArcs.length - 1; i >= 0; i--) {
        const a = slashArcs[i];
        const f = a.owner === 1 ? state.p1 : state.p2;
        if (f.alive && f.state === 'slashActive') {
          a.x = f.x + f.dir * 18;
          a.y = f.y - 34;
        }
        a.life -= dt;
        if (a.life <= 0) slashArcs.splice(i, 1);
      }

      for (let i = ghosts.length - 1; i >= 0; i--) {
        ghosts[i].life -= dt;
        if (ghosts[i].life <= 0) ghosts.splice(i, 1);
      }

      for (let i = killLines.length - 1; i >= 0; i--) {
        killLines[i].life -= dt;
        if (killLines[i].life <= 0) killLines.splice(i, 1);
      }
    }

    function update(dt) {
      state.time += dt;
      state.flashAlpha = Math.max(0, state.flashAlpha - dt * 2.4);

      // Ambient drifting moon motes & leaves (always alive)
      for (const m of ambientMotes) {
        m.x += (m.vx + Math.sin(state.time * 0.8 + m.phase) * 0.004) * dt;
        m.y += m.vy * dt;
        if (m.x > 1.02) m.x = -0.02;
        if (m.y < -0.02) { m.y = 0.84; m.x = Math.random(); }
      }
      for (const lf of ambientLeaves) {
        lf.x += (lf.vx + Math.sin(state.time * 1.6 + lf.phase) * 0.012) * dt;
        lf.y += lf.vy * dt;
        lf.ang += lf.spin * dt;
        if (lf.x > 1.04 || lf.y > 0.84) { lf.x = -0.04; lf.y = Math.random() * 0.65; }
      }

      for (let i = callouts.length - 1; i >= 0; i--) {
        callouts[i].y -= 26 * dt;
        callouts[i].life -= dt;
        if (callouts[i].life <= 0) callouts.splice(i, 1);
      }

      if (state.hitStop > 0) {
        state.hitStop -= dt;
        return;
      }

      state.shake = Math.max(0, state.shake - dt * 42);
      state.shakeX *= Math.pow(0.01, dt);
      state.shakeY *= Math.pow(0.01, dt);

      if (state.phase === 'matchover') {
        state.matchOverLock = Math.max(0, state.matchOverLock - dt);
        updateWorldFx(dt * 0.5);
        return;
      }

      if (state.phase === 'intro') {
        updateScarf(state.p1, dt);
        updateScarf(state.p2, dt);
        updateWorldFx(dt);
        state.introTimer -= dt;
        if (state.introTimer <= 0) {
          state.phase = 'fight';
          addCallout(state.round === 1 ? '开战!' : '斩!', ARENA_CENTER, -185, PAL.jadeDark, 0.72, 26);
          playHyoshigi(true);
        }
        return;
      }

      if (state.phase === 'fight') {
        updateNinja(state.p1, state.p2, dt, 'KeyA', 'KeyD', true);
        updateNinja(state.p2, state.p1, dt, 'ArrowLeft', 'ArrowRight', true);

        // Gentle horizontal separation only when at overlapping height (allows jumping over!)
        if (Math.abs(state.p1.y - state.p2.y) < 48) {
          const dx = state.p2.x - state.p1.x;
          const minSep = 32;
          if (Math.abs(dx) < minSep) {
            const sign = dx === 0 ? 1 : Math.sign(dx);
            const push = (minSep - Math.abs(dx)) * 0.5;
            state.p1.x = clamp(state.p1.x - sign * push, ARENA_MIN + BODY_HALF_W, ARENA_MAX - BODY_HALF_W);
            state.p2.x = clamp(state.p2.x + sign * push, ARENA_MIN + BODY_HALF_W, ARENA_MAX - BODY_HALF_W);
          }
        }

        updateKunaisAndCombat(dt);
        updateWorldFx(dt);
      } else if (state.phase === 'kill') {
        state.timeScale = lerp(state.timeScale, 0.58, clamp(dt * 2.2, 0, 1));
        const sdt = dt * state.timeScale;
        updateNinja(state.p1, state.p2, sdt, '__', '__', false);
        updateNinja(state.p2, state.p1, sdt, '__', '__', false);
        updateWorldFx(sdt);
        state.killTimer -= dt;
        if (state.killTimer <= 0) {
          const target = getTargetScore();
          if (state.p1.score >= target || state.p2.score >= target) {
            state.phase = 'matchover';
            state.matchOverLock = 0.35;
            state.winner = state.p1.score >= target ? 1 : 2;
            ctx.reportState('won');
            ctx.reportScore(Math.max(state.p1.score, state.p2.score));
            playWinFanfare();
          } else {
            resetRound();
          }
        }
      }
    }

    // ---- Drawing Helpers ----
    function roundRect(x, y, w, h, r) {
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

    function drawLeafShape(x, y, len, ang, color, alpha = 1) {
      c.save();
      c.translate(x, y);
      c.rotate(ang);
      c.globalAlpha *= alpha;
      c.fillStyle = color;
      c.beginPath();
      c.moveTo(0, 0);
      c.quadraticCurveTo(len * 0.45, -len * 0.24, len, 0);
      c.quadraticCurveTo(len * 0.45, len * 0.24, 0, 0);
      c.fill();
      c.restore();
    }

    function drawSkyAndMoon() {
      const fy = viewMap.floorY;
      // Luminous moonlit jade-mint sky
      const sky = c.createLinearGradient(0, 0, 0, fy);
      sky.addColorStop(0, '#9fc7b5');
      sky.addColorStop(0.38, PAL.mistMid);
      sky.addColorStop(0.78, PAL.mist);
      sky.addColorStop(1, '#d8ece2');
      c.fillStyle = sky;
      c.fillRect(0, 0, W, fy + 6);

      // Radiant full moon nestled behind the bamboo clearing
      const mx = W * 0.5;
      const my = fy * 0.4;
      const mr = clamp(Math.min(W, fy) * 0.19, 58, 122);
      const halo = c.createRadialGradient(mx, my, mr * 0.7, mx, my, mr * 2.7);
      halo.addColorStop(0, 'rgba(255, 255, 252, 0.72)');
      halo.addColorStop(0.45, 'rgba(230, 242, 236, 0.32)');
      halo.addColorStop(1, 'rgba(230, 242, 236, 0)');
      c.fillStyle = halo;
      c.beginPath();
      c.arc(mx, my, mr * 2.7, 0, Math.PI * 2);
      c.fill();

      c.fillStyle = '#f8fdfb';
      c.beginPath();
      c.arc(mx, my, mr, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = 'rgba(255, 255, 255, 0.8)';
      c.lineWidth = 2;
      c.stroke();

      // Subtle misty mountain silhouettes
      const drawRidge = (baseY, amp, freq, phase, color) => {
        c.fillStyle = color;
        c.beginPath();
        c.moveTo(0, fy);
        for (let x = 0; x <= W; x += 28) {
          const y = baseY - Math.sin(x * freq + phase) * amp - Math.sin(x * freq * 2.3 + 1.1) * amp * 0.35;
          c.lineTo(x, y);
        }
        c.lineTo(W, fy);
        c.closePath();
        c.fill();
      };
      drawRidge(fy * 0.82, fy * 0.12, 0.0042, 0.6, 'rgba(6, 95, 70, 0.11)');
      drawRidge(fy * 0.9, fy * 0.075, 0.0068, 2.2, 'rgba(6, 95, 70, 0.17)');

      // Delicate distant mist-veil torii gate centered beneath the moon
      const s = viewMap.scale;
      c.save();
      c.fillStyle = 'rgba(6, 95, 70, 0.14)';
      const tx = toX(500);
      const tw = 66 * s;
      const th = 78 * s;
      c.fillRect(tx - tw * 0.36, fy - th, 5 * s, th);
      c.fillRect(tx + tw * 0.36 - 5 * s, fy - th, 5 * s, th);
      c.fillRect(tx - tw * 0.56, fy - th - 5 * s, tw * 1.12, 6 * s);
      c.fillRect(tx - tw * 0.46, fy - th + 13 * s, tw * 0.92, 4 * s);
      c.restore();

      // Soft angled diagonal moonbeams
      c.save();
      for (const offset of [-0.24, 0, 0.24]) {
        const bx = W * (0.5 + offset);
        const bw = clamp(W * 0.08, 48, 108);
        const bg = c.createLinearGradient(bx, 0, bx - 70, fy);
        bg.addColorStop(0, 'rgba(255, 255, 255, 0.14)');
        bg.addColorStop(0.7, 'rgba(244, 250, 247, 0.07)');
        bg.addColorStop(1, 'rgba(244, 250, 247, 0)');
        c.fillStyle = bg;
        c.beginPath();
        c.moveTo(bx - bw * 0.4, 0);
        c.lineTo(bx + bw * 0.4, 0);
        c.lineTo(bx + bw * 0.95 - 55, fy);
        c.lineTo(bx - bw * 0.25 - 55, fy);
        c.closePath();
        c.fill();
      }
      c.restore();

      // Far misty swaying bamboo stalks
      for (const fb of farBamboo) {
        const bx = toX(fb.lx);
        const sway = Math.sin(state.time * fb.speed + fb.phase) * fb.amp * s;
        const bw = fb.w * s;
        c.save();
        c.strokeStyle = `rgba(6, 95, 70, ${fb.alpha})`;
        c.lineWidth = bw;
        c.beginPath();
        c.moveTo(bx, fy + 4);
        c.quadraticCurveTo(bx + sway * 0.45, fy * 0.48, bx + sway, -30);
        c.stroke();
        for (const lf of fb.leaves) {
          const ly = fy - lf.h * s;
          if (ly < -20) continue;
          const t = clamp((fy - ly) / (fy + 30), 0, 1);
          const lx = bx + sway * t * t;
          drawLeafShape(lx, ly, lf.len * s, lf.side > 0 ? -0.35 : Math.PI + 0.35, `rgba(6, 95, 70, ${fb.alpha * 1.15})`);
        }
        c.restore();
      }

      // Soft veil of jade mist fading the far forest
      const veil = c.createLinearGradient(0, fy * 0.45, 0, fy);
      veil.addColorStop(0, 'rgba(230, 242, 236, 0)');
      veil.addColorStop(1, 'rgba(230, 242, 236, 0.56)');
      c.fillStyle = veil;
      c.fillRect(0, fy * 0.45, W, fy * 0.55);

      // Gentle drifting cloud band across moon
      c.fillStyle = 'rgba(244, 250, 247, 0.38)';
      const cx1 = ((state.time * 9) % (W + 320)) - 160;
      c.beginPath();
      c.ellipse(cx1, my + mr * 0.38, 125, 16, 0, 0, Math.PI * 2);
      c.fill();
    }

    function drawSingleBamboo(b) {
      const s = viewMap.scale;
      const bw = b.w * s;
      const maxH = Math.min(b.topH, (viewMap.floorY + 60) / s);
      if (maxH <= 2) return;
      const steps = Math.max(4, Math.ceil(maxH / 48));
      const pts = [];
      for (let i = 0; i <= steps; i++) {
        const h = (i / steps) * maxH;
        pts.push({ x: toX(b.lx + bambooSwayAt(b, h, state.time)), y: toY(-h), h });
      }

      c.save();
      c.globalAlpha = b.fg ? 0.52 : 0.72;
      // Culm polygon with subtle cylindrical shading
      const top = pts[pts.length - 1];
      const bot = pts[0];
      const moonSide = b.lx < 500 ? 1 : -1;
      const grad = c.createLinearGradient(bot.x - bw * 0.6, 0, bot.x + bw * 0.6, 0);
      grad.addColorStop(0, moonSide < 0 ? '#1b8a67' : PAL.jadeDark);
      grad.addColorStop(0.5, b.shade);
      grad.addColorStop(1, moonSide > 0 ? '#1b8a67' : PAL.jadeDark);

      c.fillStyle = grad;
      c.beginPath();
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        if (i === 0) c.moveTo(p.x - bw * 0.5, p.y);
        else c.lineTo(p.x - bw * 0.5, p.y);
      }
      // Diagonal bevel if sliced!
      const isSliced = b.topH < b.height - 1;
      const bev = isSliced ? b.cutBevel * bw * 0.85 : 0;
      c.lineTo(top.x + bw * 0.5, top.y + bev);
      for (let i = pts.length - 2; i >= 0; i--) {
        c.lineTo(pts[i].x + bw * 0.5, pts[i].y);
      }
      c.closePath();
      c.fill();

      // Fresh pale-jade diagonal cut pith highlight
      if (isSliced) {
        c.strokeStyle = PAL.pith;
        c.lineWidth = Math.max(2, 2.6 * s);
        c.beginPath();
        c.moveTo(top.x - bw * 0.5, top.y);
        c.lineTo(top.x + bw * 0.5, top.y + bev);
        c.stroke();
      }

      // Crisp bamboo node rings
      c.strokeStyle = 'rgba(216, 243, 220, 0.36)';
      c.lineWidth = Math.max(1.2, 1.8 * s);
      for (let h = b.segLen; h < maxH - 6; h += b.segLen) {
        const nx = toX(b.lx + bambooSwayAt(b, h, state.time));
        const ny = toY(-h);
        c.beginPath();
        c.moveTo(nx - bw * 0.62, ny);
        c.lineTo(nx + bw * 0.62, ny);
        c.stroke();
        c.strokeStyle = 'rgba(3, 48, 35, 0.65)';
        c.beginPath();
        c.moveTo(nx - bw * 0.58, ny + 2 * s);
        c.lineTo(nx + bw * 0.58, ny + 2 * s);
        c.stroke();
        c.strokeStyle = 'rgba(216, 243, 220, 0.36)';
      }

      // Attached leaf sprays
      for (const lf of b.leaves) {
        if (lf.h >= maxH - 6) continue;
        const lx = toX(b.lx + bambooSwayAt(b, lf.h, state.time)) + lf.side * bw * 0.4;
        const ly = toY(-lf.h);
        const flutter = Math.sin(state.time * 2.6 + b.swayPhase + lf.h * 0.03) * 0.1;
        for (let k = 0; k < lf.count; k++) {
          const base = lf.side > 0 ? lf.tilt : Math.PI - lf.tilt;
          const ang = base + (k - (lf.count - 1) * 0.5) * 0.34 + flutter;
          drawLeafShape(lx, ly, lf.len * s, ang, b.shade, 0.9);
        }
      }
      c.restore();
    }

    function drawFallingBamboo() {
      const s = viewMap.scale;
      for (const fb of fallingBamboo) {
        const alpha = clamp(fb.life / 0.7, 0, 1) * 0.85;
        c.save();
        c.globalAlpha = alpha;
        c.translate(toX(fb.x), toY(fb.y));
        c.rotate(fb.ang);
        const bw = fb.w * s;
        const bh = fb.h * s;
        const bev = fb.cutBevel * bw * 0.85;
        c.fillStyle = fb.shade;
        c.beginPath();
        c.moveTo(-bw * 0.5, 0);
        c.lineTo(bw * 0.5, bev);
        c.lineTo(bw * 0.5, -bh);
        c.lineTo(-bw * 0.5, -bh);
        c.closePath();
        c.fill();
        c.strokeStyle = PAL.pith;
        c.lineWidth = Math.max(1.8, 2.4 * s);
        c.beginPath();
        c.moveTo(-bw * 0.5, 0);
        c.lineTo(bw * 0.5, bev);
        c.stroke();
        c.strokeStyle = 'rgba(216, 243, 220, 0.35)';
        c.lineWidth = 1.4 * s;
        for (let h = fb.segLen * 0.6; h < fb.h; h += fb.segLen) {
          c.beginPath();
          c.moveTo(-bw * 0.6, -h * s);
          c.lineTo(bw * 0.6, -h * s);
          c.stroke();
        }
        for (const lf of fb.leaves) {
          const lx = lf.side * bw * 0.4;
          const ly = -lf.h * s;
          for (let k = 0; k < lf.count; k++) {
            const base = lf.side > 0 ? lf.tilt : Math.PI - lf.tilt;
            drawLeafShape(lx, ly, lf.len * s, base + (k - (lf.count - 1) * 0.5) * 0.34, fb.shade, 0.9);
          }
        }
        c.restore();
      }
    }

    function drawPlatformsAndStage() {
      const s = viewMap.scale;
      const fy = viewMap.floorY;

      // Subtle floating wooden branch platforms (one-way)
      for (const p of PLATFORMS) {
        const x1 = toX(p.x1);
        const x2 = toX(p.x2);
        const y = toY(p.y);
        const pw = x2 - x1;
        c.save();
        // Slender lashed shadow bamboo cross-support fading downward
        c.strokeStyle = 'rgba(6, 95, 70, 0.24)';
        c.lineWidth = 2.5 * s;
        c.beginPath();
        c.moveTo(x1 + 22 * s, y + 6 * s);
        c.lineTo(x1 + 10 * s, fy);
        c.moveTo(x2 - 22 * s, y + 6 * s);
        c.lineTo(x2 - 10 * s, fy);
        c.stroke();

        // Main gnarled wooden bough silhouette
        const grad = c.createLinearGradient(0, y - 2 * s, 0, y + 14 * s);
        grad.addColorStop(0, '#574031');
        grad.addColorStop(0.45, PAL.bark);
        grad.addColorStop(1, '#18100b');
        c.fillStyle = grad;
        c.beginPath();
        c.moveTo(x1 - 8 * s, y + 2 * s);
        c.quadraticCurveTo(x1 + pw * 0.5, y - 2 * s, x2 + 8 * s, y + 2 * s);
        c.quadraticCurveTo(x2 - pw * 0.08, y + 12 * s, x1 + pw * 0.5, y + 13 * s);
        c.quadraticCurveTo(x1 + pw * 0.08, y + 12 * s, x1 - 8 * s, y + 2 * s);
        c.closePath();
        c.fill();

        // Crisp moonlit mint-jade top landing highlight for instant readability
        c.strokeStyle = 'rgba(182, 232, 208, 0.85)';
        c.lineWidth = Math.max(2, 2.4 * s);
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(x1 + 2 * s, y + 0.5 * s);
        c.lineTo(x2 - 2 * s, y + 0.5 * s);
        c.stroke();

        // Small rope bindings & tiny decorative leaves at ends
        c.fillStyle = p.side < 0 ? 'rgba(220, 38, 38, 0.7)' : 'rgba(217, 119, 6, 0.75)';
        c.fillRect(x1 + 19 * s, y - 1 * s, 6 * s, 11 * s);
        c.fillRect(x2 - 25 * s, y - 1 * s, 6 * s, 11 * s);
        drawLeafShape(x1 - 4 * s, y + 3 * s, 14 * s, Math.PI - 0.45, PAL.jadeBright, 0.9);
        drawLeafShape(x2 + 4 * s, y + 3 * s, 14 * s, 0.45, PAL.jadeBright, 0.9);
        c.restore();
      }

      // Arena boundary bamboo-and-lacquer lantern pillars (kunai stick here!)
      for (const [lx, col, bright] of [[ARENA_MIN, PAL.crimson, PAL.crimsonSoft], [ARENA_MAX, PAL.gold, PAL.goldSoft]]) {
        const px = toX(lx);
        const side = lx < 500 ? -1 : 1;
        c.save();
        c.fillStyle = PAL.ink;
        c.fillRect(px + (side < 0 ? -16 * s : 0), fy - 290 * s, 16 * s, 294 * s);
        c.strokeStyle = 'rgba(110, 231, 183, 0.32)';
        c.lineWidth = 1.5 * s;
        c.beginPath();
        c.moveTo(px + (side < 0 ? -1 * s : 1 * s), fy - 290 * s);
        c.lineTo(px + (side < 0 ? -1 * s : 1 * s), fy);
        c.stroke();

        // Warm hanging paper lantern marking P1/P2 edge
        const ly = fy - 228 * s;
        const lnx = px + side * 8 * s;
        const glow = c.createRadialGradient(lnx, ly, 2, lnx, ly, 36 * s);
        glow.addColorStop(0, col);
        glow.addColorStop(1, 'rgba(0,0,0,0)');
        c.globalAlpha = 0.28 + Math.sin(state.time * 3 + side) * 0.06;
        c.fillStyle = glow;
        c.beginPath();
        c.arc(lnx, ly, 36 * s, 0, Math.PI * 2);
        c.fill();
        c.globalAlpha = 0.92;
        c.fillStyle = col;
        c.beginPath();
        c.ellipse(lnx, ly, 9 * s, 13 * s, 0, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = bright;
        c.beginPath();
        c.ellipse(lnx, ly, 4.2 * s, 7 * s, 0, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = PAL.ink;
        c.fillRect(lnx - 7 * s, ly - 14 * s, 14 * s, 3 * s);
        c.fillRect(lnx - 6 * s, ly + 11 * s, 12 * s, 3 * s);
        c.restore();
      }

      // Rolling pale mint ground mist ribbon
      c.save();
      c.fillStyle = 'rgba(230, 242, 236, 0.52)';
      c.beginPath();
      c.moveTo(0, fy + 2);
      for (let x = 0; x <= W; x += 32) {
        const mh = 18 + Math.sin(x * 0.011 + state.time * 0.9) * 8 + Math.sin(x * 0.023 - state.time * 0.6) * 4;
        c.lineTo(x, fy - mh * s);
      }
      c.lineTo(W, fy + 2);
      c.closePath();
      c.fill();
      c.restore();

      // Dark mossy stone clearing floor
      const floorGrad = c.createLinearGradient(0, fy, 0, H);
      floorGrad.addColorStop(0, '#0a3a2c');
      floorGrad.addColorStop(0.22, PAL.jadeDark);
      floorGrad.addColorStop(1, '#021711');
      c.fillStyle = floorGrad;
      c.fillRect(0, fy, W, H - fy);

      // Stepping stone sheen & crisp moonlit horizon line
      c.fillStyle = 'rgba(182, 232, 208, 0.12)';
      for (let lx = 110; lx <= 890; lx += 78) {
        c.beginPath();
        c.ellipse(toX(lx), fy + 7 * s, 26 * s, 4.5 * s, 0, 0, Math.PI * 2);
        c.fill();
      }
      c.strokeStyle = 'rgba(182, 232, 208, 0.68)';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(0, fy);
      c.lineTo(W, fy);
      c.stroke();

      // Subtle center duel circle emblem & spawn marks
      c.strokeStyle = 'rgba(110, 231, 183, 0.35)';
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(toX(ARENA_CENTER), fy - 1);
      c.lineTo(toX(ARENA_CENTER), fy + 15 * s);
      c.stroke();
      c.fillStyle = 'rgba(220, 38, 38, 0.55)';
      c.fillRect(toX(250) - 10 * s, fy - 1, 20 * s, 3);
      c.fillStyle = 'rgba(217, 119, 6, 0.6)';
      c.fillRect(toX(750) - 10 * s, fy - 1, 20 * s, 3);
    }

    function drawKunaiShape(x, y, ang, scale, accent, hot = false) {
      c.save();
      c.translate(x, y);
      c.rotate(ang);
      // Leaf-shaped steel blade
      c.fillStyle = hot ? PAL.white : PAL.steel;
      c.strokeStyle = hot ? PAL.crimsonBright : PAL.ink;
      c.lineWidth = 1.3;
      c.beginPath();
      c.moveTo(15 * scale, 0);
      c.lineTo(1 * scale, -4.6 * scale);
      c.lineTo(-4 * scale, 0);
      c.lineTo(1 * scale, 4.6 * scale);
      c.closePath();
      c.fill();
      c.stroke();
      // Center ridge
      c.strokeStyle = hot ? PAL.goldBright : PAL.steelEdge;
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(-2 * scale, 0);
      c.lineTo(12 * scale, 0);
      c.stroke();
      // Wrapped handle & ring pommel
      c.strokeStyle = PAL.ink;
      c.lineWidth = 2.6 * scale;
      c.beginPath();
      c.moveTo(-4 * scale, 0);
      c.lineTo(-10 * scale, 0);
      c.stroke();
      c.strokeStyle = accent;
      c.lineWidth = 1.8 * scale;
      c.beginPath();
      c.arc(-13 * scale, 0, 2.8 * scale, 0, Math.PI * 2);
      c.stroke();
      c.restore();
    }

    function drawStarGlint(x, y, r, color) {
      c.save();
      c.translate(x, y);
      c.fillStyle = color;
      c.beginPath();
      for (let i = 0; i < 8; i++) {
        const rad = i % 2 === 0 ? r : r * 0.22;
        const a = (i * Math.PI) / 4;
        if (i === 0) c.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else c.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      c.closePath();
      c.fill();
      c.restore();
    }

    function drawNinja(f) {
      if (!f.alive) return;
      const s = viewMap.scale;
      const sx = toX(ctx.smoothNet ? ctx.smoothNet(f.id === 1 ? 'p1x' : 'p2x', f.x, 6.4, 210) : f.x);
      const sy = toY(ctx.smoothNet ? ctx.smoothNet(f.id === 1 ? 'p1y' : 'p2y', f.y, 6.4, 210) : f.y);
      const d = f.dir;

      // Ground shadow projected onto nearest surface below
      let shadowY = 0;
      for (const p of PLATFORMS) {
        if (f.y <= p.y + 2 && f.x >= p.x1 && f.x <= p.x2) shadowY = p.y;
      }
      const heightOff = Math.max(0, shadowY - f.y);
      const shScale = clamp(1 - heightOff / 260, 0.35, 1);
      c.fillStyle = `rgba(2, 23, 17, ${0.38 * shScale})`;
      c.beginPath();
      c.ellipse(sx, toY(shadowY) + 2 * s, 21 * s * shScale, 4.5 * s * shScale, 0, 0, Math.PI * 2);
      c.fill();

      // Flowing physics scarf (world coordinates, behind body)
      if (f.scarf.length > 1) {
        c.save();
        c.lineCap = 'round';
        c.lineJoin = 'round';
        for (let i = 0; i < f.scarf.length - 1; i++) {
          const t = 1 - i / f.scarf.length;
          c.strokeStyle = i % 2 === 0 ? f.color : f.bright;
          c.lineWidth = (7.2 * t + 1.8) * s;
          c.beginPath();
          c.moveTo(toX(f.scarf[i].x), toY(f.scarf[i].y));
          c.lineTo(toX(f.scarf[i + 1].x), toY(f.scarf[i + 1].y));
          c.stroke();
        }
        // Dark ink crisp tip accent
        const tail = f.scarf[f.scarf.length - 1];
        const prev = f.scarf[f.scarf.length - 2];
        const ta = Math.atan2(tail.y - prev.y, tail.x - prev.x);
        c.strokeStyle = f.bright;
        c.lineWidth = 2 * s;
        c.beginPath();
        c.moveTo(toX(tail.x), toY(tail.y));
        c.lineTo(toX(tail.x + Math.cos(ta + 0.35) * 6), toY(tail.y + Math.sin(ta + 0.35) * 6));
        c.moveTo(toX(tail.x), toY(tail.y));
        c.lineTo(toX(tail.x + Math.cos(ta - 0.35) * 6), toY(tail.y + Math.sin(ta - 0.35) * 6));
        c.stroke();
        c.restore();
      }

      c.save();
      c.translate(sx, sy);
      // Double-jump somersault spin around torso center
      if (f.flipAng !== 0) {
        c.translate(0, -30 * s);
        c.rotate(f.flipAng);
        c.translate(0, 30 * s);
      }
      c.scale(f.squashX, f.squashY);

      const moveSign = Math.abs(f.vx) > 25 ? Math.sign(f.vx) : 0;
      const advancing = moveSign === d;
      const lean = f.state === 'slashStart' ? -d * 0.28
        : f.state === 'slashActive' ? d * 0.42
        : f.state === 'slashRec' ? d * 0.24
        : f.state === 'clashRec' ? -d * 0.36
        : f.state === 'throw' ? d * 0.28
        : f.grounded ? moveSign * f.runBlend * (advancing ? 0.34 : 0.14) : d * 0.14;

      const stride = Math.sin(f.stepPhase) * 16 * f.runBlend;
      const liftA = Math.max(0, -Math.cos(f.stepPhase)) * 8 * f.runBlend;
      const liftB = Math.max(0, Math.cos(f.stepPhase)) * 8 * f.runBlend;
      const crouch = (f.state === 'slashStart' ? 6 : f.state === 'slashActive' ? 8 : f.runBlend * 4) * s;

      const hipX = 0;
      const hipY = -24 * s + crouch;
      const shX = hipX + Math.sin(lean) * 20 * s;
      const shY = hipY - Math.cos(lean) * 20 * s;

      // Legs
      const drawLeg = (fx, fy, shade) => {
        const kx = lerp(hipX, fx, 0.52) + d * 4.5 * s;
        const ky = lerp(hipY, fy, 0.48) - 2 * s;
        c.strokeStyle = shade;
        c.lineWidth = 7.2 * s;
        c.lineCap = 'round';
        c.lineJoin = 'round';
        c.beginPath();
        c.moveTo(hipX, hipY);
        c.lineTo(kx, ky);
        c.lineTo(fx, fy);
        c.stroke();
        // Shinobi ankle wrap tie
        c.strokeStyle = f.color;
        c.lineWidth = 2 * s;
        c.beginPath();
        c.moveTo(lerp(kx, fx, 0.65) - 3 * s, lerp(ky, fy, 0.65));
        c.lineTo(lerp(kx, fx, 0.65) + 3 * s, lerp(ky, fy, 0.65));
        c.stroke();
      };

      if (f.grounded) {
        drawLeg((-10 * d - stride) * s, (-2 - liftA) * s, PAL.inkSoft);
        drawLeg((10 * d + stride) * s, (-2 - liftB) * s, PAL.ink);
      } else {
        const tuck = f.vy < 0 ? 10 : 4;
        drawLeg(-11 * d * s, (-8 - tuck) * s, PAL.inkSoft);
        drawLeg(12 * d * s, (-4 - tuck * 0.5) * s, PAL.ink);
      }

      // Gleaming belt kunai icon when ready!
      if (f.hasKunai) {
        const bob = Math.sin(state.time * 5.2 + f.id) * 1.6;
        const bx = hipX - d * 15 * s;
        const by = hipY + (1 + bob) * s;
        const pulse = 0.55 + Math.sin(state.time * 7 + f.id) * 0.25;
        c.fillStyle = f.bright;
        c.globalAlpha = 0.28 * pulse;
        c.beginPath();
        c.arc(bx, by, 10 * s, 0, Math.PI * 2);
        c.fill();
        c.globalAlpha = 1;
        drawKunaiShape(bx, by, d > 0 ? -0.6 : Math.PI + 0.6, 0.72 * s, f.bright, false);
      } else if (f.emptyFlash > 0) {
        c.strokeStyle = PAL.crimsonSoft;
        c.lineWidth = 1.6;
        c.beginPath();
        c.arc(hipX - d * 14 * s, hipY, 7 * s, 0, Math.PI * 2);
        c.stroke();
      }

      // Torso (crisp dark shinobi tunic + moonlight rim + team sash)
      c.save();
      c.translate((hipX + shX) * 0.5, (hipY + shY) * 0.5);
      c.rotate(lean);
      roundRect(-8.5 * s, -12 * s, 17 * s, 25 * s, 6 * s);
      c.fillStyle = PAL.ink;
      c.fill();
      c.strokeStyle = 'rgba(182, 232, 208, 0.32)';
      c.lineWidth = 1.2 * s;
      c.stroke();
      // Diagonal sash & waist obi
      c.strokeStyle = f.color;
      c.lineWidth = 4 * s;
      c.beginPath();
      c.moveTo(-7 * s, -9 * s);
      c.lineTo(7 * s, 7 * s);
      c.moveTo(-8 * s, 8 * s);
      c.lineTo(8 * s, 8 * s);
      c.stroke();
      c.restore();

      // Hooded head & headband
      const hx = shX + d * 1.5 * s;
      const hy = shY - 10 * s;
      c.fillStyle = PAL.ink;
      c.beginPath();
      c.arc(hx, hy, 9.5 * s, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = 'rgba(182, 232, 208, 0.38)';
      c.lineWidth = 1.2 * s;
      c.stroke();
      // Scarf collar
      c.fillStyle = f.color;
      roundRect(shX - 7.5 * s, shY - 3.5 * s, 15 * s, 5.5 * s, 2.5 * s);
      c.fill();
      // Forehead band
      c.strokeStyle = f.color;
      c.lineWidth = 2.6 * s;
      c.beginPath();
      c.moveTo(hx - 9 * s, hy - 3 * s);
      c.lineTo(hx + 9 * s, hy - 3 * s);
      c.stroke();
      // Fierce luminous glowing eye slit
      c.fillStyle = f.id === 1 ? '#fef2f2' : '#fefce8';
      c.beginPath();
      c.moveTo(hx + d * 2.5 * s, hy - 0.5 * s);
      c.lineTo(hx + d * 8.2 * s, hy - 1.8 * s);
      c.lineTo(hx + d * 6.5 * s, hy + 1.4 * s);
      c.closePath();
      c.fill();
      c.strokeStyle = f.bright;
      c.lineWidth = 0.8 * s;
      c.stroke();

      // Sword arm & Katana
      let handX = shX + d * 11 * s;
      let handY = shY + 6 * s;
      let bladeAng = d > 0 ? 2.45 : Math.PI - 2.45; // Poised ninja reverse/low carry
      if (f.state === 'slashStart') {
        handX = shX - d * 12 * s;
        handY = shY - 2 * s;
        bladeAng = d > 0 ? (f.slashSwing > 0 ? -2.2 : 2.3) : (f.slashSwing > 0 ? Math.PI + 2.2 : Math.PI - 2.3);
      } else if (f.state === 'slashActive') {
        const p = 1 - f.stateTimer / SLASH_ACTIVE;
        handX = shX + d * 19 * s;
        handY = shY + lerp(-8 * f.slashSwing, 10 * f.slashSwing, p) * s;
        const rel = lerp(-1.25 * f.slashSwing, 1.05 * f.slashSwing, p);
        bladeAng = d > 0 ? rel : Math.PI - rel;
      } else if (f.state === 'slashRec') {
        handX = shX + d * 16 * s;
        handY = shY + 9 * f.slashSwing * s;
        const rel = 1.12 * f.slashSwing;
        bladeAng = d > 0 ? rel : Math.PI - rel;
      } else if (f.state === 'clashRec') {
        handX = shX - d * 6 * s;
        handY = shY - 12 * s;
        bladeAng = d > 0 ? -1.8 : Math.PI + 1.8;
      } else if (f.state === 'throw') {
        handX = shX + d * 20 * s;
        handY = shY + 2 * s;
      } else if (!advancing && moveSign !== 0) {
        // Ready guard blade forward while backpedaling
        handX = shX + d * 12 * s;
        handY = shY + 3 * s;
        bladeAng = d > 0 ? -0.35 : Math.PI + 0.35;
      }

      // Arm stroke
      c.strokeStyle = PAL.ink;
      c.lineWidth = 6 * s;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(shX, shY + 2 * s);
      c.lineTo(lerp(shX, handX, 0.5), lerp(shY, handY, 0.5) + 4 * s);
      c.lineTo(handX, handY);
      c.stroke();

      // Katana blade
      const bLen = (f.state === 'slashActive' ? 68 : 54) * s;
      const tipX = handX + Math.cos(bladeAng) * bLen;
      const tipY = handY + Math.sin(bladeAng) * bLen;
      const curve = f.slashSwing * d * 5 * s;
      const midX = (handX + tipX) * 0.5 - Math.sin(bladeAng) * curve;
      const midY = (handY + tipY) * 0.5 + Math.cos(bladeAng) * curve;

      c.strokeStyle = PAL.ink;
      c.lineWidth = 4.2 * s;
      c.beginPath();
      c.moveTo(handX, handY);
      c.quadraticCurveTo(midX, midY, tipX, tipY);
      c.stroke();
      c.strokeStyle = f.state === 'slashActive' ? PAL.white : PAL.steel;
      c.lineWidth = 2.2 * s;
      c.beginPath();
      c.moveTo(handX, handY);
      c.quadraticCurveTo(midX, midY, tipX, tipY);
      c.stroke();
      // Gold tsuba guard
      c.fillStyle = PAL.goldBright;
      c.beginPath();
      c.arc(handX + Math.cos(bladeAng) * 3 * s, handY + Math.sin(bladeAng) * 3 * s, 3.2 * s, 0, Math.PI * 2);
      c.fill();

      // Crisp startup telegraph gleam!
      if (f.state === 'slashStart') {
        const g = 0.6 + Math.sin((1 - f.stateTimer / SLASH_START) * Math.PI) * 0.9;
        drawStarGlint(handX, handY, 13 * s * g, PAL.white);
      }

      c.restore();

      // Minimal crisp P1/P2 indicator caret above head
      c.save();
      const ty = sy - 68 * s;
      c.fillStyle = f.color;
      c.beginPath();
      c.moveTo(sx, ty + 5 * s);
      c.lineTo(sx - 4.5 * s, ty - 2 * s);
      c.lineTo(sx + 4.5 * s, ty - 2 * s);
      c.closePath();
      c.fill();
      c.restore();
    }

    function drawKunaisAndEffects() {
      const s = viewMap.scale;

      // Dash / double-jump afterimage ghosts
      for (const g of ghosts) {
        const a = (g.life / g.maxLife) * g.alpha;
        c.save();
        c.globalAlpha = a;
        c.translate(toX(g.x), toY(g.y - 28));
        c.rotate(g.flipAng);
        c.fillStyle = g.color;
        c.beginPath();
        c.ellipse(0, 0, 12 * s, 26 * s, g.dir * 0.25, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }

      // Sweeping katana crescent slash arcs
      for (const a of slashArcs) {
        const t = a.life / a.maxLife;
        const cx = toX(a.x);
        const cy = toY(a.y);
        const r = 74 * s;
        const start = a.dir > 0 ? -1.35 * a.swing : Math.PI + 1.35 * a.swing;
        const end = a.dir > 0 ? 1.15 * a.swing : Math.PI - 1.15 * a.swing;
        const ccw = (a.dir > 0 && a.swing < 0) || (a.dir < 0 && a.swing > 0);
        c.save();
        c.globalAlpha = t * 0.92;
        c.lineCap = 'round';
        c.strokeStyle = a.color;
        c.lineWidth = 18 * s * t;
        c.beginPath();
        c.arc(cx, cy, r, start, end, ccw);
        c.stroke();
        c.strokeStyle = PAL.white;
        c.lineWidth = 9 * s * t;
        c.beginPath();
        c.arc(cx, cy, r + 3 * s, start, end, ccw);
        c.stroke();
        c.restore();
      }

      // Flying, tumbling, & stuck kunais
      for (const k of kunais) {
        const hot = k.rally >= 2;
        const warm = k.rally >= 1;
        // Trailing silk ribbon
        if (k.state === 'flying' && k.trail.length > 1) {
          c.save();
          c.lineCap = 'round';
          for (let i = 0; i < k.trail.length - 1; i++) {
            const p = i / (k.trail.length - 1);
            c.globalAlpha = p * (hot ? 0.92 : 0.72);
            c.strokeStyle = hot ? (i % 2 === 0 ? PAL.crimsonBright : PAL.goldBright) : warm ? PAL.goldBright : k.color;
            c.lineWidth = (hot ? 9 : warm ? 6.5 : 4.2) * p * s;
            c.beginPath();
            c.moveTo(toX(k.trail[i].x), toY(k.trail[i].y));
            c.lineTo(toX(k.trail[i + 1].x), toY(k.trail[i + 1].y));
            c.stroke();
          }
          c.restore();
        }
        const qOff = k.quiver > 0 ? Math.sin(state.time * 75) * k.quiver * 0.14 : 0;
        const kx = toX(k.x);
        const ky = toY(k.y);
        if (warm && k.state === 'flying') {
          c.save();
          c.globalAlpha = 0.45;
          c.fillStyle = hot ? PAL.crimsonBright : PAL.goldBright;
          c.beginPath();
          c.arc(kx, ky, (hot ? 18 : 13) * s, 0, Math.PI * 2);
          c.fill();
          c.restore();
        }
        drawKunaiShape(kx, ky, k.ang + qOff, (hot ? 1.25 : 1.05) * s, k.state === 'stuck' ? PAL.goldBright : k.color, hot);
        // Glinting beacon on stuck kunai so players spot & retrieve it easily
        if (k.state === 'stuck') {
          const g = 0.5 + Math.sin(k.glint) * 0.5;
          drawStarGlint(kx - Math.cos(k.ang) * 11 * s, ky - Math.sin(k.ang) * 11 * s, (7 + g * 8) * s, PAL.white);
          c.save();
          c.strokeStyle = `rgba(251, 191, 36, ${0.35 + g * 0.45})`;
          c.lineWidth = 1.6;
          c.beginPath();
          c.arc(kx - Math.cos(k.ang) * 6 * s, ky - Math.sin(k.ang) * 6 * s, (13 + g * 6) * s, 0, Math.PI * 2);
          c.stroke();
          c.restore();
        }
      }

      // Tumbling ninja substitution wooden logs
      for (const lg of logs) {
        c.save();
        c.translate(toX(lg.x), toY(lg.y));
        c.rotate(lg.ang);
        roundRect(-14 * s, -9 * s, 28 * s, 18 * s, 5 * s);
        c.fillStyle = PAL.barkLight;
        c.fill();
        c.strokeStyle = PAL.bark;
        c.lineWidth = 2 * s;
        c.stroke();
        c.fillStyle = PAL.logCore;
        c.beginPath();
        c.ellipse(12 * s, 0, 4.5 * s, 8 * s, 0, 0, Math.PI * 2);
        c.fill();
        c.stroke();
        c.strokeStyle = '#8b5e34';
        c.lineWidth = 1;
        c.beginPath();
        c.ellipse(12 * s, 0, 2 * s, 4 * s, 0, 0, Math.PI * 2);
        c.stroke();
        // Rope knot around log
        c.strokeStyle = '#e7d3a8';
        c.lineWidth = 2.4 * s;
        c.beginPath();
        c.moveTo(-2 * s, -9 * s);
        c.lineTo(-2 * s, 9 * s);
        c.stroke();
        c.restore();
      }

      // Smoke-bomb & dust puffs
      for (const p of smoke) {
        const a = clamp(p.life / p.maxLife, 0, 1);
        c.save();
        c.globalAlpha = a * 0.85;
        c.fillStyle = p.color;
        c.beginPath();
        c.arc(toX(p.x), toY(p.y), p.r * s, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = 'rgba(6, 95, 70, 0.22)';
        c.lineWidth = 1.2;
        c.stroke();
        c.restore();
      }

      // Fluttering sliced bamboo leaves
      for (const lf of leaves) {
        const a = clamp(lf.life / 0.45, 0, 1);
        drawLeafShape(toX(lf.x), toY(lf.y), lf.size * s, lf.ang, lf.color, a);
      }

      // Sparks
      for (const sp of sparks) {
        const a = clamp(sp.life / sp.maxLife, 0, 1);
        const x = toX(sp.x);
        const y = toY(sp.y);
        c.save();
        c.globalAlpha = a;
        c.strokeStyle = sp.color;
        c.lineWidth = 2.4;
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(x - sp.vx * 0.028 * s, y - sp.vy * 0.028 * s);
        c.stroke();
        c.restore();
      }

      // Shockwave rings
      for (const r of rings) {
        const a = clamp(r.life / r.maxLife, 0, 1);
        c.save();
        c.globalAlpha = a;
        c.strokeStyle = r.color;
        c.lineWidth = r.lineW * a * s;
        c.beginPath();
        c.arc(toX(r.x), toY(r.y), r.r * s, 0, Math.PI * 2);
        c.stroke();
        c.restore();
      }

      // Razor-sharp kill flash streak
      for (const kl of killLines) {
        const a = clamp(kl.life / kl.maxLife, 0, 1);
        c.save();
        c.translate(toX(kl.x), toY(kl.y));
        c.rotate(kl.ang);
        c.globalAlpha = a;
        c.fillStyle = kl.color;
        c.fillRect(-W, -5 * a, W * 2, 10 * a);
        c.fillStyle = PAL.white;
        c.fillRect(-W, -2 * a, W * 2, 4 * a);
        c.restore();
      }

      // Floating punchy callouts
      for (const co of callouts) {
        const a = clamp(co.life / Math.min(0.35, co.maxLife), 0, 1);
        c.save();
        c.globalAlpha = a;
        c.font = `900 ${Math.round(co.size * clamp(s, 0.85, 1.2))}px "PingFang SC", "Hiragino Sans GB", serif`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.lineWidth = 4.5;
        c.strokeStyle = PAL.mistLight;
        c.strokeText(co.text, toX(co.x), toY(co.y));
        c.fillStyle = co.color;
        c.fillText(co.text, toX(co.x), toY(co.y));
        c.restore();
      }
    }

    function drawAmbient() {
      for (const m of ambientMotes) {
        c.fillStyle = `rgba(255, 255, 255, ${m.alpha})`;
        c.beginPath();
        c.arc(m.x * W, m.y * H, m.r, 0, Math.PI * 2);
        c.fill();
      }
      for (const lf of ambientLeaves) {
        drawLeafShape(lf.x * W, lf.y * H, lf.size, lf.ang, PAL.jade, lf.alpha);
      }
    }

    function drawScoreboard() {
      const target = getTargetScore();
      // Keep top-right corner (x > W - 190, y < 56) completely clear for Hub's custom-score pill
      let bw = Math.min(468, W - 24);
      let bx = (W - bw) * 0.5;
      if (bx + bw > W - 196) {
        if (W >= bw + 210) {
          bx = W - 196 - bw;
        } else {
          bw = Math.max(250, W - 208);
          bx = 10;
        }
      }
      const bh = 54;
      const by = 8;
      const midX = bx + bw * 0.5;

      c.save();
      c.shadowColor = 'rgba(3, 48, 35, 0.22)';
      c.shadowBlur = 12;
      roundRect(bx, by, bw, bh, 11);
      c.fillStyle = 'rgba(240, 248, 244, 0.92)';
      c.fill();
      c.shadowColor = 'transparent';
      c.strokeStyle = PAL.jade;
      c.lineWidth = 2;
      c.stroke();

      roundRect(bx + 3, by + 3, bw - 6, bh - 6, 8);
      c.strokeStyle = 'rgba(6, 95, 70, 0.22)';
      c.lineWidth = 1;
      c.stroke();

      // Center round badge
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = PAL.jadeDark;
      c.font = '800 10px "PingFang SC", system-ui, sans-serif';
      c.fillText(`先得${target}分`, midX, by + 18);
      c.fillStyle = PAL.jade;
      c.font = '900 14px "PingFang SC", serif';
      c.fillText(`第${state.round}局`, midX, by + 36);

      const drawSide = (isLeft, f) => {
        const edgeX = isLeft ? bx + 14 : bx + bw - 14;
        const sign = isLeft ? 1 : -1;
        c.textAlign = isLeft ? 'left' : 'right';
        c.fillStyle = f.textColor;
        c.font = '900 13px "PingFang SC", system-ui, sans-serif';
        const scoreStr = target > 10 ? `${f.score}/${target}` : `${f.score}`;
        c.fillText(isLeft ? `${f.name}  ${scoreStr}` : `${scoreStr}  ${f.name}`, edgeX, by + 19);

        // Score pips (clamped to <= 10; numeric-only when larger)
        if (target <= 10) {
          const pips = Math.min(10, target);
          const maxSpan = Math.max(40, bw * 0.5 - 76);
          const step = Math.min(17, maxSpan / Math.max(1, pips));
          for (let i = 0; i < pips; i++) {
            const px = edgeX + sign * (5 + i * step);
            const py = by + 38;
            const filled = i < f.score;
            c.beginPath();
            c.arc(px, py, Math.min(5, step * 0.34), 0, Math.PI * 2);
            c.fillStyle = filled ? f.color : 'rgba(6, 95, 70, 0.14)';
            c.fill();
            c.strokeStyle = filled ? f.bright : 'rgba(6, 95, 70, 0.38)';
            c.lineWidth = 1.2;
            c.stroke();
          }
        } else {
          c.fillStyle = PAL.inkMid;
          c.font = '700 11px "PingFang SC", system-ui, sans-serif';
          c.fillText(`距夺冠差 ${Math.max(0, target - f.score)} 分`, edgeX, by + 38);
        }

        // Small kunai ready indicator dot near center
        const kx = midX - sign * 44;
        const ky = by + 27;
        c.save();
        c.globalAlpha = f.hasKunai ? 1 : 0.22;
        drawKunaiShape(kx, ky, isLeft ? -0.35 : Math.PI + 0.35, 0.72, f.hasKunai ? f.bright : PAL.inkMid, false);
        c.restore();
      };

      drawSide(true, state.p1);
      drawSide(false, state.p2);
      c.restore();

      // Live kunai volley counter pill
      let activeRally = null;
      for (const k of kunais) {
        if (k.state === 'flying' && k.rally >= 1 && (!activeRally || k.rally > activeRally.rally)) {
          activeRally = k;
        }
      }
      if (activeRally) {
        const hot = activeRally.rally >= 2;
        const py = by + bh + 18;
        c.save();
        roundRect(midX - 88, py - 13, 176, 26, 13);
        c.fillStyle = hot ? 'rgba(220, 38, 38, 0.92)' : 'rgba(12, 25, 21, 0.86)';
        c.fill();
        c.strokeStyle = PAL.goldBright;
        c.lineWidth = 1.5;
        c.stroke();
        c.fillStyle = PAL.white;
        c.font = '900 12px "PingFang SC", system-ui, sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(`⚡ 苦无连弹 ×${activeRally.rally} · ${activeRally.speedMult.toFixed(1)}×`, midX, py);
        c.restore();
      }
    }

    function drawBannersAndFooter() {
      const fy = viewMap.floorY;

      // Instant intro banner
      if (state.phase === 'intro') {
        const text = state.introTimer > 0.42
          ? (state.round === 1 ? '竹林忍战 · 静候' : `第${state.round}局 · 备战`)
          : '拔刀 · 蓄势...';
        c.save();
        roundRect(W * 0.5 - 146, fy * 0.44 - 24, 292, 48, 10);
        c.fillStyle = 'rgba(12, 25, 21, 0.88)';
        c.fill();
        c.strokeStyle = PAL.jadeRim;
        c.lineWidth = 2;
        c.stroke();
        c.fillStyle = PAL.mistLight;
        c.font = '900 21px "PingFang SC", serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(text, W * 0.5, fy * 0.44);
        c.restore();
      }

      // Kill banner
      if (state.phase === 'kill') {
        const col = state.roundWinner === 1 ? PAL.crimson : PAL.gold;
        c.save();
        roundRect(W * 0.5 - 168, fy * 0.36 - 34, 336, 70, 12);
        c.fillStyle = 'rgba(12, 25, 21, 0.92)';
        c.fill();
        c.strokeStyle = col;
        c.lineWidth = 2.8;
        c.stroke();
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillStyle = state.roundWinner === 1 ? PAL.crimsonSoft : PAL.goldSoft;
        c.font = '900 26px "PingFang SC", serif';
        c.fillText(state.killLabel, W * 0.5, fy * 0.36 - 7);
        c.fillStyle = PAL.mist;
        c.font = '700 13px "PingFang SC", system-ui, sans-serif';
        c.fillText(state.killSub, W * 0.5, fy * 0.36 + 19);
        c.restore();
      }

      // Bottom controls bar (shows J/L/I/K/O for P2)
      c.save();
      c.fillStyle = 'rgba(3, 28, 20, 0.82)';
      c.fillRect(0, H - 38, W, 38);
      c.strokeStyle = 'rgba(110, 231, 183, 0.28)';
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(0, H - 38);
      c.lineTo(W, H - 38);
      c.stroke();
      c.textBaseline = 'middle';
      c.font = `700 ${W < 620 ? 10.5 : 12}px "PingFang SC", system-ui, sans-serif`;
      if (W >= 700) {
        c.textAlign = 'left';
        c.fillStyle = PAL.crimsonSoft;
        c.fillText('P1: A/D潜行 · W跳 · S斩击/弹反 · F掷苦无', 18, H - 19);
        c.textAlign = 'right';
        c.fillStyle = PAL.goldSoft;
        c.fillText('P2: J/L · I · K · O', W - 18, H - 19);
      } else {
        c.textAlign = 'center';
        c.fillStyle = PAL.mist;
        c.fillText('P1: A/D潜行 · W跳 · S斩击/弹反 · F掷苦无 ｜ P2: J/L · I · K · O', W * 0.5, H - 19);
      }
      c.restore();
    }

    function drawMatchOver() {
      if (state.phase !== 'matchover') return;
      c.save();
      c.fillStyle = 'rgba(3, 24, 18, 0.62)';
      c.fillRect(0, 0, W, H);

      const cw = Math.min(436, W - 32);
      const ch = 316;
      const cx = (W - cw) * 0.5;
      const cy = (H - ch) * 0.5;
      const isP1 = state.winner === 1;
      const winCol = isP1 ? PAL.crimson : PAL.gold;

      c.shadowColor = 'rgba(0, 0, 0, 0.42)';
      c.shadowBlur = 28;
      roundRect(cx, cy, cw, ch, 16);
      c.fillStyle = PAL.mistLight;
      c.fill();
      c.shadowColor = 'transparent';
      c.strokeStyle = PAL.jade;
      c.lineWidth = 3;
      c.stroke();

      roundRect(cx + 8, cy + 8, cw - 16, ch - 16, 11);
      c.strokeStyle = 'rgba(6, 95, 70, 0.3)';
      c.lineWidth = 1.2;
      c.stroke();

      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = PAL.jade;
      c.font = '800 12px "PingFang SC", serif';
      c.fillText('竹林忍战 · 影之苦无 · 胜负已分', W * 0.5, cy + 34);

      c.fillStyle = isP1 ? PAL.crimson : '#b45309';
      c.font = '900 25px "PingFang SC", serif';
      c.fillText(isP1 ? 'P1 绯影 独步竹林!' : 'P2 金影 独步竹林!', W * 0.5, cy + 72);

      c.fillStyle = PAL.ink;
      c.font = '900 38px Georgia, serif';
      c.fillText(`${state.p1.score}  :  ${state.p2.score}`, W * 0.5, cy + 120);

      // Rich match stats card
      roundRect(cx + 22, cy + 150, cw - 44, 82, 10);
      c.fillStyle = PAL.mist;
      c.fill();
      c.strokeStyle = 'rgba(6, 95, 70, 0.25)';
      c.lineWidth = 1;
      c.stroke();

      c.fillStyle = PAL.inkSoft;
      c.font = '700 12px "PingFang SC", system-ui, sans-serif';
      c.fillText(`苦无弹反: P1 ${state.p1.deflects} 次  |  P2 ${state.p2.deflects} 次`, W * 0.5, cy + 170);
      c.fillText(`弹反绝杀: P1 ${state.p1.deflectKills} 次  |  P2 ${state.p2.deflectKills} 次`, W * 0.5, cy + 192);
      c.fillText(`最高连弹 ${state.maxRally} 回  ·  刃交 ${state.clashes} 次  ·  斩竹 ${state.bambooSliced} 根`, W * 0.5, cy + 214);

      // Clickable 再来一局 button
      const bw = 208;
      const bh = 44;
      const bx = W * 0.5 - bw * 0.5;
      const by = cy + ch - 62;
      rematchRect = { x: bx, y: by, w: bw, h: bh };

      roundRect(bx, by, bw, bh, 10);
      c.fillStyle = hoverRematch ? (isP1 ? PAL.crimsonBright : PAL.goldBright) : winCol;
      c.fill();
      c.strokeStyle = PAL.ink;
      c.lineWidth = 1.6;
      c.stroke();
      c.fillStyle = PAL.white;
      c.font = '900 15px "PingFang SC", system-ui, sans-serif';
      c.fillText('再来一局 (空格 / 回车)', W * 0.5, by + bh * 0.5);
      c.restore();
    }

    function render() {
      if (ctx.isHeadlessFastForward?.()) return;
      c.save();
      if (state.shake > 0.1 || state.hitStop > 0) {
        const t = state.time || 0;
        const j = state.hitStop > 0 ? Math.max(state.shake, 4) : state.shake;
        c.translate(state.shakeX + Math.sin(t * 97.3) * 0.5 * j, state.shakeY + Math.cos(t * 113.7) * 0.5 * j);
      }

      drawSkyAndMoon();
      for (const b of bamboo) if (!b.fg) drawSingleBamboo(b);
      drawFallingBamboo();
      drawPlatformsAndStage();
      drawNinja(state.p1);
      drawNinja(state.p2);
      for (const b of bamboo) if (b.fg) drawSingleBamboo(b);
      drawKunaisAndEffects();
      drawAmbient();
      c.restore();

      if (state.flashAlpha > 0.01) {
        c.fillStyle = state.flashColor;
        c.globalAlpha = state.flashAlpha;
        c.fillRect(0, 0, W, H);
        c.globalAlpha = 1;
      }

      drawScoreboard();
      drawBannersAndFooter();
      drawMatchOver();
    }

    // ---- Input Handling (ctx.onKey transparently maps IJKL+O -> Arrows+Enter) ----
    const PREVENT = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

    ctx.onKey((e) => {
      if (PREVENT.has(e.code)) e.preventDefault();
      heldKeys.add(e.code);
      if (e.repeat) return;

      if (state.phase === 'matchover') {
        if (state.matchOverLock <= 0 && (e.code === 'Space' || e.code === 'Enter')) resetMatch();
        return;
      }
      if (state.phase !== 'fight') return;

      // P1: A/D run, W jump, S slash/deflect, F kunai
      if (e.code === 'KeyW') state.p1.jumpBuf = 0.095;
      else if (e.code === 'KeyS') state.p1.slashBuf = 0.075;
      else if (e.code === 'KeyF') state.p1.throwBuf = 0.075;

      // P2: ArrowLeft/Right (J/L), ArrowUp (I), ArrowDown (K), Enter (O)
      if (e.code === 'ArrowUp') state.p2.jumpBuf = 0.095;
      else if (e.code === 'ArrowDown') state.p2.slashBuf = 0.075;
      else if (e.code === 'Enter') state.p2.throwBuf = 0.075;
    }, 'keydown');

    ctx.onKey((e) => {
      heldKeys.delete(e.code);
      if (!state || state.phase !== 'fight') return;
      // Crisp variable jump height on early release
      if (e.code === 'KeyW' && state.p1.vy < -280) state.p1.vy *= 0.62;
      if (e.code === 'ArrowUp' && state.p2.vy < -280) state.p2.vy *= 0.62;
    }, 'keyup');

    function hitRematch(e) {
      const rect = view.canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      const r = rematchRect;
      return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
    }

    const onPointerDown = (e) => {
      if (state.phase === 'matchover' && hitRematch(e)) resetMatch();
    };
    const onPointerMove = (e) => {
      const over = state.phase === 'matchover' && hitRematch(e);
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

    initAmbient();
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
