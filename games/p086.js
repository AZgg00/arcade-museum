// p086 (#194) - 微生物吞噬·喷射推进 (Petri Dish Osmos)
// Visual Style: 显微镜生物荧光培养皿 (自然与水彩 / Microscope Bioluminescence)
// Palette: ['#03131a', '#34d399', '#f472b6']
// Core Innovation: Conservation-of-momentum Osmos propulsion — every thrust ejects your own
// cell mass backward as edible droplets. Chasing shrinks you; patience & orbital drift grow you.

export default {
  id: 'p086',
  mount(container, ctx) {
    const { clamp, lerp, dist, createSeededRng, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;

    // ---- Bioluminescent Microscope Palette ----
    const PAL = {
      abyss: '#03131a',
      barrel: '#01080c',
      agarDeep: '#041b24',
      agarMid: '#072836',
      agarGlow: '#0b394c',
      rimDark: '#0d3b4c',
      rimBrass: '#236c82',
      rimHighlight: '#67e8f9',
      gridLine: 'rgba(103, 232, 249, 0.075)',
      p1: '#34d399',
      p1Core: '#d1fae5',
      p1Mid: '#10b981',
      p1Deep: '#047857',
      p2: '#f472b6',
      p2Core: '#fce7f3',
      p2Mid: '#ec4899',
      p2Deep: '#be185d',
      edibleBlue: '#38bdf8',
      ediblePale: '#bae6fd',
      equalAmber: '#fbbf24',
      dangerRed: '#f87171',
      antiCore: '#ef4444',
      antiEdge: '#fecaca',
      antiVoid: '#450a0a',
      repulsor: '#a855f7',
      repulsorCore: '#f3e8ff',
      repulsorDeep: '#6b21a8',
      moteAqua: '#5eead4',
      moteCyan: '#67e8f9',
      white: '#f8fafc',
      textDim: '#94a3b8',
    };

    // ---- Rules & Physics Constants ----
    const DEFAULT_TARGET = 3;
    function getTargetScore() {
      const cfg = ctx.getCustomScoreConfig?.();
      return cfg && cfg.targetScore > 0 ? cfg.targetScore : DEFAULT_TARGET;
    }

    const WORLD_R = 480;
    const ROUND_DURATION = 60;
    const START_MASS = 100;
    const MIN_ALIVE_MASS = 12;
    const MIN_THRUST_MASS = 13.5;
    const MIN_DASH_MASS = 19;
    const R_SCALE = 2.58; // mass 100 -> radius 25.8 logical units
    const EJECT_RATE = 10; // ~10 droplets/sec while thrusting
    const EJECT_COST_RATIO = 0.004; // 0.4% mass per droplet
    const DASH_COST_RATIO = 0.06; // 6% mass per dash chunk
    const DASH_CD = 1.5; // 1.5s cooldown
    const PLAYER_DRAG = 0.31; // very low space-like microfluidic drag
    const MOTE_DRAG = 0.55;
    const MAX_PLAYER_SPEED = 450;
    const MAX_MOTE_SPEED = 360;
    const FIXED_DT = 1 / 120;

    function massToRadius(m) {
      return Math.sqrt(Math.max(0.25, m)) * R_SCALE;
    }

    // ---- Viewport Logical Projection ----
    const viewMap = { cx: W * 0.5, cy: H * 0.5, scale: 1 };
    function computeViewMap() {
      const topSafe = 60;
      const botSafe = 34;
      const availW = Math.max(200, W - 24);
      const availH = Math.max(180, H - topSafe - botSafe);
      // 480 * 2 + 56 rim padding = 1016 logical diameter
      viewMap.scale = Math.min(availW, availH) / 1016;
      viewMap.cx = W * 0.5;
      viewMap.cy = topSafe + availH * 0.5;
    }
    function sx(lx) {
      return viewMap.cx + lx * viewMap.scale;
    }
    function sy(ly) {
      return viewMap.cy + ly * viewMap.scale;
    }
    function sr(lr) {
      return lr * viewMap.scale;
    }

    // ---- Input Tracking ----
    const heldKeys = new Set();
    const PREVENT_CODES = new Set([
      'Space',
      'Enter',
      'ArrowUp',
      'ArrowDown',
      'ArrowLeft',
      'ArrowRight',
    ]);

    // ---- Ambient Bokeh Background Spores (Screen/Logical Parallax) ----
    let bgSpores = [];
    function initBgSpores() {
      const rng = createSeededRng(194086);
      bgSpores = [];
      for (let i = 0; i < 46; i++) {
        const ang = rng() * Math.PI * 2;
        const rad = Math.sqrt(rng()) * (WORLD_R * 1.18);
        bgSpores.push({
          x: Math.cos(ang) * rad,
          y: Math.sin(ang) * rad,
          r: 2.5 + rng() * 11,
          vx: (rng() - 0.5) * 9,
          vy: (rng() - 0.5) * 9,
          alpha: 0.035 + rng() * 0.085,
          phase: rng() * Math.PI * 2,
          hueShift: rng() > 0.5 ? PAL.moteCyan : PAL.p1,
        });
      }
    }

    // ---- Audio Synthesis (Microfluidic & Bioluminescent SFX) ----
    let hasInteracted = false;
    let slurpSoundCooldown = 0;
    let antiSoundCooldown = 0;
    let ambientHumTimer = 1.6;

    function playBubbleEject(mass, pitchJitter = 0) {
      const base = clamp(500 - mass * 0.95 + pitchJitter * 55, 195, 560);
      ctx.audio.playTone(base, 0.052, 'sine', 0.075, base * 1.58);
    }

    function playDashBurst(mass) {
      const base = clamp(210 - mass * 0.35, 115, 230);
      ctx.audio.playNoise(0.13, 0.17, 220, 1750);
      ctx.audio.playTone(base, 0.16, 'sine', 0.24, base * 2.45);
      ctx.setTimeout(() => {
        ctx.audio.playTone(base * 2.2, 0.075, 'triangle', 0.12, base * 3.4);
      }, 42);
    }

    function playSlurpTick(bigMass, smallMass) {
      if (slurpSoundCooldown > 0) return;
      slurpSoundCooldown = 0.085;
      const ratio = clamp(1 - smallMass / Math.max(1, bigMass), 0, 1);
      const f = clamp(290 + ratio * 310, 260, 680);
      ctx.audio.playTone(f, 0.07, 'sine', 0.095, f * 1.36);
    }

    function playAbsorbPop(gainedMass, isPlayerKill = false) {
      if (isPlayerKill) {
        ctx.audio.playNoise(0.18, 0.26, 160, 2400);
        ctx.audio.playTone(190, 0.22, 'triangle', 0.3, 580);
        ctx.setTimeout(() => ctx.audio.playTone(587, 0.2, 'sine', 0.25, 880), 65);
        ctx.setTimeout(() => ctx.audio.playTone(880, 0.26, 'sine', 0.22, 1174), 130);
        return;
      }
      const f = clamp(580 - gainedMass * 4.5, 240, 560);
      ctx.audio.playTone(f, 0.085, 'sine', 0.16, f * 1.65);
    }

    function playAntiBurn() {
      if (antiSoundCooldown > 0) return;
      antiSoundCooldown = 0.12;
      ctx.audio.playNoise(0.085, 0.17, 1700, 6200);
      ctx.audio.playTone(350, 0.085, 'sawtooth', 0.11, 145);
    }

    function playRepulsorPulse() {
      ctx.audio.playTone(235, 0.26, 'sine', 0.13, 98);
      ctx.audio.playTone(705, 0.2, 'triangle', 0.075, 340);
    }

    function playWallBounce(speed) {
      const vol = clamp(speed / 420, 0.04, 0.15);
      ctx.audio.playTone(185, 0.08, 'sine', vol, 125);
    }

    function playLeadSwap() {
      ctx.audio.playTone(523.25, 0.09, 'triangle', 0.16, 659.25);
      ctx.setTimeout(() => ctx.audio.playTone(783.99, 0.14, 'sine', 0.16), 60);
    }

    function playAmbientMicroscopeHum() {
      if (!hasInteracted) return;
      ctx.audio.playTone(58, 0.85, 'sine', 0.022, 61);
      ctx.audio.playTone(116, 0.75, 'sine', 0.01, 114);
    }

    // ---- Entities & Visual FX Containers ----
    let state = null;
    let motes = [];
    let particles = [];
    let ripples = [];
    let drainLinks = [];
    let callouts = [];
    let rematchRect = { x: 0, y: 0, w: 0, h: 0 };
    let nextEntityId = 1;
    let lastHudStr = '';
    let tutorialShownOnce = false;

    function createOrganelles(count, seedBase) {
      const rng = createSeededRng(seedBase);
      const list = [];
      for (let i = 0; i < count; i++) {
        list.push({
          ang: (i / count) * Math.PI * 2 + rng() * 0.7,
          distFrac: 0.34 + rng() * 0.34,
          sizeFrac: 0.09 + rng() * 0.08,
          orbitSpd: (rng() > 0.5 ? 1 : -1) * (0.35 + rng() * 0.55),
          ox: 0,
          oy: 0,
        });
      }
      return list;
    }

    function makePlayer(id, startX, startY, dirX, name, mainCol, coreCol, midCol, deepCol) {
      return {
        id,
        isPlayer: true,
        name,
        x: startX,
        y: startY,
        vx: 0,
        vy: 0,
        mass: START_MASS,
        r: massToRadius(START_MASS),
        alive: true,
        mainCol,
        coreCol,
        midCol,
        deepCol,
        lastDirX: dirX,
        lastDirY: 0,
        thrustX: 0,
        thrustY: 0,
        isThrusting: false,
        ejectAccum: 0,
        dashCd: 0,
        // Membrane deformation & juice
        wobblePhase: id * 1.9,
        squashAng: 0,
        squashAmt: 0,
        squashVel: 0,
        eatFlash: 0,
        hurtFlash: 0,
        beingDrained: 0,
        lowMassWarnCd: 0,
        antiCalloutCd: 0,
        repulseCalloutCd: 0,
        milestoneTier: 1, // 1: base, 2: >=150%, 3: >=200%, 4: >=260%
        organelles: createOrganelles(5, id * 7717),
        // Match & Round Stats
        score: 0,
        peakMass: START_MASS,
        cellsEaten: 0,
        massEjected: 0,
        dashesUsed: 0,
      };
    }

    function spawnMote(opts) {
      const m = opts.mass;
      motes.push({
        uid: nextEntityId++,
        type: opts.type || 'normal', // 'normal' | 'antimatter' | 'repulsor'
        x: opts.x,
        y: opts.y,
        vx: opts.vx || 0,
        vy: opts.vy || 0,
        baseSpd: opts.baseSpd ?? 12,
        driftAng: opts.driftAng ?? Math.random() * Math.PI * 2,
        driftTurn: opts.driftTurn ?? (Math.random() - 0.5) * 0.8,
        mass: m,
        r: massToRadius(m),
        alive: true,
        wobblePhase: Math.random() * Math.PI * 2,
        wobbleSpd: 1.8 + Math.random() * 1.6,
        ownerIgnoreId: opts.ownerIgnoreId || 0,
        ownerIgnoreTimer: opts.ownerIgnoreTimer || 0,
        pulseTimer: opts.pulseTimer ?? 1.4 + Math.random() * 1.8,
        pulsePeriod: opts.pulsePeriod ?? 3.1,
        chargeGlow: 0,
        eatFlash: 0,
      });
    }

    function addRipple(x, y, startR, endR, color, dur = 0.65, width = 2.4) {
      ripples.push({ x, y, startR, endR, color, life: dur, maxLife: dur, width });
    }

    function spawnParticles(x, y, count, color, speed = 150, sizeMin = 2, sizeMax = 5) {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = speed * (0.25 + Math.random() * 0.85);
        const life = 0.28 + Math.random() * 0.36;
        particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          r: sizeMin + Math.random() * (sizeMax - sizeMin),
          color,
          life,
          maxLife: life,
        });
      }
    }

    function addCallout(text, x, y, color = PAL.white, dur = 1.05, scale = 1) {
      callouts.push({
        text,
        x,
        y,
        vy: -28,
        color,
        life: dur,
        maxLife: dur,
        scale,
      });
    }

    // ---- Symmetric Tournament-Fair Petri Dish Ecosystem Seeding ----
    function populatePetriDish(roundNum) {
      motes = [];
      const rng = createSeededRng(8600 + roundNum * 313);
      const p1Start = { x: -235, y: 0 };
      const p2Start = { x: 235, y: 0 };

      function isSafeSpot(x, y, minPlayerDist, minOtherDist) {
        if (Math.hypot(x, y) > WORLD_R - 36) return false;
        if (dist(x, y, p1Start.x, p1Start.y) < minPlayerDist) return false;
        if (dist(x, y, p2Start.x, p2Start.y) < minPlayerDist) return false;
        for (let i = 0; i < motes.length; i++) {
          if (dist(x, y, motes[i].x, motes[i].y) < minOtherDist + motes[i].r) return false;
        }
        return true;
      }

      // 1. Repulsor purple cells (2 symmetric + 1 center-ish or 2 orbital)
      const repY = 148 + (roundNum % 2) * 28;
      const repX = (roundNum % 2 === 0 ? 1 : -1) * 44;
      const repulsorCoords = [
        { x: repX, y: -repY, t: 1.5 },
        { x: -repX, y: repY, t: 1.5 },
      ];
      if (roundNum % 2 === 1) {
        repulsorCoords.push({ x: 0, y: 0, t: 2.4 });
      }
      for (const rc of repulsorCoords) {
        const ang = rng() * Math.PI * 2;
        spawnMote({
          type: 'repulsor',
          x: rc.x,
          y: rc.y,
          vx: Math.cos(ang) * 10,
          vy: Math.sin(ang) * 10,
          baseSpd: 10,
          mass: 34,
          pulseTimer: rc.t,
          pulsePeriod: 3.1,
        });
      }

      // 2. Anti-matter red motes (2 symmetric pairs = 4 red hazards)
      let antiPairs = 0;
      for (let tries = 0; tries < 80 && antiPairs < 2; tries++) {
        const ang = rng() * Math.PI;
        const rad = 115 + rng() * 275;
        const x = Math.cos(ang) * rad;
        const y = Math.sin(ang) * rad;
        if (!isSafeSpot(x, y, 125, 36)) continue;
        const m = 19 + rng() * 9;
        const vAng = rng() * Math.PI * 2;
        const spd = 14 + rng() * 12;
        spawnMote({
          type: 'antimatter',
          x,
          y,
          vx: Math.cos(vAng) * spd,
          vy: Math.sin(vAng) * spd,
          baseSpd: spd,
          mass: m,
        });
        spawnMote({
          type: 'antimatter',
          x: -x,
          y: -y,
          vx: -Math.cos(vAng) * spd,
          vy: -Math.sin(vAng) * spd,
          baseSpd: spd,
          mass: m,
        });
        antiPairs++;
      }

      // 3. Large Leviathan amoebas (initially RED danger > 100%, 2 symmetric pairs = 4)
      let bigPairs = 0;
      for (let tries = 0; tries < 90 && bigPairs < 2; tries++) {
        const ang = rng() * Math.PI;
        const rad = 120 + rng() * 250;
        const x = Math.cos(ang) * rad;
        const y = Math.sin(ang) * rad;
        if (!isSafeSpot(x, y, 145, 48)) continue;
        const m = 132 + rng() * 44;
        const vAng = rng() * Math.PI * 2;
        const spd = 8 + rng() * 7;
        spawnMote({
          type: 'normal',
          x,
          y,
          vx: Math.cos(vAng) * spd,
          vy: Math.sin(vAng) * spd,
          baseSpd: spd,
          mass: m,
        });
        spawnMote({
          type: 'normal',
          x: -x,
          y: -y,
          vx: -Math.cos(vAng) * spd,
          vy: -Math.sin(vAng) * spd,
          baseSpd: spd,
          mass: m,
        });
        bigPairs++;
      }

      // 4. Medium protozoa (mass 22..72, 5 symmetric pairs = 10)
      let medPairs = 0;
      for (let tries = 0; tries < 140 && medPairs < 5; tries++) {
        const ang = rng() * Math.PI;
        const rad = 75 + rng() * 350;
        const x = Math.cos(ang) * rad;
        const y = Math.sin(ang) * rad;
        if (!isSafeSpot(x, y, 92, 26)) continue;
        const m = 22 + rng() * 48;
        const vAng = rng() * Math.PI * 2;
        const spd = 11 + rng() * 12;
        spawnMote({
          type: 'normal',
          x,
          y,
          vx: Math.cos(vAng) * spd,
          vy: Math.sin(vAng) * spd,
          baseSpd: spd,
          mass: m,
        });
        spawnMote({
          type: 'normal',
          x: -x,
          y: -y,
          vx: -Math.cos(vAng) * spd,
          vy: -Math.sin(vAng) * spd,
          baseSpd: spd,
          mass: m,
        });
        medPairs++;
      }

      // 5. Small plankton nutrient motes (mass 4..16, 12 symmetric pairs = 24 -> ~44 total motes)
      let smallPairs = 0;
      for (let tries = 0; tries < 220 && smallPairs < 12; tries++) {
        const ang = rng() * Math.PI;
        const rad = 45 + rng() * 395;
        const x = Math.cos(ang) * rad;
        const y = Math.sin(ang) * rad;
        if (!isSafeSpot(x, y, 56, 14)) continue;
        const m = 4.2 + rng() * 11.5;
        const vAng = rng() * Math.PI * 2;
        const spd = 14 + rng() * 16;
        spawnMote({
          type: 'normal',
          x,
          y,
          vx: Math.cos(vAng) * spd,
          vy: Math.sin(vAng) * spd,
          baseSpd: spd,
          mass: m,
        });
        spawnMote({
          type: 'normal',
          x: -x,
          y: -y,
          vx: -Math.cos(vAng) * spd,
          vy: -Math.sin(vAng) * spd,
          baseSpd: spd,
          mass: m,
        });
        smallPairs++;
      }
    }

    // ---- HUD & Match State Management ----
    function updateHud(force = false) {
      if (!state) return;
      const secs = Math.max(0, Math.ceil(state.roundTimer));
      const tag = state.phase === 'overtime' ? '加时决胜' : `${secs}s`;
      const str = `P1 ${state.p1.score} : ${state.p2.score} P2 · 第${state.round}皿 ${tag} (先得${getTargetScore()}分)`;
      if (force || str !== lastHudStr) {
        lastHudStr = str;
        ctx.setHudInfo(str);
      }
    }

    function resetPlayerForRound(p, startX, startY, dirX) {
      p.x = startX;
      p.y = startY;
      p.vx = 0;
      p.vy = 0;
      p.mass = START_MASS;
      p.r = massToRadius(START_MASS);
      p.alive = true;
      p.lastDirX = dirX;
      p.lastDirY = 0;
      p.thrustX = 0;
      p.thrustY = 0;
      p.isThrusting = false;
      p.ejectAccum = 0;
      p.dashCd = 0;
      p.squashAmt = 0;
      p.squashVel = 0;
      p.eatFlash = 0;
      p.hurtFlash = 0;
      p.beingDrained = 0;
      p.lowMassWarnCd = 0;
      p.antiCalloutCd = 0;
      p.repulseCalloutCd = 0;
      p.milestoneTier = 1;
      for (const org of p.organelles) {
        org.ox = 0;
        org.oy = 0;
      }
    }

    function resetMatch() {
      heldKeys.clear();
      particles = [];
      ripples = [];
      drainLinks = [];
      callouts = [];
      lastHudStr = '';

      const p1 = makePlayer(
        1,
        -235,
        0,
        1,
        'P1 翠萤胞',
        PAL.p1,
        PAL.p1Core,
        PAL.p1Mid,
        PAL.p1Deep
      );
      const p2 = makePlayer(
        2,
        235,
        0,
        -1,
        'P2 绯光胞',
        PAL.p2,
        PAL.p2Core,
        PAL.p2Mid,
        PAL.p2Deep
      );

      state = {
        phase: 'fight', // 'fight' | 'overtime' | 'roundend' | 'matchover'
        round: 1,
        roundTimer: ROUND_DURATION,
        spawnGrace: 0.42,
        tutorialTimer: tutorialShownOnce ? 0 : 3.8,
        tutorialDismissing: false,
        roundEndTimer: 0,
        roundWinner: 0, // 0 draw, 1 P1, 2 P2
        roundTitle: '',
        roundSub: '',
        matchWinner: 0,
        leader: 0, // 0 tied, 1 P1 bigger, 2 P2 bigger
        hitStop: 0,
        shake: 0,
        physAccum: 0,
        sporeBudTimer: 1.8,
        lastCountdownTick: 11,
        time: 0,
        p1,
        p2,
      };
      tutorialShownOnce = true;

      populatePetriDish(1);
      computeViewMap();
      addRipple(-235, 0, 12, 82, PAL.p1, 0.7, 2.5);
      addRipple(235, 0, 12, 82, PAL.p2, 0.7, 2.5);

      ctx.reportState('playing');
      ctx.reportScore(0);
      updateHud(true);
      ctx.audio.sfx('bell', 'default');
    }

    function startNextRound() {
      particles = [];
      ripples = [];
      drainLinks = [];
      callouts = [];
      state.round += 1;
      state.phase = 'fight';
      state.roundTimer = ROUND_DURATION;
      state.spawnGrace = 0.45;
      state.roundWinner = 0;
      state.leader = 0;
      state.hitStop = 0;
      state.shake = 0;
      state.physAccum = 0;
      state.sporeBudTimer = 1.8;
      state.lastCountdownTick = 11;

      resetPlayerForRound(state.p1, -235, 0, 1);
      resetPlayerForRound(state.p2, 235, 0, -1);
      populatePetriDish(state.round);

      addRipple(-235, 0, 12, 86, PAL.p1, 0.7, 2.5);
      addRipple(235, 0, 12, 86, PAL.p2, 0.7, 2.5);
      addCallout(`第 ${state.round} 皿 · 吞噬开始!`, 0, -40, PAL.rimHighlight, 1.05, 1.15);
      updateHud(true);
      ctx.audio.sfx('bell', 'default');
    }

    function finishRound(winnerId, title, subtitle) {
      if (state.phase !== 'fight' && state.phase !== 'overtime') return;
      state.phase = 'roundend';
      state.roundWinner = winnerId;
      state.roundTitle = title;
      state.roundSub = subtitle;
      state.hitStop = 0.14;
      state.shake = 12;

      if (winnerId === 1) {
        state.p1.score += 1;
      } else if (winnerId === 2) {
        state.p2.score += 1;
      }

      const best = Math.max(state.p1.score, state.p2.score);
      ctx.reportScore(best);
      updateHud(true);

      const reachingMatchWin =
        state.p1.score >= getTargetScore() || state.p2.score >= getTargetScore();
      state.roundEndTimer = reachingMatchWin ? 1.45 : 1.75;
    }

    // ---- Propulsion & Dash Actions ----
    function readPlayerInputVec(isP1) {
      let ix = 0;
      let iy = 0;
      if (isP1) {
        if (heldKeys.has('KeyA')) ix -= 1;
        if (heldKeys.has('KeyD')) ix += 1;
        if (heldKeys.has('KeyW')) iy -= 1;
        if (heldKeys.has('KeyS')) iy += 1;
      } else {
        if (heldKeys.has('ArrowLeft')) ix -= 1;
        if (heldKeys.has('ArrowRight')) ix += 1;
        if (heldKeys.has('ArrowUp')) iy -= 1;
        if (heldKeys.has('ArrowDown')) iy += 1;
      }
      const len = Math.hypot(ix, iy);
      if (len > 1e-4) {
        return { dx: ix / len, dy: iy / len, active: true };
      }
      return { dx: 0, dy: 0, active: false };
    }

    function ejectDropletFromPlayer(p, dx, dy, isDash) {
      const ratio = isDash ? DASH_COST_RATIO : EJECT_COST_RATIO;
      let dropMass = p.mass * ratio;

      if (!isDash && p.mass <= MIN_THRUST_MASS) {
        // Emergency micro-cilia flutter at mass floor so player isn't bricked nor self-eliminated
        p.vx += dx * 9.5;
        p.vy += dy * 9.5;
        if (p.lowMassWarnCd <= 0) {
          p.lowMassWarnCd = 1.8;
          addCallout('质量濒危!', p.x, p.y - p.r - 16, PAL.dangerRed, 0.85, 0.92);
        }
        return;
      }

      dropMass = Math.max(0.22, Math.min(dropMass, p.mass - MIN_ALIVE_MASS - 0.8));
      if (dropMass <= 0.08) return;

      p.mass -= dropMass;
      p.r = massToRadius(p.mass);
      p.massEjected += dropMass;

      // Conservation-of-momentum feel: nimble boost, scaled gently for smaller cells
      const massAgility = Math.pow(100 / clamp(p.mass, 26, 260), 0.16);
      const dv = (isDash ? 236 : 23.5) * massAgility;
      p.vx += dx * dv;
      p.vy += dy * dv;

      // Membrane stretch along thrust vector
      p.squashAng = Math.atan2(dy, dx);
      p.squashVel += isDash ? 2.4 : 0.42;

      // Spawn edible neutral droplet flying backward!
      const spread = isDash ? 0 : (Math.random() - 0.5) * 0.24;
      const backAng = Math.atan2(-dy, -dx) + spread;
      const ex = Math.cos(backAng);
      const ey = Math.sin(backAng);
      const dropR = massToRadius(dropMass);
      const spawnDist = p.r + dropR + 2.5;
      let sxPos = p.x + ex * spawnDist;
      let syPos = p.y + ey * spawnDist;

      // Keep droplet inside circular dish wall
      const dCenter = Math.hypot(sxPos, syPos);
      const maxPos = WORLD_R - dropR - 2;
      if (dCenter > maxPos && dCenter > 1e-4) {
        sxPos = (sxPos / dCenter) * maxPos;
        syPos = (syPos / dCenter) * maxPos;
      }

      const ejectSpd = isDash ? 245 : 158 + Math.random() * 36;
      // If dish has many tiny micro-droplets, recycle the smallest old droplet so exhaust always spawns visibly
      if (motes.length >= 98 && !isDash) {
        let smallestIdx = -1;
        let smallestMass = 1.6;
        for (let i = 0; i < motes.length; i++) {
          const cand = motes[i];
          if (cand.alive && cand.type === 'normal' && cand.ownerIgnoreTimer <= 0 && cand.mass < smallestMass) {
            smallestMass = cand.mass;
            smallestIdx = i;
          }
        }
        if (smallestIdx >= 0) motes.splice(smallestIdx, 1);
      }
      if (motes.length < 108 || isDash) {
        spawnMote({
          type: 'normal',
          x: sxPos,
          y: syPos,
          vx: p.vx * 0.3 + ex * ejectSpd,
          vy: p.vy * 0.3 + ey * ejectSpd,
          baseSpd: 11,
          mass: dropMass,
          ownerIgnoreId: p.id,
          ownerIgnoreTimer: isDash ? 0.42 : 0.34,
        });
      }

      spawnParticles(
        p.x + ex * p.r,
        p.y + ey * p.r,
        isDash ? 12 : 2,
        p.coreCol,
        isDash ? 175 : 85,
        1.5,
        isDash ? 4.4 : 2.6
      );
    }

    function triggerDash(p, isP1) {
      if (!state || (state.phase !== 'fight' && state.phase !== 'overtime')) return;
      if (!p.alive || p.dashCd > 0) return;

      if (p.mass < MIN_DASH_MASS) {
        ctx.audio.playTone(210, 0.09, 'sawtooth', 0.14, 155);
        addCallout('质量不足!', p.x, p.y - p.r - 16, PAL.equalAmber, 0.75, 0.92);
        return;
      }

      const inp = readPlayerInputVec(isP1);
      let dx = inp.dx;
      let dy = inp.dy;
      if (!inp.active) {
        const vLen = Math.hypot(p.vx, p.vy);
        if (vLen > 12) {
          dx = p.vx / vLen;
          dy = p.vy / vLen;
        } else {
          dx = p.lastDirX;
          dy = p.lastDirY;
        }
      } else {
        p.lastDirX = dx;
        p.lastDirY = dy;
      }

      const escapedDrain = p.beingDrained > 0.04;
      p.dashCd = DASH_CD;
      p.dashesUsed += 1;

      ejectDropletFromPlayer(p, dx, dy, true);
      playDashBurst(p.mass);
      addRipple(p.x, p.y, p.r * 0.6, p.r * 2.7, p.mainCol, 0.48, 2.2);
      state.shake = Math.max(state.shake, 4.5);

      if (escapedDrain) {
        addCallout('断尾逃生!', p.x, p.y - p.r - 20, PAL.white, 1.0, 1.12);
      } else {
        addCallout('急冲 -6%', p.x, p.y - p.r - 16, p.coreCol, 0.72, 0.92);
      }
    }

    // ---- Fixed-Timestep Physics & Osmos Ecosystem Step ----
    function clampVelocity(ent, maxSpd) {
      const spd = Math.hypot(ent.vx, ent.vy);
      if (spd > maxSpd && spd > 1e-5) {
        ent.vx = (ent.vx / spd) * maxSpd;
        ent.vy = (ent.vy / spd) * maxSpd;
      }
    }

    function bounceInsideDish(ent, dt, isPlayer) {
      const d = Math.hypot(ent.x, ent.y);
      const limit = WORLD_R - ent.r;
      if (d > limit && d > 1e-5) {
        const nx = ent.x / d;
        const ny = ent.y / d;
        const pen = d - limit;
        // Soft meniscus spring + clamp
        ent.x -= nx * pen * 0.85;
        ent.y -= ny * pen * 0.85;

        const vn = ent.vx * nx + ent.vy * ny;
        if (vn > 0) {
          const rest = isPlayer ? 0.78 : 0.86;
          ent.vx -= (1 + rest) * vn * nx;
          ent.vy -= (1 + rest) * vn * ny;
          if (isPlayer && vn > 45) {
            ent.squashAng = Math.atan2(ny, nx) + Math.PI * 0.5;
            ent.squashVel += clamp(vn / 140, 0.4, 1.9);
            playWallBounce(vn);
            addRipple(
              nx * WORLD_R,
              ny * WORLD_R,
              6,
              36 + clamp(vn * 0.12, 0, 34),
              ent.mainCol,
              0.48,
              1.8
            );
          }
        }
      }
    }

    function checkPlayerMilestones(p) {
      if (p.mass > p.peakMass) p.peakMass = p.mass;
      if (p.milestoneTier < 2 && p.mass >= 150) {
        p.milestoneTier = 2;
        addCallout('吞噬进化 150%!', p.x, p.y - p.r - 18, p.mainCol, 1.05, 1.08);
        addRipple(p.x, p.y, p.r, p.r * 2.4, p.mainCol, 0.55, 2);
      } else if (p.milestoneTier < 3 && p.mass >= 200) {
        p.milestoneTier = 3;
        addCallout('巨型细胞 200%!', p.x, p.y - p.r - 20, p.coreCol, 1.15, 1.16);
        addRipple(p.x, p.y, p.r, p.r * 2.7, p.coreCol, 0.6, 2.4);
      } else if (p.milestoneTier < 4 && p.mass >= 265) {
        p.milestoneTier = 4;
        addCallout('培养皿霸主!', p.x, p.y - p.r - 22, PAL.equalAmber, 1.2, 1.22);
      }
    }

    function transferOsmosMass(big, small, dt, overlap) {
      const overlapRatio = clamp(overlap / Math.max(3.5, small.r * 1.25), 0.06, 1.3);
      const bothPlayers = big.isPlayer && small.isPlayer;
      const baseRate = bothPlayers
        ? 22 + small.mass * 0.62 + big.mass * 0.14
        : 19 + small.mass * 2.35 + big.mass * 0.2;
      const rawTransfer = baseRate * overlapRatio * dt;
      const actual = Math.min(small.mass, rawTransfer);
      if (actual <= 0) return;

      // Momentum conservation on absorbed mass
      const newBigMass = big.mass + actual;
      big.vx = (big.vx * big.mass + small.vx * actual * 0.55) / newBigMass;
      big.vy = (big.vy * big.mass + small.vy * actual * 0.55) / newBigMass;

      big.mass = newBigMass;
      big.r = massToRadius(big.mass);
      big.eatFlash = Math.min(1, big.eatFlash + actual * 0.08);

      small.mass -= actual;
      small.r = massToRadius(Math.max(0.2, small.mass));

      // Gentle capillary pull so grazing touches feel gooey & tactile, yet escapable by Dash
      const dx = big.x - small.x;
      const dy = big.y - small.y;
      const d = Math.hypot(dx, dy);
      if (d > 1e-4) {
        const pull = (bothPlayers ? 58 : 92) * overlapRatio * dt;
        small.vx += (dx / d) * pull;
        small.vy += (dy / d) * pull;
      }

      // Record glowing osmotic siphon bridge for rendering
      if (big.isPlayer || small.isPlayer || small.mass > 8) {
        drainLinks.push({
          x1: small.x,
          y1: small.y,
          r1: small.r,
          x2: big.x,
          y2: big.y,
          r2: big.r,
          col: big.isPlayer ? big.mainCol : PAL.moteCyan,
          strength: overlapRatio,
        });
      }

      if (small.isPlayer) {
        small.beingDrained = 0.16;
        small.hurtFlash = Math.min(1, small.hurtFlash + dt * 3.8);
      }

      if (big.isPlayer || small.isPlayer) {
        playSlurpTick(big.mass, small.mass);
      }

      if (big.isPlayer) {
        checkPlayerMilestones(big);
      }

      // Check full absorption of a neutral mote
      if (!small.isPlayer && small.mass <= 0.35) {
        small.alive = false;
        if (big.isPlayer) {
          big.cellsEaten += 1;
          playAbsorbPop(small.r, false);
          spawnParticles(
            small.x,
            small.y,
            small.r > 8 ? 10 : 4,
            big.coreCol,
            95,
            1.5,
            3.5
          );
        }
      }

      // Check elimination of a player!
      if (small.isPlayer && small.mass < MIN_ALIVE_MASS) {
        small.alive = false;
        spawnParticles(small.x, small.y, 28, small.mainCol, 220, 2.5, 6.5);
        spawnParticles(small.x, small.y, 16, small.coreCol, 150, 2, 4.5);
        addRipple(small.x, small.y, 10, 125, small.mainCol, 0.85, 3.2);
        playAbsorbPop(40, true);

        const winner = small.id === 1 ? state.p2 : state.p1;
        if (big.isPlayer) {
          big.cellsEaten += 1;
          addCallout('完全吞噬!', big.x, big.y - big.r - 22, big.coreCol, 1.35, 1.3);
          finishRound(
            winner.id,
            `${winner.name} 完全吞噬对手!`,
            `最终体型 ${Math.round(winner.mass)}%`
          );
        } else {
          addCallout('被巨胞吞噬!', small.x, small.y - 14, PAL.dangerRed, 1.3, 1.2);
          finishRound(
            winner.id,
            `${small.name} 被野生巨胞吞没!`,
            `${winner.name} 赢得本皿`
          );
        }
      }
    }

    function applyAntiMatterContact(anti, target, dt, overlap) {
      const overlapRatio = clamp(overlap / Math.max(4, anti.r), 0.1, 1.2);
      const burn = (25 + target.mass * 0.34) * overlapRatio * dt;
      const actual = Math.min(target.mass, burn);
      target.mass -= actual;
      target.r = massToRadius(Math.max(0.25, target.mass));
      anti.mass -= actual * 0.62;
      anti.r = massToRadius(Math.max(0.25, anti.mass));

      // Slight chaotic sizzle knock
      const dx = target.x - anti.x;
      const dy = target.y - anti.y;
      const d = Math.hypot(dx, dy);
      if (d > 1e-4) {
        target.vx += (dx / d) * 42 * dt;
        target.vy += (dy / d) * 42 * dt;
      }

      if (Math.random() < 0.45) {
        spawnParticles(
          (anti.x + target.x) * 0.5,
          (anti.y + target.y) * 0.5,
          2,
          PAL.antiCore,
          115,
          1.6,
          3.4
        );
      }

      if (target.isPlayer) {
        target.hurtFlash = 1;
        state.shake = Math.max(state.shake, 3.2);
        playAntiBurn();
        if (target.antiCalloutCd <= 0) {
          target.antiCalloutCd = 1.15;
          addCallout('反物质灼伤!', target.x, target.y - target.r - 16, PAL.antiCore, 0.85, 1.0);
        }
        if (target.mass < MIN_ALIVE_MASS) {
          target.alive = false;
          spawnParticles(target.x, target.y, 30, PAL.antiCore, 230, 2.5, 6);
          spawnParticles(target.x, target.y, 18, target.mainCol, 180, 2, 5);
          addRipple(target.x, target.y, 8, 120, PAL.antiCore, 0.85, 3);
          playAbsorbPop(40, true);
          const winner = target.id === 1 ? state.p2 : state.p1;
          finishRound(
            winner.id,
            `${target.name} 触碰反物质湮灭!`,
            `${winner.name} 夺得本皿胜利`
          );
        }
      } else if (target.mass <= 0.5) {
        target.alive = false;
      }

      if (anti.mass <= 1.8) {
        anti.alive = false;
        spawnParticles(anti.x, anti.y, 10, PAL.antiEdge, 120, 1.5, 3.5);
      }
    }

    function fireRepulsorShockwave(rep) {
      const blastR = 178;
      playRepulsorPulse();
      addRipple(rep.x, rep.y, rep.r, blastR, PAL.repulsor, 0.58, 3.0);
      spawnParticles(rep.x, rep.y, 14, PAL.repulsorCore, 165, 1.8, 3.6);

      const targets = [state.p1, state.p2, ...motes];
      for (let i = 0; i < targets.length; i++) {
        const t = targets[i];
        if (!t.alive || t === rep) continue;
        const dx = t.x - rep.x;
        const dy = t.y - rep.y;
        const d = Math.hypot(dx, dy);
        if (d < blastR + t.r && d > 1e-4) {
          const falloff = clamp(1 - d / (blastR + t.r), 0.12, 1);
          const massFactor = Math.pow(80 / clamp(t.mass, 8, 240), 0.22);
          const impulse = (t.isPlayer ? 225 : 175) * falloff * massFactor;
          t.vx += (dx / d) * impulse;
          t.vy += (dy / d) * impulse;

          if (t.isPlayer) {
            t.squashAng = Math.atan2(dy, dx);
            t.squashVel += falloff * 1.6;
            if (falloff > 0.48 && t.repulseCalloutCd <= 0) {
              t.repulseCalloutCd = 1.6;
              addCallout('脉冲弹射!', t.x, t.y - t.r - 18, PAL.repulsorCore, 0.85, 1.0);
            }
          }
        }
      }
    }

    function stepPlayerPhysics(p, isP1, dt) {
      if (!p.alive) return;

      p.dashCd = Math.max(0, p.dashCd - dt);
      p.eatFlash = Math.max(0, p.eatFlash - dt * 2.6);
      p.hurtFlash = Math.max(0, p.hurtFlash - dt * 3.0);
      p.beingDrained = Math.max(0, p.beingDrained - dt);
      p.lowMassWarnCd = Math.max(0, p.lowMassWarnCd - dt);
      p.antiCalloutCd = Math.max(0, p.antiCalloutCd - dt);
      p.repulseCalloutCd = Math.max(0, p.repulseCalloutCd - dt);
      p.wobblePhase += dt * 3.4;

      // Spring-damper membrane squash & wobble
      p.squashVel += -p.squashAmt * 38 * dt;
      p.squashVel *= Math.exp(-7.5 * dt);
      p.squashAmt = clamp(p.squashAmt + p.squashVel * dt, -0.32, 0.36);

      const inp = readPlayerInputVec(isP1);
      p.isThrusting = inp.active && state.spawnGrace <= 0;
      if (inp.active) {
        p.lastDirX = inp.dx;
        p.lastDirY = inp.dy;
        p.thrustX = inp.dx;
        p.thrustY = inp.dy;
      } else {
        p.thrustX = 0;
        p.thrustY = 0;
      }

      if (p.isThrusting) {
        p.ejectAccum += dt * EJECT_RATE;
        while (p.ejectAccum >= 1) {
          p.ejectAccum -= 1;
          ejectDropletFromPlayer(p, inp.dx, inp.dy, false);
          playBubbleEject(p.mass, Math.random() - 0.5);
        }
      } else {
        p.ejectAccum = Math.min(p.ejectAccum, 0.65);
      }

      // Very low drag microfluidic inertia
      const damp = Math.exp(-PLAYER_DRAG * dt);
      p.vx *= damp;
      p.vy *= damp;
      clampVelocity(p, MAX_PLAYER_SPEED);

      p.x += p.vx * dt;
      p.y += p.vy * dt;
      bounceInsideDish(p, dt, true);

      // Update internal organelles with fluid lag
      for (const org of p.organelles) {
        org.ang += org.orbitSpd * dt;
        const targetOx = clamp(-p.vx * 0.03, -p.r * 0.24, p.r * 0.24);
        const targetOy = clamp(-p.vy * 0.03, -p.r * 0.24, p.r * 0.24);
        org.ox = lerp(org.ox, targetOx, clamp(dt * 6, 0, 1));
        org.oy = lerp(org.oy, targetOy, clamp(dt * 6, 0, 1));
      }
    }

    function stepMotePhysics(dt) {
      for (let i = 0; i < motes.length; i++) {
        const m = motes[i];
        if (!m.alive) continue;

        if (m.ownerIgnoreTimer > 0) {
          m.ownerIgnoreTimer = Math.max(0, m.ownerIgnoreTimer - dt);
        }
        m.eatFlash = Math.max(0, m.eatFlash - dt * 2.5);
        m.wobblePhase += dt * m.wobbleSpd;

        // Gentle autonomous plankton drift
        m.driftAng += m.driftTurn * dt;
        const targetVx = Math.cos(m.driftAng) * m.baseSpd;
        const targetVy = Math.sin(m.driftAng) * m.baseSpd;
        const spd = Math.hypot(m.vx, m.vy);
        if (spd > m.baseSpd * 1.4) {
          const damp = Math.exp(-MOTE_DRAG * dt);
          m.vx *= damp;
          m.vy *= damp;
        } else {
          m.vx = lerp(m.vx, targetVx, dt * 0.9);
          m.vy = lerp(m.vy, targetVy, dt * 0.9);
        }
        clampVelocity(m, MAX_MOTE_SPEED);

        m.x += m.vx * dt;
        m.y += m.vy * dt;
        bounceInsideDish(m, dt, false);

        // Repulsor periodic bio-shockwave
        if (m.type === 'repulsor') {
          m.pulseTimer -= dt;
          m.chargeGlow = m.pulseTimer < 0.65 ? clamp(1 - m.pulseTimer / 0.65, 0, 1) : 0;
          if (m.pulseTimer <= 0) {
            m.pulseTimer = m.pulsePeriod;
            m.chargeGlow = 0;
            fireRepulsorShockwave(m);
          }
        }
      }
    }

    function resolvePairInteraction(a, b, dt) {
      if (!a.alive || !b.alive) return;

      // Owner grace period so newly ejected droplets don't immediately re-enter the nozzle
      if (!a.isPlayer && b.isPlayer && a.ownerIgnoreTimer > 0 && a.ownerIgnoreId === b.id) return;
      if (!b.isPlayer && a.isPlayer && b.ownerIgnoreTimer > 0 && b.ownerIgnoreId === a.id) return;

      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const sumR = a.r + b.r;
      if (d >= sumR) return;

      const overlap = sumR - d;
      const nx = d > 1e-4 ? dx / d : 1;
      const ny = d > 1e-4 ? dy / d : 0;

      const aType = a.isPlayer ? 'player' : a.type;
      const bType = b.isPlayer ? 'player' : b.type;

      // Repulsor cells softly bounce bodies off their elastic membrane
      if (aType === 'repulsor' || bType === 'repulsor') {
        const push = overlap * 12 * dt;
        if (aType !== 'repulsor') {
          a.x -= nx * overlap * 0.5;
          a.y -= ny * overlap * 0.5;
          a.vx -= nx * (65 + push);
          a.vy -= ny * (65 + push);
        }
        if (bType !== 'repulsor') {
          b.x += nx * overlap * 0.5;
          b.y += ny * overlap * 0.5;
          b.vx += nx * (65 + push);
          b.vy += ny * (65 + push);
        }
        return;
      }

      // Anti-matter red motes annihilate mass on whoever touches them
      if (aType === 'antimatter' && bType === 'antimatter') {
        a.x -= nx * overlap * 0.5;
        a.y -= ny * overlap * 0.5;
        b.x += nx * overlap * 0.5;
        b.y += ny * overlap * 0.5;
        return;
      }
      if (aType === 'antimatter') {
        applyAntiMatterContact(a, b, dt, overlap);
        return;
      }
      if (bType === 'antimatter') {
        applyAntiMatterContact(b, a, dt, overlap);
        return;
      }

      // Standard Osmos rule: bigger cell smoothly drains smaller cell!
      const massDiff = a.mass - b.mass;
      if (Math.abs(massDiff) < 0.22 && a.isPlayer && b.isPlayer) {
        // Virtually identical player mass: soft elastic membrane bump until someone grows/shrinks
        a.x -= nx * overlap * 0.4;
        a.y -= ny * overlap * 0.4;
        b.x += nx * overlap * 0.4;
        b.y += ny * overlap * 0.4;
        return;
      }

      if (a.mass >= b.mass) {
        transferOsmosMass(a, b, dt, overlap);
      } else {
        transferOsmosMass(b, a, dt, overlap);
      }
    }

    function stepEcosystemUpkeep(dt) {
      // Clean dead motes
      let normalCount = 0;
      let antiCount = 0;
      for (let i = motes.length - 1; i >= 0; i--) {
        if (!motes[i].alive) {
          motes.splice(i, 1);
        } else if (motes[i].type === 'normal') {
          normalCount++;
        } else if (motes[i].type === 'antimatter') {
          antiCount++;
        }
      }

      // Gently bud fresh plankton from dish perimeter if ecosystem becomes sparse
      state.sporeBudTimer -= dt;
      if (state.sporeBudTimer <= 0) {
        state.sporeBudTimer = 1.65;
        if (normalCount < 25) {
          const ang = Math.random() * Math.PI * 2;
          const m = 5 + Math.random() * 11;
          const r = massToRadius(m);
          const spawnR = WORLD_R - r - 8;
          spawnMote({
            type: 'normal',
            x: Math.cos(ang) * spawnR,
            y: Math.sin(ang) * spawnR,
            vx: -Math.cos(ang) * 24,
            vy: -Math.sin(ang) * 24,
            baseSpd: 14,
            mass: m,
          });
        }
        if (antiCount < 2) {
          const ang = Math.random() * Math.PI * 2;
          const m = 18 + Math.random() * 7;
          const r = massToRadius(m);
          const spawnR = WORLD_R - r - 12;
          spawnMote({
            type: 'antimatter',
            x: Math.cos(ang) * spawnR,
            y: Math.sin(ang) * spawnR,
            vx: -Math.cos(ang) * 18,
            vy: -Math.sin(ang) * 18,
            baseSpd: 15,
            mass: m,
          });
        }
      }
    }

    function fixedStep(dt) {
      drainLinks.length = 0;
      state.spawnGrace = Math.max(0, state.spawnGrace - dt);

      stepPlayerPhysics(state.p1, true, dt);
      stepPlayerPhysics(state.p2, false, dt);
      stepMotePhysics(dt);

      // Player vs Player interaction
      resolvePairInteraction(state.p1, state.p2, dt);
      if (state.phase === 'roundend') return;

      // Players vs Motes
      for (let i = 0; i < motes.length; i++) {
        resolvePairInteraction(state.p1, motes[i], dt);
        if (state.phase === 'roundend') return;
        resolvePairInteraction(state.p2, motes[i], dt);
        if (state.phase === 'roundend') return;
      }

      // Motes vs Motes (allows feeding neutral cells with dash chunks to weaponize them!)
      const n = motes.length;
      for (let i = 0; i < n; i++) {
        const mi = motes[i];
        if (!mi.alive) continue;
        for (let j = i + 1; j < n; j++) {
          const mj = motes[j];
          if (!mj.alive) continue;
          const dx = mj.x - mi.x;
          const dy = mj.y - mi.y;
          const rSum = mi.r + mj.r;
          if (dx * dx + dy * dy < rSum * rSum) {
            resolvePairInteraction(mi, mj, dt);
          }
        }
      }

      stepEcosystemUpkeep(dt);

      // Detect dramatic lead swaps!
      if (state.p1.alive && state.p2.alive) {
        const diff = state.p1.mass - state.p2.mass;
        const newLeader = diff > 3.2 ? 1 : diff < -3.2 ? 2 : state.leader;
        if (state.leader !== 0 && newLeader !== 0 && newLeader !== state.leader) {
          const lp = newLeader === 1 ? state.p1 : state.p2;
          addCallout('体型反超!', lp.x, lp.y - lp.r - 22, lp.coreCol, 1.1, 1.16);
          playLeadSwap();
        }
        state.leader = newLeader;
      }
    }

    // ---- Main Frame Update ----
    function update(rawDt) {
      if (!state) return;
      const dt = Math.min(0.05, Math.max(0.001, rawDt));
      state.time += dt;

      slurpSoundCooldown = Math.max(0, slurpSoundCooldown - dt);
      antiSoundCooldown = Math.max(0, antiSoundCooldown - dt);

      // Background parallax bokeh spores
      for (let i = 0; i < bgSpores.length; i++) {
        const sp = bgSpores[i];
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.phase += dt * 0.9;
        const d = Math.hypot(sp.x, sp.y);
        if (d > WORLD_R * 1.2) {
          sp.vx = -sp.x * 0.02;
          sp.vy = -sp.y * 0.02;
        }
      }

      // Tutorial card non-blocking timer
      if (state.tutorialTimer > 0) {
        state.tutorialTimer = Math.max(
          0,
          state.tutorialTimer - dt * (state.tutorialDismissing ? 4.5 : 1)
        );
      }

      // Visual particles, ripples, callouts always animate smoothly
      for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.life -= dt;
        if (pt.life <= 0) {
          particles.splice(i, 1);
          continue;
        }
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vx *= Math.exp(-3.2 * dt);
        pt.vy *= Math.exp(-3.2 * dt);
      }

      for (let i = ripples.length - 1; i >= 0; i--) {
        ripples[i].life -= dt;
        if (ripples[i].life <= 0) ripples.splice(i, 1);
      }

      for (let i = callouts.length - 1; i >= 0; i--) {
        const co = callouts[i];
        co.life -= dt;
        co.y += co.vy * dt;
        co.vy *= Math.exp(-2.2 * dt);
        if (co.life <= 0) callouts.splice(i, 1);
      }

      state.shake = Math.max(0, state.shake - dt * 26);

      if (state.hitStop > 0) {
        state.hitStop = Math.max(0, state.hitStop - dt);
        return;
      }

      if (state.phase === 'fight' || state.phase === 'overtime') {
        // Subtle ambient microscope hum
        ambientHumTimer -= dt;
        if (ambientHumTimer <= 0) {
          ambientHumTimer = 2.6;
          playAmbientMicroscopeHum();
        }

        state.physAccum = Math.min(0.06, state.physAccum + dt);
        while (state.physAccum >= FIXED_DT) {
          state.physAccum -= FIXED_DT;
          fixedStep(FIXED_DT);
          if (state.phase !== 'fight' && state.phase !== 'overtime') break;
        }

        // Round timer & 60s judgement
        if (state.phase === 'fight') {
          state.roundTimer = Math.max(0, state.roundTimer - dt);
          const ceilSec = Math.ceil(state.roundTimer);
          if (ceilSec <= 10 && ceilSec >= 1 && ceilSec < state.lastCountdownTick) {
            state.lastCountdownTick = ceilSec;
            ctx.audio.playTone(ceilSec <= 3 ? 880 : 660, 0.06, 'sine', 0.11);
          }

          if (state.roundTimer <= 0) {
            const m1 = state.p1.mass;
            const m2 = state.p2.mass;
            if (Math.abs(m1 - m2) >= 0.6) {
              const winP = m1 > m2 ? state.p1 : state.p2;
              addCallout('时间到! 体型获胜!', winP.x, winP.y - winP.r - 20, winP.coreCol, 1.3, 1.2);
              ctx.audio.sfx('score', 'default');
              finishRound(
                winP.id,
                `60秒到 · ${winP.name} 体型压制获胜!`,
                `P1 ${Math.round(m1)}%  vs  P2 ${Math.round(m2)}%`
              );
            } else {
              state.phase = 'overtime';
              addCallout('质量持平! 加时决胜!', 0, -30, PAL.equalAmber, 1.3, 1.22);
              ctx.audio.sfx('bell', 'default');
            }
          }
          updateHud(false);
        } else if (state.phase === 'overtime') {
          const m1 = state.p1.mass;
          const m2 = state.p2.mass;
          if (Math.abs(m1 - m2) >= 3.0) {
            const winP = m1 > m2 ? state.p1 : state.p2;
            ctx.audio.sfx('score', 'default');
            finishRound(
              winP.id,
              `加时绝杀 · ${winP.name} 领先夺胜!`,
              `P1 ${Math.round(m1)}%  vs  P2 ${Math.round(m2)}%`
            );
          }
          updateHud(false);
        }
      } else if (state.phase === 'roundend') {
        state.roundEndTimer -= dt;
        if (state.roundEndTimer <= 0) {
          const target = getTargetScore();
          if (state.p1.score >= target || state.p2.score >= target) {
            state.phase = 'matchover';
            state.matchWinner = state.p1.score >= state.p2.score ? 1 : 2;
            ctx.reportState('won');
            ctx.audio.sfx('win', 'default');
          } else {
            startNextRound();
          }
        }
      }
    }

    // ---- Rendering Helpers ----
    function drawRoundRect(x, y, w, h, r) {
      const rr = Math.min(r, w * 0.5, h * 0.5);
      c.beginPath();
      c.moveTo(x + rr, y);
      c.arcTo(x + w, y, x + w, y + h, rr);
      c.arcTo(x + w, y + h, x, y + h, rr);
      c.arcTo(x, y + h, x, y, rr);
      c.arcTo(x, y, x + w, y, rr);
      c.closePath();
    }

    function traceWobblyMembrane(cx, cy, baseR, phase, squashAmt, squashAng, lobes = 3, amp = 0.032) {
      const steps = 32;
      c.beginPath();
      for (let i = 0; i <= steps; i++) {
        const theta = (i / steps) * Math.PI * 2;
        const rel = theta - squashAng;
        const stretch = 1 + squashAmt * Math.cos(rel * 2);
        const wave =
          1 +
          Math.sin(theta * lobes + phase) * amp +
          Math.cos(theta * (lobes + 2) - phase * 1.35) * (amp * 0.55);
        const rad = baseR * stretch * wave;
        const px = cx + Math.cos(theta) * rad;
        const py = cy + Math.sin(theta) * rad;
        if (i === 0) c.moveTo(px, py);
        else c.lineTo(px, py);
      }
      c.closePath();
    }

    function drawMicroscopeStage() {
      // Deep optical barrel background
      c.fillStyle = PAL.barrel;
      c.fillRect(0, 0, W, H);

      const cx = viewMap.cx;
      const cy = viewMap.cy;
      const dishR = sr(WORLD_R);

      // Outer ambient optical glow around lens
      const outerGlow = c.createRadialGradient(cx, cy, dishR * 0.72, cx, cy, dishR * 1.24);
      outerGlow.addColorStop(0, 'rgba(14, 116, 144, 0.22)');
      outerGlow.addColorStop(0.55, 'rgba(3, 19, 26, 0.88)');
      outerGlow.addColorStop(1, PAL.barrel);
      c.fillStyle = outerGlow;
      c.fillRect(0, 0, W, H);

      // Petri dish illuminated agar fluid interior
      c.save();
      c.beginPath();
      c.arc(cx, cy, dishR, 0, Math.PI * 2);
      c.clip();

      const agarGrad = c.createRadialGradient(
        cx - dishR * 0.14,
        cy - dishR * 0.14,
        dishR * 0.05,
        cx,
        cy,
        dishR
      );
      agarGrad.addColorStop(0, PAL.agarGlow);
      agarGrad.addColorStop(0.52, PAL.agarMid);
      agarGrad.addColorStop(0.86, PAL.agarDeep);
      agarGrad.addColorStop(1, PAL.abyss);
      c.fillStyle = agarGrad;
      c.fillRect(cx - dishR, cy - dishR, dishR * 2, dishR * 2);

      // Out-of-focus bokeh micro-spores drifting in background fluid
      for (let i = 0; i < bgSpores.length; i++) {
        const sp = bgSpores[i];
        const px = sx(sp.x);
        const py = sy(sp.y);
        const pr = sr(sp.r) * (1 + Math.sin(sp.phase) * 0.12);
        c.globalAlpha = sp.alpha;
        c.fillStyle = sp.hueShift;
        c.beginPath();
        c.arc(px, py, pr, 0, Math.PI * 2);
        c.fill();
      }
      c.globalAlpha = 1;

      // Calibrated microscope micrometer concentric rings & crosshairs
      c.strokeStyle = PAL.gridLine;
      c.lineWidth = 1;
      for (const ringU of [160, 320]) {
        c.beginPath();
        c.arc(cx, cy, sr(ringU), 0, Math.PI * 2);
        c.stroke();
      }
      c.beginPath();
      c.moveTo(cx - dishR, cy);
      c.lineTo(cx + dishR, cy);
      c.moveTo(cx, cy - dishR);
      c.lineTo(cx, cy + dishR);
      c.stroke();

      // Micrometer tick notches along axes so space-like drift inertia is effortless to read
      const tickStep = sr(40);
      c.beginPath();
      for (let k = -11; k <= 11; k++) {
        if (k === 0) continue;
        const off = k * tickStep;
        const half = k % 4 === 0 ? 5 : 2.5;
        c.moveTo(cx + off, cy - half);
        c.lineTo(cx + off, cy + half);
        c.moveTo(cx - half, cy + off);
        c.lineTo(cx + half, cy + off);
      }
      c.stroke();

      // Inner glass meniscus shadow & caustic rim sheen
      const innerVig = c.createRadialGradient(cx, cy, dishR * 0.84, cx, cy, dishR);
      innerVig.addColorStop(0, 'rgba(3, 19, 26, 0)');
      innerVig.addColorStop(0.75, 'rgba(2, 12, 18, 0.25)');
      innerVig.addColorStop(1, 'rgba(103, 232, 249, 0.22)');
      c.fillStyle = innerVig;
      c.beginPath();
      c.arc(cx, cy, dishR, 0, Math.PI * 2);
      c.fill();

      c.restore();

      // Microscope objective lens rim & degree calibration ring
      c.save();
      c.strokeStyle = PAL.rimDark;
      c.lineWidth = Math.max(4, sr(11));
      c.beginPath();
      c.arc(cx, cy, dishR + sr(4.5), 0, Math.PI * 2);
      c.stroke();

      c.strokeStyle = PAL.rimBrass;
      c.lineWidth = 1.8;
      c.beginPath();
      c.arc(cx, cy, dishR + 1, 0, Math.PI * 2);
      c.stroke();

      // Degree ticks around microscope objective bezel
      c.strokeStyle = 'rgba(103, 232, 249, 0.28)';
      c.lineWidth = 1;
      for (let deg = 0; deg < 360; deg += 10) {
        const rad = (deg * Math.PI) / 180;
        const major = deg % 30 === 0;
        const r0 = dishR + sr(2);
        const r1 = dishR + sr(major ? 10 : 5.5);
        c.beginPath();
        c.moveTo(cx + Math.cos(rad) * r0, cy + Math.sin(rad) * r0);
        c.lineTo(cx + Math.cos(rad) * r1, cy + Math.sin(rad) * r1);
        c.stroke();
      }

      // Specular glass highlight arcs on petri rim
      c.strokeStyle = 'rgba(186, 230, 253, 0.34)';
      c.lineWidth = 2.2;
      c.beginPath();
      c.arc(cx, cy, dishR - 1.5, -Math.PI * 0.82, -Math.PI * 0.46);
      c.stroke();
      c.beginPath();
      c.arc(cx, cy, dishR - 1.5, Math.PI * 0.16, Math.PI * 0.42);
      c.stroke();
      c.restore();
    }

    function drawRipplesAndDrainLinks() {
      // Refraction ripples across agar fluid
      for (let i = 0; i < ripples.length; i++) {
        const rp = ripples[i];
        const t = 1 - rp.life / rp.maxLife;
        const curR = sr(lerp(rp.startR, rp.endR, 1 - Math.pow(1 - t, 2)));
        c.save();
        c.globalAlpha = (1 - t) * 0.52;
        c.strokeStyle = rp.color;
        c.lineWidth = rp.width * (1 - t * 0.45);
        c.beginPath();
        c.arc(sx(rp.x), sy(rp.y), Math.max(1, curR), 0, Math.PI * 2);
        c.stroke();
        c.restore();
      }

      // Active osmotic siphon plasma strands
      for (let i = 0; i < drainLinks.length; i++) {
        const dl = drainLinks[i];
        const x1 = sx(dl.x1);
        const y1 = sy(dl.y1);
        const x2 = sx(dl.x2);
        const y2 = sy(dl.y2);
        c.save();
        const grad = c.createLinearGradient(x1, y1, x2, y2);
        grad.addColorStop(0, 'rgba(255, 255, 255, 0.78)');
        grad.addColorStop(1, dl.col);
        c.strokeStyle = grad;
        c.globalAlpha = clamp(0.45 + dl.strength * 0.4, 0.35, 0.88);
        c.lineWidth = clamp(sr(3.5 + dl.strength * 5), 2, 10);
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(x1, y1);
        c.lineTo(x2, y2);
        c.stroke();
        c.restore();
      }
    }

    function getRelativeRingColor(moteMass, player) {
      if (!player.alive) return 'rgba(148, 163, 184, 0.25)';
      if (moteMass < player.mass * 0.98) return PAL.edibleBlue;
      if (moteMass > player.mass * 1.02) return PAL.dangerRed;
      return PAL.equalAmber;
    }

    function drawMotes() {
      const p1 = state.p1;
      const p2 = state.p2;

      for (let i = 0; i < motes.length; i++) {
        const m = motes[i];
        if (!m.alive) continue;
        const px = sx(m.x);
        const py = sy(m.y);
        const pr = Math.max(1.8, sr(m.r));

        if (m.type === 'antimatter') {
          // Red spiky anti-matter hazard cell
          c.save();
          const spikes = 10;
          const rot = state.time * 1.7 + m.uid;
          c.beginPath();
          for (let k = 0; k < spikes * 2; k++) {
            const ang = rot + (k / (spikes * 2)) * Math.PI * 2;
            const rad = k % 2 === 0 ? pr * 1.28 : pr * 0.82;
            const vx = px + Math.cos(ang) * rad;
            const vy = py + Math.sin(ang) * rad;
            if (k === 0) c.moveTo(vx, vy);
            else c.lineTo(vx, vy);
          }
          c.closePath();
          const ag = c.createRadialGradient(px, py, pr * 0.12, px, py, pr * 1.25);
          ag.addColorStop(0, PAL.antiVoid);
          ag.addColorStop(0.55, PAL.antiCore);
          ag.addColorStop(1, 'rgba(254, 202, 202, 0.85)');
          c.fillStyle = ag;
          c.fill();
          c.strokeStyle = PAL.antiEdge;
          c.lineWidth = 1.3;
          c.stroke();

          // Hazard minus glyph inside
          if (pr >= 7) {
            c.strokeStyle = PAL.antiEdge;
            c.lineWidth = 2;
            c.beginPath();
            c.moveTo(px - pr * 0.36, py);
            c.lineTo(px + pr * 0.36, py);
            c.stroke();
          }
          c.restore();
          continue;
        }

        if (m.type === 'repulsor') {
          // Purple medusa repulsor cell with charging shockwave telegraph
          c.save();
          if (m.chargeGlow > 0.02) {
            c.globalAlpha = m.chargeGlow * 0.35;
            c.strokeStyle = PAL.repulsorCore;
            c.lineWidth = 1.5;
            c.setLineDash([4, 4]);
            c.beginPath();
            c.arc(px, py, sr(178) * (1 - m.chargeGlow * 0.12), 0, Math.PI * 2);
            c.stroke();
            c.setLineDash([]);
            c.globalAlpha = 1;
          }

          const pulseScale = 1 + m.chargeGlow * 0.18 + Math.sin(m.wobblePhase) * 0.04;
          traceWobblyMembrane(px, py, pr * pulseScale, m.wobblePhase, 0, 0, 5, 0.05);
          const rg = c.createRadialGradient(px, py, pr * 0.1, px, py, pr * 1.15);
          rg.addColorStop(0, PAL.repulsorCore);
          rg.addColorStop(0.5, PAL.repulsor);
          rg.addColorStop(1, 'rgba(107, 33, 168, 0.55)');
          c.fillStyle = rg;
          c.fill();
          c.strokeStyle = PAL.repulsorCore;
          c.lineWidth = 1.6;
          c.stroke();

          // Contracting charge ring inside
          const ringFrac = clamp(m.pulseTimer / m.pulsePeriod, 0.12, 1);
          c.strokeStyle = 'rgba(243, 232, 255, 0.72)';
          c.lineWidth = 1.4;
          c.beginPath();
          c.arc(px, py, pr * 0.78 * ringFrac, 0, Math.PI * 2);
          c.stroke();
          c.restore();
          continue;
        }

        // Standard bioluminescent nutrient mote
        c.save();
        if (m.mass < 2.2) {
          // Tiny ejected droplets: always smaller than any alive player -> clean edible aqua glow
          c.fillStyle = 'rgba(56, 189, 248, 0.78)';
          c.beginPath();
          c.arc(px, py, pr, 0, Math.PI * 2);
          c.fill();
          c.fillStyle = PAL.ediblePale;
          c.beginPath();
          c.arc(px, py, pr * 0.45, 0, Math.PI * 2);
          c.fill();
          c.restore();
          continue;
        }

        // Translucent cytoplasm body
        traceWobblyMembrane(px, py, pr, m.wobblePhase, 0, 0, 3, 0.035);
        const mg = c.createRadialGradient(px - pr * 0.2, py - pr * 0.2, pr * 0.08, px, py, pr);
        mg.addColorStop(0, 'rgba(224, 242, 254, 0.78)');
        mg.addColorStop(0.45, 'rgba(94, 234, 212, 0.34)');
        mg.addColorStop(1, 'rgba(14, 116, 144, 0.24)');
        c.fillStyle = mg;
        c.fill();

        // Nucleus dot
        c.fillStyle = 'rgba(240, 253, 250, 0.75)';
        c.beginPath();
        c.arc(px, py, Math.max(1.5, pr * 0.24), 0, Math.PI * 2);
        c.fill();

        // DUAL-RING RELATIVE READABILITY:
        // Inner ring = relative to P1 (blue edible / red danger) + tiny green pips
        // Outer ring = relative to P2 (blue edible / red danger) + tiny pink pips
        const colP1 = getRelativeRingColor(m.mass, p1);
        const colP2 = getRelativeRingColor(m.mass, p2);

        const innerR = Math.max(1.8, pr - 1.3);
        const outerR = pr + 2.2;

        c.strokeStyle = colP1;
        c.lineWidth = pr > 12 ? 1.8 : 1.35;
        c.beginPath();
        c.arc(px, py, innerR, 0, Math.PI * 2);
        c.stroke();

        c.strokeStyle = colP2;
        c.lineWidth = pr > 12 ? 1.8 : 1.35;
        c.beginPath();
        c.arc(px, py, outerR, 0, Math.PI * 2);
        c.stroke();

        // Subtle player-color cardinal beads on medium/large motes so inner=P1 / outer=P2 is unmistakable
        if (pr >= 8.5) {
          c.fillStyle = PAL.p1;
          c.beginPath();
          c.arc(px - innerR, py, 1.9, 0, Math.PI * 2);
          c.arc(px + innerR, py, 1.9, 0, Math.PI * 2);
          c.fill();

          c.fillStyle = PAL.p2;
          c.beginPath();
          c.arc(px, py - outerR, 1.9, 0, Math.PI * 2);
          c.arc(px, py + outerR, 1.9, 0, Math.PI * 2);
          c.fill();
        }

        // Show mass % label on giant amoebas so players know when they're big enough to eat them
        if (m.mass >= 55 && pr >= 15) {
          c.fillStyle = 'rgba(248, 250, 252, 0.82)';
          c.font = `700 ${Math.round(clamp(pr * 0.42, 10, 14))}px system-ui, sans-serif`;
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.fillText(`${Math.round(m.mass)}%`, px, py);
        }
        c.restore();
      }
    }

    function drawPlayerCell(p, other) {
      if (!p.alive) return;
      const kPre = p.id === 1 ? 'p1' : 'p2';
      const visX = ctx.smoothNet ? ctx.smoothNet(kPre + 'x', p.x, 9.5, 220) : p.x;
      const visY = ctx.smoothNet ? ctx.smoothNet(kPre + 'y', p.y, 9.5, 220) : p.y;
      const px = sx(visX);
      const py = sy(visY);
      const pr = Math.max(5, sr(p.r));

      c.save();

      // Outer bioluminescent aura
      const auraR = pr * (1.55 + p.eatFlash * 0.25);
      const aura = c.createRadialGradient(px, py, pr * 0.55, px, py, auraR);
      aura.addColorStop(0, p.id === 1 ? 'rgba(52, 211, 153, 0.30)' : 'rgba(244, 114, 182, 0.30)');
      aura.addColorStop(1, 'rgba(3, 19, 26, 0)');
      c.fillStyle = aura;
      c.beginPath();
      c.arc(px, py, auraR, 0, Math.PI * 2);
      c.fill();

      // Nozzle jet plume indicator when actively thrusting
      if (p.isThrusting) {
        const jx = px - p.thrustX * (pr + sr(7));
        const jy = py - p.thrustY * (pr + sr(7));
        const jetGrad = c.createRadialGradient(jx, jy, 1, jx, jy, sr(16));
        jetGrad.addColorStop(0, p.coreCol);
        jetGrad.addColorStop(1, 'rgba(255,255,255,0)');
        c.fillStyle = jetGrad;
        c.beginPath();
        c.arc(jx, jy, sr(16), 0, Math.PI * 2);
        c.fill();
      }

      // Deformable gooey translucent membrane
      traceWobblyMembrane(px, py, pr, p.wobblePhase, p.squashAmt, p.squashAng, 4, 0.036);
      const bodyGrad = c.createRadialGradient(
        px - pr * 0.22,
        py - pr * 0.22,
        pr * 0.08,
        px,
        py,
        pr * 1.05
      );
      if (p.hurtFlash > 0.15) {
        bodyGrad.addColorStop(0, '#ffffff');
        bodyGrad.addColorStop(0.5, PAL.dangerRed);
        bodyGrad.addColorStop(1, p.deepCol);
      } else {
        bodyGrad.addColorStop(0, p.coreCol);
        bodyGrad.addColorStop(0.42, p.mainCol);
        bodyGrad.addColorStop(0.84, p.midCol);
        bodyGrad.addColorStop(1, p.deepCol);
      }
      c.globalAlpha = 0.82;
      c.fillStyle = bodyGrad;
      c.fill();
      c.globalAlpha = 1;

      // Crisp bioluminescent membrane rim (flashes blue/red relative to opponent when close!)
      const isPredator = other.alive && p.mass > other.mass * 1.02;
      c.strokeStyle = p.hurtFlash > 0.2 ? '#fecaca' : p.coreCol;
      c.lineWidth = isPredator ? 2.6 : 1.9;
      c.stroke();

      // Predator dominance halo ticks if bigger than opponent
      if (isPredator) {
        c.strokeStyle = p.mainCol;
        c.lineWidth = 1.4;
        c.setLineDash([5, 5]);
        c.beginPath();
        c.arc(px, py, pr + 4.5, state.time * 1.2, state.time * 1.2 + Math.PI * 2);
        c.stroke();
        c.setLineDash([]);
      }

      // Drifting internal organelles / vacuoles
      for (let i = 0; i < p.organelles.length; i++) {
        const org = p.organelles[i];
        const ox = px + sr(org.ox) + Math.cos(org.ang) * pr * org.distFrac;
        const oy = py + sr(org.oy) + Math.sin(org.ang) * pr * org.distFrac;
        const or = Math.max(1.5, pr * org.sizeFrac);
        c.fillStyle = 'rgba(255, 255, 255, 0.36)';
        c.beginPath();
        c.arc(ox, oy, or, 0, Math.PI * 2);
        c.fill();
      }

      // Glowing cell nucleus
      const nucX = px + sr(p.organelles[0].ox * 0.55);
      const nucY = py + sr(p.organelles[0].oy * 0.55);
      const nucR = Math.max(3.5, pr * 0.3);
      c.fillStyle = p.coreCol;
      c.beginPath();
      c.arc(nucX, nucY, nucR, 0, Math.PI * 2);
      c.fill();

      // Dash cooldown arc around nucleus
      if (p.dashCd > 0) {
        const readyFrac = 1 - p.dashCd / DASH_CD;
        c.strokeStyle = 'rgba(255, 255, 255, 0.85)';
        c.lineWidth = 2;
        c.beginPath();
        c.arc(nucX, nucY, nucR + 3.2, -Math.PI * 0.5, -Math.PI * 0.5 + readyFrac * Math.PI * 2);
        c.stroke();
      }

      // Crisp Player Tag & Live Mass % Pill above/on cell
      const massPct = `${Math.round(p.mass)}%`;
      const labelY = py - pr - 11;
      c.font = '800 12px "PingFang SC", system-ui, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';

      const pillText = `P${p.id} · ${massPct}`;
      const tw = c.measureText(pillText).width + 12;
      drawRoundRect(px - tw * 0.5, labelY - 9, tw, 18, 9);
      c.fillStyle = 'rgba(3, 19, 26, 0.78)';
      c.fill();
      c.strokeStyle = p.mainCol;
      c.lineWidth = 1.2;
      c.stroke();

      c.fillStyle = p.mass < 22 ? PAL.dangerRed : p.coreCol;
      c.fillText(pillText, px, labelY);

      c.restore();
    }

    function drawParticlesAndCallouts() {
      for (let i = 0; i < particles.length; i++) {
        const pt = particles[i];
        const alpha = clamp(pt.life / pt.maxLife, 0, 1);
        c.save();
        c.globalAlpha = alpha;
        c.fillStyle = pt.color;
        c.beginPath();
        c.arc(sx(pt.x), sy(pt.y), Math.max(1, sr(pt.r) * (0.5 + alpha * 0.5)), 0, Math.PI * 2);
        c.fill();
        c.restore();
      }

      for (let i = 0; i < callouts.length; i++) {
        const co = callouts[i];
        const t = 1 - co.life / co.maxLife;
        const alpha = t < 0.15 ? t / 0.15 : clamp((1 - t) / 0.45, 0, 1);
        const pop = t < 0.18 ? lerp(0.75, 1.08, t / 0.18) : 1;
        c.save();
        c.globalAlpha = alpha;
        c.font = `900 ${Math.round(16 * co.scale * pop)}px "PingFang SC", system-ui, sans-serif`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        const cx = sx(co.x);
        const cy = sy(co.y);
        c.lineWidth = 3.5;
        c.strokeStyle = 'rgba(1, 8, 12, 0.9)';
        c.strokeText(co.text, cx, cy);
        c.fillStyle = co.color;
        c.fillText(co.text, cx, cy);
        c.restore();
      }
    }

    // ---- Top-Left Telemetry HUD (Strictly leaves x > W-190, y < 56 EMPTY!) ----
    function drawTopHud() {
      const maxHudW = Math.min(560, Math.max(220, W - 208));
      const hx = 14;
      const hy = 9;
      const hh = 42;

      c.save();
      drawRoundRect(hx, hy, maxHudW, hh, 11);
      c.fillStyle = 'rgba(3, 19, 26, 0.84)';
      c.fill();
      c.strokeStyle = 'rgba(56, 189, 248, 0.32)';
      c.lineWidth = 1.2;
      c.stroke();

      const target = getTargetScore();
      const p1 = state.p1;
      const p2 = state.p2;

      // P1 Left Cluster
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillStyle = PAL.p1;
      c.font = '900 13px "PingFang SC", system-ui, sans-serif';
      c.fillText(`P1 ${Math.round(p1.mass)}%`, hx + 12, hy + 15);

      // P1 Score Pips
      const pipShow = Math.min(target, 7);
      for (let i = 0; i < pipShow; i++) {
        c.beginPath();
        c.arc(hx + 16 + i * 11, hy + 31, 3.6, 0, Math.PI * 2);
        c.fillStyle = i < p1.score ? PAL.p1 : 'rgba(148, 163, 184, 0.25)';
        c.fill();
      }
      if (target > 7) {
        c.fillStyle = PAL.p1Core;
        c.font = '700 10px system-ui, sans-serif';
        c.fillText(`${p1.score}/${target}`, hx + 16 + pipShow * 11, hy + 31);
      }

      // Center Mass Tug-of-War Bar + Timer
      const midX = hx + maxHudW * 0.5;
      const barW = clamp(maxHudW - 220, 84, 210);
      const barH = 7;
      const barX = midX - barW * 0.5;
      const barY = hy + 28;

      const totalM = Math.max(1, p1.mass + p2.mass);
      const p1Frac = clamp(p1.mass / totalM, 0.08, 0.92);

      drawRoundRect(barX, barY, barW, barH, 3.5);
      c.fillStyle = 'rgba(244, 114, 182, 0.78)';
      c.fill();

      c.save();
      c.beginPath();
      c.rect(barX, barY, barW * p1Frac, barH);
      c.clip();
      drawRoundRect(barX, barY, barW, barH, 3.5);
      c.fillStyle = PAL.p1;
      c.fill();
      c.restore();

      // Divider tick on ratio bar
      c.fillStyle = PAL.white;
      c.fillRect(barX + barW * p1Frac - 1, barY - 1.5, 2, barH + 3);

      // Timer readout above bar
      const secs = Math.max(0, Math.ceil(state.roundTimer));
      const urgent = state.phase === 'fight' && secs <= 10;
      c.textAlign = 'center';
      c.fillStyle =
        state.phase === 'overtime'
          ? PAL.equalAmber
          : urgent
          ? PAL.dangerRed
          : PAL.white;
      c.font = '900 13px "PingFang SC", ui-monospace, system-ui, sans-serif';
      const timerTxt =
        state.phase === 'overtime'
          ? '⚡ 加时决胜 (+3%胜)'
          : `第${state.round}皿 · ${secs}s`;
      c.fillText(timerTxt, midX, hy + 14);

      // P2 Right Cluster (inside top-left pill)
      const rx = hx + maxHudW - 12;
      c.textAlign = 'right';
      c.fillStyle = PAL.p2;
      c.font = '900 13px "PingFang SC", system-ui, sans-serif';
      c.fillText(`${Math.round(p2.mass)}% P2`, rx, hy + 15);

      for (let i = 0; i < pipShow; i++) {
        c.beginPath();
        c.arc(rx - 4 - i * 11, hy + 31, 3.6, 0, Math.PI * 2);
        c.fillStyle = i < p2.score ? PAL.p2 : 'rgba(148, 163, 184, 0.25)';
        c.fill();
      }
      if (target > 7) {
        c.fillStyle = PAL.p2Core;
        c.font = '700 10px system-ui, sans-serif';
        c.fillText(`${p2.score}/${target}`, rx - 6 - pipShow * 11, hy + 31);
      }

      c.restore();
    }

    // ---- Persistent Slim Bottom Controls & Readability Strip ----
    function drawBottomControlsStrip() {
      const sh = 26;
      const syTop = H - sh - 4;
      const sw = Math.min(W - 20, 880);
      const sxLeft = (W - sw) * 0.5;

      c.save();
      drawRoundRect(sxLeft, syTop, sw, sh, 8);
      c.fillStyle = 'rgba(2, 13, 19, 0.82)';
      c.fill();
      c.strokeStyle = 'rgba(103, 232, 249, 0.2)';
      c.lineWidth = 1;
      c.stroke();

      c.textAlign = 'center';
      c.textBaseline = 'middle';
      const compact = W < 720;
      c.font = `700 ${compact ? 10.5 : 11.5}px "PingFang SC", system-ui, sans-serif`;
      c.fillStyle = '#cbd5e1';
      const txt = compact
        ? 'P1: WASD喷射 · F急冲 ｜ 蓝圈可吞 · 红圈危险(内P1/外P2) ｜ P2: IJKL喷射 · O急冲'
        : 'P1(翠绿): WASD喷射推进 · F急冲(-6%)  ｜  蓝环可吞 · 红环危险 (内环看P1 / 外环看P2)  ｜  P2(绯粉): IJKL喷射推进 · O急冲(-6%)';
      c.fillText(txt, W * 0.5, syTop + sh * 0.5);
      c.restore();
    }

    // ---- Non-Blocking First-Load "玩法速览" Card (~3.5s, any key fades early) ----
    function drawTutorialCard() {
      if (state.tutorialTimer <= 0) return;
      const alpha = clamp(state.tutorialTimer / 0.45, 0, 1);
      const cw = Math.min(436, W - 28);
      const ch = 132;
      const cx = W * 0.5 - cw * 0.5;
      const cy = Math.max(60, viewMap.cy - sr(295));

      c.save();
      c.globalAlpha = alpha * 0.93;
      drawRoundRect(cx, cy, cw, ch, 13);
      c.fillStyle = 'rgba(3, 19, 26, 0.86)';
      c.fill();
      c.strokeStyle = 'rgba(56, 189, 248, 0.55)';
      c.lineWidth = 1.4;
      c.stroke();

      // Title pill
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillStyle = PAL.rimHighlight;
      c.font = '900 13px "PingFang SC", system-ui, sans-serif';
      c.fillText('🔬 玩法速览 · 喷射反冲吞噬战', cx + 16, cy + 20);

      c.textAlign = 'right';
      c.fillStyle = PAL.textDim;
      c.font = '600 11px "PingFang SC", system-ui, sans-serif';
      c.fillText('不挡操作 · 按任意键收起', cx + cw - 14, cy + 20);

      // Mini diagram icons + 3 crisp lines
      const row1Y = cy + 49;
      const row2Y = cy + 77;
      const row3Y = cy + 105;

      // Icon 1: Green cell ejecting droplets left to thrust right
      c.fillStyle = PAL.moteCyan;
      c.beginPath();
      c.arc(cx + 21, row1Y, 2.4, 0, Math.PI * 2);
      c.arc(cx + 28, row1Y - 2, 3.1, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = PAL.p1;
      c.beginPath();
      c.arc(cx + 41, row1Y, 7.5, 0, Math.PI * 2);
      c.fill();

      // Icon 2: Dual-ring mote (blue inner, red outer)
      c.strokeStyle = PAL.edibleBlue;
      c.lineWidth = 1.8;
      c.beginPath();
      c.arc(cx + 34, row2Y, 5.2, 0, Math.PI * 2);
      c.stroke();
      c.strokeStyle = PAL.dangerRed;
      c.beginPath();
      c.arc(cx + 34, row2Y, 8.5, 0, Math.PI * 2);
      c.stroke();

      // Icon 3: Red anti-matter & Purple repulsor
      c.fillStyle = PAL.antiCore;
      c.beginPath();
      c.arc(cx + 26, row3Y, 5.5, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = PAL.repulsor;
      c.beginPath();
      c.arc(cx + 42, row3Y, 5.8, 0, Math.PI * 2);
      c.fill();

      c.textAlign = 'left';
      c.fillStyle = PAL.white;
      c.font = '700 12px "PingFang SC", system-ui, sans-serif';
      c.fillText('喷射消耗自身质量！越乱喷越小，善用低阻惯性滑行', cx + 58, row1Y);
      c.fillText('大吞小：蓝环可吞噬变大，红环会吸干你 (内P1 / 外P2)', cx + 58, row2Y);
      c.fillText('避开红刺反物质，借紫核脉冲免费弹射；吞掉对手或60s更大获胜', cx + 58, row3Y);

      c.restore();
    }

    // ---- Round End Banner ----
    function drawRoundEndBanner() {
      if (state.phase !== 'roundend') return;
      const bw = Math.min(440, W - 36);
      const bh = 86;
      const bx = W * 0.5 - bw * 0.5;
      const by = viewMap.cy - bh * 0.5;
      const accent =
        state.roundWinner === 1
          ? PAL.p1
          : state.roundWinner === 2
          ? PAL.p2
          : PAL.equalAmber;

      c.save();
      drawRoundRect(bx, by, bw, bh, 14);
      c.fillStyle = 'rgba(3, 19, 26, 0.90)';
      c.fill();
      c.strokeStyle = accent;
      c.lineWidth = 2;
      c.stroke();

      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = accent;
      c.font = '900 19px "PingFang SC", system-ui, sans-serif';
      c.fillText(state.roundTitle, W * 0.5, by + 31);

      c.fillStyle = PAL.white;
      c.font = '700 13px "PingFang SC", system-ui, sans-serif';
      c.fillText(
        `${state.roundSub}  ·  比分 ${state.p1.score} : ${state.p2.score}`,
        W * 0.5,
        by + 60
      );
      c.restore();
    }

    // ---- Match-Over Summary Card with Mechanic-Specific Stats & Rematch Button ----
    function drawMatchOverOverlay() {
      if (state.phase !== 'matchover') return;

      c.save();
      c.fillStyle = 'rgba(1, 8, 12, 0.72)';
      c.fillRect(0, 0, W, H);

      const cw = Math.min(460, W - 28);
      const ch = 314;
      const cx = W * 0.5 - cw * 0.5;
      const cy = Math.max(58, (H - ch) * 0.5);
      const winP = state.matchWinner === 1 ? state.p1 : state.p2;

      drawRoundRect(cx, cy, cw, ch, 16);
      c.fillStyle = 'rgba(4, 24, 34, 0.96)';
      c.fill();
      c.strokeStyle = winP.mainCol;
      c.lineWidth = 2.2;
      c.stroke();

      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = PAL.rimHighlight;
      c.font = '800 12px "PingFang SC", system-ui, sans-serif';
      c.fillText('🔬 荧光培养皿生态霸主 · 决胜报告', W * 0.5, cy + 28);

      c.fillStyle = winP.mainCol;
      c.font = '900 24px "PingFang SC", system-ui, sans-serif';
      c.fillText(`${winP.name} 夺冠!`, W * 0.5, cy + 62);

      c.fillStyle = PAL.white;
      c.font = '900 32px ui-monospace, system-ui, sans-serif';
      c.fillText(`${state.p1.score}  :  ${state.p2.score}`, W * 0.5, cy + 102);

      // Per-player Osmos Stats Box
      const sxBox = cx + 20;
      const syBox = cy + 128;
      const swBox = cw - 40;
      const shBox = 112;
      drawRoundRect(sxBox, syBox, swBox, shBox, 10);
      c.fillStyle = 'rgba(2, 13, 19, 0.85)';
      c.fill();
      c.strokeStyle = 'rgba(103, 232, 249, 0.22)';
      c.lineWidth = 1;
      c.stroke();

      const rows = [
        ['峰值体型', `${Math.round(state.p1.peakMass)}%`, `${Math.round(state.p2.peakMass)}%`],
        ['吞噬细胞', `${state.p1.cellsEaten} 个`, `${state.p2.cellsEaten} 个`],
        ['喷射耗质', `${Math.round(state.p1.massEjected)}%`, `${Math.round(state.p2.massEjected)}%`],
        ['急冲次数', `${state.p1.dashesUsed} 次`, `${state.p2.dashesUsed} 次`],
      ];

      c.font = '700 12px "PingFang SC", system-ui, sans-serif';
      for (let r = 0; r < rows.length; r++) {
        const ry = syBox + 18 + r * 25;
        c.textAlign = 'left';
        c.fillStyle = PAL.p1Core;
        c.fillText(`P1  ${rows[r][1]}`, sxBox + 16, ry);

        c.textAlign = 'center';
        c.fillStyle = PAL.textDim;
        c.fillText(rows[r][0], W * 0.5, ry);

        c.textAlign = 'right';
        c.fillStyle = PAL.p2Core;
        c.fillText(`${rows[r][2]}  P2`, sxBox + swBox - 16, ry);
      }

      // Clickable "再来一局" Button
      const bw = 216;
      const bh = 44;
      const bx = W * 0.5 - bw * 0.5;
      const by = cy + ch - 58;
      rematchRect = { x: bx, y: by, w: bw, h: bh };

      drawRoundRect(bx, by, bw, bh, 11);
      c.fillStyle = winP.midCol;
      c.fill();
      c.strokeStyle = winP.coreCol;
      c.lineWidth = 1.6;
      c.stroke();

      c.textAlign = 'center';
      c.fillStyle = PAL.white;
      c.font = '900 15px "PingFang SC", system-ui, sans-serif';
      c.fillText('再来一局 (空格 / 回车)', W * 0.5, by + bh * 0.5);

      c.restore();
    }

    function render() {
      if (!state || ctx.isHeadlessFastForward?.()) return;
      c.save();
      if (state.shake > 0.1) {
        c.translate(
          Math.sin(state.time * 97) * 0.5 * state.shake,
          Math.cos(state.time * 131) * 0.5 * state.shake
        );
      }

      drawMicroscopeStage();
      drawRipplesAndDrainLinks();
      drawMotes();

      // Draw smaller player first so larger engulfing player visually overlaps on top
      if (state.p1.mass <= state.p2.mass) {
        drawPlayerCell(state.p1, state.p2);
        drawPlayerCell(state.p2, state.p1);
      } else {
        drawPlayerCell(state.p2, state.p1);
        drawPlayerCell(state.p1, state.p2);
      }

      drawParticlesAndCallouts();
      c.restore();

      // Screen-anchored UI overlays
      drawTopHud();
      drawBottomControlsStrip();
      drawTutorialCard();
      drawRoundEndBanner();
      drawMatchOverOverlay();
    }

    // ---- Event Listeners (Strictly via ctx.onKey & ctx.addCleanup) ----
    const KEY_FALLBACK = {
      w: 'KeyW',
      W: 'KeyW',
      a: 'KeyA',
      A: 'KeyA',
      s: 'KeyS',
      S: 'KeyS',
      d: 'KeyD',
      D: 'KeyD',
      f: 'KeyF',
      F: 'KeyF',
      ArrowUp: 'ArrowUp',
      ArrowDown: 'ArrowDown',
      ArrowLeft: 'ArrowLeft',
      ArrowRight: 'ArrowRight',
      Enter: 'Enter',
      ' ': 'Space',
    };

    ctx.onKey((e) => {
      const code = e.code || KEY_FALLBACK[e.key] || '';
      if (!code) return;
      if (PREVENT_CODES.has(code)) e.preventDefault();
      hasInteracted = true;
      heldKeys.add(code);

      if (e.repeat) return;

      if (state && state.tutorialTimer > 0) {
        state.tutorialDismissing = true;
      }

      if (state && state.phase === 'matchover') {
        if (code === 'Space' || code === 'Enter') {
          resetMatch();
        }
        return;
      }

      if (state && (state.phase === 'fight' || state.phase === 'overtime')) {
        if (code === 'KeyF') {
          triggerDash(state.p1, true);
        } else if (code === 'Enter') {
          triggerDash(state.p2, false);
        }
      }
    }, 'keydown');

    ctx.onKey((e) => {
      const code = e.code || KEY_FALLBACK[e.key] || '';
      if (code) heldKeys.delete(code);
    }, 'keyup');

    const onPointerDown = (e) => {
      hasInteracted = true;
      if (!state) return;
      if (state.tutorialTimer > 0) {
        state.tutorialDismissing = true;
      }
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

    initBgSpores();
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
