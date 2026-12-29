// g017 — 折光棱镜阵 (Optical Laser Prism)
// Visual Style: Darkroom Optical Laboratory (['#0b101b', '#38bdf8', '#fb7185'])

const DR = [-1, 0, 1, 0]; // 0:N, 1:E, 2:S, 3:W
const DC = [0, 1, 0, -1];
const SLASH_MAP = [1, 0, 3, 2];     // '/' : N<->E, S<->W
const BACKSLASH_MAP = [3, 2, 1, 0]; // '\' : N<->W, S<->E

const COLORS = {
  cyan: { core: '#e0f7ff', beam: '#38bdf8', glow: 'rgba(56, 189, 248, 0.55)', label: '蓝光' },
  rose: { core: '#ffe4ea', beam: '#fb7185', glow: 'rgba(251, 113, 133, 0.55)', label: '红光' },
};

const LEVELS = [
  {
    name: '实验 01 · 双镜折返',
    desc: '点击反射镜旋转角度，将蓝色激光导向光敏接收器。',
    cols: 6, rows: 5,
    items: [
      { r: 1, c: 0, type: 'emitter', dir: 1, color: 'cyan' },
      { r: 1, c: 4, type: 'mirror', rot: 0, sol: 1 },
      { r: 3, c: 4, type: 'mirror', rot: 1, sol: 0 },
      { r: 3, c: 1, type: 'target', color: 'cyan' },
      { r: 2, c: 2, type: 'wall' },
    ],
  },
  {
    name: '实验 02 · 一束双靶',
    desc: '半透分光棱镜会让光线同时直行并折射90°。',
    cols: 6, rows: 5,
    items: [
      { r: 2, c: 0, type: 'emitter', dir: 1, color: 'cyan' },
      { r: 2, c: 2, type: 'splitter', rot: 0, sol: 1 },
      { r: 2, c: 4, type: 'mirror', rot: 1, sol: 0 },
      { r: 4, c: 2, type: 'mirror', rot: 0, sol: 1 },
      { r: 0, c: 4, type: 'target', color: 'cyan' },
      { r: 4, c: 5, type: 'target', color: 'cyan' },
      { r: 1, c: 2, type: 'wall' },
      { r: 3, c: 4, type: 'wall' },
    ],
  },
  {
    name: '实验 03 · 玫瑰滤镜',
    desc: '穿过玫瑰色晶体会将激光波长转为红光，以匹配红光接收器。',
    cols: 7, rows: 5,
    items: [
      { r: 4, c: 0, type: 'emitter', dir: 1, color: 'cyan' },
      { r: 4, c: 2, type: 'splitter', rot: 1, sol: 0 },
      { r: 1, c: 2, type: 'mirror', rot: 1, sol: 0 },
      { r: 1, c: 4, type: 'filter', color: 'rose' },
      { r: 1, c: 5, type: 'mirror', rot: 0, sol: 1 },
      { r: 4, c: 6, type: 'target', color: 'cyan' },
      { r: 3, c: 5, type: 'target', color: 'rose' },
      { r: 3, c: 4, type: 'wall' },
      { r: 0, c: 3, type: 'wall' },
    ],
  },
  {
    name: '实验 04 · 三向分光',
    desc: '串联两枚分光棱镜，同时点亮三枚不同波长的接收器。',
    cols: 7, rows: 5,
    items: [
      { r: 0, c: 1, type: 'emitter', dir: 2, color: 'cyan' },
      { r: 2, c: 1, type: 'splitter', rot: 0, sol: 1 },
      { r: 4, c: 1, type: 'mirror', rot: 0, sol: 1 },
      { r: 2, c: 4, type: 'splitter', rot: 1, sol: 0 },
      { r: 0, c: 4, type: 'mirror', rot: 1, sol: 0 },
      { r: 0, c: 5, type: 'filter', color: 'rose' },
      { r: 4, c: 5, type: 'target', color: 'cyan' },
      { r: 2, c: 6, type: 'target', color: 'cyan' },
      { r: 0, c: 6, type: 'target', color: 'rose' },
      { r: 1, c: 3, type: 'wall' },
      { r: 3, c: 3, type: 'wall' },
    ],
  },
  {
    name: '实验 05 · 蓝红交响',
    desc: '两束独立激光可在真空中无干扰交叉穿过。',
    cols: 7, rows: 6,
    items: [
      { r: 1, c: 0, type: 'emitter', dir: 1, color: 'cyan' },
      { r: 4, c: 6, type: 'emitter', dir: 3, color: 'rose' },
      { r: 1, c: 3, type: 'mirror', rot: 0, sol: 1 },
      { r: 3, c: 3, type: 'splitter', rot: 0, sol: 1 },
      { r: 5, c: 3, type: 'mirror', rot: 0, sol: 1 },
      { r: 4, c: 1, type: 'mirror', rot: 0, sol: 1 },
      { r: 2, c: 1, type: 'splitter', rot: 1, sol: 0 },
      { r: 2, c: 5, type: 'mirror', rot: 1, sol: 0 },
      { r: 5, c: 6, type: 'target', color: 'cyan' },
      { r: 3, c: 5, type: 'target', color: 'cyan' },
      { r: 0, c: 1, type: 'target', color: 'rose' },
      { r: 0, c: 5, type: 'target', color: 'rose' },
      { r: 0, c: 3, type: 'wall' },
      { r: 4, c: 4, type: 'wall' },
    ],
  },
  {
    name: '实验 06 · 光学腔室',
    desc: '绕过吸光挡板，构建闭合式光学实验腔。',
    cols: 8, rows: 6,
    items: [
      { r: 5, c: 0, type: 'emitter', dir: 1, color: 'cyan' },
      { r: 5, c: 2, type: 'mirror', rot: 1, sol: 0 },
      { r: 1, c: 2, type: 'mirror', rot: 1, sol: 0 },
      { r: 1, c: 5, type: 'splitter', rot: 0, sol: 1 },
      { r: 1, c: 7, type: 'mirror', rot: 0, sol: 1 },
      { r: 3, c: 7, type: 'filter', color: 'rose' },
      { r: 5, c: 7, type: 'mirror', rot: 1, sol: 0 },
      { r: 3, c: 5, type: 'splitter', rot: 1, sol: 0 },
      { r: 3, c: 0, type: 'mirror', rot: 0, sol: 1 },
      { r: 5, c: 4, type: 'target', color: 'rose' },
      { r: 4, c: 5, type: 'target', color: 'cyan' },
      { r: 0, c: 0, type: 'target', color: 'cyan' },
      { r: 2, c: 4, type: 'wall' },
      { r: 4, c: 1, type: 'wall' },
      { r: 0, c: 5, type: 'wall' },
    ],
  },
  {
    name: '实验 07 · 四靶齐鸣',
    desc: '三级分光网络，每枚镜片的偏转都将牵动全局光路。',
    cols: 8, rows: 6,
    items: [
      { r: 2, c: 0, type: 'emitter', dir: 1, color: 'cyan' },
      { r: 2, c: 2, type: 'splitter', rot: 1, sol: 0 },
      { r: 0, c: 2, type: 'mirror', rot: 1, sol: 0 },
      { r: 0, c: 4, type: 'filter', color: 'rose' },
      { r: 0, c: 6, type: 'splitter', rot: 0, sol: 1 },
      { r: 2, c: 5, type: 'splitter', rot: 0, sol: 1 },
      { r: 2, c: 7, type: 'mirror', rot: 0, sol: 1 },
      { r: 5, c: 7, type: 'mirror', rot: 1, sol: 0 },
      { r: 4, c: 5, type: 'mirror', rot: 1, sol: 0 },
      { r: 4, c: 1, type: 'mirror', rot: 0, sol: 1 },
      { r: 0, c: 7, type: 'target', color: 'rose' },
      { r: 3, c: 6, type: 'target', color: 'rose' },
      { r: 5, c: 4, type: 'target', color: 'cyan' },
      { r: 0, c: 1, type: 'target', color: 'cyan' },
      { r: 1, c: 3, type: 'wall' },
      { r: 3, c: 4, type: 'wall' },
      { r: 5, c: 2, type: 'wall' },
    ],
  },
  {
    name: '实验 08 · 逆向滤波',
    desc: '红蓝双源双向交叉转换，精准校准四枚接收器。',
    cols: 8, rows: 7,
    items: [
      { r: 0, c: 0, type: 'emitter', dir: 1, color: 'rose' },
      { r: 6, c: 7, type: 'emitter', dir: 3, color: 'cyan' },
      { r: 0, c: 3, type: 'splitter', rot: 0, sol: 1 },
      { r: 0, c: 6, type: 'mirror', rot: 0, sol: 1 },
      { r: 2, c: 6, type: 'filter', color: 'cyan' },
      { r: 4, c: 6, type: 'mirror', rot: 1, sol: 0 },
      { r: 3, c: 3, type: 'splitter', rot: 1, sol: 0 },
      { r: 3, c: 0, type: 'mirror', rot: 1, sol: 0 },
      { r: 6, c: 5, type: 'mirror', rot: 0, sol: 1 },
      { r: 2, c: 5, type: 'splitter', rot: 0, sol: 1 },
      { r: 2, c: 2, type: 'filter', color: 'rose' },
      { r: 2, c: 1, type: 'mirror', rot: 1, sol: 0 },
      { r: 4, c: 4, type: 'target', color: 'cyan' },
      { r: 6, c: 3, type: 'target', color: 'rose' },
      { r: 5, c: 0, type: 'target', color: 'rose' },
      { r: 1, c: 5, type: 'target', color: 'cyan' },
      { r: 5, c: 1, type: 'target', color: 'rose' },
      { r: 1, c: 1, type: 'wall' },
      { r: 5, c: 4, type: 'wall' },
      { r: 4, c: 2, type: 'wall' },
    ],
  },
  {
    name: '实验 09 · 五联谐振',
    desc: '单束蓝光经四重分光与双滤镜点亮五枚传感器。',
    cols: 9, rows: 7,
    items: [
      { r: 3, c: 0, type: 'emitter', dir: 1, color: 'cyan' },
      { r: 3, c: 2, type: 'splitter', rot: 1, sol: 0 },
      { r: 0, c: 2, type: 'mirror', rot: 1, sol: 0 },
      { r: 0, c: 5, type: 'splitter', rot: 0, sol: 1 },
      { r: 0, c: 8, type: 'mirror', rot: 0, sol: 1 },
      { r: 2, c: 8, type: 'filter', color: 'rose' },
      { r: 2, c: 5, type: 'mirror', rot: 0, sol: 1 },
      { r: 3, c: 4, type: 'splitter', rot: 0, sol: 1 },
      { r: 3, c: 6, type: 'mirror', rot: 0, sol: 1 },
      { r: 5, c: 6, type: 'filter', color: 'rose' },
      { r: 6, c: 6, type: 'mirror', rot: 0, sol: 1 },
      { r: 5, c: 4, type: 'splitter', rot: 1, sol: 0 },
      { r: 5, c: 1, type: 'mirror', rot: 0, sol: 1 },
      { r: 4, c: 8, type: 'target', color: 'rose' },
      { r: 2, c: 7, type: 'target', color: 'cyan' },
      { r: 6, c: 8, type: 'target', color: 'rose' },
      { r: 6, c: 4, type: 'target', color: 'cyan' },
      { r: 1, c: 1, type: 'target', color: 'cyan' },
      { r: 1, c: 4, type: 'wall' },
      { r: 4, c: 3, type: 'wall' },
    ],
  },
  {
    name: '实验 10 · 六棱终极暗室',
    desc: '双激光发射器协同六大接收器，完成光学实验室终极标定。',
    cols: 9, rows: 7,
    items: [
      { r: 1, c: 0, type: 'emitter', dir: 1, color: 'cyan' },
      { r: 5, c: 8, type: 'emitter', dir: 3, color: 'rose' },
      { r: 1, c: 3, type: 'splitter', rot: 0, sol: 1 },
      { r: 1, c: 6, type: 'splitter', rot: 1, sol: 0 },
      { r: 0, c: 6, type: 'mirror', rot: 0, sol: 1 },
      { r: 0, c: 4, type: 'filter', color: 'rose' },
      { r: 4, c: 3, type: 'splitter', rot: 1, sol: 0 },
      { r: 6, c: 3, type: 'mirror', rot: 0, sol: 1 },
      { r: 4, c: 1, type: 'mirror', rot: 1, sol: 0 },
      { r: 5, c: 5, type: 'splitter', rot: 0, sol: 1 },
      { r: 5, c: 2, type: 'mirror', rot: 0, sol: 1 },
      { r: 3, c: 2, type: 'filter', color: 'cyan' },
      { r: 2, c: 5, type: 'mirror', rot: 1, sol: 0 },
      { r: 1, c: 8, type: 'target', color: 'cyan' },
      { r: 0, c: 1, type: 'target', color: 'rose' },
      { r: 6, c: 6, type: 'target', color: 'cyan' },
      { r: 6, c: 1, type: 'target', color: 'cyan' },
      { r: 2, c: 2, type: 'target', color: 'cyan' },
      { r: 2, c: 8, type: 'target', color: 'rose' },
      { r: 3, c: 4, type: 'wall' },
      { r: 0, c: 7, type: 'wall' },
    ],
  },
];

function traceRays(rows, cols, grid) {
  const segments = []; // { r1, c1, r2, c2, color }
  const litTargets = new Map(); // "r,c" -> Set(colors)
  const visited = new Set();
  const queue = [];

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const it = grid[r][c];
      if (it && it.type === 'emitter') {
        queue.push({ r, c, dir: it.dir, color: it.color });
      }
    }
  }

  let safety = 0;
  while (queue.length > 0 && safety < 400) {
    safety++;
    const ray = queue.shift();
    const key = `${ray.r},${ray.c},${ray.dir},${ray.color}`;
    if (visited.has(key)) continue;
    visited.add(key);

    let r = ray.r;
    let c = ray.c;
    const dir = ray.dir;
    let color = ray.color;
    const startR = r;
    const startC = c;

    while (true) {
      const nr = r + DR[dir];
      const nc = c + DC[dir];

      if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) {
        // Exit to bench edge
        segments.push({
          r1: startR, c1: startC,
          r2: r + DR[dir] * 0.5, c2: c + DC[dir] * 0.5,
          color,
        });
        break;
      }

      r = nr;
      c = nc;
      const cell = grid[r][c];
      if (!cell) continue;

      if (cell.type === 'wall' || cell.type === 'emitter') {
        segments.push({
          r1: startR, c1: startC,
          r2: r - DR[dir] * 0.34, c2: c - DC[dir] * 0.34,
          color,
          hit: true,
        });
        break;
      }

      if (cell.type === 'target') {
        segments.push({ r1: startR, c1: startC, r2: r, c2: c, color, hit: true });
        const tk = `${r},${c}`;
        if (!litTargets.has(tk)) litTargets.set(tk, new Set());
        litTargets.get(tk).add(color);
        break;
      }

      if (cell.type === 'filter') {
        segments.push({ r1: startR, c1: startC, r2: r, c2: c, color });
        queue.push({ r, c, dir, color: cell.color });
        break;
      }

      if (cell.type === 'mirror') {
        segments.push({ r1: startR, c1: startC, r2: r, c2: c, color });
        const nextDir = cell.rot === 0 ? SLASH_MAP[dir] : BACKSLASH_MAP[dir];
        queue.push({ r, c, dir: nextDir, color });
        break;
      }

      if (cell.type === 'splitter') {
        segments.push({ r1: startR, c1: startC, r2: r, c2: c, color });
        const refDir = cell.rot === 0 ? SLASH_MAP[dir] : BACKSLASH_MAP[dir];
        queue.push({ r, c, dir, color });
        queue.push({ r, c, dir: refDir, color });
        break;
      }
    }
  }

  return { segments, litTargets };
}

export default {
  id: 'g017',
  mount(container, ctx) {
    container.innerHTML = '';
    container.style.position = 'relative';
    container.style.width = '100%';
    container.style.height = '100%';
    container.style.overflow = 'hidden';
    container.style.background = '#0b101b';
    container.style.userSelect = 'none';

    const { canvas, ctx: c2d, resize } = ctx.utils.createHiDPICanvas(container);
    let W = container.clientWidth || 960;
    let H = container.clientHeight || 600;

    let levelIdx = 0;
    let rows = 5;
    let cols = 6;
    let grid = [];
    let items = [];
    let trace = { segments: [], litTargets: new Map() };
    let moves = 0;
    let totalScore = 0;
    let clearedSet = new Set();
    let history = [];
    let hoverCell = null;
    let hintTarget = null;
    let hintTimer = 0;
    let state = 'playing'; // 'playing' | 'charging' | 'level_clear' | 'all_clear'
    let chargeProgress = 0;
    let sparks = [];

    const layout = {
      ox: 0, oy: 0, cell: 64, benchW: 400, benchH: 320,
      buttons: [], levelPills: [], overlayBtns: [],
    };

    function isTargetSatisfied(it) {
      const colsHit = trace.litTargets.get(`${it.r},${it.c}`);
      if (!colsHit || colsHit.size === 0) return false;
      if (it.color === 'any') return true;
      return colsHit.has(it.color);
    }

    function countTargets() {
      let total = 0;
      let lit = 0;
      for (const it of items) {
        if (it.type === 'target') {
          total++;
          if (isTargetSatisfied(it)) lit++;
        }
      }
      return { lit, total };
    }

    function recomputeRays(allowWinCheck = true) {
      trace = traceRays(rows, cols, grid);
      const { lit, total } = countTargets();
      updateHud();
      if (allowWinCheck && state === 'playing' && total > 0 && lit === total) {
        state = 'charging';
        chargeProgress = 0;
        ctx.audio.playTone(440, 0.35, 'sine', 0.1, 880);
      }
    }

    function loadLevel(idx, keepScore = true) {
      levelIdx = ctx.utils.clamp(idx, 0, LEVELS.length - 1);
      const lv = LEVELS[levelIdx];
      rows = lv.rows;
      cols = lv.cols;
      grid = Array.from({ length: rows }, () => new Array(cols).fill(null));
      items = lv.items.map((it) => {
        const clone = {
          ...it,
          visualAngle: it.rot === 0 ? -Math.PI / 4 : Math.PI / 4,
          charge: 0,
        };
        grid[clone.r][clone.c] = clone;
        return clone;
      });
      moves = 0;
      history = [];
      hintTarget = null;
      hintTimer = 0;
      state = 'playing';
      chargeProgress = 0;
      sparks = [];
      if (!keepScore) {
        totalScore = 0;
        clearedSet.clear();
      }
      computeLayout();
      recomputeRays(false);
      ctx.reportState('playing');
      updateHud();
    }

    function updateHud() {
      const { lit, total } = countTargets();
      ctx.setHudInfo(`实验 ${levelIdx + 1}/${LEVELS.length} · 接收器 ${lit}/${total} · 旋转 ${moves}次 · 得分 ${totalScore}`);
    }

    function computeLayout() {
      const padX = Math.max(20, W * 0.035);
      const headerH = 68;
      const footerH = 64;
      const pillBarH = 34;

      const availW = W - padX * 2;
      const availH = H - headerH - footerH - pillBarH - 28;
      const cell = Math.max(40, Math.min(Math.floor(availW / cols), Math.floor(availH / rows), 84));
      const benchW = cell * cols;
      const benchH = cell * rows;
      const ox = Math.floor((W - benchW) / 2);
      const oy = Math.floor(headerH + pillBarH + (availH - benchH) / 2 + 8);

      layout.cell = cell;
      layout.benchW = benchW;
      layout.benchH = benchH;
      layout.ox = ox;
      layout.oy = oy;

      // Top level selector pills
      const pillW = Math.min(48, Math.floor((Math.min(W - 40, 620) - (LEVELS.length - 1) * 6) / LEVELS.length));
      const totalPillW = LEVELS.length * pillW + (LEVELS.length - 1) * 6;
      const pillStartX = Math.floor((W - totalPillW) / 2);
      const pillY = headerH + 2;
      layout.levelPills = LEVELS.map((_, i) => ({
        idx: i,
        x: pillStartX + i * (pillW + 6),
        y: pillY,
        w: pillW,
        h: 24,
      }));

      // Bottom buttons
      const defs = [
        { id: 'undo', label: '↶ 撤销', w: 86 },
        { id: 'reset', label: '⟳ 重置光路', w: 108 },
        { id: 'hint', label: '✦ 光学提示', w: 108 },
        { id: 'prev', label: '◀ 上一关', w: 88 },
        { id: 'next', label: '下一关 ▶', w: 88 },
      ];
      const totalBW = defs.reduce((s, b) => s + b.w, 0) + (defs.length - 1) * 10;
      let bx = Math.floor((W - totalBW) / 2);
      const by = H - footerH + 14;
      layout.buttons = defs.map((d) => {
        const b = { ...d, x: bx, y: by, h: 34 };
        bx += d.w + 10;
        return b;
      });
    }

    function cellCenter(r, c) {
      return {
        x: layout.ox + (c + 0.5) * layout.cell,
        y: layout.oy + (r + 0.5) * layout.cell,
      };
    }

    function rotateCell(r, c, isUndo = false) {
      if (state !== 'playing') return;
      const it = grid[r]?.[c];
      if (!it || (it.type !== 'mirror' && it.type !== 'splitter')) return;
      it.rot = it.rot === 0 ? 1 : 0;
      if (!isUndo) {
        history.push([r, c]);
        moves++;
        hintTarget = null;
        hintTimer = 0;
      }
      ctx.audio.sfx('click', 'default');
      ctx.audio.playTone(it.type === 'splitter' ? 680 : 520, 0.06, 'triangle', 0.08, it.rot ? 780 : 440);
      const pt = cellCenter(r, c);
      for (let i = 0; i < 8; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 30 + Math.random() * 65;
        sparks.push({ x: pt.x, y: pt.y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd, life: 0.35, color: '#38bdf8' });
      }
      recomputeRays(true);
    }

    function doUndo() {
      if (state !== 'playing' || history.length === 0) {
        ctx.audio.sfx('error', 'default');
        return;
      }
      const [r, c] = history.pop();
      moves = Math.max(0, moves - 1);
      rotateCell(r, c, true);
    }

    function doHint() {
      if (state !== 'playing') return;
      const wrong = items.find((it) => (it.type === 'mirror' || it.type === 'splitter') && it.rot !== it.sol);
      if (wrong) {
        hintTarget = { r: wrong.r, c: wrong.c };
        hintTimer = 4.0;
        ctx.audio.sfx('bell', 'default');
      }
    }

    function hitRect(x, y, rect) {
      return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
    }

    function getPoint(e) {
      const rect = canvas.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    }

    function cellAt(px, py) {
      const c = Math.floor((px - layout.ox) / layout.cell);
      const r = Math.floor((py - layout.oy) / layout.cell);
      if (r >= 0 && r < rows && c >= 0 && c < cols) return { r, c };
      return null;
    }

    function onPointerMove(e) {
      const p = getPoint(e);
      hoverCell = cellAt(p.x, p.y);
      let clickable = false;
      if (state === 'playing' && hoverCell) {
        const it = grid[hoverCell.r][hoverCell.c];
        if (it && (it.type === 'mirror' || it.type === 'splitter')) clickable = true;
      }
      for (const b of layout.buttons) if (hitRect(p.x, p.y, b)) clickable = true;
      for (const pl of layout.levelPills) if (hitRect(p.x, p.y, pl)) clickable = true;
      for (const ob of layout.overlayBtns) if (hitRect(p.x, p.y, ob)) clickable = true;
      canvas.style.cursor = clickable ? 'pointer' : 'default';
    }

    function onPointerDown(e) {
      if (e.button !== 0) return;
      const p = getPoint(e);

      if (state === 'level_clear' || state === 'all_clear') {
        for (const ob of layout.overlayBtns) {
          if (hitRect(p.x, p.y, ob)) {
            ctx.audio.sfx('click', 'default');
            if (ob.action === 'next') loadLevel(levelIdx + 1, true);
            else if (ob.action === 'retry') loadLevel(levelIdx, true);
            else if (ob.action === 'restart') loadLevel(0, false);
            return;
          }
        }
        return;
      }

      for (const b of layout.buttons) {
        if (hitRect(p.x, p.y, b)) {
          if (b.id === 'undo') doUndo();
          else if (b.id === 'reset') { ctx.audio.sfx('click', 'default'); loadLevel(levelIdx, true); }
          else if (b.id === 'hint') doHint();
          else if (b.id === 'prev') { ctx.audio.sfx('click', 'default'); loadLevel((levelIdx - 1 + LEVELS.length) % LEVELS.length, true); }
          else if (b.id === 'next') { ctx.audio.sfx('click', 'default'); loadLevel((levelIdx + 1) % LEVELS.length, true); }
          return;
        }
      }

      for (const pl of layout.levelPills) {
        if (hitRect(p.x, p.y, pl)) {
          ctx.audio.sfx('click', 'default');
          loadLevel(pl.idx, true);
          return;
        }
      }

      const cell = cellAt(p.x, p.y);
      if (cell) rotateCell(cell.r, cell.c);
    }

    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => {
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerdown', onPointerDown);
    });

    ctx.onKey((e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
      if (state === 'level_clear' && (e.key === 'Enter' || e.key === ' ')) loadLevel(levelIdx + 1, true);
      else if (state === 'all_clear' && (e.key === 'Enter' || e.key === ' ')) loadLevel(0, false);
      else if (e.key === 'z' || e.key === 'Z') doUndo();
      else if (e.key === 'r' || e.key === 'R') loadLevel(levelIdx, true);
      else if (e.key === 'h' || e.key === 'H') doHint();
    });

    function handleResize() {
      const s = resize();
      W = s.w;
      H = s.h;
      computeLayout();
    }
    ctx.onResize(handleResize);

    // Rendering
    function drawBackdrop() {
      const grad = c2d.createRadialGradient(W * 0.5, H * 0.45, 30, W * 0.5, H * 0.5, Math.max(W, H) * 0.72);
      grad.addColorStop(0, '#131d31');
      grad.addColorStop(0.6, '#0b101b');
      grad.addColorStop(1, '#060911');
      c2d.fillStyle = grad;
      c2d.fillRect(0, 0, W, H);

      // Subtle laboratory technical grid
      c2d.strokeStyle = 'rgba(56, 189, 248, 0.045)';
      c2d.lineWidth = 1;
      const step = 32;
      c2d.beginPath();
      for (let x = 0; x < W; x += step) { c2d.moveTo(x, 0); c2d.lineTo(x, H); }
      for (let y = 0; y < H; y += step) { c2d.moveTo(0, y); c2d.lineTo(W, y); }
      c2d.stroke();
    }

    function drawHeader() {
      const lv = LEVELS[levelIdx];
      c2d.save();
      c2d.font = 'bold 18px "Inter", "PingFang SC", system-ui, sans-serif';
      c2d.fillStyle = '#e2f1ff';
      c2d.textAlign = 'center';
      c2d.fillText(`折光棱镜阵 · ${lv.name}`, W / 2, 28);

      c2d.font = '12px "SF Mono", "PingFang SC", monospace';
      c2d.fillStyle = 'rgba(148, 197, 235, 0.8)';
      c2d.fillText(lv.desc, W / 2, 50);

      // Level selector pills
      for (const pl of layout.levelPills) {
        const active = pl.idx === levelIdx;
        const done = clearedSet.has(pl.idx);
        c2d.fillStyle = active
          ? 'rgba(56, 189, 248, 0.28)'
          : done
            ? 'rgba(251, 113, 133, 0.16)'
            : 'rgba(15, 23, 42, 0.7)';
        c2d.strokeStyle = active ? '#38bdf8' : done ? 'rgba(251, 113, 133, 0.65)' : 'rgba(148, 163, 184, 0.25)';
        c2d.lineWidth = active ? 1.6 : 1;
        c2d.beginPath();
        c2d.roundRect(pl.x, pl.y, pl.w, pl.h, 5);
        c2d.fill();
        c2d.stroke();

        c2d.font = 'bold 11px "SF Mono", monospace';
        c2d.fillStyle = active ? '#e0f7ff' : done ? '#fda4af' : '#94a3b8';
        c2d.textBaseline = 'middle';
        c2d.fillText(done ? `✓${pl.idx + 1}` : `${pl.idx + 1}`, pl.x + pl.w / 2, pl.y + pl.h / 2 + 1);
      }
      c2d.restore();
    }

    function drawOpticalBench() {
      const { ox, oy, benchW, benchH, cell } = layout;
      c2d.save();

      // Anodized aluminum optical table plate
      const pad = 16;
      c2d.fillStyle = '#0f1726';
      c2d.shadowColor = 'rgba(0, 0, 0, 0.65)';
      c2d.shadowBlur = 24;
      c2d.beginPath();
      c2d.roundRect(ox - pad, oy - pad, benchW + pad * 2, benchH + pad * 2, 12);
      c2d.fill();
      c2d.shadowBlur = 0;

      c2d.strokeStyle = 'rgba(56, 189, 248, 0.32)';
      c2d.lineWidth = 1.5;
      c2d.stroke();

      // Etched millimeter scale ticks on bezel
      c2d.fillStyle = 'rgba(148, 163, 184, 0.35)';
      for (let i = 0; i <= cols; i++) {
        const x = ox + i * cell;
        c2d.fillRect(x - 0.5, oy - pad + 2, 1, 6);
        c2d.fillRect(x - 0.5, oy + benchH + pad - 8, 1, 6);
      }
      for (let i = 0; i <= rows; i++) {
        const y = oy + i * cell;
        c2d.fillRect(ox - pad + 2, y - 0.5, 6, 1);
        c2d.fillRect(ox + benchW + pad - 8, y - 0.5, 6, 1);
      }

      // Grid lines & M6 breadboard mounting holes
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const x = ox + c * cell;
          const y = oy + r * cell;
          const isHover = hoverCell && hoverCell.r === r && hoverCell.c === c;
          const it = grid[r][c];
          const rotatable = it && (it.type === 'mirror' || it.type === 'splitter');

          c2d.fillStyle = isHover && rotatable
            ? 'rgba(56, 189, 248, 0.11)'
            : (r + c) % 2 === 0
              ? 'rgba(18, 28, 46, 0.72)'
              : 'rgba(14, 22, 38, 0.72)';
          c2d.fillRect(x + 1, y + 1, cell - 2, cell - 2);

          // Breadboard threaded screw hole in center
          c2d.fillStyle = 'rgba(3, 7, 15, 0.85)';
          c2d.beginPath();
          c2d.arc(x + cell / 2, y + cell / 2, 2.8, 0, Math.PI * 2);
          c2d.fill();
          c2d.strokeStyle = 'rgba(148, 163, 184, 0.18)';
          c2d.lineWidth = 1;
          c2d.stroke();
        }
      }

      c2d.restore();
    }

    function drawLasers(t) {
      const { ox, oy, cell } = layout;
      c2d.save();
      c2d.lineCap = 'round';
      c2d.globalCompositeOperation = 'lighter';

      for (const seg of trace.segments) {
        const x1 = ox + (seg.c1 + 0.5) * cell;
        const y1 = oy + (seg.r1 + 0.5) * cell;
        const x2 = ox + (seg.c2 + 0.5) * cell;
        const y2 = oy + (seg.r2 + 0.5) * cell;
        const col = COLORS[seg.color] || COLORS.cyan;

        // Wide volumetric outer glow
        c2d.strokeStyle = col.glow;
        c2d.lineWidth = 13;
        c2d.beginPath();
        c2d.moveTo(x1, y1);
        c2d.lineTo(x2, y2);
        c2d.stroke();

        // Mid saturated beam
        c2d.strokeStyle = col.beam;
        c2d.lineWidth = 4.5;
        c2d.beginPath();
        c2d.moveTo(x1, y1);
        c2d.lineTo(x2, y2);
        c2d.stroke();

        // Hot white core
        c2d.strokeStyle = col.core;
        c2d.lineWidth = 1.8;
        c2d.beginPath();
        c2d.moveTo(x1, y1);
        c2d.lineTo(x2, y2);
        c2d.stroke();

        // Traveling photon pulse
        const len = Math.hypot(x2 - x1, y2 - y1);
        if (len > 10) {
          const speed = 220;
          const phase = ((t * speed) % len) / len;
          const px = x1 + (x2 - x1) * phase;
          const py = y1 + (y2 - y1) * phase;
          c2d.fillStyle = '#ffffff';
          c2d.beginPath();
          c2d.arc(px, py, 2.8, 0, Math.PI * 2);
          c2d.fill();
        }

        // Impact glint
        if (seg.hit) {
          c2d.fillStyle = col.core;
          c2d.beginPath();
          c2d.arc(x2, y2, 4.5 + Math.sin(t * 16) * 1.2, 0, Math.PI * 2);
          c2d.fill();
        }
      }
      c2d.restore();
    }

    function drawOptics(t) {
      const { cell } = layout;
      for (const it of items) {
        const { x, y } = cellCenter(it.r, it.c);
        const isHover = hoverCell && hoverCell.r === it.r && hoverCell.c === it.c;
        const isHint = hintTarget && hintTarget.r === it.r && hintTarget.c === it.c && hintTimer > 0;

        c2d.save();
        c2d.translate(x, y);

        if (it.type === 'wall') {
          const s = cell * 0.72;
          c2d.fillStyle = '#1e293b';
          c2d.strokeStyle = '#475569';
          c2d.lineWidth = 1.5;
          c2d.beginPath();
          c2d.roundRect(-s / 2, -s / 2, s, s, 5);
          c2d.fill();
          c2d.stroke();
          // Heat-sink ribs
          c2d.strokeStyle = '#0f172a';
          c2d.lineWidth = 2;
          for (let k = -s * 0.3; k <= s * 0.3; k += s * 0.15) {
            c2d.beginPath();
            c2d.moveTo(-s * 0.35, k);
            c2d.lineTo(s * 0.35, k);
            c2d.stroke();
          }
        } else if (it.type === 'emitter') {
          const col = COLORS[it.color];
          const rotMap = [-Math.PI / 2, 0, Math.PI / 2, Math.PI];
          c2d.rotate(rotMap[it.dir]);
          const r = cell * 0.36;
          // Housing body
          c2d.fillStyle = '#1e293b';
          c2d.strokeStyle = col.beam;
          c2d.lineWidth = 2;
          c2d.beginPath();
          c2d.roundRect(-r, -r * 0.78, r * 1.7, r * 1.56, 6);
          c2d.fill();
          c2d.stroke();
          // Aperture nozzle
          c2d.fillStyle = '#334155';
          c2d.fillRect(r * 0.65, -r * 0.38, r * 0.45, r * 0.76);
          // Glowing diode lens
          c2d.fillStyle = col.core;
          c2d.shadowColor = col.beam;
          c2d.shadowBlur = 12;
          c2d.beginPath();
          c2d.arc(r * 1.05, 0, 4.5, 0, Math.PI * 2);
          c2d.fill();
          // Status indicator
          c2d.fillStyle = col.beam;
          c2d.fillRect(-r * 0.55, -3, r * 0.75, 6);
        } else if (it.type === 'target') {
          const col = COLORS[it.color] || COLORS.cyan;
          const lit = isTargetSatisfied(it);
          const rad = cell * 0.34;
          // Outer detector ring
          c2d.fillStyle = '#111a2c';
          c2d.strokeStyle = lit ? col.core : col.beam;
          c2d.lineWidth = lit ? 3 : 2;
          if (lit) {
            c2d.shadowColor = col.beam;
            c2d.shadowBlur = 18;
          }
          c2d.beginPath();
          c2d.arc(0, 0, rad, 0, Math.PI * 2);
          c2d.fill();
          c2d.stroke();

          // Crosshair aperture
          c2d.shadowBlur = 0;
          c2d.strokeStyle = lit ? col.core : 'rgba(148, 163, 184, 0.35)';
          c2d.lineWidth = 1.2;
          c2d.beginPath();
          c2d.moveTo(-rad * 0.65, 0); c2d.lineTo(rad * 0.65, 0);
          c2d.moveTo(0, -rad * 0.65); c2d.lineTo(0, rad * 0.65);
          c2d.stroke();

          // Photodiode core
          c2d.fillStyle = lit ? col.core : 'rgba(15, 23, 42, 0.9)';
          c2d.beginPath();
          c2d.arc(0, 0, rad * 0.42, 0, Math.PI * 2);
          c2d.fill();
          c2d.strokeStyle = col.beam;
          c2d.lineWidth = 1.8;
          c2d.stroke();

          // Lit progress arc
          if (it.charge > 0.05) {
            c2d.strokeStyle = col.core;
            c2d.lineWidth = 3;
            c2d.beginPath();
            c2d.arc(0, 0, rad + 5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * it.charge);
            c2d.stroke();
          }
        } else if (it.type === 'filter') {
          const col = COLORS[it.color];
          const s = cell * 0.34;
          // Diamond chromatic crystal
          c2d.fillStyle = it.color === 'rose' ? 'rgba(251, 113, 133, 0.28)' : 'rgba(56, 189, 248, 0.28)';
          c2d.strokeStyle = col.beam;
          c2d.lineWidth = 2;
          c2d.shadowColor = col.beam;
          c2d.shadowBlur = 10;
          c2d.beginPath();
          c2d.moveTo(0, -s);
          c2d.lineTo(s, 0);
          c2d.lineTo(0, s);
          c2d.lineTo(-s, 0);
          c2d.closePath();
          c2d.fill();
          c2d.stroke();

          // Inner facet
          c2d.shadowBlur = 0;
          c2d.fillStyle = col.core;
          c2d.beginPath();
          c2d.arc(0, 0, 4, 0, Math.PI * 2);
          c2d.fill();
        } else if (it.type === 'mirror' || it.type === 'splitter') {
          const rad = cell * 0.38;
          // Rotary optical mount base ring
          c2d.strokeStyle = isHint
            ? '#fde047'
            : isHover
              ? '#38bdf8'
              : 'rgba(148, 163, 184, 0.28)';
          c2d.lineWidth = isHint ? 2.6 : isHover ? 2 : 1.2;
          c2d.setLineDash(isHint ? [5, 3] : [3, 4]);
          c2d.beginPath();
          c2d.arc(0, 0, rad, 0, Math.PI * 2);
          c2d.stroke();
          c2d.setLineDash([]);

          // Rotate smoothly to visualAngle
          c2d.rotate(it.visualAngle);
          const halfLen = cell * 0.36;

          if (it.type === 'mirror') {
            // Solid brass/steel backing
            c2d.fillStyle = '#475569';
            c2d.fillRect(-halfLen, -4, halfLen * 2, 8);
            // High-reflectivity silver mirror face
            c2d.fillStyle = '#e2f1ff';
            c2d.shadowColor = '#38bdf8';
            c2d.shadowBlur = isHover ? 10 : 4;
            c2d.fillRect(-halfLen, -2, halfLen * 2, 4);
            // End caps
            c2d.shadowBlur = 0;
            c2d.fillStyle = '#94a3b8';
            c2d.beginPath();
            c2d.arc(-halfLen, 0, 3.5, 0, Math.PI * 2);
            c2d.arc(halfLen, 0, 3.5, 0, Math.PI * 2);
            c2d.fill();
          } else {
            // Half-silvered glass beam splitter prism slab
            c2d.fillStyle = 'rgba(56, 189, 248, 0.22)';
            c2d.strokeStyle = '#7dd3fc';
            c2d.lineWidth = 1.8;
            c2d.beginPath();
            c2d.roundRect(-halfLen, -6, halfLen * 2, 12, 3);
            c2d.fill();
            c2d.stroke();

            // Semi-reflective dashed silver coating line inside
            c2d.strokeStyle = '#ffffff';
            c2d.lineWidth = 2;
            c2d.setLineDash([5, 4]);
            c2d.beginPath();
            c2d.moveTo(-halfLen + 3, 0);
            c2d.lineTo(halfLen - 3, 0);
            c2d.stroke();
            c2d.setLineDash([]);

            // Center prism diamond pip
            c2d.fillStyle = '#fb7185';
            c2d.beginPath();
            c2d.arc(0, 0, 3, 0, Math.PI * 2);
            c2d.fill();
          }

          if (isHint) {
            c2d.rotate(-it.visualAngle);
            const pulse = 0.5 + 0.5 * Math.sin(t * 9);
            c2d.strokeStyle = `rgba(253, 224, 71, ${0.5 + pulse * 0.5})`;
            c2d.lineWidth = 2.5;
            c2d.beginPath();
            c2d.arc(0, 0, rad + 6 + pulse * 3, 0, Math.PI * 2);
            c2d.stroke();
          }
        }

        c2d.restore();
      }
    }

    function drawSparks() {
      c2d.save();
      for (const s of sparks) {
        c2d.globalAlpha = ctx.utils.clamp(s.life / 0.35, 0, 1);
        c2d.fillStyle = s.color;
        c2d.beginPath();
        c2d.arc(s.x, s.y, 2.2, 0, Math.PI * 2);
        c2d.fill();
      }
      c2d.restore();
    }

    function drawFooter() {
      c2d.save();
      // Legend on bottom left/right if space permits
      c2d.font = 'bold 12px "Inter", "PingFang SC", sans-serif';
      c2d.textAlign = 'center';
      c2d.textBaseline = 'middle';
      for (const b of layout.buttons) {
        c2d.fillStyle = 'rgba(15, 23, 42, 0.85)';
        c2d.strokeStyle = 'rgba(56, 189, 248, 0.45)';
        c2d.lineWidth = 1.2;
        c2d.beginPath();
        c2d.roundRect(b.x, b.y, b.w, b.h, 7);
        c2d.fill();
        c2d.stroke();
        c2d.fillStyle = '#e0f2fe';
        c2d.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 1);
      }
      c2d.restore();
    }

    function drawOverlay() {
      layout.overlayBtns = [];
      if (state !== 'level_clear' && state !== 'all_clear') return;

      c2d.save();
      c2d.fillStyle = 'rgba(6, 9, 17, 0.78)';
      c2d.fillRect(0, 0, W, H);

      const bw = Math.min(420, W - 40);
      const bh = 216;
      const bx = (W - bw) / 2;
      const by = (H - bh) / 2;

      c2d.fillStyle = '#0f172a';
      c2d.strokeStyle = '#38bdf8';
      c2d.lineWidth = 2;
      c2d.shadowColor = 'rgba(56, 189, 248, 0.35)';
      c2d.shadowBlur = 24;
      c2d.beginPath();
      c2d.roundRect(bx, by, bw, bh, 14);
      c2d.fill();
      c2d.stroke();
      c2d.shadowBlur = 0;

      c2d.textAlign = 'center';
      c2d.textBaseline = 'middle';
      c2d.font = 'bold 22px "Inter", "PingFang SC", sans-serif';
      c2d.fillStyle = '#e0f7ff';
      const title = state === 'all_clear' ? '✦ 光学实验室全谱系校准完成！' : '✦ 光路谐振锁定 · 实验通过';
      c2d.fillText(title, W / 2, by + 58);

      c2d.font = '13px "SF Mono", "PingFang SC", monospace';
      c2d.fillStyle = '#94a3b8';
      const sub = state === 'all_clear'
        ? `全部 ${LEVELS.length} 组光学实验完成 · 总积分 ${totalScore}`
        : `旋转次数 ${moves} · 累计得分 ${totalScore}`;
      c2d.fillText(sub, W / 2, by + 102);

      const btns = state === 'all_clear'
        ? [{ label: '重新实验 [ENTER]', action: 'restart', primary: true }]
        : [
            { label: '下一组实验 [ENTER]', action: 'next', primary: true },
            { label: '重做本关', action: 'retry', primary: false },
          ];

      const btnW = btns.length === 1 ? 200 : 166;
      const btnH = 40;
      const gap = 14;
      const sx = W / 2 - (btns.length * btnW + (btns.length - 1) * gap) / 2;
      btns.forEach((btn, i) => {
        const rx = sx + i * (btnW + gap);
        const ry = by + 144;
        c2d.fillStyle = btn.primary ? '#38bdf8' : 'rgba(56, 189, 248, 0.12)';
        c2d.strokeStyle = '#7dd3fc';
        c2d.lineWidth = 1.5;
        c2d.beginPath();
        c2d.roundRect(rx, ry, btnW, btnH, 8);
        c2d.fill();
        c2d.stroke();
        c2d.font = 'bold 14px "Inter", "PingFang SC", sans-serif';
        c2d.fillStyle = btn.primary ? '#0b101b' : '#e0f7ff';
        c2d.fillText(btn.label, rx + btnW / 2, ry + btnH / 2 + 1);
        layout.overlayBtns.push({ x: rx, y: ry, w: btnW, h: btnH, action: btn.action });
      });

      c2d.restore();
    }

    handleResize();
    loadLevel(0, false);

    ctx.raf((dt, t) => {
      if (hintTimer > 0) hintTimer = Math.max(0, hintTimer - dt);

      // Animate optic angles & target charges
      for (const it of items) {
        if (it.type === 'mirror' || it.type === 'splitter') {
          const targetAng = it.rot === 0 ? -Math.PI / 4 : Math.PI / 4;
          it.visualAngle += (targetAng - it.visualAngle) * Math.min(1, dt * 18);
        } else if (it.type === 'target') {
          const lit = isTargetSatisfied(it);
          const tgt = lit ? 1 : 0;
          it.charge += (tgt - it.charge) * Math.min(1, dt * 8);
        }
      }

      if (state === 'charging') {
        chargeProgress += dt * 2.2;
        if (chargeProgress >= 1) {
          const gain = Math.max(120, 320 + levelIdx * 30 - moves * 8);
          if (!clearedSet.has(levelIdx)) {
            clearedSet.add(levelIdx);
            totalScore += gain;
            ctx.reportScore(totalScore);
          }
          ctx.audio.sfx('win', 'default');
          if (levelIdx === LEVELS.length - 1) {
            state = 'all_clear';
            ctx.reportState('won');
          } else {
            state = 'level_clear';
            if (clearedSet.size >= 3) ctx.reportState('won');
          }
          updateHud();
        }
      }

      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vx *= 0.92;
        s.vy *= 0.92;
        s.life -= dt;
        if (s.life <= 0) sparks.splice(i, 1);
      }

      drawBackdrop();
      drawHeader();
      drawOpticalBench();
      drawLasers(t);
      drawOptics(t);
      drawSparks();
      drawFooter();
      drawOverlay();
    });

    return {
      restart() {
        loadLevel(0, false);
      },
      destroy() {},
    };
  },
};
