// p066 - 云端独木桥·三段剑 (Skybridge Nidhogg Duel)
// Visual Style: 极简高反差落日剪影 (High-Contrast Minimalist Sunset)
// Palette: ['#fde68a', '#be123c', '#18181b']

export default {
  id: 'p066',
  mount(container, ctx) {
    const { clamp, lerp, createHiDPICanvas, createSeededRng } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;

    const PAL = {
      white: '#fffbeb',
      goldPale: '#fef9c3',
      gold: '#fde68a',
      goldWarm: '#fbbf24',
      amber: '#f59e0b',
      orange: '#ea580c',
      roseSoft: '#fda4af',
      roseBright: '#fb7185',
      crimsonBright: '#e11d48',
      crimson: '#be123c',
      crimsonDeep: '#881337',
      plum: '#4c0d25',
      plumDark: '#230714',
      ink: '#18181b',
      inkDeep: '#0d0d10',
      inkSoft: '#27272a',
    };

    const DEFAULT_TARGET = 5;
    function getTargetScore() {
      const cfg = ctx.getCustomScoreConfig?.();
      return cfg && cfg.targetScore > 0 ? cfg.targetScore : DEFAULT_TARGET;
    }

    // Logical 1000-unit arena constants
    const BRIDGE_MIN = 88;
    const BRIDGE_MAX = 912;
    const BRIDGE_CENTER = 500;
    const MIN_SEPARATION = 62;
    const BIND_SEPARATION = 132;
    const IDLE_BLADE_REACH = 104;
    const LOCK_RANGE = IDLE_BLADE_REACH * 2 - 4;
    const DISARM_RANGE = IDLE_BLADE_REACH * 2 - 8;
    const LUNGE_REACH = 148;
    const THROW_HOLD_TIME = 0.28;
    const PICKUP_RANGE = 66;
    const GRAVITY = 1280;
    const SWORD_GRAVITY = 1140;
    const STANCE_Y = [-36, -72, -108]; // 0 LOW, 1 MID, 2 HIGH
    const STANCE_ANG = [0.13, 0, -0.14];
    const STANCE_LABELS = ['低', '中', '高'];

    const heldKeys = new Set();
    let rematchRect = { x: 0, y: 0, w: 0, h: 0 };
    let hoverRematch = false;

    // Seeded deterministic backdrop geometry
    const bgRng = createSeededRng(66174);
    const mountains = [0, 1, 2].map((layer) => {
      const pts = [];
      const steps = 16 + layer * 4;
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const valley = Math.pow(Math.abs(u - 0.5) * 2, 1.35);
        const ridge = (bgRng() - 0.35) * (0.28 - layer * 0.05);
        const h = clamp(0.12 + valley * (0.42 + layer * 0.08) + ridge, 0.06, 0.78);
        pts.push({ u, h });
      }
      return pts;
    });
    const clouds = Array.from({ length: 11 }, (_, i) => ({
      u: (i / 11) + bgRng() * 0.08,
      yFrac: 0.14 + bgRng() * 0.44,
      w: 0.14 + bgRng() * 0.2,
      h: 10 + bgRng() * 18,
      speed: 0.003 + bgRng() * 0.006,
      tint: i % 3 === 0 ? 0 : i % 3 === 1 ? 1 : 2,
    }));
    const birds = Array.from({ length: 7 }, (_, i) => ({
      u: 0.18 + bgRng() * 0.64,
      yFrac: 0.2 + bgRng() * 0.28,
      speed: 0.009 + bgRng() * 0.008,
      size: 4 + bgRng() * 4.5,
      phase: i * 1.4 + bgRng() * 3,
      dir: i % 4 === 0 ? -1 : 1,
    }));
    const planks = Array.from({ length: 58 }, (_, i) => ({
      t: i / 57,
      w: 14.2 + (bgRng() - 0.5) * 2.2,
      tilt: (bgRng() - 0.5) * 0.035,
      thick: 8 + bgRng() * 3.5,
      rim: 0.5 + bgRng() * 0.5,
    }));
    const lanternXs = [154, 290, 430, 570, 710, 846];
    let embers = [];

    // Logical-to-screen projection
    const viewMap = { ox: 0, scale: 1, sy: 1, floorY: 0 };
    function computeViewMap() {
      const sidePad = Math.max(14, W * 0.024);
      viewMap.scale = (W - sidePad * 2) / 1000;
      viewMap.ox = sidePad;
      viewMap.sy = clamp(Math.min(viewMap.scale * 1.04, H / 510), 0.62, 1.36);
      viewMap.floorY = H * 0.72;
    }
    const toX = (lx) => viewMap.ox + lx * viewMap.scale;
    const toY = (ly, base = viewMap.floorY) => base + ly * viewMap.sy;

    function initEmbers() {
      embers = [];
      for (let i = 0; i < 42; i++) {
        embers.push({
          x: Math.random() * W,
          y: Math.random() * H * 0.88,
          r: 1.1 + Math.random() * 2.2,
          vx: 14 + Math.random() * 26,
          vy: -10 - Math.random() * 20,
          phase: Math.random() * Math.PI * 2,
          alpha: 0.25 + Math.random() * 0.5,
          isPetal: i % 5 === 0,
        });
      }
    }

    // ---- Audio Foley (multi-oscillator Web Audio) ----
    function playStanceFlick(up) {
      ctx.audio.playNoise(0.055, up ? 0.14 : 0.1, up ? 2000 : 1200, up ? 6400 : 4200);
      ctx.audio.playTone(up ? 620 : 520, 0.06, 'triangle', 0.09, up ? 1120 : 340);
    }
    function playBladeLock() {
      ctx.audio.playTone(1860 + Math.random() * 140, 0.16, 'triangle', 0.24, 1540);
      ctx.audio.playTone(2840 + Math.random() * 200, 0.12, 'sine', 0.16, 2520);
      ctx.audio.playNoise(0.04, 0.22, 2600, 7800);
    }
    function playParry(perfect = false) {
      const boost = perfect ? 1.12 : 1;
      ctx.audio.playTone(1480 * boost, perfect ? 0.34 : 0.24, 'triangle', 0.32, 1140 * boost);
      ctx.audio.playTone(2380 * boost, perfect ? 0.28 : 0.19, 'sine', 0.24, 2120 * boost);
      if (perfect) ctx.audio.playTone(3520, 0.22, 'sine', 0.15, 3180);
      ctx.audio.playNoise(0.06, 0.3, 2200, 8000);
    }
    function playDisarm() {
      ctx.audio.playTone(940, 0.18, 'sawtooth', 0.16, 2560);
      ctx.audio.playTone(2180, 0.38, 'triangle', 0.28, 1320);
      ctx.audio.playTone(3280, 0.3, 'sine', 0.18, 2480);
      ctx.audio.playNoise(0.08, 0.3, 1800, 7600);
    }
    function playLunge() {
      ctx.audio.playNoise(0.095, 0.24, 1500, 6200);
      ctx.audio.playTone(580, 0.09, 'triangle', 0.16, 210);
    }
    function playThrowReady() {
      ctx.audio.playTone(1960, 0.11, 'sine', 0.11, 2480);
    }
    function playThrow() {
      ctx.audio.playNoise(0.16, 0.26, 1200, 5600);
      ctx.audio.playTone(720, 0.14, 'triangle', 0.16, 1260);
      ctx.audio.playTone(460, 0.16, 'sine', 0.12, 240);
    }
    function playSwordStick() {
      ctx.audio.playTone(170, 0.09, 'triangle', 0.22, 68);
      ctx.audio.playTone(980, 0.18, 'sine', 0.12, 820);
      ctx.audio.playNoise(0.045, 0.16, 400, 2400);
    }
    function playPickup() {
      ctx.audio.playTone(1040, 0.12, 'triangle', 0.16, 1860);
      ctx.audio.playNoise(0.05, 0.14, 2400, 6800);
    }
    function playHop() {
      ctx.audio.playNoise(0.05, 0.12, 600, 2600);
      ctx.audio.playTone(220, 0.08, 'sine', 0.1, 360);
    }
    function playTackle(hit = false) {
      if (hit) {
        ctx.audio.playTone(150, 0.18, 'triangle', 0.34, 52);
        ctx.audio.playNoise(0.09, 0.3, 320, 1900);
      } else {
        ctx.audio.playNoise(0.11, 0.2, 500, 2800);
        ctx.audio.playTone(260, 0.1, 'triangle', 0.14, 130);
      }
    }
    function playKill() {
      ctx.audio.playTone(135, 0.42, 'triangle', 0.42, 42);
      ctx.audio.playTone(2960, 0.16, 'sawtooth', 0.14, 620);
      ctx.audio.playTone(880, 0.32, 'sine', 0.18, 440);
      ctx.audio.playNoise(0.16, 0.32, 900, 5400);
    }
    function playGong(fight = false) {
      if (fight) {
        ctx.audio.playTone(528, 0.28, 'triangle', 0.22, 518);
        ctx.audio.playTone(792, 0.24, 'sine', 0.14, 780);
      } else {
        ctx.audio.playTone(330, 0.45, 'triangle', 0.2, 318);
        ctx.audio.playTone(495, 0.38, 'sine', 0.12, 482);
      }
    }

    // ---- Fighter & World State ----
    function makeScarf(x, y, dir = 1) {
      return Array.from({ length: 7 }, (_, i) => ({ x: x - dir * i * 8, y }));
    }

    function makeFighter(id, dir, startX, name, accent, accentBright, hat, keyAtk) {
      return {
        id,
        dir,
        x: startX,
        y: 0,
        vx: 0,
        vy: 0,
        name,
        accent,
        accentBright,
        hat, // 'ponytail' | 'kasa'
        keyAtk,
        score: 0,
        parries: 0,
        disarms: 0,
        throwKills: 0,
        hasSword: true,
        stance: 1,
        stanceVis: 1,
        stanceVel: 0,
        stanceHoldTime: 0.3,
        stanceChangedAt: -9,
        stanceDir: 0,
        stanceFlash: 0,
        // 'idle' | 'throwAim' | 'lungeStart' | 'lungeActive' | 'lungeRec' | 'throwRec' | 'tackleStart' | 'tackleActive' | 'tackleRec' | 'stagger' | 'hit'
        state: 'idle',
        stateTimer: 0,
        stateDur: 0,
        lungeStartedAt: 0,
        lungeHitDone: false,
        holdingAtk: false,
        holdTime: 0,
        throwReady: false,
        lungeExtend: 0,
        cockVis: 0,
        tackleVis: 0,
        bladeFlex: 0,
        stepPhase: 0,
        hitFlash: 0,
        deathAngle: 0,
        pickupFlash: 0,
        bladeTrail: [],
        scarf: makeScarf(startX, -90, dir),
      };
    }

    let state = null;
    let lastHudTarget = DEFAULT_TARGET;

    function getRival(f) {
      return f.id === 1 ? state.p2 : state.p1;
    }

    function getPlayer(id) {
      return id === 1 ? state.p1 : state.p2;
    }

    function bridgeSag(lx) {
      const u = clamp((lx - 54) / 892, 0, 1);
      let y = Math.sin(u * Math.PI) * 9;
      if (state) {
        for (const wv of state.bridgeWaves) {
          const distX = Math.abs(lx - wv.lx);
          if (distX < 180) {
            const k = (1 - distX / 180) * (wv.life / wv.maxLife);
            y += Math.sin(wv.phase - distX * 0.045) * wv.amp * k;
          }
        }
      }
      return y;
    }

    function addBridgeWave(lx, amp = 5) {
      state.bridgeWaves.push({ lx, amp, phase: 0, life: 0.45, maxLife: 0.45 });
      if (state.bridgeWaves.length > 6) state.bridgeWaves.shift();
    }

    function impulseLanterns(force) {
      state.lanternVel += force;
    }

    function resetFighter(f, startX) {
      f.x = startX;
      f.y = 0;
      f.vx = 0;
      f.vy = 0;
      f.hasSword = true;
      f.stance = 1;
      f.stanceVis = 1;
      f.stanceVel = 0;
      f.stanceHoldTime = 0.3;
      f.stanceChangedAt = -9;
      f.stanceDir = 0;
      f.stanceFlash = 0;
      f.state = 'idle';
      f.stateTimer = 0;
      f.stateDur = 0;
      f.lungeHitDone = false;
      f.holdingAtk = false;
      f.holdTime = 0;
      f.throwReady = false;
      f.lungeExtend = 0;
      f.cockVis = 0;
      f.tackleVis = 0;
      f.bladeFlex = 0;
      f.hitFlash = 0;
      f.deathAngle = 0;
      f.pickupFlash = 0;
      f.bladeTrail = [];
      f.scarf = makeScarf(startX - f.dir * 8, -90, f.dir);
    }

    function resetMatch() {
      hoverRematch = false;
      view.canvas.style.cursor = 'default';
      state = {
        phase: 'intro', // 'intro' | 'fight' | 'kill' | 'matchover'
        round: 1,
        introTimer: 0.9,
        killTimer: 0,
        matchOverCooldown: 0,
        hitStop: 0,
        timeScale: 1,
        shake: 0,
        shakeDirX: 0,
        shakeDirY: 0,
        killFlash: 0,
        time: 0,
        roundTimer: 0,
        longestRound: 0,
        clashes: 0,
        rally: 0,
        maxRally: 0,
        bladeLocked: false,
        lockClangCd: 0,
        lastWinner: 0,
        winner: 0,
        killLabel: '',
        killSub: '',
        lanternAng: 0,
        lanternVel: 0.3,
        bridgeWaves: [],
        swords: [],
        sparks: [],
        puffs: [],
        rings: [],
        slashes: [],
        petals: [],
        callouts: [],
        p1: makeFighter(1, 1, 315, 'P1 绯影', PAL.crimsonBright, PAL.roseSoft, 'ponytail', 'F'),
        p2: makeFighter(2, -1, 685, 'P2 鎏金', PAL.gold, PAL.goldPale, 'kasa', 'O'),
      };
      computeViewMap();
      ctx.reportState('playing');
      ctx.reportScore(0);
      updateHud();
      playGong(false);
    }

    function resetRound() {
      resetFighter(state.p1, 315);
      resetFighter(state.p2, 685);
      state.round += 1;
      state.phase = 'intro';
      state.introTimer = 0.78;
      state.timeScale = 1;
      state.hitStop = 0;
      state.killFlash = 0;
      state.roundTimer = 0;
      state.rally = 0;
      state.bladeLocked = false;
      state.lockClangCd = 0;
      state.lastWinner = 0;
      state.swords = [];
      state.slashes = [];
      state.rings = [];
      state.sparks = [];
      state.puffs = [];
      state.bridgeWaves = [];
      updateHud();
      ctx.audio.sfx('click', 'wood');
    }

    function updateHud() {
      if (!state) return;
      const target = getTargetScore();
      lastHudTarget = target;
      ctx.setHudInfo(`P1 ${state.p1.score} : ${state.p2.score} P2 · 第${state.round}局 (先得${target}分夺冠)`);
    }

    // ---- VFX Spawners ----
    function addCallout(text, lx, ly, color = PAL.goldPale, dur = 1.05, size = 19) {
      state.callouts.push({ text, lx: clamp(lx, 120, 880), ly, color, life: dur, maxLife: dur, size });
    }

    function spawnSparks(lx, ly, count, color = PAL.goldPale, speed = 300, spreadBias = 0) {
      for (let i = 0; i < count; i++) {
        const ang = spreadBias ? (Math.random() - 0.5) * 1.6 + spreadBias : Math.random() * Math.PI * 2;
        const spd = speed * (0.35 + Math.random() * 0.95);
        state.sparks.push({
          lx,
          ly,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 65,
          life: 0.2 + Math.random() * 0.26,
          maxLife: 0.46,
          color,
          w: 1.8 + Math.random() * 1.6,
        });
      }
    }

    function spawnPuff(lx, dir, count = 4) {
      for (let i = 0; i < count; i++) {
        state.puffs.push({
          lx: lx - dir * (4 + Math.random() * 10),
          ly: -2 - Math.random() * 5,
          vx: -dir * (28 + Math.random() * 50) + (Math.random() - 0.5) * 20,
          vy: -14 - Math.random() * 28,
          r: 3 + Math.random() * 4.5,
          life: 0.24 + Math.random() * 0.18,
          maxLife: 0.42,
        });
      }
    }

    function spawnRing(lx, ly, maxR, color = PAL.goldPale, dur = 0.28) {
      state.rings.push({ lx, ly, maxR, color, life: dur, maxLife: dur });
    }

    function spawnSlash(lx, ly, angle, len, color = PAL.goldPale, dur = 0.24) {
      state.slashes.push({ lx, ly, angle, len, color, life: dur, maxLife: dur });
    }

    function spawnKillPetals(lx, ly, dir, color) {
      for (let i = 0; i < 28; i++) {
        const ang = (Math.random() - 0.5) * 1.35 + (dir > 0 ? -0.18 : Math.PI + 0.18);
        const spd = 120 + Math.random() * 390;
        state.petals.push({
          lx,
          ly,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 60,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 14,
          size: 4 + Math.random() * 7,
          color: i % 3 === 0 ? PAL.inkDeep : i % 3 === 1 ? color : PAL.gold,
          life: 0.75 + Math.random() * 0.65,
          maxLife: 1.4,
        });
      }
    }

    function addShake(amount, dirX = 0, dirY = 0) {
      state.shake = Math.max(state.shake, amount);
      state.shakeDirX = dirX;
      state.shakeDirY = dirY;
    }

    function bumpRally() {
      state.rally += 1;
      if (state.rally > state.maxRally) state.maxRally = state.rally;
    }

    // ---- Sword Pose Geometry (shared by combat & renderer for exact hitboxes) ----
    function getSwordPose(f) {
      const d = f.dir;
      const sv = f.stanceVis;
      const lowToMid = clamp(sv, 0, 1);
      const midToHigh = clamp(sv - 1, 0, 1);
      let baseY = lerp(STANCE_Y[0], STANCE_Y[1], lowToMid);
      if (sv > 1) baseY = lerp(STANCE_Y[1], STANCE_Y[2], midToHigh);
      let ang = lerp(STANCE_ANG[0], STANCE_ANG[1], lowToMid);
      if (sv > 1) ang = lerp(STANCE_ANG[1], STANCE_ANG[2], midToHigh);

      const lunge = f.lungeExtend;
      const cock = f.cockVis;
      const breath = Math.sin(state.time * 4.6 + f.id * 2) * 1.6;
      const handX = f.x + d * (22 + lunge * 44 - cock * 38);
      const handY = f.y + baseY + breath - cock * 14 - Math.max(0, -lunge) * 4;
      const bladeLen = 82;
      const finalAng = ang * (1 - Math.max(0, lunge) * 0.75) - cock * 0.22;
      const tipX = handX + d * Math.cos(finalAng) * bladeLen;
      const tipY = handY + Math.sin(finalAng) * bladeLen + f.bladeFlex * 10;
      return { handX, handY, tipX, tipY, ang: finalAng, bladeLen };
    }

    // ---- Sword Spawning ----
    function spawnDroppedSword(owner, x, y, vx, vy, angVel) {
      state.swords.push({
        x: clamp(x, BRIDGE_MIN + 28, BRIDGE_MAX - 28),
        y: Math.min(y, -12),
        vx,
        vy,
        angle: owner.dir > 0 ? 0.2 : Math.PI - 0.2,
        angVel,
        mode: 'flying',
        ownerId: owner.id,
        stance: owner.stance,
        accent: owner.accent,
        accentBright: owner.accentBright,
        trail: [],
        glintPhase: Math.random() * Math.PI * 2,
        stickAngle: 0,
        age: 0,
        passedRival: 0,
      });
    }

    // ---- Combat Actions ----
    function triggerBladeLock(a, b) {
      state.bladeLocked = true;
      if (state.lockClangCd > 0) return;
      state.lockClangCd = 0.24;
      state.clashes += 1;
      bumpRally();
      const midX = (a.x + b.x) * 0.5;
      const midY = (a.y + b.y) * 0.5 + STANCE_Y[a.stance];
      a.bladeFlex = -0.45;
      b.bladeFlex = 0.45;
      a.vx = lerp(a.vx, -a.dir * 85, 0.7);
      b.vx = lerp(b.vx, -b.dir * 85, 0.7);
      spawnSparks(midX, midY, 13, PAL.goldPale, 250);
      spawnRing(midX, midY, 26, PAL.gold, 0.18);
      addShake(3.2);
      playBladeLock();
    }

    function triggerDisarm(attacker, victim) {
      attacker.disarms += 1;
      state.clashes += 1;
      bumpRally();
      state.bladeLocked = false;
      state.lockClangCd = 0.3;

      const pose = getSwordPose(victim);
      victim.hasSword = false;
      victim.holdingAtk = false;
      victim.holdTime = 0;
      victim.throwReady = false;
      victim.state = 'stagger';
      victim.stateDur = 0.34;
      victim.stateTimer = 0.34;
      victim.vx = -victim.dir * 270;
      victim.hitFlash = 0.75;

      attacker.bladeFlex = -0.9;
      attacker.vx *= 0.35;

      // Bias sword arc upward & behind victim (or inward if victim is cornered) so it always lands on bridge
      const distToEdge = victim.dir > 0 ? victim.x - BRIDGE_MIN : BRIDGE_MAX - victim.x;
      const launchDir = distToEdge < 140 ? victim.dir : -victim.dir;
      const throwVx = launchDir * (120 + Math.random() * 90);
      spawnDroppedSword(victim, pose.handX + victim.dir * 26, pose.handY - 6, throwVx, -520, attacker.dir * 19);

      const midX = (attacker.x + victim.x) * 0.5;
      const midY = STANCE_Y[clamp(victim.stance, 0, 2)] - 12;
      spawnSparks(midX, midY, 26, PAL.goldPale, 360, -Math.PI * 0.5);
      spawnSparks(midX, midY, 12, attacker.accent, 280);
      spawnSlash(midX, midY, -attacker.dir * 1.15, 118, PAL.goldPale, 0.24);
      spawnRing(midX, midY, 46, PAL.gold, 0.26);
      addBridgeWave(midX, 5.5);
      impulseLanterns(attacker.dir * 1.6);
      state.hitStop = 0.095;
      addShake(10, attacker.dir * 5, -4);
      playDisarm();
      addCallout('DISARM! 挑飞佩剑!', midX, midY - 62, PAL.goldPale, 1.15, 20);
    }

    function shiftStance(f, delta) {
      if (state.phase !== 'fight') return;
      if (f.state !== 'idle' && f.state !== 'throwAim') return;

      // Unarmed agility: W hops, S ducks/fast-falls
      if (!f.hasSword) {
        if (delta > 0 && f.y >= -1) {
          f.vy = -415;
          f.stance = 2;
          f.stanceVis = 2;
          spawnPuff(f.x, f.dir, 5);
          playHop();
        } else if (delta < 0) {
          f.stance = 0;
          if (f.y < 0) f.vy = Math.max(f.vy, 280);
        }
        return;
      }

      // Deliberate hop when pressing Up while already settled in HIGH stance (vault thrown swords)
      if (delta > 0 && f.stance === 2) {
        if (f.state === 'idle' && !f.holdingAtk && f.y >= -1 && f.stanceHoldTime >= 0.16) {
          f.vy = -400;
          spawnPuff(f.x, f.dir, 5);
          playHop();
        }
        return;
      }

      const next = clamp(f.stance + delta, 0, 2);
      if (next === f.stance) return;

      const prev = f.stance;
      f.stance = next;
      f.stanceHoldTime = 0;
      f.stanceChangedAt = state.time;
      f.stanceDir = delta;
      f.stanceFlash = 1;
      f.stanceVel += delta * 9.5;
      playStanceFlick(delta > 0);

      const rival = getRival(f);
      const d = Math.abs(rival.x - f.x);
      const rivalCanBind =
        rival.hasSword &&
        Math.abs(rival.y - f.y) < 38 &&
        (rival.state === 'idle' || rival.state === 'throwAim' || rival.state === 'lungeStart');

      // Sweeping UP through a rival's engaged blade disarms them!
      if (
        delta > 0 &&
        f.state === 'idle' &&
        d <= DISARM_RANGE &&
        rival.hasSword &&
        Math.abs(rival.y - f.y) < 38 &&
        rival.stance === prev &&
        (rivalCanBind || rival.state === 'lungeRec' || rival.state === 'stagger')
      ) {
        triggerDisarm(f, rival);
        return;
      }

      // Shifting INTO a rival's matching blade immediately clangs & locks!
      if (rivalCanBind && d <= LOCK_RANGE && rival.stance === next) {
        triggerBladeLock(f, rival);
      } else if (state.bladeLocked && next !== rival.stance) {
        state.bladeLocked = false;
      }
    }

    function triggerLunge(f, held = 0) {
      if (state.phase !== 'fight' || !f.hasSword || f.state !== 'idle') return;
      f.state = 'lungeStart';
      f.stateDur = clamp(0.072 - held * 0.45, 0.03, 0.068);
      f.stateTimer = f.stateDur;
      f.lungeHitDone = false;
      f.vx *= 0.35;
      spawnPuff(f.x, f.dir, 5);
      playLunge();
    }

    function triggerThrow(f) {
      if (state.phase !== 'fight' || !f.hasSword) return;
      const pose = getSwordPose(f);
      f.hasSword = false;
      f.state = 'throwRec';
      f.stateDur = 0.19;
      f.stateTimer = 0.19;
      f.vx = -f.dir * 95;
      f.cockVis = 0;

      state.swords.push({
        x: f.x + f.dir * 42,
        y: f.y + STANCE_Y[f.stance],
        vx: f.dir * 770,
        vy: 0,
        angle: f.dir > 0 ? 0 : Math.PI,
        angVel: f.dir * 27,
        mode: 'thrown',
        ownerId: f.id,
        stance: f.stance,
        accent: f.accent,
        accentBright: f.accentBright,
        trail: [],
        glintPhase: 0,
        stickAngle: 0,
        age: 0,
        passedRival: 0,
      });

      spawnPuff(f.x, f.dir, 6);
      spawnSparks(pose.handX + f.dir * 30, pose.handY, 10, f.accentBright, 220);
      addShake(3.5, f.dir * 3, 0);
      impulseLanterns(f.dir * 0.9);
      playThrow();
      addCallout('THROW! 掷剑!', f.x + f.dir * 28, -138, f.accentBright, 0.72, 16);
    }

    function tryPickupOrTackle(f) {
      if (state.phase !== 'fight' || f.state !== 'idle' || f.hasSword) return;
      // Pick up closest stuck sword within reach
      let bestIdx = -1;
      let bestDist = PICKUP_RANGE;
      for (let i = 0; i < state.swords.length; i++) {
        const s = state.swords[i];
        if (s.mode !== 'stuck') continue;
        const dx = Math.abs(s.x - f.x);
        if (dx <= bestDist && Math.abs(f.y) < 38) {
          bestDist = dx;
          bestIdx = i;
        }
      }
      if (bestIdx >= 0) {
        const s = state.swords.splice(bestIdx, 1)[0];
        f.hasSword = true;
        f.stance = 1;
        f.stanceVis = 0.2;
        f.stanceVel = 6;
        f.pickupFlash = 1;
        spawnSparks(s.x, -36, 14, f.accentBright, 210);
        spawnRing(s.x, -36, 30, PAL.gold, 0.2);
        playPickup();
        addCallout('EQUIP! 拾剑!', f.x, -126, PAL.goldPale, 0.7, 16);
        return;
      }

      // Unarmed dive-kick / tackle
      f.state = 'tackleStart';
      f.stateDur = 0.055;
      f.stateTimer = 0.055;
      f.lungeHitDone = false;
      f.stance = 1;
      spawnPuff(f.x, f.dir, 6);
      playTackle(false);
    }

    function handleParry(attacker, defender) {
      const perfect = state.time - defender.stanceChangedAt <= 0.19;
      defender.parries += 1;
      state.clashes += 1;
      bumpRally();
      state.bladeLocked = false;
      state.lockClangCd = 0.24;

      attacker.state = 'stagger';
      attacker.stateDur = perfect ? 0.48 : 0.36;
      attacker.stateTimer = attacker.stateDur;
      attacker.vx = -attacker.dir * (perfect ? 350 : 295);
      attacker.bladeFlex = -1;
      attacker.lungeHitDone = true;

      defender.holdingAtk = false;
      defender.holdTime = 0;
      defender.throwReady = false;
      if (defender.state === 'throwAim') defender.state = 'idle';
      defender.vx = -defender.dir * 125;
      defender.bladeFlex = 0.75;

      const midX = (attacker.x + defender.x) * 0.5;
      const midY = STANCE_Y[defender.stance] + defender.y * 0.5;
      spawnSparks(midX, midY, perfect ? 28 : 20, PAL.goldPale, 340);
      spawnSparks(midX, midY, 10, defender.accent, 250);
      spawnRing(midX, midY, perfect ? 52 : 36, PAL.goldPale, 0.24);
      addBridgeWave(midX, 5);
      impulseLanterns(attacker.dir * 1.4);
      state.hitStop = perfect ? 0.095 : 0.075;
      addShake(perfect ? 9.5 : 7.5, attacker.dir * 4, 0);
      playParry(perfect);
      addCallout(
        perfect ? 'PARRY! 瞬架弹开!' : 'BLOCK! 架势挡下!',
        midX,
        midY - 62,
        perfect ? PAL.goldPale : PAL.gold,
        0.95,
        perfect ? 19 : 17
      );
    }

    function handleLungeClash(a, b) {
      state.clashes += 1;
      bumpRally();
      state.bladeLocked = false;
      state.lockClangCd = 0.25;
      for (const f of [a, b]) {
        f.state = 'lungeRec';
        f.stateDur = 0.22;
        f.stateTimer = 0.22;
        f.vx = -f.dir * 290;
        f.bladeFlex = -0.85 * f.dir;
        f.lungeHitDone = true;
      }
      const midX = (a.x + b.x) * 0.5;
      const midY = STANCE_Y[a.stance];
      spawnSparks(midX, midY, 26, PAL.goldPale, 330);
      spawnRing(midX, midY, 44, PAL.gold, 0.24);
      addBridgeWave(midX, 5.5);
      state.hitStop = 0.075;
      addShake(8);
      playParry(false);
      addCallout('CLASH! 剑锋相交!', midX, midY - 64, PAL.goldPale, 0.9, 18);
    }

    function scoreKill(attacker, defender, reason, hitX, hitY) {
      if (state.phase !== 'fight') return;
      attacker.score += 1;
      if (reason === 'throw') attacker.throwKills += 1;
      if (state.roundTimer > state.longestRound) state.longestRound = state.roundTimer;

      // Drop defender's sword dramatically in slow-mo
      if (defender.hasSword) {
        const pose = getSwordPose(defender);
        defender.hasSword = false;
        spawnDroppedSword(defender, pose.handX, pose.handY, attacker.dir * 120, -240, attacker.dir * 10);
      }

      defender.state = 'hit';
      defender.stateTimer = 1.6;
      defender.hitFlash = 1;
      defender.holdingAtk = false;
      defender.throwReady = false;
      defender.vx = attacker.dir * 280;
      defender.vy = -120;
      attacker.bladeFlex = 1.1;

      state.phase = 'kill';
      state.lastWinner = attacker.id;
      const target = getTargetScore();
      state.killTimer = attacker.score >= target ? 1.3 : 1.4;
      state.hitStop = 0.135;
      state.timeScale = 0.18;
      state.killFlash = 0.14;
      addShake(14, attacker.dir * 8, -2);
      addBridgeWave(hitX, 9);
      impulseLanterns(attacker.dir * 3.4);

      spawnSparks(hitX, hitY, 32, PAL.goldPale, 420);
      spawnSparks(hitX, hitY, 18, attacker.accent, 340);
      spawnKillPetals(hitX, hitY, attacker.dir, attacker.accent);
      spawnSlash(hitX, hitY, attacker.dir * -0.14 + (Math.random() - 0.5) * 0.25, 290, PAL.goldPale, 0.34);
      spawnRing(hitX, hitY, 76, attacker.accentBright, 0.36);
      playKill();

      if (reason === 'throw') {
        state.killLabel = 'SNIPE! 飞剑穿心!';
        addCallout('SNIPE! 飞剑穿心!', hitX, hitY - 68, attacker.accentBright, 1.35, 22);
      } else if (reason === 'counter') {
        state.killLabel = 'COUNTER! 破绽绝杀!';
        addCallout('COUNTER! 破绽绝杀!', hitX, hitY - 68, attacker.accentBright, 1.35, 22);
      } else {
        state.killLabel = reason === 'unarmed' ? 'PIERCE! 夺剑斩落!' : 'PIERCE! 破架一剑!';
        addCallout('PIERCE! 破架一剑!', hitX, hitY - 68, attacker.accentBright, 1.35, 22);
      }
      state.killSub = `${attacker.name} 得分 (${state.p1.score} : ${state.p2.score})`;

      ctx.reportScore(Math.max(state.p1.score, state.p2.score));
      updateHud();
    }

    // ---- Simulation Update ----
    function updateFighter(f, dt, leftCode, rightCode, allowInput) {
      f.stanceHoldTime += dt;
      f.stanceFlash = Math.max(0, f.stanceFlash - dt * 5.2);
      f.hitFlash = Math.max(0, f.hitFlash - dt * 2.8);
      f.pickupFlash = Math.max(0, f.pickupFlash - dt * 3.8);
      f.bladeFlex *= Math.pow(0.05, dt);

      // Springy stance visual interpolation
      const springForce = (f.stance - f.stanceVis) * 260;
      f.stanceVel = (f.stanceVel + springForce * dt) * Math.pow(0.0008, dt);
      f.stanceVis = clamp(f.stanceVis + f.stanceVel * dt, -0.18, 2.18);

      // Charge hold -> enter throwAim at 0.28s
      if (f.holdingAtk && allowInput) {
        if (!f.hasSword || (f.state !== 'idle' && f.state !== 'throwAim')) {
          f.holdingAtk = false;
          f.holdTime = 0;
          f.throwReady = false;
        } else {
          f.holdTime += dt;
          if (!f.throwReady && f.holdTime >= THROW_HOLD_TIME) {
            f.throwReady = true;
            f.state = 'throwAim';
            playThrowReady();
            const p = getSwordPose(f);
            spawnSparks(p.handX, p.handY, 9, f.accentBright, 160);
          }
        }
      }

      const prevY = f.y;
      if (f.state === 'idle' || f.state === 'throwAim') {
        let moveDir = 0;
        if (allowInput) {
          const ml = heldKeys.has(leftCode);
          const mr = heldKeys.has(rightCode);
          if (ml && !mr) moveDir = -1;
          else if (mr && !ml) moveDir = 1;
        }
        if (moveDir !== 0) {
          const baseSpd = f.hasSword ? (moveDir === f.dir ? 255 : 275) : 320;
          const mult = f.state === 'throwAim' ? 0.56 : f.holdingAtk ? 0.85 : 1;
          f.vx = lerp(f.vx, moveDir * baseSpd * mult, clamp(dt * 18, 0, 1));
          const prevSin = Math.sin(f.stepPhase);
          f.stepPhase += dt * (f.hasSword ? 14 : 17.5) * mult;
          if (f.y >= -1 && prevSin < 0 && Math.sin(f.stepPhase) >= 0) {
            spawnPuff(f.x, moveDir, 2);
            addBridgeWave(f.x, 1.4);
          }
        } else {
          f.vx *= Math.pow(0.0008, dt);
        }
        const targetPull = f.holdingAtk && !f.throwReady ? -clamp(f.holdTime / THROW_HOLD_TIME, 0, 1) * 0.28 : 0;
        f.lungeExtend = lerp(f.lungeExtend, targetPull, clamp(dt * 18, 0, 1));
        f.cockVis = lerp(f.cockVis, f.state === 'throwAim' ? 1 : 0, clamp(dt * 20, 0, 1));
        f.tackleVis = lerp(f.tackleVis, 0, clamp(dt * 16, 0, 1));
      } else {
        f.stateTimer -= dt;
        if (f.state === 'lungeStart') {
          f.vx *= Math.pow(0.03, dt);
          f.lungeExtend = lerp(f.lungeExtend, -0.26, clamp(dt * 28, 0, 1));
          if (f.stateTimer <= 0) {
            f.state = 'lungeActive';
            f.stateDur = 0.135;
            f.stateTimer = 0.135;
            f.lungeStartedAt = state.time;
            f.vx = f.dir * 585;
            addBridgeWave(f.x, 3.8);
          }
        } else if (f.state === 'lungeActive') {
          f.vx *= Math.pow(0.05, dt);
          f.lungeExtend = lerp(f.lungeExtend, 1, clamp(dt * 38, 0, 1));
          if (f.stateTimer <= 0) {
            f.state = 'lungeRec';
            f.stateDur = 0.245;
            f.stateTimer = 0.245;
          }
        } else if (f.state === 'lungeRec') {
          f.vx *= Math.pow(0.008, dt);
          f.lungeExtend = lerp(f.lungeExtend, 0.2, clamp(dt * 9, 0, 1));
          if (f.stateTimer <= 0) f.state = 'idle';
        } else if (f.state === 'throwRec') {
          f.vx *= Math.pow(0.015, dt);
          f.lungeExtend = lerp(f.lungeExtend, 0.4, clamp(dt * 16, 0, 1));
          f.cockVis = lerp(f.cockVis, 0, clamp(dt * 22, 0, 1));
          if (f.stateTimer <= 0) f.state = 'idle';
        } else if (f.state === 'tackleStart') {
          f.vx *= Math.pow(0.05, dt);
          f.tackleVis = lerp(f.tackleVis, 0.4, clamp(dt * 24, 0, 1));
          if (f.stateTimer <= 0) {
            f.state = 'tackleActive';
            f.stateDur = 0.21;
            f.stateTimer = 0.21;
            f.vx = f.dir * 515;
            f.vy = -175;
            addBridgeWave(f.x, 4);
          }
        } else if (f.state === 'tackleActive') {
          f.vx *= Math.pow(0.18, dt);
          f.tackleVis = lerp(f.tackleVis, 1, clamp(dt * 28, 0, 1));
          if (f.stateTimer <= 0) {
            f.state = 'tackleRec';
            f.stateDur = 0.26;
            f.stateTimer = 0.26;
          }
        } else if (f.state === 'tackleRec') {
          f.vx *= Math.pow(0.006, dt);
          f.tackleVis = lerp(f.tackleVis, 0, clamp(dt * 10, 0, 1));
          if (f.stateTimer <= 0) f.state = 'idle';
        } else if (f.state === 'stagger') {
          f.vx *= Math.pow(0.03, dt);
          f.lungeExtend = lerp(f.lungeExtend, -0.35, clamp(dt * 14, 0, 1));
          f.tackleVis = lerp(f.tackleVis, 0, clamp(dt * 14, 0, 1));
          f.cockVis = lerp(f.cockVis, 0, clamp(dt * 18, 0, 1));
          if (f.stateTimer <= 0) f.state = 'idle';
        } else if (f.state === 'hit') {
          f.vx *= Math.pow(0.14, dt);
          f.deathAngle = lerp(f.deathAngle, -f.dir * 1.42, clamp(dt * 9, 0, 1));
        }
      }

      // Gravity & bridge deck clamping
      f.vy += GRAVITY * dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      if (f.y > 0) {
        if (prevY < -4) {
          addBridgeWave(f.x, clamp(f.vy * 0.012, 1.5, 5));
          spawnPuff(f.x, 0, 3);
        }
        f.y = 0;
        f.vy = 0;
      }
      f.x = clamp(f.x, BRIDGE_MIN, BRIDGE_MAX);

      // Update flowing scarf nodes
      const crouchDrop = (1 - clamp(f.stanceVis, 0, 1)) * 18;
      const anchorX = f.x + f.dir * (-4 + Math.max(0, f.lungeExtend) * 14 + f.tackleVis * 18);
      const anchorY = f.y - 84 + crouchDrop + Math.abs(Math.sin(f.deathAngle)) * 62;
      f.scarf[0].x = anchorX;
      f.scarf[0].y = anchorY;
      const windX = 52 + Math.sin(state.time * 2.1 + f.id) * 26;
      for (let i = 1; i < f.scarf.length; i++) {
        const prev = f.scarf[i - 1];
        const cur = f.scarf[i];
        cur.x += (windX - f.vx * 0.28 - f.dir * 24) * dt;
        cur.y += (Math.sin(state.time * 9.5 - i * 0.9 + f.id * 2) * 32 + 16) * dt;
        const dx = cur.x - prev.x;
        const dy = cur.y - prev.y;
        const d = Math.hypot(dx, dy) || 1;
        const seg = 8.2;
        if (d > seg) {
          cur.x = prev.x + (dx / d) * seg;
          cur.y = prev.y + (dy / d) * seg;
        }
      }

      // Record sword motion-blur trail
      if (f.hasSword && (f.state === 'lungeActive' || Math.abs(f.stanceVel) > 1.8 || f.pickupFlash > 0.2)) {
        const p = getSwordPose(f);
        f.bladeTrail.push({ hx: p.handX, hy: p.handY, tx: p.tipX, ty: p.tipY, life: 0.13, maxLife: 0.13 });
        if (f.bladeTrail.length > 9) f.bladeTrail.shift();
      }
      for (let i = f.bladeTrail.length - 1; i >= 0; i--) {
        f.bladeTrail[i].life -= dt;
        if (f.bladeTrail[i].life <= 0) f.bladeTrail.splice(i, 1);
      }
    }

    function updateSwords(dt) {
      const list = state.swords;
      for (let i = 0; i < list.length; i++) {
        const s = list[i];
        s.age += dt;
        s.glintPhase += dt * 4.5;

        if (s.mode === 'thrown') {
          const prevX = s.x;
          s.x += s.vx * dt;
          s.vy += 26 * dt;
          s.y += s.vy * dt;
          s.angle += s.angVel * dt;
          s.trail.push({ x: s.x, y: s.y, life: 0.14, maxLife: 0.14 });
          if (s.trail.length > 10) s.trail.shift();

          // Mid-air clash with another thrown sword
          let clashed = false;
          for (let j = i + 1; j < list.length; j++) {
            const o = list[j];
            if (o.mode !== 'thrown') continue;
            if (Math.abs(s.x - o.x) < 42 && Math.abs(s.y - o.y) < 36) {
              const mx = (s.x + o.x) * 0.5;
              const my = (s.y + o.y) * 0.5;
              s.mode = 'flying';
              o.mode = 'flying';
              s.vx = -s.vx * 0.25;
              o.vx = -o.vx * 0.25;
              s.vy = -340;
              o.vy = -340;
              state.clashes += 1;
              bumpRally();
              spawnSparks(mx, my, 26, PAL.goldPale, 340);
              spawnRing(mx, my, 46, PAL.gold, 0.26);
              state.hitStop = 0.08;
              addShake(8);
              playParry(true);
              addCallout('CLASH! 双剑凌空!', mx, my - 52, PAL.goldPale, 0.95, 18);
              clashed = true;
              break;
            }
          }
          if (clashed) continue;

          // Check hit/deflect against rival
          if (state.phase === 'fight') {
            const rival = getPlayer(s.ownerId === 1 ? 2 : 1);
            const loX = Math.min(prevX, s.x) - 18;
            const hiX = Math.max(prevX, s.x) + 18;

            // Matching-stance armed deflect in front of rival
            const guardX = rival.x + rival.dir * 42;
            const canGuard =
              rival.hasSword &&
              rival.stance === s.stance &&
              Math.abs(rival.y) < 34 &&
              (rival.state === 'idle' || rival.state === 'throwAim' || rival.state === 'lungeStart' || rival.state === 'lungeActive');
            if (canGuard && guardX >= loX && guardX <= hiX) {
              s.mode = 'flying';
              s.vx = -s.vx * 0.28 + rival.dir * 40;
              s.vy = -390;
              s.angVel = -s.angVel * 0.85;
              rival.parries += 1;
              rival.bladeFlex = 0.85;
              rival.vx = -rival.dir * 90;
              state.clashes += 1;
              bumpRally();
              spawnSparks(guardX, s.y, 24, PAL.goldPale, 340);
              spawnRing(guardX, s.y, 44, PAL.gold, 0.25);
              impulseLanterns(rival.dir * 1.4);
              state.hitStop = 0.08;
              addShake(8);
              playParry(true);
              addCallout('DEFLECT! 劈落飞剑!', guardX, s.y - 54, PAL.goldPale, 0.95, 18);
              continue;
            }

            // Body hit check
            if (s.passedRival !== rival.id && rival.x >= loX && rival.x <= hiX) {
              if ((s.stance === 0 && rival.y < -28) || (s.stance === 1 && rival.y < -52)) {
                s.passedRival = rival.id;
                addCallout('EVADE! 跃过!', rival.x, rival.y - 122, PAL.gold, 0.65, 15);
              } else if (s.stance === 2 && rival.stance === 0 && rival.y >= -6) {
                s.passedRival = rival.id;
                addCallout('DUCK! 俯身闪避!', rival.x, -96, PAL.gold, 0.65, 15);
              } else {
                const hitX = rival.x - Math.sign(s.vx) * 10;
                const hitY = s.y;
                s.mode = 'flying';
                s.vx *= 0.22;
                s.vy = -210;
                scoreKill(getPlayer(s.ownerId), rival, 'throw', hitX, hitY);
                continue;
              }
            }
          }

          // Bounce off bridge pylons back onto the deck
          if (s.x <= BRIDGE_MIN + 14 || s.x >= BRIDGE_MAX - 14) {
            s.x = clamp(s.x, BRIDGE_MIN + 16, BRIDGE_MAX - 16);
            s.mode = 'flying';
            s.vx = -s.vx * 0.24;
            s.vy = -220;
            s.angVel *= -0.6;
            spawnSparks(s.x, s.y, 10, PAL.gold, 190);
            playSwordStick();
          }
        } else if (s.mode === 'flying') {
          s.vy += SWORD_GRAVITY * dt;
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          s.angle += s.angVel * dt;
          if (s.x < BRIDGE_MIN + 26) {
            s.x = BRIDGE_MIN + 26;
            s.vx = Math.abs(s.vx) * 0.55;
          } else if (s.x > BRIDGE_MAX - 26) {
            s.x = BRIDGE_MAX - 26;
            s.vx = -Math.abs(s.vx) * 0.55;
          }
          if (s.y >= -2 && s.vy > 0) {
            s.y = 0;
            s.mode = 'stuck';
            s.stickAngle = (s.vx >= 0 ? 1 : -1) * (0.2 + Math.random() * 0.16);
            s.vx = 0;
            s.vy = 0;
            s.angVel = 0;
            addBridgeWave(s.x, 4.2);
            spawnPuff(s.x, 0, 5);
            spawnSparks(s.x, -4, 7, PAL.gold, 140);
            playSwordStick();
          }
        }

        for (let t = s.trail.length - 1; t >= 0; t--) {
          s.trail[t].life -= dt;
          if (s.trail[t].life <= 0) s.trail.splice(t, 1);
        }
      }
    }

    function resolveCombat() {
      const p1 = state.p1;
      const p2 = state.p2;
      const d = p2.x - p1.x;

      const p1Lunge = p1.state === 'lungeActive' && !p1.lungeHitDone;
      const p2Lunge = p2.state === 'lungeActive' && !p2.lungeHitDone;

      // Simultaneous lunges
      if (p1Lunge && p2Lunge && d <= LUNGE_REACH + 16) {
        if (p1.stance === p2.stance || Math.abs(p1.lungeStartedAt - p2.lungeStartedAt) < 0.03) {
          handleLungeClash(p1, p2);
          return;
        }
        const first = p1.lungeStartedAt < p2.lungeStartedAt ? p1 : p2;
        const second = first === p1 ? p2 : p1;
        first.lungeHitDone = true;
        scoreKill(first, second, 'pierce', second.x - first.dir * 12, STANCE_Y[first.stance]);
        return;
      }

      // Single lunge checks
      for (const [atk, def] of [[p1, p2], [p2, p1]]) {
        if (atk.state !== 'lungeActive' || atk.lungeHitDone) continue;
        if (d > LUNGE_REACH) continue;
        // Vaulted cleanly over a LOW thrust
        if (atk.stance === 0 && def.y < -38) {
          atk.lungeHitDone = true;
          addCallout('EVADE! 跃过!', def.x, def.y - 122, PAL.gold, 0.65, 15);
          continue;
        }
        const canParry =
          def.hasSword &&
          def.stance === atk.stance &&
          Math.abs(def.y - atk.y) < 36 &&
          (def.state === 'idle' || def.state === 'throwAim' || def.state === 'lungeStart');
        if (canParry) {
          handleParry(atk, def);
          return;
        }
        atk.lungeHitDone = true;
        const reason = !def.hasSword ? 'unarmed' : (def.state === 'lungeRec' || def.state === 'stagger') ? 'counter' : 'pierce';
        scoreKill(atk, def, reason, def.x - atk.dir * 14, STANCE_Y[atk.stance] + atk.y * 0.4);
        return;
      }

      // Unarmed dive-kick / tackle checks
      for (const [atk, def] of [[p1, p2], [p2, p1]]) {
        if (atk.state !== 'tackleActive' || atk.lungeHitDone) continue;
        if (d > 80 || Math.abs(atk.y - def.y) > 48) continue;
        atk.lungeHitDone = true;
        atk.state = 'tackleRec';
        atk.stateDur = 0.2;
        atk.stateTimer = 0.2;
        atk.vx = -atk.dir * 90;

        def.holdingAtk = false;
        def.throwReady = false;
        def.state = 'stagger';
        def.stateDur = 0.56;
        def.stateTimer = 0.56;
        def.vx = atk.dir * 340;
        def.hitFlash = 0.85;

        const mx = (atk.x + def.x) * 0.5;
        if (def.hasSword) {
          const pose = getSwordPose(def);
          def.hasSword = false;
          atk.disarms += 1;
          // Pop sword upward slightly toward the kicker for an awesome comeback pickup
          spawnDroppedSword(def, pose.handX, pose.handY - 8, -atk.dir * 85, -480, atk.dir * 18);
          playDisarm();
          addCallout('TACKLE! 飞踢缴械!', mx, -138, PAL.goldPale, 1.05, 19);
        } else {
          addCallout('KICK! 飞踢击退!', mx, -132, PAL.gold, 0.8, 17);
        }
        playTackle(true);
        spawnSparks(mx, -62, 18, PAL.goldPale, 290);
        spawnRing(mx, -62, 42, atk.accentBright, 0.24);
        addBridgeWave(mx, 6.5);
        impulseLanterns(atk.dir * 1.8);
        state.hitStop = 0.085;
        addShake(9, atk.dir * 5, 0);
        return;
      }

      // Passive same-height blade lock when swords touch
      const bothBindable =
        p1.hasSword &&
        p2.hasSword &&
        p1.stance === p2.stance &&
        Math.abs(p1.y - p2.y) < 36 &&
        (p1.state === 'idle' || p1.state === 'throwAim') &&
        (p2.state === 'idle' || p2.state === 'throwAim');
      if (bothBindable && d <= LOCK_RANGE) {
        if (!state.bladeLocked) triggerBladeLock(p1, p2);
        // Subtle tension sparks while pushing locked blades together
        if (Math.random() < 0.22) {
          spawnSparks((p1.x + p2.x) * 0.5, STANCE_Y[p1.stance], 1, PAL.goldPale, 110);
        }
      } else {
        state.bladeLocked = false;
      }
    }

    function updateParticles(dt) {
      for (const m of embers) {
        m.x += (m.vx + Math.sin(state.time * 1.1 + m.phase) * 10) * dt;
        m.y += m.vy * dt;
        if (m.y < -12) { m.y = H * 0.88; m.x = Math.random() * W; }
        if (m.x > W + 12) m.x = -12;
      }
      for (const cl of clouds) {
        cl.u += cl.speed * dt;
        if (cl.u > 1.2) cl.u = -cl.w - 0.05;
      }
      for (const b of birds) {
        b.u += b.speed * b.dir * dt;
        if (b.u > 1.15) b.u = -0.1;
        if (b.u < -0.15) b.u = 1.1;
      }
      for (let i = state.bridgeWaves.length - 1; i >= 0; i--) {
        const wv = state.bridgeWaves[i];
        wv.phase += dt * 18;
        wv.life -= dt;
        if (wv.life <= 0) state.bridgeWaves.splice(i, 1);
      }
      for (let i = state.sparks.length - 1; i >= 0; i--) {
        const sp = state.sparks[i];
        sp.lx += sp.vx * dt;
        sp.ly += sp.vy * dt;
        sp.vy += 460 * dt;
        sp.life -= dt;
        if (sp.life <= 0) state.sparks.splice(i, 1);
      }
      for (let i = state.puffs.length - 1; i >= 0; i--) {
        const pf = state.puffs[i];
        pf.lx += pf.vx * dt;
        pf.ly += pf.vy * dt;
        pf.r += 9 * dt;
        pf.life -= dt;
        if (pf.life <= 0) state.puffs.splice(i, 1);
      }
      for (let i = state.rings.length - 1; i >= 0; i--) {
        state.rings[i].life -= dt;
        if (state.rings[i].life <= 0) state.rings.splice(i, 1);
      }
      for (let i = state.slashes.length - 1; i >= 0; i--) {
        state.slashes[i].life -= dt;
        if (state.slashes[i].life <= 0) state.slashes.splice(i, 1);
      }
      for (let i = state.petals.length - 1; i >= 0; i--) {
        const pt = state.petals[i];
        pt.vx = lerp(pt.vx, 45, clamp(dt * 1.4, 0, 1));
        pt.vy += 120 * dt;
        pt.lx += pt.vx * dt;
        pt.ly += pt.vy * dt;
        pt.rot += pt.vrot * dt;
        pt.life -= dt;
        if (pt.life <= 0) state.petals.splice(i, 1);
      }
      for (let i = state.callouts.length - 1; i >= 0; i--) {
        state.callouts[i].ly -= 24 * dt;
        state.callouts[i].life -= dt;
        if (state.callouts[i].life <= 0) state.callouts.splice(i, 1);
      }
    }

    function update(rawDt) {
      const dt = Math.min(rawDt, 0.05);
      state.time += dt;
      state.shake = Math.max(0, state.shake - dt * 36);
      state.killFlash = Math.max(0, state.killFlash - dt);
      state.lockClangCd = Math.max(0, state.lockClangCd - dt);

      // Sync HUD if user changed custom target score pill mid-match
      if (getTargetScore() !== lastHudTarget) updateHud();

      // Pendulum sway for skybridge lanterns
      const windTarget = Math.sin(state.time * 1.35) * 0.09 + 0.05;
      state.lanternVel += (windTarget - state.lanternAng) * 14 * dt;
      state.lanternVel *= Math.pow(0.18, dt);
      state.lanternAng = clamp(state.lanternAng + state.lanternVel * dt, -0.45, 0.45);

      if (state.hitStop > 0) {
        state.hitStop -= dt;
        return;
      }

      const simDt = state.phase === 'kill' ? dt * state.timeScale : dt;
      updateParticles(state.phase === 'kill' ? dt * lerp(state.timeScale, 0.85, 0.5) : dt);

      if (state.phase === 'intro') {
        updateFighter(state.p1, dt, '__none', '__none', false);
        updateFighter(state.p2, dt, '__none', '__none', false);
        state.introTimer -= dt;
        if (state.introTimer <= 0) {
          state.phase = 'fight';
          addCallout('FIGHT! 拔剑!', BRIDGE_CENTER, -172, PAL.goldPale, 0.72, 24);
          playGong(true);
        }
        return;
      }

      if (state.phase === 'fight') {
        state.roundTimer += dt;
        updateFighter(state.p1, dt, 'KeyA', 'KeyD', true);
        updateFighter(state.p2, dt, 'ArrowLeft', 'ArrowRight', true);

        // Enforce body separation & tense blade-bind spacing
        const sep = state.bladeLocked ? BIND_SEPARATION : MIN_SEPARATION;
        if (state.p2.x - state.p1.x < sep) {
          const mid = (state.p1.x + state.p2.x) * 0.5;
          const half = sep * 0.5;
          if (state.bladeLocked) {
            state.p1.x = lerp(state.p1.x, clamp(mid - half, BRIDGE_MIN, BRIDGE_MAX - sep), clamp(dt * 18, 0, 1));
            state.p2.x = lerp(state.p2.x, clamp(mid + half, BRIDGE_MIN + sep, BRIDGE_MAX), clamp(dt * 18, 0, 1));
          } else {
            state.p1.x = clamp(mid - half, BRIDGE_MIN, BRIDGE_MAX - sep);
            state.p2.x = clamp(state.p1.x + sep, BRIDGE_MIN + sep, BRIDGE_MAX);
          }
        }
        // Hard clamp so fighters never overlap
        if (state.p2.x - state.p1.x < MIN_SEPARATION) {
          const mid = (state.p1.x + state.p2.x) * 0.5;
          state.p1.x = clamp(mid - MIN_SEPARATION * 0.5, BRIDGE_MIN, BRIDGE_MAX - MIN_SEPARATION);
          state.p2.x = state.p1.x + MIN_SEPARATION;
        }

        updateSwords(dt);
        resolveCombat();
      } else if (state.phase === 'kill') {
        state.timeScale = lerp(state.timeScale, 0.56, clamp(dt * 1.9, 0, 1));
        updateFighter(state.p1, simDt, '__none', '__none', false);
        updateFighter(state.p2, simDt, '__none', '__none', false);
        updateSwords(simDt);
        state.killTimer -= dt;
        if (state.killTimer <= 0) {
          const target = getTargetScore();
          if (state.p1.score >= target || state.p2.score >= target) {
            state.phase = 'matchover';
            state.winner = state.p1.score >= state.p2.score ? 1 : 2;
            state.matchOverCooldown = 0.35;
            ctx.reportState('won');
            ctx.reportScore(Math.max(state.p1.score, state.p2.score));
            ctx.audio.sfx('win', 'default');
          } else {
            resetRound();
          }
        }
      } else if (state.phase === 'matchover') {
        state.matchOverCooldown = Math.max(0, state.matchOverCooldown - dt);
        updateFighter(state.p1, dt * 0.35, '__none', '__none', false);
        updateFighter(state.p2, dt * 0.35, '__none', '__none', false);
      }
    }

    // ---- Rendering Helpers ----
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

    function drawStarGlint(x, y, r, color, rot = 0, outline = false) {
      c.save();
      c.translate(x, y);
      c.rotate(rot);
      c.fillStyle = color;
      c.beginPath();
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2;
        c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        c.lineTo(Math.cos(a + Math.PI / 4) * r * 0.24, Math.sin(a + Math.PI / 4) * r * 0.24);
      }
      c.closePath();
      c.fill();
      if (outline) {
        c.strokeStyle = 'rgba(13, 13, 16, 0.72)';
        c.lineWidth = 1.1;
        c.stroke();
      }
      c.restore();
    }

    function drawSkyAndStage() {
      const fy = viewMap.floorY;
      const s = viewMap.scale;
      const sy = viewMap.sy;

      // 1. High-contrast golden-amber -> rose-crimson sunset sky
      const sky = c.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, PAL.plumDark);
      sky.addColorStop(0.18, PAL.plum);
      sky.addColorStop(0.36, PAL.crimson);
      sky.addColorStop(0.52, PAL.orange);
      sky.addColorStop(0.64, PAL.amber);
      sky.addColorStop(0.76, PAL.gold);
      sky.addColorStop(0.92, PAL.crimsonDeep);
      sky.addColorStop(1, PAL.inkDeep);
      c.fillStyle = sky;
      c.fillRect(0, 0, W, H);

      // 2. Colossal sunset disc framed behind the bridge
      const sunX = W * 0.5;
      const sunY = fy - 165 * sy;
      const sunR = clamp(Math.min(W * 0.19, H * 0.31), 95, 195);

      const bloom = c.createRadialGradient(sunX, sunY, sunR * 0.4, sunX, sunY, sunR * 2.7);
      bloom.addColorStop(0, 'rgba(254, 249, 195, 0.55)');
      bloom.addColorStop(0.35, 'rgba(253, 230, 138, 0.26)');
      bloom.addColorStop(0.7, 'rgba(225, 29, 72, 0.1)');
      bloom.addColorStop(1, 'rgba(225, 29, 72, 0)');
      c.fillStyle = bloom;
      c.fillRect(0, 0, W, H);

      // Subtle diagonal god-rays
      c.save();
      c.translate(sunX, sunY);
      c.rotate(Math.sin(state.time * 0.08) * 0.05);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + 0.3;
        c.fillStyle = 'rgba(254, 249, 195, 0.045)';
        c.beginPath();
        c.moveTo(0, 0);
        c.lineTo(Math.cos(a - 0.09) * W, Math.sin(a - 0.09) * W);
        c.lineTo(Math.cos(a + 0.09) * W, Math.sin(a + 0.09) * W);
        c.closePath();
        c.fill();
      }
      c.restore();

      const disc = c.createLinearGradient(sunX, sunY - sunR, sunX, sunY + sunR);
      disc.addColorStop(0, PAL.goldPale);
      disc.addColorStop(0.62, PAL.gold);
      disc.addColorStop(1, PAL.amber);
      c.fillStyle = disc;
      c.beginPath();
      c.arc(sunX, sunY, sunR, 0, Math.PI * 2);
      c.fill();

      // 3. Stylized horizontal rose clouds sweeping across the sun
      for (const cl of clouds) {
        const cx = cl.u * W;
        const cy = cl.yFrac * fy;
        const cw = cl.w * W;
        const ch = cl.h * sy;
        c.fillStyle =
          cl.tint === 0
            ? 'rgba(136, 19, 55, 0.38)'
            : cl.tint === 1
              ? 'rgba(190, 18, 60, 0.32)'
              : 'rgba(253, 230, 138, 0.24)';
        roundRect(cx, cy, cw, ch, ch * 0.5);
        c.fill();
        roundRect(cx + cw * 0.16, cy - ch * 0.45, cw * 0.52, ch * 0.72, ch * 0.36);
        c.fill();
      }

      // 4. Distant gliding silhouette birds
      c.strokeStyle = 'rgba(24, 24, 27, 0.65)';
      c.lineWidth = 1.6;
      for (const b of birds) {
        const bx = b.u * W;
        const by = b.yFrac * fy + Math.sin(state.time * 1.8 + b.phase) * 5;
        const flap = Math.sin(state.time * 6.5 + b.phase) * b.size * 0.55;
        c.beginPath();
        c.moveTo(bx - b.size, by - flap);
        c.quadraticCurveTo(bx - b.size * 0.4, by - b.size * 0.45, bx, by);
        c.quadraticCurveTo(bx + b.size * 0.4, by - b.size * 0.45, bx + b.size, by - flap);
        c.stroke();
      }

      // 5. Three parallax misty mountain silhouette ridges
      const mColors = ['rgba(136, 19, 55, 0.52)', 'rgba(62, 12, 30, 0.78)', PAL.ink];
      const mBase = [fy + 30 * sy, fy + 68 * sy, H + 10];
      const mAmp = [fy * 0.62, fy * 0.54, fy * 0.52];
      for (let layer = 0; layer < 3; layer++) {
        const pts = mountains[layer];
        c.fillStyle = mColors[layer];
        c.beginPath();
        c.moveTo(-10, H + 20);
        for (const p of pts) {
          c.lineTo(p.u * (W + 20) - 10, mBase[layer] - p.h * mAmp[layer]);
        }
        c.lineTo(W + 10, H + 20);
        c.closePath();
        c.fill();
      }

      // Glowing golden sea of chasm mist below the skybridge
      const mist = c.createLinearGradient(0, fy + 10, 0, H);
      mist.addColorStop(0, 'rgba(253, 230, 138, 0.32)');
      mist.addColorStop(0.38, 'rgba(234, 88, 12, 0.22)');
      mist.addColorStop(0.75, 'rgba(136, 19, 55, 0.45)');
      mist.addColorStop(1, 'rgba(13, 13, 16, 0.92)');
      c.fillStyle = mist;
      c.fillRect(0, fy + 10, W, H - fy);

      // 6. Subtle deeper amber-rose band right behind the duelists for crisp golden-scarf contrast
      const band = c.createLinearGradient(0, fy - 140 * sy, 0, fy + 12);
      band.addColorStop(0, 'rgba(190, 18, 60, 0)');
      band.addColorStop(0.55, 'rgba(190, 18, 60, 0.16)');
      band.addColorStop(1, 'rgba(136, 19, 55, 0.08)');
      c.fillStyle = band;
      c.fillRect(0, fy - 140 * sy, W, 152 * sy);

      // 7. Sweeping suspension cables & vertical ropes
      const pylonL = 44;
      const pylonR = 956;
      const cableTopY = fy - 208 * sy;
      const cableMidY = fy - 62 * sy + Math.sin(state.time * 1.4) * 2.5 * sy;
      const cableYAt = (lx) => {
        const u = clamp((lx - pylonL) / (pylonR - pylonL), 0, 1);
        const sag = 4 * u * (1 - u);
        return lerp(cableTopY, cableMidY, sag);
      };

      // Back thinner handrail cable
      c.strokeStyle = 'rgba(24, 24, 27, 0.55)';
      c.lineWidth = Math.max(1.2, 1.8 * sy);
      c.beginPath();
      for (let lx = pylonL; lx <= pylonR; lx += 20) {
        const x = toX(lx);
        const y = cableYAt(lx) + 14 * sy;
        if (lx === pylonL) c.moveTo(x, y);
        else c.lineTo(x, y);
      }
      c.stroke();

      // Vertical suspender ropes
      c.strokeStyle = 'rgba(24, 24, 27, 0.72)';
      c.lineWidth = Math.max(1, 1.5 * sy);
      for (let lx = 96; lx <= 904; lx += 52) {
        const sx = toX(lx);
        c.beginPath();
        c.moveTo(sx, cableYAt(lx));
        c.lineTo(sx, fy + bridgeSag(lx) * sy + 4 * sy);
        c.stroke();
      }

      // Main sweeping catenary cable with golden sunlit edge
      c.strokeStyle = PAL.inkDeep;
      c.lineWidth = Math.max(2.6, 4.2 * sy);
      c.beginPath();
      for (let lx = 0; lx <= 1000; lx += 16) {
        const x = toX(lx);
        const y = lx < pylonL ? lerp(fy + 16 * sy, cableTopY, lx / pylonL)
          : lx > pylonR ? lerp(cableTopY, fy + 16 * sy, (lx - pylonR) / (1000 - pylonR))
          : cableYAt(lx);
        if (lx === 0) c.moveTo(x, y);
        else c.lineTo(x, y);
      }
      c.stroke();
      c.strokeStyle = 'rgba(253, 230, 138, 0.42)';
      c.lineWidth = 1;
      c.stroke();

      // 8. Swaying hanging skybridge lanterns
      for (let i = 0; i < lanternXs.length; i++) {
        const lx = lanternXs[i];
        const ax = toX(lx);
        const ay = cableYAt(lx);
        const cordLen = (18 + (i % 2) * 10) * sy;
        const ang = state.lanternAng + Math.sin(state.time * 2.1 + i * 1.3) * 0.045;
        const bx = ax + Math.sin(ang) * cordLen;
        const by = ay + Math.cos(ang) * cordLen;

        c.strokeStyle = PAL.inkDeep;
        c.lineWidth = 1.4;
        c.beginPath();
        c.moveTo(ax, ay);
        c.lineTo(bx, by);
        c.stroke();

        // Warm glow halo
        const glow = c.createRadialGradient(bx, by + 9 * sy, 1, bx, by + 9 * sy, 28 * sy);
        glow.addColorStop(0, 'rgba(254, 249, 195, 0.85)');
        glow.addColorStop(0.45, 'rgba(225, 29, 72, 0.35)');
        glow.addColorStop(1, 'rgba(225, 29, 72, 0)');
        c.fillStyle = glow;
        c.beginPath();
        c.arc(bx, by + 9 * sy, 28 * sy, 0, Math.PI * 2);
        c.fill();

        c.save();
        c.translate(bx, by);
        c.rotate(-ang);
        c.fillStyle = PAL.crimsonBright;
        c.beginPath();
        c.ellipse(0, 9 * sy, 6.2 * sy, 8.8 * sy, 0, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = PAL.gold;
        c.beginPath();
        c.ellipse(0, 9 * sy, 3.2 * sy, 5.2 * sy, 0, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = PAL.inkDeep;
        c.fillRect(-4.5 * sy, 0, 9 * sy, 2.5 * sy);
        c.fillRect(-4 * sy, 16.5 * sy, 8 * sy, 2.2 * sy);
        // Tassel
        c.strokeStyle = PAL.gold;
        c.lineWidth = 1.3;
        c.beginPath();
        c.moveTo(0, 18.5 * sy);
        c.quadraticCurveTo(Math.sin(state.time * 4 + i) * 3 * sy, 25 * sy, Math.sin(state.time * 4 + i) * 5 * sy, 30 * sy);
        c.stroke();
        c.restore();
      }

      // 9. Twin wooden silhouette bridge gate pylons & fluttering golden banners
      for (const side of [-1, 1]) {
        const px = toX(side < 0 ? pylonL : pylonR);
        const baseY = fy + 26 * sy;
        const topY = cableTopY - 26 * sy;
        const pw = 18 * s;

        // Cliff abutment pillar
        c.fillStyle = PAL.inkDeep;
        c.fillRect(px - pw * 0.9, fy - 2 * sy, pw * 1.8, H - fy + 10);
        // Twin vertical timber posts
        c.fillRect(px - pw * 0.55, topY, pw * 0.44, baseY - topY);
        c.fillRect(px + pw * 0.12, topY, pw * 0.44, baseY - topY);
        // Upturned gate crossbeam (torii-inspired bridge lintel)
        c.beginPath();
        c.moveTo(px - pw * 2.1, topY + 2 * sy);
        c.quadraticCurveTo(px, topY + 12 * sy, px + pw * 2.1, topY + 2 * sy);
        c.lineTo(px + pw * 1.85, topY + 15 * sy);
        c.quadraticCurveTo(px, topY + 22 * sy, px - pw * 1.85, topY + 15 * sy);
        c.closePath();
        c.fill();
        c.strokeStyle = 'rgba(253, 230, 138, 0.45)';
        c.lineWidth = 1.2;
        c.stroke();
        // Lower tie beam
        c.fillRect(px - pw * 1.25, topY + 36 * sy, pw * 2.5, 9 * sy);

        // Fluttering golden/crimson banner
        const bx = px - side * pw * 0.95;
        const by = topY + 45 * sy;
        const bLen = 84 * sy;
        const wave1 = Math.sin(state.time * 4.4 + side) * 9 * s;
        const wave2 = Math.sin(state.time * 5.8 + side * 2) * 14 * s;
        const bannerColor = side < 0 ? PAL.crimsonBright : PAL.gold;
        const isLit = (side < 0 && state.lastWinner === 1) || (side > 0 && state.lastWinner === 2);
        c.fillStyle = isLit ? PAL.goldPale : bannerColor;
        c.globalAlpha = isLit ? 1 : 0.88;
        c.beginPath();
        c.moveTo(bx - 5.5 * s, by);
        c.lineTo(bx + 5.5 * s, by);
        c.quadraticCurveTo(bx + 5.5 * s + wave1, by + bLen * 0.5, bx + 4 * s + wave2, by + bLen);
        c.lineTo(bx + wave2 * 0.9, by + bLen - 12 * sy);
        c.lineTo(bx - 4 * s + wave2, by + bLen);
        c.quadraticCurveTo(bx - 5.5 * s + wave1, by + bLen * 0.5, bx - 5.5 * s, by);
        c.closePath();
        c.fill();
        c.strokeStyle = PAL.inkDeep;
        c.lineWidth = 1.2;
        c.stroke();
        c.globalAlpha = 1;
      }

      // 10. Bridge underside support ropes & individual sunlit timber planks
      c.strokeStyle = PAL.inkDeep;
      c.lineWidth = Math.max(2.5, 4 * sy);
      c.beginPath();
      for (let lx = 0; lx <= 1000; lx += 18) {
        const x = toX(lx);
        const y = fy + bridgeSag(lx) * sy + 9 * sy;
        if (lx === 0) c.moveTo(x, y);
        else c.lineTo(x, y);
      }
      c.stroke();

      for (const pl of planks) {
        const lx = lerp(18, 982, pl.t);
        const sx = toX(lx);
        const py = fy + bridgeSag(lx) * sy;
        const pw = pl.w * s;
        const ph = pl.thick * sy;
        c.save();
        c.translate(sx, py);
        c.rotate(pl.tilt);
        c.fillStyle = PAL.inkDeep;
        c.fillRect(-pw * 0.5, 0, pw, ph);
        // Razor-thin golden top rim highlight
        c.fillStyle = `rgba(253, 230, 138, ${0.42 + pl.rim * 0.45})`;
        c.fillRect(-pw * 0.5 + 0.5, 0, pw - 1, Math.max(1.5, 2.2 * sy));
        c.restore();
      }

      // Subtle center duel marker notch on the bridge
      const cx = toX(BRIDGE_CENTER);
      const cy = fy + bridgeSag(BRIDGE_CENTER) * sy;
      c.fillStyle = PAL.gold;
      c.beginPath();
      c.moveTo(cx, cy - 2 * sy);
      c.lineTo(cx + 4 * s, cy + 5 * sy);
      c.lineTo(cx, cy + 12 * sy);
      c.lineTo(cx - 4 * s, cy + 5 * sy);
      c.closePath();
      c.fill();
    }

    function drawFighter(f) {
      const s = viewMap.scale;
      const sy = viewMap.sy;
      const d = f.dir;
      const visX = ctx.smoothNet ? ctx.smoothNet(f.id === 1 ? 'p1x' : 'p2x', f.x, 6.2, 200) : f.x;
      const floorY = viewMap.floorY + bridgeSag(visX) * sy;
      const fx = toX(visX);
      const fy = floorY + f.y * sy;

      // Ground contact shadow on planks
      const shadowScale = clamp(1 + f.y / 140, 0.35, 1);
      c.fillStyle = 'rgba(13, 13, 16, 0.48)';
      c.beginPath();
      c.ellipse(fx, floorY + 2 * sy, (24 + Math.max(0, f.lungeExtend) * 14) * s * shadowScale, 3.8 * sy, 0, 0, Math.PI * 2);
      c.fill();

      // Sword motion-blur ribbon trail (behind body)
      if (f.bladeTrail.length > 1) {
        for (let i = 1; i < f.bladeTrail.length; i++) {
          const a = f.bladeTrail[i - 1];
          const b = f.bladeTrail[i];
          const alpha = clamp(b.life / b.maxLife, 0, 1) * 0.42;
          c.fillStyle = f.id === 1 ? `rgba(251, 113, 133, ${alpha})` : `rgba(254, 249, 195, ${alpha})`;
          c.beginPath();
          c.moveTo(toX(a.hx), floorY + a.hy * sy);
          c.lineTo(toX(a.tx), floorY + a.ty * sy);
          c.lineTo(toX(b.tx), floorY + b.ty * sy);
          c.lineTo(toX(b.hx), floorY + b.hy * sy);
          c.closePath();
          c.fill();
        }
      }

      // Flowing multi-segment scarf (drawn behind torso)
      c.save();
      c.lineCap = 'round';
      c.lineJoin = 'round';
      // Crisp dark outline so golden scarf pops fiercely against bright sunset
      c.strokeStyle = PAL.inkDeep;
      c.lineWidth = 9.5 * sy;
      c.beginPath();
      f.scarf.forEach((pt, idx) => {
        const px = toX(pt.x);
        const py = floorY + pt.y * sy;
        if (idx === 0) c.moveTo(px, py);
        else c.lineTo(px, py);
      });
      c.stroke();
      c.strokeStyle = f.accent;
      c.lineWidth = 5.6 * sy;
      c.stroke();
      c.strokeStyle = f.accentBright;
      c.lineWidth = 1.6 * sy;
      c.stroke();
      c.restore();

      const crouch = 1 - clamp(f.stanceVis, 0, 1); // 1 when LOW
      const highLift = clamp(f.stanceVis - 1, 0, 1); // 1 when HIGH
      const lunge = f.lungeExtend;
      const tack = f.tackleVis;
      const speedRatio = clamp(Math.abs(f.vx) / 260, 0, 1);
      const stride = f.y < -2 ? 12 : Math.sin(f.stepPhase) * 14 * speedRatio;
      const bob = f.y < -2 ? 0 : Math.abs(Math.sin(f.stepPhase)) * 3.5 * speedRatio;

      c.save();
      c.translate(fx, fy);
      if (f.state === 'hit') {
        c.translate(0, -18 * sy);
        c.rotate(f.deathAngle);
        c.translate(0, 18 * sy);
      }

      const bodyColor = f.hitFlash > 0.25 ? PAL.goldPale : PAL.inkDeep;
      const rimColor = f.hitFlash > 0.25 ? PAL.crimsonBright : f.accentBright;

      const hipX = d * (Math.max(0, lunge) * 12 + tack * 14) * s;
      const hipY = (-46 + crouch * 14 + Math.max(0, lunge) * 11 - highLift * 3 + tack * 6 - bob) * sy;
      const lean = d * (0.08 + Math.max(0, lunge) * 0.34 - Math.max(0, -lunge) * 0.14 - f.cockVis * 0.18 + tack * 0.42 + (f.state === 'stagger' ? -0.32 : 0));
      const shX = hipX + Math.sin(lean) * 38 * s;
      const shY = hipY - Math.cos(lean) * 38 * sy;

      // Legs
      const drawLeg = (footX, footY, kneeBias) => {
        const kx = lerp(hipX, footX, 0.52) + d * kneeBias * s;
        const ky = lerp(hipY, footY, 0.48) - (8 + crouch * 9) * sy;
        c.strokeStyle = bodyColor;
        c.lineWidth = 10.5 * s;
        c.lineCap = 'round';
        c.lineJoin = 'round';
        c.beginPath();
        c.moveTo(hipX, hipY);
        c.lineTo(kx, ky);
        c.lineTo(footX, footY);
        c.stroke();
        // Ankle wrap accent
        c.strokeStyle = f.accent;
        c.lineWidth = 3.2 * sy;
        c.beginPath();
        c.moveTo(lerp(kx, footX, 0.78), lerp(ky, footY, 0.78));
        c.lineTo(footX, footY - 2 * sy);
        c.stroke();
      };

      const backFootX = (-14 - crouch * 8 - Math.max(0, lunge) * 20 - stride - tack * 16) * d * s;
      const backFootY = (-3 - (tack > 0.2 ? 12 * tack : 0)) * sy;
      const frontFootX = (15 + crouch * 9 + Math.max(0, lunge) * 28 + stride + tack * 28) * d * s;
      const frontFootY = (-3 - (tack > 0.2 ? 22 * tack : 0)) * sy;
      drawLeg(backFootX, backFootY, -3);
      drawLeg(frontFootX, frontFootY, 7 + Math.max(0, lunge) * 6);

      // Trailing balance arm
      const beX = shX - d * (18 + Math.max(0, lunge) * 14 + tack * 12) * s;
      const beY = shY - (4 + Math.max(0, lunge) * 10 - (f.hasSword ? 0 : 10)) * sy;
      const bhX = beX - d * (11 + (f.hasSword ? 0 : -14)) * s;
      const bhY = beY - (14 - (f.hasSword ? 0 : 12)) * sy;
      c.strokeStyle = bodyColor;
      c.lineWidth = 6.8 * s;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(shX, shY + 2 * sy);
      c.lineTo(beX, beY);
      c.lineTo(bhX, bhY);
      c.stroke();

      // Tapered cloak / haori torso silhouette
      c.fillStyle = bodyColor;
      const hemFlare = (6 + speedRatio * 7 + Math.max(0, lunge) * 10) * s;
      c.beginPath();
      c.moveTo(shX - d * 11 * s, shY - 2 * sy);
      c.lineTo(shX + d * 11 * s, shY - 2 * sy);
      c.lineTo(hipX + d * (13 * s + hemFlare * 0.4), hipY + 14 * sy);
      c.lineTo(hipX - d * (14 * s + hemFlare), hipY + 16 * sy);
      c.closePath();
      c.fill();

      // Crisp sunset rim-light stroke along torso edge
      c.strokeStyle = rimColor;
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(shX - d * 10.5 * s, shY);
      c.lineTo(hipX - d * (13 * s + hemFlare * 0.9), hipY + 14 * sy);
      c.stroke();

      // Waist sash accent
      c.strokeStyle = f.accent;
      c.lineWidth = 4.2 * sy;
      c.beginPath();
      c.moveTo(hipX - 11 * s, hipY - 2 * sy);
      c.lineTo(hipX + 11 * s, hipY - 2 * sy);
      c.stroke();

      // Head & distinct P1/P2 iconic silhouette headwear
      const headX = shX + d * 2 * s;
      const headY = shY - 15 * sy;
      c.fillStyle = bodyColor;
      c.beginPath();
      c.arc(headX, headY, 11.2 * sy, 0, Math.PI * 2);
      c.fill();

      if (f.hat === 'ponytail') {
        // P1: High-tied windblown warrior ponytail + crimson headband
        const pWave = Math.sin(state.time * 8.5) * 4 * sy;
        c.fillStyle = bodyColor;
        c.beginPath();
        c.moveTo(headX - d * 8 * s, headY - 6 * sy);
        c.quadraticCurveTo(headX - d * 24 * s, headY - 14 * sy + pWave, headX - d * 32 * s, headY - 2 * sy + pWave * 1.4);
        c.quadraticCurveTo(headX - d * 20 * s, headY - 1 * sy, headX - d * 9 * s, headY);
        c.closePath();
        c.fill();
        c.strokeStyle = f.accent;
        c.lineWidth = 3.2 * sy;
        c.beginPath();
        c.moveTo(headX - d * 10 * s, headY - 3 * sy);
        c.lineTo(headX + d * 10 * s, headY - 4 * sy);
        c.stroke();
      } else {
        // P2: Iconic sweeping angled conical ronin straw hat (斗笠)
        c.save();
        c.translate(headX, headY - 6 * sy);
        c.rotate(d * 0.14);
        c.fillStyle = bodyColor;
        c.beginPath();
        c.moveTo(-26 * s, 5 * sy);
        c.quadraticCurveTo(0, -14 * sy, 26 * s, 5 * sy);
        c.quadraticCurveTo(0, 1 * sy, -26 * s, 5 * sy);
        c.closePath();
        c.fill();
        // Glowing golden sunlit rim along hat edge
        c.strokeStyle = PAL.gold;
        c.lineWidth = 2.1;
        c.beginPath();
        c.moveTo(-25 * s, 4.5 * sy);
        c.quadraticCurveTo(0, -13.5 * sy, 25 * s, 4.5 * sy);
        c.stroke();
        c.restore();
      }

      // Fierce tiny glowing eye slit
      if (f.state !== 'hit') {
        const eyeW = 4.6 * s;
        c.fillStyle = f.accentBright;
        c.fillRect(d > 0 ? headX + 4.4 * s : headX - 4.4 * s - eyeW, headY - 1.5 * sy, eyeW, 2.2 * sy);
      }

      // Front arm + Sword (exact world-synced pose)
      if (f.hasSword) {
        const pose = getSwordPose(f);
        const hx = (pose.handX - f.x) * s;
        const hy = (pose.handY - f.y) * sy;
        const tx = (pose.tipX - f.x) * s;
        const ty = (pose.tipY - f.y) * sy;
        const ex = lerp(shX, hx, 0.48) - d * (4 * (1 - Math.max(0, lunge))) * s;
        const ey = lerp(shY, hy, 0.55) + 6 * sy;

        c.strokeStyle = bodyColor;
        c.lineWidth = 7.4 * s;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(shX + d * 2 * s, shY + 2 * sy);
        c.lineTo(ex, ey);
        c.lineTo(hx, hy);
        c.stroke();

        // Blade curve (subtle flex on clash/hit)
        const midX = (hx + tx) * 0.5;
        const midY = (hy + ty) * 0.5 + f.bladeFlex * 7 * sy;

        // Subtle outer glow on blade
        c.save();
        c.strokeStyle = f.stanceFlash > 0.2 || f.state === 'lungeActive' ? PAL.goldPale : f.accentBright;
        c.globalAlpha = f.state === 'lungeActive' ? 0.72 : 0.28 + f.stanceFlash * 0.35;
        c.lineWidth = (f.state === 'lungeActive' ? 7 : 5) * sy;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(hx, hy);
        c.quadraticCurveTo(midX, midY, tx, ty);
        c.stroke();
        c.restore();

        // Obsidian steel core
        c.strokeStyle = PAL.inkDeep;
        c.lineWidth = Math.max(2.6, 3.6 * sy);
        c.beginPath();
        c.moveTo(hx - d * 10 * s, hy - Math.sin(pose.ang) * 10 * sy);
        c.quadraticCurveTo(midX, midY, tx, ty);
        c.stroke();

        // Razor sunlit top edge
        c.strokeStyle = PAL.goldPale;
        c.lineWidth = 1.4;
        c.beginPath();
        c.moveTo(hx, hy - 1);
        c.quadraticCurveTo(midX, midY - 1, tx, ty);
        c.stroke();

        // Crossguard
        const gx = -Math.sin(pose.ang) * 7.5 * sy;
        const gy = Math.cos(pose.ang) * 7.5 * sy * d;
        c.strokeStyle = f.accent;
        c.lineWidth = 3 * sy;
        c.beginPath();
        c.moveTo(hx - gx, hy - gy);
        c.lineTo(hx + gx, hy + gy);
        c.stroke();

        // Glowing sword tip star glint (unmistakable height/reach marker, outlined to pop against sun)
        const glintR = (6.4 + Math.sin(state.time * 7 + f.id) * 1.6 + f.stanceFlash * 6 + (f.state === 'lungeActive' ? 7 : 0)) * sy;
        drawStarGlint(tx, ty, glintR, f.accentBright, state.time * 1.5, true);
        drawStarGlint(tx, ty, glintR * 0.52, PAL.white, state.time * 1.5 + 0.4);

        // Throw-charge ring & sightline telegraph
        if (f.holdingAtk && !f.throwReady && f.holdTime > 0.08) {
          const prog = clamp((f.holdTime - 0.08) / (THROW_HOLD_TIME - 0.08), 0, 1);
          c.strokeStyle = f.accentBright;
          c.lineWidth = 2.2;
          c.beginPath();
          c.arc(hx, hy, 12 * sy, -Math.PI / 2, -Math.PI / 2 + prog * Math.PI * 2);
          c.stroke();
        } else if (f.state === 'throwAim') {
          const pulse = 1 + Math.sin(state.time * 18) * 0.14;
          c.save();
          c.strokeStyle = PAL.goldPale;
          c.lineWidth = 2.2;
          c.beginPath();
          c.arc(hx, hy, 15 * sy * pulse, 0, Math.PI * 2);
          c.stroke();
          // Crisp dashed throw trajectory preview at chosen height
          const aimY = STANCE_Y[f.stance] * sy;
          c.setLineDash([7, 7]);
          c.strokeStyle = f.accentBright;
          c.globalAlpha = 0.78;
          c.lineWidth = 2;
          c.beginPath();
          c.moveTo(d * 34 * s, aimY);
          c.lineTo(d * 195 * s, aimY);
          c.stroke();
          c.setLineDash([]);
          c.restore();
        }
      } else {
        // Unarmed martial-arts guard fist
        const fxH = shX + d * (20 + tack * 14) * s;
        const fyH = shY + (2 - tack * 8) * sy;
        c.strokeStyle = bodyColor;
        c.lineWidth = 7 * s;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(shX + d * 2 * s, shY + 2 * sy);
        c.lineTo(shX + d * 12 * s, shY + 10 * sy);
        c.lineTo(fxH, fyH);
        c.stroke();
      }

      // Stagger spinning gold stars
      if (f.state === 'stagger') {
        for (let i = 0; i < 3; i++) {
          const a = state.time * 10 + (i * Math.PI * 2) / 3;
          drawStarGlint(headX + Math.cos(a) * 16 * s, headY - 22 * sy + Math.sin(a) * 4 * sy, 5 * sy, PAL.goldPale, a);
        }
      }

      c.restore();

      // 3 tiny height stance pip dots beside each fighter (High / Mid / Low)
      if (f.state !== 'hit' && f.hasSword) {
        const pipX = fx - d * 36 * s;
        for (let st = 0; st < 3; st++) {
          const pipY = fy + STANCE_Y[st] * sy;
          const active = f.stance === st;
          c.save();
          c.beginPath();
          c.arc(pipX, pipY, (active ? 5.2 : 3) * sy, 0, Math.PI * 2);
          c.fillStyle = active ? f.accent : 'rgba(24, 24, 27, 0.52)';
          c.fill();
          c.strokeStyle = active ? PAL.goldPale : 'rgba(253, 230, 138, 0.55)';
          c.lineWidth = active ? 1.8 : 1.1;
          c.stroke();
          if (active) {
            c.fillStyle = PAL.white;
            c.beginPath();
            c.arc(pipX, pipY, 1.9 * sy, 0, Math.PI * 2);
            c.fill();
            // Tiny directional tick pointing toward opponent
            c.fillStyle = PAL.goldPale;
            c.beginPath();
            c.moveTo(pipX + d * 10 * s, pipY);
            c.lineTo(pipX + d * 6.5 * s, pipY - 2.6 * sy);
            c.lineTo(pipX + d * 6.5 * s, pipY + 2.6 * sy);
            c.closePath();
            c.fill();
          }
          c.restore();
        }
      }

      // Micro P1/P2 marker during intro or "空手" tag when disarmed
      if (state.phase === 'intro' || (!f.hasSword && f.state !== 'hit')) {
        c.save();
        c.font = `900 ${Math.round(11 * clamp(sy, 0.85, 1.15))}px "PingFang SC", system-ui, sans-serif`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        const label = !f.hasSword ? `空手 · [${f.keyAtk}]飞踢` : (f.id === 1 ? 'P1 绯影' : 'P2 鎏金');
        const ly = fy - (f.hat === 'kasa' ? 128 : 124) * sy;
        c.lineWidth = 3.5;
        c.strokeStyle = PAL.inkDeep;
        c.strokeText(label, fx, ly);
        c.fillStyle = !f.hasSword ? PAL.roseSoft : f.accentBright;
        c.fillText(label, fx, ly);
        c.restore();
      }
    }

    function drawSwords() {
      const s = viewMap.scale;
      const sy = viewMap.sy;
      for (const sw of state.swords) {
        const floorY = viewMap.floorY + bridgeSag(sw.x) * sy;
        const sx = toX(sw.x);
        const syPos = floorY + sw.y * sy;

        // Spinning ribbon trail for thrown swords
        if (sw.trail.length > 1) {
          for (let i = 1; i < sw.trail.length; i++) {
            const a = sw.trail[i - 1];
            const b = sw.trail[i];
            const alpha = clamp(b.life / b.maxLife, 0, 1) * 0.55;
            c.strokeStyle = sw.ownerId === 1 ? `rgba(251, 113, 133, ${alpha})` : `rgba(254, 249, 195, ${alpha})`;
            c.lineWidth = 6 * sy * (i / sw.trail.length);
            c.lineCap = 'round';
            c.beginPath();
            c.moveTo(toX(a.x), viewMap.floorY + (a.y + bridgeSag(a.x)) * sy);
            c.lineTo(toX(b.x), viewMap.floorY + (b.y + bridgeSag(b.x)) * sy);
            c.stroke();
          }
        }

        if (sw.mode === 'stuck') {
          // Subtle vertical golden beacon so fighters spot dropped swords instantly
          const pulse = 0.55 + Math.sin(sw.glintPhase) * 0.25;
          const beam = c.createLinearGradient(sx, floorY, sx, floorY - 96 * sy);
          beam.addColorStop(0, `rgba(253, 230, 138, ${0.42 * pulse})`);
          beam.addColorStop(1, 'rgba(253, 230, 138, 0)');
          c.fillStyle = beam;
          c.fillRect(sx - 6 * s, floorY - 96 * sy, 12 * s, 96 * sy);

          c.save();
          c.translate(sx, floorY + 2 * sy);
          c.rotate(sw.stickAngle);
          // Point-down blade buried in planks
          c.strokeStyle = PAL.inkDeep;
          c.lineWidth = 3.8 * sy;
          c.beginPath();
          c.moveTo(0, 0);
          c.lineTo(0, -76 * sy);
          c.stroke();
          c.strokeStyle = PAL.goldPale;
          c.lineWidth = 1.4;
          c.beginPath();
          c.moveTo(1, 0);
          c.lineTo(1, -66 * sy);
          c.stroke();
          // Crossguard near top
          c.strokeStyle = sw.accent;
          c.lineWidth = 3.4 * sy;
          c.beginPath();
          c.moveTo(-8 * s, -65 * sy);
          c.lineTo(8 * s, -65 * sy);
          c.stroke();
          drawStarGlint(0, -70 * sy, (7 + Math.sin(sw.glintPhase * 1.4) * 2) * sy, PAL.goldPale, sw.glintPhase);
          c.restore();

          // Pickup prompt when an unarmed fighter stands near
          for (const f of [state.p1, state.p2]) {
            if (!f.hasSword && f.state === 'idle' && Math.abs(f.x - sw.x) <= PICKUP_RANGE) {
              const py = floorY - 92 * sy + Math.sin(state.time * 8) * 3;
              c.save();
              roundRect(sx - 30, py - 11, 60, 22, 6);
              c.fillStyle = 'rgba(13, 13, 16, 0.88)';
              c.fill();
              c.strokeStyle = f.accentBright;
              c.lineWidth = 1.6;
              c.stroke();
              c.fillStyle = PAL.goldPale;
              c.font = '900 11px "PingFang SC", system-ui, sans-serif';
              c.textAlign = 'center';
              c.textBaseline = 'middle';
              c.fillText(`[${f.keyAtk}] 拾剑`, sx, py);
              c.restore();
              break;
            }
          }
        } else {
          // Spinning thrown or tumbling disarmed sword
          c.save();
          c.translate(sx, syPos);
          c.rotate(sw.angle);
          if (sw.mode === 'thrown') {
            c.strokeStyle = sw.accentBright;
            c.globalAlpha = 0.38;
            c.lineWidth = 2.4;
            c.beginPath();
            c.arc(0, 0, 32 * sy, 0, Math.PI * 1.35);
            c.stroke();
            c.globalAlpha = 1;
          }
          c.strokeStyle = PAL.inkDeep;
          c.lineWidth = 4 * sy;
          c.beginPath();
          c.moveTo(-36 * s, 0);
          c.lineTo(42 * s, 0);
          c.stroke();
          c.strokeStyle = PAL.goldPale;
          c.lineWidth = 1.6;
          c.beginPath();
          c.moveTo(-24 * s, -1);
          c.lineTo(42 * s, -1);
          c.stroke();
          c.strokeStyle = sw.accent;
          c.lineWidth = 3.2 * sy;
          c.beginPath();
          c.moveTo(-24 * s, -8 * sy);
          c.lineTo(-24 * s, 8 * sy);
          c.stroke();
          if (sw.mode === 'thrown') {
            drawStarGlint(40 * s, 0, 9 * sy, PAL.white, 0);
          }
          c.restore();
        }
      }
    }

    function drawEffects() {
      const s = viewMap.scale;
      const sy = viewMap.sy;

      // Ambient rising sunset embers
      for (const m of embers) {
        c.fillStyle = m.isPetal
          ? `rgba(225, 29, 72, ${m.alpha * 0.8})`
          : `rgba(254, 249, 195, ${m.alpha})`;
        c.beginPath();
        c.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        c.fill();
      }

      // Footwork dust puffs
      for (const pf of state.puffs) {
        const a = clamp(pf.life / pf.maxLife, 0, 1) * 0.45;
        c.fillStyle = `rgba(253, 230, 138, ${a})`;
        c.beginPath();
        c.arc(toX(pf.lx), viewMap.floorY + (pf.ly + bridgeSag(pf.lx)) * sy, pf.r * sy, 0, Math.PI * 2);
        c.fill();
      }

      // Active blade-lock star glint right where swords meet
      if (state.bladeLocked && state.phase === 'fight') {
        const mx = (state.p1.x + state.p2.x) * 0.5;
        const my = viewMap.floorY + (STANCE_Y[state.p1.stance] + bridgeSag(mx)) * sy;
        drawStarGlint(toX(mx), my, (10 + Math.sin(state.time * 24) * 3) * sy, PAL.goldPale, state.time * 5);
      }

      // Shockwave rings
      for (const rg of state.rings) {
        const t = 1 - rg.life / rg.maxLife;
        c.save();
        c.globalAlpha = (1 - t) * 0.85;
        c.strokeStyle = rg.color;
        c.lineWidth = Math.max(1, (1 - t) * 3.8);
        c.beginPath();
        c.arc(toX(rg.lx), toY(rg.ly + bridgeSag(rg.lx)), rg.maxR * t * sy, 0, Math.PI * 2);
        c.stroke();
        c.restore();
      }

      // Stylized sharp kill/disarm slash ribbons
      for (const sl of state.slashes) {
        const a = clamp(sl.life / sl.maxLife, 0, 1);
        c.save();
        c.translate(toX(sl.lx), toY(sl.ly + bridgeSag(sl.lx)));
        c.rotate(sl.angle);
        c.globalAlpha = a;
        c.fillStyle = sl.color;
        const half = sl.len * 0.5 * s * (1.25 - a * 0.25);
        const thick = 8.5 * sy * a;
        c.beginPath();
        c.moveTo(-half, 0);
        c.quadraticCurveTo(0, -thick, half, 0);
        c.quadraticCurveTo(0, thick, -half, 0);
        c.closePath();
        c.fill();
        c.restore();
      }

      // Steel sparks
      for (const sp of state.sparks) {
        const a = clamp(sp.life / sp.maxLife, 0, 1);
        const sx = toX(sp.lx);
        const syP = toY(sp.ly + bridgeSag(sp.lx));
        c.strokeStyle = sp.color;
        c.globalAlpha = a;
        c.lineWidth = sp.w;
        c.beginPath();
        c.moveTo(sx, syP);
        c.lineTo(sx - sp.vx * 0.03 * s, syP - sp.vy * 0.03 * sy);
        c.stroke();
      }
      c.globalAlpha = 1;

      // Artistic crimson/ink sunset petals on kill
      for (const pt of state.petals) {
        const a = clamp(pt.life / Math.min(0.45, pt.maxLife), 0, 1);
        c.save();
        c.translate(toX(pt.lx), toY(pt.ly + bridgeSag(pt.lx)));
        c.rotate(pt.rot);
        c.globalAlpha = a;
        c.fillStyle = pt.color;
        c.beginPath();
        c.ellipse(0, 0, pt.size * sy, pt.size * 0.42 * sy, 0, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }

      // Brief cinematic kill-impact flash
      if (state.killFlash > 0) {
        const a = (state.killFlash / 0.14) * 0.34;
        c.fillStyle = `rgba(254, 249, 195, ${a})`;
        c.fillRect(0, 0, W, H);
      }

      // Bold punchy floating callouts
      for (const co of state.callouts) {
        const a = clamp(co.life / Math.min(0.36, co.maxLife), 0, 1);
        const pop = co.life > co.maxLife - 0.1 ? lerp(1.28, 1, (co.maxLife - co.life) / 0.1) : 1;
        c.save();
        c.globalAlpha = a;
        c.translate(toX(co.lx), toY(co.ly));
        c.scale(pop, pop);
        c.font = `900 ${Math.round(co.size * clamp(sy, 0.82, 1.15))}px "PingFang SC", Georgia, serif`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.lineWidth = 5;
        c.lineJoin = 'round';
        c.strokeStyle = PAL.inkDeep;
        c.strokeText(co.text, 0, 0);
        c.fillStyle = co.color;
        c.fillText(co.text, 0, 0);
        c.restore();
      }
    }

    function drawScoreboard() {
      const target = getTargetScore();
      const pipCount = Math.min(10, target);
      const compact = W < 540;
      const bw = compact ? Math.min(W - 24, 380) : clamp(W * 0.43, 336, 456);
      const bh = 60;
      // Keep top-right (x > W - 190, y < 56) completely clear for Hub custom-score pill
      let bx = (W - bw) * 0.5;
      let by = 12;
      if (compact) {
        by = 58;
      } else if (bx + bw > W - 198) {
        bx = Math.max(12, W - 198 - bw);
      }
      const midX = bx + bw * 0.5;

      c.save();
      c.shadowColor = 'rgba(0, 0, 0, 0.35)';
      c.shadowBlur = 16;
      roundRect(bx, by, bw, bh, 12);
      c.fillStyle = 'rgba(13, 13, 16, 0.82)';
      c.fill();
      c.shadowColor = 'transparent';
      c.strokeStyle = 'rgba(253, 230, 138, 0.58)';
      c.lineWidth = 1.6;
      c.stroke();

      // Inner crimson hairline
      roundRect(bx + 3.5, by + 3.5, bw - 7, bh - 7, 9);
      c.strokeStyle = 'rgba(190, 18, 60, 0.45)';
      c.lineWidth = 1;
      c.stroke();

      // Center round badge
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = PAL.gold;
      c.font = '900 13px "PingFang SC", Georgia, serif';
      c.fillText(`第${state.round}局`, midX, by + 22);
      c.fillStyle = 'rgba(253, 230, 138, 0.7)';
      c.font = '700 10px "PingFang SC", system-ui, sans-serif';
      c.fillText(`先得${target}分`, midX, by + 40);

      const drawSide = (isLeft, f) => {
        const edgeX = isLeft ? bx + 16 : bx + bw - 16;
        const stanceTag = f.hasSword ? STANCE_LABELS[f.stance] : '空';
        c.textAlign = isLeft ? 'left' : 'right';
        c.fillStyle = f.accentBright;
        c.font = `900 ${bw < 395 ? 11.5 : 13}px "PingFang SC", system-ui, sans-serif`;
        const scoreStr = target > 10 ? `${f.score}/${target}` : `${f.score}`;
        c.fillText(isLeft ? `${f.name} [${stanceTag}]  ${scoreStr}` : `${scoreStr}  [${stanceTag}] ${f.name}`, edgeX, by + 21);

        // Score pips (clamped to min(10, target))
        const maxSpan = bw * 0.34;
        const step = pipCount > 1 ? Math.min(18, maxSpan / pipCount) : 0;
        const filledCount = target > 10 ? Math.floor((f.score / target) * pipCount) : f.score;
        for (let i = 0; i < pipCount; i++) {
          const px = isLeft ? edgeX + 5 + i * step : edgeX - 5 - i * step;
          const py = by + 42;
          const filled = i < filledCount;
          c.beginPath();
          c.arc(px, py, pipCount > 7 ? 4.1 : 5, 0, Math.PI * 2);
          c.fillStyle = filled ? f.accent : 'rgba(253, 230, 138, 0.14)';
          c.fill();
          c.strokeStyle = filled ? PAL.goldPale : 'rgba(253, 230, 138, 0.42)';
          c.lineWidth = 1.2;
          c.stroke();
        }
      };

      drawSide(true, state.p1);
      drawSide(false, state.p2);
      c.restore();
    }

    function drawBanners() {
      const fy = viewMap.floorY;
      if (state.phase === 'intro') {
        const text = state.introTimer > 0.4 ? '云端独木桥 · 三段剑' : '架剑 · 预备...';
        const sub = state.introTimer > 0.4 ? `第 ${state.round} 局  ·  升架挑飞佩剑 · 破架一击必杀` : 'READY';
        const bw = Math.min(340, W - 40);
        c.save();
        roundRect(W * 0.5 - bw * 0.5, fy * 0.4 - 30, bw, 60, 12);
        c.fillStyle = 'rgba(13, 13, 16, 0.84)';
        c.fill();
        c.strokeStyle = PAL.gold;
        c.lineWidth = 2;
        c.stroke();
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillStyle = PAL.goldPale;
        c.font = '900 20px "PingFang SC", Georgia, serif';
        c.fillText(text, W * 0.5, fy * 0.4 - 8);
        c.fillStyle = PAL.roseSoft;
        c.font = '700 11px "PingFang SC", system-ui, sans-serif';
        c.fillText(sub, W * 0.5, fy * 0.4 + 14);
        c.restore();
      } else if (state.phase === 'kill') {
        const winCol = state.lastWinner === 1 ? PAL.crimsonBright : PAL.gold;
        const bw = Math.min(360, W - 36);
        c.save();
        roundRect(W * 0.5 - bw * 0.5, fy * 0.34 - 34, bw, 68, 12);
        c.fillStyle = 'rgba(13, 13, 16, 0.88)';
        c.fill();
        c.strokeStyle = winCol;
        c.lineWidth = 2.6;
        c.stroke();
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillStyle = winCol === PAL.gold ? PAL.goldPale : PAL.roseSoft;
        c.font = '900 23px "PingFang SC", Georgia, serif';
        c.fillText(state.killLabel, W * 0.5, fy * 0.34 - 8);
        c.fillStyle = PAL.gold;
        c.font = '700 13px "PingFang SC", system-ui, sans-serif';
        c.fillText(state.killSub, W * 0.5, fy * 0.34 + 17);
        c.restore();
      }
    }

    function drawControlsFooter() {
      const fh = 38;
      const y = H - fh * 0.5;
      c.save();
      c.fillStyle = 'rgba(13, 13, 16, 0.78)';
      c.fillRect(0, H - fh, W, fh);
      c.strokeStyle = 'rgba(253, 230, 138, 0.36)';
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(0, H - fh);
      c.lineTo(W, H - fh);
      c.stroke();

      c.textAlign = 'center';
      c.textBaseline = 'middle';
      const fontSize = W < 620 ? 10 : 12;
      c.font = `700 ${fontSize}px "PingFang SC", system-ui, sans-serif`;
      const fullText = 'P1: A/D跑 · W/S切高中低架势 · F突刺(长按掷剑) ｜ P2: J/L · I/K · O';
      c.fillStyle = PAL.gold;
      c.fillText(fullText, W * 0.5, y);
      c.restore();
    }

    function drawMatchOver() {
      if (state.phase !== 'matchover') return;
      c.save();
      c.fillStyle = 'rgba(13, 13, 16, 0.68)';
      c.fillRect(0, 0, W, H);

      const cw = Math.min(440, W - 32);
      const ch = 330;
      const cx = (W - cw) * 0.5;
      const cy = (H - ch) * 0.5;
      const isP1 = state.winner === 1;
      const winCol = isP1 ? PAL.crimsonBright : PAL.gold;
      const winText = isP1 ? 'P1 绯影剑客 称霸云桥!' : 'P2 鎏金剑客 称霸云桥!';

      c.shadowColor = 'rgba(0, 0, 0, 0.55)';
      c.shadowBlur = 32;
      roundRect(cx, cy, cw, ch, 16);
      c.fillStyle = PAL.ink;
      c.fill();
      c.shadowColor = 'transparent';
      c.strokeStyle = PAL.gold;
      c.lineWidth = 2.6;
      c.stroke();

      roundRect(cx + 8, cy + 8, cw - 16, ch - 16, 11);
      c.strokeStyle = 'rgba(190, 18, 60, 0.55)';
      c.lineWidth = 1.2;
      c.stroke();

      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = PAL.gold;
      c.font = '800 12px "PingFang SC", Georgia, serif';
      c.fillText('⚔ SKYBRIDGE DUEL · 云端决斗终局 ⚔', W * 0.5, cy + 34);

      c.fillStyle = isP1 ? PAL.roseSoft : PAL.goldPale;
      c.font = '900 24px "PingFang SC", Georgia, serif';
      c.fillText(winText, W * 0.5, cy + 72);

      c.fillStyle = PAL.white;
      c.font = '900 40px Georgia, serif';
      c.fillText(`${state.p1.score}  :  ${state.p2.score}`, W * 0.5, cy + 122);

      // Rich match stats box
      roundRect(cx + 22, cy + 154, cw - 44, 92, 10);
      c.fillStyle = 'rgba(13, 13, 16, 0.72)';
      c.fill();
      c.strokeStyle = 'rgba(253, 230, 138, 0.32)';
      c.lineWidth = 1;
      c.stroke();

      const rows = [
        `格挡反架：P1 ${state.p1.parries} 次  ｜  P2 ${state.p2.parries} 次`,
        `挑飞缴械：P1 ${state.p1.disarms} 次  ｜  P2 ${state.p2.disarms} 次`,
        `飞剑穿心：P1 ${state.p1.throwKills} 次  ｜  P2 ${state.p2.throwKills} 次`,
        `总交锋 ${state.clashes} 次  ·  最长连交 ${state.maxRally} 招  ·  最长回合 ${state.longestRound.toFixed(1)}s`,
      ];
      c.fillStyle = PAL.gold;
      c.font = '700 12px "PingFang SC", system-ui, sans-serif';
      rows.forEach((line, idx) => {
        c.fillText(line, W * 0.5, cy + 172 + idx * 19);
      });

      // Clickable rematch button
      const bw = 210;
      const bh = 44;
      const bx = W * 0.5 - bw * 0.5;
      const by = cy + ch - 64;
      rematchRect = { x: bx, y: by, w: bw, h: bh };

      roundRect(bx, by, bw, bh, 10);
      c.fillStyle = hoverRematch ? PAL.goldPale : winCol;
      c.fill();
      c.strokeStyle = PAL.goldPale;
      c.lineWidth = 1.6;
      c.stroke();
      c.fillStyle = hoverRematch || !isP1 ? PAL.inkDeep : PAL.white;
      c.font = '900 15px "PingFang SC", system-ui, sans-serif';
      c.fillText('再来一局 (空格 / 回车)', W * 0.5, by + bh * 0.5);
      c.restore();
    }

    function render() {
      if (ctx.isHeadlessFastForward?.()) return;
      c.save();
      if (state.shake > 0.1) {
        const t = state.time || 0;
        const ox = Math.sin(t * 97.3) * 0.5 * state.shake + state.shakeDirX * (state.shake / 14);
        const oy = Math.cos(t * 113.7) * 0.5 * state.shake + state.shakeDirY * (state.shake / 14);
        c.translate(ox, oy);
      }
      drawSkyAndStage();
      drawSwords();
      drawFighter(state.p1);
      drawFighter(state.p2);
      drawEffects();
      drawScoreboard();
      drawBanners();
      drawControlsFooter();
      drawMatchOver();
      c.restore();
    }

    // ---- Input Handling (via ctx.onKey only; IJKL/O auto-mapped to Arrows/Enter) ----
    const PREVENT = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

    function beginAtk(f) {
      if (state.phase !== 'fight') return;
      if (!f.hasSword) {
        tryPickupOrTackle(f);
        return;
      }
      if (f.state === 'idle' && !f.holdingAtk) {
        f.holdingAtk = true;
        f.holdTime = 0;
        f.throwReady = false;
      }
    }

    function releaseAtk(f) {
      if (!f.holdingAtk) return;
      const held = f.holdTime;
      const ready = f.throwReady;
      f.holdingAtk = false;
      f.holdTime = 0;
      f.throwReady = false;
      if (state.phase !== 'fight' || !f.hasSword) return;
      if (ready || held >= THROW_HOLD_TIME) {
        if (f.state === 'throwAim' || f.state === 'idle') triggerThrow(f);
      } else if (f.state === 'idle') {
        triggerLunge(f, held);
      }
    }

    ctx.onKey((e) => {
      if (PREVENT.has(e.code)) e.preventDefault();
      heldKeys.add(e.code);
      if (e.repeat) return;

      if (state.phase === 'matchover') {
        if (state.matchOverCooldown <= 0 && (e.code === 'Space' || e.code === 'Enter')) {
          resetMatch();
        }
        return;
      }

      if (state.phase === 'fight') {
        if (e.code === 'KeyW') shiftStance(state.p1, 1);
        else if (e.code === 'KeyS') shiftStance(state.p1, -1);
        else if (e.code === 'KeyF') beginAtk(state.p1);

        if (e.code === 'ArrowUp') shiftStance(state.p2, 1);
        else if (e.code === 'ArrowDown') shiftStance(state.p2, -1);
        else if (e.code === 'Enter') beginAtk(state.p2);
      }
    }, 'keydown');

    ctx.onKey((e) => {
      heldKeys.delete(e.code);
      if (e.code === 'KeyF') releaseAtk(state.p1);
      if (e.code === 'Enter') releaseAtk(state.p2);
    }, 'keyup');

    const getPointer = (e) => {
      const rect = view.canvas.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    };
    const inRematch = (pt) =>
      pt.x >= rematchRect.x &&
      pt.x <= rematchRect.x + rematchRect.w &&
      pt.y >= rematchRect.y &&
      pt.y <= rematchRect.y + rematchRect.h;

    const onPointerDown = (e) => {
      if (state.phase !== 'matchover') return;
      if (inRematch(getPointer(e))) resetMatch();
    };
    const onPointerMove = (e) => {
      const over = state.phase === 'matchover' && inRematch(getPointer(e));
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

    initEmbers();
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
