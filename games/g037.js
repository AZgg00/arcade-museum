// g037: 水彩泡泡龙 (Watercolor Bubble Pop)
// Style: 清新水彩画室 | Palette: ['#f8f4f0', '#ec4899', '#06b6d4']
export default {
  id: 'g037',
  mount(container, ctx) {
    const { clamp, lerp } = ctx.utils;
    const view = ctx.utils.createHiDPICanvas(container);
    const { canvas, ctx: c } = view;
    let W = view.w, H = view.h;

    const PIGMENTS = [
      { name: '玫瑰红', main: '#ec4899', edge: '#be185d', light: '#fce7f3', sym: '●' },
      { name: '湖水蓝', main: '#06b6d4', edge: '#0e7490', light: '#cffafe', sym: '◆' },
      { name: '琥珀黄', main: '#f59e0b', edge: '#b45309', light: '#fef3c7', sym: '▲' },
      { name: '翠芽绿', main: '#10b981', edge: '#047857', light: '#d1fae5', sym: '✦' },
      { name: '鸢尾紫', main: '#8b5cf6', edge: '#6d28d9', light: '#ede9fe', sym: '✿' },
      { name: '珊瑚橘', main: '#f97316', edge: '#c2410c', light: '#ffedd5', sym: '◐' },
    ];

    const COLS = 10;
    const MAX_ROWS = 13;
    const SQRT3_2 = Math.sqrt(3) / 2;

    // Layout metrics
    let bd = { x: 0, y: 0, w: 360, h: 520, r: 18, rowH: 31, shooterX: 180, shooterY: 480, dangerY: 420 };
    const computeLayout = () => {
      const padY = Math.max(16, H * 0.03);
      const padX = Math.max(16, W * 0.03);
      const availH = H - padY * 2;
      const availW = W - padX * 2;
      // Width is COLS * 2 * r; Height needs ~12.6 * rowH + shooter area (~3.6 * r)
      const rFromH = availH / (11.5 * SQRT3_2 * 2 + 4.4);
      const rFromW = availW / (COLS * 2 + 1.2);
      const r = clamp(Math.floor(Math.min(rFromH, rFromW)), 12, 28);
      const bw = COLS * 2 * r;
      const rowH = r * Math.sqrt(3);
      const bh = Math.round(11 * rowH + r * 4.4);
      const bx = Math.round((W - bw) / 2);
      const by = Math.round((H - bh) / 2);
      bd = {
        x: bx, y: by, w: bw, h: bh, r, rowH,
        shooterX: bx + bw / 2,
        shooterY: by + bh - r * 1.55,
        dangerY: by + 10.2 * rowH,
      };
    };

    // Grid state: grid[r][c] = colorIndex (0..5) or -1 (rainbow) or null
    let grid = [];
    let rowOffset = 0; // parity tracker so ceiling drops keep existing bubbles aligned
    let stage = 1;
    let score = 0;
    let state = 'playing'; // playing | stageclear | gameover
    let aimAngle = -Math.PI / 2;
    let keys = { left: false, right: false };
    let currentColor = 0;
    let nextColor = 1;
    let shotsCount = 0;
    let missCounter = 0;
    let missLimit = 6;
    let ceilingShake = 0;
    let bannerTimer = 0;
    let bannerText = '';

    let flying = null; // { x, y, vx, vy, color, trail: [] }
    let falling = []; // detached avalanche bubbles
    let splashes = []; // watercolor rings & droplets
    let floaters = [];

    const isOddRow = (r) => ((r + rowOffset) & 1) === 1;
    const rowCols = (r) => (isOddRow(r) ? COLS - 1 : COLS);

    const cellCenter = (r, col) => ({
      x: bd.x + bd.r + col * bd.r * 2 + (isOddRow(r) ? bd.r : 0),
      y: bd.y + bd.r + r * bd.rowH,
    });

    const getNeighbors = (r, col) => {
      const odd = isOddRow(r);
      const deltas = odd
        ? [[0, -1], [0, 1], [-1, 0], [-1, 1], [1, 0], [1, 1]]
        : [[0, -1], [0, 1], [-1, -1], [-1, 0], [1, -1], [1, 0]];
      const res = [];
      for (const [dr, dc] of deltas) {
        const nr = r + dr, nc = col + dc;
        if (nr >= 0 && nr < MAX_ROWS && nc >= 0 && nc < rowCols(nr)) {
          res.push([nr, nc]);
        }
      }
      return res;
    };

    const activeColorsOnBoard = () => {
      const set = new Set();
      for (let r = 0; r < MAX_ROWS; r++) {
        for (let col = 0; col < rowCols(r); col++) {
          const v = grid[r]?.[col];
          if (v !== null && v !== undefined && v >= 0) set.add(v);
        }
      }
      if (set.size === 0) {
        const n = Math.min(6, 3 + stage);
        for (let i = 0; i < n; i++) set.add(i);
      }
      return [...set];
    };

    const pickColor = () => {
      const pool = activeColorsOnBoard();
      return pool[Math.floor(Math.random() * pool.length)];
    };

    const spawnSplash = (x, y, colorIdx, count = 10, big = false) => {
      const col = colorIdx >= 0 ? PIGMENTS[colorIdx].main : '#ec4899';
      splashes.push({ type: 'ring', x, y, r: bd.r * 0.5, maxR: bd.r * (big ? 2.5 : 1.7), color: col, life: 0.42, maxLife: 0.42 });
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = (40 + Math.random() * (big ? 160 : 110));
        splashes.push({
          type: 'drop', x, y,
          vx: Math.cos(a) * spd, vy: Math.sin(a) * spd - 30,
          r: 2.5 + Math.random() * 4.5,
          color: colorIdx < 0 ? PIGMENTS[i % PIGMENTS.length].main : col,
          life: 0.45 + Math.random() * 0.35, maxLife: 0.8,
        });
      }
    };

    const addFloater = (x, y, text, color = '#be185d') => {
      floaters.push({ x, y, text, color, life: 1.05, maxLife: 1.05 });
    };

    const updateHud = () => {
      const remDrops = Math.max(0, missLimit - missCounter);
      ctx.setHudInfo(`第 ${stage} 画幅 | 得分 ${score} | 压顶倒计 ${'●'.repeat(remDrops)}${'○'.repeat(missCounter)} | 右键/S 换色`);
    };

    const initStage = (s) => {
      stage = s;
      rowOffset = 0;
      missCounter = 0;
      missLimit = Math.max(4, 7 - Math.floor((s - 1) / 2));
      flying = null;
      grid = Array.from({ length: MAX_ROWS }, (_, r) => Array(rowCols(r)).fill(null));
      const numColors = Math.min(6, 4 + Math.floor((s - 1) / 2));
      const initRows = Math.min(6, 4 + Math.floor(s / 2));
      const rng = ctx.utils.createSeededRng(1037 + s * 97);

      for (let r = 0; r < initRows; r++) {
        const cols = rowCols(r);
        for (let col = 0; col < cols; col++) {
          // Artistic curated clusters per stage
          let fill = true;
          if (s % 3 === 2 && (col === 0 || col === cols - 1) && r % 2 === 1) fill = false;
          if (s % 3 === 0 && Math.abs(col - (cols - 1) / 2) < (r - 2) * 0.6) fill = false;
          if (!fill) continue;
          // Slight clustering so patterns feel inviting and strategic
          if (col > 0 && grid[r][col - 1] !== null && rng() < 0.42) {
            grid[r][col] = grid[r][col - 1];
          } else if (r > 0 && col < rowCols(r - 1) && grid[r - 1][col] !== null && rng() < 0.25) {
            grid[r][col] = grid[r - 1][col];
          } else {
            grid[r][col] = Math.floor(rng() * numColors);
          }
        }
      }
      currentColor = pickColor();
      nextColor = pickColor();
      bannerText = `第 ${stage} 画幅 · 水彩泡泡`;
      bannerTimer = 1.5;
      updateHud();
    };

    const pushCeilingRow = () => {
      rowOffset++;
      const numColors = Math.min(6, 4 + Math.floor((stage - 1) / 2));
      const newTop = Array.from({ length: rowCols(0) }, () => Math.floor(Math.random() * numColors));
      grid.pop();
      grid.unshift(newTop);
      // Ensure every row matches its parity length
      for (let r = 0; r < MAX_ROWS; r++) {
        const need = rowCols(r);
        while (grid[r].length > need) grid[r].pop();
        while (grid[r].length < need) grid[r].push(null);
      }
      ceilingShake = 0.35;
      ctx.audio.sfx('drum');
      checkDanger();
    };

    const checkDanger = () => {
      for (let r = 0; r < MAX_ROWS; r++) {
        for (let col = 0; col < rowCols(r); col++) {
          if (grid[r][col] !== null) {
            const pos = cellCenter(r, col);
            if (pos.y + bd.r >= bd.dangerY) {
              state = 'gameover';
              ctx.reportState('gameover');
              ctx.audio.sfx('lose');
              return true;
            }
          }
        }
      }
      return false;
    };

    const isBoardEmpty = () => {
      for (let r = 0; r < MAX_ROWS; r++) {
        for (let col = 0; col < rowCols(r); col++) {
          if (grid[r][col] !== null) return false;
        }
      }
      return true;
    };

    const resolveSnap = (r, col, colorIdx) => {
      grid[r][col] = colorIdx;
      const toPop = new Set();

      const floodMatch = (startR, startC, targetColor) => {
        const q = [[startR, startC]];
        const vis = new Set([`${startR},${startC}`]);
        const group = [[startR, startC]];
        while (q.length) {
          const [cr, cc] = q.shift();
          for (const [nr, nc] of getNeighbors(cr, cc)) {
            const key = `${nr},${nc}`;
            if (vis.has(key)) continue;
            if (grid[nr][nc] === targetColor) {
              vis.add(key);
              q.push([nr, nc]);
              group.push([nr, nc]);
            }
          }
        }
        return group;
      };

      if (colorIdx === -1) {
        // Rainbow watercolor orb matches every neighboring color group of size >= 1 (total >= 2 + orb)
        toPop.add(`${r},${col}`);
        const adjColors = new Set();
        for (const [nr, nc] of getNeighbors(r, col)) {
          if (grid[nr][nc] !== null && grid[nr][nc] >= 0) adjColors.add(grid[nr][nc]);
        }
        for (const ac of adjColors) {
          for (const [nr, nc] of getNeighbors(r, col)) {
            if (grid[nr][nc] === ac) {
              const grp = floodMatch(nr, nc, ac);
              for (const [gr, gc] of grp) toPop.add(`${gr},${gc}`);
            }
          }
        }
      } else {
        const grp = floodMatch(r, col, colorIdx);
        if (grp.length >= 3) {
          for (const [gr, gc] of grp) toPop.add(`${gr},${gc}`);
        }
      }

      if (toPop.size > 0) {
        missCounter = 0;
        let popCount = 0;
        let sumX = 0, sumY = 0;
        for (const key of toPop) {
          const [pr, pc] = key.split(',').map(Number);
          const cIdx = grid[pr][pc];
          const pos = cellCenter(pr, pc);
          sumX += pos.x; sumY += pos.y;
          spawnSplash(pos.x, pos.y, cIdx, 8, false);
          grid[pr][pc] = null;
          popCount++;
        }
        const popPts = popCount * 40 + (popCount > 3 ? (popCount - 3) * 35 : 0);
        score += popPts;
        addFloater(sumX / popCount, sumY / popCount, `+${popPts}`, '#be185d');
        ctx.audio.sfx('score', 'guzheng');

        // Avalanche check: BFS from top row (r === 0) to find anchored bubbles
        const anchored = new Set();
        const q = [];
        for (let c0 = 0; c0 < rowCols(0); c0++) {
          if (grid[0][c0] !== null) {
            anchored.add(`0,${c0}`);
            q.push([0, c0]);
          }
        }
        while (q.length) {
          const [cr, cc] = q.shift();
          for (const [nr, nc] of getNeighbors(cr, cc)) {
            const key = `${nr},${nc}`;
            if (!anchored.has(key) && grid[nr][nc] !== null) {
              anchored.add(key);
              q.push([nr, nc]);
            }
          }
        }

        let dropCount = 0;
        let dropX = 0, dropY = 0;
        for (let rr = 0; rr < MAX_ROWS; rr++) {
          for (let cc = 0; cc < rowCols(rr); cc++) {
            if (grid[rr][cc] !== null && !anchored.has(`${rr},${cc}`)) {
              const pos = cellCenter(rr, cc);
              falling.push({
                x: pos.x, y: pos.y,
                vx: (Math.random() - 0.5) * 95,
                vy: -40 - Math.random() * 65,
                color: grid[rr][cc],
                rot: Math.random() * Math.PI * 2,
              });
              dropX += pos.x; dropY += pos.y;
              grid[rr][cc] = null;
              dropCount++;
            }
          }
        }

        if (dropCount > 0) {
          const bonus = Math.min(2400, dropCount * 100 + dropCount * dropCount * 15);
          score += bonus;
          addFloater(dropX / dropCount, dropY / dropCount - 12, `雪崩 ×${dropCount} +${bonus}`, '#0e7490');
          ctx.audio.sfx('bell');
        }
        ctx.reportScore(score);

        // Refresh next colors if their pigment was eliminated
        const avail = activeColorsOnBoard();
        if (currentColor >= 0 && !avail.includes(currentColor)) currentColor = pickColor();
        if (nextColor >= 0 && !avail.includes(nextColor)) nextColor = pickColor();

        if (isBoardEmpty()) {
          const clearBonus = 600 + stage * 200;
          score += clearBonus;
          ctx.reportScore(score);
          state = 'stageclear';
          bannerText = `画幅清空！+${clearBonus}`;
          bannerTimer = 1.65;
          ctx.audio.sfx('win');
        }
      } else {
        ctx.audio.sfx('click', 'paper');
        missCounter++;
        if (missCounter >= missLimit) {
          missCounter = 0;
          pushCeilingRow();
        } else {
          checkDanger();
        }
      }
      updateHud();
    };

    const snapFlyingBubble = (fx, fy, colorIdx) => {
      // Find closest empty valid cell that is either row 0 or adjacent to an occupied cell
      let best = null;
      let bestD = Infinity;
      const approxR = clamp(Math.round((fy - bd.y - bd.r) / bd.rowH), 0, MAX_ROWS - 1);
      for (let r = Math.max(0, approxR - 2); r <= Math.min(MAX_ROWS - 1, approxR + 2); r++) {
        for (let col = 0; col < rowCols(r); col++) {
          if (grid[r][col] !== null) continue;
          const anchored = r === 0 || getNeighbors(r, col).some(([nr, nc]) => grid[nr][nc] !== null);
          if (!anchored) continue;
          const pos = cellCenter(r, col);
          const d = Math.hypot(pos.x - fx, pos.y - fy);
          if (d < bestD) { bestD = d; best = [r, col]; }
        }
      }
      if (best) resolveSnap(best[0], best[1], colorIdx);
      else checkDanger();
    };

    const shoot = () => {
      if (state === 'gameover') { restart(); return; }
      if (state !== 'playing' || flying) return;
      const spd = Math.max(580, bd.r * 38);
      flying = {
        x: bd.shooterX,
        y: bd.shooterY,
        vx: Math.cos(aimAngle) * spd,
        vy: Math.sin(aimAngle) * spd,
        color: currentColor,
        trail: [],
      };
      shotsCount++;
      currentColor = nextColor;
      nextColor = (shotsCount % 11 === 10) ? -1 : pickColor();
      ctx.audio.playTone(460, 0.08, 'sine', 0.22, 680);
      updateHud();
    };

    const swapBubble = () => {
      if (state !== 'playing' || flying) return;
      const tmp = currentColor;
      currentColor = nextColor;
      nextColor = tmp;
      ctx.audio.sfx('click', 'paper');
    };

    // Aim trajectory preview with 1 wall bounce
    const computeAimPoints = () => {
      const pts = [{ x: bd.shooterX, y: bd.shooterY }];
      let x = bd.shooterX, y = bd.shooterY;
      let vx = Math.cos(aimAngle), vy = Math.sin(aimAngle);
      const step = bd.r * 0.45;
      let bounces = 0;
      for (let i = 0; i < 65; i++) {
        x += vx * step;
        y += vy * step;
        if (x - bd.r < bd.x) {
          x = bd.x + bd.r + (bd.x + bd.r - x);
          vx = -vx; bounces++;
          if (bounces > 1) break;
        } else if (x + bd.r > bd.x + bd.w) {
          x = bd.x + bd.w - bd.r - (x - (bd.x + bd.w - bd.r));
          vx = -vx; bounces++;
          if (bounces > 1) break;
        }
        pts.push({ x, y });
        if (y - bd.r <= bd.y) break;
        // Stop when near occupied bubble
        let hit = false;
        const approxR = clamp(Math.floor((y - bd.y) / bd.rowH), 0, MAX_ROWS - 1);
        for (let r = Math.max(0, approxR - 1); r <= Math.min(MAX_ROWS - 1, approxR + 1); r++) {
          for (let col = 0; col < rowCols(r); col++) {
            if (grid[r][col] === null) continue;
            const p = cellCenter(r, col);
            if (Math.hypot(p.x - x, p.y - y) < bd.r * 1.85) { hit = true; break; }
          }
          if (hit) break;
        }
        if (hit) break;
      }
      return pts;
    };

    // Events
    const updateAimFromPointer = (clientX, clientY) => {
      const rect = canvas.getBoundingClientRect();
      const px = clientX - rect.left;
      const py = clientY - rect.top;
      const dx = px - bd.shooterX;
      const dy = Math.min(-18, py - bd.shooterY);
      aimAngle = clamp(Math.atan2(dy, dx), -Math.PI + 0.16, -0.16);
    };

    const onPointerMove = (e) => updateAimFromPointer(e.clientX, e.clientY);
    const onPointerDown = (e) => {
      if (e.button === 2) { swapBubble(); return; }
      updateAimFromPointer(e.clientX, e.clientY);
      const rect = canvas.getBoundingClientRect();
      const px = e.clientX - rect.left, py = e.clientY - rect.top;
      // Clicking the ceramic next-bubble dish swaps bubbles
      const dishX = bd.shooterX - bd.r * 3.1, dishY = bd.shooterY + bd.r * 0.2;
      if (Math.hypot(px - dishX, py - dishY) < bd.r * 1.45) {
        swapBubble();
        return;
      }
      shoot();
    };
    const onContextMenu = (e) => { e.preventDefault(); };

    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('contextmenu', onContextMenu);
    ctx.addCleanup(() => {
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('contextmenu', onContextMenu);
    });

    ctx.onKey((e) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'Space', ' '].includes(e.key) || e.code === 'Space') {
        e.preventDefault();
      }
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = true;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = true;
      if (e.code === 'Space' || e.key === 'ArrowUp') shoot();
      if (e.key === 's' || e.key === 'S' || e.key === 'Shift') swapBubble();
    }, 'keydown');

    ctx.onKey((e) => {
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.right = false;
    }, 'keyup');

    ctx.onResize(() => {
      const sz = view.resize();
      W = sz.w; H = sz.h;
      computeLayout();
    });

    const restart = () => {
      score = 0;
      shotsCount = 0;
      state = 'playing';
      falling = [];
      splashes = [];
      floaters = [];
      aimAngle = -Math.PI / 2;
      ctx.reportScore(0);
      ctx.reportState('playing');
      initStage(1);
    };

    const update = (dt) => {
      if (ceilingShake > 0) ceilingShake = Math.max(0, ceilingShake - dt);
      if (bannerTimer > 0) {
        bannerTimer -= dt;
        if (bannerTimer <= 0 && state === 'stageclear') {
          state = 'playing';
          initStage(stage + 1);
        }
      }

      const keyDir = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
      if (keyDir !== 0 && state === 'playing') {
        aimAngle = clamp(aimAngle + keyDir * 1.65 * dt, -Math.PI + 0.16, -0.16);
      }

      // Flying bubble sub-stepped physics
      if (flying && state === 'playing') {
        const sub = 4;
        const sdt = dt / sub;
        flying.trail.push({ x: flying.x, y: flying.y });
        if (flying.trail.length > 9) flying.trail.shift();

        for (let s = 0; s < sub; s++) {
          flying.x += flying.vx * sdt;
          flying.y += flying.vy * sdt;
          if (flying.x - bd.r < bd.x) {
            flying.x = bd.x + bd.r;
            flying.vx = Math.abs(flying.vx);
            ctx.audio.playTone(520, 0.04, 'sine', 0.14);
          } else if (flying.x + bd.r > bd.x + bd.w) {
            flying.x = bd.x + bd.w - bd.r;
            flying.vx = -Math.abs(flying.vx);
            ctx.audio.playTone(520, 0.04, 'sine', 0.14);
          }

          let collided = flying.y - bd.r <= bd.y;
          if (!collided) {
            for (let r = 0; r < MAX_ROWS && !collided; r++) {
              for (let col = 0; col < rowCols(r); col++) {
                if (grid[r][col] === null) continue;
                const p = cellCenter(r, col);
                if (Math.hypot(p.x - flying.x, p.y - flying.y) <= bd.r * 1.88) {
                  collided = true;
                  break;
                }
              }
            }
          }
          if (collided) {
            const f = flying;
            flying = null;
            snapFlyingBubble(f.x, f.y, f.color);
            break;
          }
        }
      }

      // Falling avalanche bubbles
      for (let i = falling.length - 1; i >= 0; i--) {
        const f = falling[i];
        f.vy += 680 * dt;
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        if (f.y > bd.y + bd.h - bd.r * 0.5) {
          spawnSplash(f.x, bd.y + bd.h - bd.r * 0.5, f.color, 9, true);
          falling.splice(i, 1);
        }
      }

      // Splashes & floaters
      for (let i = splashes.length - 1; i >= 0; i--) {
        const sp = splashes[i];
        sp.life -= dt;
        if (sp.type === 'ring') {
          sp.r = lerp(sp.maxR, bd.r * 0.4, Math.max(0, sp.life / sp.maxLife));
        } else {
          sp.vy += 240 * dt;
          sp.x += sp.vx * dt;
          sp.y += sp.vy * dt;
        }
        if (sp.life <= 0) splashes.splice(i, 1);
      }
      for (let i = floaters.length - 1; i >= 0; i--) {
        const fl = floaters[i];
        fl.y -= 36 * dt;
        fl.life -= dt;
        if (fl.life <= 0) floaters.splice(i, 1);
      }
    };

    const drawWatercolorBubble = (x, y, r, colorIdx, t) => {
      c.save();
      c.translate(x, y);
      if (colorIdx === -1) {
        // Iridescent watercolor rainbow droplet
        const g = c.createRadialGradient(-r * 0.25, -r * 0.25, r * 0.1, 0, 0, r);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.45, `hsl(${(t * 120) % 360}, 85%, 70%)`);
        g.addColorStop(0.85, `hsl(${(t * 120 + 110) % 360}, 82%, 58%)`);
        g.addColorStop(1, '#ec4899');
        c.fillStyle = g;
        c.beginPath();
        c.arc(0, 0, r * 0.95, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = 'rgba(255,255,255,0.85)';
        c.lineWidth = 1.6;
        c.stroke();
        c.fillStyle = '#ffffff';
        c.font = `bold ${Math.round(r * 0.95)}px sans-serif`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText('★', 0, 1);
        c.restore();
        return;
      }

      const pig = PIGMENTS[colorIdx];
      // Soft wet-edge watercolor pigment wash (lighter center, richer ring edge)
      const grad = c.createRadialGradient(-r * 0.22, -r * 0.24, r * 0.1, 0, 0, r * 0.96);
      grad.addColorStop(0, pig.light);
      grad.addColorStop(0.55, pig.main);
      grad.addColorStop(0.88, pig.main);
      grad.addColorStop(1, pig.edge);
      c.fillStyle = grad;
      c.globalAlpha = 0.92;
      c.beginPath();
      c.arc(0, 0, r * 0.94, 0, Math.PI * 2);
      c.fill();

      // Watercolor edge granulation stroke
      c.globalAlpha = 0.55;
      c.strokeStyle = pig.edge;
      c.lineWidth = 1.6;
      c.stroke();

      // Paper-white gouache highlight dab
      c.globalAlpha = 0.72;
      c.fillStyle = '#fffaf5';
      c.beginPath();
      c.ellipse(-r * 0.32, -r * 0.34, r * 0.26, r * 0.15, -0.6, 0, Math.PI * 2);
      c.fill();

      // Subtle studio glyph for clarity
      c.globalAlpha = 0.42;
      c.fillStyle = '#ffffff';
      c.font = `${Math.round(r * 0.72)}px sans-serif`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(pig.sym, r * 0.05, r * 0.08);
      c.restore();
    };

    const draw = (t) => {
      // Cold-press watercolor paper backdrop
      c.fillStyle = '#f8f4f0';
      c.fillRect(0, 0, W, H);

      // Soft ambient wet-on-wet studio washes in corners
      const wash1 = c.createRadialGradient(W * 0.1, H * 0.12, 10, W * 0.1, H * 0.12, Math.max(W, H) * 0.42);
      wash1.addColorStop(0, 'rgba(236, 72, 153, 0.13)');
      wash1.addColorStop(1, 'rgba(236, 72, 153, 0)');
      c.fillStyle = wash1;
      c.fillRect(0, 0, W, H);

      const wash2 = c.createRadialGradient(W * 0.9, H * 0.85, 10, W * 0.9, H * 0.85, Math.max(W, H) * 0.46);
      wash2.addColorStop(0, 'rgba(6, 182, 212, 0.14)');
      wash2.addColorStop(1, 'rgba(6, 182, 212, 0)');
      c.fillStyle = wash2;
      c.fillRect(0, 0, W, H);

      // Studio paper canvas card
      const shakeX = ceilingShake > 0 ? Math.sin(t * 70) * 4 * (ceilingShake / 0.35) : 0;
      c.save();
      c.translate(shakeX, 0);

      // Soft paper card shadow
      c.fillStyle = 'rgba(120, 96, 80, 0.09)';
      c.beginPath();
      c.roundRect(bd.x - 6, bd.y - 4, bd.w + 16, bd.h + 14, 14);
      c.fill();

      // Main cold-press drawing sheet
      c.fillStyle = '#fdfbf8';
      c.beginPath();
      c.roundRect(bd.x - 4, bd.y - 4, bd.w + 8, bd.h + 8, 12);
      c.fill();
      c.strokeStyle = 'rgba(180, 155, 138, 0.42)';
      c.lineWidth = 1.5;
      c.stroke();

      // Wooden studio top ruler bar
      const rulerGrad = c.createLinearGradient(bd.x, bd.y - 8, bd.x, bd.y + 4);
      rulerGrad.addColorStop(0, '#d6b48e');
      rulerGrad.addColorStop(1, '#b68c63');
      c.fillStyle = rulerGrad;
      c.beginPath();
      c.roundRect(bd.x - 6, bd.y - 7, bd.w + 12, 9, 4);
      c.fill();

      // Danger watercolor line
      c.save();
      c.setLineDash([6, 6]);
      c.strokeStyle = 'rgba(236, 72, 153, 0.42)';
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(bd.x + 6, bd.dangerY);
      c.lineTo(bd.x + bd.w - 6, bd.dangerY);
      c.stroke();
      c.restore();

      // Aim dotted watercolor trajectory
      if (state === 'playing' && !flying) {
        const pts = computeAimPoints();
        const aimCol = currentColor >= 0 ? PIGMENTS[currentColor].main : '#ec4899';
        c.fillStyle = aimCol;
        for (let i = 2; i < pts.length; i += 2) {
          const alpha = clamp(0.65 - (i / pts.length) * 0.48, 0.14, 0.65);
          c.globalAlpha = alpha;
          c.beginPath();
          c.arc(pts[i].x, pts[i].y, 2.8, 0, Math.PI * 2);
          c.fill();
        }
        c.globalAlpha = 1;
      }

      // Grid bubbles
      for (let r = 0; r < MAX_ROWS; r++) {
        for (let col = 0; col < rowCols(r); col++) {
          const val = grid[r][col];
          if (val === null) continue;
          const p = cellCenter(r, col);
          drawWatercolorBubble(p.x, p.y, bd.r, val, t);
        }
      }

      // Flying bubble + soft paint trail
      if (flying) {
        const tCol = flying.color >= 0 ? PIGMENTS[flying.color].main : '#06b6d4';
        for (let i = 0; i < flying.trail.length; i++) {
          const tp = flying.trail[i];
          c.globalAlpha = ((i + 1) / flying.trail.length) * 0.25;
          c.fillStyle = tCol;
          c.beginPath();
          c.arc(tp.x, tp.y, bd.r * 0.55, 0, Math.PI * 2);
          c.fill();
        }
        c.globalAlpha = 1;
        drawWatercolorBubble(flying.x, flying.y, bd.r, flying.color, t);
      }

      // Falling avalanche bubbles
      for (const f of falling) {
        drawWatercolorBubble(f.x, f.y, bd.r, f.color, t);
      }

      // Watercolor splashes & rings
      for (const sp of splashes) {
        c.globalAlpha = clamp(sp.life / sp.maxLife, 0, 1) * 0.72;
        if (sp.type === 'ring') {
          c.strokeStyle = sp.color;
          c.lineWidth = 2.4;
          c.beginPath();
          c.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
          c.stroke();
        } else {
          c.fillStyle = sp.color;
          c.beginPath();
          c.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
          c.fill();
        }
      }
      c.globalAlpha = 1;

      // Paintbrush launcher
      c.save();
      c.translate(bd.shooterX, bd.shooterY);
      c.rotate(aimAngle + Math.PI / 2);
      // Wooden brush handle
      c.fillStyle = '#c2956e';
      c.beginPath();
      c.roundRect(-5, -bd.r * 1.15, 10, bd.r * 2.1, 4);
      c.fill();
      // Brass ferrule
      c.fillStyle = '#d97706';
      c.fillRect(-6, -bd.r * 1.45, 12, bd.r * 0.42);
      // Brush tip pointing toward aim
      c.fillStyle = currentColor >= 0 ? PIGMENTS[currentColor].main : '#06b6d4';
      c.beginPath();
      c.moveTo(-5, -bd.r * 1.45);
      c.quadraticCurveTo(0, -bd.r * 2.35, 5, -bd.r * 1.45);
      c.closePath();
      c.fill();
      c.restore();

      // Current bubble on palette pivot
      drawWatercolorBubble(bd.shooterX, bd.shooterY, bd.r * 0.96, currentColor, t);

      // Ceramic dish with Next bubble (clickable to swap)
      const dishX = bd.shooterX - bd.r * 3.1;
      const dishY = bd.shooterY + bd.r * 0.2;
      c.fillStyle = '#f3ece4';
      c.strokeStyle = '#d6c8ba';
      c.lineWidth = 1.6;
      c.beginPath();
      c.arc(dishX, dishY, bd.r * 1.12, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      drawWatercolorBubble(dishX, dishY, bd.r * 0.72, nextColor, t);
      c.fillStyle = '#8c7765';
      c.font = '11px "PingFang SC", sans-serif';
      c.textAlign = 'center';
      c.fillText('换色', dishX, dishY + bd.r * 1.5);

      // Miss-countdown ink drops on right side of shooter
      const pipBaseX = bd.shooterX + bd.r * 2.4;
      const pipY = bd.shooterY + bd.r * 0.2;
      for (let i = 0; i < missLimit; i++) {
        const filled = i < (missLimit - missCounter);
        c.fillStyle = filled ? '#06b6d4' : 'rgba(180, 160, 145, 0.32)';
        c.beginPath();
        c.arc(pipBaseX + i * 11, pipY, 3.8, 0, Math.PI * 2);
        c.fill();
      }
      c.fillStyle = '#8c7765';
      c.font = '11px "PingFang SC", sans-serif';
      c.textAlign = 'left';
      c.fillText('下压余量', pipBaseX - 2, pipY + bd.r * 1.45);

      // Floaters
      for (const fl of floaters) {
        c.globalAlpha = clamp(fl.life / fl.maxLife, 0, 1);
        c.fillStyle = fl.color;
        c.font = 'bold 15px "PingFang SC", sans-serif';
        c.textAlign = 'center';
        c.fillText(fl.text, fl.x, fl.y);
      }
      c.globalAlpha = 1;

      // Stage Banner
      if (bannerTimer > 0 && state !== 'gameover') {
        c.fillStyle = 'rgba(253, 251, 248, 0.92)';
        c.strokeStyle = '#06b6d4';
        c.lineWidth = 2;
        c.beginPath();
        c.roundRect(bd.x + bd.w * 0.14, bd.y + bd.h * 0.42, bd.w * 0.72, 56, 12);
        c.fill();
        c.stroke();
        c.fillStyle = '#be185d';
        c.font = 'bold 20px "PingFang SC", sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(bannerText, bd.x + bd.w / 2, bd.y + bd.h * 0.42 + 28);
      }

      // Game Over Watercolor Card
      if (state === 'gameover') {
        c.fillStyle = 'rgba(248, 244, 240, 0.88)';
        c.beginPath();
        c.roundRect(bd.x - 4, bd.y - 4, bd.w + 8, bd.h + 8, 12);
        c.fill();
        c.fillStyle = '#be185d';
        c.font = 'bold 28px "PingFang SC", sans-serif';
        c.textAlign = 'center';
        c.fillText('画幅溢满', bd.x + bd.w / 2, bd.y + bd.h * 0.41);
        c.fillStyle = '#334155';
        c.font = '17px "PingFang SC", sans-serif';
        c.fillText(`得分 ${score}  ·  第 ${stage} 画幅`, bd.x + bd.w / 2, bd.y + bd.h * 0.50);
        c.fillStyle = '#0e7490';
        c.font = '14px "PingFang SC", sans-serif';
        c.fillText(`最高纪录：${Math.max(score, ctx.getBestScore() || 0)}`, bd.x + bd.w / 2, bd.y + bd.h * 0.57);
        c.fillStyle = '#78716c';
        c.font = '13px "PingFang SC", sans-serif';
        c.fillText('点击或按空格开启新画纸', bd.x + bd.w / 2, bd.y + bd.h * 0.66);
      }

      c.restore();
    };

    computeLayout();
    restart();

    ctx.raf((dt, t) => {
      update(dt);
      draw(t);
    });

    return {
      restart,
      destroy() {},
    };
  },
};
