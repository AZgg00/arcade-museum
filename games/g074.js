// g074: 摩洛哥镜像马赛克 (Moroccan Symmetry Tile)
// 摩洛哥泽利吉釉面瓷砖美学 · 左右/上下/四向轴对称 · 12重华丽花砖限时挑战

const GLAZES = [
  null,
  { id: 1, name: '孔雀青', base: '#0f766e', hi: '#14b8a6', lo: '#094c47', motif: 'rgba(247,243,233,0.42)', shape: 'star' },
  { id: 2, name: '藏红金', base: '#d97706', hi: '#f59e0b', lo: '#92400e', motif: 'rgba(255,251,235,0.46)', shape: 'diamond' },
  { id: 3, name: '菲斯钴', base: '#1d4ed8', hi: '#3b82f6', lo: '#1e3a8a', motif: 'rgba(247,243,233,0.42)', shape: 'quatrefoil' },
  { id: 4, name: '陶土红', base: '#b91c1c', hi: '#ef4444', lo: '#7f1d1d', motif: 'rgba(254,243,199,0.42)', shape: 'cross' },
];

// 12 curated Zellige mosaic patterns; only master region is stored & mathematically mirrored!
// Modes: 'lr' (rows x n/2), 'tb' (n/2 x cols), 'quad' (n/2 x n/2)
const PATTERNS = [
  { name: '菲斯双门', mode: 'lr', n: 6, colors: [1, 2], time: 34, master: [
    '112',
    '101',
    '210',
    '210',
    '101',
    '112',
  ]},
  { name: '摩洛哥星拱', mode: 'lr', n: 6, colors: [1, 2], time: 34, master: [
    '012',
    '121',
    '212',
    '201',
    '120',
    '011',
  ]},
  { name: '陶釉菱窗', mode: 'lr', n: 8, colors: [1, 2, 3], time: 46, master: [
    '0012',
    '0123',
    '1231',
    '2302',
    '2302',
    '1231',
    '0123',
    '0012',
  ]},
  { name: '撒哈拉驼铃', mode: 'lr', n: 8, colors: [1, 2, 4], time: 48, master: [
    '2011',
    '0241',
    '1420',
    '4212',
    '4124',
    '1042',
    '0120',
    '2401',
  ]},
  { name: '倒影喷泉', mode: 'tb', n: 6, colors: [1, 2], time: 34, master: [
    '012210',
    '120021',
    '201102',
  ]},
  { name: '阿特拉斯山影', mode: 'tb', n: 8, colors: [1, 2, 3], time: 46, master: [
    '00322300',
    '03211230',
    '32100123',
    '10233201',
  ]},
  { name: '棕榈廊柱', mode: 'tb', n: 8, colors: [1, 2, 4], time: 48, master: [
    '14022041',
    '41200214',
    '02144120',
    '20411402',
  ]},
  { name: '宫廷彩窗', mode: 'tb', n: 8, colors: [1, 2, 3, 4], time: 54, master: [
    '03122130',
    '31400413',
    '14233241',
    '20311302',
  ]},
  { name: '八角泽利吉', mode: 'quad', n: 6, colors: [1, 2], time: 44, master: [
    '012',
    '121',
    '210',
  ]},
  { name: '马拉喀什玫瑰', mode: 'quad', n: 8, colors: [1, 2, 4], time: 58, master: [
    '0012',
    '0124',
    '1241',
    '2410',
  ]},
  { name: '皇宫曼陀罗', mode: 'quad', n: 8, colors: [1, 2, 3, 4], time: 66, master: [
    '3012',
    '0124',
    '1243',
    '2431',
  ]},
  { name: '千年星穹大砖', mode: 'quad', n: 10, colors: [1, 2, 3, 4], time: 80, master: [
    '00312',
    '03124',
    '31241',
    '12403',
    '24132',
  ]},
];

const MODE_LABEL = { lr: '左右轴对称', tb: '上下轴对称', quad: '四向轴对称' };

export default {
  id: 'g074',
  mount(container, ctx) {
    const view = ctx.utils.createHiDPICanvas(container);
    const { canvas } = view;
    const c = view.ctx;
    canvas.style.touchAction = 'none';

    const rng = ctx.utils.createSeededRng(74099);
    const plasterDots = Array.from({ length: 180 }, () => ({
      rx: rng(), ry: rng(), s: 1 + rng() * 1.8, a: 0.04 + rng() * 0.06,
    }));

    let levelIdx = 0;
    let solvedSet = new Set();
    let totalScore = 0;

    let n = 6;
    let mode = 'lr';
    let targetGrid = []; // n x n true glaze id (0..4)
    let masterMask = []; // n x n boolean (true = locked reference cell)
    let filledGrid = []; // n x n player filled glaze id (0..4)
    let cellPop = [];    // n x n animation scale 0..1
    let cellShake = [];  // n x n error shake timer

    let selectedColor = 1;
    let remainTargets = 0;
    let totalTargets = 0;
    let timeLeft = 34;
    let maxTime = 34;
    let combo = 0;
    let maxCombo = 0;
    let mistakes = 0;
    let state = 'play'; // 'play' | 'clear' | 'over'
    let stateAnim = 0;

    let mirrorHint = null; // { r1, c1, r2, c2, timer }
    let cursor = { r: 0, c: 0 };
    let painting = false;
    let hoverBtn = -1;
    let particles = [];
    let floatTexts = [];

    let layout = { w: view.w, h: view.h, bx: 0, by: 0, boardSide: 300, cell: 50, topH: 64, botH: 76 };
    let dishButtons = [];
    let navButtons = [];

    function buildSymmetryGrids(pat) {
      n = pat.n;
      mode = pat.mode;
      const half = n / 2;
      targetGrid = Array.from({ length: n }, () => Array(n).fill(0));
      masterMask = Array.from({ length: n }, () => Array(n).fill(false));
      filledGrid = Array.from({ length: n }, () => Array(n).fill(0));
      cellPop = Array.from({ length: n }, () => Array(n).fill(1));
      cellShake = Array.from({ length: n }, () => Array(n).fill(0));

      for (let r = 0; r < n; r++) {
        for (let col = 0; col < n; col++) {
          let mr = r, mc = col, isMaster = false;
          if (mode === 'lr') {
            isMaster = col < half;
            mc = col < half ? col : (n - 1 - col);
          } else if (mode === 'tb') {
            isMaster = r < half;
            mr = r < half ? r : (n - 1 - r);
          } else {
            isMaster = r < half && col < half;
            mr = r < half ? r : (n - 1 - r);
            mc = col < half ? col : (n - 1 - col);
          }
          const val = Number(pat.master[mr][mc]);
          targetGrid[r][col] = val;
          masterMask[r][col] = isMaster;
          if (isMaster) filledGrid[r][col] = val;
        }
      }

      remainTargets = 0;
      for (let r = 0; r < n; r++) {
        for (let col = 0; col < n; col++) {
          if (!masterMask[r][col] && targetGrid[r][col] > 0) remainTargets++;
        }
      }
      totalTargets = remainTargets;
      cursor = mode === 'lr' ? { r: 0, c: half } : mode === 'tb' ? { r: half, c: 0 } : { r: 0, c: half };
    }

    function mirrorMasterOf(r, col) {
      const half = n / 2;
      if (mode === 'lr') return [r, n - 1 - col];
      if (mode === 'tb') return [n - 1 - r, col];
      return [r < half ? r : n - 1 - r, col < half ? col : n - 1 - col];
    }

    function computeLayout() {
      const w = view.w, h = view.h;
      const topH = 66, botH = 82, pad = 20;
      const availW = w - pad * 2;
      const availH = h - topH - botH - pad;
      const boardSide = Math.max(190, Math.min(availW, availH, 460));
      const cell = boardSide / n;
      const bx = (w - boardSide) * 0.5;
      const by = topH + (availH - boardSide) * 0.5 + 4;
      layout = { w, h, bx, by, boardSide, cell, topH, botH };

      // Bottom ceramic glaze dishes
      const pat = PATTERNS[levelIdx];
      const dw = Math.min(92, (w - 48) / pat.colors.length - 8);
      const dh = 42;
      const totalDishW = pat.colors.length * dw + (pat.colors.length - 1) * 10;
      let dx = (w - totalDishW) * 0.5;
      const dy = h - botH + 18;
      dishButtons = pat.colors.map((cid, idx) => {
        const b = { id: `color_${cid}`, cid, key: idx + 1, x: dx, y: dy, w: dw, h: dh };
        dx += dw + 10;
        return b;
      });

      // Top-right prev/next pattern buttons
      navButtons = [
        { id: 'prev', label: '◀', x: w - 84, y: 16, w: 30, h: 28 },
        { id: 'next', label: '▶', x: w - 48, y: 16, w: 30, h: 28 },
      ];
    }

    function loadLevel(idx) {
      levelIdx = ((idx % PATTERNS.length) + PATTERNS.length) % PATTERNS.length;
      const pat = PATTERNS[levelIdx];
      buildSymmetryGrids(pat);
      selectedColor = pat.colors[0];
      timeLeft = pat.time;
      maxTime = pat.time;
      combo = 0;
      maxCombo = 0;
      mistakes = 0;
      state = 'play';
      stateAnim = 0;
      mirrorHint = null;
      painting = false;
      computeLayout();
      updateHud();
    }

    function updateHud() {
      const pat = PATTERNS[levelIdx];
      const sec = Math.ceil(Math.max(0, timeLeft));
      ctx.setHudInfo(`${levelIdx + 1}/${PATTERNS.length} ${pat.name} (${MODE_LABEL[mode]}) · 剩余 ${remainTargets} 格 · ${sec}s`);
    }

    function spawnBurst(cx, cy, color, count = 12) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 35 + Math.random() * 115;
        particles.push({
          x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 15,
          life: 0.4 + Math.random() * 0.4, size: 2.5 + Math.random() * 3, color, rot: Math.random() * 6,
        });
      }
    }

    function addFloatText(x, y, text, color) {
      floatTexts.push({ x, y, text, color, life: 0.9 });
    }

    function cellCenter(r, col) {
      return [layout.bx + (col + 0.5) * layout.cell, layout.by + (r + 0.5) * layout.cell];
    }

    function applyTileAt(r, col) {
      if (state !== 'play') return;
      if (r < 0 || r >= n || col < 0 || col >= n) return;

      // Clicking a master reference tile acts as an intuitive eyedropper!
      if (masterMask[r][col]) {
        const g = targetGrid[r][col];
        if (g > 0) {
          selectedColor = g;
          ctx.audio.sfx('click', 'wood');
        }
        return;
      }

      // Already filled correctly
      if (filledGrid[r][col] > 0) return;

      const expected = targetGrid[r][col];
      const [cx, cy] = cellCenter(r, col);

      if (expected === selectedColor) {
        filledGrid[r][col] = selectedColor;
        cellPop[r][col] = 0.01;
        remainTargets--;
        combo++;
        if (combo > maxCombo) maxCombo = combo;

        const glaze = GLAZES[selectedColor];
        spawnBurst(cx, cy, glaze.hi, 10);
        spawnBurst(cx, cy, '#f7f3e9', 4);

        // Rising pentatonic ceramic chime
        const notes = [392, 440, 493.88, 587.33, 659.25, 783.99, 880];
        const freq = notes[Math.min(notes.length - 1, (combo - 1) % notes.length)];
        ctx.audio.playTone(freq, 0.12, 'triangle', 0.25, freq * 1.04);

        if (combo > 0 && combo % 5 === 0) {
          timeLeft = Math.min(maxTime, timeLeft + 2);
          addFloatText(cx, cy - 10, `连击×${combo} +2s`, '#d97706');
          ctx.audio.sfx('bell', 'default');
        }
        updateHud();

        if (remainTargets <= 0) {
          state = 'clear';
          stateAnim = 0.01;
          const timeBonus = Math.round(timeLeft * 18);
          const comboBonus = maxCombo * 18;
          const cleanBonus = mistakes === 0 ? 180 : 0;
          if (!solvedSet.has(levelIdx)) {
            solvedSet.add(levelIdx);
            totalScore += 320 + timeBonus + comboBonus + cleanBonus;
            ctx.reportScore(totalScore);
          }
          ctx.audio.sfx('win', 'default');
          spawnBurst(layout.bx + layout.boardSide * 0.5, layout.by + layout.boardSide * 0.5, '#d97706', 38);
          spawnBurst(layout.bx + layout.boardSide * 0.5, layout.by + layout.boardSide * 0.5, '#0f766e', 28);
          if (solvedSet.size >= PATTERNS.length) {
            ctx.reportState('won');
          }
        }
      } else {
        // Wrong glaze or empty cell clicked -> wobble, time penalty, flash mirror source!
        cellShake[r][col] = 0.45;
        combo = 0;
        mistakes++;
        timeLeft = Math.max(0, timeLeft - 2);
        const [mr, mc] = mirrorMasterOf(r, col);
        mirrorHint = { r1: r, c1: col, r2: mr, c2: mc, timer: 1.1 };
        addFloatText(cx, cy - 8, expected === 0 ? '此处留白 -2s' : '釉色不符 -2s', '#b91c1c');
        ctx.audio.sfx('error', 'wood');
        updateHud();
        if (timeLeft <= 0) triggerGameOver();
      }
    }

    function triggerGameOver() {
      if (state !== 'play') return;
      state = 'over';
      stateAnim = 0.01;
      painting = false;
      ctx.audio.sfx('lose', 'default');
      ctx.reportState('gameover');
    }

    function hitCell(sx, sy) {
      const col = Math.floor((sx - layout.bx) / layout.cell);
      const r = Math.floor((sy - layout.by) / layout.cell);
      if (r >= 0 && r < n && col >= 0 && col < n) return [r, col];
      return null;
    }

    function getPt(e) {
      const rect = canvas.getBoundingClientRect();
      return [e.clientX - rect.left, e.clientY - rect.top];
    }

    function onPointerDown(e) {
      const [sx, sy] = getPt(e);

      // Modal action button on clear / gameover
      if ((state === 'clear' || state === 'over') && stateAnim > 0.4) {
        const bx = layout.w * 0.5 - 82, by = layout.by + layout.boardSide * 0.5 + 24;
        if (sx >= bx && sx <= bx + 164 && sy >= by && sy <= by + 36) {
          ctx.audio.sfx('click', 'wood');
          if (state === 'clear') loadLevel(levelIdx + 1);
          else { ctx.reportState('playing'); loadLevel(levelIdx); }
          return;
        }
      }

      // Top nav buttons
      for (const b of navButtons) {
        if (sx >= b.x && sx <= b.x + b.w && sy >= b.y && sy <= b.y + b.h) {
          ctx.audio.sfx('click', 'wood');
          ctx.reportState('playing');
          loadLevel(b.id === 'prev' ? levelIdx - 1 : levelIdx + 1);
          return;
        }
      }

      // Bottom glaze dishes
      for (const d of dishButtons) {
        if (sx >= d.x && sx <= d.x + d.w && sy >= d.y && sy <= d.y + d.h) {
          selectedColor = d.cid;
          ctx.audio.sfx('click', 'wood');
          return;
        }
      }

      if (state !== 'play') return;
      const cell = hitCell(sx, sy);
      if (cell) {
        cursor = { r: cell[0], c: cell[1] };
        applyTileAt(cell[0], cell[1]);
        if (!masterMask[cell[0]][cell[1]]) painting = true;
      }
    }

    function onPointerMove(e) {
      const [sx, sy] = getPt(e);
      if (painting && state === 'play') {
        const cell = hitCell(sx, sy);
        if (cell && !masterMask[cell[0]][cell[1]] && filledGrid[cell[0]][cell[1]] === 0) {
          // During drag-sweep, only auto-place when hovering a matching cell so dragging feels silky, not punishing
          if (targetGrid[cell[0]][cell[1]] === selectedColor) {
            applyTileAt(cell[0], cell[1]);
          }
        }
        return;
      }
      const allBtns = [...navButtons, ...dishButtons];
      hoverBtn = allBtns.findIndex((b) => sx >= b.x && sx <= b.x + b.w && sy >= b.y && sy <= b.y + b.h);
      const cell = hitCell(sx, sy);
      canvas.style.cursor = hoverBtn >= 0 || cell ? 'pointer' : 'default';
    }

    function onPointerUp() { painting = false; }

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
      if (state === 'clear' && (e.key === 'Enter' || e.key === ' ')) { loadLevel(levelIdx + 1); return; }
      if (state === 'over' && (e.key === 'Enter' || e.key === ' ')) { ctx.reportState('playing'); loadLevel(levelIdx); return; }
      if (state !== 'play') return;

      const pat = PATTERNS[levelIdx];
      const num = Number(e.key);
      if (num >= 1 && num <= pat.colors.length) {
        selectedColor = pat.colors[num - 1];
        ctx.audio.sfx('click', 'wood');
        return;
      }
      if (e.key === 'ArrowRight') cursor.c = (cursor.c + 1) % n;
      else if (e.key === 'ArrowLeft') cursor.c = (cursor.c - 1 + n) % n;
      else if (e.key === 'ArrowDown') cursor.r = (cursor.r + 1) % n;
      else if (e.key === 'ArrowUp') cursor.r = (cursor.r - 1 + n) % n;
      else if (e.key === ' ' || e.key === 'Enter') applyTileAt(cursor.r, cursor.c);
    });

    ctx.onResize(() => {
      const sz = view.resize();
      view.w = sz.w; view.h = sz.h;
      computeLayout();
    });

    function drawZelligeTile(x, y, size, colorId, popScale = 1, isMaster = false) {
      const g = GLAZES[colorId];
      if (!g) return;
      const pad = Math.max(1.5, size * 0.045);
      const s = (size - pad * 2) * popScale;
      const cx = x + size * 0.5;
      const cy = y + size * 0.5;
      const tx = cx - s * 0.5;
      const ty = cy - s * 0.5;

      c.save();
      // Ceramic tile gradient
      const grad = c.createLinearGradient(tx, ty, tx + s, ty + s);
      grad.addColorStop(0, g.hi);
      grad.addColorStop(0.5, g.base);
      grad.addColorStop(1, g.lo);
      c.fillStyle = grad;
      c.beginPath();
      c.roundRect(tx, ty, s, s, Math.max(2.5, s * 0.09));
      c.fill();

      // Glaze bevel & inner Moorish geometric motif
      c.strokeStyle = g.motif;
      c.lineWidth = Math.max(1, s * 0.036);
      const r = s * 0.31;
      if (g.shape === 'star') {
        // Classic 8-point Moroccan star (Rub el Hizb)
        c.strokeRect(cx - r * 0.72, cy - r * 0.72, r * 1.44, r * 1.44);
        c.save();
        c.translate(cx, cy);
        c.rotate(Math.PI / 4);
        c.strokeRect(-r * 0.72, -r * 0.72, r * 1.44, r * 1.44);
        c.restore();
      } else if (g.shape === 'diamond') {
        c.beginPath();
        c.moveTo(cx, cy - r); c.lineTo(cx + r, cy); c.lineTo(cx, cy + r); c.lineTo(cx - r, cy);
        c.closePath();
        c.stroke();
        c.fillStyle = g.motif;
        c.beginPath();
        c.arc(cx, cy, r * 0.24, 0, Math.PI * 2);
        c.fill();
      } else if (g.shape === 'quatrefoil') {
        c.beginPath();
        c.arc(cx, cy, r * 0.78, 0, Math.PI * 2);
        c.stroke();
        c.beginPath();
        c.moveTo(cx, cy - r); c.lineTo(cx, cy + r);
        c.moveTo(cx - r, cy); c.lineTo(cx + r, cy);
        c.stroke();
      } else {
        c.beginPath();
        for (let i = 0; i < 4; i++) {
          const a = (i * Math.PI) / 2 + Math.PI / 4;
          c.moveTo(cx, cy);
          c.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
        }
        c.stroke();
        c.strokeRect(cx - r * 0.5, cy - r * 0.5, r, r);
      }

      // Diagonal ceramic kiln sheen
      c.fillStyle = 'rgba(255,255,255,0.14)';
      c.beginPath();
      c.moveTo(tx + 2, ty + 2);
      c.lineTo(tx + s * 0.65, ty + 2);
      c.lineTo(tx + 2, ty + s * 0.65);
      c.closePath();
      c.fill();

      // Subtle inner brass edge on locked master template tiles
      if (isMaster) {
        c.strokeStyle = 'rgba(247,243,233,0.34)';
        c.lineWidth = 1;
        c.strokeRect(tx + 1.5, ty + 1.5, s - 3, s - 3);
      }
      c.restore();
    }

    function drawSymmetryAxes(t) {
      const { bx, by, boardSide } = layout;
      const midX = bx + boardSide * 0.5;
      const midY = by + boardSide * 0.5;
      const pulse = 0.75 + 0.25 * Math.sin(t * 3.5);

      const drawAxis = (x1, y1, x2, y2) => {
        c.save();
        c.strokeStyle = `rgba(217,119,6,${pulse.toFixed(3)})`;
        c.lineWidth = 3.2;
        c.beginPath();
        c.moveTo(x1, y1); c.lineTo(x2, y2);
        c.stroke();

        c.strokeStyle = '#fef3c7';
        c.lineWidth = 1.1;
        c.setLineDash([6, 4]);
        c.beginPath();
        c.moveTo(x1, y1); c.lineTo(x2, y2);
        c.stroke();
        c.setLineDash([]);

        // Finial brass diamonds at axis endpoints
        for (const [fx, fy] of [[x1, y1], [x2, y2]]) {
          c.fillStyle = '#d97706';
          c.strokeStyle = '#fef3c7';
          c.lineWidth = 1.2;
          c.beginPath();
          c.moveTo(fx, fy - 6); c.lineTo(fx + 6, fy); c.lineTo(fx, fy + 6); c.lineTo(fx - 6, fy);
          c.closePath();
          c.fill();
          c.stroke();
        }
        c.restore();
      };

      if (mode === 'lr' || mode === 'quad') drawAxis(midX, by - 7, midX, by + boardSide + 7);
      if (mode === 'tb' || mode === 'quad') drawAxis(bx - 7, midY, bx + boardSide + 7, midY);
      if (mode === 'quad') {
        c.save();
        c.fillStyle = '#d97706';
        c.strokeStyle = '#fef3c7';
        c.lineWidth = 1.5;
        c.beginPath();
        c.arc(midX, midY, 6, 0, Math.PI * 2);
        c.fill();
        c.stroke();
        c.restore();
      }
    }

    function render(t) {
      const { w, h, bx, by, boardSide, cell } = layout;
      const pat = PATTERNS[levelIdx];

      // Sun-baked Marrakech limestone plaster backdrop
      const bg = c.createRadialGradient(w * 0.5, h * 0.42, 30, w * 0.5, h * 0.5, Math.max(w, h) * 0.78);
      bg.addColorStop(0, '#fbf8f1');
      bg.addColorStop(0.65, '#f7f3e9');
      bg.addColorStop(1, '#e7decb');
      c.fillStyle = bg;
      c.fillRect(0, 0, w, h);

      for (const d of plasterDots) {
        c.fillStyle = `rgba(120,96,65,${d.a.toFixed(3)})`;
        c.fillRect(d.rx * w, d.ry * h, d.s, d.s);
      }

      // Decorative Moroccan tile outer frame
      c.strokeStyle = 'rgba(15,118,110,0.28)';
      c.lineWidth = 1.5;
      c.strokeRect(8, 8, w - 16, h - 16);
      c.strokeStyle = 'rgba(217,119,6,0.28)';
      c.lineWidth = 1;
      c.strokeRect(12, 12, w - 24, h - 24);

      // Header: Pattern title, symmetry mode, timer bar
      c.fillStyle = '#0f766e';
      c.font = 'bold 17px "Songti SC", "PingFang SC", serif';
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(`第 ${levelIdx + 1}/12 纹 · ${pat.name}`, 22, 24);

      c.fillStyle = '#92400e';
      c.font = '600 11.5px "PingFang SC", sans-serif';
      c.fillText(`${MODE_LABEL[mode]} · 剩余 ${remainTargets}/${totalTargets} 格 · 总分 ${totalScore}`, 22, 44);

      // Countdown bar (top center-right)
      const barW = Math.min(148, w * 0.25);
      const barX = Math.max(225, w - 248);
      const barY = 26;
      const ratio = Math.max(0, Math.min(1, timeLeft / maxTime));
      c.fillStyle = '#e5dcc8';
      c.strokeStyle = '#c9bba0';
      c.lineWidth = 1;
      c.beginPath();
      c.roundRect(barX, barY, barW, 10, 5);
      c.fill();
      c.stroke();
      if (ratio > 0) {
        c.fillStyle = timeLeft < 10 ? '#dc2626' : timeLeft < 18 ? '#d97706' : '#0f766e';
        c.beginPath();
        c.roundRect(barX + 1, barY + 1, (barW - 2) * ratio, 8, 4);
        c.fill();
      }
      c.fillStyle = timeLeft < 10 ? '#b91c1c' : '#44403c';
      c.font = 'bold 11.5px ui-monospace, monospace';
      c.textAlign = 'right';
      c.fillText(`${Math.ceil(timeLeft)}s`, barX + barW, barY - 7);

      // Top nav buttons
      navButtons.forEach((b, i) => {
        const hov = hoverBtn === i;
        c.fillStyle = hov ? '#0f766e' : '#f1ead9';
        c.strokeStyle = '#b49b72';
        c.beginPath();
        c.roundRect(b.x, b.y, b.w, b.h, 6);
        c.fill();
        c.stroke();
        c.fillStyle = hov ? '#fffbeb' : '#57534e';
        c.font = '12px sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(b.label, b.x + b.w * 0.5, b.y + b.h * 0.5 + 0.5);
      });

      // Mosaic Mortar Frame
      c.save();
      c.shadowColor = 'rgba(68,51,28,0.18)';
      c.shadowBlur = 20;
      c.shadowOffsetY = 8;
      c.fillStyle = '#dfd5be';
      c.beginPath();
      c.roundRect(bx - 8, by - 8, boardSide + 16, boardSide + 16, 10);
      c.fill();
      c.restore();

      c.strokeStyle = '#a68b5b';
      c.lineWidth = 2;
      c.beginPath();
      c.roundRect(bx - 8, by - 8, boardSide + 16, boardSide + 16, 10);
      c.stroke();

      // Master region warm tint backdrop
      const half = boardSide * 0.5;
      c.fillStyle = 'rgba(217,119,6,0.08)';
      if (mode === 'lr') c.fillRect(bx, by, half, boardSide);
      else if (mode === 'tb') c.fillRect(bx, by, boardSide, half);
      else c.fillRect(bx, by, half, half);

      // Render each tile slot
      for (let r = 0; r < n; r++) {
        for (let col = 0; col < n; col++) {
          const shake = cellShake[r][col] > 0 ? Math.sin(cellShake[r][col] * 48) * 4 : 0;
          const x = bx + col * cell + shake;
          const y = by + r * cell;
          const isM = masterMask[r][col];
          const val = filledGrid[r][col];

          // Recessed clay grout cell
          c.fillStyle = isM ? '#f5efe2' : '#ece4d2';
          c.fillRect(x + 1.5, y + 1.5, cell - 3, cell - 3);
          c.strokeStyle = isM ? 'rgba(180,155,114,0.35)' : 'rgba(15,118,110,0.16)';
          c.lineWidth = 1;
          c.strokeRect(x + 1.5, y + 1.5, cell - 3, cell - 3);

          // Subtle center dot in empty playable slots
          if (!isM && val === 0) {
            c.fillStyle = 'rgba(166,139,91,0.28)';
            c.beginPath();
            c.arc(x + cell * 0.5, y + cell * 0.5, 1.8, 0, Math.PI * 2);
            c.fill();
          }

          if (val > 0) {
            const p = cellPop[r][col];
            const scale = p < 1 ? 0.55 + 0.45 * (1 + Math.sin(p * Math.PI) * 0.22) * p : 1;
            drawZelligeTile(x, y, cell, val, Math.min(1.1, scale), isM);
          }

          // Error crimson flash
          if (cellShake[r][col] > 0) {
            c.strokeStyle = `rgba(185,28,28,${Math.min(1, cellShake[r][col] * 2.4).toFixed(2)})`;
            c.lineWidth = 2.5;
            c.strokeRect(x + 2, y + 2, cell - 4, cell - 4);
          }
        }
      }

      // Keyboard cursor highlight
      if (state === 'play') {
        const cx = bx + cursor.c * cell, cy = by + cursor.r * cell;
        c.strokeStyle = 'rgba(15,118,110,0.72)';
        c.lineWidth = 2;
        c.strokeRect(cx + 2, cy + 2, cell - 4, cell - 4);
      }

      // Symmetry brass mirror axes
      drawSymmetryAxes(t);

      // Mirror mistake helper beam connecting clicked cell to its master counterpart
      if (mirrorHint && mirrorHint.timer > 0) {
        const [x1, y1] = cellCenter(mirrorHint.r1, mirrorHint.c1);
        const [x2, y2] = cellCenter(mirrorHint.r2, mirrorHint.c2);
        c.save();
        c.globalAlpha = Math.min(1, mirrorHint.timer * 1.4);
        c.strokeStyle = '#b91c1c';
        c.lineWidth = 2.2;
        c.setLineDash([5, 4]);
        c.beginPath();
        c.moveTo(x1, y1); c.lineTo(x2, y2);
        c.stroke();
        c.setLineDash([]);
        c.strokeStyle = '#d97706';
        c.lineWidth = 3;
        c.strokeRect(bx + mirrorHint.c2 * cell + 2, by + mirrorHint.r2 * cell + 2, cell - 4, cell - 4);
        c.restore();
      }

      // Bottom Ceramic Glaze Palette Dishes
      dishButtons.forEach((d, idx) => {
        const g = GLAZES[d.cid];
        const sel = selectedColor === d.cid;
        const hov = hoverBtn === navButtons.length + idx;
        c.save();
        c.fillStyle = sel ? '#ffffff' : hov ? '#fbf7ee' : '#f1ead9';
        c.strokeStyle = sel ? g.base : '#c9bba0';
        c.lineWidth = sel ? 2.5 : 1.2;
        if (sel) {
          c.shadowColor = 'rgba(15,118,110,0.22)';
          c.shadowBlur = 10;
        }
        c.beginPath();
        c.roundRect(d.x, d.y - (sel ? 3 : 0), d.w, d.h, 8);
        c.fill();
        c.stroke();
        c.shadowColor = 'transparent';

        // Mini glazed swatch inside dish
        drawZelligeTile(d.x + 6, d.y + 6 - (sel ? 3 : 0), 30, d.cid, 1, false);
        c.fillStyle = '#292524';
        c.font = sel ? 'bold 12px "PingFang SC", sans-serif' : '11.5px "PingFang SC", sans-serif';
        c.textAlign = 'left';
        c.textBaseline = 'middle';
        c.fillText(g.name, d.x + 41, d.y + 15 - (sel ? 3 : 0));

        c.fillStyle = '#78716c';
        c.font = '10px ui-monospace, monospace';
        c.fillText(`[${d.key}]`, d.x + 41, d.y + 30 - (sel ? 3 : 0));
        c.restore();
      });

      // Particles & Floating Feedback Texts
      for (const pt of particles) {
        c.save();
        c.globalAlpha = Math.max(0, pt.life * 1.4);
        c.translate(pt.x, pt.y);
        c.rotate(pt.rot);
        c.fillStyle = pt.color;
        c.fillRect(-pt.size * 0.5, -pt.size * 0.5, pt.size, pt.size);
        c.restore();
      }
      for (const ft of floatTexts) {
        c.save();
        c.globalAlpha = Math.min(1, ft.life * 1.6);
        c.fillStyle = ft.color;
        c.font = 'bold 13px "PingFang SC", sans-serif';
        c.textAlign = 'center';
        c.fillText(ft.text, ft.x, ft.y);
        c.restore();
      }

      // Level Clear / Time Over Ceramic Plaque
      if ((state === 'clear' || state === 'over') && stateAnim > 0.25) {
        const a = Math.min(1, (stateAnim - 0.25) * 2.5);
        c.save();
        c.globalAlpha = a;
        const pw = 264, ph = 148;
        const px = (w - pw) * 0.5;
        const py = by + (boardSide - ph) * 0.5;
        c.shadowColor = 'rgba(28,25,23,0.28)';
        c.shadowBlur = 24;
        c.fillStyle = 'rgba(251,248,241,0.96)';
        c.strokeStyle = state === 'clear' ? '#0f766e' : '#b91c1c';
        c.lineWidth = 2.2;
        c.beginPath();
        c.roundRect(px, py, pw, ph, 12);
        c.fill();
        c.stroke();
        c.shadowColor = 'transparent';

        c.fillStyle = state === 'clear' ? '#0f766e' : '#b91c1c';
        c.font = 'bold 20px "Songti SC", "PingFang SC", serif';
        c.textAlign = 'center';
        c.fillText(state === 'clear' ? `花砖落成 · ${pat.name}` : '沙漏已尽 · 功亏一篑', w * 0.5, py + 38);

        c.fillStyle = '#57534e';
        c.font = '12.5px "PingFang SC", sans-serif';
        const sub = state === 'clear'
          ? `剩余 ${Math.ceil(timeLeft)}s · 最高连击 ${maxCombo} · 已成 ${solvedSet.size}/12`
          : `尚余 ${remainTargets} 格未补全 · 再试一次！`;
        c.fillText(sub, w * 0.5, py + 68);

        const abx = w * 0.5 - 82, aby = by + boardSide * 0.5 + 24;
        c.fillStyle = state === 'clear' ? '#0f766e' : '#d97706';
        c.beginPath();
        c.roundRect(abx, aby, 164, 36, 8);
        c.fill();
        c.fillStyle = '#fffbeb';
        c.font = 'bold 13.5px "PingFang SC", sans-serif';
        const label = state === 'clear'
          ? (levelIdx < PATTERNS.length - 1 ? '下一重纹样 →' : '重赏首重纹样 ↻')
          : '重新挑战本纹 ↻';
        c.fillText(label, w * 0.5, aby + 18);
        c.restore();
      }
    }

    loadLevel(0);

    let lastSecShown = -1;
    ctx.raf((dt, t) => {
      if (state === 'play') {
        timeLeft -= dt;
        const sec = Math.ceil(Math.max(0, timeLeft));
        if (sec !== lastSecShown) {
          lastSecShown = sec;
          updateHud();
        }
        if (timeLeft <= 0) {
          timeLeft = 0;
          triggerGameOver();
        }
      } else {
        stateAnim = Math.min(1.5, stateAnim + dt * 1.8);
      }

      if (mirrorHint) {
        mirrorHint.timer -= dt;
        if (mirrorHint.timer <= 0) mirrorHint = null;
      }

      for (let r = 0; r < n; r++) {
        for (let col = 0; col < n; col++) {
          if (cellPop[r][col] < 1) cellPop[r][col] = Math.min(1, cellPop[r][col] + dt * 4.5);
          if (cellShake[r][col] > 0) cellShake[r][col] = Math.max(0, cellShake[r][col] - dt);
        }
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.life -= dt;
        if (pt.life <= 0) { particles.splice(i, 1); continue; }
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vy += 150 * dt;
        pt.rot += 5 * dt;
      }
      for (let i = floatTexts.length - 1; i >= 0; i--) {
        const ft = floatTexts[i];
        ft.life -= dt;
        ft.y -= 28 * dt;
        if (ft.life <= 0) floatTexts.splice(i, 1);
      }

      render(t);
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
