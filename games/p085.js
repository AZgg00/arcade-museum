// p085 - 雪球滚滚·堆雪人大战 (Snowball Roll Showdown)
// Visual Style: 粉彩低多边形雪原 (几何与极简 / Pastel Low-Poly Snowfield)
// Palette: ['#eef6fb', '#7dd3fc', '#f472b6']

export default {
  id: 'p085',
  mount(container, ctx) {
    const { clamp, lerp, dist, createSeededRng, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;

    const PAL = {
      snowBase: '#eef6fb',
      snowBright: '#f9fdff',
      snowMid: '#e1f0fa',
      snowShade: '#cbe4f6',
      snowDeep: '#b6d8f2',
      skyIce: '#7dd3fc',
      skyDeep: '#0284c7',
      skySoft: '#bae6fd',
      pink: '#f472b6',
      pinkBright: '#f9a8d4',
      pinkDeep: '#db2777',
      pinkPale: '#fce7f3',
      mint: '#2dd4bf',
      mintBright: '#99f6e4',
      mintDeep: '#0d9488',
      meadowA: '#74c69d',
      meadowB: '#85d6ac',
      meadowC: '#63b58c',
      meadowD: '#95e0b8',
      meadowDark: '#4d9a74',
      timberLight: '#c09a75',
      timberMid: '#9c7754',
      timberDark: '#6e5036',
      carrot: '#fb923c',
      carrotDeep: '#ea580c',
      gold: '#f59e0b',
      goldBright: '#fbbf24',
      emerald: '#10b981',
      ink: '#1e293b',
      inkSoft: '#475569',
      white: '#ffffff',
    };

    const DEFAULT_TARGET = 3;
    function getTargetScore() {
      const cfg = ctx.getCustomScoreConfig?.();
      return cfg && cfg.targetScore > 0 ? cfg.targetScore : DEFAULT_TARGET;
    }

    // Logical arena & 50x30 snow grid
    const WORLD_W = 1000;
    const WORLD_H = 600;
    const GRID_COLS = 50;
    const GRID_ROWS = 30;
    const CELL = 20; // 50 * 20 = 1000, 30 * 20 = 600

    // Ball size tiers (mass = r * r)
    // Tier 0: 雪团 (r < 14), Tier 1: 小 (14..23), Tier 2: 中 (23..33), Tier 3: 大 (33..46)
    const R_MIN = 9.5;
    const R_SMALL = 14.0;
    const R_MED = 23.5;
    const R_LARGE = 34.0;
    const R_MAX = 46.0;
    const PICKUP_MAX_R = R_MED; // Small balls (and tiny clumps) can be hugged/carried!

    const MASS_MIN = R_MIN * R_MIN;
    const MASS_SMALL = R_SMALL * R_SMALL;
    const MASS_MED = R_MED * R_MED;
    const MASS_LARGE = R_LARGE * R_LARGE;
    const MASS_MAX = R_MAX * R_MAX;
    const MASS_PER_SNOW_CELL = 14.2;

    const TIER_NAMES = ['雪团', '小', '中', '大'];
    const TIER_COLORS = ['#94a3b8', PAL.emerald, PAL.skyDeep, PAL.gold];
    const TIER_GLOWS = ['#e2e8f0', '#6ee7b7', '#7dd3fc', '#fde68a'];

    const BASE_SPEED = 246;
    const SPEED_RADIUS_K = 0.031;
    const PLAYER_R = 15;
    const BASE_PAD_R = 44;
    const P1_BASE_POS = { x: 132, y: 300 };
    const P2_BASE_POS = { x: 868, y: 300 };
    const ROUND_DURATION = 90;
    const FIXED_DT = 1 / 60;
    const MAX_LOOSE_BALLS = 11;

    const heldKeys = new Set();
    let rematchRect = { x: 0, y: 0, w: 0, h: 0 };
    let firstLoadTutorialTimer = 3.6;
    let ballIdSeq = 1;
    let physAcc = 0;

    // Viewport mapping
    const viewMap = { ox: 0, oy: 0, scale: 1 };
    function computeViewMap() {
      const topPad = 60;
      const botPad = 32;
      const sidePad = Math.max(16, W * 0.025);
      const availW = Math.max(200, W - sidePad * 2);
      const availH = Math.max(160, H - topPad - botPad);
      viewMap.scale = Math.min(availW / WORLD_W, availH / WORLD_H);
      viewMap.ox = (W - WORLD_W * viewMap.scale) / 2;
      viewMap.oy = topPad + (availH - WORLD_H * viewMap.scale) / 2;
    }
    function toSX(lx) { return viewMap.ox + lx * viewMap.scale; }
    function toSY(ly) { return viewMap.oy + ly * viewMap.scale; }

    // Pre-baked offscreen low-poly textures (100% procedural, cached across rollback replicas!)
    const _texCache = (globalThis.__ARCADE_TEX_CACHE ||= {});
    let meadowCanvas = _texCache.p085_meadow || null;
    let snowFullCanvas = _texCache.p085_snow || null;
    if (!meadowCanvas) {
      meadowCanvas = document.createElement('canvas');
      meadowCanvas.width = WORLD_W;
      meadowCanvas.height = WORLD_H;
    }
    if (!snowFullCanvas) {
      snowFullCanvas = document.createElement('canvas');
      snowFullCanvas.width = WORLD_W;
      snowFullCanvas.height = WORLD_H;
    }

    let outerPines = [];
    let outerFacets = [];
    let snowflakes = [];
    let particles = [];
    let callouts = [];
    let shockRings = [];

    const snowGrid = new Float32Array(GRID_COLS * GRID_ROWS);
    const snowRegenDelay = new Float32Array(GRID_COLS * GRID_ROWS);

    function bakeLowPolyArenaTextures() {
      if (_texCache.p085_meadow && _texCache.p085_snow && _texCache.p085_pines && _texCache.p085_facets) {
        outerPines = _texCache.p085_pines;
        outerFacets = _texCache.p085_facets;
        return;
      }
      const rng = createSeededRng(20850193);
      // Build jittered vertex grid (GRID_COLS+1) x (GRID_ROWS+1)
      const vx = new Float32Array((GRID_COLS + 1) * (GRID_ROWS + 1));
      const vy = new Float32Array((GRID_COLS + 1) * (GRID_ROWS + 1));
      for (let gy = 0; gy <= GRID_ROWS; gy++) {
        for (let gx = 0; gx <= GRID_COLS; gx++) {
          const idx = gy * (GRID_COLS + 1) + gx;
          const jx = (gx === 0 || gx === GRID_COLS) ? 0 : (rng() - 0.5) * 8.4;
          const jy = (gy === 0 || gy === GRID_ROWS) ? 0 : (rng() - 0.5) * 8.4;
          vx[idx] = gx * CELL + jx;
          vy[idx] = gy * CELL + jy;
        }
      }

      const mc = meadowCanvas.getContext('2d');
      const sc = snowFullCanvas.getContext('2d');
      const meadowPalette = [PAL.meadowA, PAL.meadowB, PAL.meadowC, PAL.meadowD, '#6bc095'];
      const snowPalette = [PAL.snowBright, PAL.snowBase, PAL.snowMid, '#e7f3fc', PAL.snowShade];

      const fillTri = (g, x1, y1, x2, y2, x3, y3, fill, stroke) => {
        g.beginPath();
        g.moveTo(x1, y1);
        g.lineTo(x2, y2);
        g.lineTo(x3, y3);
        g.closePath();
        g.fillStyle = fill;
        g.fill();
        g.strokeStyle = stroke;
        g.lineWidth = 0.65;
        g.stroke();
      };

      for (let gy = 0; gy < GRID_ROWS; gy++) {
        for (let gx = 0; gx < GRID_COLS; gx++) {
          const i00 = gy * (GRID_COLS + 1) + gx;
          const i10 = i00 + 1;
          const i01 = i00 + (GRID_COLS + 1);
          const i11 = i01 + 1;

          // Subtle directional shading wave across field
          const wave = Math.sin(gx * 0.22 + gy * 0.17) * 0.5 + 0.5;
          const mIdxA = Math.floor((wave * 0.6 + rng() * 0.4) * meadowPalette.length) % meadowPalette.length;
          const mIdxB = (mIdxA + 1 + Math.floor(rng() * 2)) % meadowPalette.length;

          const sIdxA = Math.floor((wave * 0.55 + rng() * 0.45) * snowPalette.length) % snowPalette.length;
          const sIdxB = Math.min(snowPalette.length - 1, Math.floor((wave * 0.4 + rng() * 0.6) * snowPalette.length));

          if ((gx + gy) % 2 === 0) {
            fillTri(mc, vx[i00], vy[i00], vx[i10], vy[i10], vx[i11], vy[i11], meadowPalette[mIdxA], 'rgba(77,154,116,0.22)');
            fillTri(mc, vx[i00], vy[i00], vx[i11], vy[i11], vx[i01], vy[i01], meadowPalette[mIdxB], 'rgba(77,154,116,0.22)');

            fillTri(sc, vx[i00], vy[i00], vx[i10], vy[i10], vx[i11], vy[i11], snowPalette[sIdxA], 'rgba(186,230,253,0.45)');
            fillTri(sc, vx[i00], vy[i00], vx[i11], vy[i11], vx[i01], vy[i01], snowPalette[sIdxB], 'rgba(186,230,253,0.45)');
          } else {
            fillTri(mc, vx[i00], vy[i00], vx[i10], vy[i10], vx[i01], vy[i01], meadowPalette[mIdxA], 'rgba(77,154,116,0.22)');
            fillTri(mc, vx[i10], vy[i10], vx[i11], vy[i11], vx[i01], vy[i01], meadowPalette[mIdxB], 'rgba(77,154,116,0.22)');

            fillTri(sc, vx[i00], vy[i00], vx[i10], vy[i10], vx[i01], vy[i01], snowPalette[sIdxA], 'rgba(186,230,253,0.45)');
            fillTri(sc, vx[i10], vy[i10], vx[i11], vy[i11], vx[i01], vy[i01], snowPalette[sIdxB], 'rgba(186,230,253,0.45)');
          }

          // Cute low-poly grass tufts / tiny wildflowers on bare meadow
          if (rng() < 0.24) {
            const tx = gx * CELL + 5 + rng() * 10;
            const ty = gy * CELL + 6 + rng() * 10;
            mc.fillStyle = rng() < 0.16 ? '#fef08a' : PAL.meadowDark;
            mc.beginPath();
            mc.moveTo(tx - 2.5, ty + 2);
            mc.lineTo(tx, ty - 3.2);
            mc.lineTo(tx + 2.5, ty + 2);
            mc.closePath();
            mc.fill();
          }

          // Subtle crystalline snow sparkles on pristine snow
          if (rng() < 0.2) {
            const sx = gx * CELL + 4 + rng() * 12;
            const sy = gy * CELL + 4 + rng() * 12;
            sc.fillStyle = 'rgba(255, 255, 255, 0.85)';
            sc.beginPath();
            sc.arc(sx, sy, 1.3, 0, Math.PI * 2);
            sc.fill();
          }
        }
      }

      // Outer decorative pines around arena perimeter (in logical coordinates outside 0..1000, 0..600)
      outerPines = [];
      const pineSpots = [
        [-52, 40, 1.1], [-68, 175, 0.95], [-46, 330, 1.05], [-64, 480, 1.15], [-38, 590, 0.9],
        [1050, 48, 1.05], [1068, 195, 1.15], [1048, 360, 0.92], [1062, 505, 1.1], [1036, 595, 0.88],
        [95, -34, 0.92], [250, -42, 1.08], [430, -36, 0.86], [590, -40, 1.02], [775, -35, 0.95], [915, -38, 1.05],
        [120, 638, 0.95], [310, 644, 1.06], [685, 642, 1.04], [880, 636, 0.92],
      ];
      for (const [px, py, scFactor] of pineSpots) {
        outerPines.push({ lx: px, ly: py, s: scFactor, tint: rng() < 0.5 ? 0 : 1 });
      }

      // Outer snow slope triangles (normalized 0..1 screen coords)
      outerFacets = [];
      const cols = 8;
      const rows = 5;
      const pts = [];
      for (let r = 0; r <= rows; r++) {
        for (let cl = 0; cl <= cols; cl++) {
          const jx = (cl === 0 || cl === cols) ? 0 : (rng() - 0.5) * 0.06;
          const jy = (r === 0 || r === rows) ? 0 : (rng() - 0.5) * 0.08;
          pts.push({ x: cl / cols + jx, y: r / rows + jy });
        }
      }
      const bgShades = ['#e4f1fb', '#dcecf9', '#eaf5fc', '#d3e7f7', '#eff8fd'];
      for (let r = 0; r < rows; r++) {
        for (let cl = 0; cl < cols; cl++) {
          const a = pts[r * (cols + 1) + cl];
          const b = pts[r * (cols + 1) + cl + 1];
          const d = pts[(r + 1) * (cols + 1) + cl];
          const e = pts[(r + 1) * (cols + 1) + cl + 1];
          outerFacets.push({ p1: a, p2: b, p3: e, color: bgShades[(r + cl) % bgShades.length] });
          outerFacets.push({ p1: a, p2: e, p3: d, color: bgShades[(r * 2 + cl + 1) % bgShades.length] });
        }
      }
      _texCache.p085_meadow = meadowCanvas;
      _texCache.p085_snow = snowFullCanvas;
      _texCache.p085_pines = outerPines;
      _texCache.p085_facets = outerFacets;
    }

    function initSnowflakes() {
      snowflakes = [];
      for (let i = 0; i < 72; i++) {
        snowflakes.push({
          nx: Math.random(),
          ny: Math.random(),
          r: 1.4 + Math.random() * 2.8,
          vy: 0.045 + Math.random() * 0.075,
          vx: (Math.random() - 0.5) * 0.03,
          phase: Math.random() * Math.PI * 2,
          alpha: 0.35 + Math.random() * 0.5,
        });
      }
    }

    function getBallTier(r) {
      if (r >= R_LARGE) return 3; // 大
      if (r >= R_MED) return 2;   // 中
      if (r >= R_SMALL) return 1; // 小
      return 0;                   // 雪团
    }

    function getNeededTier(base) {
      // stack length 0 -> needs 3 (大), length 1 -> needs 2 (中), length 2 -> needs 1 (小)
      if (base.stack.length === 0) return 3;
      if (base.stack.length === 1) return 2;
      if (base.stack.length === 2) return 1;
      return -1;
    }

    // Generous stacking check with size tolerance so bringing a ball home across snow never feels finicky
    function canBallStackOnBase(r, base) {
      if (base.completed) return false;
      const needed = getNeededTier(base);
      if (needed === 3) return r >= R_LARGE - 1.5; // 大 (with slight lower tolerance)
      if (needed === 2) return r >= R_MED - 1.5 && r <= R_LARGE + 4.5; // 中 (tolerates slight overgrowth on push home)
      if (needed === 1) return r >= R_SMALL - 1.0 && r <= R_MED + 2.5; // 小 (tolerates slight snow pickup)
      return false;
    }

    // ---- Bespoke Web Audio Synthesis ----
    function playSnowCrunch(radius) {
      const ratio = clamp((radius - R_MIN) / (R_MAX - R_MIN), 0, 1);
      const hp = lerp(2300, 580, ratio);
      const lp = lerp(7200, 2400, ratio);
      const dur = lerp(0.042, 0.078, ratio);
      ctx.audio.playNoise(dur, lerp(0.11, 0.2, ratio), hp, lp);
      const pitch = lerp(640, 138, ratio) * (0.94 + Math.random() * 0.12);
      ctx.audio.playTone(pitch, dur * 0.9, 'triangle', lerp(0.05, 0.12, ratio), pitch * 0.65);
    }

    function playTierUp(tier) {
      const notes = [
        [440, 523.25],
        [523.25, 659.25],
        [659.25, 880],
        [783.99, 1046.5],
      ][clamp(tier, 0, 3)];
      ctx.audio.playTone(notes[0], 0.1, 'triangle', 0.22, notes[1]);
      ctx.setTimeout(() => {
        ctx.audio.playTone(notes[1], 0.16, 'sine', 0.22);
      }, 55);
    }

    function playScoopSound() {
      ctx.audio.playNoise(0.05, 0.18, 1500, 5400);
      ctx.audio.playTone(360, 0.07, 'sine', 0.16, 480);
      ctx.setTimeout(() => {
        ctx.audio.playNoise(0.045, 0.15, 1800, 6000);
      }, 50);
    }

    function playPickupSound() {
      ctx.audio.playTone(350, 0.1, 'sine', 0.22, 640);
      ctx.audio.playNoise(0.04, 0.12, 1400, 4800);
    }

    function playReleaseSound() {
      ctx.audio.playTone(300, 0.08, 'triangle', 0.18, 155);
      ctx.audio.playNoise(0.04, 0.12, 900, 3500);
    }

    function playStackSound(level) {
      ctx.audio.playNoise(0.08, 0.24, 700, 3600);
      if (level === 1) {
        ctx.audio.playTone(392, 0.14, 'triangle', 0.28);
        ctx.setTimeout(() => ctx.audio.playTone(523.25, 0.2, 'sine', 0.26), 70);
      } else if (level === 2) {
        ctx.audio.playTone(523.25, 0.13, 'triangle', 0.28);
        ctx.setTimeout(() => ctx.audio.playTone(659.25, 0.16, 'triangle', 0.26), 65);
        ctx.setTimeout(() => ctx.audio.playTone(783.99, 0.22, 'sine', 0.26), 130);
      } else {
        // Triumphant snowman completion + carrot nose pop!
        const fanfare = [523.25, 659.25, 783.99, 1046.5];
        fanfare.forEach((f, i) => {
          ctx.setTimeout(() => ctx.audio.playTone(f, 0.24, 'triangle', 0.28), i * 75);
        });
        ctx.setTimeout(() => {
          ctx.audio.playTone(460, 0.15, 'sine', 0.3, 980);
        }, 290);
      }
    }

    function playAbsorbSound(vsOpponent) {
      ctx.audio.playNoise(0.11, vsOpponent ? 0.32 : 0.2, 480, 3600);
      ctx.audio.playTone(vsOpponent ? 185 : 260, 0.15, 'sine', vsOpponent ? 0.32 : 0.2, vsOpponent ? 440 : 420);
    }

    function playSumoClashSound() {
      ctx.audio.playNoise(0.08, 0.26, 600, 3200);
      ctx.audio.playTone(170, 0.11, 'triangle', 0.26, 95);
    }

    function playKnockoffSound() {
      ctx.audio.playNoise(0.16, 0.36, 320, 3000);
      ctx.audio.playTone(250, 0.18, 'sawtooth', 0.25, 88);
      ctx.setTimeout(() => ctx.audio.playTone(190, 0.14, 'triangle', 0.22, 110), 65);
    }

    function playKnockdownSound() {
      ctx.audio.playTone(320, 0.14, 'triangle', 0.28, 112);
      ctx.audio.playNoise(0.08, 0.24, 650, 3400);
    }

    function playBlizzardSound() {
      ctx.audio.playNoise(0.45, 0.18, 850, 2500);
      ctx.audio.playTone(980, 0.32, 'sine', 0.07, 660);
    }

    // ---- Helpers: Particles, Callouts, Rings ----
    function addCallout(text, lx, ly, color = PAL.ink, dur = 1.05, size = 19) {
      callouts.push({ text, lx, ly, color, life: dur, maxLife: dur, size });
    }

    function addShockRing(lx, ly, maxR, color = PAL.white, dur = 0.38) {
      shockRings.push({ lx, ly, r: 8, maxR, color, life: dur, maxLife: dur });
    }

    function spawnSnowPuffs(lx, ly, count, color = PAL.white, speed = 130, rBase = 4.2) {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = speed * (0.3 + Math.random() * 0.85);
        const life = 0.24 + Math.random() * 0.28;
        particles.push({
          lx: lx + (Math.random() - 0.5) * 8,
          ly: ly + (Math.random() - 0.5) * 8,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 22,
          r: rBase * (0.65 + Math.random() * 0.75),
          color,
          life,
          maxLife: life,
          gravity: 160,
        });
      }
    }

    function makeScarfNodes(x, y) {
      const nodes = [];
      for (let i = 0; i < 4; i++) nodes.push({ x, y });
      return nodes;
    }

    function makePlayer(id, x, y, angle, name, mainColor, brightColor, deepColor, paleColor) {
      return {
        id,
        name,
        x,
        y,
        vx: 0,
        vy: 0,
        r: PLAYER_R,
        facingAngle: angle,
        mainColor,
        brightColor,
        deepColor,
        paleColor,
        score: 0,
        // Match stats
        layersStacked: 0,
        absorbs: 0,
        knockoffs: 0,
        knockdowns: 0,
        snowCleared: 0,
        // Dynamic round state
        pushedBall: null,
        carriedBall: null,
        knockdownTimer: 0,
        invulnTimer: 0,
        scoopCooldown: 0,
        stepPhase: 0,
        scarf: makeScarfNodes(x, y),
      };
    }

    function makeBase(ownerId, x, y, color, brightColor) {
      return {
        ownerId,
        x,
        y,
        r: BASE_PAD_R,
        color,
        brightColor,
        stack: [], // [{ r, mass, tier, popAnim }]
        completed: false,
        facePop: 0,
        hitCooldown: 0,
        hintCooldown: 0,
      };
    }

    function makeBall(x, y, radius, ownerId = 0) {
      const r = clamp(radius, R_MIN, R_MAX);
      return {
        id: ballIdSeq++,
        x,
        y,
        vx: 0,
        vy: 0,
        r,
        mass: r * r,
        tier: getBallTier(r),
        rollAngle: Math.random() * Math.PI * 2,
        rollAxis: 0,
        crunchDist: 0,
        pusher: null,
        carrier: null,
        lastOwner: ownerId,
        detachTimer: 0,
        detachFromId: 0,
        stackLockout: 0,
        idleAge: 0,
        scalePop: 1.25,
      };
    }

    let state = null;

    function fillFreshSnowfield() {
      for (let gy = 0; gy < GRID_ROWS; gy++) {
        for (let gx = 0; gx < GRID_COLS; gx++) {
          const idx = gy * GRID_COLS + gx;
          const cx = (gx + 0.5) * CELL;
          const cy = (gy + 0.5) * CELL;
          const d1 = dist(cx, cy, P1_BASE_POS.x, P1_BASE_POS.y);
          const d2 = dist(cx, cy, P2_BASE_POS.x, P2_BASE_POS.y);
          if (d1 < BASE_PAD_R * 0.92 || d2 < BASE_PAD_R * 0.92) {
            snowGrid[idx] = 0;
            snowRegenDelay[idx] = 999;
          } else {
            snowGrid[idx] = 1.0;
            snowRegenDelay[idx] = 0;
          }
        }
      }
    }

    function setupRoundEntities() {
      particles = [];
      shockRings = [];
      fillFreshSnowfield();

      const p1 = state.p1;
      const p2 = state.p2;
      const resetP = (p, x, y, ang) => {
        p.x = x;
        p.y = y;
        p.vx = 0;
        p.vy = 0;
        p.facingAngle = ang;
        p.pushedBall = null;
        p.carriedBall = null;
        p.knockdownTimer = 0;
        p.invulnTimer = 0;
        p.scoopCooldown = 0;
        p.stepPhase = 0;
        p.scarf = makeScarfNodes(x, y);
      };
      resetP(p1, 226, 300, 0);
      resetP(p2, 774, 300, Math.PI);

      state.bases = [
        makeBase(1, P1_BASE_POS.x, P1_BASE_POS.y, PAL.pink, PAL.pinkBright),
        makeBase(2, P2_BASE_POS.x, P2_BASE_POS.y, PAL.skyDeep, PAL.skyIce),
      ];

      // Starter snowball right in front of each player + 2 midfield snow clumps
      const b1 = makeBall(p1.x + PLAYER_R + 13.5, p1.y, 12.6, 1);
      b1.pusher = p1;
      p1.pushedBall = b1;

      const b2 = makeBall(p2.x - PLAYER_R - 13.5, p2.y, 12.6, 2);
      b2.pusher = p2;
      p2.pushedBall = b2;

      const midTop = makeBall(500, 148, 13.0, 0);
      const midBot = makeBall(500, 452, 13.0, 0);
      state.balls = [b1, b2, midTop, midBot];

      state.roundTimer = ROUND_DURATION;
      state.overtime = false;
      state.elapsed = 0;
      state.blizzardState = 'calm'; // 'calm' | 'warn' | 'active'
      state.blizzardTimer = 0;
      state.nextBlizzardAt = 24;
      state.roundWinner = 0;
      state.roundReason = '';
    }

    function updateHud() {
      if (!state) return;
      ctx.setHudInfo(`P1 ${state.p1.score} : ${state.p2.score} P2 · 第${state.round}局 (先得${getTargetScore()}分)`);
    }

    function resetMatch() {
      heldKeys.clear();
      callouts = [];
      physAcc = 0;
      state = {
        phase: 'intro', // 'intro' | 'play' | 'roundend' | 'matchover'
        round: 1,
        introTimer: 0.72,
        roundEndTimer: 0,
        hitStop: 0,
        shake: 0,
        winner: 0,
        time: 0,
        roundTimer: ROUND_DURATION,
        overtime: false,
        elapsed: 0,
        blizzardState: 'calm',
        blizzardTimer: 0,
        nextBlizzardAt: 24,
        roundWinner: 0,
        roundReason: '',
        p1: makePlayer(1, 226, 300, 0, 'P1 粉绒雪团', PAL.pink, PAL.pinkBright, PAL.pinkDeep, PAL.pinkPale),
        p2: makePlayer(2, 774, 300, Math.PI, 'P2 薄荷雪团', PAL.skyDeep, PAL.skyIce, '#0369a1', '#e0f2fe'),
        bases: [],
        balls: [],
      };
      setupRoundEntities();
      computeViewMap();
      ctx.reportState('playing');
      ctx.reportScore(0);
      updateHud();
      ctx.audio.sfx('bell', 'default');
    }

    function startNextRound() {
      heldKeys.clear();
      callouts = [];
      state.round += 1;
      state.phase = 'intro';
      state.introTimer = 0.68;
      setupRoundEntities();
      updateHud();
      ctx.audio.sfx('bell', 'default');
    }

    // ---- Snowball Detach / Attach / Action (F / Enter) ----
    function detachPushedBall(p, impulse = 42) {
      const b = p.pushedBall;
      if (!b) return;
      b.pusher = null;
      p.pushedBall = null;
      b.detachTimer = 0.42;
      b.detachFromId = p.id;
      b.vx = Math.cos(p.facingAngle) * impulse;
      b.vy = Math.sin(p.facingAngle) * impulse;
    }

    function dropCarriedBall(p, impulse = 56) {
      const b = p.carriedBall;
      if (!b) return null;
      b.carrier = null;
      p.carriedBall = null;
      b.x = clamp(p.x + Math.cos(p.facingAngle) * (p.r + b.r + 3), b.r + 6, WORLD_W - b.r - 6);
      b.y = clamp(p.y + Math.sin(p.facingAngle) * (p.r + b.r + 3), b.r + 6, WORLD_H - b.r - 6);
      b.vx = Math.cos(p.facingAngle) * impulse;
      b.vy = Math.sin(p.facingAngle) * impulse;
      b.detachTimer = 0.44;
      b.detachFromId = p.id;
      b.lastOwner = p.id;
      b.scalePop = 1.18;
      return b;
    }

    function removeBall(target) {
      if (target.pusher) target.pusher.pushedBall = null;
      if (target.carrier) target.carrier.carriedBall = null;
      target.pusher = null;
      target.carrier = null;
      const idx = state.balls.indexOf(target);
      if (idx !== -1) state.balls.splice(idx, 1);
    }

    function pruneExcessLooseBalls() {
      if (state.balls.length < MAX_LOOSE_BALLS) return;
      let candidate = null;
      for (const b of state.balls) {
        if (b.pusher || b.carrier) continue;
        if (!candidate || b.r < candidate.r) candidate = b;
      }
      if (candidate) {
        spawnSnowPuffs(candidate.x, candidate.y, 5, PAL.snowMid, 60, 3);
        removeBall(candidate);
      }
    }

    function handlePlayerAction(p) {
      if (state.phase !== 'play' && state.phase !== 'intro') return;
      if (p.knockdownTimer > 0) return;

      const ownBase = state.bases[p.id - 1];

      // 1. If carrying a small ball -> place/drop it (or stack directly if near own base!)
      if (p.carriedBall) {
        const b = p.carriedBall;
        const dropped = dropCarriedBall(p, 48);
        playReleaseSound();
        if (dropped && dist(dropped.x, dropped.y, ownBase.x, ownBase.y) <= ownBase.r + dropped.r + 16) {
          tryStackBallOnBase(dropped, ownBase, p);
        } else {
          addCallout('放下雪球', p.x, p.y - 30, p.mainColor, 0.65, 15);
        }
        return;
      }

      // 2. If pushing a ball:
      //    - If it's Small (or tiny clump, r < PICKUP_MAX_R): pick it up into arms to carry fast without snow growth!
      //    - If it's Medium or Large: release it so player can run free!
      if (p.pushedBall) {
        const b = p.pushedBall;
        if (b.r < PICKUP_MAX_R) {
          b.pusher = null;
          p.pushedBall = null;
          b.carrier = p;
          p.carriedBall = b;
          b.vx = 0;
          b.vy = 0;
          b.lastOwner = p.id;
          b.scalePop = 1.22;
          playPickupSound();
          addCallout('抱起小球! (防滚大)', p.x, p.y - 34, PAL.emerald, 0.85, 16);
        } else {
          detachPushedBall(p, 52);
          playReleaseSound();
          addCallout('松手放下!', p.x, p.y - 32, p.mainColor, 0.7, 16);
        }
        return;
      }

      // 3. Empty-handed: check if close to an existing loose ball first
      let nearest = null;
      let nearestDist = Infinity;
      for (const b of state.balls) {
        if (b.pusher || b.carrier) continue;
        const d = dist(p.x, p.y, b.x, b.y) - b.r;
        if (d < 34 && d < nearestDist) {
          nearestDist = d;
          nearest = b;
        }
      }

      if (nearest) {
        if (nearest.r < PICKUP_MAX_R) {
          nearest.carrier = p;
          p.carriedBall = nearest;
          nearest.vx = 0;
          nearest.vy = 0;
          nearest.lastOwner = p.id;
          nearest.scalePop = 1.22;
          playPickupSound();
          addCallout('抱起小球!', p.x, p.y - 34, PAL.emerald, 0.8, 16);
        } else {
          nearest.pusher = p;
          p.pushedBall = nearest;
          nearest.lastOwner = p.id;
          p.facingAngle = Math.atan2(nearest.y - p.y, nearest.x - p.x);
          playPickupSound();
          addCallout('推球!', p.x, p.y - 32, p.mainColor, 0.65, 15);
        }
        return;
      }

      // 4. Otherwise scoop/pack a brand new starter snowball right in front!
      if (p.scoopCooldown > 0) return;
      // Don't spawn directly inside a base pad center
      const spawnDist = PLAYER_R + 12;
      const sx = clamp(p.x + Math.cos(p.facingAngle) * spawnDist, 22, WORLD_W - 22);
      const sy = clamp(p.y + Math.sin(p.facingAngle) * spawnDist, 22, WORLD_H - 22);

      // Harvest a tiny bit of snow under feet if available
      const gx = clamp(Math.floor(sx / CELL), 0, GRID_COLS - 1);
      const gy = clamp(Math.floor(sy / CELL), 0, GRID_ROWS - 1);
      const gIdx = gy * GRID_COLS + gx;
      const hasSnow = snowGrid[gIdx] > 0.2;
      if (hasSnow) {
        snowGrid[gIdx] = Math.max(0, snowGrid[gIdx] - 0.55);
        snowRegenDelay[gIdx] = 2.4;
      }

      pruneExcessLooseBalls();
      const startR = hasSnow ? 11.2 : 9.8;
      const nb = makeBall(sx, sy, startR, p.id);
      nb.pusher = p;
      p.pushedBall = nb;
      p.scoopCooldown = 0.42;
      state.balls.push(nb);
      spawnSnowPuffs(sx, sy, 8, PAL.white, 95, 3.6);
      playScoopSound();
      addCallout('搓出雪团!', sx, sy - 26, p.mainColor, 0.72, 16);
    }

    // ---- Stacking & Round Victory Logic ----
    function awardRoundWin(winnerId, reasonText) {
      if (state.phase !== 'play') return;
      const winnerPlayer = winnerId === 1 ? state.p1 : state.p2;
      winnerPlayer.score += 1;
      state.roundWinner = winnerId;
      state.roundReason = reasonText;
      state.phase = 'roundend';
      state.roundEndTimer = 2.05;
      state.hitStop = 0.12;
      state.shake = 11;

      ctx.reportScore(Math.max(state.p1.score, state.p2.score));
      updateHud();
    }

    function tryStackBallOnBase(ball, base, actorPlayer) {
      if (state.phase !== 'play') return false;
      if (base.completed || ball.stackLockout > 0) return false;

      const needed = getNeededTier(base);
      const tier = getBallTier(ball.r);

      if (canBallStackOnBase(ball.r, base)) {
        const owner = base.ownerId === 1 ? state.p1 : state.p2;
        owner.layersStacked += 1;
        const clampedMass = needed === 3
          ? Math.max(MASS_LARGE, ball.mass)
          : needed === 2
            ? clamp(ball.mass, MASS_MED, MASS_LARGE)
            : clamp(ball.mass, MASS_SMALL, MASS_MED);
        base.stack.push({
          r: Math.sqrt(clampedMass),
          mass: ball.mass,
          tier: needed,
          popAnim: 1.35,
        });
        removeBall(ball);
        const count = base.stack.length;
        playStackSound(count);
        spawnSnowPuffs(base.x, base.y - count * 16, 18 + count * 6, PAL.white, 175, 4.8);
        spawnSnowPuffs(base.x, base.y - count * 16, 10, base.brightColor, 155, 3.8);
        addShockRing(base.x, base.y, BASE_PAD_R + 28 + count * 10, base.color, 0.45);
        state.shake = Math.max(state.shake, 5 + count * 2.5);

        if (count === 1) {
          addCallout('底座稳固! (1/3)', base.x, base.y - 54, base.color, 1.15, 20);
        } else if (count === 2) {
          addCallout('雪人躯干! (2/3)', base.x, base.y - 72, base.color, 1.15, 20);
        } else if (count >= 3) {
          base.completed = true;
          base.facePop = 0.01;
          addCallout('⛄ 雪人竣工!!', base.x, base.y - 96, base.color, 1.6, 24);
          awardRoundWin(base.ownerId, `${owner.name} 率先堆成三层完美雪人!`);
          return true;
        }

        // In overtime sudden death, stacking ANY valid layer immediately breaks a tie!
        if (state.overtime) {
          const m1 = getBaseStackedMass(state.bases[0]);
          const m2 = getBaseStackedMass(state.bases[1]);
          if (Math.abs(m1 - m2) > 1) {
            const winId = m1 > m2 ? 1 : 2;
            const winP = winId === 1 ? state.p1 : state.p2;
            awardRoundWin(winId, `加时决胜! ${winP.name} 率先叠上雪球破局!`);
          }
        }
        return true;
      }

      // Helpful size feedback if player actively brought wrong tier to own base
      if (actorPlayer && base.hintCooldown <= 0) {
        base.hintCooldown = 1.05;
        if (tier === 0) {
          addCallout(`再滚点雪! 需【${TIER_NAMES[needed]}】球`, base.x, base.y - 48, PAL.inkSoft, 0.9, 16);
        } else if (tier < needed) {
          addCallout(`还太小! 当前需【${TIER_NAMES[needed]}】雪球`, base.x, base.y - 48, TIER_COLORS[needed], 0.95, 16);
        } else {
          addCallout(`太大啦! 当前需【${TIER_NAMES[needed]}】雪球`, base.x, base.y - 48, TIER_COLORS[needed], 0.95, 16);
        }
      }
      return false;
    }

    function getBaseStackedMass(base) {
      let sum = 0;
      for (const piece of base.stack) sum += piece.mass;
      return sum;
    }

    function knockOffOpponentSnowman(base, attackingBall, attackerPlayer) {
      if (base.stack.length === 0 || base.completed || base.hitCooldown > 0) return;
      base.hitCooldown = 1.3;
      const top = base.stack.pop();

      // Launch top piece off the pedestal onto the field
      let outAng = Math.atan2(base.y - attackingBall.y, base.x - attackingBall.x);
      if (!Number.isFinite(outAng)) outAng = base.ownerId === 1 ? 0 : Math.PI;
      outAng += (Math.random() - 0.5) * 0.7;

      const poppedR = Math.max(R_SMALL, Math.sqrt(top.mass * 0.84));
      pruneExcessLooseBalls();
      const ejected = makeBall(
        clamp(base.x + Math.cos(outAng) * (BASE_PAD_R + poppedR + 4), poppedR + 10, WORLD_W - poppedR - 10),
        clamp(base.y + Math.sin(outAng) * (BASE_PAD_R + poppedR + 4), poppedR + 10, WORLD_H - poppedR - 10),
        poppedR,
        0
      );
      ejected.vx = Math.cos(outAng) * 195;
      ejected.vy = Math.sin(outAng) * 195;
      ejected.stackLockout = 1.15;
      state.balls.push(ejected);

      // Bounce attacking ball back and chip slight impact mass
      const backAng = Math.atan2(attackingBall.y - base.y, attackingBall.x - base.x);
      if (attackingBall.pusher) {
        detachPushedBall(attackingBall.pusher, 0);
      }
      attackingBall.vx = Math.cos(backAng) * 170;
      attackingBall.vy = Math.sin(backAng) * 170;
      attackingBall.mass = Math.max(MASS_SMALL, attackingBall.mass * 0.88);
      attackingBall.r = Math.sqrt(attackingBall.mass);
      attackingBall.tier = getBallTier(attackingBall.r);

      if (attackerPlayer) attackerPlayer.knockoffs += 1;
      state.hitStop = 0.11;
      state.shake = 12;
      playKnockoffSound();
      spawnSnowPuffs(base.x, base.y - 24, 26, PAL.white, 220, 5.2);
      spawnSnowPuffs(base.x, base.y - 24, 12, PAL.carrot, 170, 3.6);
      addShockRing(base.x, base.y, BASE_PAD_R + 42, PAL.carrot, 0.45);
      addCallout('💥 撞飞雪人顶层!', base.x, base.y - 68, PAL.carrotDeep, 1.25, 22);
    }

    // ---- Snow Harvesting Along Rolling Ball ----
    function harvestSnowUnderBall(ball, distMoved) {
      if (distMoved <= 0.05 || ball.carrier) return;
      const sweepR = Math.max(8.5, ball.r * 0.68);
      const minGx = clamp(Math.floor((ball.x - sweepR) / CELL), 0, GRID_COLS - 1);
      const maxGx = clamp(Math.floor((ball.x + sweepR) / CELL), 0, GRID_COLS - 1);
      const minGy = clamp(Math.floor((ball.y - sweepR) / CELL), 0, GRID_ROWS - 1);
      const maxGy = clamp(Math.floor((ball.y + sweepR) / CELL), 0, GRID_ROWS - 1);

      let harvestedSnow = 0;
      const rSq = sweepR * sweepR;
      const prevTier = ball.tier;

      for (let gy = minGy; gy <= maxGy; gy++) {
        const y0 = gy * CELL;
        const y1 = y0 + CELL;
        for (let gx = minGx; gx <= maxGx; gx++) {
          const x0 = gx * CELL;
          const x1 = x0 + CELL;
          const nearX = clamp(ball.x, x0, x1);
          const nearY = clamp(ball.y, y0, y1);
          const dx = nearX - ball.x;
          const dy = nearY - ball.y;
          const dSq = dx * dx + dy * dy;
          if (dSq > rSq) continue;

          const idx = gy * GRID_COLS + gx;
          const avail = snowGrid[idx];
          if (avail <= 0.04) continue;

          const weight = 1 - Math.sqrt(dSq) / (sweepR + 4);
          const take = Math.min(avail, clamp((distMoved / 16) * (0.5 + weight * 0.6), 0.02, 1));
          snowGrid[idx] = avail - take;
          if (snowGrid[idx] < 0.35) {
            snowRegenDelay[idx] = Math.max(snowRegenDelay[idx], 2.6);
          }
          harvestedSnow += take;
        }
      }

      if (harvestedSnow > 0) {
        if (ball.pusher) {
          ball.pusher.snowCleared += harvestedSnow * 0.4;
        }
        if (ball.mass < MASS_MAX) {
          ball.mass = Math.min(MASS_MAX, ball.mass + harvestedSnow * MASS_PER_SNOW_CELL);
          ball.r = Math.sqrt(ball.mass);
          ball.tier = getBallTier(ball.r);

          if (ball.tier > prevTier) {
            ball.scalePop = 1.24;
            playTierUp(ball.tier);
            const label = ball.tier === 1 ? '小雪球! (F/O可抱起)'
              : ball.tier === 2 ? '中雪球! (二层躯干)'
              : '大雪球! (雪人底座/碾压)';
            addCallout(label, ball.x, ball.y - ball.r - 18, TIER_COLORS[ball.tier], 0.95, 17);
            addShockRing(ball.x, ball.y, ball.r + 22, TIER_COLORS[ball.tier], 0.32);
          }
        }

        ball.crunchDist += distMoved * clamp(harvestedSnow * 1.3, 0.35, 1.4);
        const stepThresh = 16 + ball.r * 0.42;
        if (ball.crunchDist >= stepThresh) {
          ball.crunchDist = 0;
          playSnowCrunch(ball.r);
          spawnSnowPuffs(
            ball.x - Math.cos(ball.rollAxis) * ball.r * 0.65,
            ball.y - Math.sin(ball.rollAxis) * ball.r * 0.65,
            2,
            PAL.white,
            68,
            2.8 + ball.r * 0.05
          );
          if (Math.random() < 0.45) {
            spawnSnowPuffs(ball.x, ball.y + ball.r * 0.4, 1, PAL.meadowB, 52, 2.3);
          }
        }
      }
    }

    // ---- Physics Step (Fixed Timestep 60Hz) ----
    function getPlayerInput(p) {
      let ix = 0;
      let iy = 0;
      if (p.id === 1) {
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
      if (len > 1e-5) {
        ix /= len;
        iy /= len;
      }
      return { ix, iy, moving: len > 1e-5 };
    }

    function updateScarf(p, dt) {
      const headX = p.x - Math.cos(p.facingAngle) * 4;
      const headY = p.y - Math.sin(p.facingAngle) * 4;
      p.scarf[0].x = headX;
      p.scarf[0].y = headY;
      const windX = state.blizzardState === 'active' ? -38 : -6;
      const windY = state.blizzardState === 'active' ? 18 : 0;
      for (let i = 1; i < p.scarf.length; i++) {
        const prev = p.scarf[i - 1];
        const cur = p.scarf[i];
        cur.x += windX * dt;
        cur.y += windY * dt;
        const dx = cur.x - prev.x;
        const dy = cur.y - prev.y;
        const d = Math.hypot(dx, dy);
        const segLen = 5.6;
        if (d > 1e-4) {
          const targetX = prev.x + (dx / d) * segLen;
          const targetY = prev.y + (dy / d) * segLen;
          cur.x = lerp(cur.x, targetX, clamp(dt * 24, 0, 1));
          cur.y = lerp(cur.y, targetY, clamp(dt * 24, 0, 1));
        } else {
          cur.x = prev.x - Math.cos(p.facingAngle) * segLen;
          cur.y = prev.y - Math.sin(p.facingAngle) * segLen;
        }
      }
    }

    function stepPlayer(p, dt) {
      if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
      if (p.scoopCooldown > 0) p.scoopCooldown = Math.max(0, p.scoopCooldown - dt);

      if (p.knockdownTimer > 0) {
        p.knockdownTimer = Math.max(0, p.knockdownTimer - dt);
        p.x = clamp(p.x + p.vx * dt, p.r + 6, WORLD_W - p.r - 6);
        p.y = clamp(p.y + p.vy * dt, p.r + 6, WORLD_H - p.r - 6);
        p.vx *= Math.pow(0.04, dt);
        p.vy *= Math.pow(0.04, dt);
        updateScarf(p, dt);
        return;
      }

      const inp = getPlayerInput(p);

      // Verify pushedBall / carriedBall links are still valid
      if (p.pushedBall && p.pushedBall.pusher !== p) p.pushedBall = null;
      if (p.carriedBall && p.carriedBall.carrier !== p) p.carriedBall = null;

      if (p.pushedBall) {
        const b = p.pushedBall;
        b.lastOwner = p.id;
        b.idleAge = 0;
        const pushSpeed = BASE_SPEED / (1 + b.r * SPEED_RADIUS_K);
        const accel = lerp(11.5, 5.2, clamp((b.r - R_MIN) / (R_MAX - R_MIN), 0, 1));
        const targetVx = inp.moving ? inp.ix * pushSpeed : 0;
        const targetVy = inp.moving ? inp.iy * pushSpeed : 0;

        b.vx = lerp(b.vx, targetVx, clamp(dt * accel, 0, 1));
        b.vy = lerp(b.vy, targetVy, clamp(dt * accel, 0, 1));

        const oldBx = b.x;
        const oldBy = b.y;
        const margin = b.r + 8;
        b.x = clamp(b.x + b.vx * dt, margin, WORLD_W - margin);
        b.y = clamp(b.y + b.vy * dt, margin, WORLD_H - margin);

        const movedDx = b.x - oldBx;
        const movedDy = b.y - oldBy;
        const movedDist = Math.hypot(movedDx, movedDy);

        if (inp.moving) {
          const desiredAng = Math.atan2(inp.iy, inp.ix);
          let diff = desiredAng - p.facingAngle;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          const turnRate = Math.abs(diff) > 2.0 ? 15.0 : lerp(12.5, 6.2, b.r / R_MAX);
          p.facingAngle += clamp(diff, -turnRate * dt, turnRate * dt);
        } else if (movedDist > 0.2) {
          p.facingAngle = Math.atan2(movedDy, movedDx);
        }

        if (movedDist > 0.05) {
          b.rollAxis = Math.atan2(movedDy, movedDx);
          b.rollAngle += movedDist / Math.max(8, b.r * 0.85);
          harvestSnowUnderBall(b, movedDist);
          p.stepPhase += movedDist * 0.13;
        }

        // Position player right behind the snowball along facingAngle
        const sep = p.r + b.r + 1.5;
        p.x = b.x - Math.cos(p.facingAngle) * sep;
        p.y = b.y - Math.sin(p.facingAngle) * sep;

        // Keep player inside bounds; if player hits wall, nudge ball slightly inward
        const pMin = p.r + 5;
        if (p.x < pMin) { const fix = pMin - p.x; p.x += fix; b.x = clamp(b.x + fix, margin, WORLD_W - margin); }
        if (p.x > WORLD_W - pMin) { const fix = p.x - (WORLD_W - pMin); p.x -= fix; b.x = clamp(b.x - fix, margin, WORLD_W - margin); }
        if (p.y < pMin) { const fix = pMin - p.y; p.y += fix; b.y = clamp(b.y + fix, margin, WORLD_H - margin); }
        if (p.y > WORLD_H - pMin) { const fix = p.y - (WORLD_H - pMin); p.y -= fix; b.y = clamp(b.y - fix, margin, WORLD_H - margin); }

        p.vx = b.vx;
        p.vy = b.vy;
      } else {
        // Walking free or carrying a small snowball
        const moveSpeed = p.carriedBall ? BASE_SPEED * 0.88 : BASE_SPEED;
        const targetVx = inp.moving ? inp.ix * moveSpeed : 0;
        const targetVy = inp.moving ? inp.iy * moveSpeed : 0;
        p.vx = lerp(p.vx, targetVx, clamp(dt * 15, 0, 1));
        p.vy = lerp(p.vy, targetVy, clamp(dt * 15, 0, 1));

        const oldPx = p.x;
        const oldPy = p.y;
        p.x = clamp(p.x + p.vx * dt, p.r + 6, WORLD_W - p.r - 6);
        p.y = clamp(p.y + p.vy * dt, p.r + 6, WORLD_H - p.r - 6);
        const stepD = Math.hypot(p.x - oldPx, p.y - oldPy);
        if (inp.moving) {
          p.facingAngle = Math.atan2(inp.iy, inp.ix);
          p.stepPhase += stepD * 0.15;
        }

        if (p.carriedBall) {
          const cb = p.carriedBall;
          cb.x = p.x + Math.cos(p.facingAngle) * 5;
          cb.y = p.y + Math.sin(p.facingAngle) * 5;
          cb.vx = 0;
          cb.vy = 0;
          cb.lastOwner = p.id;
          cb.idleAge = 0;

          // Walking onto own base while carrying a valid small ball auto-stacks!
          const ownBase = state.bases[p.id - 1];
          if (dist(p.x, p.y, ownBase.x, ownBase.y) <= ownBase.r + 10) {
            if (canBallStackOnBase(cb.r, ownBase)) {
              const dropped = dropCarriedBall(p, 0);
              if (dropped) tryStackBallOnBase(dropped, ownBase, p);
            } else {
              tryStackBallOnBase(cb, ownBase, p);
            }
          }
        } else if (inp.moving) {
          // Check walking into a loose ball to begin pushing it
          for (const b of state.balls) {
            if (b.pusher || b.carrier) continue;
            if (b.detachTimer > 0 && b.detachFromId === p.id) continue;
            const dx = b.x - p.x;
            const dy = b.y - p.y;
            const d = Math.hypot(dx, dy);
            if (d <= p.r + b.r + 4 && d > 1e-4) {
              const dot = (dx / d) * inp.ix + (dy / d) * inp.iy;
              if (dot > -0.15) {
                b.pusher = p;
                p.pushedBall = b;
                b.lastOwner = p.id;
                p.facingAngle = Math.atan2(dy, dx);
                playSnowCrunch(b.r);
                break;
              }
            }
          }
        }
      }

      updateScarf(p, dt);
    }

    function stepLooseBallsAndCollisions(dt) {
      // 1. Update loose balls
      for (let i = state.balls.length - 1; i >= 0; i--) {
        const b = state.balls[i];
        if (b.detachTimer > 0) b.detachTimer = Math.max(0, b.detachTimer - dt);
        if (b.stackLockout > 0) b.stackLockout = Math.max(0, b.stackLockout - dt);
        b.scalePop = lerp(b.scalePop, 1.0, clamp(dt * 12, 0, 1));

        if (b.pusher || b.carrier) continue;

        const spd = Math.hypot(b.vx, b.vy);
        if (spd > 1.5) {
          const oldX = b.x;
          const oldY = b.y;
          const margin = b.r + 8;
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          if (b.x < margin) { b.x = margin; b.vx = Math.abs(b.vx) * 0.55; }
          if (b.x > WORLD_W - margin) { b.x = WORLD_W - margin; b.vx = -Math.abs(b.vx) * 0.55; }
          if (b.y < margin) { b.y = margin; b.vy = Math.abs(b.vy) * 0.55; }
          if (b.y > WORLD_H - margin) { b.y = WORLD_H - margin; b.vy = -Math.abs(b.vy) * 0.55; }

          const moved = Math.hypot(b.x - oldX, b.y - oldY);
          b.rollAxis = Math.atan2(b.vy, b.vx);
          b.rollAngle += moved / Math.max(8, b.r * 0.85);
          harvestSnowUnderBall(b, moved);

          const drag = Math.pow(0.055, dt);
          b.vx *= drag;
          b.vy *= drag;
          b.idleAge = 0;
        } else {
          b.vx = 0;
          b.vy = 0;
          b.idleAge += dt;
          // Untended tiny tier-0 snow clumps gently settle back into snow if crowded
          if (b.tier === 0 && b.idleAge > 16 && state.balls.length > 5) {
            const gx = clamp(Math.floor(b.x / CELL), 0, GRID_COLS - 1);
            const gy = clamp(Math.floor(b.y / CELL), 0, GRID_ROWS - 1);
            snowGrid[gy * GRID_COLS + gx] = Math.min(1, snowGrid[gy * GRID_COLS + gx] + 0.65);
            removeBall(b);
            continue;
          }
        }
      }

      // 2. Player-vs-Player body separation (when neither knocks down via ball)
      const p1 = state.p1;
      const p2 = state.p2;
      const pdx = p2.x - p1.x;
      const pdy = p2.y - p1.y;
      const pd = Math.hypot(pdx, pdy);
      const minPD = p1.r + p2.r;
      if (pd < minPD && pd > 1e-4) {
        const push = (minPD - pd) * 0.5;
        const nx = pdx / pd;
        const ny = pdy / pd;
        p1.x = clamp(p1.x - nx * push, p1.r + 6, WORLD_W - p1.r - 6);
        p1.y = clamp(p1.y - ny * push, p1.r + 6, WORLD_H - p1.r - 6);
        p2.x = clamp(p2.x + nx * push, p2.r + 6, WORLD_W - p2.r - 6);
        p2.y = clamp(p2.y + ny * push, p2.r + 6, WORLD_H - p2.r - 6);
      }

      // 3. Ball-vs-Ball Interactions (Absorption & Sumo Clash!)
      for (let i = 0; i < state.balls.length; i++) {
        const a = state.balls[i];
        if (!a || a.carrier) continue;
        for (let j = i + 1; j < state.balls.length; j++) {
          const b = state.balls[j];
          if (!b || b.carrier) continue;

          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const d = Math.hypot(dx, dy);
          const minD = a.r + b.r;
          if (d >= minD) continue;

          const aActive = !!a.pusher || Math.hypot(a.vx, a.vy) > 35;
          const bActive = !!b.pusher || Math.hypot(b.vx, b.vy) > 35;
          if (!aActive && !bActive) {
            // Gentle static separation
            const nx = d > 1e-4 ? dx / d : 1;
            const ny = d > 1e-4 ? dy / d : 0;
            const overlap = (minD - d) * 0.5;
            a.x -= nx * overlap;
            a.y -= ny * overlap;
            b.x += nx * overlap;
            b.y += ny * overlap;
            continue;
          }

          // Check size dominance for Katamari-style ABSORPTION!
          const rDiff = a.r - b.r;
          const ABSORB_MARGIN = 2.4;
          if (Math.abs(rDiff) >= ABSORB_MARGIN) {
            const big = rDiff > 0 ? a : b;
            const small = rDiff > 0 ? b : a;
            // Big ball absorbs small ball if big is actively rolled/pushed (or small ran right into big!)
            const vsOpponent = !!(
              (big.pusher && small.pusher && big.pusher !== small.pusher) ||
              (big.pusher && small.lastOwner && small.lastOwner !== big.pusher.id)
            );
            const victimPusher = small.pusher;
            const prevTier = big.tier;
            big.mass = Math.min(MASS_MAX, big.mass + small.mass * 0.9);
            big.r = Math.sqrt(big.mass);
            big.tier = getBallTier(big.r);
            big.scalePop = 1.32;

            const mx = small.x;
            const my = small.y;
            removeBall(small);

            if (victimPusher) {
              const kAng = Math.atan2(victimPusher.y - big.y, victimPusher.x - big.x);
              victimPusher.vx = Math.cos(kAng) * 185;
              victimPusher.vy = Math.sin(kAng) * 185;
            }

            if (big.pusher && vsOpponent) {
              big.pusher.absorbs += 1;
              state.hitStop = 0.09;
              state.shake = Math.max(state.shake, 9.5);
              playAbsorbSound(true);
              spawnSnowPuffs(mx, my, 22, PAL.white, 195, 4.8);
              spawnSnowPuffs(mx, my, 10, big.pusher.brightColor, 160, 3.8);
              addShockRing(big.x, big.y, big.r + 32, big.pusher.mainColor, 0.4);
              addCallout('强势吞并!!', big.x, big.y - big.r - 22, big.pusher.mainColor, 1.15, 22);
            } else {
              playAbsorbSound(false);
              spawnSnowPuffs(mx, my, 12, PAL.white, 130, 3.8);
              addCallout('吞并雪球!', big.x, big.y - big.r - 18, TIER_COLORS[big.tier], 0.85, 17);
              if (big.tier > prevTier) playTierUp(big.tier);
            }

            // Restart outer scan safely after splice
            i = -1;
            break;
          } else {
            // Nearly equal size -> Sumo Snowball Bounce!
            const nx = d > 1e-4 ? dx / d : 1;
            const ny = d > 1e-4 ? dy / d : 0;
            const overlap = (minD - d) * 0.5 + 2;
            a.x = clamp(a.x - nx * overlap, a.r + 8, WORLD_W - a.r - 8);
            a.y = clamp(a.y - ny * overlap, a.r + 8, WORLD_H - a.r - 8);
            b.x = clamp(b.x + nx * overlap, b.r + 8, WORLD_W - b.r - 8);
            b.y = clamp(b.y + ny * overlap, b.r + 8, WORLD_H - b.r - 8);
            a.vx = -nx * 145;
            a.vy = -ny * 145;
            b.vx = nx * 145;
            b.vy = ny * 145;
            if (a.pusher && b.pusher) {
              state.shake = Math.max(state.shake, 6);
              playSumoClashSound();
              spawnSnowPuffs((a.x + b.x) / 2, (a.y + b.y) / 2, 12, PAL.white, 150, 4);
              addCallout('势均力敌!', (a.x + b.x) / 2, Math.min(a.y, b.y) - a.r - 18, PAL.ink, 0.75, 17);
            }
          }
        }
      }

      // 4. Rolling Ball vs Opponent Player (Knockdown 0.8s!)
      for (const b of state.balls) {
        if (!b || b.carrier || b.r < R_SMALL) continue;
        const speed = Math.hypot(b.vx, b.vy);
        const attacker = b.pusher || (speed > 75 && b.lastOwner ? (b.lastOwner === 1 ? p1 : p2) : null);
        if (!attacker) continue;

        const target = attacker.id === 1 ? p2 : p1;
        if (target.knockdownTimer > 0 || target.invulnTimer > 0) continue;

        const d = dist(b.x, b.y, target.x, target.y);
        if (d < b.r + target.r - 1) {
          // Knock down opponent for 0.8s!
          if (target.pushedBall) {
            detachPushedBall(target, 30);
          }
          if (target.carriedBall) {
            const dropped = dropCarriedBall(target, 115);
            if (dropped) {
              const fAng = Math.atan2(target.y - b.y, target.x - b.x) + (Math.random() - 0.5) * 0.8;
              dropped.vx = Math.cos(fAng) * 140;
              dropped.vy = Math.sin(fAng) * 140;
            }
          }
          const kAng = Math.atan2(target.y - b.y, target.x - b.x);
          target.knockdownTimer = 0.8;
          target.invulnTimer = 1.65; // 0.8s knockdown + 0.85s wakeup grace
          target.vx = Math.cos(kAng) * 230;
          target.vy = Math.sin(kAng) * 230;

          attacker.knockdowns += 1;
          state.hitStop = 0.08;
          state.shake = Math.max(state.shake, 8.5);
          playKnockdownSound();
          spawnSnowPuffs(target.x, target.y, 16, PAL.white, 165, 4.2);
          addShockRing(target.x, target.y, 38, attacker.mainColor, 0.36);
          addCallout('撞翻! 0.8s', target.x, target.y - 34, attacker.mainColor, 1.0, 20);
        }
      }

      // 5. Rolling Ball vs Base Pads (Stack on own base / Knock top piece off opponent's base!)
      for (let i = state.balls.length - 1; i >= 0; i--) {
        const b = state.balls[i];
        if (!b || b.carrier) continue;

        for (const base of state.bases) {
          if (state.phase !== 'play') return;
          const d = dist(b.x, b.y, base.x, base.y);
          if (d > base.r + b.r * 0.62) continue;

          const isOwnBall = (b.pusher && b.pusher.id === base.ownerId)
            || (!b.pusher && b.lastOwner === base.ownerId);
          const isEnemyAttack = (b.pusher && b.pusher.id !== base.ownerId)
            || (!b.pusher && b.lastOwner !== 0 && b.lastOwner !== base.ownerId && Math.hypot(b.vx, b.vy) > 45);

          if (isOwnBall) {
            const stacked = tryStackBallOnBase(b, base, b.pusher);
            if (stacked) break;
          } else if (isEnemyAttack && b.r >= R_SMALL && base.stack.length > 0) {
            const enemyP = base.ownerId === 1 ? p2 : p1;
            knockOffOpponentSnowman(base, b, enemyP);
            break;
          }
        }
      }

      // Ensure there are always enough snowballs or ability to scoop
      let freeCount = 0;
      for (const b of state.balls) {
        if (!b.pusher && !b.carrier) freeCount++;
      }
      if (freeCount === 0 && state.balls.length < 3 && Math.random() < dt * 0.8) {
        const rx = 320 + Math.random() * 360;
        const ry = 100 + Math.random() * 400;
        const nb = makeBall(rx, ry, 12.2, 0);
        state.balls.push(nb);
        spawnSnowPuffs(rx, ry, 6, PAL.white, 70, 3.2);
      }
    }

    function updateSnowfieldAndBlizzard(dt) {
      for (const base of state.bases) {
        if (base.hitCooldown > 0) base.hitCooldown = Math.max(0, base.hitCooldown - dt);
        if (base.hintCooldown > 0) base.hintCooldown = Math.max(0, base.hintCooldown - dt);
        for (const piece of base.stack) {
          piece.popAnim = lerp(piece.popAnim, 1.0, clamp(dt * 10, 0, 1));
        }
        if (base.completed && base.facePop < 1) {
          base.facePop = Math.min(1, base.facePop + dt * 2.8);
        }
      }

      // Blizzard event lifecycle
      state.elapsed += dt;
      if (state.blizzardState === 'calm' && state.elapsed >= state.nextBlizzardAt) {
        state.blizzardState = 'warn';
        state.blizzardTimer = 2.4;
        addCallout('❄️ 寒潮预警! 暴风雪将至', WORLD_W / 2, 74, PAL.skyDeep, 1.6, 20);
        ctx.audio.playTone(740, 0.14, 'sine', 0.14, 540);
      } else if (state.blizzardState === 'warn') {
        state.blizzardTimer -= dt;
        if (state.blizzardTimer <= 0) {
          state.blizzardState = 'active';
          state.blizzardTimer = 5.4;
          playBlizzardSound();
          addCallout('🌨️ 暴风雪来袭! 全场积雪暴涨!', WORLD_W / 2, 82, PAL.skyDeep, 1.9, 23);
          // Spawn 2 bonus snowballs blowing into midfield
          for (let k = 0; k < 2; k++) {
            if (state.balls.length < MAX_LOOSE_BALLS) {
              const bx = 380 + Math.random() * 240;
              const by = 130 + k * 320 + (Math.random() - 0.5) * 50;
              const nb = makeBall(bx, by, 14.5, 0);
              nb.vx = -65 + Math.random() * 40;
              nb.vy = 35;
              state.balls.push(nb);
              spawnSnowPuffs(bx, by, 10, PAL.white, 110, 4);
            }
          }
        }
      } else if (state.blizzardState === 'active') {
        state.blizzardTimer -= dt;
        if (state.blizzardTimer <= 0) {
          state.blizzardState = 'calm';
          state.nextBlizzardAt = state.elapsed + 26;
        }
      }

      // Regenerate snow cells (~20s normal snowfall, fast surge during blizzard)
      const isBliz = state.blizzardState === 'active';
      const regenRate = isBliz ? 0.21 : (1 / 20);
      for (let i = 0; i < snowGrid.length; i++) {
        if (snowRegenDelay[i] > 900) continue; // Under stone base pad
        if (!isBliz && snowRegenDelay[i] > 0) {
          snowRegenDelay[i] = Math.max(0, snowRegenDelay[i] - dt);
          continue;
        }
        if (snowGrid[i] < 1) {
          snowGrid[i] = Math.min(1, snowGrid[i] + regenRate * dt);
        }
      }
    }

    function checkRoundTimerExpiry(dt) {
      if (state.overtime) {
        state.roundTimer += dt;
        // Safety cap if sudden death drags past 10s: compare total snow cleared + active ball mass
        if (state.roundTimer >= 10) {
          const b1Mass = (state.p1.pushedBall?.mass || state.p1.carriedBall?.mass || 0);
          const b2Mass = (state.p2.pushedBall?.mass || state.p2.carriedBall?.mass || 0);
          const s1 = getBaseStackedMass(state.bases[0]) + b1Mass * 0.5 + state.p1.snowCleared * 10;
          const s2 = getBaseStackedMass(state.bases[1]) + b2Mass * 0.5 + state.p2.snowCleared * 10;
          const winId = s1 >= s2 ? 1 : 2;
          const winP = winId === 1 ? state.p1 : state.p2;
          awardRoundWin(winId, `加时结束! ${winP.name} 凭借更高总积雪量胜出!`);
        }
        return;
      }

      state.roundTimer = Math.max(0, state.roundTimer - dt);
      if (state.roundTimer <= 0) {
        const m1 = getBaseStackedMass(state.bases[0]);
        const m2 = getBaseStackedMass(state.bases[1]);
        if (Math.abs(m1 - m2) > 1) {
          const winId = m1 > m2 ? 1 : 2;
          const winP = winId === 1 ? state.p1 : state.p2;
          awardRoundWin(winId, `时间到! ${winP.name} 底座堆雪总质量领先胜出!`);
        } else {
          // Exact tie on base stacked mass -> Sudden Death Overtime!
          state.overtime = true;
          state.roundTimer = 0;
          playBlizzardSound();
          addCallout('⚡ 平分加时! 率先叠上下一球即胜!', WORLD_W / 2, 92, PAL.gold, 2.2, 22);
        }
      }
    }

    function updateVisualEffects(dt) {
      const isBliz = state && state.blizzardState === 'active';
      for (const f of snowflakes) {
        f.ny += f.vy * (isBliz ? 2.8 : 1) * dt;
        f.nx += (isBliz ? -0.24 : f.vx + Math.sin(state.time * 1.4 + f.phase) * 0.012) * dt;
        if (f.ny > 1.03) { f.ny = -0.03; f.nx = Math.random(); }
        if (f.nx < -0.03) f.nx = 1.03;
        if (f.nx > 1.03) f.nx = -0.03;
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.lx += pt.vx * dt;
        pt.ly += pt.vy * dt;
        pt.vy += pt.gravity * dt;
        pt.vx *= Math.pow(0.15, dt);
        pt.life -= dt;
        if (pt.life <= 0) particles.splice(i, 1);
      }

      for (let i = shockRings.length - 1; i >= 0; i--) {
        const sr = shockRings[i];
        sr.life -= dt;
        const t = 1 - Math.max(0, sr.life) / sr.maxLife;
        sr.r = lerp(10, sr.maxR, 1 - Math.pow(1 - t, 2));
        if (sr.life <= 0) shockRings.splice(i, 1);
      }

      for (let i = callouts.length - 1; i >= 0; i--) {
        const co = callouts[i];
        co.ly -= 22 * dt;
        co.life -= dt;
        if (co.life <= 0) callouts.splice(i, 1);
      }
    }

    function update(rawDt) {
      const dt = Math.min(0.05, Math.max(0.001, rawDt));
      state.time += dt;

      if (firstLoadTutorialTimer > 0) {
        firstLoadTutorialTimer = Math.max(0, firstLoadTutorialTimer - dt);
      }

      if (state.shake > 0) {
        state.shake = Math.max(0, state.shake - dt * 26);
      }

      updateVisualEffects(dt);

      if (state.hitStop > 0) {
        state.hitStop = Math.max(0, state.hitStop - dt);
        return;
      }

      if (state.phase === 'intro') {
        state.introTimer -= dt;
        // Allow players to immediately feel steering during intro countdown tail
        if (state.introTimer <= 0) {
          state.phase = 'play';
          addCallout('开滚!!', WORLD_W / 2, WORLD_H / 2 - 20, PAL.pinkDeep, 0.75, 26);
          ctx.audio.playTone(880, 0.14, 'triangle', 0.24, 1174);
        }
        return;
      }

      if (state.phase === 'play') {
        physAcc = Math.min(physAcc + dt, FIXED_DT * 4);
        while (physAcc >= FIXED_DT && state.phase === 'play') {
          physAcc -= FIXED_DT;
          stepPlayer(state.p1, FIXED_DT);
          stepPlayer(state.p2, FIXED_DT);
          stepLooseBallsAndCollisions(FIXED_DT);
          updateSnowfieldAndBlizzard(FIXED_DT);
          checkRoundTimerExpiry(FIXED_DT);
        }
        return;
      }

      if (state.phase === 'roundend') {
        for (const base of state.bases) {
          if (base.completed && base.facePop < 1) {
            base.facePop = Math.min(1, base.facePop + dt * 2.5);
          }
        }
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
      }
    }

    // =========================================================================
    // RENDERING: Pastel Low-Poly Snowfield, Characters, Faceted Snowballs & UI
    // =========================================================================
    function drawRoundRect(x, y, w, h, r) {
      const rr = Math.min(r, w / 2, h / 2);
      c.beginPath();
      c.moveTo(x + rr, y);
      c.arcTo(x + w, y, x + w, y + h, rr);
      c.arcTo(x + w, y + h, x, y + h, rr);
      c.arcTo(x, y + h, x, y, rr);
      c.arcTo(x, y, x + w, y, rr);
      c.closePath();
    }

    function drawOuterLowPolyVista() {
      // Full-bleed faceted low-poly snow slopes filling 100% of any viewport
      for (const f of outerFacets) {
        c.beginPath();
        c.moveTo(f.p1.x * W, f.p1.y * H);
        c.lineTo(f.p2.x * W, f.p2.y * H);
        c.lineTo(f.p3.x * W, f.p3.y * H);
        c.closePath();
        c.fillStyle = f.color;
        c.fill();
      }

      // Soft winter horizon band at top
      const skyGrad = c.createLinearGradient(0, 0, 0, Math.max(72, viewMap.oy));
      skyGrad.addColorStop(0, '#dbeafe');
      skyGrad.addColorStop(0.55, '#e6f3fc');
      skyGrad.addColorStop(1, 'rgba(238, 246, 251, 0)');
      c.fillStyle = skyGrad;
      c.fillRect(0, 0, W, Math.max(78, viewMap.oy + 12));
    }

    function drawLowPolyPine(lx, ly, scaleMul, tint) {
      const sx = toSX(lx);
      const sy = toSY(ly);
      const s = viewMap.scale * scaleMul;
      if (sx < -60 || sx > W + 60 || sy < -60 || sy > H + 60) return;

      c.save();
      c.translate(sx, sy);
      c.scale(s, s);

      // Ground shadow
      c.fillStyle = 'rgba(148, 184, 214, 0.36)';
      c.beginPath();
      c.ellipse(3, 5, 16, 7, 0, 0, Math.PI * 2);
      c.fill();

      // Trunk
      c.fillStyle = PAL.timberDark;
      c.fillRect(-3.5, -4, 7, 9);

      const leftGreen = tint === 0 ? '#5eead4' : '#6ee7b7';
      const rightGreen = tint === 0 ? '#14b8a6' : '#34d399';
      const layers = [
        { y: -6, w: 18, h: 17 },
        { y: -16, w: 14, h: 15 },
        { y: -25, w: 10, h: 13 },
      ];

      for (const L of layers) {
        // Left lit facet
        c.beginPath();
        c.moveTo(0, L.y - L.h);
        c.lineTo(-L.w, L.y);
        c.lineTo(0, L.y + 2.5);
        c.closePath();
        c.fillStyle = leftGreen;
        c.fill();

        // Right shaded facet
        c.beginPath();
        c.moveTo(0, L.y - L.h);
        c.lineTo(L.w, L.y);
        c.lineTo(0, L.y + 2.5);
        c.closePath();
        c.fillStyle = rightGreen;
        c.fill();

        // Snow cap on tip
        c.beginPath();
        c.moveTo(0, L.y - L.h);
        c.lineTo(-L.w * 0.46, L.y - L.h * 0.48);
        c.lineTo(0, L.y - L.h * 0.36);
        c.lineTo(L.w * 0.46, L.y - L.h * 0.48);
        c.closePath();
        c.fillStyle = PAL.snowBright;
        c.fill();
      }
      c.restore();
    }

    function drawSnowfieldArena() {
      const ox = viewMap.ox;
      const oy = viewMap.oy;
      const s = viewMap.scale;
      const aw = WORLD_W * s;
      const ah = WORLD_H * s;

      // Arena drop shadow & wooden low-poly timber border
      c.save();
      drawRoundRect(ox - 8 * s, oy - 8 * s, aw + 16 * s, ah + 16 * s, 14 * s);
      c.fillStyle = PAL.timberMid;
      c.fill();
      c.strokeStyle = PAL.timberDark;
      c.lineWidth = 2 * s;
      c.stroke();

      // Clip to 1000x600 playable field
      drawRoundRect(ox, oy, aw, ah, 8 * s);
      c.clip();

      // 1. Base pastel low-poly green meadow (revealed wherever snow is stripped!)
      c.drawImage(meadowCanvas, 0, 0, WORLD_W, WORLD_H, ox, oy, aw, ah);

      // 2. Snow layer: batch full-snow horizontal spans for ultra-fast rendering,
      //    and draw regenerating/partial snow cells with frosted low-poly patches!
      const cellS = CELL * s;
      for (let gy = 0; gy < GRID_ROWS; gy++) {
        let runStart = -1;
        const rowOff = gy * GRID_COLS;
        for (let gx = 0; gx <= GRID_COLS; gx++) {
          const val = gx < GRID_COLS ? snowGrid[rowOff + gx] : 0;
          if (gx < GRID_COLS && val >= 0.88) {
            if (runStart === -1) runStart = gx;
          } else {
            if (runStart !== -1) {
              const spanCols = gx - runStart;
              const sx = runStart * CELL;
              const sy = gy * CELL;
              const sw = spanCols * CELL;
              c.drawImage(
                snowFullCanvas,
                sx, sy, sw, CELL,
                ox + sx * s, oy + sy * s, sw * s + 0.4, cellS + 0.4
              );
              runStart = -1;
            }
            if (gx < GRID_COLS && val > 0.08) {
              // Partially regenerating snow patch
              const sx = gx * CELL;
              const sy = gy * CELL;
              const inset = (1 - val) * 0.34 * cellS;
              c.save();
              c.globalAlpha = clamp(val * 1.05, 0.15, 0.95);
              c.drawImage(
                snowFullCanvas,
                sx, sy, CELL, CELL,
                ox + sx * s + inset, oy + sy * s + inset,
                cellS - inset * 2, cellS - inset * 2
              );
              c.restore();
            }
          }
        }
      }

      // 3. Crisp icy snow-crust rim where stripped green trails border thick snow
      c.fillStyle = 'rgba(186, 230, 253, 0.75)';
      for (let gy = 0; gy < GRID_ROWS; gy++) {
        const rowOff = gy * GRID_COLS;
        for (let gx = 0; gx < GRID_COLS; gx++) {
          if (snowGrid[rowOff + gx] < 0.42) {
            // If cell above has thick snow, draw sunlit snow-berm lip along top edge
            if (gy > 0 && snowGrid[(gy - 1) * GRID_COLS + gx] >= 0.6) {
              c.fillRect(ox + gx * cellS, oy + gy * cellS, cellS + 0.5, 3.2 * s);
            }
          }
        }
      }

      // Subtle center snowfield divider dots
      c.strokeStyle = 'rgba(125, 211, 252, 0.42)';
      c.lineWidth = 2 * s;
      c.setLineDash([6 * s, 8 * s]);
      c.beginPath();
      c.moveTo(toSX(WORLD_W / 2), oy + 14 * s);
      c.lineTo(toSX(WORLD_W / 2), oy + ah - 14 * s);
      c.stroke();
      c.setLineDash([]);

      c.restore();

      // Corner timber posts on the rink frame
      const corners = [[0, 0], [WORLD_W, 0], [0, WORLD_H], [WORLD_W, WORLD_H]];
      for (const [cx, cy] of corners) {
        c.fillStyle = PAL.timberLight;
        c.strokeStyle = PAL.timberDark;
        c.lineWidth = 1.6 * s;
        c.beginPath();
        c.arc(toSX(cx), toSY(cy), 7 * s, 0, Math.PI * 2);
        c.fill();
        c.stroke();
      }
    }

    function drawFacetedSnowSphere(sx, sy, rPx, rollAngle, rollAxis, highlightTint = PAL.snowBright) {
      c.save();
      c.translate(sx, sy);

      // Base sphere fill
      c.beginPath();
      c.arc(0, 0, rPx, 0, Math.PI * 2);
      c.fillStyle = PAL.snowBase;
      c.fill();

      // Clip interior low-poly facets
      c.save();
      c.beginPath();
      c.arc(0, 0, rPx, 0, Math.PI * 2);
      c.clip();

      // Top-left sunlit low-poly facets & bottom-right cool ice shadow
      c.fillStyle = PAL.snowShade;
      c.beginPath();
      c.arc(rPx * 0.24, rPx * 0.26, rPx * 0.95, 0, Math.PI * 2);
      c.fill();

      c.fillStyle = PAL.snowMid;
      c.beginPath();
      c.arc(-rPx * 0.1, -rPx * 0.1, rPx * 0.86, 0, Math.PI * 2);
      c.fill();

      // Rotating low-poly heptagon/icosahedron facets so players SEE the snowball rolling!
      c.rotate(rollAxis);
      const sides = 6;
      const shift = Math.sin(rollAngle) * rPx * 0.26;
      const cosShift = Math.cos(rollAngle) * rPx * 0.22;
      const facetShades = [highlightTint, '#eaf5fc', '#d5eaf8', '#f5fbff', '#c7e2f5', '#e4f2fb'];
      for (let k = 0; k < sides; k++) {
        const a1 = (k / sides) * Math.PI * 2 + rollAngle * 0.65;
        const a2 = ((k + 1) / sides) * Math.PI * 2 + rollAngle * 0.65;
        c.beginPath();
        c.moveTo(shift * 0.4, cosShift * 0.3);
        c.lineTo(Math.cos(a1) * rPx * 1.05, Math.sin(a1) * rPx * 1.05);
        c.lineTo(Math.cos(a2) * rPx * 1.05, Math.sin(a2) * rPx * 1.05);
        c.closePath();
        c.fillStyle = facetShades[k % facetShades.length];
        c.globalAlpha = 0.62;
        c.fill();
        c.strokeStyle = 'rgba(255, 255, 255, 0.55)';
        c.lineWidth = Math.max(0.8, rPx * 0.04);
        c.stroke();
      }
      c.restore();

      // Crisp specular highlight facet
      c.fillStyle = 'rgba(255, 255, 255, 0.82)';
      c.beginPath();
      c.moveTo(-rPx * 0.48, -rPx * 0.28);
      c.lineTo(-rPx * 0.18, -rPx * 0.58);
      c.lineTo(-rPx * 0.08, -rPx * 0.26);
      c.closePath();
      c.fill();

      // Soft outer contour
      c.beginPath();
      c.arc(0, 0, rPx, 0, Math.PI * 2);
      c.strokeStyle = 'rgba(148, 197, 233, 0.85)';
      c.lineWidth = Math.max(1.2, rPx * 0.06);
      c.stroke();

      c.restore();
    }

    function drawBaseAndSnowman(base) {
      const s = viewMap.scale;
      const sx = toSX(base.x);
      const sy = toSY(base.y);
      const pr = base.r * s;
      const player = base.ownerId === 1 ? state.p1 : state.p2;
      const needed = getNeededTier(base);

      // Check if player currently holds/pushes a ball matching `needed` (with tolerance)
      const activeBall = player.pushedBall || player.carriedBall;
      const readyToStack = !base.completed && activeBall && canBallStackOnBase(activeBall.r, base);

      c.save();
      // Octagonal low-poly snow pedestal
      const sides = 8;
      c.beginPath();
      for (let i = 0; i < sides; i++) {
        const ang = (i / sides) * Math.PI * 2 + Math.PI / 8;
        const px = sx + Math.cos(ang) * pr;
        const py = sy + Math.sin(ang) * pr;
        if (i === 0) c.moveTo(px, py);
        else c.lineTo(px, py);
      }
      c.closePath();
      c.fillStyle = base.ownerId === 1 ? '#fdf2f8' : '#f0f9ff';
      c.fill();
      c.lineWidth = (readyToStack ? 4 : 2.6) * s;
      c.strokeStyle = readyToStack ? TIER_COLORS[needed] : base.color;
      c.stroke();

      // Inner faceted ring
      c.beginPath();
      c.arc(sx, sy, pr * 0.74, 0, Math.PI * 2);
      c.fillStyle = base.ownerId === 1 ? 'rgba(244, 114, 182, 0.14)' : 'rgba(125, 211, 252, 0.2)';
      c.fill();

      // Pulsing beacon ring when player has the exact needed ball ready!
      if (readyToStack) {
        const pulse = 0.5 + 0.5 * Math.sin(state.time * 8);
        c.beginPath();
        c.arc(sx, sy, pr + (4 + pulse * 8) * s, 0, Math.PI * 2);
        c.strokeStyle = TIER_COLORS[needed];
        c.globalAlpha = 0.45 + pulse * 0.4;
        c.lineWidth = 2.5 * s;
        c.stroke();
        c.globalAlpha = 1;
      }

      // Base label below pedestal
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = `800 ${Math.max(10, Math.round(11.5 * s))}px "PingFang SC", system-ui, sans-serif`;
      c.fillStyle = base.color;
      c.fillText(base.ownerId === 1 ? 'P1 雪人台' : 'P2 雪人台', sx, sy + pr + 12 * s);

      // Draw stacked snowman spheres in 2.5D vertical lift
      let liftY = 0;
      const tierVisualRadii = [32, 23, 16];
      for (let idx = 0; idx < base.stack.length; idx++) {
        const piece = base.stack[idx];
        const vr = tierVisualRadii[idx] * s * piece.popAnim;
        const drawY = sy - liftY - vr * 0.25;

        // Shadow on pedestal / lower ball
        c.fillStyle = 'rgba(30, 58, 95, 0.16)';
        c.beginPath();
        c.ellipse(sx, drawY + vr * 0.72, vr * 0.88, vr * 0.36, 0, 0, Math.PI * 2);
        c.fill();

        drawFacetedSnowSphere(sx, drawY, vr, idx * 1.1, 0.3);

        // Cute coat buttons on torso (tier index 1)
        if (idx === 1) {
          c.fillStyle = PAL.ink;
          const dir = base.ownerId === 1 ? 1 : -1;
          c.beginPath();
          c.arc(sx + dir * vr * 0.32, drawY - vr * 0.12, 2.2 * s, 0, Math.PI * 2);
          c.arc(sx + dir * vr * 0.34, drawY + vr * 0.24, 2.2 * s, 0, Math.PI * 2);
          c.fill();
        }

        liftY += vr * 1.12;
      }

      // Triumphant Snowman Face, Scarf, Twig Arms & Carrot Nose Pop on Completion!
      if (base.completed && base.stack.length >= 3) {
        const pop = Math.sin(base.facePop * Math.PI * 0.68) / Math.sin(Math.PI * 0.68);
        const headR = tierVisualRadii[2] * s;
        const headY = sy - (tierVisualRadii[0] * 1.12 + tierVisualRadii[1] * 1.12 + tierVisualRadii[2] * 0.25) * s;
        const torsoY = sy - (tierVisualRadii[0] * 1.12 + tierVisualRadii[1] * 0.25) * s;
        const dir = base.ownerId === 1 ? 1 : -1;

        c.save();
        // Twig arms cheering upward
        c.strokeStyle = PAL.timberDark;
        c.lineWidth = 2.4 * s;
        c.lineCap = 'round';
        const wave = Math.sin(state.time * 10) * 4 * s;
        c.beginPath();
        c.moveTo(sx - 18 * s, torsoY - 2 * s);
        c.lineTo(sx - 34 * s * pop, torsoY - 18 * s + wave);
        c.moveTo(sx + 18 * s, torsoY - 2 * s);
        c.lineTo(sx + 34 * s * pop, torsoY - 18 * s - wave);
        c.stroke();

        // Cozy pastel scarf around neck
        c.strokeStyle = base.color;
        c.lineWidth = 5.5 * s;
        c.beginPath();
        c.moveTo(sx - headR * 0.72, headY + headR * 0.68);
        c.quadraticCurveTo(sx, headY + headR * 0.92, sx + headR * 0.72, headY + headR * 0.68);
        c.stroke();

        // Coal eyes
        c.fillStyle = PAL.ink;
        c.beginPath();
        c.arc(sx + dir * 3 * s - 4.2 * s, headY - 2.5 * s, 2.2 * s * pop, 0, Math.PI * 2);
        c.arc(sx + dir * 3 * s + 4.2 * s, headY - 2.5 * s, 2.2 * s * pop, 0, Math.PI * 2);
        c.fill();

        // Smiling mouth dots
        c.beginPath();
        c.arc(sx + dir * 3 * s - 4 * s, headY + 5 * s, 1.3 * s * pop, 0, Math.PI * 2);
        c.arc(sx + dir * 3 * s, headY + 6.4 * s, 1.3 * s * pop, 0, Math.PI * 2);
        c.arc(sx + dir * 3 * s + 4 * s, headY + 5 * s, 1.3 * s * pop, 0, Math.PI * 2);
        c.fill();

        // Prominent low-poly orange carrot nose!
        const noseLen = 15 * s * pop;
        c.beginPath();
        c.moveTo(sx + dir * 4 * s, headY - 1.2 * s);
        c.lineTo(sx + dir * (4 * s + noseLen), headY + 1.5 * s);
        c.lineTo(sx + dir * 4 * s, headY + 3.4 * s);
        c.closePath();
        c.fillStyle = PAL.carrot;
        c.fill();
        c.strokeStyle = PAL.carrotDeep;
        c.lineWidth = 1 * s;
        c.stroke();
        c.restore();
      } else if (needed > 0) {
        // Ghost Preview showing exact next snowball size required!
        const ghostIdx = base.stack.length; // 0, 1, 2
        const ghostR = tierVisualRadii[ghostIdx] * s;
        const ghostY = sy - liftY - ghostR * 0.25;
        const pulse = 0.65 + 0.35 * Math.sin(state.time * 4.5);

        c.save();
        c.beginPath();
        c.arc(sx, ghostY, ghostR, 0, Math.PI * 2);
        c.fillStyle = TIER_GLOWS[needed];
        c.globalAlpha = 0.2 * pulse;
        c.fill();
        c.globalAlpha = 0.85;
        c.setLineDash([4 * s, 4 * s]);
        c.strokeStyle = TIER_COLORS[needed];
        c.lineWidth = 2.2 * s;
        c.stroke();
        c.setLineDash([]);

        // Ghost prompt text inside/above preview circle
        const promptStr = readyToStack
          ? `✔ 推入叠【${TIER_NAMES[needed]}】!`
          : `需【${TIER_NAMES[needed]}】(${ghostIdx + 1}/3)`;
        const fontPx = Math.max(10, Math.round(11.5 * s));
        c.font = `900 ${fontPx}px "PingFang SC", system-ui, sans-serif`;
        const tw = c.measureText(promptStr).width + 10 * s;
        const pillY = ghostY - ghostR - 11 * s;
        drawRoundRect(sx - tw / 2, pillY - 9 * s, tw, 18 * s, 9 * s);
        c.fillStyle = readyToStack ? TIER_COLORS[needed] : 'rgba(255, 255, 255, 0.92)';
        c.fill();
        c.strokeStyle = TIER_COLORS[needed];
        c.lineWidth = 1.4 * s;
        c.stroke();

        c.fillStyle = readyToStack ? PAL.white : TIER_COLORS[needed];
        c.fillText(promptStr, sx, pillY);
        c.restore();
      }

      c.restore();
    }

    function drawSnowball(b) {
      if (b.carrier) return; // Drawn held in player's arms!
      const s = viewMap.scale;
      const sx = toSX(b.x);
      const sy = toSY(b.y);
      const rPx = b.r * s * b.scalePop;
      const tier = b.tier;
      const ringColor = TIER_COLORS[tier];

      c.save();
      // Ground shadow
      c.fillStyle = 'rgba(30, 58, 95, 0.19)';
      c.beginPath();
      c.ellipse(sx + 2 * s, sy + rPx * 0.58, rPx * 0.96, rPx * 0.46, 0, 0, Math.PI * 2);
      c.fill();

      // Colored size-category base ring + growth progress arc to next tier!
      c.beginPath();
      c.arc(sx, sy, rPx + 3.5 * s, 0, Math.PI * 2);
      if (tier === 0) c.setLineDash([4 * s, 4 * s]);
      c.strokeStyle = ringColor;
      c.globalAlpha = 0.72;
      c.lineWidth = (tier >= 1 ? 2.6 : 1.8) * s;
      c.stroke();
      c.setLineDash([]);
      c.globalAlpha = 1;

      // Growth progress arc toward next tier
      if (b.pusher && tier < 3) {
        const loM = tier === 0 ? MASS_MIN : tier === 1 ? MASS_SMALL : MASS_MED;
        const hiM = tier === 0 ? MASS_SMALL : tier === 1 ? MASS_MED : MASS_LARGE;
        const prog = clamp((b.mass - loM) / (hiM - loM), 0, 1);
        c.beginPath();
        c.arc(sx, sy, rPx + 6 * s, -Math.PI / 2, -Math.PI / 2 + prog * Math.PI * 2);
        c.strokeStyle = TIER_COLORS[tier + 1];
        c.lineWidth = 2.4 * s;
        c.stroke();
      }

      // Faceted low-poly snowball body
      drawFacetedSnowSphere(sx, sy, rPx, b.rollAngle, b.rollAxis);

      // Clear size category badge on ball (小 / 中 / 大 / 雪团)
      const badgeText = TIER_NAMES[tier];
      const badgeFont = Math.max(9, Math.round((tier === 0 ? 9.5 : 11.5) * s));
      c.font = `900 ${badgeFont}px "PingFang SC", system-ui, sans-serif`;
      const bw = c.measureText(badgeText).width + 8 * s;
      const bh = 15 * s;
      const by = sy - rPx - 6 * s;

      drawRoundRect(sx - bw / 2, by - bh / 2, bw, bh, 7 * s);
      c.fillStyle = tier === 0 ? 'rgba(100, 116, 139, 0.88)' : ringColor;
      c.fill();
      c.strokeStyle = PAL.white;
      c.lineWidth = 1.3 * s;
      c.stroke();

      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = PAL.white;
      c.fillText(badgeText, sx, by + 0.5 * s);

      c.restore();
    }

    function drawPlayer(p) {
      const s = viewMap.scale;
      const rx = ctx.smoothNet('p' + p.id + 'x', p.x, 6.8, 180);
      const ry = ctx.smoothNet('p' + p.id + 'y', p.y, 6.8, 180);
      const sx = toSX(rx);
      const sy = toSY(ry);
      const pr = p.r * s;
      const knocked = p.knockdownTimer > 0;

      // Blink during wakeup invulnerability
      if (!knocked && p.invulnTimer > 0 && Math.floor(state.time * 18) % 2 === 0) {
        c.save();
        c.globalAlpha = 0.52;
      } else {
        c.save();
      }

      // Ground shadow
      c.fillStyle = 'rgba(30, 58, 95, 0.22)';
      c.beginPath();
      c.ellipse(sx, sy + pr * 0.58, pr * 1.02, pr * 0.52, 0, 0, Math.PI * 2);
      c.fill();

      // Fluttering winter scarf trail behind player
      if (p.scarf.length >= 2) {
        c.beginPath();
        c.moveTo(toSX(p.scarf[0].x), toSY(p.scarf[0].y));
        for (let i = 1; i < p.scarf.length; i++) {
          c.lineTo(toSX(p.scarf[i].x), toSY(p.scarf[i].y));
        }
        c.strokeStyle = p.deepColor;
        c.lineWidth = 6.2 * s;
        c.lineCap = 'round';
        c.lineJoin = 'round';
        c.stroke();

        c.strokeStyle = p.brightColor;
        c.lineWidth = 3.2 * s;
        c.stroke();
      }

      const bob = knocked ? 0 : Math.abs(Math.sin(p.stepPhase)) * 2.5 * s;
      c.save();
      c.translate(sx, sy - bob);
      if (knocked) {
        c.rotate(Math.sin(state.time * 22) * 0.35 + 0.55);
      } else {
        c.rotate(p.facingAngle);
      }

      // Little winter boots peeking under puffy jacket
      const stride = knocked ? 4 : Math.sin(p.stepPhase) * 4.5;
      c.fillStyle = PAL.timberDark;
      c.beginPath();
      c.arc(stride * s, -6.5 * s, 4.2 * s, 0, Math.PI * 2);
      c.arc(-stride * s, 6.5 * s, 4.2 * s, 0, Math.PI * 2);
      c.fill();

      // Low-poly quilted puffy jacket (octagonal faceted winter parka)
      const oct = 8;
      c.beginPath();
      for (let i = 0; i < oct; i++) {
        const a = (i / oct) * Math.PI * 2;
        const rx = Math.cos(a) * pr * 0.98;
        const ry = Math.sin(a) * pr * 1.05;
        if (i === 0) c.moveTo(rx, ry);
        else c.lineTo(rx, ry);
      }
      c.closePath();
      c.fillStyle = p.mainColor;
      c.fill();
      c.strokeStyle = p.deepColor;
      c.lineWidth = 1.8 * s;
      c.stroke();

      // Sunlit front/left parka facet highlight
      c.beginPath();
      c.arc(-2 * s, -2 * s, pr * 0.72, -Math.PI * 0.85, Math.PI * 0.25);
      c.fillStyle = p.brightColor;
      c.globalAlpha = 0.55;
      c.fill();
      c.globalAlpha = 1;

      // Mittens reaching forward (pushing ball or hugging carried small ball!)
      const reach = p.pushedBall ? pr * 0.92 : p.carriedBall ? pr * 0.82 : pr * 0.65;
      const spread = p.carriedBall ? 7.5 * s : 9.5 * s;
      c.fillStyle = PAL.white;
      c.strokeStyle = p.deepColor;
      c.lineWidth = 1.4 * s;
      for (const side of [-1, 1]) {
        c.beginPath();
        c.arc(reach, side * spread, 4.6 * s, 0, Math.PI * 2);
        c.fill();
        c.stroke();
      }

      // Cream knit winter beanie + pastel pom-pom on head
      c.beginPath();
      c.arc(-1 * s, 0, pr * 0.64, 0, Math.PI * 2);
      c.fillStyle = '#fff8f6';
      c.fill();
      c.strokeStyle = p.deepColor;
      c.lineWidth = 1.5 * s;
      c.stroke();

      // Rosy cheeks / visor peek in front of beanie
      c.fillStyle = '#fde68a';
      c.beginPath();
      c.arc(5.2 * s, 0, 4.2 * s, -1.1, 1.1);
      c.fill();

      // Pom-pom on top of beanie
      c.beginPath();
      c.arc(-4.2 * s, 0, 4.6 * s, 0, Math.PI * 2);
      c.fillStyle = p.brightColor;
      c.fill();
      c.strokeStyle = PAL.white;
      c.lineWidth = 1.1 * s;
      c.stroke();

      c.restore();

      // If carrying a small ball, draw it held high in arms with emerald badge!
      if (p.carriedBall) {
        const cb = p.carriedBall;
        const holdX = sx + Math.cos(p.facingAngle) * (pr * 0.85);
        const holdY = sy + Math.sin(p.facingAngle) * (pr * 0.85) - 10 * s - bob;
        const cr = cb.r * s;
        drawFacetedSnowSphere(holdX, holdY, cr, cb.rollAngle, p.facingAngle);
        c.beginPath();
        c.arc(holdX, holdY, cr + 2.5 * s, 0, Math.PI * 2);
        c.strokeStyle = TIER_COLORS[cb.tier];
        c.lineWidth = 2 * s;
        c.stroke();
      }

      // Dizzy spinning stars & timer bar when knocked down (0.8s)
      if (knocked) {
        for (let k = 0; k < 3; k++) {
          const ang = state.time * 7 + (k * Math.PI * 2) / 3;
          const dx = sx + Math.cos(ang) * 15 * s;
          const dy = sy - 22 * s + Math.sin(ang) * 5 * s;
          c.fillStyle = PAL.goldBright;
          c.beginPath();
          c.arc(dx, dy, 3.2 * s, 0, Math.PI * 2);
          c.fill();
        }
      }

      // Compact P1 / P2 tag
      c.font = `900 ${Math.max(10, Math.round(11 * s))}px "PingFang SC", system-ui, sans-serif`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      const tagY = sy + pr + 11 * s;
      c.strokeStyle = PAL.white;
      c.lineWidth = 3 * s;
      c.strokeText(p.id === 1 ? 'P1' : 'P2', sx, tagY);
      c.fillStyle = p.deepColor;
      c.fillText(p.id === 1 ? 'P1' : 'P2', sx, tagY);

      c.restore();
    }

    function drawEffectsAndSnowfall() {
      const s = viewMap.scale;

      // Shock rings
      for (const sr of shockRings) {
        const alpha = clamp(sr.life / sr.maxLife, 0, 1);
        c.save();
        c.globalAlpha = alpha * 0.75;
        c.strokeStyle = sr.color;
        c.lineWidth = 3 * s * alpha;
        c.beginPath();
        c.arc(toSX(sr.lx), toSY(sr.ly), sr.r * s, 0, Math.PI * 2);
        c.stroke();
        c.restore();
      }

      // Snow puffs & bursts
      for (const pt of particles) {
        const alpha = clamp(pt.life / pt.maxLife, 0, 1);
        c.save();
        c.globalAlpha = alpha;
        c.fillStyle = pt.color;
        c.beginPath();
        c.arc(toSX(pt.lx), toSY(pt.ly), pt.r * s * (0.5 + alpha * 0.5), 0, Math.PI * 2);
        c.fill();
        c.restore();
      }

      // Falling snow across entire viewport (diagonal blizzard gusts during blizzard!)
      const isBliz = state.blizzardState === 'active';
      c.save();
      if (isBliz) {
        c.fillStyle = 'rgba(186, 230, 253, 0.14)';
        c.fillRect(0, 0, W, H);
      }
      for (const f of snowflakes) {
        const fx = f.nx * W;
        const fy = f.ny * H;
        c.globalAlpha = isBliz ? Math.min(0.95, f.alpha + 0.25) : f.alpha;
        c.fillStyle = PAL.white;
        if (isBliz) {
          c.strokeStyle = PAL.white;
          c.lineWidth = f.r * 0.85;
          c.lineCap = 'round';
          c.beginPath();
          c.moveTo(fx, fy);
          c.lineTo(fx + 10, fy - 4);
          c.stroke();
        } else {
          c.beginPath();
          c.arc(fx, fy, f.r, 0, Math.PI * 2);
          c.fill();
        }
      }
      c.restore();

      // Bold Chinese Callouts
      for (const co of callouts) {
        const t = 1 - co.life / co.maxLife;
        const pop = t < 0.14 ? lerp(0.65, 1.15, t / 0.14) : t < 0.28 ? lerp(1.15, 1.0, (t - 0.14) / 0.14) : 1.0;
        const alpha = co.life < 0.25 ? co.life / 0.25 : 1;
        c.save();
        c.globalAlpha = clamp(alpha, 0, 1);
        const px = clamp(toSX(co.lx), 90, W - 90);
        const py = clamp(toSY(co.ly), 66, H - 44);
        c.translate(px, py);
        c.scale(pop, pop);
        const fontPx = Math.max(13, Math.round(co.size * s));
        c.font = `900 ${fontPx}px "PingFang SC", "Hiragino Sans GB", system-ui, sans-serif`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.lineJoin = 'round';
        c.strokeStyle = PAL.white;
        c.lineWidth = 4.5;
        c.strokeText(co.text, 0, 0);
        c.fillStyle = co.color;
        c.fillText(co.text, 0, 0);
        c.restore();
      }
    }

    function drawTopScoreboard() {
      // Strictly keep top-right (x > W - 190, y < 56) completely EMPTY!
      const maxBarW = Math.max(300, W - 214);
      const barW = Math.min(560, maxBarW);
      const bx = Math.max(14, Math.min((W - barW) / 2, W - 198 - barW));
      const by = 8;
      const bh = 42;

      c.save();
      drawRoundRect(bx, by, barW, bh, 13);
      c.fillStyle = 'rgba(255, 255, 255, 0.88)';
      c.fill();
      c.strokeStyle = 'rgba(125, 211, 252, 0.85)';
      c.lineWidth = 1.8;
      c.stroke();

      const midX = bx + barW / 2;
      const cy = by + bh / 2;
      const target = getTargetScore();

      // Center Round Timer & Blizzard badge
      const secs = Math.ceil(state.roundTimer);
      const mm = String(Math.floor(secs / 60)).padStart(1, '0');
      const ss = String(secs % 60).padStart(2, '0');
      const timeStr = state.overtime ? '⚡加时决胜' : `${mm}:${ss}`;

      drawRoundRect(midX - 48, by + 5, 96, bh - 10, 9);
      c.fillStyle = state.blizzardState === 'active'
        ? '#0284c7'
        : state.overtime || secs <= 15
          ? '#fef2f2'
          : '#f0f9ff';
      c.fill();

      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = '900 15px "PingFang SC", system-ui, sans-serif';
      c.fillStyle = state.blizzardState === 'active'
        ? PAL.white
        : state.overtime || secs <= 15
          ? '#dc2626'
          : PAL.ink;
      c.fillText(state.blizzardState === 'active' ? `🌨️ ${timeStr}` : timeStr, midX, cy - 4);

      c.font = '700 9.5px "PingFang SC", system-ui, sans-serif';
      c.fillStyle = state.blizzardState === 'active' ? '#e0f2fe' : PAL.inkSoft;
      c.fillText(
        state.blizzardState === 'active' ? '暴风雪积雪中' : `第${state.round}局 · 先${target}胜`,
        midX,
        cy + 11
      );

      // P1 Left Side: Score + 3-tier snowman stack dots
      const b1Count = state.bases[0]?.stack.length || 0;
      c.textAlign = 'left';
      c.font = '900 15px "PingFang SC", system-ui, sans-serif';
      c.fillStyle = PAL.pinkDeep;
      c.fillText(`P1  ${state.p1.score}`, bx + 14, cy);

      for (let k = 0; k < 3; k++) {
        const dotR = 6.2 - k * 1.1;
        const dx = bx + 78 + k * 17;
        c.beginPath();
        c.arc(dx, cy, dotR, 0, Math.PI * 2);
        c.fillStyle = k < b1Count ? PAL.pink : 'rgba(203, 213, 225, 0.55)';
        c.fill();
        c.strokeStyle = PAL.pinkDeep;
        c.lineWidth = 1.2;
        c.stroke();
      }

      // P2 Right Side: 3-tier snowman stack dots + Score
      const b2Count = state.bases[1]?.stack.length || 0;
      c.textAlign = 'right';
      c.font = '900 15px "PingFang SC", system-ui, sans-serif';
      c.fillStyle = PAL.skyDeep;
      c.fillText(`${state.p2.score}  P2`, bx + barW - 14, cy);

      for (let k = 0; k < 3; k++) {
        const dotR = 6.2 - k * 1.1;
        const dx = bx + barW - 78 - k * 17;
        c.beginPath();
        c.arc(dx, cy, dotR, 0, Math.PI * 2);
        c.fillStyle = k < b2Count ? PAL.skyIce : 'rgba(203, 213, 225, 0.55)';
        c.fill();
        c.strokeStyle = PAL.skyDeep;
        c.lineWidth = 1.2;
        c.stroke();
      }

      c.restore();
    }

    function drawPersistentControlsStrip() {
      const stripH = 24;
      const y = H - stripH - 3;
      const w = Math.min(770, W - 20);
      const x = (W - w) / 2;

      c.save();
      drawRoundRect(x, y, w, stripH, 8);
      c.fillStyle = 'rgba(30, 41, 59, 0.72)';
      c.fill();

      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = '#f8fafc';
      c.font = `700 ${W < 760 ? 10 : 11.5}px "PingFang SC", system-ui, sans-serif`;
      c.fillText(
        'P1: WASD推雪球 · F放下/抱起/搓球 ｜ 底座叠【大→中→小】成雪人即胜 · 大球撞小球吞并 ｜ P2: IJKL推雪球 · O放下/抱起/搓球',
        W / 2,
        y + stripH / 2 + 0.5
      );
      c.restore();
    }

    function drawQuickGuideCard() {
      if (firstLoadTutorialTimer <= 0 || state.phase === 'matchover') return;
      const alpha = clamp(firstLoadTutorialTimer / 0.4, 0, 1);
      const cw = Math.min(468, W - 32);
      const ch = 136;
      const cx = (W - cw) / 2;
      const cy = Math.max(58, viewMap.oy + 10);

      c.save();
      c.globalAlpha = alpha * 0.93;
      drawRoundRect(cx, cy, cw, ch, 14);
      c.fillStyle = 'rgba(255, 255, 255, 0.92)';
      c.fill();
      c.strokeStyle = PAL.skyDeep;
      c.lineWidth = 2;
      c.stroke();

      // Header + non-blocking hint
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.font = '900 14px "PingFang SC", system-ui, sans-serif';
      c.fillStyle = PAL.skyDeep;
      c.fillText('⛄ 玩法速览 · 滚雪吞并堆雪人', cx + 16, cy + 20);

      c.textAlign = 'right';
      c.font = '700 11px "PingFang SC", system-ui, sans-serif';
      c.fillStyle = PAL.inkSoft;
      c.fillText('直接按键开玩 · 任意键收起', cx + cw - 14, cy + 20);

      // Mini visual diagram on the right: 大 + 中 + 小 stacked snowman icon
      const iconX = cx + cw - 44;
      const iconBaseY = cy + 108;
      const radii = [14, 10, 7];
      let lift = 0;
      for (let i = 0; i < 3; i++) {
        const r = radii[i];
        c.beginPath();
        c.arc(iconX, iconBaseY - lift - r * 0.5, r, 0, Math.PI * 2);
        c.fillStyle = PAL.snowBase;
        c.fill();
        c.strokeStyle = TIER_COLORS[3 - i];
        c.lineWidth = 2;
        c.stroke();
        lift += r * 1.35;
      }
      // Tiny carrot nose on diagram
      c.fillStyle = PAL.carrot;
      c.beginPath();
      c.moveTo(iconX + 3, iconBaseY - lift + 5);
      c.lineTo(iconX + 13, iconBaseY - lift + 7);
      c.lineTo(iconX + 3, iconBaseY - lift + 9);
      c.closePath();
      c.fill();

      // 3 concise rule lines
      c.textAlign = 'left';
      c.font = '700 12px "PingFang SC", system-ui, sans-serif';
      c.fillStyle = PAL.ink;
      c.fillText('1. 滚雪长大：推球铲过白雪变大变沉，草地会随降雪与暴风雪恢复', cx + 16, cy + 49);
      c.fillText('2. 叠满三层：在自家台按【大 → 中 → 小】叠成雪人即胜！(F/O抱小球防变大)', cx + 16, cy + 76);
      c.fillText('3. 冲撞破坏：大球撞小球直接吞并！还能撞飞对手雪人层、撞翻对手0.8秒', cx + 16, cy + 103);

      c.restore();
    }

    function drawRoundBanner() {
      if (state.phase === 'intro' && firstLoadTutorialTimer <= 0.1) {
        c.save();
        const bw = 240;
        const bh = 54;
        drawRoundRect((W - bw) / 2, (H - bh) / 2 - 20, bw, bh, 14);
        c.fillStyle = 'rgba(255, 255, 255, 0.92)';
        c.fill();
        c.strokeStyle = PAL.skyDeep;
        c.lineWidth = 2.4;
        c.stroke();
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.font = '900 20px "PingFang SC", system-ui, sans-serif';
        c.fillStyle = PAL.ink;
        c.fillText(`第 ${state.round} 局 · 准备滚雪!`, W / 2, (H - bh) / 2 + 7);
        c.restore();
      } else if (state.phase === 'roundend') {
        const winColor = state.roundWinner === 1 ? PAL.pinkDeep : PAL.skyDeep;
        const cw = Math.min(430, W - 36);
        const ch = 82;
        const cx = (W - cw) / 2;
        const cy = Math.max(62, viewMap.oy + 14);

        c.save();
        drawRoundRect(cx, cy, cw, ch, 16);
        c.fillStyle = 'rgba(255, 255, 255, 0.94)';
        c.fill();
        c.strokeStyle = winColor;
        c.lineWidth = 3;
        c.stroke();

        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.font = '900 21px "PingFang SC", system-ui, sans-serif';
        c.fillStyle = winColor;
        const title = state.roundWinner === 1 ? '⛄ P1 粉绒雪团 拿下本局!' : '⛄ P2 薄荷雪团 拿下本局!';
        c.fillText(title, W / 2, cy + 28);

        c.font = '700 13px "PingFang SC", system-ui, sans-serif';
        c.fillStyle = PAL.inkSoft;
        c.fillText(state.roundReason, W / 2, cy + 56);
        c.restore();
      }
    }

    function drawMatchOverOverlay() {
      if (state.phase !== 'matchover') return;
      c.save();
      c.fillStyle = 'rgba(15, 23, 42, 0.56)';
      c.fillRect(0, 0, W, H);

      const cw = Math.min(446, W - 32);
      const ch = 332;
      const cx = (W - cw) / 2;
      const cy = (H - ch) / 2;
      const winColor = state.winner === 1 ? PAL.pinkDeep : PAL.skyDeep;
      const winTitle = state.winner === 1 ? 'P1 粉绒雪团 夺得雪原冠军!' : 'P2 薄荷雪团 夺得雪原冠军!';

      c.shadowColor = 'rgba(15, 23, 42, 0.32)';
      c.shadowBlur = 26;
      drawRoundRect(cx, cy, cw, ch, 18);
      c.fillStyle = '#ffffff';
      c.fill();
      c.shadowColor = 'transparent';
      c.strokeStyle = winColor;
      c.lineWidth = 3.2;
      c.stroke();

      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = PAL.gold;
      c.font = '900 13px "PingFang SC", system-ui, sans-serif';
      c.fillText('❄️ SNOWBALL ROLL SHOWDOWN · 堆雪人大战总冠军 ❄️', W / 2, cy + 30);

      c.fillStyle = winColor;
      c.font = '900 23px "PingFang SC", system-ui, sans-serif';
      c.fillText(winTitle, W / 2, cy + 64);

      c.fillStyle = PAL.ink;
      c.font = '900 36px system-ui, sans-serif';
      c.fillText(`${state.p1.score}  :  ${state.p2.score}`, W / 2, cy + 108);

      // Mechanic-specific stats card
      drawRoundRect(cx + 22, cy + 136, cw - 44, 114, 12);
      c.fillStyle = PAL.snowBase;
      c.fill();
      c.strokeStyle = 'rgba(125, 211, 252, 0.6)';
      c.lineWidth = 1.4;
      c.stroke();

      c.fillStyle = PAL.inkSoft;
      c.font = '700 12.5px "PingFang SC", system-ui, sans-serif';
      const p1 = state.p1;
      const p2 = state.p2;
      c.fillText(`成功堆叠雪球:  P1 ${p1.layersStacked} 层   |   P2 ${p2.layersStacked} 层`, W / 2, cy + 158);
      c.fillText(`大球吞并对手:  P1 ${p1.absorbs} 次   |   P2 ${p2.absorbs} 次`, W / 2, cy + 183);
      c.fillText(`撞塌雪人 / 撞翻:  P1 ${p1.knockoffs}/${p1.knockdowns}   |   P2 ${p2.knockoffs}/${p2.knockdowns}`, W / 2, cy + 208);
      c.fillText(`滚雪清扫面积:  P1 ${Math.round(p1.snowCleared)} m²   |   P2 ${Math.round(p2.snowCleared)} m²`, W / 2, cy + 233);

      // Clickable Rematch Button
      const bw = 216;
      const bh = 44;
      const bx = W / 2 - bw / 2;
      const by = cy + ch - 62;
      rematchRect = { x: bx, y: by, w: bw, h: bh };

      drawRoundRect(bx, by, bw, bh, 11);
      c.fillStyle = winColor;
      c.fill();
      c.fillStyle = PAL.white;
      c.font = '900 15px "PingFang SC", system-ui, sans-serif';
      c.fillText('再来一局 (空格 / 回车)', W / 2, by + bh / 2);

      c.restore();
    }

    function render() {
      if (ctx.isHeadlessFastForward?.()) return;
      c.save();
      if (state.shake > 0.1) {
        const t = state.time || 0;
        c.translate(Math.sin(t * 97.3) * 0.5 * state.shake, Math.cos(t * 113.7) * 0.5 * state.shake);
      }

      drawOuterLowPolyVista();
      for (const tree of outerPines) {
        if (tree.ly < 300) drawLowPolyPine(tree.lx, tree.ly, tree.s, tree.tint);
      }

      drawSnowfieldArena();

      // Depth-sort entities (bases, snowballs, players) by y so 2.5D overlap looks crisp!
      const drawables = [];
      for (const base of state.bases) {
        drawables.push({ y: base.y, fn: () => drawBaseAndSnowman(base) });
      }
      for (const b of state.balls) {
        if (!b.carrier) drawables.push({ y: b.y + b.r * 0.25, fn: () => drawSnowball(b) });
      }
      drawables.push({ y: state.p1.y + state.p1.r * 0.25, fn: () => drawPlayer(state.p1) });
      drawables.push({ y: state.p2.y + state.p2.r * 0.25, fn: () => drawPlayer(state.p2) });
      drawables.sort((a, b) => a.y - b.y);
      for (const item of drawables) item.fn();

      for (const tree of outerPines) {
        if (tree.ly >= 300) drawLowPolyPine(tree.lx, tree.ly, tree.s, tree.tint);
      }

      drawEffectsAndSnowfall();
      drawTopScoreboard();
      drawRoundBanner();
      drawQuickGuideCard();
      drawPersistentControlsStrip();
      drawMatchOverOverlay();

      c.restore();
    }

    // ---- Input Handling (ONLY 5 keys per player + Space/Enter rematch) ----
    const PREVENT_CODES = new Set(['Space', 'Enter', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

    ctx.onKey((e) => {
      if (PREVENT_CODES.has(e.code)) e.preventDefault();
      heldKeys.add(e.code);
      if (e.repeat) return;

      // Any keypress dismisses the non-blocking quick-guide card early
      if (firstLoadTutorialTimer > 0.32 && state.phase !== 'matchover') {
        firstLoadTutorialTimer = 0.32;
      }

      if (state.phase === 'matchover') {
        if (e.code === 'Space' || e.code === 'Enter') {
          resetMatch();
        }
        return;
      }

      if (e.code === 'KeyF') {
        handlePlayerAction(state.p1);
      } else if (e.code === 'Enter') {
        handlePlayerAction(state.p2);
      }
    }, 'keydown');

    ctx.onKey((e) => {
      heldKeys.delete(e.code);
    }, 'keyup');

    const onPointerDown = (e) => {
      if (firstLoadTutorialTimer > 0.32 && state.phase !== 'matchover') {
        firstLoadTutorialTimer = 0.32;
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

    bakeLowPolyArenaTextures();
    initSnowflakes();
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
