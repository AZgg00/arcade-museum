// p076 - 双头龙·一体两心 (Two-Headed Dragon)
// Visual Style: 大红剪纸窗花 (Chinese red paper-cut window art)
// Palette: ['#fdf2e3', '#c81e1e', '#7a1d12']
// Core mechanic: two players share ONE dragon body. Each steers only their own head;
// the body travels along the VECTOR SUM of both pulls. Cooperate to move, compete to score.

export default {
  id: 'p076',
  mount(container, ctx) {
    const { clamp, lerp } = ctx.utils;
    const view = ctx.utils.createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;
    let DPR = view.dpr || 1;
    const TAU = Math.PI * 2;
    const FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans SC","Noto Sans CJK SC",sans-serif';
    const font = (px, w = 900) => `${w} ${Math.max(8, Math.round(px))}px ${FONT}`;

    const PAL = {
      paper: '#fdf2e3',
      paperLight: '#fff9ef',
      paperDark: '#efd8b8',
      red: '#c81e1e',
      redBright: '#e2402c',
      redDeep: '#7a1d12',
      shadow: 'rgba(122,29,18,0.22)',
      gold: '#d9a21b',
      goldBright: '#ffd75e',
      ink: '#3a1410',
      inkSoft: '#7a4a3a',
    };
    const ACC = {
      1: { main: '#d9a21b', bright: '#ffd75e', pale: '#fff0b8', deep: '#8a5d08', name: '金头', tag: 'P1', ch: '金' },
      2: { main: '#a9b6c3', bright: '#f2f6fa', pale: '#e6edf4', deep: '#4f5d6b', name: '银头', tag: 'P2', ch: '银' },
    };

    // ---- Tunables ----
    const DEFAULT_TARGET = 3;
    function getTargetScore() {
      const cfg = ctx.getCustomScoreConfig?.();
      return cfg && cfg.targetScore > 0 ? cfg.targetScore : DEFAULT_TARGET;
    }
    const ROUND_TIME = 45;
    const AW = 1000;
    let AH = 640;
    const WALL = 46;
    const SEG_COUNT = 18;
    const SEG_SPACING = 17;
    const NECK_REACH = 70;
    const STRAIN_EXTRA = 24;
    const BASE_SPEED = 172;
    const COOP_BONUS = 0.42;
    const HEAD_R = 16;
    const PEARL_R = 11;
    const EAT_DIST = HEAD_R + PEARL_R + 2;
    const PEARLS_PER_COLOR = 3;
    const LUCKY_LIFE = 7;
    const FIRE_CD = 0.8;
    const FIRE_DUR = 0.28;
    const FIRE_LEN = 125;
    const FIRE_HALF = 0.5;
    const STUN_TIME = 0.6;
    const STRIKE_WARN = 1.0;
    const STEP = 1 / 120;
    const TOP_BAND = 58;
    const BOTTOM_BAND = 34;

    const held = new Set();
    let particles = [];
    let callouts = [];
    let banner = null;
    let rematchRect = { x: 0, y: 0, w: 0, h: 0 };
    let cardShownOnce = false;
    let state = null;

    // ---- Math helpers ----
    function wrapAng(a) {
      a = (a + Math.PI) % TAU;
      if (a < 0) a += TAU;
      return a - Math.PI;
    }
    function angLerp(a, b, t) {
      return wrapAng(a + wrapAng(b - a) * t);
    }
    function easeBack(t) {
      const s = 1.70158;
      return 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2);
    }
    function mulberry(seed) {
      let a = seed >>> 0;
      return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    }
    const rand = (a, b) => a + Math.random() * (b - a);

    // ---- Viewport projection (logical arena 1000 x AH fills any viewport) ----
    const vm = { ox: 0, oy: 0, s: 1, ui: 1 };
    function computeView() {
      const padX = Math.max(10, Math.round(W * 0.012));
      const availW = Math.max(200, W - padX * 2);
      const availH = Math.max(160, H - TOP_BAND - BOTTOM_BAND - 8);
      AH = clamp(Math.round((AW * availH) / availW), 560, 1100);
      vm.s = Math.min(availW / AW, availH / AH);
      vm.ox = Math.round((W - AW * vm.s) / 2);
      vm.oy = Math.round(TOP_BAND + 2 + (availH - AH * vm.s) / 2);
      vm.ui = clamp(Math.min(W / 1000, H / 700), 0.72, 1.25);
      buildBackground();
      if (state) clampWorld();
    }
    const toSX = (x) => vm.ox + x * vm.s;
    const toSY = (y) => vm.oy + y * vm.s;

    // ---- Audio (bespoke synthesis) ----
    const A = ctx.audio;
    const sfx = {
      eat(id) {
        const f = id === 1 ? 783.99 : 659.25;
        A.playTone(f, 0.14, 'triangle', 0.2, f * 1.5);
        A.playTone(f * 2, 0.09, 'sine', 0.07);
      },
      lucky() {
        A.playTone(1046.5, 0.2, 'triangle', 0.18, 1568);
        for (let i = 0; i < 9; i++) {
          ctx.setTimeout(() => {
            A.playNoise(0.05, 0.32, 1500, 9000);
            A.playTone(180 + Math.random() * 260, 0.04, 'square', 0.05);
          }, 60 + i * 55 + Math.random() * 25);
        }
      },
      fire() {
        A.playNoise(0.28, 0.2, 250, 2600);
        A.playTone(150, 0.24, 'sawtooth', 0.07, 75);
      },
      stun() {
        A.playNoise(0.14, 0.18, 2200, 8000);
        A.playTone(320, 0.28, 'sine', 0.16, 720);
        A.playTone(980, 0.16, 'square', 0.05, 380);
      },
      warn() {
        A.playTone(70, 0.95, 'sine', 0.13, 120);
        A.playNoise(0.5, 0.05, 60, 380);
      },
      thunder(hit) {
        A.playNoise(0.09, 0.42, 2500, 9500);
        A.playNoise(hit ? 0.8 : 0.55, hit ? 0.5 : 0.32, 40, 1800);
        A.playTone(hit ? 95 : 120, 0.6, 'sawtooth', hit ? 0.2 : 0.1, 38);
      },
      creak(s) {
        A.playTone(115 + Math.random() * 45, 0.15, 'sawtooth', 0.035 + 0.04 * s, 78 + Math.random() * 18);
        A.playNoise(0.07, 0.04 + 0.04 * s, 250, 1100);
      },
      gong() {
        A.playTone(98, 2.2, 'sine', 0.34, 93);
        A.playTone(197, 1.6, 'triangle', 0.12, 186);
        A.playTone(296, 1.1, 'sine', 0.07, 282);
        A.playNoise(0.6, 0.12, 60, 700);
      },
      lantern() {
        A.playNoise(0.16, 0.3, 500, 4200);
        A.playTone(523.25, 0.2, 'triangle', 0.15, 1046.5);
      },
      tick(sec) {
        A.playTone(sec <= 3 ? 1320 : 1050, 0.05, 'square', 0.06);
        A.playTone(700, 0.06, 'sine', 0.08);
      },
      block() {
        A.playTone(880, 0.05, 'triangle', 0.14, 620);
        A.playNoise(0.03, 0.12, 1500, 5000);
      },
      start() {
        A.playTone(392, 0.12, 'triangle', 0.16);
        A.playNoise(0.08, 0.15, 100, 900);
        ctx.setTimeout(() => A.playTone(587.33, 0.22, 'triangle', 0.18, 784), 90);
      },
      dash() {
        A.playNoise(0.25, 0.14, 900, 5000);
        A.playTone(330, 0.22, 'triangle', 0.1, 660);
      },
      sparkle() {
        A.playTone(1568, 0.12, 'sine', 0.08, 2093);
        ctx.setTimeout(() => A.playTone(2093, 0.14, 'sine', 0.06), 70);
      },
      wrong() {
        A.playTone(220, 0.08, 'square', 0.04, 180);
      },
      win() {
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
          ctx.setTimeout(() => A.playTone(f, 0.32, 'triangle', 0.16), i * 110);
        });
      },
    };

    // ---- Procedural paper-cut art helpers ----
    function circle(g, x, y, r) {
      g.beginPath();
      g.arc(x, y, Math.max(0.1, r), 0, TAU);
    }
    function drawCloud(g, x, y, s, fill, cut) {
      g.save();
      g.translate(x, y);
      g.scale(s, s);
      g.fillStyle = fill;
      circle(g, -14, 3, 9); g.fill();
      circle(g, 0, -3, 13); g.fill();
      circle(g, 14, 3, 9); g.fill();
      g.beginPath(); g.ellipse(0, 7, 23, 6, 0, 0, TAU); g.fill();
      g.strokeStyle = cut;
      g.lineWidth = 2.2;
      g.lineCap = 'round';
      g.beginPath(); g.arc(0, -3, 7.5, Math.PI * 0.15, Math.PI * 1.75); g.stroke();
      g.beginPath(); g.arc(1.5, -3.5, 3.2, Math.PI * 1.2, Math.PI * 2.6); g.stroke();
      g.beginPath(); g.arc(-14, 3, 4.5, -Math.PI * 0.1, Math.PI * 1.3); g.stroke();
      g.beginPath(); g.arc(14, 3, 4.5, Math.PI * 1.7, Math.PI * 3.1); g.stroke();
      g.restore();
    }
    function drawRosette(g, x, y, R) {
      g.save();
      g.translate(x, y);
      g.fillStyle = PAL.red;
      g.strokeStyle = PAL.red;
      g.lineWidth = R * 0.035;
      circle(g, 0, 0, R); g.stroke();
      circle(g, 0, 0, R * 0.92); g.stroke();
      for (let k = 0; k < 12; k++) {
        g.save();
        g.rotate((k * TAU) / 12);
        g.beginPath(); g.ellipse(R * 0.6, 0, R * 0.24, R * 0.1, 0, 0, TAU); g.fill();
        g.beginPath();
        g.moveTo(R * 0.86, 0); g.lineTo(R * 0.8, -R * 0.045); g.lineTo(R * 0.74, 0); g.lineTo(R * 0.8, R * 0.045);
        g.closePath(); g.fill();
        g.rotate(TAU / 24);
        circle(g, R * 0.8, 0, R * 0.03); g.fill();
        g.restore();
      }
      circle(g, 0, 0, R * 0.3); g.stroke();
      circle(g, 0, 0, R * 0.2); g.fill();
      g.beginPath();
      for (let k = 0; k < 16; k++) {
        const a = (k * TAU) / 16;
        const rr = k % 2 ? R * 0.18 : R * 0.34;
        if (k === 0) g.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
        else g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      g.closePath(); g.stroke();
      g.restore();
    }
    function meander(g, x, y, s, flip) {
      const P = [[0.1, 0.9], [0.1, 0.1], [0.9, 0.1], [0.9, 0.9], [0.35, 0.9], [0.35, 0.35], [0.65, 0.35], [0.65, 0.65]];
      g.beginPath();
      P.forEach(([px, py], i) => {
        const xx = x + (flip ? 1 - px : px) * s;
        const yy = y + py * s;
        if (i) g.lineTo(xx, yy); else g.moveTo(xx, yy);
      });
      g.stroke();
    }
    function drawBorder(g) {
      const b0 = 6;
      const b1 = 36;
      const t = b1 - b0;
      const frame = (ox, oy) => {
        g.beginPath();
        g.rect(b0 + ox, b0 + oy, AW - 2 * b0, AH - 2 * b0);
        g.rect(b1 + ox, b1 + oy, AW - 2 * b1, AH - 2 * b1);
      };
      g.fillStyle = 'rgba(90,20,10,0.28)';
      frame(3, 4); g.fill('evenodd');
      g.fillStyle = PAL.red;
      frame(0, 0); g.fill('evenodd');
      g.strokeStyle = '#e8b54d';
      g.lineWidth = 1.4;
      g.strokeRect(b0 + 3, b0 + 3, AW - 2 * b0 - 6, AH - 2 * b0 - 6);
      g.strokeRect(b1 - 3, b1 - 3, AW - 2 * b1 + 6, AH - 2 * b1 + 6);
      // meander cut-outs
      const unit = 22;
      const sq = 16;
      const mid = (b0 + b1) / 2;
      g.strokeStyle = PAL.paper;
      g.lineWidth = 2.3;
      g.lineJoin = 'miter';
      g.lineCap = 'butt';
      const nH = Math.floor((AW - 2 * b1 - 60) / unit);
      const sH = AW / 2 - (nH * unit) / 2;
      for (let i = 0; i < nH; i++) {
        meander(g, sH + i * unit + (unit - sq) / 2, mid - sq / 2, sq, i % 2 === 1);
        meander(g, sH + i * unit + (unit - sq) / 2, AH - mid - sq / 2, sq, i % 2 === 0);
      }
      const nV = Math.floor((AH - 2 * b1 - 60) / unit);
      const sV = AH / 2 - (nV * unit) / 2;
      for (let i = 0; i < nV; i++) {
        meander(g, mid - sq / 2, sV + i * unit + (unit - sq) / 2, sq, i % 2 === 1);
        meander(g, AW - mid - sq / 2, sV + i * unit + (unit - sq) / 2, sq, i % 2 === 0);
      }
      // lace scallops on the inner edge
      g.fillStyle = PAL.red;
      for (let x = b1 + 18; x < AW - b1 - 10; x += 16) {
        g.beginPath(); g.arc(x, b1, 5, 0, Math.PI); g.fill();
        g.beginPath(); g.arc(x, AH - b1, 5, Math.PI, TAU); g.fill();
      }
      for (let y = b1 + 18; y < AH - b1 - 10; y += 16) {
        g.beginPath(); g.arc(b1, y, 5, -Math.PI / 2, Math.PI / 2); g.fill();
        g.beginPath(); g.arc(AW - b1, y, 5, Math.PI / 2, Math.PI * 1.5); g.fill();
      }
      g.fillStyle = PAL.paper;
      for (let x = b1 + 18; x < AW - b1 - 10; x += 16) {
        circle(g, x, b1 + 2, 1.3); g.fill();
        circle(g, x, AH - b1 - 2, 1.3); g.fill();
      }
      // corner medallions
      const corners = [[24, 24], [AW - 24, 24], [24, AH - 24], [AW - 24, AH - 24]];
      for (const [cx, cy] of corners) {
        g.fillStyle = 'rgba(90,20,10,0.3)';
        g.fillRect(cx - 27 + 3, cy - 27 + 4, 54, 54);
        g.fillStyle = PAL.redDeep;
        g.fillRect(cx - 27, cy - 27, 54, 54);
        g.fillStyle = PAL.red;
        g.fillRect(cx - 23, cy - 23, 46, 46);
        g.strokeStyle = '#e8b54d';
        g.lineWidth = 1.4;
        g.strokeRect(cx - 20, cy - 20, 40, 40);
        drawCloud(g, cx, cy + 1, 0.78, PAL.paper, PAL.red);
      }
      void t;
    }

    let bg = null;
    function buildBackground() {
      if (!bg) bg = document.createElement('canvas');
      bg.width = Math.max(1, Math.floor(W * DPR));
      bg.height = Math.max(1, Math.floor(H * DPR));
      const g = bg.getContext('2d');
      g.setTransform(DPR, 0, 0, DPR, 0, 0);
      const rnd = mulberry(76184);
      const og = g.createLinearGradient(0, 0, 0, H);
      og.addColorStop(0, '#f6e4c8');
      og.addColorStop(1, '#ecd2ac');
      g.fillStyle = og;
      g.fillRect(0, 0, W, H);
      // faint window lattice (窗棂)
      g.save();
      g.strokeStyle = 'rgba(122,29,18,0.07)';
      g.lineWidth = 1;
      g.beginPath();
      for (let x = -H; x < W + H; x += 28) {
        g.moveTo(x, 0); g.lineTo(x + H, H);
        g.moveTo(x, H); g.lineTo(x + H, 0);
      }
      g.stroke();
      g.restore();

      g.save();
      g.translate(vm.ox, vm.oy);
      g.scale(vm.s, vm.s);
      g.fillStyle = 'rgba(90,30,15,0.2)';
      g.fillRect(7, 9, AW, AH);
      const pg = g.createRadialGradient(AW / 2, AH / 2, 40, AW / 2, AH / 2, Math.max(AW, AH) * 0.72);
      pg.addColorStop(0, PAL.paperLight);
      pg.addColorStop(1, PAL.paper);
      g.fillStyle = pg;
      g.fillRect(0, 0, AW, AH);
      g.lineCap = 'round';
      for (let i = 0; i < 340; i++) {
        const x = rnd() * AW;
        const y = rnd() * AH;
        const len = 6 + rnd() * 22;
        const a = rnd() * TAU;
        g.strokeStyle = `rgba(190,150,100,${(0.08 + rnd() * 0.12).toFixed(3)})`;
        g.lineWidth = 0.6 + rnd() * 0.9;
        g.beginPath();
        g.moveTo(x, y);
        g.quadraticCurveTo(x + Math.cos(a + 0.6) * len * 0.5, y + Math.sin(a + 0.6) * len * 0.5, x + Math.cos(a) * len, y + Math.sin(a) * len);
        g.stroke();
      }
      for (let i = 0; i < 160; i++) {
        g.fillStyle = `rgba(160,110,70,${(0.06 + rnd() * 0.1).toFixed(3)})`;
        g.fillRect(rnd() * AW, rnd() * AH, 1.3, 1.3);
      }
      g.save();
      g.globalAlpha = 0.07;
      drawRosette(g, AW / 2, AH / 2, Math.min(AW, AH) * 0.3);
      g.globalAlpha = 0.05;
      drawRosette(g, AW * 0.16, AH * 0.22, 70);
      drawRosette(g, AW * 0.84, AH * 0.78, 70);
      g.restore();
      drawBorder(g);
      g.restore();
    }

    // ---- Entities ----
    function segR(i) {
      const t = i / (SEG_COUNT - 1);
      return 17.5 - 10.5 * Math.pow(t, 1.1);
    }
    function makeDragon() {
      const x = AW / 2;
      const y = AH * 0.47;
      const segs = [];
      for (let i = 0; i < SEG_COUNT; i++) {
        segs.push({ x: x + Math.sin(i * 0.42) * 38, y: y + 14 + i * 12 });
      }
      return { x, y, vx: 0, vy: 0, heading: -Math.PI / 2, segs, invuln: 0, hitFlash: 0 };
    }
    function makePlayer(id) {
      return {
        id,
        rounds: 0,
        score: 0,
        stats: { pearls: 0, lucky: 0, stuns: 0, blamed: 0, lanterns: 0, lead: 0 },
        head: {
          x: 0, y: 0, inX: 0, inY: 0, faceA: -Math.PI / 2,
          fireCd: 0, fireT: 0, fireHit: false, stun: 0, stunImm: 0, flash: 0, pop: 0, wrongCd: 0,
        },
      };
    }
    function resetHead(p) {
      const h = p.head;
      const d = state.dragon;
      const side = p.id === 1 ? 1 : -1;
      const fx = Math.cos(d.heading);
      const fy = Math.sin(d.heading);
      h.x = d.x + fx * 20 + fy * side * 17;
      h.y = d.y + fy * 20 - fx * side * 17;
      h.inX = 0; h.inY = 0;
      h.faceA = d.heading;
      h.fireCd = 0; h.fireT = 0; h.fireHit = false;
      h.stun = 0; h.stunImm = 0; h.flash = 0; h.pop = 0; h.wrongCd = 0;
    }
    function makePearl(type, x, y, vx = 0, vy = 0, bonus = false) {
      return { type, x, y, vx, vy, bonus, age: 0, life: type === 'lucky' ? LUCKY_LIFE : Infinity, ph: Math.random() * TAU, dead: false };
    }

    function findSpot(type) {
      const minX = WALL + 40, maxX = AW - WALL - 40, minY = WALL + 40, maxY = AH - WALL - 40;
      const d = state.dragon;
      let best = null;
      let bestScore = -Infinity;
      for (let tries = 0; tries < 28; tries++) {
        let x = rand(minX, maxX);
        let y = rand(minY, maxY);
        if (state.split.active && type !== 'lucky') {
          const side = type === 'gold' ? state.split.sign : -state.split.sign;
          if (state.split.axis === 'x') x = side > 0 ? rand(AW / 2 + 40, maxX) : rand(minX, AW / 2 - 40);
          else y = side > 0 ? rand(AH / 2 + 40, maxY) : rand(minY, AH / 2 - 40);
        }
        const dCore = Math.hypot(x - d.x, y - d.y);
        let dP = 999;
        for (const pr of state.pearls) dP = Math.min(dP, Math.hypot(x - pr.x, y - pr.y));
        let dS = 999;
        for (const s of state.strikes) dS = Math.min(dS, Math.hypot(x - s.x, y - s.y) - s.r);
        const need = type === 'lucky' ? 200 : 130;
        const sc = Math.min(dCore / need, dP / 55, (dS + 20) / 40);
        if (sc >= 1) return { x, y };
        if (sc > bestScore) { bestScore = sc; best = { x, y }; }
      }
      return best;
    }
    function spawnPearl(type) {
      const s = findSpot(type);
      if (s) state.pearls.push(makePearl(type, s.x, s.y));
    }

    // ---- Effects ----
    function addCallout(text, x, y, color, size = 30, life = 1.0) {
      callouts.push({ text, x, y, color, size, life, max: life });
      if (callouts.length > 14) callouts.shift();
    }
    function addPaper(x, y, n, colors, spd = 160, up = 60) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * TAU;
        const v = spd * (0.3 + Math.random() * 0.8);
        const life = 0.7 + Math.random() * 0.8;
        particles.push({
          k: 'paper', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - up,
          rot: Math.random() * TAU, vr: (Math.random() - 0.5) * 12, sz: 3 + Math.random() * 5,
          col: colors[(Math.random() * colors.length) | 0], life, max: life, sway: Math.random() * TAU,
          shape: Math.random() < 0.5 ? 0 : 1,
        });
      }
      trimParticles();
    }
    function addSparks(x, y, n, col, spd = 240) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * TAU;
        const v = spd * (0.4 + Math.random() * 0.9);
        const life = 0.25 + Math.random() * 0.3;
        particles.push({ k: 'spark', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, len: 5 + Math.random() * 8, col, life, max: life });
      }
      trimParticles();
    }
    function addRing(x, y, maxR, col, life = 0.4, w = 5) {
      particles.push({ k: 'ring', x, y, maxR, col, life, max: life, w });
    }
    function trimParticles() {
      if (particles.length > 650) particles.splice(0, particles.length - 650);
    }
    function confetti(n) {
      for (let i = 0; i < n; i++) {
        const life = 1.4 + Math.random() * 1.2;
        particles.push({
          k: 'paper', x: rand(WALL, AW - WALL), y: rand(WALL - 20, WALL + 60), vx: rand(-40, 40), vy: rand(20, 90),
          rot: Math.random() * TAU, vr: rand(-8, 8), sz: 4 + Math.random() * 6,
          col: [PAL.red, PAL.redDeep, ACC[1].main, ACC[2].main, PAL.red][(Math.random() * 5) | 0],
          life, max: life, sway: Math.random() * TAU, shape: Math.random() < 0.5 ? 0 : 1,
        });
      }
      trimParticles();
    }

    // ---- Match / round flow ----
    function updateHud() {
      if (!state) return;
      ctx.setHudInfo(`P1 ${state.p1.rounds} : ${state.p2.rounds} P2 · 第${state.round}回合 · 宝珠 ${state.p1.score}:${state.p2.score} (先得${getTargetScore()}分)`);
    }

    function resetMatch() {
      particles = [];
      callouts = [];
      banner = null;
      held.clear();
      state = {
        phase: 'intro', phaseT: 1.0, round: 1, time: 0, acc: 0, hitStop: 0, shake: 0, flash: 0,
        roundTime: ROUND_TIME, lastSec: ROUND_TIME,
        p1: makePlayer(1), p2: makePlayer(2),
        dragon: null, pearls: [], lanterns: [], strikes: [], bolts: [], scorches: [],
        strain: 0, sumX: 0, sumY: 0, sumMag: 0, coopHold: 0, coopTime: 0, strainTime: 0,
        strikeTimer: 0, lanternTimer: 0, luckyTimer: 0, splitTimer: 0,
        split: { active: false, axis: 'x', sign: 1 },
        respawn: { gold: 0.8, silver: 0.8 },
        creakT: 0, cd: { strain: 0, coop: 0 },
        matchWinner: 0, overT: 0, lastRoundWinner: 0,
        cardT: cardShownOnce ? 0 : 3.5,
      };
      cardShownOnce = true;
      setupRound();
      ctx.reportState('playing');
      ctx.reportScore(0);
      updateHud();
    }

    function setupRound() {
      state.dragon = makeDragon();
      resetHead(state.p1);
      resetHead(state.p2);
      state.p1.score = 0;
      state.p2.score = 0;
      state.pearls = [];
      state.lanterns = [];
      state.strikes = [];
      state.bolts = [];
      state.scorches = [];
      state.split = { active: false, axis: 'x', sign: 1 };
      for (let k = 0; k < PEARLS_PER_COLOR; k++) {
        spawnPearl('gold');
        spawnPearl('silver');
      }
      state.pearls.forEach((pr, i) => { pr.age = -i * 0.06; });
      state.roundTime = ROUND_TIME;
      state.lastSec = ROUND_TIME;
      state.strikeTimer = 3.4;
      state.lanternTimer = rand(4.5, 6.5);
      state.luckyTimer = rand(8, 11);
      state.splitTimer = rand(7, 10);
      state.respawn = { gold: 0.8, silver: 0.8 };
      state.strain = 0;
      state.coopHold = 0;
      state.creakT = 0;
      state.cd = { strain: 0, coop: 0 };
      state.acc = 0;
      state.phase = 'intro';
      state.phaseT = state.round === 1 ? 1.0 : 1.25;
      banner = { text: `第${state.round}回合`, sub: `${ROUND_TIME}秒 · 宝珠多者胜 · 先赢${getTargetScore()}回合`, color: PAL.red, life: 1.3, max: 1.3 };
      sfx.block();
    }

    function endRound() {
      const p1 = state.p1, p2 = state.p2;
      let w = 0;
      if (p1.score > p2.score) w = 1;
      else if (p2.score > p1.score) w = 2;
      state.lastRoundWinner = w;
      state.strikes = [];
      p1.head.fireT = 0;
      p2.head.fireT = 0;
      if (w) {
        const wp = w === 1 ? p1 : p2;
        wp.rounds += 1;
        banner = { text: `${ACC[w].name} P${w} 胜此回合!`, sub: `宝珠 ${p1.score} : ${p2.score} · 回合 ${p1.rounds} : ${p2.rounds}`, color: w === 1 ? ACC[1].deep : ACC[2].deep, life: 2.6, max: 2.6 };
        if (wp.rounds >= getTargetScore()) state.matchWinner = w;
      } else {
        banner = { text: '平局! 不分胜负', sub: `宝珠 ${p1.score} : ${p2.score} · 本回合不计`, color: PAL.redDeep, life: 2.6, max: 2.6 };
      }
      sfx.gong();
      state.shake = Math.max(state.shake, 8);
      confetti(70);
      state.phase = 'roundEnd';
      state.phaseT = state.matchWinner ? 2.3 : 2.8;
      ctx.reportScore(Math.max(p1.rounds, p2.rounds));
      updateHud();
    }

    function enterMatchOver() {
      state.phase = 'matchover';
      state.overT = 0;
      banner = null;
      ctx.reportState('won');
      sfx.win();
      confetti(120);
      updateHud();
    }

    // ---- Input ----
    const KEYMAP = {
      1: { u: 'KeyW', d: 'KeyS', l: 'KeyA', r: 'KeyD', f: 'KeyF' },
      2: { u: 'ArrowUp', d: 'ArrowDown', l: 'ArrowLeft', r: 'ArrowRight', f: 'Enter' },
    };
    function readInput(p, live) {
      const h = p.head;
      const k = KEYMAP[p.id];
      let x = 0, y = 0;
      if (live && h.stun <= 0) {
        x = (held.has(k.r) ? 1 : 0) - (held.has(k.l) ? 1 : 0);
        y = (held.has(k.d) ? 1 : 0) - (held.has(k.u) ? 1 : 0);
      }
      const m = Math.hypot(x, y);
      if (m > 0) { x /= m; y /= m; }
      h.inX = x;
      h.inY = y;
    }

    function tryFire(p) {
      const h = p.head;
      if (state.phase !== 'play' || h.fireCd > 0 || h.stun > 0) return;
      h.fireCd = FIRE_CD;
      h.fireT = FIRE_DUR;
      h.fireHit = false;
      sfx.fire();
    }
    function mouthPos(h) {
      return { x: h.x + Math.cos(h.faceA) * 20, y: h.y + Math.sin(h.faceA) * 20 };
    }
    function inCone(h, x, y, rad) {
      const m = mouthPos(h);
      const dx = x - m.x, dy = y - m.y;
      const dd = Math.hypot(dx, dy);
      if (dd > FIRE_LEN + rad) return false;
      if (dd < rad + 6) return true;
      const da = wrapAng(Math.atan2(dy, dx) - h.faceA);
      return Math.abs(da) < FIRE_HALF + Math.asin(Math.min(1, rad / dd));
    }
    function updateFire(p, dt) {
      const h = p.head;
      h.fireT -= dt;
      const m = mouthPos(h);
      for (let i = 0; i < 2; i++) {
        const a = h.faceA + (Math.random() - 0.5) * FIRE_HALF * 1.6;
        const v = 250 + Math.random() * 190;
        const life = 0.3 + Math.random() * 0.14;
        particles.push({ k: 'flame', x: m.x, y: m.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: 4 + Math.random() * 4, life, max: life });
      }
      trimParticles();
      if (state.phase !== 'play') return;
      const other = p.id === 1 ? state.p2 : state.p1;
      const oh = other.head;
      if (!h.fireHit && oh.stun <= 0 && oh.stunImm <= 0 && inCone(h, oh.x, oh.y, HEAD_R)) {
        h.fireHit = true;
        oh.stun = STUN_TIME;
        oh.stunImm = STUN_TIME + 0.4;
        oh.flash = 1;
        p.stats.stuns += 1;
        addCallout(`烧晕! ${ACC[p.id].name}独自掌舵`, oh.x, oh.y - 44, ACC[p.id].deep, 28, 1.1);
        addSparks(oh.x, oh.y, 16, '#ffb02e', 220);
        addPaper(oh.x, oh.y, 8, ['#3a1410', '#7a1d12', '#ffb02e'], 120);
        state.hitStop = Math.max(state.hitStop, 0.06);
        state.shake = Math.max(state.shake, 6);
        sfx.stun();
      }
      for (const L of state.lanterns) {
        if (!L.dead && L.x > WALL && L.x < AW - WALL && inCone(h, L.x, L.yy, L.r)) popLantern(L, p);
      }
    }

    function popLantern(L, p) {
      L.dead = true;
      p.stats.lanterns += 1;
      for (let k = 0; k < 3; k++) {
        const type = Math.random() < 0.5 ? 'gold' : 'silver';
        const a = (k * TAU) / 3 + Math.random() * 0.8;
        const v = 150 + Math.random() * 90;
        state.pearls.push(makePearl(type, L.x, L.yy, Math.cos(a) * v, Math.sin(a) * v, true));
      }
      addPaper(L.x, L.yy, 26, [PAL.red, PAL.redDeep, PAL.goldBright], 220);
      addRing(L.x, L.yy, 60, PAL.goldBright, 0.4);
      addCallout('灯笼爆开! 掉3珠', L.x, L.yy - 36, PAL.red, 28, 1.0);
      state.shake = Math.max(state.shake, 5);
      sfx.lantern();
    }

    function spawnLantern() {
      const fromLeft = Math.random() < 0.5;
      state.lanterns.push({
        x: fromLeft ? -30 : AW + 30,
        y: rand(WALL + 80, AH - WALL - 80),
        vx: (fromLeft ? 1 : -1) * rand(45, 70),
        ph: Math.random() * TAU, r: 22, yy: 0, dead: false,
      });
    }

    function spawnStrike(prog) {
      const d = state.dragon;
      const pick = Math.random();
      let tx, ty;
      if (pick < 0.35) {
        const h = Math.random() < 0.5 ? state.p1.head : state.p2.head;
        tx = h.x; ty = h.y;
      } else if (pick < 0.75) {
        const s = d.segs[(Math.random() * d.segs.length) | 0];
        tx = s.x; ty = s.y;
      } else {
        tx = d.x; ty = d.y;
      }
      tx += d.vx * 0.55 + rand(-35, 35);
      ty += d.vy * 0.55 + rand(-35, 35);
      for (const s of state.strikes) {
        const dd = Math.hypot(tx - s.x, ty - s.y);
        if (dd < s.r * 1.6) {
          const a = dd > 0.01 ? Math.atan2(ty - s.y, tx - s.x) : Math.random() * TAU;
          tx = s.x + Math.cos(a) * s.r * 1.8;
          ty = s.y + Math.sin(a) * s.r * 1.8;
        }
      }
      tx = clamp(tx, WALL + 30, AW - WALL - 30);
      ty = clamp(ty, WALL + 30, AH - WALL - 30);
      state.strikes.push({ x: tx, y: ty, r: 58 + 22 * prog, t: STRIKE_WARN, max: STRIKE_WARN, done: false });
      sfx.warn();
    }

    function strike(s) {
      const pts = [];
      const topX = s.x + rand(-50, 50);
      const n = 9;
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        const jit = i === 0 || i === n ? 0 : rand(-22, 22);
        pts.push({ x: lerp(topX, s.x, t) + jit, y: lerp(WALL - 10, s.y, t) });
      }
      state.bolts.push({ pts, life: 0.4, max: 0.4, x: s.x, y: s.y });
      const poly = [];
      for (let k = 0; k < 14; k++) poly.push(s.r * 0.55 * (0.75 + Math.random() * 0.4));
      state.scorches.push({ x: s.x, y: s.y, poly, life: 3, max: 3 });
      if (state.scorches.length > 8) state.scorches.shift();
      state.flash = Math.max(state.flash, 0.45);
      state.shake = Math.max(state.shake, 7);
      addRing(s.x, s.y, s.r * 1.3, '#fff3c4', 0.35, 7);
      addPaper(s.x, s.y, 12, [PAL.paper, PAL.red, '#3a1410'], 200);

      const d = state.dragon;
      const h1 = state.p1.head, h2 = state.p2.head;
      let hit = false;
      let nearest = Infinity;
      const test = (x, y, r) => {
        const dd = Math.hypot(x - s.x, y - s.y) - r;
        if (dd < nearest) nearest = dd;
        if (dd < s.r) hit = true;
      };
      test(d.x, d.y, 20);
      d.segs.forEach((sg, i) => test(sg.x, sg.y, segR(i)));
      test(h1.x, h1.y, HEAD_R);
      test(h2.x, h2.y, HEAD_R);
      if (hit && d.invuln <= 0) {
        applyStrike(s);
        sfx.thunder(true);
      } else {
        sfx.thunder(false);
        if (!hit && nearest < s.r + 34) addCallout('擦身而过!', s.x, s.y - s.r - 14, PAL.inkSoft, 24, 0.9);
      }
    }

    function applyStrike(s) {
      const d = state.dragon;
      const p1 = state.p1, p2 = state.p2;
      const d1 = Math.hypot(p1.head.x - s.x, p1.head.y - s.y);
      const d2 = Math.hypot(p2.head.x - s.x, p2.head.y - s.y);
      d.invuln = 1.1;
      d.hitFlash = 1;
      state.hitStop = Math.max(state.hitStop, 0.14);
      state.shake = Math.max(state.shake, 16);
      state.flash = 0.85;
      const kx = d.x - s.x, ky = d.y - s.y;
      const kd = Math.hypot(kx, ky) || 1;
      d.vx += (kx / kd) * 240;
      d.vy += (ky / kd) * 240;
      addCallout('天雷劈中!', s.x, s.y - s.r - 22, PAL.red, 44, 1.3);
      if (Math.abs(d1 - d2) < 6) {
        p1.score = Math.max(0, p1.score - 1);
        p2.score = Math.max(0, p2.score - 1);
        addCallout('-1 同罚', p1.head.x, p1.head.y - 38, ACC[1].deep, 26, 1.2);
        addCallout('-1 同罚', p2.head.x, p2.head.y - 38, ACC[2].deep, 26, 1.2);
        p1.head.flash = 1;
        p2.head.flash = 1;
      } else {
        const near = d1 < d2 ? p1 : p2;
        const far = near === p1 ? p2 : p1;
        near.score = Math.max(0, near.score - 2);
        near.stats.blamed += 1;
        near.head.flash = 1;
        addCallout(`-2 ${ACC[near.id].name}离雷最近!`, near.head.x, near.head.y - 40, ACC[near.id].deep, 30, 1.4);
        addCallout('逃过一劫 ✓', far.head.x, far.head.y - 40, ACC[far.id].deep, 22, 1.1);
        addSparks(near.head.x, near.head.y, 18, '#fff3c4', 260);
      }
      d.segs.forEach((sg, i) => {
        if (i % 3 === 0) addPaper(sg.x, sg.y, 3, [PAL.red, PAL.redDeep, PAL.paper], 140);
      });
      updateHud();
    }

    function eatPearl(p, pr) {
      pr.dead = true;
      const h = p.head;
      h.pop = 1;
      if (pr.type === 'lucky') {
        p.score += 3;
        p.stats.lucky += 1;
        addCallout(`红福珠 +3! 归${ACC[p.id].name}`, pr.x, pr.y - 40, PAL.red, 38, 1.4);
        for (let k = 0; k < 6; k++) {
          const a = (k * TAU) / 6;
          addSparks(pr.x + Math.cos(a) * 26, pr.y + Math.sin(a) * 26, 6, k % 2 ? PAL.goldBright : PAL.redBright, 260);
        }
        addPaper(pr.x, pr.y, 34, [PAL.red, PAL.redBright, PAL.goldBright, PAL.redDeep], 280, 90);
        addRing(pr.x, pr.y, 90, PAL.red, 0.5, 6);
        addRing(pr.x, pr.y, 60, PAL.goldBright, 0.35, 4);
        state.hitStop = Math.max(state.hitStop, 0.08);
        state.shake = Math.max(state.shake, 9);
        sfx.lucky();
      } else {
        p.score += 1;
        p.stats.pearls += 1;
        addCallout('+1', h.x, h.y - 30, ACC[p.id].deep, 24, 0.7);
        addPaper(pr.x, pr.y, 8, [ACC[p.id].main, ACC[p.id].bright, PAL.red], 120);
        addRing(pr.x, pr.y, 30, ACC[p.id].main, 0.3, 3);
        sfx.eat(p.id);
      }
      updateHud();
    }

    // ---- Simulation (fixed step) ----
    function stepSim(dt, live) {
      const d = state.dragon;
      const p1 = state.p1, p2 = state.p2;
      const h1 = p1.head, h2 = p2.head;
      readInput(p1, live);
      readInput(p2, live);
      const a1 = h1.inX !== 0 || h1.inY !== 0;
      const a2 = h2.inX !== 0 || h2.inY !== 0;
      const sx = h1.inX + h2.inX;
      const sy = h1.inY + h2.inY;
      const mag = Math.hypot(sx, sy);
      state.sumX = sx;
      state.sumY = sy;
      state.sumMag = mag;
      const dot = a1 && a2 ? h1.inX * h2.inX + h1.inY * h2.inY : 0;
      const strainT = a1 && a2 && dot < -0.3 ? clamp((-dot - 0.3) / 0.7, 0, 1) : 0;
      state.strain += (strainT - state.strain) * (1 - Math.exp(-9 * dt));
      const coop = a1 && a2 && dot > 0.9;

      // Core velocity follows the normalized vector sum of both pulls
      let spd = 0;
      if (mag > 0.04) spd = BASE_SPEED * (mag <= 1 ? mag : 1 + COOP_BONUS * (mag - 1));
      const dx = mag > 0.04 ? sx / mag : 0;
      const dy = mag > 0.04 ? sy / mag : 0;
      const k = 1 - Math.exp(-5 * dt);
      d.vx += (dx * spd - d.vx) * k;
      d.vy += (dy * spd - d.vy) * k;
      const m0 = WALL + 46;
      if (d.x < m0) d.vx += (m0 - d.x) * 10 * dt;
      if (d.x > AW - m0) d.vx -= (d.x - (AW - m0)) * 10 * dt;
      if (d.y < m0) d.vy += (m0 - d.y) * 10 * dt;
      if (d.y > AH - m0) d.vy -= (d.y - (AH - m0)) * 10 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      const hm = WALL + 20;
      if (d.x < hm) { d.x = hm; if (d.vx < 0) d.vx = 0; }
      if (d.x > AW - hm) { d.x = AW - hm; if (d.vx > 0) d.vx = 0; }
      if (d.y < hm) { d.y = hm; if (d.vy < 0) d.vy = 0; }
      if (d.y > AH - hm) { d.y = AH - hm; if (d.vy > 0) d.vy = 0; }
      const sp = Math.hypot(d.vx, d.vy);
      if (sp > 14) d.heading = angLerp(d.heading, Math.atan2(d.vy, d.vx), 1 - Math.exp(-7 * dt));

      // Body chain (follow-the-leader)
      let px = d.x, py = d.y;
      for (let i = 0; i < d.segs.length; i++) {
        const s = d.segs[i];
        const ddx = s.x - px, ddy = s.y - py;
        const dd = Math.hypot(ddx, ddy);
        const want = i === 0 ? SEG_SPACING * 1.05 : SEG_SPACING;
        if (dd > want) {
          s.x = px + (ddx / dd) * want;
          s.y = py + (ddy / dd) * want;
        } else if (dd < want * 0.45 && dd > 0.001) {
          s.x = px + (ddx / dd) * want * 0.45;
          s.y = py + (ddy / dd) * want * 0.45;
        }
        px = s.x;
        py = s.y;
      }

      // Heads on flexible necks
      const fx = Math.cos(d.heading), fy = Math.sin(d.heading);
      const reach = NECK_REACH + STRAIN_EXTRA * state.strain;
      for (const p of [p1, p2]) {
        const h = p.head;
        const side = p.id === 1 ? 1 : -1;
        let tx = d.x + fx * 20 + fy * side * 17 + h.inX * reach;
        let ty = d.y + fy * 20 - fx * side * 17 + h.inY * reach;
        if (h.stun > 0) {
          tx += Math.sin(state.time * 22 + p.id) * 5;
          ty += Math.cos(state.time * 19 + p.id) * 5;
        }
        const kk = 1 - Math.exp(-(h.stun > 0 ? 6 : 13) * dt);
        h.x += (tx - h.x) * kk;
        h.y += (ty - h.y) * kk;
        if (state.strain > 0.05) {
          h.x += (Math.random() - 0.5) * 2.4 * state.strain;
          h.y += (Math.random() - 0.5) * 2.4 * state.strain;
        }
        const want = a1 || a2 ? (h.inX || h.inY ? Math.atan2(h.inY, h.inX) : d.heading) : d.heading;
        h.faceA = angLerp(h.faceA, want, 1 - Math.exp(-12 * dt));
        h.x = clamp(h.x, WALL + 6, AW - WALL - 6);
        h.y = clamp(h.y, WALL + 6, AH - WALL - 6);
        h.fireCd = Math.max(0, h.fireCd - dt);
        h.stun = Math.max(0, h.stun - dt);
        h.stunImm = Math.max(0, h.stunImm - dt);
        h.flash = Math.max(0, h.flash - dt * 2.5);
        h.pop = Math.max(0, h.pop - dt * 5);
        h.wrongCd = Math.max(0, h.wrongCd - dt);
        if (h.fireT > 0) updateFire(p, dt);
      }
      {
        const ddx = h2.x - h1.x, ddy = h2.y - h1.y;
        const dd = Math.hypot(ddx, ddy);
        const minD = HEAD_R * 1.7;
        if (dd < minD && dd > 0.001) {
          const push = (minD - dd) / 2;
          h1.x -= (ddx / dd) * push; h1.y -= (ddy / dd) * push;
          h2.x += (ddx / dd) * push; h2.y += (ddy / dd) * push;
        }
      }
      d.invuln = Math.max(0, d.invuln - dt);
      d.hitFlash = Math.max(0, d.hitFlash - dt * 2.5);

      // Pearl drift & lucky lifetime
      for (const pr of state.pearls) {
        pr.age += dt;
        if (pr.vx || pr.vy) {
          pr.x += pr.vx * dt;
          pr.y += pr.vy * dt;
          const f = Math.exp(-3.2 * dt);
          pr.vx *= f;
          pr.vy *= f;
          if (Math.abs(pr.vx) + Math.abs(pr.vy) < 2) { pr.vx = 0; pr.vy = 0; }
          const lo = WALL + 16;
          if (pr.x < lo) { pr.x = lo; pr.vx = Math.abs(pr.vx); }
          if (pr.x > AW - lo) { pr.x = AW - lo; pr.vx = -Math.abs(pr.vx); }
          if (pr.y < lo) { pr.y = lo; pr.vy = Math.abs(pr.vy); }
          if (pr.y > AH - lo) { pr.y = AH - lo; pr.vy = -Math.abs(pr.vy); }
        }
        if (pr.type === 'lucky') {
          pr.life -= dt;
          if (pr.life <= 0) {
            pr.dead = true;
            addPaper(pr.x, pr.y, 8, [PAL.red, PAL.paper], 90);
            if (live) addCallout('福珠溜走了…', pr.x, pr.y - 26, PAL.inkSoft, 20, 0.9);
          }
        }
      }

      // Lanterns drift
      for (const L of state.lanterns) {
        L.x += L.vx * dt;
        L.ph += dt * 2;
        L.yy = L.y + Math.sin(L.ph) * 9;
        if (L.x < -70 || L.x > AW + 70) L.dead = true;
      }
      state.lanterns = state.lanterns.filter((L) => !L.dead);

      if (!live) {
        state.pearls = state.pearls.filter((pr) => !pr.dead);
        state.strain *= 0.9;
        return;
      }

      // ---- Live-only logic ----
      state.roundTime -= dt;
      const sec = Math.ceil(state.roundTime);
      if (sec !== state.lastSec) {
        state.lastSec = sec;
        if (sec <= 5 && sec >= 1) {
          sfx.tick(sec);
          if (sec === 5) addCallout('最后5秒!', AW / 2, AH * 0.2, PAL.red, 40, 1.2);
        }
      }
      state.cd.strain = Math.max(0, state.cd.strain - dt);
      state.cd.coop = Math.max(0, state.cd.coop - dt);

      if (state.strain > 0.45) {
        state.strainTime += dt;
        state.shake = Math.max(state.shake, 1.5 + 3 * state.strain);
        state.creakT -= dt;
        if (state.creakT <= 0) {
          sfx.creak(state.strain);
          state.creakT = 0.34 - 0.12 * state.strain;
        }
        if (state.cd.strain <= 0 && state.strain > 0.7) {
          addCallout('僵持! 互相拉扯', d.x, d.y - 64, PAL.redDeep, 30, 1.1);
          state.cd.strain = 4;
        }
        if (Math.random() < 0.08) {
          addPaper((h1.x + h2.x) / 2, (h1.y + h2.y) / 2, 1, [PAL.paper, PAL.red], 70, 10);
        }
      }

      if (coop && sp > BASE_SPEED * 1.1) {
        state.coopTime += dt;
        state.coopHold += dt;
        if (state.coopHold > 0.5 && state.cd.coop <= 0) {
          addCallout('合力冲刺!', d.x, d.y - 64, PAL.red, 32, 1.0);
          state.cd.coop = 6;
          sfx.dash();
        }
        if (Math.random() < 0.25) {
          const tail = d.segs[d.segs.length - 1];
          addPaper(tail.x, tail.y, 1, [PAL.red, PAL.paper, ACC[1].main, ACC[2].main], 40, 0);
        }
      } else {
        state.coopHold = 0;
      }

      if (sp > 40) {
        const vx = d.vx / sp, vy = d.vy / sp;
        const al1 = a1 && h1.inX * vx + h1.inY * vy > 0.75;
        const al2 = a2 && h2.inX * vx + h2.inY * vy > 0.75;
        if (al1 && !al2) p1.stats.lead += dt;
        else if (al2 && !al1) p2.stats.lead += dt;
      }

      // Eating (randomized priority so simultaneous lucky bites are fair)
      const order = Math.random() < 0.5 ? [p1, p2] : [p2, p1];
      for (const pr of state.pearls) {
        if (pr.dead || pr.age < 0.2) continue;
        for (const p of order) {
          if (pr.dead) break;
          const h = p.head;
          const dd = Math.hypot(h.x - pr.x, h.y - pr.y);
          if (dd >= EAT_DIST) continue;
          const mine = pr.type === 'lucky' || (pr.type === 'gold' && p.id === 1) || (pr.type === 'silver' && p.id === 2);
          if (mine) eatPearl(p, pr);
          else if (h.wrongCd <= 0) {
            h.wrongCd = 2.5;
            addCallout(pr.type === 'gold' ? '金珠归金头!' : '银珠归银头!', pr.x, pr.y - 26, PAL.inkSoft, 20, 0.8);
            sfx.wrong();
          }
        }
      }
      state.pearls = state.pearls.filter((pr) => !pr.dead);

      // Spawners
      for (const type of ['gold', 'silver']) {
        let n = 0;
        for (const pr of state.pearls) if (pr.type === type && !pr.bonus) n++;
        if (n < PEARLS_PER_COLOR) {
          state.respawn[type] -= dt;
          if (state.respawn[type] <= 0) {
            spawnPearl(type);
            state.respawn[type] = rand(0.7, 1.3);
          }
        } else {
          state.respawn[type] = rand(0.7, 1.3);
        }
      }
      state.splitTimer -= dt;
      if (state.splitTimer <= 0) {
        state.splitTimer = rand(9, 14);
        const was = state.split.active;
        state.split.active = Math.random() < 0.6;
        state.split.axis = Math.random() < 0.6 ? 'x' : 'y';
        state.split.sign = Math.random() < 0.5 ? 1 : -1;
        if (state.split.active && !was) addCallout('金银分两边! 抢着拉', AW / 2, WALL + 46, PAL.redDeep, 24, 1.3);
      }
      state.luckyTimer -= dt;
      if (state.luckyTimer <= 0) {
        state.luckyTimer = rand(10, 14);
        if (!state.pearls.some((pr) => pr.type === 'lucky')) {
          const s = findSpot('lucky');
          if (s) {
            state.pearls.push(makePearl('lucky', s.x, s.y));
            addCallout('红福珠现身! +3', s.x, s.y - 34, PAL.red, 28, 1.2);
            addRing(s.x, s.y, 50, PAL.red, 0.5, 4);
            sfx.sparkle();
          }
        }
      }
      state.lanternTimer -= dt;
      if (state.lanternTimer <= 0) {
        state.lanternTimer = rand(6.5, 9.5);
        if (state.lanterns.length < 2) spawnLantern();
      }
      const prog = clamp(1 - state.roundTime / ROUND_TIME, 0, 1);
      state.strikeTimer -= dt;
      if (state.strikeTimer <= 0) {
        spawnStrike(prog);
        if (prog > 0.55 && Math.random() < 0.4) spawnStrike(prog);
        state.strikeTimer = lerp(4.0, 2.3, prog) + Math.random() * 1.1;
      }
      for (const s of state.strikes) {
        s.t -= dt;
        if (s.t <= 0 && !s.done) {
          s.done = true;
          strike(s);
        }
      }
      state.strikes = state.strikes.filter((s) => !s.done);

      if (state.roundTime <= 0) {
        state.roundTime = 0;
        endRound();
      }
    }

    function clampWorld() {
      const d = state.dragon;
      if (!d) return;
      const cl = (o, m) => {
        o.x = clamp(o.x, WALL + m, AW - WALL - m);
        o.y = clamp(o.y, WALL + m, AH - WALL - m);
      };
      cl(d, 20);
      d.segs.forEach((s) => cl(s, 6));
      cl(state.p1.head, 6);
      cl(state.p2.head, 6);
      state.pearls.forEach((p) => cl(p, 14));
      state.strikes.forEach((s) => cl(s, 10));
      state.lanterns.forEach((L) => { L.y = clamp(L.y, WALL + 60, AH - WALL - 60); });
    }

    // ---- Frame update ----
    function updateParticles(dt) {
      for (const q of particles) {
        q.life -= dt;
        if (q.k === 'paper') {
          q.vy += 140 * dt;
          q.vx *= 1 - Math.min(1, 1.8 * dt);
          q.vy *= 1 - Math.min(1, 1.2 * dt);
          q.x += q.vx * dt + Math.sin(q.sway + q.life * 6) * 22 * dt;
          q.y += q.vy * dt;
          q.rot += q.vr * dt;
        } else if (q.k === 'flame') {
          q.x += q.vx * dt;
          q.y += q.vy * dt;
          q.vx *= 1 - Math.min(1, 3 * dt);
          q.vy *= 1 - Math.min(1, 3 * dt);
          q.r += 18 * dt;
        } else if (q.k === 'spark') {
          q.x += q.vx * dt;
          q.y += q.vy * dt;
          q.vy += 200 * dt;
          q.vx *= 1 - Math.min(1, 2 * dt);
        }
      }
      particles = particles.filter((q) => q.life > 0);
    }

    function update(dt) {
      dt = Math.min(0.05, Math.max(0, dt || 0));
      state.time += dt;
      if (state.cardT > 0) state.cardT = Math.max(0, state.cardT - dt);
      const fxDt = state.hitStop > 0 ? dt * 0.18 : dt;
      updateParticles(fxDt);
      for (const co of callouts) co.life -= dt;
      callouts = callouts.filter((co) => co.life > 0);
      if (banner) {
        banner.life -= dt;
        if (banner.life <= 0) banner = null;
      }
      for (const b of state.bolts) b.life -= dt;
      state.bolts = state.bolts.filter((b) => b.life > 0);
      for (const s of state.scorches) s.life -= dt;
      state.scorches = state.scorches.filter((s) => s.life > 0);
      state.shake = Math.max(0, state.shake - dt * 34);
      state.flash = Math.max(0, state.flash - dt * 2.6);

      if (state.hitStop > 0) {
        state.hitStop -= dt;
        return;
      }
      if (state.phase === 'intro') {
        state.phaseT -= dt;
        if (state.phaseT <= 0) {
          state.phase = 'play';
          addCallout('开!', AW / 2, AH * 0.36, PAL.red, 64, 0.9);
          sfx.start();
        }
      } else if (state.phase === 'roundEnd') {
        state.phaseT -= dt;
        if (state.phaseT <= 0) {
          if (state.matchWinner) enterMatchOver();
          else {
            state.round += 1;
            setupRound();
            updateHud();
          }
        }
      } else if (state.phase === 'matchover') {
        state.overT += dt;
      }

      state.acc += dt;
      let n = 0;
      while (state.acc >= STEP && n < 8) {
        stepSim(STEP, state.phase === 'play');
        state.acc -= STEP;
        n++;
        if (state.hitStop > 0) { state.acc = 0; break; }
      }
      if (n >= 8) state.acc = 0;
    }

    // ---- Rendering: arena layers (logical space) ----
    function drawScorches() {
      for (const s of state.scorches) {
        const a = clamp(s.life / s.max, 0, 1);
        c.save();
        c.globalAlpha = 0.28 * a;
        c.fillStyle = PAL.redDeep;
        c.beginPath();
        s.poly.forEach((r, k) => {
          const ang = (k * TAU) / s.poly.length;
          const x = s.x + Math.cos(ang) * r, y = s.y + Math.sin(ang) * r;
          if (k) c.lineTo(x, y); else c.moveTo(x, y);
        });
        c.closePath();
        c.fill();
        c.restore();
      }
    }

    function drawStrikes() {
      const t = state.time;
      for (const s of state.strikes) {
        const p = clamp(1 - s.t / s.max, 0, 1);
        const rr = s.r * (0.35 + 0.65 * (1 - Math.pow(1 - p, 3)));
        const urgent = p > 0.72 && Math.floor(t * 16) % 2 === 0;
        c.save();
        c.translate(s.x, s.y);
        c.fillStyle = `rgba(200,30,30,${(0.08 + 0.16 * p).toFixed(3)})`;
        circle(c, 0, 0, rr); c.fill();
        c.setLineDash([10, 7]);
        c.lineDashOffset = -t * 30;
        c.strokeStyle = urgent ? '#ffffff' : PAL.redDeep;
        c.lineWidth = 3;
        circle(c, 0, 0, rr); c.stroke();
        c.setLineDash([]);
        c.save();
        c.rotate(t * 0.8);
        c.fillStyle = `rgba(200,30,30,${(0.25 + 0.4 * p).toFixed(3)})`;
        for (let k = 0; k < 8; k++) {
          c.rotate(TAU / 8);
          c.beginPath(); c.ellipse(rr * 0.58, 0, rr * 0.2, rr * 0.07, 0, 0, TAU); c.fill();
        }
        c.restore();
        c.strokeStyle = PAL.red;
        c.lineWidth = 4;
        c.beginPath(); c.arc(0, 0, s.r + 7, -Math.PI / 2, -Math.PI / 2 + p * TAU); c.stroke();
        c.globalAlpha = 0.6 + 0.4 * p;
        drawCloud(c, Math.sin(t * 3 + s.x) * 4, -s.r - 22, 0.9, PAL.redDeep, PAL.paper);
        c.restore();
      }
    }

    function drawPearl(pr) {
      const t = state.time;
      if (pr.age < 0) return;
      const pop = Math.min(1, pr.age / 0.25);
      const sc = pop < 1 ? Math.max(0.05, easeBack(pop)) : 1;
      let alpha = 1;
      if (pr.type === 'lucky' && pr.life < 2) alpha = Math.floor(t * 10) % 2 ? 0.35 : 1;
      const bob = Math.sin(t * 3 + pr.ph) * 2;
      c.save();
      c.translate(pr.x, pr.y + bob);
      c.scale(sc, sc);
      c.globalAlpha = alpha;
      const lucky = pr.type === 'lucky';
      const r = lucky ? 13 : PEARL_R;
      if (lucky) {
        const gl = c.createRadialGradient(0, 0, 4, 0, 0, 38);
        gl.addColorStop(0, 'rgba(255,90,50,0.45)');
        gl.addColorStop(1, 'rgba(255,90,50,0)');
        c.fillStyle = gl;
        circle(c, 0, 0, 38 + Math.sin(t * 6) * 3); c.fill();
      }
      c.fillStyle = PAL.shadow;
      circle(c, 3, 5 - bob, r); c.fill();
      c.save();
      c.rotate(t * (pr.type === 'silver' ? -0.8 : 0.8) + pr.ph);
      if (pr.type === 'gold') {
        c.fillStyle = ACC[1].main;
        for (let k = 0; k < 8; k++) {
          const a = (k * TAU) / 8;
          circle(c, Math.cos(a) * (r + 5), Math.sin(a) * (r + 5), 3.4); c.fill();
        }
      } else if (pr.type === 'silver') {
        c.fillStyle = ACC[2].deep;
        for (let k = 0; k < 6; k++) {
          c.rotate(TAU / 6);
          c.beginPath();
          c.moveTo(r + 1, 0); c.lineTo(r + 5, -3); c.lineTo(r + 10, 0); c.lineTo(r + 5, 3);
          c.closePath(); c.fill();
        }
      } else {
        c.fillStyle = PAL.red;
        for (let k = 0; k < 10; k++) {
          c.rotate(TAU / 10);
          c.beginPath();
          c.moveTo(r, -3); c.quadraticCurveTo(r + 10, 0, r, 3);
          c.closePath(); c.fill();
        }
      }
      c.restore();
      const gr = c.createRadialGradient(-3, -4, 1, 0, 0, r);
      if (pr.type === 'gold') {
        gr.addColorStop(0, '#fff8d2'); gr.addColorStop(0.45, '#f6c945'); gr.addColorStop(1, '#a8740c');
      } else if (pr.type === 'silver') {
        gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.5, '#cfd8e1'); gr.addColorStop(1, '#6a7785');
      } else {
        gr.addColorStop(0, '#ffd6c6'); gr.addColorStop(0.45, '#e53a2a'); gr.addColorStop(1, '#7a1d12');
      }
      c.fillStyle = gr;
      circle(c, 0, 0, r); c.fill();
      c.strokeStyle = pr.type === 'gold' ? ACC[1].deep : pr.type === 'silver' ? ACC[2].deep : PAL.redDeep;
      c.lineWidth = 1.5;
      c.stroke();
      c.fillStyle = 'rgba(255,255,255,0.75)';
      c.beginPath(); c.ellipse(-3.5, -4, 3, 2, -0.5, 0, TAU); c.fill();
      if (lucky) {
        c.fillStyle = PAL.goldBright;
        c.font = font(13);
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText('福', 0, 1);
      }
      c.restore();
    }

    function drawLanterns() {
      const t = state.time;
      for (const L of state.lanterns) {
        c.save();
        c.translate(L.x, L.yy);
        c.rotate(Math.sin(L.ph * 0.8) * 0.08);
        const gl = c.createRadialGradient(0, 0, 6, 0, 0, 46);
        gl.addColorStop(0, 'rgba(255,190,90,0.35)');
        gl.addColorStop(1, 'rgba(255,190,90,0)');
        c.fillStyle = gl;
        circle(c, 0, 0, 46); c.fill();
        c.fillStyle = PAL.shadow;
        c.beginPath(); c.ellipse(4, 6, 20, 24, 0, 0, TAU); c.fill();
        c.strokeStyle = PAL.goldBright;
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(0, 27);
        c.quadraticCurveTo(Math.sin(t * 4 + L.ph) * 5, 36, Math.sin(t * 4 + L.ph) * 3, 46);
        c.stroke();
        c.fillStyle = PAL.red;
        c.beginPath(); c.ellipse(0, 0, 20, 24, 0, 0, TAU); c.fill();
        c.strokeStyle = PAL.redDeep;
        c.lineWidth = 1.6;
        c.stroke();
        c.beginPath(); c.ellipse(0, 0, 10, 24, 0, 0, TAU); c.stroke();
        c.beginPath(); c.moveTo(0, -24); c.lineTo(0, 24); c.stroke();
        c.fillStyle = '#e8b54d';
        c.fillRect(-9, -28, 18, 6);
        c.fillRect(-9, 22, 18, 6);
        c.fillStyle = PAL.paper;
        c.font = font(15);
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText('春', 0, 1);
        c.restore();
      }
    }

    function drawSegment(x, y, a, r, i, col) {
      c.save();
      c.translate(x, y);
      c.rotate(a);
      c.fillStyle = PAL.redDeep;
      c.beginPath();
      c.moveTo(-r * 0.5, -r * 0.82); c.lineTo(-r * 1.05, -r * 1.35); c.lineTo(r * 0.2, -r * 0.9); c.closePath();
      c.moveTo(-r * 0.5, r * 0.82); c.lineTo(-r * 1.05, r * 1.35); c.lineTo(r * 0.2, r * 0.9); c.closePath();
      c.fill();
      c.fillStyle = col;
      c.beginPath(); c.ellipse(0, 0, r * 1.2, r, 0, 0, TAU); c.fill();
      c.strokeStyle = PAL.redDeep;
      c.lineWidth = 1.6;
      c.stroke();
      c.strokeStyle = PAL.paper;
      c.lineWidth = Math.max(1.2, r * 0.13);
      c.beginPath(); c.arc(r * 0.25, 0, r * 0.62, Math.PI - 1.0, Math.PI + 1.0); c.stroke();
      c.fillStyle = PAL.paper;
      const dsz = r * 0.22;
      c.beginPath();
      c.moveTo(r * 0.55 + dsz, 0); c.lineTo(r * 0.55, -dsz * 0.7); c.lineTo(r * 0.55 - dsz, 0); c.lineTo(r * 0.55, dsz * 0.7);
      c.closePath(); c.fill();
      if (i % 4 === 1) {
        c.fillStyle = '#e8b54d';
        circle(c, -r * 0.55, 0, r * 0.12); c.fill();
      }
      c.restore();
    }

    function visCore() {
      const d = state.dragon;
      return {
        x: ctx.smoothNet ? ctx.smoothNet('dragon_x', d.x, 7.2, 200) : d.x,
        y: ctx.smoothNet ? ctx.smoothNet('dragon_y', d.y, 7.2, 200) : d.y,
      };
    }

    function visHead(p) {
      const h = p.head;
      const pfx = p.id === 1 ? 'p1' : 'p2';
      return {
        x: ctx.smoothNet ? ctx.smoothNet(pfx + 'x', h.x, 7.2, 200) : h.x,
        y: ctx.smoothNet ? ctx.smoothNet(pfx + 'y', h.y, 7.2, 200) : h.y,
      };
    }

    function drawDragon() {
      const d = state.dragon;
      const segs = d.segs;
      const t = state.time;
      const vc = visCore();
      const ox = vc.x - d.x, oy = vc.y - d.y;
      const blink = d.invuln > 0 && Math.floor(t * 18) % 2 === 0;
      c.save();
      if (blink) c.globalAlpha = 0.55;
      c.save();
      c.translate(ox, oy);
      c.fillStyle = PAL.shadow;
      for (let i = 0; i < segs.length; i++) {
        circle(c, segs[i].x + 4, segs[i].y + 6, segR(i) + 1); c.fill();
      }
      circle(c, d.x + 4, d.y + 6, 22); c.fill();

      // tail fin
      const last = segs[segs.length - 1];
      const prev = segs[segs.length - 2];
      const ta = Math.atan2(last.y - prev.y, last.x - prev.x);
      c.save();
      c.translate(last.x, last.y);
      c.rotate(ta);
      const wave = Math.sin(t * 6) * 4;
      for (const kk of [-1, 0, 1]) {
        c.beginPath();
        c.moveTo(0, 0);
        c.quadraticCurveTo(14, kk * 14 + wave, 32, kk * 11 + wave * 1.5);
        c.quadraticCurveTo(14, kk * 4, 0, 0);
        c.fillStyle = kk === 0 ? PAL.redDeep : PAL.red;
        c.fill();
        c.strokeStyle = PAL.redDeep;
        c.lineWidth = 1.2;
        c.stroke();
      }
      c.restore();

      // legs with claws
      const sp = Math.hypot(d.vx, d.vy);
      for (const li of [3, 10]) {
        const s = segs[li];
        const pr = segs[li - 1];
        const a = Math.atan2(pr.y - s.y, pr.x - s.x);
        const stride = Math.sin(t * 10 + li) * Math.min(1, sp / 120) * 0.5;
        c.save();
        c.translate(s.x, s.y);
        c.rotate(a);
        c.strokeStyle = PAL.redDeep;
        c.lineWidth = 4;
        c.lineCap = 'round';
        for (const sd of [-1, 1]) {
          const r = segR(li);
          const ex = Math.cos(sd * 1.2 + stride * sd) * (r + 13);
          const ey = Math.sin(sd * 1.2 + stride * sd) * (r + 13);
          c.beginPath(); c.moveTo(0, 0); c.lineTo(ex, ey); c.stroke();
          c.lineWidth = 2;
          for (const toe of [-0.5, 0, 0.5]) {
            const ta2 = Math.atan2(ey, ex) + toe;
            c.beginPath(); c.moveTo(ex, ey); c.lineTo(ex + Math.cos(ta2) * 6, ey + Math.sin(ta2) * 6); c.stroke();
          }
          c.lineWidth = 4;
        }
        c.restore();
      }

      const flashCol = d.hitFlash > 0.4 ? '#fff1c9' : null;
      for (let i = segs.length - 1; i >= 0; i--) {
        const s = segs[i];
        const pr = i === 0 ? d : segs[i - 1];
        const a = Math.atan2(pr.y - s.y, pr.x - s.x);
        drawSegment(s.x, s.y, a, segR(i), i, flashCol || (i % 2 ? PAL.red : '#d42a20'));
      }
      c.restore();
      drawNeck(state.p2);
      drawNeck(state.p1);
      // core piece: "一体两心"
      drawSegment(vc.x, vc.y, d.heading, 19.5, 0, flashCol || PAL.red);
      c.save();
      c.translate(vc.x, vc.y);
      c.rotate(d.heading);
      c.fillStyle = ACC[1].main;
      c.beginPath(); c.arc(0, 0, 7, Math.PI, TAU); c.fill();
      c.fillStyle = ACC[2].main;
      c.beginPath(); c.arc(0, 0, 7, 0, Math.PI); c.fill();
      c.strokeStyle = PAL.redDeep;
      c.lineWidth = 1.3;
      circle(c, 0, 0, 7); c.stroke();
      c.restore();
      const vh1 = visHead(state.p1), vh2 = visHead(state.p2);
      const order = vh1.y > vh2.y ? [state.p2, state.p1] : [state.p1, state.p2];
      drawHead(order[0]);
      drawHead(order[1]);
      c.restore();
    }

    function drawNeck(p) {
      const d = state.dragon;
      const h = p.head;
      const vc = visCore();
      const vh = visHead(p);
      const fx = Math.cos(d.heading), fy = Math.sin(d.heading);
      const bx = vc.x + fx * 8, by = vc.y + fy * 8;
      const cx = vc.x + fx * 30, cy = vc.y + fy * 30;
      const st = state.strain;
      const jit = st > 0.1 ? Math.sin(state.time * 60 + p.id * 2) * 2.5 * st : 0;
      const nx = vh.x - Math.cos(h.faceA) * 10, ny = vh.y - Math.sin(h.faceA) * 10;
      const path = (ox = 0, oy = 0) => {
        c.beginPath();
        c.moveTo(bx + ox, by + oy);
        c.quadraticCurveTo(cx + jit + ox, cy - jit + oy, nx + ox, ny + oy);
      };
      c.lineCap = 'round';
      c.strokeStyle = PAL.shadow;
      c.lineWidth = 13;
      path(3, 5); c.stroke();
      const w = 13 - 4.5 * st;
      c.strokeStyle = PAL.redDeep;
      c.lineWidth = w + 3;
      path(); c.stroke();
      c.strokeStyle = st > 0.4 ? '#ea4a30' : PAL.red;
      c.lineWidth = w;
      path(); c.stroke();
      c.strokeStyle = ACC[p.id].main;
      c.lineWidth = 2;
      c.setLineDash([3, 5]);
      path(); c.stroke();
      c.setLineDash([]);
    }

    function drawStar(x, y, r, col) {
      c.fillStyle = col;
      c.beginPath();
      for (let k = 0; k < 10; k++) {
        const a = -Math.PI / 2 + (k * Math.PI) / 5;
        const rr = k % 2 ? r * 0.45 : r;
        if (k) c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
        else c.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
      }
      c.closePath();
      c.fill();
    }

    function drawHead(p) {
      const h = p.head;
      const vh = visHead(p);
      const acc = ACC[p.id];
      const t = state.time;
      const stunned = h.stun > 0;
      const pop = 1 + h.pop * 0.25;
      c.save();
      c.translate(vh.x, vh.y);
      c.save();
      c.translate(3, 5);
      c.rotate(h.faceA);
      c.fillStyle = PAL.shadow;
      c.beginPath(); c.ellipse(-2, 0, 15, 13, 0, 0, TAU); c.fill();
      c.beginPath(); c.ellipse(12, 0, 11, 8.5, 0, 0, TAU); c.fill();
      c.restore();
      c.rotate(h.faceA + (stunned ? Math.sin(t * 24) * 0.25 : 0));
      c.scale(pop, pop);
      // mane
      c.fillStyle = PAL.redDeep;
      c.beginPath();
      for (let k = 0; k < 7; k++) {
        const a = Math.PI + (k - 3) * 0.34;
        const len = 24 + (k % 2) * 4;
        c.moveTo(Math.cos(a - 0.16) * 9, Math.sin(a - 0.16) * 9);
        c.lineTo(Math.cos(a) * len, Math.sin(a) * len);
        c.lineTo(Math.cos(a + 0.16) * 9, Math.sin(a + 0.16) * 9);
        c.closePath();
      }
      c.fill();
      // horns (accent)
      c.lineCap = 'round';
      const horn = (sd) => {
        c.beginPath();
        c.moveTo(-4, sd * 7);
        c.quadraticCurveTo(-14, sd * 16, -27, sd * 12);
        c.moveTo(-15, sd * 14);
        c.lineTo(-19, sd * 22);
      };
      for (const sd of [-1, 1]) {
        c.strokeStyle = acc.deep; c.lineWidth = 5.5; horn(sd); c.stroke();
        c.strokeStyle = acc.main; c.lineWidth = 3; horn(sd); c.stroke();
      }
      // skull + snout
      const col = h.flash > 0.4 ? '#ffe0cf' : stunned ? '#9c5446' : PAL.red;
      c.fillStyle = col;
      c.strokeStyle = PAL.redDeep;
      c.lineWidth = 1.8;
      c.beginPath(); c.ellipse(-2, 0, 14, 12.5, 0, 0, TAU); c.fill(); c.stroke();
      c.beginPath(); c.ellipse(12, 0, 11, 8.5, 0, 0, TAU); c.fill(); c.stroke();
      c.beginPath(); c.ellipse(4, 0, 9, 8, 0, 0, TAU); c.fill();
      // paper cut details
      c.strokeStyle = PAL.paper;
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(-13, -4); c.lineTo(-9, 0); c.lineTo(-13, 4);
      c.moveTo(-7, -4); c.lineTo(-3, 0); c.lineTo(-7, 4);
      c.stroke();
      c.beginPath(); c.arc(3, -7, 6, -Math.PI / 2 - 1, -Math.PI / 2 + 0.9); c.stroke();
      c.beginPath(); c.arc(3, 7, 6, Math.PI / 2 - 0.9, Math.PI / 2 + 1); c.stroke();
      // forehead jewel
      c.fillStyle = acc.bright;
      c.strokeStyle = acc.deep;
      c.lineWidth = 1;
      c.beginPath(); c.moveTo(10, 0); c.lineTo(6.5, -3); c.lineTo(3, 0); c.lineTo(6.5, 3); c.closePath(); c.fill(); c.stroke();
      // eyes
      for (const sd of [-1, 1]) {
        c.fillStyle = acc.bright;
        circle(c, 3, sd * 7, 3.6); c.fill();
        c.strokeStyle = acc.deep;
        c.lineWidth = 1.2;
        c.stroke();
        if (stunned) {
          c.strokeStyle = PAL.ink;
          c.lineWidth = 1.2;
          c.beginPath();
          c.moveTo(1.2, sd * 7 - 1.8); c.lineTo(4.8, sd * 7 + 1.8);
          c.moveTo(4.8, sd * 7 - 1.8); c.lineTo(1.2, sd * 7 + 1.8);
          c.stroke();
        } else {
          c.fillStyle = PAL.ink;
          circle(c, 4.3, sd * 7, 1.7); c.fill();
        }
      }
      c.fillStyle = PAL.paper;
      circle(c, 19.5, -3, 1.4); c.fill();
      circle(c, 19.5, 3, 1.4); c.fill();
      // whiskers
      c.strokeStyle = acc.main;
      c.lineWidth = 1.8;
      for (const sd of [-1, 1]) {
        const w = Math.sin(t * 5 + sd + p.id) * 4;
        c.beginPath();
        c.moveTo(18, sd * 6);
        c.bezierCurveTo(10, sd * (16 + w), -6, sd * (10 - w), -20, sd * (20 + w));
        c.stroke();
      }
      if (h.fireT > 0) {
        c.fillStyle = 'rgba(255,225,130,0.95)';
        c.beginPath(); c.moveTo(25, 0); c.lineTo(15, -5); c.lineTo(15, 5); c.closePath(); c.fill();
      }
      c.strokeStyle = acc.main;
      c.lineWidth = 3;
      c.beginPath(); c.arc(-14, 0, 9, Math.PI * 0.6, Math.PI * 1.4); c.stroke();
      c.restore();

      // screen-aligned name tag
      const tf = 11 / Math.min(1, vm.s);
      c.font = font(tf);
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      const tw = c.measureText(acc.tag).width + tf * 0.9;
      const ty = vh.y - 31 - tf * 0.3;
      c.fillStyle = acc.main;
      c.strokeStyle = acc.deep;
      c.lineWidth = 1.4;
      c.beginPath();
      c.rect(vh.x - tw / 2, ty - tf * 0.65, tw, tf * 1.3);
      c.fill();
      c.stroke();
      c.fillStyle = PAL.ink;
      c.fillText(acc.tag, vh.x, ty + 0.5);
      if (stunned) {
        for (let k = 0; k < 3; k++) {
          const a = t * 6 + (k * TAU) / 3;
          drawStar(vh.x + Math.cos(a) * 17, vh.y - 4 + Math.sin(a) * 7, 4.5, PAL.goldBright);
        }
      }
    }

    function drawArrow(x, y, ang, len, w, fill, stroke, alpha) {
      if (len < 4) return;
      c.save();
      c.translate(x, y);
      c.rotate(ang);
      c.globalAlpha = alpha;
      const hl = Math.min(len * 0.5, w * 2.2);
      c.beginPath();
      c.moveTo(0, -w / 2);
      c.lineTo(len - hl, -w / 2);
      c.lineTo(len - hl, -w * 1.1);
      c.lineTo(len, 0);
      c.lineTo(len - hl, w * 1.1);
      c.lineTo(len - hl, w / 2);
      c.lineTo(0, w / 2);
      c.closePath();
      c.fillStyle = fill;
      c.fill();
      c.lineWidth = 2;
      c.strokeStyle = stroke;
      c.stroke();
      c.restore();
    }

    function drawGuides() {
      if (state.phase === 'matchover') return;
      const vc = visCore();
      const vh1 = visHead(state.p1), vh2 = visHead(state.p2);
      // tension rope between heads when pulling apart
      if (state.strain > 0.15) {
        const st = state.strain;
        c.save();
        c.globalAlpha = 0.35 + 0.5 * st;
        c.strokeStyle = PAL.redBright;
        c.lineWidth = 2.5;
        c.beginPath();
        const n = 10;
        for (let i = 0; i <= n; i++) {
          const tt = i / n;
          const x = lerp(vh1.x, vh2.x, tt);
          const y = lerp(vh1.y, vh2.y, tt);
          const off = i === 0 || i === n ? 0 : (i % 2 ? 1 : -1) * 5 * st;
          const ddx = vh2.x - vh1.x, ddy = vh2.y - vh1.y;
          const dl = Math.hypot(ddx, ddy) || 1;
          const xx = x + (-ddy / dl) * off, yy = y + (ddx / dl) * off;
          if (i) c.lineTo(xx, yy); else c.moveTo(xx, yy);
        }
        c.stroke();
        c.restore();
      }
      // per-head pull arrows
      for (const p of [state.p1, state.p2]) {
        const h = p.head;
        if (!h.inX && !h.inY) continue;
        const vh = visHead(p);
        const a = Math.atan2(h.inY, h.inX);
        drawArrow(vh.x + h.inX * 22, vh.y + h.inY * 22, a, 30, 7, ACC[p.id].main, ACC[p.id].deep, 0.85);
      }
      // combined direction arrow from the core
      const mag = state.sumMag;
      if (mag > 0.05) {
        const a = Math.atan2(state.sumY, state.sumX);
        drawArrow(vc.x, vc.y, a, 36 + 44 * Math.min(2, mag), 12, PAL.red, PAL.paperLight, 0.5);
      } else if (state.strain > 0.3) {
        const pulse = 1 + Math.sin(state.time * 18) * 0.15;
        c.save();
        c.globalAlpha = 0.7;
        c.strokeStyle = PAL.redDeep;
        c.lineWidth = 3;
        circle(c, vc.x, vc.y, 26 * pulse); c.stroke();
        c.fillStyle = PAL.redDeep;
        c.font = font(15);
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText('合力≈0', vc.x, vc.y + 40);
        c.restore();
      }
    }

    function drawFireCones() {
      for (const p of [state.p1, state.p2]) {
        const h = p.head;
        if (h.fireT <= 0) continue;
        const vh = visHead(p);
        const m0 = mouthPos(h);
        const m = { x: m0.x + (vh.x - h.x), y: m0.y + (vh.y - h.y) };
        const prog = 1 - h.fireT / FIRE_DUR;
        const len = FIRE_LEN * Math.min(1, 0.4 + prog * 1.8);
        const g = c.createRadialGradient(m.x, m.y, 4, m.x, m.y, len);
        g.addColorStop(0, 'rgba(255,248,200,0.95)');
        g.addColorStop(0.35, 'rgba(255,190,60,0.75)');
        g.addColorStop(0.75, 'rgba(230,60,30,0.45)');
        g.addColorStop(1, 'rgba(200,30,30,0)');
        c.fillStyle = g;
        c.beginPath();
        c.moveTo(m.x, m.y);
        c.arc(m.x, m.y, len, h.faceA - FIRE_HALF, h.faceA + FIRE_HALF);
        c.closePath();
        c.fill();
      }
    }

    function drawBolts() {
      for (const b of state.bolts) {
        const a = clamp(b.life / b.max, 0, 1);
        c.save();
        c.globalAlpha = a;
        c.lineJoin = 'miter';
        c.lineCap = 'round';
        const path = () => {
          c.beginPath();
          b.pts.forEach((pt, i) => (i ? c.lineTo(pt.x, pt.y) : c.moveTo(pt.x, pt.y)));
        };
        c.strokeStyle = PAL.redDeep; c.lineWidth = 11; path(); c.stroke();
        c.strokeStyle = '#ffd75e'; c.lineWidth = 6; path(); c.stroke();
        c.strokeStyle = '#fffbe8'; c.lineWidth = 2.5; path(); c.stroke();
        const gl = c.createRadialGradient(b.x, b.y, 2, b.x, b.y, 70);
        gl.addColorStop(0, 'rgba(255,250,220,0.9)');
        gl.addColorStop(1, 'rgba(255,250,220,0)');
        c.fillStyle = gl;
        circle(c, b.x, b.y, 70); c.fill();
        c.restore();
      }
    }

    function drawParticles() {
      for (const q of particles) {
        const a = clamp(q.life / q.max, 0, 1);
        if (q.k === 'paper') {
          c.save();
          c.translate(q.x, q.y);
          c.rotate(q.rot);
          c.scale(1, 0.25 + 0.75 * Math.abs(Math.cos(q.rot * 1.7 + q.sway)));
          c.globalAlpha = Math.min(1, a * 1.6);
          c.fillStyle = q.col;
          if (q.shape === 0) c.fillRect(-q.sz / 2, -q.sz * 0.35, q.sz, q.sz * 0.7);
          else {
            c.beginPath();
            c.moveTo(0, -q.sz * 0.6); c.lineTo(q.sz * 0.45, 0); c.lineTo(0, q.sz * 0.6); c.lineTo(-q.sz * 0.45, 0);
            c.closePath(); c.fill();
          }
          c.restore();
        } else if (q.k === 'flame') {
          c.globalAlpha = a;
          c.fillStyle = a > 0.6 ? '#fff2b0' : a > 0.35 ? '#ffb02e' : '#d8321e';
          circle(c, q.x, q.y, q.r); c.fill();
          c.globalAlpha = 1;
        } else if (q.k === 'spark') {
          c.globalAlpha = a;
          c.strokeStyle = q.col;
          c.lineWidth = 2;
          const sp = Math.hypot(q.vx, q.vy) || 1;
          c.beginPath();
          c.moveTo(q.x, q.y);
          c.lineTo(q.x - (q.vx / sp) * q.len, q.y - (q.vy / sp) * q.len);
          c.stroke();
          c.globalAlpha = 1;
        } else if (q.k === 'ring') {
          c.globalAlpha = a;
          c.strokeStyle = q.col;
          c.lineWidth = Math.max(0.5, q.w * a);
          circle(c, q.x, q.y, lerp(4, q.maxR, 1 - a)); c.stroke();
          c.globalAlpha = 1;
        }
      }
    }

    // ---- Rendering: screen-space UI ----
    function paperText(text, x, y, px, fill, alpha = 1, align = 'center') {
      c.save();
      c.globalAlpha = alpha;
      c.font = font(px);
      c.textAlign = align;
      c.textBaseline = 'middle';
      c.lineJoin = 'round';
      c.fillStyle = 'rgba(122,29,18,0.35)';
      c.fillText(text, x + px * 0.06, y + px * 0.09);
      c.strokeStyle = PAL.paperLight;
      c.lineWidth = Math.max(3, px * 0.2);
      c.strokeText(text, x, y);
      c.fillStyle = fill;
      c.fillText(text, x, y);
      c.restore();
    }

    function drawCallouts() {
      for (const co of callouts) {
        const t = 1 - co.life / co.max;
        const sc = t < 0.12 ? lerp(1.7, 1, t / 0.12) : 1;
        const alpha = co.life < co.max * 0.3 ? co.life / (co.max * 0.3) : 1;
        const px = co.size * vm.ui * 0.92 * sc;
        c.font = font(px);
        const tw = c.measureText(co.text).width;
        let sx = toSX(co.x);
        sx = clamp(sx, tw / 2 + 8, W - tw / 2 - 8);
        const sy = clamp(toSY(co.y) - t * 26 * vm.ui, TOP_BAND + px * 0.6, H - BOTTOM_BAND - px * 0.6);
        paperText(co.text, sx, sy, px, co.color, alpha);
      }
    }

    function roundRectPath(x, y, w, h, r) {
      const rr = Math.min(r, w / 2, h / 2);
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

    function drawPanel(p, x, y, w, h) {
      const acc = ACC[p.id];
      const hd = p.head;
      c.save();
      c.fillStyle = 'rgba(122,29,18,0.22)';
      roundRectPath(x + 2, y + 3, w, h, 6); c.fill();
      c.fillStyle = PAL.paperLight;
      roundRectPath(x, y, w, h, 6); c.fill();
      c.strokeStyle = acc.deep;
      c.lineWidth = 2;
      c.stroke();
      c.fillStyle = acc.main;
      c.fillRect(x + 3, y + 5, 4, h - 10);
      // badge with fire-cooldown ring
      const bx = x + 26, by = y + h / 2;
      c.fillStyle = hd.stun > 0 ? '#9c5446' : PAL.red;
      circle(c, bx, by, 14); c.fill();
      c.strokeStyle = acc.main;
      c.lineWidth = 3;
      const cdp = hd.fireCd > 0 ? 1 - hd.fireCd / FIRE_CD : 1;
      c.beginPath(); c.arc(bx, by, 16, -Math.PI / 2, -Math.PI / 2 + cdp * TAU); c.stroke();
      c.fillStyle = acc.bright;
      c.font = font(14);
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(hd.stun > 0 ? '晕' : acc.ch, bx, by + 1);
      // name + round pips
      c.textAlign = 'left';
      c.fillStyle = acc.deep;
      c.font = font(12, 800);
      c.fillText(`${acc.tag} ${acc.name}`, x + 48, y + 14);
      const target = getTargetScore();
      const pipSpace = w - 48 - 58;
      if (target * 13 <= pipSpace) {
        for (let i = 0; i < target; i++) {
          const px = x + 54 + i * 13, py = y + h - 13;
          c.fillStyle = i < p.rounds ? PAL.red : PAL.paperDark;
          c.beginPath();
          c.moveTo(px, py - 5.5); c.lineTo(px + 5.5, py); c.lineTo(px, py + 5.5); c.lineTo(px - 5.5, py);
          c.closePath(); c.fill();
          c.strokeStyle = acc.deep;
          c.lineWidth = 1;
          c.stroke();
        }
      } else {
        c.fillStyle = PAL.red;
        c.font = font(12, 800);
        c.fillText(`回合 ${p.rounds}/${target}`, x + 48, y + h - 12);
      }
      // big pearl score
      c.textAlign = 'right';
      c.fillStyle = PAL.red;
      c.font = font(27);
      c.fillText(String(p.score), x + w - 12, y + 19);
      c.fillStyle = PAL.inkSoft;
      c.font = font(10, 700);
      c.fillText('宝珠', x + w - 12, y + h - 9);
      c.restore();
    }

    function drawHud() {
      const pw = Math.max(150, Math.min(210, (W - 212 - 110) / 2));
      const ph = 46;
      const y = 6;
      const x1 = 12;
      const x2 = Math.max(x1 + pw + 100, W - 200 - pw);
      drawPanel(state.p1, x1, y, pw, ph);
      drawPanel(state.p2, x2, y, pw, ph);
      // timer medallion between panels
      const cx = (x1 + pw + x2) / 2;
      const cy = 29;
      const R = 25;
      c.save();
      c.fillStyle = 'rgba(122,29,18,0.25)';
      circle(c, cx + 2, cy + 3, R + 2); c.fill();
      c.fillStyle = PAL.red;
      c.beginPath();
      for (let k = 0; k <= 48; k++) {
        const a = (k * TAU) / 48;
        const rr = R + (k % 4 < 2 ? 2 : 0);
        if (k) c.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
        else c.moveTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
      }
      c.closePath();
      c.fill();
      c.strokeStyle = '#e8b54d';
      c.lineWidth = 1.4;
      circle(c, cx, cy, R - 3); c.stroke();
      const secs = Math.max(0, Math.ceil(state.roundTime));
      const urgent = state.phase === 'play' && secs <= 10;
      const pulse = urgent && secs <= 5 ? 1 + 0.12 * Math.max(0, Math.sin(state.time * TAU)) : 1;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = PAL.paper;
      c.font = font(9, 800);
      c.fillText(`第${state.round}回`, cx, cy - 13);
      c.fillStyle = urgent ? PAL.goldBright : PAL.paperLight;
      c.font = font(20 * pulse);
      c.fillText(String(secs), cx, cy + 5);
      c.restore();
    }

    function drawStrip() {
      const sy = H - BOTTOM_BAND + 4;
      const sh = BOTTOM_BAND - 8;
      c.save();
      c.fillStyle = 'rgba(122,29,18,0.25)';
      c.fillRect(10, sy + 3, W - 16, sh);
      c.fillStyle = PAL.red;
      c.fillRect(8, sy, W - 16, sh);
      for (let x = 14; x < W - 10; x += 12) {
        c.beginPath(); c.arc(x, sy, 3, Math.PI, TAU); c.fill();
        c.beginPath(); c.arc(x, sy + sh, 3, 0, Math.PI); c.fill();
      }
      c.strokeStyle = '#e8b54d';
      c.lineWidth = 1;
      c.strokeRect(11, sy + 3, W - 22, sh - 6);
      const parts = [
        ['P1(金头): WASD牵引 · F喷火', ACC[1].bright],
        ['   ｜   ', '#f3c9b8'],
        ['身体沿两颗头的合力方向移动', PAL.paperLight],
        ['   ｜   ', '#f3c9b8'],
        ['P2(银头): IJKL牵引 · O喷火', ACC[2].bright],
      ];
      let fs = 14;
      let total = 0;
      for (; fs > 8; fs -= 0.5) {
        c.font = font(fs, 800);
        total = parts.reduce((s, [tx]) => s + c.measureText(tx).width, 0);
        if (total <= W - 40) break;
      }
      let x = W / 2 - total / 2;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      for (const [tx, col] of parts) {
        c.fillStyle = col;
        c.fillText(tx, x, sy + sh / 2 + 0.5);
        x += c.measureText(tx).width;
      }
      c.restore();
    }

    function drawBanner() {
      if (!banner) return;
      const t = 1 - banner.life / banner.max;
      const sc = t < 0.1 ? lerp(1.5, 1, t / 0.1) : 1;
      const alpha = banner.life < 0.35 ? banner.life / 0.35 : 1;
      const cx = W / 2;
      const cy = vm.oy + AH * vm.s * 0.36;
      const px = 46 * vm.ui * sc;
      c.save();
      c.globalAlpha = alpha;
      c.font = font(px);
      const tw = Math.min(W - 20, c.measureText(banner.text).width + px * 2.2);
      const bh = px * 1.5;
      const ribbon = (ox, oy) => {
        c.beginPath();
        c.moveTo(cx - tw / 2 + ox, cy - bh / 2 + oy);
        c.lineTo(cx + tw / 2 + ox, cy - bh / 2 + oy);
        c.lineTo(cx + tw / 2 - px * 0.45 + ox, cy + oy);
        c.lineTo(cx + tw / 2 + ox, cy + bh / 2 + oy);
        c.lineTo(cx - tw / 2 + ox, cy + bh / 2 + oy);
        c.lineTo(cx - tw / 2 + px * 0.45 + ox, cy + oy);
        c.closePath();
      };
      c.fillStyle = 'rgba(90,20,10,0.35)';
      ribbon(4, 6); c.fill();
      c.fillStyle = PAL.red;
      ribbon(0, 0); c.fill();
      c.strokeStyle = '#e8b54d';
      c.lineWidth = 2;
      c.stroke();
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.lineJoin = 'round';
      c.strokeStyle = PAL.redDeep;
      c.lineWidth = Math.max(3, px * 0.14);
      c.strokeText(banner.text, cx, cy + 1);
      c.fillStyle = PAL.paperLight;
      c.fillText(banner.text, cx, cy + 1);
      if (banner.sub) {
        const sp = 16 * vm.ui;
        c.font = font(sp, 800);
        const sw = c.measureText(banner.sub).width + sp * 1.4;
        const sy = cy + bh / 2 + sp * 1.1;
        c.fillStyle = 'rgba(255,249,239,0.92)';
        roundRectPath(cx - sw / 2, sy - sp * 0.85, sw, sp * 1.7, sp * 0.5); c.fill();
        c.strokeStyle = PAL.redDeep;
        c.lineWidth = 1.5;
        c.stroke();
        c.fillStyle = PAL.ink;
        c.fillText(banner.sub, cx, sy + 1);
      }
      c.restore();
    }

    function drawCard() {
      if (state.cardT <= 0) return;
      const a = Math.min(1, state.cardT / 0.3) * Math.min(1, (3.5 - state.cardT) / 0.2);
      if (a <= 0) return;
      const ui = vm.ui;
      const cw = Math.min(560 * ui, W - 24);
      const ch = 150 * ui;
      const x = (W - cw) / 2;
      const y = vm.oy + Math.max(14, AH * vm.s * 0.07);
      c.save();
      c.globalAlpha = a;
      c.fillStyle = 'rgba(90,20,10,0.22)';
      c.fillRect(x + 4, y + 5, cw, ch);
      c.fillStyle = 'rgba(255,249,239,0.93)';
      c.fillRect(x, y, cw, ch);
      c.strokeStyle = PAL.red;
      c.lineWidth = 3;
      c.strokeRect(x + 1.5, y + 1.5, cw - 3, ch - 3);
      c.strokeStyle = '#e8b54d';
      c.lineWidth = 1;
      c.strokeRect(x + 6, y + 6, cw - 12, ch - 12);
      c.fillStyle = PAL.red;
      const cs = 14 * ui;
      for (const [qx, qy, sx, sy] of [[x, y, 1, 1], [x + cw, y, -1, 1], [x, y + ch, 1, -1], [x + cw, y + ch, -1, -1]]) {
        c.beginPath(); c.moveTo(qx, qy); c.lineTo(qx + sx * cs, qy); c.lineTo(qx, qy + sy * cs); c.closePath(); c.fill();
      }
      c.textBaseline = 'middle';
      c.textAlign = 'left';
      c.fillStyle = PAL.red;
      c.font = font(18 * ui);
      c.fillText('玩法速览 · 一体两心', x + 16 * ui, y + 22 * ui);
      c.textAlign = 'right';
      c.fillStyle = PAL.inkSoft;
      c.font = font(11 * ui, 700);
      c.fillText('任意键开始', x + cw - 14 * ui, y + 22 * ui);
      // vector-sum mini diagram
      const dw = 104 * ui;
      const dh = ch - 52 * ui;
      const ox = x + 16 * ui + dw / 2;
      const oy = y + 40 * ui + dh;
      const L = dh * 0.5;
      const ga = -Math.PI / 2 - 0.72, sa = -Math.PI / 2 + 0.72;
      const gx = ox + Math.cos(ga) * L, gy = oy + Math.sin(ga) * L;
      const sx2 = ox + Math.cos(sa) * L, sy2 = oy + Math.sin(sa) * L;
      const tx = gx + sx2 - ox, ty = gy + sy2 - oy;
      c.setLineDash([3, 3]);
      c.strokeStyle = PAL.inkSoft;
      c.lineWidth = 1.2;
      c.beginPath(); c.moveTo(gx, gy); c.lineTo(tx, ty); c.lineTo(sx2, sy2); c.stroke();
      c.setLineDash([]);
      drawArrow(ox, oy, -Math.PI / 2, oy - ty, 8 * ui, PAL.red, PAL.redDeep, 0.95 * a);
      drawArrow(ox, oy, ga, L, 5 * ui, ACC[1].main, ACC[1].deep, a);
      drawArrow(ox, oy, sa, L, 5 * ui, ACC[2].main, ACC[2].deep, a);
      c.globalAlpha = a;
      c.textAlign = 'center';
      c.font = font(11 * ui, 900);
      c.fillStyle = ACC[1].deep;
      c.fillText('金', gx - 8 * ui, gy - 4 * ui);
      c.fillStyle = ACC[2].deep;
      c.fillText('银', sx2 + 8 * ui, sy2 - 4 * ui);
      c.fillStyle = PAL.red;
      c.fillText('合力', tx, ty - 9 * ui);
      // rule lines
      const lines = [
        '两人共用一条龙：金头=P1，银头=P2',
        '龙身沿两颗头的「合力」游走，反向拉扯就僵住',
        '只吃自己颜色的宝珠 · 红福珠+3 谁咬到归谁',
        '喷火烧对方头=晕0.6秒 · 天雷劈中离雷近的头扣2',
      ];
      const lx = x + 16 * ui + dw + 16 * ui;
      const avail = x + cw - 14 * ui - lx;
      let fs = 14 * ui;
      c.font = font(fs, 800);
      let widest = Math.max(...lines.map((s) => c.measureText(s).width));
      if (widest > avail) {
        fs = Math.max(8, (fs * avail) / widest);
        c.font = font(fs, 800);
      }
      c.textAlign = 'left';
      lines.forEach((s, i) => {
        const ly = y + 50 * ui + i * ((ch - 66 * ui) / 3);
        c.fillStyle = PAL.red;
        c.beginPath();
        c.moveTo(lx - 9, ly); c.lineTo(lx - 5, ly - 4); c.lineTo(lx - 1, ly); c.lineTo(lx - 5, ly + 4);
        c.closePath(); c.fill();
        c.fillStyle = PAL.ink;
        c.fillText(s, lx + 2, ly + 1);
      });
      c.fillStyle = PAL.red;
      c.fillRect(x + 8, y + ch - 9, (cw - 16) * clamp(state.cardT / 3.5, 0, 1), 3);
      c.restore();
    }

    function drawMatchOver() {
      if (state.phase !== 'matchover') return;
      const a = Math.min(1, state.overT / 0.4);
      const ui = vm.ui;
      const w = state.matchWinner;
      const p1 = state.p1, p2 = state.p2;
      c.save();
      c.globalAlpha = a;
      c.fillStyle = 'rgba(253,242,227,0.74)';
      c.fillRect(0, 0, W, H);
      const rows = [
        ['回合胜', p1.rounds, p2.rounds],
        ['吞食宝珠', p1.stats.pearls, p2.stats.pearls],
        ['抢到红福珠', p1.stats.lucky, p2.stats.lucky],
        ['喷火烧晕对方', p1.stats.stuns, p2.stats.stuns],
        ['天雷背锅次数', p1.stats.blamed, p2.stats.blamed],
        ['爆破灯笼', p1.stats.lanterns, p2.stats.lanterns],
        ['独自领航', `${p1.stats.lead.toFixed(1)}s`, `${p2.stats.lead.toFixed(1)}s`],
      ];
      const rh = 25 * ui;
      const cw = Math.min(560 * ui, W - 28);
      const ch = Math.min(H - 30, 128 * ui + rows.length * rh + 96 * ui);
      const x = (W - cw) / 2;
      const y = Math.max(TOP_BAND, (H - ch) / 2);
      c.fillStyle = 'rgba(90,20,10,0.28)';
      c.fillRect(x + 6, y + 8, cw, ch);
      c.fillStyle = PAL.paperLight;
      c.fillRect(x, y, cw, ch);
      c.strokeStyle = PAL.red;
      c.lineWidth = 6;
      c.strokeRect(x + 3, y + 3, cw - 6, ch - 6);
      c.strokeStyle = '#e8b54d';
      c.lineWidth = 1.2;
      c.strokeRect(x + 10, y + 10, cw - 20, ch - 20);
      for (const [qx, qy] of [[x + 22, y + 22], [x + cw - 22, y + 22], [x + 22, y + ch - 22], [x + cw - 22, y + ch - 22]]) {
        drawCloud(c, qx, qy, 0.5 * ui, PAL.red, PAL.paperLight);
      }
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = PAL.inkSoft;
      c.font = font(13 * ui, 700);
      c.fillText('双头龙 · 终局', W / 2, y + 26 * ui);
      paperText(`${ACC[w].name} P${w} 夺魁!`, W / 2, y + 60 * ui, 38 * ui, w === 1 ? ACC[1].deep : ACC[2].deep, a);
      c.globalAlpha = a;
      c.fillStyle = PAL.red;
      c.font = font(15 * ui, 800);
      c.fillText(`回合 ${p1.rounds} : ${p2.rounds} · 一体两心，终有一胜`, W / 2, y + 92 * ui);
      const colL = x + cw * 0.24, colM = x + cw * 0.5, colR = x + cw * 0.76;
      let ry = y + 120 * ui;
      c.font = font(14 * ui, 900);
      c.fillStyle = ACC[1].deep;
      c.fillText('P1 金头', colL, ry);
      c.fillStyle = ACC[2].deep;
      c.fillText('P2 银头', colR, ry);
      ry += rh;
      rows.forEach(([label, v1, v2], i) => {
        if (i % 2 === 0) {
          c.fillStyle = 'rgba(200,30,30,0.06)';
          c.fillRect(x + 18, ry - rh / 2, cw - 36, rh);
        }
        c.fillStyle = PAL.inkSoft;
        c.font = font(13 * ui, 700);
        c.fillText(label, colM, ry);
        c.font = font(16 * ui, 900);
        c.fillStyle = ACC[1].deep;
        c.fillText(String(v1), colL, ry);
        c.fillStyle = ACC[2].deep;
        c.fillText(String(v2), colR, ry);
        ry += rh;
      });
      c.fillStyle = PAL.redDeep;
      c.font = font(13 * ui, 800);
      c.fillText(`共同合力冲刺 ${state.coopTime.toFixed(1)}s · 互相僵持拉扯 ${state.strainTime.toFixed(1)}s`, W / 2, ry + 4 * ui);
      const bw = Math.min(cw - 40, 240 * ui), bh = 40 * ui;
      const bx = W / 2 - bw / 2, by = y + ch - bh - 18 * ui;
      rematchRect = { x: bx, y: by, w: bw, h: bh };
      const ready = state.overT > 0.7;
      c.fillStyle = 'rgba(90,20,10,0.3)';
      c.fillRect(bx + 3, by + 4, bw, bh);
      c.fillStyle = ready ? PAL.red : '#c98a7e';
      c.fillRect(bx, by, bw, bh);
      c.strokeStyle = '#e8b54d';
      c.lineWidth = 2;
      c.strokeRect(bx + 4, by + 4, bw - 8, bh - 8);
      c.fillStyle = PAL.paperLight;
      c.font = font(17 * ui);
      c.fillText('再来一局 · 空格 / O', W / 2, by + bh / 2 + 1);
      c.restore();
    }

    function render() {
      c.save();
      c.fillStyle = '#f0dcbc';
      c.fillRect(0, 0, W, H);
      let shx = 0, shy = 0;
      if (state.shake > 0.1) {
        shx = (Math.random() - 0.5) * state.shake;
        shy = (Math.random() - 0.5) * state.shake;
      }
      c.save();
      c.translate(shx, shy);
      if (bg) c.drawImage(bg, 0, 0, W, H);
      c.save();
      c.translate(vm.ox, vm.oy);
      c.scale(vm.s, vm.s);
      c.beginPath();
      c.rect(0, 0, AW, AH);
      c.clip();
      drawScorches();
      drawStrikes();
      for (const pr of state.pearls) drawPearl(pr);
      drawDragon();
      drawFireCones();
      drawGuides();
      drawLanterns();
      drawBolts();
      drawParticles();
      if (state.flash > 0) {
        c.fillStyle = `rgba(255,252,235,${(state.flash * 0.45).toFixed(3)})`;
        c.fillRect(0, 0, AW, AH);
      }
      c.restore();
      drawCallouts();
      c.restore();
      drawHud();
      drawStrip();
      drawBanner();
      drawCard();
      drawMatchOver();
      c.restore();
    }

    // ---- Input wiring (ctx.onKey only) ----
    const PREVENT = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter']);
    ctx.onKey((e) => {
      if (PREVENT.has(e.code)) e.preventDefault();
      if (!state) return;
      held.add(e.code);
      if (state.cardT > 0.3) state.cardT = 0.3;
      if (e.repeat) return;
      if (state.phase === 'matchover') {
        if ((e.code === 'Space' || e.code === 'Enter') && state.overT > 0.7) resetMatch();
        return;
      }
      if (state.phase === 'play') {
        if (e.code === 'KeyF') tryFire(state.p1);
        if (e.code === 'Enter') tryFire(state.p2);
      }
    }, 'keydown');
    ctx.onKey((e) => {
      held.delete(e.code);
    }, 'keyup');

    const onPointerDown = (e) => {
      if (!state) return;
      if (state.cardT > 0.3) state.cardT = 0.3;
      if (state.phase !== 'matchover' || state.overT <= 0.7) return;
      const rect = view.canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      const r = rematchRect;
      if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) resetMatch();
    };
    view.canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => view.canvas.removeEventListener('pointerdown', onPointerDown));

    ctx.onResize(() => {
      const sz = view.resize() || {};
      W = sz.w || W;
      H = sz.h || H;
      DPR = sz.dpr || DPR;
      computeView();
    });

    computeView();
    resetMatch();

    ctx.raf((dt) => {
      update(dt);
      render();
    });

    return {
      destroy() {
        held.clear();
        particles = [];
        callouts = [];
        bg = null;
      },
      restart() {
        held.clear();
        resetMatch();
      },
    };
  },
};
