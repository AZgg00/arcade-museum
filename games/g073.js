// g073: 潘通渐变色觉 (Pantone Hue Sort)
// 潘通色卡极简设计 · OKLab 感知均匀二维渐变 · 周期分解最优步数

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function rgbToHex(r, g, b) {
  const h = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return `#${h(r)}${h(g)}${h(b)}`.toUpperCase();
}
function srgbToLin(v) {
  v /= 255;
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}
function linToSrgb(v) {
  v = Math.max(0, Math.min(1, v));
  return Math.round((v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055) * 255);
}
function rgbToOklab([r, g, b]) {
  const lr = srgbToLin(r), lg = srgbToLin(g), lb = srgbToLin(b);
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
  return [
    0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s,
  ];
}
function oklabToRgb([L, a, b]) {
  const l = Math.pow(L + 0.3963377774 * a + 0.2158037573 * b, 3);
  const m = Math.pow(L - 0.1055613458 * a - 0.0638541728 * b, 3);
  const s = Math.pow(L - 0.0894841775 * a - 1.2914855480 * b, 3);
  return [
    linToSrgb(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
    linToSrgb(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
    linToSrgb(-0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s),
  ];
}
function bilerpOklab(c00, c10, c01, c11, u, v) {
  const out = [0, 0, 0];
  for (let i = 0; i < 3; i++) {
    const top = c00[i] + (c10[i] - c00[i]) * u;
    const bot = c01[i] + (c11[i] - c01[i]) * u;
    out[i] = top + (bot - top) * v;
  }
  return oklabToRgb(out);
}
function luminance([r, g, b]) {
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

const LEVELS = [
  { name: '樱绯靛蓝', code: 'PMS 213 · 2725', n: 4, anchors: 'corners', c: ['#ec4899', '#6366f1', '#fb923c', '#06b6d4'] },
  { name: '落日珊瑚', code: 'PMS 178 · 2665', n: 4, anchors: 'corners', c: ['#f43f5e', '#f59e0b', '#7c3aed', '#fde047'] },
  { name: '京都抹茶', code: 'PMS 356 · 3272', n: 5, anchors: 'corners', c: ['#15803d', '#fef08a', '#0f766e', '#d97706'] },
  { name: '莫兰迪雾', code: 'PMS 192 · 2985', n: 5, anchors: 'corners', c: ['#e11d48', '#38bdf8', '#b45309', '#4f46e5'] },
  { name: '霓虹幻彩', code: 'PMS 239 · 375', n: 5, anchors: 'corners+center', c: ['#ec4899', '#06b6d4', '#9333ea', '#84cc16'] },
  { name: '地中海陶', code: 'PMS 167 · 2935', n: 6, anchors: 'corners', c: ['#c2410c', '#facc15', '#1d4ed8', '#14b8a6'] },
  { name: '北极极光', code: 'PMS 339 · 212', n: 6, anchors: 'ring8', c: ['#10b981', '#6366f1', '#0284c7', '#ec4899'] },
  { name: '胶片琥珀', code: 'PMS 1805 · 321', n: 6, anchors: 'corners', c: ['#b91c1c', '#fbbf24', '#1e3a8a', '#0d9488'] },
  { name: '浮世绘蓝', code: 'PMS 286 · 1585', n: 7, anchors: 'corners+center', c: ['#1e40af', '#f97316', '#0f766e', '#f472b6'] },
  { name: '大师光谱', code: 'PMS MASTER 7×7', n: 7, anchors: 'corners', c: ['#db2777', '#4f46e5', '#eab308', '#06b6d4'] },
];

export default {
  id: 'g073',
  mount(container, ctx) {
    const view = ctx.utils.createHiDPICanvas(container);
    const { canvas } = view;
    const c = view.ctx;
    canvas.style.touchAction = 'none';

    let levelIdx = 0;
    let solvedSet = new Set();
    let totalScore = 0;
    let streak = 0;

    let n = 4;
    let tiles = []; // { id (correct slot), curSlot, rgb, hex, pms, fixed, x, y, sx, sy, anim }
    let slotToTile = []; // slotIndex -> tile
    let moves = 0;
    let parSwaps = 0;
    let hintsUsed = 0;
    let phase = 'preview'; // 'preview' | 'play' | 'won'
    let previewTimer = 0;
    let winWave = 0;

    let selectedSlot = -1;
    let hoverSlot = -1;
    let cursorSlot = -1;
    let dragSlot = -1;
    let dragX = 0, dragY = 0;
    let dragMoved = false;
    let hintSlots = [];
    let hintTimer = 0;
    let hoverBtn = -1;

    let layout = { w: view.w, h: view.h, cardX: 0, cardY: 0, cardW: 0, cardH: 0, gx: 0, gy: 0, cell: 50, gap: 4 };
    let buttons = [];

    function isAnchorSlot(r, col, size, mode) {
      const last = size - 1;
      const corner = (r === 0 || r === last) && (col === 0 || col === last);
      if (corner) return true;
      const mid = Math.floor(size / 2);
      if (mode === 'corners+center') return r === mid && col === mid;
      if (mode === 'ring8') {
        return (r === 0 || r === last) && col === mid || (col === 0 || col === last) && r === mid;
      }
      return false;
    }

    function computeLayout() {
      const w = view.w, h = view.h;
      const padX = Math.max(18, w * 0.04);
      const padY = 16;
      const headerH = 62;
      const footerH = 74;
      const cardPad = 14;
      const maxGridW = w - padX * 2 - cardPad * 2;
      const maxGridH = h - padY * 2 - headerH - footerH - cardPad * 2;
      const gridSide = Math.max(180, Math.min(maxGridW, maxGridH, 520));
      const gap = n >= 7 ? 3 : 4;
      const cell = (gridSide - gap * (n - 1)) / n;
      const realGrid = cell * n + gap * (n - 1);

      const cardW = Math.max(realGrid + cardPad * 2, Math.min(w - 24, 340));
      const cardH = realGrid + headerH + footerH + cardPad * 2;
      const cardX = (w - cardW) * 0.5;
      const cardY = (h - cardH) * 0.5;
      const gx = cardX + (cardW - realGrid) * 0.5;
      const gy = cardY + headerH + cardPad;

      layout = { w, h, cardX, cardY, cardW, cardH, gx, gy, gridSide: realGrid, cell, gap, headerH, footerH, cardPad };

      // Minimalist Pantone pill controls in card footer right
      const by = cardY + cardH - footerH * 0.5 - 14;
      const bw = 56, bh = 28, bgap = 6;
      const rightX = cardX + cardW - cardPad;
      buttons = [
        { id: 'next', label: '▶', x: rightX - 30, y: by, w: 30, h: bh },
        { id: 'prev', label: '◀', x: rightX - 66, y: by, w: 30, h: bh },
        { id: 'shuffle', label: '重排', x: rightX - 66 - bgap - bw, y: by, w: bw, h: bh },
        { id: 'hint', label: '提示', x: rightX - 66 - (bgap + bw) * 2, y: by, w: bw, h: bh },
      ];
    }

    function slotPos(slot) {
      const r = Math.floor(slot / n);
      const col = slot % n;
      const gapNow = phase === 'won' ? layout.gap * Math.max(0.2, 1 - winWave * 0.8) : layout.gap;
      const span = layout.cell * n + gapNow * (n - 1);
      const ox = layout.cardX + (layout.cardW - span) * 0.5;
      const oy = layout.gy + (layout.gridSide - span) * 0.5;
      return [ox + col * (layout.cell + gapNow), oy + r * (layout.cell + gapNow)];
    }

    function hitSlot(sx, sy) {
      for (let i = 0; i < n * n; i++) {
        const [x, y] = slotPos(i);
        if (sx >= x && sx <= x + layout.cell && sy >= y && sy <= y + layout.cell) return i;
      }
      return -1;
    }

    function computeMinSwaps() {
      // Exact cycle decomposition of permutation of movable slots
      const visited = new Uint8Array(n * n);
      let cycles = 0, movableCount = 0;
      for (let s = 0; s < n * n; s++) {
        const t = slotToTile[s];
        if (t.fixed) continue;
        movableCount++;
        if (visited[s]) continue;
        cycles++;
        let cur = s;
        while (!visited[cur]) {
          visited[cur] = 1;
          cur = slotToTile[cur].id;
        }
      }
      return Math.max(0, movableCount - cycles);
    }

    function countMatched() {
      let ok = 0, total = 0;
      for (let s = 0; s < n * n; s++) {
        if (slotToTile[s].fixed) continue;
        total++;
        if (slotToTile[s].id === s) ok++;
      }
      return { ok, total };
    }

    function scrambleBoard(seedOffset = 0) {
      const rng = ctx.utils.createSeededRng(73001 + levelIdx * 997 + seedOffset * 131);
      const movableSlots = [];
      for (let s = 0; s < n * n; s++) {
        if (!slotToTile[s].fixed) movableSlots.push(s);
      }
      // Fisher-Yates shuffle ensuring meaningful scramble (at least 75% displaced)
      for (let attempt = 0; attempt < 8; attempt++) {
        const perm = [...movableSlots];
        for (let i = perm.length - 1; i > 0; i--) {
          const j = Math.floor(rng() * (i + 1));
          [perm[i], perm[j]] = [perm[j], perm[i]];
        }
        let displaced = 0;
        for (let i = 0; i < movableSlots.length; i++) {
          if (perm[i] !== movableSlots[i]) displaced++;
        }
        if (displaced >= Math.ceil(movableSlots.length * 0.72) || attempt === 7) {
          const assigned = perm.map((srcSlot) => tiles[srcSlot]);
          movableSlots.forEach((slot, idx) => {
            const tile = assigned[idx];
            slotToTile[slot] = tile;
            tile.curSlot = slot;
            tile.sx = tile.x;
            tile.sy = tile.y;
            tile.anim = 0;
          });
          break;
        }
      }
      parSwaps = computeMinSwaps();
      moves = 0;
      hintsUsed = 0;
      selectedSlot = -1;
      hintSlots = [];
      hintTimer = 0;
      updateHud();
    }

    function loadLevel(idx, skipPreview = false) {
      levelIdx = ((idx % LEVELS.length) + LEVELS.length) % LEVELS.length;
      const lv = LEVELS[levelIdx];
      n = lv.n;
      computeLayout();

      const c00 = rgbToOklab(hexToRgb(lv.c[0]));
      const c10 = rgbToOklab(hexToRgb(lv.c[1]));
      const c01 = rgbToOklab(hexToRgb(lv.c[2]));
      const c11 = rgbToOklab(hexToRgb(lv.c[3]));

      tiles = [];
      slotToTile = [];
      for (let r = 0; r < n; r++) {
        for (let col = 0; col < n; col++) {
          const id = r * n + col;
          const u = col / (n - 1);
          const v = r / (n - 1);
          const rgb = bilerpOklab(c00, c10, c01, c11, u, v);
          const hex = rgbToHex(rgb[0], rgb[1], rgb[2]);
          const fixed = isAnchorSlot(r, col, n, lv.anchors);
          const [px, py] = slotPos(id);
          const pmsNum = 100 + ((rgb[0] * 3 + rgb[1] * 5 + rgb[2] * 7) % 880);
          const tile = {
            id, curSlot: id, rgb, hex, pms: `PMS ${pmsNum} C`,
            darkText: luminance(rgb) > 0.62,
            fixed, x: px, y: py, sx: px, sy: py, anim: 1,
          };
          tiles.push(tile);
          slotToTile.push(tile);
        }
      }

      moves = 0;
      parSwaps = 0;
      hintsUsed = 0;
      selectedSlot = -1;
      cursorSlot = -1;
      dragSlot = -1;
      hintSlots = [];
      hintTimer = 0;
      winWave = 0;

      if (skipPreview) {
        phase = 'play';
        scrambleBoard(Math.floor(Math.random() * 100));
      } else {
        phase = 'preview';
        previewTimer = 1.15;
        updateHud();
      }
    }

    function updateHud() {
      const lv = LEVELS[levelIdx];
      const { ok, total } = countMatched();
      const pct = total ? Math.round((ok / total) * 100) : 100;
      const parTxt = parSwaps ? `步数 ${moves}/${parSwaps}` : '观察原色阵…';
      ctx.setHudInfo(`${levelIdx + 1}/${LEVELS.length} ${lv.name} · ${parTxt} · 色准 ${pct}%`);
    }

    function swapSlots(a, b) {
      if (a === b || a < 0 || b < 0) return;
      const ta = slotToTile[a];
      const tb = slotToTile[b];
      if (!ta || !tb || ta.fixed || tb.fixed) return;

      slotToTile[a] = tb;
      slotToTile[b] = ta;
      ta.curSlot = b;
      tb.curSlot = a;
      ta.sx = ta.x; ta.sy = ta.y; ta.anim = 0;
      tb.sx = tb.x; tb.sy = tb.y; tb.anim = 0;

      moves++;
      selectedSlot = -1;
      hintSlots = [];
      hintTimer = 0;

      // Play subtle pitch proportional to accuracy
      const { ok, total } = countMatched();
      const pitch = 360 + (ok / Math.max(1, total)) * 320;
      ctx.audio.playTone(pitch, 0.08, 'triangle', 0.24, pitch * 1.06);
      updateHud();

      if (ok === total) {
        phase = 'won';
        winWave = 0.001;
        const perfect = moves <= parSwaps && hintsUsed === 0;
        streak = perfect ? streak + 1 : 1;
        if (!solvedSet.has(levelIdx)) {
          solvedSet.add(levelIdx);
          const eff = Math.max(0, 1 - Math.max(0, moves - parSwaps) / Math.max(1, parSwaps));
          const lvlPts = Math.round(300 + n * 45 + eff * 250 + (perfect ? 150 : 0) - hintsUsed * 60);
          totalScore += Math.max(150, lvlPts);
          ctx.reportScore(totalScore);
        }
        ctx.audio.sfx('win', 'default');
        updateHud();
        if (solvedSet.size >= LEVELS.length) {
          ctx.reportState('won');
        }
      }
    }

    function triggerHint() {
      if (phase !== 'play') return;
      for (let s = 0; s < n * n; s++) {
        const t = slotToTile[s];
        if (!t.fixed && t.id !== s) {
          hintSlots = [s, t.id];
          hintTimer = 2.4;
          hintsUsed++;
          ctx.audio.sfx('bell', 'default');
          return;
        }
      }
    }

    function getPt(e) {
      const rect = canvas.getBoundingClientRect();
      return [e.clientX - rect.left, e.clientY - rect.top];
    }

    function onPointerDown(e) {
      const [sx, sy] = getPt(e);

      // Next-level click on win banner
      if (phase === 'won' && winWave > 0.75) {
        const bx = layout.w * 0.5 - 82, by = layout.gy + layout.gridSide * 0.5 + 24;
        if (sx >= bx && sx <= bx + 164 && sy >= by && sy <= by + 36) {
          ctx.audio.sfx('click', 'paper');
          loadLevel(levelIdx + 1);
          return;
        }
      }

      // Check footer buttons
      for (const b of buttons) {
        if (sx >= b.x && sx <= b.x + b.w && sy >= b.y && sy <= b.y + b.h) {
          ctx.audio.sfx('click', 'paper');
          if (b.id === 'hint') triggerHint();
          else if (b.id === 'shuffle') loadLevel(levelIdx, true);
          else if (b.id === 'prev') loadLevel(levelIdx - 1);
          else if (b.id === 'next') loadLevel(levelIdx + 1);
          return;
        }
      }

      if (phase === 'preview') {
        previewTimer = 0;
        phase = 'play';
        scrambleBoard(0);
        ctx.audio.sfx('click', 'paper');
        return;
      }
      if (phase !== 'play') return;

      const slot = hitSlot(sx, sy);
      if (slot < 0) { selectedSlot = -1; return; }
      const tile = slotToTile[slot];
      if (tile.fixed) {
        ctx.audio.playTone(210, 0.06, 'sine', 0.16, 175);
        return;
      }

      cursorSlot = slot;
      dragSlot = slot;
      dragX = sx;
      dragY = sy;
      dragMoved = false;
      canvas.setPointerCapture?.(e.pointerId);
    }

    function onPointerMove(e) {
      const [sx, sy] = getPt(e);
      if (dragSlot >= 0) {
        if (Math.hypot(sx - dragX, sy - dragY) > 8) dragMoved = true;
        dragX = sx;
        dragY = sy;
        hoverSlot = hitSlot(sx, sy);
        return;
      }
      hoverBtn = buttons.findIndex((b) => sx >= b.x && sx <= b.x + b.w && sy >= b.y && sy <= b.y + b.h);
      hoverSlot = hoverBtn < 0 ? hitSlot(sx, sy) : -1;
      const canAct = hoverBtn >= 0 || (hoverSlot >= 0 && phase === 'play' && !slotToTile[hoverSlot].fixed);
      canvas.style.cursor = canAct ? 'pointer' : 'default';
    }

    function onPointerUp(e) {
      if (dragSlot < 0) return;
      const [sx, sy] = getPt(e);
      const src = dragSlot;
      dragSlot = -1;
      try { canvas.releasePointerCapture?.(e.pointerId); } catch {}

      const dst = hitSlot(sx, sy);
      if (dragMoved) {
        if (dst >= 0 && dst !== src && !slotToTile[dst].fixed) {
          swapSlots(src, dst);
        }
        return;
      }
      // Click-to-select / click-to-swap
      if (selectedSlot < 0) {
        selectedSlot = src;
        ctx.audio.sfx('click', 'paper');
      } else if (selectedSlot === src) {
        selectedSlot = -1;
        ctx.audio.sfx('click', 'paper');
      } else {
        swapSlots(selectedSlot, src);
      }
    }

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);
    ctx.addCleanup(() => {
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
    });

    ctx.onKey((e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
      if (phase === 'won' && (e.key === 'Enter' || e.key === ' ')) { loadLevel(levelIdx + 1); return; }
      if (phase === 'preview' && (e.key === ' ' || e.key === 'Enter')) {
        previewTimer = 0; phase = 'play'; scrambleBoard(0); return;
      }
      if (phase !== 'play') return;

      if (e.key === 'h' || e.key === 'H') { triggerHint(); return; }
      if (cursorSlot < 0) cursorSlot = 1;
      let r = Math.floor(cursorSlot / n), col = cursorSlot % n;
      if (e.key === 'ArrowRight') col = (col + 1) % n;
      else if (e.key === 'ArrowLeft') col = (col - 1 + n) % n;
      else if (e.key === 'ArrowDown') r = (r + 1) % n;
      else if (e.key === 'ArrowUp') r = (r - 1 + n) % n;
      else if (e.key === ' ' || e.key === 'Enter') {
        const t = slotToTile[cursorSlot];
        if (t && !t.fixed) {
          if (selectedSlot < 0) { selectedSlot = cursorSlot; ctx.audio.sfx('click', 'paper'); }
          else if (selectedSlot === cursorSlot) selectedSlot = -1;
          else swapSlots(selectedSlot, cursorSlot);
        }
        return;
      } else return;
      cursorSlot = r * n + col;
    });

    ctx.onResize(() => {
      const sz = view.resize();
      view.w = sz.w; view.h = sz.h;
      computeLayout();
      for (const tile of tiles) {
        const [tx, ty] = slotPos(tile.curSlot);
        tile.x = tx; tile.y = ty; tile.sx = tx; tile.sy = ty; tile.anim = 1;
      }
    });

    function drawTile(tile, x, y, size, elevated = false, t = 0) {
      c.save();
      const rad = n >= 7 ? 3 : 4.5;
      if (elevated) {
        c.shadowColor = 'rgba(24,24,27,0.28)';
        c.shadowBlur = 18;
        c.shadowOffsetY = 8;
      }
      c.fillStyle = tile.hex;
      c.beginPath();
      c.roundRect(x, y, size, size, rad);
      c.fill();
      c.shadowColor = 'transparent';

      // Subtle glossy top paper bevel
      c.fillStyle = 'rgba(255,255,255,0.08)';
      c.fillRect(x, y, size, 1.5);

      // Anchor dot indicator
      if (tile.fixed) {
        const cx = x + size * 0.5, cy = y + size * 0.5;
        c.fillStyle = tile.darkText ? 'rgba(24,24,27,0.52)' : 'rgba(255,255,255,0.82)';
        c.beginPath();
        c.arc(cx, cy, Math.max(2.6, size * 0.068), 0, Math.PI * 2);
        c.fill();
      }

      // Crisp white Pantone border when elevated/selected
      if (elevated) {
        c.strokeStyle = '#ffffff';
        c.lineWidth = 3;
        c.beginPath();
        c.roundRect(x - 1, y - 1, size + 2, size + 2, rad + 1);
        c.stroke();
      }

      // Victory shimmer wave
      if (phase === 'won' && winWave > 0) {
        const r = Math.floor(tile.curSlot / n);
        const col = tile.curSlot % n;
        const wavePos = (r + col) / (2 * n - 2);
        const d = Math.abs(winWave * 1.35 - 0.15 - wavePos);
        if (d < 0.22) {
          const glow = (1 - d / 0.22) * 0.42;
          c.fillStyle = `rgba(255,255,255,${glow.toFixed(3)})`;
          c.beginPath();
          c.roundRect(x, y, size, size, rad);
          c.fill();
        }
      }
      c.restore();
    }

    function render(t) {
      const { w, h, cardX, cardY, cardW, cardH, gx, gy, gridSide, cell, headerH, footerH, cardPad } = layout;
      const lv = LEVELS[levelIdx];

      // Minimalist gallery studio paper backdrop
      c.fillStyle = '#fafafa';
      c.fillRect(0, 0, w, h);

      // Subtle Swiss architectural dot grid
      c.fillStyle = '#e4e4e7';
      for (let y = 18; y < h; y += 26) {
        for (let x = 18; x < w; x += 26) {
          c.fillRect(x, y, 1.5, 1.5);
        }
      }

      // Pantone Studio Swatch Card Frame
      c.save();
      c.shadowColor = 'rgba(24,24,27,0.09)';
      c.shadowBlur = 28;
      c.shadowOffsetY = 10;
      c.fillStyle = '#ffffff';
      c.beginPath();
      c.roundRect(cardX, cardY, cardW, cardH, 10);
      c.fill();
      c.restore();

      c.strokeStyle = '#e4e4e7';
      c.lineWidth = 1;
      c.beginPath();
      c.roundRect(cardX, cardY, cardW, cardH, 10);
      c.stroke();

      // Top Pantone Editorial Header
      const hx = cardX + cardPad;
      const hy = cardY + 22;
      c.fillStyle = '#18181b';
      c.font = '800 15px "Helvetica Neue", "PingFang SC", sans-serif';
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(`PANTONE®  ${String(levelIdx + 1).padStart(2, '0')}/${LEVELS.length}`, hx, hy);

      c.fillStyle = '#71717a';
      c.font = '500 11.5px "PingFang SC", sans-serif';
      c.fillText(`${lv.name} · ${lv.code}`, hx, hy + 21);

      // Moves / Par badge (top right)
      const rightX = cardX + cardW - cardPad;
      c.textAlign = 'right';
      c.fillStyle = '#18181b';
      c.font = '700 13px ui-monospace, "SF Mono", monospace';
      if (phase === 'preview') {
        c.fillStyle = '#ec4899';
        c.fillText('记住渐变秩序…', rightX, hy + 8);
      } else {
        c.fillText(`步数 ${moves} / 最优 ${parSwaps}`, rightX, hy);
        const { ok, total } = countMatched();
        c.fillStyle = ok === total ? '#10b981' : '#6366f1';
        c.font = '600 11px "PingFang SC", sans-serif';
        c.fillText(`已归位 ${ok}/${total} · 总分 ${totalScore}`, rightX, hy + 20);
      }

      // Thin Swiss divider above matrix
      c.strokeStyle = '#f4f4f5';
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(cardX + cardPad, cardY + headerH);
      c.lineTo(cardX + cardW - cardPad, cardY + headerH);
      c.stroke();

      // Draw all non-elevated tiles first, then animating/selected/dragged on top
      const normalTiles = [];
      const topTiles = [];
      for (const tile of tiles) {
        const isTop = tile.curSlot === selectedSlot || tile.curSlot === dragSlot || tile.anim < 0.99;
        (isTop ? topTiles : normalTiles).push(tile);
      }
      for (const tile of normalTiles) {
        drawTile(tile, tile.x, tile.y, cell, false, t);
      }
      for (const tile of topTiles) {
        const isSel = tile.curSlot === selectedSlot && dragSlot < 0;
        const isDrag = tile.curSlot === dragSlot && dragMoved;
        if (isDrag) {
          drawTile(tile, dragX - cell * 0.52, dragY - cell * 0.52, cell * 1.04, true, t);
        } else if (isSel) {
          const pad = cell * 0.04;
          drawTile(tile, tile.x - pad, tile.y - pad, cell + pad * 2, true, t);
        } else {
          drawTile(tile, tile.x, tile.y, cell, true, t);
        }
      }

      // Keyboard cursor / hover outline
      if (phase === 'play' && cursorSlot >= 0 && cursorSlot !== selectedSlot) {
        const [cx, cy] = slotPos(cursorSlot);
        c.save();
        c.strokeStyle = 'rgba(24,24,27,0.75)';
        c.lineWidth = 2;
        c.strokeRect(cx + 2, cy + 2, cell - 4, cell - 4);
        c.restore();
      }

      // Hint rings
      if (hintTimer > 0 && hintSlots.length === 2) {
        const pulse = 0.55 + 0.45 * Math.sin(t * 9);
        c.save();
        c.strokeStyle = `rgba(255,255,255,${pulse.toFixed(3)})`;
        c.lineWidth = 3;
        c.setLineDash([5, 3]);
        for (const s of hintSlots) {
          const [hx2, hy2] = slotPos(s);
          c.strokeRect(hx2 + 3, hy2 + 3, cell - 6, cell - 6);
        }
        c.restore();
      }

      // Pantone Footer Strip: live inspected swatch chip + HEX readout
      const footY = cardY + cardH - footerH;
      const inspectSlot = selectedSlot >= 0 ? selectedSlot : (hoverSlot >= 0 ? hoverSlot : 0);
      const insp = slotToTile[inspectSlot] || tiles[0];
      if (insp) {
        const chipX = cardX + cardPad;
        const chipY = footY + (footerH - 34) * 0.5;
        c.fillStyle = insp.hex;
        c.beginPath();
        c.roundRect(chipX, chipY, 34, 34, 5);
        c.fill();
        c.strokeStyle = 'rgba(0,0,0,0.08)';
        c.stroke();

        c.fillStyle = '#18181b';
        c.font = '700 12.5px ui-monospace, monospace';
        c.textAlign = 'left';
        c.textBaseline = 'middle';
        c.fillText(insp.hex, chipX + 44, chipY + 11);

        c.fillStyle = '#71717a';
        c.font = '11px "Helvetica Neue", sans-serif';
        c.fillText(insp.fixed ? `${insp.pms} · 锚点` : insp.pms, chipX + 44, chipY + 26);
      }

      // Footer minimalist buttons
      buttons.forEach((b, idx) => {
        const hov = idx === hoverBtn;
        c.fillStyle = hov ? '#18181b' : '#f4f4f5';
        c.strokeStyle = hov ? '#18181b' : '#e4e4e7';
        c.lineWidth = 1;
        c.beginPath();
        c.roundRect(b.x, b.y, b.w, b.h, 6);
        c.fill();
        c.stroke();
        c.fillStyle = hov ? '#ffffff' : '#27272a';
        c.font = '600 12px "PingFang SC", sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(b.label, b.x + b.w * 0.5, b.y + b.h * 0.5 + 0.5);
      });

      // Solved Gallery Stamp Plaque
      if (phase === 'won' && winWave > 0.65) {
        const alpha = Math.min(1, (winWave - 0.65) * 2.5);
        c.save();
        c.globalAlpha = alpha;
        const pw = 248, ph = 138;
        const px = (w - pw) * 0.5;
        const py = gy + (gridSide - ph) * 0.5;
        c.shadowColor = 'rgba(24,24,27,0.22)';
        c.shadowBlur = 24;
        c.fillStyle = 'rgba(255,255,255,0.95)';
        c.beginPath();
        c.roundRect(px, py, pw, ph, 10);
        c.fill();
        c.shadowColor = 'transparent';
        c.strokeStyle = '#e4e4e7';
        c.stroke();

        const perfect = moves <= parSwaps && hintsUsed === 0;
        c.fillStyle = perfect ? '#ec4899' : '#6366f1';
        c.font = '800 11px "Helvetica Neue", sans-serif';
        c.textAlign = 'center';
        c.fillText(perfect ? 'PERFECT HARMONY · 最优解' : 'SPECTRUM RESTORED · 色阵归位', w * 0.5, py + 28);

        c.fillStyle = '#18181b';
        c.font = 'bold 20px "PingFang SC", sans-serif';
        c.fillText(lv.name, w * 0.5, py + 54);

        c.fillStyle = '#52525b';
        c.font = '12px ui-monospace, monospace';
        c.fillText(`用时 ${moves} 步 (最优 ${parSwaps}) · 已过 ${solvedSet.size}/10`, w * 0.5, py + 78);

        const bx = w * 0.5 - 82, by = py + 94;
        const grad = c.createLinearGradient(bx, by, bx + 164, by);
        grad.addColorStop(0, '#ec4899');
        grad.addColorStop(1, '#6366f1');
        c.fillStyle = grad;
        c.beginPath();
        c.roundRect(bx, by, 164, 34, 7);
        c.fill();
        c.fillStyle = '#ffffff';
        c.font = 'bold 13px "PingFang SC", sans-serif';
        c.fillText(levelIdx < LEVELS.length - 1 ? '下一张色卡 →' : '回到首张色卡 ↻', w * 0.5, by + 17);
        c.restore();
      }
    }

    loadLevel(0);

    ctx.raf((dt, t) => {
      if (phase === 'preview') {
        previewTimer -= dt;
        if (previewTimer <= 0) {
          phase = 'play';
          scrambleBoard(0);
          ctx.audio.sfx('click', 'paper');
        }
      }
      if (phase === 'won') {
        winWave = Math.min(1.6, winWave + dt * 1.2);
      }
      if (hintTimer > 0) hintTimer = Math.max(0, hintTimer - dt);

      // Animate tile glides smoothly
      for (const tile of tiles) {
        const [tx, ty] = slotPos(tile.curSlot);
        if (tile.anim < 1) {
          tile.anim = Math.min(1, tile.anim + dt * 5.2);
          const e = 1 - Math.pow(1 - tile.anim, 3);
          const arc = Math.sin(tile.anim * Math.PI) * 14;
          tile.x = tile.sx + (tx - tile.sx) * e;
          tile.y = tile.sy + (ty - tile.sy) * e - arc;
        } else {
          tile.x = tx;
          tile.y = ty;
        }
      }

      render(t);
    });

    return {
      restart() {
        solvedSet.clear();
        totalScore = 0;
        streak = 0;
        ctx.reportState('playing');
        loadLevel(0);
      },
      destroy() {},
    };
  },
};
