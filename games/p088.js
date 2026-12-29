// p088 - 陀螺对决·碗形擂台 (Spinning Top Stadium)
// Visual Style: 昭和金属玩具速度线 (Showa-era Japanese Tin Toy & Manga Speed-Lines)
// Palette: ['#f1f1f4', '#2563eb', '#dc2626']

export default {
  id: 'p088',
  mount(container, ctx) {
    const { clamp, lerp, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;

    // ---- Showa Tin Toy & Brushed Metal Palette ----
    const PAL = {
      bgTin: '#f1f1f4', bgPaper: '#e7e8ee', bgGrid: 'rgba(30, 41, 59, 0.055)',
      tinLight: '#fcfcfd', tinMid: '#dfe3ec', tinSlope: '#c2c8d6',
      tinDeep: '#8c95a8', tinRim: '#475063', tinDark: '#1e2430',
      pocketBg: '#1c202b',
      p1: '#2563eb', p1Dark: '#1d4ed8', p1Deep: '#172554', p1Light: '#60a5fa', p1Glow: '#bfdbfe',
      p2: '#dc2626', p2Dark: '#b91c1c', p2Deep: '#450a0a', p2Light: '#f87171', p2Glow: '#fecaca',
      brass: '#d97706', brassLight: '#fbbf24', brassPale: '#fef3c7',
      chrome: '#f8fafc', chromeMid: '#94a3b8', chromeDark: '#334155',
      ink: '#151922', inkSoft: '#4b5563', cream: '#fafaf7',
      sparkHot: '#fffbeb', sparkGold: '#f59e0b', white: '#ffffff',
    };

    const DEFAULT_TARGET = 5;
    function getTargetScore() {
      const cfg = ctx.getCustomScoreConfig?.();
      return cfg && cfg.targetScore > 0 ? cfg.targetScore : DEFAULT_TARGET;
    }

    // ---- Core Bowl & Gyroscopic Constants ----
    const FIXED_DT = 1 / 120;
    const R_BOWL = 278;           // Logical bowl rim radius
    const R_TORNADO = 216;        // Steep outer banking ridge
    const R_PIT = 82;             // Central bullseye pit ring
    const R_TOP = 24.5;           // Metal top collision radius
    const POCKET_HALF_ANG = 0.34; // 2 open Ring-Out pockets (12 o'clock & 6 o'clock)
    const PYLON_R = 9.5;          // Brass corner bumpers flanking each pocket

    const MAX_RPM = 8000;
    const BASE_LAUNCH_RPM = 4300;
    const TAP_RPM_GAIN = 315;     // ~12 rapid taps in 1.5s reaches full 8000 RPM
    const BURST_THRESHOLD = 0.15; // < 15% RPM + strong hit = Burst Finish (2 pts)
    const WOBBLE_THRESHOLD = 0.34;// < 34% RPM = visible & physical precession wobble
    const DASH_COST_RATIO = 0.12; // Burn 12% of MAX_RPM per Strike Dash
    const DASH_MIN_RATIO = 0.135; // Minimum spin required to ignite Strike Dash
    const DASH_COOLDOWN = 0.9;
    const DASH_DURATION = 0.21;
    const DASH_IMPULSE = 465;

    const BOWL_GRAV = 1.62;       // Centripetal dish slope factor
    const TILT_ACCEL = 570;       // Directional WASD/IJKL tilt thrust
    const AIR_DRAG = 1.12;        // Low spike/air damping for orbital momentum
    const BASE_RPM_DRAIN = 168;   // Passive friction RPM drain per second

    const POCKET_ANGLES = [-Math.PI / 2, Math.PI / 2];
    const PYLONS = [];
    for (const centerAng of POCKET_ANGLES) {
      for (const side of [-1, 1]) {
        const a = centerAng + side * (POCKET_HALF_ANG + 0.028);
        PYLONS.push({ ang: a, x: Math.cos(a) * R_BOWL, y: Math.sin(a) * R_BOWL });
      }
    }

    // ---- Responsive Viewport Projection ----
    const layout = {
      cx: 0, cy: 0, scale: 1, compact: false, portrait: false,
      p1DialX: 0, p1DialY: 0, p2DialX: 0, p2DialY: 0, dialR: 70,
    };

    function computeLayout() {
      const topSafe = 64;
      const botSafe = 38;
      const availH = Math.max(200, H - topSafe - botSafe);
      layout.portrait = W < H * 0.96 || W < 700;
      layout.compact = W < 960 || H < 680;

      if (layout.portrait) {
        const dialBandH = Math.max(120, Math.min(158, availH * 0.27));
        const bowlAvailH = Math.max(160, availH - dialBandH - 8);
        const bowlDiam = Math.min(W - 36, bowlAvailH);
        layout.scale = Math.max(0.42, bowlDiam / ((R_BOWL + 46) * 2));
        layout.cx = W * 0.5;
        layout.cy = topSafe + dialBandH + 6 + bowlAvailH * 0.5;
        layout.dialR = clamp(Math.min(W * 0.14, (dialBandH - 28) * 0.48), 40, 64);
        layout.p1DialX = Math.max(layout.dialR + 22, W * 0.23);
        layout.p2DialX = Math.min(W - layout.dialR - 22, W * 0.77);
        layout.p1DialY = topSafe + 24 + layout.dialR;
        layout.p2DialY = topSafe + 24 + layout.dialR;
      } else {
        const sideReserve = clamp(W * 0.19, 146, 236);
        const bowlAvailW = Math.max(240, W - sideReserve * 2);
        const bowlDiam = Math.min(bowlAvailW, availH - 6);
        layout.scale = Math.max(0.46, bowlDiam / ((R_BOWL + 44) * 2));
        layout.cx = W * 0.5;
        layout.cy = topSafe + availH * 0.5;
        layout.dialR = clamp(Math.min(sideReserve * 0.39, availH * 0.165), 52, 82);
        const bowlOuter = (R_BOWL + 34) * layout.scale;
        const leftMid = (layout.cx - bowlOuter) * 0.5;
        const rightMid = W - (W - (layout.cx + bowlOuter)) * 0.5;
        layout.p1DialX = clamp(leftMid, layout.dialR + 16, layout.cx - bowlOuter - layout.dialR - 10);
        layout.p2DialX = clamp(rightMid, layout.cx + bowlOuter + layout.dialR + 10, W - layout.dialR - 16);
        layout.p1DialY = layout.cy + 14;
        layout.p2DialY = layout.cy + 14;
      }
    }

    const sx = (lx) => layout.cx + lx * layout.scale;
    const sy = (ly) => layout.cy + ly * layout.scale;

    // ---- Game & Effect State ----
    const heldKeys = new Set();
    let sparks = [];
    let speedBursts = [];
    let shockRings = [];
    let debrisPieces = [];
    let callouts = [];
    let rematchRect = { x: 0, y: 0, w: 0, h: 0 };
    let firstLoadGuideTimer = 3.6;
    const firstLoadGuideMax = 3.6;
    let physAccum = 0;
    let humTimer = 0;
    let state = null;

    function makeTop(id, name, color, darkColor, deepColor, lightColor, glowColor) {
      return {
        id, name, color, darkColor, deepColor, lightColor, glowColor,
        score: 0, maxLaunchRpm: 0, ringOuts: 0, bursts: 0, spinWins: 0, powerClashes: 0,
        x: 0, y: 0, vx: 0, vy: 0,
        rpm: BASE_LAUNCH_RPM, displayRpm: BASE_LAUNCH_RPM, spinAngle: 0,
        tiltX: 0, tiltY: 0, wobblePhase: id * 1.7, wobbleAmt: 0,
        launchTaps: 0, ripPull: 0, tapFlash: 0,
        dashCd: 0, dashTimer: 0, dashDirX: 0, dashDirY: 0, noRpmWarnCd: 0,
        alive: true, outMode: '', hitFlash: 0, wallScrapeCd: 0,
        lowWarned: false, burstWarned: false,
        trail: [], afterimages: [],
      };
    }

    function prepareRoundTops() {
      sparks = [];
      speedBursts = [];
      shockRings = [];
      debrisPieces = [];
      physAccum = 0;
      const roundBias = ((state.round % 3) - 1) * 10;

      const setupOne = (t, side) => {
        t.x = side * (R_BOWL * 0.77);
        t.y = -36 + side * roundBias;
        t.vx = 0; t.vy = 0;
        t.rpm = BASE_LAUNCH_RPM; t.displayRpm = BASE_LAUNCH_RPM;
        t.tiltX = 0; t.tiltY = 0; t.wobbleAmt = 0;
        t.launchTaps = 0; t.ripPull = 0; t.tapFlash = 0;
        t.dashCd = 0; t.dashTimer = 0; t.noRpmWarnCd = 0;
        t.alive = true; t.outMode = ''; t.hitFlash = 0; t.wallScrapeCd = 0;
        t.lowWarned = false; t.burstWarned = false;
        t.trail = []; t.afterimages = [];
      };
      setupOne(state.p1, -1);
      setupOne(state.p2, 1);

      state.phase = 'launch';
      state.launchTimer = 1.5;
      state.lastCountStage = 4;
      state.goBannerTimer = 0;
      state.battleTime = 0;
      state.overheatNotified = false;
      state.clashCd = 0;
      state.hitStop = 0;
      state.roundWinner = 0;
      state.roundPoints = 0;
      state.finishType = '';
      state.bannerTitle = '';
      state.bannerSub = '';
    }

    function resetMatch() {
      heldKeys.clear();
      callouts = [];
      state = {
        phase: 'launch',
        round: 1,
        launchTimer: 1.5,
        lastCountStage: 4,
        goBannerTimer: 0,
        roundEndTimer: 0,
        battleTime: 0,
        overheatNotified: false,
        clashCd: 0,
        hitStop: 0,
        shake: 0,
        flashAlpha: 0,
        flashColor: PAL.white,
        roundWinner: 0,
        roundPoints: 0,
        finishType: '',
        bannerTitle: '',
        bannerSub: '',
        winner: 0,
        time: 0,
        p1: makeTop(1, 'P1 苍蓝雷神', PAL.p1, PAL.p1Dark, PAL.p1Deep, PAL.p1Light, PAL.p1Glow),
        p2: makeTop(2, 'P2 赤红烈火', PAL.p2, PAL.p2Dark, PAL.p2Deep, PAL.p2Light, PAL.p2Glow),
      };
      prepareRoundTops();
      computeLayout();
      ctx.reportState('playing');
      ctx.reportScore(0);
      updateHud();
      playCountdownTick(3);
    }

    function startNextRound() {
      state.round += 1;
      prepareRoundTops();
      updateHud();
      playCountdownTick(3);
    }

    function updateHud() {
      if (!state) return;
      ctx.setHudInfo(`P1 ${state.p1.score} : ${state.p2.score} P2 · 第${state.round}局 (先得${getTargetScore()}分)`);
    }

    // ---- Bespoke Showa Tin-Toy Web Audio Synthesis ----
    function playCountdownTick(stage) {
      if (stage > 0) {
        const freq = stage === 3 ? 520 : stage === 2 ? 620 : 740;
        ctx.audio.playTone(freq, 0.085, 'triangle', 0.24, freq * 0.92);
        ctx.audio.playNoise(0.025, 0.12, 1800, 5200);
      } else {
        ctx.audio.playTone(880, 0.18, 'sawtooth', 0.24, 1460);
        ctx.audio.playTone(1320, 0.24, 'triangle', 0.26, 1760);
        ctx.audio.playNoise(0.11, 0.26, 2200, 7600);
      }
    }

    function playRipCordTap(rpmRatio) {
      const baseFreq = 420 + rpmRatio * 760;
      ctx.audio.playTone(baseFreq, 0.045, 'sawtooth', 0.15, baseFreq * 1.24);
      ctx.audio.playNoise(0.02, 0.11, 2600, 7500);
    }

    function playStrikeDashSfx(rpmRatio) {
      ctx.audio.playNoise(0.09, 0.28, 1400, 6800);
      ctx.audio.playTone(340 + rpmRatio * 260, 0.14, 'sawtooth', 0.24, 980);
      ctx.audio.playTone(680, 0.09, 'triangle', 0.16, 1280);
    }

    function playMetalClashSfx(severity) {
      const pitch = 1380 + Math.random() * 280 + severity * 420;
      const dur = clamp(0.11 + severity * 0.14, 0.11, 0.29);
      const vol = clamp(0.2 + severity * 0.16, 0.18, 0.38);
      ctx.audio.playTone(pitch, dur, 'triangle', vol, pitch * 0.78);
      ctx.audio.playTone(pitch * 1.62, dur * 0.85, 'sine', vol * 0.72, pitch * 1.41);
      ctx.audio.playNoise(0.065 + severity * 0.04, clamp(0.22 + severity * 0.15, 0.2, 0.4), 1900, 7800);
    }

    function playRimScrapeSfx(hard = false) {
      ctx.audio.playTone(hard ? 1060 : 820, hard ? 0.075 : 0.045, 'triangle', hard ? 0.22 : 0.12, 560);
      ctx.audio.playNoise(hard ? 0.05 : 0.03, hard ? 0.18 : 0.09, 2000, 6500);
    }

    function playBurstFinishSfx() {
      ctx.audio.playNoise(0.32, 0.44, 140, 4200);
      ctx.audio.playTone(190, 0.28, 'sawtooth', 0.34, 52);
      ctx.audio.playTone(1640, 0.22, 'triangle', 0.28, 620);
      ctx.audio.playTone(2420, 0.18, 'sine', 0.22, 1180);
    }

    function playRingOutSfx() {
      ctx.audio.playTone(980, 0.16, 'sawtooth', 0.26, 260);
      ctx.audio.playNoise(0.18, 0.3, 300, 3800);
      ctx.setTimeout(() => ctx.audio.playTone(520, 0.16, 'triangle', 0.24, 340), 90);
    }

    function playSpinFinishSfx() {
      ctx.audio.playTone(420, 0.22, 'triangle', 0.24, 150);
      ctx.audio.playTone(784, 0.24, 'sine', 0.22, 1046);
    }

    function updateSpinWhineAudio(dt) {
      if (state.phase !== 'battle') return;
      humTimer -= dt;
      if (humTimer > 0) return;
      humTimer = 0.14;
      const maxActiveRpm = Math.max(state.p1.alive ? state.p1.rpm : 0, state.p2.alive ? state.p2.rpm : 0);
      if (maxActiveRpm > 400) {
        const ratio = clamp(maxActiveRpm / MAX_RPM, 0, 1);
        const freq = 175 + ratio * 465;
        ctx.audio.playTone(freq, 0.13, 'sine', 0.032 + ratio * 0.025, freq * 1.015);
      }
    }

    // ---- VFX Spawners ----
    function addCallout(text, lx, ly, color = PAL.ink, dur = 1.05, scale = 1) {
      callouts.push({ text, lx, ly, color, life: dur, maxLife: dur, scale });
    }

    function spawnSparks(lx, ly, count, color = PAL.sparkGold, baseSpd = 290, biasAngle = null) {
      for (let i = 0; i < count; i++) {
        const ang = biasAngle !== null
          ? biasAngle + (Math.random() - 0.5) * 1.45
          : Math.random() * Math.PI * 2;
        const spd = baseSpd * (0.35 + Math.random() * 0.95);
        sparks.push({
          lx, ly, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
          len: 5 + Math.random() * 11, width: 1.4 + Math.random() * 1.8,
          life: 0.18 + Math.random() * 0.26, maxLife: 0.44,
          color: i % 3 === 0 ? PAL.sparkHot : color,
        });
      }
    }

    function spawnMangaSpeedBurst(lx, ly, intensity = 1, color = PAL.ink) {
      const lineCount = Math.round(16 + intensity * 16);
      const lines = [];
      for (let i = 0; i < lineCount; i++) {
        const baseA = (i / lineCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.18;
        lines.push({
          ang: baseA,
          innerR: (18 + Math.random() * 22) * (0.8 + intensity * 0.3),
          outerR: (68 + Math.random() * 88) * (0.75 + intensity * 0.55),
          thick: (1.8 + Math.random() * 3.2) * (0.8 + intensity * 0.35),
        });
      }
      const dur = 0.26 + intensity * 0.16;
      speedBursts.push({ lx, ly, color, life: dur, maxLife: dur, lines });
    }

    function spawnShockRing(lx, ly, maxR, color = PAL.sparkGold, dur = 0.32) {
      shockRings.push({ lx, ly, r: 12, maxR, color, life: dur, maxLife: dur });
    }

    function spawnBurstDebris(top, impactNx, impactNy) {
      const partTypes = ['ringHalfA', 'ringHalfB', 'weightDisc', 'coreCap', 'gearCog', 'brassTip'];
      for (let i = 0; i < partTypes.length; i++) {
        const spreadAng = Math.atan2(impactNy, impactNx) + (i - 2.5) * 0.62 + (Math.random() - 0.5) * 0.35;
        const spd = 240 + Math.random() * 290;
        debrisPieces.push({
          kind: partTypes[i], color: top.color,
          lx: top.x + Math.cos(spreadAng) * 6, ly: top.y + Math.sin(spreadAng) * 6,
          vx: Math.cos(spreadAng) * spd + top.vx * 0.35, vy: Math.sin(spreadAng) * spd + top.vy * 0.35,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() > 0.5 ? 1 : -1) * (10 + Math.random() * 18),
          life: 1.9,
        });
      }
    }

    // ---- Player Controls & Actions ----
    function getPlayerTiltVector(playerId) {
      let dx = 0;
      let dy = 0;
      if (playerId === 1) {
        if (heldKeys.has('KeyA')) dx -= 1;
        if (heldKeys.has('KeyD')) dx += 1;
        if (heldKeys.has('KeyW')) dy -= 1;
        if (heldKeys.has('KeyS')) dy += 1;
      } else {
        if (heldKeys.has('ArrowLeft')) dx -= 1;
        if (heldKeys.has('ArrowRight')) dx += 1;
        if (heldKeys.has('ArrowUp')) dy -= 1;
        if (heldKeys.has('ArrowDown')) dy += 1;
      }
      const len = Math.hypot(dx, dy);
      if (len > 0.001) { dx /= len; dy /= len; }
      return { dx, dy, active: len > 0.001 };
    }

    function handleLaunchTap(top) {
      if (state.phase !== 'launch') return;
      top.launchTaps += 1;
      const prevRpm = top.rpm;
      top.rpm = Math.min(MAX_RPM, BASE_LAUNCH_RPM + top.launchTaps * TAP_RPM_GAIN);
      top.displayRpm = top.rpm;
      top.ripPull = Math.min(1, top.launchTaps / 12);
      top.tapFlash = 1;

      playRipCordTap(top.rpm / MAX_RPM);
      spawnSparks(top.x, top.y - 16, 4, top.lightColor, 170, -Math.PI / 2);

      if (prevRpm < MAX_RPM && top.rpm >= MAX_RPM) {
        addCallout('满弦极速! MAX!', top.x, top.y - 46, top.color, 0.9, 1.08);
        spawnShockRing(top.x, top.y, 58, top.lightColor, 0.28);
      } else if (top.launchTaps % 4 === 0) {
        addCallout(`拉绳 ×${top.launchTaps}`, top.x, top.y - 42, top.color, 0.55, 0.88);
      }
    }

    function executeLaunchRelease() {
      state.phase = 'battle';
      state.goBannerTimer = 0.72;
      state.shake = 6;
      playCountdownTick(0);

      const launchOne = (top, side) => {
        top.maxLaunchRpm = Math.max(top.maxLaunchRpm, Math.round(top.rpm));
        const tilt = getPlayerTiltVector(top.id);
        const ratio = clamp(top.rpm / MAX_RPM, 0.4, 1);
        const launchSpd = 355 + 215 * ratio;
        let dirX = -side * 0.56 + tilt.dx * 0.34;
        let dirY = 0.83 + tilt.dy * 0.34;
        const dLen = Math.hypot(dirX, dirY) || 1;
        dirX /= dLen;
        dirY /= dLen;

        top.vx = dirX * launchSpd;
        top.vy = dirY * launchSpd - (top.id === 2 ? 18 : 0);
        spawnSparks(top.x, top.y, 12, top.lightColor, 260, Math.atan2(dirY, dirX));
        spawnShockRing(top.x, top.y, 64, top.color, 0.3);
      };

      launchOne(state.p1, -1);
      launchOne(state.p2, 1);
      addCallout('GO SHOOT! 发射!', 0, -24, PAL.ink, 0.85, 1.25);
    }

    function triggerStrikeDash(top, opponent) {
      if (state.phase !== 'battle' || !top.alive || top.dashCd > 0) return;

      if (top.rpm <= MAX_RPM * DASH_MIN_RATIO) {
        if (top.noRpmWarnCd <= 0) {
          top.noRpmWarnCd = 0.55;
          addCallout('转速不足!', top.x, top.y - 38, PAL.brass, 0.65, 0.9);
          ctx.audio.playTone(210, 0.08, 'sawtooth', 0.16, 150);
        }
        return;
      }

      // Burn 12% of MAX_RPM for directional burst dash
      top.rpm = Math.max(95, top.rpm - MAX_RPM * DASH_COST_RATIO);
      top.dashCd = DASH_COOLDOWN;
      top.dashTimer = DASH_DURATION;

      const tilt = getPlayerTiltVector(top.id);
      let dx = tilt.dx;
      let dy = tilt.dy;
      if (!tilt.active) {
        const curSpd = Math.hypot(top.vx, top.vy);
        if (curSpd > 65) {
          dx = top.vx / curSpd;
          dy = top.vy / curSpd;
        } else {
          const toX = opponent.x - top.x;
          const toY = opponent.y - top.y;
          const toLen = Math.hypot(toX, toY) || 1;
          dx = toX / toLen;
          dy = toY / toLen;
        }
      }

      top.dashDirX = dx;
      top.dashDirY = dy;
      top.vx = top.vx * 0.48 + dx * DASH_IMPULSE;
      top.vy = top.vy * 0.48 + dy * DASH_IMPULSE;
      top.hitFlash = 0.55;

      playStrikeDashSfx(top.rpm / MAX_RPM);
      spawnSparks(top.x - dx * 18, top.y - dy * 18, 14, top.lightColor, 320, Math.atan2(-dy, -dx));
      spawnMangaSpeedBurst(top.x, top.y, 0.65, top.color);
      addCallout('强袭冲击! -12%', top.x, top.y - 42, top.color, 0.78, 0.95);
    }

    // ---- Single-Entry Guarded Round Scoring ----
    function scoreRound(winner, loser, points, finishType, headline, calloutText) {
      if (state.phase !== 'battle') return;

      winner.score += points;
      loser.alive = false;
      loser.outMode = finishType;
      if (finishType === 'ringout') winner.ringOuts += 1;
      else if (finishType === 'burst') winner.bursts += 1;
      else winner.spinWins += 1;

      state.phase = 'roundEnd';
      state.roundEndSimTick = ctx.getSimTick ? ctx.getSimTick() : 0;
      state.roundWinner = winner.id;
      state.roundPoints = points;
      state.finishType = finishType;
      state.bannerTitle = headline;
      state.bannerSub = `${winner.name} 获 +${points} 分  (${state.p1.score} : ${state.p2.score})`;

      state.roundEndTimer = winner.score >= getTargetScore() ? 1.95 : 1.78;
      state.hitStop = finishType === 'spin' ? 0.08 : 0.17;
      state.shake = finishType === 'burst' ? 18 : finishType === 'ringout' ? 14 : 7;
      state.flashAlpha = finishType === 'spin' ? 0.16 : 0.34;
      state.flashColor = winner.lightColor;

      const cx = clamp(loser.x, -R_BOWL * 0.8, R_BOWL * 0.8);
      const cy = clamp(loser.y - 34, -R_BOWL * 0.8, R_BOWL * 0.8);
      addCallout(calloutText, cx, cy, winner.color, 1.35, 1.28);

      ctx.reportScore(Math.max(state.p1.score, state.p2.score));
      updateHud();
    }

    // ---- Fixed-Timestep Bowl & Gyroscopic Clash Physics ----
    function isInsidePocketGap(angle) {
      for (const pAng of POCKET_ANGLES) {
        let diff = angle - pAng;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        if (Math.abs(diff) < POCKET_HALF_ANG) return true;
      }
      return false;
    }

    function stepSingleTopPhysics(top, dt) {
      if (!top.alive) {
        const damp = Math.exp(-5.8 * dt);
        top.vx *= damp;
        top.vy *= damp;
        top.x += top.vx * dt;
        top.y += top.vy * dt;
        if (top.outMode === 'ringout') {
          const r = Math.hypot(top.x, top.y) || 1;
          const maxTrayR = R_BOWL + 30;
          if (r > maxTrayR) {
            top.x = (top.x / r) * maxTrayR;
            top.y = (top.y / r) * maxTrayR;
            top.vx *= -0.35;
            top.vy *= -0.35;
          }
        }
        return;
      }

      const spinRatio = clamp(top.rpm / MAX_RPM, 0, 1);
      const inBattle = state.phase === 'battle';

      if (top.dashCd > 0) top.dashCd = Math.max(0, top.dashCd - dt);
      if (top.noRpmWarnCd > 0) top.noRpmWarnCd = Math.max(0, top.noRpmWarnCd - dt);
      if (top.wallScrapeCd > 0) top.wallScrapeCd = Math.max(0, top.wallScrapeCd - dt);
      if (top.dashTimer > 0) top.dashTimer = Math.max(0, top.dashTimer - dt);

      // 1. Parabolic / Tornado-Ridge Bowl Gravity Force toward Center
      const r = Math.hypot(top.x, top.y);
      if (r > 0.5) {
        const nx = -top.x / r;
        const ny = -top.y / r;
        const rn = clamp(r / R_BOWL, 0, 1.25);
        const angle = Math.atan2(top.y, top.x);
        const inPocketLip = inBattle && r > R_BOWL - 12 && isInsidePocketGap(angle);

        if (inPocketLip) {
          top.vx -= nx * 260 * dt;
          top.vy -= ny * 260 * dt;
        } else {
          const slopeAccel = BOWL_GRAV * r * (0.72 + 0.62 * rn * rn);
          top.vx += nx * slopeAccel * dt;
          top.vy += ny * slopeAccel * dt;
        }
      }

      // 2. Player Directional Tilt Thrust
      const tilt = getPlayerTiltVector(top.id);
      top.tiltX = lerp(top.tiltX, tilt.dx, Math.min(1, 14 * dt));
      top.tiltY = lerp(top.tiltY, tilt.dy, Math.min(1, 14 * dt));

      if (tilt.active && inBattle) {
        const grip = 0.56 + 0.44 * spinRatio;
        const fx = tilt.dx - tilt.dy * 0.15;
        const fy = tilt.dy + tilt.dx * 0.15;
        top.vx += fx * TILT_ACCEL * grip * dt;
        top.vy += fy * TILT_ACCEL * grip * dt;
      }

      // 3. Low-RPM Precession Wobble (Visual + Random/Circular Nutation Drift)
      if (spinRatio < WOBBLE_THRESHOLD) {
        const wob = clamp((WOBBLE_THRESHOLD - spinRatio) / WOBBLE_THRESHOLD, 0, 1);
        top.wobbleAmt = wob;
        top.wobblePhase += (9 + wob * 15) * dt;
        if (inBattle) {
          const driftMag = wob * wob * 235;
          top.vx += Math.cos(top.wobblePhase * 1.7) * driftMag * dt;
          top.vy += Math.sin(top.wobblePhase * 1.7) * driftMag * dt;
          if (!top.lowWarned && spinRatio < 0.28) {
            top.lowWarned = true;
            addCallout('失衡晃动!', top.x, top.y - 38, PAL.brass, 0.85, 0.92);
          }
          if (!top.burstWarned && spinRatio < BURST_THRESHOLD) {
            top.burstWarned = true;
            addCallout('爆裂危险!', top.x, top.y - 42, PAL.p2, 0.95, 1.04);
            ctx.audio.playTone(310, 0.1, 'sawtooth', 0.16, 220);
          }
        }
      } else {
        top.wobbleAmt = lerp(top.wobbleAmt, 0, Math.min(1, 10 * dt));
        top.wobblePhase += 5 * dt;
      }

      // 4. Damping & Position Integration
      const drag = Math.exp(-(AIR_DRAG + top.wobbleAmt * 0.65) * dt);
      top.vx *= drag;
      top.vy *= drag;
      top.x += top.vx * dt;
      top.y += top.vy * dt;

      // 5. Brass Pocket Corner Pylon Post Collisions
      for (const py of PYLONS) {
        const dx = top.x - py.x;
        const dy = top.y - py.y;
        const d = Math.hypot(dx, dy);
        const minD = R_TOP + PYLON_R;
        if (d < minD && d > 0.001) {
          const nx = dx / d;
          const ny = dy / d;
          top.x = py.x + nx * minD;
          top.y = py.y + ny * minD;
          const vn = top.vx * nx + top.vy * ny;
          if (vn < 0) {
            top.vx -= 1.78 * vn * nx;
            top.vy -= 1.78 * vn * ny;
            if (inBattle) top.rpm = Math.max(0, top.rpm - (35 + Math.abs(vn) * 0.14));
            if (top.wallScrapeCd <= 0) {
              top.wallScrapeCd = 0.1;
              playRimScrapeSfx(true);
              spawnSparks(py.x + nx * PYLON_R, py.y + ny * PYLON_R, 9, PAL.brassLight, 240);
            }
          }
        }
      }

      // 6. Bowl Rim Wall vs Open Ring-Out Pockets
      const newR = Math.hypot(top.x, top.y);
      const wallLimit = R_BOWL - R_TOP;
      if (newR > wallLimit && newR > 0.001) {
        const ang = Math.atan2(top.y, top.x);
        if (inBattle && isInsidePocketGap(ang)) {
          if (newR > R_BOWL + R_TOP * 0.92) {
            const other = top.id === 1 ? state.p2 : state.p1;
            playRingOutSfx();
            spawnSparks(top.x, top.y, 26, other.lightColor, 370, ang);
            spawnMangaSpeedBurst(top.x * 0.9, top.y * 0.9, 1.2, other.color);
            spawnShockRing(top.x * 0.92, top.y * 0.92, 115, other.lightColor, 0.38);
            scoreRound(other, top, 2, 'ringout', 'RING OUT! 击飞出场!', '击飞出场! +2分');
            return;
          }
        } else {
          // Solid machined steel wall reflection preserving orbital speed
          const rx = top.x / newR;
          const ry = top.y / newR;
          top.x = rx * wallLimit;
          top.y = ry * wallLimit;
          const vRad = top.vx * rx + top.vy * ry;
          if (vRad > 0) {
            const tx = -ry;
            const ty = rx;
            const vTan = top.vx * tx + top.vy * ty;
            top.vx = tx * (vTan * 0.975) - rx * (vRad * 0.72);
            top.vy = ty * (vTan * 0.975) - ry * (vRad * 0.72);
            if (inBattle) top.rpm = Math.max(0, top.rpm - (24 + vRad * 0.16));

            if (vRad > 110 && top.wallScrapeCd <= 0) {
              top.wallScrapeCd = 0.12;
              playRimScrapeSfx(vRad > 240);
              spawnSparks(rx * R_BOWL, ry * R_BOWL, vRad > 240 ? 10 : 5, PAL.sparkGold, 220);
              if (inBattle && Math.abs(vTan) > 350 && Math.random() < 0.35) {
                addCallout('擦壁回旋!', top.x * 0.82, top.y * 0.82, top.color, 0.62, 0.86);
              }
            }
          }
        }
      }

      // 7. Passive Friction RPM Drain
      if (inBattle) {
        const heatMult = state.battleTime > 18 ? 1 + Math.min(1.6, (state.battleTime - 18) * 0.1) : 1;
        const wobbleTax = 1 + top.wobbleAmt * 0.38;
        top.rpm = Math.max(0, top.rpm - BASE_RPM_DRAIN * heatMult * wobbleTax * dt);
      }
    }

    function resolveTopCollision() {
      const p1 = state.p1;
      const p2 = state.p2;
      if (!p1.alive || !p2.alive || state.phase !== 'battle') return;

      const dx = p2.x - p1.x;
      const dy = p2.y - p1.y;
      const d = Math.hypot(dx, dy);
      const minDist = R_TOP * 2;
      if (d >= minDist) return;

      const nx = d > 0.001 ? dx / d : 1;
      const ny = d > 0.001 ? dy / d : 0;

      // Overlap separation weighted by gyroscopic stability
      const overlap = minDist - d;
      const totalRpmSafe = Math.max(1, p1.rpm + p2.rpm);
      const w1 = clamp(p2.rpm / totalRpmSafe, 0.28, 0.72);
      const w2 = 1 - w1;
      p1.x -= nx * overlap * (w1 + 0.03);
      p1.y -= ny * overlap * (w1 + 0.03);
      p2.x += nx * overlap * (w2 + 0.03);
      p2.y += ny * overlap * (w2 + 0.03);

      const s1Toward = Math.max(0, p1.vx * nx + p1.vy * ny);
      const s2Toward = Math.max(0, -(p2.vx * nx + p2.vy * ny));
      const closingSpeed = (p1.vx - p2.vx) * nx + (p1.vy - p2.vy) * ny;

      if (state.clashCd > 0 && closingSpeed < 90) return;
      state.clashCd = 0.055;

      const r1Pre = clamp(p1.rpm / MAX_RPM, 0, 1);
      const r2Pre = clamp(p2.rpm / MAX_RPM, 0, 1);
      const impact = Math.max(115, closingSpeed);
      const hitMidX = (p1.x + p2.x) * 0.5;
      const hitMidY = (p1.y + p2.y) * 0.5;

      // Dominance Power = rpm * speedTowardOther (with baseline rotational bite)
      const pow1 = p1.rpm * (85 + s1Toward * (p1.dashTimer > 0 ? 1.38 : 1.0));
      const pow2 = p2.rpm * (85 + s2Toward * (p2.dashTimer > 0 ? 1.38 : 1.0));
      const adv1 = pow1 / Math.max(1, pow1 + pow2);
      const adv2 = 1 - adv1;

      // Burst Finish Check: hit received while RPM < 15% with strong impact
      const p1Burstable = r1Pre < BURST_THRESHOLD && (impact >= 245 || p2.dashTimer > 0 || s2Toward >= 205);
      const p2Burstable = r2Pre < BURST_THRESHOLD && (impact >= 245 || p1.dashTimer > 0 || s1Toward >= 205);

      if (p1Burstable || p2Burstable) {
        const burstP1 = p1Burstable && (!p2Burstable || pow2 > pow1);
        const victim = burstP1 ? p1 : p2;
        const victor = burstP1 ? p2 : p1;
        const vNx = burstP1 ? -nx : nx;
        const vNy = burstP1 ? -ny : ny;

        victim.rpm = 0;
        victor.rpm = Math.max(140, victor.rpm - 140);
        victor.vx -= vNx * 160;
        victor.vy -= vNy * 160;

        playBurstFinishSfx();
        spawnBurstDebris(victim, vNx, vNy);
        spawnSparks(victim.x, victim.y, 38, PAL.sparkGold, 440);
        spawnSparks(victim.x, victim.y, 18, victor.lightColor, 360);
        spawnMangaSpeedBurst(victim.x, victim.y, 1.45, victor.color);
        spawnShockRing(victim.x, victim.y, 145, PAL.sparkHot, 0.42);
        scoreRound(victor, victim, 2, 'burst', 'BURST FINISH! 爆裂击碎!', '爆裂击碎! +2分');
        return;
      }

      // Elastic Impulse Scaled by (1 + rpm / maxRpm) + Tangential Serrated Spin-Kick
      const baseBounce = Math.max(175, impact * 0.84);
      const pushFromP1 = baseBounce * (1 + r1Pre) * (p1.dashTimer > 0 ? 1.28 : 1.0);
      const pushFromP2 = baseBounce * (1 + r2Pre) * (p2.dashTimer > 0 ? 1.28 : 1.0);
      const tx = -ny;
      const ty = nx;
      const spinKick = 34 * (r1Pre + r2Pre);

      const v1n = p1.vx * nx + p1.vy * ny;
      const v2n = p2.vx * nx + p2.vy * ny;
      const v1t = p1.vx * tx + p1.vy * ty;
      const v2t = p2.vx * tx + p2.vy * ty;

      p1.vx = tx * (v1t * 0.92 + spinKick) - nx * Math.max(125, pushFromP2 - Math.max(0, -v1n) * 0.25);
      p1.vy = ty * (v1t * 0.92 + spinKick) - ny * Math.max(125, pushFromP2 - Math.max(0, -v1n) * 0.25);
      p2.vx = tx * (v2t * 0.92 - spinKick) + nx * Math.max(125, pushFromP1 - Math.max(0, v2n) * 0.25);
      p2.vy = ty * (v2t * 0.92 - spinKick) + ny * Math.max(125, pushFromP1 - Math.max(0, v2n) * 0.25);

      for (const t of [p1, p2]) {
        const s = Math.hypot(t.vx, t.vy);
        if (s > 920) { t.vx = (t.vx / s) * 920; t.vy = (t.vy / s) * 920; }
      }

      // Differential RPM Drain: higher (rpm * speedTowardOther) loses much less
      const severity = clamp(impact / 490, 0.22, 1.45);
      const basePool = 230 + 490 * severity;
      const drain1 = basePool * (0.24 + 1.28 * adv2);
      const drain2 = basePool * (0.24 + 1.28 * adv1);

      p1.rpm = Math.max(0, p1.rpm - drain1);
      p2.rpm = Math.max(0, p2.rpm - drain2);
      p1.hitFlash = clamp(0.45 + severity * 0.5, 0.45, 1);
      p2.hitFlash = clamp(0.45 + severity * 0.5, 0.45, 1);

      playMetalClashSfx(severity);
      spawnSparks(hitMidX, hitMidY, Math.round(10 + severity * 20), PAL.sparkGold, 240 + severity * 210);
      spawnShockRing(hitMidX, hitMidY, 45 + severity * 52, PAL.sparkHot, 0.24);

      if (severity > 0.52) {
        state.shake = Math.max(state.shake, 4 + severity * 7.5);
        state.hitStop = Math.max(state.hitStop, severity > 0.95 ? 0.055 : 0.028);
        const domColor = Math.abs(adv1 - adv2) > 0.18 ? (adv1 > adv2 ? p1.color : p2.color) : PAL.ink;
        spawnMangaSpeedBurst(hitMidX, hitMidY, clamp(severity * 0.85, 0.5, 1.15), domColor);

        if (adv1 - adv2 > 0.22) {
          p1.powerClashes += 1;
          addCallout(`转速压制! -${Math.round(drain2)}`, hitMidX, hitMidY - 30, p1.color, 0.82, 0.98);
        } else if (adv2 - adv1 > 0.22) {
          p2.powerClashes += 1;
          addCallout(`转速压制! -${Math.round(drain1)}`, hitMidX, hitMidY - 30, p2.color, 0.82, 0.98);
        } else if (severity > 0.82) {
          addCallout('正面硬撼!', hitMidX, hitMidY - 30, PAL.ink, 0.78, 0.96);
        }
      }
    }

    function checkSpinFinish() {
      if (state.phase !== 'battle') return;
      const p1Dead = state.p1.rpm <= 0.5;
      const p2Dead = state.p2.rpm <= 0.5;
      if (!p1Dead && !p2Dead) return;

      let victor = state.p1;
      let victim = state.p2;
      if (p1Dead && !p2Dead) {
        victor = state.p2; victim = state.p1;
      } else if (p1Dead && p2Dead) {
        if (state.p2.displayRpm > state.p1.displayRpm) { victor = state.p2; victim = state.p1; }
        victor.rpm = 45;
      }

      victim.rpm = 0;
      playSpinFinishSfx();
      spawnShockRing(victim.x, victim.y, 76, victor.color, 0.36);
      scoreRound(victor, victim, 1, 'spin', 'SPIN FINISH! 持久停转!', '力尽停转! +1分');
    }

    // ---- Visual Trails, Particles & Main Step ----
    function updateVisualTrailsAndParticles(dt) {
      for (const top of [state.p1, state.p2]) {
        top.displayRpm = lerp(top.displayRpm, top.rpm, Math.min(1, 16 * dt));
        top.tapFlash = Math.max(0, top.tapFlash - dt * 4.5);
        top.hitFlash = Math.max(0, top.hitFlash - dt * 4.2);
        top.spinAngle = (top.spinAngle + (top.rpm / MAX_RPM) * 44 * dt) % (Math.PI * 2);

        if (state.phase === 'battle' && top.alive) {
          top.trail.push({ x: top.x, y: top.y, life: 0.24, maxLife: 0.24 });
          if (top.trail.length > 18) top.trail.shift();
          if (top.dashTimer > 0) {
            top.afterimages.push({ x: top.x, y: top.y, life: 0.18, maxLife: 0.18 });
          }
        }
        for (let i = top.trail.length - 1; i >= 0; i--) {
          top.trail[i].life -= dt;
          if (top.trail[i].life <= 0) top.trail.splice(i, 1);
        }
        for (let i = top.afterimages.length - 1; i >= 0; i--) {
          top.afterimages[i].life -= dt;
          if (top.afterimages[i].life <= 0) top.afterimages.splice(i, 1);
        }
      }

      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i];
        sp.lx += sp.vx * dt; sp.ly += sp.vy * dt;
        const d = Math.exp(-3.2 * dt);
        sp.vx *= d; sp.vy *= d; sp.life -= dt;
        if (sp.life <= 0) sparks.splice(i, 1);
      }

      for (let i = speedBursts.length - 1; i >= 0; i--) {
        speedBursts[i].life -= dt;
        if (speedBursts[i].life <= 0) speedBursts.splice(i, 1);
      }

      for (let i = shockRings.length - 1; i >= 0; i--) {
        const sr = shockRings[i];
        sr.life -= dt;
        const p = 1 - Math.max(0, sr.life) / sr.maxLife;
        sr.r = lerp(12, sr.maxR, 1 - (1 - p) * (1 - p));
        if (sr.life <= 0) shockRings.splice(i, 1);
      }

      for (let i = debrisPieces.length - 1; i >= 0; i--) {
        const dp = debrisPieces[i];
        dp.lx += dp.vx * dt; dp.ly += dp.vy * dt;
        const d = Math.exp(-2.1 * dt);
        dp.vx *= d; dp.vy *= d;
        dp.rot += dp.vrot * dt;
        dp.vrot *= Math.exp(-1.5 * dt);
        const r = Math.hypot(dp.lx, dp.ly);
        if (r > R_BOWL - 10 && r < R_BOWL + 18 && !isInsidePocketGap(Math.atan2(dp.ly, dp.lx))) {
          const rx = dp.lx / r; const ry = dp.ly / r;
          dp.lx = rx * (R_BOWL - 10); dp.ly = ry * (R_BOWL - 10);
          const vn = dp.vx * rx + dp.vy * ry;
          if (vn > 0) { dp.vx -= 1.55 * vn * rx; dp.vy -= 1.55 * vn * ry; }
        }
        dp.life -= dt;
        if (dp.life <= 0) debrisPieces.splice(i, 1);
      }

      for (let i = callouts.length - 1; i >= 0; i--) {
        callouts[i].life -= dt;
        callouts[i].ly -= 24 * dt;
        if (callouts[i].life <= 0) callouts.splice(i, 1);
      }
    }

    function update(rawDt) {
      const dt = Math.min(0.05, Math.max(0.001, rawDt));
      state.time += dt;

      if (firstLoadGuideTimer > 0) firstLoadGuideTimer = Math.max(0, firstLoadGuideTimer - dt);
      if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 38);
      if (state.flashAlpha > 0) state.flashAlpha = Math.max(0, state.flashAlpha - dt * 1.9);
      if (state.goBannerTimer > 0) state.goBannerTimer = Math.max(0, state.goBannerTimer - dt);

      if (state.hitStop > 0) {
        state.hitStop = Math.max(0, state.hitStop - dt);
        return;
      }

      if (state.phase === 'launch') {
        state.launchTimer -= dt;
        const stage = Math.ceil(Math.max(0.01, state.launchTimer) / 0.5);
        if (stage < state.lastCountStage && stage >= 1) {
          state.lastCountStage = stage;
          playCountdownTick(stage);
        }
        state.p1.ripPull = lerp(state.p1.ripPull, Math.min(1, state.p1.launchTaps / 12), Math.min(1, 12 * dt));
        state.p2.ripPull = lerp(state.p2.ripPull, Math.min(1, state.p2.launchTaps / 12), Math.min(1, 12 * dt));
        updateVisualTrailsAndParticles(dt);
        if (state.launchTimer <= 0) executeLaunchRelease();
        return;
      }

      if (state.phase === 'battle') {
        state.battleTime += dt;
        if (state.battleTime > 18 && !state.overheatNotified) {
          state.overheatNotified = true;
          addCallout('白热化! 摩擦升温!', 0, -R_BOWL * 0.55, PAL.brass, 1.1, 1.05);
        }
        updateSpinWhineAudio(dt);

        physAccum += dt;
        let substeps = 0;
        while (physAccum >= FIXED_DT && substeps < 8) {
          physAccum -= FIXED_DT;
          substeps += 1;
          if (state.clashCd > 0) state.clashCd = Math.max(0, state.clashCd - FIXED_DT);
          stepSingleTopPhysics(state.p1, FIXED_DT);
          if (state.phase !== 'battle') break;
          stepSingleTopPhysics(state.p2, FIXED_DT);
          if (state.phase !== 'battle') break;
          resolveTopCollision();
          if (state.phase !== 'battle') break;
          checkSpinFinish();
          if (state.phase !== 'battle') break;
        }
        updateVisualTrailsAndParticles(dt);
        return;
      }

      if (state.phase === 'roundEnd') {
        stepSingleTopPhysics(state.p1, dt);
        stepSingleTopPhysics(state.p2, dt);
        updateVisualTrailsAndParticles(dt);
        state.roundEndTimer -= dt;
        if (state.roundEndTimer <= 0) {
          const target = getTargetScore();
          if (state.p1.score >= target || state.p2.score >= target) {
            state.phase = 'matchover';
            state.winner = state.p1.score >= state.p2.score ? 1 : 2;
            ctx.reportState('won');
            ctx.audio.sfx('win', 'default');
          } else {
            startNextRound();
          }
        }
        return;
      }

      if (state.phase === 'matchover') {
        updateVisualTrailsAndParticles(dt);
      }
    }

    // =========================================================================
    // PROCEDURAL SHOWA TIN-TOY & MANGA RENDERING
    // =========================================================================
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

    function fillStrokeBox(x, y, w, h, r, fill, stroke, lw = 1.5) {
      drawRoundRect(x, y, w, h, r);
      if (fill) { c.fillStyle = fill; c.fill(); }
      if (stroke) { c.lineWidth = lw; c.strokeStyle = stroke; c.stroke(); }
    }

    function drawCircle(x, y, r, fill, stroke, lw = 1.5) {
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      if (fill) { c.fillStyle = fill; c.fill(); }
      if (stroke) { c.lineWidth = lw; c.strokeStyle = stroke; c.stroke(); }
    }

    function drawShowaTabletopBackground() {
      const bgGrad = c.createLinearGradient(0, 0, 0, H);
      bgGrad.addColorStop(0, '#f5f5f8');
      bgGrad.addColorStop(0.5, PAL.bgTin);
      bgGrad.addColorStop(1, '#e3e5ed');
      c.fillStyle = bgGrad;
      c.fillRect(0, 0, W, H);

      c.save();
      c.strokeStyle = PAL.bgGrid;
      c.lineWidth = 1;
      const step = 36;
      c.beginPath();
      for (let x = (W * 0.5) % step; x < W; x += step) { c.moveTo(x, 0); c.lineTo(x, H); }
      for (let y = (H * 0.5) % step; y < H; y += step) { c.moveTo(0, y); c.lineTo(W, y); }
      c.stroke();

      // Registration brackets (top-right x > W-190, y < 56 kept strictly empty!)
      c.strokeStyle = 'rgba(30, 36, 48, 0.14)';
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(14, 42); c.lineTo(14, 14); c.lineTo(46, 14);
      c.moveTo(14, H - 66); c.lineTo(14, H - 40); c.lineTo(46, H - 40);
      c.moveTo(W - 46, H - 40); c.lineTo(W - 14, H - 40); c.lineTo(W - 14, H - 66);
      c.stroke();

      c.fillStyle = 'rgba(21, 25, 34, 0.42)';
      c.font = '800 11px "PingFang SC", "Hiragino Sans", system-ui, sans-serif';
      c.textAlign = 'left';
      c.textBaseline = 'top';
      c.fillText('超合金独楽 · 昭和五十二年型', 22, 18);
      c.fillStyle = 'rgba(21, 25, 34, 0.28)';
      c.font = '700 9.5px monospace';
      c.fillText('METAL SPIN STADIUM DX-88', 22, 33);
      c.restore();
    }

    function drawMachinedBowlStadium() {
      const cx = layout.cx;
      const cy = layout.cy;
      const s = layout.scale;
      const rBowlPx = R_BOWL * s;
      const rOuterBezel = (R_BOWL + 26) * s;

      c.save();
      // Drop shadow on tin mat
      c.save();
      c.shadowColor = 'rgba(15, 23, 42, 0.24)';
      c.shadowBlur = 26 * s;
      c.shadowOffsetY = 10 * s;
      drawCircle(cx, cy, rOuterBezel, PAL.tinDark, null);
      c.restore();

      // Recessed catch-trough base visible at top & bottom open pockets
      drawCircle(cx, cy, rOuterBezel + 4 * s, PAL.pocketBg, '#11151d', 3 * s);

      for (const pAng of POCKET_ANGLES) {
        c.save();
        c.beginPath();
        c.moveTo(cx, cy);
        c.arc(cx, cy, rOuterBezel + 4 * s, pAng - POCKET_HALF_ANG - 0.04, pAng + POCKET_HALF_ANG + 0.04);
        c.closePath();
        c.clip();
        c.fillStyle = '#202532';
        c.fillRect(cx - rOuterBezel, cy - rOuterBezel, rOuterBezel * 2, rOuterBezel * 2);
        c.strokeStyle = 'rgba(220, 38, 38, 0.48)';
        c.lineWidth = 5 * s;
        for (let k = -8; k <= 8; k++) {
          const ox = cx + k * 14 * s;
          const oy = cy + Math.sin(pAng) * (rBowlPx - 6 * s);
          c.beginPath();
          c.moveTo(ox - 12 * s, oy - 18 * s);
          c.lineTo(ox + 12 * s, oy + 18 * s);
          c.stroke();
        }
        c.restore();
      }

      // Brushed Aluminum Concave Dish
      const dishGrad = c.createRadialGradient(
        cx - rBowlPx * 0.22, cy - rBowlPx * 0.24, rBowlPx * 0.04,
        cx, cy, rBowlPx * 1.03
      );
      dishGrad.addColorStop(0, '#ffffff');
      dishGrad.addColorStop(0.32, '#f2f4f8');
      dishGrad.addColorStop(0.66, '#dadfeb');
      dishGrad.addColorStop(0.86, '#bcc4d4');
      dishGrad.addColorStop(1, '#939db2');
      drawCircle(cx, cy, rBowlPx, dishGrad, null);

      // Anisotropic spun-metal sheen cones
      c.save();
      c.beginPath();
      c.arc(cx, cy, rBowlPx - 1, 0, Math.PI * 2);
      c.clip();
      for (const a of [-0.72, Math.PI - 0.72]) {
        c.beginPath();
        c.moveTo(cx, cy);
        c.arc(cx, cy, rBowlPx, a - 0.26, a + 0.26);
        c.closePath();
        c.fillStyle = 'rgba(255, 255, 255, 0.26)';
        c.fill();
      }
      for (const a of [0.85, Math.PI + 0.85]) {
        c.beginPath();
        c.moveTo(cx, cy);
        c.arc(cx, cy, rBowlPx, a - 0.24, a + 0.24);
        c.closePath();
        c.fillStyle = 'rgba(71, 85, 105, 0.08)';
        c.fill();
      }
      c.restore();

      // Concentric lathe-machined rings & Tornado Ridge
      for (let r = 28; r < R_BOWL; r += 22) {
        drawCircle(cx, cy, r * s, null, r % 44 === 6 ? 'rgba(51, 65, 85, 0.14)' : 'rgba(71, 85, 105, 0.075)', 1);
      }

      c.save();
      c.setLineDash([10 * s, 7 * s]);
      drawCircle(cx, cy, R_TORNADO * s, null, 'rgba(37, 99, 235, 0.24)', 1.8 * s);
      c.restore();

      drawCircle(cx, cy, R_PIT * s, null, 'rgba(220, 38, 38, 0.26)', 2 * s);
      drawCircle(cx, cy, 24 * s, null, 'rgba(30, 41, 59, 0.22)', 1.4 * s);

      c.beginPath();
      c.moveTo(cx - R_PIT * 1.3 * s, cy); c.lineTo(cx + R_PIT * 1.3 * s, cy);
      c.moveTo(cx, cy - R_PIT * 1.3 * s); c.lineTo(cx, cy + R_PIT * 1.3 * s);
      c.strokeStyle = 'rgba(30, 41, 59, 0.11)';
      c.lineWidth = 1;
      c.stroke();

      c.fillStyle = 'rgba(30, 41, 59, 0.19)';
      c.font = `900 ${Math.max(9, Math.round(11 * s))}px "PingFang SC", system-ui, sans-serif`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('決戦擂台', cx, cy - 36 * s);

      // Open Ring-Out Pocket Cutouts & Labels (12 o'clock & 6 o'clock)
      for (const pAng of POCKET_ANGLES) {
        c.beginPath();
        c.arc(cx, cy, rBowlPx + 3 * s, pAng - POCKET_HALF_ANG, pAng + POCKET_HALF_ANG);
        c.arc(cx, cy, (R_BOWL - 12) * s, pAng + POCKET_HALF_ANG, pAng - POCKET_HALF_ANG, true);
        c.closePath();
        c.fillStyle = '#252b39';
        c.fill();

        const labelR = (R_BOWL + 13) * s;
        c.fillStyle = '#fca5a5';
        c.font = `900 ${Math.max(9, Math.round(10.5 * s))}px "PingFang SC", system-ui, sans-serif`;
        c.fillText('▼ 击飞缺口 +2 ▼', cx + Math.cos(pAng) * labelR, cy + Math.sin(pAng) * labelR);
      }

      // Solid Left & Right Machined Steel Rim Walls with Rivets
      const wallSegments = [
        [-Math.PI / 2 + POCKET_HALF_ANG, Math.PI / 2 - POCKET_HALF_ANG],
        [Math.PI / 2 + POCKET_HALF_ANG, (Math.PI * 3) / 2 - POCKET_HALF_ANG],
      ];
      const wallGrad = c.createLinearGradient(cx - rOuterBezel, cy - rOuterBezel, cx + rOuterBezel, cy + rOuterBezel);
      wallGrad.addColorStop(0, '#64748b');
      wallGrad.addColorStop(0.45, '#f1f5f9');
      wallGrad.addColorStop(0.75, '#475569');
      wallGrad.addColorStop(1, '#334155');

      for (const [aStart, aEnd] of wallSegments) {
        c.beginPath();
        c.arc(cx, cy, rOuterBezel, aStart, aEnd);
        c.arc(cx, cy, rBowlPx - 1 * s, aEnd, aStart, true);
        c.closePath();
        c.fillStyle = wallGrad;
        c.fill();
        c.lineWidth = 2 * s;
        c.strokeStyle = PAL.tinDark;
        c.stroke();

        c.beginPath();
        c.arc(cx, cy, rBowlPx, aStart, aEnd);
        c.strokeStyle = '#f8fafc';
        c.lineWidth = 2.4 * s;
        c.stroke();

        for (let i = 1; i < 7; i++) {
          const ba = lerp(aStart, aEnd, i / 7);
          const br = (R_BOWL + 13) * s;
          drawCircle(cx + Math.cos(ba) * br, cy + Math.sin(ba) * br, 3.3 * s, '#cbd5e1', '#1e293b', 1);
        }
      }

      // Four Brass Corner Pylon Bumpers
      for (const py of PYLONS) {
        const px = sx(py.x);
        const pyS = sy(py.y);
        const pr = PYLON_R * s;
        const pGrad = c.createRadialGradient(px - pr * 0.3, pyS - pr * 0.3, 1, px, pyS, pr);
        pGrad.addColorStop(0, PAL.brassPale);
        pGrad.addColorStop(0.55, PAL.brassLight);
        pGrad.addColorStop(1, '#92400e');
        drawCircle(px, pyS, pr, pGrad, PAL.ink, 2 * s);
        c.beginPath();
        c.moveTo(px - pr * 0.5, pyS - pr * 0.2);
        c.lineTo(px + pr * 0.5, pyS + pr * 0.2);
        c.strokeStyle = '#451a03';
        c.lineWidth = 1.6 * s;
        c.stroke();
      }
      c.restore();
    }

    function drawRipCordLauncher(top, side, tapKeyLabel) {
      if (state.phase !== 'launch') return;
      const s = layout.scale;
      c.save();
      c.translate(sx(top.x), sy(top.y));

      const tilt = getPlayerTiltVector(top.id);
      let aimX = -side * 0.56 + tilt.dx * 0.34;
      let aimY = 0.83 + tilt.dy * 0.34;
      const aLen = Math.hypot(aimX, aimY) || 1;
      aimX /= aLen; aimY /= aLen;

      // Orbital entry aim vector
      c.save();
      c.strokeStyle = top.color;
      c.globalAlpha = 0.52;
      c.lineWidth = 2.6 * s;
      c.setLineDash([6 * s, 5 * s]);
      c.beginPath();
      c.moveTo(aimX * 28 * s, aimY * 28 * s);
      c.lineTo(aimX * 82 * s, aimY * 82 * s);
      c.stroke();
      c.setLineDash([]);
      const tipX = aimX * 86 * s;
      const tipY = aimY * 86 * s;
      const ang = Math.atan2(aimY, aimX);
      c.beginPath();
      c.moveTo(tipX, tipY);
      c.lineTo(tipX - Math.cos(ang - 0.45) * 11 * s, tipY - Math.sin(ang - 0.45) * 11 * s);
      c.lineTo(tipX - Math.cos(ang + 0.45) * 11 * s, tipY - Math.sin(ang + 0.45) * 11 * s);
      c.closePath();
      c.fillStyle = top.color;
      c.fill();
      c.restore();

      // Animated Toothed Rip-Cord pulling outward with each tap
      const pullDist = (14 + top.ripPull * 58) * s;
      c.strokeStyle = top.color;
      c.lineWidth = 4.2 * s;
      c.beginPath();
      c.moveTo(0, -14 * s);
      c.lineTo(side * pullDist, -14 * s);
      c.stroke();

      c.fillStyle = top.darkColor;
      for (let i = 0; i < 7; i++) {
        const tx = side * (6 * s + (i / 7) * pullDist * 0.85);
        c.fillRect(tx - 1.5 * s, -19 * s, 3 * s, 4 * s);
      }
      drawCircle(side * (pullDist + 9 * s), -14 * s, 8 * s, null, top.tapFlash > 0.1 ? PAL.brassLight : top.color, 3 * s);

      // Pulsing tap prompt pill
      const pulse = 1 + Math.sin(state.time * 18) * 0.06 + top.tapFlash * 0.12;
      c.translate(0, -48 * s);
      c.scale(pulse, pulse);
      const pw = 114 * s;
      const ph = 25 * s;
      fillStrokeBox(-pw * 0.5, -ph * 0.5, pw, ph, 6 * s, top.color, PAL.white, 1.6);
      c.fillStyle = PAL.white;
      c.font = `900 ${Math.max(10, Math.round(11.5 * s))}px "PingFang SC", system-ui, sans-serif`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(top.rpm >= MAX_RPM ? '⚡ 满弦 MAX!' : `连按 [${tapKeyLabel}] 拉绳!`, 0, 0.5);
      c.restore();
    }

    function drawTopTrails(top) {
      const s = layout.scale;
      if (top.trail.length > 2) {
        c.save();
        c.lineCap = 'round';
        for (let i = 1; i < top.trail.length; i++) {
          const p0 = top.trail[i - 1];
          const p1 = top.trail[i];
          c.beginPath();
          c.moveTo(sx(p0.x), sy(p0.y));
          c.lineTo(sx(p1.x), sy(p1.y));
          c.strokeStyle = top.dashTimer > 0 ? top.lightColor : top.color;
          c.globalAlpha = clamp(p1.life / p1.maxLife, 0, 1) * 0.36;
          c.lineWidth = (6 + (i / top.trail.length) * 14) * s;
          c.stroke();
        }
        c.restore();
      }
      for (const ai of top.afterimages) {
        c.save();
        c.globalAlpha = clamp(ai.life / ai.maxLife, 0, 1) * 0.42;
        drawCircle(sx(ai.x), sy(ai.y), R_TOP * s * 0.94, top.lightColor, PAL.white, 2 * s);
        c.restore();
      }
    }

    function drawSpinningTop(top) {
      if (!top.alive && top.outMode === 'burst') return;
      const s = layout.scale;
      const rPx = R_TOP * s;
      const spinRatio = clamp(top.rpm / MAX_RPM, 0, 1);
      const wobX = Math.cos(top.wobblePhase * 2.2) * top.wobbleAmt * 4.2 * s;
      const wobY = Math.sin(top.wobblePhase * 2.2) * top.wobbleAmt * 4.2 * s;
      const leanX = top.tiltX * 3.4 * s + wobX;
      const leanY = top.tiltY * 3.4 * s + wobY;
      const kPre = top.id === 1 ? 'p1' : 'p2';
      const visX = ctx.smoothNet ? ctx.smoothNet(kPre + 'x', top.x, 6.8, 220) : top.x;
      const visY = ctx.smoothNet ? ctx.smoothNet(kPre + 'y', top.y, 6.8, 220) : top.y;

      c.save();
      c.translate(sx(visX), sy(visY));

      if (!top.alive && top.outMode === 'spin') {
        c.rotate(0.35);
        c.scale(1.04, 0.82);
      }

      // Burst danger (<15%) or Wobble (<34%) ring around top
      if (top.alive && state.phase === 'battle') {
        if (spinRatio < BURST_THRESHOLD) {
          const pulse = 0.55 + 0.45 * Math.sin(state.time * 22);
          c.save();
          c.setLineDash([7 * s, 5 * s]);
          drawCircle(0, 0, rPx + (6 + pulse * 4) * s, null, `rgba(220, 38, 38, ${0.55 + pulse * 0.4})`, 2.6 * s);
          c.restore();
        } else if (top.wobbleAmt > 0.12) {
          c.save();
          c.setLineDash([5 * s, 6 * s]);
          drawCircle(0, 0, rPx + 4.5 * s, null, `rgba(217, 119, 6, ${0.35 + top.wobbleAmt * 0.45})`, 1.8 * s);
          c.restore();
        }
      }

      drawCircle(3 * s - leanX * 0.4, 5 * s - leanY * 0.4, rPx * 0.98, 'rgba(15, 23, 42, 0.24)', null);
      c.translate(leanX * 0.45, leanY * 0.45);

      // Rotating 6-Ridge Serrated Showa Metal Attack Ring
      c.save();
      c.rotate(top.spinAngle);
      const teeth = 6;
      c.beginPath();
      for (let i = 0; i < teeth; i++) {
        const a0 = (i / teeth) * Math.PI * 2;
        const aPeak = a0 + (0.34 / teeth) * Math.PI * 2;
        const aNotch = a0 + (0.52 / teeth) * Math.PI * 2;
        const aEnd = ((i + 1) / teeth) * Math.PI * 2;
        if (i === 0) c.moveTo(Math.cos(a0) * rPx * 0.87, Math.sin(a0) * rPx * 0.87);
        c.lineTo(Math.cos(aPeak) * rPx * 1.04, Math.sin(aPeak) * rPx * 1.04);
        c.lineTo(Math.cos(aNotch) * rPx * 0.83, Math.sin(aNotch) * rPx * 0.83);
        c.lineTo(Math.cos(aEnd) * rPx * 0.87, Math.sin(aEnd) * rPx * 0.87);
      }
      c.closePath();
      c.fillStyle = top.hitFlash > 0.25 ? PAL.white : '#cbd5e1';
      c.fill();
      c.lineWidth = 2 * s;
      c.strokeStyle = PAL.ink;
      c.stroke();

      for (let i = 0; i < teeth; i++) {
        const ra = (i / teeth) * Math.PI * 2 + 0.2;
        c.beginPath();
        c.moveTo(Math.cos(ra) * rPx * 0.48, Math.sin(ra) * rPx * 0.48);
        c.lineTo(Math.cos(ra) * rPx * 0.86, Math.sin(ra) * rPx * 0.86);
        c.strokeStyle = i % 2 === 0 ? top.color : '#475569';
        c.lineWidth = 2.2 * s;
        c.stroke();
      }
      c.restore();

      // High-RPM motion-blur sheen streaks
      if (spinRatio > 0.25) {
        c.save();
        c.globalAlpha = clamp((spinRatio - 0.25) * 0.85, 0, 0.68);
        c.lineWidth = 2.4 * s;
        c.strokeStyle = PAL.white;
        c.beginPath(); c.arc(0, 0, rPx * 0.93, state.time * 16, state.time * 16 + 1.35); c.stroke();
        c.strokeStyle = top.lightColor;
        c.beginPath(); c.arc(0, 0, rPx * 0.78, -state.time * 13, -state.time * 13 + 1.25); c.stroke();
        c.restore();
      }

      // Chrome Intermediate Weight Disc
      const weightR = rPx * 0.74;
      const metalGrad = c.createLinearGradient(-weightR, -weightR, weightR, weightR);
      metalGrad.addColorStop(0, '#ffffff');
      metalGrad.addColorStop(0.45, '#cbd5e1');
      metalGrad.addColorStop(0.75, '#64748b');
      metalGrad.addColorStop(1, '#e2e8f0');
      drawCircle(0, 0, weightR, metalGrad, PAL.ink, 1.6 * s);

      // Enamel Painted Showa Core Medallion
      const coreR = rPx * 0.54;
      const coreGrad = c.createRadialGradient(-coreR * 0.3, -coreR * 0.3, 1, 0, 0, coreR);
      coreGrad.addColorStop(0, top.hitFlash > 0.2 ? PAL.white : top.lightColor);
      coreGrad.addColorStop(0.55, top.color);
      coreGrad.addColorStop(1, top.darkColor);
      drawCircle(0, 0, coreR, coreGrad, PAL.brassLight, 1.8 * s);

      c.save();
      c.rotate(-top.spinAngle * 0.6);
      c.strokeStyle = 'rgba(255, 255, 255, 0.42)';
      c.lineWidth = 1.6 * s;
      for (let k = 0; k < 3; k++) {
        const ka = (k / 3) * Math.PI * 2;
        c.beginPath(); c.arc(0, 0, coreR * 0.74, ka, ka + 0.85); c.stroke();
      }
      c.restore();

      c.fillStyle = PAL.white;
      c.font = `900 ${Math.max(9, Math.round(10.5 * s))}px "Arial Black", "PingFang SC", sans-serif`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(`P${top.id}`, 0, 0.5 * s);
      c.restore();
    }

    function drawBurstDebris() {
      const s = layout.scale;
      for (const dp of debrisPieces) {
        c.save();
        c.globalAlpha = clamp(dp.life / 0.5, 0, 1);
        c.translate(sx(dp.lx), sy(dp.ly));
        c.rotate(dp.rot);
        if (dp.kind === 'ringHalfA' || dp.kind === 'ringHalfB') {
          c.beginPath(); c.arc(0, 0, 19 * s, 0, Math.PI);
          c.lineWidth = 6 * s; c.strokeStyle = '#cbd5e1'; c.stroke();
          c.lineWidth = 1.6 * s; c.strokeStyle = PAL.ink; c.stroke();
        } else if (dp.kind === 'weightDisc') {
          c.beginPath(); c.arc(0, 0, 13 * s, 0, Math.PI * 1.45);
          c.lineWidth = 5 * s; c.strokeStyle = '#94a3b8'; c.stroke();
        } else if (dp.kind === 'coreCap') {
          drawCircle(0, 0, 11 * s, dp.color, PAL.brassLight, 1.8 * s);
        } else {
          fillStrokeBox(-6 * s, -4 * s, 12 * s, 8 * s, 2 * s, PAL.brassLight, PAL.ink, 1.4 * s);
        }
        c.restore();
      }
    }

    function drawArenaEffects() {
      const s = layout.scale;
      for (const sr of shockRings) {
        const a = clamp(sr.life / sr.maxLife, 0, 1);
        c.save();
        c.globalAlpha = a * 0.75;
        drawCircle(sx(sr.lx), sy(sr.ly), sr.r * s, null, sr.color, (1.5 + a * 3.5) * s);
        c.restore();
      }

      // Showa Manga Radial Speed-Line Bursts
      for (const mb of speedBursts) {
        const prog = 1 - clamp(mb.life / mb.maxLife, 0, 1);
        const alpha = clamp(mb.life / mb.maxLife, 0, 1);
        c.save();
        c.translate(sx(mb.lx), sy(mb.ly));
        c.globalAlpha = alpha * 0.88;
        c.fillStyle = mb.color;
        for (const ln of mb.lines) {
          const r0 = (ln.innerR + prog * 24) * s;
          const r1 = (ln.outerR + prog * 36) * s;
          const halfW = (ln.thick * (1 - prog * 0.45) * s) / Math.max(12, r1);
          c.beginPath();
          c.moveTo(Math.cos(ln.ang) * r0, Math.sin(ln.ang) * r0);
          c.lineTo(Math.cos(ln.ang - halfW) * r1, Math.sin(ln.ang - halfW) * r1);
          c.lineTo(Math.cos(ln.ang + halfW) * r1, Math.sin(ln.ang + halfW) * r1);
          c.closePath();
          c.fill();
        }
        c.restore();
      }

      for (const sp of sparks) {
        const a = clamp(sp.life / sp.maxLife, 0, 1);
        const vAng = Math.atan2(sp.vy, sp.vx);
        const px = sx(sp.lx);
        const py = sy(sp.ly);
        const len = sp.len * s * (0.5 + a * 0.7);
        c.save();
        c.globalAlpha = a;
        c.strokeStyle = sp.color;
        c.lineWidth = sp.width * s;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(px, py);
        c.lineTo(px - Math.cos(vAng) * len, py - Math.sin(vAng) * len);
        c.stroke();
        c.restore();
      }

      for (const co of callouts) {
        const a = clamp(co.life / Math.min(0.28, co.maxLife), 0, 1);
        const pop = co.life > co.maxLife - 0.12 ? lerp(1.32, 1.0, (co.maxLife - co.life) / 0.12) : 1.0;
        c.save();
        c.globalAlpha = a;
        c.translate(sx(co.lx), sy(co.ly));
        c.scale(pop * co.scale, pop * co.scale);
        c.font = `900 ${Math.max(14, Math.round(18 * s))}px "PingFang SC", "Hiragino Sans", system-ui, sans-serif`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.lineJoin = 'round';
        c.lineWidth = 4.5;
        c.strokeStyle = PAL.white;
        c.strokeText(co.text, 0, 0);
        c.fillStyle = co.color;
        c.fillText(co.text, 0, 0);
        c.restore();
      }
    }

    // ---- Showa Analog Tachometer RPM Dials ----
    function drawAnalogRpmGauge(top, cx, cy, r, dashKeyLabel) {
      const ratio = clamp(top.displayRpm / MAX_RPM, 0, 1);
      const isBurstZone = top.alive && ratio < BURST_THRESHOLD && state.phase === 'battle';
      const isWobbleZone = top.alive && ratio < WOBBLE_THRESHOLD && state.phase === 'battle';

      c.save();
      c.translate(cx, cy);

      c.fillStyle = top.color;
      c.font = `900 ${layout.compact ? 13 : 15}px "PingFang SC", system-ui, sans-serif`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(top.name, 0, -r - (layout.portrait ? 16 : 26));

      c.save();
      c.shadowColor = 'rgba(15, 23, 42, 0.18)';
      c.shadowBlur = 12;
      c.shadowOffsetY = 4;
      const bezelGrad = c.createLinearGradient(-r, -r, r, r);
      bezelGrad.addColorStop(0, '#f8fafc');
      bezelGrad.addColorStop(0.5, '#64748b');
      bezelGrad.addColorStop(1, '#1e293b');
      drawCircle(0, 0, r + 6, bezelGrad, null);
      c.restore();

      const faceColor = isBurstZone && Math.sin(state.time * 20) > 0 ? '#fff1f2' : PAL.cream;
      drawCircle(0, 0, r, faceColor, PAL.ink, 2);

      const startA = Math.PI * 0.75;
      const sweepA = Math.PI * 1.5;

      c.lineWidth = r * 0.15;
      c.lineCap = 'butt';
      c.beginPath(); c.arc(0, 0, r * 0.79, startA, startA + sweepA);
      c.strokeStyle = '#e2e8f0'; c.stroke();

      c.beginPath(); c.arc(0, 0, r * 0.79, startA, startA + sweepA * BURST_THRESHOLD);
      c.strokeStyle = 'rgba(220, 38, 38, 0.34)'; c.stroke();

      if (ratio > 0.004) {
        c.beginPath(); c.arc(0, 0, r * 0.79, startA, startA + sweepA * ratio);
        c.strokeStyle = isBurstZone ? PAL.p2 : top.color; c.stroke();
      }

      for (let i = 0; i <= 16; i++) {
        const t = i / 16;
        const ta = startA + sweepA * t;
        const major = i % 2 === 0;
        const rIn = r * (major ? 0.62 : 0.67);
        const rOut = r * 0.72;
        c.beginPath();
        c.moveTo(Math.cos(ta) * rIn, Math.sin(ta) * rIn);
        c.lineTo(Math.cos(ta) * rOut, Math.sin(ta) * rOut);
        c.strokeStyle = t <= BURST_THRESHOLD ? PAL.p2 : PAL.ink;
        c.lineWidth = major ? 2 : 1;
        c.stroke();

        if (major && r >= 52) {
          c.fillStyle = t <= BURST_THRESHOLD ? PAL.p2 : PAL.inkSoft;
          c.font = `800 ${Math.max(8, Math.round(r * 0.135))}px monospace`;
          c.fillText(String(i / 2), Math.cos(ta) * r * 0.5, Math.sin(ta) * r * 0.5);
        }
      }

      c.fillStyle = PAL.inkSoft;
      c.font = `700 ${Math.max(8, Math.round(r * 0.12))}px monospace`;
      c.fillText('×1000 RPM', 0, -r * 0.22);

      const odoW = r * 1.12;
      const odoH = r * 0.31;
      fillStrokeBox(-odoW * 0.5, r * 0.28, odoW, odoH, 5, PAL.tinDark, null);
      c.fillStyle = isBurstZone ? '#fca5a5' : PAL.white;
      c.font = `900 ${Math.max(11, Math.round(r * 0.2))}px monospace`;
      c.fillText(`${Math.max(0, Math.round(top.displayRpm))}`, 0, r * 0.28 + odoH * 0.54);

      const jitter = ratio > 0.1 ? Math.sin(state.time * 47 + top.id) * 0.014 * (0.4 + top.wobbleAmt * 2.5) : 0;
      c.save();
      c.rotate(startA + sweepA * ratio + jitter);
      c.beginPath();
      c.moveTo(-r * 0.18, -2.5); c.lineTo(r * 0.72, 0); c.lineTo(-r * 0.18, 2.5);
      c.closePath();
      c.fillStyle = top.darkColor;
      c.fill();
      c.restore();

      drawCircle(0, 0, r * 0.095, PAL.brassLight, PAL.ink, 1.5);

      if (!layout.portrait) {
        const pillW = Math.max(112, r * 1.78);
        const pillH = 23;
        const pillY = r + 16;
        const canDash = top.alive && top.dashCd <= 0 && top.rpm > MAX_RPM * DASH_MIN_RATIO;
        fillStrokeBox(-pillW * 0.5, pillY, pillW, pillH, 6, canDash ? top.color : '#cbd5e1', null);
        if (top.dashCd > 0 && top.alive) {
          const readyFrac = 1 - clamp(top.dashCd / DASH_COOLDOWN, 0, 1);
          fillStrokeBox(-pillW * 0.5, pillY, pillW * readyFrac, pillH, 6, top.lightColor, null);
        }
        fillStrokeBox(-pillW * 0.5, pillY, pillW, pillH, 6, null, PAL.ink, 1.3);

        c.fillStyle = canDash ? PAL.white : PAL.ink;
        c.font = '800 11px "PingFang SC", system-ui, sans-serif';
        const dashTxt = !top.alive ? '已退场'
          : top.dashCd > 0 ? `冷却 ${top.dashCd.toFixed(1)}s`
            : top.rpm <= MAX_RPM * DASH_MIN_RATIO ? '转速不足'
              : `[${dashKeyLabel}] 冲击就绪 (-12%)`;
        c.fillText(dashTxt, 0, pillY + pillH * 0.52);

        if (isBurstZone || isWobbleZone) {
          const warnY = pillY + pillH + 7;
          fillStrokeBox(-pillW * 0.5, warnY, pillW, 21, 5, isBurstZone ? PAL.p2 : PAL.brass, null);
          c.fillStyle = PAL.white;
          c.font = '900 11px "PingFang SC", system-ui, sans-serif';
          c.fillText(isBurstZone ? '💥 爆裂危险 (<15%)' : '⚠ 低转失衡晃动', 0, warnY + 11);
        }
      }
      c.restore();
    }

    function drawTopScoreboard() {
      const target = getTargetScore();
      const pillW = Math.min(324, Math.max(236, W - 230));
      const pillH = 42;
      const safeCenterX = Math.min(W * 0.5, W - 196 - pillW * 0.5);
      const bx = Math.max(14, safeCenterX - pillW * 0.5);
      const by = 10;

      c.save();
      fillStrokeBox(bx, by, pillW, pillH, 10, PAL.tinDark, '#64748b', 2);
      fillStrokeBox(bx + 5, by + 5, 76, pillH - 10, 6, PAL.p1, null);
      fillStrokeBox(bx + pillW - 81, by + 5, 76, pillH - 10, 6, PAL.p2, null);

      c.fillStyle = PAL.white;
      c.font = '900 16px "Arial Black", "PingFang SC", sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(`P1  ${state.p1.score}`, bx + 43, by + pillH * 0.5);
      c.fillText(`${state.p2.score}  P2`, bx + pillW - 43, by + pillH * 0.5);

      c.fillStyle = '#e2e8f0';
      c.font = '800 12px "PingFang SC", system-ui, sans-serif';
      c.fillText(`第 ${state.round} 局`, bx + pillW * 0.5, by + 14);
      c.fillStyle = PAL.brassLight;
      c.font = '700 10.5px "PingFang SC", system-ui, sans-serif';
      c.fillText(`先得 ${target} 分胜`, bx + pillW * 0.5, by + 29);
      c.restore();
    }

    function drawPhaseBanners() {
      if (state.phase === 'launch') {
        const stage = Math.ceil(Math.max(0.01, state.launchTimer) / 0.5);
        const subProg = (state.launchTimer % 0.5) / 0.5;
        const scale = 1 + subProg * 0.28;
        c.save();
        c.translate(layout.cx, layout.cy - 10);
        c.scale(scale, scale);
        c.font = '900 58px "Arial Black", "PingFang SC", sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.lineWidth = 8;
        c.lineJoin = 'round';
        c.strokeStyle = PAL.ink;
        c.strokeText(String(stage), 0, 0);
        c.fillStyle = stage === 1 ? PAL.p2Light : PAL.brassLight;
        c.fillText(String(stage), 0, 0);

        c.font = '900 14px "PingFang SC", system-ui, sans-serif';
        c.lineWidth = 4;
        c.strokeStyle = PAL.white;
        c.strokeText('猛按 W / I 拉绳蓄满初始转速!', 0, 42);
        c.fillStyle = PAL.ink;
        c.fillText('猛按 W / I 拉绳蓄满初始转速!', 0, 42);
        c.restore();
      }

      if (state.goBannerTimer > 0) {
        c.save();
        c.globalAlpha = clamp(state.goBannerTimer / 0.35, 0, 1);
        c.translate(layout.cx, layout.cy - R_BOWL * layout.scale * 0.42);
        c.font = 'italic 900 34px "Arial Black", "PingFang SC", sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.lineWidth = 7;
        c.strokeStyle = PAL.ink;
        c.strokeText('GO SHOOT!!', 0, 0);
        c.fillStyle = PAL.brassLight;
        c.fillText('GO SHOOT!!', 0, 0);
        c.restore();
      }

      if (state.phase === 'roundEnd' && !(ctx.isTickUnconfirmed && ctx.isTickUnconfirmed(state.roundEndSimTick || 0, 2))) {
        const winTop = state.roundWinner === 1 ? state.p1 : state.p2;
        const bw = Math.min(430, W - 36);
        const bh = 86;
        const bx = W * 0.5 - bw * 0.5;
        const by = Math.max(62, layout.cy - R_BOWL * layout.scale * 0.55 - bh * 0.5);
        c.save();
        c.shadowColor = 'rgba(15, 23, 42, 0.32)';
        c.shadowBlur = 18;
        fillStrokeBox(bx, by, bw, bh, 12, PAL.tinDark, null);
        c.shadowColor = 'transparent';
        fillStrokeBox(bx, by, bw, bh, 12, null, winTop.lightColor, 3);
        fillStrokeBox(bx + bw - 68, by + 14, 54, 28, 7, state.roundPoints === 2 ? PAL.brass : winTop.color, null);

        c.fillStyle = PAL.white;
        c.font = '900 15px "Arial Black", sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(`+${state.roundPoints}分`, bx + bw - 41, by + 28);

        c.textAlign = 'left';
        c.fillStyle = winTop.lightColor;
        c.font = '900 21px "PingFang SC", system-ui, sans-serif';
        c.fillText(state.bannerTitle, bx + 20, by + 31);
        c.fillStyle = PAL.white;
        c.font = '700 13.5px "PingFang SC", system-ui, sans-serif';
        c.fillText(state.bannerSub, bx + 20, by + 61);
        c.restore();
      }

      // First-load non-blocking "玩法速览" card (~3.5s, any key dismisses early)
      if (firstLoadGuideTimer > 0 && state.phase !== 'matchover') {
        const gw = Math.min(468, W - 28);
        const gh = 114;
        const gx = W * 0.5 - gw * 0.5;
        const gy = H - 44 - gh;

        c.save();
        c.globalAlpha = clamp(firstLoadGuideTimer / 0.35, 0, 1) * 0.94;
        fillStrokeBox(gx, gy, gw, gh, 11, 'rgba(21, 25, 34, 0.88)', PAL.brassLight, 1.8);

        const ix = gx + 36;
        const iy = gy + gh * 0.52;
        drawCircle(ix, iy, 22, null, 'rgba(255,255,255,0.28)', 1.5);
        drawCircle(ix - 8, iy + 3, 8, PAL.p1Light, null);
        drawCircle(ix + 8, iy - 3, 8, PAL.p2Light, null);
        c.fillStyle = PAL.brassLight;
        c.font = '900 11px sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText('⚡', ix, iy);

        const tx = gx + 70;
        c.textAlign = 'left';
        c.fillStyle = PAL.brassLight;
        c.font = '900 12.5px "PingFang SC", system-ui, sans-serif';
        c.fillText('玩法速览 · 转速即血量与攻击力！(任意键立即收起)', tx, gy + 19);
        c.fillStyle = PAL.white;
        c.font = '700 11.5px "PingFang SC", system-ui, sans-serif';
        c.fillText('① 开局猛按 W / I 拉绳蓄满转速；碗壁越陡回旋冲力越猛', tx, gy + 43);
        c.fillText('② 对撞时【转速 × 朝向冲速】更高者损耗更少并震飞对手', tx, gy + 64);
        c.fillText('③ F / O 燃耗12%转速强袭！停转+1分 · 击飞缺口+2分 · 低转(<15%)爆裂+2分', tx, gy + 85);

        c.fillStyle = PAL.brassLight;
        c.fillRect(gx + 10, gy + gh - 5, (gw - 20) * clamp(firstLoadGuideTimer / firstLoadGuideMax, 0, 1), 2.5);
        c.restore();
      }
    }

    function drawPersistentBottomStrip() {
      const sh = 28;
      const syTop = H - sh - 5;
      const sw = Math.min(860, W - 20);
      c.save();
      fillStrokeBox((W - sw) * 0.5, syTop, sw, sh, 7, 'rgba(21, 25, 34, 0.84)', 'rgba(148, 163, 184, 0.35)', 1);
      c.fillStyle = '#f1f5f9';
      c.font = `700 ${W < 880 ? 10.5 : 11.5}px "PingFang SC", system-ui, sans-serif`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      const stripText = W < 680
        ? 'P1: WASD倾斜·F冲击(-12%) ｜ 停转+1 缺口/爆裂+2 ｜ P2: IJKL·O冲击'
        : 'P1(蓝): WASD倾斜推进 · F冲击(耗12%转速)  ｜  停转+1分 · 击飞缺口+2分 · <15%爆裂+2分  ｜  P2(红): IJKL倾斜推进 · O冲击';
      c.fillText(stripText, W * 0.5, syTop + sh * 0.52);
      c.restore();
    }

    function drawMatchOverOverlay() {
      if (state.phase !== 'matchover') return;
      c.save();
      c.fillStyle = 'rgba(15, 23, 42, 0.64)';
      c.fillRect(0, 0, W, H);

      const cw = Math.min(472, W - 32);
      const ch = 356;
      const cx = (W - cw) * 0.5;
      const cy = (H - ch) * 0.5;
      const winTop = state.winner === 1 ? state.p1 : state.p2;

      c.shadowColor = 'rgba(0, 0, 0, 0.42)';
      c.shadowBlur = 30;
      fillStrokeBox(cx, cy, cw, ch, 16, PAL.cream, null);
      c.shadowColor = 'transparent';
      fillStrokeBox(cx, cy, cw, ch, 16, null, winTop.color, 3.5);
      fillStrokeBox(cx + 8, cy + 8, cw - 16, ch - 16, 11, null, PAL.brass, 1.4);

      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = PAL.brass;
      c.font = '900 12px "PingFang SC", system-ui, sans-serif';
      c.fillText('★ 昭和超合金独楽選手権 · 擂台霸主 ★', W * 0.5, cy + 32);

      c.fillStyle = winTop.color;
      c.font = '900 25px "PingFang SC", system-ui, sans-serif';
      c.fillText(`${winTop.name} 夺冠!`, W * 0.5, cy + 66);

      c.fillStyle = PAL.ink;
      c.font = '900 36px "Arial Black", sans-serif';
      c.fillText(`${state.p1.score}  :  ${state.p2.score}`, W * 0.5, cy + 110);

      const stX = cx + 22;
      const stY = cy + 138;
      const stW = cw - 44;
      fillStrokeBox(stX, stY, stW, 136, 10, '#eff1f6', '#cbd5e1', 1);

      const rows = [
        ['最高发射转速', `${state.p1.maxLaunchRpm} RPM`, `${state.p2.maxLaunchRpm} RPM`],
        ['击飞出场 (+2分)', `${state.p1.ringOuts} 次`, `${state.p2.ringOuts} 次`],
        ['爆裂击碎 (+2分)', `${state.p1.bursts} 次`, `${state.p2.bursts} 次`],
        ['持久停转 (+1分)', `${state.p1.spinWins} 次`, `${state.p2.spinWins} 次`],
        ['转速压制重击', `${state.p1.powerClashes} 次`, `${state.p2.powerClashes} 次`],
      ];

      c.font = '800 12px "PingFang SC", system-ui, sans-serif';
      for (let i = 0; i < rows.length; i++) {
        const ry = stY + 19 + i * 24;
        if (i > 0) {
          c.beginPath();
          c.moveTo(stX + 12, ry - 12);
          c.lineTo(stX + stW - 12, ry - 12);
          c.strokeStyle = 'rgba(148, 163, 184, 0.25)';
          c.stroke();
        }
        c.textAlign = 'left'; c.fillStyle = PAL.p1; c.fillText(rows[i][1], stX + 16, ry);
        c.textAlign = 'center'; c.fillStyle = PAL.inkSoft; c.fillText(rows[i][0], W * 0.5, ry);
        c.textAlign = 'right'; c.fillStyle = PAL.p2; c.fillText(rows[i][2], stX + stW - 16, ry);
      }

      const bw = 228;
      const bh = 46;
      const bx = W * 0.5 - bw * 0.5;
      const by = cy + ch - 64;
      rematchRect = { x: bx, y: by, w: bw, h: bh };
      fillStrokeBox(bx, by, bw, bh, 10, winTop.color, PAL.brassLight, 2);

      c.textAlign = 'center';
      c.fillStyle = PAL.white;
      c.font = '900 15.5px "PingFang SC", system-ui, sans-serif';
      c.fillText('再来一局 (空格 / 回车)', W * 0.5, by + bh * 0.52);
      c.restore();
    }

    function render() {
      if (ctx.isHeadlessFastForward?.()) return;
      c.save();
      if (state.shake > 0.2) {
        c.translate(Math.sin(state.time * 97) * 0.5 * state.shake, Math.cos(state.time * 131) * 0.5 * state.shake);
      }

      drawShowaTabletopBackground();
      drawMachinedBowlStadium();
      drawTopTrails(state.p1);
      drawTopTrails(state.p2);
      drawBurstDebris();
      drawSpinningTop(state.p1);
      drawSpinningTop(state.p2);
      drawRipCordLauncher(state.p1, -1, 'W');
      drawRipCordLauncher(state.p2, 1, 'I');
      drawArenaEffects();

      if (state.flashAlpha > 0.01) {
        c.save();
        c.globalAlpha = state.flashAlpha;
        c.fillStyle = state.flashColor;
        c.fillRect(0, 0, W, H);
        c.restore();
      }

      drawAnalogRpmGauge(state.p1, layout.p1DialX, layout.p1DialY, layout.dialR, 'F');
      drawAnalogRpmGauge(state.p2, layout.p2DialX, layout.p2DialY, layout.dialR, 'O');
      drawTopScoreboard();
      drawPhaseBanners();
      drawPersistentBottomStrip();
      drawMatchOverOverlay();
      c.restore();
    }

    // ---- Input Handling (Strict 5 keys per player + Space/Enter rematch) ----
    const PREVENT_CODES = new Set(['Space', 'Enter', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

    ctx.onKey((e) => {
      if (PREVENT_CODES.has(e.code)) e.preventDefault();
      heldKeys.add(e.code);
      if (e.repeat) return;

      if (firstLoadGuideTimer > 0.25) firstLoadGuideTimer = 0.25;

      if (state.phase === 'matchover') {
        if (e.code === 'Space' || e.code === 'Enter') resetMatch();
        return;
      }
      if (state.phase === 'launch') {
        if (e.code === 'KeyW' || e.code === 'KeyF') handleLaunchTap(state.p1);
        else if (e.code === 'ArrowUp' || e.code === 'Enter') handleLaunchTap(state.p2);
        return;
      }
      if (state.phase === 'battle') {
        if (e.code === 'KeyF') triggerStrikeDash(state.p1, state.p2);
        else if (e.code === 'Enter') triggerStrikeDash(state.p2, state.p1);
      }
    }, 'keydown');

    ctx.onKey((e) => {
      heldKeys.delete(e.code);
    }, 'keyup');

    const onPointerDown = (e) => {
      if (firstLoadGuideTimer > 0.25) firstLoadGuideTimer = 0.25;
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
      computeLayout();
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
