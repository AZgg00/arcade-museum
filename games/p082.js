// p082 - 合体坦克·一驾一炮 (Two-Crew Tank, Co-op)
// Visual Style: 二战丝网印刷海报 (WWII screenprint propaganda poster — misregistered halftone inks on paper)
// Palette: ['#efe6cf', '#4d5b2a', '#b91c1c']
// Core innovation: BOTH players crew ONE tank. P1 drives the hull (move / repair / ram),
// P2 owns the turret (aim / fire / rhythmic 3-beat manual reload / directional shield). Neither can win alone.

export default {
  id: 'p082',
  mount(container, ctx) {
    const { clamp } = ctx.utils;
    const view = ctx.utils.createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;
    let DPR = view.dpr || 1;

    const PAL = {
      paper: '#efe6cf',
      paperField: '#e9dec2',
      paperDark: '#d9cba6',
      olive: '#4d5b2a',
      oliveLight: '#6f7f3e',
      oliveDark: '#2f3818',
      red: '#b91c1c',
      redBright: '#dc2626',
      ink: '#1d1b16',
      inkSoft: '#4a443a',
      enemy: '#2b2a24',
      ochre: '#c98a12',
      ochreLight: '#e8b84e',
      sand: '#cdb98a',
      sandDark: '#9c8a5e',
    };
    const DRIVER = PAL.red;
    const GUNNER = PAL.ochre;
    const STENCIL = '"Stencil", "Stencil Std", Impact, "PingFang SC", "Heiti SC", "Microsoft YaHei", sans-serif';
    const CN = '"PingFang SC", "Heiti SC", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif';
    const font = (px, fam = CN, w = 900) => `${w} ${Math.round(px)}px ${fam}`;

    const DEFAULT_TARGET = 8;
    function getTargetScore() {
      const cfg = ctx.getCustomScoreConfig?.();
      return cfg && cfg.targetScore > 0 ? cfg.targetScore : DEFAULT_TARGET;
    }

    // ---------- Constants ----------
    const TAU = Math.PI * 2;
    const STEP = 1 / 120;
    const FW = 1000;
    const FH = 640;
    const TANK_R = 24;
    const MAX_FWD = 150;
    const MAX_REV = 85;
    const RAM_SPEED = 280;
    const RAM_MIN = 95;
    const SHIELD_R = 50;
    const SHIELD_HALF = 1.15;
    const RELOAD_CYCLE = 0.62;
    const ZONES = [
      { c: 0.56, w: 0.36, p: 0.12, name: '开闩' },
      { c: 0.46, w: 0.32, p: 0.11, name: '推弹' },
      { c: 0.72, w: 0.28, p: 0.10, name: '闭闩' },
    ];
    const TRAIN_CAR_W = 120;
    const TRAIN_CAR_H = 44;
    const TRAIN_GAP = 12;

    // ---------- Helpers ----------
    function mulberry32(a) {
      return function () {
        a |= 0; a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    }
    const rand = (a, b) => a + Math.random() * (b - a);
    const angDiff = (a, b) => {
      let d = (a - b) % TAU;
      if (d > Math.PI) d -= TAU;
      if (d < -Math.PI) d += TAU;
      return d;
    };
    const approachAng = (cur, target, maxStep) => {
      const d = angDiff(target, cur);
      return cur + clamp(d, -maxStep, maxStep);
    };
    const approach = (v, target, step) => (v < target ? Math.min(target, v + step) : Math.max(target, v - step));
    function rrPath(g, x, y, w, h, r) {
      const rr = Math.max(0, Math.min(r, w / 2, h / 2));
      g.beginPath();
      g.moveTo(x + rr, y);
      g.lineTo(x + w - rr, y);
      g.quadraticCurveTo(x + w, y, x + w, y + rr);
      g.lineTo(x + w, y + h - rr);
      g.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
      g.lineTo(x + rr, y + h);
      g.quadraticCurveTo(x, y + h, x, y + h - rr);
      g.lineTo(x, y + rr);
      g.quadraticCurveTo(x, y, x + rr, y);
      g.closePath();
    }
    function makeDotPattern(color, size, r) {
      const cv = document.createElement('canvas');
      cv.width = size; cv.height = size;
      const g = cv.getContext('2d');
      g.fillStyle = color;
      const pts = [[size / 2, size / 2], [0, 0], [size, 0], [0, size], [size, size]];
      for (const [x, y] of pts) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
      return c.createPattern(cv, 'repeat');
    }
    const PAT = {
      red: makeDotPattern(PAL.red, 6, 1.6),
      redDense: makeDotPattern(PAL.red, 6, 2.4),
      ink: makeDotPattern(PAL.ink, 6, 1.5),
      inkDense: makeDotPattern(PAL.ink, 5, 1.9),
      olive: makeDotPattern(PAL.olive, 7, 2.2),
      ochre: makeDotPattern(PAL.ochre, 6, 2.1),
    };
    const grainPat = (() => {
      const cv = document.createElement('canvas');
      cv.width = 160; cv.height = 160;
      const g = cv.getContext('2d');
      const r = mulberry32(77);
      for (let i = 0; i < 900; i++) {
        g.fillStyle = `rgba(40,30,15,${0.05 + r() * 0.2})`;
        g.fillRect(r() * 160, r() * 160, 0.6 + r() * 1.4, 0.6 + r() * 1.4);
      }
      for (let i = 0; i < 18; i++) {
        g.strokeStyle = `rgba(239,230,207,${0.25 + r() * 0.3})`;
        g.lineWidth = 0.8;
        const x = r() * 160, y = r() * 160;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + r() * 18 - 9, y + r() * 4 - 2); g.stroke();
      }
      return c.createPattern(cv, 'repeat');
    })();

    // Logical 1000x640 battlefield projected into the viewport
    const vm = { ox: 0, oy: 0, s: 1 };
    const TOP_BAND = 56;
    const BOTTOM_BAND = 34;
    const toSX = (x) => vm.ox + x * vm.s;
    const toSY = (y) => vm.oy + y * vm.s;
    let bgCanvas = null;

    function computeView() {
      const availH = Math.max(120, H - TOP_BAND - BOTTOM_BAND);
      const s = Math.min((W - 16) / FW, availH / FH);
      vm.s = Math.max(0.2, s);
      vm.ox = (W - FW * vm.s) / 2;
      vm.oy = TOP_BAND + (availH - FH * vm.s) / 2;
      buildBackground();
    }

    function blobPath(g, cx, cy, r, rng) {
      const n = 11;
      g.beginPath();
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * TAU;
        const rr = r * (0.65 + rng() * 0.5);
        const x = cx + Math.cos(a) * rr;
        const y = cy + Math.sin(a) * rr * 0.75;
        if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.closePath();
    }

    function buildBackground() {
      const cv = bgCanvas || document.createElement('canvas');
      cv.width = Math.max(1, Math.floor(W * DPR));
      cv.height = Math.max(1, Math.floor(H * DPR));
      const g = cv.getContext('2d');
      g.setTransform(DPR, 0, 0, DPR, 0, 0);
      const rng = mulberry32(1944);
      g.fillStyle = PAL.paper;
      g.fillRect(0, 0, W, H);
      // paper specks & fibers
      const specks = Math.floor((W * H) / 650);
      for (let i = 0; i < specks; i++) {
        g.fillStyle = `rgba(90,65,30,${0.03 + rng() * 0.08})`;
        g.fillRect(rng() * W, rng() * H, 0.8 + rng() * 1.4, 0.8 + rng() * 1.4);
      }
      g.lineWidth = 0.7;
      for (let i = 0; i < 260; i++) {
        g.strokeStyle = `rgba(120,95,50,${0.05 + rng() * 0.06})`;
        const x = rng() * W, y = rng() * H, a = rng() * TAU, l = 4 + rng() * 12;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
      }
      // edge halftone vignette
      g.fillStyle = 'rgba(29,27,22,0.28)';
      g.beginPath();
      for (let y = 0; y < H; y += 10) {
        for (let x = (y / 10) % 2 ? 5 : 0; x < W; x += 10) {
          const d = Math.min(x, y, W - x, H - y);
          if (d > 70) continue;
          const r = (1 - d / 70) * 2.6;
          if (r < 0.3) continue;
          g.moveTo(x + r, y); g.arc(x, y, r, 0, TAU);
        }
      }
      g.fill();

      // --- battlefield plate ---
      g.save();
      g.translate(vm.ox, vm.oy);
      g.scale(vm.s, vm.s);
      g.fillStyle = PAL.paperField;
      g.fillRect(0, 0, FW, FH);
      g.save();
      g.beginPath(); g.rect(0, 0, FW, FH); g.clip();
      // olive terrain blotches (misregistered)
      for (let i = 0; i < 16; i++) {
        const cx = rng() * FW, cy = rng() * FH, rr = 60 + rng() * 120;
        const seed = rng() * 1e6;
        blobPath(g, cx + 4, cy + 3, rr, mulberry32(seed));
        g.fillStyle = 'rgba(185,28,28,0.035)'; g.fill();
        blobPath(g, cx, cy, rr, mulberry32(seed));
        g.fillStyle = `rgba(77,91,42,${0.09 + rng() * 0.1})`; g.fill();
      }
      // halftone terrain field
      g.fillStyle = 'rgba(77,91,42,0.42)';
      g.beginPath();
      for (let y = 0; y < FH; y += 9) {
        for (let x = (y / 9) % 2 ? 4.5 : 0; x < FW; x += 9) {
          const n = Math.sin(x * 0.011 + 1.3) * Math.cos(y * 0.015 - 0.4) + Math.sin((x + y) * 0.0055 + 2);
          const r = 0.35 + Math.max(0, n) * 1.45;
          g.moveTo(x + r, y); g.arc(x, y, r, 0, TAU);
        }
      }
      g.fill();
      // dirt roads
      g.lineCap = 'round';
      g.strokeStyle = 'rgba(232,218,182,0.85)';
      g.lineWidth = 36;
      g.beginPath(); g.moveTo(-20, 470); g.bezierCurveTo(260, 380, 520, 560, 1020, 300); g.stroke();
      g.beginPath(); g.moveTo(330, -20); g.bezierCurveTo(420, 200, 300, 420, 420, 660); g.stroke();
      g.setLineDash([10, 9]);
      g.strokeStyle = 'rgba(29,27,22,0.22)';
      g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(-20, 470); g.bezierCurveTo(260, 380, 520, 560, 1020, 300); g.stroke();
      g.beginPath(); g.moveTo(330, -20); g.bezierCurveTo(420, 200, 300, 420, 420, 660); g.stroke();
      g.setLineDash([]);
      // contour lines
      g.strokeStyle = 'rgba(77,91,42,0.25)';
      g.lineWidth = 1.2;
      for (let k = 0; k < 5; k++) {
        const cx = 120 + rng() * 760, cy = 90 + rng() * 460;
        for (let ring = 1; ring <= 3; ring++) {
          blobPath(g, cx, cy, 30 * ring + rng() * 10, mulberry32(k * 31 + ring));
          g.stroke();
        }
      }
      // faint poster slogan
      g.save();
      g.translate(FW / 2, FH / 2);
      g.rotate(-0.06);
      g.font = font(150, CN);
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = 'rgba(185,28,28,0.05)';
      g.fillText('坚守阵地', 6, 5);
      g.fillStyle = 'rgba(29,27,22,0.045)';
      g.fillText('坚守阵地', 0, 0);
      g.restore();
      g.font = font(18, STENCIL);
      g.fillStyle = 'rgba(29,27,22,0.35)';
      g.textAlign = 'left'; g.textBaseline = 'alphabetic';
      g.fillText('SECTOR 7 · 前线 1944', 16, FH - 14);
      g.restore();
      // misregistered frame
      g.strokeStyle = 'rgba(185,28,28,0.7)';
      g.lineWidth = 5;
      g.strokeRect(3.5, 3, FW, FH);
      g.strokeStyle = PAL.ink;
      g.lineWidth = 4;
      g.strokeRect(0, 0, FW, FH);
      g.restore();
      bgCanvas = cv;
    }

    // ---------- State ----------
    const held = new Set();
    let G = null;
    let particles = [];
    let stamps = [];
    let flashes = [];
    let craters = [];
    let treads = [];
    let callouts = [];
    let shells = [];
    let bullets = [];
    let strikes = [];
    let rematchRect = { x: 0, y: 0, w: 0, h: 0 };
    let introCard = 3.6;
    let acc = 0;

    function makeTank() {
      return {
        x: 500, y: 400, ang: -Math.PI / 2, v: 0, turret: -Math.PI / 2,
        hp: 100, maxHp: 100, r: TANK_R,
        ramT: 0, ramCd: 0, rammed: new Set(), stillT: 0, repairing: false, repairTick: 0,
        ammo: 'loaded', ap: false, reload: null,
        shieldT: 0, shieldCd: 0, shieldAge: 0,
        recoil: 0, hitFlash: 0, treadPhase: 0, treadAcc: 0, spinHeld: 0, crashCd: 0,
        hintCd: 0, fHintCd: 0,
      };
    }

    function resetMatch() {
      particles = []; stamps = []; flashes = []; craters = []; treads = [];
      callouts = []; shells = []; bullets = []; strikes = [];
      held.clear();
      acc = 0;
      G = {
        phase: 'play', // 'play' | 'dying' | 'over'
        waveState: 'active', // 'active' | 'clear'
        wave: 0, wavesCleared: 0, kills: 0,
        queue: [], queueT: 0, clearT: 0,
        enemies: [], train: null, trackY: null,
        sandbags: [],
        bannerT: 0, bannerText: '', bannerSub: '',
        hitStop: 0, shake: 0, hurtFlash: 0,
        time: 0, phaseT: 0, overT: 0, won: false, engineT: 0,
        stats: { dist: 0, crush: 0, ramHits: 0, repaired: 0, shots: 0, hits: 0, perfect: 0, beats: 0, blocks: 0, reflects: 0, combos: 0, dmgTaken: 0 },
        tank: makeTank(),
      };
      for (let i = 0; i < 9; i++) addSandbagCluster();
      ctx.reportState('playing');
      ctx.reportScore(0);
      startWave(1);
    }

    function totalScore() {
      return G.kills * 10 + G.wavesCleared * 100;
    }
    function updateHud() {
      if (!G) return;
      ctx.setHudInfo(`合作 · 第${G.wave}波 / 目标${getTargetScore()}波 · 击毁${G.kills}`);
    }

    // ---------- Sandbags ----------
    function addSandbagCluster() {
      const t = G.tank;
      for (let tries = 0; tries < 30; tries++) {
        const cx = rand(110, FW - 110), cy = rand(100, FH - 100);
        if (Math.hypot(cx - t.x, cy - t.y) < 150) continue;
        if (G.trackY !== null && Math.abs(cy - G.trackY) < 90) continue;
        const arcR = rand(34, 56);
        const span = rand(1.3, 2.6);
        const base = rand(0, TAU);
        const count = 4 + Math.floor(Math.random() * 4);
        let placed = 0;
        for (let i = 0; i < count; i++) {
          const a = base + (i / Math.max(1, count - 1) - 0.5) * span;
          const x = cx + Math.cos(a) * arcR;
          const y = cy + Math.sin(a) * arcR;
          if (x < 24 || x > FW - 24 || y < 24 || y > FH - 24) continue;
          if (G.sandbags.some((b) => Math.hypot(b.x - x, b.y - y) < 18)) continue;
          G.sandbags.push({ x, y, r: 12, hp: 30, max: 30, ang: a + Math.PI / 2, hit: 0 });
          placed++;
        }
        if (placed) return;
      }
    }

    function damageBag(b, dmg) {
      b.hp -= dmg;
      b.hit = 1;
      if (b.hp <= 0) {
        for (let i = 0; i < 7; i++) {
          particles.push({ kind: 'debris', x: b.x, y: b.y, vx: rand(-120, 120), vy: rand(-120, 120), life: rand(0.4, 0.8), max: 0.8, size: rand(2, 5), color: PAL.sandDark, rot: rand(0, TAU), vr: rand(-10, 10) });
        }
        addSmoke(b.x, b.y, 3, PAL.sandDark);
      }
    }

    // ---------- Waves ----------
    function startWave(n) {
      G.wave = n;
      G.waveState = 'active';
      G.queueT = 0;
      const isBoss = n % 5 === 0;
      const q = [];
      const inf = isBoss ? 4 + n : 5 + n * 2;
      const lt = isBoss ? Math.floor(n / 5) : n < 2 ? 0 : Math.min(6, Math.round(n * 0.6));
      const art = isBoss ? 0 : n >= 3 ? Math.min(3, 1 + Math.floor((n - 3) / 3)) : 0;
      let side = Math.floor(Math.random() * 4);
      for (let i = 0; i < inf; i++) {
        if (i % 3 === 0) side = Math.floor(Math.random() * 4);
        q.push({ type: 'inf', t: 1.4 + Math.floor(i / 3) * Math.max(2.0, 3.4 - n * 0.12) + (i % 3) * 0.28, side, off: Math.random() });
      }
      for (let j = 0; j < lt; j++) q.push({ type: 'lt', t: 3 + j * Math.max(3.5, 6.5 - n * 0.3), side: Math.floor(Math.random() * 4), off: Math.random() });
      for (let k = 0; k < art; k++) q.push({ type: 'art', t: 2.5 + k * 7, side: 0, off: 0 });
      q.sort((a, b) => a.t - b.t);
      G.queue = q;

      G.train = null;
      if (isBoss) {
        G.trackY = Math.floor(n / 5) % 2 === 1 ? 92 : FH - 92;
        G.sandbags = G.sandbags.filter((b) => Math.abs(b.y - G.trackY) > 50);
        const cars = [];
        const gunCars = 2 + Math.floor(n / 5);
        for (let i = 0; i < gunCars; i++) cars.push({ type: 'gun', hp: 150, max: 150, fireT: 1.5 + i * 0.6, turret: 0, dead: false, flash: 0 });
        cars.push({ type: 'loco', hp: 240, max: 240, fireT: 99, turret: 0, dead: false, flash: 0 });
        const L = cars.length * (TRAIN_CAR_W + TRAIN_GAP);
        G.train = { x: -L - 40, dir: 1, speed: 74, cars, smokeT: 0 };
        if (Math.abs(G.tank.y - G.trackY) < 60) G.tank.y = G.trackY < FH / 2 ? G.trackY + 90 : G.trackY - 90;
      } else {
        G.trackY = null;
      }
      if (n > 1) { addSandbagCluster(); addSandbagCluster(); }
      while (G.sandbags.length > 80) G.sandbags.shift();

      G.bannerText = isBoss ? `第 ${n} 波 · BOSS` : `第 ${n} 波`;
      G.bannerSub = isBoss ? '装甲列车来袭! 炮手集火车厢'
        : n === 1 ? '步兵冲锋 · 驾驶员碾压, 炮手开炮'
        : n === 2 ? '敌方轻坦 · 炮手按O举盾挡炮弹'
        : n === 3 ? '炮兵阵地出现 · 驾驶员躲开红圈!'
        : '敌军增援 · 坚守阵地';
      G.bannerT = 2.4;
      updateHud();
      playBugle(isBoss);
    }

    function spawnFromQueue(item) {
      let x, y;
      if (item.type === 'art') {
        let best = null, bestD = -1;
        for (let i = 0; i < 6; i++) {
          const s = Math.floor(Math.random() * 4);
          const px = s === 1 ? FW - 50 : s === 3 ? 50 : rand(80, FW - 80);
          const py = s === 0 ? 50 : s === 2 ? FH - 50 : rand(80, FH - 80);
          if (G.trackY !== null && Math.abs(py - G.trackY) < 60) continue;
          const d = Math.hypot(px - G.tank.x, py - G.tank.y);
          if (d > bestD) { bestD = d; best = { px, py }; }
        }
        if (!best) best = { px: 50, py: 50 };
        x = best.px; y = best.py;
        G.sandbags = G.sandbags.filter((b) => Math.hypot(b.x - x, b.y - y) > 44);
        addCallout('炮兵阵地!', x, y - 40, PAL.red, 1.3, 24);
      } else {
        const o = item.off * 0.8 + 0.1 + rand(-0.04, 0.04);
        if (item.side === 0) { x = o * FW; y = -22; }
        else if (item.side === 1) { x = FW + 22; y = o * FH; }
        else if (item.side === 2) { x = o * FW; y = FH + 22; }
        else { x = -22; y = o * FH; }
      }
      G.enemies.push(makeEnemy(item.type, x, y));
    }

    function makeEnemy(type, x, y) {
      const e = { type, x, y, kx: 0, ky: 0, ang: Math.atan2(G.tank.y - y, G.tank.x - x), hitFlash: 0, dead: false, seed: Math.random() * 100, hitByRam: false, hitByShell: false, spawnT: 0 };
      if (type === 'inf') Object.assign(e, { r: 8, hp: 20, max: 20, spd: 62 + G.wave * 3.5 + Math.random() * 14, state: 'run', armT: 0, side: Math.random() < 0.5 ? -1 : 1, sideT: 0 });
      else if (type === 'lt') Object.assign(e, { r: 19, hp: 100, max: 100, spd: 44 + G.wave * 2, turret: e.ang, fireT: 2.2 + Math.random() * 1.5, strafe: Math.random() < 0.5 ? -1 : 1, strafeT: rand(2, 4), tread: 0, recoil: 0 });
      else Object.assign(e, { r: 21, hp: 70, max: 70, turret: e.ang, fireT: 2.4, recoil: 0, spawnT: 0.8 });
      return e;
    }

    function waveCleared() {
      G.wavesCleared += 1;
      const t = G.tank;
      t.hp = Math.min(t.maxHp, t.hp + 15);
      G.train = null;
      ctx.reportScore(totalScore());
      updateHud();
      if (G.wavesCleared >= getTargetScore()) {
        victory();
        return;
      }
      G.waveState = 'clear';
      G.clearT = 2.8;
      G.bannerText = `第 ${G.wave} 波 肃清!`;
      G.bannerSub = '装甲 +15 · 下一波准备';
      G.bannerT = 2.4;
      playTone(523, 0.12, 'square', 0.12);
      ctx.setTimeout(() => playTone(784, 0.22, 'square', 0.12), 120);
    }

    function victory() {
      G.phase = 'over';
      G.won = true;
      G.overT = 0;
      G.bannerT = 0;
      ctx.reportScore(totalScore());
      ctx.reportState('won');
      updateHud();
      [523, 659, 784, 1046].forEach((f, i) => ctx.setTimeout(() => playTone(f, 0.28, 'square', 0.14), i * 150));
    }

    function tankDestroyed() {
      const t = G.tank;
      t.hp = 0;
      G.phase = 'dying';
      G.phaseT = 2.0;
      G.hitStop = 0.18;
      G.shake = 18;
      addStamp(t.x, t.y, 70);
      for (let i = 0; i < 3; i++) addStamp(t.x + rand(-30, 30), t.y + rand(-30, 30), 40);
      addSmoke(t.x, t.y, 14, PAL.ink);
      addCallout('坦克被击毁!', t.x, t.y - 60, PAL.red, 2, 36);
      boomSound(1.4);
      playTone(220, 0.8, 'sawtooth', 0.14, 50);
    }

    // ---------- FX ----------
    function addCallout(text, x, y, color = PAL.ink, dur = 1.1, size = 26) {
      const ex = callouts.find((co) => co.text === text && co.life > co.max * 0.5);
      if (ex) { ex.life = ex.max; ex.x = x; ex.y = y; return; }
      callouts.push({ text, x, y, color, life: dur, max: dur, size });
      if (callouts.length > 7) callouts.shift();
    }
    function addSmoke(x, y, n, color = PAL.ink) {
      for (let i = 0; i < n; i++) {
        particles.push({ kind: 'smoke', x: x + rand(-8, 8), y: y + rand(-8, 8), vx: rand(-30, 30), vy: rand(-40, 10), life: rand(0.6, 1.3), max: 1.3, size: rand(8, 18), color });
      }
    }
    function addSparks(x, y, n, color = PAL.ochreLight, spd = 220) {
      for (let i = 0; i < n; i++) {
        const a = rand(0, TAU), s = spd * rand(0.3, 1);
        particles.push({ kind: 'spark', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rand(0.2, 0.45), max: 0.45, size: rand(4, 9), color });
      }
    }
    function addStamp(x, y, r) {
      const n = 16;
      const pts = [];
      for (let i = 0; i < n; i++) pts.push(i % 2 ? rand(0.42, 0.62) : rand(0.85, 1.12));
      stamps.push({ x, y, r, pts, rot: rand(0, TAU), life: 0.55, max: 0.55 });
      craters.push({ x, y, r: r * 0.55, a: 1 });
      if (craters.length > 50) craters.shift();
      if (stamps.length > 30) stamps.shift();
      for (let i = 0; i < Math.round(r / 6); i++) {
        particles.push({ kind: 'debris', x, y, vx: rand(-1, 1) * r * 5, vy: rand(-1, 1) * r * 5, life: rand(0.35, 0.8), max: 0.8, size: rand(2, 5), color: PAL.ink, rot: rand(0, TAU), vr: rand(-12, 12) });
      }
      addSmoke(x, y, Math.round(r / 10), PAL.ink);
    }

    // ---------- Audio ----------
    function playTone(f, d, type, vol, slide) {
      try { ctx.audio.playTone(f, d, type, vol, slide); } catch (err) { /* audio optional */ }
    }
    function playNoise(d, vol, hp, lp) {
      try { ctx.audio.playNoise(d, vol, hp, lp); } catch (err) { /* audio optional */ }
    }
    function boomSound(k = 1) {
      playNoise(0.35 * k, Math.min(0.5, 0.3 * k), 40, 900);
      playTone(80, 0.35 * k, 'sine', 0.24, 32);
    }
    function playBugle(boss) {
      const seq = boss ? [392, 392, 523, 466] : [392, 523, 659];
      seq.forEach((f, i) => ctx.setTimeout(() => playTone(f, 0.16, 'square', 0.09, f * 1.01), i * 140));
    }

    // ---------- Player actions ----------
    function pressF() {
      const t = G.tank;
      if (t.v >= RAM_MIN) {
        if (t.ramCd <= 0) {
          t.ramT = 0.7;
          t.ramCd = 4;
          t.rammed.clear();
          t.v = Math.max(t.v, 200);
          G.shake = Math.max(G.shake, 5);
          addCallout('冲撞!', t.x, t.y - 50, DRIVER, 0.8, 30);
          playNoise(0.3, 0.3, 100, 2200);
          playTone(90, 0.35, 'sawtooth', 0.16, 210);
        } else if (t.fHintCd <= 0) {
          addCallout(`冲撞冷却 ${t.ramCd.toFixed(1)}s`, t.x, t.y + 60, DRIVER, 0.8, 17);
          t.fHintCd = 0.6;
        }
      } else if (Math.abs(t.v) > 8 && t.fHintCd <= 0) {
        addCallout('停稳=修理 · 全速=冲撞', t.x, t.y + 60, DRIVER, 1.1, 17);
        t.fHintCd = 1.0;
      }
    }

    function pressFire() {
      const t = G.tank;
      if (t.ammo !== 'loaded') {
        playTone(1500, 0.03, 'square', 0.07);
        if (t.hintCd <= 0) { addCallout('空膛! 按K装填', t.x, t.y - 74, GUNNER, 0.8, 18); t.hintCd = 0.7; }
        return;
      }
      const ap = t.ap;
      const ca = Math.cos(t.turret), sa = Math.sin(t.turret);
      const tipX = t.x + ca * 40, tipY = t.y + sa * 40;
      const spd = ap ? 720 : 640;
      shells.push({ x: tipX, y: tipY, vx: ca * spd + Math.cos(t.ang) * t.v * 0.3, vy: sa * spd + Math.sin(t.ang) * t.v * 0.3, life: 1.3, dmg: ap ? 125 : 55, ap, hitSet: new Set(), didHit: false });
      flashes.push({ x: tipX, y: tipY, ang: t.turret, life: 0.1, max: 0.1, size: ap ? 34 : 26 });
      // shell casing ejects to the right of the turret
      const px = -sa, py = ca;
      particles.push({ kind: 'casing', x: t.x + px * 10, y: t.y + py * 10, vx: px * rand(90, 140) - ca * 30, vy: py * rand(90, 140) - sa * 30, life: 2.6, max: 2.6, size: 6, rot: rand(0, TAU), vr: rand(-18, 18), color: PAL.ochre });
      addSmoke(tipX, tipY, 3, PAL.inkSoft);
      t.recoil = 1;
      t.ammo = 'reloading';
      t.ap = false;
      t.reload = { step: 0, t: -0.18, jam: 0, settle: 0, clean: true, marks: [] };
      G.stats.shots += 1;
      G.shake = Math.max(G.shake, ap ? 7 : 4.5);
      playNoise(0.22, 0.38, 80, 2200);
      playTone(ap ? 150 : 120, 0.26, 'square', 0.16, 40);
      if (ap) addCallout('穿甲弹!', tipX, tipY - 20, PAL.red, 0.7, 24);
    }

    function pressReload() {
      const t = G.tank;
      if (t.ammo === 'loaded') {
        if (t.hintCd <= 0) { addCallout('已装填 · I开火', t.x, t.y - 74, GUNNER, 0.7, 16); t.hintCd = 0.6; }
        return;
      }
      const r = t.reload;
      if (!r || r.jam > 0 || r.settle > 0 || r.t < 0) return;
      const p = r.t / RELOAD_CYCLE;
      const z = ZONES[r.step];
      const off = Math.abs(p - z.c);
      if (off <= z.p / 2) {
        r.marks.push('perfect');
        G.stats.beats += 1;
        playTone(1250 + r.step * 260, 0.07, 'triangle', 0.16, 1700 + r.step * 200);
        playNoise(0.03, 0.18, 2000, 7000);
        advanceReload();
      } else if (off <= z.w / 2) {
        r.marks.push('good');
        r.clean = false;
        r.settle = 0.2;
        playTone(760 + r.step * 160, 0.06, 'square', 0.11);
        playNoise(0.04, 0.14, 800, 4000);
      } else {
        r.clean = false;
        r.jam = 0.5;
        r.marks = r.marks.slice(0, r.step);
        playTone(170, 0.18, 'sawtooth', 0.15, 90);
        addCallout('卡壳!', t.x, t.y - 78, PAL.red, 0.7, 22);
        G.shake = Math.max(G.shake, 2.5);
      }
    }

    function advanceReload() {
      const t = G.tank;
      const r = t.reload;
      r.step += 1;
      r.t = 0;
      r.settle = 0;
      if (r.step >= 3) {
        t.ammo = 'loaded';
        t.ap = r.clean;
        t.reload = null;
        if (t.ap) {
          G.stats.perfect += 1;
          addCallout('完美装填! 穿甲弹', t.x, t.y - 80, PAL.red, 1.1, 24);
          [1046, 1318, 1568].forEach((f, i) => ctx.setTimeout(() => playTone(f, 0.08, 'triangle', 0.12), i * 50));
        } else {
          playTone(520, 0.08, 'square', 0.1, 640);
        }
      }
    }

    function pressShield() {
      const t = G.tank;
      if (t.shieldCd > 0) {
        if (t.hintCd <= 0) { addCallout(`护盾冷却 ${t.shieldCd.toFixed(1)}s`, t.x, t.y - 74, GUNNER, 0.7, 16); t.hintCd = 0.6; }
        return;
      }
      t.shieldT = 1.2;
      t.shieldAge = 0;
      t.shieldCd = 6;
      playTone(300, 0.3, 'triangle', 0.14, 900);
      playNoise(0.12, 0.1, 1500, 6000);
    }

    // ---------- Combat ----------
    function damageTank(dmg) {
      if (G.phase !== 'play') return;
      const t = G.tank;
      t.hp -= dmg;
      t.hitFlash = 1;
      G.stats.dmgTaken += dmg;
      G.shake = Math.max(G.shake, 4 + dmg * 0.35);
      G.hurtFlash = Math.min(0.6, 0.25 + dmg * 0.015);
      playTone(150, 0.12, 'square', 0.14, 70);
      playNoise(0.1, 0.2, 200, 2000);
      if (t.hp <= 0) tankDestroyed();
    }

    function damageEnemy(e, dmg, cause) {
      if (e.dead) return;
      e.hp -= dmg;
      e.hitFlash = 1;
      if (cause === 'ram') e.hitByRam = true;
      if (cause === 'shell') e.hitByShell = true;
      if (e.hp <= 0) killEnemy(e, cause);
    }

    function killEnemy(e, cause) {
      e.dead = true;
      G.kills += 1;
      if (e.type === 'inf') {
        addStamp(e.x, e.y, 18);
        if (cause === 'crush') {
          G.stats.crush += 1;
          addCallout('碾压!', e.x, e.y - 24, DRIVER, 0.7, 22);
          playNoise(0.1, 0.22, 300, 3000);
          playTone(200, 0.1, 'square', 0.1, 80);
        } else if (cause === 'artillery') {
          addCallout('敌炮误伤!', e.x, e.y - 24, PAL.ink, 0.8, 18);
        }
      } else {
        addStamp(e.x, e.y, e.type === 'lt' ? 52 : 48);
        craters.push({ x: e.x, y: e.y, r: 22, a: 1.4, wreck: true, ang: e.ang });
        G.hitStop = Math.max(G.hitStop, 0.06);
        G.shake = Math.max(G.shake, 9);
        boomSound(1.1);
        addCallout(e.type === 'lt' ? '击毁坦克!' : '端掉炮兵!', e.x, e.y - 36, PAL.red, 1.1, 28);
      }
      if (e.hitByRam && e.hitByShell) {
        G.stats.combos += 1;
        addCallout('配合击杀!', e.x, e.y - 62, PAL.ochre, 1.2, 30);
        playTone(880, 0.1, 'square', 0.1, 1320);
      }
      ctx.reportScore(totalScore());
      updateHud();
    }

    function killTrainCar(car, cx, cy) {
      car.dead = true;
      G.kills += 1;
      addStamp(cx, cy, 66);
      addStamp(cx + rand(-40, 40), cy + rand(-10, 10), 40);
      G.hitStop = Math.max(G.hitStop, 0.08);
      G.shake = Math.max(G.shake, 12);
      boomSound(1.4);
      const allDead = G.train.cars.every((k) => k.dead);
      addCallout(allDead ? '装甲列车覆灭!' : '车厢击毁!', cx, cy + (cy < FH / 2 ? 60 : -60), PAL.red, allDead ? 1.8 : 1.1, allDead ? 38 : 28);
      if (allDead) G.hitStop = 0.16;
      ctx.reportScore(totalScore());
      updateHud();
    }

    function explodeAt(x, y, radius, splashDmg, exclude, shell) {
      addStamp(x, y, radius);
      for (const e of G.enemies) {
        if (e.dead || (exclude && exclude.has(e))) continue;
        const d = Math.hypot(e.x - x, e.y - y);
        if (d < radius + e.r) {
          if (shell) shell.didHit = true;
          damageEnemy(e, splashDmg * (e.type === 'inf' ? 1 : 0.5), 'shell');
        }
      }
      for (const b of G.sandbags) {
        if (b.hp > 0 && Math.hypot(b.x - x, b.y - y) < radius + b.r) damageBag(b, 30);
      }
      boomSound(radius / 40);
      G.shake = Math.max(G.shake, radius / 7);
    }

    function trainCarCenter(i) {
      return G.train.x + i * (TRAIN_CAR_W + TRAIN_GAP) + TRAIN_CAR_W / 2;
    }

    function shieldCovers(x, y) {
      const t = G.tank;
      if (t.shieldT <= 0) return false;
      const a = Math.atan2(y - t.y, x - t.x);
      return Math.abs(angDiff(a, t.turret)) < SHIELD_HALF;
    }

    // ---------- Simulation ----------
    function updateTank(h) {
      const t = G.tank;
      const fwd = held.has('KeyW'), back = held.has('KeyS');
      const left = held.has('KeyA'), right = held.has('KeyD');
      if (t.ramT > 0) {
        t.ramT -= h;
        t.v = approach(t.v, RAM_SPEED, 900 * h);
      } else {
        if (fwd && !back) t.v += (t.v < 0 ? 520 : 280) * h;
        else if (back && !fwd) t.v -= (t.v > 0 ? 520 : 260) * h;
        else t.v = approach(t.v, 0, 330 * h);
        if (t.v > MAX_FWD) t.v = Math.max(MAX_FWD, t.v - 420 * h);
        if (t.v < -MAX_REV) t.v = -MAX_REV;
      }
      const turn = 2.3 * (t.ramT > 0 ? 0.35 : 1);
      if (left && !right) t.ang -= turn * h;
      if (right && !left) t.ang += turn * h;
      const ca = Math.cos(t.ang), sa = Math.sin(t.ang);
      t.x += ca * t.v * h;
      t.y += sa * t.v * h;
      G.stats.dist += Math.abs(t.v) * h;
      t.treadPhase += t.v * h;
      t.treadAcc += Math.abs(t.v) * h + (left || right ? 20 * h : 0);
      if (t.treadAcc > 11) {
        t.treadAcc = 0;
        treads.push({ x: t.x, y: t.y, ang: t.ang, a: 1 });
        if (treads.length > 260) treads.shift();
      }
      // bounds
      if (t.x < t.r) { t.x = t.r; t.v *= 0.5; }
      if (t.x > FW - t.r) { t.x = FW - t.r; t.v *= 0.5; }
      if (t.y < t.r) { t.y = t.r; t.v *= 0.5; }
      if (t.y > FH - t.r) { t.y = FH - t.r; t.v *= 0.5; }
      // sandbags
      for (const b of G.sandbags) {
        if (b.hp <= 0) continue;
        const dx = t.x - b.x, dy = t.y - b.y;
        const d = Math.hypot(dx, dy) || 0.001;
        const minD = t.r + b.r - 4;
        if (d < minD) {
          if (t.ramT > 0 || Math.abs(t.v) > 135) {
            damageBag(b, t.ramT > 0 ? 99 : 12);
            if (b.hp <= 0 && t.ramT > 0) addCallout('冲破!', b.x, b.y - 20, DRIVER, 0.6, 18);
          }
          if (b.hp > 0) {
            t.x += (dx / d) * (minD - d);
            t.y += (dy / d) * (minD - d);
            t.v *= 0.97;
          }
        }
      }
      // repair / timers
      if (Math.abs(t.v) < 8 && !fwd && !back) t.stillT += h; else t.stillT = 0;
      t.repairing = held.has('KeyF') && t.stillT >= 0.5 && t.hp < t.maxHp;
      if (t.repairing) {
        const add = Math.min(t.maxHp - t.hp, 8 * h);
        t.hp += add;
        G.stats.repaired += add;
        t.repairTick -= h;
        if (t.repairTick <= 0) {
          t.repairTick = 0.22;
          playTone(1700 + Math.random() * 300, 0.03, 'square', 0.05);
          addSparks(t.x + rand(-18, 18), t.y + rand(-14, 14), 3, PAL.ochreLight, 120);
        }
      }
      t.ramCd = Math.max(0, t.ramCd - h);
      t.crashCd = Math.max(0, t.crashCd - h);
      t.hintCd = Math.max(0, t.hintCd - h);
      t.fHintCd = Math.max(0, t.fHintCd - h);
      t.recoil = Math.max(0, t.recoil - h * 5);
      t.hitFlash = Math.max(0, t.hitFlash - h * 4);
      if (t.shieldT > 0) { t.shieldT -= h; t.shieldAge += h; }
      t.shieldCd = Math.max(0, t.shieldCd - h);

      // turret (gunner) — stabilized, independent from hull
      const tl = held.has('ArrowLeft'), tr = held.has('ArrowRight');
      if (tl !== tr) {
        t.spinHeld += h;
        const spd = 1.7 + Math.min(1, t.spinHeld / 0.35) * 1.9;
        t.turret += (tr ? 1 : -1) * spd * h;
      } else {
        t.spinHeld = 0;
      }
      // reload QTE cursor
      const r = t.reload;
      if (t.ammo === 'reloading' && r) {
        if (r.jam > 0) {
          r.jam -= h;
          if (r.jam <= 0) r.t = 0;
        } else if (r.settle > 0) {
          r.settle -= h;
          if (r.settle <= 0) advanceReload();
        } else {
          r.t += h;
          if (r.t > RELOAD_CYCLE) r.t -= RELOAD_CYCLE;
        }
      }
    }

    function updateEnemies(h) {
      const t = G.tank;
      const playing = G.phase === 'play';
      for (const e of G.enemies) {
        if (e.dead) continue;
        e.hitFlash = Math.max(0, e.hitFlash - h * 5);
        e.x += e.kx * h; e.y += e.ky * h;
        const kd = Math.exp(-6 * h);
        e.kx *= kd; e.ky *= kd;
        const dx = t.x - e.x, dy = t.y - e.y;
        const d = Math.hypot(dx, dy) || 0.001;
        if (e.type === 'inf') {
          if (e.state === 'run') {
            let a = Math.atan2(dy, dx) + Math.sin(G.time * 3 + e.seed) * 0.25;
            if (e.sideT > 0) { e.sideT -= h; a += e.side * 1.2; }
            e.ang = a;
            e.x += Math.cos(a) * e.spd * h;
            e.y += Math.sin(a) * e.spd * h;
            if (playing && d < t.r + 24) { e.state = 'arm'; e.armT = 0.75; }
          } else {
            e.armT -= h;
            if (d > t.r + 10) { e.x += (dx / d) * 30 * h; e.y += (dy / d) * 30 * h; }
            if (e.armT <= 0) { sapperExplode(e); continue; }
          }
        } else if (e.type === 'lt') {
          const ux = dx / d, uy = dy / d;
          let mx, my;
          if (d > 300) { mx = ux; my = uy; }
          else if (d < 190) { mx = -ux; my = -uy; }
          else { mx = -uy * e.strafe * 0.9 + ux * 0.1; my = ux * e.strafe * 0.9 + uy * 0.1; }
          if (e.x < 60) mx += 1.2; if (e.x > FW - 60) mx -= 1.2;
          if (e.y < 60) my += 1.2; if (e.y > FH - 60) my -= 1.2;
          const want = Math.atan2(my, mx);
          e.ang = approachAng(e.ang, want, 2.2 * h);
          const align = Math.max(0, Math.cos(angDiff(want, e.ang)));
          e.x += Math.cos(e.ang) * e.spd * align * h;
          e.y += Math.sin(e.ang) * e.spd * align * h;
          e.tread += e.spd * align * h;
          e.strafeT -= h;
          if (e.strafeT <= 0) { e.strafe *= -1; e.strafeT = rand(2, 4); }
          const aim = Math.atan2(dy, dx);
          e.turret = approachAng(e.turret, aim, 1.7 * h);
          e.recoil = Math.max(0, e.recoil - h * 4);
          e.fireT -= h;
          const inField = e.x > 0 && e.x < FW && e.y > 0 && e.y < FH;
          if (e.fireT <= 0 && playing && inField && Math.abs(angDiff(e.turret, aim)) < 0.22) {
            const ca = Math.cos(e.turret), sa = Math.sin(e.turret);
            bullets.push({ x: e.x + ca * 28, y: e.y + sa * 28, vx: ca * 290, vy: sa * 290, dmg: 11, life: 3, friendly: false, big: false });
            flashes.push({ x: e.x + ca * 28, y: e.y + sa * 28, ang: e.turret, life: 0.08, max: 0.08, size: 16 });
            e.recoil = 1;
            e.fireT = Math.max(1.5, 3.0 - G.wave * 0.1) + Math.random() * 1.2;
            playTone(220, 0.12, 'square', 0.07, 90);
            playNoise(0.08, 0.12, 300, 2500);
          }
          if (e.fireT < 0) e.fireT = 0;
        } else if (e.type === 'art') {
          if (e.spawnT > 0) { e.spawnT -= h; continue; }
          e.turret = approachAng(e.turret, Math.atan2(dy, dx), 1.2 * h);
          e.recoil = Math.max(0, e.recoil - h * 2);
          e.fireT -= h;
          if (e.fireT <= 0 && playing) {
            e.fireT = Math.max(2.4, 4.4 - G.wave * 0.12) + Math.random();
            e.recoil = 1;
            const lead = 0.9;
            const tx = clamp(t.x + Math.cos(t.ang) * t.v * lead + rand(-30, 30), 30, FW - 30);
            const ty = clamp(t.y + Math.sin(t.ang) * t.v * lead + rand(-30, 30), 30, FH - 30);
            strikes.push({ x: tx, y: ty, r: 64, t: 1.6, max: 1.6, whistled: false });
            flashes.push({ x: e.x + Math.cos(e.turret) * 34, y: e.y + Math.sin(e.turret) * 34, ang: e.turret, life: 0.12, max: 0.12, size: 26 });
            playNoise(0.25, 0.2, 60, 700);
            playTone(70, 0.3, 'sine', 0.16, 40);
          }
        }
        // sandbag avoidance
        if (e.type !== 'art') {
          for (const b of G.sandbags) {
            if (b.hp <= 0) continue;
            const bx = e.x - b.x, by = e.y - b.y;
            const bd = Math.hypot(bx, by) || 0.001;
            const minD = e.r + b.r - 2;
            if (bd < minD) {
              e.x += (bx / bd) * (minD - bd);
              e.y += (by / bd) * (minD - bd);
              if (e.type === 'inf' && e.sideT <= 0) {
                e.sideT = 0.6;
                e.side = (dx * by - dy * bx) > 0 ? 1 : -1;
              }
            }
          }
          e.x = clamp(e.x, -40, FW + 40);
          e.y = clamp(e.y, -40, FH + 40);
        }
        // contact with the tank
        if (!playing) continue;
        const cd = Math.hypot(t.x - e.x, t.y - e.y) || 0.001;
        const minD = t.r + e.r;
        if (cd < minD) {
          const nx = (e.x - t.x) / cd, ny = (e.y - t.y) / cd;
          if (e.type === 'inf') {
            if (Math.abs(t.v) > 45 || t.ramT > 0) { killEnemy(e, 'crush'); continue; }
            e.x = t.x + nx * minD; e.y = t.y + ny * minD;
          } else {
            if (t.ramT > 0 && !t.rammed.has(e)) {
              t.rammed.add(e);
              G.stats.ramHits += 1;
              e.kx = Math.cos(t.ang) * 280; e.ky = Math.sin(t.ang) * 280;
              G.hitStop = Math.max(G.hitStop, 0.07);
              G.shake = Math.max(G.shake, 10);
              addCallout('冲撞命中!', e.x, e.y - 34, DRIVER, 0.9, 26);
              playNoise(0.2, 0.35, 80, 1500);
              playTone(110, 0.2, 'square', 0.16, 50);
              addSparks(e.x - nx * e.r, e.y - ny * e.r, 14, PAL.ochreLight, 260);
              damageEnemy(e, e.type === 'art' ? 999 : 70, 'ram');
              t.ramT = Math.min(t.ramT, 0.15);
              t.v *= 0.6;
              if (e.dead) continue;
            }
            const overlap = minD - cd;
            if (e.type === 'art') { t.x -= nx * overlap; t.y -= ny * overlap; }
            else { t.x -= nx * overlap * 0.45; t.y -= ny * overlap * 0.45; e.x += nx * overlap * 0.55; e.y += ny * overlap * 0.55; }
            if (t.ramT <= 0) t.v *= 0.92;
          }
        }
      }
      // enemy separation
      const list = G.enemies;
      for (let i = 0; i < list.length; i++) {
        const a = list[i];
        if (a.dead) continue;
        for (let j = i + 1; j < list.length; j++) {
          const b = list[j];
          if (b.dead) continue;
          const dx = b.x - a.x, dy = b.y - a.y;
          const minD = a.r + b.r;
          if (Math.abs(dx) > minD || Math.abs(dy) > minD) continue;
          const d = Math.hypot(dx, dy) || 0.001;
          if (d < minD) {
            const o = (minD - d) / d;
            const wa = a.type === 'art' ? 0 : b.type === 'art' ? 1 : 0.5;
            a.x -= dx * o * wa; a.y -= dy * o * wa;
            b.x += dx * o * (1 - wa); b.y += dy * o * (1 - wa);
          }
        }
      }
    }

    function sapperExplode(e) {
      e.dead = true;
      const t = G.tank;
      const d = Math.hypot(t.x - e.x, t.y - e.y);
      addStamp(e.x, e.y, 34);
      boomSound(0.8);
      if (G.phase === 'play' && d < t.r + 34) {
        if (shieldCovers(e.x, e.y)) {
          G.stats.blocks += 1;
          addCallout('护盾格挡!', e.x, e.y - 26, GUNNER, 0.9, 24);
          playTone(1100, 0.1, 'triangle', 0.18, 600);
        } else {
          damageTank(12);
          addCallout('炸药包!', t.x, t.y - 40, PAL.red, 0.8, 22);
        }
      }
      for (const o of G.enemies) {
        if (!o.dead && o !== e && o.type === 'inf' && Math.hypot(o.x - e.x, o.y - e.y) < 40) damageEnemy(o, 25, 'blast');
      }
      for (const b of G.sandbags) if (b.hp > 0 && Math.hypot(b.x - e.x, b.y - e.y) < 46) damageBag(b, 30);
    }

    function updateTrain(h) {
      const tr = G.train;
      if (!tr) return;
      const t = G.tank;
      const n = tr.cars.length;
      const L = n * (TRAIN_CAR_W + TRAIN_GAP);
      const alive = tr.cars.filter((k) => !k.dead).length;
      if (alive === 0) return;
      const spd = tr.speed * (0.7 + 0.3 * (alive / n));
      tr.x += tr.dir * spd * h;
      if (tr.dir > 0 && tr.x > FW + 60) { tr.dir = -1; addCallout('列车折返!', FW / 2, G.trackY + (G.trackY < FH / 2 ? 70 : -70), PAL.ink, 1, 22); }
      if (tr.dir < 0 && tr.x + L < -60) { tr.dir = 1; addCallout('列车折返!', FW / 2, G.trackY + (G.trackY < FH / 2 ? 70 : -70), PAL.ink, 1, 22); }
      const ty = G.trackY;
      tr.smokeT -= h;
      for (let i = 0; i < n; i++) {
        const car = tr.cars[i];
        const cx = trainCarCenter(i);
        car.flash = Math.max(0, car.flash - h * 5);
        if (car.type === 'loco' && !car.dead && tr.smokeT <= 0 && cx > -60 && cx < FW + 60) {
          particles.push({ kind: 'smoke', x: cx + 30, y: ty - 6, vx: -tr.dir * 40 + rand(-10, 10), vy: rand(-30, -10), life: 1.4, max: 1.4, size: rand(12, 20), color: PAL.ink });
        }
        if (car.dead) {
          if (Math.random() < h * 6) particles.push({ kind: 'smoke', x: cx + rand(-40, 40), y: ty, vx: rand(-15, 15), vy: rand(-40, -15), life: 1.2, max: 1.2, size: rand(10, 18), color: PAL.inkSoft });
        } else if (car.type === 'gun') {
          const aim = Math.atan2(t.y - ty, t.x - cx);
          car.turret = approachAng(car.turret, aim, 1.8 * h);
          car.fireT -= h;
          if (car.fireT <= 0 && cx > 20 && cx < FW - 20 && G.phase === 'play') {
            const ca = Math.cos(car.turret), sa = Math.sin(car.turret);
            bullets.push({ x: cx + ca * 30, y: ty + sa * 30, vx: ca * 260, vy: sa * 260, dmg: 10, life: 3.4, friendly: false, big: true });
            flashes.push({ x: cx + ca * 30, y: ty + sa * 30, ang: car.turret, life: 0.08, max: 0.08, size: 20 });
            car.fireT = 1.9 + Math.random() * 1.2;
            playTone(180, 0.14, 'square', 0.08, 70);
          }
          if (car.fireT < 0) car.fireT = 0;
        }
        // tank collision with car rectangle
        const hx = TRAIN_CAR_W / 2, hy = TRAIN_CAR_H / 2;
        const px = clamp(t.x, cx - hx, cx + hx), py = clamp(t.y, ty - hy, ty + hy);
        let ddx = t.x - px, ddy = t.y - py;
        let dd = Math.hypot(ddx, ddy);
        if (dd < t.r && G.phase === 'play') {
          if (dd < 0.001) { ddx = 0; ddy = t.y < ty ? -1 : 1; dd = 1; }
          const push = t.r - Math.hypot(t.x - px, t.y - py);
          t.x += (ddx / dd) * push;
          t.y += (ddy / dd) * push;
          if (t.crashCd <= 0) {
            t.crashCd = 0.8;
            damageTank(8);
            addCallout(t.ramT > 0 ? '撞不动!' : '小心列车!', t.x, t.y - 50, PAL.red, 0.8, 24);
            t.v *= -0.3;
            t.ramT = 0;
          }
        }
        // the train flattens any infantry on the rails
        if (!car.dead) {
          for (const e of G.enemies) {
            if (!e.dead && e.type === 'inf' && Math.abs(e.x - cx) < hx && Math.abs(e.y - ty) < hy) {
              e.dead = true;
              addStamp(e.x, e.y, 14);
            }
          }
        }
      }
      if (tr.smokeT <= 0) tr.smokeT = 0.12;
    }

    function updateShells(h) {
      for (const s of shells) {
        if (s.done) continue;
        s.x += s.vx * h; s.y += s.vy * h;
        s.life -= h;
        if (Math.random() < h * 30) particles.push({ kind: 'smoke', x: s.x, y: s.y, vx: 0, vy: 0, life: 0.35, max: 0.35, size: 4, color: PAL.inkSoft });
        if (s.x < -30 || s.x > FW + 30 || s.y < -30 || s.y > FH + 30) { finishShell(s); continue; }
        // sandbags
        for (const b of G.sandbags) {
          if (b.hp <= 0) continue;
          if (Math.hypot(b.x - s.x, b.y - s.y) < b.r + 3) {
            if (s.ap) { damageBag(b, 99); }
            else { explodeAt(s.x, s.y, 36, 30, null, s); finishShell(s); break; }
          }
        }
        if (s.done) continue;
        // enemies
        for (const e of G.enemies) {
          if (e.dead || s.hitSet.has(e)) continue;
          if (e.type === 'art' && e.spawnT > 0) continue;
          if (Math.hypot(e.x - s.x, e.y - s.y) < e.r + 4) {
            s.hitSet.add(e);
            s.didHit = true;
            addSparks(s.x, s.y, 8, PAL.ochreLight, 200);
            damageEnemy(e, s.dmg, 'shell');
            if (!s.ap) { explodeAt(s.x, s.y, 36, 30, s.hitSet, s); finishShell(s); break; }
            else addStamp(s.x, s.y, 26);
          }
        }
        if (s.done) continue;
        // train cars
        if (G.train && G.trackY !== null) {
          for (let i = 0; i < G.train.cars.length; i++) {
            const car = G.train.cars[i];
            if (car.dead || s.hitSet.has(car)) continue;
            const cx = trainCarCenter(i);
            if (Math.abs(s.x - cx) < TRAIN_CAR_W / 2 + 3 && Math.abs(s.y - G.trackY) < TRAIN_CAR_H / 2 + 3) {
              s.hitSet.add(car);
              s.didHit = true;
              car.hp -= s.dmg;
              car.flash = 1;
              addSparks(s.x, s.y, 10, PAL.ochreLight, 220);
              if (car.hp <= 0) killTrainCar(car, cx, G.trackY);
              if (!s.ap) { explodeAt(s.x, s.y, 36, 30, null, s); finishShell(s); break; }
              else addStamp(s.x, s.y, 30);
            }
          }
        }
        if (s.done) continue;
        if (s.life <= 0) { explodeAt(s.x, s.y, s.ap ? 54 : 36, 30, s.hitSet, s); finishShell(s); }
      }
      shells = shells.filter((s) => !s.done);
    }
    function finishShell(s) {
      if (s.done) return;
      s.done = true;
      if (s.didHit) G.stats.hits += 1;
    }

    function updateBullets(h) {
      const t = G.tank;
      for (const b of bullets) {
        if (b.done) continue;
        b.x += b.vx * h; b.y += b.vy * h;
        b.life -= h;
        if (b.life <= 0 || b.x < -50 || b.x > FW + 50 || b.y < -50 || b.y > FH + 50) { b.done = true; continue; }
        for (const sb of G.sandbags) {
          if (sb.hp > 0 && Math.hypot(sb.x - b.x, sb.y - b.y) < sb.r + 3) {
            damageBag(sb, 15);
            addSparks(b.x, b.y, 5, PAL.sandDark, 120);
            b.done = true;
            break;
          }
        }
        if (b.done) continue;
        if (b.friendly) {
          for (const e of G.enemies) {
            if (!e.dead && Math.hypot(e.x - b.x, e.y - b.y) < e.r + 4) {
              damageEnemy(e, 45, 'shell');
              addStamp(b.x, b.y, 22);
              b.done = true;
              break;
            }
          }
          if (!b.done && G.train && G.trackY !== null) {
            G.train.cars.forEach((car, i) => {
              if (b.done || car.dead) return;
              const cx = trainCarCenter(i);
              if (Math.abs(b.x - cx) < TRAIN_CAR_W / 2 && Math.abs(b.y - G.trackY) < TRAIN_CAR_H / 2) {
                car.hp -= 45; car.flash = 1; b.done = true;
                addStamp(b.x, b.y, 22);
                if (car.hp <= 0) killTrainCar(car, cx, G.trackY);
              }
            });
          }
          continue;
        }
        if (G.phase !== 'play') continue;
        const d = Math.hypot(t.x - b.x, t.y - b.y);
        if (d < SHIELD_R && shieldCovers(b.x, b.y)) {
          G.stats.blocks += 1;
          if (t.shieldAge < 0.35) {
            // perfect-timed shield reflects the shot
            G.stats.reflects += 1;
            const a = Math.atan2(b.y - t.y, b.x - t.x);
            const sp = Math.hypot(b.vx, b.vy) * 1.4;
            b.vx = Math.cos(a) * sp; b.vy = Math.sin(a) * sp;
            b.friendly = true;
            b.life = 2;
            addCallout('完美反弹!', b.x, b.y - 24, GUNNER, 0.9, 26);
            playTone(1500, 0.12, 'triangle', 0.2, 2400);
          } else {
            b.done = true;
            addCallout('格挡!', b.x, b.y - 20, GUNNER, 0.6, 20);
            playTone(1100, 0.08, 'triangle', 0.18, 600);
          }
          addSparks(b.x, b.y, 10, PAL.ochreLight, 200);
          playNoise(0.05, 0.15, 2000, 8000);
          continue;
        }
        if (d < t.r + 3) {
          b.done = true;
          addSparks(b.x, b.y, 8, PAL.red, 180);
          damageTank(b.dmg);
        }
      }
      bullets = bullets.filter((b) => !b.done);
    }

    function updateStrikes(h) {
      const t = G.tank;
      for (const s of strikes) {
        s.t -= h;
        if (!s.whistled && s.t < 0.75) {
          s.whistled = true;
          playTone(1500, 0.7, 'sine', 0.05, 420);
        }
        if (s.t <= 0) {
          s.done = true;
          addStamp(s.x, s.y, s.r);
          boomSound(1.5);
          G.shake = Math.max(G.shake, 10);
          const d = Math.hypot(t.x - s.x, t.y - s.y);
          if (d < s.r + t.r * 0.5 && G.phase === 'play') {
            damageTank(Math.round(24 * (1 - 0.4 * Math.min(1, d / s.r))));
            addCallout('炮击命中!', t.x, t.y - 50, PAL.red, 0.9, 24);
          }
          for (const e of G.enemies) {
            if (e.dead || e.type === 'art') continue;
            if (Math.hypot(e.x - s.x, e.y - s.y) < s.r + e.r) damageEnemy(e, e.type === 'inf' ? 99 : 40, 'artillery');
          }
          for (const b of G.sandbags) if (b.hp > 0 && Math.hypot(b.x - s.x, b.y - s.y) < s.r) damageBag(b, 40);
        }
      }
      strikes = strikes.filter((s) => !s.done);
    }

    function step(h) {
      if (G.phase === 'over') return;
      G.time += h;
      if (G.phase === 'play') updateTank(h);
      updateEnemies(h);
      updateTrain(h);
      updateShells(h);
      updateBullets(h);
      updateStrikes(h);
      G.enemies = G.enemies.filter((e) => !e.dead);
      G.sandbags = G.sandbags.filter((b) => b.hp > 0);
      if (G.phase === 'play') {
        if (G.waveState === 'active') {
          G.queueT += h;
          while (G.queue.length && G.queue[0].t <= G.queueT) spawnFromQueue(G.queue.shift());
          const trainAlive = G.train && G.train.cars.some((k) => !k.dead);
          if (!G.queue.length && !G.enemies.length && !trainAlive) waveCleared();
        } else if (G.waveState === 'clear') {
          G.clearT -= h;
          if (G.clearT <= 0) startWave(G.wave + 1);
        }
      } else if (G.phase === 'dying') {
        G.phaseT -= h;
        if (Math.random() < h * 5) addStamp(G.tank.x + rand(-26, 26), G.tank.y + rand(-26, 26), rand(18, 34));
        if (G.phaseT <= 0) {
          G.phase = 'over';
          G.won = false;
          G.overT = 0;
          ctx.reportScore(totalScore());
          ctx.reportState('gameover');
          [392, 330, 262].forEach((f, i) => ctx.setTimeout(() => playTone(f, 0.35, 'triangle', 0.13), i * 220));
        }
      }
    }

    function updateVisuals(dt) {
      for (const p of particles) {
        p.life -= dt;
        p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.kind === 'casing') {
          const k = Math.exp(-dt * 5);
          p.vx *= k; p.vy *= k; p.rot += p.vr * dt; p.vr *= k;
        } else if (p.kind === 'debris') {
          const k = Math.exp(-dt * 4);
          p.vx *= k; p.vy *= k; p.rot += p.vr * dt;
        } else if (p.kind === 'smoke') {
          p.size += dt * 14;
          p.vx *= Math.exp(-dt * 1.5); p.vy *= Math.exp(-dt * 1.5);
        } else {
          p.vx *= Math.exp(-dt * 3); p.vy *= Math.exp(-dt * 3);
        }
      }
      particles = particles.filter((p) => p.life > 0);
      if (particles.length > 500) particles.splice(0, particles.length - 500);
      for (const s of stamps) s.life -= dt;
      stamps = stamps.filter((s) => s.life > 0);
      for (const f of flashes) f.life -= dt;
      flashes = flashes.filter((f) => f.life > 0);
      for (const co of callouts) co.life -= dt;
      callouts = callouts.filter((co) => co.life > 0);
      for (const tr of treads) tr.a -= dt / 12;
      treads = treads.filter((tr) => tr.a > 0);
      for (const cr of craters) cr.a -= dt / 45;
      craters = craters.filter((cr) => cr.a > 0);
      for (const b of G.sandbags) b.hit = Math.max(0, b.hit - dt * 5);
      G.shake *= Math.exp(-dt * 9);
      if (G.shake < 0.1) G.shake = 0;
      G.hurtFlash = Math.max(0, G.hurtFlash - dt * 1.6);
      G.bannerT = Math.max(0, G.bannerT - dt);
      if (G.phase === 'over') G.overT += dt;
      if (introCard > 0) introCard -= dt;
    }

    function engineSound(dt) {
      if (G.phase !== 'play') return;
      G.engineT -= dt;
      if (G.engineT > 0) return;
      const t = G.tank;
      const sp = Math.min(1.9, Math.abs(t.v) / MAX_FWD);
      const f = 40 + sp * 52 + (t.ramT > 0 ? 35 : 0);
      playTone(f, 0.15, 'sawtooth', 0.016 + sp * 0.022, f * 1.05);
      G.engineT = 0.13 - Math.min(1, sp) * 0.04;
    }

    function update(dt) {
      dt = Math.min(0.05, Math.max(0, dt || 0));
      if (!G) return;
      updateVisuals(dt);
      if (G.hitStop > 0) { G.hitStop -= dt; return; }
      acc += dt;
      let n = 0;
      while (acc >= STEP && n < 8) { step(STEP); acc -= STEP; n++; }
      if (n >= 8) acc = 0;
      engineSound(dt);
    }

    // ---------- Rendering: world ----------
    function printShape(pathFn, fill, stroke, lw, plate) {
      if (plate) {
        c.save();
        c.globalCompositeOperation = 'multiply';
        c.globalAlpha *= 0.55;
        c.translate(2.4, 1.8);
        pathFn();
        c.fillStyle = plate;
        c.fill();
        c.restore();
      }
      pathFn();
      c.fillStyle = fill;
      c.fill();
      if (stroke) {
        c.save();
        c.translate(-0.7, -0.5);
        pathFn();
        c.strokeStyle = stroke;
        c.lineWidth = lw;
        c.stroke();
        c.restore();
      }
    }

    function drawDecals() {
      for (const tr of treads) {
        c.save();
        c.translate(tr.x, tr.y);
        c.rotate(tr.ang);
        c.globalAlpha = tr.a * 0.28;
        c.fillStyle = PAL.ink;
        c.fillRect(-3, -21, 6, 5);
        c.fillRect(-3, 16, 6, 5);
        c.restore();
      }
      for (const cr of craters) {
        c.save();
        c.globalAlpha = Math.min(1, cr.a) * 0.6;
        c.translate(cr.x, cr.y);
        if (cr.wreck) {
          c.rotate(cr.ang || 0);
          c.fillStyle = PAT.inkDense;
          rrPath(c, -20, -14, 40, 28, 4); c.fill();
          c.strokeStyle = PAL.ink; c.lineWidth = 2; c.stroke();
        } else {
          c.beginPath(); c.arc(0, 0, cr.r, 0, TAU);
          c.fillStyle = PAT.ink; c.fill();
          c.beginPath(); c.arc(0, 0, cr.r * 0.45, 0, TAU);
          c.fillStyle = 'rgba(29,27,22,0.5)'; c.fill();
        }
        c.restore();
      }
    }

    function drawTrack() {
      if (G.trackY === null) return;
      const y = G.trackY;
      c.save();
      c.fillStyle = 'rgba(29,27,22,0.12)';
      c.fillRect(0, y - 30, FW, 60);
      c.fillStyle = PAL.inkSoft;
      for (let x = 6; x < FW; x += 22) c.fillRect(x, y - 24, 9, 48);
      c.strokeStyle = PAL.ink;
      c.lineWidth = 4;
      c.beginPath(); c.moveTo(0, y - 14); c.lineTo(FW, y - 14); c.moveTo(0, y + 14); c.lineTo(FW, y + 14); c.stroke();
      c.strokeStyle = 'rgba(185,28,28,0.45)';
      c.lineWidth = 2;
      c.beginPath(); c.moveTo(0, y - 11); c.lineTo(FW, y - 11); c.moveTo(0, y + 17); c.lineTo(FW, y + 17); c.stroke();
      c.restore();
    }

    function drawStrikes() {
      for (const s of strikes) {
        const k = 1 - s.t / s.max;
        c.save();
        c.translate(s.x, s.y);
        c.globalCompositeOperation = 'multiply';
        c.globalAlpha = 0.25 + k * 0.45;
        c.beginPath(); c.arc(0, 0, s.r, 0, TAU);
        c.fillStyle = PAT.red; c.fill();
        c.globalCompositeOperation = 'source-over';
        c.globalAlpha = 1;
        c.setLineDash([10, 7]);
        c.strokeStyle = PAL.red;
        c.lineWidth = 3;
        c.beginPath(); c.arc(0, 0, s.r, 0, TAU); c.stroke();
        c.setLineDash([]);
        c.lineWidth = 3.5;
        c.beginPath(); c.arc(0, 0, Math.max(2, s.r * (1 - k)), 0, TAU); c.stroke();
        c.strokeStyle = PAL.ink;
        c.lineWidth = 2;
        c.beginPath(); c.moveTo(-14, 0); c.lineTo(14, 0); c.moveTo(0, -14); c.lineTo(0, 14); c.stroke();
        c.fillStyle = PAL.red;
        c.font = font(20, STENCIL);
        c.textAlign = 'center'; c.textBaseline = 'middle';
        if (Math.sin(G.time * 22) > -0.3) c.fillText('!', 0, -s.r * 0.55);
        c.restore();
      }
    }

    function drawSandbags() {
      for (const b of G.sandbags) {
        c.save();
        c.translate(b.x, b.y);
        c.rotate(b.ang);
        const dmg = 1 - b.hp / b.max;
        printShape(() => { rrPath(c, -13, -9, 26, 18, 8); }, dmg > 0.5 ? PAL.sandDark : PAL.sand, PAL.ink, 2, PAL.olive);
        c.strokeStyle = 'rgba(29,27,22,0.4)';
        c.lineWidth = 1.2;
        c.beginPath(); c.moveTo(-6, -7); c.lineTo(-6, 7); c.moveTo(6, -7); c.lineTo(6, 7); c.stroke();
        if (b.hit > 0) { c.globalAlpha = b.hit * 0.6; c.fillStyle = PAL.paper; rrPath(c, -13, -9, 26, 18, 8); c.fill(); }
        c.restore();
      }
    }

    function drawHpPip(x, y, w, frac) {
      c.fillStyle = PAL.paper;
      c.fillRect(x - w / 2 - 1, y - 1, w + 2, 6);
      c.fillStyle = PAL.red;
      c.fillRect(x - w / 2, y, w * clamp(frac, 0, 1), 4);
      c.strokeStyle = PAL.ink; c.lineWidth = 1;
      c.strokeRect(x - w / 2 - 1, y - 1, w + 2, 6);
    }

    function drawEnemies() {
      for (const e of G.enemies) {
        if (e.type === 'art') drawArtillery(e);
      }
      for (const e of G.enemies) {
        if (e.type === 'lt') drawLightTank(e);
      }
      for (const e of G.enemies) {
        if (e.type === 'inf') drawInfantry(e);
      }
    }

    function drawInfantry(e) {
      c.save();
      c.translate(e.x, e.y);
      c.fillStyle = PAT.ink; c.globalAlpha = 0.5;
      c.beginPath(); c.arc(3, 4, 8, 0, TAU); c.fill();
      c.globalAlpha = 1;
      c.rotate(e.ang);
      const bob = Math.sin(G.time * 16 + e.seed) * 2;
      c.strokeStyle = PAL.ink; c.lineWidth = 2.5;
      c.beginPath(); c.moveTo(2, 4 + bob * 0.3); c.lineTo(14, 3); c.stroke();
      printShape(() => { c.beginPath(); c.ellipse(0, 0, 5, 8, 0, 0, TAU); }, PAL.enemy, null, 0, PAL.olive);
      printShape(() => { c.beginPath(); c.arc(1, 0, 5, 0, TAU); }, PAL.inkSoft, PAL.ink, 1.5, null);
      c.fillStyle = PAL.sandDark;
      c.fillRect(-7, -3, 3, 6);
      if (e.hitFlash > 0) { c.globalAlpha = e.hitFlash; c.fillStyle = PAL.paper; c.beginPath(); c.arc(0, 0, 8, 0, TAU); c.fill(); c.globalAlpha = 1; }
      c.restore();
      if (e.state === 'arm') {
        const blink = Math.sin(G.time * 30) > 0;
        c.save();
        c.strokeStyle = PAL.red; c.lineWidth = 2.5;
        c.beginPath(); c.arc(e.x, e.y, 13 + (blink ? 3 : 0), 0, TAU); c.stroke();
        c.fillStyle = blink ? PAL.redBright : PAL.ochreLight;
        c.beginPath(); c.arc(e.x + 6, e.y - 8, 3, 0, TAU); c.fill();
        c.restore();
      }
    }

    function drawLightTank(e) {
      c.save();
      c.translate(e.x, e.y);
      c.save();
      c.rotate(e.ang);
      c.fillStyle = PAT.ink; c.globalAlpha = 0.5;
      rrPath(c, -20, -15, 46, 34, 5); c.fill();
      c.globalAlpha = 1;
      c.fillStyle = PAL.ink;
      c.fillRect(-21, -16, 42, 8);
      c.fillRect(-21, 8, 42, 8);
      c.strokeStyle = 'rgba(239,230,207,0.45)'; c.lineWidth = 1.5;
      for (let k = 0; k < 6; k++) {
        const x = ((k * 7 + e.tread) % 42) - 21;
        c.beginPath(); c.moveTo(x, -16); c.lineTo(x, -8); c.moveTo(x, 8); c.lineTo(x, 16); c.stroke();
      }
      printShape(() => { rrPath(c, -19, -10, 38, 20, 3); }, PAL.enemy, PAL.ink, 2, PAL.olive);
      c.fillStyle = 'rgba(239,230,207,0.8)';
      c.font = font(9, STENCIL);
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('X', -12, 0);
      c.restore();
      c.save();
      c.rotate(e.turret);
      c.fillStyle = PAL.ink;
      c.fillRect(4 - e.recoil * 5, -2.5, 24, 5);
      printShape(() => { c.beginPath(); c.arc(0, 0, 9, 0, TAU); }, PAL.inkSoft, PAL.ink, 2, PAL.olive);
      c.restore();
      if (e.hitFlash > 0) { c.globalAlpha = e.hitFlash * 0.8; c.fillStyle = PAL.paper; c.beginPath(); c.arc(0, 0, 20, 0, TAU); c.fill(); c.globalAlpha = 1; }
      c.restore();
      // aiming telegraph
      if (e.fireT < 0.55 && G.phase === 'play') {
        const ca = Math.cos(e.turret), sa = Math.sin(e.turret);
        c.save();
        c.strokeStyle = PAL.red;
        c.globalAlpha = 0.4 + 0.5 * (1 - e.fireT / 0.55);
        c.setLineDash([6, 6]);
        c.lineWidth = 2;
        c.beginPath(); c.moveTo(e.x + ca * 30, e.y + sa * 30); c.lineTo(e.x + ca * 170, e.y + sa * 170); c.stroke();
        c.setLineDash([]);
        c.fillStyle = PAL.redBright;
        c.beginPath(); c.arc(e.x + ca * 28, e.y + sa * 28, 4 + Math.sin(G.time * 40) * 1.5, 0, TAU); c.fill();
        c.restore();
      }
      if (e.hp < e.max) drawHpPip(e.x, e.y - 30, 34, e.hp / e.max);
    }

    function drawArtillery(e) {
      const appear = e.spawnT > 0 ? 1 - e.spawnT / 0.8 : 1;
      c.save();
      c.translate(e.x, e.y);
      c.globalAlpha = appear;
      c.scale(0.6 + 0.4 * appear, 0.6 + 0.4 * appear);
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * TAU;
        c.save();
        c.translate(Math.cos(a) * 22, Math.sin(a) * 22);
        c.rotate(a + Math.PI / 2);
        printShape(() => { rrPath(c, -8, -5, 16, 10, 5); }, PAL.sandDark, PAL.ink, 1.5, null);
        c.restore();
      }
      c.beginPath(); c.arc(0, 0, 15, 0, TAU);
      c.fillStyle = PAT.inkDense; c.fill();
      c.save();
      c.rotate(e.turret);
      printShape(() => { rrPath(c, 2 - e.recoil * 8, -3.5, 36, 7, 2); }, PAL.ink, null, 0, PAL.olive);
      printShape(() => { rrPath(c, -9, -8, 18, 16, 3); }, PAL.enemy, PAL.ink, 2, PAL.olive);
      c.restore();
      c.fillStyle = PAL.red;
      c.font = font(13, CN);
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('炮', 0, 1);
      if (e.hitFlash > 0) { c.globalAlpha = e.hitFlash * 0.8; c.fillStyle = PAL.paper; c.beginPath(); c.arc(0, 0, 22, 0, TAU); c.fill(); }
      c.restore();
      if (e.hp < e.max) drawHpPip(e.x, e.y - 36, 36, e.hp / e.max);
    }

    function drawTrain() {
      const tr = G.train;
      if (!tr || G.trackY === null) return;
      const y = G.trackY;
      tr.cars.forEach((car, i) => {
        const cx = trainCarCenter(i);
        if (cx < -80 || cx > FW + 80) return;
        c.save();
        c.translate(cx, y);
        c.fillStyle = PAT.ink; c.globalAlpha = 0.5;
        c.fillRect(-58, -18, 122, 46);
        c.globalAlpha = 1;
        const fill = car.dead ? '#3b3730' : PAL.enemy;
        if (car.type === 'loco') {
          printShape(() => {
            c.beginPath();
            c.moveTo(-60, -22); c.lineTo(46, -22); c.lineTo(62, -8); c.lineTo(62, 8); c.lineTo(46, 22); c.lineTo(-60, 22); c.closePath();
          }, fill, PAL.ink, 2.5, PAL.olive);
          c.fillStyle = PAL.ink;
          c.beginPath(); c.arc(30, 0, 9, 0, TAU); c.fill();
          c.fillStyle = PAL.red;
          c.fillRect(-50, -4, 70, 8);
        } else {
          printShape(() => { rrPath(c, -60, -22, 120, 44, 4); }, fill, PAL.ink, 2.5, PAL.olive);
          c.fillStyle = car.dead ? PAL.inkSoft : PAL.red;
          c.fillRect(-60, -3, 120, 6);
          if (!car.dead) {
            c.save();
            c.rotate(car.turret);
            c.fillStyle = PAL.ink;
            c.fillRect(4, -3, 28, 6);
            printShape(() => { c.beginPath(); c.arc(0, 0, 12, 0, TAU); }, PAL.inkSoft, PAL.ink, 2, PAL.olive);
            c.restore();
          }
        }
        c.fillStyle = 'rgba(239,230,207,0.55)';
        for (let k = -50; k <= 50; k += 20) { c.beginPath(); c.arc(k, -16, 1.6, 0, TAU); c.arc(k, 16, 1.6, 0, TAU); c.fill(); }
        if (car.dead) {
          c.globalCompositeOperation = 'multiply';
          c.fillStyle = PAT.redDense;
          c.globalAlpha = 0.5 + Math.sin(G.time * 12 + i) * 0.2;
          rrPath(c, -40, -16, 80, 32, 6); c.fill();
          c.globalCompositeOperation = 'source-over';
          c.globalAlpha = 1;
        }
        if (car.flash > 0) { c.globalAlpha = car.flash * 0.7; c.fillStyle = PAL.paper; c.fillRect(-60, -22, 120, 44); c.globalAlpha = 1; }
        c.restore();
        if (!car.dead) drawHpPip(cx, y - 34, 70, car.hp / car.max);
      });
      // train connection line
      c.strokeStyle = PAL.ink; c.lineWidth = 3;
      c.beginPath();
      c.moveTo(Math.max(-20, tr.x), y); c.lineTo(Math.min(FW + 20, tr.x + tr.cars.length * (TRAIN_CAR_W + TRAIN_GAP)), y);
      c.globalAlpha = 0.4; c.stroke(); c.globalAlpha = 1;
    }

    function drawTank() {
      const t = G.tank;
      const wrecked = G.phase === 'dying' || (G.phase === 'over' && !G.won);
      c.save();
      c.translate(t.x, t.y);
      // shadow
      c.save();
      c.rotate(t.ang);
      c.translate(5, 6);
      c.fillStyle = PAT.inkDense;
      c.globalAlpha = 0.5;
      rrPath(c, -31, -24, 62, 48, 6); c.fill();
      c.restore();
      // ram speed lines
      if (t.ramT > 0) {
        c.save();
        c.rotate(t.ang);
        c.strokeStyle = DRIVER; c.lineWidth = 3;
        for (let k = -2; k <= 2; k++) {
          const off = (G.time * 400 + k * 37) % 40;
          c.beginPath(); c.moveTo(-34 - off, k * 9); c.lineTo(-58 - off, k * 9); c.stroke();
        }
        c.restore();
      }
      // hull (driver)
      c.save();
      c.rotate(t.ang);
      c.fillStyle = PAL.ink;
      c.fillRect(-31, -24, 62, 10);
      c.fillRect(-31, 14, 62, 10);
      c.strokeStyle = 'rgba(239,230,207,0.5)'; c.lineWidth = 1.6;
      for (let k = 0; k < 8; k++) {
        const x = (((k * 8 + t.treadPhase) % 62) + 62) % 62 - 31;
        c.beginPath(); c.moveTo(x, -24); c.lineTo(x, -14); c.moveTo(x, 14); c.lineTo(x, 24); c.stroke();
      }
      printShape(() => { rrPath(c, -28, -16, 56, 32, 5); }, wrecked ? '#3b3a30' : PAL.olive, wrecked ? PAL.ink : DRIVER, 3.4, PAL.red);
      c.fillStyle = PAL.oliveDark;
      for (let k = 0; k < 4; k++) c.fillRect(-24 + k * 4, -10, 2, 20);
      c.fillStyle = PAL.ochreLight;
      c.fillRect(24, -12, 4, 5); c.fillRect(24, 7, 4, 5);
      // little stencil star on the front glacis
      if (!wrecked) {
        c.fillStyle = PAL.paper;
        c.beginPath();
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * TAU - Math.PI / 2;
          const rr = i % 2 ? 2.2 : 5;
          c.lineTo(17 + Math.cos(a) * rr, Math.sin(a) * rr);
        }
        c.closePath(); c.fill();
      }
      c.restore();
      // turret (gunner)
      c.save();
      c.rotate(t.turret);
      const rec = t.recoil * 7;
      printShape(() => { rrPath(c, 6 - rec, -3.8, 34, 7.6, 2); }, PAL.ink, null, 0, PAL.ochre);
      c.fillStyle = PAL.ink;
      c.fillRect(36 - rec, -5.5, 6, 11);
      c.fillStyle = t.ap ? PAL.red : GUNNER;
      c.fillRect(16 - rec, -1.2, 14, 2.4);
      printShape(() => { c.beginPath(); c.arc(0, 0, 13, 0, TAU); }, wrecked ? '#4a4334' : GUNNER, PAL.ink, 2.5, PAL.red);
      c.fillStyle = PAL.oliveDark;
      c.beginPath(); c.arc(-4, -3, 4, 0, TAU); c.fill();
      c.restore();
      if (t.hitFlash > 0) {
        c.globalAlpha = t.hitFlash * 0.7;
        c.fillStyle = PAL.paper;
        c.beginPath(); c.arc(0, 0, 30, 0, TAU); c.fill();
        c.globalAlpha = 1;
      }
      // shield arc
      if (t.shieldT > 0) {
        const a = Math.min(1, t.shieldT / 0.25);
        c.save();
        c.rotate(t.turret);
        c.globalAlpha = a;
        c.beginPath();
        c.arc(0, 0, SHIELD_R, -SHIELD_HALF, SHIELD_HALF);
        c.arc(0, 0, SHIELD_R - 10, SHIELD_HALF, -SHIELD_HALF, true);
        c.closePath();
        c.fillStyle = PAT.ochre; c.fill();
        c.fillStyle = t.shieldAge < 0.35 ? 'rgba(232,184,78,0.85)' : 'rgba(232,184,78,0.45)';
        c.fill();
        c.strokeStyle = PAL.ink; c.lineWidth = 2.5; c.stroke();
        c.restore();
      }
      c.restore();
    }

    function drawProjectiles() {
      for (const s of shells) {
        const sp = Math.hypot(s.vx, s.vy) || 1;
        const ux = s.vx / sp, uy = s.vy / sp;
        c.strokeStyle = s.ap ? PAL.red : PAL.inkSoft;
        c.globalAlpha = 0.5;
        c.lineWidth = 4;
        c.beginPath(); c.moveTo(s.x - ux * 26, s.y - uy * 26); c.lineTo(s.x, s.y); c.stroke();
        c.globalAlpha = 1;
        c.fillStyle = s.ap ? PAL.red : PAL.ochre;
        c.strokeStyle = PAL.ink; c.lineWidth = 1.5;
        c.beginPath(); c.ellipse(s.x, s.y, 6, 3.5, Math.atan2(uy, ux), 0, TAU); c.fill(); c.stroke();
      }
      for (const b of bullets) {
        const col = b.friendly ? PAL.ochre : PAL.red;
        c.strokeStyle = col;
        c.globalAlpha = 0.45;
        c.lineWidth = 3;
        c.beginPath(); c.moveTo(b.x - b.vx * 0.05, b.y - b.vy * 0.05); c.lineTo(b.x, b.y); c.stroke();
        c.globalAlpha = 1;
        c.fillStyle = PAL.ink;
        c.beginPath(); c.arc(b.x, b.y, b.big ? 5 : 4, 0, TAU); c.fill();
        c.fillStyle = col;
        c.beginPath(); c.arc(b.x - 1, b.y - 1, b.big ? 2.6 : 2, 0, TAU); c.fill();
      }
    }

    function drawParticles() {
      for (const p of particles) {
        const k = clamp(p.life / p.max, 0, 1);
        if (p.kind === 'smoke') {
          c.globalAlpha = k * 0.55;
          c.fillStyle = p.color === PAL.ink ? PAT.ink : p.color;
          c.beginPath(); c.arc(p.x, p.y, p.size, 0, TAU); c.fill();
        } else if (p.kind === 'spark') {
          c.globalAlpha = k;
          c.strokeStyle = p.color; c.lineWidth = 2;
          const sp = Math.hypot(p.vx, p.vy) || 1;
          c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - (p.vx / sp) * p.size, p.y - (p.vy / sp) * p.size); c.stroke();
        } else {
          c.globalAlpha = p.kind === 'casing' ? Math.min(1, p.life / 0.6) : k;
          c.save();
          c.translate(p.x, p.y); c.rotate(p.rot);
          c.fillStyle = p.color;
          if (p.kind === 'casing') {
            c.fillRect(-p.size / 2, -2, p.size, 4);
            c.strokeStyle = PAL.ink; c.lineWidth = 1; c.strokeRect(-p.size / 2, -2, p.size, 4);
          } else {
            c.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
          }
          c.restore();
        }
      }
      c.globalAlpha = 1;
    }

    function starPath(pts, r) {
      c.beginPath();
      const n = pts.length;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * TAU;
        const rr = pts[i] * r;
        if (i === 0) c.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); else c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      c.closePath();
    }

    function drawStampsAndFlashes() {
      for (const st of stamps) {
        const k = 1 - st.life / st.max;
        const sc = k < 0.15 ? 0.55 + (k / 0.15) * 0.55 : 1.1 - (k - 0.15) * 0.18;
        const a = k < 0.55 ? 1 : 1 - (k - 0.55) / 0.45;
        c.save();
        c.translate(st.x, st.y);
        c.rotate(st.rot);
        c.scale(sc, sc);
        c.globalAlpha = a * 0.9;
        starPath(st.pts, st.r * 0.6);
        c.fillStyle = PAL.ochreLight; c.fill();
        c.globalCompositeOperation = 'multiply';
        c.translate(3, 2);
        starPath(st.pts, st.r);
        c.globalAlpha = a;
        c.fillStyle = PAT.redDense; c.fill();
        c.globalAlpha = a * 0.5;
        c.fillStyle = PAL.red; c.fill();
        c.globalCompositeOperation = 'source-over';
        c.translate(-4.5, -3);
        starPath(st.pts, st.r);
        c.globalAlpha = a;
        c.strokeStyle = PAL.ink; c.lineWidth = 2.5; c.stroke();
        c.restore();
      }
      for (const f of flashes) {
        const k = f.life / f.max;
        c.save();
        c.translate(f.x, f.y);
        c.rotate(f.ang);
        c.globalAlpha = k;
        c.beginPath();
        c.moveTo(0, -f.size * 0.3);
        c.lineTo(f.size * 0.5, -f.size * 0.42);
        c.lineTo(f.size * 0.42, -f.size * 0.12);
        c.lineTo(f.size * 1.15, 0);
        c.lineTo(f.size * 0.42, f.size * 0.12);
        c.lineTo(f.size * 0.5, f.size * 0.42);
        c.lineTo(0, f.size * 0.3);
        c.closePath();
        c.fillStyle = PAL.ochreLight; c.fill();
        c.globalCompositeOperation = 'multiply';
        c.translate(2, 1.5);
        c.fillStyle = PAT.redDense; c.fill();
        c.globalCompositeOperation = 'source-over';
        c.strokeStyle = PAL.ink; c.lineWidth = 1.5; c.stroke();
        c.restore();
      }
      c.globalAlpha = 1;
    }

    // ---------- Rendering: screen-space ----------
    function stencilText(text, x, y, px, color, align = 'center', fam = CN, plate = PAL.red) {
      c.font = font(px, fam);
      c.textAlign = align;
      c.textBaseline = 'middle';
      c.lineJoin = 'round';
      c.lineWidth = Math.max(3, px * 0.2);
      c.strokeStyle = PAL.paper;
      c.strokeText(text, x, y);
      if (plate) {
        c.save();
        c.globalCompositeOperation = 'multiply';
        c.globalAlpha *= 0.7;
        c.fillStyle = plate;
        c.fillText(text, x + px * 0.07, y + px * 0.05);
        c.restore();
      }
      c.fillStyle = color;
      c.fillText(text, x, y);
    }

    function drawTankUI() {
      const t = G.tank;
      if (G.phase !== 'play') return;
      const u = clamp(vm.s, 0.85, 1.15);
      const sx = toSX(t.x), sy = toSY(t.y);
      const fieldTop = vm.oy + 6 * u, fieldBot = vm.oy + FH * vm.s - 6 * u;
      // --- gunner panel (above) ---
      let gy = sy - 64 * u;
      if (gy - 22 * u < fieldTop) gy = sy + 92 * u;
      const bw = 108 * u, bh = 12 * u;
      const x0 = sx - bw / 2;
      c.save();
      // tag
      let tag = '炮手 P2';
      if (t.ammo === 'reloading' && t.reload) tag += ` · K ${ZONES[Math.min(2, t.reload.step)].name} ${Math.min(3, t.reload.step + 1)}/3`;
      c.font = font(11 * u);
      const tw = c.measureText(tag).width + 10 * u;
      c.fillStyle = GUNNER;
      c.fillRect(sx - tw / 2, gy - 19 * u, tw, 14 * u);
      c.fillStyle = PAL.ink;
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(tag, sx, gy - 12 * u);
      // shield chip
      const chipX = sx + tw / 2 + 9 * u;
      c.beginPath(); c.arc(chipX, gy - 12 * u, 7 * u, 0, TAU);
      c.fillStyle = t.shieldCd > 0 ? PAL.paperDark : PAL.ochreLight; c.fill();
      if (t.shieldCd > 0) {
        c.beginPath(); c.moveTo(chipX, gy - 12 * u);
        c.arc(chipX, gy - 12 * u, 7 * u, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - t.shieldCd / 6));
        c.closePath(); c.fillStyle = GUNNER; c.fill();
      }
      c.strokeStyle = PAL.ink; c.lineWidth = 1.5;
      c.beginPath(); c.arc(chipX, gy - 12 * u, 7 * u, 0, TAU); c.stroke();
      c.fillStyle = PAL.ink; c.font = font(8 * u); c.fillText('O', chipX, gy - 12 * u + 0.5);
      // reload bar
      c.fillStyle = 'rgba(239,230,207,0.95)';
      c.fillRect(x0 - 2, gy - 2, bw + 4, bh + 4);
      if (t.ammo === 'loaded') {
        c.fillStyle = t.ap ? PAL.red : PAL.olive;
        c.fillRect(x0, gy, bw, bh);
        c.fillStyle = PAT.ink; c.globalAlpha = 0.3; c.fillRect(x0, gy, bw, bh); c.globalAlpha = 1;
        c.fillStyle = PAL.paper;
        c.font = font(9.5 * u);
        c.fillText(t.ap ? '穿甲弹已装填 · I开火' : '已装填 · I开火', sx, gy + bh / 2 + 0.5);
      } else if (t.reload) {
        const r = t.reload;
        const z = ZONES[Math.min(2, r.step)];
        c.fillStyle = 'rgba(77,91,42,0.45)';
        c.fillRect(x0 + (z.c - z.w / 2) * bw, gy, z.w * bw, bh);
        c.fillStyle = GUNNER;
        c.fillRect(x0 + (z.c - z.p / 2) * bw, gy, z.p * bw, bh);
        const p = clamp(Math.max(0, r.t) / RELOAD_CYCLE, 0, 1);
        c.fillStyle = PAL.ink;
        c.fillRect(x0 + p * bw - 1.5, gy - 3, 3, bh + 6);
        if (r.jam > 0) {
          c.fillStyle = `rgba(185,28,28,${0.5 + Math.sin(G.time * 30) * 0.25})`;
          c.fillRect(x0, gy, bw, bh);
          c.fillStyle = PAL.paper; c.font = font(9.5 * u);
          c.fillText('卡壳! 稍等…', sx, gy + bh / 2 + 0.5);
        }
        // beat pips
        for (let i = 0; i < 3; i++) {
          const px = x0 - 2 + i * 9 * u;
          const mk = r.marks[i];
          c.fillStyle = mk === 'perfect' ? GUNNER : mk === 'good' ? PAL.olive : PAL.paper;
          c.fillRect(px, gy + bh + 4, 7 * u, 5 * u);
          c.strokeStyle = PAL.ink; c.lineWidth = 1;
          c.strokeRect(px, gy + bh + 4, 7 * u, 5 * u);
        }
      }
      c.strokeStyle = PAL.ink; c.lineWidth = 1.6;
      c.strokeRect(x0 - 2, gy - 2, bw + 4, bh + 4);

      // --- driver tag (below) ---
      let dy = sy + 44 * u;
      if (dy + 22 * u > fieldBot) dy = sy - 98 * u;
      let dtag = '驾驶员 P1';
      let status = '';
      if (t.repairing) status = '修理中 +HP';
      else if (held.has('KeyF') && Math.abs(t.v) < 8 && t.hp < t.maxHp) status = '停稳…';
      else if (t.ramT > 0) status = '冲撞!';
      else if (t.v >= RAM_MIN && t.ramCd <= 0) status = 'F 冲撞就绪';
      else if (t.ramCd > 0) status = `冲撞 ${t.ramCd.toFixed(1)}s`;
      if (status) dtag += ` · ${status}`;
      c.font = font(11 * u);
      const dw = c.measureText(dtag).width + 10 * u;
      const pulse = status === 'F 冲撞就绪' && Math.sin(G.time * 12) > 0;
      c.fillStyle = pulse ? PAL.redBright : DRIVER;
      c.fillRect(sx - dw / 2, dy - 7 * u, dw, 14 * u);
      c.fillStyle = PAL.paper;
      c.fillText(dtag, sx, dy);
      if (t.repairing) {
        c.strokeStyle = PAL.ochre; c.lineWidth = 3;
        c.beginPath(); c.arc(sx, sy, 34 * u, -Math.PI / 2, -Math.PI / 2 + TAU * (t.hp / t.maxHp)); c.stroke();
      }
      c.restore();
    }

    function drawCallouts() {
      const u = clamp(vm.s, 0.8, 1.15);
      for (const co of callouts) {
        const k = 1 - co.life / co.max;
        const sc = k < 0.12 ? 1.6 - (k / 0.12) * 0.6 : 1;
        const a = co.life < 0.3 ? co.life / 0.3 : 1;
        const px = Math.max(16, co.size * u);
        const sx = clamp(toSX(co.x), 60, W - 60);
        const sy = clamp(toSY(co.y) - k * 22, TOP_BAND + px / 2 + 4, H - BOTTOM_BAND - px / 2 - 2);
        c.save();
        c.globalAlpha = a;
        c.translate(sx, sy);
        c.scale(sc, sc);
        stencilText(co.text, 0, 0, px, co.color === PAL.red ? PAL.red : co.color, 'center', CN, co.color === PAL.red ? PAL.ink : PAL.red);
        c.restore();
      }
    }

    function drawTopHud() {
      const t = G.tank;
      const maxX = W - 200;
      const cy = 28;
      c.save();
      c.fillStyle = 'rgba(239,230,207,0.75)';
      c.fillRect(0, 0, maxX + 6, TOP_BAND - 4);
      c.strokeStyle = PAL.ink; c.lineWidth = 2;
      c.beginPath(); c.moveTo(8, TOP_BAND - 6); c.lineTo(maxX, TOP_BAND - 6); c.stroke();
      c.strokeStyle = 'rgba(185,28,28,0.6)';
      c.beginPath(); c.moveTo(10, TOP_BAND - 3); c.lineTo(maxX + 2, TOP_BAND - 3); c.stroke();
      let x = 12;
      const avail = maxX - 12;
      if (avail > 560) {
        stencilText('合体坦克', x, cy, 24, PAL.ink, 'left');
        c.font = font(24);
        x += c.measureText('合体坦克').width + 16;
      }
      // armor bar
      const bw = clamp(avail * 0.3, 110, 230);
      c.font = font(13);
      c.fillStyle = PAL.ink; c.textAlign = 'left'; c.textBaseline = 'middle';
      c.fillText('装甲', x, cy);
      x += 32;
      const frac = clamp(t.hp / t.maxHp, 0, 1);
      c.fillStyle = PAL.paperDark;
      c.fillRect(x, cy - 9, bw, 18);
      c.fillStyle = frac < 0.3 ? PAL.red : PAL.olive;
      c.fillRect(x, cy - 9, bw * frac, 18);
      c.fillStyle = PAT.ink; c.globalAlpha = 0.25; c.fillRect(x, cy - 9, bw * frac, 18); c.globalAlpha = 1;
      c.strokeStyle = PAL.paper; c.lineWidth = 1;
      for (let k = 1; k < 10; k++) { c.beginPath(); c.moveTo(x + (bw * k) / 10, cy - 9); c.lineTo(x + (bw * k) / 10, cy + 9); c.stroke(); }
      c.strokeStyle = PAL.ink; c.lineWidth = 2;
      c.strokeRect(x, cy - 9, bw, 18);
      c.fillStyle = frac < 0.3 && Math.sin(G.time * 10) > 0 ? PAL.paper : PAL.paper;
      c.font = font(12);
      c.textAlign = 'center';
      c.fillText(`${Math.ceil(t.hp)}`, x + bw / 2, cy + 1);
      x += bw + 16;
      // wave & kills
      const T = getTargetScore();
      const waveTxt = `第${G.wave}波/${T}`;
      stencilText(waveTxt, x, cy - 1, 19, PAL.ink, 'left');
      c.font = font(19);
      x += c.measureText(waveTxt).width + 12;
      if (x + 70 < maxX) {
        c.font = font(15);
        c.fillStyle = PAL.red; c.textAlign = 'left';
        c.fillText(`击毁 ${G.kills}`, x, cy);
        x += c.measureText(`击毁 ${G.kills}`).width + 12;
      }
      // wave progress pips
      if (T <= 15) {
        const pw = 10;
        if (x + T * (pw + 3) < maxX) {
          for (let i = 0; i < T; i++) {
            const px = x + i * (pw + 3);
            c.fillStyle = i < G.wavesCleared ? PAL.olive : (i + 1) % 5 === 0 ? 'rgba(185,28,28,0.25)' : PAL.paperDark;
            c.fillRect(px, cy - 6, pw, 12);
            c.strokeStyle = PAL.ink; c.lineWidth = 1;
            c.strokeRect(px, cy - 6, pw, 12);
          }
        }
      }
      c.restore();
    }

    function drawBottomStrip() {
      const y = H - BOTTOM_BAND;
      c.save();
      c.fillStyle = PAL.paperDark;
      c.fillRect(0, y, W, BOTTOM_BAND);
      c.fillStyle = PAT.ink; c.globalAlpha = 0.08; c.fillRect(0, y, W, BOTTOM_BAND); c.globalAlpha = 1;
      c.strokeStyle = PAL.ink; c.lineWidth = 2;
      c.beginPath(); c.moveTo(0, y + 1); c.lineTo(W, y + 1); c.stroke();
      const segs = [
        { t: '■ 驾驶员P1: WASD驾驶 · F修理/冲撞', col: DRIVER },
        { t: ' ｜ ', col: PAL.ink },
        { t: '■ 炮手P2: J/L转炮塔 · I开火 · K装填 · O护盾', col: '#9a6a0a' },
        { t: ` ｜ 撑过${getTargetScore()}波胜利`, col: PAL.ink },
      ];
      let px = 14;
      let total;
      do {
        c.font = font(px);
        total = segs.reduce((s, g) => s + c.measureText(g.t).width, 0);
        if (total <= W - 16) break;
        px -= 0.5;
      } while (px > 8);
      let x = (W - total) / 2;
      c.textAlign = 'left'; c.textBaseline = 'middle';
      for (const g of segs) {
        c.fillStyle = g.col;
        c.fillText(g.t, x, y + BOTTOM_BAND / 2 + 1);
        x += c.measureText(g.t).width;
      }
      c.restore();
    }

    function drawBanner() {
      if (G.bannerT <= 0 || G.phase === 'over') return;
      const k = G.bannerT;
      const a = Math.min(1, k / 0.4, (2.4 - k) / 0.2 + 0.0001);
      const cx = W / 2;
      const cy = vm.oy + FH * vm.s * 0.36;
      const px = clamp(60 * vm.s, 34, 64);
      c.save();
      c.globalAlpha = clamp(a, 0, 1);
      const sc = k > 2.2 ? 1 + (k - 2.2) * 2 : 1;
      c.translate(cx, cy);
      c.scale(sc, sc);
      c.font = font(px);
      const tw = c.measureText(G.bannerText).width;
      c.fillStyle = 'rgba(239,230,207,0.85)';
      c.fillRect(-tw / 2 - 24, -px * 0.75, tw + 48, px * 1.5 + 30);
      c.fillStyle = PAL.red;
      c.fillRect(-tw / 2 - 24, -px * 0.75, tw + 48, 5);
      c.fillRect(-tw / 2 - 24, px * 0.75 + 25, tw + 48, 5);
      stencilText(G.bannerText, 0, 0, px, PAL.ink, 'center');
      stencilText(G.bannerSub, 0, px * 0.5 + 16, clamp(px * 0.32, 14, 20), PAL.red, 'center', CN, null);
      c.restore();
    }

    function drawIntroCard() {
      if (introCard <= 0 || G.phase === 'over') return;
      const a = clamp(introCard / 0.4, 0, 1) * 0.94;
      const w = Math.min(600, W - 30);
      const lines = [
        ['两人共驾一辆坦克 — 谁也无法单独获胜!', PAL.ink],
        ['驾驶员P1(红车体): WASD开车 · 停稳按住F修理 · 全速按F冲撞', DRIVER],
        ['炮手P2(黄炮塔): J/L转塔 · I开火 · K按节奏三连装填 · O护盾', '#9a6a0a'],
        [`撑过 ${getTargetScore()} 波敌军即胜利 · 任意键开始`, PAL.ink],
      ];
      const diagramW = w > 460 ? 96 : 0;
      let px = 15;
      c.font = font(px);
      const longest = Math.max(...lines.map((l) => c.measureText(l[0]).width));
      px = clamp(px * (w - diagramW - 36) / Math.max(1, longest), 9, 15);
      const h = 54 + lines.length * (px + 10);
      const x = (W - w) / 2;
      const y = vm.oy + FH * vm.s * 0.6 - h / 2;
      c.save();
      c.globalAlpha = a;
      c.fillStyle = 'rgba(239,230,207,0.9)';
      c.fillRect(x, y, w, h);
      c.strokeStyle = 'rgba(185,28,28,0.7)'; c.lineWidth = 3;
      c.strokeRect(x + 3, y + 2, w, h);
      c.strokeStyle = PAL.ink; c.lineWidth = 3;
      c.strokeRect(x, y, w, h);
      stencilText('玩法速览', x + 16, y + 22, 20, PAL.ink, 'left');
      c.font = font(px);
      c.textAlign = 'left'; c.textBaseline = 'middle';
      lines.forEach((l, i) => {
        c.fillStyle = l[1];
        c.fillText(l[0], x + 16 + diagramW, y + 50 + i * (px + 10) + px / 2);
      });
      if (diagramW) {
        // mini diagram: red hull + yellow turret, arrows for each role
        const dx = x + 56, dy = y + 50 + (lines.length * (px + 10)) / 2;
        c.save();
        c.translate(dx, dy);
        c.fillStyle = PAL.ink;
        c.fillRect(-26, -19, 52, 8); c.fillRect(-26, 11, 52, 8);
        c.fillStyle = PAL.olive; c.strokeStyle = DRIVER; c.lineWidth = 3;
        rrPath(c, -23, -13, 46, 26, 4); c.fill(); c.stroke();
        c.save(); c.rotate(-0.6);
        c.fillStyle = PAL.ink; c.fillRect(4, -3, 30, 6);
        c.restore();
        c.fillStyle = GUNNER; c.strokeStyle = PAL.ink; c.lineWidth = 2;
        c.beginPath(); c.arc(0, 0, 11, 0, TAU); c.fill(); c.stroke();
        c.strokeStyle = DRIVER; c.lineWidth = 2.5;
        c.beginPath(); c.moveTo(-30, 26); c.lineTo(30, 26); c.lineTo(24, 22); c.stroke();
        c.strokeStyle = '#9a6a0a';
        c.beginPath(); c.arc(0, 0, 30, -1.9, -0.9); c.stroke();
        c.font = font(10);
        c.textAlign = 'center';
        c.fillStyle = DRIVER; c.fillText('P1 车体', 0, 37);
        c.fillStyle = '#9a6a0a'; c.fillText('P2 炮塔', 0, -38);
        c.restore();
      }
      c.restore();
    }

    function drawOverPanel() {
      if (G.phase !== 'over') return;
      const a = clamp(G.overT / 0.4, 0, 1);
      c.save();
      c.globalAlpha = a * 0.5;
      c.fillStyle = PAL.ink;
      c.fillRect(0, 0, W, H);
      c.globalAlpha = a;
      const w = Math.min(640, W - 24);
      const h = Math.min(400, H - 70);
      const f = Math.min(w / 640, h / 400);
      const x = (W - w) / 2;
      const y = Math.max(TOP_BAND - 2, (H - h) / 2);
      c.fillStyle = PAL.paper;
      c.fillRect(x, y, w, h);
      c.fillStyle = PAT.olive; c.globalAlpha = a * 0.12; c.fillRect(x, y, w, h); c.globalAlpha = a;
      c.strokeStyle = 'rgba(185,28,28,0.75)'; c.lineWidth = 5; c.strokeRect(x + 4, y + 3, w, h);
      c.strokeStyle = PAL.ink; c.lineWidth = 4; c.strokeRect(x, y, w, h);
      const st = G.stats;
      const T = getTargetScore();
      stencilText(G.won ? '胜利! 防线守住了' : '坦克被击毁', W / 2, y + 40 * f, 38 * f, G.won ? PAL.olive : PAL.red, 'center');
      c.font = font(14 * f);
      c.fillStyle = PAL.inkSoft; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(G.won ? `两人同心 · 撑过全部 ${T} 波` : `撑过 ${G.wavesCleared} / ${T} 波 · 下次配合得更紧密!`, W / 2, y + 74 * f);
      const colW = w / 2 - 30 * f;
      const drawCol = (cx, title, color, rows) => {
        c.fillStyle = color;
        c.fillRect(cx - colW / 2, y + 96 * f, colW, 26 * f);
        c.fillStyle = color === DRIVER ? PAL.paper : PAL.ink;
        c.font = font(15 * f);
        c.textAlign = 'center';
        c.fillText(title, cx, y + 109 * f);
        rows.forEach((r, i) => {
          const ry = y + 140 * f + i * 26 * f;
          c.font = font(14 * f, CN, 600);
          c.fillStyle = PAL.inkSoft; c.textAlign = 'left';
          c.fillText(r[0], cx - colW / 2 + 8, ry);
          c.font = font(16 * f);
          c.fillStyle = PAL.ink; c.textAlign = 'right';
          c.fillText(r[1], cx + colW / 2 - 8, ry);
        });
      };
      drawCol(W / 2 - w / 4, '驾驶员 P1 · 车体', DRIVER, [
        ['行驶距离', `${Math.round(st.dist / 10)} 米`],
        ['碾压步兵', `${st.crush}`],
        ['冲撞命中', `${st.ramHits}`],
        ['修理装甲', `+${Math.round(st.repaired)}`],
      ]);
      drawCol(W / 2 + w / 4, '炮手 P2 · 炮塔', GUNNER, [
        ['开炮 / 命中率', `${st.shots} / ${st.shots ? Math.round((st.hits / st.shots) * 100) : 0}%`],
        ['完美装填(穿甲)', `${st.perfect}`],
        ['护盾格挡', `${st.blocks}`],
        ['完美反弹', `${st.reflects}`],
      ]);
      const mins = Math.floor(G.time / 60), secs = Math.floor(G.time % 60);
      c.font = font(15 * f);
      c.fillStyle = PAL.ink; c.textAlign = 'center';
      c.fillText(`合作战绩 · 击毁 ${G.kills} · 配合击杀 ${st.combos} · 得分 ${totalScore()} · 用时 ${mins}:${String(secs).padStart(2, '0')}`, W / 2, y + h - 78 * f);
      const bw = 230 * f, bh = 40 * f;
      const bx = W / 2 - bw / 2, by = y + h - 56 * f;
      rematchRect = { x: bx, y: by, w: bw, h: bh };
      c.fillStyle = PAL.red;
      c.fillRect(bx + 3, by + 3, bw, bh);
      c.fillStyle = PAL.ink;
      c.fillRect(bx, by, bw, bh);
      c.fillStyle = PAL.paper;
      c.font = font(17 * f);
      c.fillText('再来一局 (空格 / 回车)', W / 2, by + bh / 2 + 1);
      c.restore();
    }

    function render() {
      if (!G || ctx.isHeadlessFastForward?.()) return;
      c.setTransform(DPR, 0, 0, DPR, 0, 0);
      if (bgCanvas) c.drawImage(bgCanvas, 0, 0, W, H);
      else { c.fillStyle = PAL.paper; c.fillRect(0, 0, W, H); }
      c.save();
      if (G.shake > 0.1) c.translate(Math.sin((G.t || 0) * 97.3) * 0.5 * G.shake, Math.cos((G.t || 0) * 113.7) * 0.5 * G.shake);
      c.beginPath();
      c.rect(vm.ox, vm.oy, FW * vm.s, FH * vm.s);
      c.clip();
      c.translate(vm.ox, vm.oy);
      c.scale(vm.s, vm.s);
      drawDecals();
      drawTrack();
      drawStrikes();
      drawSandbags();
      drawEnemies();
      drawTrain();
      drawTank();
      drawProjectiles();
      drawParticles();
      drawStampsAndFlashes();
      c.restore();
      drawTankUI();
      drawCallouts();
      if (G.hurtFlash > 0) {
        c.save();
        c.globalCompositeOperation = 'multiply';
        c.globalAlpha = G.hurtFlash;
        c.fillStyle = PAT.redDense;
        c.fillRect(vm.ox, vm.oy, FW * vm.s, 18);
        c.fillRect(vm.ox, vm.oy + FH * vm.s - 18, FW * vm.s, 18);
        c.fillRect(vm.ox, vm.oy, 18, FH * vm.s);
        c.fillRect(vm.ox + FW * vm.s - 18, vm.oy, 18, FH * vm.s);
        c.restore();
      }
      drawTopHud();
      drawBottomStrip();
      drawBanner();
      drawIntroCard();
      drawOverPanel();
      // ink overprint grain over everything
      c.save();
      c.globalCompositeOperation = 'multiply';
      c.globalAlpha = 0.35;
      c.fillStyle = grainPat;
      c.fillRect(0, 0, W, H);
      c.restore();
    }

    // ---------- Input ----------
    const PREVENT = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Enter']);
    ctx.onKey((e) => {
      if (PREVENT.has(e.code)) e.preventDefault?.();
      if (!G) return;
      held.add(e.code);
      if (introCard > 0.35) introCard = 0.35;
      if (e.repeat) return;
      if (G.phase === 'over') {
        if ((e.code === 'Space' || e.code === 'Enter') && G.overT > 0.8) resetMatch();
        return;
      }
      if (G.phase !== 'play') return;
      switch (e.code) {
        case 'KeyF': pressF(); break;
        case 'ArrowUp': pressFire(); break;
        case 'ArrowDown': pressReload(); break;
        case 'Enter': pressShield(); break;
        default: break;
      }
    }, 'keydown');
    ctx.onKey((e) => {
      held.delete(e.code);
    }, 'keyup');

    const onPointerDown = (e) => {
      if (!G || G.phase !== 'over' || G.overT < 0.5) return;
      const rect = view.canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      const r = rematchRect;
      if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) resetMatch();
    };
    view.canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => view.canvas.removeEventListener('pointerdown', onPointerDown));

    ctx.onResize(() => {
      const sz = view.resize();
      W = sz.w; H = sz.h; DPR = sz.dpr || DPR;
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
        bgCanvas = null;
      },
      restart() {
        resetMatch();
      },
    };
  },
};
