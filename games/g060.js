// g060 - 等距纪念碑花园 (Isometric Shrine Path)
// 柔和等距建筑插画 | Palette: ['#f2e9e4', '#c9ada7', '#4a4e69']

export default {
  id: 'g060',
  mount(container, ctx) {
    const { clamp, lerp } = ctx.utils;
    const { canvas, ctx: g, resize } = ctx.utils.createHiDPICanvas(container);
    let W = canvas.clientWidth || 800;
    let H = canvas.clientHeight || 600;

    // 6 handcrafted, verified-solvable isometric monument puzzles
    const LEVELS = [
      {
        name: '一境 · 晨曦断桥',
        par: 1,
        start: [0, 3],
        tiles: [
          [0, 3, 'start'], [1, 3, 'stone'],
          [5, 3, 'stone'], [6, 3, 'shrine'],
        ],
        deco: [[0, 2, 'cypress'], [6, 2, 'arch'], [1, 4, 'pillar'], [5, 4, 'pillar']],
        bridges: [
          { cx: 3, cy: 3, arms: [[0, -1], [0, 1]], rot: 0 },
        ],
      },
      {
        name: '二境 · 双亭回廊',
        par: 4,
        start: [0, 4],
        tiles: [
          [0, 4, 'start'], [1, 4, 'stone'],
          [3, 6, 'shrine'], [5, 4, 'stone'],
          [3, 2, 'stone'], [7, 2, 'shrine'],
        ],
        deco: [[0, 3, 'cypress'], [7, 1, 'arch'], [2, 6, 'pillar'], [5, 5, 'cypress']],
        bridges: [
          { cx: 3, cy: 4, arms: [[-1, 0], [0, -1]], rot: 1 },
          { cx: 5, cy: 2, arms: [[0, -1], [0, 1]], rot: 0 },
        ],
      },
      {
        name: '三境 · 共鸣双枢',
        par: 4,
        start: [0, 2],
        tiles: [
          [0, 2, 'start'], [1, 2, 'stone'],
          [3, 0, 'shrine'], [5, 2, 'stone'],
          [5, 3, 'stone'], [5, 4, 'stone'], [5, 5, 'stone'], [5, 6, 'stone'],
          [1, 6, 'shrine'],
        ],
        deco: [[0, 1, 'arch'], [6, 2, 'cypress'], [6, 6, 'pillar'], [0, 6, 'cypress']],
        bridges: [
          { cx: 3, cy: 2, arms: [[-1, 0], [0, -1]], rot: 2, link: 'A' },
          { cx: 3, cy: 6, arms: [[0, -1], [0, 1]], rot: 0, link: 'A' },
        ],
      },
      {
        name: '四境 · 秘印浮石',
        par: 4,
        start: [0, 3],
        tiles: [
          [0, 3, 'start'], [1, 3, 'stone'],
          [3, 1, 'switch'], [3, 5, 'stone'],
          [4, 5, 'gate'], [5, 5, 'shrine'],
          [5, 3, 'stone'], [9, 3, 'shrine'],
        ],
        deco: [[0, 2, 'cypress'], [2, 1, 'pillar'], [9, 2, 'arch'], [5, 6, 'cypress']],
        bridges: [
          { cx: 3, cy: 3, arms: [[-1, 0], [0, -1]], rot: 2 },
          { cx: 7, cy: 3, arms: [[0, -1], [0, 1]], rot: 0 },
        ],
      },
      {
        name: '五境 · 十字星庭',
        par: 4,
        start: [0, 3],
        tiles: [
          [0, 3, 'start'], [1, 3, 'stone'],
          [3, 1, 'stone'], [3, 0, 'shrine'],
          [3, 5, 'stone'], [3, 6, 'shrine'],
          [5, 3, 'stone'], [7, 5, 'shrine'],
        ],
        deco: [[0, 2, 'pillar'], [2, 0, 'cypress'], [4, 6, 'cypress'], [7, 6, 'arch']],
        bridges: [
          { cx: 3, cy: 3, arms: [[-1, 0], [1, 0], [0, -1]], rot: 1, link: 'A' },
          { cx: 7, cy: 3, arms: [[-1, 0], [0, 1]], rot: 2, link: 'A' },
        ],
      },
      {
        name: '六境 · 天穹圣殿',
        par: 5,
        start: [0, 4],
        tiles: [
          [0, 4, 'start'], [1, 4, 'stone'],
          [3, 2, 'switch'], [3, 6, 'shrine'],
          [5, 4, 'stone'], [5, 3, 'stone'], [5, 2, 'gate'],
          [5, 1, 'shrine'], [7, 6, 'shrine'],
        ],
        deco: [[0, 3, 'arch'], [2, 2, 'cypress'], [5, 0, 'arch'], [8, 4, 'cypress'], [8, 6, 'pillar']],
        bridges: [
          { cx: 3, cy: 4, arms: [[-1, 0], [0, -1]], rot: 2, link: 'B' },
          { cx: 7, cy: 4, arms: [[-1, 0], [0, 1]], rot: 1, link: 'B' },
        ],
      },
    ];

    // State
    let levelIdx = 0;
    let totalScore = 0;
    let gameState = 'playing'; // playing | levelclear | won
    let rotations = 0;
    let switchActivated = false;
    let litShrines = new Set();
    let bridges = [];
    let tilesMap = new Map();
    let decoList = [];

    const player = {
      gx: 0, gy: 0,
      x: 0, y: 0,
      path: [],
      stepProgress: 0,
      facing: 1,
      bob: 0,
    };

    let hoverCell = null;
    let hoverBridgeIdx = -1;
    let particles = [];
    let petals = [];
    let ripple = null;
    let clearTimer = 0;
    let hitRects = {};

    // Isometric projection parameters (computed dynamically on resize)
    let tileW = 64, tileH = 32, originX = 400, originY = 200;

    function updateLayout() {
      const sz = resize();
      W = sz.w;
      H = sz.h;
      const lvl = LEVELS[levelIdx];
      let minX = 99, maxX = -99, minY = 99, maxY = -99;
      for (const [x, y] of lvl.tiles) {
        minX = Math.min(minX, x); maxX = Math.max(maxX, x);
        minY = Math.min(minY, y); maxY = Math.max(maxY, y);
      }
      for (const b of lvl.bridges) {
        minX = Math.min(minX, b.cx - 1); maxX = Math.max(maxX, b.cx + 1);
        minY = Math.min(minY, b.cy - 1); maxY = Math.max(maxY, b.cy + 1);
      }
      const span = Math.max(maxX - minX + maxY - minY + 2.5, 9);
      tileW = clamp(Math.min((W * 0.86) / (span * 0.55), (H * 0.68) / (span * 0.34)), 42, 76);
      tileH = tileW * 0.5;
      const midX = (minX + maxX) * 0.5;
      const midY = (minY + maxY) * 0.5;
      originX = W * 0.5 - (midX - midY) * (tileW * 0.5);
      originY = H * 0.52 - (midX + midY) * (tileH * 0.5);
    }

    function iso(gx, gy, gz = 0) {
      return {
        x: originX + (gx - gy) * (tileW * 0.5),
        y: originY + (gx + gy) * (tileH * 0.5) - gz * (tileH * 0.9),
      };
    }

    function screenToGrid(sx, sy) {
      const dx = (sx - originX) / (tileW * 0.5);
      const dy = (sy - originY) / (tileH * 0.5);
      return { gx: Math.round((dx + dy) * 0.5), gy: Math.round((dy - dx) * 0.5) };
    }

    function rotOffset(dx, dy, rot) {
      let x = dx, y = dy;
      const r = ((rot % 4) + 4) % 4;
      for (let i = 0; i < r; i++) {
        const nx = -y;
        const ny = x;
        x = nx; y = ny;
      }
      return [x, y];
    }

    function getBridgeArmCells(b) {
      return b.arms.map(([dx, dy]) => {
        const [rx, ry] = rotOffset(dx, dy, b.rot);
        return [b.cx + rx, b.cy + ry];
      });
    }

    function keyOf(x, y) { return `${x},${y}`; }

    function loadLevel(idx) {
      levelIdx = clamp(idx, 0, LEVELS.length - 1);
      const lvl = LEVELS[levelIdx];
      tilesMap = new Map();
      for (const [x, y, type] of lvl.tiles) {
        tilesMap.set(keyOf(x, y), { x, y, type: type || 'stone' });
      }
      decoList = (lvl.deco || []).map(([x, y, kind]) => ({ x, y, kind }));
      bridges = lvl.bridges.map((b, i) => ({
        idx: i,
        cx: b.cx,
        cy: b.cy,
        arms: b.arms,
        rot: b.rot || 0,
        animRot: (b.rot || 0) * Math.PI * 0.5,
        link: b.link || null,
        pulse: 0,
      }));
      player.gx = lvl.start[0];
      player.gy = lvl.start[1];
      player.x = player.gx;
      player.y = player.gy;
      player.path = [];
      player.stepProgress = 0;
      litShrines = new Set();
      switchActivated = false;
      rotations = 0;
      clearTimer = 0;
      if (gameState !== 'won') gameState = 'playing';
      particles = [];
      updateLayout();
      updateHud();
    }

    function totalShrinesCount() {
      let c = 0;
      for (const t of tilesMap.values()) if (t.type === 'shrine') c++;
      return c;
    }

    function updateHud() {
      const lvl = LEVELS[levelIdx];
      ctx.setHudInfo(`${lvl.name} | 神龛 ${litShrines.size}/${totalShrinesCount()} | 旋转 ${rotations}次 | 得分 ${totalScore}`);
    }

    function isBridgeCell(gx, gy) {
      for (let i = 0; i < bridges.length; i++) {
        const b = bridges[i];
        if (b.cx === gx && b.cy === gy) return i;
        for (const [ax, ay] of getBridgeArmCells(b)) {
          if (ax === gx && ay === gy) return i;
        }
      }
      return -1;
    }

    function getWalkableSet() {
      const set = new Set();
      for (const [k, t] of tilesMap.entries()) {
        if (t.type === 'gate' && !switchActivated) continue;
        set.add(k);
      }
      for (const b of bridges) {
        // Only walkable when rotation animation is nearly settled
        if (Math.abs(b.animRot - b.rot * Math.PI * 0.5) < 0.25) {
          set.add(keyOf(b.cx, b.cy));
          for (const [ax, ay] of getBridgeArmCells(b)) {
            set.add(keyOf(ax, ay));
          }
        }
      }
      return set;
    }

    function findPath(sx, sy, tx, ty) {
      const walkable = getWalkableSet();
      const targetKey = keyOf(tx, ty);
      if (!walkable.has(targetKey)) return null;
      const startKey = keyOf(sx, sy);
      if (startKey === targetKey) return [];
      const q = [[sx, sy]];
      const prev = new Map([[startKey, null]]);
      const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      while (q.length) {
        const [x, y] = q.shift();
        for (const [dx, dy] of dirs) {
          const nx = x + dx, ny = y + dy;
          const nk = keyOf(nx, ny);
          if (walkable.has(nk) && !prev.has(nk)) {
            prev.set(nk, [x, y]);
            if (nk === targetKey) {
              const path = [];
              let cur = [tx, ty];
              while (cur && keyOf(cur[0], cur[1]) !== startKey) {
                path.push(cur);
                cur = prev.get(keyOf(cur[0], cur[1]));
              }
              return path.reverse();
            }
            q.push([nx, ny]);
          }
        }
      }
      return null;
    }

    function spawnBurst(gx, gy, gz, color, count = 16) {
      const p = iso(gx, gy, gz);
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 18 + Math.random() * 54;
        particles.push({
          x: p.x, y: p.y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 28 - Math.random() * 35,
          life: 0.7 + Math.random() * 0.6,
          maxLife: 1.2,
          size: 2 + Math.random() * 3.5,
          color,
        });
      }
    }

    function rotateBridge(bIdx) {
      if (player.path.length > 0 || gameState !== 'playing') return;
      const target = bridges[bIdx];
      const group = target.link
        ? bridges.filter((b) => b.link === target.link)
        : [target];

      // Block rotation only if player stands on a rotating arm
      for (const b of group) {
        for (const [ax, ay] of getBridgeArmCells(b)) {
          if (player.gx === ax && player.gy === ay) {
            b.pulse = 1;
            ctx.audio.sfx('error', 'wood');
            return;
          }
        }
      }

      for (const b of group) {
        b.rot += 1;
        b.pulse = 1;
        spawnBurst(b.cx, b.cy, 0.35, '#e6b86a', 8);
      }
      rotations++;
      ctx.audio.sfx('click', 'wood');
      ctx.audio.playTone(320 + (target.rot % 4) * 55, 0.14, 'triangle', 0.16, 260);
      updateHud();
    }

    function onTileReached(gx, gy) {
      const t = tilesMap.get(keyOf(gx, gy));
      if (!t) return;
      if (t.type === 'switch' && !switchActivated) {
        switchActivated = true;
        ctx.audio.sfx('score', 'guzheng');
        spawnBurst(gx, gy, 0.3, '#e6b86a', 18);
        for (const gTile of tilesMap.values()) {
          if (gTile.type === 'gate') spawnBurst(gTile.x, gTile.y, 0.2, '#f2e9e4', 14);
        }
      }
      if (t.type === 'shrine' && !litShrines.has(keyOf(gx, gy))) {
        litShrines.add(keyOf(gx, gy));
        ctx.audio.sfx('bell', 'guzheng');
        spawnBurst(gx, gy, 0.8, '#f4d58d', 24);
        totalScore += 100;
        ctx.reportScore(totalScore);
        if (litShrines.size >= totalShrinesCount()) {
          const parBonus = Math.max(20, 140 - Math.max(0, rotations - LEVELS[levelIdx].par) * 25);
          totalScore += parBonus;
          ctx.reportScore(totalScore);
          ctx.audio.sfx('win', 'guzheng');
          if (levelIdx >= LEVELS.length - 1) {
            gameState = 'won';
            ctx.reportState('won');
          } else {
            gameState = 'levelclear';
            clearTimer = 1.65;
          }
        }
        updateHud();
      }
    }

    function handlePointerPos(ev) {
      const rect = canvas.getBoundingClientRect();
      return { x: ev.clientX - rect.left, y: ev.clientY - rect.top };
    }

    function inRect(pt, r) {
      return r && pt.x >= r.x && pt.x <= r.x + r.w && pt.y >= r.y && pt.y <= r.y + r.h;
    }

    function onPointerMove(ev) {
      const pt = handlePointerPos(ev);
      const { gx, gy } = screenToGrid(pt.x, pt.y);
      hoverBridgeIdx = isBridgeCell(gx, gy);
      hoverCell = tilesMap.has(keyOf(gx, gy)) ? { gx, gy } : null;
      canvas.style.cursor = (hoverBridgeIdx >= 0 || hoverCell || inRect(pt, hitRects.reset) || inRect(pt, hitRects.next))
        ? 'pointer' : 'default';
    }

    function onPointerDown(ev) {
      const pt = handlePointerPos(ev);
      if (inRect(pt, hitRects.reset)) {
        ctx.audio.sfx('click', 'paper');
        loadLevel(levelIdx);
        return;
      }
      if (gameState === 'won' && inRect(pt, hitRects.replay)) {
        restart();
        return;
      }
      if (gameState === 'levelclear' && inRect(pt, hitRects.next)) {
        loadLevel(levelIdx + 1);
        return;
      }
      if (gameState !== 'playing') return;

      // Level selector pills
      for (let i = 0; i < LEVELS.length; i++) {
        if (inRect(pt, hitRects['lvl' + i])) {
          ctx.audio.sfx('click', 'paper');
          loadLevel(i);
          return;
        }
      }

      const { gx, gy } = screenToGrid(pt.x, pt.y);
      const bIdx = isBridgeCell(gx, gy);
      if (bIdx >= 0) {
        rotateBridge(bIdx);
        return;
      }
      const tile = tilesMap.get(keyOf(gx, gy));
      if (tile && (tile.type !== 'gate' || switchActivated)) {
        const path = findPath(player.gx, player.gy, gx, gy);
        const pos = iso(gx, gy, 0.05);
        if (path && path.length > 0) {
          player.path = path;
          player.stepProgress = 0;
          ripple = { x: pos.x, y: pos.y, r: 4, alpha: 0.9, col: '#e6b86a' };
          ctx.audio.sfx('click', 'ink');
        } else {
          ripple = { x: pos.x, y: pos.y, r: 4, alpha: 0.75, col: '#b56576' };
          ctx.audio.sfx('click', 'paper');
        }
      }
    }

    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => {
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerdown', onPointerDown);
    });

    ctx.onKey((e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
        e.preventDefault();
      }
      if (e.key === 'r' || e.key === 'R') loadLevel(levelIdx);
      if ((e.key === ' ' || e.key === 'Enter') && gameState === 'levelclear') loadLevel(levelIdx + 1);
      if ((e.key === ' ' || e.key === 'Enter') && gameState === 'won') restart();
    });

    ctx.onResize(updateLayout);

    // Seed ambient floating petals
    for (let i = 0; i < 22; i++) {
      petals.push({
        x: Math.random() * 1000,
        y: Math.random() * 700,
        vx: 10 + Math.random() * 14,
        vy: 6 + Math.random() * 10,
        phase: Math.random() * Math.PI * 2,
        size: 2.2 + Math.random() * 2.5,
      });
    }

    // Drawing helpers
    function drawIsoBlock(gx, gy, gz, thickness, topCol, leftCol, rightCol, strokeCol = 'rgba(74,78,105,0.18)') {
      const p = iso(gx, gy, gz);
      const hw = tileW * 0.5;
      const hh = tileH * 0.5;
      const th = thickness * tileH;

      // Top diamond
      g.beginPath();
      g.moveTo(p.x, p.y - hh);
      g.lineTo(p.x + hw, p.y);
      g.lineTo(p.x, p.y + hh);
      g.lineTo(p.x - hw, p.y);
      g.closePath();
      g.fillStyle = topCol;
      g.fill();
      g.strokeStyle = strokeCol;
      g.lineWidth = 1;
      g.stroke();

      // Left face
      g.beginPath();
      g.moveTo(p.x - hw, p.y);
      g.lineTo(p.x, p.y + hh);
      g.lineTo(p.x, p.y + hh + th);
      g.lineTo(p.x - hw, p.y + th);
      g.closePath();
      g.fillStyle = leftCol;
      g.fill();
      g.stroke();

      // Right face
      g.beginPath();
      g.moveTo(p.x + hw, p.y);
      g.lineTo(p.x, p.y + hh);
      g.lineTo(p.x, p.y + hh + th);
      g.lineTo(p.x + hw, p.y + th);
      g.closePath();
      g.fillStyle = rightCol;
      g.fill();
      g.stroke();
    }

    function drawShrine(gx, gy, lit, t) {
      const p = iso(gx, gy, 0.05);
      // Pedestal
      const s = tileW * 0.16;
      const h = tileH * 1.45;
      g.save();
      if (lit) {
        const beam = g.createLinearGradient(p.x, p.y - h * 2.1, p.x, p.y);
        beam.addColorStop(0, 'rgba(244, 213, 141, 0)');
        beam.addColorStop(1, 'rgba(244, 213, 141, 0.34)');
        g.fillStyle = beam;
        g.beginPath();
        g.moveTo(p.x - s * 1.1, p.y - 4);
        g.lineTo(p.x + s * 1.1, p.y - 4);
        g.lineTo(p.x + s * 0.45, p.y - h * 2.1);
        g.lineTo(p.x - s * 0.45, p.y - h * 2.1);
        g.closePath();
        g.fill();
      }
      // Obelisk body (left / right shaded planes)
      g.beginPath();
      g.moveTo(p.x, p.y - h);
      g.lineTo(p.x - s, p.y - h * 0.22);
      g.lineTo(p.x - s * 1.15, p.y + 2);
      g.lineTo(p.x, p.y + 7);
      g.closePath();
      g.fillStyle = lit ? '#f2d084' : '#9a8c98';
      g.fill();

      g.beginPath();
      g.moveTo(p.x, p.y - h);
      g.lineTo(p.x + s, p.y - h * 0.22);
      g.lineTo(p.x + s * 1.15, p.y + 2);
      g.lineTo(p.x, p.y + 7);
      g.closePath();
      g.fillStyle = lit ? '#d4a359' : '#4a4e69';
      g.fill();

      // Floating crystal diamond above shrine
      const floatY = p.y - h - 10 + Math.sin(t * 2.8 + gx) * 3.5;
      g.beginPath();
      g.moveTo(p.x, floatY - 8);
      g.lineTo(p.x + 6, floatY);
      g.lineTo(p.x, floatY + 8);
      g.lineTo(p.x - 6, floatY);
      g.closePath();
      g.fillStyle = lit ? '#fff3c4' : '#c9ada7';
      g.fill();
      g.strokeStyle = lit ? '#e6b86a' : '#4a4e69';
      g.lineWidth = 1.2;
      g.stroke();
      g.restore();
    }

    function drawDeco(d, t) {
      const p = iso(d.x, d.y, 0);
      if (d.kind === 'cypress') {
        drawIsoBlock(d.x, d.y, -0.1, 1.8, '#e6dcd5', '#c9ada7', '#7b788e');
        const sway = Math.sin(t * 1.6 + d.x) * 1.5;
        g.fillStyle = '#5e7468';
        g.beginPath();
        g.moveTo(p.x + sway, p.y - tileH * 1.85);
        g.quadraticCurveTo(p.x + tileW * 0.18, p.y - tileH * 0.5, p.x, p.y - 2);
        g.quadraticCurveTo(p.x - tileW * 0.18, p.y - tileH * 0.5, p.x + sway, p.y - tileH * 1.85);
        g.fill();
        g.fillStyle = '#7ea89b';
        g.beginPath();
        g.moveTo(p.x + sway, p.y - tileH * 1.85);
        g.quadraticCurveTo(p.x - tileW * 0.15, p.y - tileH * 0.6, p.x, p.y - 4);
        g.lineTo(p.x, p.y - tileH * 1.4);
        g.closePath();
        g.fill();
      } else if (d.kind === 'arch') {
        drawIsoBlock(d.x, d.y, 0.1, 2.2, '#f2e9e4', '#c9ada7', '#5c5f7b');
        const top = iso(d.x, d.y, 0.1);
        g.strokeStyle = '#4a4e69';
        g.lineWidth = 2;
        g.beginPath();
        g.arc(top.x, top.y - tileH * 0.7, tileW * 0.22, Math.PI, 0);
        g.stroke();
        g.fillStyle = '#4a4e69';
        g.fillRect(top.x - tileW * 0.22 - 2, top.y - tileH * 0.7, 4, tileH * 0.7);
        g.fillRect(top.x + tileW * 0.22 - 2, top.y - tileH * 0.7, 4, tileH * 0.7);
      } else {
        drawIsoBlock(d.x, d.y, 0.4, 2.6, '#f2e9e4', '#c9ada7', '#6c6f8c');
      }
    }

    function drawTraveler(t) {
      const p = iso(player.x, player.y, 0.05);
      const bob = player.path.length ? Math.abs(Math.sin(t * 14)) * 4 : Math.sin(t * 2.5) * 1.2;
      const y = p.y - bob;

      // Ground shadow
      g.fillStyle = 'rgba(34, 34, 59, 0.22)';
      g.beginPath();
      g.ellipse(p.x, p.y + 2, tileW * 0.14, tileH * 0.13, 0, 0, Math.PI * 2);
      g.fill();

      // Cloak (Minimalist Monument Valley silhouette)
      g.fillStyle = '#f2e9e4';
      g.beginPath();
      g.moveTo(p.x, y - tileH * 0.95);
      g.lineTo(p.x + tileW * 0.15, y + 1);
      g.lineTo(p.x - tileW * 0.15, y + 1);
      g.closePath();
      g.fill();
      g.strokeStyle = '#4a4e69';
      g.lineWidth = 1.2;
      g.stroke();

      // Inner robe shadow
      g.fillStyle = '#4a4e69';
      g.beginPath();
      g.moveTo(p.x, y - tileH * 0.95);
      g.lineTo(p.x + tileW * 0.15, y + 1);
      g.lineTo(p.x + tileW * 0.02, y + 2);
      g.closePath();
      g.fill();

      // Head & iconic white conical hat
      g.fillStyle = '#22223b';
      g.beginPath();
      g.arc(p.x, y - tileH * 0.92, tileW * 0.075, 0, Math.PI * 2);
      g.fill();

      g.fillStyle = '#ffffff';
      g.beginPath();
      g.moveTo(p.x, y - tileH * 1.65);
      g.lineTo(p.x + tileW * 0.12, y - tileH * 0.95);
      g.lineTo(p.x - tileW * 0.12, y - tileH * 0.95);
      g.closePath();
      g.fill();
      g.strokeStyle = '#c9ada7';
      g.lineWidth = 1;
      g.stroke();
    }

    function drawRoundRect(x, y, w, h, r) {
      g.beginPath();
      g.roundRect(x, y, w, h, r);
    }

    function render(dt, t) {
      // Update bridge rotation smoothing
      for (const b of bridges) {
        const targetAngle = b.rot * Math.PI * 0.5;
        b.animRot = lerp(b.animRot, targetAngle, 1 - Math.exp(-12 * dt));
        if (Math.abs(b.animRot - targetAngle) < 0.002) b.animRot = targetAngle;
        if (b.pulse > 0) b.pulse = Math.max(0, b.pulse - dt * 2.6);
      }

      // Update player walking
      if (player.path.length > 0 && gameState === 'playing') {
        const [nx, ny] = player.path[0];
        player.stepProgress += dt * 4.8;
        if (player.stepProgress >= 1) {
          player.gx = nx; player.gy = ny;
          player.x = nx; player.y = ny;
          player.path.shift();
          player.stepProgress = 0;
          onTileReached(nx, ny);
          if (player.path.length > 0) ctx.audio.sfx('click', 'ink');
        } else {
          const ease = player.stepProgress * player.stepProgress * (3 - 2 * player.stepProgress);
          player.x = lerp(player.gx, nx, ease);
          player.y = lerp(player.gy, ny, ease);
        }
      }

      if (gameState === 'levelclear') {
        clearTimer -= dt;
        if (clearTimer <= 0) loadLevel(levelIdx + 1);
      }

      // Soft pastel architectural sky gradient
      const bg = g.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#f2e9e4');
      bg.addColorStop(0.58, '#e8dcd6');
      bg.addColorStop(1, '#d3c1be');
      g.fillStyle = bg;
      g.fillRect(0, 0, W, H);

      // Subtle geometric sun halo & distant silhouettes
      g.save();
      const sunGrad = g.createRadialGradient(W * 0.74, H * 0.24, 8, W * 0.74, H * 0.24, Math.min(W, H) * 0.34);
      sunGrad.addColorStop(0, 'rgba(255, 250, 244, 0.78)');
      sunGrad.addColorStop(0.5, 'rgba(242, 233, 228, 0.22)');
      sunGrad.addColorStop(1, 'rgba(242, 233, 228, 0)');
      g.fillStyle = sunGrad;
      g.fillRect(0, 0, W, H);

      // Faint isometric architectural grid watermark in background
      g.strokeStyle = 'rgba(74, 78, 105, 0.045)';
      g.lineWidth = 1;
      for (let i = -10; i <= 14; i++) {
        const a = iso(i, -6, -3);
        const b = iso(i, 12, -3);
        g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
        const c1 = iso(-6, i, -3);
        const c2 = iso(12, i, -3);
        g.beginPath(); g.moveTo(c1.x, c1.y); g.lineTo(c2.x, c2.y); g.stroke();
      }
      g.restore();

      // Collect all drawable 3D items for proper painter's sorting
      const drawables = [];

      // Static tiles
      for (const tile of tilesMap.values()) {
        if (tile.type === 'gate' && !switchActivated) {
          // Subtle ghost outline of sunken stone
          drawables.push({
            depth: tile.x + tile.y - 0.1,
            draw: () => {
              drawIsoBlock(tile.x, tile.y, -0.55, 0.4, 'rgba(242,233,228,0.28)', 'rgba(201,173,167,0.2)', 'rgba(74,78,105,0.2)', 'rgba(74,78,105,0.25)');
            },
          });
          continue;
        }
        drawables.push({
          depth: tile.x + tile.y,
          draw: () => {
            const isHover = hoverCell && hoverCell.gx === tile.x && hoverCell.gy === tile.y;
            const top = tile.type === 'switch'
              ? (switchActivated ? '#e9c46a' : '#dfd3c3')
              : tile.type === 'gate' ? '#e7e2dd' : (isHover ? '#fffaf6' : '#f2e9e4');
            drawIsoBlock(tile.x, tile.y, 0, 2.2, top, '#c9ada7', '#4a4e69');

            const p = iso(tile.x, tile.y, 0.02);
            if (tile.type === 'switch') {
              g.strokeStyle = switchActivated ? '#fff8e7' : '#8d6e63';
              g.lineWidth = 2;
              g.beginPath();
              g.ellipse(p.x, p.y, tileW * 0.2, tileH * 0.2, 0, 0, Math.PI * 2);
              g.stroke();
              g.fillStyle = switchActivated ? '#fff3c4' : '#b56576';
              g.beginPath();
              g.arc(p.x, p.y, 4, 0, Math.PI * 2);
              g.fill();
            } else if (tile.type === 'start') {
              g.strokeStyle = 'rgba(74, 78, 105, 0.35)';
              g.lineWidth = 1.2;
              g.beginPath();
              g.ellipse(p.x, p.y, tileW * 0.22, tileH * 0.22, 0, 0, Math.PI * 2);
              g.stroke();
            } else if (tile.type === 'shrine') {
              drawShrine(tile.x, tile.y, litShrines.has(keyOf(tile.x, tile.y)), t);
            }
          },
        });
      }

      // Decorations
      for (const d of decoList) {
        drawables.push({ depth: d.x + d.y + 0.05, draw: () => drawDeco(d, t) });
      }

      // Rotatable bridges (pivot + smoothly rotated arms)
      for (let i = 0; i < bridges.length; i++) {
        const b = bridges[i];
        const isHover = hoverBridgeIdx === i;
        const cos = Math.cos(b.animRot);
        const sin = Math.sin(b.animRot);
        const lift = b.pulse * 0.08;

        // Pivot hub
        drawables.push({
          depth: b.cx + b.cy + 0.02,
          draw: () => {
            const top = isHover ? '#f4d9b5' : '#e6c5a3';
            drawIsoBlock(b.cx, b.cy, lift, 1.35, top, '#b58d7a', '#5a4e68');
            // Golden clockwork dial on hub
            const p = iso(b.cx, b.cy, lift + 0.03);
            g.save();
            g.strokeStyle = b.link ? '#d4a359' : '#4a4e69';
            g.lineWidth = 2;
            g.beginPath();
            g.ellipse(p.x, p.y, tileW * 0.23, tileH * 0.23, 0, 0, Math.PI * 2);
            g.stroke();
            // Spokes showing rotation angle
            for (let k = 0; k < 4; k++) {
              const a = b.animRot + k * Math.PI * 0.5;
              const q = iso(b.cx + Math.cos(a) * 0.28, b.cy + Math.sin(a) * 0.28, lift + 0.03);
              g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(q.x, q.y); g.stroke();
            }
            g.fillStyle = b.link ? '#f4d58d' : '#4a4e69';
            g.beginPath(); g.arc(p.x, p.y, 4, 0, Math.PI * 2); g.fill();
            g.restore();
          },
        });

        // Rotating arms
        for (const [dx, dy] of b.arms) {
          const rx = dx * cos - dy * sin;
          const ry = dx * sin + dy * cos;
          const gx = b.cx + rx;
          const gy = b.cy + ry;
          drawables.push({
            depth: gx + gy + 0.01,
            draw: () => {
              const top = isHover ? '#f7e5cf' : '#e8d2c3';
              drawIsoBlock(gx, gy, lift, 0.72, top, '#c29d8f', '#6b5e7a');
              // Geometric inlaid stripe
              const p = iso(gx, gy, lift + 0.02);
              g.fillStyle = 'rgba(74, 78, 105, 0.28)';
              g.beginPath();
              g.arc(p.x, p.y, 3, 0, Math.PI * 2);
              g.fill();
            },
          });
        }
      }

      // Traveler sorted in scene depth
      drawables.push({
        depth: player.x + player.y + 0.25,
        draw: () => drawTraveler(t),
      });

      drawables.sort((a, b) => a.depth - b.depth);
      for (const item of drawables) item.draw();

      // Golden constellation arc connecting linked bridges
      const linkGroups = new Map();
      for (const b of bridges) {
        if (!b.link) continue;
        if (!linkGroups.has(b.link)) linkGroups.set(b.link, []);
        linkGroups.get(b.link).push(b);
      }
      for (const grp of linkGroups.values()) {
        if (grp.length < 2) continue;
        const p1 = iso(grp[0].cx, grp[0].cy, 0.1);
        const p2 = iso(grp[1].cx, grp[1].cy, 0.1);
        g.save();
        g.setLineDash([5, 5]);
        g.strokeStyle = 'rgba(212, 163, 89, 0.75)';
        g.lineWidth = 1.8;
        g.beginPath();
        g.moveTo(p1.x, p1.y);
        g.quadraticCurveTo((p1.x + p2.x) * 0.5, Math.min(p1.y, p2.y) - 42, p2.x, p2.y);
        g.stroke();
        g.restore();
      }

      // Click ripple
      if (ripple) {
        ripple.r += dt * 52;
        ripple.alpha -= dt * 1.9;
        if (ripple.alpha <= 0) ripple = null;
        else {
          g.save();
          g.strokeStyle = ripple.col;
          g.globalAlpha = ripple.alpha;
          g.lineWidth = 2;
          g.beginPath();
          g.ellipse(ripple.x, ripple.y, ripple.r, ripple.r * 0.5, 0, 0, Math.PI * 2);
          g.stroke();
          g.restore();
        }
      }

      // Particles & ambient petals
      for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.life -= dt;
        if (pt.life <= 0) { particles.splice(i, 1); continue; }
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vy += 45 * dt;
        g.save();
        g.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
        g.fillStyle = pt.color;
        g.beginPath();
        g.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }

      for (const pe of petals) {
        pe.x = (pe.x + pe.vx * dt) % (W + 40);
        pe.y = (pe.y + pe.vy * dt) % (H + 40);
        g.save();
        g.translate(pe.x - 20, pe.y - 20);
        g.rotate(t + pe.phase);
        g.fillStyle = 'rgba(255, 250, 245, 0.55)';
        g.beginPath();
        g.ellipse(0, 0, pe.size * 1.4, pe.size * 0.7, 0, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }

      // Minimalist Top HUD & Bottom Controls
      hitRects = {};
      g.save();
      g.font = '600 15px "PingFang SC", "Hiragino Sans GB", sans-serif';
      g.fillStyle = '#4a4e69';
      g.textAlign = 'left';
      g.fillText(LEVELS[levelIdx].name, 20, 30);

      g.font = '12px "PingFang SC", sans-serif';
      g.fillStyle = '#6c6f8c';
      g.fillText(`点击金色机关桥旋转 · 点击石砖行走 · 点亮神龛 ${litShrines.size}/${totalShrinesCount()}`, 20, 50);

      // Reset button top-right
      const rw = 74, rh = 30, rx = W - rw - 18, ry = 16;
      hitRects.reset = { x: rx, y: ry, w: rw, h: rh };
      drawRoundRect(rx, ry, rw, rh, 15);
      g.fillStyle = 'rgba(255, 250, 246, 0.75)';
      g.fill();
      g.strokeStyle = 'rgba(74, 78, 105, 0.32)';
      g.lineWidth = 1.2;
      g.stroke();
      g.fillStyle = '#4a4e69';
      g.font = '600 12px "PingFang SC", sans-serif';
      g.textAlign = 'center';
      g.fillText('重置本境', rx + rw * 0.5, ry + 19);

      // Level dots bottom center
      const dotGap = 32;
      const startDotX = W * 0.5 - ((LEVELS.length - 1) * dotGap) * 0.5;
      const dotY = H - 24;
      for (let i = 0; i < LEVELS.length; i++) {
        const dx = startDotX + i * dotGap;
        hitRects['lvl' + i] = { x: dx - 12, y: dotY - 12, w: 24, h: 24 };
        g.beginPath();
        g.arc(dx, dotY, i === levelIdx ? 7 : 5, 0, Math.PI * 2);
        g.fillStyle = i === levelIdx ? '#4a4e69' : (i < levelIdx ? '#c9ada7' : 'rgba(74,78,105,0.22)');
        g.fill();
      }

      // Level Clear / Victory banner
      if (gameState === 'levelclear' || gameState === 'won') {
        const bw = 290, bh = 112;
        const bx = (W - bw) * 0.5, by = (H - bh) * 0.5;
        drawRoundRect(bx, by, bw, bh, 18);
        g.fillStyle = 'rgba(242, 233, 228, 0.94)';
        g.fill();
        g.strokeStyle = '#c9ada7';
        g.lineWidth = 2;
        g.stroke();

        g.textAlign = 'center';
        g.fillStyle = '#4a4e69';
        g.font = '700 20px "PingFang SC", sans-serif';
        g.fillText(gameState === 'won' ? '全部神龛已点亮' : '神龛苏醒 · 境域通关', W * 0.5, by + 38);
        g.font = '13px "PingFang SC", sans-serif';
        g.fillStyle = '#6c6f8c';
        g.fillText(gameState === 'won' ? `最终得分 ${totalScore}` : `本境旋转 ${rotations} 次 · 即将前往下一境`, W * 0.5, by + 62);

        const btnW = 112, btnH = 30;
        const btnX = W * 0.5 - btnW * 0.5, btnY = by + 74;
        if (gameState === 'won') hitRects.replay = { x: btnX, y: btnY, w: btnW, h: btnH };
        else hitRects.next = { x: btnX, y: btnY, w: btnW, h: btnH };
        drawRoundRect(btnX, btnY, btnW, btnH, 15);
        g.fillStyle = '#4a4e69';
        g.fill();
        g.fillStyle = '#f2e9e4';
        g.font = '600 13px "PingFang SC", sans-serif';
        g.fillText(gameState === 'won' ? '重游花园' : '下一境 →', W * 0.5, btnY + 20);
      }
      g.restore();
    }

    function restart() {
      totalScore = 0;
      gameState = 'playing';
      ctx.reportState('playing');
      loadLevel(0);
    }

    restart();
    ctx.raf(render);

    return {
      restart,
      destroy() {},
    };
  },
};
