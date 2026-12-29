// p089 - 抓钩攀登·剪断绳索 (Grapple Race: Cut the Rope)
// Visual Style: 热带雨林瀑布 (Tropical Rainforest Waterfall)
// Palette: ['#e7f5ec', '#15803d', '#f59e0b']

export default {
  id: 'p089',
  mount(container, ctx) {
    const { clamp, lerp, dist, createHiDPICanvas, createSeededRng } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;

    const PAL = {
      mistLight: '#e7f5ec',
      mistPure: '#f4fbf7',
      mistSoft: '#c9e8d5',
      jungleCore: '#15803d',
      jungleBright: '#22c55e',
      jungleLime: '#86efac',
      jungleDeep: '#14532d',
      jungleAbyss: '#072414',
      jungleCanopy: '#0f3d22',
      amber: '#f59e0b',
      amberBright: '#fbbf24',
      amberGlow: '#fef3c7',
      amberDeep: '#b45309',
      rockDark: '#1b2921',
      rockMid: '#2a3d32',
      rockLight: '#3f5749',
      rockEdge: '#557060',
      waterTeal: '#0d9488',
      waterJade: '#2dd4bf',
      waterFoam: '#e6fcf5',
      woodDark: '#4a321f',
      woodMid: '#785032',
      woodLight: '#a3704c',
      p1Main: '#dc2626',
      p1Bright: '#ef4444',
      p1Light: '#fca5a5',
      p1Dark: '#7f1d1d',
      p2Main: '#2563eb',
      p2Bright: '#38bdf8',
      p2Light: '#bae6fd',
      p2Dark: '#1e3a8a',
      ink: '#0c1f14',
      white: '#ffffff',
    };

    const DEFAULT_TARGET = 3;
    function getTargetScore() {
      const cfg = ctx.getCustomScoreConfig?.();
      return cfg && cfg.targetScore > 0 ? cfg.targetScore : DEFAULT_TARGET;
    }

    // ---- World & Physics Constants ----
    const WORLD_W = 1000;
    const WALL_L = 96;
    const WALL_R = 904;
    const DOCK_L = 150;
    const DOCK_R = 850;
    const DOCK_Y = 52;
    const SUMMIT_Y = 4000;

    const FIXED_DT = 1 / 120;
    const GRAVITY = 960;
    const AIR_ACCEL = 520;
    const WALK_SPEED = 270;
    const PUMP_ACCEL = 1160;
    const REEL_SPEED = 148;
    const MIN_ROPE_LEN = 56;
    const GRAPPLE_RANGE = 355;
    const MIN_GRAPPLE_DIST = 44;
    const MOSS_BREAK_TIME = 1.5;
    const MOSS_REGROW_TIME = 4.2;
    const KNIFE_CD = 2.5;
    const KNIFE_SPEED = 950;
    const KNIFE_GRAVITY = 150;
    const RESPAWN_PENALTY = 1.15;

    const heldKeys = new Set();
    let rematchRect = { x: 0, y: 0, w: 0, h: 0 };
    let hasShownTutorial = false;

    // Logical projection: centered 1000-unit gorge, always >= 780 units visible height
    const viewMap = { ox: 0, scale: 1, visH: 780 };
    function computeViewMap() {
      viewMap.scale = Math.min(W / WORLD_W, H / 780);
      viewMap.ox = (W - WORLD_W * viewMap.scale) * 0.5;
      viewMap.visH = H / Math.max(0.1, viewMap.scale);
    }

    function toX(wx) {
      return viewMap.ox + wx * viewMap.scale;
    }

    function toY(wy, camY) {
      return H * 0.5 + (camY - wy) * viewMap.scale;
    }

    function makeRng(seed) {
      if (typeof createSeededRng === 'function') {
        return createSeededRng(seed);
      }
      let s = seed >>> 0;
      return () => {
        s = (s + 0x6d2b79f5) | 0;
        let t = Math.imul(s ^ (s >>> 15), 1 | s);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    }

    // ---- Bespoke Tropical & Physics Web Audio Synthesis ----
    function playHookLatch(type) {
      ctx.audio.playNoise(0.045, 0.13, 2100, 6400);
      if (type === 'gold') {
        ctx.audio.playTone(988, 0.08, 'triangle', 0.19, 1480);
        ctx.audio.playTone(1480, 0.14, 'sine', 0.14, 1976);
      } else if (type === 'moss') {
        ctx.audio.playTone(420, 0.075, 'triangle', 0.16, 290);
        ctx.audio.playTone(760, 0.05, 'sine', 0.1, 640);
      } else {
        ctx.audio.playTone(860, 0.07, 'triangle', 0.18, 1290);
      }
    }

    function playHookWhiff() {
      ctx.audio.playNoise(0.04, 0.08, 1800, 4800);
      ctx.audio.playTone(410, 0.05, 'sine', 0.07, 250);
    }

    function playRopeTwang(intensity) {
      const f = 175 + clamp(intensity, 0, 1) * 145;
      ctx.audio.playTone(f, 0.09, 'triangle', 0.11, f * 1.32);
    }

    function playReleaseFling(isGold, fast) {
      ctx.audio.playNoise(isGold ? 0.17 : 0.09, isGold ? 0.22 : 0.13, 950, 4400);
      ctx.audio.playTone(340, 0.11, 'sine', 0.14, fast ? 740 : 520);
      if (isGold) {
        ctx.audio.playTone(587.33, 0.11, 'triangle', 0.2, 660);
        ctx.setTimeout(() => ctx.audio.playTone(880, 0.12, 'triangle', 0.18, 988), 55);
        ctx.setTimeout(() => ctx.audio.playTone(1174.66, 0.18, 'sine', 0.17, 1318), 110);
      }
    }

    function playMossTick() {
      ctx.audio.playNoise(0.022, 0.09, 1500, 4600);
      ctx.audio.playTone(620, 0.028, 'square', 0.05, 440);
    }

    function playMossBreak() {
      ctx.audio.playNoise(0.16, 0.24, 380, 2600);
      ctx.audio.playTone(250, 0.15, 'sawtooth', 0.16, 92);
    }

    function playKnifeWhoosh() {
      ctx.audio.playNoise(0.075, 0.2, 2500, 7600);
      ctx.audio.playTone(1320, 0.065, 'triangle', 0.14, 620);
    }

    function playRopeSnap() {
      ctx.audio.playTone(2240, 0.075, 'triangle', 0.25, 3200);
      ctx.audio.playTone(540, 0.19, 'sawtooth', 0.27, 125);
      ctx.audio.playNoise(0.095, 0.28, 1400, 6200);
    }

    function playStunHit() {
      ctx.audio.playTone(240, 0.12, 'triangle', 0.24, 135);
      ctx.audio.playTone(960, 0.15, 'sine', 0.16, 720);
      ctx.audio.playNoise(0.06, 0.2, 900, 3800);
    }

    function playKnifeClash() {
      ctx.audio.playTone(1920, 0.14, 'triangle', 0.25, 1620);
      ctx.audio.playTone(2860, 0.12, 'sine', 0.18, 2480);
      ctx.audio.playNoise(0.05, 0.22, 2400, 7500);
    }

    function playWaterSplash() {
      ctx.audio.playNoise(0.24, 0.22, 320, 2300);
      ctx.audio.playTone(190, 0.14, 'sine', 0.14, 88);
    }

    function playSummitFanfare() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, idx) => {
        ctx.setTimeout(() => {
          ctx.audio.playTone(freq, idx === 3 ? 0.34 : 0.15, 'triangle', 0.24, freq * 1.01);
          ctx.audio.playTone(freq * 0.5, idx === 3 ? 0.32 : 0.13, 'sine', 0.14);
        }, idx * 85);
      });
      // Tropical macaw call flourish
      ctx.setTimeout(() => {
        ctx.audio.playTone(1380, 0.11, 'triangle', 0.11, 2080);
      }, 220);
    }

    // ---- Procedural Cliff & Anchor Generation ----
    function generateCliffWorld(seed) {
      const rng = makeRng(seed);
      const anchors = [];
      let nextId = 1;

      // Guaranteed welcoming starter anchors above dock
      const starterCoords = [
        { x: 265, y: 215, type: 'normal' },
        { x: 500, y: 235, type: 'normal' },
        { x: 735, y: 215, type: 'normal' },
      ];
      for (const st of starterCoords) {
        anchors.push({
          id: nextId++,
          x: st.x,
          y: st.y,
          type: st.type,
          mossTimer: MOSS_BREAK_TIME,
          brokenTimer: 0,
          tickStage: 0,
          pulse: rng() * Math.PI * 2,
          rockSeed: rng(),
        });
      }

      // Climb tiers from y = 370 up to y = 3860 (spacing ~148 units -> always reachable within 355 range)
      let y = 372;
      let rowIdx = 0;
      while (y < SUMMIT_Y - 135) {
        const isThree = rowIdx % 2 === 1;
        const xs = isThree
          ? [
              clamp(205 + (rng() - 0.5) * 76, 155, 295),
              clamp(500 + (rng() - 0.5) * 96, 420, 580),
              clamp(795 + (rng() - 0.5) * 76, 705, 845),
            ]
          : [
              clamp(335 + (rng() - 0.5) * 95, 235, 415),
              clamp(665 + (rng() - 0.5) * 95, 585, 765),
            ];

        // Choose anchor types while guaranteeing >= 1 sturdy (non-moss) anchor per row
        const types = xs.map(() => {
          if (y < 460 || y > SUMMIT_Y - 290) {
            return rng() < 0.25 ? 'gold' : 'normal';
          }
          const r = rng();
          if (r < 0.17) return 'gold';
          if (r < 0.41) return 'moss';
          return 'normal';
        });
        if (types.every((t) => t === 'moss')) {
          types[Math.floor(rng() * types.length)] = rng() < 0.35 ? 'gold' : 'normal';
        }

        for (let i = 0; i < xs.length; i++) {
          const ay = clamp(y + (rng() - 0.5) * 34, 340, SUMMIT_Y - 115);
          anchors.push({
            id: nextId++,
            x: xs[i],
            y: ay,
            type: types[i],
            mossTimer: MOSS_BREAK_TIME,
            brokenTimer: 0,
            tickStage: 0,
            pulse: rng() * Math.PI * 2,
            rockSeed: rng(),
          });
        }

        y += 146 + rng() * 18;
        rowIdx += 1;
      }

      // Final summit approach rings at y ~ 3885 so the final fling onto the summit feels heroic
      const finalRow = [
        { x: 260, y: 3875, type: 'normal' },
        { x: 500, y: 3890, type: 'gold' },
        { x: 740, y: 3875, type: 'normal' },
      ];
      for (const fa of finalRow) {
        anchors.push({
          id: nextId++,
          x: fa.x,
          y: fa.y,
          type: fa.type,
          mossTimer: MOSS_BREAK_TIME,
          brokenTimer: 0,
          tickStage: 0,
          pulse: rng() * Math.PI * 2,
          rockSeed: rng(),
        });
      }

      // Decorative waterfall cascade ledges
      const waterfallSteps = [];
      for (let wy = 480; wy < SUMMIT_Y - 220; wy += 560 + rng() * 140) {
        waterfallSteps.push({
          x: 500 + (rng() - 0.5) * 70,
          y: wy,
          w: 220 + rng() * 90,
          seed: rng(),
        });
      }

      // Hanging jungle vines along both cliff walls & rock shelves
      const vines = [];
      for (let vy = 180; vy < SUMMIT_Y; vy += 135 + rng() * 90) {
        const side = rng() < 0.5 ? -1 : 1;
        const baseX = side < 0 ? 70 + rng() * 75 : 855 + rng() * 75;
        vines.push({
          x: baseX,
          y: vy,
          len: 95 + rng() * 130,
          phase: rng() * Math.PI * 2,
          sway: 0,
          leaves: 4 + Math.floor(rng() * 4),
        });
      }

      // Cliff rock ledges/strata patches for visual depth
      const rockPatches = [];
      for (let ry = 140; ry < SUMMIT_Y; ry += 110 + rng() * 75) {
        const onWaterfall = rng() < 0.25;
        const rx = onWaterfall
          ? 360 + rng() * 280
          : rng() < 0.5
            ? 135 + rng() * 210
            : 655 + rng() * 210;
        rockPatches.push({
          x: rx,
          y: ry,
          rx: 38 + rng() * 46,
          ry: 16 + rng() * 20,
          moss: rng() > 0.25,
        });
      }

      // Perched curious toucans along cliff branches
      const toucans = [];
      for (let ty = 560; ty < SUMMIT_Y - 300; ty += 760 + rng() * 180) {
        const leftSide = toucans.length % 2 === 0;
        toucans.push({
          x: leftSide ? WALL_L + 22 : WALL_R - 22,
          y: ty,
          dir: leftSide ? 1 : -1,
          hop: 0,
          blink: rng() * 4,
        });
      }

      // Animated waterfall streak lanes
      const streaks = [];
      for (let i = 0; i < 42; i++) {
        streaks.push({
          xOff: (rng() - 0.5) * 250,
          ySeed: rng() * 4200,
          len: 55 + rng() * 115,
          speed: 380 + rng() * 340,
          width: 1.5 + rng() * 3.4,
          alpha: 0.13 + rng() * 0.24,
        });
      }

      // Ambient sunlit pollen / waterfall mist motes
      const motes = [];
      for (let i = 0; i < 38; i++) {
        motes.push({
          x: rng() * WORLD_W,
          y: rng() * (SUMMIT_Y + 200),
          r: 1.5 + rng() * 2.8,
          vx: (rng() - 0.5) * 18,
          vy: 14 + rng() * 26,
          alpha: 0.15 + rng() * 0.28,
          phase: rng() * Math.PI * 2,
        });
      }

      return { anchors, waterfallSteps, vines, rockPatches, toucans, streaks, motes };
    }

    // ---- Player & Entity Factories ----
    function makeClimber(id, startX, facing, name, mainColor, brightColor, lightColor, darkColor, keys) {
      const scarf = [];
      for (let i = 0; i < 5; i++) {
        scarf.push({ x: startX - facing * i * 6, y: DOCK_Y + 18 });
      }
      return {
        id,
        name,
        mainColor,
        brightColor,
        lightColor,
        darkColor,
        keys,
        score: 0,
        cuts: 0,
        hits: 0,
        goldBoosts: 0,
        x: startX,
        y: DOCK_Y,
        vx: 0,
        vy: 0,
        facing,
        grounded: true,
        attached: false,
        anchor: null,
        ropeLen: 0,
        ropeTension: 0,
        ropeTwang: 0,
        lastReleasedId: 0,
        lastReleaseAge: 99,
        grappleBuffer: 0,
        rehookLock: 0,
        whiffTimer: 0,
        whiffX: 0,
        whiffY: 0,
        knifeCd: 0,
        knifeReadyFlash: 0,
        stunTimer: 0,
        invulnTimer: 0,
        goldTrailTimer: 0,
        respawnTimer: 0,
        respawnFromX: startX,
        respawnFromY: DOCK_Y,
        respawnToX: startX,
        respawnToY: DOCK_Y,
        aimTarget: null,
        aimDirX: facing * 0.2,
        aimDirY: 0.98,
        walkCycle: 0,
        scarf,
      };
    }

    let state = null;

    function resetClimberForRound(p, startX, facing) {
      p.x = startX;
      p.y = DOCK_Y;
      p.vx = 0;
      p.vy = 0;
      p.facing = facing;
      p.grounded = true;
      p.attached = false;
      p.anchor = null;
      p.ropeLen = 0;
      p.ropeTension = 0;
      p.ropeTwang = 0;
      p.lastReleasedId = 0;
      p.lastReleaseAge = 99;
      p.grappleBuffer = 0;
      p.rehookLock = 0;
      p.whiffTimer = 0;
      p.knifeCd = 0;
      p.knifeReadyFlash = 0;
      p.stunTimer = 0;
      p.invulnTimer = 0;
      p.goldTrailTimer = 0;
      p.respawnTimer = 0;
      p.aimTarget = null;
      p.walkCycle = 0;
      for (let i = 0; i < p.scarf.length; i++) {
        p.scarf[i].x = startX - facing * i * 6;
        p.scarf[i].y = DOCK_Y + 18;
      }
    }

    function resetMatch() {
      heldKeys.clear();
      const seed = ((Math.floor(Math.random() * 0x7fffffff) & 0x7fffffff) ^ 0x5f3759df) >>> 0;
      const p1 = makeClimber(
        1,
        370,
        1,
        'P1 绯红探险家',
        PAL.p1Main,
        PAL.p1Bright,
        PAL.p1Light,
        PAL.p1Dark,
        { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', knife: 'KeyF' }
      );
      const p2 = makeClimber(
        2,
        630,
        -1,
        'P2 蔚蓝探险家',
        PAL.p2Main,
        PAL.p2Bright,
        PAL.p2Light,
        PAL.p2Dark,
        { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', knife: 'Enter' }
      );

      state = {
        phase: 'playing', // 'playing' | 'roundIntro' | 'roundOver' | 'matchover'
        round: 1,
        seed,
        world: generateCliffWorld(seed),
        camY: 310,
        time: 0,
        roundTime: 0,
        bestClimbTime: null,
        physAcc: 0,
        introTimer: 0,
        roundOverTimer: 0,
        matchOverLock: 0,
        tutorialTimer: hasShownTutorial ? 0 : 3.6,
        hitStop: 0,
        shake: 0,
        roundWinner: 0,
        matchWinner: 0,
        bannerTitle: '',
        bannerSub: '',
        p1,
        p2,
        knives: [],
        severedRopes: [],
        particles: [],
        splashes: [],
        callouts: [],
        parrots: [],
      };
      hasShownTutorial = true;
      computeViewMap();
      state.camY = Math.max(viewMap.visH * 0.43, 300);
      updateAimTargets();
      addCallout('冲向峰顶!', 500, 175, PAL.amberBright, 1.05);
      ctx.reportState('playing');
      ctx.reportScore(0);
      updateHud();
      ctx.audio.sfx('bell', 'default');
    }

    function startNextRound() {
      heldKeys.clear();
      state.round += 1;
      state.seed = (state.seed + 0x9e3779b9) >>> 0;
      state.world = generateCliffWorld(state.seed);
      resetClimberForRound(state.p1, 370, 1);
      resetClimberForRound(state.p2, 630, -1);
      state.knives = [];
      state.severedRopes = [];
      state.particles = [];
      state.splashes = [];
      state.callouts = [];
      state.parrots = [];
      state.roundTime = 0;
      state.roundWinner = 0;
      state.phase = 'roundIntro';
      state.introTimer = 0.68;
      state.camY = Math.max(viewMap.visH * 0.43, 300);
      updateAimTargets();
      updateHud();
      ctx.audio.sfx('click', 'wood');
    }

    function updateHud() {
      if (!state) return;
      ctx.setHudInfo(
        `P1 ${state.p1.score} : ${state.p2.score} P2 · 第${state.round}局 攀峰竞速 (先得${getTargetScore()}分)`
      );
    }

    // ---- Visual Effects Spawners ----
    function addCallout(text, wx, wy, color = PAL.amberBright, dur = 1.05) {
      state.callouts.push({ text, wx, wy, color, life: dur, maxLife: dur });
    }

    function spawnParticles(wx, wy, count, color, speed = 220, upBias = 70, size = 4, grav = 420) {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = speed * (0.3 + Math.random() * 0.9);
        const life = 0.24 + Math.random() * 0.34;
        state.particles.push({
          wx,
          wy,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd + upBias,
          r: size * (0.6 + Math.random() * 0.7),
          color,
          grav,
          life,
          maxLife: life,
        });
      }
    }

    function spawnSplash(wx, wy, power = 1) {
      playWaterSplash();
      for (let i = 0; i < Math.round(16 * power); i++) {
        const ang = Math.PI * (0.15 + Math.random() * 0.7);
        const spd = (140 + Math.random() * 240) * power;
        const life = 0.35 + Math.random() * 0.35;
        state.splashes.push({
          wx: wx + (Math.random() - 0.5) * 26,
          wy,
          vx: Math.cos(ang) * spd * (Math.random() < 0.5 ? -1 : 1) * 0.65,
          vy: Math.sin(ang) * spd,
          r: 2.5 + Math.random() * 4.5,
          life,
          maxLife: life,
        });
      }
    }

    function spawnSummitParrots() {
      const birdPalette = [
        { body: '#ef4444', wing: '#f59e0b' },
        { body: '#22c55e', wing: '#fbbf24' },
        { body: '#0284c7', wing: '#facc15' },
      ];
      for (let i = 0; i < 11; i++) {
        const fromLeft = i % 2 === 0;
        const col = birdPalette[i % birdPalette.length];
        state.parrots.push({
          wx: fromLeft ? 130 - i * 18 : 870 + i * 18,
          wy: SUMMIT_Y + 30 + (i % 4) * 38,
          vx: (fromLeft ? 1 : -1) * (220 + Math.random() * 140),
          vy: 45 + Math.random() * 75,
          flapPhase: Math.random() * Math.PI * 2,
          bodyColor: col.body,
          wingColor: col.wing,
        });
      }
    }

    // ---- Input Helpers & Aiming ----
    function getHorizInput(p) {
      const l = heldKeys.has(p.keys.left) ? 1 : 0;
      const r = heldKeys.has(p.keys.right) ? 1 : 0;
      return r - l;
    }

    function computeAimDir(p) {
      const h = getHorizInput(p);
      let tiltRad = 0;
      if (h !== 0) {
        tiltRad = h * 0.58; // ~33 deg left/right tilt when steering A/D or J/L
      } else {
        tiltRad = p.facing * 0.14; // slight forward bias when neutral
      }
      p.aimDirX = Math.sin(tiltRad);
      p.aimDirY = Math.cos(tiltRad);
    }

    function findBestAnchor(p) {
      if (!state || p.respawnTimer > 0) return null;
      computeAimDir(p);
      let best = null;
      let bestScore = Infinity;

      for (const a of state.world.anchors) {
        if (a.brokenTimer > 0) continue;
        if (p.attached && p.anchor === a) continue;
        const dx = a.x - p.x;
        const dy = a.y - (p.y + 14);
        if (dy < -32) continue; // Only target anchors generally above/beside climber
        const d = Math.hypot(dx, dy);
        if (d > GRAPPLE_RANGE || d < MIN_GRAPPLE_DIST) continue;

        const nx = dx / d;
        const ny = dy / d;
        const dot = nx * p.aimDirX + ny * p.aimDirY;
        if (dot < 0.42) continue; // ~65 deg half-cone

        const anglePenalty = (1 - dot) * 260;
        const recentPenalty = a.id === p.lastReleasedId && p.lastReleaseAge < 0.36 ? 210 : 0;
        const score = d * 0.88 + anglePenalty - dy * 0.16 + recentPenalty;
        if (score < bestScore) {
          bestScore = score;
          best = a;
        }
      }
      return best;
    }

    function updateAimTargets() {
      if (!state) return;
      state.p1.aimTarget = state.p1.attached ? null : findBestAnchor(state.p1);
      state.p2.aimTarget = state.p2.attached ? null : findBestAnchor(state.p2);
    }

    // ---- Grapple & Knife Actions ----
    function queueGrapple(p) {
      if (state.phase !== 'playing') return;
      if (p.respawnTimer > 0 || p.stunTimer > 0 || p.attached) return;
      p.grappleBuffer = 0.16;
      tryConsumeGrappleBuffer(p, true);
    }

    function tryConsumeGrappleBuffer(p, allowWhiff) {
      if (p.grappleBuffer <= 0 || p.attached || p.rehookLock > 0 || p.stunTimer > 0 || p.respawnTimer > 0) {
        return false;
      }
      const target = findBestAnchor(p);
      if (!target) {
        if (allowWhiff) {
          p.whiffTimer = 0.14;
          p.whiffX = p.x + p.aimDirX * 185;
          p.whiffY = p.y + 16 + p.aimDirY * 185;
          playHookWhiff();
        }
        return false;
      }

      p.grappleBuffer = 0;
      p.attached = true;
      p.anchor = target;
      p.whiffTimer = 0;
      if (p.grounded) {
        p.grounded = false;
        p.vy = Math.max(p.vy, 195);
      }
      const d = Math.hypot(p.x - target.x, p.y - target.y);
      p.ropeLen = clamp(d, MIN_ROPE_LEN, GRAPPLE_RANGE);
      p.ropeTwang = 1;
      playHookLatch(target.type);
      const sparkColor =
        target.type === 'gold' ? PAL.amberBright : target.type === 'moss' ? PAL.jungleLime : PAL.amber;
      spawnParticles(target.x, target.y, 10, sparkColor, 170, 40, 3.4, 340);
      return true;
    }

    function detachRaw(p) {
      if (!p.attached) return;
      if (p.anchor) {
        p.lastReleasedId = p.anchor.id;
        p.lastReleaseAge = 0;
      }
      p.attached = false;
      p.anchor = null;
      p.ropeTension = 0;
    }

    function releaseGrapple(p) {
      if (state.phase !== 'playing') return;
      if (!p.attached || !p.anchor) return;
      const anchor = p.anchor;
      const isGold = anchor.type === 'gold';
      detachRaw(p);

      const speed = Math.hypot(p.vx, p.vy);
      if (isGold) {
        p.goldBoosts += 1;
        p.goldTrailTimer = 0.65;
        p.vx = clamp(p.vx * 1.18, -760, 760);
        p.vy = clamp(Math.max(p.vy * 1.2 + 310, 770), 420, 960);
        state.shake = Math.max(state.shake, 5.5);
        playReleaseFling(true, true);
        spawnParticles(anchor.x, anchor.y, 18, PAL.amberBright, 290, 95, 4.5, 360);
        spawnParticles(p.x, p.y + 14, 14, PAL.amberGlow, 240, 120, 4.0, 300);
        addCallout('金环冲天!', p.x, p.y + 56, PAL.amberBright, 0.95);
      } else {
        const strongUpSwing = speed > 330 && p.vy > 45;
        if (strongUpSwing) {
          p.vx = clamp(p.vx * 1.14, -740, 740);
          p.vy = clamp(p.vy * 1.16 + 150, 260, 860);
          playReleaseFling(false, speed > 520);
          spawnParticles(p.x, p.y + 10, 9, PAL.mistPure, 190, 80, 3.2, 260);
          if (speed > 550 && p.vy > 520) {
            addCallout('蓄力甩跃!', p.x, p.y + 52, p.lightColor, 0.8);
          }
        } else {
          // Gentle vault hop so beginners who reel up & tap S still gain clean height
          p.vy = Math.max(p.vy + 115, 310);
          playReleaseFling(false, false);
        }
      }
    }

    function throwKnife(attacker, opponent) {
      if (state.phase !== 'playing') return;
      if (attacker.respawnTimer > 0 || attacker.stunTimer > 0) return;
      if (attacker.knifeCd > 0) return;

      const h = getHorizInput(attacker);
      if (h !== 0) attacker.facing = h > 0 ? 1 : -1;
      const dirX = attacker.facing;

      // Smart pitch assist within facing hemisphere toward opponent's rope or body
      let pitchRad = 0.22; // default slight upward throw (+12.6 deg)
      if (heldKeys.has(attacker.keys.up) && !attacker.attached) pitchRad = 0.5;
      else if (heldKeys.has(attacker.keys.down)) pitchRad = -0.32;

      if (opponent.respawnTimer <= 0) {
        let tx = opponent.x;
        let ty = opponent.y + 14;
        if (opponent.attached && opponent.anchor) {
          // Bias toward the opponent's taut rope midpoint!
          tx = lerp(opponent.x, opponent.anchor.x, 0.46);
          ty = lerp(opponent.y + 14, opponent.anchor.y, 0.46);
        }
        const dx = (tx - attacker.x) * dirX;
        const dy = ty - (attacker.y + 16);
        if (dx > 20 && Math.hypot(dx, dy) < 760) {
          // Mild gravity compensation over flight time
          const tEst = dx / KNIFE_SPEED;
          const rawPitch = Math.atan2(dy + 0.5 * KNIFE_GRAVITY * tEst * tEst, dx);
          pitchRad = clamp(rawPitch, -0.5, 0.92); // [-28 deg, +53 deg] strictly in facing direction
        }
      }

      const vx = Math.cos(pitchRad) * KNIFE_SPEED * dirX;
      const vy = Math.sin(pitchRad) * KNIFE_SPEED;

      attacker.knifeCd = KNIFE_CD;
      state.knives.push({
        ownerId: attacker.id,
        color: attacker.brightColor,
        lightColor: attacker.lightColor,
        x: attacker.x + dirX * 18,
        y: attacker.y + 16,
        vx,
        vy,
        spin: 0,
        dir: dirX,
        life: 0.92,
        trail: [],
      });

      playKnifeWhoosh();
      spawnParticles(attacker.x + dirX * 20, attacker.y + 16, 6, attacker.lightColor, 150, 30, 2.6, 220);
    }

    // ---- Geometry Helper: Minimum Distance Between Two 2D Segments ----
    function distPointToSegSq(px, py, ax, ay, bx, by) {
      const abx = bx - ax;
      const aby = by - ay;
      const lenSq = abx * abx + aby * aby;
      if (lenSq < 1e-6) {
        const dx = px - ax;
        const dy = py - ay;
        return { dSq: dx * dx + dy * dy, t: 0, cx: ax, cy: ay };
      }
      const t = clamp(((px - ax) * abx + (py - ay) * aby) / lenSq, 0, 1);
      const cx = ax + abx * t;
      const cy = ay + aby * t;
      const dx = px - cx;
      const dy = py - cy;
      return { dSq: dx * dx + dy * dy, t, cx, cy };
    }

    function segmentsClosest(x1, y1, x2, y2, x3, y3, x4, y4) {
      // Exact check for proper intersection + endpoint-to-segment fallback
      const rX = x2 - x1;
      const rY = y2 - y1;
      const sX = x4 - x3;
      const sY = y4 - y3;
      const denom = rX * sY - rY * sX;
      if (Math.abs(denom) > 1e-6) {
        const qpX = x3 - x1;
        const qpY = y3 - y1;
        const t = (qpX * sY - qpY * sX) / denom;
        const u = (qpX * rY - qpY * rX) / denom;
        if (t >= 0 && t <= 1 && u >= 0 && u <= 1) {
          return { dist: 0, cx: x1 + t * rX, cy: y1 + t * rY, u };
        }
      }
      const c1 = distPointToSegSq(x1, y1, x3, y3, x4, y4);
      const c2 = distPointToSegSq(x2, y2, x3, y3, x4, y4);
      const c3 = distPointToSegSq(x3, y3, x1, y1, x2, y2);
      const c4 = distPointToSegSq(x4, y4, x1, y1, x2, y2);
      let best = { dSq: c1.dSq, cx: c1.cx, cy: c1.cy, u: c1.t };
      if (c2.dSq < best.dSq) best = { dSq: c2.dSq, cx: c2.cx, cy: c2.cy, u: c2.t };
      if (c3.dSq < best.dSq) best = { dSq: c3.dSq, cx: x3, cy: y3, u: 0 };
      if (c4.dSq < best.dSq) best = { dSq: c4.dSq, cx: x4, cy: y4, u: 1 };
      return { dist: Math.sqrt(best.dSq), cx: best.cx, cy: best.cy, u: best.u };
    }

    function severPlayerRope(attacker, victim, cutX, cutY) {
      if (!victim.attached || !victim.anchor) return;
      const ax = victim.anchor.x;
      const ay = victim.anchor.y;
      const px = victim.x;
      const py = victim.y + 16;

      // Spawn two recoiling severed rope halves + slash flash
      state.severedRopes.push({
        ax,
        ay,
        cx: cutX,
        cy: cutY,
        px,
        py,
        victimId: victim.id,
        color: PAL.amberBright,
        life: 0.62,
        maxLife: 0.62,
      });

      detachRaw(victim);
      victim.rehookLock = 0.44;
      if (victim.vy > 110) victim.vy *= 0.32;
      victim.vy -= 95;

      attacker.cuts += 1;
      state.hitStop = 0.085;
      state.shake = 11.5;

      playRopeSnap();
      spawnParticles(cutX, cutY, 20, PAL.amberBright, 310, 60, 4.2, 360);
      spawnParticles(cutX, cutY, 12, PAL.white, 240, 30, 3.2, 240);
      addCallout('飞刀断绳!', cutX, cutY + 26, attacker.lightColor, 1.25);
    }

    function stunPlayerWithKnife(attacker, victim, knifeDir) {
      if (victim.attached) {
        detachRaw(victim);
      }
      victim.stunTimer = 0.65;
      victim.invulnTimer = 1.05;
      victim.grappleBuffer = 0;
      victim.vx = clamp(victim.vx * 0.4 + knifeDir * 220, -540, 540);
      victim.vy = Math.min(victim.vy, 70) - 85;

      attacker.hits += 1;
      state.hitStop = 0.065;
      state.shake = Math.max(state.shake, 8.5);

      playStunHit();
      spawnParticles(victim.x, victim.y + 20, 16, PAL.amberBright, 250, 75, 4.0, 340);
      spawnParticles(victim.x, victim.y + 20, 10, attacker.brightColor, 200, 45, 3.4, 320);
      addCallout('眩晕!', victim.x, victim.y + 58, PAL.amberBright, 1.05);
    }

    // ---- Fixed-Timestep Physics Step (120 Hz) ----
    function stepClimber(p, dt) {
      p.lastReleaseAge += dt;
      if (p.grappleBuffer > 0) p.grappleBuffer = Math.max(0, p.grappleBuffer - dt);
      if (p.rehookLock > 0) p.rehookLock = Math.max(0, p.rehookLock - dt);
      if (p.whiffTimer > 0) p.whiffTimer = Math.max(0, p.whiffTimer - dt);
      if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
      if (p.goldTrailTimer > 0) p.goldTrailTimer = Math.max(0, p.goldTrailTimer - dt);
      if (p.ropeTwang > 0) p.ropeTwang = Math.max(0, p.ropeTwang - dt * 4.2);

      if (p.knifeCd > 0) {
        p.knifeCd = Math.max(0, p.knifeCd - dt);
        if (p.knifeCd === 0) p.knifeReadyFlash = 0.45;
      }
      if (p.knifeReadyFlash > 0) p.knifeReadyFlash = Math.max(0, p.knifeReadyFlash - dt);

      // Vine rescue respawn penalty hoist
      if (p.respawnTimer > 0) {
        p.respawnTimer = Math.max(0, p.respawnTimer - dt);
        const prog = 1 - p.respawnTimer / RESPAWN_PENALTY;
        const ease = 1 - Math.pow(1 - prog, 3);
        p.x = lerp(p.respawnFromX, p.respawnToX, ease);
        p.y = lerp(p.respawnFromY, p.respawnToY, ease);
        p.vx = 0;
        p.vy = 0;
        if (p.respawnTimer === 0) {
          p.vy = 185; // gentle float hang-time right beneath a reachable anchor
          p.invulnTimer = 0.75;
          spawnParticles(p.x, p.y + 14, 12, PAL.jungleLime, 180, 60, 3.6, 300);
        }
        updateScarf(p, dt);
        return;
      }

      if (p.stunTimer > 0) {
        p.stunTimer = Math.max(0, p.stunTimer - dt);
      }

      const h = getHorizInput(p);
      if (h !== 0 && p.stunTimer <= 0) {
        p.facing = h > 0 ? 1 : -1;
      }

      // Consume buffered grapple input as soon as an anchor enters range
      if (p.grappleBuffer > 0 && !p.attached && p.rehookLock <= 0 && p.stunTimer <= 0) {
        tryConsumeGrappleBuffer(p, false);
      }

      if (p.grounded && !p.attached) {
        const moveMul = p.stunTimer > 0 ? 0.2 : 1;
        p.vx = lerp(p.vx, h * WALK_SPEED * moveMul, 1 - Math.exp(-dt * 18));
        p.vy = 0;
        p.x += p.vx * dt;
        p.y = DOCK_Y;
        if (Math.abs(p.vx) > 20) p.walkCycle += dt * 11;
        if (p.x < DOCK_L || p.x > DOCK_R) {
          p.grounded = false;
        }
      } else if (p.attached && p.anchor) {
        const ax = p.anchor.x;
        const ay = p.anchor.y;

        // Reel in slowly while holding W / ArrowUp
        if (heldKeys.has(p.keys.up)) {
          p.ropeLen = Math.max(MIN_ROPE_LEN, p.ropeLen - REEL_SPEED * dt);
        }

        // Gravity
        p.vy -= GRAVITY * dt;

        // Smooth tangential pendulum swing pump from A/D (J/L)
        let dx = p.x - ax;
        let dy = p.y - ay;
        let d = Math.hypot(dx, dy);
        let rx = 0;
        let ry = -1;
        if (d > 1e-4) {
          rx = dx / d;
          ry = dy / d;
        }
        if (h !== 0) {
          const highBlend = clamp((ry + 0.05) / 0.35, 0, 1);
          const tx = lerp(-ry, 1, highBlend);
          const ty = lerp(rx, 0, highBlend);
          p.vx += tx * h * PUMP_ACCEL * dt;
          p.vy += ty * h * PUMP_ACCEL * dt;
        }

        // Light aerodynamic drag
        const drag = Math.pow(0.9965, dt * 120);
        p.vx *= drag;
        p.vy *= drag;

        // Advance position
        p.x += p.vx * dt;
        p.y += p.vy * dt;

        // Apply taut rope constraint & automatic slack take-up
        dx = p.x - ax;
        dy = p.y - ay;
        d = Math.hypot(dx, dy);
        if (d > 1e-4) {
          rx = dx / d;
          ry = dy / d;
          if (d < p.ropeLen) {
            // Take up slack smoothly when flying upward toward the anchor
            p.ropeLen = Math.max(MIN_ROPE_LEN, lerp(p.ropeLen, d, 0.24));
            p.ropeTension = lerp(p.ropeTension, 0.2, dt * 10);
          }
          if (d > p.ropeLen) {
            p.x = ax + rx * p.ropeLen;
            p.y = ay + ry * p.ropeLen;
            const vRad = p.vx * rx + p.vy * ry;
            if (vRad > 0) {
              if (vRad > 250 && p.ropeTwang < 0.2) {
                p.ropeTwang = clamp(vRad / 520, 0.35, 1);
                playRopeTwang(p.ropeTwang);
              }
              p.vx -= vRad * rx;
              p.vy -= vRad * ry;
            }
            const vTan = Math.hypot(p.vx, p.vy);
            const centripetal = (vTan * vTan) / Math.max(48, p.ropeLen);
            const targetTension = clamp((centripetal - GRAVITY * ry) / 2100, 0.15, 1);
            p.ropeTension = lerp(p.ropeTension, targetTension, dt * 14);
          }
        }
      } else {
        // Free-flight / falling physics
        const ctrl = p.stunTimer > 0 ? 0.28 : 1;
        p.vx += h * AIR_ACCEL * ctrl * dt;
        p.vx *= Math.pow(0.994, dt * 120);
        p.vy -= GRAVITY * dt;
        p.vy = Math.max(p.vy, -1080);

        const prevY = p.y;
        p.x += p.vx * dt;
        p.y += p.vy * dt;

        // Land back on starting wooden dock if near bottom
        if (prevY >= DOCK_Y - 6 && p.y <= DOCK_Y && p.vy <= 0 && p.x >= DOCK_L && p.x <= DOCK_R) {
          p.y = DOCK_Y;
          p.vy = 0;
          p.grounded = true;
        }
      }

      // Canyon cliff wall bounce
      if (p.x < WALL_L) {
        p.x = WALL_L;
        if (p.vx < 0) p.vx = -p.vx * 0.42;
      } else if (p.x > WALL_R) {
        p.x = WALL_R;
        if (p.vx > 0) p.vx = -p.vx * 0.42;
      }

      // Plunge pool splash bounce at y <= 22 outside dock
      if (p.y <= 22) {
        spawnSplash(p.x, 26, 1.1);
        addCallout('落水!', p.x, 78, PAL.waterJade, 0.85);
        p.y = DOCK_Y + 6;
        p.vy = 340;
        p.vx = clamp((500 - p.x) * 1.15, -280, 280);
        p.grounded = false;
        detachRaw(p);
      }

      // Golden boost particle trail
      if (p.goldTrailTimer > 0 && Math.random() < 0.45) {
        spawnParticles(p.x, p.y + 10, 1, PAL.amberBright, 60, 10, 3.0, 120);
      }

      // Rustle nearby vines & excite nearby toucans
      for (const v of state.world.vines) {
        if (Math.abs(p.x - v.x) < 42 && p.y < v.y && p.y > v.y - v.len) {
          v.sway = clamp(v.sway + p.vx * 0.0018, -0.55, 0.55);
        }
      }
      for (const tc of state.world.toucans) {
        if (dist(p.x, p.y, tc.x, tc.y) < 125 && tc.hop <= 0) {
          tc.hop = 1;
        }
      }

      updateScarf(p, dt);
    }

    function updateScarf(p, dt) {
      const headX = p.x - p.facing * 5;
      const headY = p.y + 22;
      p.scarf[0].x = headX;
      p.scarf[0].y = headY;
      for (let i = 1; i < p.scarf.length; i++) {
        const prev = p.scarf[i - 1];
        const cur = p.scarf[i];
        cur.x -= (p.vx * 0.09 + p.facing * 26) * dt;
        cur.y -= (p.vy * 0.06 + 18) * dt;
        const dx = cur.x - prev.x;
        const dy = cur.y - prev.y;
        const d = Math.hypot(dx, dy);
        const segLen = 6.5;
        if (d > 1e-4) {
          cur.x = prev.x + (dx / d) * segLen;
          cur.y = prev.y + (dy / d) * segLen;
        } else {
          cur.x = prev.x - p.facing * segLen;
          cur.y = prev.y;
        }
      }
    }

    function stepMossAnchors(dt) {
      for (const a of state.world.anchors) {
        a.pulse += dt * 3.2;
        if (a.type !== 'moss') continue;

        if (a.brokenTimer > 0) {
          a.brokenTimer = Math.max(0, a.brokenTimer - dt);
          if (a.brokenTimer === 0) {
            a.mossTimer = MOSS_BREAK_TIME;
            a.tickStage = 0;
            spawnParticles(a.x, a.y, 7, PAL.jungleLime, 110, 35, 3, 180);
          }
          continue;
        }

        const p1On = state.p1.attached && state.p1.anchor === a;
        const p2On = state.p2.attached && state.p2.anchor === a;
        if (p1On || p2On) {
          a.mossTimer -= dt;
          if (Math.random() < 0.25) {
            spawnParticles(a.x + (Math.random() - 0.5) * 14, a.y - 6, 1, PAL.jungleBright, 55, -20, 2.6, 360);
          }
          const stage = a.mossTimer < 0.35 ? 3 : a.mossTimer < 0.7 ? 2 : a.mossTimer < 1.05 ? 1 : 0;
          if (stage > a.tickStage) {
            a.tickStage = stage;
            playMossTick();
          }
          if (a.mossTimer <= 0) {
            a.brokenTimer = MOSS_REGROW_TIME;
            a.mossTimer = 0;
            playMossBreak();
            spawnParticles(a.x, a.y, 18, PAL.jungleBright, 210, 45, 4.2, 420);
            spawnParticles(a.x, a.y, 10, PAL.rockEdge, 160, 20, 3.6, 480);
            if (p1On) {
              detachRaw(state.p1);
              addCallout('苔环崩裂!', a.x, a.y + 28, PAL.jungleLime, 0.95);
            }
            if (p2On) {
              detachRaw(state.p2);
              if (!p1On) addCallout('苔环崩裂!', a.x, a.y + 28, PAL.jungleLime, 0.95);
            }
          }
        } else if (a.mossTimer < MOSS_BREAK_TIME) {
          a.mossTimer = Math.min(MOSS_BREAK_TIME, a.mossTimer + dt * 0.65);
          if (a.mossTimer >= MOSS_BREAK_TIME) a.tickStage = 0;
        }
      }
    }

    function stepKnives(dt) {
      // Check mid-air knife-vs-knife clash first
      for (let i = 0; i < state.knives.length; i++) {
        for (let j = i + 1; j < state.knives.length; j++) {
          const a = state.knives[i];
          const b = state.knives[j];
          if (a.ownerId !== b.ownerId && a.life > 0 && b.life > 0) {
            if (dist(a.x, a.y, b.x, b.y) < 24) {
              const mx = (a.x + b.x) * 0.5;
              const my = (a.y + b.y) * 0.5;
              a.life = 0;
              b.life = 0;
              playKnifeClash();
              state.shake = Math.max(state.shake, 6);
              spawnParticles(mx, my, 16, PAL.amberBright, 270, 60, 3.6, 320);
              addCallout('飞刀相撞!', mx, my + 24, PAL.amberBright, 0.95);
            }
          }
        }
      }

      for (let i = state.knives.length - 1; i >= 0; i--) {
        const k = state.knives[i];
        if (k.life <= 0) {
          state.knives.splice(i, 1);
          continue;
        }

        const prevX = k.x;
        const prevY = k.y;
        k.vy -= KNIFE_GRAVITY * dt;
        k.x += k.vx * dt;
        k.y += k.vy * dt;
        k.spin += k.dir * dt * 26;
        k.life -= dt;

        k.trail.push({ x: k.x, y: k.y });
        if (k.trail.length > 7) k.trail.shift();

        // Cliff wall hit
        if (k.x < WALL_L - 10 || k.x > WALL_R + 10 || k.y < 10) {
          spawnParticles(clamp(k.x, WALL_L, WALL_R), k.y, 7, PAL.amberGlow, 140, 35, 2.5, 340);
          state.knives.splice(i, 1);
          continue;
        }

        const attacker = k.ownerId === 1 ? state.p1 : state.p2;
        const opponent = k.ownerId === 1 ? state.p2 : state.p1;

        if (opponent.respawnTimer <= 0) {
          // 1) Check crossing opponent's rope segment -> SNAP!
          if (opponent.attached && opponent.anchor) {
            const hitRope = segmentsClosest(
              prevX,
              prevY,
              k.x,
              k.y,
              opponent.x,
              opponent.y + 18,
              opponent.anchor.x,
              opponent.anchor.y
            );
            if (hitRope.dist <= 22 && (hitRope.u >= 0.09 || opponent.invulnTimer > 0)) {
              severPlayerRope(attacker, opponent, hitRope.cx, hitRope.cy);
              state.knives.splice(i, 1);
              continue;
            }
          }

          // 2) Check direct player hit -> brief stun
          if (opponent.invulnTimer <= 0) {
            const bodySeg = distPointToSegSq(opponent.x, opponent.y + 16, prevX, prevY, k.x, k.y);
            if (bodySeg.dSq <= 26 * 26) {
              stunPlayerWithKnife(attacker, opponent, k.dir);
              state.knives.splice(i, 1);
              continue;
            }
          }
        }

        if (k.life <= 0) {
          state.knives.splice(i, 1);
        }
      }
    }

    function findSafeRespawnPoint(targetY) {
      let bestAnchor = null;
      let bestDiff = Infinity;
      for (const a of state.world.anchors) {
        if (a.type === 'moss' || a.brokenTimer > 0) continue;
        const diff = Math.abs(a.y - (targetY + 135));
        if (diff < bestDiff) {
          bestDiff = diff;
          bestAnchor = a;
        }
      }
      if (bestAnchor) {
        return {
          x: clamp(bestAnchor.x, 185, 815),
          y: Math.max(DOCK_Y + 18, bestAnchor.y - 135),
        };
      }
      return { x: 500, y: Math.max(DOCK_Y + 18, targetY) };
    }

    function stepCameraAndRespawn(dt) {
      const p1 = state.p1;
      const p2 = state.p2;
      const topY = Math.max(p1.y, p2.y);
      const botY = Math.min(p1.y, p2.y);
      const visH = viewMap.visH;

      // Follow weighted average with upward lookahead; favor leader so leader always sees upper rings
      let targetCam = lerp(botY, topY, 0.6) + 115;
      // Keep trailer visible when reasonably close
      targetCam = Math.max(targetCam, botY - visH * 0.05);
      if (topY - botY < visH * 0.62) {
        targetCam = Math.min(targetCam, botY + visH * 0.37);
      }
      // Leader priority clamp: leader never climbs off the top of the screen!
      targetCam = Math.max(targetCam, topY - visH * 0.21);
      // World bottom & summit clamps
      targetCam = clamp(targetCam, visH * 0.43, SUMMIT_Y + 115);

      state.camY = lerp(state.camY, targetCam, 1 - Math.exp(-dt * 8.2));

      // Check if trailer fell far below camera bottom -> lower checkpoint respawn with time penalty
      const fallCutY = state.camY - visH * 0.56;
      const checkFall = (p) => {
        if (p.respawnTimer > 0) return;
        if (p.y < fallCutY && p.y > 24) {
          detachRaw(p);
          p.stunTimer = 0;
          p.grappleBuffer = 0;
          p.rehookLock = 0;
          const checkpointBaseY = clamp(topY - visH * 0.34, 85, SUMMIT_Y - 360);
          const safe = findSafeRespawnPoint(checkpointBaseY);
          p.respawnFromX = clamp(p.x, 150, 850);
          p.respawnFromY = state.camY - visH * 0.48;
          p.respawnToX = safe.x;
          p.respawnToY = safe.y;
          p.respawnTimer = RESPAWN_PENALTY;
          playWaterSplash();
          addCallout('坠落! 罚时重登', safe.x, safe.y + 34, p.lightColor, 1.15);
        }
      };
      checkFall(p1);
      checkFall(p2);
    }

    function checkSummitWin() {
      if (state.phase !== 'playing') return;
      const p1Won = state.p1.respawnTimer <= 0 && state.p1.y >= SUMMIT_Y;
      const p2Won = state.p2.respawnTimer <= 0 && state.p2.y >= SUMMIT_Y;
      if (!p1Won && !p2Won) return;

      let winner = null;
      if (p1Won && p2Won) {
        winner = state.p1.y >= state.p2.y ? state.p1 : state.p2;
      } else {
        winner = p1Won ? state.p1 : state.p2;
      }

      // Immediately transition phase so double-scoring is impossible
      state.phase = 'roundOver';
      state.roundWinner = winner.id;
      state.roundOverTimer = 1.8;
      winner.score += 1;
      detachRaw(winner);
      winner.vx *= 0.25;
      winner.vy = Math.min(winner.vy, 180);

      if (state.bestClimbTime === null || state.roundTime < state.bestClimbTime) {
        state.bestClimbTime = state.roundTime;
      }

      state.hitStop = 0.09;
      state.shake = 10;
      state.bannerTitle = `${winner.name} 率先登顶夺旗!`;
      state.bannerSub = `用时 ${state.roundTime.toFixed(1)} 秒 · 比分 ${state.p1.score} : ${state.p2.score}`;

      playSummitFanfare();
      spawnSummitParrots();
      spawnParticles(500, SUMMIT_Y + 55, 28, PAL.amberBright, 340, 120, 5, 320);
      spawnParticles(winner.x, SUMMIT_Y + 24, 22, winner.brightColor, 280, 100, 4.4, 300);
      addCallout('登顶夺旗!', winner.x, SUMMIT_Y + 72, PAL.amberBright, 1.45);

      ctx.reportScore(Math.max(state.p1.score, state.p2.score));
      updateHud();
    }

    // ---- Main Frame Update ----
    function update(rawDt) {
      const dt = Math.min(rawDt, 0.05);
      state.time += dt;

      if (state.tutorialTimer > 0) {
        state.tutorialTimer = Math.max(0, state.tutorialTimer - dt);
      }

      if (state.shake > 0) {
        state.shake = Math.max(0, state.shake - dt * 28);
      }

      // Ambient motes, vines, toucans, parrots & particles always animate smoothly
      for (const m of state.world.motes) {
        m.x += (m.vx + Math.sin(state.time * 1.4 + m.phase) * 9) * dt;
        m.y += m.vy * dt;
        if (m.y > SUMMIT_Y + 220) m.y = 0;
        if (m.x < 0) m.x += WORLD_W;
        if (m.x > WORLD_W) m.x -= WORLD_W;
      }
      for (const v of state.world.vines) {
        v.sway *= Math.exp(-dt * 3.5);
      }
      for (const tc of state.world.toucans) {
        if (tc.hop > 0) tc.hop = Math.max(0, tc.hop - dt * 2.8);
        tc.blink -= dt;
        if (tc.blink < -0.14) tc.blink = 2.4 + Math.random() * 3.2;
      }
      for (const pr of state.parrots) {
        pr.wx += pr.vx * dt;
        pr.wy += pr.vy * dt;
        pr.flapPhase += dt * 16;
      }
      for (let i = state.particles.length - 1; i >= 0; i--) {
        const pt = state.particles[i];
        pt.vy -= pt.grav * dt;
        pt.wx += pt.vx * dt;
        pt.wy += pt.vy * dt;
        pt.life -= dt;
        if (pt.life <= 0) state.particles.splice(i, 1);
      }
      for (let i = state.splashes.length - 1; i >= 0; i--) {
        const sp = state.splashes[i];
        sp.vy -= 520 * dt;
        sp.wx += sp.vx * dt;
        sp.wy += sp.vy * dt;
        sp.life -= dt;
        if (sp.life <= 0) state.splashes.splice(i, 1);
      }
      for (let i = state.severedRopes.length - 1; i >= 0; i--) {
        const sr = state.severedRopes[i];
        const v = sr.victimId === 1 ? state.p1 : state.p2;
        sr.px = v.x;
        sr.py = v.y + 16;
        sr.life -= dt;
        if (sr.life <= 0) state.severedRopes.splice(i, 1);
      }
      for (let i = state.callouts.length - 1; i >= 0; i--) {
        const co = state.callouts[i];
        co.wy += 26 * dt;
        co.life -= dt;
        if (co.life <= 0) state.callouts.splice(i, 1);
      }

      if (state.hitStop > 0) {
        state.hitStop = Math.max(0, state.hitStop - dt);
        return;
      }

      if (state.phase === 'roundIntro') {
        state.introTimer -= dt;
        updateAimTargets();
        if (state.introTimer <= 0) {
          state.phase = 'playing';
          addCallout('冲向峰顶!', 500, 180, PAL.amberBright, 0.9);
          ctx.audio.sfx('bell', 'default');
        }
        return;
      }

      if (state.phase === 'roundOver') {
        // Keep camera framed triumphantly on the summit terrace
        state.camY = lerp(state.camY, SUMMIT_Y - 40, 1 - Math.exp(-dt * 5));
        state.roundOverTimer -= dt;
        if (state.roundOverTimer <= 0) {
          const target = getTargetScore();
          if (state.p1.score >= target || state.p2.score >= target) {
            state.phase = 'matchover';
            state.matchOverLock = 0.35;
            state.matchWinner = state.p1.score >= state.p2.score ? 1 : 2;
            ctx.reportState('won');
          } else {
            startNextRound();
          }
        }
        return;
      }

      if (state.phase === 'matchover') {
        if (state.matchOverLock > 0) {
          state.matchOverLock = Math.max(0, state.matchOverLock - dt);
        }
        return;
      }

      if (state.phase !== 'playing') return;

      state.roundTime += dt;
      state.physAcc = Math.min(state.physAcc + dt, 0.1);
      while (state.physAcc >= FIXED_DT && state.phase === 'playing') {
        state.physAcc -= FIXED_DT;
        stepMossAnchors(FIXED_DT);
        stepClimber(state.p1, FIXED_DT);
        stepClimber(state.p2, FIXED_DT);
        stepKnives(FIXED_DT);
        stepCameraAndRespawn(FIXED_DT);
        checkSummitWin();
      }
      updateAimTargets();
    }

    // ---- Canvas Drawing Helpers ----
    function drawRoundRect(x, y, w, h, r) {
      const rad = Math.min(r, w * 0.5, h * 0.5);
      c.beginPath();
      c.moveTo(x + rad, y);
      c.arcTo(x + w, y, x + w, y + h, rad);
      c.arcTo(x + w, y + h, x, y + h, rad);
      c.arcTo(x, y + h, x, y, rad);
      c.arcTo(x, y, x + w, y, rad);
      c.closePath();
    }

    function drawRainforestBackdrop() {
      const altFrac = clamp(state.camY / SUMMIT_Y, 0, 1);

      // Humid rainforest gorge sky gradient (opens up brighter toward sunlit summit)
      const skyGrad = c.createLinearGradient(0, 0, 0, H);
      skyGrad.addColorStop(0, altFrac > 0.65 ? '#e7f5ec' : '#bfe3cc');
      skyGrad.addColorStop(0.38, lerpColor('#15803d', '#86c9a0', altFrac * 0.65));
      skyGrad.addColorStop(1, '#072414');
      c.fillStyle = skyGrad;
      c.fillRect(0, 0, W, H);

      // Parallax distant emerald mountain ridges & jungle canopy silhouettes
      const pShift1 = (state.camY * 0.12 * viewMap.scale) % H;
      c.fillStyle = 'rgba(20, 83, 45, 0.44)';
      c.beginPath();
      c.moveTo(0, H);
      for (let x = 0; x <= W + 60; x += 60) {
        const ridgeY = H * 0.34 + Math.sin(x * 0.008 + 1.1) * 48 + Math.cos(x * 0.019) * 24 + pShift1 * 0.25;
        c.lineTo(x, ridgeY);
      }
      c.lineTo(W, H);
      c.closePath();
      c.fill();

      c.fillStyle = 'rgba(11, 52, 28, 0.62)';
      c.beginPath();
      c.moveTo(0, H);
      for (let x = 0; x <= W + 48; x += 48) {
        const canopyY = H * 0.52 + Math.sin(x * 0.014 + 2.4) * 36 + Math.cos(x * 0.031) * 18 + pShift1 * 0.42;
        c.lineTo(x, canopyY);
      }
      c.lineTo(W, H);
      c.closePath();
      c.fill();

      // Diagonal golden rainforest sun shafts
      c.save();
      const shaftGrad = c.createLinearGradient(0, 0, W * 0.65, H);
      shaftGrad.addColorStop(0, 'rgba(254, 243, 199, 0.17)');
      shaftGrad.addColorStop(0.6, 'rgba(231, 245, 236, 0.06)');
      shaftGrad.addColorStop(1, 'rgba(231, 245, 236, 0)');
      c.fillStyle = shaftGrad;
      for (let i = 0; i < 4; i++) {
        const sx = W * (0.12 + i * 0.23) + Math.sin(state.time * 0.35 + i) * 18;
        const bw = 54 + (i % 2) * 34;
        c.beginPath();
        c.moveTo(sx, 0);
        c.lineTo(sx + bw, 0);
        c.lineTo(sx + bw + H * 0.36, H);
        c.lineTo(sx + H * 0.36 - 18, H);
        c.closePath();
        c.fill();
      }
      c.restore();
    }

    function lerpColor(hexA, hexB, t) {
      const f = clamp(t, 0, 1);
      const a = parseInt(hexA.slice(1), 16);
      const b = parseInt(hexB.slice(1), 16);
      const r = Math.round(((a >> 16) & 255) * (1 - f) + ((b >> 16) & 255) * f);
      const g = Math.round(((a >> 8) & 255) * (1 - f) + ((b >> 8) & 255) * f);
      const bl = Math.round((a & 255) * (1 - f) + (b & 255) * f);
      return `rgb(${r},${g},${bl})`;
    }

    function drawCliffAndWaterfall() {
      const s = viewMap.scale;
      const camY = state.camY;
      const minVisY = camY - viewMap.visH * 0.62;
      const maxVisY = camY + viewMap.visH * 0.62;

      // Main wet basalt cliff face spanning the climbing gorge
      const cliffTopScreen = Math.max(0, toY(SUMMIT_Y + 35, camY));
      const cliffBotScreen = Math.min(H, toY(-40, camY));
      if (cliffBotScreen > cliffTopScreen) {
        const cxL = toX(WALL_L - 22);
        const cxR = toX(WALL_R + 22);
        const rockGrad = c.createLinearGradient(cxL, 0, cxR, 0);
        rockGrad.addColorStop(0, PAL.rockDark);
        rockGrad.addColorStop(0.2, PAL.rockMid);
        rockGrad.addColorStop(0.5, '#22362d');
        rockGrad.addColorStop(0.8, PAL.rockMid);
        rockGrad.addColorStop(1, PAL.rockDark);
        c.fillStyle = rockGrad;
        c.fillRect(cxL, cliffTopScreen, cxR - cxL, cliffBotScreen - cliffTopScreen);
      }

      // Central cascading waterfall column (wx ~ 365..635, wy = 0..SUMMIT_Y)
      const wfTop = Math.max(0, toY(SUMMIT_Y + 12, camY));
      const wfBot = Math.min(H, toY(18, camY));
      if (wfBot > wfTop) {
        const wfL = toX(368);
        const wfW = 264 * s;
        const wfGrad = c.createLinearGradient(wfL, 0, wfL + wfW, 0);
        wfGrad.addColorStop(0, 'rgba(13, 148, 136, 0.12)');
        wfGrad.addColorStop(0.18, 'rgba(45, 212, 191, 0.32)');
        wfGrad.addColorStop(0.5, 'rgba(231, 245, 236, 0.36)');
        wfGrad.addColorStop(0.82, 'rgba(45, 212, 191, 0.32)');
        wfGrad.addColorStop(1, 'rgba(13, 148, 136, 0.12)');
        c.fillStyle = wfGrad;
        c.fillRect(wfL, wfTop, wfW, wfBot - wfTop);

        // Animated falling white-water streaks
        c.save();
        c.beginPath();
        c.rect(wfL, wfTop, wfW, wfBot - wfTop);
        c.clip();
        c.lineCap = 'round';
        for (const st of state.world.streaks) {
          const wy = SUMMIT_Y + 120 - ((st.ySeed + state.time * st.speed) % (SUMMIT_Y + 200));
          if (wy + st.len < minVisY || wy - st.len > maxVisY) continue;
          const sx = toX(500 + st.xOff);
          const sy1 = toY(wy, camY);
          const sy2 = toY(wy - st.len, camY);
          c.strokeStyle = `rgba(231, 245, 236, ${st.alpha})`;
          c.lineWidth = st.width * s;
          c.beginPath();
          c.moveTo(sx, sy1);
          c.lineTo(sx, sy2);
          c.stroke();
        }
        c.restore();
      }

      // Mossy rock strata outcrops on cliff face
      for (const rp of state.world.rockPatches) {
        if (rp.y < minVisY - 60 || rp.y > maxVisY + 60) continue;
        const sx = toX(rp.x);
        const sy = toY(rp.y, camY);
        c.fillStyle = PAL.rockLight;
        c.beginPath();
        c.ellipse(sx, sy, rp.rx * s, rp.ry * s, 0, 0, Math.PI * 2);
        c.fill();
        if (rp.moss) {
          c.fillStyle = PAL.jungleCore;
          c.beginPath();
          c.ellipse(sx, sy - rp.ry * 0.38 * s, rp.rx * 0.86 * s, rp.ry * 0.45 * s, 0, Math.PI, Math.PI * 2);
          c.fill();
        }
      }

      // Waterfall rocky cascade ledges & spray mist clouds
      for (const ws of state.world.waterfallSteps) {
        if (ws.y < minVisY - 90 || ws.y > maxVisY + 90) continue;
        const sx = toX(ws.x);
        const sy = toY(ws.y, camY);
        const hw = ws.w * 0.5 * s;

        c.fillStyle = PAL.rockDark;
        c.beginPath();
        c.ellipse(sx, sy + 5 * s, hw, 14 * s, 0, 0, Math.PI * 2);
        c.fill();

        c.fillStyle = PAL.jungleCore;
        c.beginPath();
        c.ellipse(sx, sy, hw * 0.92, 7 * s, 0, Math.PI, Math.PI * 2);
        c.fill();

        // Rising waterfall mist puff
        const mistPulse = 1 + Math.sin(state.time * 2.4 + ws.seed * 6) * 0.14;
        c.fillStyle = 'rgba(231, 245, 236, 0.24)';
        c.beginPath();
        c.ellipse(sx, sy - 6 * s, hw * 1.08 * mistPulse, 18 * s * mistPulse, 0, 0, Math.PI * 2);
        c.fill();
      }

      // Outer left & right mossy canyon walls (fill all the way to 0 and W so any aspect ratio looks seamless!)
      const leftWallEdge = toX(WALL_L);
      const rightWallEdge = toX(WALL_R);
      if (leftWallEdge > 0) {
        c.fillStyle = PAL.jungleAbyss;
        c.fillRect(0, cliffTopScreen, leftWallEdge, H - cliffTopScreen);
      }
      if (rightWallEdge < W) {
        c.fillStyle = PAL.jungleAbyss;
        c.fillRect(rightWallEdge, cliffTopScreen, W - rightWallEdge, H - cliffTopScreen);
      }

      // Sculpted mossy wall rock contours & tropical fern clusters along WALL_L and WALL_R
      const yStep = 90;
      const startY = Math.max(0, Math.floor(minVisY / yStep) * yStep);
      const endY = Math.min(SUMMIT_Y + 40, Math.ceil(maxVisY / yStep) * yStep);
      for (let wy = startY; wy <= endY; wy += yStep) {
        const sy = toY(wy, camY);
        const bulgeL = (12 + Math.sin(wy * 0.037) * 9) * s;
        const bulgeR = (12 + Math.cos(wy * 0.041) * 9) * s;

        c.fillStyle = PAL.rockDark;
        c.beginPath();
        c.arc(leftWallEdge - 8 * s, sy, 36 * s + bulgeL, 0, Math.PI * 2);
        c.arc(rightWallEdge + 8 * s, sy, 36 * s + bulgeR, 0, Math.PI * 2);
        c.fill();

        c.fillStyle = wy % 180 === 0 ? PAL.jungleCore : PAL.jungleDeep;
        c.beginPath();
        c.arc(leftWallEdge - 4 * s, sy - 10 * s, 22 * s, 0, Math.PI * 2);
        c.arc(rightWallEdge + 4 * s, sy - 10 * s, 22 * s, 0, Math.PI * 2);
        c.fill();
      }

      // Swaying hanging jungle vines
      for (const v of state.world.vines) {
        if (v.y < minVisY || v.y - v.len > maxVisY) continue;
        const sx = toX(v.x);
        const sy = toY(v.y, camY);
        const swayAng = Math.sin(state.time * 1.7 + v.phase) * 0.08 + v.sway;
        const endX = sx + Math.sin(swayAng) * v.len * s;
        const endY = sy + Math.cos(swayAng) * v.len * s;

        c.strokeStyle = PAL.jungleCore;
        c.lineWidth = 3.2 * s;
        c.beginPath();
        c.moveTo(sx, sy);
        c.quadraticCurveTo((sx + endX) * 0.5 + swayAng * 22 * s, (sy + endY) * 0.5, endX, endY);
        c.stroke();

        c.fillStyle = PAL.jungleBright;
        for (let k = 1; k <= v.leaves; k++) {
          const t = k / (v.leaves + 0.4);
          const lx = lerp(sx, endX, t) + swayAng * 10 * s * (1 - t);
          const ly = lerp(sy, endY, t);
          const side = k % 2 === 0 ? 1 : -1;
          c.beginPath();
          c.ellipse(lx + side * 6 * s, ly, 7 * s, 3.2 * s, side * 0.45, 0, Math.PI * 2);
          c.fill();
        }
      }

      // Perched reactive toucans on mossy branches
      for (const tc of state.world.toucans) {
        if (tc.y < minVisY - 50 || tc.y > maxVisY + 50) continue;
        drawToucan(tc);
      }

      // Base waterfall plunge pool & wooden expedition starting dock
      if (minVisY < 130) {
        drawPlungePoolAndDock();
      }

      // Summit plateau, stone sun-gate, finish ribbon & waving golden summit flag
      if (maxVisY > SUMMIT_Y - 140) {
        drawSummitPlateau();
      }

      // Sunlit pollen & mist motes
      for (const m of state.world.motes) {
        if (m.y < minVisY || m.y > maxVisY) continue;
        c.fillStyle = `rgba(231, 245, 236, ${m.alpha})`;
        c.beginPath();
        c.arc(toX(m.x), toY(m.y, camY), m.r * s, 0, Math.PI * 2);
        c.fill();
      }
    }

    function drawToucan(tc) {
      const s = viewMap.scale;
      const sx = toX(tc.x);
      const sy = toY(tc.y, state.camY) - Math.sin(tc.hop * Math.PI) * 14 * s;
      const d = tc.dir;

      // Mossy branch
      c.strokeStyle = PAL.woodDark;
      c.lineWidth = 5.5 * s;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(sx - d * 24 * s, sy + 11 * s);
      c.lineTo(sx + d * 18 * s, sy + 7 * s);
      c.stroke();

      c.save();
      c.translate(sx, sy);
      c.scale(d, 1);

      // Tail & glossy black body
      c.fillStyle = '#111827';
      c.beginPath();
      c.moveTo(-8 * s, 5 * s);
      c.lineTo(-20 * s, 12 * s);
      c.lineTo(-14 * s, 2 * s);
      c.closePath();
      c.fill();

      c.beginPath();
      c.ellipse(-2 * s, 0, 9 * s, 11 * s, -0.25, 0, Math.PI * 2);
      c.fill();

      // Bright yellow-white throat bib
      c.fillStyle = PAL.amberBright;
      c.beginPath();
      c.ellipse(2 * s, -2 * s, 5.5 * s, 6.5 * s, 0, -0.6, 1.3);
      c.fill();

      // Iconic oversized curved amber-orange toucan beak
      c.fillStyle = PAL.amber;
      c.beginPath();
      c.moveTo(5 * s, -8 * s);
      c.quadraticCurveTo(21 * s, -9 * s, 23 * s, -1 * s);
      c.quadraticCurveTo(14 * s, 1 * s, 5 * s, -1 * s);
      c.closePath();
      c.fill();

      // Black beak tip
      c.fillStyle = '#111827';
      c.beginPath();
      c.arc(21.5 * s, -1.5 * s, 2.3 * s, 0, Math.PI * 2);
      c.fill();

      // Eye
      if (tc.blink > 0) {
        c.fillStyle = '#38bdf8';
        c.beginPath();
        c.arc(3 * s, -5 * s, 2.4 * s, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = '#0f172a';
        c.beginPath();
        c.arc(3.4 * s, -5 * s, 1.2 * s, 0, Math.PI * 2);
        c.fill();
      }
      c.restore();
    }

    function drawPlungePoolAndDock() {
      const s = viewMap.scale;
      const camY = state.camY;
      const waterTop = toY(26, camY);

      // Turquoise plunge pool across full width
      const poolGrad = c.createLinearGradient(0, waterTop, 0, Math.max(waterTop + 80, H));
      poolGrad.addColorStop(0, '#2dd4bf');
      poolGrad.addColorStop(0.35, '#0d9488');
      poolGrad.addColorStop(1, '#064e3b');
      c.fillStyle = poolGrad;
      c.fillRect(0, waterTop, W, Math.max(120, H - waterTop + 40));

      // Foam mist & animated surface ripples at base of waterfall
      for (let i = 0; i < 5; i++) {
        const rx = toX(380 + i * 60 + Math.sin(state.time * 2.2 + i) * 14);
        const rw = (46 + Math.cos(state.time * 3 + i * 1.7) * 14) * s;
        c.fillStyle = 'rgba(231, 245, 236, 0.48)';
        c.beginPath();
        c.ellipse(rx, waterTop + 3 * s, rw, 5.5 * s, 0, 0, Math.PI * 2);
        c.fill();
      }

      // Wooden expedition starting bridge/dock at y = DOCK_Y (52)
      const dx1 = toX(DOCK_L);
      const dx2 = toX(DOCK_R);
      const dy = toY(DOCK_Y, camY);

      // Timber support pilings into the pool
      c.fillStyle = PAL.woodDark;
      for (const px of [190, 345, 500, 655, 810]) {
        c.fillRect(toX(px) - 6 * s, dy + 6 * s, 12 * s, Math.max(20, waterTop - dy + 22 * s));
      }

      // Bridge beam & planks
      drawRoundRect(dx1, dy, dx2 - dx1, 13 * s, 4 * s);
      c.fillStyle = PAL.woodMid;
      c.fill();
      c.strokeStyle = PAL.woodDark;
      c.lineWidth = 2 * s;
      c.stroke();

      c.fillStyle = PAL.woodLight;
      for (let wx = DOCK_L + 12; wx < DOCK_R - 16; wx += 28) {
        c.fillRect(toX(wx), dy + 1.5 * s, 20 * s, 4 * s);
      }
    }

    function drawSummitPlateau() {
      const s = viewMap.scale;
      const camY = state.camY;
      const sy = toY(SUMMIT_Y, camY);
      const xL = toX(WALL_L);
      const xR = toX(WALL_R);

      // Radiant golden summit aura
      const glowGrad = c.createRadialGradient(toX(500), sy - 38 * s, 12 * s, toX(500), sy - 38 * s, 290 * s);
      glowGrad.addColorStop(0, 'rgba(251, 191, 36, 0.42)');
      glowGrad.addColorStop(0.55, 'rgba(245, 158, 11, 0.14)');
      glowGrad.addColorStop(1, 'rgba(245, 158, 11, 0)');
      c.fillStyle = glowGrad;
      c.fillRect(xL, sy - 260 * s, xR - xL, 320 * s);

      // Ancient mossy temple crest terrace ledge
      drawRoundRect(xL, sy, xR - xL, 18 * s, 6 * s);
      c.fillStyle = PAL.rockEdge;
      c.fill();
      c.fillStyle = PAL.jungleBright;
      c.fillRect(xL + 8 * s, sy, xR - xL - 16 * s, 5.5 * s);

      // Carved stone sun-totem pillars framing the summit finish line
      for (const px of [145, 855]) {
        const sx = toX(px);
        drawRoundRect(sx - 14 * s, sy - 74 * s, 28 * s, 76 * s, 5 * s);
        c.fillStyle = PAL.rockMid;
        c.fill();
        c.strokeStyle = PAL.amber;
        c.lineWidth = 2 * s;
        c.stroke();

        c.fillStyle = PAL.amberBright;
        c.beginPath();
        c.arc(sx, sy - 54 * s, 7 * s, 0, Math.PI * 2);
        c.fill();
      }

      // Golden expedition pennant finish ribbon spanning the summit crest
      const ribY = sy - 52 * s;
      c.strokeStyle = PAL.amberBright;
      c.lineWidth = 2.6 * s;
      c.beginPath();
      c.moveTo(toX(145), ribY);
      c.quadraticCurveTo(toX(500), ribY + 14 * s, toX(855), ribY);
      c.stroke();

      for (let wx = 185; wx <= 815; wx += 45) {
        if (Math.abs(wx - 500) < 35) continue;
        const t = (wx - 145) / 710;
        const py = ribY + 4 * t * (1 - t) * 14 * s;
        const px = toX(wx);
        c.fillStyle = (wx / 45) % 2 === 0 ? PAL.amber : PAL.mistPure;
        c.beginPath();
        c.moveTo(px - 7 * s, py);
        c.lineTo(px + 7 * s, py);
        c.lineTo(px + Math.sin(state.time * 5 + wx) * 2 * s, py + 14 * s);
        c.closePath();
        c.fill();
      }

      // Central Grand Summit Flagpole & Waving Golden Banner
      const fx = toX(500);
      c.strokeStyle = PAL.amberGlow;
      c.lineWidth = 4.5 * s;
      c.beginPath();
      c.moveTo(fx, sy);
      c.lineTo(fx, sy - 116 * s);
      c.stroke();

      c.fillStyle = PAL.amberBright;
      c.beginPath();
      c.arc(fx, sy - 120 * s, 6.5 * s, 0, Math.PI * 2);
      c.fill();

      // Animated waving flag cloth
      const wave1 = Math.sin(state.time * 5.5) * 6 * s;
      const wave2 = Math.cos(state.time * 5.5 - 1.1) * 8 * s;
      c.fillStyle = state.roundWinner === 1 ? PAL.p1Bright : state.roundWinner === 2 ? PAL.p2Bright : PAL.amber;
      c.beginPath();
      c.moveTo(fx + 2 * s, sy - 114 * s);
      c.bezierCurveTo(
        fx + 28 * s,
        sy - 118 * s + wave1,
        fx + 54 * s,
        sy - 106 * s + wave2,
        fx + 78 * s,
        sy - 110 * s + wave1
      );
      c.lineTo(fx + 72 * s, sy - 76 * s + wave2);
      c.bezierCurveTo(
        fx + 48 * s,
        sy - 72 * s + wave1,
        fx + 24 * s,
        sy - 84 * s + wave2,
        fx + 2 * s,
        sy - 78 * s
      );
      c.closePath();
      c.fill();
      c.strokeStyle = PAL.amberGlow;
      c.lineWidth = 1.8 * s;
      c.stroke();

      c.fillStyle = PAL.white;
      c.font = `900 ${Math.max(10, Math.round(12 * s))}px "PingFang SC", system-ui, sans-serif`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('峰顶', fx + 36 * s, sy - 95 * s + wave1 * 0.4);
    }

    function drawAnchors() {
      const s = viewMap.scale;
      const camY = state.camY;
      const minVisY = camY - viewMap.visH * 0.58;
      const maxVisY = camY + viewMap.visH * 0.58;

      for (const a of state.world.anchors) {
        if (a.y < minVisY || a.y > maxVisY) continue;
        const sx = toX(a.x);
        const sy = toY(a.y, camY);

        if (a.brokenTimer > 0) {
          // Crumbled moss socket ghost while regrowing
          c.save();
          c.globalAlpha = 0.34;
          c.strokeStyle = PAL.jungleLime;
          c.lineWidth = 1.6 * s;
          c.setLineDash([3 * s, 3 * s]);
          c.beginPath();
          c.arc(sx, sy, 10 * s, 0, Math.PI * 2);
          c.stroke();
          c.restore();
          continue;
        }

        // Targeted aim reticle highlight if P1 or P2 is aiming at this ring
        const p1Aim = state.p1.aimTarget === a;
        const p2Aim = state.p2.aimTarget === a;
        if (p1Aim || p2Aim) {
          const pulseR = (20 + Math.sin(state.time * 10) * 2.8) * s;
          c.save();
          c.strokeStyle = p1Aim && p2Aim ? PAL.amberBright : p1Aim ? PAL.p1Light : PAL.p2Light;
          c.lineWidth = 2.4 * s;
          c.setLineDash([5 * s, 4 * s]);
          c.beginPath();
          c.arc(sx, sy, pulseR, state.time * 2.5, state.time * 2.5 + Math.PI * 2);
          c.stroke();
          c.restore();
        }

        if (a.type === 'gold') {
          // Radiant Golden Sun-Totem Boost Ring
          const glow = 19 + Math.sin(a.pulse) * 3;
          c.fillStyle = 'rgba(251, 191, 36, 0.25)';
          c.beginPath();
          c.arc(sx, sy, glow * s, 0, Math.PI * 2);
          c.fill();

          // Rotating golden sun rays
          c.save();
          c.translate(sx, sy);
          c.rotate(state.time * 1.4 + a.rockSeed * 4);
          c.fillStyle = PAL.amberBright;
          for (let k = 0; k < 8; k++) {
            c.rotate(Math.PI / 4);
            c.beginPath();
            c.moveTo(-2.5 * s, -12 * s);
            c.lineTo(0, -18.5 * s);
            c.lineTo(2.5 * s, -12 * s);
            c.closePath();
            c.fill();
          }
          c.restore();

          c.fillStyle = PAL.rockDark;
          c.beginPath();
          c.arc(sx, sy, 12 * s, 0, Math.PI * 2);
          c.fill();

          c.strokeStyle = PAL.amberBright;
          c.lineWidth = 4.2 * s;
          c.beginPath();
          c.arc(sx, sy, 10.5 * s, 0, Math.PI * 2);
          c.stroke();

          c.fillStyle = PAL.amberGlow;
          c.beginPath();
          c.arc(sx, sy, 3.6 * s, 0, Math.PI * 2);
          c.fill();
        } else if (a.type === 'moss') {
          // Fragile Moss-Vine Ring (breaks 1.5s after attaching!)
          const frac = clamp(a.mossTimer / MOSS_BREAK_TIME, 0, 1);
          const shaking = frac < 0.92 ? (1 - frac) * 3.5 * s : 0;
          const ox = shaking ? Math.sin((state.time || 0) * 97.3 + a.x) * 0.5 * shaking : 0;
          const oy = shaking ? Math.cos((state.time || 0) * 113.7 + a.y) * 0.5 * shaking : 0;

          // Dangling moss tendrils
          c.strokeStyle = PAL.jungleBright;
          c.lineWidth = 2.2 * s;
          c.beginPath();
          c.moveTo(sx - 6 * s + ox, sy + 9 * s);
          c.lineTo(sx - 7 * s + ox, sy + 18 * s);
          c.moveTo(sx + 5 * s + ox, sy + 10 * s);
          c.lineTo(sx + 6 * s + ox, sy + 20 * s);
          c.stroke();

          c.fillStyle = PAL.jungleAbyss;
          c.beginPath();
          c.arc(sx + ox, sy + oy, 12 * s, 0, Math.PI * 2);
          c.fill();

          c.strokeStyle = frac < 0.38 ? '#ef4444' : frac < 0.7 ? PAL.amberBright : PAL.jungleBright;
          c.lineWidth = 3.8 * s;
          c.beginPath();
          c.arc(sx + ox, sy + oy, 9.5 * s, 0, Math.PI * 2);
          c.stroke();

          // Live 1.5s break countdown ring when strained
          if (frac < 0.99) {
            c.strokeStyle = frac < 0.38 ? '#fca5a5' : PAL.amberGlow;
            c.lineWidth = 2.8 * s;
            c.beginPath();
            c.arc(sx + ox, sy + oy, 14.5 * s, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * frac);
            c.stroke();
          }
        } else {
          // Standard Mossy-Stone Glowing Amber Ring
          c.fillStyle = 'rgba(245, 158, 11, 0.18)';
          c.beginPath();
          c.arc(sx, sy, (15 + Math.sin(a.pulse) * 1.6) * s, 0, Math.PI * 2);
          c.fill();

          c.fillStyle = PAL.rockDark;
          c.beginPath();
          c.arc(sx, sy, 12.5 * s, 0, Math.PI * 2);
          c.fill();

          // Little moss cap on stone mount
          c.fillStyle = PAL.jungleCore;
          c.beginPath();
          c.arc(sx, sy - 2 * s, 11 * s, Math.PI * 1.12, Math.PI * 1.88);
          c.fill();

          c.strokeStyle = PAL.amber;
          c.lineWidth = 3.8 * s;
          c.beginPath();
          c.arc(sx, sy, 8.8 * s, 0, Math.PI * 2);
          c.stroke();

          c.strokeStyle = PAL.amberGlow;
          c.lineWidth = 1.3 * s;
          c.beginPath();
          c.arc(sx, sy, 8.8 * s, -2.3, -0.9);
          c.stroke();
        }
      }
    }

    function drawAimPreviewAndRope(p) {
      if (p.respawnTimer > 0) return;
      const s = viewMap.scale;
      const camY = state.camY;
      const px = toX(p.x);
      const py = toY(p.y + 16, camY);

      // Whiff hook retracting line
      if (p.whiffTimer > 0 && !p.attached) {
        const prog = Math.sin((p.whiffTimer / 0.14) * Math.PI);
        const wx = lerp(px, toX(p.whiffX), prog);
        const wy = lerp(py, toY(p.whiffY, camY), prog);
        c.strokeStyle = 'rgba(231, 245, 236, 0.7)';
        c.lineWidth = 2 * s;
        c.beginPath();
        c.moveTo(px, py);
        c.lineTo(wx, wy);
        c.stroke();
      }

      // Aim preview dashed line to targeted anchor ring
      if (!p.attached && p.aimTarget && p.stunTimer <= 0) {
        const ax = toX(p.aimTarget.x);
        const ay = toY(p.aimTarget.y, camY);
        c.save();
        c.strokeStyle = p.lightColor;
        c.globalAlpha = 0.65;
        c.lineWidth = 2 * s;
        c.setLineDash([6 * s, 6 * s]);
        c.lineDashOffset = -state.time * 48 * s;
        c.beginPath();
        c.moveTo(px, py);
        c.lineTo(ax, ay);
        c.stroke();
        c.restore();
      }

      // Active grapple rope with tension color & plucked twang vibration
      if (p.attached && p.anchor) {
        const ax = toX(p.anchor.x);
        const ay = toY(p.anchor.y, camY);
        const dx = ax - px;
        const dy = ay - py;
        const len = Math.hypot(dx, dy);
        const nx = len > 1 ? -dy / len : 1;
        const ny = len > 1 ? dx / len : 0;

        // Tension shifts color from pale hemp -> amber -> hot glowing sun-gold
        const t = clamp(p.ropeTension, 0, 1);
        const ropeColor =
          t < 0.5 ? lerpColor('#e7f5ec', '#f59e0b', t * 2) : lerpColor('#f59e0b', '#fef08a', (t - 0.5) * 2);

        const drawCurve = (strokeStyle, width) => {
          c.strokeStyle = strokeStyle;
          c.lineWidth = width;
          c.lineCap = 'round';
          c.beginPath();
          const steps = 10;
          for (let i = 0; i <= steps; i++) {
            const u = i / steps;
            const vib =
              p.ropeTwang > 0.01
                ? Math.sin(u * Math.PI) * Math.sin(state.time * 58) * p.ropeTwang * 11 * s
                : 0;
            const x = lerp(px, ax, u) + nx * vib;
            const y = lerp(py, ay, u) + ny * vib;
            if (i === 0) c.moveTo(x, y);
            else c.lineTo(x, y);
          }
          c.stroke();
        };

        // Dark outline for crisp contrast against white waterfall foam
        drawCurve('rgba(7, 36, 20, 0.85)', (4.6 + t * 1.4) * s);
        drawCurve(ropeColor, (2.6 + t * 1.2) * s);

        // Grapple claw clasped onto anchor ring
        c.fillStyle = p.brightColor;
        c.beginPath();
        c.arc(ax, ay, 4.6 * s, 0, Math.PI * 2);
        c.fill();
      }
    }

    function drawSeveredRopes() {
      const s = viewMap.scale;
      const camY = state.camY;
      for (const sr of state.severedRopes) {
        const prog = 1 - sr.life / sr.maxLife;
        const alpha = clamp(sr.life / sr.maxLife, 0, 1);
        const ax = toX(sr.ax);
        const ay = toY(sr.ay, camY);
        const cx = toX(sr.cx);
        const cy = toY(sr.cy, camY);
        const px = toX(sr.px);
        const py = toY(sr.py, camY);

        c.save();
        c.globalAlpha = alpha;
        c.strokeStyle = sr.color;
        c.lineWidth = 2.6 * s;

        // Upper stub recoiling back toward anchor ring
        const upEndX = lerp(cx, ax, prog * 0.82) + Math.sin(prog * 18) * 14 * s;
        const upEndY = lerp(cy, ay, prog * 0.82);
        c.beginPath();
        c.moveTo(ax, ay);
        c.quadraticCurveTo((ax + upEndX) * 0.5 + 12 * s, (ay + upEndY) * 0.5, upEndX, upEndY);
        c.stroke();

        // Lower stub trailing off falling climber
        const lowEndX = lerp(cx, px, prog * 0.72) - Math.sin(prog * 16) * 14 * s;
        const lowEndY = lerp(cy, py, prog * 0.72);
        c.beginPath();
        c.moveTo(px, py);
        c.quadraticCurveTo((px + lowEndX) * 0.5 - 10 * s, (py + lowEndY) * 0.5, lowEndX, lowEndY);
        c.stroke();

        // Crisp white X-slash flash right at cut point
        if (prog < 0.36) {
          const slashScale = (1 - prog / 0.36) * 18 * s;
          c.strokeStyle = PAL.white;
          c.lineWidth = 3 * s;
          c.beginPath();
          c.moveTo(cx - slashScale, cy - slashScale * 0.6);
          c.lineTo(cx + slashScale, cy + slashScale * 0.6);
          c.moveTo(cx - slashScale * 0.6, cy + slashScale);
          c.lineTo(cx + slashScale * 0.6, cy - slashScale);
          c.stroke();
        }
        c.restore();
      }
    }

    function drawClimber(p) {
      const s = viewMap.scale;
      const camY = state.camY;
      const rx = ctx.smoothNet('p' + p.id + 'x', p.x, 7.2, 200);
      const ry = ctx.smoothNet('p' + p.id + 'y', p.y, 7.2, 200);
      const sx = toX(rx);
      const sy = toY(ry, camY);

      // Vine rescue hoist line when respawning after falling off camera
      if (p.respawnTimer > 0) {
        c.save();
        c.strokeStyle = PAL.jungleBright;
        c.lineWidth = 3.2 * s;
        c.setLineDash([6 * s, 4 * s]);
        c.beginPath();
        c.moveTo(sx, sy - 26 * s);
        c.lineTo(sx, Math.max(0, sy - 240 * s));
        c.stroke();
        c.restore();
      }

      // Fluttering scarf ribbon behind climber
      c.save();
      c.strokeStyle = p.lightColor;
      c.lineWidth = 5 * s;
      c.lineCap = 'round';
      c.lineJoin = 'round';
      c.beginPath();
      for (let i = 0; i < p.scarf.length; i++) {
        const node = p.scarf[i];
        const nx = toX(node.x);
        const ny = toY(node.y, camY);
        if (i === 0) c.moveTo(nx, ny);
        else c.lineTo(nx, ny);
      }
      c.stroke();
      c.restore();

      c.save();
      c.translate(sx, sy - 15 * s);
      if (p.respawnTimer > 0) {
        c.globalAlpha = 0.72;
      } else if (p.invulnTimer > 0 && Math.floor(state.time * 18) % 2 === 0) {
        c.globalAlpha = 0.65;
      }

      // Dynamic swing/flight body lean
      let lean = clamp(p.vx * 0.00055, -0.42, 0.42);
      if (p.attached && p.anchor) {
        const ang = Math.atan2(p.anchor.x - p.x, p.anchor.y - p.y);
        lean = clamp(ang * 0.48, -0.52, 0.52);
      }
      c.rotate(lean);

      // Legs (kicking while pumping swing or walking on dock)
      const kick = p.grounded
        ? Math.sin(p.walkCycle) * 5 * s
        : clamp(p.vx * 0.012, -7, 7) * s;
      c.strokeStyle = PAL.ink;
      c.lineWidth = 4.6 * s;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(-4 * s, 6 * s);
      c.lineTo(-6 * s - kick, 15 * s);
      c.moveTo(4 * s, 6 * s);
      c.lineTo(6 * s + kick, 15 * s);
      c.stroke();

      // Torso jacket with crisp dark outline
      drawRoundRect(-9.5 * s, -8 * s, 19 * s, 16 * s, 6 * s);
      c.fillStyle = p.mainColor;
      c.fill();
      c.strokeStyle = PAL.ink;
      c.lineWidth = 2.2 * s;
      c.stroke();

      // Hip throwing dagger glint when knife cooldown is ready!
      if (p.knifeCd <= 0) {
        const hx = -p.facing * 9 * s;
        c.strokeStyle = PAL.mistPure;
        c.lineWidth = 2.4 * s;
        c.beginPath();
        c.moveTo(hx, 1 * s);
        c.lineTo(hx - p.facing * 6 * s, 8 * s);
        c.stroke();
        if (p.knifeReadyFlash > 0) {
          const r = (1 - p.knifeReadyFlash / 0.45) * 14 * s;
          c.strokeStyle = PAL.amberBright;
          c.lineWidth = 2 * s;
          c.beginPath();
          c.arc(hx, 3 * s, r, 0, Math.PI * 2);
          c.stroke();
        }
      }

      // Grapple arm pointing up toward anchor or aim ray
      const armAng = p.attached && p.anchor
        ? Math.atan2(p.anchor.x - p.x, p.anchor.y - (p.y + 16)) - lean
        : Math.atan2(p.aimDirX, p.aimDirY) - lean;
      c.strokeStyle = p.brightColor;
      c.lineWidth = 4.2 * s;
      c.beginPath();
      c.moveTo(p.facing * 5 * s, -4 * s);
      c.lineTo(p.facing * 5 * s + Math.sin(armAng) * 12 * s, -4 * s - Math.cos(armAng) * 12 * s);
      c.stroke();

      // Head & tropical explorer pith helmet
      c.fillStyle = '#fde68a';
      c.beginPath();
      c.arc(0, -14 * s, 7 * s, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = PAL.ink;
      c.lineWidth = 1.8 * s;
      c.stroke();

      // Eyes in facing direction
      c.fillStyle = PAL.ink;
      c.beginPath();
      c.arc(p.facing * 3.2 * s, -13.5 * s, 1.4 * s, 0, Math.PI * 2);
      c.fill();

      // Explorer helmet dome + brim in player color
      c.fillStyle = p.brightColor;
      c.beginPath();
      c.arc(0, -16.5 * s, 7.6 * s, Math.PI, Math.PI * 2);
      c.fill();
      c.strokeStyle = PAL.ink;
      c.lineWidth = 1.6 * s;
      c.stroke();

      c.strokeStyle = p.lightColor;
      c.lineWidth = 2.4 * s;
      c.beginPath();
      c.moveTo(-10 * s, -16 * s);
      c.lineTo(10 * s, -16 * s);
      c.stroke();

      c.restore();

      // Orbiting golden dizzy stars when stunned by a direct knife hit
      if (p.stunTimer > 0) {
        for (let k = 0; k < 3; k++) {
          const ang = state.time * 9 + (k * Math.PI * 2) / 3;
          const stx = sx + Math.cos(ang) * 15 * s;
          const sty = sy - 38 * s + Math.sin(ang) * 4.5 * s;
          c.fillStyle = PAL.amberBright;
          c.beginPath();
          c.arc(stx, sty, 3.2 * s, 0, Math.PI * 2);
          c.fill();
        }
      }

      // Compact floating player tag & knife cooldown mini-arc above climber
      const tagY = sy - 46 * s;
      c.save();
      c.font = `900 ${Math.max(10, Math.round(11 * s))}px "PingFang SC", system-ui, sans-serif`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.lineWidth = 3.2;
      c.strokeStyle = 'rgba(7, 36, 20, 0.9)';
      const tagLabel = p.respawnTimer > 0 ? `P${p.id} 重登` : `P${p.id}`;
      c.strokeText(tagLabel, sx, tagY);
      c.fillStyle = p.lightColor;
      c.fillText(tagLabel, sx, tagY);

      if (p.knifeCd > 0) {
        const readyFrac = 1 - p.knifeCd / KNIFE_CD;
        c.strokeStyle = 'rgba(255,255,255,0.28)';
        c.lineWidth = 2 * s;
        c.beginPath();
        c.arc(sx + 16 * s, tagY, 4.8 * s, 0, Math.PI * 2);
        c.stroke();
        c.strokeStyle = PAL.amberBright;
        c.beginPath();
        c.arc(sx + 16 * s, tagY, 4.8 * s, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * readyFrac);
        c.stroke();
      }
      c.restore();
    }

    function drawKnivesAndEffects() {
      const s = viewMap.scale;
      const camY = state.camY;

      // Thrown spinning knives with gleaming ribbon trails
      for (const k of state.knives) {
        if (k.trail.length > 1) {
          c.save();
          for (let i = 1; i < k.trail.length; i++) {
            const t0 = k.trail[i - 1];
            const t1 = k.trail[i];
            c.strokeStyle = k.lightColor;
            c.globalAlpha = (i / k.trail.length) * 0.65;
            c.lineWidth = (i / k.trail.length) * 5 * s;
            c.lineCap = 'round';
            c.beginPath();
            c.moveTo(toX(t0.x), toY(t0.y, camY));
            c.lineTo(toX(t1.x), toY(t1.y, camY));
            c.stroke();
          }
          c.restore();
        }

        const kx = toX(k.x);
        const ky = toY(k.y, camY);
        c.save();
        c.translate(kx, ky);
        c.rotate(k.spin);

        // Spinning steel blade + player-colored hilt
        c.fillStyle = PAL.white;
        c.strokeStyle = PAL.ink;
        c.lineWidth = 1.6 * s;
        c.beginPath();
        c.moveTo(15 * s, 0);
        c.lineTo(-3 * s, -4.5 * s);
        c.lineTo(-3 * s, 4.5 * s);
        c.closePath();
        c.fill();
        c.stroke();

        c.fillStyle = k.color;
        c.fillRect(-11 * s, -2.5 * s, 8 * s, 5 * s);
        c.fillStyle = PAL.amberBright;
        c.fillRect(-4 * s, -6 * s, 2.5 * s, 12 * s);
        c.restore();
      }

      // Celebratory summit parrots
      for (const pr of state.parrots) {
        const px = toX(pr.wx);
        const py = toY(pr.wy, camY);
        const dir = pr.vx >= 0 ? 1 : -1;
        const flap = Math.sin(pr.flapPhase) * 11 * s;
        c.save();
        c.translate(px, py);
        c.scale(dir, 1);

        c.fillStyle = pr.bodyColor;
        c.beginPath();
        c.ellipse(0, 0, 10 * s, 5 * s, -0.15, 0, Math.PI * 2);
        c.fill();
        c.beginPath();
        c.moveTo(-8 * s, 1 * s);
        c.lineTo(-22 * s, 5 * s);
        c.lineTo(-10 * s, -2 * s);
        c.closePath();
        c.fill();

        c.fillStyle = pr.wingColor;
        c.beginPath();
        c.moveTo(-2 * s, -1 * s);
        c.lineTo(-7 * s, -4 * s - flap);
        c.lineTo(5 * s, -1 * s);
        c.closePath();
        c.fill();

        c.fillStyle = PAL.amberGlow;
        c.beginPath();
        c.arc(9 * s, -1 * s, 3 * s, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }

      // Sparks & leaf particles
      for (const pt of state.particles) {
        const alpha = clamp(pt.life / pt.maxLife, 0, 1);
        c.save();
        c.globalAlpha = alpha;
        c.fillStyle = pt.color;
        c.beginPath();
        c.arc(toX(pt.wx), toY(pt.wy, camY), pt.r * s, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }

      // Water splash droplets
      for (const sp of state.splashes) {
        const alpha = clamp(sp.life / sp.maxLife, 0, 1);
        c.save();
        c.globalAlpha = alpha * 0.85;
        c.fillStyle = PAL.waterFoam;
        c.beginPath();
        c.arc(toX(sp.wx), toY(sp.wy, camY), sp.r * s, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }

      // Big readable Chinese event callouts
      for (const co of state.callouts) {
        const alpha = clamp(co.life / Math.min(0.35, co.maxLife), 0, 1);
        const pop = co.life > co.maxLife - 0.12 ? 1.16 : 1;
        c.save();
        c.globalAlpha = alpha;
        c.translate(toX(co.wx), toY(co.wy, camY));
        c.scale(pop, pop);
        c.font = `900 ${Math.max(16, Math.round(20 * s))}px "PingFang SC", "Hiragino Sans GB", system-ui, sans-serif`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.lineWidth = 5;
        c.strokeStyle = 'rgba(7, 36, 20, 0.92)';
        c.strokeText(co.text, 0, 0);
        c.fillStyle = co.color;
        c.fillText(co.text, 0, 0);
        c.restore();
      }

      // Warning indicator at bottom edge if a player is close to falling off camera
      const warnThreshold = camY - viewMap.visH * 0.39;
      for (const p of [state.p1, state.p2]) {
        if (p.respawnTimer <= 0 && p.y < warnThreshold && p.y > 60 && state.phase === 'playing') {
          const sx = clamp(toX(p.x), 70, W - 70);
          const pulse = 0.55 + Math.sin(state.time * 16) * 0.35;
          c.save();
          c.globalAlpha = pulse;
          drawRoundRect(sx - 44, H - 62, 88, 22, 8);
          c.fillStyle = p.darkColor;
          c.fill();
          c.strokeStyle = p.lightColor;
          c.lineWidth = 1.5;
          c.stroke();
          c.fillStyle = PAL.white;
          c.font = '800 11px "PingFang SC", system-ui, sans-serif';
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.fillText(`⚠ P${p.id} 落后危险`, sx, H - 51);
          c.restore();
        }
      }
    }

    // ---- HUD: Scoreboard, Left Height Progress Bar, Tutorial Card, Controls Strip ----
    function drawHudAndOverlays() {
      // 1) Top Scoreboard Pill (clamped strictly left of x = W - 196 so top-right x > W-190, y < 56 stays 100% EMPTY!)
      const pillW = Math.min(352, W - 216);
      if (pillW >= 200) {
        const idealX = (W - pillW) * 0.5;
        const px = Math.max(14, Math.min(idealX, W - 198 - pillW));
        const py = 10;
        const ph = 40;

        c.save();
        drawRoundRect(px, py, pillW, ph, 12);
        c.fillStyle = 'rgba(7, 36, 20, 0.82)';
        c.fill();
        c.strokeStyle = 'rgba(245, 158, 11, 0.65)';
        c.lineWidth = 1.5;
        c.stroke();

        const mid = px + pillW * 0.5;
        c.textBaseline = 'middle';

        // P1 score + knife indicator
        c.textAlign = 'left';
        c.fillStyle = PAL.p1Light;
        c.font = '900 13px "PingFang SC", system-ui, sans-serif';
        const p1KnifeStr = state.p1.knifeCd <= 0 ? '🗡就绪' : `${state.p1.knifeCd.toFixed(1)}s`;
        c.fillText(`P1 ${p1KnifeStr}`, px + 12, py + ph * 0.5);

        // Center Score
        c.textAlign = 'center';
        c.fillStyle = PAL.amberGlow;
        c.font = '900 18px "PingFang SC", system-ui, sans-serif';
        c.fillText(`${state.p1.score}  :  ${state.p2.score}`, mid, py + 15);
        c.fillStyle = PAL.mistSoft;
        c.font = '700 10px "PingFang SC", system-ui, sans-serif';
        c.fillText(`先得 ${getTargetScore()} 分 · 第 ${state.round} 局`, mid, py + 31);

        // P2 score + knife indicator
        c.textAlign = 'right';
        c.fillStyle = PAL.p2Light;
        c.font = '900 13px "PingFang SC", system-ui, sans-serif';
        const p2KnifeStr = state.p2.knifeCd <= 0 ? '🗡就绪' : `${state.p2.knifeCd.toFixed(1)}s`;
        c.fillText(`${p2KnifeStr} P2`, px + pillW - 12, py + ph * 0.5);
        c.restore();
      }

      // 2) Left-Side Summit Height Progress Bar
      const barX = 24;
      const barTop = 74;
      const barBot = H - 54;
      const barH = Math.max(140, barBot - barTop);

      c.save();
      drawRoundRect(barX - 11, barTop - 20, 34, barH + 34, 11);
      c.fillStyle = 'rgba(7, 36, 20, 0.72)';
      c.fill();
      c.strokeStyle = 'rgba(231, 245, 236, 0.25)';
      c.lineWidth = 1.2;
      c.stroke();

      // Track line & ticks
      c.strokeStyle = 'rgba(231, 245, 236, 0.3)';
      c.lineWidth = 4;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(barX + 6, barBot);
      c.lineTo(barX + 6, barTop);
      c.stroke();

      for (let i = 0; i <= 4; i++) {
        const ty = lerp(barBot, barTop, i / 4);
        c.strokeStyle = 'rgba(231, 245, 236, 0.45)';
        c.lineWidth = 1.4;
        c.beginPath();
        c.moveTo(barX, ty);
        c.lineTo(barX + 12, ty);
        c.stroke();
      }

      // Mini golden summit flag at top of meter
      c.fillStyle = PAL.amberBright;
      c.font = '900 11px system-ui, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('🚩', barX + 7, barTop - 10);

      // P1 & P2 live height markers
      const drawMeterPin = (p, sideOffset) => {
        const frac = clamp(p.y / SUMMIT_Y, 0, 1);
        const my = lerp(barBot, barTop, frac);
        c.fillStyle = p.brightColor;
        c.strokeStyle = PAL.white;
        c.lineWidth = 1.5;
        c.beginPath();
        c.arc(barX + 6 + sideOffset, my, 5.5, 0, Math.PI * 2);
        c.fill();
        c.stroke();

        c.fillStyle = p.lightColor;
        c.font = '900 10px "PingFang SC", system-ui, sans-serif';
        c.textAlign = 'left';
        c.fillText(`${Math.round(frac * 100)}%`, barX + 27, my + sideOffset * 1.4);
      };
      drawMeterPin(state.p1, -3);
      drawMeterPin(state.p2, 3);
      c.restore();

      // 3) Non-blocking "玩法速览" Card on First Load (~3.5s, any key fades it out early)
      if (state.tutorialTimer > 0) {
        const alpha = clamp(state.tutorialTimer / 0.35, 0, 1);
        const cw = Math.min(470, W - 44);
        const ch = 158;
        const cx = (W - cw) * 0.5;
        const cy = Math.max(62, H * 0.14);

        c.save();
        c.globalAlpha = alpha * 0.94;
        drawRoundRect(cx, cy, cw, ch, 14);
        c.fillStyle = 'rgba(7, 36, 20, 0.86)';
        c.fill();
        c.strokeStyle = PAL.amber;
        c.lineWidth = 2;
        c.stroke();

        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillStyle = PAL.amberBright;
        c.font = '900 15px "PingFang SC", system-ui, sans-serif';
        c.fillText('🌴 玩法速览 · 抓钩攀登 & 飞刀断绳', cx + cw * 0.5, cy + 22);

        // Mini diagram icons row: [抓钩摆荡] -> [松钩甩跃] -> [飞刀断绳]
        const iconY = cy + 56;
        const cols = [cx + cw * 0.2, cx + cw * 0.5, cx + cw * 0.8];

        // Icon 1: Grapple ring + swing arc
        c.strokeStyle = PAL.amber;
        c.lineWidth = 2.5;
        c.beginPath();
        c.arc(cols[0], iconY - 11, 5, 0, Math.PI * 2);
        c.stroke();
        c.strokeStyle = PAL.mistLight;
        c.lineWidth = 1.8;
        c.beginPath();
        c.moveTo(cols[0], iconY - 6);
        c.lineTo(cols[0] - 10, iconY + 10);
        c.stroke();
        c.fillStyle = PAL.p1Bright;
        c.beginPath();
        c.arc(cols[0] - 10, iconY + 10, 4.5, 0, Math.PI * 2);
        c.fill();

        // Icon 2: Golden ring + upward fling arrow
        c.strokeStyle = PAL.amberBright;
        c.lineWidth = 2.5;
        c.beginPath();
        c.arc(cols[1] - 8, iconY + 4, 5.5, 0, Math.PI * 2);
        c.stroke();
        c.strokeStyle = PAL.jungleLime;
        c.lineWidth = 2.2;
        c.beginPath();
        c.moveTo(cols[1] - 1, iconY + 10);
        c.quadraticCurveTo(cols[1] + 6, iconY - 2, cols[1] + 13, iconY - 12);
        c.lineTo(cols[1] + 7, iconY - 11);
        c.moveTo(cols[1] + 13, iconY - 12);
        c.lineTo(cols[1] + 13, iconY - 5);
        c.stroke();

        // Icon 3: Knife slicing opponent's rope
        c.strokeStyle = PAL.amber;
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(cols[2] + 8, iconY - 12);
        c.lineTo(cols[2] + 3, iconY - 2);
        c.moveTo(cols[2] + 1, iconY + 4);
        c.lineTo(cols[2] - 4, iconY + 13);
        c.stroke();
        c.strokeStyle = PAL.white;
        c.lineWidth = 2.4;
        c.beginPath();
        c.moveTo(cols[2] - 13, iconY + 1);
        c.lineTo(cols[2] + 11, iconY + 1);
        c.stroke();

        // 3 concise Chinese rule lines
        c.fillStyle = PAL.mistPure;
        c.font = '700 12px "PingFang SC", system-ui, sans-serif';
        c.fillText('① W / I 抓钩挂环(按住可收绳)，A/D 与 J/L 摆荡蓄力，S / K 松钩冲天甩跃!', cx + cw * 0.5, cy + 90);
        c.fillStyle = PAL.amberGlow;
        c.fillText('② 抢占【金环】松钩强力冲刺；小心【翠绿苔环】挂住 1.5 秒即崩裂!', cx + cw * 0.5, cy + 113);
        c.fillStyle = PAL.jungleLime;
        c.fillText('③ F / O 投掷飞刀：划过对手绳索直接【断绳坠落】，命中身体短暂眩晕!', cx + cw * 0.5, cy + 136);
        c.restore();
      }

      // 4) Round Intro / Round Over Center Banner
      if (state.phase === 'roundIntro') {
        drawBanner(`第 ${state.round} 局 · 预备攀登!`, '抢先触碰 4000m 峰顶金旗', PAL.amberBright);
      } else if (state.phase === 'roundOver') {
        const winCol = state.roundWinner === 1 ? PAL.p1Light : PAL.p2Light;
        drawBanner(state.bannerTitle, state.bannerSub, winCol);
      }

      // 5) Slim Persistent Bottom Controls Strip
      const stripH = 26;
      const stripW = Math.min(780, W - 24);
      const stripX = (W - stripW) * 0.5;
      const stripY = H - stripH - 6;

      c.save();
      drawRoundRect(stripX, stripY, stripW, stripH, 8);
      c.fillStyle = 'rgba(7, 36, 20, 0.78)';
      c.fill();
      c.strokeStyle = 'rgba(231, 245, 236, 0.2)';
      c.lineWidth = 1;
      c.stroke();

      c.fillStyle = PAL.mistLight;
      c.font = `700 ${W < 700 ? 10 : 11.5}px "PingFang SC", system-ui, sans-serif`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(
        'P1: A/D调整摆荡 · W发射抓钩 · S松钩 · F飞刀断绳 ｜ P2: J/L · I · K · O',
        W * 0.5,
        stripY + stripH * 0.5
      );
      c.restore();

      // 6) Match-Over Summary Modal
      if (state.phase === 'matchover') {
        drawMatchOverModal();
      }
    }

    function drawBanner(title, sub, accentColor) {
      const bw = Math.min(430, W - 48);
      const bh = 78;
      const bx = (W - bw) * 0.5;
      const by = H * 0.24;

      c.save();
      drawRoundRect(bx, by, bw, bh, 14);
      c.fillStyle = 'rgba(7, 36, 20, 0.86)';
      c.fill();
      c.strokeStyle = accentColor;
      c.lineWidth = 2.2;
      c.stroke();

      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = accentColor;
      c.font = '900 21px "PingFang SC", system-ui, sans-serif';
      c.fillText(title, W * 0.5, by + 29);

      c.fillStyle = PAL.mistLight;
      c.font = '700 13px "PingFang SC", system-ui, sans-serif';
      c.fillText(sub, W * 0.5, by + 56);
      c.restore();
    }

    function drawMatchOverModal() {
      c.save();
      c.fillStyle = 'rgba(4, 20, 11, 0.66)';
      c.fillRect(0, 0, W, H);

      const cw = Math.min(446, W - 32);
      const ch = 332;
      const cx = (W - cw) * 0.5;
      const cy = (H - ch) * 0.5;
      const winP1 = state.matchWinner === 1;
      const winColor = winP1 ? PAL.p1Main : PAL.p2Main;
      const winLight = winP1 ? PAL.p1Light : PAL.p2Light;
      const winTitle = winP1 ? 'P1 绯红探险家 制霸雨林之巅!' : 'P2 蔚蓝探险家 制霸雨林之巅!';

      c.shadowColor = 'rgba(0, 0, 0, 0.45)';
      c.shadowBlur = 28;
      drawRoundRect(cx, cy, cw, ch, 16);
      c.fillStyle = '#0c2e19';
      c.fill();
      c.shadowColor = 'transparent';
      c.strokeStyle = PAL.amberBright;
      c.lineWidth = 2.8;
      c.stroke();

      drawRoundRect(cx + 8, cy + 8, cw - 16, ch - 16, 12);
      c.strokeStyle = 'rgba(251, 191, 36, 0.32)';
      c.lineWidth = 1.2;
      c.stroke();

      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = PAL.amberBright;
      c.font = '900 13px "PingFang SC", system-ui, sans-serif';
      c.fillText('🌴 热带雨林瀑布 · 抓钩攀峰总冠军 🌴', W * 0.5, cy + 34);

      c.fillStyle = winLight;
      c.font = '900 22px "PingFang SC", system-ui, sans-serif';
      c.fillText(winTitle, W * 0.5, cy + 70);

      c.fillStyle = PAL.white;
      c.font = '900 36px system-ui, sans-serif';
      c.fillText(`${state.p1.score}  :  ${state.p2.score}`, W * 0.5, cy + 114);

      // Per-player mechanic stats box
      drawRoundRect(cx + 22, cy + 144, cw - 44, 102, 10);
      c.fillStyle = 'rgba(7, 36, 20, 0.78)';
      c.fill();
      c.strokeStyle = 'rgba(231, 245, 236, 0.2)';
      c.lineWidth = 1;
      c.stroke();

      c.fillStyle = PAL.mistLight;
      c.font = '700 12.5px "PingFang SC", system-ui, sans-serif';
      c.fillText(`✂️ 飞刀断绳:  P1 ${state.p1.cuts} 次   ｜   P2 ${state.p2.cuts} 次`, W * 0.5, cy + 166);
      c.fillText(`💫 飞刀眩晕:  P1 ${state.p1.hits} 次   ｜   P2 ${state.p2.hits} 次`, W * 0.5, cy + 190);
      c.fillText(`✨ 金环冲刺:  P1 ${state.p1.goldBoosts} 次   ｜   P2 ${state.p2.goldBoosts} 次`, W * 0.5, cy + 214);
      const bestStr = state.bestClimbTime !== null ? `${state.bestClimbTime.toFixed(1)} 秒` : '--';
      c.fillStyle = PAL.amberGlow;
      c.font = '700 11.5px "PingFang SC", system-ui, sans-serif';
      c.fillText(`⏱ 本场最快登顶纪录: ${bestStr}`, W * 0.5, cy + 234);

      // Clickable "再来一局" rematch button
      const bw = 216;
      const bh = 44;
      const bx = W * 0.5 - bw * 0.5;
      const by = cy + ch - 62;
      rematchRect = { x: bx, y: by, w: bw, h: bh };

      drawRoundRect(bx, by, bw, bh, 11);
      c.fillStyle = winColor;
      c.fill();
      c.strokeStyle = PAL.amberBright;
      c.lineWidth = 1.8;
      c.stroke();

      c.fillStyle = PAL.white;
      c.font = '900 15px "PingFang SC", system-ui, sans-serif';
      c.fillText('再来一局 (空格 / 回车)', W * 0.5, by + bh * 0.5);
      c.restore();
    }

    function render() {
      if (ctx.isHeadlessFastForward?.()) return;
      c.save();
      if (state.shake > 0.1) {
        const t = state.time || 0;
        c.translate(Math.sin(t * 97.3) * 0.5 * state.shake, Math.cos(t * 113.7) * 0.5 * state.shake);
      }
      drawRainforestBackdrop();
      drawCliffAndWaterfall();
      drawAnchors();
      drawSeveredRopes();
      drawAimPreviewAndRope(state.p1);
      drawAimPreviewAndRope(state.p2);
      drawClimber(state.p1);
      drawClimber(state.p2);
      drawKnivesAndEffects();
      drawHudAndOverlays();
      c.restore();
    }

    // ---- Input Handling (ONLY ctx.onKey + strictly 5 keys per player) ----
    const PREVENT_CODES = new Set(['Space', 'Enter', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
    const GAMEPLAY_KEYS = new Set([
      'KeyW',
      'KeyA',
      'KeyS',
      'KeyD',
      'KeyF',
      'ArrowUp',
      'ArrowLeft',
      'ArrowDown',
      'ArrowRight',
      'Enter',
    ]);

    ctx.onKey((e) => {
      if (PREVENT_CODES.has(e.code)) e.preventDefault?.();
      if (GAMEPLAY_KEYS.has(e.code)) {
        heldKeys.add(e.code);
      }
      if (e.repeat) return;

      // Any key dismisses the non-blocking tutorial card early
      if (state && state.tutorialTimer > 0.32) {
        state.tutorialTimer = 0.32;
      }

      if (!state) return;

      if (state.phase === 'matchover') {
        if (state.matchOverLock <= 0 && (e.code === 'Space' || e.code === 'Enter')) {
          resetMatch();
        }
        return;
      }

      // Immediate facing updates on directional press
      if (e.code === 'KeyA') state.p1.facing = -1;
      else if (e.code === 'KeyD') state.p1.facing = 1;
      else if (e.code === 'ArrowLeft') state.p2.facing = -1;
      else if (e.code === 'ArrowRight') state.p2.facing = 1;

      if (state.phase === 'roundIntro' && state.introTimer < 0.24) {
        if (e.code === 'KeyW') state.p1.grappleBuffer = 0.26;
        else if (e.code === 'ArrowUp') state.p2.grappleBuffer = 0.26;
      }

      if (state.phase === 'playing') {
        // P1 discrete actions (W grapple, S release, F throw knife)
        if (e.code === 'KeyW') queueGrapple(state.p1);
        else if (e.code === 'KeyS') releaseGrapple(state.p1);
        else if (e.code === 'KeyF') throwKnife(state.p1, state.p2);
        // P2 discrete actions (ArrowUp grapple, ArrowDown release, Enter throw knife)
        else if (e.code === 'ArrowUp') queueGrapple(state.p2);
        else if (e.code === 'ArrowDown') releaseGrapple(state.p2);
        else if (e.code === 'Enter') throwKnife(state.p2, state.p1);
      }
    }, 'keydown');

    ctx.onKey((e) => {
      heldKeys.delete(e.code);
    }, 'keyup');

    const onPointerDown = (e) => {
      if (!state || state.phase !== 'matchover' || state.matchOverLock > 0) return;
      const rect = view.canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const px = (e.clientX - rect.left) * (W / rect.width);
      const py = (e.clientY - rect.top) * (H / rect.height);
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

    resetMatch();

    ctx.raf((dt) => {
      update(dt);
      render();
    });

    return {
      destroy() {
        heldKeys.clear();
      },
      restart() {
        resetMatch();
      },
    };
  },
};
