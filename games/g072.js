// g072: 朱漆金箔七巧板 (Lacquerware Tangram)
// 传统漆器朱红金箔美学 · 10幅精确几何剪影 · 磁吸拼接与像素级契合判定

const D = Math.SQRT2;
const BASE_SHAPES = {
  L: [[0, 0], [2 * D, 0], [0, 2 * D]],
  M: [[0, 0], [2, 0], [0, 2]],
  S: [[0, 0], [D, 0], [0, D]],
  Q: [[0, 0], [D, 0], [D, D], [0, D]],
  P: [[0, 0], [2, 0], [3, 1], [1, 1]],
};

// Centroid of each base shape (flip=1) for smooth rotation & flip pivoting
const CENTROIDS = {};
for (const [k, pts] of Object.entries(BASE_SHAPES)) {
  let sx = 0, sy = 0;
  for (const [x, y] of pts) { sx += x; sy += y; }
  CENTROIDS[k] = [sx / pts.length, sy / pts.length];
}

// 7 distinct lacquer & gold-leaf finishes
const PIECE_STYLES = [
  { t: 'L', name: '大朱三角', fill: '#a61b1b', hi: '#dc2626', lo: '#5c0b0b', vein: 'rgba(248,213,126,0.22)' },
  { t: 'L', name: '大墨三角', fill: '#3d1010', hi: '#6e1d1d', lo: '#1c0505', vein: 'rgba(248,213,126,0.28)' },
  { t: 'M', name: '中琥三角', fill: '#b45309', hi: '#d97706', lo: '#6b2c04', vein: 'rgba(254,243,199,0.24)' },
  { t: 'S', name: '小金三角', fill: '#c27803', hi: '#f59e0b', lo: '#78350f', vein: 'rgba(255,251,235,0.28)' },
  { t: 'S', name: '小绯三角', fill: '#88131d', hi: '#be123c', lo: '#4a060c', vein: 'rgba(248,213,126,0.22)' },
  { t: 'Q', name: '鎏金方印', fill: '#d97706', hi: '#fbbf24', lo: '#7c2d12', vein: 'rgba(255,251,235,0.32)' },
  { t: 'P', name: '赤金菱片', fill: '#7f1d1d', hi: '#b91c1c', lo: '#450a0a', vein: 'rgba(248,213,126,0.25)' },
];

// 10 mathematically verified, zero-overlap, connected traditional silhouettes
const PUZZLES = [
  { name: '方印', sub: '起手式 · 四方端正', pieces: [
    { t: 'L', x: 2, y: 2, r: 5 }, { t: 'L', x: 2, y: 2, r: 3 }, { t: 'M', x: 4, y: 4, r: 4 },
    { t: 'S', x: 2, y: 2, r: 7 }, { t: 'S', x: 1, y: 3, r: 1 }, { t: 'Q', x: 2, y: 2, r: 1 },
    { t: 'P', x: 4, y: 0, r: 2, f: 1 },
  ]},
  { name: '孤帆', sub: '碧海扬帆 · 乘风破浪', pieces: [
    { t: 'L', x: 2, y: -2, r: 3 }, { t: 'L', x: 2, y: -2, r: 1 }, { t: 'M', x: 0, y: 0, r: 4 },
    { t: 'S', x: -1, y: -3, r: 7 }, { t: 'S', x: 2, y: 1, r: 5 }, { t: 'Q', x: -1, y: -3, r: 1 },
    { t: 'P', x: -1, y: 0, r: 0, f: 1 },
  ]},
  { name: '穿云', sub: '冲天火箭 · 直上云霄', pieces: [
    { t: 'L', x: 0, y: -2 * D, r: 0 }, { t: 'L', x: 2 * D, y: 0, r: 4 }, { t: 'M', x: D, y: -3 * D, r: 1 },
    { t: 'S', x: 0, y: 0, r: 4 }, { t: 'S', x: 2 * D, y: 0, r: 6 }, { t: 'Q', x: 0.5 * D, y: 0, r: 0 },
    { t: 'P', x: 0, y: 2 * D, r: 7, f: 1 },
  ]},
  { name: '飞燕', sub: '春风剪影 · 燕尾翩跹', pieces: [
    { t: 'L', x: 0, y: 0, r: 3 }, { t: 'L', x: 1, y: 1, r: 1 }, { t: 'M', x: -2, y: 2, r: 4 },
    { t: 'S', x: 0, y: 0, r: 7 }, { t: 'S', x: 2, y: 0, r: 3 }, { t: 'Q', x: 0, y: 0, r: 1 },
    { t: 'P', x: 0, y: 3, r: 0, f: -1 },
  ]},
  { name: '灵狐', sub: '青丘坐狐 · 竖耳翘尾', pieces: [
    { t: 'L', x: 0, y: 0, r: 3 }, { t: 'L', x: 0, y: 0, r: 1 }, { t: 'M', x: 2, y: 0, r: 2 },
    { t: 'S', x: -1, y: -3, r: 3 }, { t: 'S', x: -1, y: -3, r: 7 }, { t: 'Q', x: -1, y: -3, r: 1 },
    { t: 'P', x: 2, y: 1, r: 6, f: 1 },
  ]},
  { name: '游鱼', sub: '金鳞戏水 · 锦鲤摆尾', pieces: [
    { t: 'L', x: -2, y: 0, r: 7 }, { t: 'L', x: 2, y: 0, r: 3 }, { t: 'M', x: 4, y: 2, r: 4 },
    { t: 'S', x: 1, y: 1, r: 1 }, { t: 'S', x: 3, y: -1, r: 7 }, { t: 'Q', x: 3, y: -1, r: 1 },
    { t: 'P', x: 0, y: -2, r: 0, f: 1 },
  ]},
  { name: '古塔', sub: '飞檐重阁 · 凌空宝塔', pieces: [
    { t: 'L', x: 0, y: -4, r: 1 }, { t: 'L', x: 0, y: -2, r: 1 }, { t: 'M', x: -2, y: 0, r: 0 },
    { t: 'S', x: 0, y: -5, r: 1 }, { t: 'S', x: 1, y: 1, r: 1 }, { t: 'Q', x: 0, y: 0, r: 1 },
    { t: 'P', x: 0, y: 0, r: 0, f: 1 },
  ]},
  { name: '仙鹤', sub: '曲项浮波 · 孤鹤傲影', pieces: [
    { t: 'L', x: 0, y: 0, r: 1 }, { t: 'L', x: 0, y: 0, r: 7 }, { t: 'M', x: -2, y: 0, r: 0 },
    { t: 'S', x: 3, y: 1, r: 3 }, { t: 'S', x: -3, y: -2, r: 5 }, { t: 'Q', x: -2, y: -3, r: 1 },
    { t: 'P', x: -2, y: 1, r: 2, f: -1 },
  ]},
  { name: '奔马', sub: '踏雪追风 · 骏马凌跃', pieces: [
    { t: 'L', x: 0, y: 2, r: 5 }, { t: 'L', x: 2, y: 0, r: 1 }, { t: 'M', x: -1, y: 1, r: 2 },
    { t: 'S', x: -3, y: -1, r: 5 }, { t: 'S', x: 3, y: 3, r: 5 }, { t: 'Q', x: -2, y: -2, r: 1 },
    { t: 'P', x: 2, y: 0, r: 0, f: 1 },
  ]},
  { name: '玉兔', sub: '广寒灵兔 · 竖耳凝眸', pieces: [
    { t: 'L', x: 2, y: 1, r: 3 }, { t: 'L', x: 2, y: 1, r: 1 }, { t: 'M', x: 0, y: 1, r: 2 },
    { t: 'S', x: 1, y: -2, r: 3 }, { t: 'S', x: 3, y: 2, r: 5 }, { t: 'Q', x: 1, y: -2, r: 1 },
    { t: 'P', x: 2, y: -1, r: 2, f: -1 },
  ]},
];

function transformPoly(type, x, y, angleRad, flip = 1) {
  const c = Math.cos(angleRad), s = Math.sin(angleRad);
  return BASE_SHAPES[type].map(([px, py]) => {
    const fx = px * flip;
    return [x + fx * c - py * s, y + fx * s + py * c];
  });
}

function polyBounds(polys) {
  let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
  for (const poly of polys) {
    for (const [x, y] of poly) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  return { minX, maxX, minY, maxY, w: maxX - minX, h: maxY - minY, cx: (minX + maxX) / 2, cy: (minY + maxY) / 2 };
}

function pointInPoly(px, py, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if (((yi > py) !== (yj > py)) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function polyCentroid(poly) {
  let sx = 0, sy = 0;
  for (const [x, y] of poly) { sx += x; sy += y; }
  return [sx / poly.length, sy / poly.length];
}

export default {
  id: 'g072',
  mount(container, ctx) {
    const view = ctx.utils.createHiDPICanvas(container);
    const { canvas } = view;
    const c = view.ctx;
    canvas.style.touchAction = 'none';
    canvas.style.cursor = 'grab';

    const rng = ctx.utils.createSeededRng(72026);
    const goldSpecks = Array.from({ length: 140 }, () => ({
      rx: rng(), ry: rng(), s: 0.7 + rng() * 1.9, a: 0.14 + rng() * 0.42, ph: rng() * Math.PI * 2,
    }));

    // Offscreen rasterizer for exact silhouette coverage matching
    const MASK_N = 128;
    const maskCanvas = document.createElement('canvas');
    maskCanvas.width = MASK_N;
    maskCanvas.height = MASK_N;
    const maskCtx = maskCanvas.getContext('2d', { willReadFrequently: true });

    let levelIdx = 0;
    let solvedSet = new Set();
    let totalScore = 0;
    let levelHints = 0;
    let levelStartTime = performance.now();
    let coverage = 0;
    let levelSolved = false;
    let solveAnim = 0;
    let hintPieceIdx = -1;
    let hintTimer = 0;
    let selectedId = 0;
    let dragId = -1;
    let dragOffsetX = 0;
    let dragOffsetY = 0;
    let hoverBtn = -1;

    let targetPolys = [];
    let targetVerts = [];
    let targetBounds = null;
    let targetMask = null;
    let targetAreaPx = 1;
    let pieces = [];
    let particles = [];
    let buttons = [];

    // Dynamic responsive layout metrics
    let layout = { w: view.w, h: view.h, unit: 40, ox: 260, oy: 240, trayX: 0, trayY: 0, trayW: 0, trayH: 0, wide: true };

    function computeLayout() {
      const w = view.w, h = view.h;
      const wide = w >= h * 1.15;
      const topBar = 54, botBar = 58, pad = 22;
      const availW = w - pad * 2;
      const availH = h - topBar - botBar - pad;
      const tb = targetBounds || { w: 6, h: 6, cx: 0, cy: 0 };

      let boardCx, boardCy, unit, trayX, trayY, trayW, trayH;
      if (wide) {
        const boardW = availW * 0.57;
        trayW = availW * 0.39;
        trayH = availH;
        trayX = pad + boardW + availW * 0.04;
        trayY = topBar + 6;
        unit = Math.min(boardW / (tb.w + 2.4), availH / (tb.h + 2.2), 68);
        unit = Math.max(24, unit);
        boardCx = pad + boardW * 0.5;
        boardCy = topBar + availH * 0.52;
      } else {
        const boardH = availH * 0.56;
        trayW = availW;
        trayH = availH * 0.39;
        trayX = pad;
        trayY = topBar + boardH + availH * 0.05;
        unit = Math.min(availW / (tb.w + 2.2), boardH / (tb.h + 2.0), 58);
        unit = Math.max(20, unit);
        boardCx = w * 0.5;
        boardCy = topBar + boardH * 0.52;
      }
      layout = {
        w, h, unit, wide,
        ox: boardCx - tb.cx * unit,
        oy: boardCy - tb.cy * unit,
        boardCx, boardCy, trayX, trayY, trayW, trayH, topBar, botBar,
      };
      buildButtons();
    }

    function worldToScreen(wx, wy) {
      return [layout.ox + wx * layout.unit, layout.oy + wy * layout.unit];
    }
    function screenToWorld(sx, sy) {
      return [(sx - layout.ox) / layout.unit, (sy - layout.oy) / layout.unit];
    }

    function buildButtons() {
      const { w, h } = layout;
      const btnY = h - 42;
      const specs = [
        { id: 'rotL', label: '↺ 左旋' },
        { id: 'rotR', label: '↻ 右旋 R' },
        { id: 'flip', label: '⇄ 翻转 F' },
        { id: 'hint', label: '✦ 提示 H' },
        { id: 'scatter', label: '⟲ 重排' },
      ];
      const bw = Math.min(92, (w - 40 - (specs.length - 1) * 8) / specs.length);
      const totalW = specs.length * bw + (specs.length - 1) * 8;
      let x = (w - totalW) * 0.5;
      buttons = specs.map((s) => {
        const b = { ...s, x, y: btnY, w: bw, h: 30 };
        x += bw + 8;
        return b;
      });
      // Top-right prev/next puzzle switches
      buttons.push({ id: 'prev', label: '◀', x: w - 92, y: 12, w: 34, h: 28 });
      buttons.push({ id: 'next', label: '▶', x: w - 50, y: 12, w: 34, h: 28 });
    }

    function buildTargetMask() {
      const b = targetBounds;
      const pad = 1.0;
      const span = Math.max(b.w, b.h) + pad * 2;
      const s = MASK_N / span;
      const ox = MASK_N * 0.5 - b.cx * s;
      const oy = MASK_N * 0.5 - b.cy * s;

      maskCtx.clearRect(0, 0, MASK_N, MASK_N);
      maskCtx.fillStyle = '#ffffff';
      for (const poly of targetPolys) {
        maskCtx.beginPath();
        poly.forEach(([x, y], i) => {
          const px = ox + x * s, py = oy + y * s;
          if (i === 0) maskCtx.moveTo(px, py);
          else maskCtx.lineTo(px, py);
        });
        maskCtx.closePath();
        maskCtx.fill();
      }
      const data = maskCtx.getImageData(0, 0, MASK_N, MASK_N).data;
      targetMask = new Uint8Array(MASK_N * MASK_N);
      let cnt = 0;
      for (let i = 0; i < targetMask.length; i++) {
        if (data[i * 4 + 3] > 128) {
          targetMask[i] = 1;
          cnt++;
        }
      }
      targetAreaPx = Math.max(1, cnt);
      layout.maskScale = s;
      layout.maskOx = ox;
      layout.maskOy = oy;
    }

    function scatterPiecesToTray() {
      const { trayX, trayY, trayW, trayH, wide } = layout;
      const cols = wide ? 2 : 4;
      const rows = Math.ceil(7 / cols);
      const cw = trayW / cols;
      const ch = trayH / rows;
      pieces.forEach((p, i) => {
        const col = i % cols;
        const row = Math.floor(i / cols);
        const sx = trayX + (col + 0.5) * cw;
        const sy = trayY + (row + 0.5) * ch;
        const [wx, wy] = screenToWorld(sx, sy);
        p.r = (i * 2 + levelIdx) % 8;
        p.animA = (p.r * Math.PI) / 4;
        p.f = 1;
        p.animF = 1;
        // Center piece polygon on (wx, wy)
        const poly = transformPoly(p.t, 0, 0, p.animA, p.f);
        const [cx, cy] = polyCentroid(poly);
        p.x = wx - cx;
        p.y = wy - cy;
        p.z = i;
      });
    }

    function loadLevel(idx) {
      levelIdx = ((idx % PUZZLES.length) + PUZZLES.length) % PUZZLES.length;
      const puz = PUZZLES[levelIdx];
      targetPolys = puz.pieces.map((p) => transformPoly(p.t, p.x, p.y, (p.r * Math.PI) / 4, p.f || 1));
      targetVerts = [];
      for (const poly of targetPolys) for (const v of poly) targetVerts.push(v);
      targetBounds = polyBounds(targetPolys);
      computeLayout();
      buildTargetMask();

      pieces = PIECE_STYLES.map((st, i) => ({
        id: i, t: st.t, style: st,
        x: 0, y: 0, r: 0, f: 1,
        animA: 0, animF: 1, lift: 0, z: i,
      }));
      scatterPiecesToTray();

      levelHints = 0;
      levelStartTime = performance.now();
      levelSolved = false;
      solveAnim = 0;
      hintPieceIdx = -1;
      hintTimer = 0;
      selectedId = 0;
      dragId = -1;
      coverage = 0;
      evaluateCoverage(false);
      updateHud();
    }

    function updateHud() {
      const puz = PUZZLES[levelIdx];
      ctx.setHudInfo(`${levelIdx + 1}/${PUZZLES.length} 「${puz.name}」 · 契合 ${Math.round(coverage * 100)}% · 已解 ${solvedSet.size}/10`);
    }

    function getPiecePoly(p, useAnim = false) {
      return transformPoly(p.t, p.x, p.y, useAnim ? p.animA : (p.r * Math.PI) / 4, useAnim ? p.animF : p.f);
    }

    function rotatePiece(p, delta) {
      if (!p || levelSolved) return;
      const polyBefore = getPiecePoly(p, false);
      const [cx, cy] = polyCentroid(polyBefore);
      p.r = ((p.r + delta) % 8 + 8) % 8;
      const polyAfter = transformPoly(p.t, 0, 0, (p.r * Math.PI) / 4, p.f);
      const [ncx, ncy] = polyCentroid(polyAfter);
      p.x = cx - ncx;
      p.y = cy - ncy;
      snapPiece(p, 0.24);
      ctx.audio.sfx('click', 'wood');
      evaluateCoverage(true);
    }

    function flipPiece(p) {
      if (!p || levelSolved) return;
      const polyBefore = getPiecePoly(p, false);
      const [cx, cy] = polyCentroid(polyBefore);
      if (p.t === 'P') {
        p.f = -p.f;
      } else if (p.t !== 'Q') {
        // Reflecting a right isosceles triangle swaps its legs => equivalent to rotating 90°
        p.r = (p.r + 2) % 8;
      }
      const polyAfter = transformPoly(p.t, 0, 0, (p.r * Math.PI) / 4, p.f);
      const [ncx, ncy] = polyCentroid(polyAfter);
      p.x = cx - ncx;
      p.y = cy - ncy;
      snapPiece(p, 0.26);
      ctx.audio.sfx('rim', 'wood');
      evaluateCoverage(true);
    }

    function snapPiece(p, threshold = 0.34) {
      const puz = PUZZLES[levelIdx];
      const poly = getPiecePoly(p, false);

      // 1. Direct target slot snap for same shape & matching orientation
      let bestDx = 0, bestDy = 0, bestD = threshold;
      for (const tp of puz.pieces) {
        if (tp.t !== p.t) continue;
        const tf = tp.f || 1;
        let orientOk = false;
        if (p.t === 'Q') orientOk = (p.r % 2) === (tp.r % 2);
        else if (p.t === 'P') orientOk = (p.f === tf) && ((p.r % 4) === (tp.r % 4));
        else orientOk = (p.r % 8) === (tp.r % 8);
        if (orientOk) {
          const tPoly = transformPoly(tp.t, tp.x, tp.y, (tp.r * Math.PI) / 4, tf);
          const [tcx, tcy] = polyCentroid(tPoly);
          const [pcx, pcy] = polyCentroid(poly);
          const d = Math.hypot(tcx - pcx, tcy - pcy);
          if (d < bestD * 1.15) {
            bestD = d;
            bestDx = tcx - pcx;
            bestDy = tcy - pcy;
          }
        }
      }

      // 2. Vertex-to-vertex magnetic snap (target vertices + other pieces' vertices)
      if (bestD >= threshold) {
        const anchors = [...targetVerts];
        for (const other of pieces) {
          if (other.id === p.id) continue;
          const op = getPiecePoly(other, false);
          for (const v of op) anchors.push(v);
        }
        for (const [vx, vy] of poly) {
          for (const [ax, ay] of anchors) {
            const d = Math.hypot(ax - vx, ay - vy);
            if (d < bestD) {
              bestD = d;
              bestDx = ax - vx;
              bestDy = ay - vy;
            }
          }
        }
      }

      if (bestD < threshold * 1.15 && (bestDx !== 0 || bestDy !== 0)) {
        p.x += bestDx;
        p.y += bestDy;
        const [cx, cy] = polyCentroid(getPiecePoly(p, false));
        const [sx, sy] = worldToScreen(cx, cy);
        spawnSparks(sx, sy, 6, '#f8d57e');
        return true;
      }
      return false;
    }

    function spawnSparks(sx, sy, count, color = '#f8d57e') {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 35 + Math.random() * 140;
        particles.push({
          x: sx, y: sy,
          vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 20,
          life: 0.45 + Math.random() * 0.55,
          maxLife: 1, size: 2 + Math.random() * 3.5, color,
          rot: Math.random() * 6, vr: (Math.random() - 0.5) * 8,
        });
      }
    }

    function evaluateCoverage(canWin = true) {
      const { maskScale: s, maskOx: ox, maskOy: oy } = layout;
      maskCtx.clearRect(0, 0, MASK_N, MASK_N);
      maskCtx.fillStyle = '#ffffff';
      for (const p of pieces) {
        const poly = getPiecePoly(p, false);
        maskCtx.beginPath();
        poly.forEach(([x, y], i) => {
          const px = ox + x * s, py = oy + y * s;
          if (i === 0) maskCtx.moveTo(px, py);
          else maskCtx.lineTo(px, py);
        });
        maskCtx.closePath();
        maskCtx.fill();
      }
      const data = maskCtx.getImageData(0, 0, MASK_N, MASK_N).data;
      let matched = 0, outside = 0;
      for (let i = 0; i < targetMask.length; i++) {
        const filled = data[i * 4 + 3] > 128;
        if (filled) {
          if (targetMask[i]) matched++;
          else outside++;
        }
      }
      coverage = matched / targetAreaPx;
      const outRatio = outside / targetAreaPx;
      updateHud();

      if (canWin && !levelSolved && coverage >= 0.958 && outRatio <= 0.055) {
        levelSolved = true;
        solveAnim = 0.01;
        const elapsed = (performance.now() - levelStartTime) / 1000;
        if (!solvedSet.has(levelIdx)) {
          solvedSet.add(levelIdx);
          const timeBonus = Math.round(Math.max(0, 90 - elapsed) * 4);
          const hintPenalty = levelHints * 80;
          totalScore += Math.max(200, 500 + timeBonus - hintPenalty);
          ctx.reportScore(totalScore);
        }
        ctx.audio.sfx('score', 'guzheng');
        ctx.setTimeout(() => ctx.audio.sfx('win', 'guzheng'), 180);
        const [bx, by] = worldToScreen(targetBounds.cx, targetBounds.cy);
        spawnSparks(bx, by, 54, '#f8d57e');
        spawnSparks(bx, by, 28, '#f59e0b');
        updateHud();
        if (solvedSet.size >= PUZZLES.length) {
          ctx.reportState('won');
        }
      }
    }

    function triggerHint() {
      if (levelSolved) return;
      const puz = PUZZLES[levelIdx];
      // Find a target piece not currently well-covered by player's pieces
      let chosen = -1;
      for (let i = 0; i < puz.pieces.length; i++) {
        const tp = puz.pieces[i];
        const tPoly = transformPoly(tp.t, tp.x, tp.y, (tp.r * Math.PI) / 4, tp.f || 1);
        const [tcx, tcy] = polyCentroid(tPoly);
        const covered = pieces.some((p) => {
          const [pcx, pcy] = polyCentroid(getPiecePoly(p, false));
          return Math.hypot(pcx - tcx, pcy - tcy) < 0.25 && p.t === tp.t;
        });
        if (!covered) { chosen = i; break; }
      }
      hintPieceIdx = chosen >= 0 ? chosen : 0;
      hintTimer = 3.2;
      levelHints++;
      ctx.audio.sfx('bell', 'guzheng');
    }

    function bringToFront(p) {
      const maxZ = Math.max(...pieces.map((q) => q.z));
      p.z = maxZ + 1;
      selectedId = p.id;
    }

    function hitPiece(sx, sy) {
      const [wx, wy] = screenToWorld(sx, sy);
      const sorted = [...pieces].sort((a, b) => b.z - a.z);
      for (const p of sorted) {
        if (pointInPoly(wx, wy, getPiecePoly(p, false))) return p;
      }
      return null;
    }

    function getCanvasPt(e) {
      const rect = canvas.getBoundingClientRect();
      return [e.clientX - rect.left, e.clientY - rect.top];
    }

    function onPointerDown(e) {
      const [sx, sy] = getCanvasPt(e);

      // Check solved banner click -> next level
      if (levelSolved && solveAnim > 0.65) {
        const btn = { x: layout.w * 0.5 - 78, y: layout.h * 0.5 + 24, w: 156, h: 36 };
        if (sx >= btn.x && sx <= btn.x + btn.w && sy >= btn.y && sy <= btn.y + btn.h) {
          ctx.audio.sfx('click', 'wood');
          loadLevel(levelIdx + 1);
          return;
        }
      }

      // Check toolbar & nav buttons
      for (const b of buttons) {
        if (sx >= b.x && sx <= b.x + b.w && sy >= b.y && sy <= b.y + b.h) {
          const sel = pieces.find((p) => p.id === selectedId);
          if (b.id === 'rotL') rotatePiece(sel, -1);
          else if (b.id === 'rotR') rotatePiece(sel, 1);
          else if (b.id === 'flip') flipPiece(sel);
          else if (b.id === 'hint') triggerHint();
          else if (b.id === 'scatter') { scatterPiecesToTray(); evaluateCoverage(false); ctx.audio.sfx('click', 'wood'); }
          else if (b.id === 'prev') { ctx.audio.sfx('click', 'wood'); loadLevel(levelIdx - 1); }
          else if (b.id === 'next') { ctx.audio.sfx('click', 'wood'); loadLevel(levelIdx + 1); }
          return;
        }
      }

      const hit = hitPiece(sx, sy);
      if (!hit) return;
      bringToFront(hit);

      if (e.button === 2) {
        rotatePiece(hit, 1);
        return;
      }
      if (levelSolved) return;
      dragId = hit.id;
      const [wx, wy] = screenToWorld(sx, sy);
      dragOffsetX = hit.x - wx;
      dragOffsetY = hit.y - wy;
      canvas.setPointerCapture?.(e.pointerId);
      canvas.style.cursor = 'grabbing';
      ctx.audio.sfx('click', 'wood');
    }

    function onPointerMove(e) {
      const [sx, sy] = getCanvasPt(e);
      if (dragId >= 0) {
        const p = pieces.find((q) => q.id === dragId);
        if (p) {
          const [wx, wy] = screenToWorld(sx, sy);
          p.x = wx + dragOffsetX;
          p.y = wy + dragOffsetY;
        }
        return;
      }
      hoverBtn = buttons.findIndex((b) => sx >= b.x && sx <= b.x + b.w && sy >= b.y && sy <= b.y + b.h);
      const hit = hoverBtn < 0 ? hitPiece(sx, sy) : null;
      canvas.style.cursor = hoverBtn >= 0 ? 'pointer' : hit ? 'grab' : 'default';
    }

    function onPointerUp(e) {
      if (dragId < 0) return;
      const p = pieces.find((q) => q.id === dragId);
      dragId = -1;
      canvas.style.cursor = 'grab';
      try { canvas.releasePointerCapture?.(e.pointerId); } catch {}
      if (p) {
        // Keep piece inside canvas bounds
        const [cx, cy] = polyCentroid(getPiecePoly(p, false));
        const [scx, scy] = worldToScreen(cx, cy);
        const clampedX = ctx.utils.clamp(scx, 28, layout.w - 28);
        const clampedY = ctx.utils.clamp(scy, 66, layout.h - 66);
        if (clampedX !== scx || clampedY !== scy) {
          const [nwx, nwy] = screenToWorld(clampedX, clampedY);
          p.x += nwx - cx;
          p.y += nwy - cy;
        }
        const snapped = snapPiece(p, 0.36);
        if (snapped) ctx.audio.sfx('rim', 'wood');
        evaluateCoverage(true);
      }
    }

    function onContextMenu(e) { e.preventDefault(); }
    function onWheel(e) {
      e.preventDefault();
      const sel = pieces.find((p) => p.id === selectedId);
      if (sel) rotatePiece(sel, e.deltaY > 0 ? 1 : -1);
    }

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);
    canvas.addEventListener('contextmenu', onContextMenu);
    canvas.addEventListener('wheel', onWheel, { passive: false });
    ctx.addCleanup(() => {
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
      canvas.removeEventListener('contextmenu', onContextMenu);
      canvas.removeEventListener('wheel', onWheel);
    });

    ctx.onKey((e) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '].includes(e.key)) e.preventDefault();
      const sel = pieces.find((p) => p.id === selectedId);
      if (e.key === 'r' || e.key === 'R' || e.key === 'ArrowRight') rotatePiece(sel, 1);
      else if (e.key === 'q' || e.key === 'Q' || e.key === 'ArrowLeft') rotatePiece(sel, -1);
      else if (e.key === 'f' || e.key === 'F' || e.key === ' ') flipPiece(sel);
      else if (e.key === 'h' || e.key === 'H') triggerHint();
      else if (e.key === 'Tab') {
        e.preventDefault();
        selectedId = (selectedId + 1) % pieces.length;
      } else if (e.key === 'Enter' && levelSolved) {
        loadLevel(levelIdx + 1);
      }
    });

    ctx.onResize(() => {
      const sz = view.resize();
      view.w = sz.w; view.h = sz.h;
      computeLayout();
    });

    function drawFretCorner(x, y, sx, sy) {
      c.save();
      c.translate(x, y);
      c.scale(sx, sy);
      c.strokeStyle = 'rgba(248,213,126,0.48)';
      c.lineWidth = 1.4;
      c.beginPath();
      c.moveTo(0, 18); c.lineTo(0, 0); c.lineTo(18, 0);
      c.moveTo(5, 13); c.lineTo(5, 5); c.lineTo(13, 5); c.lineTo(13, 10); c.lineTo(9, 10);
      c.stroke();
      c.restore();
    }

    function drawLacquerBackdrop(t) {
      const { w, h, trayX, trayY, trayW, trayH } = layout;
      // Rich cinnabar-obsidian lacquer radial gradient
      const bg = c.createRadialGradient(w * 0.42, h * 0.46, 30, w * 0.5, h * 0.5, Math.max(w, h) * 0.78);
      bg.addColorStop(0, '#3e1010');
      bg.addColorStop(0.55, '#260a0a');
      bg.addColorStop(1, '#140404');
      c.fillStyle = bg;
      c.fillRect(0, 0, w, h);

      // Subtle horizontal lacquer brush grain
      c.strokeStyle = 'rgba(217,119,6,0.035)';
      c.lineWidth = 1;
      for (let y = 12; y < h; y += 16) {
        c.beginPath();
        c.moveTo(0, y);
        c.lineTo(w, y);
        c.stroke();
      }

      // Maki-e gold leaf dust speckles
      for (const sp of goldSpecks) {
        const shimmer = 0.65 + 0.35 * Math.sin(t * 1.4 + sp.ph);
        c.fillStyle = `rgba(248,213,126,${(sp.a * shimmer).toFixed(3)})`;
        c.fillRect(sp.rx * w, sp.ry * h, sp.s, sp.s);
      }

      // Outer ornate gold double frame + fret corners
      c.strokeStyle = 'rgba(248,213,126,0.28)';
      c.lineWidth = 1;
      c.strokeRect(8, 8, w - 16, h - 16);
      drawFretCorner(12, 12, 1, 1);
      drawFretCorner(w - 12, 12, -1, 1);
      drawFretCorner(12, h - 12, 1, -1);
      drawFretCorner(w - 12, h - 12, -1, -1);

      // Recessed lacquer piece tray
      c.save();
      c.fillStyle = 'rgba(18,4,4,0.52)';
      c.strokeStyle = 'rgba(217,119,6,0.34)';
      c.lineWidth = 1.2;
      c.beginPath();
      c.roundRect(trayX, trayY, trayW, trayH, 10);
      c.fill();
      c.stroke();
      c.fillStyle = 'rgba(248,213,126,0.45)';
      c.font = '11px "Songti SC", "Noto Serif SC", Georgia, serif';
      c.textAlign = 'left';
      c.fillText('木片漆盘 · 拖拽至左侧金框拼合', trayX + 12, trayY + 18);
      c.restore();

      // Traditional cinnabar seal stamp (朱文印)
      c.save();
      const sx = 24, sy = 13;
      c.fillStyle = '#b91c1c';
      c.strokeStyle = '#f8d57e';
      c.lineWidth = 1;
      c.beginPath();
      c.roundRect(sx, sy, 28, 28, 3);
      c.fill();
      c.stroke();
      c.fillStyle = '#fef3c7';
      c.font = 'bold 12px "Songti SC", "STKaiti", serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('七巧', sx + 14, sy + 14.5);
      c.restore();
    }

    function drawTargetSilhouette(t) {
      c.save();
      // Subtle radial gold halo behind target silhouette
      const [tcx, tcy] = worldToScreen(targetBounds.cx, targetBounds.cy);
      const halo = c.createRadialGradient(tcx, tcy, 10, tcx, tcy, Math.max(targetBounds.w, targetBounds.h) * layout.unit * 0.72);
      halo.addColorStop(0, levelSolved ? 'rgba(248,213,126,0.28)' : 'rgba(217,119,6,0.12)');
      halo.addColorStop(1, 'rgba(38,10,10,0)');
      c.fillStyle = halo;
      c.beginPath();
      c.arc(tcx, tcy, Math.max(targetBounds.w, targetBounds.h) * layout.unit * 0.75, 0, Math.PI * 2);
      c.fill();

      // Draw recessed gold-trimmed outer glow + dark lacquer inlay
      const drawAllTarget = () => {
        for (const poly of targetPolys) {
          c.beginPath();
          poly.forEach(([wx, wy], i) => {
            const [sx, sy] = worldToScreen(wx, wy);
            if (i === 0) c.moveTo(sx, sy);
            else c.lineTo(sx, sy);
          });
          c.closePath();
          c.fill();
        }
      };

      // Outer gold contour via shadow/stroke pass
      c.save();
      c.strokeStyle = `rgba(248,213,126,${(0.45 + 0.18 * Math.sin(t * 2.2)).toFixed(3)})`;
      c.lineWidth = 4.5;
      c.lineJoin = 'round';
      for (const poly of targetPolys) {
        c.beginPath();
        poly.forEach(([wx, wy], i) => {
          const [sx, sy] = worldToScreen(wx, wy);
          if (i === 0) c.moveTo(sx, sy);
          else c.lineTo(sx, sy);
        });
        c.closePath();
        c.stroke();
      }
      c.restore();

      // Solid recessed black-lacquer interior (overwrites interior seam lines!)
      c.fillStyle = '#150404';
      drawAllTarget();

      // Subtle inner gold filigree grid inside silhouette
      c.fillStyle = 'rgba(248,213,126,0.04)';
      drawAllTarget();

      // Hint outline for one unsolved target piece
      if (hintTimer > 0 && hintPieceIdx >= 0) {
        const hp = targetPolys[hintPieceIdx];
        const alpha = Math.min(1, hintTimer) * (0.55 + 0.45 * Math.sin(t * 7));
        c.save();
        c.strokeStyle = `rgba(248,213,126,${alpha.toFixed(3)})`;
        c.fillStyle = `rgba(248,213,126,${(alpha * 0.16).toFixed(3)})`;
        c.lineWidth = 2.2;
        c.setLineDash([6, 4]);
        c.beginPath();
        hp.forEach(([wx, wy], i) => {
          const [sx, sy] = worldToScreen(wx, wy);
          if (i === 0) c.moveTo(sx, sy);
          else c.lineTo(sx, sy);
        });
        c.closePath();
        c.fill();
        c.stroke();
        c.restore();
      }
      c.restore();
    }

    function drawPiece(p) {
      const poly = getPiecePoly(p, true);
      const pts = poly.map(([wx, wy]) => worldToScreen(wx, wy));
      const [cx, cy] = polyCentroid(pts);
      const isDrag = dragId === p.id;
      const isSel = selectedId === p.id && !levelSolved;

      c.save();
      // Drop shadow increases smoothly when lifted
      const elev = 3 + p.lift * 11;
      c.shadowColor = 'rgba(0,0,0,0.62)';
      c.shadowBlur = 6 + p.lift * 14;
      c.shadowOffsetX = elev * 0.55;
      c.shadowOffsetY = elev * 0.85;

      // Lacquer gradient fill
      const b = polyBounds([pts]);
      const grad = c.createLinearGradient(b.minX, b.minY, b.maxX, b.maxY);
      grad.addColorStop(0, p.style.hi);
      grad.addColorStop(0.45, p.style.fill);
      grad.addColorStop(1, p.style.lo);

      c.beginPath();
      pts.forEach(([x, y], i) => (i === 0 ? c.moveTo(x, y) : c.lineTo(x, y)));
      c.closePath();
      c.fillStyle = grad;
      c.fill();

      // Clear shadow before crisp gold-foil edges & inner lacquer sheen
      c.shadowColor = 'transparent';
      c.save();
      c.clip();
      // Diagonal lacquer glaze sheen
      const sheen = c.createLinearGradient(b.minX, b.minY, b.maxX, b.minY + (b.maxY - b.minY) * 0.65);
      sheen.addColorStop(0, 'rgba(255,248,220,0.22)');
      sheen.addColorStop(0.38, 'rgba(255,248,220,0.03)');
      sheen.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = sheen;
      c.fillRect(b.minX, b.minY, b.w, b.h);

      // Inner gold filigree hair-line
      c.strokeStyle = p.style.vein;
      c.lineWidth = 1;
      c.beginPath();
      pts.forEach(([x, y], i) => {
        const ix = cx + (x - cx) * 0.78;
        const iy = cy + (y - cy) * 0.78;
        if (i === 0) c.moveTo(ix, iy);
        else c.lineTo(ix, iy);
      });
      c.closePath();
      c.stroke();
      c.restore();

      // Gold-leaf beveled border
      c.strokeStyle = isDrag ? '#fef08a' : isSel ? '#f8d57e' : 'rgba(248,213,126,0.68)';
      c.lineWidth = isDrag ? 2.6 : isSel ? 2.2 : 1.3;
      c.lineJoin = 'round';
      c.stroke();

      // Small gold dot on selected piece center
      if (isSel) {
        c.fillStyle = 'rgba(248,213,126,0.85)';
        c.beginPath();
        c.arc(cx, cy, 3, 0, Math.PI * 2);
        c.fill();
      }
      c.restore();
    }

    function drawUI() {
      const { w, h } = layout;
      const puz = PUZZLES[levelIdx];

      // Top title & progress
      c.save();
      c.fillStyle = '#f8d57e';
      c.font = 'bold 17px "Songti SC", "Noto Serif SC", serif';
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(`第 ${levelIdx + 1} 幅 · ${puz.name}`, 62, 22);

      c.fillStyle = 'rgba(248,213,126,0.62)';
      c.font = '11px "Songti SC", "Noto Serif SC", sans-serif';
      c.fillText(puz.sub, 62, 39);

      // Coverage lacquer bar (top center-right)
      const barW = Math.min(130, w * 0.22);
      const barX = Math.max(210, w - 245);
      const barY = 23;
      c.fillStyle = 'rgba(15,4,4,0.7)';
      c.strokeStyle = 'rgba(248,213,126,0.35)';
      c.lineWidth = 1;
      c.beginPath();
      c.roundRect(barX, barY, barW, 10, 5);
      c.fill();
      c.stroke();
      const fillW = Math.max(0, Math.min(1, coverage)) * (barW - 2);
      if (fillW > 0) {
        const g = c.createLinearGradient(barX, 0, barX + barW, 0);
        g.addColorStop(0, '#d97706');
        g.addColorStop(1, '#f8d57e');
        c.fillStyle = g;
        c.beginPath();
        c.roundRect(barX + 1, barY + 1, fillW, 8, 4);
        c.fill();
      }
      c.fillStyle = '#fde68a';
      c.font = '11px ui-monospace, monospace';
      c.textAlign = 'right';
      c.fillText(`${Math.round(coverage * 100)}%`, barX + barW, barY - 7);

      // Level indicator dots along bottom-left? Keep clean: draw buttons
      buttons.forEach((b, idx) => {
        const hov = idx === hoverBtn;
        c.fillStyle = hov ? 'rgba(217,119,6,0.42)' : 'rgba(32,8,8,0.82)';
        c.strokeStyle = hov ? '#f8d57e' : 'rgba(248,213,126,0.42)';
        c.lineWidth = hov ? 1.5 : 1;
        c.beginPath();
        c.roundRect(b.x, b.y, b.w, b.h, 6);
        c.fill();
        c.stroke();
        c.fillStyle = hov ? '#fffbeb' : '#f8d57e';
        c.font = '12px "PingFang SC", "Noto Sans SC", sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(b.label, b.x + b.w * 0.5, b.y + b.h * 0.5 + 0.5);
      });
      c.restore();

      // Solved celebration plaque
      if (levelSolved && solveAnim > 0.35) {
        const a = Math.min(1, (solveAnim - 0.35) * 2.2);
        c.save();
        c.globalAlpha = a;
        const pw = 276, ph = 152;
        const px = (w - pw) * 0.5, py = (h - ph) * 0.5;
        c.fillStyle = 'rgba(28,7,7,0.92)';
        c.strokeStyle = '#f8d57e';
        c.lineWidth = 2;
        c.beginPath();
        c.roundRect(px, py, pw, ph, 12);
        c.fill();
        c.stroke();

        c.fillStyle = '#f8d57e';
        c.font = 'bold 22px "Songti SC", "Noto Serif SC", serif';
        c.textAlign = 'center';
        c.fillText(`巧夺天工 · 「${puz.name}」成`, w * 0.5, py + 42);

        c.fillStyle = '#fde68a';
        c.font = '13px "PingFang SC", sans-serif';
        c.fillText(`已完成 ${solvedSet.size} / ${PUZZLES.length} 幅 · 累计 ${totalScore} 分`, w * 0.5, py + 76);

        const bx = w * 0.5 - 78, by = py + 100;
        c.fillStyle = '#d97706';
        c.strokeStyle = '#fef3c7';
        c.lineWidth = 1.2;
        c.beginPath();
        c.roundRect(bx, by, 156, 36, 8);
        c.fill();
        c.stroke();
        c.fillStyle = '#fffbeb';
        c.font = 'bold 14px "PingFang SC", sans-serif';
        c.fillText(levelIdx < PUZZLES.length - 1 ? '下一幅剪影 →' : '再赏第一幅 ↻', w * 0.5, by + 18);
        c.restore();
      }
    }

    loadLevel(0);

    ctx.raf((dt, t) => {
      if (hintTimer > 0) hintTimer = Math.max(0, hintTimer - dt);
      if (levelSolved) solveAnim = Math.min(1.5, solveAnim + dt * 1.4);

      // Smooth angular, flip & lift interpolation
      for (const p of pieces) {
        const targetA = (p.r * Math.PI) / 4;
        let diff = targetA - p.animA;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        p.animA += diff * Math.min(1, dt * 16);
        p.animF += (p.f - p.animF) * Math.min(1, dt * 14);
        const targetLift = dragId === p.id ? 1 : 0;
        p.lift += (targetLift - p.lift) * Math.min(1, dt * 14);
      }

      // Update gold-leaf particles
      for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.life -= dt;
        if (pt.life <= 0) { particles.splice(i, 1); continue; }
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vy += 120 * dt;
        pt.rot += pt.vr * dt;
      }

      drawLacquerBackdrop(t);
      drawTargetSilhouette(t);

      // Draw pieces sorted by z-order
      const ordered = [...pieces].sort((a, b) => a.z - b.z);
      for (const p of ordered) drawPiece(p);

      // Draw gold-leaf particles
      for (const pt of particles) {
        c.save();
        c.globalAlpha = Math.max(0, pt.life);
        c.translate(pt.x, pt.y);
        c.rotate(pt.rot);
        c.fillStyle = pt.color;
        c.fillRect(-pt.size * 0.5, -pt.size * 0.35, pt.size, pt.size * 0.7);
        c.restore();
      }

      drawUI();
    });

    return {
      restart() {
        solvedSet.clear();
        totalScore = 0;
        ctx.reportState('playing');
        loadLevel(0);
      },
      destroy() {},
    };
  },
};
