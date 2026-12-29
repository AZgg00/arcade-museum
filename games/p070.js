// p070 (#178) - 少林长棍·梅花桩 (Shaolin Staff: Plum Pillars)
// Visual Style: 宣纸淡墨与朱砂梅花 (Ink-Wash Rice Paper & Cinnabar Plum Blossoms)
// Palette: ['#f7f2e7', '#b91c1c', '#1f2937']

export default {
  id: 'p070',
  mount(container, ctx) {
    const { clamp, lerp, createHiDPICanvas, createSeededRng } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;

    const PAL = {
      paper: '#f7f2e7',
      paperLight: '#fcf9f2',
      paperWarm: '#ede4d2',
      paperDeep: '#dfd2ba',
      crimson: '#b91c1c',
      crimsonBright: '#dc2626',
      crimsonDark: '#7f1d1d',
      crimsonSoft: '#fca5a5',
      ink: '#1f2937',
      inkDeep: '#111827',
      inkMid: '#374151',
      inkSoft: '#57534e',
      inkMist: '#6b7280',
      gold: '#c28b2c',
      goldBright: '#f59e0b',
      goldPale: '#fef3c7',
      sashP2: '#e7e0d0',
      sashP2Edge: '#94a3b8',
      skin: '#e6b891',
      skinShade: '#c89166',
      woodTop: '#be9568',
      woodMid: '#785435',
      woodDark: '#3f2917',
      rope: '#cbb48a',
      staffP1: '#c88c42',
      staffP2: '#8a7357',
      white: '#ffffff',
    };

    const DEFAULT_TARGET = 5;
    function getTargetScore() {
      const cfg = ctx.getCustomScoreConfig?.();
      return cfg && cfg.targetScore > 0 ? cfg.targetScore : DEFAULT_TARGET;
    }

    const PILLAR_COUNT = 7;
    const PILLAR_X = [170, 280, 390, 500, 610, 720, 830];
    const PILLAR_Y = [14, -4, -18, -28, -18, -4, 14];
    const STRIKE_RANGE = 132;
    const ANTI_AIR_RANGE = 138;
    const PARRY_RANGE = 148;
    const HOP_DUR = 0.15;
    const CLOUD_SPLASH_Y = 178;

    const FONT_SERIF = '"Songti SC", "STSong", "Noto Serif SC", "PingFang SC", Georgia, serif';
    const FONT_SANS = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, sans-serif';

    const heldKeys = new Set();
    const viewMap = { ox: 0, scale: 1, floorY: 0, charScale: 1 };
    let paperCanvas = null;
    let mountains = [];
    let plumBranches = [];
    let clouds = [];
    let petals = [];
    let sparks = [];
    let puffs = [];
    let rings = [];
    let inkDrops = [];
    let splinters = [];
    let sweatDrops = [];
    let smears = [];
    let callouts = [];
    let pillars = [];
    let looseStaff = null;
    let rematchRect = { x: 0, y: 0, w: 0, h: 0 };
    let hoverRematch = false;
    let lastReportedTarget = DEFAULT_TARGET;
    let state = null;

    function computeViewMap() {
      const sidePad = Math.max(14, W * 0.025);
      viewMap.scale = (W - sidePad * 2) / 1000;
      viewMap.ox = sidePad;
      viewMap.floorY = clamp(H * 0.68, 220, Math.max(220, H - 140));
      viewMap.charScale = clamp(Math.min(viewMap.scale, H / 530), 0.48, 1.16);
    }

    function toX(lx) { return viewMap.ox + lx * viewMap.scale; }
    function toY(ly) { return viewMap.floorY + ly * viewMap.scale; }

    // ---- Cached Rice Paper & Procedural Ink-Wash Scenery ----
    function buildPaperCache() {
      const _tc = (globalThis.__ARCADE_TEX_CACHE ||= {});
      const _key = `p070_${W}_${H}`;
      if (_tc[_key]) {
        paperCanvas = _tc[_key];
        return;
      }
      const pc = document.createElement('canvas');
      pc.width = Math.max(1, W);
      pc.height = Math.max(1, H);
      const g = pc.getContext('2d');
      const rng = createSeededRng(70178);

      const bg = g.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, PAL.paperLight);
      bg.addColorStop(0.45, PAL.paper);
      bg.addColorStop(0.82, PAL.paperWarm);
      bg.addColorStop(1, PAL.paperDeep);
      g.fillStyle = bg;
      g.fillRect(0, 0, W, H);

      // Soft organic tea-stain rice paper washes
      for (let i = 0; i < 14; i++) {
        const rx = rng() * W;
        const ry = rng() * H;
        const rad = 110 + rng() * 240;
        const rg = g.createRadialGradient(rx, ry, 0, rx, ry, rad);
        rg.addColorStop(0, i % 3 === 0 ? 'rgba(194,166,120,0.08)' : 'rgba(148,136,118,0.05)');
        rg.addColorStop(1, 'rgba(194,166,120,0)');
        g.fillStyle = rg;
        g.fillRect(rx - rad, ry - rad, rad * 2, rad * 2);
      }

      // Faint handmade xuan-paper fibers & mineral speckles
      g.lineWidth = 0.7;
      for (let i = 0; i < 320; i++) {
        const fx = rng() * W;
        const fy = rng() * H;
        const fl = 4 + rng() * 14;
        const fa = rng() * Math.PI * 2;
        g.strokeStyle = `rgba(92,76,56,${0.025 + rng() * 0.045})`;
        g.beginPath();
        g.moveTo(fx, fy);
        g.lineTo(fx + Math.cos(fa) * fl, fy + Math.sin(fa) * fl);
        g.stroke();
      }
      for (let i = 0; i < 240; i++) {
        g.fillStyle = `rgba(68,55,40,${0.03 + rng() * 0.05})`;
        g.fillRect(rng() * W, rng() * H, 1.2, 1.2);
      }

      // Misty vermilion morning sun disc (upper-left-center, keeping top-right clean)
      const sunX = W * 0.29;
      const sunY = Math.max(96, H * 0.28);
      const sunR = clamp(Math.min(W, H) * 0.14, 46, 98);
      const sunGlow = g.createRadialGradient(sunX, sunY, sunR * 0.2, sunX, sunY, sunR * 2.1);
      sunGlow.addColorStop(0, 'rgba(185,28,28,0.18)');
      sunGlow.addColorStop(0.5, 'rgba(185,28,28,0.06)');
      sunGlow.addColorStop(1, 'rgba(185,28,28,0)');
      g.fillStyle = sunGlow;
      g.beginPath();
      g.arc(sunX, sunY, sunR * 2.1, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = 'rgba(185,28,28,0.17)';
      g.beginPath();
      g.arc(sunX, sunY, sunR, 0, Math.PI * 2);
      g.fill();

      // Subtle vertical scroll calligraphy & square artist seal on far-left margin
      if (W > 700) {
        const vx = Math.max(30, W * 0.048);
        const vy = Math.max(150, H * 0.34);
        g.save();
        g.fillStyle = 'rgba(31,41,55,0.19)';
        g.font = `700 15px ${FONT_SERIF}`;
        g.textAlign = 'center';
        const line1 = '禅武合一';
        const line2 = '梅桩破云';
        for (let i = 0; i < line1.length; i++) g.fillText(line1[i], vx + 18, vy + i * 20);
        for (let i = 0; i < line2.length; i++) g.fillText(line2[i], vx - 2, vy + 10 + i * 20);
        // Tiny vermilion chop seal
        g.fillStyle = 'rgba(185,28,28,0.68)';
        g.fillRect(vx - 10, vy + 88, 16, 16);
        g.fillStyle = PAL.paperLight;
        g.font = `900 9px ${FONT_SERIF}`;
        g.textBaseline = 'middle';
        g.fillText('少', vx - 2, vy + 96);
        g.restore();
      }

      // Soft warm scroll vignette
      const vig = g.createRadialGradient(W * 0.5, H * 0.48, Math.min(W, H) * 0.35, W * 0.5, H * 0.5, Math.max(W, H) * 0.72);
      vig.addColorStop(0, 'rgba(31,26,20,0)');
      vig.addColorStop(1, 'rgba(62,48,32,0.16)');
      g.fillStyle = vig;
      g.fillRect(0, 0, W, H);
      paperCanvas = pc;
      _tc[_key] = pc;
    }

    function initScenery() {
      const rng = createSeededRng(202570);
      // 3 parallax ink-wash Songshan mountain ridges
      mountains = [
        { baseY: 0.62, amp: 0.24, alpha: 0.085, speed: 1.6, pts: [], ridge: 'rgba(31,41,55,0.08)' },
        { baseY: 0.69, amp: 0.20, alpha: 0.145, speed: 3.0, pts: [], ridge: 'rgba(31,41,55,0.15)' },
        { baseY: 0.76, amp: 0.15, alpha: 0.22, speed: 4.5, pts: [], ridge: 'rgba(17,24,39,0.20)' },
      ];
      for (let li = 0; li < mountains.length; li++) {
        const m = mountains[li];
        const segs = 14 + li * 4;
        for (let i = 0; i <= segs; i++) {
          const u = i / segs;
          const peak = Math.pow(Math.abs(Math.sin(u * Math.PI * (3.2 + li * 1.1) + li * 1.4)), 1.5);
          const jag = (rng() - 0.5) * 0.18;
          // Slightly lower toward center so the monks read razor-clearly against light rice paper
          const valley = 0.62 + 0.55 * Math.pow((u - 0.52) * 2, 2);
          m.pts.push({ u: u * 1.35 - 0.1, h: clamp((peak + jag) * m.amp * valley, 0.02, m.amp * 1.15) });
        }
      }

      // Gnarled plum branches (upper-left + mid-right below y=130, keeping top-right clean!)
      plumBranches = [];
      const addBranch = (x0, y0, ang, len, thick, depth, side) => {
        const cx = x0 + Math.cos(ang + (rng() - 0.5) * 0.45) * len * 0.55;
        const cy = y0 + Math.sin(ang + (rng() - 0.5) * 0.45) * len * 0.55;
        const x1 = x0 + Math.cos(ang) * len;
        const y1 = y0 + Math.sin(ang) * len;
        const blossoms = [];
        if (depth <= 2) {
          const cnt = depth === 0 ? 5 : depth === 1 ? 4 : 2;
          for (let i = 0; i < cnt; i++) {
            const t = 0.25 + rng() * 0.75;
            const bx = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * cx + t * t * x1 + (rng() - 0.5) * 14;
            const by = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * cy + t * t * y1 + (rng() - 0.5) * 12;
            blossoms.push({ x: bx, y: by, r: 3.4 + rng() * 3.8, bud: rng() < 0.3, rot: rng() * Math.PI * 2, shade: rng() });
          }
        }
        plumBranches.push({ x0, y0, cx, cy, x1, y1, thick, depth, phase: rng() * Math.PI * 2, side, blossoms });
        if (depth > 0) {
          const sub = depth === 3 ? 2 : rng() < 0.72 ? 2 : 1;
          for (let i = 0; i < sub; i++) {
            const spread = (i === 0 ? -1 : 1) * (0.34 + rng() * 0.38);
            const sx = lerp(x0, x1, 0.58 + rng() * 0.38);
            const sy = lerp(y0, y1, 0.58 + rng() * 0.38);
            addBranch(sx, sy, ang + spread, len * (0.58 + rng() * 0.2), thick * 0.58, depth - 1, side);
          }
        }
      };
      addBranch(-12, 34, 0.42, 138, 12, 3, 'L');
      addBranch(-10, 128, 0.14, 92, 8.5, 2, 'L');
      addBranch(12, 238, Math.PI - 0.28, 108, 9.5, 2, 'R'); // relative to W on right

      // Drifting sea-of-clouds banks
      clouds = [];
      for (let i = 0; i < 28; i++) {
        clouds.push({
          front: i >= 15,
          x: rng() * 1400 - 200,
          yOff: i >= 15 ? 112 + rng() * 145 : 36 + rng() * 145,
          rx: 88 + rng() * 125,
          ry: 28 + rng() * 36,
          speed: (i >= 15 ? 14 : 7) + rng() * 10,
          alpha: i >= 15 ? 0.58 + rng() * 0.24 : 0.45 + rng() * 0.22,
        });
      }

      // Ambient drifting cinnabar plum petals
      petals = [];
      for (let i = 0; i < 24; i++) {
        petals.push(makePetal(rng() * 1000, -280 + rng() * 520, 18 + rng() * 24, 16 + rng() * 22, true));
      }
      buildPaperCache();
    }

    function makePetal(lx, ly, vx, vy, ambient = false) {
      return {
        lx, ly, vx, vy, ambient,
        r: 3.2 + Math.random() * 2.8,
        rot: Math.random() * Math.PI * 2,
        vr: (Math.random() - 0.5) * 6,
        sway: Math.random() * Math.PI * 2,
        life: ambient ? 99 : 0.9 + Math.random() * 1.1,
        maxLife: 2.0,
        col: Math.random() < 0.35 ? PAL.crimsonBright : Math.random() < 0.75 ? PAL.crimson : '#e11d48',
      };
    }

    // ---- Bespoke Multi-Oscillator Shaolin Web Audio Foley ----
    function playWoodTap(pitch = 1, vol = 0.24) {
      ctx.audio.playTone(195 * pitch, 0.068, 'triangle', vol, 92 * pitch);
      ctx.audio.playTone(360 * pitch, 0.042, 'sine', vol * 0.6, 175 * pitch);
      ctx.audio.playNoise(0.032, vol * 0.48, 380, 1900);
    }

    function playVaultWhoosh() {
      ctx.audio.playNoise(0.105, 0.11, 900, 3400);
      ctx.audio.playTone(210, 0.09, 'sine', 0.065, 370);
    }

    function playStaffWhoosh(isHigh) {
      if (isHigh) {
        ctx.audio.playNoise(0.115, 0.24, 1250, 5000);
        ctx.audio.playTone(430, 0.105, 'triangle', 0.14, 205);
      } else {
        ctx.audio.playNoise(0.135, 0.24, 460, 2600);
        ctx.audio.playTone(265, 0.125, 'triangle', 0.16, 122);
      }
    }

    function playEvadeWhoosh() {
      ctx.audio.playNoise(0.095, 0.16, 2200, 6600);
      ctx.audio.playTone(620, 0.075, 'sine', 0.085, 890);
    }

    function playGuardRaise() {
      ctx.audio.playTone(510, 0.052, 'triangle', 0.13, 690);
      ctx.audio.playNoise(0.03, 0.11, 1400, 4400);
    }

    function playWoodHit(heavy) {
      ctx.audio.playNoise(0.085, heavy ? 0.4 : 0.29, 550, 3900);
      ctx.audio.playTone(188, heavy ? 0.17 : 0.12, 'triangle', heavy ? 0.38 : 0.28, 60);
      ctx.audio.playTone(490, 0.065, 'sine', 0.25, 215);
      if (heavy) ctx.audio.playTone(112, 0.21, 'sine', 0.29, 46);
    }

    function playParryClang() {
      ctx.audio.playNoise(0.06, 0.32, 1600, 6400);
      ctx.audio.playTone(880, 0.22, 'triangle', 0.27, 790);
      ctx.audio.playTone(1320, 0.20, 'sine', 0.19, 1185);
      ctx.audio.playTone(1975, 0.14, 'sine', 0.12, 1830);
      ctx.setTimeout(() => {
        ctx.audio.playTone(225, 0.12, 'triangle', 0.22, 88);
        ctx.audio.playNoise(0.095, 0.18, 420, 1900);
      }, 42);
    }

    function playClash() {
      ctx.audio.playNoise(0.055, 0.28, 1700, 6200);
      ctx.audio.playTone(740, 0.11, 'triangle', 0.25, 430);
      ctx.audio.playTone(980, 0.09, 'sine', 0.18, 590);
    }

    function playMuyu(high = false) {
      const f = high ? 659 : 494;
      ctx.audio.playTone(f, 0.12, 'triangle', 0.29, f * 0.94);
      ctx.audio.playTone(f * 2, 0.065, 'sine', 0.13, f * 1.9);
      ctx.audio.playNoise(0.024, 0.1, 1000, 3200);
    }

    function playCreak() {
      ctx.audio.playTone(148 + Math.random() * 18, 0.13, 'sine', 0.045, 118);
    }

    function playBronzeGong() {
      const partials = [
        [62, 2.2, 'sine', 0.39, 57],
        [93, 1.9, 'triangle', 0.24, 88],
        [131, 1.65, 'sine', 0.22, 126],
        [189, 1.38, 'sine', 0.18, 183],
        [274, 1.05, 'triangle', 0.13, 265],
        [412, 0.78, 'sine', 0.09, 396],
      ];
      for (const [f, d, t, v, s] of partials) ctx.audio.playTone(f, d, t, v, s);
      ctx.audio.playNoise(0.13, 0.34, 180, 1650);
      ctx.setTimeout(() => {
        ctx.audio.playNoise(0.68, 0.14, 650, 3600);
        ctx.audio.playTone(206, 1.25, 'sine', 0.13, 197);
      }, 68);
    }

    function playWinGuzheng() {
      const notes = [293.66, 329.63, 392.0, 440.0, 587.33];
      notes.forEach((n, i) => {
        ctx.setTimeout(() => {
          ctx.audio.playTone(n, 0.34, 'triangle', 0.24);
          ctx.audio.playTone(n * 2, 0.22, 'sine', 0.1);
        }, i * 78);
      });
    }

    // ---- VFX Spawners ----
    function addCallout(text, lx, ly, color = PAL.ink, dur = 0.95, size = 18) {
      callouts.push({ text, lx, ly, color, life: dur, maxLife: dur, size });
    }

    function spawnPetals(lx, ly, count, speed = 150, dirBias = 0) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = speed * (0.35 + Math.random() * 0.9);
        petals.push(makePetal(lx, ly, Math.cos(a) * sp + dirBias * 70, Math.sin(a) * sp - 55, false));
      }
    }

    function spawnSparks(lx, ly, count, color = PAL.goldBright, speed = 260) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = speed * (0.35 + Math.random() * 0.95);
        sparks.push({
          lx, ly, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 55,
          life: 0.2 + Math.random() * 0.24, maxLife: 0.44, color, w: 2 + Math.random() * 1.4,
        });
      }
    }

    function spawnInkDrops(lx, ly, count, color = PAL.inkDeep, speed = 210) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = speed * (0.3 + Math.random() * 0.9);
        inkDrops.push({
          lx, ly, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 50,
          r: 2 + Math.random() * 3.8, life: 0.28 + Math.random() * 0.3, maxLife: 0.58, color,
        });
      }
    }

    function spawnSplinters(lx, ly, count, dir) {
      for (let i = 0; i < count; i++) {
        splinters.push({
          lx, ly,
          vx: dir * (70 + Math.random() * 210) + (Math.random() - 0.5) * 90,
          vy: -80 - Math.random() * 170,
          len: 6 + Math.random() * 8, rot: Math.random() * Math.PI,
          vr: (Math.random() - 0.5) * 16, life: 0.38 + Math.random() * 0.3, maxLife: 0.68,
        });
      }
    }

    function spawnPuff(lx, ly, count = 5, scale = 1, col = '235,226,208') {
      for (let i = 0; i < count; i++) {
        puffs.push({
          lx: lx + (Math.random() - 0.5) * 18 * scale,
          ly: ly + (Math.random() - 0.5) * 6 * scale,
          vx: (Math.random() - 0.5) * 65 * scale,
          vy: (-18 - Math.random() * 35) * scale,
          r: (5 + Math.random() * 6) * scale,
          life: 0.3 + Math.random() * 0.28, maxLife: 0.58, col,
        });
      }
    }

    function spawnRing(lx, ly, maxR, color, lw = 4, flat = false, dur = 0.28) {
      rings.push({ lx, ly, r: 8, maxR, color, lw, flat, life: dur, maxLife: dur });
    }

    function spawnSmear(lx, ly, dir, isHigh, color) {
      smears.push({ lx, ly, dir, isHigh, color, life: 0.19, maxLife: 0.19 });
    }

    function impulsePillar(idx, dipAmt, swayAmt = 0) {
      const p = pillars[idx];
      if (!p) return;
      p.dipVel += dipAmt;
      p.swayVel += swayAmt;
      p.glow = Math.min(1, p.glow + 0.55);
    }

    // ---- Fighter & Match State ----
    function makeMonk(id, dir, startPillar) {
      const sx = PILLAR_X[startPillar];
      const sy = PILLAR_Y[startPillar];
      return {
        id, dir,
        name: id === 1 ? '赤莲' : '玄墨',
        fullName: id === 1 ? 'P1 赤莲武僧' : 'P2 玄墨武僧',
        robe: id === 1 ? PAL.crimson : PAL.ink,
        robeDark: id === 1 ? PAL.crimsonDark : PAL.inkDeep,
        robeHi: id === 1 ? PAL.crimsonBright : PAL.inkMid,
        sash: id === 1 ? PAL.goldBright : PAL.sashP2,
        sashEdge: id === 1 ? '#b45309' : PAL.sashP2Edge,
        staffCol: id === 1 ? PAL.staffP1 : PAL.staffP2,
        wrapCol: id === 1 ? PAL.crimson : PAL.ink,
        pillar: startPillar,
        fromPillar: startPillar,
        targetPillar: startPillar,
        x: sx, y: sy, vx: 0, vy: 0,
        startX: sx, startY: sy,
        hopT: 0, hopDur: HOP_DUR, arcH: 38,
        hopChainCd: 0,
        kbPillars: 0,
        state: 'idle',
        stateTimer: 0, stateDur: 0,
        attackStartedAt: 0,
        hitResolved: false,
        evadedThisSwing: false,
        evadedHighWindow: 0,
        bufferedAction: null,
        bufferTimer: 0,
        crouch: 0, lean: 0, guardPose: 0,
        highSwing: 0, lowSwing: 0,
        hitFlash: 0, wobblePhase: id * 1.9,
        creakTimer: 0.7, sweatTimer: 0.25,
        spin: 0, spinVel: 0, splashed: false,
        bumpLean: 0,
        score: 0, parries: 0, counters: 0, dodges: 0, hits: 0,
        tail: [{ x: 0, y: 0 }, { x: -dir * 12, y: 10 }, { x: -dir * 22, y: 20 }],
      };
    }

    function resetPillars() {
      pillars = [];
      for (let i = 0; i < PILLAR_COUNT; i++) {
        pillars.push({ idx: i, dip: 0, dipVel: 0, sway: 0, swayVel: 0, glow: 0 });
      }
    }

    function placeMonkOnPillar(m, idx) {
      m.pillar = idx;
      m.fromPillar = idx;
      m.targetPillar = idx;
      m.x = PILLAR_X[idx];
      m.y = PILLAR_Y[idx];
      m.vx = 0; m.vy = 0;
      m.startX = m.x; m.startY = m.y;
      m.hopT = 0; m.hopChainCd = 0;
      m.state = 'idle'; m.stateTimer = 0; m.stateDur = 0;
      m.hitResolved = false; m.evadedThisSwing = false; m.evadedHighWindow = 0;
      m.bufferedAction = null; m.bufferTimer = 0;
      m.crouch = 0; m.lean = 0; m.guardPose = 0;
      m.highSwing = 0; m.lowSwing = 0; m.hitFlash = 0;
      m.spin = 0; m.spinVel = 0; m.splashed = false; m.bumpLean = 0;
      m.tail = [{ x: 0, y: 0 }, { x: -m.dir * 12, y: 10 }, { x: -m.dir * 22, y: 20 }];
    }

    function updateHud() {
      if (!state) return;
      const t = getTargetScore();
      lastReportedTarget = t;
      ctx.setHudInfo(`P1 ${state.p1.score} : ${state.p2.score} P2 · 第${state.round}局 (先得${t}分夺冠)`);
    }

    function resetMatch() {
      sparks = []; puffs = []; rings = []; inkDrops = [];
      splinters = []; sweatDrops = []; smears = []; callouts = [];
      petals = petals.filter((p) => p.ambient);
      looseStaff = null;
      hoverRematch = false;
      view.canvas.style.cursor = 'default';
      resetPillars();
      state = {
        phase: 'intro', // 'intro' | 'fight' | 'ko' | 'matchover'
        round: 1,
        introTimer: 0.88,
        koTimer: 0,
        koElapsed: 0,
        koWinner: 0,
        koReason: '',
        koFlash: 0,
        hitStop: 0,
        timeScale: 1,
        shakeX: 0, shakeY: 0,
        winner: 0,
        matchOverLock: 0,
        roundRally: 0,
        maxRally: 0,
        clashes: 0,
        time: 0,
        p1: makeMonk(1, 1, 2),
        p2: makeMonk(2, -1, 4),
      };
      computeViewMap();
      ctx.reportState('playing');
      ctx.reportScore(0);
      updateHud();
      playMuyu(false);
    }

    function resetRound() {
      sparks = []; puffs = []; rings = []; inkDrops = [];
      splinters = []; sweatDrops = []; smears = [];
      petals = petals.filter((p) => p.ambient);
      looseStaff = null;
      hoverRematch = false;
      view.canvas.style.cursor = 'default';
      resetPillars();
      placeMonkOnPillar(state.p1, 2);
      placeMonkOnPillar(state.p2, 4);
      state.round += 1;
      state.phase = 'intro';
      state.introTimer = 0.78;
      state.koWinner = 0;
      state.timeScale = 1;
      state.roundRally = 0;
      updateHud();
      playMuyu(false);
    }

    // ---- Combat & Footwork Helpers ----
    function isOnEdge(m) {
      return (m.pillar === 0 || m.pillar === PILLAR_COUNT - 1) &&
        (m.state === 'idle' || m.state === 'highRec' || m.state === 'lowRec' || m.state === 'parryRec' || m.state === 'stagger');
    }

    function isAirborne(m) {
      return m.state === 'hop' && m.hopT > 0.14 && m.hopT < 0.86;
    }

    function isDucking(m) {
      return m.state === 'lowStart' || m.state === 'lowActive';
    }

    function isVulnerable(m) {
      return m.state === 'parryRec' || m.state === 'highRec' || m.state === 'lowRec' || m.state === 'stagger';
    }

    function otherOf(m) { return m.id === 1 ? state.p2 : state.p1; }

    function tryHop(m, moveDir) {
      if (state.phase !== 'fight' || m.state !== 'idle') return false;
      const other = otherOf(m);
      const next = m.pillar + moveDir;
      if (next < 0 || next >= PILLAR_COUNT) {
        m.bumpLean = moveDir * 0.42;
        impulsePillar(m.pillar, 32, moveDir * 0.35);
        playCreak();
        return false;
      }
      if ((m.id === 1 && next >= other.targetPillar) || (m.id === 2 && next <= other.targetPillar)) {
        m.bumpLean = moveDir * 0.35;
        impulsePillar(m.pillar, 28, moveDir * 0.2);
        ctx.audio.playTone(300, 0.04, 'triangle', 0.09, 210);
        return false;
      }
      impulsePillar(m.pillar, 90, -moveDir * 0.25);
      spawnPuff(m.x, m.y, 4, 0.85);
      spawnPetals(m.x, m.y - 26, 7, 130, -moveDir);
      m.startX = m.x;
      m.startY = m.y;
      m.fromPillar = m.pillar;
      m.pillar = next;
      m.targetPillar = next;
      m.hopT = 0;
      m.hopDur = HOP_DUR;
      m.arcH = 42;
      m.state = 'hop';
      playVaultWhoosh();
      return true;
    }

    function triggerHigh(m) {
      if (state.phase !== 'fight' || m.state !== 'idle') return false;
      m.state = 'highStart';
      m.stateDur = 0.10;
      m.stateTimer = 0.10;
      m.hitResolved = false;
      m.evadedThisSwing = false;
      impulsePillar(m.pillar, 45, -m.dir * 0.14);
      ctx.audio.playTone(460, 0.055, 'sine', 0.09, 640);
      return true;
    }

    function triggerLow(m) {
      if (state.phase !== 'fight' || m.state !== 'idle') return false;
      m.state = 'lowStart';
      m.stateDur = 0.12;
      m.stateTimer = 0.12;
      m.hitResolved = false;
      m.evadedThisSwing = false;
      impulsePillar(m.pillar, 58, -m.dir * 0.1);
      ctx.audio.playTone(310, 0.06, 'sine', 0.09, 210);
      return true;
    }

    function triggerParry(m) {
      if (state.phase !== 'fight' || m.state !== 'idle') return false;
      m.state = 'parryActive';
      m.stateDur = 0.23;
      m.stateTimer = 0.23;
      impulsePillar(m.pillar, 42, -m.dir * 0.1);
      playGuardRaise();
      return true;
    }

    function executeAction(m, action) {
      if (action === 'high') return triggerHigh(m);
      if (action === 'low') return triggerLow(m);
      if (action === 'parry') return triggerParry(m);
      if (action === 'hopL') return tryHop(m, -1);
      if (action === 'hopR') return tryHop(m, 1);
      return false;
    }

    function queueAction(m, action) {
      if (state.phase !== 'fight' || m.state === 'falling') return;
      if (m.state === 'idle' && executeAction(m, action)) {
        m.bufferedAction = null;
        m.bufferTimer = 0;
        return;
      }
      m.bufferedAction = action;
      m.bufferTimer = 0.13;
    }

    function triggerRingOut(attacker, victim, reason) {
      attacker.score += 1;
      attacker.state = 'victory';
      attacker.stateTimer = 1.6;
      victim.state = 'falling';
      victim.vx = attacker.dir * 215;
      victim.vy = -275;
      victim.spin = 0;
      victim.spinVel = attacker.dir * 10.2;
      victim.hitFlash = 1;
      victim.splashed = false;

      // Victim's staff flies loose into the abyss!
      looseStaff = {
        x: victim.x, y: victim.y - 54,
        vx: attacker.dir * 155 + (Math.random() - 0.5) * 60,
        vy: -310, rot: -attacker.dir * 0.6, vr: -attacker.dir * 13,
        col: victim.staffCol, wrap: victim.wrapCol,
      };

      state.phase = 'ko';
      state.koTimer = 1.55;
      state.koElapsed = 0;
      state.koWinner = attacker.id;
      state.koReason = reason;
      state.koFlash = 1;
      state.hitStop = 0.14;
      state.timeScale = 0.34;
      state.shakeX = attacker.dir * 18;
      state.shakeY = 10;

      impulsePillar(clamp(victim.pillar, 0, PILLAR_COUNT - 1), 220, attacker.dir * 1.1);
      const ix = (attacker.x + victim.x) * 0.5;
      const iy = victim.y - 62;
      spawnRing(ix, iy, 128, PAL.crimsonBright, 7, false, 0.42);
      spawnRing(ix, iy, 82, PAL.goldBright, 4, false, 0.32);
      spawnSparks(ix, iy, 28, PAL.goldBright, 360);
      spawnInkDrops(ix, iy, 22, PAL.inkDeep, 290);
      spawnSplinters(ix, iy, 10, attacker.dir);
      spawnPetals(ix, iy, 32, 260, attacker.dir);

      playWoodHit(true);
      playBronzeGong();
      ctx.reportScore(Math.max(state.p1.score, state.p2.score));
      updateHud();
    }

    function applyKnockback(victim, dir, count, attacker, reason) {
      const base = victim.state === 'hop' ? (victim.hopT > 0.5 ? victim.targetPillar : victim.fromPillar) : victim.pillar;
      const dest = base + dir * count;
      if (dest < 0 || dest >= PILLAR_COUNT) {
        triggerRingOut(attacker, victim, reason);
        return true;
      }
      victim.startX = victim.x;
      victim.startY = victim.y;
      victim.fromPillar = victim.pillar;
      victim.pillar = dest;
      victim.targetPillar = dest;
      victim.hopT = 0;
      victim.hopDur = count >= 2 ? 0.30 : 0.21;
      victim.arcH = count >= 2 ? 48 : 26;
      victim.kbPillars = count;
      victim.state = 'knockback';
      victim.hitFlash = 1;
      victim.bufferedAction = null;
      victim.evadedHighWindow = 0;
      return false;
    }

    function recordRally() {
      state.roundRally += 1;
      if (state.roundRally > state.maxRally) state.maxRally = state.roundRally;
    }

    function resolveHit(attacker, defender, isHigh) {
      attacker.hitResolved = true;
      attacker.hits += 1;
      recordRally();

      const isAntiAir = isHigh && isAirborne(defender);
      const isDuckCounter = !isHigh && (attacker.evadedHighWindow > 0 || defender.state === 'highActive' || defender.state === 'highRec');
      const isPunish = isVulnerable(defender) || defender.state === 'highStart' || defender.state === 'lowStart';
      const heavy = isAntiAir || isDuckCounter || isPunish;
      const kb = heavy ? 2 : 1;
      if (heavy) attacker.counters += 1;

      const label = isDuckCounter ? '破招! 扫堂!' : isAntiAir ? '凌空截击!'
        : defender.state === 'parryRec' ? '破防重击!' : isPunish ? '抢招破势!'
        : isHigh ? '上扫击退!' : '扫堂击退!';
      const reason = isDuckCounter ? '低身扫堂破招坠渊' : isAntiAir ? '凌空一棍截落云渊'
        : defender.state === 'parryRec' ? '看破架势重棍击落' : isHigh ? '长棍横扫击落云渊' : '扫堂腿扫落云渊';

      const ko = applyKnockback(defender, attacker.dir, kb, attacker, reason);
      if (ko) return;

      const ix = lerp(attacker.x, defender.x, 0.72);
      const iy = defender.y - (isHigh ? 74 : 20);
      state.hitStop = heavy ? 0.11 : 0.07;
      state.shakeX = attacker.dir * (heavy ? 12 : 7);
      state.shakeY = heavy ? 5 : 2.5;
      spawnRing(ix, iy, heavy ? 72 : 46, heavy ? PAL.crimsonBright : PAL.goldBright, heavy ? 5 : 3.2);
      spawnSparks(ix, iy, heavy ? 20 : 12, heavy ? PAL.goldBright : PAL.paperLight, heavy ? 300 : 220);
      spawnInkDrops(ix, iy, heavy ? 12 : 6, PAL.inkDeep, 220);
      spawnSplinters(ix, iy, heavy ? 7 : 4, attacker.dir);
      spawnPetals(ix, iy, heavy ? 14 : 7, 190, attacker.dir);
      playWoodHit(heavy);
      addCallout(label, ix, iy - 42, heavy ? PAL.crimson : attacker.robe, 0.9, heavy ? 20 : 16);
    }

    function resolveParry(attacker, defender) {
      attacker.hitResolved = true;
      defender.parries += 1;
      defender.state = 'idle';
      defender.stateTimer = 0;
      defender.guardPose = 0.65;
      defender.bumpLean = attacker.dir * 0.18;
      recordRally();

      const ko = applyKnockback(attacker, -attacker.dir, 2, defender, '架棍借力推落云渊');
      if (ko) {
        playParryClang();
        return;
      }

      const ix = (attacker.x + defender.x) * 0.5;
      const iy = defender.y - 54;
      state.hitStop = 0.095;
      state.shakeX = -attacker.dir * 11;
      state.shakeY = 4;
      impulsePillar(defender.pillar, 85, attacker.dir * 0.25);
      spawnRing(ix, iy, 82, PAL.goldBright, 5.5, false, 0.34);
      spawnRing(ix, iy, 52, PAL.white, 3, false, 0.22);
      spawnSparks(ix, iy, 24, PAL.goldBright, 320);
      spawnInkDrops(ix, iy, 10, PAL.inkDeep, 200);
      spawnPetals(ix, iy, 14, 210, -attacker.dir);
      playParryClang();
      addCallout('借力推击!', ix, iy - 56, PAL.gold, 1.0, 21);
    }

    function resolveClash(a, b, isHigh) {
      a.hitResolved = true;
      b.hitResolved = true;
      state.clashes += 1;
      recordRally();

      const recoilOne = (m, dir) => {
        const next = m.pillar + dir;
        if (next >= 1 && next <= PILLAR_COUNT - 2) {
          m.startX = m.x; m.startY = m.y;
          m.fromPillar = m.pillar; m.pillar = next; m.targetPillar = next;
          m.hopT = 0; m.hopDur = 0.19; m.arcH = 20; m.kbPillars = 1;
          m.state = 'knockback';
        } else {
          m.state = 'stagger'; m.stateDur = 0.2; m.stateTimer = 0.2;
          m.bumpLean = dir * 0.35;
          impulsePillar(m.pillar, 90, dir * 0.35);
        }
      };
      recoilOne(a, -1);
      recoilOne(b, 1);

      const ix = (a.x + b.x) * 0.5;
      const iy = (a.y + b.y) * 0.5 - (isHigh ? 70 : 22);
      state.hitStop = 0.08;
      state.shakeX = 0; state.shakeY = 7;
      spawnRing(ix, iy, 68, PAL.white, 4.5);
      spawnRing(ix, iy, 48, PAL.goldBright, 3);
      spawnSparks(ix, iy, 22, PAL.goldBright, 300);
      spawnInkDrops(ix, iy, 10, PAL.inkDeep, 210);
      spawnPetals(ix, iy, 10, 180, 0);
      playClash();
      addCallout(isHigh ? '棍锋相交!' : '双棍扫撞!', ix, iy - 52, PAL.inkDeep, 0.9, 19);
    }

    function resolveCombat() {
      const p1 = state.p1;
      const p2 = state.p2;
      const d = p2.x - p1.x;
      const p1H = p1.state === 'highActive' && !p1.hitResolved;
      const p1L = p1.state === 'lowActive' && !p1.hitResolved;
      const p2H = p2.state === 'highActive' && !p2.hitResolved;
      const p2L = p2.state === 'lowActive' && !p2.hitResolved;

      // Both active simultaneously within clash distance
      if ((p1H || p1L) && (p2H || p2L) && d <= STRIKE_RANGE + 14) {
        if ((p1H && p2H) || (p1L && p2L)) {
          const diff = p1.attackStartedAt - p2.attackStartedAt;
          if (Math.abs(diff) < 0.05) { resolveClash(p1, p2, p1H); return; }
          if (diff < 0 && d <= STRIKE_RANGE) { resolveHit(p1, p2, p1H); return; }
          if (diff > 0 && d <= STRIKE_RANGE) { resolveHit(p2, p1, p2H); return; }
        } else if (p1H && p2L) {
          if (!p1.evadedThisSwing) {
            p1.evadedThisSwing = true; p2.evadedHighWindow = 0.35; p2.dodges += 1;
            addCallout('闪过!', p2.x, p2.y - 78, PAL.gold, 0.8, 17);
            playEvadeWhoosh();
          }
          if (d <= STRIKE_RANGE) { resolveHit(p2, p1, false); return; }
        } else if (p2H && p1L) {
          if (!p2.evadedThisSwing) {
            p2.evadedThisSwing = true; p1.evadedHighWindow = 0.35; p1.dodges += 1;
            addCallout('闪过!', p1.x, p1.y - 78, PAL.gold, 0.8, 17);
            playEvadeWhoosh();
          }
          if (d <= STRIKE_RANGE) { resolveHit(p1, p2, false); return; }
        }
      }

      const checkOne = (atk, def, isHigh) => {
        if (def.state === 'parryActive' && d <= PARRY_RANGE) { resolveParry(atk, def); return true; }
        if (def.state === 'knockback' || def.state === 'falling') return false;
        const air = isAirborne(def);
        if (isHigh && isDucking(def) && d <= STRIKE_RANGE + 8) {
          if (!atk.evadedThisSwing) {
            atk.evadedThisSwing = true;
            def.evadedHighWindow = 0.35;
            def.dodges += 1;
            recordRally();
            addCallout('闪过!', def.x, def.y - 80, PAL.gold, 0.85, 17);
            spawnRing(def.x, def.y - 72, 34, 'rgba(31,41,55,0.35)', 2, true, 0.22);
            playEvadeWhoosh();
          }
          return false;
        }
        if (!isHigh && air && d <= STRIKE_RANGE + 14) {
          if (!atk.evadedThisSwing) {
            atk.evadedThisSwing = true;
            def.dodges += 1;
            recordRally();
            addCallout('腾跃!', def.x, def.y - 98, PAL.gold, 0.8, 16);
            playEvadeWhoosh();
          }
          return false;
        }
        if (d <= (isHigh && air ? ANTI_AIR_RANGE : STRIKE_RANGE)) {
          resolveHit(atk, def, isHigh);
          return true;
        }
        return false;
      };

      if (p1H && checkOne(p1, p2, true)) return;
      if (p1L && checkOne(p1, p2, false)) return;
      if (p2H && checkOne(p2, p1, true)) return;
      if (p2L) checkOne(p2, p1, false);
    }

    function updateMonk(m, dt, leftCode, rightCode) {
      const k = (rate) => clamp(dt * rate, 0, 1);
      m.hitFlash = Math.max(0, m.hitFlash - dt * 3.4);
      m.evadedHighWindow = Math.max(0, m.evadedHighWindow - dt);
      m.hopChainCd = Math.max(0, m.hopChainCd - dt);
      m.bumpLean *= Math.pow(0.001, dt);
      if (m.bufferTimer > 0) {
        m.bufferTimer -= dt;
        if (m.bufferTimer <= 0) m.bufferedAction = null;
      }

      const prevX = m.x;
      const prevY = m.y;

      if (m.state === 'idle') {
        m.x = lerp(m.x, PILLAR_X[m.pillar], k(24));
        m.y = lerp(m.y, PILLAR_Y[m.pillar], k(24));
        m.crouch = lerp(m.crouch, 0, k(18));
        m.lean = lerp(m.lean, 0, k(16));
        m.guardPose = lerp(m.guardPose, 0, k(16));
        m.highSwing = lerp(m.highSwing, 0, k(18));
        m.lowSwing = lerp(m.lowSwing, 0, k(18));

        if (state.phase === 'fight') {
          if (m.bufferedAction && m.bufferTimer > 0) {
            const act = m.bufferedAction;
            m.bufferedAction = null; m.bufferTimer = 0;
            executeAction(m, act);
          } else if (m.hopChainCd <= 0) {
            const L = heldKeys.has(leftCode);
            const R = heldKeys.has(rightCode);
            if (L && !R) tryHop(m, -1);
            else if (R && !L) tryHop(m, 1);
          }
        }
      } else if (m.state === 'hop' || m.state === 'knockback') {
        m.hopT += dt / m.hopDur;
        const t = clamp(m.hopT, 0, 1);
        const ease = m.state === 'knockback' ? 1 - Math.pow(1 - t, 2.2) : t;
        const ex = PILLAR_X[m.pillar];
        const ey = PILLAR_Y[m.pillar];
        m.x = lerp(m.startX, ex, ease);
        m.y = lerp(m.startY, ey, ease) - Math.sin(t * Math.PI) * m.arcH;
        if (m.state === 'hop') {
          m.crouch = lerp(m.crouch, 0.25, k(18));
          m.lean = lerp(m.lean, Math.sign(ex - m.startX) * 0.28, k(18));
        } else {
          m.crouch = lerp(m.crouch, 0.12, k(14));
          m.lean = lerp(m.lean, -m.dir * 0.42, k(16));
        }
        if (t >= 1) {
          m.x = ex; m.y = ey;
          const wasKb = m.state === 'knockback';
          impulsePillar(m.pillar, wasKb ? 150 : 105, wasKb ? -m.dir * 0.45 : Math.sign(ex - m.startX) * 0.2);
          spawnPuff(ex, ey, wasKb ? 7 : 5, wasKb ? 1.15 : 0.9);
          spawnRing(ex, ey, wasKb ? 40 : 28, 'rgba(31,41,55,0.28)', 2, true, 0.22);
          spawnPetals(ex, ey - 10, wasKb ? 7 : 4, 100);
          playWoodTap(1 + (3 - Math.abs(m.pillar - 3)) * 0.05, wasKb ? 0.3 : 0.22);
          if (wasKb) {
            m.state = 'stagger';
            m.stateDur = m.kbPillars >= 2 ? 0.18 : 0.10;
            m.stateTimer = m.stateDur;
          } else {
            m.state = 'idle';
            m.hopChainCd = 0.068;
          }
        }
      } else if (m.state === 'falling') {
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        m.vy += 860 * dt;
        m.spin += m.spinVel * dt;
        if (!m.splashed && m.y >= CLOUD_SPLASH_Y) {
          m.splashed = true;
          spawnPuff(m.x, CLOUD_SPLASH_Y, 16, 2.3, '250,246,237');
          spawnRing(m.x, CLOUD_SPLASH_Y, 96, 'rgba(255,255,255,0.85)', 5, true, 0.45);
          spawnPetals(m.x, CLOUD_SPLASH_Y - 12, 16, 170);
          ctx.audio.playNoise(0.42, 0.19, 170, 1100);
        }
      } else if (m.state === 'victory') {
        m.x = lerp(m.x, PILLAR_X[m.pillar], k(14));
        m.y = lerp(m.y, PILLAR_Y[m.pillar], k(14));
        m.crouch = lerp(m.crouch, 0, k(12));
        m.lean = lerp(m.lean, 0, k(12));
        m.guardPose = lerp(m.guardPose, 0, k(12));
        m.highSwing = lerp(m.highSwing, 0, k(12));
        m.lowSwing = lerp(m.lowSwing, 0, k(12));
      } else {
        m.x = lerp(m.x, PILLAR_X[m.pillar], k(20));
        m.y = lerp(m.y, PILLAR_Y[m.pillar], k(20));
        m.stateTimer -= dt;
        if (m.state === 'highStart') {
          m.lean = lerp(m.lean, -m.dir * 0.28, k(28));
          m.highSwing = lerp(m.highSwing, -0.7, k(28));
          m.crouch = lerp(m.crouch, 0.08, k(20));
          if (m.stateTimer <= 0) {
            m.state = 'highActive'; m.stateDur = 0.13; m.stateTimer = 0.13;
            m.attackStartedAt = state.time;
            impulsePillar(m.pillar, 68, m.dir * 0.22);
            spawnSmear(m.x + m.dir * 38, m.y - 76, m.dir, true, m.id === 1 ? PAL.crimsonBright : PAL.inkDeep);
            spawnPetals(m.x + m.dir * 55, m.y - 72, 5, 160, m.dir);
            playStaffWhoosh(true);
          }
        } else if (m.state === 'highActive') {
          m.lean = lerp(m.lean, m.dir * 0.34, k(36));
          m.highSwing = lerp(m.highSwing, 1, k(38));
          if (m.stateTimer <= 0) {
            m.state = 'highRec'; m.stateDur = 0.21; m.stateTimer = 0.21;
          }
        } else if (m.state === 'highRec') {
          m.lean = lerp(m.lean, m.dir * 0.1, k(10));
          m.highSwing = lerp(m.highSwing, 0.3, k(10));
          if (m.stateTimer <= 0) m.state = 'idle';
        } else if (m.state === 'lowStart') {
          m.crouch = lerp(m.crouch, 0.92, k(30));
          m.lean = lerp(m.lean, -m.dir * 0.18, k(24));
          m.lowSwing = lerp(m.lowSwing, -0.7, k(28));
          if (m.stateTimer <= 0) {
            m.state = 'lowActive'; m.stateDur = 0.14; m.stateTimer = 0.14;
            m.attackStartedAt = state.time;
            impulsePillar(m.pillar, 72, m.dir * 0.2);
            spawnSmear(m.x + m.dir * 42, m.y - 16, m.dir, false, m.id === 1 ? PAL.crimsonBright : PAL.inkDeep);
            spawnPetals(m.x + m.dir * 58, m.y - 16, 6, 170, m.dir);
            playStaffWhoosh(false);
          }
        } else if (m.state === 'lowActive') {
          m.crouch = lerp(m.crouch, 1, k(34));
          m.lean = lerp(m.lean, m.dir * 0.36, k(36));
          m.lowSwing = lerp(m.lowSwing, 1, k(38));
          if (m.stateTimer <= 0) {
            m.state = 'lowRec'; m.stateDur = 0.28; m.stateTimer = 0.28;
          }
        } else if (m.state === 'lowRec') {
          m.crouch = lerp(m.crouch, 0.45, k(9));
          m.lowSwing = lerp(m.lowSwing, 0.25, k(9));
          if (m.stateTimer <= 0) m.state = 'idle';
        } else if (m.state === 'parryActive') {
          m.guardPose = lerp(m.guardPose, 1, k(34));
          m.lean = lerp(m.lean, -m.dir * 0.1, k(20));
          m.crouch = lerp(m.crouch, 0.18, k(20));
          if (m.stateTimer <= 0) {
            m.state = 'parryRec'; m.stateDur = 0.27; m.stateTimer = 0.27;
          }
        } else if (m.state === 'parryRec') {
          m.guardPose = lerp(m.guardPose, -0.35, k(12));
          m.lean = lerp(m.lean, m.dir * 0.14, k(12));
          if (m.stateTimer <= 0) m.state = 'idle';
        } else if (m.state === 'stagger') {
          m.lean = lerp(m.lean, -m.dir * 0.32, k(14));
          m.guardPose = lerp(m.guardPose, 0, k(14));
          if (m.stateTimer <= 0) m.state = 'idle';
        }
      }

      // Edge wobble on pillar 0 or 6
      if (isOnEdge(m) && state.phase === 'fight') {
        m.wobblePhase += dt * 12;
        pillars[m.pillar].swayVel += Math.sin(m.wobblePhase) * 0.55 * dt;
        m.sweatTimer -= dt;
        if (m.sweatTimer <= 0) {
          m.sweatTimer = 0.38 + Math.random() * 0.32;
          const outDir = m.pillar === 0 ? -1 : 1;
          sweatDrops.push({
            lx: m.x + outDir * 10, ly: m.y - 84 * (1 - m.crouch * 0.45),
            vx: outDir * (28 + Math.random() * 24), vy: -58 - Math.random() * 35,
            life: 0.42, maxLife: 0.42,
          });
        }
        m.creakTimer -= dt;
        if (m.creakTimer <= 0) {
          m.creakTimer = 1.15 + Math.random() * 0.7;
          playCreak();
        }
      }

      // Dynamic 3-node flowing sash ribbon trail (relative to monk waist)
      const dx = m.x - prevX;
      const dy = m.y - prevY;
      const windX = 14 + Math.sin(state.time * 2.6 + m.id) * 9;
      m.tail[0].x = 0; m.tail[0].y = 0;
      for (let i = 1; i < m.tail.length; i++) {
        const pt = m.tail[i];
        const prev = m.tail[i - 1];
        pt.x = lerp(pt.x - dx * 0.85, prev.x - m.dir * 10 + windX * 0.18, k(12));
        pt.y = lerp(pt.y - dy * 0.85, prev.y + 9 + Math.sin(state.time * 9 + i * 1.4 + m.id) * 3.5, k(12));
      }
    }

    function update(dt) {
      state.time += dt;
      if (getTargetScore() !== lastReportedTarget) updateHud();

      // Drift sea of clouds
      for (const cl of clouds) {
        cl.x += cl.speed * dt;
        if (cl.x > 1280) cl.x = -260;
      }

      // Spring-damper wooden pillar recoil & sway
      for (const p of pillars) {
        p.dipVel += (-260 * p.dip - 19 * p.dipVel) * dt;
        p.dip += p.dipVel * dt;
        p.swayVel += (-95 * p.sway - 9 * p.swayVel) * dt;
        p.sway += p.swayVel * dt;
        p.glow = Math.max(0, p.glow - dt * 1.8);
      }

      // Decay screen shake & KO flash
      state.shakeX *= Math.pow(0.0005, dt);
      state.shakeY *= Math.pow(0.0005, dt);
      state.koFlash = Math.max(0, state.koFlash - dt * 2.8);

      // Update VFX particles
      const pdt = state.phase === 'ko' ? dt * lerp(state.timeScale, 1, 0.45) : dt;
      for (let i = petals.length - 1; i >= 0; i--) {
        const p = petals[i];
        p.sway += pdt * 2.6;
        p.lx += (p.vx + Math.sin(p.sway) * 24) * pdt;
        p.ly += p.vy * pdt;
        p.rot += p.vr * pdt;
        if (p.ambient) {
          if (p.ly > 240 || p.lx > 1060) { p.lx = -40 + Math.random() * 980; p.ly = -300 - Math.random() * 80; }
        } else {
          p.vx *= Math.pow(0.28, pdt);
          p.vy = lerp(p.vy, 55, clamp(pdt * 2.4, 0, 1));
          p.life -= pdt;
          if (p.life <= 0) petals.splice(i, 1);
        }
      }
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.lx += s.vx * pdt; s.ly += s.vy * pdt; s.vy += 460 * pdt; s.life -= pdt;
        if (s.life <= 0) sparks.splice(i, 1);
      }
      for (let i = inkDrops.length - 1; i >= 0; i--) {
        const d = inkDrops[i];
        d.lx += d.vx * pdt; d.ly += d.vy * pdt; d.vy += 520 * pdt; d.life -= pdt;
        if (d.life <= 0) inkDrops.splice(i, 1);
      }
      for (let i = splinters.length - 1; i >= 0; i--) {
        const sp = splinters[i];
        sp.lx += sp.vx * pdt; sp.ly += sp.vy * pdt; sp.vy += 640 * pdt; sp.rot += sp.vr * pdt; sp.life -= pdt;
        if (sp.life <= 0) splinters.splice(i, 1);
      }
      for (let i = puffs.length - 1; i >= 0; i--) {
        const pf = puffs[i];
        pf.lx += pf.vx * pdt; pf.ly += pf.vy * pdt; pf.r += 16 * pdt; pf.life -= pdt;
        if (pf.life <= 0) puffs.splice(i, 1);
      }
      for (let i = rings.length - 1; i >= 0; i--) {
        const r = rings[i];
        r.life -= pdt;
        const u = 1 - clamp(r.life / r.maxLife, 0, 1);
        r.r = lerp(8, r.maxR, 1 - Math.pow(1 - u, 3));
        if (r.life <= 0) rings.splice(i, 1);
      }
      for (let i = sweatDrops.length - 1; i >= 0; i--) {
        const sw = sweatDrops[i];
        sw.lx += sw.vx * pdt; sw.ly += sw.vy * pdt; sw.vy += 380 * pdt; sw.life -= pdt;
        if (sw.life <= 0) sweatDrops.splice(i, 1);
      }
      for (let i = smears.length - 1; i >= 0; i--) {
        smears[i].life -= dt;
        if (smears[i].life <= 0) smears.splice(i, 1);
      }
      for (let i = callouts.length - 1; i >= 0; i--) {
        callouts[i].ly -= 28 * dt;
        callouts[i].life -= dt;
        if (callouts[i].life <= 0) callouts.splice(i, 1);
      }

      if (state.hitStop > 0) {
        state.hitStop -= dt;
        return;
      }

      if (state.phase === 'intro') {
        state.introTimer -= dt;
        updateMonk(state.p1, dt, '__n', '__n');
        updateMonk(state.p2, dt, '__n', '__n');
        if (state.introTimer <= 0) {
          state.phase = 'fight';
          addCallout('开打!', 500, -155, PAL.crimson, 0.72, 28);
          playMuyu(true);
        }
      } else if (state.phase === 'fight') {
        updateMonk(state.p1, dt, 'KeyA', 'KeyD');
        updateMonk(state.p2, dt, 'ArrowLeft', 'ArrowRight');
        resolveCombat();
      } else if (state.phase === 'ko') {
        state.koElapsed += dt;
        if (state.koElapsed > 0.42) state.timeScale = lerp(state.timeScale, 0.92, clamp(dt * 4, 0, 1));
        const sdt = dt * state.timeScale;
        updateMonk(state.p1, sdt, '__n', '__n');
        updateMonk(state.p2, sdt, '__n', '__n');
        if (looseStaff) {
          looseStaff.x += looseStaff.vx * sdt;
          looseStaff.y += looseStaff.vy * sdt;
          looseStaff.vy += 760 * sdt;
          looseStaff.rot += looseStaff.vr * sdt;
        }
        state.koTimer -= dt;
        if (state.koTimer <= 0) {
          const target = getTargetScore();
          if (state.p1.score >= target || state.p2.score >= target) {
            state.phase = 'matchover';
            state.winner = state.p1.score >= target ? 1 : 2;
            state.matchOverLock = 0.45;
            ctx.reportState('won');
            ctx.reportScore(Math.max(state.p1.score, state.p2.score));
            playWinGuzheng();
          } else {
            resetRound();
          }
        }
      } else if (state.phase === 'matchover') {
        state.matchOverLock = Math.max(0, state.matchOverLock - dt);
        updateMonk(state.p1, dt, '__n', '__n');
        updateMonk(state.p2, dt, '__n', '__n');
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

    function drawPagoda(px, py, sc) {
      c.save();
      c.translate(px, py);
      c.fillStyle = 'rgba(31,41,55,0.22)';
      for (let tier = 0; tier < 3; tier++) {
        const w = (24 - tier * 5.5) * sc;
        const y = -tier * 11 * sc;
        c.fillRect(-w * 0.36, y - 9 * sc, w * 0.72, 9 * sc);
        c.beginPath();
        c.moveTo(-w * 0.68, y - 7 * sc);
        c.quadraticCurveTo(0, y - 14 * sc, w * 0.68, y - 7 * sc);
        c.lineTo(w * 0.45, y - 4 * sc);
        c.lineTo(-w * 0.45, y - 4 * sc);
        c.closePath();
        c.fill();
      }
      c.fillRect(-1.2 * sc, -42 * sc, 2.4 * sc, 10 * sc);
      c.restore();
    }

    function drawPlumBlossom(x, y, r, bud, rot, shade) {
      c.save();
      c.translate(x, y);
      c.rotate(rot);
      const col = shade < 0.35 ? PAL.crimsonBright : shade < 0.78 ? PAL.crimson : PAL.crimsonDark;
      if (bud) {
        c.fillStyle = PAL.crimsonDark;
        c.beginPath();
        c.ellipse(0, 0, r * 0.52, r * 0.78, 0.3, 0, Math.PI * 2);
        c.fill();
        c.restore();
        return;
      }
      c.fillStyle = col;
      for (let i = 0; i < 5; i++) {
        const a = (i * Math.PI * 2) / 5;
        c.beginPath();
        c.arc(Math.cos(a) * r * 0.58, Math.sin(a) * r * 0.58, r * 0.52, 0, Math.PI * 2);
        c.fill();
      }
      c.fillStyle = PAL.goldPale;
      c.beginPath();
      c.arc(0, 0, r * 0.28, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }

    function drawBackground() {
      if (paperCanvas) c.drawImage(paperCanvas, 0, 0, W, H);
      else { c.fillStyle = PAL.paper; c.fillRect(0, 0, W, H); }

      // Drifting ink-wash mountain layers
      for (let li = 0; li < mountains.length; li++) {
        const m = mountains[li];
        const drift = Math.sin(state.time * 0.08 + li) * 14;
        const baseY = H * m.baseY;
        const grad = c.createLinearGradient(0, baseY - H * m.amp, 0, baseY + 80);
        grad.addColorStop(0, `rgba(31,41,55,${m.alpha * 1.15})`);
        grad.addColorStop(0.55, `rgba(31,41,55,${m.alpha * 0.55})`);
        grad.addColorStop(1, 'rgba(247,242,231,0)');
        c.fillStyle = grad;
        c.beginPath();
        c.moveTo(-40, H);
        for (let i = 0; i < m.pts.length; i++) {
          const px = m.pts[i].u * W + drift;
          const py = baseY - m.pts[i].h * H;
          if (i === 0) c.lineTo(px, py);
          else {
            const ppx = m.pts[i - 1].u * W + drift;
            const ppy = baseY - m.pts[i - 1].h * H;
            c.quadraticCurveTo(ppx, ppy, (ppx + px) * 0.5, (ppy + py) * 0.5);
          }
        }
        c.lineTo(W + 40, H);
        c.closePath();
        c.fill();

        if (li === 1 && W > 680) {
          const peakIdx = 2;
          const px = m.pts[peakIdx].u * W + drift;
          const py = baseY - m.pts[peakIdx].h * H + 4;
          drawPagoda(px, py, clamp(W / 1200, 0.72, 1.05));
        }
      }

      // Subtle distant soaring ink crane silhouettes
      c.strokeStyle = 'rgba(31,41,55,0.28)';
      c.lineWidth = 1.3;
      for (let i = 0; i < 2; i++) {
        const bx = ((state.time * (14 + i * 5) + i * 380) % (W + 180)) - 90;
        const by = Math.max(92, H * (0.21 + i * 0.06)) + Math.sin(state.time * 1.4 + i) * 6;
        const flap = Math.sin(state.time * 4.5 + i * 2) * 3.5;
        if (bx > W - 200 && by < 70) continue; // Keep top-right clean
        c.beginPath();
        c.moveTo(bx - 9, by - flap);
        c.quadraticCurveTo(bx - 3, by - 4, bx, by);
        c.quadraticCurveTo(bx + 3, by - 4, bx + 9, by - flap);
        c.stroke();
      }

      // Gnarled ink plum branches with swaying cinnabar blossoms
      const bScale = clamp(Math.min(W / 1100, H / 660), 0.62, 1.08);
      for (const b of plumBranches) {
        const sway = Math.sin(state.time * 1.05 + b.phase) * (3.5 - b.depth * 0.7) * bScale;
        const ox = b.side === 'R' ? W : 0;
        const oy = b.side === 'R' ? Math.max(96, H * 0.14) : 0;
        const x0 = ox + b.x0 * bScale;
        const y0 = oy + b.y0 * bScale;
        const cx = ox + b.cx * bScale + sway * 0.5;
        const cy = oy + b.cy * bScale + sway * 0.35;
        const x1 = ox + b.x1 * bScale + sway;
        const y1 = oy + b.y1 * bScale + sway * 0.65;
        c.strokeStyle = b.depth >= 2 ? PAL.inkDeep : PAL.ink;
        c.lineWidth = Math.max(1.4, b.thick * bScale);
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(x0, y0);
        c.quadraticCurveTo(cx, cy, x1, y1);
        c.stroke();
        for (const bl of b.blossoms) {
          drawPlumBlossom(ox + bl.x * bScale + sway * 0.85, oy + bl.y * bScale + sway * 0.55, bl.r * bScale, bl.bud, bl.rot, bl.shade);
        }
      }

      // Back sea-of-clouds layer behind the pillars
      drawClouds(false);
    }

    function drawClouds(front) {
      const s = viewMap.scale;
      for (const cl of clouds) {
        if (cl.front !== front) continue;
        const sx = toX(cl.x);
        const sy = viewMap.floorY + cl.yOff * s;
        const rx = cl.rx * s * 1.15;
        const ry = cl.ry * s * 1.15;
        const g = c.createRadialGradient(sx, sy, rx * 0.1, sx, sy, rx);
        g.addColorStop(0, `rgba(252,249,242,${cl.alpha})`);
        g.addColorStop(0.65, `rgba(247,242,231,${cl.alpha * 0.52})`);
        g.addColorStop(1, 'rgba(247,242,231,0)');
        c.fillStyle = g;
        c.beginPath();
        c.ellipse(sx, sy, rx, ry, 0, 0, Math.PI * 2);
        c.fill();
      }
      if (front) {
        const veil = c.createLinearGradient(0, viewMap.floorY + 115 * s, 0, H);
        veil.addColorStop(0, 'rgba(247,242,231,0)');
        veil.addColorStop(0.65, 'rgba(247,242,231,0.58)');
        veil.addColorStop(1, 'rgba(238,230,214,0.88)');
        c.fillStyle = veil;
        c.fillRect(0, viewMap.floorY + 115 * s, W, H);
      }
    }

    function drawPillars() {
      const s = viewMap.scale;
      const rx = 29 * s;
      const ry = 9.2 * s;
      const p1Edge = isOnEdge(state.p1) ? state.p1.pillar : -1;
      const p2Edge = isOnEdge(state.p2) ? state.p2.pillar : -1;

      for (let i = 0; i < PILLAR_COUNT; i++) {
        const p = pillars[i];
        const sx = toX(PILLAR_X[i]);
        const topY = toY(PILLAR_Y[i] + p.dip);
        const isEdge = i === 0 || i === PILLAR_COUNT - 1;
        const isCenter = i === 3;
        const danger = i === p1Edge || i === p2Edge;
        const shaftH = Math.max(220, H - topY + 60);

        c.save();
        c.translate(sx, topY + shaftH);
        c.rotate(p.sway * 0.045);
        c.translate(0, -shaftH);

        // Danger pulsing cinnabar halo on occupied edge pillar
        if (danger) {
          const pulse = 0.55 + Math.sin(state.time * 10) * 0.45;
          c.strokeStyle = `rgba(220,38,38,${0.32 + pulse * 0.45})`;
          c.lineWidth = 3.2 * s;
          c.beginPath();
          c.ellipse(0, 0, rx + (6 + pulse * 5) * s, ry + (2.5 + pulse * 2) * s, 0, 0, Math.PI * 2);
          c.stroke();
        }

        // Wooden trunk shaft
        const sg = c.createLinearGradient(-rx, 0, rx, 0);
        sg.addColorStop(0, isEdge ? '#462c19' : '#573922');
        sg.addColorStop(0.28, isEdge ? '#785031' : '#8e6542');
        sg.addColorStop(0.62, isEdge ? '#56361f' : '#69472c');
        sg.addColorStop(1, '#2a1a0e');
        c.fillStyle = sg;
        c.beginPath();
        c.moveTo(-rx, 0);
        c.lineTo(-rx * 1.07, shaftH);
        c.lineTo(rx * 1.07, shaftH);
        c.lineTo(rx, 0);
        c.closePath();
        c.fill();

        // Ink brush vertical edges & weathered grain lines
        c.strokeStyle = PAL.inkDeep;
        c.lineWidth = Math.max(1.2, 1.8 * s);
        c.beginPath();
        c.moveTo(-rx, 0); c.lineTo(-rx * 1.07, shaftH);
        c.moveTo(rx, 0); c.lineTo(rx * 1.07, shaftH);
        c.stroke();

        c.strokeStyle = 'rgba(26,15,8,0.28)';
        c.lineWidth = Math.max(0.8, 1.1 * s);
        for (const gx of [-0.55, -0.15, 0.32, 0.65]) {
          c.beginPath();
          c.moveTo(rx * gx, 10 * s);
          c.lineTo(rx * gx * 1.03, Math.min(shaftH, 195 * s));
          c.stroke();
        }

        // Hemp rope / iron collar bindings
        const bandYs = isCenter ? [22 * s, 32 * s, 96 * s] : [24 * s, 98 * s];
        for (const by of bandYs) {
          c.fillStyle = isEdge && by < 40 * s ? '#334155' : PAL.rope;
          c.fillRect(-rx * 1.02, by, rx * 2.04, 6.2 * s);
          c.strokeStyle = 'rgba(31,26,20,0.55)';
          c.lineWidth = Math.max(0.8, s);
          c.strokeRect(-rx * 1.02, by, rx * 2.04, 6.2 * s);
        }

        // Pillar top cap bevel & growth rings
        const tg = c.createRadialGradient(-rx * 0.25, -ry * 0.2, 2, 0, 0, rx);
        tg.addColorStop(0, '#d2ad82');
        tg.addColorStop(0.7, PAL.woodTop);
        tg.addColorStop(1, '#7c5636');
        c.fillStyle = tg;
        c.beginPath();
        c.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = danger ? PAL.crimsonBright : isCenter ? PAL.gold : PAL.inkDeep;
        c.lineWidth = Math.max(1.3, (danger ? 2.4 : 1.7) * s);
        c.stroke();

        // Subtle growth ring & center plum dot
        c.strokeStyle = 'rgba(63,41,23,0.32)';
        c.lineWidth = 1;
        c.beginPath();
        c.ellipse(0, 0, rx * 0.56, ry * 0.54, 0, 0, Math.PI * 2);
        c.stroke();
        c.fillStyle = isCenter ? 'rgba(185,28,28,0.62)' : 'rgba(185,28,28,0.34)';
        c.beginPath();
        c.arc(0, 0, 2.8 * s, 0, Math.PI * 2);
        c.fill();

        // Compact vermilion '危' seal on occupied edge pillar
        if (danger) {
          const sy = 56 * s;
          roundRect(-11 * s, sy - 11 * s, 22 * s, 22 * s, 4 * s);
          c.fillStyle = PAL.crimson;
          c.fill();
          c.strokeStyle = PAL.goldPale;
          c.lineWidth = 1.2 * s;
          c.stroke();
          c.fillStyle = PAL.paperLight;
          c.font = `900 ${Math.max(10, Math.round(13 * s))}px ${FONT_SERIF}`;
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.fillText('危', 0, sy + 0.5);
        }
        c.restore();
      }
    }

    function drawStaffSegment(x1, y1, x2, y2, s, col, wrapCol, glow = false) {
      c.save();
      c.lineCap = 'round';
      if (glow) {
        c.strokeStyle = 'rgba(245,158,11,0.55)';
        c.lineWidth = 11 * s;
        c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
      }
      // Ink outline
      c.strokeStyle = PAL.inkDeep;
      c.lineWidth = 6.6 * s;
      c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
      // Waxwood core
      c.strokeStyle = col;
      c.lineWidth = 4.2 * s;
      c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
      // Specular highlight
      c.strokeStyle = 'rgba(254,243,199,0.45)';
      c.lineWidth = 1.3 * s;
      c.beginPath(); c.moveTo(lerp(x1, x2, 0.08), lerp(y1, y2, 0.08) - 0.8 * s);
      c.lineTo(lerp(x1, x2, 0.92), lerp(y1, y2, 0.92) - 0.8 * s); c.stroke();
      // Silk grip wraps & brass end ferrules
      for (const [a, b, clr] of [
        [0.0, 0.07, PAL.goldBright], [0.93, 1.0, PAL.goldBright],
        [0.28, 0.34, wrapCol], [0.66, 0.72, wrapCol],
      ]) {
        c.strokeStyle = clr;
        c.lineWidth = 4.8 * s;
        c.beginPath();
        c.moveTo(lerp(x1, x2, a), lerp(y1, y2, a));
        c.lineTo(lerp(x1, x2, b), lerp(y1, y2, b));
        c.stroke();
      }
      c.restore();
    }

    function drawMonk(m) {
      const s = viewMap.charScale;
      const sx = toX(ctx.smoothNet ? ctx.smoothNet(m.id === 1 ? 'p1x' : 'p2x', m.x, 6.2, 195) : m.x);
      const pilDip = m.state === 'falling' || m.state === 'hop' || m.state === 'knockback' ? 0 : pillars[m.pillar].dip;
      const sy = toY(m.y + pilDip);
      const d = m.dir;
      const edgeWob = isOnEdge(m) && state.phase === 'fight' ? Math.sin(m.wobblePhase) : 0;

      // Ground contact shadow anchored on pillar top (fades while airborne between pillars)
      if (m.state !== 'falling') {
        const transit = m.state === 'hop' || m.state === 'knockback';
        const shIdx = transit ? (m.hopT < 0.5 ? m.fromPillar : m.targetPillar) : m.pillar;
        const shAlpha = transit ? clamp(1 - Math.sin(clamp(m.hopT, 0, 1) * Math.PI) * 1.15, 0, 1) : 1;
        if (shAlpha > 0.04) {
          const lift = Math.max(0, PILLAR_Y[shIdx] - m.y);
          const shScale = clamp(1 - lift / 75, 0.38, 1);
          c.fillStyle = `rgba(31,22,14,${0.32 * shScale * shAlpha})`;
          c.beginPath();
          c.ellipse(toX(PILLAR_X[shIdx]), toY(PILLAR_Y[shIdx] + pillars[shIdx].dip), 22 * s * shScale, 5.5 * s * shScale, 0, 0, Math.PI * 2);
          c.fill();
        }
      }

      c.save();
      c.translate(sx, sy);
      if (m.state === 'falling') {
        c.translate(0, -40 * s);
        c.rotate(m.spin);
        c.translate(0, 40 * s);
      }

      const breath = m.state === 'idle' ? Math.sin(state.time * 4.2 + m.id) * 1.8 * s : 0;
      const cr = m.crouch;
      const tilt = m.lean + m.bumpLean + edgeWob * 0.24;
      const hipX = (d * cr * 4 + edgeWob * 5) * s;
      const hipY = (-36 + cr * 20 - breath) * s;
      const torsoLen = (33 - cr * 6) * s;
      const shX = hipX + Math.sin(tilt) * torsoLen;
      const shY = hipY - Math.cos(tilt) * torsoLen;

      // Flowing twin waist sash ribbons
      c.save();
      c.strokeStyle = m.sash;
      c.lineWidth = 4.5 * s;
      c.lineCap = 'round';
      c.lineJoin = 'round';
      for (const off of [0, 3.5 * s]) {
        c.beginPath();
        c.moveTo(hipX - d * 4 * s, hipY + off);
        c.quadraticCurveTo(
          hipX + m.tail[1].x * s, hipY + m.tail[1].y * s + off,
          hipX + m.tail[2].x * s, hipY + m.tail[2].y * s + off * 1.3,
        );
        c.stroke();
      }
      c.restore();

      // Legs (kung fu horse stance / tucked crane leap / flat low sweep!)
      const air = isAirborne(m);
      const lowExt = m.lowSwing > 0.2 ? m.lowSwing : 0;
      const bFootX = air ? -16 * d * s : (-19 - cr * 10) * d * s;
      const bFootY = air ? -12 * s : -3 * s;
      const fFootX = air ? 17 * d * s : (19 + lowExt * 24 + cr * 8) * d * s;
      const fFootY = air ? -18 * s : -3 * s;
      const bKneeX = lerp(hipX, bFootX, 0.5) - d * (6 + cr * 5) * s;
      const bKneeY = lerp(hipY, bFootY, 0.45) - (air ? 10 : 3) * s;
      const fKneeX = lerp(hipX, fFootX, 0.5) + d * (9 - lowExt * 5) * s;
      const fKneeY = lerp(hipY, fFootY, 0.45) - (air ? 12 : 2) * s;

      const drawLeg = (kx, ky, fx, fy, dark) => {
        // Baggy monk trouser
        c.strokeStyle = dark ? m.robeDark : m.robe;
        c.lineWidth = 10.5 * s;
        c.lineCap = 'round'; c.lineJoin = 'round';
        c.beginPath(); c.moveTo(hipX, hipY); c.lineTo(kx, ky);
        c.lineTo(lerp(kx, fx, 0.45), lerp(ky, fy, 0.45)); c.stroke();
        // Ivory cloth leg wrap (绑腿)
        c.strokeStyle = PAL.paperWarm;
        c.lineWidth = 7.2 * s;
        c.beginPath(); c.moveTo(lerp(kx, fx, 0.42), lerp(ky, fy, 0.42)); c.lineTo(fx, fy); c.stroke();
        // Cloth kung fu shoe
        c.fillStyle = PAL.inkDeep;
        c.beginPath(); c.ellipse(fx + d * 4 * s, fy + 1 * s, 7.5 * s, 3.4 * s, 0, 0, Math.PI * 2); c.fill();
      };
      drawLeg(bKneeX, bKneeY, bFootX, bFootY, true);
      drawLeg(fKneeX, fKneeY, fFootX, fFootY, false);

      // Compute hands & staff geometry
      const staffLen = 148 * s;
      let fHandX = shX + d * 22 * s, fHandY = shY + 6 * s;
      let bHandX = shX - d * 12 * s, bHandY = shY + 18 * s;
      let stX1, stY1, stX2, stY2;
      let staffGlow = false;

      if (m.state === 'victory') {
        fHandX = shX + d * 12 * s; fHandY = shY + 8 * s; // Single-palm salute
        bHandX = shX - d * 16 * s; bHandY = shY + 6 * s;
        stX1 = bHandX; stY1 = -2 * s;
        stX2 = bHandX - d * 6 * s; stY2 = -staffLen + 14 * s;
      } else if (m.state === 'highStart') {
        fHandX = shX - d * 4 * s; fHandY = shY - 22 * s;
        bHandX = shX - d * 20 * s; bHandY = shY - 12 * s;
        stX1 = shX - d * 92 * s; stY1 = shY - 38 * s;
        stX2 = shX + d * 36 * s; stY2 = shY - 18 * s;
      } else if (m.state === 'highActive' || m.state === 'highRec') {
        const ext = clamp(m.highSwing, 0, 1);
        fHandX = shX + d * (24 + ext * 16) * s; fHandY = shY - 8 * s;
        bHandX = shX - d * (6 - ext * 8) * s; bHandY = shY - 2 * s;
        const reach = lerp(74, 134, ext) * s;
        stX1 = fHandX - d * (staffLen - reach); stY1 = fHandY + 4 * s;
        stX2 = fHandX + d * reach; stY2 = fHandY - 5 * s;
        staffGlow = m.state === 'highActive';
      } else if (m.state === 'lowStart') {
        fHandX = shX + d * 8 * s; fHandY = shY + 18 * s;
        bHandX = shX - d * 22 * s; bHandY = shY + 20 * s;
        stX1 = shX - d * 90 * s; stY1 = -18 * s;
        stX2 = shX + d * 28 * s; stY2 = -12 * s;
      } else if (m.state === 'lowActive' || m.state === 'lowRec') {
        const ext = clamp(m.lowSwing, 0, 1);
        fHandX = shX + d * (24 + ext * 14) * s; fHandY = -16 * s;
        bHandX = shX - d * 8 * s; bHandY = -14 * s;
        const reach = lerp(72, 134, ext) * s;
        stX1 = fHandX - d * (staffLen - reach); stY1 = -15 * s;
        stX2 = fHandX + d * reach; stY2 = -13 * s;
        staffGlow = m.state === 'lowActive';
      } else if (m.state === 'parryActive' || m.state === 'parryRec') {
        const open = m.state === 'parryRec' ? 10 : 0;
        fHandX = shX + d * (26 - open) * s; fHandY = shY - 8 * s;
        bHandX = shX + d * (20 - open) * s; bHandY = shY + 22 * s;
        const ang = m.state === 'parryRec' ? d * 0.45 : d * 0.14;
        const mx = (fHandX + bHandX) * 0.5;
        const my = (fHandY + bHandY) * 0.5;
        stX1 = mx - Math.sin(ang) * staffLen * 0.5; stY1 = my - Math.cos(ang) * staffLen * 0.5;
        stX2 = mx + Math.sin(ang) * staffLen * 0.5; stY2 = my + Math.cos(ang) * staffLen * 0.5;
        staffGlow = m.state === 'parryActive';
      } else if (Math.abs(edgeWob) > 0.05 && m.state === 'idle') {
        // Flailing tightrope-balance pose on edge pillar!
        fHandX = shX + d * 24 * s; fHandY = shY - 6 * s + edgeWob * 16 * s;
        bHandX = shX - d * 26 * s; bHandY = shY - 4 * s - edgeWob * 16 * s;
        stX1 = bHandX - d * 52 * s; stY1 = bHandY - edgeWob * 18 * s;
        stX2 = fHandX + d * 56 * s; stY2 = fHandY + edgeWob * 18 * s;
      } else {
        // Classic diagonal Shaolin ready stance
        const ang = -d * 0.72 + tilt * 0.5 + (m.state === 'stagger' ? -d * 0.5 : 0);
        const mx = shX + d * 10 * s;
        const my = shY + 12 * s;
        stX1 = mx - Math.sin(ang) * staffLen * 0.48; stY1 = my + Math.cos(ang) * staffLen * 0.48;
        stX2 = mx + Math.sin(ang) * staffLen * 0.52; stY2 = my - Math.cos(ang) * staffLen * 0.52;
        bHandX = lerp(stX1, stX2, 0.32); bHandY = lerp(stY1, stY2, 0.32);
        fHandX = lerp(stX1, stX2, 0.62); fHandY = lerp(stY1, stY2, 0.62);
      }

      // Back arm
      c.strokeStyle = m.robeDark;
      c.lineWidth = 7.8 * s; c.lineCap = 'round';
      c.beginPath(); c.moveTo(shX, shY + 3 * s);
      c.lineTo(lerp(shX, bHandX, 0.5), lerp(shY, bHandY, 0.5) + 6 * s);
      c.lineTo(bHandX, bHandY); c.stroke();

      // Shaolin monk robe torso & flared skirt hem
      c.save();
      c.translate((hipX + shX) * 0.5, (hipY + shY) * 0.5);
      c.rotate(tilt);
      c.fillStyle = m.hitFlash > 0.25 ? PAL.crimsonSoft : m.robe;
      c.strokeStyle = PAL.inkDeep;
      c.lineWidth = 1.6 * s;
      c.beginPath();
      c.moveTo(-11 * s, -torsoLen * 0.54);
      c.lineTo(11 * s, -torsoLen * 0.54);
      c.lineTo(14.5 * s, torsoLen * 0.52);
      c.lineTo(-14.5 * s, torsoLen * 0.52);
      c.closePath();
      c.fill(); c.stroke();
      // Flared lower robe skirt over hips
      c.beginPath();
      c.moveTo(-13 * s, torsoLen * 0.35);
      c.lineTo(13 * s, torsoLen * 0.35);
      c.lineTo(18 * s, torsoLen * 0.85);
      c.lineTo(-18 * s, torsoLen * 0.85);
      c.closePath();
      c.fill(); c.stroke();
      // Crossed lapel collar & waist sash
      c.strokeStyle = m.sash;
      c.lineWidth = 2.4 * s;
      c.beginPath();
      c.moveTo(-7 * s, -torsoLen * 0.52); c.lineTo(2 * s, -torsoLen * 0.05);
      c.lineTo(7 * s, -torsoLen * 0.52); c.stroke();
      c.fillStyle = m.sash;
      c.fillRect(-14 * s, torsoLen * 0.26, 28 * s, 6.2 * s);
      c.strokeStyle = m.sashEdge; c.lineWidth = 1.1 * s;
      c.strokeRect(-14 * s, torsoLen * 0.26, 28 * s, 6.2 * s);
      // Wooden prayer beads (念珠) slung diagonally
      c.fillStyle = m.id === 1 ? '#451a03' : '#b45309';
      for (let i = 0; i < 6; i++) {
        const u = i / 5;
        c.beginPath();
        c.arc(lerp(-8 * d, 9 * d, u) * s, lerp(-torsoLen * 0.42, torsoLen * 0.16, u), 2.1 * s, 0, Math.PI * 2);
        c.fill();
      }
      c.restore();

      // Shaved monk head
      const headX = shX + d * 2.5 * s;
      const headY = shY - 14.5 * s;
      c.fillStyle = PAL.skin;
      c.strokeStyle = PAL.inkDeep;
      c.lineWidth = 1.6 * s;
      c.beginPath();
      c.ellipse(headX, headY, 10.8 * s, 12.2 * s, d * 0.08, 0, Math.PI * 2);
      c.fill(); c.stroke();
      // Subtle highlight & incense dots (戒疤)
      c.fillStyle = 'rgba(255,244,230,0.45)';
      c.beginPath(); c.arc(headX - d * 3 * s, headY - 5 * s, 3.2 * s, 0, Math.PI * 2); c.fill();
      c.fillStyle = 'rgba(63,41,23,0.65)';
      for (const dy of [-5.5, -3]) {
        for (const dx of [3.5, 6.2]) {
          c.beginPath(); c.arc(headX + d * dx * s, headY + dy * s, 0.85 * s, 0, Math.PI * 2); c.fill();
        }
      }
      // Expressive fierce ink eyebrow & eye
      c.strokeStyle = PAL.inkDeep;
      c.lineWidth = 1.8 * s; c.lineCap = 'round';
      c.beginPath();
      c.moveTo(headX + d * 2 * s, headY - 2.2 * s);
      c.lineTo(headX + d * 8.2 * s, headY + (m.state === 'stagger' || Math.abs(edgeWob) > 0.35 ? -3.2 : -0.4) * s);
      c.stroke();
      c.fillStyle = PAL.inkDeep;
      c.beginPath(); c.arc(headX + d * 5.8 * s, headY + 1.5 * s, 1.35 * s, 0, Math.PI * 2); c.fill();

      // Waxwood staff (hidden once dropped during falling KO)
      if (m.state !== 'falling') {
        drawStaffSegment(stX1, stY1, stX2, stY2, s, m.staffCol, m.wrapCol, staffGlow);
      }

      // Front arm & fist/palm
      c.strokeStyle = m.robeHi;
      c.lineWidth = 8.2 * s; c.lineCap = 'round';
      c.beginPath(); c.moveTo(shX, shY + 3 * s);
      c.lineTo(lerp(shX, fHandX, 0.5), lerp(shY, fHandY, 0.5) + 5 * s);
      c.lineTo(fHandX, fHandY); c.stroke();
      c.fillStyle = PAL.skin;
      c.strokeStyle = PAL.inkDeep; c.lineWidth = 1.2 * s;
      c.beginPath(); c.arc(fHandX, fHandY, 4.1 * s, 0, Math.PI * 2); c.fill(); c.stroke();
      if (m.state !== 'falling') {
        c.beginPath(); c.arc(bHandX, bHandY, 3.8 * s, 0, Math.PI * 2); c.fill(); c.stroke();
      }

      // Startup telegraph gleam star (instant high vs low readability!)
      if (m.state === 'highStart' || m.state === 'lowStart') {
        const gx = stX1;
        const gy = stY1;
        const gr = (9 + Math.sin(state.time * 40) * 3) * s;
        c.save();
        c.translate(gx, gy);
        c.fillStyle = PAL.goldBright;
        c.beginPath();
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4;
          const rr = i % 2 === 0 ? gr : gr * 0.28;
          if (i === 0) c.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
          else c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
        }
        c.closePath(); c.fill();
        c.fillStyle = PAL.white;
        c.beginPath(); c.arc(0, 0, 3 * s, 0, Math.PI * 2); c.fill();
        c.restore();
      }

      // Active golden wood-clang parry crescent arc (spans both high & low!)
      if (m.state === 'parryActive') {
        c.save();
        const cx = shX + d * 24 * s;
        const cy = shY + 14 * s;
        c.strokeStyle = PAL.goldBright;
        c.lineWidth = 5 * s; c.lineCap = 'round';
        c.beginPath();
        c.arc(cx, cy, 46 * s, d > 0 ? -1.18 : Math.PI - 1.18, d > 0 ? 1.18 : Math.PI + 1.18);
        c.stroke();
        c.strokeStyle = 'rgba(255,255,255,0.85)';
        c.lineWidth = 2.2 * s;
        c.stroke();
        c.restore();
      }

      // Subtle stagger stars / baited parry '破绽' tag / P1-P2 crest pip
      if (m.state === 'stagger') {
        for (let i = 0; i < 3; i++) {
          const a = state.time * 11 + (i * Math.PI * 2) / 3;
          c.fillStyle = PAL.goldBright;
          c.beginPath();
          c.arc(headX + Math.cos(a) * 16 * s, headY - 19 * s + Math.sin(a) * 4 * s, 2.8 * s, 0, Math.PI * 2);
          c.fill();
        }
      } else if (m.state === 'parryRec') {
        c.fillStyle = PAL.crimson;
        c.font = `900 ${Math.max(10, Math.round(12 * s))}px ${FONT_SERIF}`;
        c.textAlign = 'center';
        c.fillText('破绽', headX, headY - 21 * s);
      }
      if (m.state !== 'falling') {
        c.fillStyle = m.id === 1 ? 'rgba(185,28,28,0.82)' : 'rgba(31,41,55,0.78)';
        c.font = `900 ${Math.max(9, Math.round(10 * s))}px ${FONT_SANS}`;
        c.textAlign = 'center';
        c.fillText(m.id === 1 ? 'P1' : 'P2', headX, headY - (m.state === 'parryRec' ? 35 : 22) * s);
      }

      c.restore();
    }

    function drawEffects() {
      const s = viewMap.scale;

      // Calligraphic ink-brush sweep smear arcs (High vs Low!)
      for (const sm of smears) {
        const u = clamp(sm.life / sm.maxLife, 0, 1);
        const sx = toX(sm.lx);
        const sy = toY(sm.ly);
        const len = 108 * s;
        c.save();
        c.globalAlpha = u * 0.78;
        c.strokeStyle = sm.color;
        c.lineWidth = (sm.isHigh ? 14 : 12) * s * u;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(sx - sm.dir * 26 * s, sy + (sm.isHigh ? -8 : 6) * s);
        c.quadraticCurveTo(sx + sm.dir * len * 0.48, sy + (sm.isHigh ? -16 : 12) * s, sx + sm.dir * len, sy);
        c.stroke();
        c.strokeStyle = PAL.goldPale;
        c.lineWidth = 3.2 * s * u;
        c.stroke();
        c.restore();
      }

      // Shockwave & ripple rings
      for (const r of rings) {
        const u = clamp(r.life / r.maxLife, 0, 1);
        c.save();
        c.globalAlpha = u * 0.85;
        c.strokeStyle = r.color;
        c.lineWidth = Math.max(1, r.lw * s * u);
        c.beginPath();
        if (r.flat) c.ellipse(toX(r.lx), toY(r.ly), r.r * s, r.r * 0.3 * s, 0, 0, Math.PI * 2);
        else c.arc(toX(r.lx), toY(r.ly), r.r * s, 0, Math.PI * 2);
        c.stroke();
        c.restore();
      }

      // Mist & dust puffs
      for (const pf of puffs) {
        const u = clamp(pf.life / pf.maxLife, 0, 1);
        c.fillStyle = `rgba(${pf.col},${u * 0.65})`;
        c.beginPath();
        c.arc(toX(pf.lx), toY(pf.ly), pf.r * s, 0, Math.PI * 2);
        c.fill();
      }

      // Wood splinters
      c.fillStyle = PAL.woodTop;
      for (const sp of splinters) {
        const u = clamp(sp.life / sp.maxLife, 0, 1);
        c.save();
        c.globalAlpha = u;
        c.translate(toX(sp.lx), toY(sp.ly));
        c.rotate(sp.rot);
        c.fillRect(-sp.len * 0.5 * s, -1.5 * s, sp.len * s, 3 * s);
        c.restore();
      }

      // Ink droplets
      for (const d of inkDrops) {
        c.save();
        c.globalAlpha = clamp(d.life / d.maxLife, 0, 1) * 0.85;
        c.fillStyle = d.color;
        c.beginPath();
        c.arc(toX(d.lx), toY(d.ly), d.r * s, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }

      // Sparks
      for (const sp of sparks) {
        const u = clamp(sp.life / sp.maxLife, 0, 1);
        const sx = toX(sp.lx);
        const sy = toY(sp.ly);
        c.save();
        c.globalAlpha = u;
        c.strokeStyle = sp.color;
        c.lineWidth = sp.w * s;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(sx, sy);
        c.lineTo(sx - sp.vx * 0.03 * s, sy - sp.vy * 0.03 * s);
        c.stroke();
        c.restore();
      }

      // Sweat drops on edge wobble
      for (const sw of sweatDrops) {
        c.save();
        c.globalAlpha = clamp(sw.life / sw.maxLife, 0, 1) * 0.85;
        c.fillStyle = '#38bdf8';
        c.beginPath();
        c.ellipse(toX(sw.lx), toY(sw.ly), 2.3 * s, 4 * s, sw.vx > 0 ? -0.35 : 0.35, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }

      // Drifting & bursting cinnabar plum petals
      for (const p of petals) {
        const u = p.ambient ? 0.72 : clamp(p.life / Math.min(0.6, p.maxLife), 0, 1);
        c.save();
        c.globalAlpha = u;
        c.translate(toX(p.lx), toY(p.ly));
        c.rotate(p.rot);
        c.fillStyle = p.col;
        c.beginPath();
        c.ellipse(0, 0, p.r * s, p.r * 0.58 * s, 0, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }

      // Loose tumbling staff during ring-out
      if (looseStaff) {
        const cs = viewMap.charScale;
        const half = 72 * cs;
        const lx = toX(looseStaff.x);
        const ly = toY(looseStaff.y);
        drawStaffSegment(
          lx - Math.cos(looseStaff.rot) * half, ly - Math.sin(looseStaff.rot) * half,
          lx + Math.cos(looseStaff.rot) * half, ly + Math.sin(looseStaff.rot) * half,
          cs, looseStaff.col, looseStaff.wrap,
        );
      }
    }

    function drawOverlayEffects() {
      const s = viewMap.scale;
      // Brief dramatic KO flash tint & radial ink speed lines
      if (state.koFlash > 0.02) {
        c.save();
        c.fillStyle = `rgba(185,28,28,${state.koFlash * 0.14})`;
        c.fillRect(0, 0, W, H);
        c.strokeStyle = `rgba(17,24,39,${state.koFlash * 0.22})`;
        c.lineWidth = 2.2;
        const cx = W * 0.5;
        const cy = H * 0.45;
        const outer = Math.hypot(W, H) * 0.65;
        for (let i = 0; i < 16; i++) {
          const a = (i * Math.PI * 2) / 16 + 0.1;
          c.beginPath();
          c.moveTo(cx + Math.cos(a) * outer * 0.48, cy + Math.sin(a) * outer * 0.48);
          c.lineTo(cx + Math.cos(a) * outer, cy + Math.sin(a) * outer);
          c.stroke();
        }
        c.restore();
      }

      // Floating punchy calligraphic callouts
      for (const co of callouts) {
        const u = clamp(co.life / Math.min(0.35, co.maxLife), 0, 1);
        const pop = co.maxLife - co.life < 0.09 ? lerp(1.32, 1, (co.maxLife - co.life) / 0.09) : 1;
        c.save();
        c.globalAlpha = u;
        c.translate(toX(co.lx), toY(co.ly));
        c.scale(pop, pop);
        c.font = `900 ${Math.round(co.size * clamp(s, 0.78, 1.15))}px ${FONT_SERIF}`;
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
      const target = getTargetScore();
      const maxRight = W - 200; // Strictly keep top-right (x > W - 190, y < 56) clean including roller knob!
      const bw = clamp(Math.min(480, maxRight - 14), 260, 480);
      const bh = 54;
      let bx = (W - bw) * 0.5;
      if (bx + bw > maxRight) bx = Math.max(12, maxRight - bw);
      const by = 10;
      const midX = bx + bw * 0.5;

      c.save();
      c.shadowColor = 'rgba(17,24,39,0.18)';
      c.shadowBlur = 12;
      c.shadowOffsetY = 3;
      roundRect(bx, by, bw, bh, 6);
      c.fillStyle = 'rgba(252,249,242,0.95)';
      c.fill();
      c.shadowColor = 'transparent';
      c.strokeStyle = PAL.ink;
      c.lineWidth = 2;
      c.stroke();

      // Inner hair-line border
      roundRect(bx + 3.5, by + 3.5, bw - 7, bh - 7, 4);
      c.strokeStyle = 'rgba(31,41,55,0.28)';
      c.lineWidth = 1;
      c.stroke();

      // Ebony scroll dowel rollers at left & right ends
      for (const rx of [bx - 4, bx + bw - 2]) {
        roundRect(rx, by - 3, 6, bh + 6, 3);
        c.fillStyle = PAL.woodDark;
        c.fill();
        c.fillStyle = PAL.gold;
        c.fillRect(rx + 1, by - 2, 4, 4);
        c.fillRect(rx + 1, by + bh - 2, 4, 4);
      }

      // Center round medallion
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = PAL.ink;
      c.font = `900 13px ${FONT_SERIF}`;
      c.fillText(`第${state.round}局`, midX, by + 20);
      c.fillStyle = PAL.inkSoft;
      c.font = `700 10px ${FONT_SANS}`;
      c.fillText(`先得${target}分`, midX, by + 37);

      const drawSide = (isLeft, m) => {
        const pad = 16;
        const edge = isLeft ? bx + pad : bx + bw - pad;
        const sideW = bw * 0.5 - 48;
        c.textAlign = isLeft ? 'left' : 'right';
        // Mini square seal
        const sx = isLeft ? edge : edge - 18;
        roundRect(sx, by + 10, 18, 18, 3);
        c.fillStyle = isLeft ? PAL.crimson : PAL.ink;
        c.fill();
        c.fillStyle = PAL.paperLight;
        c.font = `900 10px ${FONT_SANS}`;
        c.textAlign = 'center';
        c.fillText(isLeft ? 'P1' : 'P2', sx + 9, by + 19.5);

        c.textAlign = isLeft ? 'left' : 'right';
        c.fillStyle = isLeft ? PAL.crimson : PAL.ink;
        c.font = `900 14px ${FONT_SERIF}`;
        c.fillText(m.name, isLeft ? edge + 24 : edge - 24, by + 19);

        // Score numeral
        c.textAlign = isLeft ? 'right' : 'left';
        c.fillStyle = PAL.inkDeep;
        c.font = `900 18px ${FONT_SERIF}`;
        c.fillText(String(m.score), isLeft ? midX - 36 : midX + 36, by + 19);

        // Score pips clamped to 10; numeric label if larger
        const pipCount = Math.min(10, target);
        const showNumeric = target > 10;
        const py = by + 39;
        if (showNumeric) {
          c.fillStyle = PAL.inkSoft;
          c.font = `700 11px ${FONT_SANS}`;
          c.textAlign = isLeft ? 'left' : 'right';
          c.fillText(`${m.score} / ${target}`, edge, py);
          const barW = Math.max(40, sideW - 56);
          const barX = isLeft ? edge + 46 : edge - 46 - barW;
          roundRect(barX, py - 3, barW, 6, 3);
          c.fillStyle = 'rgba(31,41,55,0.12)';
          c.fill();
          roundRect(isLeft ? barX : barX + barW * (1 - clamp(m.score / target, 0, 1)), py - 3, barW * clamp(m.score / target, 0, 1), 6, 3);
          c.fillStyle = isLeft ? PAL.crimson : PAL.ink;
          c.fill();
        } else {
          const step = Math.min(16, (sideW - 4) / Math.max(1, pipCount));
          const rad = Math.min(5, step * 0.34);
          for (let i = 0; i < pipCount; i++) {
            const px = isLeft ? edge + rad + i * step : edge - rad - i * step;
            const filled = i < m.score;
            c.beginPath();
            c.arc(px, py, rad, 0, Math.PI * 2);
            c.fillStyle = filled ? (isLeft ? PAL.crimson : PAL.ink) : 'rgba(31,41,55,0.12)';
            c.fill();
            c.strokeStyle = filled ? PAL.goldBright : 'rgba(31,41,55,0.35)';
            c.lineWidth = 1.2;
            c.stroke();
          }
        }
      };
      drawSide(true, state.p1);
      drawSide(false, state.p2);
      c.restore();
    }

    function drawBanners() {
      const cy = Math.max(130, viewMap.floorY * 0.42);
      if (state.phase === 'intro') {
        const text = state.introTimer > 0.4 ? '梅花桩 · 备战' : '凝神 · 起势';
        c.save();
        roundRect(W * 0.5 - 126, cy - 24, 252, 48, 6);
        c.fillStyle = 'rgba(252,249,242,0.94)';
        c.fill();
        c.strokeStyle = PAL.ink;
        c.lineWidth = 2.2;
        c.stroke();
        roundRect(W * 0.5 - 121, cy - 19, 242, 38, 4);
        c.strokeStyle = 'rgba(185,28,28,0.45)';
        c.lineWidth = 1;
        c.stroke();
        c.fillStyle = PAL.inkDeep;
        c.font = `900 22px ${FONT_SERIF}`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(text, W * 0.5, cy + 1);
        c.restore();
      } else if (state.phase === 'ko') {
        const win = state.koWinner === 1 ? state.p1 : state.p2;
        const t = clamp(state.koElapsed / 0.16, 0, 1);
        const sc = lerp(1.75, 1, 1 - Math.pow(1 - t, 3));
        c.save();
        c.translate(W * 0.5, cy);
        c.scale(sc, sc);
        c.rotate(-0.035);
        // Authentic vermilion ink-stamp seal frame
        roundRect(-142, -38, 284, 76, 8);
        c.fillStyle = 'rgba(252,249,242,0.95)';
        c.fill();
        c.strokeStyle = PAL.crimson;
        c.lineWidth = 4.2;
        c.stroke();
        roundRect(-135, -31, 270, 62, 5);
        c.strokeStyle = 'rgba(185,28,28,0.5)';
        c.lineWidth = 1.3;
        c.stroke();
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillStyle = PAL.crimson;
        c.font = `900 28px ${FONT_SERIF}`;
        c.fillText('坠桩! 胜出!', 0, -9);
        c.fillStyle = PAL.ink;
        c.font = `700 13px ${FONT_SANS}`;
        c.fillText(`${win.fullName} · ${state.koReason} (${state.p1.score}:${state.p2.score})`, 0, 20);
        c.restore();
      }
    }

    function drawControlsFooter() {
      const fh = 38;
      const fy = H - fh;
      const midY = fy + fh * 0.5;
      const compact = W < 780;
      c.save();
      c.fillStyle = 'rgba(31,41,55,0.82)';
      c.fillRect(0, fy, W, fh);
      c.strokeStyle = 'rgba(247,242,231,0.28)';
      c.lineWidth = 1;
      c.beginPath(); c.moveTo(0, fy); c.lineTo(W, fy); c.stroke();

      c.font = `700 ${compact ? 11 : 12}px ${FONT_SANS}`;
      c.textBaseline = 'middle';
      c.textAlign = 'left';
      c.fillStyle = '#fecaca';
      c.fillText(compact ? 'P1 [A/D]跨桩 [W]上扫 [S]扫堂 [F]推击' : 'P1 赤莲: [A/D] 跨桩 · [W] 上扫/跳 · [S] 下蹲/扫堂 · [F] 架棍推击', 14, midY);
      c.textAlign = 'right';
      c.fillStyle = '#e5e7eb';
      c.fillText(compact ? 'P2 [J/L]跨桩 [I]上扫 [K]扫堂 [O]推击' : 'P2 玄墨: [J/L] 跨桩 · [I] 上扫/跳 · [K] 下蹲/扫堂 · [O] 架棍推击', W - 14, midY);
      c.restore();
    }

    function drawMatchOver() {
      if (state.phase !== 'matchover') return;
      const win = state.winner === 1 ? state.p1 : state.p2;
      const winCol = state.winner === 1 ? PAL.crimson : PAL.ink;
      const cw = Math.min(430, W - 36);
      const ch = 328;
      const cx = (W - cw) * 0.5;
      const cy = (H - ch) * 0.5;

      c.save();
      c.fillStyle = 'rgba(17,24,39,0.56)';
      c.fillRect(0, 0, W, H);

      c.shadowColor = 'rgba(0,0,0,0.38)';
      c.shadowBlur = 28;
      roundRect(cx, cy, cw, ch, 10);
      c.fillStyle = PAL.paperLight;
      c.fill();
      c.shadowColor = 'transparent';
      c.strokeStyle = PAL.ink;
      c.lineWidth = 2.8;
      c.stroke();
      roundRect(cx + 7, cy + 7, cw - 14, ch - 14, 7);
      c.strokeStyle = 'rgba(185,28,28,0.36)';
      c.lineWidth = 1.2;
      c.stroke();

      // Top & bottom hanging-scroll wooden dowel rods
      for (const ry of [cy - 5, cy + ch - 2]) {
        roundRect(cx - 10, ry, cw + 20, 7, 3.5);
        c.fillStyle = PAL.woodDark;
        c.fill();
        c.fillStyle = PAL.gold;
        c.fillRect(cx - 8, ry + 1, 5, 5);
        c.fillRect(cx + cw + 3, ry + 1, 5, 5);
      }

      // Vermilion seal badge
      roundRect(W * 0.5 - 48, cy + 20, 96, 22, 4);
      c.fillStyle = PAL.crimson;
      c.fill();
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = PAL.paperLight;
      c.font = `900 11px ${FONT_SERIF}`;
      c.fillText('梅花桩 · 魁首', W * 0.5, cy + 31);

      c.fillStyle = winCol;
      c.font = `900 25px ${FONT_SERIF}`;
      c.fillText(`${win.fullName} 夺冠!`, W * 0.5, cy + 72);

      c.fillStyle = PAL.inkDeep;
      c.font = `900 38px ${FONT_SERIF}`;
      c.fillText(`${state.p1.score}  :  ${state.p2.score}`, W * 0.5, cy + 118);

      // 2x2 Match Stats scroll box
      const sx = cx + 22;
      const sy = cy + 148;
      const sw = cw - 44;
      const sh = 94;
      roundRect(sx, sy, sw, sh, 8);
      c.fillStyle = PAL.paperWarm;
      c.fill();
      c.strokeStyle = 'rgba(31,41,55,0.22)';
      c.lineWidth = 1;
      c.stroke();
      c.beginPath();
      c.moveTo(sx + sw * 0.5, sy + 10); c.lineTo(sx + sw * 0.5, sy + sh - 10);
      c.moveTo(sx + 12, sy + sh * 0.5); c.lineTo(sx + sw - 12, sy + sh * 0.5);
      c.strokeStyle = 'rgba(31,41,55,0.14)';
      c.stroke();

      const stats = [
        ['架棍化解', `P1 ${state.p1.parries}  ·  P2 ${state.p2.parries}`],
        ['破招反击', `P1 ${state.p1.counters}  ·  P2 ${state.p2.counters}`],
        ['棍锋相交', `${state.clashes} 次`],
        ['最长交锋', `${state.maxRally} 合`],
      ];
      stats.forEach(([k, v], i) => {
        const qx = sx + (i % 2 === 0 ? sw * 0.25 : sw * 0.75);
        const qy = sy + (i < 2 ? sh * 0.26 : sh * 0.74);
        c.fillStyle = PAL.inkSoft;
        c.font = `700 11px ${FONT_SANS}`;
        c.fillText(k, qx, qy - 8);
        c.fillStyle = PAL.inkDeep;
        c.font = `900 14px ${FONT_SERIF}`;
        c.fillText(v, qx, qy + 9);
      });

      // Clickable '再来一局' button
      const bw = 212;
      const bh = 44;
      const bx = W * 0.5 - bw * 0.5;
      const by = cy + ch - 62;
      rematchRect = { x: bx, y: by, w: bw, h: bh };
      roundRect(bx, by, bw, bh, 8);
      c.fillStyle = hoverRematch ? PAL.crimsonBright : winCol;
      c.fill();
      c.strokeStyle = PAL.goldBright;
      c.lineWidth = 1.6;
      c.stroke();
      c.fillStyle = PAL.paperLight;
      c.font = `900 15px ${FONT_SERIF}`;
      c.fillText('再来一局 (空格 / 回车)', W * 0.5, by + bh * 0.5);
      c.restore();
    }

    function render() {
      if (ctx.isHeadlessFastForward?.()) return;
      c.save();
      if (Math.abs(state.shakeX) > 0.15 || Math.abs(state.shakeY) > 0.15) {
        c.translate(
          Math.cos(state.time * 110) * state.shakeX,
          Math.sin(state.time * 135) * state.shakeY,
        );
      }
      drawBackground();
      drawPillars();
      const p1Top = state.p1.state === 'highActive' || state.p1.state === 'lowActive';
      drawMonk(p1Top ? state.p2 : state.p1);
      drawMonk(p1Top ? state.p1 : state.p2);
      drawEffects();
      drawClouds(true);
      drawOverlayEffects();
      drawScoreboard();
      drawBanners();
      drawControlsFooter();
      drawMatchOver();
      c.restore();
    }

    // ---- Input Handling (ctx.onKey only; IJKL+O & iPad touch pad mapped transparently) ----
    const PREVENT = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter']);

    ctx.onKey((e) => {
      if (PREVENT.has(e.code)) e.preventDefault();
      heldKeys.add(e.code);
      if (e.repeat) return;

      if (state.phase === 'matchover') {
        if (state.matchOverLock <= 0 && (e.code === 'Space' || e.code === 'Enter')) resetMatch();
        return;
      }
      if (state.phase !== 'fight') return;

      // P1: A/D hop, W high sweep, S low crouch-sweep, F parry & push
      if (e.code === 'KeyA') queueAction(state.p1, 'hopL');
      else if (e.code === 'KeyD') queueAction(state.p1, 'hopR');
      else if (e.code === 'KeyW') queueAction(state.p1, 'high');
      else if (e.code === 'KeyS') queueAction(state.p1, 'low');
      else if (e.code === 'KeyF') queueAction(state.p1, 'parry');

      // P2: ArrowLeft/Right (J/L), ArrowUp (I), ArrowDown (K), Enter (O)
      if (e.code === 'ArrowLeft') queueAction(state.p2, 'hopL');
      else if (e.code === 'ArrowRight') queueAction(state.p2, 'hopR');
      else if (e.code === 'ArrowUp') queueAction(state.p2, 'high');
      else if (e.code === 'ArrowDown') queueAction(state.p2, 'low');
      else if (e.code === 'Enter') queueAction(state.p2, 'parry');
    }, 'keydown');

    ctx.onKey((e) => { heldKeys.delete(e.code); }, 'keyup');

    const inRematch = (e) => {
      const rect = view.canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      return px >= rematchRect.x && px <= rematchRect.x + rematchRect.w &&
        py >= rematchRect.y && py <= rematchRect.y + rematchRect.h;
    };
    const onPointerDown = (e) => {
      if (state.phase === 'matchover' && inRematch(e)) resetMatch();
    };
    const onPointerMove = (e) => {
      const hit = state.phase === 'matchover' && inRematch(e);
      if (hit !== hoverRematch) {
        hoverRematch = hit;
        view.canvas.style.cursor = hit ? 'pointer' : 'default';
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
      buildPaperCache();
    });

    initScenery();
    resetMatch();

    ctx.raf((dt) => {
      update(dt);
      render();
    });

    return {
      destroy() {},
      restart() { resetMatch(); },
    };
  },
};
