// p081 - 吃豆攻守·角色轮换 (Pac vs Ghost Swap)
// Visual Style: 糖果黏土定格动画 (Candy claymation: pastel clay maze, thumbprints, 12fps stop-motion boil)
// Palette: ['#fef3c7', '#fb7185', '#0ea5e9']
// Core innovation: asymmetric Pac-Man. One player eats pellets, the other commands ALL FOUR ghosts by
// hot-swapping control between them (the rest run simple patrol / chase AI). Roles swap every round,
// and whoever scores more as Pac wins the pair.

export default {
  id: 'p081',
  mount(container, ctx) {
    const { clamp, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;
    let DPR = view.dpr || 1;

    const PAL = {
      cream: '#fef3c7',
      creamLight: '#fffbeb',
      creamDeep: '#fde68a',
      floor: '#fff7e0',
      rose: '#fb7185',
      roseLight: '#fecdd3',
      rosePale: '#ffe4e6',
      roseDeep: '#e11d48',
      roseDark: '#9f1239',
      sky: '#0ea5e9',
      skyLight: '#bae6fd',
      skyMid: '#7dd3fc',
      skyDeep: '#0369a1',
      skyDark: '#075985',
      ink: '#3f2a2e',
      inkSoft: '#7c5a60',
      white: '#ffffff',
      pac: '#fcd34d',
      pacLight: '#fef9c3',
      pacDark: '#d97706',
      scared: '#60a5fa',
      scaredLight: '#dbeafe',
      scaredDark: '#1d4ed8',
    };
    const FONT = '"Arial Rounded MT Bold","PingFang SC","Hiragino Sans GB","Microsoft YaHei",system-ui,sans-serif';
    const PCOLOR = { 1: PAL.rose, 2: PAL.sky };
    const PDEEP = { 1: PAL.roseDeep, 2: PAL.skyDeep };
    const PLIGHT = { 1: PAL.roseLight, 2: PAL.skyLight };
    const KEYS_LABEL = { 1: 'WASD', 2: 'IJKL' };
    const ACT_LABEL = { 1: 'F', 2: 'O' };

    const DEFAULT_TARGET = 2;
    function getTargetScore() {
      const cfg = ctx.getCustomScoreConfig?.();
      return cfg && cfg.targetScore > 0 ? cfg.targetScore : DEFAULT_TARGET;
    }

    // ---------------- Maze ----------------
    // Left half (cols 0..10), mirrored to 21 columns. '#' wall, '.' pellet, 'o' power, ' ' empty, '-' ghost door, 'G' ghost house
    const MAP_LEFT = [
      '###########',
      '#.........#',
      '#o##.####.#',
      '#..........',
      '#.##.#.####',
      '#....#.....',
      '####.##.##-',
      '    ....#GG',
      '####.##.###',
      '#..........',
      '#.##.#.####',
      '#o.........',
      '#.##.###.##',
      '#..........',
      '###########',
    ];
    const MAP = MAP_LEFT.map((r) => r + r.slice(0, 10).split('').reverse().join(''));
    const COLS = 21;
    const ROWS = 15;
    const TUNNEL_ROW = 7;
    const PAC_START = { x: 10, y: 13 };
    const HOME = { x: 10, y: 7 };
    const EXIT = { x: 10, y: 5 };
    const ROUND_TIME = 90;
    const FRIGHT_TIME = 6;
    const PAC_SPEED = 6.0;
    const SEL_SPEED = 5.75;
    const CHASE_SPEED = 4.6;
    const PATROL_SPEED = 4.3;
    const SCARED_SPEED = 3.3;
    const SEL_SCARED_SPEED = 3.75;
    const EYES_SPEED = 11;
    const EXIT_SPEED = 3.6;
    const STEP = 1 / 120;

    const DIRS = {
      U: { x: 0, y: -1 },
      D: { x: 0, y: 1 },
      L: { x: -1, y: 0 },
      R: { x: 1, y: 0 },
    };
    const DIR_LIST = [DIRS.U, DIRS.L, DIRS.D, DIRS.R];
    const KEY_DIR = {
      KeyW: [1, 'U'], KeyA: [1, 'L'], KeyS: [1, 'D'], KeyD: [1, 'R'],
      ArrowUp: [2, 'U'], ArrowLeft: [2, 'L'], ArrowDown: [2, 'D'], ArrowRight: [2, 'R'],
    };
    const KEY_ACT = { KeyF: 1, Enter: 2 };
    const PREVENT = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Enter']);

    function wrapCol(x) {
      return ((x % COLS) + COLS) % COLS;
    }
    function tileAt(x, y) {
      if (y < 0 || y >= ROWS) return '#';
      return MAP[y][wrapCol(x)];
    }
    function pacCan(x, y) {
      const t = tileAt(x, y);
      return t !== '#' && t !== '-' && t !== 'G';
    }
    function ghostCan(g, x, y) {
      const t = tileAt(x, y);
      if (t === '#') return false;
      if (t === '-' || t === 'G') return g.mode === 'eyes' || g.mode === 'exit';
      return true;
    }
    function bfsFrom(tx, ty) {
      const d = [];
      for (let y = 0; y < ROWS; y++) d.push(new Array(COLS).fill(999));
      d[ty][tx] = 0;
      const q = [[tx, ty]];
      let head = 0;
      while (head < q.length) {
        const [x, y] = q[head++];
        for (const dir of DIR_LIST) {
          const nx = wrapCol(x + dir.x);
          const ny = y + dir.y;
          if (ny < 0 || ny >= ROWS || tileAt(nx, ny) === '#') continue;
          if (d[ny][nx] > d[y][x] + 1) {
            d[ny][nx] = d[y][x] + 1;
            q.push([nx, ny]);
          }
        }
      }
      return d;
    }
    const DIST_HOME = bfsFrom(HOME.x, HOME.y);
    const DIST_EXIT = bfsFrom(EXIT.x, EXIT.y);

    function hash(n) {
      const s = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
      return s - Math.floor(s);
    }

    // ---------------- Layout ----------------
    const L = { T: 30, ox: 0, oy: 0, mw: 0, mh: 0, topH: 56, botH: 30, sideW: 0, fs: 1 };
    function computeLayout() {
      L.topH = clamp(Math.round(H * 0.085), 52, 66);
      L.botH = clamp(Math.round(H * 0.045), 26, 34);
      const availH = H - L.topH - L.botH - 18;
      L.T = Math.max(8, Math.floor(Math.min((W - 16) / (COLS + 0.9), availH / (ROWS + 0.9))));
      L.mw = L.T * COLS;
      L.mh = L.T * ROWS;
      L.ox = Math.round((W - L.mw) / 2);
      L.oy = Math.round(L.topH + 9 + (availH - L.mh) / 2);
      L.sideW = (W - L.mw) / 2 - 26;
      L.fs = clamp((W - 200) / 760, 0.68, 1.05);
    }
    function sx(x) {
      return L.ox + (x + 0.5) * L.T;
    }
    function sy(y) {
      return L.oy + (y + 0.5) * L.T;
    }

    function rr(g, x, y, w, h, r) {
      r = Math.max(0, Math.min(r, w / 2, h / 2));
      g.moveTo(x + r, y);
      g.lineTo(x + w - r, y);
      g.arcTo(x + w, y, x + w, y + r, r);
      g.lineTo(x + w, y + h - r);
      g.arcTo(x + w, y + h, x + w - r, y + h, r);
      g.lineTo(x + r, y + h);
      g.arcTo(x, y + h, x, y + h - r, r);
      g.lineTo(x, y + r);
      g.arcTo(x, y, x + r, y, r);
      g.closePath();
    }

    // ---------------- Pre-rendered clay layers ----------------
    let bgLayer = null;
    let mazeLayers = [];
    let wallPath = null;
    let pelletSprite = null;
    let layerMargin = 0;

    function makeCanvas(w, h) {
      const cv = document.createElement('canvas');
      cv.width = Math.max(1, Math.ceil(w * DPR));
      cv.height = Math.max(1, Math.ceil(h * DPR));
      const g = cv.getContext('2d');
      g.setTransform(DPR, 0, 0, DPR, 0, 0);
      return { cv, g };
    }

    function buildWallPath(rng, jit) {
      const T = L.T;
      const p = new Path2D();
      const nodes = new Array(COLS * ROWS);
      for (let y = 0; y < ROWS; y++) {
        for (let x = 0; x < COLS; x++) {
          if (MAP[y][x] !== '#') continue;
          nodes[y * COLS + x] = {
            cx: (x + 0.5) * T + (rng() - 0.5) * jit * T,
            cy: (y + 0.5) * T + (rng() - 0.5) * jit * T,
            s: T * (0.6 + (rng() - 0.5) * jit * 1.6),
          };
        }
      }
      const at = (x, y) => (x >= 0 && x < COLS && y >= 0 && y < ROWS ? nodes[y * COLS + x] : null);
      for (let y = 0; y < ROWS; y++) {
        for (let x = 0; x < COLS; x++) {
          const n = at(x, y);
          if (!n) continue;
          rr(p, n.cx - n.s / 2, n.cy - n.s / 2, n.s, n.s, n.s * 0.46);
          const r = at(x + 1, y);
          const d = at(x, y + 1);
          if (r) {
            p.moveTo(n.cx, n.cy - n.s / 2);
            p.lineTo(r.cx, r.cy - r.s / 2);
            p.lineTo(r.cx, r.cy + r.s / 2);
            p.lineTo(n.cx, n.cy + n.s / 2);
            p.closePath();
          }
          if (d) {
            p.moveTo(n.cx + n.s / 2, n.cy);
            p.lineTo(d.cx + d.s / 2, d.cy);
            p.lineTo(d.cx - d.s / 2, d.cy);
            p.lineTo(n.cx - n.s / 2, n.cy);
            p.closePath();
          }
          const dg = at(x + 1, y + 1);
          if (r && d && dg) {
            p.moveTo(n.cx, n.cy);
            p.lineTo(r.cx, r.cy);
            p.lineTo(dg.cx, dg.cy);
            p.lineTo(d.cx, d.cy);
            p.closePath();
          }
        }
      }
      return p;
    }

    function rimLayer(path, fullW, fullH, color, ox, oy) {
      const { cv, g } = makeCanvas(fullW, fullH);
      g.translate(layerMargin, layerMargin);
      g.fillStyle = color;
      g.fill(path);
      g.globalCompositeOperation = 'destination-out';
      g.translate(ox, oy);
      g.fill(path);
      return cv;
    }

    function buildLayers() {
      const T = L.T;
      const cacheMap = (globalThis.__ARCADE_TEX_CACHE ||= {});
      const cacheKey = `p081_${W}_${H}_${DPR}_${T}`;
      const hit = cacheMap[cacheKey];
      if (hit) {
        bgLayer = hit.bgLayer;
        mazeLayers = hit.mazeLayers;
        wallPath = hit.wallPath;
        pelletSprite = hit.pelletSprite;
        layerMargin = hit.layerMargin;
        return;
      }
      // Background table
      {
        const { cv, g } = makeCanvas(W, H);
        const grad = g.createLinearGradient(0, 0, 0, H);
        grad.addColorStop(0, '#fff1f2');
        grad.addColorStop(0.55, PAL.cream);
        grad.addColorStop(1, '#fde7c8');
        g.fillStyle = grad;
        g.fillRect(0, 0, W, H);
        const rng = createRng(77);
        const sprinkle = ['#fda4af', '#7dd3fc', '#fde047', '#86efac', '#c4b5fd', '#fdba74'];
        for (let i = 0; i < 70; i++) {
          const x = rng() * W;
          const y = rng() * H;
          const a = rng() * Math.PI;
          const len = 5 + rng() * 6;
          g.strokeStyle = sprinkle[i % sprinkle.length];
          g.globalAlpha = 0.55;
          g.lineWidth = 3.2;
          g.lineCap = 'round';
          g.beginPath();
          g.moveTo(x - Math.cos(a) * len / 2, y - Math.sin(a) * len / 2);
          g.lineTo(x + Math.cos(a) * len / 2, y + Math.sin(a) * len / 2);
          g.stroke();
        }
        g.globalAlpha = 1;
        const vg = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
        vg.addColorStop(0, 'rgba(0,0,0,0)');
        vg.addColorStop(1, 'rgba(159,18,57,0.10)');
        g.fillStyle = vg;
        g.fillRect(0, 0, W, H);
        bgLayer = cv;
      }

      layerMargin = Math.ceil(T * 0.75);
      const m = layerMargin;
      const fullW = L.mw + m * 2;
      const fullH = L.mh + m * 2;
      mazeLayers = [];
      for (let v = 0; v < 3; v++) {
        const { cv, g } = makeCanvas(fullW, fullH);
        g.translate(m, m);
        // Rose clay tray
        const tm = T * 0.42;
        g.save();
        g.shadowColor = 'rgba(159,18,57,0.28)';
        g.shadowBlur = T * 0.5;
        g.shadowOffsetY = T * 0.16;
        g.beginPath();
        rr(g, -tm, -tm, L.mw + tm * 2, L.mh + tm * 2, T * 0.55);
        g.fillStyle = '#fda4af';
        g.fill();
        g.restore();
        g.save();
        g.beginPath();
        rr(g, -tm, -tm, L.mw + tm * 2, L.mh + tm * 2, T * 0.55);
        g.clip();
        g.lineWidth = T * 0.16;
        g.strokeStyle = 'rgba(255,255,255,0.45)';
        g.beginPath();
        rr(g, -tm + T * 0.06, -tm + T * 0.06, L.mw + tm * 2, L.mh + tm * 2, T * 0.55);
        g.stroke();
        g.strokeStyle = 'rgba(159,18,57,0.25)';
        g.beginPath();
        rr(g, -tm - T * 0.06, -tm - T * 0.06, L.mw + tm * 2, L.mh + tm * 2, T * 0.55);
        g.stroke();
        g.restore();
        // Floor
        g.beginPath();
        rr(g, -T * 0.08, -T * 0.08, L.mw + T * 0.16, L.mh + T * 0.16, T * 0.35);
        g.fillStyle = PAL.floor;
        g.fill();
        const frng = createRng(900);
        for (let i = 0; i < 260; i++) {
          g.fillStyle = frng() < 0.5 ? 'rgba(217,119,6,0.07)' : 'rgba(255,255,255,0.6)';
          g.beginPath();
          g.arc(frng() * L.mw, frng() * L.mh, 0.6 + frng() * 1.3, 0, Math.PI * 2);
          g.fill();
        }
        // Tunnel mouths
        for (const side of [-1, 1]) {
          const x0 = side < 0 ? -tm : L.mw;
          const tg = g.createLinearGradient(x0, 0, x0 + tm, 0);
          tg.addColorStop(side < 0 ? 0 : 1, 'rgba(136,19,55,0.55)');
          tg.addColorStop(side < 0 ? 1 : 0, 'rgba(255,247,224,1)');
          g.fillStyle = tg;
          g.fillRect(x0, TUNNEL_ROW * T + T * 0.1, tm, T * 0.8);
        }
        // Ghost house floor
        g.beginPath();
        rr(g, 9 * T - T * 0.1, 7 * T + T * 0.05, 3 * T + T * 0.2, T * 0.9, T * 0.3);
        g.fillStyle = PAL.rosePale;
        g.fill();

        // Clay walls
        const path = buildWallPath(createRng(31 + v * 101), v === 0 ? 0.02 : 0.045);
        if (v === 0) wallPath = path;
        g.save();
        g.shadowColor = 'rgba(3,105,161,0.32)';
        g.shadowBlur = T * 0.28;
        g.shadowOffsetY = T * 0.13;
        g.fillStyle = '#86cdf2';
        g.fill(path);
        g.restore();
        g.setTransform(1, 0, 0, 1, 0, 0);
        const o = T * 0.09;
        g.globalAlpha = 0.55;
        g.drawImage(rimLayer(path, fullW, fullH, PAL.skyDeep, -o, -o), 0, 0);
        g.globalAlpha = 0.5;
        g.drawImage(rimLayer(path, fullW, fullH, '#0284c7', -o * 0.45, -o * 0.45), 0, 0);
        g.globalAlpha = 0.85;
        g.drawImage(rimLayer(path, fullW, fullH, '#e0f5ff', o * 0.8, o * 0.8), 0, 0);
        g.globalAlpha = 1;
        g.setTransform(DPR, 0, 0, DPR, m * DPR, m * DPR);
        // Thumbprints + specks (same positions for every boil frame)
        g.save();
        g.clip(path);
        const trng = createRng(4242);
        for (let i = 0; i < 70; i++) {
          let wx = 0;
          let wy = 0;
          for (let tries = 0; tries < 20; tries++) {
            wx = Math.floor(trng() * COLS);
            wy = Math.floor(trng() * ROWS);
            if (MAP[wy][wx] === '#') break;
          }
          const cx = (wx + 0.5) * T + (trng() - 0.5) * T * 0.5;
          const cy = (wy + 0.5) * T + (trng() - 0.5) * T * 0.5;
          const rot = trng() * Math.PI;
          const rad = T * (0.12 + trng() * 0.14);
          for (let k = 0; k < 4; k++) {
            g.strokeStyle = k % 2 ? 'rgba(3,105,161,0.14)' : 'rgba(255,255,255,0.32)';
            g.lineWidth = Math.max(0.8, T * 0.025);
            g.beginPath();
            g.ellipse(cx, cy, rad * (1 - k * 0.2), rad * 0.7 * (1 - k * 0.2), rot, 0.2, Math.PI * 1.6);
            g.stroke();
          }
        }
        for (let i = 0; i < 180; i++) {
          g.fillStyle = trng() < 0.5 ? 'rgba(255,255,255,0.45)' : 'rgba(7,89,133,0.18)';
          g.beginPath();
          g.arc(trng() * L.mw, trng() * L.mh, 0.5 + trng() * 1.1, 0, Math.PI * 2);
          g.fill();
        }
        g.restore();
        mazeLayers.push(cv);
      }

      // Glossy clay pellet sprite
      {
        const s = Math.ceil(T * 0.6);
        const { cv, g } = makeCanvas(s, s);
        const r = Math.max(2, T * 0.11);
        const cx = s / 2;
        const cy = s / 2;
        g.fillStyle = 'rgba(159,18,57,0.2)';
        g.beginPath();
        g.ellipse(cx, cy + r * 0.8, r * 1.05, r * 0.45, 0, 0, Math.PI * 2);
        g.fill();
        const gr = g.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r);
        gr.addColorStop(0, '#ffe4e6');
        gr.addColorStop(0.45, PAL.rose);
        gr.addColorStop(1, PAL.roseDeep);
        g.fillStyle = gr;
        g.beginPath();
        g.arc(cx, cy, r, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = 'rgba(255,255,255,0.9)';
        g.beginPath();
        g.arc(cx - r * 0.35, cy - r * 0.38, r * 0.28, 0, Math.PI * 2);
        g.fill();
        pelletSprite = { cv, s };
      }
      cacheMap[cacheKey] = { bgLayer, mazeLayers, wallPath, pelletSprite, layerMargin };
    }

    function createRng(seed) {
      if (ctx.utils.createSeededRng) return ctx.utils.createSeededRng(seed);
      let s = seed;
      return () => {
        s = (s * 9301 + 49297) % 233280;
        return s / 233280;
      };
    }

    // ---------------- State ----------------
    const held = { 1: [], 2: [] };
    let S = null;
    let particles = [];
    let splats = [];
    let beams = [];
    let rings = [];
    let squashes = [];
    let callouts = [];
    let bigCallouts = [];
    let sched = [];
    let realClock = 0;
    let lastHud = '';
    let tutT = 3.6;
    let rematchRect = { x: 0, y: 0, w: 0, h: 0 };
    let acc = 0;

    const GHOST_DEFS = [
      { name: '1号', color: '#f9a8d4', dark: '#db2777', light: '#fdf2f8', role: 'chase', start: { x: 10, y: 5 }, release: 0, patrol: [] },
      { name: '2号', color: '#c4b5fd', dark: '#7c3aed', light: '#f5f3ff', role: 'patrol', start: { x: 9, y: 7 }, release: 2.5, patrol: [{ x: 19, y: 1 }, { x: 15, y: 3 }, { x: 19, y: 5 }] },
      { name: '3号', color: '#86efac', dark: '#16a34a', light: '#f0fdf4', role: 'patrol', start: { x: 10, y: 7 }, release: 5, patrol: [{ x: 1, y: 13 }, { x: 4, y: 11 }, { x: 1, y: 9 }] },
      { name: '4号', color: '#fdba74', dark: '#ea580c', light: '#fff7ed', role: 'patrol', start: { x: 11, y: 7 }, release: 7.5, patrol: [{ x: 19, y: 13 }, { x: 16, y: 11 }, { x: 19, y: 9 }] },
    ];

    function newStats() {
      return { pacTotal: 0, pellets: 0, ghostsEaten: 0, clears: 0, best: 0, catches: 0, traps: 0, switches: 0, rounds: 0 };
    }

    function makeGhost(i) {
      const d = GHOST_DEFS[i];
      return {
        id: i, name: d.name, color: d.color, dark: d.dark, light: d.light, role: d.role, patrol: d.patrol, wp: 0,
        x: d.start.x, y: d.start.y, dx: -1, dy: 0, next: null,
        mode: 'normal', scared: false, houseT: 0,
        pl: { x: 0, y: 0, vx: 0, vy: 0 }, pr: { x: 0, y: 0, vx: 0, vy: 0 },
        sq: 1, jx: 0, jy: 0, wob: 0, trail: [], trailT: 0,
      };
    }

    function resetPositions() {
      const p = S.pac;
      p.x = PAC_START.x;
      p.y = PAC_START.y;
      p.dx = -1;
      p.dy = 0;
      p.fx = -1;
      p.fy = 0;
      p.next = null;
      p.deathT = 0;
      p.popped = false;
      S.ghosts = GHOST_DEFS.map((_, i) => makeGhost(i));
      for (const g of S.ghosts) {
        const d = GHOST_DEFS[g.id];
        if (d.release > 0) {
          g.mode = 'house';
          g.houseT = d.release;
          g.dx = 0;
          g.dy = 0;
        }
      }
      if (S.sel < 0 || S.sel > 3) S.sel = 0;
      S.frightT = 0;
      S.chain = 0;
    }

    function setupRound(isSwap) {
      S.pacP = S.half === 0 ? 1 : 2;
      S.ghostP = 3 - S.pacP;
      S.pellets = MAP.map((row) => row.split('').map((ch) => (ch === '.' ? 1 : ch === 'o' ? 2 : 0)));
      S.pellets[PAC_START.y][PAC_START.x] = 0;
      S.pelletsLeft = 0;
      for (const row of S.pellets) for (const v of row) if (v) S.pelletsLeft++;
      S.lives = 2;
      S.score = 0;
      S.roundGhosts = 0;
      S.roundPellets = 0;
      S.roundT = ROUND_TIME;
      S.warned = false;
      S.lastTickSec = 99;
      S.sel = 0;
      S.endReason = '';
      S.pac = { x: 0, y: 0, dx: -1, dy: 0, fx: -1, fy: 0, next: null, chomp: 0, mouth: 0.25, sq: 1, deathT: 0, popped: false, moving: false };
      resetPositions();
      S.phase = 'banner';
      S.phaseT = isSwap ? 2.5 : 2.6;
      S.bannerMax = S.phaseT;
      S.isSwap = isSwap;
      particles = [];
      splats = [];
      beams = [];
      rings = [];
      squashes = [];
      callouts = [];
      if (isSwap) {
        bigCallout('互换!', PAL.roseDeep, 1.2);
        sSwap();
      } else {
        sBanner();
      }
      updateHud();
    }

    function resetMatch() {
      held[1] = [];
      held[2] = [];
      bigCallouts = [];
      sched = [];
      S = {
        phase: 'banner', phaseT: 2.6, bannerMax: 2.6, pair: 1, half: 0, pts: { 1: 0, 2: 0 },
        stats: { 1: newStats(), 2: newStats() }, history: [], pairScores: { 1: null, 2: null },
        winner: 0, time: 0, f12: -1, hitStop: 0, shake: 0, matchOverT: 0, sirenT: 0, pairWinner: 0,
        pacP: 1, ghostP: 2, sel: 0, ghosts: [], pac: null, frightT: 0, chain: 0, isSwap: false,
      };
      lastHud = '';
      setupRound(false);
      ctx.reportState('playing');
      ctx.reportScore(0);
      updateHud();
    }

    function updateHud() {
      if (!S) return;
      const half = S.half === 0 ? '上半场' : '下半场';
      const str = `P1 ${S.pts[1]} : ${S.pts[2]} P2 · 第${S.pair}对${half} · P${S.pacP}吃豆 ${S.score}分 (先得${getTargetScore()}分)`;
      if (str !== lastHud) {
        lastHud = str;
        ctx.setHudInfo(str);
      }
    }

    // ---------------- Effects ----------------
    function callout(text, x, y, color, size = 1, dur = 1.1) {
      callouts.push({ text, x, y, color, size, life: dur, max: dur });
      if (callouts.length > 14) callouts.shift();
    }
    function bigCallout(text, color, dur = 1.1, sub = '') {
      bigCallouts.push({ text, color, sub, life: dur, max: dur });
      if (bigCallouts.length > 3) bigCallouts.shift();
    }
    function burst(x, y, n, color, speed = 6, size = 0.08, life = 0.6) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = speed * (0.3 + Math.random() * 0.9);
        particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: life * (0.6 + Math.random() * 0.6), max: life, r: size * (0.6 + Math.random() * 0.9), color });
      }
      if (particles.length > 420) particles.splice(0, particles.length - 420);
    }

    // ---------------- Audio (bespoke synthesis) ----------------
    const AU = ctx.audio;
    function later(ms, fn) {
      sched.push({ t: realClock + ms / 1000, fn });
    }
    let wakaFlip = false;
    function sWaka() {
      wakaFlip = !wakaFlip;
      if (wakaFlip) AU.playTone(290, 0.075, 'triangle', 0.13, 560);
      else AU.playTone(560, 0.075, 'triangle', 0.13, 290);
    }
    function sPower() {
      [392, 523, 659, 784, 1047, 1319].forEach((f, i) => later(i * 42, () => AU.playTone(f, 0.12, 'square', 0.07)));
      AU.playNoise(0.3, 0.1, 400, 3200);
    }
    function sSquish() {
      AU.playNoise(0.16, 0.3, 120, 1300);
      AU.playTone(440, 0.22, 'sine', 0.24, 70);
      later(90, () => AU.playTone(980, 0.09, 'triangle', 0.1, 1600));
    }
    function sEyesHome() {
      AU.playTone(520, 0.14, 'sine', 0.08, 1100);
    }
    function sDeath() {
      for (let i = 0; i < 9; i++) later(i * 95, () => AU.playTone(820 - i * 80, 0.12, 'square', 0.07, 760 - i * 80 - 120));
      later(980, () => {
        AU.playNoise(0.18, 0.28, 200, 2400);
        AU.playTone(180, 0.2, 'sine', 0.2, 60);
      });
    }
    function sSwitch() {
      AU.playTone(620, 0.07, 'sine', 0.15, 990);
      later(40, () => AU.playTone(1320, 0.05, 'triangle', 0.06));
    }
    function sSwap() {
      AU.playNoise(0.32, 0.14, 500, 4200);
      AU.playTone(392, 0.16, 'triangle', 0.16, 523);
      later(140, () => AU.playTone(523, 0.16, 'triangle', 0.16, 784));
      later(280, () => AU.playTone(784, 0.22, 'triangle', 0.14));
    }
    function sBanner() {
      [523, 659, 784].forEach((f, i) => later(i * 110, () => AU.playTone(f, 0.18, 'triangle', 0.14)));
    }
    function sGo() {
      AU.playTone(660, 0.1, 'triangle', 0.16);
      later(90, () => AU.playTone(990, 0.16, 'triangle', 0.16));
    }
    function sClear() {
      [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => later(i * 85, () => AU.playTone(f, 0.16, 'square', 0.08)));
    }
    function sTick() {
      AU.playTone(1150, 0.04, 'square', 0.06);
    }
    function sWin() {
      [523, 659, 784, 1047].forEach((f, i) => later(i * 130, () => {
        AU.playTone(f, 0.35, 'triangle', 0.15);
        AU.playTone(f * 1.5, 0.3, 'sine', 0.06);
      }));
    }
    function sBoing() {
      AU.playTone(170, 0.22, 'sine', 0.18, 520);
    }

    // ---------------- Movement ----------------
    function isCentered(m) {
      return Math.abs(m.x - Math.round(m.x)) < 1e-4 && Math.abs(m.y - Math.round(m.y)) < 1e-4;
    }
    function wrapX(m) {
      if (m.x < -0.5) m.x += COLS;
      else if (m.x > COLS - 0.5) m.x -= COLS;
    }
    function moveEntity(m, dist, decide, can) {
      let rem = dist;
      let guard = 0;
      m.moving = false;
      while (rem > 1e-7 && guard++ < 8) {
        if (isCentered(m)) {
          m.x = Math.round(m.x);
          m.y = Math.round(m.y);
          wrapX(m);
          decide(m);
          if (!m.dx && !m.dy) return;
          if (!can(m, m.x + m.dx, m.y + m.dy)) {
            m.dx = 0;
            m.dy = 0;
            return;
          }
          const step = Math.min(rem, 1);
          m.x += m.dx * step;
          m.y += m.dy * step;
          rem -= step;
          m.moving = true;
        } else {
          let d;
          if (m.dx > 0) d = Math.ceil(m.x) - m.x;
          else if (m.dx < 0) d = m.x - Math.floor(m.x);
          else if (m.dy > 0) d = Math.ceil(m.y) - m.y;
          else if (m.dy < 0) d = m.y - Math.floor(m.y);
          else {
            m.x = Math.round(m.x);
            m.y = Math.round(m.y);
            continue;
          }
          if (d < 1e-9) d = 1;
          const step = Math.min(rem, d);
          m.x += m.dx * step;
          m.y += m.dy * step;
          rem -= step;
          m.moving = true;
          if (step >= d - 1e-9) {
            m.x = Math.round(m.x);
            m.y = Math.round(m.y);
          }
        }
        wrapX(m);
      }
    }
    function reverseIfOpposite(m) {
      if (m.next && (m.dx || m.dy) && m.next.x === -m.dx && m.next.y === -m.dy) {
        m.dx = m.next.x;
        m.dy = m.next.y;
      }
    }
    function pacDecide(p) {
      if (p.next && pacCan(p.x + p.next.x, p.y + p.next.y)) {
        p.dx = p.next.x;
        p.dy = p.next.y;
      }
      if ((p.dx || p.dy) && !pacCan(p.x + p.dx, p.y + p.dy)) {
        p.dx = 0;
        p.dy = 0;
      }
    }
    const pacCanM = (m, x, y) => pacCan(x, y);
    const ghostCanM = (g, x, y) => ghostCan(g, x, y);

    function wrapDist2(a, b) {
      let dx = Math.abs(a.x - b.x);
      if (dx > COLS / 2) dx = COLS - dx;
      const dy = a.y - b.y;
      return dx * dx + dy * dy;
    }

    function pickByDist(g, map) {
      let best = null;
      let bestD = 1e9;
      for (const d of DIR_LIST) {
        const nx = wrapCol(g.x + d.x);
        const ny = g.y + d.y;
        if (!ghostCan(g, nx, ny)) continue;
        const v = map[ny] ? map[ny][nx] : 999;
        if (v < bestD) {
          bestD = v;
          best = d;
        }
      }
      if (best) {
        g.dx = best.x;
        g.dy = best.y;
      } else {
        g.dx = 0;
        g.dy = 0;
      }
    }

    function aiChoose(g) {
      const hasDir = g.dx || g.dy;
      let opts = DIR_LIST.filter((d) => ghostCan(g, g.x + d.x, g.y + d.y) && !(hasDir && d.x === -g.dx && d.y === -g.dy));
      if (!opts.length) opts = DIR_LIST.filter((d) => ghostCan(g, g.x + d.x, g.y + d.y));
      if (!opts.length) {
        g.dx = 0;
        g.dy = 0;
        return;
      }
      const pac = S.pac;
      let pick = null;
      if (g.scared) {
        if (Math.random() < 0.35) pick = opts[Math.floor(Math.random() * opts.length)];
        else {
          let bd = -1;
          for (const d of opts) {
            const v = wrapDist2({ x: g.x + d.x, y: g.y + d.y }, pac);
            if (v > bd) {
              bd = v;
              pick = d;
            }
          }
        }
      } else {
        let target;
        let randomness = 0.12;
        if (g.role === 'chase') target = pac;
        else if (wrapDist2(g, pac) < 3.2 * 3.2) target = pac;
        else {
          let wp = g.patrol[g.wp];
          if (wp && Math.hypot(g.x - wp.x, g.y - wp.y) < 1.6) {
            g.wp = (g.wp + 1) % g.patrol.length;
            wp = g.patrol[g.wp];
          }
          target = wp || pac;
          randomness = 0.22;
        }
        if (Math.random() < randomness) pick = opts[Math.floor(Math.random() * opts.length)];
        else {
          let bd = 1e9;
          for (const d of opts) {
            const v = wrapDist2({ x: g.x + d.x, y: g.y + d.y }, target);
            if (v < bd) {
              bd = v;
              pick = d;
            }
          }
        }
      }
      g.dx = pick.x;
      g.dy = pick.y;
    }

    function controlledDecide(g) {
      if (g.next && ghostCan(g, g.x + g.next.x, g.y + g.next.y)) {
        g.dx = g.next.x;
        g.dy = g.next.y;
      }
      if ((g.dx || g.dy) && !ghostCan(g, g.x + g.dx, g.y + g.dy)) {
        // friendly auto-cornering: follow a single bend so the commander can look away
        const opts = DIR_LIST.filter((d) => ghostCan(g, g.x + d.x, g.y + d.y) && !(d.x === -g.dx && d.y === -g.dy));
        if (opts.length === 1) {
          g.dx = opts[0].x;
          g.dy = opts[0].y;
        } else {
          g.dx = 0;
          g.dy = 0;
        }
      }
    }

    function ghostDecide(g) {
      if (g.mode === 'eyes') {
        if (g.x === HOME.x && g.y === HOME.y) {
          g.mode = 'house';
          g.houseT = 0.9;
          g.dx = 0;
          g.dy = 0;
          sEyesHome();
          burst(g.x, g.y, 10, g.color, 4, 0.08, 0.5);
          return;
        }
        pickByDist(g, DIST_HOME);
        return;
      }
      if (g.mode === 'exit') {
        if (g.x === EXIT.x && g.y === EXIT.y) {
          g.mode = 'normal';
          g.dx = Math.random() < 0.5 ? -1 : 1;
          g.dy = 0;
        } else {
          pickByDist(g, DIST_EXIT);
          return;
        }
      }
      if (g.mode !== 'normal') {
        g.dx = 0;
        g.dy = 0;
        return;
      }
      if (S.ghosts[S.sel] === g) controlledDecide(g);
      else aiChoose(g);
    }

    function ghostSpeed(g) {
      const sel = S.ghosts[S.sel] === g;
      let v;
      if (g.mode === 'eyes') return EYES_SPEED;
      if (g.mode === 'exit') v = EXIT_SPEED;
      else if (g.scared) v = sel ? SEL_SCARED_SPEED : SCARED_SPEED;
      else if (sel) v = SEL_SPEED;
      else v = g.role === 'chase' ? CHASE_SPEED : PATROL_SPEED;
      if (g.y === TUNNEL_ROW && (g.x < 3.5 || g.x > COLS - 4.5)) v *= 0.55;
      return v;
    }

    // ---------------- Game actions ----------------
    function heldDir(p) {
      const st = held[p];
      return st.length ? DIRS[st[st.length - 1]] : null;
    }

    function cycleGhost(auto = false) {
      const from = S.ghosts[S.sel];
      for (let k = 1; k <= 4; k++) {
        const i = (S.sel + k) % 4;
        const g = S.ghosts[i];
        if (g.mode === 'eyes') continue;
        if (i === S.sel) return;
        S.sel = i;
        const hd = heldDir(S.ghostP);
        g.next = hd || (g.dx || g.dy ? { x: g.dx, y: g.dy } : null);
        if (!auto) S.stats[S.ghostP].switches++;
        beams.push({ x1: from.x, y1: from.y, x2: g.x, y2: g.y, life: 0.35, max: 0.35, color: PCOLOR[S.ghostP] });
        burst(g.x, g.y, 8, PCOLOR[S.ghostP], 4, 0.07, 0.4);
        callout(auto ? `指挥转移 → ${g.name}` : `→ ${g.name}`, g.x, g.y - 0.9, PDEEP[S.ghostP], 0.8, 0.7);
        sSwitch();
        return;
      }
    }

    function onDirPress(p, d) {
      if (!S) return;
      const live = S.phase === 'banner' || S.phase === 'ready' || S.phase === 'play';
      if (!live) return;
      if (p === S.pacP) {
        S.pac.next = DIRS[d];
        if (S.phase !== 'play') {
          S.pac.fx = DIRS[d].x;
          S.pac.fy = DIRS[d].y;
        }
      } else {
        const g = S.ghosts[S.sel];
        if (g) g.next = DIRS[d];
      }
    }

    function onAction(p) {
      if (!S) return;
      const live = S.phase === 'banner' || S.phase === 'ready' || S.phase === 'play';
      if (live && p === S.ghostP) cycleGhost(false);
    }

    function addScore(n) {
      S.score += n;
      updateHud();
    }

    function checkClinch() {
      if (S.half !== 1 || S.phase !== 'play') return false;
      const target = S.pairScores[S.ghostP];
      if (target !== null && S.score > target) {
        bigCallout('反超!', PDEEP[S.pacP], 1.4, `P${S.pacP} 已超过 ${target} 分 · 本对胜负已定`);
        endRound('clinch');
        return true;
      }
      return false;
    }

    function eatPellets() {
      const p = S.pac;
      const tx = wrapCol(Math.round(p.x));
      const ty = Math.round(p.y);
      if (ty < 0 || ty >= ROWS) return;
      if (Math.abs(p.x - Math.round(p.x)) > 0.3 || Math.abs(p.y - ty) > 0.3) return;
      const v = S.pellets[ty][tx];
      if (!v) return;
      S.pellets[ty][tx] = 0;
      S.pelletsLeft--;
      S.roundPellets++;
      S.stats[S.pacP].pellets++;
      if (v === 1) {
        addScore(1);
        sWaka();
        burst(tx, ty, 3, PAL.rose, 3, 0.05, 0.35);
      } else {
        addScore(1);
        S.frightT = FRIGHT_TIME;
        S.chain = 0;
        S.sirenT = 0.2;
        for (const g of S.ghosts) {
          if (g.mode === 'normal' || g.mode === 'exit') {
            g.scared = true;
            if (g.mode === 'normal' && S.ghosts[S.sel] !== g && (g.dx || g.dy)) {
              g.dx = -g.dx;
              g.dy = -g.dy;
            }
          }
        }
        rings.push({ x: tx, y: ty, life: 1.3, max: 1.3 });
        S.shake = Math.max(S.shake, 5);
        S.hitStop = Math.max(S.hitStop, 0.05);
        burst(tx, ty, 22, `hsl(${Math.floor(Math.random() * 360)},90%,70%)`, 7, 0.1, 0.7);
        bigCallout('能量豆! 反击时间', PAL.pacDark, 1.1);
        sPower();
      }
      if (S.pelletsLeft <= 0) {
        addScore(50);
        S.stats[S.pacP].clears++;
        bigCallout('清场 +50!', PAL.roseDeep, 1.6);
        sClear();
        endRound('clear');
        return;
      }
      checkClinch();
    }

    function eatGhost(g) {
      const wasSel = S.ghosts[S.sel] === g;
      g.mode = 'eyes';
      g.scared = false;
      g.trail = [];
      S.chain++;
      S.roundGhosts++;
      S.stats[S.pacP].ghostsEaten++;
      addScore(10);
      S.hitStop = Math.max(S.hitStop, 0.12);
      S.shake = Math.max(S.shake, 7);
      squashes.push({ x: g.x, y: g.y, color: PAL.scared, life: 0.4, max: 0.4 });
      splats.push({ x: g.x, y: g.y, color: PAL.scared, life: 3, max: 3, rot: Math.random() * Math.PI, k: 0.8 + Math.random() * 0.4 });
      burst(g.x, g.y, 18, PAL.scared, 7, 0.1, 0.6);
      burst(g.x, g.y, 8, PAL.white, 5, 0.06, 0.4);
      callout('+10', g.x, g.y - 0.6, PAL.pacDark, 1.1, 1);
      if (S.chain >= 2) callout(`连吃 ×${S.chain}`, g.x, g.y - 1.4, PAL.roseDeep, 1.0, 1.2);
      sSquish();
      if (wasSel) cycleGhost(true);
      checkClinch();
    }

    function killPac(g) {
      const isSel = S.ghosts[S.sel] === g;
      S.lives--;
      S.stats[S.ghostP].catches++;
      if (!isSel) S.stats[S.ghostP].traps++;
      S.phase = 'dying';
      S.phaseT = 1.9;
      S.pac.deathT = 0;
      S.pac.popped = false;
      S.hitStop = 0.28;
      S.shake = 12;
      S.frightT = 0;
      for (const gg of S.ghosts) gg.scared = false;
      bigCallout(isSel ? '亲手抓获!' : '陷阱生效!', PDEEP[S.ghostP], 1.3, isSel ? `P${S.ghostP} 操控 ${g.name} 抓住了吃豆人` : `自动巡逻的 ${g.name} 堵住了退路`);
      burst(S.pac.x, S.pac.y, 10, g.color, 5, 0.09, 0.5);
      sBoing();
      sDeath();
    }

    function endRound(reason) {
      if (S.phase === 'roundEnd') return;
      S.phase = 'roundEnd';
      S.phaseT = 3.0;
      S.endReason = reason;
      S.pairScores[S.pacP] = S.score;
      const st = S.stats[S.pacP];
      st.pacTotal += S.score;
      st.best = Math.max(st.best, S.score);
      st.rounds++;
      if (reason === 'time') {
        bigCallout('时间到!', PAL.ink, 1.2);
        sTick();
      } else if (reason === 'lives') {
        sTick();
      }
      updateHud();
    }

    function afterRoundEnd() {
      if (S.half === 0) {
        S.half = 1;
        setupRound(true);
        return;
      }
      const a = S.pairScores[1] || 0;
      const b = S.pairScores[2] || 0;
      const w = a > b ? 1 : b > a ? 2 : 0;
      if (w) S.pts[w]++;
      S.pairWinner = w;
      S.history.push({ a, b, w });
      S.phase = 'pairEnd';
      S.phaseT = 3.4;
      ctx.reportScore(Math.max(S.pts[1], S.pts[2]));
      updateHud();
      if (w) {
        bigCallout(`P${w} 赢下本对!`, PDEEP[w], 1.5);
        sClear();
      } else {
        bigCallout('平局 · 本对无人得分', PAL.inkSoft, 1.5);
        sTick();
      }
    }

    function afterPairEnd() {
      const target = getTargetScore();
      if (S.pts[1] >= target || S.pts[2] >= target) {
        S.winner = S.pts[1] >= target ? 1 : 2;
        S.phase = 'matchover';
        S.matchOverT = 0;
        ctx.reportScore(Math.max(S.pts[1], S.pts[2]));
        ctx.reportState('won');
        sWin();
        updateHud();
        return;
      }
      S.pair++;
      S.half = 0;
      S.pairScores = { 1: null, 2: null };
      setupRound(true);
    }

    // ---------------- Simulation tick ----------------
    function sampleAnim() {
      const f = S.f12;
      const p = S.pac;
      if (p) {
        if (p.moving) p.mouth = 0.06 + 0.36 * Math.abs(Math.sin(p.chomp * Math.PI * 1.1));
        p.sq = 1 + (p.moving ? 0.07 * Math.sin(f * 1.7) : 0.035 * Math.sin(f * 0.9));
      }
      for (const g of S.ghosts) {
        g.sq = 1 + 0.06 * Math.sin(f * 1.3 + g.id * 2);
        g.wob = f + g.id;
        g.jx = (hash(f * 3.1 + g.id) - 0.5) * 0.05;
        g.jy = (hash(f * 7.7 + g.id) - 0.5) * 0.05;
        g.pl.vx += (hash(f + g.id * 11) - 0.5) * 2.2;
        g.pr.vy += (hash(f * 1.9 + g.id * 5) - 0.5) * 2.2;
      }
    }

    function updatePupil(e, tx, ty, k, damp, h) {
      e.vx += ((tx - e.x) * k - e.vx * damp) * h;
      e.vy += ((ty - e.y) * k - e.vy * damp) * h;
      e.x += e.vx * h;
      e.y += e.vy * h;
      const m = Math.hypot(e.x, e.y);
      if (m > 1) {
        e.x /= m;
        e.y /= m;
        e.vx *= -0.4;
        e.vy *= -0.4;
      }
    }

    function tickEffects(h) {
      for (const pt of particles) {
        pt.x += pt.vx * h;
        pt.y += pt.vy * h;
        pt.vx *= 1 - 4 * h;
        pt.vy *= 1 - 4 * h;
        pt.life -= h;
      }
      particles = particles.filter((pt) => pt.life > 0);
      for (const s of splats) s.life -= h;
      splats = splats.filter((s) => s.life > 0);
      for (const b of beams) b.life -= h;
      beams = beams.filter((b) => b.life > 0);
      for (const r of rings) r.life -= h;
      rings = rings.filter((r) => r.life > 0);
      for (const q of squashes) q.life -= h;
      squashes = squashes.filter((q) => q.life > 0);
      for (const co of callouts) {
        co.life -= h;
        co.y -= h * 0.9;
      }
      callouts = callouts.filter((co) => co.life > 0);
      for (const b of bigCallouts) b.life -= h;
      bigCallouts = bigCallouts.filter((b) => b.life > 0);
    }

    function tick(h) {
      S.time += h;
      const f = Math.floor(S.time * 12);
      if (f !== S.f12) {
        S.f12 = f;
        sampleAnim();
      }
      tickEffects(h);
      // googly pupils always alive
      for (const g of S.ghosts) {
        const tx = g.dx * 0.75;
        const ty = g.dy * 0.75 + (g.dx || g.dy ? 0 : 0.3);
        updatePupil(g.pl, tx, ty, 90, 7, h);
        updatePupil(g.pr, tx, ty, 60, 5, h);
        if (g.mode === 'eyes') {
          g.trailT -= h;
          if (g.trailT <= 0) {
            g.trailT = 0.045;
            g.trail.push({ x: g.x, y: g.y });
            if (g.trail.length > 6) g.trail.shift();
          }
        }
      }

      switch (S.phase) {
        case 'banner':
        case 'ready':
          S.phaseT -= h;
          if (S.phaseT <= 0) {
            S.phase = 'play';
            bigCallout('开始!', PAL.roseDeep, 0.7);
            sGo();
          }
          break;
        case 'play':
          playTick(h);
          break;
        case 'dying':
          S.pac.deathT += h;
          if (S.pac.deathT > 1.15 && !S.pac.popped) {
            S.pac.popped = true;
            burst(S.pac.x, S.pac.y, 26, PAL.pac, 7, 0.1, 0.8);
            S.shake = Math.max(S.shake, 6);
          }
          S.phaseT -= h;
          if (S.phaseT <= 0) {
            if (S.lives > 0) {
              resetPositions();
              S.phase = 'ready';
              S.phaseT = 1.3;
              bigCallout(`剩余 ${S.lives} 条命`, PDEEP[S.pacP], 1.1);
            } else {
              bigCallout('吃豆人全灭!', PDEEP[S.ghostP], 1.4);
              endRound('lives');
            }
          }
          break;
        case 'roundEnd':
          S.phaseT -= h;
          if (S.phaseT <= 0) afterRoundEnd();
          break;
        case 'pairEnd':
          S.phaseT -= h;
          if (S.phaseT <= 0) afterPairEnd();
          break;
        case 'matchover':
          S.matchOverT += h;
          break;
        default:
          break;
      }
    }

    function playTick(h) {
      S.roundT -= h;
      const sec = Math.ceil(S.roundT);
      if (S.roundT <= 10 && !S.warned) {
        S.warned = true;
        bigCallout('最后10秒!', PAL.roseDeep, 1.0);
      }
      if (S.roundT <= 10 && sec !== S.lastTickSec && sec > 0) {
        S.lastTickSec = sec;
        sTick();
      }
      if (S.roundT <= 0) {
        S.roundT = 0;
        endRound('time');
        return;
      }
      const pac = S.pac;
      const pd = heldDir(S.pacP);
      if (pd) pac.next = pd;
      const sg = S.ghosts[S.sel];
      const gd = heldDir(S.ghostP);
      if (gd && sg) sg.next = gd;
      reverseIfOpposite(pac);
      if (sg && sg.mode === 'normal') reverseIfOpposite(sg);
      if (sg && sg.mode === 'house') sg.mode = 'exit';

      if (S.frightT > 0) {
        S.frightT -= h;
        S.sirenT -= h;
        if (S.sirenT <= 0) {
          S.sirenT = 0.34;
          AU.playTone(200, 0.22, 'sine', 0.035, 270);
        }
        if (S.frightT <= 0) {
          S.frightT = 0;
          S.chain = 0;
          for (const g of S.ghosts) g.scared = false;
        }
      }
      for (const g of S.ghosts) {
        if (g.mode === 'house') {
          g.houseT -= h;
          if (g.houseT <= 0) g.mode = 'exit';
        }
      }

      const ox = pac.x;
      const oy = pac.y;
      const pspd = PAC_SPEED * (S.frightT > 0 ? 1.1 : 1);
      moveEntity(pac, pspd * h, pacDecide, pacCanM);
      if (pac.dx || pac.dy) {
        pac.fx = pac.dx;
        pac.fy = pac.dy;
      }
      let moved = Math.abs(pac.x - ox);
      if (moved > COLS / 2) moved = COLS - moved;
      moved += Math.abs(pac.y - oy);
      pac.chomp += moved;
      pac.moving = moved > 1e-5;
      eatPellets();
      if (S.phase !== 'play') return;

      for (const g of S.ghosts) {
        if (g.mode === 'house') continue;
        moveEntity(g, ghostSpeed(g) * h, ghostDecide, ghostCanM);
      }

      for (const g of S.ghosts) {
        if (g.mode !== 'normal' && g.mode !== 'exit') continue;
        if (wrapDist2(g, pac) < 0.58 * 0.58) {
          if (g.scared) {
            eatGhost(g);
            if (S.phase !== 'play') return;
          } else {
            killPac(g);
            return;
          }
        }
      }
    }

    // ---------------- Rendering helpers ----------------
    function clayText(txt, x, y, size, fill, align = 'center', outline = PAL.creamLight) {
      c.font = `900 ${size}px ${FONT}`;
      c.textAlign = align;
      c.textBaseline = 'middle';
      c.lineJoin = 'round';
      c.fillStyle = 'rgba(63,42,46,0.35)';
      c.fillText(txt, x, y + size * 0.1);
      c.lineWidth = Math.max(2, size * 0.2);
      c.strokeStyle = outline;
      c.strokeText(txt, x, y);
      c.fillStyle = fill;
      c.fillText(txt, x, y);
    }
    function plainText(txt, x, y, size, fill, align = 'left', weight = 800) {
      c.font = `${weight} ${size}px ${FONT}`;
      c.textAlign = align;
      c.textBaseline = 'middle';
      c.fillStyle = fill;
      c.fillText(txt, x, y);
    }
    function clayPanel(x, y, w, h, r, fill, edge, alpha = 1) {
      c.save();
      c.globalAlpha = alpha;
      c.shadowColor = 'rgba(159,18,57,0.22)';
      c.shadowBlur = 14;
      c.shadowOffsetY = 4;
      c.beginPath();
      rr(c, x, y, w, h, r);
      c.fillStyle = fill;
      c.fill();
      c.shadowColor = 'transparent';
      c.lineWidth = 2;
      c.strokeStyle = edge;
      c.stroke();
      c.beginPath();
      rr(c, x + 3, y + 2.5, w - 6, h - 6, Math.max(0, r - 2));
      c.lineWidth = 1.5;
      c.strokeStyle = 'rgba(255,255,255,0.7)';
      c.stroke();
      c.restore();
    }

    function drawMiniPac(x, y, r, angle = 0, color = PAL.pac) {
      c.save();
      c.translate(x, y);
      c.rotate(angle);
      c.beginPath();
      c.moveTo(0, 0);
      c.arc(0, 0, r, 0.6, Math.PI * 2 - 0.6);
      c.closePath();
      c.fillStyle = color;
      c.fill();
      c.lineWidth = Math.max(1, r * 0.16);
      c.strokeStyle = PAL.pacDark;
      c.stroke();
      c.restore();
    }
    function drawMiniGhost(x, y, r, color, dark) {
      c.save();
      c.translate(x, y);
      c.beginPath();
      c.arc(0, -r * 0.1, r, Math.PI, 0);
      c.lineTo(r, r * 0.8);
      for (let i = 0; i < 3; i++) {
        const xa = r - i * (2 * r / 3);
        const xb = xa - 2 * r / 3;
        c.quadraticCurveTo((xa + xb) / 2, r * 1.15, xb, r * 0.8);
      }
      c.closePath();
      c.fillStyle = color;
      c.fill();
      c.lineWidth = Math.max(1, r * 0.14);
      c.strokeStyle = dark;
      c.stroke();
      c.fillStyle = '#fff';
      c.beginPath();
      c.arc(-r * 0.36, -r * 0.15, r * 0.3, 0, Math.PI * 2);
      c.arc(r * 0.36, -r * 0.15, r * 0.3, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = PAL.ink;
      c.beginPath();
      c.arc(-r * 0.3, -r * 0.1, r * 0.14, 0, Math.PI * 2);
      c.arc(r * 0.42, -r * 0.1, r * 0.14, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }
    function drawHeart(x, y, s, filled) {
      c.save();
      c.translate(x, y);
      c.beginPath();
      c.moveTo(0, s * 0.35);
      c.bezierCurveTo(-s * 0.9, -s * 0.2, -s * 0.45, -s * 0.85, 0, -s * 0.38);
      c.bezierCurveTo(s * 0.45, -s * 0.85, s * 0.9, -s * 0.2, 0, s * 0.35);
      c.closePath();
      c.fillStyle = filled ? PAL.rose : 'rgba(124,90,96,0.18)';
      c.fill();
      c.lineWidth = 1.4;
      c.strokeStyle = filled ? PAL.roseDeep : 'rgba(124,90,96,0.35)';
      c.stroke();
      if (filled) {
        c.fillStyle = 'rgba(255,255,255,0.7)';
        c.beginPath();
        c.arc(-s * 0.25, -s * 0.3, s * 0.12, 0, Math.PI * 2);
        c.fill();
      }
      c.restore();
    }

    // ---------------- World rendering ----------------
    function drawMaze() {
      const idx = Math.floor(S.time * 4) % mazeLayers.length;
      const cv = mazeLayers[idx] || mazeLayers[0];
      if (!cv) return;
      const m = layerMargin;
      c.drawImage(cv, L.ox - m, L.oy - m, L.mw + m * 2, L.mh + m * 2);
      const T = L.T;
      // Rainbow clay pulse while powered
      if (wallPath && (S.frightT > 0 || rings.length)) {
        c.save();
        c.translate(L.ox, L.oy);
        c.clip(wallPath);
        if (S.frightT > 0) {
          c.globalAlpha = 0.18 + 0.08 * Math.sin(S.time * 8);
          c.fillStyle = `hsl(${(S.time * 140) % 360},90%,72%)`;
          c.fillRect(0, 0, L.mw, L.mh);
        }
        for (const r of rings) {
          const k = 1 - r.life / r.max;
          const rad = k * T * 16;
          c.globalAlpha = (1 - k) * 0.85;
          c.lineWidth = T * 1.4;
          c.strokeStyle = `hsl(${(k * 360 + S.time * 200) % 360},95%,70%)`;
          c.beginPath();
          c.arc((r.x + 0.5) * T, (r.y + 0.5) * T, rad, 0, Math.PI * 2);
          c.stroke();
        }
        c.restore();
      }
      // Ghost door (pink clay bar)
      const doorOpen = S.ghosts.some((g) => (g.mode === 'exit' || g.mode === 'eyes') && Math.abs(g.x - 10) < 0.6 && Math.abs(g.y - 6) < 1.2);
      c.save();
      c.beginPath();
      const dw = T * (doorOpen ? 0.5 : 1.1);
      rr(c, sx(10) - dw / 2, sy(6) - T * 0.09, dw, T * 0.18, T * 0.09);
      c.fillStyle = PAL.rose;
      c.fill();
      c.lineWidth = 1.2;
      c.strokeStyle = PAL.roseDeep;
      c.stroke();
      c.restore();
    }

    function drawPellets() {
      const T = L.T;
      const sp = pelletSprite;
      for (let y = 0; y < ROWS; y++) {
        for (let x = 0; x < COLS; x++) {
          const v = S.pellets[y][x];
          if (v === 1 && sp) {
            c.drawImage(sp.cv, sx(x) - sp.s / 2, sy(y) - sp.s / 2, sp.s, sp.s);
          } else if (v === 2) {
            const pulse = 1 + 0.16 * Math.sin(S.time * 7 + x);
            const r = T * 0.23 * pulse;
            const hue = (S.time * 120 + x * 40 + y * 25) % 360;
            const px = sx(x);
            const py = sy(y);
            c.fillStyle = `hsla(${hue},90%,70%,0.3)`;
            c.beginPath();
            c.arc(px, py, r * 1.7, 0, Math.PI * 2);
            c.fill();
            c.fillStyle = 'rgba(120,53,15,0.2)';
            c.beginPath();
            c.ellipse(px, py + r * 0.8, r, r * 0.4, 0, 0, Math.PI * 2);
            c.fill();
            const gr = c.createRadialGradient(px - r * 0.35, py - r * 0.4, r * 0.1, px, py, r);
            gr.addColorStop(0, '#ffffff');
            gr.addColorStop(0.4, `hsl(${hue},92%,72%)`);
            gr.addColorStop(1, `hsl(${(hue + 40) % 360},80%,50%)`);
            c.fillStyle = gr;
            c.beginPath();
            c.arc(px, py, r, 0, Math.PI * 2);
            c.fill();
            c.fillStyle = 'rgba(255,255,255,0.85)';
            c.beginPath();
            c.arc(px - r * 0.35, py - r * 0.38, r * 0.25, 0, Math.PI * 2);
            c.fill();
          }
        }
      }
    }

    function drawSplats() {
      const T = L.T;
      for (const s of splats) {
        const a = clamp(s.life / s.max, 0, 1);
        c.save();
        c.globalAlpha = a * 0.55;
        c.translate(sx(s.x), sy(s.y) + T * 0.2);
        c.rotate(s.rot);
        c.fillStyle = s.color;
        c.beginPath();
        c.ellipse(0, 0, T * 0.55 * s.k, T * 0.22, 0, 0, Math.PI * 2);
        c.fill();
        for (let i = 0; i < 5; i++) {
          const ang = i * 1.3;
          c.beginPath();
          c.arc(Math.cos(ang) * T * 0.6, Math.sin(ang) * T * 0.3, T * 0.07, 0, Math.PI * 2);
          c.fill();
        }
        c.restore();
      }
    }

    function forWrapped(x, fn) {
      fn(x);
      if (x < 0.6) fn(x + COLS);
      else if (x > COLS - 1.6) fn(x - COLS);
    }

    function drawPac() {
      const p = S.pac;
      if (!p) return;
      const T = L.T;
      const r = T * 0.42;
      const dying = S.phase === 'dying';
      if (dying && p.popped) return;
      const rx = ctx.smoothNet('p' + S.pacP + '_pacx', p.x, 0.26, 3.5);
      const ry = ctx.smoothNet('p' + S.pacP + '_pacy', p.y, 0.26, 3.5);
      forWrapped(rx, (wx) => {
        const px = sx(wx);
        const py = sy(ry);
        const jx = (hash(S.f12 * 2.3) - 0.5) * T * 0.03;
        const jy = (hash(S.f12 * 5.1) - 0.5) * T * 0.03;
        c.save();
        c.translate(px + jx, py + jy);
        // shadow + controller ring
        c.fillStyle = 'rgba(120,53,15,0.2)';
        c.beginPath();
        c.ellipse(0, r * 0.8, r * 0.95, r * 0.32, 0, 0, Math.PI * 2);
        c.fill();
        if (!dying) {
          c.strokeStyle = PCOLOR[S.pacP];
          c.lineWidth = Math.max(2, T * 0.07);
          c.beginPath();
          c.ellipse(0, r * 0.78, r * 1.12, r * 0.42, 0, 0, Math.PI * 2);
          c.stroke();
        }
        const ang = Math.atan2(p.fy, p.fx);
        c.rotate(ang);
        if (p.fx < 0) c.scale(1, -1);
        let mouth = p.mouth;
        let scale = 1;
        if (dying) {
          const k = clamp(p.deathT / 1.1, 0, 1);
          mouth = 0.2 + k * (Math.PI - 0.25);
          scale = 1 - Math.max(0, k - 0.85) * 2;
        }
        c.scale(p.sq * scale, (1 / p.sq) * scale);
        const path = new Path2D();
        path.moveTo(-r * 0.12, 0);
        path.arc(0, 0, r, mouth, Math.PI * 2 - mouth);
        path.closePath();
        const gr = c.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r * 1.05);
        gr.addColorStop(0, PAL.pacLight);
        gr.addColorStop(0.5, PAL.pac);
        gr.addColorStop(1, PAL.pacDark);
        c.fillStyle = gr;
        c.fill(path);
        c.lineWidth = Math.max(1, T * 0.035);
        c.strokeStyle = 'rgba(180,83,9,0.7)';
        c.stroke(path);
        c.save();
        c.clip(path);
        for (let k = 0; k < 3; k++) {
          c.strokeStyle = k % 2 ? 'rgba(180,83,9,0.18)' : 'rgba(255,255,255,0.35)';
          c.lineWidth = Math.max(0.8, T * 0.022);
          c.beginPath();
          c.ellipse(-r * 0.25, r * 0.4, r * (0.32 - k * 0.08), r * (0.22 - k * 0.05), 0.4, 0.3, Math.PI * 1.7);
          c.stroke();
        }
        c.restore();
        c.fillStyle = 'rgba(255,255,255,0.75)';
        c.beginPath();
        c.ellipse(-r * 0.38, -r * 0.42, r * 0.2, r * 0.12, -0.6, 0, Math.PI * 2);
        c.fill();
        if (mouth < 1.3) {
          c.fillStyle = PAL.ink;
          c.beginPath();
          c.arc(r * 0.12, -r * 0.52, r * 0.11, 0, Math.PI * 2);
          c.fill();
          c.fillStyle = '#fff';
          c.beginPath();
          c.arc(r * 0.09, -r * 0.55, r * 0.04, 0, Math.PI * 2);
          c.fill();
        }
        c.restore();
      });
      if (!dying) {
        const px = sx(rx);
        const py = sy(ry) - r * 1.55;
        const tw = T * 0.8;
        const th = T * 0.38;
        c.beginPath();
        rr(c, px - tw / 2, py - th / 2, tw, th, th / 2);
        c.fillStyle = PCOLOR[S.pacP];
        c.fill();
        plainText(`P${S.pacP}`, px, py + 0.5, Math.max(9, T * 0.27), '#fff', 'center', 900);
      }
    }

    function ghostBodyPath(r, wob) {
      const path = new Path2D();
      const R = r * 0.88;
      const top = -r * 0.12;
      const bottom = r * 0.7;
      path.moveTo(-R, bottom);
      path.lineTo(-R, top);
      path.arc(0, top, R, Math.PI, 0);
      path.lineTo(R, bottom);
      for (let i = 0; i < 3; i++) {
        const xa = R - i * (2 * R / 3);
        const xb = xa - 2 * R / 3;
        const amp = r * (0.3 + 0.1 * (((i + wob) % 2) ? 1 : -1));
        path.quadraticCurveTo((xa + xb) / 2, bottom + amp, xb, bottom);
      }
      path.closePath();
      return path;
    }

    function drawGoogly(ex, ey, re, pupil, rp) {
      c.fillStyle = '#fff';
      c.beginPath();
      c.arc(ex, ey, re, 0, Math.PI * 2);
      c.fill();
      c.lineWidth = Math.max(1, re * 0.14);
      c.strokeStyle = 'rgba(63,42,46,0.55)';
      c.stroke();
      const lim = re - rp - re * 0.06;
      c.fillStyle = PAL.ink;
      c.beginPath();
      c.arc(ex + pupil.x * lim, ey + pupil.y * lim, rp, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = 'rgba(255,255,255,0.9)';
      c.beginPath();
      c.arc(ex + pupil.x * lim - rp * 0.35, ey + pupil.y * lim - rp * 0.35, rp * 0.3, 0, Math.PI * 2);
      c.fill();
    }

    function drawGhost(g, gi) {
      const T = L.T;
      const r = T * 0.44;
      const selected = gi === S.sel && S.phase !== 'matchover';
      const nextIdx = nextGhostIndex();
      const gx = ctx.smoothNet('p' + S.ghostP + '_g' + gi + 'x', g.x, 0.26, 3.5);
      const gy = ctx.smoothNet('p' + S.ghostP + '_g' + gi + 'y', g.y, 0.26, 3.5);
      forWrapped(gx, (wx) => {
        let px = sx(wx) + g.jx * T;
        let py = sy(gy) + g.jy * T;
        if (g.mode === 'house') py += Math.sin(S.time * 5 + g.id * 1.7) * T * 0.12;
        // Selection halo
        if (selected) {
          const col = PCOLOR[S.ghostP];
          const pulse = 0.75 + 0.25 * Math.sin(S.time * 6);
          const hg = c.createRadialGradient(px, py, r * 0.4, px, py, T * 1.35);
          hg.addColorStop(0, col + 'cc');
          hg.addColorStop(0.55, col + '55');
          hg.addColorStop(1, col + '00');
          c.globalAlpha = pulse;
          c.fillStyle = hg;
          c.beginPath();
          c.arc(px, py, T * 1.35, 0, Math.PI * 2);
          c.fill();
          c.globalAlpha = 1;
          c.save();
          c.setLineDash([T * 0.18, T * 0.12]);
          c.lineDashOffset = -S.time * T * 1.2;
          c.lineWidth = Math.max(2, T * 0.07);
          c.strokeStyle = PDEEP[S.ghostP];
          c.beginPath();
          c.arc(px, py, T * 0.72, 0, Math.PI * 2);
          c.stroke();
          c.restore();
        } else if (gi === nextIdx && g.mode !== 'eyes') {
          c.save();
          c.setLineDash([T * 0.08, T * 0.12]);
          c.lineWidth = Math.max(1, T * 0.04);
          c.strokeStyle = PCOLOR[S.ghostP] + 'aa';
          c.beginPath();
          c.arc(px, py, T * 0.62, 0, Math.PI * 2);
          c.stroke();
          c.restore();
        }

        if (g.mode === 'eyes') {
          for (let i = 0; i < g.trail.length; i++) {
            const tp = g.trail[i];
            c.globalAlpha = (i + 1) / (g.trail.length + 1) * 0.35;
            c.fillStyle = '#fff';
            c.beginPath();
            c.arc(sx(tp.x) - r * 0.33, sy(tp.y) - r * 0.2, r * 0.22, 0, Math.PI * 2);
            c.arc(sx(tp.x) + r * 0.33, sy(tp.y) - r * 0.2, r * 0.22, 0, Math.PI * 2);
            c.fill();
          }
          c.globalAlpha = 1;
          drawGoogly(px - r * 0.33, py - r * 0.2, r * 0.3, g.pl, r * 0.15);
          drawGoogly(px + r * 0.33, py - r * 0.2, r * 0.3, g.pr, r * 0.15);
          return;
        }

        const flash = g.scared && S.frightT < 1.8 && (S.f12 % 4 < 2);
        const base = g.scared ? (flash ? '#f8fafc' : PAL.scared) : g.color;
        const dark = g.scared ? (flash ? '#94a3b8' : PAL.scaredDark) : g.dark;
        const light = g.scared ? PAL.scaredLight : g.light;
        c.save();
        c.translate(px, py);
        c.fillStyle = 'rgba(63,42,46,0.18)';
        c.beginPath();
        c.ellipse(0, r * 0.88, r * 0.9, r * 0.28, 0, 0, Math.PI * 2);
        c.fill();
        c.translate(0, r * 0.8);
        c.scale(1 / g.sq, g.sq);
        c.translate(0, -r * 0.8);
        const path = ghostBodyPath(r, g.wob);
        const gr = c.createRadialGradient(-r * 0.35, -r * 0.5, r * 0.1, 0, 0, r * 1.2);
        gr.addColorStop(0, light);
        gr.addColorStop(0.45, base);
        gr.addColorStop(1, dark);
        c.fillStyle = gr;
        c.fill(path);
        c.lineWidth = Math.max(1, T * 0.035);
        c.strokeStyle = dark;
        c.stroke(path);
        c.save();
        c.clip(path);
        for (let k = 0; k < 3; k++) {
          c.strokeStyle = k % 2 ? 'rgba(63,42,46,0.12)' : 'rgba(255,255,255,0.35)';
          c.lineWidth = Math.max(0.8, T * 0.022);
          c.beginPath();
          c.ellipse(r * 0.3, r * 0.42, r * (0.3 - k * 0.08), r * (0.2 - k * 0.05), -0.5, 0.2, Math.PI * 1.6);
          c.stroke();
        }
        c.restore();
        c.fillStyle = 'rgba(255,255,255,0.6)';
        c.beginPath();
        c.ellipse(-r * 0.42, -r * 0.55, r * 0.18, r * 0.1, -0.7, 0, Math.PI * 2);
        c.fill();
        if (g.scared) {
          drawGoogly(-r * 0.3, -r * 0.2, r * 0.2, g.pl, r * 0.09);
          drawGoogly(r * 0.3, -r * 0.2, r * 0.2, g.pr, r * 0.09);
          c.strokeStyle = flash ? PAL.roseDeep : PAL.creamLight;
          c.lineWidth = Math.max(1.2, T * 0.04);
          c.lineJoin = 'round';
          c.beginPath();
          for (let i = 0; i <= 6; i++) {
            const mx = -r * 0.45 + (i * r * 0.9) / 6;
            const my = r * 0.25 + (i % 2 ? -r * 0.08 : r * 0.04);
            if (i === 0) c.moveTo(mx, my);
            else c.lineTo(mx, my);
          }
          c.stroke();
        } else {
          drawGoogly(-r * 0.33, -r * 0.18, r * 0.3, g.pl, r * 0.15);
          drawGoogly(r * 0.33, -r * 0.18, r * 0.3, g.pr, r * 0.15);
        }
        c.restore();

        // Number badge
        const bx = px + r * 0.82;
        const by = py - r * 0.82;
        const br = Math.max(6, T * (selected ? 0.2 : 0.16));
        c.fillStyle = selected ? PCOLOR[S.ghostP] : PAL.creamLight;
        c.beginPath();
        c.arc(bx, by, br, 0, Math.PI * 2);
        c.fill();
        c.lineWidth = 1.2;
        c.strokeStyle = selected ? PDEEP[S.ghostP] : dark;
        c.stroke();
        plainText(String(g.id + 1), bx, by + 0.5, br * 1.25, selected ? '#fff' : dark, 'center', 900);
      });
    }

    function nextGhostIndex() {
      for (let k = 1; k <= 4; k++) {
        const i = (S.sel + k) % 4;
        if (S.ghosts[i] && S.ghosts[i].mode !== 'eyes') return i;
      }
      return -1;
    }

    function drawSelectionArrow() {
      if (S.phase === 'matchover' || S.phase === 'pairEnd') return;
      const g = S.ghosts[S.sel];
      if (!g) return;
      const T = L.T;
      const bob = Math.sin(S.time * 7) * T * 0.12;
      let px = sx(clamp(g.x, 0, COLS - 1));
      let py = sy(g.y) - T * 1.0 + bob;
      if (g.mode === 'house') py -= T * 0.1;
      const col = PCOLOR[S.ghostP];
      c.save();
      c.beginPath();
      c.moveTo(px, py + T * 0.28);
      c.lineTo(px - T * 0.24, py - T * 0.04);
      c.lineTo(px + T * 0.24, py - T * 0.04);
      c.closePath();
      c.fillStyle = col;
      c.fill();
      c.lineWidth = 2;
      c.strokeStyle = '#fff';
      c.stroke();
      const tw = T * 1.25;
      const th = T * 0.4;
      c.beginPath();
      rr(c, px - tw / 2, py - T * 0.06 - th, tw, th, th / 2);
      c.fillStyle = PDEEP[S.ghostP];
      c.fill();
      plainText(`P${S.ghostP} 操控`, px, py - T * 0.06 - th / 2 + 0.5, Math.max(9, T * 0.25), '#fff', 'center', 900);
      c.restore();
    }

    function drawEffects() {
      const T = L.T;
      for (const q of squashes) {
        const k = 1 - q.life / q.max;
        c.save();
        c.globalAlpha = 1 - k;
        c.translate(sx(q.x), sy(q.y) + T * 0.3);
        c.scale(1 + k * 0.9, Math.max(0.1, 1 - k * 0.9));
        c.fillStyle = q.color;
        c.beginPath();
        c.ellipse(0, -T * 0.3, T * 0.42, T * 0.42, 0, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }
      for (const b of beams) {
        const a = clamp(b.life / b.max, 0, 1);
        c.save();
        c.globalAlpha = a;
        c.strokeStyle = b.color;
        c.lineWidth = T * 0.16 * a + 1;
        c.lineCap = 'round';
        c.setLineDash([T * 0.12, T * 0.14]);
        c.beginPath();
        c.moveTo(sx(b.x1), sy(b.y1));
        c.lineTo(sx(b.x2), sy(b.y2));
        c.stroke();
        c.restore();
      }
      for (const pt of particles) {
        const a = clamp(pt.life / pt.max, 0, 1);
        c.globalAlpha = a;
        c.fillStyle = pt.color;
        c.beginPath();
        c.arc(sx(pt.x), sy(pt.y), Math.max(0.5, pt.r * T * (0.5 + a * 0.5)), 0, Math.PI * 2);
        c.fill();
      }
      c.globalAlpha = 1;
      for (const co of callouts) {
        const a = clamp(co.life / Math.min(0.35, co.max), 0, 1);
        const age = co.max - co.life;
        const pop = age < 0.15 ? 0.6 + (age / 0.15) * 0.55 : 1.15 - Math.min(0.15, (age - 0.15) * 0.6);
        c.save();
        c.globalAlpha = a;
        const x = clamp(sx(co.x), L.ox + T, L.ox + L.mw - T);
        const y = sy(co.y);
        c.translate(x, y);
        c.scale(pop, pop);
        clayText(co.text, 0, 0, Math.max(13, T * 0.5 * co.size), co.color);
        c.restore();
      }
    }

    // ---------------- HUD ----------------
    function drawTopBar() {
      const fs = L.fs;
      const maxX = W - 200;
      const h = L.topH;
      const A = maxX - 16;
      clayPanel(8, 6, maxX - 8, h - 12, 14, 'rgba(255,251,235,0.94)', 'rgba(251,113,133,0.55)');
      const cy = h / 2;
      // Pair block
      const x0 = 22;
      plainText(`第${S.pair}对 · ${S.half === 0 ? '上半场' : '下半场'}`, x0, cy - 10 * fs, Math.round(11 * fs + 1), PAL.inkSoft, 'left', 800);
      c.font = `900 ${Math.round(19 * fs)}px ${FONT}`;
      let x = x0;
      const parts = [['P1 ', PAL.roseDeep], [`${S.pts[1]}`, PAL.roseDeep], [' : ', PAL.ink], [`${S.pts[2]}`, PAL.skyDeep], [' P2', PAL.skyDeep]];
      for (const [t, col] of parts) {
        plainText(t, x, cy + 9 * fs, Math.round(19 * fs), col, 'left', 900);
        x += c.measureText(t).width;
      }
      // Pac block
      let px = 16 + A * 0.2;
      const pr = 10 * fs;
      drawMiniPac(px + pr, cy, pr, 0, PAL.pac);
      px += pr * 2 + 8 * fs;
      plainText(`P${S.pacP} 吃豆人`, px, cy - 9 * fs, Math.round(14 * fs), PDEEP[S.pacP], 'left', 900);
      for (let i = 0; i < 2; i++) drawHeart(px + 8 * fs + i * 18 * fs, cy + 10 * fs, 13 * fs, i < S.lives);
      const scoreX = px + 46 * fs;
      plainText(String(S.score).padStart(3, '0'), scoreX + 4 * fs, cy + 9 * fs, Math.round(22 * fs), PAL.ink, 'left', 900);
      plainText('分', scoreX + 54 * fs, cy + 12 * fs, Math.round(11 * fs), PAL.inkSoft, 'left', 800);
      // Timer
      const tx = 16 + A * 0.52;
      const low = S.roundT <= 10;
      const tsz = Math.round(22 * fs * (low ? 1 + 0.08 * Math.sin(S.time * 12) : 1));
      c.save();
      c.strokeStyle = low ? PAL.roseDeep : PAL.inkSoft;
      c.lineWidth = 2.2;
      c.beginPath();
      c.arc(tx + 9 * fs, cy, 9 * fs, 0, Math.PI * 2);
      c.stroke();
      const ta = -Math.PI / 2 + (1 - S.roundT / ROUND_TIME) * Math.PI * 2;
      c.beginPath();
      c.moveTo(tx + 9 * fs, cy);
      c.lineTo(tx + 9 * fs + Math.cos(ta) * 7 * fs, cy + Math.sin(ta) * 7 * fs);
      c.stroke();
      c.restore();
      plainText(`${Math.ceil(S.roundT)}s`, tx + 24 * fs, cy + 1, tsz, low ? PAL.roseDeep : PAL.ink, 'left', 900);
      // Target / benchmark
      const gx = 16 + A * 0.64;
      if (S.half === 1 && S.pairScores[S.ghostP] !== null) {
        const tgt = S.pairScores[S.ghostP];
        plainText(`需超过 P${S.ghostP} 的`, gx, cy - 10 * fs, Math.round(11 * fs + 1), PAL.inkSoft, 'left', 800);
        plainText(`${tgt} 分`, gx, cy + 8 * fs, Math.round(17 * fs), PDEEP[S.ghostP], 'left', 900);
        const bw = 62 * fs;
        const k = clamp(S.score / Math.max(1, tgt + 1), 0, 1);
        c.fillStyle = 'rgba(124,90,96,0.15)';
        c.fillRect(gx + 48 * fs, cy + 5 * fs, bw, 6 * fs);
        c.fillStyle = PCOLOR[S.pacP];
        c.fillRect(gx + 48 * fs, cy + 5 * fs, bw * k, 6 * fs);
      } else {
        plainText('上半场', gx, cy - 10 * fs, Math.round(11 * fs + 1), PAL.inkSoft, 'left', 800);
        plainText('立下标杆', gx, cy + 8 * fs, Math.round(16 * fs), PAL.ink, 'left', 900);
      }
      // Ghost commander block
      const cx2 = 16 + A * 0.79;
      drawMiniGhost(cx2 + 10 * fs, cy, 10 * fs, PCOLOR[S.ghostP], PDEEP[S.ghostP]);
      plainText(`P${S.ghostP} 幽灵指挥官`, cx2 + 25 * fs, cy - 9 * fs, Math.round(13 * fs), PDEEP[S.ghostP], 'left', 900);
      const sg = S.ghosts[S.sel];
      plainText(`操控 ${sg ? sg.name : '-'} · ${ACT_LABEL[S.ghostP]}切换`, cx2 + 25 * fs, cy + 10 * fs, Math.round(11 * fs + 1), PAL.inkSoft, 'left', 800);
    }

    function drawBottomStrip() {
      const h = L.botH;
      const y = H - h - 4;
      clayPanel(8, y, W - 16, h, h / 2, 'rgba(255,251,235,0.9)', 'rgba(14,165,233,0.4)');
      const segs = [
        '吃豆方: WASD/IJKL移动 ｜ 幽灵方: 方向操控 · F/O切换4只幽灵',
        `本局: P${S.pacP}=吃豆(${KEYS_LABEL[S.pacP]}) · P${S.ghostP}=幽灵(${KEYS_LABEL[S.ghostP]}+${ACT_LABEL[S.ghostP]})`,
        '豆+1 · 吃幽灵+10 · 清场+50 · 每局互换',
      ];
      let size = clamp(Math.round(h * 0.42), 10, 13);
      let text = segs.join('  ｜  ');
      c.font = `800 ${size}px ${FONT}`;
      if (c.measureText(text).width > W - 40) {
        text = `${segs[0]}  ｜  ${segs[1]}`;
        if (c.measureText(text).width > W - 40) text = segs[0];
      }
      while (size > 9) {
        c.font = `800 ${size}px ${FONT}`;
        if (c.measureText(text).width <= W - 40) break;
        size--;
      }
      plainText(text, W / 2, y + h / 2 + 0.5, size, PAL.inkSoft, 'center', 800);
    }

    function drawSidePanels() {
      if (L.sideW < 150) return;
      const pw = Math.min(210, L.sideW);
      const ph = Math.min(L.mh * 0.8, 300);
      const py = L.oy + (L.mh - ph) / 2;
      for (const p of [1, 2]) {
        const px = p === 1 ? (L.ox - 26 - pw) : (L.ox + L.mw + 26);
        const isPac = p === S.pacP;
        clayPanel(px, py, pw, ph, 18, 'rgba(255,251,235,0.92)', PCOLOR[p]);
        const cx = px + pw / 2;
        clayText(`P${p}`, cx, py + 30, 26, PDEEP[p]);
        if (isPac) drawMiniPac(cx, py + 76, 22, Math.sin(S.time * 3) * 0.2, PAL.pac);
        else {
          const g = S.ghosts[S.sel];
          drawMiniGhost(cx, py + 76, 22, g ? g.color : PCOLOR[p], g ? g.dark : PDEEP[p]);
        }
        plainText(isPac ? '吃豆人' : '幽灵指挥官', cx, py + 116, 18, PAL.ink, 'center', 900);
        plainText(isPac ? `${KEYS_LABEL[p]} 移动` : `${KEYS_LABEL[p]} 操控 · ${ACT_LABEL[p]} 切换`, cx, py + 140, 12, PAL.inkSoft, 'center', 800);
        const st = S.stats[p];
        const rows = [
          ['本对吃豆', S.pairScores[p] === null ? (isPac ? `${S.score}…` : '待上场') : `${S.pairScores[p]}`],
          ['吃豆总分', `${st.pacTotal}`],
          ['抓捕次数', `${st.catches}`],
          ['陷阱抓捕', `${st.traps}`],
        ];
        rows.forEach(([k, v], i) => {
          const ry = py + 172 + i * 26;
          if (ry > py + ph - 14) return;
          plainText(k, px + 18, ry, 12, PAL.inkSoft, 'left', 800);
          plainText(v, px + pw - 18, ry, 15, PDEEP[p], 'right', 900);
        });
      }
    }

    // ---------------- Overlays ----------------
    function drawBanner() {
      if (S.phase !== 'banner') return;
      const T = L.T;
      const age = S.bannerMax - S.phaseT;
      const pop = age < 0.25 ? 0.7 + (age / 0.25) * 0.3 + Math.sin((age / 0.25) * Math.PI) * 0.08 : 1;
      const alpha = clamp(S.phaseT / 0.3, 0, 1);
      const bw = Math.min(L.mw * 0.9, 640);
      const big = clamp(Math.round(bw / 19), 15, 32);
      const bh = big * 5.6;
      const cx = L.ox + L.mw / 2;
      const cy = L.oy + L.mh * 0.42;
      c.save();
      c.globalAlpha = alpha;
      c.translate(cx, cy);
      c.scale(pop, pop);
      clayPanel(-bw / 2, -bh / 2, bw, bh, 20, 'rgba(255,251,235,0.93)', PAL.rose);
      plainText(`第${S.pair}对 · ${S.half === 0 ? '上半场' : '下半场 (角色互换)'}`, 0, -bh / 2 + big * 0.85, Math.round(big * 0.55), PAL.inkSoft, 'center', 800);
      const left = `P${S.pacP} = 吃豆人`;
      const right = `P${S.ghostP} = 幽灵指挥官`;
      c.font = `900 ${big}px ${FONT}`;
      const lw = c.measureText(left).width;
      const dw = c.measureText(' · ').width;
      const rw = c.measureText(right).width;
      let x = -(lw + dw + rw) / 2;
      clayText(left, x + lw / 2, -big * 0.35, big, PDEEP[S.pacP]);
      clayText(' · ', x + lw + dw / 2, -big * 0.35, big, PAL.ink);
      clayText(right, x + lw + dw + rw / 2, -big * 0.35, big, PDEEP[S.ghostP]);
      plainText(`P${S.pacP}: ${KEYS_LABEL[S.pacP]} 移动吃豆    P${S.ghostP}: ${KEYS_LABEL[S.ghostP]} 操控 · ${ACT_LABEL[S.ghostP]} 切换幽灵`, 0, big * 0.85, Math.round(big * 0.5), PAL.ink, 'center', 800);
      const sub = S.half === 1 && S.pairScores[S.ghostP] !== null
        ? `目标: 超过 P${S.ghostP} 的 ${S.pairScores[S.ghostP]} 分!`
        : '先立标杆: 吃得越多, 对手越难超越';
      plainText(sub, 0, big * 1.75, Math.round(big * 0.52), S.half === 1 ? PAL.roseDeep : PAL.inkSoft, 'center', 900);
      if (S.isSwap) {
        c.save();
        c.translate(bw / 2 - big * 1.2, -bh / 2 + big * 0.3);
        c.rotate(0.18);
        c.beginPath();
        rr(c, -big * 1.4, -big * 0.55, big * 2.8, big * 1.1, big * 0.3);
        c.fillStyle = PAL.rose;
        c.fill();
        c.lineWidth = 2;
        c.strokeStyle = '#fff';
        c.stroke();
        plainText('互换!', 0, 1, Math.round(big * 0.7), '#fff', 'center', 900);
        c.restore();
      }
      c.restore();
    }

    function drawReady() {
      if (S.phase !== 'ready') return;
      const T = L.T;
      clayText('预备!', L.ox + L.mw / 2, sy(9), Math.max(18, T * 0.75), PAL.pacDark);
    }

    function drawRoundEnd() {
      if (S.phase !== 'roundEnd') return;
      const age = 3.0 - S.phaseT;
      if (age < 0.45) return;
      const a = clamp((age - 0.45) / 0.25, 0, 1) * clamp(S.phaseT / 0.25, 0, 1);
      const bw = Math.min(L.mw * 0.86, 560);
      const big = clamp(Math.round(bw / 18), 15, 30);
      const bh = big * 5.4;
      const cx = L.ox + L.mw / 2;
      const cy = L.oy + L.mh * 0.45;
      const reasonText = { clear: '清场成功! +50', time: '时间到!', lives: '吃豆人全灭!', clinch: '反超锁定!' }[S.endReason] || '本局结束';
      c.save();
      c.globalAlpha = a;
      clayPanel(cx - bw / 2, cy - bh / 2, bw, bh, 20, 'rgba(255,251,235,0.95)', PCOLOR[S.pacP]);
      plainText(reasonText, cx, cy - bh / 2 + big * 0.9, Math.round(big * 0.6), PAL.inkSoft, 'center', 900);
      clayText(`P${S.pacP} 本局吃豆得分 ${S.score}`, cx, cy - big * 0.3, big, PDEEP[S.pacP]);
      plainText(`吃豆 ${S.roundPellets} 颗 · 吃幽灵 ${S.roundGhosts} 只 · 剩余 ${Math.max(0, S.lives)} 命`, cx, cy + big * 0.75, Math.round(big * 0.5), PAL.ink, 'center', 800);
      const nextLine = S.half === 0 ? `下一局互换: P${S.ghostP} 当吃豆人, 目标超过 ${S.score} 分` : '比较两局得分…';
      plainText(nextLine, cx, cy + big * 1.6, Math.round(big * 0.5), PAL.roseDeep, 'center', 900);
      c.restore();
    }

    function drawPairEnd() {
      if (S.phase !== 'pairEnd') return;
      const age = 3.4 - S.phaseT;
      const a = clamp(age / 0.25, 0, 1) * clamp(S.phaseT / 0.25, 0, 1);
      const bw = Math.min(L.mw * 0.86, 560);
      const big = clamp(Math.round(bw / 18), 15, 30);
      const bh = big * 7.2;
      const cx = L.ox + L.mw / 2;
      const cy = L.oy + L.mh * 0.47;
      const last = S.history[S.history.length - 1] || { a: 0, b: 0, w: 0 };
      c.save();
      c.globalAlpha = a;
      clayPanel(cx - bw / 2, cy - bh / 2, bw, bh, 20, 'rgba(255,251,235,0.96)', last.w ? PCOLOR[last.w] : PAL.inkSoft);
      plainText(`第${S.pair}对 · 吃豆得分对决`, cx, cy - bh / 2 + big * 0.85, Math.round(big * 0.6), PAL.inkSoft, 'center', 900);
      const maxV = Math.max(1, last.a, last.b);
      const grow = clamp((age - 0.2) / 0.9, 0, 1);
      const barW = bw - big * 6;
      [[1, last.a], [2, last.b]].forEach(([p, v], i) => {
        const by = cy - big * 1.3 + i * big * 1.35;
        plainText(`P${p}`, cx - bw / 2 + big * 0.8, by, Math.round(big * 0.7), PDEEP[p], 'left', 900);
        c.fillStyle = 'rgba(124,90,96,0.12)';
        c.beginPath();
        rr(c, cx - bw / 2 + big * 2.4, by - big * 0.38, barW, big * 0.76, big * 0.38);
        c.fill();
        c.fillStyle = PCOLOR[p];
        c.beginPath();
        rr(c, cx - bw / 2 + big * 2.4, by - big * 0.38, Math.max(big * 0.76, barW * (v / maxV) * grow), big * 0.76, big * 0.38);
        c.fill();
        plainText(`${Math.round(v * grow)}`, cx + bw / 2 - big * 0.8, by, Math.round(big * 0.7), PAL.ink, 'right', 900);
      });
      const res = last.w ? `P${last.w} 赢下本对!` : '平局 · 无人得分';
      clayText(res, cx, cy + big * 1.75, big, last.w ? PDEEP[last.w] : PAL.inkSoft);
      plainText(`对局比分  P1 ${S.pts[1]} : ${S.pts[2]} P2  (先得 ${getTargetScore()} 对夺冠)`, cx, cy + big * 2.75, Math.round(big * 0.5), PAL.ink, 'center', 800);
      c.restore();
    }

    function drawBigCallouts() {
      const cx = L.ox + L.mw / 2;
      let i = 0;
      for (const b of bigCallouts) {
        if (S.phase === 'banner' && b.text === '互换!') continue;
        const age = b.max - b.life;
        const a = clamp(b.life / 0.3, 0, 1);
        const pop = age < 0.18 ? 0.5 + (age / 0.18) * 0.7 : 1.2 - Math.min(0.2, (age - 0.18) * 0.8);
        const size = clamp(Math.round(L.T * 1.0), 20, 46);
        const y = L.oy + L.mh * 0.2 + i * size * 1.5;
        c.save();
        c.globalAlpha = a;
        c.translate(cx, y);
        c.scale(pop, pop);
        clayText(b.text, 0, 0, size, b.color);
        if (b.sub) plainText(b.sub, 0, size * 0.85, Math.round(size * 0.36), PAL.ink, 'center', 800);
        c.restore();
        i++;
      }
    }

    function drawTutorial() {
      if (tutT <= 0) return;
      const a = clamp(tutT / 0.3, 0, 1) * 0.94;
      const T = L.T;
      const cw = Math.min(480, L.mw * 0.94);
      const fsz = clamp(Math.round(cw / 34), 10, 14);
      const ch = fsz * 9.4;
      const cx = L.ox + (L.mw - cw) / 2;
      const cy = L.oy + L.mh - ch - T * 0.35;
      c.save();
      c.globalAlpha = a;
      clayPanel(cx, cy, cw, ch, 16, 'rgba(255,251,235,0.9)', PAL.sky);
      const dW = fsz * 6.2;
      // mini diagram: pac vs ghosts, one haloed, cycle arrow
      const dx = cx + fsz * 0.9;
      const dy = cy + ch / 2;
      drawMiniPac(dx + fsz * 0.9, dy - fsz * 1.6, fsz * 0.85, 0);
      plainText('VS', dx + fsz * 2.6, dy - fsz * 1.6, fsz, PAL.inkSoft, 'center', 900);
      const pos = [[0, 0], [1, 0], [0, 1], [1, 1]];
      const selI = Math.floor(realClock * 1.5) % 4;
      pos.forEach(([gx, gy], i) => {
        const x = dx + fsz * (0.9 + gx * 2.1);
        const y = dy + fsz * (0.4 + gy * 1.9);
        if (i === selI) {
          c.fillStyle = 'rgba(14,165,233,0.35)';
          c.beginPath();
          c.arc(x, y, fsz * 1.05, 0, Math.PI * 2);
          c.fill();
        }
        drawMiniGhost(x, y, fsz * 0.65, GHOST_DEFS[i].color, GHOST_DEFS[i].dark);
      });
      const tx = cx + dW + fsz * 0.6;
      plainText('玩法速览', tx, cy + fsz * 1.3, Math.round(fsz * 1.25), PAL.roseDeep, 'left', 900);
      plainText('任意键关闭', cx + cw - fsz * 0.8, cy + fsz * 1.3, Math.round(fsz * 0.8), PAL.inkSoft, 'right', 700);
      const lines = [
        '• 一人当吃豆人: 吃豆+1, 能量豆后吃幽灵+10',
        '• 另一人指挥全部4只幽灵, F/O 瞬间切换',
        '• 没被操控的幽灵自动巡逻 → 摆位设陷阱!',
        `• 每局互换角色, 比谁吃得多 · 先赢${getTargetScore()}对夺冠`,
      ];
      lines.forEach((ln, i) => {
        plainText(ln, tx, cy + fsz * (3.1 + i * 1.65), fsz, PAL.ink, 'left', 800);
      });
      c.restore();
    }

    function drawMatchOver() {
      if (S.phase !== 'matchover') return;
      const a = clamp(S.matchOverT / 0.35, 0, 1);
      c.save();
      c.globalAlpha = a;
      c.fillStyle = 'rgba(63,42,46,0.5)';
      c.fillRect(0, 0, W, H);
      const cw = Math.min(500, W - 30);
      const ch = Math.min(420, H - 30);
      const x = (W - cw) / 2;
      const y = (H - ch) / 2;
      const w = S.winner;
      clayPanel(x, y, cw, ch, 22, PAL.creamLight, PCOLOR[w] || PAL.rose);
      const s = clamp(ch / 420, 0.6, 1);
      plainText('🏆 吃豆攻守 · 角色轮换', W / 2, y + 30 * s, Math.round(13 * s), PAL.inkSoft, 'center', 800);
      clayText(`P${w} 吃豆王夺冠!`, W / 2, y + 68 * s, Math.round(28 * s), PDEEP[w]);
      clayText(`${S.pts[1]}  :  ${S.pts[2]}`, W / 2, y + 112 * s, Math.round(34 * s), PAL.ink);
      const tblY = y + 145 * s;
      const rows = [
        ['吃豆总分', 'pacTotal'],
        ['单局最高', 'best'],
        ['吃掉幽灵', 'ghostsEaten'],
        ['清场次数', 'clears'],
        ['当幽灵·抓捕', 'catches'],
        ['其中陷阱抓捕', 'traps'],
        ['幽灵切换次数', 'switches'],
      ];
      const rowH = 22 * s;
      c.beginPath();
      rr(c, x + 24, tblY - 4, cw - 48, rowH * (rows.length + 1) + 8, 12);
      c.fillStyle = 'rgba(254,243,199,0.8)';
      c.fill();
      const c1 = x + cw * 0.58;
      const c2 = x + cw * 0.82;
      plainText('P1', c1, tblY + rowH * 0.5, Math.round(14 * s), PAL.roseDeep, 'center', 900);
      plainText('P2', c2, tblY + rowH * 0.5, Math.round(14 * s), PAL.skyDeep, 'center', 900);
      rows.forEach(([label, key], i) => {
        const ry = tblY + rowH * (i + 1.5);
        plainText(label, x + 40, ry, Math.round(12.5 * s), PAL.inkSoft, 'left', 800);
        plainText(String(S.stats[1][key]), c1, ry, Math.round(14 * s), PAL.ink, 'center', 900);
        plainText(String(S.stats[2][key]), c2, ry, Math.round(14 * s), PAL.ink, 'center', 900);
      });
      const hist = S.history.map((hh, i) => `第${i + 1}对 ${hh.a}:${hh.b}`).slice(-4).join('  ·  ');
      plainText(hist, W / 2, tblY + rowH * (rows.length + 1) + 18 * s, Math.round(11.5 * s), PAL.inkSoft, 'center', 800);
      const bw = 220 * s;
      const bh = 44 * s;
      const bx = W / 2 - bw / 2;
      const by = y + ch - bh - 16 * s;
      rematchRect = { x: bx, y: by, w: bw, h: bh };
      c.beginPath();
      rr(c, bx, by, bw, bh, bh / 2);
      c.fillStyle = PCOLOR[w] || PAL.rose;
      c.fill();
      c.lineWidth = 2;
      c.strokeStyle = '#fff';
      c.stroke();
      plainText('再来一局 (空格 / 回车)', W / 2, by + bh / 2 + 0.5, Math.round(15 * s), '#fff', 'center', 900);
      c.restore();
    }

    function render() {
      if (ctx.isHeadlessFastForward?.()) return;
      c.setTransform(DPR, 0, 0, DPR, 0, 0);
      if (bgLayer) c.drawImage(bgLayer, 0, 0, W, H);
      else {
        c.fillStyle = PAL.cream;
        c.fillRect(0, 0, W, H);
      }
      c.save();
      if (S.shake > 0.2) c.translate(Math.sin((S.time || 0) * 97.3) * 0.5 * S.shake, Math.cos((S.time || 0) * 113.7) * 0.5 * S.shake);
      drawMaze();
      c.save();
      c.beginPath();
      c.rect(L.ox - L.T * 0.08, L.oy - L.T * 0.5, L.mw + L.T * 0.16, L.mh + L.T);
      c.clip();
      drawSplats();
      drawPellets();
      S.ghosts.forEach((g, i) => {
        if (g.mode === 'eyes' || g.mode === 'house') drawGhost(g, i);
      });
      S.ghosts.forEach((g, i) => {
        if (g.mode !== 'eyes' && g.mode !== 'house' && i !== S.sel) drawGhost(g, i);
      });
      const sg = S.ghosts[S.sel];
      if (sg && sg.mode !== 'eyes' && sg.mode !== 'house') drawGhost(sg, S.sel);
      drawPac();
      c.restore();
      drawEffects();
      drawSelectionArrow();
      c.restore();
      drawSidePanels();
      drawTopBar();
      drawBottomStrip();
      drawBanner();
      drawReady();
      drawRoundEnd();
      drawPairEnd();
      drawBigCallouts();
      drawTutorial();
      drawMatchOver();
    }

    // ---------------- Input ----------------
    ctx.onKey((e) => {
      if (PREVENT.has(e.code)) e.preventDefault();
      if (!S) return;
      if (tutT > 0.3 && !e.repeat) tutT = 0.3;
      const kd = KEY_DIR[e.code];
      if (kd) {
        const [p, d] = kd;
        const st = held[p];
        const i = st.indexOf(d);
        if (i >= 0) st.splice(i, 1);
        st.push(d);
        if (!e.repeat) onDirPress(p, d);
        return;
      }
      if (e.repeat) return;
      if (S.phase === 'matchover') {
        if ((e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyF') && S.matchOverT > 0.8) resetMatch();
        return;
      }
      const ap = KEY_ACT[e.code];
      if (ap) onAction(ap);
    }, 'keydown');

    ctx.onKey((e) => {
      const kd = KEY_DIR[e.code];
      if (!kd) return;
      const st = held[kd[0]];
      const i = st.indexOf(kd[1]);
      if (i >= 0) st.splice(i, 1);
    }, 'keyup');

    const onPointerDown = (e) => {
      if (!S) return;
      if (tutT > 0.3) tutT = 0.3;
      if (S.phase !== 'matchover' || S.matchOverT < 0.5) return;
      const rect = view.canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      const r = rematchRect;
      if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) resetMatch();
    };
    view.canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => view.canvas.removeEventListener('pointerdown', onPointerDown));

    function handleResize() {
      const sz = view.resize();
      W = sz.w;
      H = sz.h;
      DPR = sz.dpr || 1;
      computeLayout();
      buildLayers();
    }
    ctx.onResize(handleResize);

    computeLayout();
    buildLayers();
    resetMatch();

    ctx.raf((dt) => {
      dt = Math.min(0.05, Math.max(0, dt || 0));
      realClock += dt;
      if (sched.length) {
        const due = sched.filter((s) => s.t <= realClock);
        if (due.length) {
          sched = sched.filter((s) => s.t > realClock);
          for (const s of due) s.fn();
        }
      }
      if (tutT > 0) tutT -= dt;
      if (S.hitStop > 0) {
        S.hitStop -= dt;
      } else {
        acc += dt;
        let n = 0;
        while (acc >= STEP && n < 8) {
          tick(STEP);
          acc -= STEP;
          n++;
        }
        if (n >= 8) acc = 0;
      }
      S.shake = Math.max(0, S.shake - dt * 30);
      // keep layout in sync if container changed without a window resize
      const rect = container.getBoundingClientRect();
      if (Math.abs(Math.max(320, Math.floor(rect.width)) - W) > 1 || Math.abs(Math.max(240, Math.floor(rect.height)) - H) > 1) handleResize();
      render();
    });

    return {
      destroy() {
        sched = [];
        particles = [];
        mazeLayers = [];
      },
      restart() {
        resetMatch();
      },
    };
  },
};
