// p084 - 对战弹珠台 (Versus Pinball)
// Visual Style: 70年代喷绘镀铬弹珠机 (霓虹与幻彩 / 1970s Airbrushed Chrome Pinball Backglass)
// Palette: ['#1a0b2e', '#ff3cac', '#ffd23f']

export default {
  id: 'p084',
  mount(container, ctx) {
    const { clamp, lerp, createHiDPICanvas, createSeededRng } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;
    let dpr = view.dpr || 1;

    const PAL = {
      voidBg: '#0b0416',
      deepPurple: '#1a0b2e',
      midPurple: '#2b124c',
      nebulaViolet: '#4c1d95',
      pink: '#ff3cac',
      pinkBright: '#ff7ee2',
      pinkDeep: '#9d174d',
      gold: '#ffd23f',
      goldBright: '#fff099',
      goldDeep: '#b45309',
      chromeLight: '#f8fafc',
      chromeMid: '#cbd5e1',
      chromeDark: '#475569',
      chromeShadow: '#1e293b',
      tiltRed: '#ff2e4c',
      cream: '#fef3c7',
      white: '#ffffff',
    };

    const FONT = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, sans-serif';
    const DISPLAY_FONT = '"Trebuchet MS", "Arial Black", "PingFang SC", sans-serif';
    const MONO_FONT = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace';

    const DEFAULT_TARGET = 7;
    function getTargetScore() {
      const cfg = ctx.getCustomScoreConfig?.();
      return cfg && cfg.targetScore > 0 ? cfg.targetScore : DEFAULT_TARGET;
    }

    // ---- Logical Pinball Cabinet Coordinates (centered at 0,0) ----
    const CAB_HALF_W = 286;
    const CAB_HALF_H = 438;
    const CAB_W = CAB_HALF_W * 2;
    const CAB_H = CAB_HALF_H * 2;
    const FOOTER_H = 26;

    const BALL_R = 11;
    const MIN_BALL_SPEED = 295;
    const CRUISE_SPEED = 365;
    const MAX_BALL_SPEED = 1150;
    const FIXED_DT = 1 / 60;
    const SUBSTEPS = 8;

    const NUDGE_COOLDOWN = 2.0;
    const NUDGE_WINDOW = 6.0;
    const TILT_DURATION = 2.0;

    // Layout projection state
    const layout = {
      cx: 0,
      cy: 0,
      scale: 1,
      sideSpace: 0,
    };

    // Offscreen pre-rendered 1970s airbrushed playfield + room backdrop
    let bgCanvas = null;
    let bgDirty = true;

    const heldKeys = new Set();
    let particles = [];
    let shockRings = [];
    let callouts = [];
    let rematchRect = { x: 0, y: 0, w: 0, h: 0 };
    let howToCard = { timer: 3.6, alpha: 1, dismissed: false, shownOnce: false };

    // Static & gated wall geometry in logical table coords
    const baseWalls = [];
    const p1ChuteWalls = [];
    const p2ChuteWalls = [];
    const slingshots = [];

    function makeSeg(x1, y1, x2, y2, inwardSign = 1, kind = 'rail', e = 0.78, meta = null) {
      const dx = x2 - x1;
      const dy = y2 - y1;
      const len = Math.hypot(dx, dy) || 1;
      // Left-hand normal (-dy, dx) scaled by inwardSign
      const nx = (-dy / len) * inwardSign;
      const ny = (dx / len) * inwardSign;
      return { x1, y1, x2, y2, nx, ny, len, kind, e, meta };
    }

    function buildTableGeometry() {
      baseWalls.length = 0;
      p1ChuteWalls.length = 0;
      p2ChuteWalls.length = 0;
      slingshots.length = 0;

      // In Canvas coords (+x right, +y down), (-dy, dx) for clockwise main-playfield traversal points INWARD (+1)
      // Right side main playfield boundary (top -> bottom, clockwise)
      baseWalls.push(makeSeg(104, -328, 142, -282, 1, 'inlane', 0.72));
      const sP2R = makeSeg(142, -282, 174.6, -241.9, 1, 'sling', 0.94, { owner: 2, side: 1, flash: 0, cd: 0, flex: 0 });
      slingshots.push(sP2R);
      baseWalls.push(sP2R);
      // Note: (174.6, -241.9) -> (220, -185) is P1's one-way plunger gate
      baseWalls.push(makeSeg(220, -185, 210, 0, 1, 'rail', 0.82));
      baseWalls.push(makeSeg(210, 0, 220, 185, 1, 'rail', 0.82));
      baseWalls.push(makeSeg(220, 185, 174.6, 241.9, 1, 'inlane', 0.74));
      const sP1R = makeSeg(174.6, 241.9, 142, 282, 1, 'sling', 0.94, { owner: 1, side: 1, flash: 0, cd: 0, flex: 0 });
      slingshots.push(sP1R);
      baseWalls.push(sP1R);
      baseWalls.push(makeSeg(142, 282, 104, 328, 1, 'inlane', 0.72));

      // Left side main playfield boundary (bottom -> top, clockwise, exact 180° symmetry)
      baseWalls.push(makeSeg(-104, 328, -142, 282, 1, 'inlane', 0.72));
      const sP1L = makeSeg(-142, 282, -174.6, 241.9, 1, 'sling', 0.94, { owner: 1, side: -1, flash: 0, cd: 0, flex: 0 });
      slingshots.push(sP1L);
      baseWalls.push(sP1L);
      // Note: (-174.6, +241.9) -> (-220, +185) is P2's one-way plunger gate
      baseWalls.push(makeSeg(-220, 185, -210, 0, 1, 'rail', 0.82));
      baseWalls.push(makeSeg(-210, 0, -220, -185, 1, 'rail', 0.82));
      baseWalls.push(makeSeg(-220, -185, -174.6, -241.9, 1, 'inlane', 0.74));
      const sP2L = makeSeg(-174.6, -241.9, -142, -282, 1, 'sling', 0.94, { owner: 2, side: -1, flash: 0, cd: 0, flex: 0 });
      slingshots.push(sP2L);
      baseWalls.push(sP2L);
      baseWalls.push(makeSeg(-142, -282, -104, -328, 1, 'inlane', 0.72));

      // Drain apron guide walls behind flipper pivots (normals pointing inward toward x = 0)
      baseWalls.push(makeSeg(-104, 328, -74, 422, -1, 'apron', 0.55));
      baseWalls.push(makeSeg(104, 328, 74, 422, 1, 'apron', 0.55));
      baseWalls.push(makeSeg(-104, -328, -74, -422, 1, 'apron', 0.55));
      baseWalls.push(makeSeg(104, -328, 74, -422, -1, 'apron', 0.55));

      // P1 Right Plunger Chute: x in [220, 264], top-right arch center (192, -172), R = 72, 0 -> -104 deg
      p1ChuteWalls.push(makeSeg(220, 354, 220, -185, 1, 'chute', 0.72));  // inner wall (normal +x into chute)
      p1ChuteWalls.push(makeSeg(264, 354, 264, -172, -1, 'chute', 0.82)); // outer wall (normal -x into chute)
      p1ChuteWalls.push(makeSeg(220, 354, 264, 354, -1, 'chute', 0.5));   // plunger floor (normal -y up)
      const archSteps = 12;
      const a1Start = 0;
      const a1End = (-104 * Math.PI) / 180;
      for (let i = 0; i < archSteps; i++) {
        const t0 = lerp(a1Start, a1End, i / archSteps);
        const t1 = lerp(a1Start, a1End, (i + 1) / archSteps);
        const x1 = 192 + 72 * Math.cos(t0);
        const y1 = -172 + 72 * Math.sin(t0);
        const x2 = 192 + 72 * Math.cos(t1);
        const y2 = -172 + 72 * Math.sin(t1);
        p1ChuteWalls.push(makeSeg(x1, y1, x2, y2, -1, 'arch', 0.9));
      }

      // P2 Left Plunger Chute: exact 180° rotation (-x, -y)
      p2ChuteWalls.push(makeSeg(-220, -354, -220, 185, 1, 'chute', 0.72));  // inner wall (normal -x into chute)
      p2ChuteWalls.push(makeSeg(-264, -354, -264, 172, -1, 'chute', 0.82)); // outer wall (normal +x into chute)
      p2ChuteWalls.push(makeSeg(-220, -354, -264, -354, -1, 'chute', 0.5)); // plunger ceiling (normal +y down)
      const a2Start = Math.PI;
      const a2End = Math.PI - (104 * Math.PI) / 180;
      for (let i = 0; i < archSteps; i++) {
        const t0 = lerp(a2Start, a2End, i / archSteps);
        const t1 = lerp(a2Start, a2End, (i + 1) / archSteps);
        const x1 = -192 + 72 * Math.cos(t0);
        const y1 = 172 + 72 * Math.sin(t0);
        const x2 = -192 + 72 * Math.cos(t1);
        const y2 = 172 + 72 * Math.sin(t1);
        p2ChuteWalls.push(makeSeg(x1, y1, x2, y2, -1, 'arch', 0.9));
      }
    }

    const p1ClosedGate = makeSeg(174.6, -241.9, 220, -185, 1, 'gate', 0.76);
    const p2ClosedGate = makeSeg(-174.6, 241.9, -220, 185, 1, 'gate', 0.76);

    buildTableGeometry();

    function computeLayout() {
      let availH = H - FOOTER_H - 18;
      let s = Math.min((W - 22) / CAB_W, Math.max(160, availH) / CAB_H);
      let topY = (H - FOOTER_H - CAB_H * s) * 0.5;

      // Ensure top-right hub pill region (x > W - 190, y < 56) stays 100% unobstructed
      if (W * 0.5 + CAB_HALF_W * s > W - 194 && topY < 58) {
        availH = H - FOOTER_H - 64;
        s = Math.min((W - 22) / CAB_W, Math.max(140, availH) / CAB_H);
        topY = 58 + (availH - CAB_H * s) * 0.5;
      }

      layout.scale = s;
      layout.cx = W * 0.5;
      layout.cy = topY + CAB_HALF_H * s;
      layout.sideSpace = (W - CAB_W * s) * 0.5;
      bgDirty = true;
    }

    function toSX(lx) {
      return layout.cx + lx * layout.scale;
    }

    function toSY(ly) {
      return layout.cy + ly * layout.scale;
    }

    // ---- Bespoke 1970s Pinball Web Audio Synthesis ----
    function playFlipperUp() {
      ctx.audio.playTone(145, 0.045, 'triangle', 0.28, 76);
      ctx.audio.playNoise(0.024, 0.18, 1300, 5200);
    }

    function playFlipperDown() {
      ctx.audio.playTone(92, 0.028, 'sine', 0.11, 56);
    }

    function playFlipperSmash(power01) {
      const f = 240 + power01 * 180;
      ctx.audio.playTone(f, 0.075, 'triangle', 0.34, 115);
      ctx.audio.playTone(1640 + power01 * 620, 0.04, 'sine', 0.16);
      ctx.audio.playNoise(0.03, 0.22, 1100, 4800);
    }

    const BUMPER_NOTES = [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.5];
    function playBumperBong(comboIdx) {
      const freq = BUMPER_NOTES[comboIdx % BUMPER_NOTES.length];
      ctx.audio.playTone(freq, 0.24, 'sine', 0.34);
      ctx.audio.playTone(freq * 2, 0.14, 'triangle', 0.16);
      ctx.audio.playTone(138, 0.055, 'sawtooth', 0.24, 62);
    }

    function playSlingshotKick() {
      ctx.audio.playTone(310, 0.085, 'sawtooth', 0.23, 560);
      ctx.audio.playNoise(0.032, 0.19, 950, 4400);
    }

    function playDropTargetHit(countDown) {
      const notes = [587.33, 783.99, 1046.5];
      const f = notes[clamp(countDown - 1, 0, 2)];
      ctx.audio.playTone(210, 0.05, 'square', 0.2, 110);
      ctx.audio.playTone(f, 0.22, 'triangle', 0.32);
      ctx.setTimeout(() => {
        ctx.audio.playTone(f * 1.25, 0.18, 'sine', 0.24);
      }, 45);
    }

    function playMultiballFanfare() {
      const seq = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
      seq.forEach((f, idx) => {
        ctx.setTimeout(() => {
          ctx.audio.playTone(f, 0.2, 'sawtooth', 0.2);
          ctx.audio.playTone(f * 0.5, 0.22, 'triangle', 0.22);
        }, idx * 62);
      });
    }

    function playPlungerLaunch() {
      ctx.audio.playTone(180, 0.15, 'sawtooth', 0.26, 660);
      ctx.audio.playNoise(0.085, 0.2, 1100, 5600);
    }

    function playNudgeThud(danger) {
      ctx.audio.playTone(98, 0.12, 'sine', 0.42, 42);
      ctx.audio.playNoise(0.065, 0.28, 70, 680);
      if (danger) {
        ctx.setTimeout(() => {
          ctx.audio.playTone(740, 0.11, 'square', 0.2, 620);
        }, 40);
      }
    }

    function playTiltAlarm() {
      ctx.audio.playTone(148, 0.42, 'sawtooth', 0.32, 118);
      ctx.audio.playTone(111, 0.42, 'square', 0.24, 92);
      ctx.audio.playNoise(0.18, 0.3, 180, 1400);
    }

    function playDrainSiren(isWin = false) {
      ctx.audio.playTone(720, 0.28, 'sawtooth', 0.25, 240);
      ctx.setTimeout(() => {
        ctx.audio.playTone(880, 0.18, 'triangle', 0.3);
        ctx.audio.playTone(1318.5, 0.24, 'sine', 0.26);
      }, 110);
      if (isWin) {
        [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
          ctx.setTimeout(() => {
            ctx.audio.playTone(f, 0.26, 'triangle', 0.28);
          }, 220 + i * 80);
        });
      }
    }

    function playSteelClink() {
      ctx.audio.playTone(2480, 0.055, 'sine', 0.22, 1960);
      ctx.audio.playTone(3720, 0.038, 'triangle', 0.15);
    }

    // ---- Game Entities & State ----
    function makePlayer(id, name, color, brightColor) {
      return {
        id,
        name,
        color,
        brightColor,
        score: 0,
        reelPos: 0, // Smooth rolling EM score drum display
        nudgeCooldown: 0,
        nudgeTimes: [],
        tiltTimer: 0,
        scoreFlash: 0,
        plungerPull: 0,
        plungerSnap: 0,
        gateOpen: 0,
        // Match stats
        powerShots: 0,
        nudges: 0,
        tilts: 0,
        multiballs: 0,
      };
    }

    function makeFlippers() {
      return [
        // P1 Bottom Left (KeyA) & Right (KeyD)
        {
          id: 'p1L', owner: 1, key: 'KeyA', label: 'A',
          px: -104, py: 328, len: 80,
          restAngle: 0.45, activeAngle: -0.54, activeDir: -1,
          angle: 0.45, omega: 0, coilGrace: 0, wasActive: false, flash: 0,
        },
        {
          id: 'p1R', owner: 1, key: 'KeyD', label: 'D',
          px: 104, py: 328, len: 80,
          restAngle: Math.PI - 0.45, activeAngle: Math.PI + 0.54, activeDir: 1,
          angle: Math.PI - 0.45, omega: 0, coilGrace: 0, wasActive: false, flash: 0,
        },
        // P2 Top Left (ArrowLeft -> J) & Right (ArrowRight -> L)
        {
          id: 'p2L', owner: 2, key: 'ArrowLeft', label: 'J',
          px: -104, py: -328, len: 80,
          restAngle: -0.45, activeAngle: 0.54, activeDir: 1,
          angle: -0.45, omega: 0, coilGrace: 0, wasActive: false, flash: 0,
        },
        {
          id: 'p2R', owner: 2, key: 'ArrowRight', label: 'L',
          px: 104, py: -328, len: 80,
          restAngle: Math.PI + 0.45, activeAngle: Math.PI - 0.54, activeDir: -1,
          angle: Math.PI + 0.45, omega: 0, coilGrace: 0, wasActive: false, flash: 0,
        },
      ];
    }

    function makeBumpers() {
      return [
        { x: -110, y: -88, r: 23, color: PAL.gold, accent: PAL.pink, lit: false, flash: 0, punch: 0, label: '100' },
        { x: 110, y: -88, r: 23, color: PAL.pink, accent: PAL.gold, lit: false, flash: 0, punch: 0, label: '100' },
        { x: -110, y: 88, r: 23, color: PAL.pink, accent: PAL.gold, lit: false, flash: 0, punch: 0, label: '100' },
        { x: 110, y: 88, r: 23, color: PAL.gold, accent: PAL.pink, lit: false, flash: 0, punch: 0, label: '100' },
      ];
    }

    function makeDropTargets() {
      return [
        { idx: 0, x: -64, y: 0, hw: 13, r: 5.5, down: false, anim: 0, flash: 0, symbol: '★' },
        { idx: 1, x: 0, y: 0, hw: 13, r: 5.5, down: false, anim: 0, flash: 0, symbol: '⚡' },
        { idx: 2, x: 64, y: 0, hw: 13, r: 5.5, down: false, anim: 0, flash: 0, symbol: '★' },
      ];
    }

    let state = null;

    function spawnServeBall(server) {
      const isP1 = server === 1;
      state.balls.push({
        x: isP1 ? 242 : -242,
        y: isP1 ? 324 : -324,
        vx: 0,
        vy: 0,
        inPlunger: server, // 1 = P1 chute, 2 = P2 chute, 0 = main playfield
        launched: false,
        plungerTimer: 0,
        lastOwner: server,
        hotTimer: 0,
        hotColor: isP1 ? PAL.pink : PAL.gold,
        trail: [],
      });
    }

    function updateHud() {
      if (!state) return;
      const extra = state.balls.length > 1 ? '⚡双球狂潮! · ' : '';
      ctx.setHudInfo(`P1 ${state.p1.score} : ${state.p2.score} P2 · ${extra}对战弹珠台 (先得${getTargetScore()}分)`);
    }

    function addCallout(text, lx, ly, color = PAL.goldBright, dur = 1.05, scale = 1) {
      callouts.push({ text, lx, ly, color, life: dur, maxLife: dur, scale });
    }

    function spawnSparks(lx, ly, count, color, speed = 240) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = speed * (0.35 + Math.random() * 0.9);
        particles.push({
          lx,
          ly,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          r: 1.6 + Math.random() * 2.4,
          life: 0.22 + Math.random() * 0.28,
          maxLife: 0.5,
          color,
        });
      }
    }

    function spawnRing(lx, ly, r0, r1, color, dur = 0.34) {
      shockRings.push({ lx, ly, r0, r1, color, life: dur, maxLife: dur });
    }

    function resetMatch() {
      heldKeys.clear();
      particles = [];
      shockRings = [];
      callouts = [];
      for (const s of slingshots) {
        s.meta.flash = 0;
        s.meta.cd = 0;
        s.meta.flex = 0;
      }

      state = {
        phase: 'play', // 'play' | 'drainPause' | 'winDelay' | 'matchover'
        time: 0,
        physAcc: 0,
        server: 1,
        round: 1,
        drainTimer: 0,
        winTimer: 0,
        winner: 0,
        hitStop: 0,
        shake: 0,
        tableNudgeX: 0,
        tableNudgeY: 0,
        bumperCombo: 0,
        bumperComboTimer: 0,
        multiballCharge: 0, // >0 while vortex is materializing 2nd ball
        multiballPendingOwner: 1,
        targetResetTimer: 0,
        lampChase: 0,
        backglassFlash: 0,
        backglassColor: PAL.pink,
        p1: makePlayer(1, 'P1 霓虹粉星', PAL.pink, PAL.pinkBright),
        p2: makePlayer(2, 'P2 太阳金焰', PAL.gold, PAL.goldBright),
        flippers: makeFlippers(),
        bumpers: makeBumpers(),
        targets: makeDropTargets(),
        balls: [],
      };

      if (!howToCard.shownOnce) {
        howToCard.shownOnce = true;
        howToCard.timer = 3.6;
        howToCard.alpha = 1;
        howToCard.dismissed = false;
      }

      spawnServeBall(1);
      ctx.reportState('playing');
      ctx.reportScore(0);
      updateHud();
      ctx.audio.sfx('bell', 'default');
    }

    // ---- Discrete Player Actions ----
    function triggerLaunch(playerId) {
      if (!state || state.phase !== 'play') return;
      const pl = playerId === 1 ? state.p1 : state.p2;
      for (const b of state.balls) {
        if (b.inPlunger === playerId && !b.launched) {
          b.launched = true;
          b.plungerTimer = 0;
          const dirY = playerId === 1 ? -1 : 1;
          const launchSpd = 875 + (Math.random() - 0.5) * 50;
          b.vx = 0;
          b.vy = dirY * launchSpd;
          b.hotTimer = 0.45;
          b.hotColor = pl.color;
          pl.plungerSnap = 1;
          pl.gateOpen = 1;
          state.shake = Math.max(state.shake, 3.5);
          playPlungerLaunch();
          spawnSparks(b.x, b.y + (playerId === 1 ? 18 : -18), 14, pl.brightColor, 210);
          addCallout('弹射出击!', playerId === 1 ? 140 : -140, playerId === 1 ? 255 : -255, pl.brightColor, 0.85);
        }
      }
    }

    function triggerNudge(playerId) {
      if (!state || state.phase !== 'play') return;
      const pl = playerId === 1 ? state.p1 : state.p2;
      if (pl.tiltTimer > 0) {
        addCallout('TILT 死机中!', 0, playerId === 1 ? 285 : -285, PAL.tiltRed, 0.55, 0.9);
        return;
      }
      if (pl.nudgeCooldown > 0) return;

      // Only consume nudge when at least one ball is live out on the table
      const liveBalls = state.balls.filter((b) => b.inPlunger === 0);
      if (!liveBalls.length) return;

      const now = state.time;
      pl.nudgeTimes = pl.nudgeTimes.filter((t) => now - t <= NUDGE_WINDOW);
      pl.nudgeTimes.push(now);
      pl.nudgeCooldown = NUDGE_COOLDOWN;

      const pushDirY = playerId === 1 ? -1 : 1;
      state.tableNudgeY = pushDirY * 8.5;
      state.tableNudgeX = (Math.random() - 0.5) * 7;

      if (pl.nudgeTimes.length >= 3) {
        // 3 nudges within 6s => TILT! Flippers die for 2s!
        pl.tiltTimer = TILT_DURATION;
        pl.nudgeTimes = [];
        pl.tilts += 1;
        state.shake = Math.max(state.shake, 11);
        playTiltAlarm();
        spawnRing(0, playerId === 1 ? 330 : -330, 18, 130, PAL.tiltRed, 0.48);
        spawnSparks(-90, playerId === 1 ? 335 : -335, 16, PAL.tiltRed, 240);
        spawnSparks(90, playerId === 1 ? 335 : -335, 16, PAL.tiltRed, 240);
        addCallout('⚡ TILT! 挡板死机 2秒! ⚡', 0, playerId === 1 ? 250 : -250, PAL.tiltRed, 1.35, 1.12);
        return;
      }

      pl.nudges += 1;
      const danger = pl.nudgeTimes.length === 2;
      playNudgeThud(danger);
      state.shake = Math.max(state.shake, 6.5);

      for (const b of liveBalls) {
        b.vy += pushDirY * 205;
        b.vx += (Math.random() - 0.5) * 90;
        const spd = Math.hypot(b.vx, b.vy);
        if (spd > MAX_BALL_SPEED) {
          b.vx = (b.vx / spd) * MAX_BALL_SPEED;
          b.vy = (b.vy / spd) * MAX_BALL_SPEED;
        }
        spawnSparks(b.x, b.y, 8, pl.brightColor, 160);
      }

      if (danger) {
        addCallout('⚠️ 警报! 再推即 TILT!', 0, playerId === 1 ? 265 : -265, '#ff8c42', 1.05, 1.0);
      } else {
        addCallout('猛推救球!', 0, playerId === 1 ? 265 : -265, pl.brightColor, 0.78, 0.96);
      }
    }

    // ---- Physics Step (Fixed-Step 8x Substepping) ----
    function collideBallWithSegment(b, seg, radiusExtra = 0) {
      const abx = seg.x2 - seg.x1;
      const aby = seg.y2 - seg.y1;
      const lenSq = abx * abx + aby * aby;
      const t = lenSq > 1e-6 ? clamp(((b.x - seg.x1) * abx + (b.y - seg.y1) * aby) / lenSq, 0, 1) : 0;
      const cx = seg.x1 + abx * t;
      const cy = seg.y1 + aby * t;
      const dx = b.x - cx;
      const dy = b.y - cy;
      const d = Math.hypot(dx, dy);
      const minDist = BALL_R + radiusExtra;
      if (d >= minDist) return false;

      let nx = seg.nx;
      let ny = seg.ny;
      if (d > 1e-5) {
        nx = dx / d;
        ny = dy / d;
      }

      b.x = cx + nx * (minDist + 0.15);
      b.y = cy + ny * (minDist + 0.15);

      const vn = b.vx * nx + b.vy * ny;
      if (vn < 0) {
        const e = seg.e ?? 0.78;
        b.vx -= (1 + e) * vn * nx;
        b.vy -= (1 + e) * vn * ny;

        // Active Slingshot Kicker bonus impulse
        if (seg.kind === 'sling' && seg.meta && seg.meta.cd <= 0 && -vn > 72) {
          // Only fire when hitting the playfield-facing rubber side
          const faceDot = nx * seg.nx + ny * seg.ny;
          if (faceDot > 0.45) {
            seg.meta.cd = 0.09;
            seg.meta.flash = 1;
            seg.meta.flex = 1;
            b.vx += seg.nx * 185;
            b.vy += seg.ny * 185;
            const ownerPl = seg.meta.owner === 1 ? state.p1 : state.p2;
            b.hotTimer = 0.35;
            b.hotColor = ownerPl.color;
            playSlingshotKick();
            spawnSparks(cx, cy, 10, ownerPl.brightColor, 200);
            state.shake = Math.max(state.shake, 2.5);
          }
        }
      }
      return true;
    }

    function stepFlippersAndCollide(subDt) {
      for (const f of state.flippers) {
        const pl = f.owner === 1 ? state.p1 : state.p2;
        const active = heldKeys.has(f.key) && pl.tiltTimer <= 0 && state.phase !== 'matchover';

        if (active && !f.wasActive) {
          playFlipperUp();
        } else if (!active && f.wasActive) {
          playFlipperDown();
        }
        f.wasActive = active;

        const target = active ? f.activeAngle : f.restAngle;
        const diff = target - f.angle;
        const maxRate = active ? 24.5 : 14.5;
        const maxStep = maxRate * subDt;

        if (Math.abs(diff) <= maxStep) {
          f.omega = diff / subDt;
          f.angle = target;
        } else {
          const step = Math.sign(diff) * maxStep;
          f.angle += step;
          f.omega = step / subDt;
        }

        if (active && Math.abs(diff) > 0.02) {
          f.coilGrace = 0.036;
        } else if (f.coilGrace > 0) {
          f.coilGrace = Math.max(0, f.coilGrace - subDt);
        }
        if (!active) f.coilGrace = 0;

        // Capsule collision with every live ball
        const ux = Math.cos(f.angle);
        const uy = Math.sin(f.angle);

        for (const b of state.balls) {
          if (b.inPlunger !== 0) continue;
          const relX = b.x - f.px;
          const relY = b.y - f.py;
          const s = clamp(relX * ux + relY * uy, 0, f.len);
          const rFlip = lerp(9.5, 6.8, s / f.len);
          const cx = f.px + ux * s;
          const cy = f.py + uy * s;
          const dx = b.x - cx;
          const dy = b.y - cy;
          const d = Math.hypot(dx, dy);
          const minDist = BALL_R + rFlip;

          if (d < minDist) {
            let nx = f.owner === 1 ? 0 : 0;
            let ny = f.owner === 1 ? -1 : 1;
            if (d > 1e-5) {
              nx = dx / d;
              ny = dy / d;
            }

            b.x = cx + nx * (minDist + 0.3);
            b.y = cy + ny * (minDist + 0.3);

            const effOmega = Math.abs(f.omega) > 1.0 ? f.omega : (f.coilGrace > 0 ? f.activeDir * 14.0 : 0);
            const vfx = -uy * (s * effOmega);
            const vfy = ux * (s * effOmega);

            const rvx = b.vx - vfx;
            const rvy = b.vy - vfy;
            const rvn = rvx * nx + rvy * ny;

            if (rvn < 0) {
              const swinging = Math.abs(effOmega) > 2.0;
              const e = swinging ? 0.62 : 0.46;
              b.vx -= (1 + e) * rvn * nx;
              b.vy -= (1 + e) * rvn * ny;

              // Rubber sleeve tangential grip for sharp directional aiming
              const tx = -ny;
              const ty = nx;
              const rvt = (b.vx - vfx) * tx + (b.vy - vfy) * ty;
              b.vx -= rvt * 0.16 * tx;
              b.vy -= rvt * 0.16 * ty;

              b.lastOwner = f.owner;

              const forwardHit = (f.owner === 1 && ny < -0.12) || (f.owner === 2 && ny > 0.12);
              if (swinging && forwardHit) {
                const tipRatio = s / f.len;
                const minKick = 630 + tipRatio * 270;
                const curSpd = Math.hypot(b.vx, b.vy);
                if (curSpd > 1e-4 && curSpd < minKick) {
                  const k = minKick / curSpd;
                  b.vx *= k;
                  b.vy *= k;
                }
                const finalSpd = Math.hypot(b.vx, b.vy);
                if (finalSpd > MAX_BALL_SPEED) {
                  b.vx = (b.vx / finalSpd) * MAX_BALL_SPEED;
                  b.vy = (b.vy / finalSpd) * MAX_BALL_SPEED;
                }

                f.flash = 1;
                f.coilGrace = 0;
                pl.powerShots += 1;
                b.hotTimer = 0.6;
                b.hotColor = pl.color;
                playFlipperSmash(tipRatio);
                spawnSparks(cx, cy, 12 + Math.round(tipRatio * 8), pl.brightColor, 260 + tipRatio * 120);

                if (tipRatio > 0.74 && finalSpd > 880) {
                  state.hitStop = Math.max(state.hitStop, 0.018);
                  state.shake = Math.max(state.shake, 4.5);
                  addCallout('拍尖暴扣!', cx, cy + (f.owner === 1 ? -28 : 28), pl.brightColor, 0.72, 0.95);
                }
              } else if (-rvn > 140) {
                ctx.audio.playTone(340, 0.03, 'triangle', 0.14, 210);
              }
            }
          }
        }
      }
    }

    function stepBumpersAndTargets() {
      for (const b of state.balls) {
        if (b.inPlunger !== 0) continue;

        // 1. Pop Bumpers
        for (const bmp of state.bumpers) {
          const dx = b.x - bmp.x;
          const dy = b.y - bmp.y;
          const d = Math.hypot(dx, dy);
          const minDist = BALL_R + bmp.r;
          if (d < minDist) {
            const nx = d > 1e-5 ? dx / d : 0;
            const ny = d > 1e-5 ? dy / d : -1;
            b.x = bmp.x + nx * (minDist + 0.45);
            b.y = bmp.y + ny * (minDist + 0.45);

            const vn = b.vx * nx + b.vy * ny;
            if (vn < 0) {
              b.vx -= 2.0 * vn * nx;
              b.vy -= 2.0 * vn * ny;
            }
            // Vigorous solenoid radial kick
            const outVn = b.vx * nx + b.vy * ny;
            if (outVn < 470) {
              b.vx += (470 - outVn) * nx;
              b.vy += (470 - outVn) * ny;
            }
            const spd = Math.hypot(b.vx, b.vy);
            const targetSpd = Math.min(MAX_BALL_SPEED, Math.max(spd + 75, 540));
            if (spd > 1e-4) {
              b.vx = (b.vx / spd) * targetSpd;
              b.vy = (b.vy / spd) * targetSpd;
            }

            bmp.lit = true;
            bmp.flash = 1;
            bmp.punch = 1;
            state.bumperCombo += 1;
            state.bumperComboTimer = 2.4;
            state.shake = Math.max(state.shake, 3.4);
            b.hotTimer = 0.45;
            b.hotColor = bmp.color;

            playBumperBong(state.bumperCombo - 1);
            spawnRing(bmp.x, bmp.y, bmp.r * 0.8, bmp.r * 2.1, bmp.color, 0.3);
            spawnSparks(bmp.x + nx * bmp.r, bmp.y + ny * bmp.r, 14, bmp.color, 250);

            if (state.bumperCombo >= 3 && state.bumperCombo % 3 === 0) {
              addCallout(`连环弹射 ×${state.bumperCombo}!`, bmp.x, bmp.y - 30, PAL.goldBright, 0.82, 0.94);
            }
          }
        }

        // 2. Center 3-Drop-Target Bank (unlocks Multiball!)
        for (const tgt of state.targets) {
          if (tgt.down) continue;
          const seg = {
            x1: tgt.x - tgt.hw,
            y1: tgt.y,
            x2: tgt.x + tgt.hw,
            y2: tgt.y,
            nx: 0,
            ny: b.y >= tgt.y ? 1 : -1,
            e: 0.9,
          };
          if (collideBallWithSegment(b, seg, tgt.r)) {
            tgt.down = true;
            tgt.flash = 1;
            const downCount = state.targets.filter((t) => t.down).length;
            playDropTargetHit(downCount);
            spawnSparks(tgt.x, tgt.y, 18, PAL.goldBright, 260);
            spawnRing(tgt.x, tgt.y, 10, 52, downCount === 3 ? PAL.pinkBright : PAL.gold, 0.36);
            state.shake = Math.max(state.shake, 4.2);

            if (downCount < 3) {
              addCallout(`星靶 ${downCount}/3!`, tgt.x, tgt.y + (b.y > 0 ? -32 : 32), PAL.goldBright, 0.9);
            } else {
              // All 3 targets knocked down => MULTIBALL!
              const creditPl = b.lastOwner === 2 ? state.p2 : state.p1;
              creditPl.multiballs += 1;
              state.multiballCharge = 0.52;
              state.multiballPendingOwner = b.lastOwner || 1;
              state.backglassFlash = 1;
              state.backglassColor = PAL.gold;
              state.hitStop = Math.max(state.hitStop, 0.045);
              state.shake = Math.max(state.shake, 8.5);
              playMultiballFanfare();
              spawnRing(0, 0, 14, 155, PAL.pink, 0.55);
              spawnRing(0, 0, 8, 115, PAL.gold, 0.45);
              addCallout('⚡ 双球狂潮! MULTIBALL! ⚡', 0, -44, PAL.goldBright, 1.45, 1.18);
            }
            break;
          }
        }
      }
    }

    function stepBallVsBall() {
      const n = state.balls.length;
      if (n < 2) return;
      for (let i = 0; i < n; i++) {
        const b1 = state.balls[i];
        if (b1.inPlunger !== 0) continue;
        for (let j = i + 1; j < n; j++) {
          const b2 = state.balls[j];
          if (b2.inPlunger !== 0) continue;
          const dx = b2.x - b1.x;
          const dy = b2.y - b1.y;
          const d = Math.hypot(dx, dy);
          const minDist = BALL_R * 2;
          if (d < minDist && d > 1e-5) {
            const nx = dx / d;
            const ny = dy / d;
            const overlap = (minDist - d) * 0.5 + 0.15;
            b1.x -= nx * overlap;
            b1.y -= ny * overlap;
            b2.x += nx * overlap;
            b2.y += ny * overlap;

            const dvx = b1.vx - b2.vx;
            const dvy = b1.vy - b2.vy;
            const dvn = dvx * nx + dvy * ny;
            if (dvn > 0) {
              const imp = dvn * 0.98;
              b1.vx -= imp * nx;
              b1.vy -= imp * ny;
              b2.vx += imp * nx;
              b2.vy += imp * ny;
              playSteelClink();
              spawnSparks((b1.x + b2.x) * 0.5, (b1.y + b2.y) * 0.5, 12, PAL.white, 220);
            }
          }
        }
      }
    }

    function handleDrainScore(scorerId, drainedBall) {
      if (state.phase === 'winDelay' || state.phase === 'matchover') return;

      const scorer = scorerId === 1 ? state.p1 : state.p2;
      const loserId = scorerId === 1 ? 2 : 1;
      scorer.score += 1;
      scorer.scoreFlash = 1;
      state.server = loserId;
      state.backglassFlash = 1;
      state.backglassColor = scorer.color;
      state.hitStop = 0.08;
      state.shake = 11;

      const drainY = scorerId === 1 ? -406 : 406;
      spawnSparks(drainedBall.x, drainY, 30, scorer.brightColor, 340);
      spawnSparks(drainedBall.x, drainY, 16, PAL.white, 260);
      spawnRing(drainedBall.x, drainY, 12, 135, scorer.color, 0.48);

      const target = getTargetScore();
      const won = scorer.score >= target;
      playDrainSiren(won);

      ctx.reportScore(Math.max(state.p1.score, state.p2.score));
      updateHud();

      if (won) {
        state.winner = scorerId;
        state.phase = 'winDelay';
        state.winTimer = 1.25;
        state.balls.length = 0;
        state.multiballCharge = 0;
        addCallout(`${scorer.name} 制胜夺冠!`, 0, 0, scorer.brightColor, 1.4, 1.22);
        return;
      }

      const isMatchPoint = scorer.score === target - 1;
      addCallout(
        isMatchPoint ? `${scorer.id === 1 ? 'P1' : 'P2'} 破门! 赛点!` : `${scorer.id === 1 ? 'P1' : 'P2'} 破门得分!`,
        0,
        scorerId === 1 ? -250 : 250,
        scorer.brightColor,
        1.15,
        1.14
      );

      // If another ball is STILL alive during Multiball, keep playing without interruption!
      if (state.balls.length === 0 && state.multiballCharge <= 0) {
        state.phase = 'drainPause';
        state.drainTimer = 0.92;
      }
    }

    function stepPhysicsTick(dtTick) {
      const subDt = dtTick / SUBSTEPS;

      for (let step = 0; step < SUBSTEPS; step++) {
        // Move balls & apply subtle rolling friction + minimum cruise speed
        for (const b of state.balls) {
          if (b.inPlunger !== 0 && !b.launched) {
            b.vx = 0;
            b.vy = 0;
            continue;
          }

          b.x += b.vx * subDt;
          b.y += b.vy * subDt;

          if (b.inPlunger === 1) {
            b.plungerTimer += subDt;
            for (const seg of p1ChuteWalls) collideBallWithSegment(b, seg);
            if (b.x < 162 || b.plungerTimer > 1.15) {
              if (b.x >= 162) {
                b.x = 156;
                b.y = -236;
                b.vx = -620;
                b.vy = 180;
              }
              b.inPlunger = 0;
              state.p1.gateOpen = 0;
              ctx.audio.playTone(1380, 0.03, 'sine', 0.12);
            }
            continue;
          }

          if (b.inPlunger === 2) {
            b.plungerTimer += subDt;
            for (const seg of p2ChuteWalls) collideBallWithSegment(b, seg);
            if (b.x > -162 || b.plungerTimer > 1.15) {
              if (b.x <= -162) {
                b.x = -156;
                b.y = 236;
                b.vx = 620;
                b.vy = -180;
              }
              b.inPlunger = 0;
              state.p2.gateOpen = 0;
              ctx.audio.playTone(1380, 0.03, 'sine', 0.12);
            }
            continue;
          }

          // Zero-gravity playfield drag + minimum speed enforcement + anti-flat-loop flow
          let spd = Math.hypot(b.vx, b.vy);
          if (!Number.isFinite(spd) || spd < 1) {
            b.vx = 85;
            b.vy = b.y >= 0 ? 290 : -290;
            spd = Math.hypot(b.vx, b.vy);
          }

          if (spd > CRUISE_SPEED) {
            spd = Math.max(CRUISE_SPEED, spd * (1 - 0.17 * subDt));
          } else if (spd < MIN_BALL_SPEED) {
            spd = Math.min(MIN_BALL_SPEED, spd + 520 * subDt);
          }
          if (spd > MAX_BALL_SPEED) spd = MAX_BALL_SPEED;

          // Prevent eternal horizontal ping-pong near equator
          if (Math.abs(b.vy) < 92 && Math.abs(b.y) < 310) {
            const dirY = Math.abs(b.vy) > 5 ? Math.sign(b.vy) : (b.y >= 0 ? 1 : -1);
            b.vy += dirY * 155 * subDt;
          }

          const norm = Math.hypot(b.vx, b.vy) || 1;
          b.vx = (b.vx / norm) * spd;
          b.vy = (b.vy / norm) * spd;

          // Static walls + closed one-way plunger gates
          for (const seg of baseWalls) collideBallWithSegment(b, seg);
          collideBallWithSegment(b, p1ClosedGate);
          collideBallWithSegment(b, p2ClosedGate);

          // Safety clamp against outer bounds
          b.x = clamp(b.x, -218, 218);
        }

        // Flippers (swept across all 8 substeps!)
        stepFlippersAndCollide(subDt);

        // Pop bumpers & center drop targets
        stepBumpersAndTargets();

        // Steel ball-vs-ball collisions during Multiball
        stepBallVsBall();
      }

      // Check drains at end of tick
      for (let i = state.balls.length - 1; i >= 0; i--) {
        const b = state.balls[i];
        if (b.inPlunger !== 0) continue;
        if (b.y > 406) {
          // Drained past P1 (bottom) => P2 scores!
          state.balls.splice(i, 1);
          handleDrainScore(2, b);
        } else if (b.y < -406) {
          // Drained past P2 (top) => P1 scores!
          state.balls.splice(i, 1);
          handleDrainScore(1, b);
        }
      }
    }

    function update(dt) {
      if (!state) return;
      const clampedDt = Math.min(0.05, dt);
      state.time += clampedDt;
      state.lampChase += clampedDt * 5.5;

      // Non-blocking "玩法速览" card timer
      if (howToCard.alpha > 0) {
        if (!howToCard.dismissed) {
          howToCard.timer -= clampedDt;
          if (howToCard.timer <= 0) howToCard.dismissed = true;
        }
        if (howToCard.dismissed) {
          howToCard.alpha = Math.max(0, howToCard.alpha - clampedDt * 3.4);
        }
      }

      // Visual decays
      state.shake = Math.max(0, state.shake - clampedDt * 28);
      state.tableNudgeX = lerp(state.tableNudgeX, 0, clamp(clampedDt * 18, 0, 1));
      state.tableNudgeY = lerp(state.tableNudgeY, 0, clamp(clampedDt * 18, 0, 1));
      state.backglassFlash = Math.max(0, state.backglassFlash - clampedDt * 2.2);

      for (const pl of [state.p1, state.p2]) {
        pl.reelPos = lerp(pl.reelPos, pl.score, clamp(clampedDt * 14, 0, 1));
        if (Math.abs(pl.reelPos - pl.score) < 0.01) pl.reelPos = pl.score;
        pl.nudgeCooldown = Math.max(0, pl.nudgeCooldown - clampedDt);
        pl.nudgeTimes = pl.nudgeTimes.filter((t) => state.time - t <= NUDGE_WINDOW);
        if (pl.tiltTimer > 0) {
          const prev = pl.tiltTimer;
          pl.tiltTimer = Math.max(0, pl.tiltTimer - clampedDt);
          if (prev > 0 && pl.tiltTimer === 0) {
            addCallout('挡板恢复!', 0, pl.id === 1 ? 280 : -280, pl.brightColor, 0.7, 0.9);
            ctx.audio.playTone(880, 0.08, 'triangle', 0.18, 1180);
          }
        }
        pl.scoreFlash = Math.max(0, pl.scoreFlash - clampedDt * 2.0);
        pl.plungerSnap = Math.max(0, pl.plungerSnap - clampedDt * 5.5);
      }

      for (const f of state.flippers) {
        f.flash = Math.max(0, f.flash - clampedDt * 5.0);
      }
      for (const bmp of state.bumpers) {
        bmp.flash = Math.max(0, bmp.flash - clampedDt * 4.2);
        bmp.punch = Math.max(0, bmp.punch - clampedDt * 7.5);
      }
      for (const s of slingshots) {
        s.meta.cd = Math.max(0, s.meta.cd - clampedDt);
        s.meta.flash = Math.max(0, s.meta.flash - clampedDt * 5.0);
        s.meta.flex = Math.max(0, s.meta.flex - clampedDt * 8.0);
      }
      for (const tgt of state.targets) {
        tgt.anim = lerp(tgt.anim, tgt.down ? 1 : 0, clamp(clampedDt * 18, 0, 1));
        tgt.flash = Math.max(0, tgt.flash - clampedDt * 3.5);
      }

      if (state.bumperComboTimer > 0) {
        state.bumperComboTimer -= clampedDt;
        if (state.bumperComboTimer <= 0) state.bumperCombo = 0;
      }

      // Particles, shock rings & callouts
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.lx += p.vx * clampedDt;
        p.ly += p.vy * clampedDt;
        p.vx *= 0.94;
        p.vy *= 0.94;
        p.life -= clampedDt;
        if (p.life <= 0) particles.splice(i, 1);
      }
      for (let i = shockRings.length - 1; i >= 0; i--) {
        shockRings[i].life -= clampedDt;
        if (shockRings[i].life <= 0) shockRings.splice(i, 1);
      }
      for (let i = callouts.length - 1; i >= 0; i--) {
        const co = callouts[i];
        co.ly -= 16 * clampedDt;
        co.life -= clampedDt;
        if (co.life <= 0) callouts.splice(i, 1);
      }

      if (state.phase === 'matchover') return;

      if (state.phase === 'winDelay') {
        state.winTimer -= clampedDt;
        if (state.winTimer <= 0) {
          state.phase = 'matchover';
          ctx.reportState('won');
        }
        return;
      }

      if (state.phase === 'drainPause') {
        state.drainTimer -= clampedDt;
        // Still allow flippers to clack & move responsively between serves
        stepFlippersAndCollide(clampedDt);
        if (state.drainTimer <= 0) {
          state.round += 1;
          state.phase = 'play';
          // Reset drop targets fresh on a new serve if all 3 were down
          if (state.targets.every((t) => t.down)) {
            for (const t of state.targets) t.down = false;
            state.targetResetTimer = 0;
          }
          spawnServeBall(state.server);
          updateHud();
        }
        return;
      }

      if (state.hitStop > 0) {
        state.hitStop -= clampedDt;
        return;
      }

      // Multiball vortex spawn countdown
      if (state.multiballCharge > 0) {
        state.multiballCharge -= clampedDt;
        if (state.multiballCharge <= 0) {
          const dirY = Math.random() < 0.5 ? -1 : 1;
          const dirX = Math.random() < 0.5 ? -1 : 1;
          const ang = (36 + Math.random() * 18) * (Math.PI / 180);
          const spd = 540;
          state.balls.push({
            x: 0,
            y: 0,
            vx: dirX * Math.sin(ang) * spd,
            vy: dirY * Math.cos(ang) * spd,
            inPlunger: 0,
            launched: true,
            plungerTimer: 0,
            lastOwner: state.multiballPendingOwner,
            hotTimer: 0.9,
            hotColor: PAL.gold,
            trail: [],
          });
          spawnRing(0, 0, 6, 95, PAL.white, 0.36);
          spawnSparks(0, 0, 24, PAL.goldBright, 300);
          ctx.audio.sfx('laser', 'default');
          updateHud();
        }
      }

      // Auto-reset 3 drop targets after Multiball returns to single ball
      if (state.targets.every((t) => t.down) && state.balls.length <= 1 && state.multiballCharge <= 0) {
        state.targetResetTimer += clampedDt;
        if (state.targetResetTimer >= 3.2) {
          const clearOfBalls = state.balls.every((b) => Math.abs(b.y) > 36 || Math.abs(b.x) > 105);
          if (clearOfBalls) {
            for (const t of state.targets) {
              t.down = false;
              t.flash = 0.8;
            }
            state.targetResetTimer = 0;
            ctx.audio.sfx('click', 'wood');
            addCallout('星靶复位!', 0, -28, PAL.gold, 0.75, 0.88);
            updateHud();
          }
        }
      } else {
        state.targetResetTimer = 0;
      }

      // Fixed-timestep physics accumulator
      state.physAcc = Math.min(state.physAcc + clampedDt, FIXED_DT * 3);
      while (state.physAcc >= FIXED_DT && state.phase === 'play') {
        stepPhysicsTick(FIXED_DT);
        state.physAcc -= FIXED_DT;
      }

      // Record ball motion trails
      for (const b of state.balls) {
        b.hotTimer = Math.max(0, b.hotTimer - clampedDt);
        if (b.inPlunger !== 0 && !b.launched) {
          b.trail.length = 0;
        } else {
          b.trail.push({ x: b.x, y: b.y });
          if (b.trail.length > 15) b.trail.shift();
        }
      }
    }

    // ---- 1970s Airbrushed Pinball Art & Rendering ----
    function drawRoundRectPath(ctx2, x, y, w, h, r) {
      const rr = Math.min(r, w * 0.5, h * 0.5);
      ctx2.beginPath();
      ctx2.moveTo(x + rr, y);
      ctx2.arcTo(x + w, y, x + w, y + h, rr);
      ctx2.arcTo(x + w, y + h, x, y + h, rr);
      ctx2.arcTo(x, y + h, x, y, rr);
      ctx2.arcTo(x, y, x + w, y, rr);
      ctx2.closePath();
    }

    function drawStar(ctx2, cx, cy, outerR, innerR, points = 8, rot = 0) {
      ctx2.beginPath();
      for (let i = 0; i < points * 2; i++) {
        const rad = i % 2 === 0 ? outerR : innerR;
        const a = rot + (i * Math.PI) / points;
        const px = cx + Math.cos(a) * rad;
        const py = cy + Math.sin(a) * rad;
        if (i === 0) ctx2.moveTo(px, py);
        else ctx2.lineTo(px, py);
      }
      ctx2.closePath();
    }

    function ensureBackdropCache() {
      if (!bgDirty && bgCanvas) return;
      bgDirty = false;
      const _tc = (globalThis.__ARCADE_TEX_CACHE ||= {});
      const _key = `p084_${W}_${H}_${dpr}`;
      if (_tc[_key]) {
        bgCanvas = _tc[_key];
        return;
      }
      bgCanvas = document.createElement('canvas');
      bgCanvas.width = Math.max(1, Math.floor(W * dpr));
      bgCanvas.height = Math.max(1, Math.floor(H * dpr));
      const g = bgCanvas.getContext('2d');
      g.setTransform(dpr, 0, 0, dpr, 0, 0);

      // 1. Deep 1970s Cosmic Arcade Room & Airbrushed Backglass Halo
      const roomGrad = g.createRadialGradient(layout.cx, layout.cy, 40, layout.cx, layout.cy, Math.max(W, H) * 0.78);
      roomGrad.addColorStop(0, '#2a114b');
      roomGrad.addColorStop(0.45, PAL.deepPurple);
      roomGrad.addColorStop(1, PAL.voidBg);
      g.fillStyle = roomGrad;
      g.fillRect(0, 0, W, H);

      // Subtle art-deco sunburst rays behind cabinet
      g.save();
      g.translate(layout.cx, layout.cy);
      for (let i = 0; i < 24; i++) {
        if (i % 2 === 0) continue;
        const a0 = (i / 24) * Math.PI * 2;
        const a1 = ((i + 0.65) / 24) * Math.PI * 2;
        const R = Math.max(W, H);
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(Math.cos(a0) * R, Math.sin(a0) * R);
        g.lineTo(Math.cos(a1) * R, Math.sin(a1) * R);
        g.closePath();
        g.fillStyle = i % 3 === 0 ? 'rgba(255, 60, 172, 0.035)' : 'rgba(255, 210, 63, 0.028)';
        g.fill();
      }
      g.restore();

      // Seeded vintage airbrushed starfield in outer backdrop
      const rng = createSeededRng(1977084);
      for (let i = 0; i < 85; i++) {
        const sx = rng() * W;
        const sy = rng() * (H - FOOTER_H);
        const sr = 0.7 + rng() * 1.9;
        g.fillStyle = rng() < 0.35 ? 'rgba(255, 210, 63, 0.45)' : (rng() < 0.6 ? 'rgba(255, 60, 172, 0.42)' : 'rgba(255,255,255,0.45)');
        g.beginPath();
        g.arc(sx, sy, sr, 0, Math.PI * 2);
        g.fill();
      }

      // 2. Pinball Cabinet Playfield Base (in logical table coords)
      const s = layout.scale;
      g.save();
      g.translate(layout.cx, layout.cy);
      g.scale(s, s);

      // Cabinet drop shadow
      g.shadowColor = 'rgba(0, 0, 0, 0.72)';
      g.shadowBlur = 36;
      drawRoundRectPath(g, -CAB_HALF_W, -CAB_HALF_H, CAB_W, CAB_H, 22);
      g.fillStyle = '#120722';
      g.fill();
      g.shadowColor = 'transparent';

      // Playfield interior clip
      drawRoundRectPath(g, -CAB_HALF_W + 14, -CAB_HALF_H + 14, CAB_W - 28, CAB_H - 28, 14);
      g.save();
      g.clip();

      // Deep purple lacquered playfield base
      const pfGrad = g.createLinearGradient(0, -CAB_HALF_H, 0, CAB_HALF_H);
      pfGrad.addColorStop(0, '#140826');
      pfGrad.addColorStop(0.28, '#210d3d');
      pfGrad.addColorStop(0.5, '#1a0b2e');
      pfGrad.addColorStop(0.72, '#230d3f');
      pfGrad.addColorStop(1, '#140826');
      g.fillStyle = pfGrad;
      g.fillRect(-CAB_HALF_W, -CAB_HALF_H, CAB_W, CAB_H);

      // Airbrushed 1970s Nebulae Clouds (Top solar gold nebula, Bottom hot-pink nebula, Center cosmic merge)
      const nebClouds = [
        { x: -75, y: -195, r: 210, c0: 'rgba(255, 210, 63, 0.22)', c1: 'rgba(255, 140, 25, 0.05)' },
        { x: 95, y: -120, r: 175, c0: 'rgba(255, 60, 172, 0.16)', c1: 'rgba(76, 29, 149, 0)' },
        { x: 80, y: 195, r: 215, c0: 'rgba(255, 60, 172, 0.25)', c1: 'rgba(157, 23, 77, 0.05)' },
        { x: -95, y: 125, r: 175, c0: 'rgba(255, 210, 63, 0.15)', c1: 'rgba(76, 29, 149, 0)' },
        { x: 0, y: 0, r: 185, c0: 'rgba(139, 92, 246, 0.22)', c1: 'rgba(26, 11, 46, 0)' },
      ];
      for (const nb of nebClouds) {
        const ng = g.createRadialGradient(nb.x, nb.y, 8, nb.x, nb.y, nb.r);
        ng.addColorStop(0, nb.c0);
        ng.addColorStop(0.6, nb.c1);
        ng.addColorStop(1, 'rgba(26, 11, 46, 0)');
        g.fillStyle = ng;
        g.beginPath();
        g.arc(nb.x, nb.y, nb.r, 0, Math.PI * 2);
        g.fill();
      }

      // Airbrushed spatter stars inside playfield
      for (let i = 0; i < 110; i++) {
        const px = (rng() - 0.5) * 440;
        const py = (rng() - 0.5) * 800;
        const pr = 0.6 + rng() * 1.4;
        g.fillStyle = rng() < 0.5 ? 'rgba(255, 240, 153, 0.35)' : 'rgba(255, 126, 226, 0.35)';
        g.beginPath();
        g.arc(px, py, pr, 0, Math.PI * 2);
        g.fill();
      }

      // Art-Deco Geometric Pinball Vector Decals (Symmetrical Top & Bottom)
      // Equator Cosmic Ring & Starburst Compass
      g.strokeStyle = 'rgba(255, 210, 63, 0.22)';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(0, 0, 146, 0, Math.PI * 2);
      g.stroke();
      g.strokeStyle = 'rgba(255, 60, 172, 0.24)';
      g.lineWidth = 1.4;
      g.beginPath();
      g.arc(0, 0, 136, 0, Math.PI * 2);
      g.stroke();

      drawStar(g, 0, 0, 124, 52, 12, Math.PI / 12);
      g.fillStyle = 'rgba(255, 210, 63, 0.06)';
      g.fill();
      g.strokeStyle = 'rgba(255, 210, 63, 0.22)';
      g.lineWidth = 1.4;
      g.stroke();

      // Art-Deco Chevron Attack Arrows pointing toward P2 (up) and P1 (down)
      for (const dir of [-1, 1]) {
        const col = dir < 0 ? 'rgba(255, 60, 172, 0.22)' : 'rgba(255, 210, 63, 0.22)';
        const strokeCol = dir < 0 ? 'rgba(255, 126, 226, 0.35)' : 'rgba(255, 240, 153, 0.35)';
        for (let k = 0; k < 3; k++) {
          const tipY = dir * (276 + k * 24);
          const baseY = tipY - dir * 18;
          g.beginPath();
          g.moveTo(0, tipY);
          g.lineTo(-30, baseY);
          g.lineTo(-18, baseY);
          g.lineTo(0, tipY - dir * 7);
          g.lineTo(18, baseY);
          g.lineTo(30, baseY);
          g.closePath();
          g.fillStyle = col;
          g.fill();
          g.strokeStyle = strokeCol;
          g.lineWidth = 1;
          g.stroke();
        }

        // Corner Art-Deco 4-point Stars
        for (const sxSign of [-1, 1]) {
          drawStar(g, sxSign * 168, dir * 74, 18, 6, 4, 0);
          g.fillStyle = sxSign * dir > 0 ? 'rgba(255, 210, 63, 0.28)' : 'rgba(255, 60, 172, 0.28)';
          g.fill();
        }
      }

      // Plunger chute dark groove tracks & launch chevrons
      g.fillStyle = 'rgba(8, 3, 18, 0.55)';
      g.fillRect(220, -185, 44, 540);
      g.fillRect(-264, -355, 44, 540);

      for (let i = 0; i < 9; i++) {
        // P1 upward chevrons in right chute
        const y1 = 270 - i * 46;
        g.strokeStyle = 'rgba(255, 60, 172, 0.34)';
        g.lineWidth = 2.2;
        g.beginPath();
        g.moveTo(232, y1 + 8);
        g.lineTo(242, y1);
        g.lineTo(252, y1 + 8);
        g.stroke();

        // P2 downward chevrons in left chute
        const y2 = -270 + i * 46;
        g.strokeStyle = 'rgba(255, 210, 63, 0.34)';
        g.beginPath();
        g.moveTo(-252, y2 - 8);
        g.lineTo(-242, y2);
        g.lineTo(-232, y2 - 8);
        g.stroke();
      }

      // Vintage 1977 playfield silkscreen lettering
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = `900 10px ${DISPLAY_FONT}`;
      g.fillStyle = 'rgba(255, 240, 153, 0.42)';
      g.fillText('★ COSMICCHROME · 1977 · MULTIBALL ★', 0, 50);
      g.save();
      g.rotate(Math.PI);
      g.fillStyle = 'rgba(255, 126, 226, 0.42)';
      g.fillText('★ COSMICCHROME · 1977 · MULTIBALL ★', 0, 50);
      g.restore();

      g.restore(); // end playfield clip
      _tc[_key] = bgCanvas;

      // Outer Chrome Bezel & Corner Rivets
      const frameGrad = g.createLinearGradient(-CAB_HALF_W, -CAB_HALF_H, CAB_HALF_W, CAB_HALF_H);
      frameGrad.addColorStop(0, '#e2e8f0');
      frameGrad.addColorStop(0.22, '#64748b');
      frameGrad.addColorStop(0.5, '#f8fafc');
      frameGrad.addColorStop(0.78, '#475569');
      frameGrad.addColorStop(1, '#cbd5e1');
      drawRoundRectPath(g, -CAB_HALF_W + 6, -CAB_HALF_H + 6, CAB_W - 12, CAB_H - 12, 18);
      g.strokeStyle = frameGrad;
      g.lineWidth = 12;
      g.stroke();

      // Inner neon trim pinstripe
      drawRoundRectPath(g, -CAB_HALF_W + 13, -CAB_HALF_H + 13, CAB_W - 26, CAB_H - 26, 14);
      g.strokeStyle = 'rgba(255, 60, 172, 0.55)';
      g.lineWidth = 1.8;
      g.stroke();

      g.restore();
    }

    function drawPlayfieldInserts() {
      // Backglass score strobe wash
      if (state.backglassFlash > 0.01) {
        c.save();
        c.globalAlpha = state.backglassFlash * 0.24;
        c.fillStyle = state.backglassColor;
        drawRoundRectPath(c, -264, -422, 528, 844, 12);
        c.fill();
        c.restore();
      }

      const multiballActive = state.balls.length > 1 || state.multiballCharge > 0;
      const downCount = state.targets.filter((t) => t.down).length;

      // 1. Center Multiball Lamp Inserts (3 glowing diamond jewels above & below center bank)
      for (let i = 0; i < 3; i++) {
        const ix = (i - 1) * 64;
        const lit = state.targets[i].down || multiballActive;
        const pulse = multiballActive
          ? 0.55 + 0.45 * Math.sin(state.lampChase * 2.4 + i * 1.4)
          : (lit ? 1 : 0.18);

        for (const yOff of [-28, 28]) {
          c.save();
          c.translate(ix, yOff);
          c.rotate(Math.PI / 4);
          c.fillStyle = lit
            ? (i === 1 ? PAL.gold : PAL.pink)
            : 'rgba(45, 22, 78, 0.85)';
          c.globalAlpha = 0.25 + 0.75 * pulse;
          c.fillRect(-8, -8, 16, 16);
          c.strokeStyle = lit ? PAL.white : 'rgba(255, 210, 63, 0.35)';
          c.lineWidth = 1.5;
          c.strokeRect(-8, -8, 16, 16);
          c.restore();
        }
      }

      // Center Cosmic Vortex Core (spins & glows during Multiball charge/active)
      if (multiballActive || downCount > 0) {
        c.save();
        const glowR = state.multiballCharge > 0 ? 48 : 34;
        const vg = c.createRadialGradient(0, 0, 3, 0, 0, glowR);
        vg.addColorStop(0, state.multiballCharge > 0 ? 'rgba(255,255,255,0.9)' : 'rgba(255,210,63,0.35)');
        vg.addColorStop(0.5, 'rgba(255,60,172,0.28)');
        vg.addColorStop(1, 'rgba(26,11,46,0)');
        c.fillStyle = vg;
        c.beginPath();
        c.arc(0, 0, glowR, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }

      // 2. Embedded Mid-Court Illuminated Score & TILT Inserts (readable directly on playfield!)
      drawCourtInsertHUD(2, -214, true);
      drawCourtInsertHUD(1, 214, false);

      // 3. Drain Zone Hazard Warning Bars & Player Labels ('P1' upright at bottom, 'P2' upside-down at top)
      // P1 Bottom Apron Label
      c.save();
      c.textAlign = 'center';
      c.textBaseline = 'middle';

      // Drain opening neon lip
      const p1DrainPulse = 0.45 + 0.25 * Math.sin(state.time * 4);
      c.strokeStyle = `rgba(255, 60, 172, ${p1DrainPulse})`;
      c.lineWidth = 3;
      c.setLineDash([8, 6]);
      c.beginPath();
      c.moveTo(-72, 404);
      c.lineTo(72, 404);
      c.stroke();

      const p2DrainPulse = 0.45 + 0.25 * Math.cos(state.time * 4);
      c.strokeStyle = `rgba(255, 210, 63, ${p2DrainPulse})`;
      c.beginPath();
      c.moveTo(-72, -404);
      c.lineTo(72, -404);
      c.stroke();
      c.setLineDash([]);

      // 'P1' label near bottom flippers
      drawRoundRectPath(c, -40, 366, 80, 26, 8);
      c.fillStyle = 'rgba(255, 60, 172, 0.22)';
      c.fill();
      c.strokeStyle = PAL.pink;
      c.lineWidth = 1.6;
      c.stroke();
      c.fillStyle = PAL.pinkBright;
      c.font = `900 15px ${DISPLAY_FONT}`;
      c.fillText('P1 守门区', 0, 379);

      // Flipper key badges near pivots
      c.font = `800 11px ${MONO_FONT}`;
      c.fillStyle = 'rgba(255, 126, 226, 0.78)';
      c.fillText('[A]', -134, 344);
      c.fillText('[D]', 134, 344);

      // 'P2' label upside-down near top flippers (for face-to-face iPad tabletop) + subtle upright key hints
      c.save();
      c.translate(0, -379);
      c.rotate(Math.PI);
      drawRoundRectPath(c, -40, -13, 80, 26, 8);
      c.fillStyle = 'rgba(255, 210, 63, 0.22)';
      c.fill();
      c.strokeStyle = PAL.gold;
      c.lineWidth = 1.6;
      c.stroke();
      c.fillStyle = PAL.goldBright;
      c.font = `900 15px ${DISPLAY_FONT}`;
      c.fillText('P2 守门区', 0, 0);
      c.restore();

      c.font = `800 11px ${MONO_FONT}`;
      c.fillStyle = 'rgba(255, 240, 153, 0.78)';
      c.fillText('[J]', -134, -344);
      c.fillText('[L]', 134, -344);

      c.restore();
    }

    function drawCourtInsertHUD(playerId, yCenter, isTop) {
      const pl = playerId === 1 ? state.p1 : state.p2;
      const target = getTargetScore();
      const nudgeHeat = pl.nudgeTimes.length;
      const tilted = pl.tiltTimer > 0;

      c.save();
      c.translate(0, yCenter);

      // Translucent acrylic pinball score window
      drawRoundRectPath(c, -74, -22, 148, 44, 10);
      c.fillStyle = pl.scoreFlash > 0.05
        ? (playerId === 1 ? 'rgba(255, 60, 172, 0.35)' : 'rgba(255, 210, 63, 0.35)')
        : 'rgba(12, 5, 24, 0.62)';
      c.fill();
      c.strokeStyle = tilted ? PAL.tiltRed : pl.color;
      c.lineWidth = tilted ? 2.4 : 1.4;
      c.globalAlpha = 0.88;
      c.stroke();
      c.globalAlpha = 1;

      // Score readout inside playfield insert
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.font = `900 11px ${FONT}`;
      c.fillStyle = pl.brightColor;
      c.fillText(playerId === 1 ? 'P1' : 'P2', -62, -7);

      c.font = `700 9px ${MONO_FONT}`;
      c.fillStyle = 'rgba(255,255,255,0.55)';
      c.fillText(`/${target}`, -62, 8);

      // Rolling EM drum digits
      c.textAlign = 'center';
      c.font = `900 24px ${MONO_FONT}`;
      c.fillStyle = PAL.white;
      c.fillText(String(pl.score).padStart(2, '0'), -12, 1);

      // 3 TILT Warning Lamps + Nudge Cooldown indicator
      c.textAlign = 'center';
      c.font = `800 8px ${MONO_FONT}`;
      c.fillStyle = tilted ? PAL.tiltRed : 'rgba(255,255,255,0.6)';
      c.fillText(tilted ? 'TILT!' : (playerId === 1 ? 'W推台' : 'I推台'), 42, -9);

      for (let i = 0; i < 3; i++) {
        const lx = 26 + i * 16;
        const ly = 7;
        const on = tilted || i < nudgeHeat;
        c.beginPath();
        c.arc(lx, ly, 4.6, 0, Math.PI * 2);
        if (tilted) {
          c.fillStyle = Math.sin(state.time * 28) > 0 ? PAL.tiltRed : '#450a0a';
        } else if (on) {
          c.fillStyle = i === 0 ? '#4ade80' : (i === 1 ? '#fb923c' : PAL.tiltRed);
        } else {
          c.fillStyle = 'rgba(255,255,255,0.12)';
        }
        c.fill();
        c.strokeStyle = 'rgba(255,255,255,0.35)';
        c.lineWidth = 0.9;
        c.stroke();
      }

      // Cooldown underline bar
      if (pl.nudgeCooldown > 0 && !tilted) {
        const frac = clamp(1 - pl.nudgeCooldown / NUDGE_COOLDOWN, 0, 1);
        c.fillStyle = 'rgba(255,255,255,0.18)';
        c.fillRect(20, 16, 44, 2.5);
        c.fillStyle = pl.color;
        c.fillRect(20, 16, 44 * frac, 2.5);
      }

      // Flashing TILT banner across player's zone when tilted!
      if (tilted) {
        const flashOn = Math.sin(state.time * 24) > -0.2;
        if (flashOn) {
          const ty = isTop ? -56 : 56;
          drawRoundRectPath(c, -92, ty - 14, 184, 28, 7);
          c.fillStyle = 'rgba(255, 46, 76, 0.9)';
          c.fill();
          c.fillStyle = PAL.white;
          c.font = `900 13px ${FONT}`;
          c.fillText(`⚡ TILT 死机 ${pl.tiltTimer.toFixed(1)}s ⚡`, 0, ty);
        }
      }

      c.restore();
    }

    function drawChromeRails() {
      // Nearest active ball drives moving specular sheen on all chrome rails!
      const refBall = state.balls[0] || { x: Math.cos(state.time) * 120, y: Math.sin(state.time) * 180 };

      function strokeChromeSeg(seg, width = 6.5) {
        const mx = (seg.x1 + seg.x2) * 0.5;
        const my = (seg.y1 + seg.y2) * 0.5;
        const distToBall = Math.hypot(refBall.x - mx, refBall.y - my);
        const specBoost = clamp(1 - distToBall / 230, 0, 1);

        // Dark steel shadow base
        c.lineCap = 'round';
        c.strokeStyle = PAL.chromeShadow;
        c.lineWidth = width + 2.4;
        c.beginPath();
        c.moveTo(seg.x1, seg.y1);
        c.lineTo(seg.x2, seg.y2);
        c.stroke();

        // Mid chrome body
        c.strokeStyle = seg.kind === 'sling' ? '#e2e8f0' : PAL.chromeMid;
        c.lineWidth = width;
        c.beginPath();
        c.moveTo(seg.x1, seg.y1);
        c.lineTo(seg.x2, seg.y2);
        c.stroke();

        // Moving specular highlight ribbon pulled toward ball!
        const offX = clamp((refBall.x - mx) * 0.012, -1.6, 1.6);
        const offY = clamp((refBall.y - my) * 0.012, -1.6, 1.6);
        c.strokeStyle = specBoost > 0.25
          ? `rgba(255, 255, 255, ${0.5 + specBoost * 0.5})`
          : 'rgba(248, 250, 252, 0.48)';
        c.lineWidth = width * (0.34 + specBoost * 0.24);
        c.beginPath();
        c.moveTo(seg.x1 + offX, seg.y1 + offY);
        c.lineTo(seg.x2 + offX, seg.y2 + offY);
        c.stroke();

        // Colored neon reflection glint when ball is close
        if (specBoost > 0.35) {
          c.strokeStyle = my >= 0
            ? `rgba(255, 60, 172, ${(specBoost - 0.35) * 0.85})`
            : `rgba(255, 210, 63, ${(specBoost - 0.35) * 0.85})`;
          c.lineWidth = width * 0.5;
          c.beginPath();
          c.moveTo(seg.x1 - offX, seg.y1 - offY);
          c.lineTo(seg.x2 - offX, seg.y2 - offY);
          c.stroke();
        }
      }

      for (const seg of baseWalls) {
        if (seg.kind === 'sling') {
          // Animated glowing rubber band on Slingshot Kickers!
          const ownerColor = seg.meta.owner === 1 ? PAL.pink : PAL.gold;
          const flex = seg.meta.flex * 6;
          const mx = (seg.x1 + seg.x2) * 0.5 - seg.nx * flex;
          const my = (seg.y1 + seg.y2) * 0.5 - seg.ny * flex;

          c.save();
          if (seg.meta.flash > 0.05) {
            c.shadowColor = ownerColor;
            c.shadowBlur = 16;
          }
          c.strokeStyle = seg.meta.flash > 0.1 ? PAL.white : ownerColor;
          c.lineWidth = 6.5;
          c.lineCap = 'round';
          c.beginPath();
          c.moveTo(seg.x1, seg.y1);
          c.quadraticCurveTo(mx, my, seg.x2, seg.y2);
          c.stroke();

          // Chrome mounting posts at ends of slingshot rubber
          for (const [px, py] of [[seg.x1, seg.y1], [seg.x2, seg.y2]]) {
            c.fillStyle = PAL.chromeLight;
            c.beginPath();
            c.arc(px, py, 5.2, 0, Math.PI * 2);
            c.fill();
            c.strokeStyle = PAL.chromeDark;
            c.lineWidth = 1.4;
            c.stroke();
          }
          c.restore();
        } else {
          strokeChromeSeg(seg, seg.kind === 'apron' ? 7.5 : 6.2);
        }
      }

      for (const seg of p1ChuteWalls) strokeChromeSeg(seg, 5.4);
      for (const seg of p2ChuteWalls) strokeChromeSeg(seg, 5.4);

      // One-way Flapper Gates (swing open visually while ball launches through!)
      drawOneWayGate(p1ClosedGate, state.p1.gateOpen, PAL.pink);
      drawOneWayGate(p2ClosedGate, state.p2.gateOpen, PAL.gold);
    }

    function drawOneWayGate(seg, isOpen, accentColor) {
      c.save();
      c.translate(seg.x1, seg.y1);
      const baseAng = Math.atan2(seg.y2 - seg.y1, seg.x2 - seg.x1);
      const openRot = isOpen ? -0.62 : 0;
      c.rotate(baseAng + openRot);
      c.strokeStyle = isOpen ? accentColor : PAL.chromeLight;
      c.lineWidth = 3.8;
      c.lineCap = 'round';
      c.setLineDash(isOpen ? [5, 4] : []);
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(seg.len, 0);
      c.stroke();
      c.setLineDash([]);
      c.fillStyle = accentColor;
      c.beginPath();
      c.arc(0, 0, 4.5, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }

    function drawPlungers() {
      // P1 Right Spring Plunger (y = 354..414, x = 242)
      const p1Serving = state.balls.some((b) => b.inPlunger === 1 && !b.launched);
      drawSinglePlunger(242, 354, 1, state.p1, p1Serving, '按 [F] 发射!');

      // P2 Left Spring Plunger (y = -354..-414, x = -242)
      const p2Serving = state.balls.some((b) => b.inPlunger === 2 && !b.launched);
      drawSinglePlunger(-242, -354, -1, state.p2, p2Serving, '按 [O] 发射!');
    }

    function drawSinglePlunger(x, baseY, dirY, pl, isServing, promptText) {
      const idleCompress = isServing ? (6 + Math.sin(state.time * 7) * 3.5) : 0;
      const snapKick = -pl.plungerSnap * 18;
      const tipY = baseY + dirY * (idleCompress + snapKick);
      const endY = baseY + dirY * 58;

      c.save();
      // Coiled chrome spring
      c.strokeStyle = PAL.chromeMid;
      c.lineWidth = 2.4;
      c.beginPath();
      const coils = 7;
      for (let i = 0; i <= coils; i++) {
        const ty = lerp(tipY + dirY * 6, endY, i / coils);
        const sx = x + (i % 2 === 0 ? -9 : 9);
        if (i === 0) c.moveTo(x, tipY + dirY * 4);
        else c.lineTo(sx, ty);
      }
      c.stroke();

      // Central chrome rod
      c.strokeStyle = PAL.chromeLight;
      c.lineWidth = 5;
      c.beginPath();
      c.moveTo(x, tipY);
      c.lineTo(x, endY + dirY * 12);
      c.stroke();

      // Rubber plunger striker head
      c.fillStyle = pl.color;
      drawRoundRectPath(c, x - 13, Math.min(tipY, tipY + dirY * 7), 26, 8, 3);
      c.fill();
      c.strokeStyle = PAL.white;
      c.lineWidth = 1.2;
      c.stroke();

      // Glowing Serve Prompt Pill when waiting for serve
      if (isServing && state.phase === 'play') {
        const pulse = 0.72 + 0.28 * Math.sin(state.time * 8);
        const bx = dirY > 0 ? 132 : -132;
        const by = dirY > 0 ? 314 : -314;
        c.globalAlpha = pulse;
        drawRoundRectPath(c, bx - 58, by - 14, 116, 28, 8);
        c.fillStyle = 'rgba(18, 7, 34, 0.9)';
        c.fill();
        c.strokeStyle = pl.brightColor;
        c.lineWidth = 2;
        c.stroke();

        c.fillStyle = pl.brightColor;
        c.font = `900 13px ${FONT}`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(promptText, bx, by);
      }
      c.restore();
    }

    function drawPopBumpers() {
      for (const bmp of state.bumpers) {
        const sc = 1 + bmp.punch * 0.22;
        c.save();
        c.translate(bmp.x, bmp.y);
        c.scale(sc, sc);

        // Outer neon aura when lit or struck
        if (bmp.lit || bmp.flash > 0.05) {
          const glowR = bmp.r * (1.7 + bmp.flash * 0.6);
          const gg = c.createRadialGradient(0, 0, bmp.r * 0.4, 0, 0, glowR);
          gg.addColorStop(0, bmp.flash > 0.2 ? 'rgba(255,255,255,0.85)' : (bmp.color === PAL.pink ? 'rgba(255,60,172,0.5)' : 'rgba(255,210,63,0.5)'));
          gg.addColorStop(1, 'rgba(26,11,46,0)');
          c.fillStyle = gg;
          c.beginPath();
          c.arc(0, 0, glowR, 0, Math.PI * 2);
          c.fill();
        }

        // 1970s serrated starburst bumper skirt
        drawStar(c, 0, 0, bmp.r + 3.5, bmp.r - 2.5, 12, state.time * 0.5);
        c.fillStyle = bmp.flash > 0.15 ? PAL.white : bmp.accent;
        c.fill();

        // Chrome bezel ring
        c.beginPath();
        c.arc(0, 0, bmp.r - 1.5, 0, Math.PI * 2);
        c.fillStyle = PAL.chromeLight;
        c.fill();
        c.strokeStyle = PAL.chromeDark;
        c.lineWidth = 2;
        c.stroke();

        // Translucent jewel cap
        const capGrad = c.createRadialGradient(-5, -5, 2, 0, 0, bmp.r - 4);
        capGrad.addColorStop(0, PAL.white);
        capGrad.addColorStop(0.45, bmp.color);
        capGrad.addColorStop(1, bmp.color === PAL.pink ? PAL.pinkDeep : PAL.goldDeep);
        c.beginPath();
        c.arc(0, 0, bmp.r - 4.5, 0, Math.PI * 2);
        c.fillStyle = capGrad;
        c.fill();

        // Center star emblem
        drawStar(c, 0, 0, 9.5, 4.2, 5, -Math.PI / 2);
        c.fillStyle = bmp.lit ? PAL.white : 'rgba(255,255,255,0.65)';
        c.fill();

        c.restore();
      }
    }

    function drawDropTargets() {
      for (const tgt of state.targets) {
        c.save();
        c.translate(tgt.x, tgt.y);

        // Recessed playfield slot
        drawRoundRectPath(c, -tgt.hw - 5, -7, (tgt.hw + 5) * 2, 14, 5);
        c.fillStyle = 'rgba(7, 2, 15, 0.85)';
        c.fill();
        c.strokeStyle = 'rgba(255, 210, 63, 0.4)';
        c.lineWidth = 1.2;
        c.stroke();

        // Standing plastic 70s drop-target blade (scales down into slot when hit)
        const upFrac = 1 - tgt.anim;
        if (upFrac > 0.05) {
          c.scale(1, upFrac);
          const col = tgt.idx === 1 ? PAL.gold : PAL.pink;
          if (tgt.flash > 0.05) {
            c.shadowColor = PAL.white;
            c.shadowBlur = 14;
          }
          drawRoundRectPath(c, -tgt.hw - 3, -6, (tgt.hw + 3) * 2, 12, 5);
          c.fillStyle = tgt.flash > 0.2 ? PAL.white : col;
          c.fill();
          c.strokeStyle = PAL.white;
          c.lineWidth = 1.8;
          c.stroke();

          c.fillStyle = tgt.idx === 1 ? PAL.deepPurple : PAL.white;
          c.font = `900 10px ${DISPLAY_FONT}`;
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.fillText(tgt.symbol, 0, 0.5);
        }
        c.restore();
      }
    }

    function drawFlippers() {
      const refBall = state.balls[0] || { x: 0, y: 0 };

      for (const f of state.flippers) {
        const pl = f.owner === 1 ? state.p1 : state.p2;
        const tilted = pl.tiltTimer > 0;

        c.save();
        c.translate(f.px, f.py);
        c.rotate(f.angle);

        if (f.flash > 0.05) {
          c.shadowColor = pl.brightColor;
          c.shadowBlur = 18;
        }

        // Tapered pinball bat silhouette (r0 = 9.5 at pivot -> r1 = 6.8 at tip)
        const r0 = 9.5;
        const r1 = 6.8;
        c.beginPath();
        c.arc(0, 0, r0, Math.PI * 0.5, Math.PI * 1.5);
        c.lineTo(f.len, -r1);
        c.arc(f.len, 0, r1, -Math.PI * 0.5, Math.PI * 0.5);
        c.closePath();

        // Colored rubber outer sleeve
        c.fillStyle = tilted ? '#64748b' : (f.flash > 0.2 ? PAL.white : pl.color);
        c.fill();

        // Inner brushed chrome spine with ball-tracking specular!
        const distB = Math.hypot(refBall.x - f.px, refBall.y - f.py);
        const spec = clamp(1 - distB / 220, 0.2, 1);
        const batGrad = c.createLinearGradient(0, -r0, f.len, r0);
        batGrad.addColorStop(0, PAL.chromeLight);
        batGrad.addColorStop(0.5, `rgba(255,255,255,${0.55 + spec * 0.45})`);
        batGrad.addColorStop(1, PAL.chromeMid);

        c.beginPath();
        c.arc(0, 0, r0 - 2.6, Math.PI * 0.5, Math.PI * 1.5);
        c.lineTo(f.len, -(r1 - 2.2));
        c.arc(f.len, 0, r1 - 2.2, -Math.PI * 0.5, Math.PI * 0.5);
        c.closePath();
        c.fillStyle = tilted ? '#334155' : batGrad;
        c.fill();

        // Pivot chrome bolt
        c.beginPath();
        c.arc(0, 0, 4.2, 0, Math.PI * 2);
        c.fillStyle = tilted ? PAL.tiltRed : pl.color;
        c.fill();
        c.strokeStyle = PAL.white;
        c.lineWidth = 1.2;
        c.stroke();

        c.restore();

        // Electrical short-circuit visual flash on tilted flippers (zero RNG/state mutation in render!)
        if (tilted && Math.sin(state.time * 42 + f.px) > 0.35) {
          c.fillStyle = PAL.tiltRed;
          c.beginPath();
          c.arc(f.px + Math.sin(state.time * 91) * 18, f.py, 2.4, 0, Math.PI * 2);
          c.fill();
        }
      }
    }

    function drawBalls() {
      for (let bi = 0; bi < state.balls.length; bi++) {
        const b = state.balls[bi];
        const bx = ctx.smoothNet && bi === 0 ? ctx.smoothNet('ball_x', b.x, 14, 240) : b.x;
        const by = ctx.smoothNet && bi === 0 ? ctx.smoothNet('ball_y', b.y, 14, 240) : b.y;
        // 1. Glowing Neon Comet Trail
        if (b.trail.length > 1) {
          for (let i = 1; i < b.trail.length; i++) {
            const p0 = b.trail[i - 1];
            const p1 = b.trail[i];
            const frac = i / b.trail.length;
            c.strokeStyle = b.hotTimer > 0.05 ? b.hotColor : '#c4b5fd';
            c.globalAlpha = frac * (b.hotTimer > 0.05 ? 0.62 : 0.36);
            c.lineWidth = BALL_R * 1.55 * frac;
            c.lineCap = 'round';
            c.beginPath();
            c.moveTo(p0.x, p0.y);
            c.lineTo(p1.x, p1.y);
            c.stroke();
          }
          c.globalAlpha = 1;
        }

        // 2. Drop Shadow on Playfield
        c.fillStyle = 'rgba(5, 2, 12, 0.52)';
        c.beginPath();
        c.arc(bx + 3.2, by + 4.2, BALL_R, 0, Math.PI * 2);
        c.fill();

        // 3. Hot Halo when supercharged
        if (b.hotTimer > 0.05) {
          const hg = c.createRadialGradient(bx, by, BALL_R * 0.6, bx, by, BALL_R * 2.1);
          hg.addColorStop(0, b.hotColor === PAL.pink ? 'rgba(255,60,172,0.55)' : 'rgba(255,210,63,0.55)');
          hg.addColorStop(1, 'rgba(26,11,46,0)');
          c.fillStyle = hg;
          c.beginPath();
          c.arc(bx, by, BALL_R * 2.1, 0, Math.PI * 2);
          c.fill();
        }

        // 4. Mirror-Chrome Steel Sphere with Dynamic Velocity Specular
        const glx = bx - 3.6 + clamp(b.vx * 0.0025, -2.5, 2.5);
        const gly = by - 3.8 + clamp(b.vy * 0.0025, -2.5, 2.5);
        const bg = c.createRadialGradient(glx, gly, 1.4, bx, by, BALL_R);
        bg.addColorStop(0, '#ffffff');
        bg.addColorStop(0.32, '#e2e8f0');
        bg.addColorStop(0.7, '#94a3b8');
        bg.addColorStop(0.92, '#334155');
        bg.addColorStop(1, '#cbd5e1');

        c.beginPath();
        c.arc(bx, by, BALL_R, 0, Math.PI * 2);
        c.fillStyle = bg;
        c.fill();

        // Secondary neon playfield reflection rim on the chrome ball
        c.strokeStyle = by >= 0 ? 'rgba(255, 126, 226, 0.55)' : 'rgba(255, 240, 153, 0.55)';
        c.lineWidth = 1.2;
        c.stroke();

        // Pinpoint white highlight
        c.fillStyle = PAL.white;
        c.beginPath();
        c.arc(glx - 0.5, gly - 0.5, 2.6, 0, Math.PI * 2);
        c.fill();
      }
    }

    function drawTableEffects() {
      // Shock rings
      for (const sr of shockRings) {
        const t = 1 - sr.life / sr.maxLife;
        const r = lerp(sr.r0, sr.r1, t);
        c.save();
        c.globalAlpha = (1 - t) * 0.85;
        c.strokeStyle = sr.color;
        c.lineWidth = 3.2 * (1 - t * 0.6);
        c.beginPath();
        c.arc(sr.lx, sr.ly, r, 0, Math.PI * 2);
        c.stroke();
        c.restore();
      }

      // Sparks
      for (const p of particles) {
        const alpha = clamp(p.life / p.maxLife, 0, 1);
        c.save();
        c.globalAlpha = alpha;
        c.fillStyle = p.color;
        c.beginPath();
        c.arc(p.lx, p.ly, p.r, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }

      // Bold Chinese callouts (drawn upright in screen space from logical anchors)
      for (const co of callouts) {
        const alpha = clamp(co.life / Math.min(0.32, co.maxLife), 0, 1);
        const pop = co.life > co.maxLife - 0.1 ? lerp(1.25, 1.0, (co.maxLife - co.life) / 0.1) : 1.0;
        c.save();
        c.translate(co.lx, co.ly);
        c.scale(co.scale * pop, co.scale * pop);
        c.globalAlpha = alpha;
        c.font = `900 18px ${FONT}`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.lineJoin = 'round';
        c.lineWidth = 5;
        c.strokeStyle = '#120622';
        c.strokeText(co.text, 0, 0);
        c.fillStyle = co.color;
        c.fillText(co.text, 0, 0);
        c.restore();
      }
    }

    // ---- 1970s Illuminated Backglass Side Wings (on landscape / wide viewports) ----
    function drawSideBackglassWings() {
      if (layout.sideSpace < 126) return;

      const wingW = clamp(layout.sideSpace - 28, 112, 210);
      const wingH = Math.min(350, H - FOOTER_H - 96);
      if (wingH < 210) return;

      const leftX = (layout.sideSpace - wingW) * 0.5 + 4;
      const rightX = W - layout.sideSpace + (layout.sideSpace - wingW) * 0.5 - 4;
      // Keep right wing well below top-right y = 56 custom score pill!
      const wingY = Math.max(66, layout.cy - wingH * 0.5);

      drawSingleBackglassWing(leftX, wingY, wingW, wingH, state.p2, 'P2 上台 · 太阳金', 'J / L 挡板', 'I 推台 · O 发射');
      drawSingleBackglassWing(rightX, wingY, wingW, wingH, state.p1, 'P1 下台 · 霓虹粉', 'A / D 挡板', 'W 推台 · F 发射');
    }

    function drawSingleBackglassWing(x, y, w, h, pl, title, ctrl1, ctrl2) {
      const tilted = pl.tiltTimer > 0;
      c.save();

      // Art-deco backglass frame
      drawRoundRectPath(c, x, y, w, h, 16);
      const bg = c.createLinearGradient(x, y, x, y + h);
      bg.addColorStop(0, 'rgba(38, 15, 68, 0.88)');
      bg.addColorStop(1, 'rgba(15, 6, 30, 0.92)');
      c.fillStyle = bg;
      c.fill();

      c.strokeStyle = tilted ? PAL.tiltRed : pl.color;
      c.lineWidth = 2.4;
      c.stroke();

      drawRoundRectPath(c, x + 6, y + 6, w - 12, h - 12, 12);
      c.strokeStyle = 'rgba(255, 255, 255, 0.16)';
      c.lineWidth = 1;
      c.stroke();

      const cx = x + w * 0.5;
      c.textAlign = 'center';
      c.textBaseline = 'middle';

      // Header title
      c.fillStyle = pl.brightColor;
      c.font = `900 ${w < 145 ? 12 : 14}px ${FONT}`;
      c.fillText(title, cx, y + 26);

      // Mechanical EM Drum Score Window
      const rw = Math.min(w - 26, 134);
      const rh = 64;
      const rx = cx - rw * 0.5;
      const ry = y + 48;
      drawRoundRectPath(c, rx, ry, rw, rh, 10);
      c.fillStyle = '#090312';
      c.fill();
      c.strokeStyle = PAL.chromeMid;
      c.lineWidth = 2;
      c.stroke();

      // Cream drum paper slots (tens & ones)
      const slotW = (rw - 22) * 0.5;
      for (let d = 0; d < 2; d++) {
        const sx = rx + 8 + d * (slotW + 6);
        drawRoundRectPath(c, sx, ry + 7, slotW, rh - 14, 5);
        c.fillStyle = pl.scoreFlash > 0.1 ? pl.brightColor : PAL.cream;
        c.fill();
      }
      const dispNum = Math.round(pl.reelPos);
      const tens = Math.floor(dispNum / 10) % 10;
      const ones = dispNum % 10;
      c.fillStyle = '#1a0b2e';
      c.font = `900 34px ${MONO_FONT}`;
      c.fillText(String(tens), rx + 8 + slotW * 0.5, ry + rh * 0.5 + 1);
      c.fillText(String(ones), rx + 14 + slotW * 1.5, ry + rh * 0.5 + 1);

      // Target goal sub-label
      c.fillStyle = 'rgba(255, 255, 255, 0.65)';
      c.font = `700 11px ${FONT}`;
      c.fillText(`目标: 先得 ${getTargetScore()} 分`, cx, ry + rh + 18);

      // TILT Lamp Meter
      const ty = ry + rh + 46;
      c.fillStyle = tilted ? PAL.tiltRed : 'rgba(255,255,255,0.78)';
      c.font = `800 11px ${FONT}`;
      c.fillText(tilted ? `⚡ TILT 死机 ${pl.tiltTimer.toFixed(1)}s` : '推台警报 (6秒3次=TILT)', cx, ty);

      for (let i = 0; i < 3; i++) {
        const lx = cx + (i - 1) * 28;
        const ly = ty + 22;
        const on = tilted || i < pl.nudgeTimes.length;
        c.beginPath();
        c.arc(lx, ly, 7.5, 0, Math.PI * 2);
        c.fillStyle = tilted
          ? PAL.tiltRed
          : (on ? (i === 0 ? '#4ade80' : (i === 1 ? '#fb923c' : PAL.tiltRed)) : 'rgba(255,255,255,0.1)');
        c.fill();
        c.strokeStyle = 'rgba(255,255,255,0.4)';
        c.lineWidth = 1.2;
        c.stroke();
      }

      // Live player stats
      const sy = ty + 52;
      c.fillStyle = 'rgba(255,255,255,0.72)';
      c.font = `700 11px ${FONT}`;
      c.fillText(`强力扣杀: ${pl.powerShots}  ·  多球: ${pl.multiballs}`, cx, sy);

      // Key legend footer inside wing
      if (h >= 270) {
        drawRoundRectPath(c, x + 12, y + h - 54, w - 24, 40, 8);
        c.fillStyle = 'rgba(255,255,255,0.06)';
        c.fill();
        c.fillStyle = pl.brightColor;
        c.font = `800 11px ${FONT}`;
        c.fillText(ctrl1, cx, y + h - 41);
        c.fillStyle = 'rgba(255,255,255,0.8)';
        c.fillText(ctrl2, cx, y + h - 24);
      }

      c.restore();
    }

    // ---- Non-blocking "玩法速览" Card (First Load ~3.5s, Any Key Dismisses) ----
    function drawHowToCard() {
      if (howToCard.alpha <= 0.01 || state.phase === 'matchover') return;

      const u = clamp(Math.min(W / 900, H / 700), 0.78, 1.08);
      const cw = Math.min(W - 28, Math.round(520 * u));
      const ch = Math.round(168 * u);
      const cx = (W - cw) * 0.5;
      const cy = clamp(layout.cy - ch * 0.5, 60, H - FOOTER_H - ch - 12);

      c.save();
      c.globalAlpha = howToCard.alpha * 0.95;

      c.shadowColor = 'rgba(0, 0, 0, 0.65)';
      c.shadowBlur = 24;
      drawRoundRectPath(c, cx, cy, cw, ch, 14);
      c.fillStyle = 'rgba(20, 8, 38, 0.92)';
      c.fill();
      c.shadowColor = 'transparent';

      c.strokeStyle = PAL.gold;
      c.lineWidth = 2.2;
      c.stroke();

      // Mini diagram on left (vertically mirrored pinball table icon!)
      const dw = Math.round(94 * u);
      const dx = cx + Math.round(14 * u);
      const dy = cy + Math.round(14 * u);
      const dh = ch - Math.round(28 * u);

      drawRoundRectPath(c, dx, dy, dw, dh, 8);
      c.fillStyle = '#120622';
      c.fill();
      c.strokeStyle = 'rgba(255, 210, 63, 0.45)';
      c.lineWidth = 1.4;
      c.stroke();

      const midX = dx + dw * 0.5;
      const midY = dy + dh * 0.5;
      // Top P2 gold flippers (inverted)
      c.strokeStyle = PAL.gold;
      c.lineWidth = 3.5;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(midX - 28 * u, dy + 22 * u);
      c.lineTo(midX - 8 * u, dy + 30 * u);
      c.moveTo(midX + 28 * u, dy + 22 * u);
      c.lineTo(midX + 8 * u, dy + 30 * u);
      c.stroke();

      // Bottom P1 pink flippers
      c.strokeStyle = PAL.pink;
      c.beginPath();
      c.moveTo(midX - 28 * u, dy + dh - 22 * u);
      c.lineTo(midX - 8 * u, dy + dh - 30 * u);
      c.moveTo(midX + 28 * u, dy + dh - 22 * u);
      c.lineTo(midX + 8 * u, dy + dh - 30 * u);
      c.stroke();

      // Center pop bumpers & silver ball arrow shooting up into P2 drain
      for (const [bx, by, col] of [[-16, -12, PAL.gold], [16, -12, PAL.pink], [0, 8, PAL.goldBright]]) {
        c.fillStyle = col;
        c.beginPath();
        c.arc(midX + bx * u, midY + by * u, 5 * u, 0, Math.PI * 2);
        c.fill();
      }
      c.strokeStyle = 'rgba(255,255,255,0.75)';
      c.lineWidth = 1.6;
      c.setLineDash([3, 3]);
      c.beginPath();
      c.moveTo(midX - 6 * u, dy + dh - 32 * u);
      c.lineTo(midX, dy + 10 * u);
      c.stroke();
      c.setLineDash([]);
      c.fillStyle = PAL.white;
      c.beginPath();
      c.arc(midX - 2 * u, midY - 18 * u, 4.2 * u, 0, Math.PI * 2);
      c.fill();

      // 4 concise instruction lines
      const tx = dx + dw + Math.round(14 * u);
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillStyle = PAL.goldBright;
      c.font = `900 ${Math.round(16 * u)}px ${FONT}`;
      c.fillText('玩法速览 · 面对面镜像弹珠台', tx, cy + Math.round(24 * u));

      const lines = [
        ['① 上下对开挡板! 把银球轰进对手底线出口得 1 分', PAL.white],
        ['② A/D (P1) 与 J/L (P2) 挥拍: 拍尖晚击=高速斜线狙击', PAL.pinkBright],
        ['③ 撞落中央 3 枚星靶 → 释放【双球狂潮 MULTIBALL】!', PAL.goldBright],
        ['④ W / I 猛推台面救球，6秒内连推3次 = TILT 挡板死机2秒!', '#fca5a5'],
      ];
      let fsz = Math.round(12.5 * u);
      c.font = `700 ${fsz}px ${FONT}`;
      const maxTextW = cx + cw - Math.round(12 * u) - tx;
      for (const [str] of lines) {
        while (c.measureText(str).width > maxTextW && fsz > 9) {
          fsz -= 0.5;
          c.font = `700 ${fsz}px ${FONT}`;
        }
      }
      lines.forEach(([str, col], idx) => {
        c.fillStyle = col;
        c.fillText(str, tx, cy + Math.round((54 + idx * 25) * u));
      });

      c.textAlign = 'right';
      c.fillStyle = 'rgba(255, 255, 255, 0.55)';
      c.font = `600 ${Math.round(10 * u)}px ${FONT}`;
      c.fillText('按任意键立即开球 · 不阻挡操作', cx + cw - Math.round(12 * u), cy + ch - Math.round(11 * u));

      // Countdown progress bar
      if (!howToCard.dismissed) {
        const frac = clamp(howToCard.timer / 3.6, 0, 1);
        c.fillStyle = PAL.pink;
        c.fillRect(cx + 12, cy + ch - 3.5, (cw - 24) * frac, 2.2);
      }

      c.restore();
    }

    // ---- Slim Persistent Controls / Rule Strip at Bottom Edge ----
    function drawFooterStrip() {
      c.save();
      c.fillStyle = 'rgba(11, 4, 22, 0.88)';
      c.fillRect(0, H - FOOTER_H, W, FOOTER_H);
      c.strokeStyle = 'rgba(255, 60, 172, 0.4)';
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(0, H - FOOTER_H + 0.5);
      c.lineTo(W, H - FOOTER_H + 0.5);
      c.stroke();

      const label = 'P1(下): A/D左右挡板 · W推台 · F发射 ｜ P2(上): J/L挡板 · I推台 · O发射 ｜ 3靶=双球 · 6秒3推=TILT死机';
      let fsz = 12;
      c.font = `700 ${fsz}px ${FONT}`;
      while (c.measureText(label).width > W - 20 && fsz > 9) {
        fsz -= 0.5;
        c.font = `700 ${fsz}px ${FONT}`;
      }
      c.fillStyle = 'rgba(254, 243, 199, 0.88)';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(label, W * 0.5, H - FOOTER_H * 0.5);
      c.restore();
    }

    // ---- Match-Over Screen with Per-Player Pinball Stats & Rematch Button ----
    function drawMatchOverOverlay() {
      if (state.phase !== 'matchover') return;

      c.save();
      c.fillStyle = 'rgba(11, 4, 22, 0.72)';
      c.fillRect(0, 0, W, H);

      const cw = Math.min(448, W - 32);
      const ch = 318;
      const cx = (W - cw) * 0.5;
      const cy = (H - FOOTER_H - ch) * 0.5;
      const winPl = state.winner === 1 ? state.p1 : state.p2;

      c.shadowColor = 'rgba(0, 0, 0, 0.65)';
      c.shadowBlur = 32;
      drawRoundRectPath(c, cx, cy, cw, ch, 18);
      const cardGrad = c.createLinearGradient(cx, cy, cx, cy + ch);
      cardGrad.addColorStop(0, '#271046');
      cardGrad.addColorStop(1, '#130624');
      c.fillStyle = cardGrad;
      c.fill();
      c.shadowColor = 'transparent';

      c.strokeStyle = winPl.color;
      c.lineWidth = 3;
      c.stroke();

      drawRoundRectPath(c, cx + 8, cy + 8, cw - 16, ch - 16, 13);
      c.strokeStyle = 'rgba(255, 210, 63, 0.35)';
      c.lineWidth = 1.2;
      c.stroke();

      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = PAL.gold;
      c.font = `900 12px ${DISPLAY_FONT}`;
      c.fillText('★ PINBALL WIZARD · 1977 弹珠台霸主 ★', W * 0.5, cy + 32);

      c.fillStyle = winPl.brightColor;
      c.font = `900 24px ${FONT}`;
      c.fillText(`${winPl.name} 赢得对决!`, W * 0.5, cy + 68);

      c.fillStyle = PAL.white;
      c.font = `900 38px ${MONO_FONT}`;
      c.fillText(`P1  ${state.p1.score} : ${state.p2.score}  P2`, W * 0.5, cy + 114);

      // Per-player stats table
      drawRoundRectPath(c, cx + 22, cy + 144, cw - 44, 88, 10);
      c.fillStyle = 'rgba(9, 3, 18, 0.68)';
      c.fill();
      c.strokeStyle = 'rgba(255, 255, 255, 0.14)';
      c.lineWidth = 1;
      c.stroke();

      c.font = `700 12px ${FONT}`;
      c.fillStyle = PAL.pinkBright;
      c.fillText(
        `P1 强力扣杀 ${state.p1.powerShots} 次 · 触发多球 ${state.p1.multiballs} 次 · 推台 ${state.p1.nudges} (TILT ${state.p1.tilts})`,
        W * 0.5,
        cy + 170
      );
      c.fillStyle = PAL.goldBright;
      c.fillText(
        `P2 强力扣杀 ${state.p2.powerShots} 次 · 触发多球 ${state.p2.multiballs} 次 · 推台 ${state.p2.nudges} (TILT ${state.p2.tilts})`,
        W * 0.5,
        cy + 196
      );
      c.fillStyle = 'rgba(255, 255, 255, 0.58)';
      c.font = `600 11px ${FONT}`;
      c.fillText(`共激战 ${state.round} 个发球局 · 先得 ${getTargetScore()} 分制`, W * 0.5, cy + 219);

      // Clickable "再来一局" button
      const bw = 216;
      const bh = 46;
      const bx = W * 0.5 - bw * 0.5;
      const by = cy + ch - 64;
      rematchRect = { x: bx, y: by, w: bw, h: bh };

      drawRoundRectPath(c, bx, by, bw, bh, 11);
      c.fillStyle = winPl.color;
      c.fill();
      c.strokeStyle = PAL.white;
      c.lineWidth = 1.8;
      c.stroke();

      c.fillStyle = state.winner === 2 ? '#1a0b2e' : PAL.white;
      c.font = `900 15px ${FONT}`;
      c.fillText('再来一局 (空格 / 回车)', W * 0.5, by + bh * 0.5);

      c.restore();
    }

    function render() {
      if (ctx.isHeadlessFastForward?.()) return;
      ensureBackdropCache();

      c.save();
      const shakeX = state.shake > 0.1 ? Math.sin(state.time * 97) * 0.5 * state.shake : 0;
      const shakeY = state.shake > 0.1 ? Math.cos(state.time * 131) * 0.5 * state.shake : 0;

      // Draw pre-rendered 1970s room & airbrushed cabinet base
      c.drawImage(
        bgCanvas,
        shakeX + state.tableNudgeX * 0.45,
        shakeY + state.tableNudgeY * 0.45,
        W,
        H
      );

      // Side backglass score wings on wide screens
      drawSideBackglassWings();

      // Enter logical pinball playfield space
      c.save();
      c.translate(
        layout.cx + shakeX + state.tableNudgeX,
        layout.cy + shakeY + state.tableNudgeY
      );
      c.scale(layout.scale, layout.scale);

      drawPlayfieldInserts();
      drawChromeRails();
      drawPlungers();
      drawDropTargets();
      drawPopBumpers();
      drawFlippers();
      drawBalls();
      drawTableEffects();

      c.restore();

      drawHowToCard();
      drawFooterStrip();
      drawMatchOverOverlay();
      c.restore();
    }

    // ---- Input Handling (ONLY 5 allowed keys per player via ctx.onKey) ----
    const PREVENT_CODES = new Set(['Space', 'Enter', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

    ctx.onKey((e) => {
      if (PREVENT_CODES.has(e.code)) e.preventDefault();
      heldKeys.add(e.code);
      if (e.repeat) return;

      if (!howToCard.dismissed) {
        howToCard.dismissed = true;
      }

      if (!state) return;

      if (state.phase === 'matchover') {
        if (e.code === 'Space' || e.code === 'Enter') {
          resetMatch();
        }
        return;
      }

      // P1 discrete controls: W = nudge, F = launch (A/D flippers read from heldKeys)
      if (e.code === 'KeyW') triggerNudge(1);
      else if (e.code === 'KeyF') triggerLaunch(1);

      // P2 discrete controls: ArrowUp (I) = nudge, Enter (O) = launch (ArrowLeft/Right J/L flippers read from heldKeys)
      if (e.code === 'ArrowUp') triggerNudge(2);
      else if (e.code === 'Enter') triggerLaunch(2);
    }, 'keydown');

    ctx.onKey((e) => {
      heldKeys.delete(e.code);
    }, 'keyup');

    const onPointerDown = (e) => {
      if (!howToCard.dismissed) {
        howToCard.dismissed = true;
      }
      if (!state || state.phase !== 'matchover') return;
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
      dpr = sz.dpr || 1;
      computeLayout();
    });

    computeLayout();
    resetMatch();

    ctx.raf((dt) => {
      update(dt);
      render();
    });

    return {
      destroy() {
        heldKeys.clear();
        bgCanvas = null;
      },
      restart() {
        resetMatch();
      },
    };
  },
};
