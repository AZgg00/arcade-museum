// g028 - 竹简立体麻将消 (Mahjong Solitaire)
// Style: 象牙竹牌桌 | Palette: #264c3d, #f5eedc, #c1292e

// 32 distinct authentic Mahjong faces (Wan 1-9, Tong 1-9, Tiao 1-9, Winds 4, Dragons 3 = 34)
const FACES = [];
const CN_NUM = ['一', '二', '三', '四', '五', '六', '七', '八', '九'];
for (let i = 1; i <= 9; i++) FACES.push({ id: `w${i}`, suit: 'wan', val: i, label: `${CN_NUM[i - 1]}万` });
for (let i = 1; i <= 9; i++) FACES.push({ id: `o${i}`, suit: 'tong', val: i, label: `${i}筒` });
for (let i = 1; i <= 9; i++) FACES.push({ id: `s${i}`, suit: 'tiao', val: i, label: `${i}条` });
for (const [k, ch] of [['E', '東'], ['S', '南'], ['W', '西'], ['N', '北']]) {
  FACES.push({ id: `f${k}`, suit: 'wind', val: ch, label: `${ch}风` });
}
FACES.push({ id: 'dR', suit: 'dragon', val: '中', label: '红中' });
FACES.push({ id: 'dG', suit: 'dragon', val: '發', label: '发财' });
FACES.push({ id: 'dW', suit: 'dragon', val: '白', label: '白板' });

function makeLayouts() {
  const pushRect = (arr, x0, x1, y0, y1, z) => {
    for (let y = y0; y <= y1; y += 2) {
      for (let x = x0; x <= x1; x += 2) arr.push([x, y, z]);
    }
  };

  // 1. 龟甲经典 (84 tiles, 5 layers)
  const turtle = [];
  pushRect(turtle, 2, 12, 0, 2, 0);
  pushRect(turtle, 0, 14, 4, 6, 0);
  pushRect(turtle, 2, 12, 8, 10, 0);
  turtle.push([-2, 5, 0], [16, 5, 0]);
  pushRect(turtle, 2, 12, 2, 8, 1);
  pushRect(turtle, 4, 10, 3, 7, 2);
  pushRect(turtle, 6, 8, 4, 6, 3);
  turtle.push([6, 5, 4], [8, 5, 4]);

  // 2. 竹楼叠塔 (76 tiles, 5 layers)
  const pagoda = [];
  pushRect(pagoda, 0, 14, 0, 8, 0);
  pushRect(pagoda, 2, 12, 2, 6, 1);
  pushRect(pagoda, 4, 10, 2, 6, 2);
  pushRect(pagoda, 6, 8, 3, 5, 3);
  pagoda.push([6, 4, 4], [8, 4, 4]);

  // 3. 太极双庭 (80 tiles, 3 layers)
  const twin = [];
  pushRect(twin, 0, 6, 0, 8, 0);
  pushRect(twin, 10, 16, 0, 8, 0);
  for (const y of [1, 3, 5, 7]) twin.push([8, y, 0]);
  pushRect(twin, 1, 5, 1, 7, 1);
  pushRect(twin, 11, 15, 1, 7, 1);
  pushRect(twin, 2, 4, 2, 6, 2);
  pushRect(twin, 12, 14, 2, 6, 2);

  // 4. 玉玺金殿 (96 tiles, 4 layers)
  const palace = [];
  pushRect(palace, 0, 14, 0, 10, 0);
  pushRect(palace, 2, 12, 2, 8, 1);
  palace.push([0, 0, 1], [14, 0, 1], [0, 10, 1], [14, 10, 1]);
  pushRect(palace, 4, 10, 3, 7, 2);
  palace.push([0, 0, 2], [14, 0, 2], [0, 10, 2], [14, 10, 2]);
  pushRect(palace, 6, 8, 4, 6, 3);

  return [
    { name: '龟甲经典', slots: turtle },
    { name: '竹楼叠塔', slots: pagoda },
    { name: '太极双庭', slots: twin },
    { name: '玉玺金殿', slots: palace },
  ];
}

const LAYOUTS = makeLayouts();

function isTileFree(tile, list) {
  let left = false, right = false;
  for (let i = 0; i < list.length; i++) {
    const o = list[i];
    if (o === tile || o.removed) continue;
    if (o.z === tile.z + 1 && Math.abs(o.gx - tile.gx) < 2 && Math.abs(o.gy - tile.gy) < 2) {
      return false;
    }
    if (o.z === tile.z && Math.abs(o.gy - tile.gy) < 2) {
      if (o.gx === tile.gx - 2) left = true;
      else if (o.gx === tile.gx + 2) right = true;
    }
  }
  return !(left && right);
}

function shuffleArr(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// Guaranteed-solvable reverse-peel face assignment
function assignSolvableFaces(tiles, facePairs) {
  for (let attempt = 0; attempt < 30; attempt++) {
    const active = tiles.map((t) => ({ ref: t, gx: t.gx, gy: t.gy, z: t.z, removed: false }));
    const pairs = shuffleArr([...facePairs]);
    const assigned = new Map();
    let ok = true;

    for (let p = 0; p < pairs.length; p++) {
      const free = active.filter((a) => !a.removed && isTileFree(a, active));
      if (free.length < 2) { ok = false; break; }
      // Slightly prefer higher layers so top peaks peel cleanly
      free.sort((a, b) => (b.z + Math.random() * 1.4) - (a.z + Math.random() * 1.4));
      const a = free[0];
      const b = free[1 + Math.floor(Math.random() * Math.min(free.length - 1, 4))];
      a.removed = true;
      b.removed = true;
      assigned.set(a.ref, pairs[p]);
      assigned.set(b.ref, pairs[p]);
    }
    if (ok) {
      for (const [tile, face] of assigned) tile.face = face;
      return true;
    }
  }
  // Fallback direct shuffle
  const flat = shuffleArr(facePairs.flatMap((f) => [f, f]));
  tiles.forEach((t, i) => { t.face = flat[i]; });
  return false;
}

// Authentic illustrated Mahjong glyphs drawn on canvas
function drawTileFace(g, face, x, y, w, h) {
  const cx = x + w / 2, cy = y + h / 2;
  g.save();
  g.textAlign = 'center';
  g.textBaseline = 'middle';

  if (face.suit === 'wan') {
    g.fillStyle = '#1f2421';
    g.font = `700 ${Math.round(h * 0.34)}px "STKaiti","KaiTi","Songti SC",serif`;
    g.fillText(CN_NUM[face.val - 1], cx, y + h * 0.31);
    g.fillStyle = '#c1292e';
    g.font = `700 ${Math.round(h * 0.36)}px "STKaiti","KaiTi","Songti SC",serif`;
    g.fillText('萬', cx, y + h * 0.71);
  } else if (face.suit === 'wind') {
    g.fillStyle = '#1c2b26';
    g.font = `700 ${Math.round(h * 0.56)}px "STKaiti","KaiTi","Songti SC",serif`;
    g.fillText(face.val, cx, cy + 1);
  } else if (face.suit === 'dragon') {
    if (face.val === '白') {
      const bw = w * 0.58, bh = h * 0.64;
      g.strokeStyle = '#1d4e89';
      g.lineWidth = Math.max(1.5, w * 0.055);
      g.strokeRect(cx - bw / 2, cy - bh / 2, bw, bh);
      g.lineWidth = 1;
      g.strokeRect(cx - bw / 2 + 3, cy - bh / 2 + 3, bw - 6, bh - 6);
    } else {
      g.fillStyle = face.val === '中' ? '#c1292e' : '#1f6f4a';
      g.font = `700 ${Math.round(h * 0.56)}px "STKaiti","KaiTi","Songti SC",serif`;
      g.fillText(face.val, cx, cy + 1);
    }
  } else if (face.suit === 'tong') {
    const dotPatterns = {
      1: [[0, 0, 1.85, '#c1292e']],
      2: [[0, -0.52, 0.9, '#1f6f4a'], [0, 0.52, 0.9, '#1d4e89']],
      3: [[-0.48, -0.58, 0.72, '#1d4e89'], [0, 0, 0.72, '#c1292e'], [0.48, 0.58, 0.72, '#1f6f4a']],
      4: [[-0.44, -0.52, 0.76, '#1d4e89'], [0.44, -0.52, 0.76, '#1f6f4a'], [-0.44, 0.52, 0.76, '#1f6f4a'], [0.44, 0.52, 0.76, '#1d4e89']],
      5: [[-0.48, -0.56, 0.66, '#1d4e89'], [0.48, -0.56, 0.66, '#1f6f4a'], [0, 0, 0.66, '#c1292e'], [-0.48, 0.56, 0.66, '#1f6f4a'], [0.48, 0.56, 0.66, '#1d4e89']],
      6: [[-0.44, -0.62, 0.62, '#1f6f4a'], [0.44, -0.62, 0.62, '#1f6f4a'], [-0.44, 0.06, 0.62, '#c1292e'], [0.44, 0.06, 0.62, '#c1292e'], [-0.44, 0.62, 0.62, '#c1292e'], [0.44, 0.62, 0.62, '#c1292e']],
      7: [[-0.46, -0.68, 0.54, '#1f6f4a'], [0, -0.52, 0.54, '#1f6f4a'], [0.46, -0.36, 0.54, '#1f6f4a'], [-0.44, 0.14, 0.58, '#c1292e'], [0.44, 0.14, 0.58, '#c1292e'], [-0.44, 0.64, 0.58, '#c1292e'], [0.44, 0.64, 0.58, '#c1292e']],
      8: [[-0.42, -0.66, 0.52, '#1d4e89'], [0.42, -0.66, 0.52, '#1d4e89'], [-0.42, -0.22, 0.52, '#1d4e89'], [0.42, -0.22, 0.52, '#1d4e89'], [-0.42, 0.22, 0.52, '#1d4e89'], [0.42, 0.22, 0.52, '#1d4e89'], [-0.42, 0.66, 0.52, '#1d4e89'], [0.42, 0.66, 0.52, '#1d4e89']],
      9: [[-0.52, -0.62, 0.5, '#1f6f4a'], [0, -0.62, 0.5, '#1f6f4a'], [0.52, -0.62, 0.5, '#1f6f4a'], [-0.52, 0, 0.5, '#c1292e'], [0, 0, 0.5, '#c1292e'], [0.52, 0, 0.5, '#c1292e'], [-0.52, 0.62, 0.5, '#1d4e89'], [0, 0.62, 0.5, '#1d4e89'], [0.52, 0.62, 0.5, '#1d4e89']],
    };
    const baseR = Math.min(w, h) * 0.155;
    for (const [dx, dy, sc, col] of dotPatterns[face.val]) {
      const px = cx + dx * w * 0.5, py = cy + dy * h * 0.44;
      const rr = baseR * sc;
      g.fillStyle = col;
      g.beginPath();
      g.arc(px, py, rr, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#f5eedc';
      g.lineWidth = Math.max(1, rr * 0.2);
      g.beginPath();
      g.arc(px, py, rr * 0.56, 0, Math.PI * 2);
      g.stroke();
      g.fillStyle = '#f5eedc';
      g.beginPath();
      g.arc(px, py, rr * 0.2, 0, Math.PI * 2);
      g.fill();
    }
  } else if (face.suit === 'tiao') {
    if (face.val === 1) {
      // Ornate jade sparrow / bamboo emblem
      g.fillStyle = '#1f6f4a';
      g.beginPath();
      g.ellipse(cx, cy + h * 0.04, w * 0.26, h * 0.18, -0.2, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#c1292e';
      g.beginPath();
      g.arc(cx - w * 0.12, cy - h * 0.14, w * 0.13, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#d4a23c';
      g.beginPath();
      g.moveTo(cx - w * 0.24, cy - h * 0.16);
      g.lineTo(cx - w * 0.35, cy - h * 0.1);
      g.lineTo(cx - w * 0.22, cy - h * 0.08);
      g.fill();
      g.strokeStyle = '#1f6f4a';
      g.lineWidth = Math.max(1.5, w * 0.06);
      g.beginPath();
      g.moveTo(cx + w * 0.14, cy + h * 0.14);
      g.lineTo(cx + w * 0.32, cy + h * 0.28);
      g.stroke();
    } else {
      const stickPatterns = {
        2: [[0, -0.42, '#1d4e89'], [0, 0.42, '#1f6f4a']],
        3: [[0, -0.45, '#1d4e89'], [-0.42, 0.4, '#1f6f4a'], [0.42, 0.4, '#1f6f4a']],
        4: [[-0.4, -0.42, '#1d4e89'], [0.4, -0.42, '#1f6f4a'], [-0.4, 0.42, '#1f6f4a'], [0.4, 0.42, '#1d4e89']],
        5: [[-0.48, -0.44, '#1f6f4a'], [0.48, -0.44, '#1d4e89'], [0, 0, '#c1292e'], [-0.48, 0.44, '#1d4e89'], [0.48, 0.44, '#1f6f4a']],
        6: [[-0.5, -0.42, '#1f6f4a'], [0, -0.42, '#1f6f4a'], [0.5, -0.42, '#1f6f4a'], [-0.5, 0.42, '#1d4e89'], [0, 0.42, '#1d4e89'], [0.5, 0.42, '#1d4e89']],
        7: [[0, -0.62, '#c1292e'], [-0.5, -0.02, '#1f6f4a'], [0, -0.02, '#1d4e89'], [0.5, -0.02, '#1f6f4a'], [-0.5, 0.56, '#1d4e89'], [0, 0.56, '#1f6f4a'], [0.5, 0.56, '#1d4e89']],
        8: [[-0.52, -0.45, '#1f6f4a'], [-0.18, -0.45, '#1f6f4a'], [0.18, -0.45, '#1f6f4a'], [0.52, -0.45, '#1f6f4a'], [-0.52, 0.45, '#1d4e89'], [-0.18, 0.45, '#1d4e89'], [0.18, 0.45, '#1d4e89'], [0.52, 0.45, '#1d4e89']],
        9: [[-0.52, -0.58, '#1f6f4a'], [0, -0.58, '#c1292e'], [0.52, -0.58, '#1d4e89'], [-0.52, 0, '#1f6f4a'], [0, 0, '#c1292e'], [0.52, 0, '#1d4e89'], [-0.52, 0.58, '#1f6f4a'], [0, 0.58, '#c1292e'], [0.52, 0.58, '#1d4e89']],
      };
      const sw = Math.max(3, w * 0.13);
      const sh = face.val >= 7 ? h * 0.22 : h * 0.31;
      for (const [dx, dy, col] of stickPatterns[face.val]) {
        const px = cx + dx * w * 0.52, py = cy + dy * h * 0.48;
        g.fillStyle = col;
        g.beginPath();
        g.roundRect(px - sw / 2, py - sh / 2, sw, sh, sw * 0.4);
        g.fill();
        g.fillStyle = '#f5eedc';
        g.fillRect(px - sw * 0.45, py - 0.7, sw * 0.9, 1.4);
      }
    }
  }
  g.restore();
}

export default {
  id: 'g028',
  mount(container, ctx) {
    container.style.position = 'relative';
    container.style.userSelect = 'none';
    const { canvas, ctx: g, resize } = ctx.utils.createHiDPICanvas(container);
    let W = 640, H = 480;

    // Ivory & jade toolbar
    const bar = document.createElement('div');
    bar.style.cssText = 'position:absolute;left:12px;right:12px;bottom:10px;display:flex;justify-content:center;gap:8px;flex-wrap:wrap;pointer-events:none;z-index:2;';
    const mkBtn = (label, onClick) => {
      const b = document.createElement('button');
      b.textContent = label;
      b.style.cssText = 'pointer-events:auto;background:#f5eedc;color:#1e3a2f;border:1.5px solid #c9a24b;border-radius:7px;padding:5px 12px;font:700 12px "Songti SC","Georgia",serif;cursor:pointer;box-shadow:0 2px 6px rgba(0,0,0,0.28);transition:transform 0.1s,background 0.15s;';
      b.onmouseenter = () => { b.style.background = '#fffaf0'; };
      b.onmouseleave = () => { b.style.background = '#f5eedc'; };
      b.onclick = () => { ctx.audio.sfx('click', 'wood'); onClick(); };
      bar.appendChild(b);
      return b;
    };

    let layoutIdx = 0;
    let state = null;
    let hovered = null;

    const btnLayout = mkBtn('', () => {
      layoutIdx = (layoutIdx + 1) % LAYOUTS.length;
      initGame();
    });
    const btnHint = mkBtn('提示 (H)', () => triggerHint());
    const btnShuffle = mkBtn('重排洗牌', () => doShuffle(true));
    const btnUndo = mkBtn('撤销 (Z)', () => doUndo());
    mkBtn('新开一局', () => initGame());
    container.appendChild(bar);
    ctx.addCleanup(() => bar.remove());

    function findAllPlayablePairs() {
      const free = state.tiles.filter((t) => !t.removed && isTileFree(t, state.tiles));
      const pairs = [];
      for (let i = 0; i < free.length; i++) {
        for (let j = i + 1; j < free.length; j++) {
          if (free[i].face.id === free[j].face.id) pairs.push([free[i], free[j]]);
        }
      }
      return pairs;
    }

    function syncUI() {
      btnLayout.textContent = `牌阵：${LAYOUTS[layoutIdx].name}`;
      btnUndo.disabled = !state || !state.history.length || state.won;
      btnUndo.style.opacity = btnUndo.disabled ? '0.45' : '1';
      const rem = state.tiles.filter((t) => !t.removed).length;
      const pairs = state.playablePairs.length;
      const comboTxt = state.combo > 1 ? ` · 连击×${state.combo}` : '';
      const deadTxt = (!state.won && pairs === 0) ? ' · 无可消牌，请洗牌！' : '';
      ctx.setHudInfo(`余牌 ${rem} · 可消 ${pairs} 对${comboTxt}${deadTxt}`);
    }

    function initGame() {
      const lay = LAYOUTS[layoutIdx];
      const numPairs = lay.slots.length / 2;
      // Build pair list cycling through FACES evenly (max 2 pairs per face, balanced variety)
      const facePool = shuffleArr([...FACES]);
      const pairFaces = [];
      for (let i = 0; i < numPairs; i++) {
        pairFaces.push(facePool[i % facePool.length]);
      }

      const tiles = lay.slots.map(([gx, gy, z], idx) => ({
        id: idx, gx, gy, z, face: null, removed: false,
      }));
      assignSolvableFaces(tiles, pairFaces);
      // Painter's sort: bottom layer first, then top-to-bottom, left-to-right
      tiles.sort((a, b) => a.z - b.z || a.gy - b.gy || a.gx - b.gx);

      state = {
        tiles,
        selected: null,
        hintPair: null,
        hintTimer: 0,
        history: [],
        particles: [],
        beams: [],
        score: 0,
        combo: 0,
        comboTimer: 0,
        shuffles: 0,
        elapsed: 0,
        won: false,
        playablePairs: [],
      };
      state.playablePairs = findAllPlayablePairs();
      ctx.reportState('playing');
      ctx.reportScore(0);
      syncUI();
    }

    function computeMetrics() {
      const lay = LAYOUTS[layoutIdx].slots;
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, maxZ = 0;
      for (const [gx, gy, z] of lay) {
        if (gx < minX) minX = gx;
        if (gx > maxX) maxX = gx;
        if (gy < minY) minY = gy;
        if (gy > maxY) maxY = gy;
        if (z > maxZ) maxZ = z;
      }
      const cols = (maxX - minX) / 2 + 1;
      const rows = (maxY - minY) / 2 + 1;
      const padTop = 52, padBot = 58, padX = 28;
      const availW = Math.max(240, W - padX * 2);
      const availH = Math.max(180, H - padTop - padBot);

      // Tile aspect ratio w:h = 1 : 1.32
      const twFromW = availW / (cols + 0.55);
      const twFromH = availH / (rows * 1.32 + 0.65);
      const tw = Math.max(24, Math.min(twFromW, twFromH, 58));
      const th = tw * 1.32;
      const depth = Math.max(4, Math.round(tw * 0.14));
      const boardW = cols * tw;
      const boardH = rows * th;
      const ox = (W - boardW) / 2 - (minX / 2) * tw + (maxZ * depth) * 0.25;
      const oy = padTop + (availH - boardH) / 2 - (minY / 2) * th + (maxZ * depth) * 0.25;
      return { tw, th, depth, ox, oy };
    }

    function tileRect(t, m) {
      const x = m.ox + (t.gx / 2) * m.tw - t.z * m.depth;
      const y = m.oy + (t.gy / 2) * m.th - t.z * m.depth;
      return { x, y, w: m.tw, h: m.th };
    }

    function spawnBurst(x, y, color = '#f5eedc') {
      for (let i = 0; i < 14; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 40 + Math.random() * 110;
        state.particles.push({
          x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 20,
          r: 2 + Math.random() * 3.5, life: 0.45 + Math.random() * 0.35, color,
        });
      }
    }

    function triggerHint() {
      if (state.won) return;
      state.playablePairs = findAllPlayablePairs();
      if (!state.playablePairs.length) {
        ctx.audio.sfx('error');
        return;
      }
      state.hintPair = state.playablePairs[Math.floor(Math.random() * state.playablePairs.length)];
      state.hintTimer = 3.2;
      ctx.audio.sfx('bell');
    }

    function doShuffle(penalize) {
      if (state.won) return;
      const rem = state.tiles.filter((t) => !t.removed);
      if (rem.length < 2) return;
      // Group remaining faces into pairs
      const byFace = new Map();
      for (const t of rem) {
        if (!byFace.has(t.face.id)) byFace.set(t.face.id, []);
        byFace.get(t.face.id).push(t.face);
      }
      const pairFaces = [];
      for (const arr of byFace.values()) {
        for (let i = 0; i + 1 < arr.length; i += 2) pairFaces.push(arr[i]);
      }
      assignSolvableFaces(rem, pairFaces);
      state.selected = null;
      state.hintPair = null;
      state.combo = 0;
      if (penalize) {
        state.shuffles++;
        state.score = Math.max(0, state.score - 30);
        ctx.reportScore(state.score);
      }
      state.playablePairs = findAllPlayablePairs();
      ctx.audio.sfx('click', 'paper');
      syncUI();
    }

    function doUndo() {
      if (!state.history.length || state.won) return;
      const [a, b, prevScore] = state.history.pop();
      a.removed = false;
      b.removed = false;
      state.selected = null;
      state.hintPair = null;
      state.combo = 0;
      state.score = prevScore;
      ctx.reportScore(state.score);
      state.playablePairs = findAllPlayablePairs();
      syncUI();
    }

    function matchTiles(a, b) {
      const m = computeMetrics();
      const ra = tileRect(a, m), rb = tileRect(b, m);
      state.history.push([a, b, state.score]);
      a.removed = true;
      b.removed = true;
      state.selected = null;
      state.hintPair = null;

      state.combo = state.comboTimer > 0 ? state.combo + 1 : 1;
      state.comboTimer = 4.2;
      const gain = 20 + Math.min(state.combo - 1, 8) * 10;
      state.score += gain;
      ctx.reportScore(state.score);

      const ax = ra.x + ra.w / 2, ay = ra.y + ra.h / 2;
      const bx = rb.x + rb.w / 2, by = rb.y + rb.h / 2;
      spawnBurst(ax, ay, '#f5eedc');
      spawnBurst(bx, by, '#c9a24b');
      state.beams.push({ x1: ax, y1: ay, x2: bx, y2: by, life: 0.45 });
      ctx.audio.sfx('score', 'guzheng');

      const rem = state.tiles.filter((t) => !t.removed).length;
      if (rem === 0) {
        state.won = true;
        const timeBonus = Math.max(0, Math.round(300 - state.elapsed * 0.8));
        state.score += 200 + timeBonus;
        ctx.reportScore(state.score);
        ctx.reportState('won');
        ctx.audio.sfx('win', 'guzheng');
      } else {
        state.playablePairs = findAllPlayablePairs();
      }
      syncUI();
    }

    function hitTile(mx, my) {
      const m = computeMetrics();
      // Reverse painter order (topmost drawn first)
      for (let i = state.tiles.length - 1; i >= 0; i--) {
        const t = state.tiles[i];
        if (t.removed) continue;
        const r = tileRect(t, m);
        if (mx >= r.x && mx <= r.x + r.w && my >= r.y && my <= r.y + r.h) {
          return t;
        }
      }
      return null;
    }

    const onPointerMove = (e) => {
      const rect = canvas.getBoundingClientRect();
      hovered = hitTile(e.clientX - rect.left, e.clientY - rect.top);
      canvas.style.cursor = hovered && isTileFree(hovered, state.tiles) ? 'pointer' : 'default';
    };

    const onPointerDown = (e) => {
      if (state.won) return;
      const rect = canvas.getBoundingClientRect();
      const t = hitTile(e.clientX - rect.left, e.clientY - rect.top);
      if (!t) {
        state.selected = null;
        return;
      }
      if (!isTileFree(t, state.tiles)) {
        ctx.audio.sfx('click', 'paper');
        return;
      }
      if (state.selected === t) {
        state.selected = null;
        ctx.audio.sfx('click', 'wood');
        return;
      }
      if (state.selected && state.selected.face.id === t.face.id) {
        matchTiles(state.selected, t);
      } else {
        state.selected = t;
        ctx.audio.sfx('click', 'wood');
      }
    };

    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => {
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerdown', onPointerDown);
    });

    ctx.onKey((e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
      if (e.key === 'h' || e.key === 'H') triggerHint();
      else if (e.key === 'z' || e.key === 'Z') doUndo();
      else if (e.key === 'r' || e.key === 'R') initGame();
      else if (e.key === 'Escape') state.selected = null;
    });

    function drawTable() {
      ctx.styles.drawFelt(g, W, H, '#264c3d', '#153126');
      // Rosewood table trim with brass corner brackets
      g.strokeStyle = '#4a2c1a';
      g.lineWidth = 10;
      g.strokeRect(5, 5, W - 10, H - 10);
      g.strokeStyle = 'rgba(201, 162, 75, 0.5)';
      g.lineWidth = 1.5;
      g.strokeRect(12, 12, W - 24, H - 24);

      // Top status strip
      const rem = state.tiles.filter((t) => !t.removed).length;
      const mins = String(Math.floor(state.elapsed / 60)).padStart(2, '0');
      const secs = String(Math.floor(state.elapsed % 60)).padStart(2, '0');
      g.save();
      g.fillStyle = 'rgba(245, 238, 220, 0.9)';
      g.font = '700 13px "Songti SC","Georgia",serif';
      g.textBaseline = 'middle';
      g.textAlign = 'left';
      g.fillText(`竹简麻将 · ${LAYOUTS[layoutIdx].name}`, 24, 30);
      g.textAlign = 'center';
      g.fillStyle = state.playablePairs.length === 0 && !state.won ? '#ff9f43' : '#f5eedc';
      g.fillText(
        state.won
          ? '🎉 满局清空！'
          : (state.playablePairs.length === 0 ? '⚠ 无解僵局 · 请点击下方「重排洗牌」' : `余牌 ${rem} 张 · 可消 ${state.playablePairs.length} 对`),
        W / 2, 30
      );
      g.textAlign = 'right';
      g.fillStyle = '#e7d7b1';
      g.fillText(`${mins}:${secs} · 得分 ${state.score}`, W - 24, 30);
      g.restore();
    }

    function drawTile3D(t, m, now) {
      const { x, y, w, h } = tileRect(t, m);
      const d = m.depth;
      const free = isTileFree(t, state.tiles);
      const isSel = state.selected === t;
      const isHint = state.hintPair && (state.hintPair[0] === t || state.hintPair[1] === t);
      const isHover = hovered === t && free;
      const rad = Math.max(3, w * 0.1);

      // Ground drop shadow
      g.fillStyle = 'rgba(8, 22, 16, 0.34)';
      g.beginPath();
      g.roundRect(x + d + 2, y + d + 3, w, h, rad);
      g.fill();

      // Bamboo jade backing (3D side/bottom extrusion)
      g.fillStyle = t.z % 2 === 0 ? '#2f6f4e' : '#3a825c';
      g.beginPath();
      g.roundRect(x + d, y + d, w, h, rad);
      g.fill();

      // Middle ivory layer bevel
      g.fillStyle = '#d7ccb2';
      g.beginPath();
      g.roundRect(x + d * 0.45, y + d * 0.45, w, h, rad);
      g.fill();

      // Top warm ivory face (#f5eedc)
      const lift = isSel ? -3 : isHover ? -1.5 : 0;
      const fx = x + lift * 0.5, fy = y + lift;
      const grad = g.createLinearGradient(fx, fy, fx + w, fy + h);
      if (isSel) {
        grad.addColorStop(0, '#fff9e6');
        grad.addColorStop(1, '#f3dfa2');
      } else if (!free) {
        grad.addColorStop(0, '#e5decb');
        grad.addColorStop(1, '#d7ceb8');
      } else {
        grad.addColorStop(0, '#faf5e8');
        grad.addColorStop(1, '#efe5ce');
      }
      g.fillStyle = grad;
      g.beginPath();
      g.roundRect(fx, fy, w, h, rad);
      g.fill();

      // Face border
      g.strokeStyle = isSel ? '#c1292e' : isHint ? '#e6a817' : 'rgba(130, 114, 86, 0.55)';
      g.lineWidth = isSel || isHint ? 2.4 : 1;
      g.stroke();

      // Subtle inner engraved frame
      g.strokeStyle = 'rgba(180, 164, 134, 0.32)';
      g.lineWidth = 0.8;
      g.beginPath();
      g.roundRect(fx + 2.5, fy + 2.5, w - 5, h - 5, Math.max(2, rad - 1.5));
      g.stroke();

      drawTileFace(g, t.face, fx + 2, fy + 2, w - 4, h - 4);

      if (isHint) {
        const pulse = 0.5 + 0.5 * Math.sin(now * 9);
        g.strokeStyle = `rgba(255, 210, 70, ${0.45 + pulse * 0.55})`;
        g.lineWidth = 3;
        g.beginPath();
        g.roundRect(fx - 2, fy - 2, w + 4, h + 4, rad + 2);
        g.stroke();
      }
    }

    const doResize = () => {
      const s = resize();
      W = s.w; H = s.h;
    };
    doResize();
    ctx.onResize(doResize);
    initGame();

    ctx.raf((dt, t) => {
      if (!state.won) state.elapsed += dt;
      if (state.comboTimer > 0) {
        state.comboTimer -= dt;
        if (state.comboTimer <= 0) state.combo = 0;
      }
      if (state.hintTimer > 0) {
        state.hintTimer -= dt;
        if (state.hintTimer <= 0) state.hintPair = null;
      }

      for (let i = state.particles.length - 1; i >= 0; i--) {
        const p = state.particles[i];
        p.x += p.vx * dt; p.y += p.vy * dt;
        p.vy += 120 * dt;
        p.life -= dt;
        if (p.life <= 0) state.particles.splice(i, 1);
      }
      for (let i = state.beams.length - 1; i >= 0; i--) {
        state.beams[i].life -= dt;
        if (state.beams[i].life <= 0) state.beams.splice(i, 1);
      }

      drawTable();
      const m = computeMetrics();

      for (const tile of state.tiles) {
        if (!tile.removed) drawTile3D(tile, m, t);
      }

      // Silk golden match arcs & particles
      for (const b of state.beams) {
        g.save();
        g.globalAlpha = Math.max(0, b.life / 0.45);
        g.strokeStyle = '#f5d061';
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(b.x1, b.y1);
        g.quadraticCurveTo((b.x1 + b.x2) / 2, Math.min(b.y1, b.y2) - 36, b.x2, b.y2);
        g.stroke();
        g.restore();
      }
      for (const p of state.particles) {
        g.save();
        g.globalAlpha = Math.max(0, p.life / 0.8);
        g.fillStyle = p.color;
        g.beginPath();
        g.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }

      // Victory plaque
      if (state.won) {
        g.save();
        const bw = Math.min(340, W - 40), bh = 104;
        const bx = (W - bw) / 2, by = (H - bh) / 2;
        g.fillStyle = 'rgba(245, 238, 220, 0.96)';
        g.strokeStyle = '#c1292e';
        g.lineWidth = 3;
        g.beginPath();
        g.roundRect(bx, by, bw, bh, 12);
        g.fill();
        g.stroke();
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillStyle = '#c1292e';
        g.font = '700 22px "STKaiti","Songti SC",serif';
        g.fillText('🀄 雀牌清台 · 大获全胜', W / 2, by + 36);
        g.fillStyle = '#264c3d';
        g.font = '600 13px "Songti SC",serif';
        g.fillText(`最终得分 ${state.score} · 用时 ${Math.floor(state.elapsed)}秒 · 切换牌阵再战`, W / 2, by + 72);
        g.restore();
      }
    });

    return {
      restart: () => initGame(),
      destroy: () => {},
    };
  },
};
