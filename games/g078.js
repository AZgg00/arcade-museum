// g078 — 轴测翻滚立方块 (Axonometric Roll Cube)
// Style: 轴测工程绘本 | Palette: ['#f1f5f9', '#4f46e5', '#f97316']

const LEVELS = [
  {
    name: '第一课 · 起步平衡',
    hint: '方向键 / WASD 翻滚长方体，竖直落入橙框方洞',
    grid: [
      '###.......',
      '#S####....',
      '#########.',
      '.########.',
      '.....##G#.',
      '......###.',
    ],
  },
  {
    name: '第二课 · 脆弱橘板',
    hint: '橙色虚线玻璃板不可竖立，需横躺通过',
    grid: [
      '......####',
      '###..##G##',
      '#S#OOO###.',
      '###OOO#...',
      '###.......',
    ],
  },
  {
    name: '第三课 · 轻触悬桥',
    hint: '踩踏圆形轻触开关 ① 展开悬浮桥面',
    grid: [
      '......####',
      '####aa#G##',
      '#S##..####',
      '###1......',
      '####......',
    ],
  },
  {
    name: '第四课 · 重压机关',
    hint: '十字重压开关 ② 必须竖直立于其上才能触发',
    grid: [
      '....####..',
      '####2###..',
      '#S#####...',
      '####..b...',
      '......b###',
      '......#G##',
      '......####',
    ],
  },
  {
    name: '第五课 · 错层栈道',
    hint: '巧用宽平台调转长方体朝向，避开窄桥边缘',
    grid: [
      '......#######',
      '####..###..##',
      '#S#######..##',
      '####......###',
      '........###G#',
      '........#####',
    ],
  },
  {
    name: '第六课 · 双桥协奏',
    hint: '先启轻触桥 ①，再借脆板折返压下重压开关 ②',
    grid: [
      '####..###..####',
      '#S##..#2#..##G#',
      '###1aa###bb####',
      '####..OOO..####',
      '......###......',
    ],
  },
  {
    name: '第七课 · 脆弱迷廊',
    hint: '连续橘色脆板中仅少数实体支点可供竖立转身',
    grid: [
      '....OOOOOO...',
      '###.O####O###',
      '#S#OO#..#O#G#',
      '###OO#..#O###',
      '.....####O###',
    ],
  },
  {
    name: '第八课 · 工程终考',
    hint: '综合运用双开关、橘色脆板与精巧错位步法',
    grid: [
      '.....###....',
      '####.#2#....',
      '#S##a###....',
      '###1aO##bb##',
      '####.OO#.###',
      '.....OO#.#G#',
      '.....###.###',
    ],
  },
];

// Box vertices in local [0, sx] x [0, sy] x [0, sz]
function makeBoxVerts(x, y, pose) {
  const sx = pose === 'X' ? 2 : 1;
  const sy = pose === 'Y' ? 2 : 1;
  const sz = pose === 'V' ? 2 : 1;
  return [
    [x, y, 0], [x + sx, y, 0], [x + sx, y + sy, 0], [x, y + sy, 0],
    [x, y, sz], [x + sx, y, sz], [x + sx, y + sy, sz], [x, y + sy, sz],
  ];
}

// 6 faces with CCW outward winding (right-handed +Z up)
const BOX_FACES = [
  { idx: [4, 5, 6, 7], role: 'top' },
  { idx: [0, 3, 2, 1], role: 'bottom' },
  { idx: [1, 2, 6, 5], role: 'px' },
  { idx: [0, 4, 7, 3], role: 'nx' },
  { idx: [3, 7, 6, 2], role: 'py' },
  { idx: [0, 1, 5, 4], role: 'ny' },
];

function rotatePointAroundPivot(p, axis, pivot, angle) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  let [x, y, z] = p;
  if (axis === 'x') {
    const u = x - pivot;
    x = pivot + u * c + z * s;
    z = -u * s + z * c;
  } else {
    const v = y - pivot;
    y = pivot + v * c + z * s;
    z = -v * s + z * c;
  }
  return [x, y, z];
}

function getFootprint(x, y, pose) {
  if (pose === 'V') return [[x, y]];
  if (pose === 'X') return [[x, y], [x + 1, y]];
  return [[x, y], [x, y + 1]];
}

function stepPose(x, y, pose, dx, dy) {
  if (pose === 'V') {
    if (dx === 1) return { x: x + 1, y, pose: 'X', axis: 'x', pivot: x + 1, dir: 1 };
    if (dx === -1) return { x: x - 2, y, pose: 'X', axis: 'x', pivot: x, dir: -1 };
    if (dy === 1) return { x, y: y + 1, pose: 'Y', axis: 'y', pivot: y + 1, dir: 1 };
    return { x, y: y - 2, pose: 'Y', axis: 'y', pivot: y, dir: -1 };
  }
  if (pose === 'X') {
    if (dx === 1) return { x: x + 2, y, pose: 'V', axis: 'x', pivot: x + 2, dir: 1 };
    if (dx === -1) return { x: x - 1, y, pose: 'V', axis: 'x', pivot: x, dir: -1 };
    if (dy === 1) return { x, y: y + 1, pose: 'X', axis: 'y', pivot: y + 1, dir: 1 };
    return { x, y: y - 1, pose: 'X', axis: 'y', pivot: y, dir: -1 };
  }
  // pose === 'Y'
  if (dx === 1) return { x: x + 1, y, pose: 'Y', axis: 'x', pivot: x + 1, dir: 1 };
  if (dx === -1) return { x: x - 1, y, pose: 'Y', axis: 'x', pivot: x, dir: -1 };
  if (dy === 1) return { x, y: y + 2, pose: 'V', axis: 'y', pivot: y + 2, dir: 1 };
  return { x, y: y - 1, pose: 'V', axis: 'y', pivot: y, dir: -1 };
}

function solveLevelPar(level) {
  const rows = level.grid.length;
  const cols = Math.max(...level.grid.map((r) => r.length));
  let sx = 0, sy = 0;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < level.grid[r].length; c++) {
      if (level.grid[r][c] === 'S') { sx = c; sy = r; }
    }
  }
  const tileAt = (x, y) => (y >= 0 && y < rows && x >= 0 && x < level.grid[y].length ? level.grid[y][x] : '.');
  const q = [{ x: sx, y: sy, pose: 'V', ba: 0, bb: 0, d: 0 }];
  const seen = new Set([`${sx},${sy},V,0,0`]);
  let qi = 0;
  while (qi < q.length) {
    const cur = q[qi++];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nxt = stepPose(cur.x, cur.y, cur.pose, dx, dy);
      const fp = getFootprint(nxt.x, nxt.y, nxt.pose);
      let ok = true;
      for (const [fx, fy] of fp) {
        const ch = tileAt(fx, fy);
        if (ch === '.' || (ch === 'a' && !cur.ba) || (ch === 'b' && !cur.bb)) { ok = false; break; }
        if (ch === 'O' && nxt.pose === 'V') { ok = false; break; }
      }
      if (!ok) continue;
      let ba = cur.ba, bb = cur.bb;
      for (const [fx, fy] of fp) {
        const ch = tileAt(fx, fy);
        if (ch === '1') ba ^= 1;
        if (ch === '2' && nxt.pose === 'V') bb ^= 1;
      }
      if (nxt.pose === 'V' && tileAt(nxt.x, nxt.y) === 'G') return cur.d + 1;
      const key = `${nxt.x},${nxt.y},${nxt.pose},${ba},${bb}`;
      if (!seen.has(key)) {
        seen.add(key);
        q.push({ x: nxt.x, y: nxt.y, pose: nxt.pose, ba, bb, d: cur.d + 1 });
      }
    }
  }
  return 20;
}

const LEVEL_PARS = LEVELS.map(solveLevelPar);

export default {
  id: 'g078',
  mount(container, ctx) {
    const view = ctx.utils.createHiDPICanvas(container);
    const { canvas } = view;
    const c = view.ctx;
    let W = view.w, H = view.h;

    let levelIdx = 0;
    let totalScore = 0;
    let clearedSet = new Set();
    let grid = [];
    let rows = 0, cols = 0;
    let block = { x: 0, y: 0, pose: 'V' };
    let bridgeA = false, bridgeB = false;
    let moves = 0;
    let history = [];
    let particles = [];
    let anim = null; // { type: 'roll'|'fall'|'win', t, dur, ... }
    let queueDir = null;
    let statusBanner = '';
    let bannerTimer = 0;
    let allCleared = false;
    let hitButtons = []; // interactive canvas buttons

    const clamp = ctx.utils.clamp;

    function loadLevel(idx, keepBanner = false) {
      levelIdx = clamp(idx, 0, LEVELS.length - 1);
      const lv = LEVELS[levelIdx];
      grid = lv.grid.map((r) => r.split(''));
      rows = grid.length;
      cols = Math.max(...grid.map((r) => r.length));
      for (let r = 0; r < rows; r++) {
        while (grid[r].length < cols) grid[r].push('.');
      }
      let sx = 0, sy = 0;
      for (let r = 0; r < rows; r++) {
        for (let c0 = 0; c0 < cols; c0++) {
          if (grid[r][c0] === 'S') { sx = c0; sy = r; }
        }
      }
      block = { x: sx, y: sy, pose: 'V' };
      bridgeA = false;
      bridgeB = false;
      moves = 0;
      history = [];
      anim = null;
      queueDir = null;
      particles = [];
      if (!keepBanner) {
        statusBanner = `${lv.name} · 目标 ${LEVEL_PARS[levelIdx]} 步`;
        bannerTimer = 2.4;
      }
      updateHud();
    }

    function updateHud() {
      const par = LEVEL_PARS[levelIdx];
      ctx.setHudInfo(`第 ${levelIdx + 1}/${LEVELS.length} 关 · 步数 ${moves} (标准 ${par}) · Z撤销 · R重来`);
    }

    function tileAt(x, y) {
      if (y < 0 || y >= rows || x < 0 || x >= cols) return '.';
      return grid[y][x];
    }

    function isSolid(x, y, pose, ba = bridgeA, bb = bridgeB) {
      const fp = getFootprint(x, y, pose);
      for (const [fx, fy] of fp) {
        const ch = tileAt(fx, fy);
        if (ch === '.') return { ok: false, reason: 'void', tx: fx, ty: fy };
        if (ch === 'a' && !ba) return { ok: false, reason: 'void', tx: fx, ty: fy };
        if (ch === 'b' && !bb) return { ok: false, reason: 'void', tx: fx, ty: fy };
        if (ch === 'O' && pose === 'V') return { ok: false, reason: 'fragile', tx: fx, ty: fy };
      }
      return { ok: true };
    }

    function spawnBurst(wx, wy, wz, color, count = 16) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 0.8 + Math.random() * 2.4;
        particles.push({
          x: wx + (Math.random() - 0.5) * 0.5,
          y: wy + (Math.random() - 0.5) * 0.5,
          z: wz + Math.random() * 0.5,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          vz: 1.8 + Math.random() * 2.8,
          life: 0.55 + Math.random() * 0.45,
          maxLife: 1,
          size: 3 + Math.random() * 4,
          color,
        });
      }
    }

    function tryMove(dx, dy) {
      if (allCleared) return;
      if (anim) {
        if (anim.type === 'roll' && anim.t > anim.dur * 0.45) queueDir = [dx, dy];
        return;
      }
      history.push({ x: block.x, y: block.y, pose: block.pose, bridgeA, bridgeB, moves });
      if (history.length > 60) history.shift();

      const nxt = stepPose(block.x, block.y, block.pose, dx, dy);
      moves++;
      updateHud();
      ctx.audio.sfx('click', 'wood');

      anim = {
        type: 'roll',
        t: 0,
        dur: 0.145,
        from: { ...block },
        to: { x: nxt.x, y: nxt.y, pose: nxt.pose },
        axis: nxt.axis,
        pivot: nxt.pivot,
        dir: nxt.dir,
        dx,
        dy,
      };
    }

    function undoMove() {
      if (anim && anim.type !== 'roll') return;
      if (!history.length) return;
      const prev = history.pop();
      block = { x: prev.x, y: prev.y, pose: prev.pose };
      bridgeA = prev.bridgeA;
      bridgeB = prev.bridgeB;
      moves = prev.moves;
      anim = null;
      queueDir = null;
      ctx.audio.sfx('click', 'paper');
      updateHud();
    }

    function finishRoll(rollAnim) {
      block = { ...rollAnim.to };
      const check = isSolid(block.x, block.y, block.pose);
      if (!check.ok) {
        ctx.audio.sfx(check.reason === 'fragile' ? 'hit' : 'error', 'wood');
        if (check.reason === 'fragile') {
          spawnBurst(check.tx + 0.5, check.ty + 0.5, 0.1, '#f97316', 20);
          statusBanner = '脆板碎裂！橘色玻璃板不可竖直站立';
          bannerTimer = 1.6;
        } else {
          statusBanner = '重心失衡跌落！正在复位...';
          bannerTimer = 1.3;
        }
        anim = {
          type: 'fall',
          t: 0,
          dur: 0.52,
          reason: check.reason,
          dx: rollAnim.dx,
          dy: rollAnim.dy,
          axis: rollAnim.axis,
          pivot: rollAnim.pivot,
          dir: rollAnim.dir,
          fragileTile: check.reason === 'fragile' ? [check.tx, check.ty] : null,
        };
        queueDir = null;
        return;
      }

      // Trigger switches
      const fp = getFootprint(block.x, block.y, block.pose);
      let switched = false;
      for (const [fx, fy] of fp) {
        const ch = tileAt(fx, fy);
        if (ch === '1') {
          bridgeA = !bridgeA;
          switched = true;
          spawnBurst(fx + 0.5, fy + 0.5, 0.2, '#4f46e5', 14);
        } else if (ch === '2' && block.pose === 'V') {
          bridgeB = !bridgeB;
          switched = true;
          spawnBurst(fx + 0.5, fy + 0.5, 0.2, '#f97316', 18);
        }
      }
      if (switched) ctx.audio.sfx('bell');

      // Check win
      if (block.pose === 'V' && tileAt(block.x, block.y) === 'G') {
        ctx.audio.sfx('win');
        spawnBurst(block.x + 0.5, block.y + 0.5, 0.4, '#4f46e5', 22);
        spawnBurst(block.x + 0.5, block.y + 0.5, 0.4, '#f97316', 16);
        const par = LEVEL_PARS[levelIdx];
        const lvBonus = Math.max(100, 300 - Math.max(0, moves - par) * 18);
        if (!clearedSet.has(levelIdx)) {
          clearedSet.add(levelIdx);
          totalScore += lvBonus;
        } else {
          totalScore += Math.floor(lvBonus * 0.35);
        }
        ctx.reportScore(totalScore);
        statusBanner = moves <= par
          ? `完美入洞！+${lvBonus} 分 (达成标准步数)`
          : `精准入洞！+${lvBonus} 分 (步数 ${moves}/${par})`;
        bannerTimer = 2.0;
        anim = { type: 'win', t: 0, dur: 0.72 };
        queueDir = null;
        return;
      }

      anim = null;
      if (queueDir) {
        const [qdx, qdy] = queueDir;
        queueDir = null;
        tryMove(qdx, qdy);
      }
    }

    // Projection helpers computed per frame for responsive scaling
    function getMetrics() {
      const span = cols + rows;
      const maxTw = (W * 0.78) / Math.max(4, span * 0.5);
      const maxTh = (H * 0.56) / Math.max(3, span * 0.28 + 2.2);
      const tw = clamp(Math.min(maxTw, maxTh * 1.88), 32, 86);
      const th = tw * 0.53;
      const tz = tw * 0.62;
      const cx = (cols - rows) * tw * 0.25;
      const cy = (cols + rows) * th * 0.25;
      const ox = W * 0.5 - cx;
      const oy = H * 0.52 - cy + tz * 0.25;
      return { tw, th, tz, ox, oy };
    }

    function proj(wx, wy, wz, m) {
      return [
        m.ox + (wx - wy) * m.tw * 0.5,
        m.oy + (wx + wy) * m.th * 0.5 - wz * m.tz,
      ];
    }

    function drawPoly(pts, fill, stroke, lineWidth = 1.4) {
      c.beginPath();
      c.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
      c.closePath();
      if (fill) { c.fillStyle = fill; c.fill(); }
      if (stroke) { c.strokeStyle = stroke; c.lineWidth = lineWidth; c.lineJoin = 'round'; c.stroke(); }
    }

    function drawBackdrop(m) {
      // Architectural engineering paper (#f1f5f9)
      const grad = c.createLinearGradient(0, 0, W, H);
      grad.addColorStop(0, '#f8fafc');
      grad.addColorStop(0.55, '#f1f5f9');
      grad.addColorStop(1, '#e2e8f0');
      c.fillStyle = grad;
      c.fillRect(0, 0, W, H);

      // Isometric hairline drafting grid
      c.save();
      c.strokeStyle = 'rgba(79, 70, 229, 0.065)';
      c.lineWidth = 1;
      const step = Math.max(28, m.tw * 0.5);
      const slope = m.th / m.tw;
      c.beginPath();
      for (let x = -H / slope; x < W + H / slope; x += step) {
        c.moveTo(x, 0);
        c.lineTo(x + H / slope, H);
        c.moveTo(x, 0);
        c.lineTo(x - H / slope, H);
      }
      c.stroke();

      // Subtle architectural frame & corner registration ticks
      const pad = 16;
      c.strokeStyle = 'rgba(30, 41, 59, 0.18)';
      c.lineWidth = 1.2;
      c.strokeRect(pad, pad, W - pad * 2, H - pad * 2);
      c.fillStyle = 'rgba(30, 41, 59, 0.45)';
      c.font = '600 10px ui-monospace, SFMono-Regular, monospace';
      c.textAlign = 'left';
      c.fillText(`FIG.078-${String(levelIdx + 1).padStart(2, '0')} // AXONOMETRIC PROJECTION 30°`, pad + 10, pad + 18);
      c.textAlign = 'right';
      c.fillText(`SCALE 1:20 · PAR ${LEVEL_PARS[levelIdx]}`, W - pad - 10, pad + 18);
      c.restore();
    }

    function drawTile(tx, ty, ch, m, t) {
      const slabH = 0.24;
      const isBridgeOff = (ch === 'a' && !bridgeA) || (ch === 'b' && !bridgeB);

      if (isBridgeOff) {
        // Dashed blueprint wireframe ghost showing where bridge will extend
        const p0 = proj(tx, ty, 0, m);
        const p1 = proj(tx + 1, ty, 0, m);
        const p2 = proj(tx + 1, ty + 1, 0, m);
        const p3 = proj(tx, ty + 1, 0, m);
        c.save();
        c.setLineDash([4, 4]);
        drawPoly([p0, p1, p2, p3], 'rgba(79,70,229,0.04)', ch === 'a' ? 'rgba(79,70,229,0.42)' : 'rgba(249,115,22,0.48)', 1.3);
        c.restore();
        return;
      }

      // Breaking fragile tile drops slightly
      let zOff = 0;
      if (anim && anim.type === 'fall' && anim.fragileTile && anim.fragileTile[0] === tx && anim.fragileTile[1] === ty) {
        zOff = -anim.t * anim.t * 4.5;
      }

      const t0 = proj(tx, ty, zOff, m);
      const t1 = proj(tx + 1, ty, zOff, m);
      const t2 = proj(tx + 1, ty + 1, zOff, m);
      const t3 = proj(tx, ty + 1, zOff, m);
      const b1 = proj(tx + 1, ty, zOff - slabH, m);
      const b2 = proj(tx + 1, ty + 1, zOff - slabH, m);
      const b3 = proj(tx, ty + 1, zOff - slabH, m);

      let topCol = (tx + ty) % 2 === 0 ? '#ffffff' : '#f1f5f9';
      let rightCol = '#cbd5e1';
      let leftCol = '#94a3b8';

      if (ch === 'O') {
        topCol = '#ffedd5';
        rightCol = '#fdba74';
        leftCol = '#f97316';
      } else if (ch === 'a') {
        topCol = '#e0e7ff';
        rightCol = '#a5b4fc';
        leftCol = '#6366f1';
      } else if (ch === 'b') {
        topCol = '#fed7aa';
        rightCol = '#fb923c';
        leftCol = '#ea580c';
      } else if (ch === 'S') {
        topCol = '#eef2ff';
      } else if (ch === 'G') {
        topCol = '#1e1b4b';
        rightCol = '#312e81';
        leftCol = '#1e293b';
      }

      // Draw slab sides & top
      drawPoly([t1, t2, b2, b1], rightCol, '#334155', 1.1);
      drawPoly([t3, t2, b2, b3], leftCol, '#334155', 1.1);
      drawPoly([t0, t1, t2, t3], topCol, '#334155', 1.25);

      // Special tile details
      if (ch === 'G') {
        // Recessed architectural target shaft with pulsing orange rim
        const inset = 0.14;
        const h0 = proj(tx + inset, ty + inset, zOff, m);
        const h1 = proj(tx + 1 - inset, ty + inset, zOff, m);
        const h2 = proj(tx + 1 - inset, ty + 1 - inset, zOff, m);
        const h3 = proj(tx + inset, ty + 1 - inset, zOff, m);
        const d0 = proj(tx + inset, ty + inset, zOff - 0.5, m);
        const d1 = proj(tx + 1 - inset, ty + inset, zOff - 0.5, m);
        const d3 = proj(tx + inset, ty + 1 - inset, zOff - 0.5, m);
        drawPoly([h0, h1, h2, h3], '#0f172a', '#f97316', 2);
        // Inner shaft walls visible from top-front
        c.save();
        c.beginPath();
        c.moveTo(h0[0], h0[1]); c.lineTo(h1[0], h1[1]); c.lineTo(h2[0], h2[1]); c.lineTo(h3[0], h3[1]);
        c.closePath();
        c.clip();
        drawPoly([h0, h1, d1, d0], '#312e81', null);
        drawPoly([h0, h3, d3, d0], '#1e1b4b', null);
        c.restore();
        const pulse = 0.5 + 0.5 * Math.sin(t * 4.5);
        c.strokeStyle = `rgba(249, 115, 22, ${0.5 + pulse * 0.5})`;
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(h0[0], h0[1]); c.lineTo(h1[0], h1[1]); c.lineTo(h2[0], h2[1]); c.lineTo(h3[0], h3[1]);
        c.closePath();
        c.stroke();
      } else if (ch === 'O') {
        // Warning diagonal hatch for fragile orange tile
        c.save();
        c.strokeStyle = 'rgba(234, 88, 12, 0.65)';
        c.lineWidth = 1.4;
        const a0 = proj(tx + 0.2, ty + 0.2, zOff, m);
        const a2 = proj(tx + 0.8, ty + 0.8, zOff, m);
        const a1 = proj(tx + 0.8, ty + 0.2, zOff, m);
        const a3 = proj(tx + 0.2, ty + 0.8, zOff, m);
        c.beginPath();
        c.moveTo(a0[0], a0[1]); c.lineTo(a2[0], a2[1]);
        c.moveTo(a1[0], a1[1]); c.lineTo(a3[0], a3[1]);
        c.stroke();
        c.restore();
      } else if (ch === '1') {
        // Soft circular switch
        const ctr = proj(tx + 0.5, ty + 0.5, zOff + 0.02, m);
        c.save();
        c.translate(ctr[0], ctr[1]);
        c.scale(1, m.th / m.tw);
        c.beginPath();
        c.arc(0, 0, m.tw * 0.26, 0, Math.PI * 2);
        c.fillStyle = bridgeA ? '#4f46e5' : '#e0e7ff';
        c.fill();
        c.lineWidth = 2;
        c.strokeStyle = '#312e81';
        c.stroke();
        c.restore();
      } else if (ch === '2') {
        // Heavy X-shaped standing switch
        c.save();
        c.strokeStyle = bridgeB ? '#f97316' : '#c2410c';
        c.lineWidth = 3.2;
        c.lineCap = 'round';
        const pA = proj(tx + 0.24, ty + 0.24, zOff + 0.02, m);
        const pC = proj(tx + 0.76, ty + 0.76, zOff + 0.02, m);
        const pB = proj(tx + 0.76, ty + 0.24, zOff + 0.02, m);
        const pD = proj(tx + 0.24, ty + 0.76, zOff + 0.02, m);
        c.beginPath();
        c.moveTo(pA[0], pA[1]); c.lineTo(pC[0], pC[1]);
        c.moveTo(pB[0], pB[1]); c.lineTo(pD[0], pD[1]);
        c.stroke();
        c.restore();
      } else if (ch === 'S') {
        const p0 = proj(tx + 0.25, ty + 0.25, zOff, m);
        const p1 = proj(tx + 0.75, ty + 0.25, zOff, m);
        const p2 = proj(tx + 0.75, ty + 0.75, zOff, m);
        const p3 = proj(tx + 0.25, ty + 0.75, zOff, m);
        drawPoly([p0, p1, p2, p3], null, 'rgba(79,70,229,0.45)', 1.2);
      }
    }

    function getCurrentBoxVerts() {
      if (anim && anim.type === 'roll') {
        const p = clamp(anim.t / anim.dur, 0, 1);
        const ease = 1 - Math.pow(1 - p, 2.6);
        const angle = ease * (Math.PI / 2) * anim.dir;
        const base = makeBoxVerts(anim.from.x, anim.from.y, anim.from.pose);
        return base.map((v) => rotatePointAroundPivot(v, anim.axis, anim.pivot, angle));
      }
      const base = makeBoxVerts(block.x, block.y, block.pose);
      if (anim && anim.type === 'fall') {
        const p = clamp(anim.t / anim.dur, 0, 1);
        const dropZ = -p * p * 5.2;
        const tilt = anim.reason === 'fragile' ? p * 0.25 : p * 1.15 * anim.dir;
        const cx = block.x + (block.pose === 'X' ? 1 : 0.5);
        const cy = block.y + (block.pose === 'Y' ? 1 : 0.5);
        return base.map((v) => {
          const r = rotatePointAroundPivot(v, anim.axis || 'x', anim.axis === 'y' ? cy : cx, tilt);
          return [r[0] + (anim.dx || 0) * p * 0.35, r[1] + (anim.dy || 0) * p * 0.35, r[2] + dropZ];
        });
      }
      if (anim && anim.type === 'win') {
        const p = clamp(anim.t / anim.dur, 0, 1);
        const dropZ = -Math.pow(p, 2.2) * 2.6;
        return base.map((v) => [v[0], v[1], v[2] + dropZ]);
      }
      return base;
    }

    function drawCuboid(m) {
      const verts = getCurrentBoxVerts();
      let alpha = 1;
      if (anim && anim.type === 'fall') alpha = clamp(1 - (anim.t / anim.dur) * 1.1, 0, 1);
      if (anim && anim.type === 'win') alpha = clamp(1 - Math.max(0, (anim.t / anim.dur) - 0.55) * 2.2, 0, 1);

      c.save();
      c.globalAlpha = alpha;

      // Cast soft contact shadow when on floor
      if (!anim || anim.type === 'roll') {
        const shadowPts = verts.filter((v) => v[2] <= 0.85).map((v) => proj(v[0], v[1], 0.005, m));
        if (shadowPts.length >= 3) {
          c.save();
          c.globalAlpha = 0.16;
          c.fillStyle = '#0f172a';
          // Convex hull of bottom projection is approximated cleanly by projecting ground bbox
          const xs = verts.map((v) => v[0]), ys = verts.map((v) => v[1]);
          const s0 = proj(Math.min(...xs) + 0.05, Math.min(...ys) + 0.05, 0.01, m);
          const s1 = proj(Math.max(...xs) + 0.12, Math.min(...ys) + 0.05, 0.01, m);
          const s2 = proj(Math.max(...xs) + 0.12, Math.max(...ys) + 0.12, 0.01, m);
          const s3 = proj(Math.min(...xs) + 0.05, Math.max(...ys) + 0.12, 0.01, m);
          drawPoly([s0, s1, s2, s3], '#0f172a', null);
          c.restore();
        }
      }

      // Clip above floor hole when dropping into goal
      if (anim && anim.type === 'win') {
        const g0 = proj(block.x, block.y, 0, m);
        const g1 = proj(block.x + 1, block.y, 0, m);
        const g2 = proj(block.x + 1, block.y + 1, 0, m);
        const g3 = proj(block.x, block.y + 1, 0, m);
        c.beginPath();
        c.moveTo(0, 0); c.lineTo(W, 0); c.lineTo(W, H);
        c.lineTo(g2[0], g2[1]); c.lineTo(g1[0], g1[1]); c.lineTo(g0[0], g0[1]); c.lineTo(g3[0], g3[1]); c.lineTo(g2[0], g2[1]);
        // Simpler: clip to upper polygon above the front edges of the hole!
        c.beginPath();
        c.moveTo(0, 0);
        c.lineTo(W, 0);
        c.lineTo(W, g1[1]);
        c.lineTo(g1[0], g1[1]);
        c.lineTo(g2[0], g2[1]);
        c.lineTo(g3[0], g3[1]);
        c.lineTo(0, g3[1]);
        c.closePath();
        c.clip();
      }

      // View vector from isometric camera (+1, +1, +1.15)
      const vx = 1, vy = 1, vz = 1.15;
      const visible = [];
      for (const f of BOX_FACES) {
        const p0 = verts[f.idx[0]], p1 = verts[f.idx[1]], p2 = verts[f.idx[2]], p3 = verts[f.idx[3]];
        const e1 = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]];
        const e2 = [p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]];
        const nx = e1[1] * e2[2] - e1[2] * e2[1];
        const ny = e1[2] * e2[0] - e1[0] * e2[2];
        const nz = e1[0] * e2[1] - e1[1] * e2[0];
        const len = Math.hypot(nx, ny, nz) || 1;
        const nnx = nx / len, nny = ny / len, nnz = nz / len;
        if (nnx * vx + nny * vy + nnz * vz > 0.01) {
          const depth = (p0[0] + p1[0] + p2[0] + p3[0] + p0[1] + p1[1] + p2[1] + p3[1] + p0[2] + p1[2] + p2[2] + p3[2]) * 0.25;
          // Directional architectural lighting
          const light = clamp(nnz * 0.55 + nnx * 0.28 + nny * 0.08 + 0.35, 0.22, 1);
          const isEndCap = (f.role === 'top' || f.role === 'bottom');
          visible.push({
            pts: [proj(p0[0], p0[1], p0[2], m), proj(p1[0], p1[1], p1[2], m), proj(p2[0], p2[1], p2[2], m), proj(p3[0], p3[1], p3[2], m)],
            depth,
            light,
            isEndCap,
          });
        }
      }
      visible.sort((a, b) => a.depth - b.depth);

      for (const f of visible) {
        let fill;
        if (f.isEndCap) {
          // Warm orange accent engineering end-cap on the 1x1 ends
          fill = f.light > 0.78 ? '#fb923c' : f.light > 0.52 ? '#f97316' : '#ea580c';
        } else {
          // Rich indigo body (#4f46e5) with crisp architectural value steps
          fill = f.light > 0.78 ? '#6366f1' : f.light > 0.52 ? '#4f46e5' : '#3730a3';
        }
        drawPoly(f.pts, fill, '#1e1b4b', 1.7);

        // Engineering diagonal detail line inside face
        c.save();
        c.strokeStyle = 'rgba(255,255,255,0.22)';
        c.lineWidth = 1;
        const mid01 = [(f.pts[0][0] + f.pts[1][0]) * 0.5, (f.pts[0][1] + f.pts[1][1]) * 0.5];
        const mid23 = [(f.pts[2][0] + f.pts[3][0]) * 0.5, (f.pts[2][1] + f.pts[3][1]) * 0.5];
        c.beginPath();
        c.moveTo(mid01[0], mid01[1]);
        c.lineTo(mid23[0], mid23[1]);
        c.stroke();
        c.restore();
      }
      c.restore();
    }

    function drawAxisCompassAndUI() {
      hitButtons = [];
      const pad = 26;

      // Top-center status / hint pill
      const lv = LEVELS[levelIdx];
      const msg = bannerTimer > 0 ? statusBanner : lv.hint;
      c.save();
      c.font = '600 13px system-ui, -apple-system, sans-serif';
      const tw = c.measureText(msg).width + 32;
      const bx = (W - tw) * 0.5, by = 38;
      c.fillStyle = bannerTimer > 0 ? 'rgba(79, 70, 229, 0.94)' : 'rgba(255, 255, 255, 0.9)';
      c.strokeStyle = bannerTimer > 0 ? '#312e81' : 'rgba(30, 41, 59, 0.22)';
      c.lineWidth = 1.2;
      c.beginPath();
      c.roundRect(bx, by, tw, 30, 15);
      c.fill();
      c.stroke();
      c.fillStyle = bannerTimer > 0 ? '#ffffff' : '#1e293b';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(msg, W * 0.5, by + 15);
      c.restore();

      // Bottom-left level selector pills
      const pillW = 28, pillH = 26, gap = 6;
      let px = pad, py = H - pad - pillH;
      for (let i = 0; i < LEVELS.length; i++) {
        const active = i === levelIdx;
        const done = clearedSet.has(i);
        c.save();
        c.fillStyle = active ? '#4f46e5' : done ? '#ffedd5' : '#ffffff';
        c.strokeStyle = active ? '#312e81' : done ? '#f97316' : '#cbd5e1';
        c.lineWidth = 1.4;
        c.beginPath();
        c.roundRect(px, py, pillW, pillH, 6);
        c.fill();
        c.stroke();
        c.fillStyle = active ? '#ffffff' : done ? '#c2410c' : '#475569';
        c.font = '700 12px ui-monospace, monospace';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(String(i + 1), px + pillW * 0.5, py + pillH * 0.5);
        c.restore();
        hitButtons.push({ x: px, y: py, w: pillW, h: pillH, action: () => loadLevel(i) });
        px += pillW + gap;
      }

      // Undo & Reset buttons next to level pills
      const actionBtns = [
        { label: '撤销 Z', action: undoMove },
        { label: '重来 R', action: () => loadLevel(levelIdx) },
      ];
      for (const b of actionBtns) {
        const bw = 62;
        c.save();
        c.fillStyle = '#ffffff';
        c.strokeStyle = '#94a3b8';
        c.lineWidth = 1.3;
        c.beginPath();
        c.roundRect(px + 6, py, bw, pillH, 6);
        c.fill();
        c.stroke();
        c.fillStyle = '#1e293b';
        c.font = '600 12px system-ui, sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(b.label, px + 6 + bw * 0.5, py + pillH * 0.5);
        c.restore();
        hitButtons.push({ x: px + 6, y: py, w: bw, h: pillH, action: b.action });
        px += bw + 8;
      }

      // Bottom-right isometric directional keypad compass (matches screen roll axes!)
      const cx = W - 78, cy = H - 64;
      const dirs = [
        { dx: 0, dy: -1, ox: 26, oy: -16, label: 'W↑' },
        { dx: 1, dy: 0, ox: 26, oy: 16, label: 'D→' },
        { dx: -1, dy: 0, ox: -26, oy: -16, label: 'A←' },
        { dx: 0, dy: 1, ox: -26, oy: 16, label: 'S↓' },
      ];
      for (const d of dirs) {
        const bx0 = cx + d.ox - 22, by0 = cy + d.oy - 13;
        c.save();
        c.fillStyle = 'rgba(255,255,255,0.92)';
        c.strokeStyle = '#4f46e5';
        c.lineWidth = 1.3;
        c.beginPath();
        c.roundRect(bx0, by0, 44, 26, 7);
        c.fill();
        c.stroke();
        c.fillStyle = '#312e81';
        c.font = '700 11px ui-monospace, monospace';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(d.label, bx0 + 22, by0 + 13);
        c.restore();
        hitButtons.push({ x: bx0, y: by0, w: 44, h: 26, action: () => tryMove(d.dx, d.dy) });
      }

      // Victory overlay when all 8 levels cleared
      if (allCleared) {
        c.save();
        c.fillStyle = 'rgba(15, 23, 42, 0.55)';
        c.fillRect(0, 0, W, H);
        const cw = 320, ch = 172;
        const cx0 = (W - cw) * 0.5, cy0 = (H - ch) * 0.5;
        c.fillStyle = '#f8fafc';
        c.strokeStyle = '#4f46e5';
        c.lineWidth = 2.5;
        c.beginPath();
        c.roundRect(cx0, cy0, cw, ch, 14);
        c.fill();
        c.stroke();
        c.fillStyle = '#312e81';
        c.font = '800 22px system-ui, sans-serif';
        c.textAlign = 'center';
        c.fillText('全部 8 关工程绘本通关！', W * 0.5, cy0 + 46);
        c.fillStyle = '#475569';
        c.font = '600 15px system-ui, sans-serif';
        c.fillText(`综合评分：${totalScore} 分`, W * 0.5, cy0 + 82);

        const rw = 148, rh = 38;
        const rx = W * 0.5 - rw * 0.5, ry = cy0 + 112;
        c.fillStyle = '#f97316';
        c.beginPath();
        c.roundRect(rx, ry, rw, rh, 9);
        c.fill();
        c.fillStyle = '#ffffff';
        c.font = '700 14px system-ui, sans-serif';
        c.fillText('重新挑战全部关卡', W * 0.5, ry + 23);
        c.restore();
        hitButtons.push({
          x: rx, y: ry, w: rw, h: rh,
          action: () => {
            allCleared = false;
            totalScore = 0;
            clearedSet.clear();
            ctx.reportState('playing');
            loadLevel(0);
          },
        });
      }
    }

    // Input handling
    ctx.onKey((e) => {
      const k = e.key;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(k)) {
        e.preventDefault();
      }
      if (k === 'ArrowRight' || k === 'd' || k === 'D') tryMove(1, 0);
      else if (k === 'ArrowLeft' || k === 'a' || k === 'A') tryMove(-1, 0);
      else if (k === 'ArrowUp' || k === 'w' || k === 'W') tryMove(0, -1);
      else if (k === 'ArrowDown' || k === 's' || k === 'S') tryMove(0, 1);
      else if (k === 'z' || k === 'Z' || k === 'Backspace') undoMove();
      else if (k === 'r' || k === 'R') loadLevel(levelIdx);
    });

    const onPointerDown = (e) => {
      const rect = canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      for (let i = hitButtons.length - 1; i >= 0; i--) {
        const b = hitButtons[i];
        if (px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) {
          b.action();
          return;
        }
      }
    };
    canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => canvas.removeEventListener('pointerdown', onPointerDown));

    ctx.onResize(() => {
      const s = view.resize();
      W = s.w; H = s.h;
    });

    // Main RAF loop
    ctx.raf((dt, t) => {
      if (bannerTimer > 0) bannerTimer = Math.max(0, bannerTimer - dt);

      if (anim) {
        anim.t += dt;
        if (anim.type === 'roll' && anim.t >= anim.dur) {
          finishRoll(anim);
        } else if (anim.type === 'fall' && anim.t >= anim.dur) {
          loadLevel(levelIdx, true);
        } else if (anim.type === 'win' && anim.t >= anim.dur) {
          if (levelIdx + 1 < LEVELS.length) {
            loadLevel(levelIdx + 1);
          } else {
            allCleared = true;
            anim = null;
            ctx.reportState('won');
          }
        }
      }

      // Update particles
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        p.vz -= 7.5 * dt;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }

      const m = getMetrics();
      drawBackdrop(m);

      // Determine cuboid depth layer when falling so foreground tiles naturally occlude it
      const fallDepth = anim && anim.type === 'fall' ? (block.x + block.y + 0.4) : 1e9;
      let cuboidDrawn = false;

      // Render tiles back-to-front by (tx + ty)
      for (let sum = 0; sum <= rows + cols - 2; sum++) {
        if (!cuboidDrawn && sum > fallDepth) {
          drawCuboid(m);
          cuboidDrawn = true;
        }
        for (let ty = 0; ty < rows; ty++) {
          const tx = sum - ty;
          if (tx < 0 || tx >= cols) continue;
          const ch = grid[ty][tx];
          if (ch !== '.') drawTile(tx, ty, ch, m, t);
        }
      }
      if (!cuboidDrawn) drawCuboid(m);

      // Render particles
      for (const p of particles) {
        const [sx, sy] = proj(p.x, p.y, p.z, m);
        c.save();
        c.globalAlpha = clamp(p.life * 1.4, 0, 1);
        c.fillStyle = p.color;
        c.fillRect(sx - p.size * 0.5, sy - p.size * 0.5, p.size, p.size);
        c.restore();
      }

      drawAxisCompassAndUI();
    });

    ctx.reportState('playing');
    loadLevel(0);

    return {
      destroy() {},
      restart() {
        allCleared = false;
        totalScore = 0;
        clearedSet.clear();
        ctx.reportScore(0);
        ctx.reportState('playing');
        loadLevel(0);
      },
    };
  },
};
