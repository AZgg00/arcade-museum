// g069 - 电路板供电师 (PCB Circuit Engineer)
// Visual Style: 绿金PCB电路板 (Green & Gold Solder-Mask PCB)
// Palette: ['#0c3b22', '#eab308', '#4ade80']

export default {
  id: 'g069',
  mount(container, ctx) {
    const { clamp, lerp, createHiDPICanvas } = ctx.utils;
    const FONT = '"JetBrains Mono", "SF Mono", "PingFang SC", monospace';

    container.style.position = 'relative';
    container.style.overflow = 'hidden';
    container.style.userSelect = 'none';
    container.style.touchAction = 'none';
    container.style.background = '#072415';

    const surface = createHiDPICanvas(container);
    const { canvas, ctx: g } = surface;
    let W = surface.w;
    let H = surface.h;

    // Direction bitmasks: N=1, E=2, S=4, W=8
    const DIRS = [
      { bit: 1, opp: 4, dr: -1, dc: 0 },
      { bit: 2, opp: 8, dr: 0, dc: 1 },
      { bit: 4, opp: 1, dr: 1, dc: 0 },
      { bit: 8, opp: 2, dr: 0, dc: -1 },
    ];

    const LEVELS = [
      { size: 5, name: '入门供电板 A1', parFactor: 1.45 },
      { size: 5, name: '双路稳压板 A2', parFactor: 1.4 },
      { size: 6, name: '主控核心板 B1', parFactor: 1.38 },
      { size: 6, name: '高频时钟板 B2', parFactor: 1.35 },
      { size: 7, name: '阵列驱动板 C1', parFactor: 1.32 },
      { size: 7, name: '电源分配板 C2', parFactor: 1.3 },
      { size: 8, name: '工业母板 D1', parFactor: 1.28 },
      { size: 9, name: '超算背板 E1', parFactor: 1.25 },
    ];

    function rotMask(mask, steps) {
      const s = ((steps % 4) + 4) % 4;
      let m = mask;
      for (let i = 0; i < s; i++) {
        m = ((m & 1) ? 2 : 0) | ((m & 2) ? 4 : 0) | ((m & 4) ? 8 : 0) | ((m & 8) ? 1 : 0);
      }
      return m;
    }

    // State
    let levelIdx = 0;
    let gridSize = 5;
    let tiles = []; // { r, c, baseMask, solRot, rot, visualAngle, isSource, isLed, powered, dist, locked, flash }
    let sourceR = 2;
    let sourceC = 2;
    let moves = 0;
    let parMoves = 10;
    let totalScore = 0;
    let poweredLeds = 0;
    let totalLeds = 0;
    let levelCleared = false;
    let clearTimer = 0;
    let cursor = { r: -1, c: -1 };
    let hintTile = null;
    let hintTimer = 0;
    let hintsUsed = 0;
    let sparks = [];
    let pulses = [];
    let surgeWave = 0;
    let boardRect = { x: 0, y: 0, size: 300, cell: 60 };
    let buttons = [];

    // Pre-generate subtle PCB weave pattern
    const weaveCanvas = document.createElement('canvas');
    weaveCanvas.width = 24;
    weaveCanvas.height = 24;
    const wg = weaveCanvas.getContext('2d');
    wg.fillStyle = '#0c3b22';
    wg.fillRect(0, 0, 24, 24);
    wg.strokeStyle = 'rgba(74, 222, 128, 0.045)';
    wg.lineWidth = 1;
    wg.beginPath();
    wg.moveTo(0, 12); wg.lineTo(24, 12);
    wg.moveTo(12, 0); wg.lineTo(12, 24);
    wg.stroke();
    wg.fillStyle = 'rgba(0,0,0,0.12)';
    wg.fillRect(0, 0, 12, 12);
    wg.fillRect(12, 12, 12, 12);
    let weavePattern = g.createPattern(weaveCanvas, 'repeat');

    function getTile(r, c) {
      if (r < 0 || r >= gridSize || c < 0 || c >= gridSize) return null;
      return tiles[r * gridSize + c];
    }

    function generateBoard(idx) {
      const cfg = LEVELS[Math.min(idx, LEVELS.length - 1)];
      gridSize = cfg.size;
      sourceR = Math.floor(gridSize / 2);
      sourceC = Math.floor(gridSize / 2);

      // Growing-tree spanning tree avoiding 4-way crosses so every tile is meaningful
      const deg = new Int8Array(gridSize * gridSize);
      const masks = new Int8Array(gridSize * gridSize);
      const visited = new Uint8Array(gridSize * gridSize);
      const id = (r, c) => r * gridSize + c;

      visited[id(sourceR, sourceC)] = 1;
      const frontier = [[sourceR, sourceC]];
      let visitedCount = 1;

      // Give center power source 2-4 outgoing trunks first
      const shuffledDirs = [...DIRS].sort(() => Math.random() - 0.5);
      const initBranches = Math.min(3 + (gridSize >= 7 ? 1 : 0), shuffledDirs.length);
      for (let i = 0; i < initBranches; i++) {
        const d = shuffledDirs[i];
        const nr = sourceR + d.dr;
        const nc = sourceC + d.dc;
        if (nr >= 0 && nr < gridSize && nc >= 0 && nc < gridSize) {
          masks[id(sourceR, sourceC)] |= d.bit;
          masks[id(nr, nc)] |= d.opp;
          deg[id(sourceR, sourceC)]++;
          deg[id(nr, nc)]++;
          visited[id(nr, nc)] = 1;
          visitedCount++;
          frontier.push([nr, nc]);
        }
      }

      while (visitedCount < gridSize * gridSize) {
        // Mix newest (70% winding paths) and random (30% branching)
        const pickIdx = Math.random() < 0.72 ? frontier.length - 1 : Math.floor(Math.random() * frontier.length);
        const [r, c] = frontier[pickIdx];
        const curId = id(r, c);

        // Gather unvisited neighbors
        const cand = [];
        for (const d of DIRS) {
          const nr = r + d.dr;
          const nc = c + d.dc;
          if (nr >= 0 && nr < gridSize && nc >= 0 && nc < gridSize && !visited[id(nr, nc)]) {
            // Prefer keeping non-source degree <= 3
            if (deg[curId] < 3 || (r === sourceR && c === sourceC)) {
              cand.push({ d, nr, nc });
            }
          }
        }

        if (cand.length === 0) {
          frontier.splice(pickIdx, 1);
          if (frontier.length === 0) {
            // Fallback: connect any remaining unvisited cell to an adjacent visited cell
            for (let rr = 0; rr < gridSize; rr++) {
              for (let cc = 0; cc < gridSize; cc++) {
                if (!visited[id(rr, cc)]) {
                  for (const d of DIRS) {
                    const vr = rr + d.dr;
                    const vc = cc + d.dc;
                    if (vr >= 0 && vr < gridSize && vc >= 0 && vc < gridSize && visited[id(vr, vc)]) {
                      masks[id(vr, vc)] |= d.opp;
                      masks[id(rr, cc)] |= d.bit;
                      deg[id(vr, vc)]++;
                      deg[id(rr, cc)]++;
                      visited[id(rr, cc)] = 1;
                      visitedCount++;
                      frontier.push([rr, cc]);
                      break;
                    }
                  }
                  if (visited[id(rr, cc)]) break;
                }
              }
              if (frontier.length) break;
            }
          }
          continue;
        }

        const chosen = cand[Math.floor(Math.random() * cand.length)];
        masks[curId] |= chosen.d.bit;
        masks[id(chosen.nr, chosen.nc)] |= chosen.d.opp;
        deg[curId]++;
        deg[id(chosen.nr, chosen.nc)]++;
        visited[id(chosen.nr, chosen.nc)] = 1;
        visitedCount++;
        frontier.push([chosen.nr, chosen.nc]);
      }

      // Build tile objects and scramble rotations
      tiles = [];
      let minRotations = 0;
      totalLeds = 0;

      for (let r = 0; r < gridSize; r++) {
        for (let c = 0; c < gridSize; c++) {
          const m = masks[id(r, c)];
          const isSource = r === sourceR && c === sourceC;
          const isLed = !isSource && deg[id(r, c)] === 1;
          if (isLed) totalLeds++;

          // Scramble: source is fixed (riveted IC), straight pipes have 2 unique orientations, others 4
          let scramble = 0;
          if (!isSource && m !== 15) {
            const isStraight = m === 5 || m === 10;
            if (isStraight) {
              scramble = Math.random() < 0.65 ? 1 : 0;
            } else {
              const rPick = Math.floor(Math.random() * 4);
              scramble = rPick;
            }
            if (scramble > 0) {
              minRotations += isStraight ? 1 : Math.min(scramble, 4 - scramble);
            }
          }

          tiles.push({
            r,
            c,
            solMask: m,
            rot: scramble, // extra rotation applied on top of solMask; 0 = solved
            visualAngle: scramble * (Math.PI / 2),
            isSource,
            isLed,
            powered: isSource,
            dist: isSource ? 0 : 99,
            flash: 0,
            locked: isSource,
          });
        }
      }

      // Guarantee puzzle does not start solved
      if (minRotations < 3) {
        for (const t of tiles) {
          if (!t.isSource && t.solMask !== 15 && t.rot === 0) {
            t.rot = 1;
            t.visualAngle = Math.PI / 2;
            minRotations++;
            if (minRotations >= 4) break;
          }
        }
      }

      moves = 0;
      hintsUsed = 0;
      parMoves = Math.max(4, Math.round(minRotations * cfg.parFactor));
      levelCleared = false;
      clearTimer = 0;
      hintTile = null;
      hintTimer = 0;
      pulses = [];
      sparks = [];
      surgeWave = 0;

      recomputePower(false);
      updateHud();
    }

    function currentMask(tile) {
      return rotMask(tile.solMask, tile.rot);
    }

    function recomputePower(withEffects = true) {
      const prevPowered = new Map();
      for (const t of tiles) {
        prevPowered.set(t, t.powered);
        t.powered = false;
        t.dist = 999;
      }

      const src = getTile(sourceR, sourceC);
      src.powered = true;
      src.dist = 0;
      const queue = [src];
      let head = 0;

      while (head < queue.length) {
        const cur = queue[head++];
        const cm = currentMask(cur);
        for (const d of DIRS) {
          if (!(cm & d.bit)) continue;
          const nb = getTile(cur.r + d.dr, cur.c + d.dc);
          if (!nb || nb.powered) continue;
          const nm = currentMask(nb);
          if (nm & d.opp) {
            nb.powered = true;
            nb.dist = cur.dist + 1;
            queue.push(nb);
          }
        }
      }

      poweredLeds = 0;
      let newlyLitLeds = 0;
      for (const t of tiles) {
        if (t.isLed && t.powered) {
          poweredLeds++;
          if (withEffects && !prevPowered.get(t)) {
            newlyLitLeds++;
            t.flash = 1;
            spawnSparks(t.r, t.c, '#4ade80', 10);
          }
        } else if (withEffects && t.powered && !prevPowered.get(t)) {
          t.flash = 0.6;
        }
      }

      if (withEffects && newlyLitLeds > 0) {
        const pitch = 440 + Math.min(poweredLeds, 14) * 42;
        ctx.audio.playTone(pitch, 0.14, 'triangle', 0.24, pitch * 1.12);
      }

      // Check victory: all LEDs powered
      if (!levelCleared && poweredLeds === totalLeds && totalLeds > 0) {
        levelCleared = true;
        clearTimer = 0;
        surgeWave = 0.01;
        const efficiency = Math.max(0, parMoves - moves) * 25;
        const hintPenalty = hintsUsed * 60;
        const gained = Math.max(100, (levelIdx + 1) * 180 + efficiency - hintPenalty);
        totalScore += gained;
        ctx.reportScore(totalScore);
        if (levelIdx >= LEVELS.length - 1) {
          ctx.reportState('won');
        }
        ctx.audio.sfx('win', 'retro');
        for (const t of tiles) {
          if (t.isLed) spawnSparks(t.r, t.c, '#eab308', 14);
        }
      }

      updateHud();
    }

    function spawnSparks(r, c, color, count) {
      const cx = boardRect.x + (c + 0.5) * boardRect.cell;
      const cy = boardRect.y + (r + 0.5) * boardRect.cell;
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 40 + Math.random() * 110;
        sparks.push({
          x: cx,
          y: cy,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          life: 0.35 + Math.random() * 0.35,
          maxLife: 0.7,
          color,
          r: 1.8 + Math.random() * 2.2,
        });
      }
    }

    function rotateTile(tile, dir = 1) {
      if (!tile || tile.locked || levelCleared) return;
      tile.rot = (tile.rot + dir + 4) % 4;
      moves++;
      hintTile = null;
      ctx.audio.playTone(dir > 0 ? 520 : 460, 0.04, 'square', 0.13, dir > 0 ? 640 : 390);
      spawnSparks(tile.r, tile.c, '#eab308', 4);
      recomputePower(true);
    }

    function triggerHint() {
      if (levelCleared) return;
      // Find a non-source tile whose current mask differs from solMask (preferring closer to powered nodes)
      const wrong = tiles.filter((t) => !t.locked && currentMask(t) !== t.solMask);
      if (wrong.length === 0) return;
      wrong.sort((a, b) => (a.powered === b.powered ? a.dist - b.dist : a.powered ? -1 : 1));
      const pick = wrong[0];
      pick.rot = 0;
      hintsUsed++;
      hintTile = pick;
      hintTimer = 1.6;
      ctx.audio.sfx('bell');
      spawnSparks(pick.r, pick.c, '#4ade80', 12);
      recomputePower(true);
    }

    function updateHud() {
      const cfg = LEVELS[Math.min(levelIdx, LEVELS.length - 1)];
      const tag = levelIdx >= LEVELS.length ? `无尽板 #${levelIdx + 1}` : cfg.name;
      ctx.setHudInfo(`关卡 ${levelIdx + 1} (${tag}) · LED ${poweredLeds}/${totalLeds} · 步数 ${moves}/${parMoves} · 分数 ${totalScore}`);
    }

    function computeLayout() {
      const topBar = 56;
      const botBar = 58;
      const pad = 22;
      const availW = W - pad * 2;
      const availH = H - topBar - botBar - pad * 2;
      const size = Math.max(180, Math.floor(Math.min(availW, availH)));
      const cell = size / gridSize;
      const x = Math.floor((W - size) / 2);
      const y = Math.floor(topBar + (H - topBar - botBar - size) / 2);
      boardRect = { x, y, size, cell };

      // Bottom buttons
      const bw = Math.min(116, Math.floor((W - 48) / 3) - 8);
      const bh = 34;
      const by = H - 46;
      const totalBW = bw * 3 + 20;
      const bx0 = Math.floor((W - totalBW) / 2);
      buttons = [
        { id: 'hint', label: '⚡ 自动校准', x: bx0, y: by, w: bw, h: bh },
        { id: 'reset', label: '↻ 重置本板', x: bx0 + bw + 10, y: by, w: bw, h: bh },
        { id: 'next', label: levelCleared ? '▶ 下一块板' : '⏭ 换一块板', x: bx0 + (bw + 10) * 2, y: by, w: bw, h: bh },
      ];
    }

    // Input handlers
    function getPos(e) {
      const rect = canvas.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    }

    function handlePointerDown(e) {
      e.preventDefault();
      const { x, y } = getPos(e);

      // Check bottom buttons
      for (const b of buttons) {
        if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
          if (b.id === 'hint') triggerHint();
          else if (b.id === 'reset') {
            ctx.audio.sfx('click', 'retro');
            generateBoard(levelIdx);
          } else if (b.id === 'next') {
            ctx.audio.sfx('click', 'retro');
            levelIdx++;
            generateBoard(levelIdx);
            computeLayout();
          }
          return;
        }
      }

      if (levelCleared) {
        levelIdx++;
        generateBoard(levelIdx);
        computeLayout();
        return;
      }

      const c = Math.floor((x - boardRect.x) / boardRect.cell);
      const r = Math.floor((y - boardRect.y) / boardRect.cell);
      const tile = getTile(r, c);
      if (tile) {
        cursor = { r, c };
        rotateTile(tile, e.button === 2 ? -1 : 1);
      }
    }

    function handlePointerMove(e) {
      const { x, y } = getPos(e);
      const c = Math.floor((x - boardRect.x) / boardRect.cell);
      const r = Math.floor((y - boardRect.y) / boardRect.cell);
      if (r >= 0 && r < gridSize && c >= 0 && c < gridSize) {
        cursor = { r, c };
      } else {
        cursor = { r: -1, c: -1 };
      }
    }

    const onContext = (e) => e.preventDefault();
    canvas.addEventListener('pointerdown', handlePointerDown);
    canvas.addEventListener('pointermove', handlePointerMove);
    canvas.addEventListener('contextmenu', onContext);
    ctx.addCleanup(() => {
      canvas.removeEventListener('pointerdown', handlePointerDown);
      canvas.removeEventListener('pointermove', handlePointerMove);
      canvas.removeEventListener('contextmenu', onContext);
    });

    ctx.onKey((e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', ' '].includes(e.key)) {
        e.preventDefault();
      }
      if (levelCleared && (e.key === ' ' || e.key === 'Enter')) {
        levelIdx++;
        generateBoard(levelIdx);
        computeLayout();
        return;
      }
      if (cursor.r < 0) cursor = { r: sourceR, c: sourceC };
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') cursor.r = (cursor.r - 1 + gridSize) % gridSize;
      else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') cursor.r = (cursor.r + 1) % gridSize;
      else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') cursor.c = (cursor.c - 1 + gridSize) % gridSize;
      else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') cursor.c = (cursor.c + 1) % gridSize;
      else if (e.key === ' ' || e.key === 'Enter') rotateTile(getTile(cursor.r, cursor.c), 1);
      else if (e.key === 'h' || e.key === 'H') triggerHint();
    });

    ctx.onResize(() => {
      const sz = surface.resize();
      W = sz.w;
      H = sz.h;
      weavePattern = g.createPattern(weaveCanvas, 'repeat');
      computeLayout();
    });

    // Spawn ambient electrical current pulses along powered paths
    let pulseSpawnAcc = 0;
    function spawnPulse() {
      const powered = tiles.filter((t) => t.powered && !t.isLed);
      if (!powered.length) return;
      const from = powered[Math.floor(Math.random() * powered.length)];
      const fm = currentMask(from);
      const nexts = [];
      for (const d of DIRS) {
        if (!(fm & d.bit)) continue;
        const nb = getTile(from.r + d.dr, from.c + d.dc);
        if (nb && nb.powered && nb.dist > from.dist && (currentMask(nb) & d.opp)) {
          nexts.push(nb);
        }
      }
      if (!nexts.length) return;
      const to = nexts[Math.floor(Math.random() * nexts.length)];
      pulses.push({ fromR: from.r, fromC: from.c, toR: to.r, toC: to.c, t: 0 });
    }

    // Drawing helpers
    function drawPCBFrame() {
      // Base green solder mask
      g.fillStyle = weavePattern || '#0c3b22';
      g.fillRect(0, 0, W, H);

      // Subtle radial depth lighting
      const grad = g.createRadialGradient(W * 0.5, H * 0.5, 40, W * 0.5, H * 0.5, Math.max(W, H) * 0.72);
      grad.addColorStop(0, 'rgba(20, 92, 52, 0.25)');
      grad.addColorStop(1, 'rgba(3, 18, 10, 0.65)');
      g.fillStyle = grad;
      g.fillRect(0, 0, W, H);

      // Outer PCB board bevel & brass mounting holes
      const pad = 10;
      const bx = boardRect.x - 14;
      const by = boardRect.y - 14;
      const bs = boardRect.size + 28;
      g.fillStyle = '#092e1a';
      g.strokeStyle = 'rgba(234, 179, 8, 0.55)';
      g.lineWidth = 2;
      g.beginPath();
      g.roundRect(bx, by, bs, bs, 10);
      g.fill();
      g.stroke();

      // Inner silkscreen dashed border
      g.strokeStyle = 'rgba(226, 245, 232, 0.28)';
      g.lineWidth = 1;
      g.setLineDash([4, 4]);
      g.strokeRect(boardRect.x - 4, boardRect.y - 4, boardRect.size + 8, boardRect.size + 8);
      g.setLineDash([]);

      // 4 gold-ringed mounting holes on board corners
      const corners = [
        [bx + 9, by + 9],
        [bx + bs - 9, by + 9],
        [bx + 9, by + bs - 9],
        [bx + bs - 9, by + bs - 9],
      ];
      for (const [cx, cy] of corners) {
        g.fillStyle = '#eab308';
        g.beginPath();
        g.arc(cx, cy, 5.5, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#04140b';
        g.beginPath();
        g.arc(cx, cy, 2.6, 0, Math.PI * 2);
        g.fill();
      }

      // Silkscreen row/col indices
      g.fillStyle = 'rgba(226, 245, 232, 0.52)';
      g.font = `600 10px ${FONT}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      for (let i = 0; i < gridSize; i++) {
        const px = boardRect.x + (i + 0.5) * boardRect.cell;
        const py = boardRect.y + (i + 0.5) * boardRect.cell;
        g.fillText(String.fromCharCode(65 + i), px, by - 7);
        g.fillText(String(i + 1), bx - 8, py);
      }

      // Silkscreen spec legend
      g.fillStyle = 'rgba(226, 245, 232, 0.35)';
      g.font = `600 9px ${FONT}`;
      g.textAlign = 'left';
      g.fillText(`PCB-069 // REV 4.${levelIdx + 1} // ENIG-GOLD`, bx, by + bs + 11);
      g.textAlign = 'right';
      g.fillText(`VCC +5.0V · ${gridSize}x${gridSize} MATRIX`, bx + bs, by + bs + 11);
    }

    function drawTile(t, now) {
      const cell = boardRect.cell;
      const cx = boardRect.x + (t.c + 0.5) * cell;
      const cy = boardRect.y + (t.r + 0.5) * cell;
      const half = cell * 0.5;

      // Subtle tile pad boundary
      g.strokeStyle = 'rgba(74, 222, 128, 0.09)';
      g.lineWidth = 1;
      g.strokeRect(boardRect.x + t.c * cell + 1, boardRect.y + t.r * cell + 1, cell - 2, cell - 2);

      // Hover or hint highlight
      if (cursor.r === t.r && cursor.c === t.c && !t.locked) {
        g.fillStyle = 'rgba(234, 179, 8, 0.12)';
        g.fillRect(boardRect.x + t.c * cell + 2, boardRect.y + t.r * cell + 2, cell - 4, cell - 4);
      }
      if (hintTile === t && hintTimer > 0) {
        g.strokeStyle = `rgba(74, 222, 128, ${clamp(hintTimer, 0, 1)})`;
        g.lineWidth = 2.5;
        g.strokeRect(boardRect.x + t.c * cell + 3, boardRect.y + t.r * cell + 3, cell - 6, cell - 6);
      }

      g.save();
      g.translate(cx, cy);
      g.rotate(t.visualAngle);

      const traceW = Math.max(4.5, cell * 0.16);
      const mask = t.solMask;

      // Copper trace outer dark border (solder mask relief)
      g.lineCap = 'round';
      g.strokeStyle = '#051a0f';
      g.lineWidth = traceW + 4;
      g.beginPath();
      if (mask & 1) { g.moveTo(0, 0); g.lineTo(0, -half); }
      if (mask & 2) { g.moveTo(0, 0); g.lineTo(half, 0); }
      if (mask & 4) { g.moveTo(0, 0); g.lineTo(0, half); }
      if (mask & 8) { g.moveTo(0, 0); g.lineTo(-half, 0); }
      g.stroke();

      // Main copper/gold trace
      const poweredColor = t.flash > 0 ? '#fef08a' : '#eab308';
      const unpoweredColor = '#2e6346';
      g.strokeStyle = t.powered ? poweredColor : unpoweredColor;
      g.lineWidth = traceW;
      if (t.powered) {
        g.shadowColor = 'rgba(234, 179, 8, 0.55)';
        g.shadowBlur = 8;
      }
      g.beginPath();
      if (mask & 1) { g.moveTo(0, 0); g.lineTo(0, -half); }
      if (mask & 2) { g.moveTo(0, 0); g.lineTo(half, 0); }
      if (mask & 4) { g.moveTo(0, 0); g.lineTo(0, half); }
      if (mask & 8) { g.moveTo(0, 0); g.lineTo(-half, 0); }
      g.stroke();
      g.shadowBlur = 0;

      // Center specular highlight along powered trace
      if (t.powered) {
        g.strokeStyle = 'rgba(254, 249, 195, 0.65)';
        g.lineWidth = Math.max(1.5, traceW * 0.28);
        g.beginPath();
        if (mask & 1) { g.moveTo(0, 0); g.lineTo(0, -half); }
        if (mask & 2) { g.moveTo(0, 0); g.lineTo(half, 0); }
        if (mask & 4) { g.moveTo(0, 0); g.lineTo(0, half); }
        if (mask & 8) { g.moveTo(0, 0); g.lineTo(-half, 0); }
        g.stroke();
      }

      // Solder via pad at center for normal tiles
      if (!t.isSource && !t.isLed) {
        g.fillStyle = t.powered ? '#facc15' : '#3d7757';
        g.beginPath();
        g.arc(0, 0, traceW * 0.72, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#082616';
        g.beginPath();
        g.arc(0, 0, traceW * 0.3, 0, Math.PI * 2);
        g.fill();
      }

      g.restore();

      // Draw upright components on top (Source Power IC / SMD LEDs)
      if (t.isSource) {
        const ic = cell * 0.56;
        // Gold pins around QFN chip
        g.fillStyle = '#eab308';
        for (let k = -1; k <= 1; k++) {
          const off = k * (ic * 0.28);
          g.fillRect(cx + off - 2, cy - ic * 0.5 - 4, 4, 4);
          g.fillRect(cx + off - 2, cy + ic * 0.5, 4, 4);
          g.fillRect(cx - ic * 0.5 - 4, cy + off - 2, 4, 4);
          g.fillRect(cx + ic * 0.5, cy + off - 2, 4, 4);
        }
        // Matte black IC body
        g.fillStyle = '#141a17';
        g.strokeStyle = '#eab308';
        g.lineWidth = 1.8;
        g.beginPath();
        g.roundRect(cx - ic * 0.5, cy - ic * 0.5, ic, ic, 4);
        g.fill();
        g.stroke();

        // Pulsing power core symbol
        const pulse = 0.75 + Math.sin(now * 5) * 0.25;
        g.fillStyle = `rgba(234, 179, 8, ${pulse})`;
        g.font = `700 ${Math.max(9, Math.floor(cell * 0.19))}px ${FONT}`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText('VCC', cx, cy + 0.5);
      } else if (t.isLed) {
        const lr = Math.max(7, cell * 0.21);
        // Gold SMD pads
        g.fillStyle = t.powered ? '#eab308' : '#537e66';
        g.fillRect(cx - lr * 1.25, cy - lr * 0.65, lr * 2.5, lr * 1.3);
        // Ceramic LED housing
        g.fillStyle = '#e5efe8';
        g.beginPath();
        g.roundRect(cx - lr * 0.95, cy - lr * 0.85, lr * 1.9, lr * 1.7, 3);
        g.fill();

        // Glowing green LED diode dome
        if (t.powered) {
          const glow = g.createRadialGradient(cx, cy, 1, cx, cy, lr * 2.2);
          glow.addColorStop(0, 'rgba(74, 222, 128, 0.95)');
          glow.addColorStop(0.45, 'rgba(74, 222, 128, 0.35)');
          glow.addColorStop(1, 'rgba(74, 222, 128, 0)');
          g.fillStyle = glow;
          g.beginPath();
          g.arc(cx, cy, lr * 2.2, 0, Math.PI * 2);
          g.fill();
        }
        g.fillStyle = t.powered ? '#4ade80' : '#18422b';
        g.beginPath();
        g.arc(cx, cy, lr * 0.66, 0, Math.PI * 2);
        g.fill();
        // Specular lens dot
        g.fillStyle = t.powered ? '#ffffff' : 'rgba(255,255,255,0.22)';
        g.beginPath();
        g.arc(cx - lr * 0.22, cy - lr * 0.22, lr * 0.2, 0, Math.PI * 2);
        g.fill();
      }
    }

    function drawTopAndBottomUI() {
      // Top PCB header strip
      g.fillStyle = 'rgba(5, 24, 14, 0.88)';
      g.fillRect(0, 0, W, 46);
      g.fillStyle = '#eab308';
      g.fillRect(0, 45, W, 1.5);

      const cfg = LEVELS[Math.min(levelIdx, LEVELS.length - 1)];
      g.font = `700 14px ${FONT}`;
      g.fillStyle = '#eab308';
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      g.fillText(`LV.${levelIdx + 1} ${levelIdx >= LEVELS.length ? '无尽超算板' : cfg.name}`, 14, 23);

      // LED progress meter
      g.textAlign = 'center';
      g.fillStyle = poweredLeds === totalLeds ? '#4ade80' : '#e2f5e8';
      g.fillText(`● LED ${poweredLeds}/${totalLeds}`, W * 0.52, 23);

      g.textAlign = 'right';
      g.fillStyle = moves <= parMoves ? '#4ade80' : '#facc15';
      g.fillText(`步数 ${moves}/${parMoves}  |  ${totalScore} 分`, W - 14, 23);

      // Bottom action buttons
      for (const b of buttons) {
        const highlight = b.id === 'next' && levelCleared;
        g.fillStyle = highlight ? '#eab308' : '#0b341e';
        g.strokeStyle = highlight ? '#fef08a' : '#eab308';
        g.lineWidth = highlight ? 2 : 1.2;
        g.beginPath();
        g.roundRect(b.x, b.y, b.w, b.h, 6);
        g.fill();
        g.stroke();

        g.fillStyle = highlight ? '#072415' : '#e2f5e8';
        g.font = `700 12px ${FONT}`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        const btnLabel = b.id === 'next' ? (levelCleared ? '▶ 下一块板' : '⏭ 换一块板') : b.label;
        g.fillText(btnLabel, b.x + b.w / 2, b.y + b.h / 2);
      }

      // Level cleared silkscreen banner
      if (levelCleared) {
        const bw = Math.min(320, W - 40);
        const bh = 86;
        const bx = (W - bw) / 2;
        const by = (H - bh) / 2;
        g.fillStyle = 'rgba(6, 28, 16, 0.94)';
        g.strokeStyle = '#4ade80';
        g.lineWidth = 2.5;
        g.beginPath();
        g.roundRect(bx, by, bw, bh, 10);
        g.fill();
        g.stroke();

        g.fillStyle = '#4ade80';
        g.font = `800 20px ${FONT}`;
        g.textAlign = 'center';
        g.fillText('⚡ 全板供电导通！', W / 2, by + 30);

        g.fillStyle = '#eab308';
        g.font = `600 13px ${FONT}`;
        const stars = moves <= parMoves && hintsUsed === 0 ? '★★★ 金牌布线' : moves <= parMoves + 4 ? '★★☆ 稳定通电' : '★☆☆ 成功导通';
        g.fillText(`${stars}  ·  点击任意处进入下一板`, W / 2, by + 60);
      }
    }

    // Main loop
    computeLayout();
    generateBoard(0);

    ctx.raf((dt, now) => {
      // Animate tile rotation smoothly via shortest angular path
      for (const t of tiles) {
        const target = t.rot * (Math.PI / 2);
        let diff = target - t.visualAngle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        t.visualAngle += diff * Math.min(1, dt * 18);
        if (Math.abs(diff) < 0.004) t.visualAngle = target;
        if (t.flash > 0) t.flash = Math.max(0, t.flash - dt * 3);
      }

      if (hintTimer > 0) hintTimer = Math.max(0, hintTimer - dt);
      if (levelCleared) clearTimer += dt;
      if (surgeWave > 0) {
        surgeWave += dt * 1.9;
        if (surgeWave > 1.6) surgeWave = 0;
      }

      // Current pulses
      pulseSpawnAcc += dt;
      if (pulseSpawnAcc > 0.14) {
        pulseSpawnAcc = 0;
        if (pulses.length < 24) spawnPulse();
      }
      for (let i = pulses.length - 1; i >= 0; i--) {
        pulses[i].t += dt * 2.4;
        if (pulses[i].t >= 1) pulses.splice(i, 1);
      }

      // Sparks
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vx *= 0.92;
        s.vy *= 0.92;
        s.life -= dt;
        if (s.life <= 0) sparks.splice(i, 1);
      }

      // Render
      drawPCBFrame();

      for (const t of tiles) drawTile(t, now);

      // Draw animated electric pulses along traces
      g.fillStyle = '#fef08a';
      for (const p of pulses) {
        const x = boardRect.x + (lerp(p.fromC, p.toC, p.t) + 0.5) * boardRect.cell;
        const y = boardRect.y + (lerp(p.fromR, p.toR, p.t) + 0.5) * boardRect.cell;
        g.beginPath();
        g.arc(x, y, 2.8, 0, Math.PI * 2);
        g.fill();
      }

      // Surge ring on board completion
      if (surgeWave > 0) {
        const cx = boardRect.x + (sourceC + 0.5) * boardRect.cell;
        const cy = boardRect.y + (sourceR + 0.5) * boardRect.cell;
        g.strokeStyle = `rgba(74, 222, 128, ${clamp(1 - surgeWave * 0.7, 0, 1)})`;
        g.lineWidth = 4;
        g.beginPath();
        g.arc(cx, cy, surgeWave * boardRect.size * 0.7, 0, Math.PI * 2);
        g.stroke();
      }

      // Sparks
      for (const s of sparks) {
        g.globalAlpha = clamp(s.life / s.maxLife, 0, 1);
        g.fillStyle = s.color;
        g.beginPath();
        g.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        g.fill();
      }
      g.globalAlpha = 1;

      drawTopAndBottomUI();
    });

    return {
      destroy() {},
      restart() {
        levelIdx = 0;
        totalScore = 0;
        generateBoard(0);
        computeLayout();
        ctx.reportState('playing');
      },
    };
  },
};
