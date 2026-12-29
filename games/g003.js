// g003 - 地心钻探手 (Pixel Core Driller)
// Visual Style: 8-bit FC红白像素 (8-bit Famicom Pixel Art)
// Palette: ['#1d1936', '#ff8a3d', '#ffe869']

export default {
  id: 'g003',
  mount(container, ctx) {
    const { clamp, lerp, createHiDPICanvas } = ctx.utils;

    container.style.position = 'relative';
    container.style.overflow = 'hidden';
    container.style.userSelect = 'none';
    container.style.background = '#1d1936';

    const surface = createHiDPICanvas(container, { pixelated: true });
    const { ctx: g } = surface;
    let W = surface.w;
    let H = surface.h;

    const FONT_PIXEL = '"Courier New", "SF Mono", "Menlo", monospace';

    const overlay = document.createElement('div');
    overlay.style.cssText = `
      position:absolute; inset:0; display:flex; align-items:center; justify-content:center;
      pointer-events:none; z-index:10; font-family:${FONT_PIXEL};
    `;
    container.appendChild(overlay);
    ctx.addCleanup(() => overlay.remove());

    // Constants
    const COLS = 9;
    const COLOR_PALETTES = [
      null,
      { main: '#ff5263', hi: '#ff96a0', lo: '#b52438' }, // 1 Coral Red
      { main: '#38b6ff', hi: '#8ce0ff', lo: '#1c6fb5' }, // 2 Sky Cyan
      { main: '#38d97c', hi: '#8ef5b8', lo: '#1d8a4b' }, // 3 Emerald
      { main: '#ffe869', hi: '#fff6b8', lo: '#c49b1d' }, // 4 Gold Yellow
      { main: '#b975ff', hi: '#dec0ff', lo: '#7037b5' }, // 5 Amethyst (deep strata)
    ];

    const BIOMES = [
      { minDepth: 0, name: '表土岩层', bg: '#1d1936', bg2: '#27214a', accent: '#ff8a3d' },
      { minDepth: 50, name: '水晶矿脉', bg: '#16243d', bg2: '#1f3459', accent: '#38b6ff' },
      { minDepth: 100, name: '灼热地幔', bg: '#301424', bg2: '#4a1d2e', accent: '#ff5263' },
      { minDepth: 160, name: '黄金地核', bg: '#2b1e10', bg2: '#422e16', accent: '#ffe869' },
    ];

    // Game State
    let state = 'ready'; // 'ready' | 'playing' | 'gameover'
    let grid = []; // grid[row][col]
    let score = 0;
    let bestScore = ctx.getBestScore() || 0;
    let lives = 3;
    let oxygen = 100;
    let maxDepth = 0;
    let chainCount = 0;
    let nextMilestone = 50;
    let cameraY = 0;
    let shake = 0;
    let airWarnTimer = 0;
    let deathReason = '';

    // Driller player state
    let player = {
      col: 4,
      row: 1,
      visX: 4,
      visY: 1,
      dirX: 0,
      dirY: 1, // facing direction: default down
      moveCooldown: 0,
      drillAnim: 0,
      fallVy: 0,
      invuln: 0,
      squashed: 0,
    };

    // Particles & floating texts
    let particles = [];
    let popups = [];

    const keysHeld = new Set();

    function getBiome(depth) {
      let b = BIOMES[0];
      for (const item of BIOMES) {
        if (depth >= item.minDepth) b = item;
      }
      return b;
    }

    function ensureRows(upToRow) {
      while (grid.length <= upToRow) {
        const r = grid.length;
        const rowArr = new Array(COLS).fill(null);
        if (r >= 2) {
          const numColors = r >= 55 ? 5 : 4;
          const airRow = r % 9 === 0 || (r > 6 && r % 13 === 0);
          const airCol = airRow ? 1 + Math.floor(Math.random() * (COLS - 2)) : -1;

          for (let c = 0; c < COLS; c++) {
            if (c === airCol) {
              rowArr[c] = { kind: 'air', state: 'idle', timer: 0, fallOffset: 0 };
              continue;
            }
            // Keep first starting row gentle
            const roll = Math.random();
            const boulderChance = r < 6 ? 0 : Math.min(0.11, 0.03 + r * 0.0005);
            const hardChance = r < 4 ? 0 : Math.min(0.12, 0.04 + r * 0.0004);

            if (roll < boulderChance) {
              rowArr[c] = { kind: 'boulder', state: 'idle', timer: 0, fallOffset: 0 };
            } else if (roll < boulderChance + hardChance) {
              rowArr[c] = { kind: 'hard', hp: 4, maxHp: 4, state: 'idle', timer: 0, fallOffset: 0 };
            } else {
              // Slight clustering tendency for fun chain-pops!
              let colorIdx = 1 + Math.floor(Math.random() * numColors);
              if (c > 0 && rowArr[c - 1] && rowArr[c - 1].kind === 'color' && Math.random() < 0.36) {
                colorIdx = rowArr[c - 1].colorIdx;
              } else if (r > 2 && grid[r - 1][c] && grid[r - 1][c].kind === 'color' && Math.random() < 0.32) {
                colorIdx = grid[r - 1][c].colorIdx;
              }
              rowArr[c] = { kind: 'color', colorIdx, state: 'idle', timer: 0, fallOffset: 0 };
            }
          }
        }
        grid.push(rowArr);
      }
    }

    function cellAt(c, r) {
      if (c < 0 || c >= COLS || r < 0) return { kind: 'wall' };
      ensureRows(r + 12);
      return grid[r][c];
    }

    function isSolid(cell) {
      return cell && cell.kind !== 'air';
    }

    function spawnBlockParticles(col, row, color, count = 8) {
      for (let i = 0; i < count; i++) {
        particles.push({
          x: col + 0.5 + (Math.random() - 0.5) * 0.5,
          y: row + 0.5 + (Math.random() - 0.5) * 0.5,
          vx: (Math.random() - 0.5) * 6.5,
          vy: -1.5 - Math.random() * 4.5,
          size: 3 + Math.floor(Math.random() * 4),
          color,
          life: 0.38 + Math.random() * 0.3,
          maxLife: 0.68,
        });
      }
    }

    function addPopup(col, row, text, color = '#ffe869') {
      popups.push({ x: col + 0.5, y: row + 0.2, text, color, life: 1.0, maxLife: 1.0 });
    }

    function updateHud() {
      const biome = getBiome(maxDepth);
      ctx.setHudInfo(`深度 ${maxDepth}m (${biome.name}) | 氧气 ${Math.ceil(oxygen)}% | 得分 ${score} | 生命 ${'♥'.repeat(lives)}`);
    }

    function showOverlay(mode) {
      overlay.innerHTML = '';
      if (mode === 'playing') {
        overlay.style.pointerEvents = 'none';
        return;
      }
      overlay.style.pointerEvents = 'auto';
      const box = document.createElement('div');
      box.style.cssText = `
        background: #1d1936;
        border: 4px solid #ffe869;
        box-shadow: 0 0 0 4px #1d1936, 0 0 0 8px #ff8a3d, 0 16px 40px rgba(0,0,0,0.65);
        padding: 24px 30px;
        text-align: center;
        color: #fff6e0;
        max-width: 430px;
        width: 88%;
      `;
      if (mode === 'ready') {
        box.innerHTML = `
          <div style="display:inline-block;background:#ff8a3d;color:#1d1936;padding:3px 10px;font-size:12px;font-weight:900;letter-spacing:2px;margin-bottom:10px;">8-BIT CORE EXPEDITION</div>
          <h2 style="margin:0 0 10px;font-size:30px;letter-spacing:3px;color:#ffe869;text-shadow:3px 3px 0 #ff5263;">地心钻探手</h2>
          <p style="margin:0 0 16px;font-size:13px;line-height:1.75;color:#dcd6f7;">
            向下钻穿彩色岩层，同色相连整片碎裂！<br/>
            及时抢夺 <span style="color:#38b6ff;font-weight:700;">O2 氧气瓶</span>，躲避悬空摇晃的<span style="color:#ff8a3d;font-weight:700;">坠落巨石与彩块</span>！
          </p>
          <div style="font-size:12px;background:rgba(255,255,255,0.08);padding:10px;margin-bottom:18px;line-height:1.8;color:#ffe869;">
            方向键 / WASD：移动、攀爬与转向<br/>
            空格键（或连按方向键）：钻掘前方/脚下岩块
          </div>
          <button style="
            background:#ff8a3d; color:#1d1936; border:3px solid #ffe869;
            padding:10px 30px; font-family:${FONT_PIXEL}; font-size:16px; font-weight:900;
            letter-spacing:2px; cursor:pointer; box-shadow:4px 4px 0 #0c0a18;
          ">▶ 开始钻探</button>
        `;
      } else {
        box.innerHTML = `
          <div style="display:inline-block;background:#ff5263;color:#fff;padding:3px 10px;font-size:12px;font-weight:900;letter-spacing:2px;margin-bottom:8px;">GAME OVER</div>
          <h2 style="margin:0 0 6px;font-size:28px;color:#ffe869;text-shadow:3px 3px 0 #b52438;">钻探中止</h2>
          <div style="font-size:13px;color:#ff96a0;margin-bottom:14px;">${deathReason || '氧气耗尽或被落石砸中'}</div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:10px 0 20px;padding:12px;background:#131026;border:2px solid #ff8a3d;">
            <div><div style="font-size:11px;color:#9c94c4;">本局得分</div><div style="font-size:24px;font-weight:900;color:#ffe869;">${score}</div></div>
            <div><div style="font-size:11px;color:#9c94c4;">最高纪录</div><div style="font-size:24px;font-weight:900;color:#ff8a3d;">${Math.max(score, bestScore)}</div></div>
            <div><div style="font-size:11px;color:#9c94c4;">最深到达</div><div style="font-size:17px;font-weight:700;color:#38b6ff;">-${maxDepth} m</div></div>
            <div><div style="font-size:11px;color:#9c94c4;">当前地层</div><div style="font-size:15px;font-weight:700;color:#38d97c;">${getBiome(maxDepth).name}</div></div>
          </div>
          <button style="
            background:#ffe869; color:#1d1936; border:3px solid #ff8a3d;
            padding:10px 30px; font-family:${FONT_PIXEL}; font-size:16px; font-weight:900;
            letter-spacing:2px; cursor:pointer; box-shadow:4px 4px 0 #0c0a18;
          ">↺ 重新钻探</button>
        `;
      }
      overlay.appendChild(box);
      const btn = box.querySelector('button');
      if (btn) {
        btn.addEventListener('click', () => {
          ctx.audio.sfx('click', 'retro');
          startGame();
        });
      }
    }

    function startGame() {
      state = 'playing';
      grid = [];
      ensureRows(32);
      score = 0;
      lives = 3;
      oxygen = 100;
      maxDepth = 0;
      chainCount = 0;
      nextMilestone = 50;
      cameraY = 0;
      shake = 0;
      deathReason = '';
      particles = [];
      popups = [];
      player = {
        col: Math.floor(COLS / 2),
        row: 1,
        visX: Math.floor(COLS / 2),
        visY: 1,
        dirX: 0,
        dirY: 1,
        moveCooldown: 0,
        drillAnim: 0,
        fallVy: 0,
        invuln: 1.0,
        squashed: 0,
      };
      showOverlay('playing');
      ctx.reportScore(0);
      ctx.reportState('playing');
      updateHud();
    }

    // Flood fill same-color idle blocks
    function getColorCluster(startC, startR, allowFalling = false) {
      const start = cellAt(startC, startR);
      if (!start || start.kind !== 'color') return [];
      const targetColor = start.colorIdx;
      const visited = new Set();
      const stack = [[startC, startR]];
      const result = [];
      while (stack.length) {
        const [c, r] = stack.pop();
        const key = `${c},${r}`;
        if (visited.has(key)) continue;
        visited.add(key);
        const cell = cellAt(c, r);
        if (!cell || cell.kind !== 'color' || cell.colorIdx !== targetColor) continue;
        if (!allowFalling && cell.state === 'falling') continue;
        result.push([c, r]);
        stack.push([c + 1, r], [c - 1, r], [c, r + 1], [c, r - 1]);
      }
      return result;
    }

    function popColorCluster(c, r, isChain = false) {
      const cluster = getColorCluster(c, r, false);
      if (cluster.length === 0) return 0;
      const colorIdx = grid[r][c].colorIdx;
      const pal = COLOR_PALETTES[colorIdx];
      for (const [cc, rr] of cluster) {
        grid[rr][cc] = null;
        spawnBlockParticles(cc, rr, pal.main, 6);
      }
      const mult = isChain ? Math.min(5, chainCount + 1) : 1;
      const pts = cluster.length * 10 * mult;
      score += pts;
      ctx.reportScore(score);
      if (isChain) {
        chainCount++;
        addPopup(c, r, `连锁 x${chainCount} +${pts}`, '#ffe869');
        ctx.audio.sfx('coin', 'retro');
      } else if (cluster.length >= 4) {
        addPopup(c, r, `+${pts}`, pal.hi);
        ctx.audio.sfx('score', 'retro');
      } else {
        ctx.audio.playTone(300 + cluster.length * 40, 0.07, 'square', 0.16, 170);
      }
      shake = Math.max(shake, Math.min(8, 2 + cluster.length * 0.5));
      return cluster.length;
    }

    function drillCell(tc, tr) {
      if (tc < 0 || tc >= COLS || tr < 2) return false;
      ensureRows(tr + 12);
      const cell = grid[tr][tc];
      if (!cell || cell.kind === 'air') return false;
      player.drillAnim = 0.14;

      if (cell.kind === 'boulder') {
        // Metallic clink — indestructible!
        ctx.audio.playTone(920, 0.05, 'triangle', 0.18, 620);
        spawnBlockParticles(tc, tr, '#c6d1e3', 4);
        addPopup(tc, tr, '坚硬巨石!', '#b8c4d9');
        shake = Math.max(shake, 3);
        return true;
      }

      if (cell.kind === 'hard') {
        cell.hp--;
        spawnBlockParticles(tc, tr, '#c48a5a', 5);
        ctx.audio.playTone(180 + (cell.maxHp - cell.hp) * 45, 0.06, 'sawtooth', 0.18, 110);
        if (cell.hp <= 0) {
          grid[tr][tc] = null;
          oxygen = Math.max(0, oxygen - 10);
          score += 60;
          ctx.reportScore(score);
          spawnBlockParticles(tc, tr, '#ff8a3d', 12);
          addPopup(tc, tr, '硬岩击碎 +60', '#ff8a3d');
          shake = Math.max(shake, 6);
        }
        return true;
      }

      if (cell.kind === 'color') {
        chainCount = 0;
        popColorCluster(tc, tr, false);
        return true;
      }
      return false;
    }

    function hurtPlayer(reason) {
      if (player.invuln > 0 || state !== 'playing') return;
      lives--;
      shake = 12;
      ctx.audio.sfx('explosion', 'retro');
      spawnBlockParticles(player.col, player.row, '#ff5263', 16);

      if (lives <= 0) {
        deathReason = reason;
        state = 'gameover';
        if (score > bestScore) bestScore = score;
        ctx.reportScore(score);
        ctx.reportState('gameover');
        updateHud();
        showOverlay('gameover');
        return;
      }

      // Rescue clear around player & replenish oxygen
      for (let dr = -2; dr <= 0; dr++) {
        const rr = player.row + dr;
        if (rr >= 2 && grid[rr]) {
          grid[rr][player.col] = null;
        }
      }
      oxygen = Math.max(oxygen, 70);
      player.invuln = 2.4;
      player.squashed = 0.35;
      addPopup(player.col, player.row - 0.5, `${reason}! -1♥`, '#ff5263');
      updateHud();
    }

    function collectAirIfPresent() {
      const c = cellAt(player.col, player.row);
      if (c && c.kind === 'air') {
        grid[player.row][player.col] = null;
        oxygen = Math.min(100, oxygen + 25);
        score += 100;
        ctx.reportScore(score);
        spawnBlockParticles(player.col, player.row, '#38b6ff', 12);
        addPopup(player.col, player.row, 'O2 +25%  +100', '#8ce0ff');
        ctx.audio.sfx('coin', 'retro');
        updateHud();
      }
    }

    function tryMoveOrAct(dx, dy, fromSpace = false) {
      if (state !== 'playing' || player.squashed > 0) return;

      if (fromSpace) {
        drillCell(player.col + player.dirX, player.row + player.dirY);
        return;
      }

      const prevDirX = player.dirX;
      const prevDirY = player.dirY;
      player.dirX = dx;
      player.dirY = dy;

      const nc = player.col + dx;
      const nr = player.row + dy;

      // Down direction: drill if standing on block
      if (dy > 0) {
        const below = cellAt(player.col, player.row + 1);
        if (isSolid(below)) {
          drillCell(player.col, player.row + 1);
          player.moveCooldown = 0.13;
        }
        return;
      }

      // Up direction: drill overhead block if pressing up again
      if (dy < 0) {
        const above = cellAt(player.col, player.row - 1);
        if (isSolid(above) && prevDirY < 0) {
          drillCell(player.col, player.row - 1);
          player.moveCooldown = 0.15;
        }
        return;
      }

      // Horizontal move / step-climb / side-drill
      if (dx !== 0) {
        if (nc < 0 || nc >= COLS) return;
        const target = cellAt(nc, player.row);
        if (!isSolid(target)) {
          player.col = nc;
          player.moveCooldown = 0.11;
          collectAirIfPresent();
          ctx.audio.playTone(210, 0.03, 'square', 0.06, 260);
          return;
        }
        // Check 1-block ledge climb (if target is solid, cell above target is free, and cell above player is free)
        const aboveTarget = cellAt(nc, player.row - 1);
        const abovePlayer = cellAt(player.col, player.row - 1);
        if (!isSolid(aboveTarget) && !isSolid(abovePlayer) && (target.kind === 'boulder' || keysHeld.has('ArrowUp') || keysHeld.has('KeyW'))) {
          player.col = nc;
          player.row -= 1;
          player.moveCooldown = 0.15;
          collectAirIfPresent();
          ctx.audio.sfx('jump', 'retro');
          return;
        }
        // Otherwise if already facing that direction, drill the side block!
        if (prevDirX === dx) {
          drillCell(nc, player.row);
          player.moveCooldown = 0.14;
        } else {
          player.moveCooldown = 0.08;
        }
      }
    }

    // Update falling blocks physics
    function updateBlockGravity(dt) {
      const topCheck = Math.max(2, Math.floor(player.row) - 12);
      const botCheck = Math.floor(player.row) + 14;
      ensureRows(botCheck + 10);

      // Step 1: Identify unsupported idle blocks/clusters (bottom-to-top)
      const visited = new Set();
      for (let r = botCheck; r >= topCheck; r--) {
        for (let c = 0; c < COLS; c++) {
          const cell = grid[r][c];
          if (!cell || cell.kind === 'air' || cell.state === 'falling') continue;
          const key = `${c},${r}`;
          if (visited.has(key)) continue;

          if (cell.kind === 'color') {
            const cluster = getColorCluster(c, r, false);
            for (const [cc, rr] of cluster) visited.add(`${cc},${rr}`);
            const clusterSet = new Set(cluster.map(([cc, rr]) => `${cc},${rr}`));
            let supported = false;
            for (const [cc, rr] of cluster) {
              const below = cellAt(cc, rr + 1);
              if (below && below.kind !== 'air' && below.state !== 'falling' && !clusterSet.has(`${cc},${rr + 1}`)) {
                supported = true;
                break;
              }
            }
            if (!supported) {
              for (const [cc, rr] of cluster) {
                const b = grid[rr][cc];
                if (b.state === 'idle') {
                  b.state = 'wobble';
                  b.timer = 0.62;
                }
              }
            } else {
              for (const [cc, rr] of cluster) {
                const b = grid[rr][cc];
                if (b.state === 'wobble') {
                  b.state = 'idle';
                  b.timer = 0;
                }
              }
            }
          } else {
            visited.add(key);
            const below = cellAt(c, r + 1);
            const supported = below && below.kind !== 'air' && below.state !== 'falling';
            if (!supported) {
              if (cell.state === 'idle') {
                cell.state = 'wobble';
                cell.timer = cell.kind === 'boulder' ? 0.55 : 0.62;
              }
            } else if (cell.state === 'wobble') {
              cell.state = 'idle';
              cell.timer = 0;
            }
          }
        }
      }

      // Step 2: Tick wobble timers & advance falling blocks (bottom-to-top)
      const landedColors = [];
      for (let r = botCheck; r >= topCheck; r--) {
        for (let c = 0; c < COLS; c++) {
          const cell = grid[r][c];
          if (!cell || cell.kind === 'air') continue;

          if (cell.state === 'wobble') {
            cell.timer -= dt;
            if (cell.timer <= 0) {
              cell.state = 'falling';
              cell.fallOffset = 0;
            }
          } else if (cell.state === 'falling') {
            cell.fallOffset += dt * 9.5;
            if (cell.fallOffset >= 1) {
              const below = cellAt(c, r + 1);
              if (!below || below.kind === 'air') {
                // Move block down 1 cell
                grid[r + 1][c] = cell;
                grid[r][c] = null;
                cell.fallOffset -= 1;

                // Check crushing player
                if (c === player.col && r + 1 === player.row) {
                  hurtPlayer('被落石砸中');
                }
              } else {
                // Landed!
                cell.state = 'idle';
                cell.fallOffset = 0;
                cell.timer = 0;
                if (cell.kind === 'boulder') {
                  ctx.audio.playTone(95, 0.08, 'triangle', 0.22, 48);
                  shake = Math.max(shake, 3);
                } else if (cell.kind === 'color') {
                  landedColors.push([c, r]);
                }
              }
            }
          }
        }
      }

      // Step 3: Check 4+ color auto-chain pops for landed color blocks
      for (const [lc, lr] of landedColors) {
        const cell = grid[lr]?.[lc];
        if (!cell || cell.kind !== 'color' || cell.state !== 'idle') continue;
        const cluster = getColorCluster(lc, lr, false);
        if (cluster.length >= 4) {
          popColorCluster(lc, lr, true);
        }
      }
    }

    // Input Listeners
    ctx.onKey((e) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if (!keysHeld.has(e.code)) {
        keysHeld.add(e.code);
        if (state !== 'playing' && (e.code === 'Space' || e.code === 'Enter')) {
          ctx.audio.sfx('click', 'retro');
          startGame();
          return;
        }
        if (state === 'playing') {
          if (e.code === 'Space' || e.code === 'KeyJ') tryMoveOrAct(0, 0, true);
          else if (e.code === 'ArrowLeft' || e.code === 'KeyA') tryMoveOrAct(-1, 0);
          else if (e.code === 'ArrowRight' || e.code === 'KeyD') tryMoveOrAct(1, 0);
          else if (e.code === 'ArrowDown' || e.code === 'KeyS') tryMoveOrAct(0, 1);
          else if (e.code === 'ArrowUp' || e.code === 'KeyW') tryMoveOrAct(0, -1);
        }
      }
    }, 'keydown');

    ctx.onKey((e) => {
      keysHeld.delete(e.code);
    }, 'keyup');

    ctx.onResize(() => {
      const s = surface.resize();
      W = s.w;
      H = s.h;
    });

    // Pixel Art Drawing Helpers
    function drawPixelBlock(x, y, size, cell, c, r, time) {
      const s = Math.floor(size);
      const wobbleX = cell.state === 'wobble' ? Math.sin(time * 55) * 2.5 : 0;
      const drawX = Math.floor(x + wobbleX);
      const drawY = Math.floor(y + (cell.state === 'falling' ? cell.fallOffset * size : 0));

      if (cell.kind === 'air') {
        // Gleaming O2 Capsule
        const bob = Math.sin(time * 6 + c) * 2.5;
        const cx = drawX + s * 0.5;
        const cy = drawY + s * 0.5 + bob;
        const rw = s * 0.62;
        const rh = s * 0.72;
        g.fillStyle = '#1d1936';
        g.fillRect(cx - rw / 2 - 2, cy - rh / 2 - 2, rw + 4, rh + 4);
        g.fillStyle = '#38b6ff';
        g.fillRect(cx - rw / 2, cy - rh / 2, rw, rh);
        g.fillStyle = '#b5eeff';
        g.fillRect(cx - rw / 2 + 3, cy - rh / 2 + 3, rw * 0.28, rh - 6);
        g.fillStyle = '#ffe869';
        g.fillRect(cx - rw * 0.3, cy - rh / 2 - 4, rw * 0.6, 4);
        g.fillStyle = '#1d1936';
        g.font = `900 ${Math.max(10, Math.floor(s * 0.32))}px ${FONT_PIXEL}`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText('O2', cx, cy + 1);
        return;
      }

      if (cell.kind === 'boulder') {
        // Heavy Steel/Iron Pixel Boulder
        g.fillStyle = '#475066';
        g.fillRect(drawX + 1, drawY + 1, s - 2, s - 2);
        g.fillStyle = '#7e8ba6';
        g.fillRect(drawX + 3, drawY + 3, s - 6, s - 6);
        g.fillStyle = '#b9c6de';
        g.fillRect(drawX + 4, drawY + 4, s - 10, 4);
        g.fillRect(drawX + 4, drawY + 4, 4, s - 10);
        // Rivets
        g.fillStyle = '#262b38';
        const m = 6;
        g.fillRect(drawX + m, drawY + m, 3, 3);
        g.fillRect(drawX + s - m - 3, drawY + m, 3, 3);
        g.fillRect(drawX + m, drawY + s - m - 3, 3, 3);
        g.fillRect(drawX + s - m - 3, drawY + s - m - 3, 3, 3);
        // Warning flash if wobbling
        if (cell.state === 'wobble' && Math.floor(time * 20) % 2 === 0) {
          g.strokeStyle = '#ff5263';
          g.lineWidth = 2;
          g.strokeRect(drawX + 2, drawY + 2, s - 4, s - 4);
        }
        return;
      }

      if (cell.kind === 'hard') {
        // Cracked X-Block
        g.fillStyle = '#5c3822';
        g.fillRect(drawX + 1, drawY + 1, s - 2, s - 2);
        g.fillStyle = '#8d5b3e';
        g.fillRect(drawX + 3, drawY + 3, s - 6, s - 6);
        g.strokeStyle = '#c48a5a';
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(drawX + 7, drawY + 7); g.lineTo(drawX + s - 7, drawY + s - 7);
        g.moveTo(drawX + s - 7, drawY + 7); g.lineTo(drawX + 7, drawY + s - 7);
        g.stroke();
        // Damage cracks
        if (cell.hp < cell.maxHp) {
          g.strokeStyle = '#1d1936';
          g.lineWidth = 2;
          const cracks = cell.maxHp - cell.hp;
          g.beginPath();
          for (let k = 0; k < cracks; k++) {
            g.moveTo(drawX + s * 0.5, drawY + s * 0.5);
            g.lineTo(drawX + (k % 2 === 0 ? 4 : s - 4), drawY + (k < 2 ? 4 : s - 4));
          }
          g.stroke();
        }
        return;
      }

      if (cell.kind === 'color') {
        const pal = COLOR_PALETTES[cell.colorIdx];
        const sameL = c > 0 && grid[r][c - 1]?.kind === 'color' && grid[r][c - 1].colorIdx === cell.colorIdx && grid[r][c - 1].state === cell.state;
        const sameR = c < COLS - 1 && grid[r][c + 1]?.kind === 'color' && grid[r][c + 1].colorIdx === cell.colorIdx && grid[r][c + 1].state === cell.state;
        const sameU = r > 0 && grid[r - 1]?.[c]?.kind === 'color' && grid[r - 1][c].colorIdx === cell.colorIdx && grid[r - 1][c].state === cell.state;
        const sameD = grid[r + 1]?.[c]?.kind === 'color' && grid[r + 1][c].colorIdx === cell.colorIdx && grid[r + 1][c].state === cell.state;

        g.fillStyle = pal.main;
        g.fillRect(drawX, drawY, s, s);

        // Connected pixel bevels
        const b = Math.max(2, Math.floor(s * 0.1));
        g.fillStyle = pal.hi;
        if (!sameU) g.fillRect(drawX, drawY, s, b);
        if (!sameL) g.fillRect(drawX, drawY, b, s);

        g.fillStyle = pal.lo;
        if (!sameD) g.fillRect(drawX, drawY + s - b, s, b);
        if (!sameR) g.fillRect(drawX + s - b, drawY, b, s);

        // Subtle pixel shine dot
        g.fillStyle = 'rgba(255,255,255,0.28)';
        g.fillRect(drawX + b + 3, drawY + b + 3, 4, 4);

        if (cell.state === 'wobble' && Math.floor(time * 22) % 2 === 0) {
          g.fillStyle = 'rgba(255,255,255,0.35)';
          g.fillRect(drawX + 2, drawY + 2, s - 4, s - 4);
        }
      }
    }

    function drawDriller(px, py, size, time) {
      if (player.invuln > 0 && Math.floor(time * 18) % 2 === 0) return;
      const s = Math.floor(size);
      const cx = Math.floor(px + s * 0.5);
      const cy = Math.floor(py + s * 0.5);

      g.save();
      g.translate(cx, cy);

      // Squash feedback
      if (player.squashed > 0) g.scale(1.3, 0.5);

      // Suit body (vibrant FC orange-pink suit)
      g.fillStyle = '#ff8a3d';
      g.fillRect(-s * 0.28, -s * 0.08, s * 0.56, s * 0.42);
      // Boots
      g.fillStyle = '#2a2252';
      g.fillRect(-s * 0.28, s * 0.28, s * 0.22, s * 0.16);
      g.fillRect(s * 0.06, s * 0.28, s * 0.22, s * 0.16);

      // Helmet (yellow/white)
      g.fillStyle = '#ffe869';
      g.fillRect(-s * 0.32, -s * 0.42, s * 0.64, s * 0.38);
      // Visor face
      g.fillStyle = '#1d1936';
      const faceShift = player.dirX * 3;
      g.fillRect(-s * 0.2 + faceShift, -s * 0.32, s * 0.4, s * 0.22);
      // Eyes
      g.fillStyle = oxygen < 28 ? '#ff5263' : '#fff6e0';
      g.fillRect(-s * 0.12 + faceShift, -s * 0.26, 4, 5);
      g.fillRect(s * 0.06 + faceShift, -s * 0.26, 4, 5);
      // Headlamp
      g.fillStyle = '#8ce0ff';
      g.fillRect(-4 + faceShift, -s * 0.45, 8, 5);

      // Spinning Drill Bit in facing direction
      const spin = Math.floor(time * 28) % 2 === 0 ? 1 : -1;
      const thrust = player.drillAnim > 0 ? 5 : 0;
      g.save();
      const ang = Math.atan2(player.dirY, player.dirX);
      g.rotate(ang);
      g.translate(s * 0.34 + thrust, 0);
      g.fillStyle = '#d9e3f0';
      g.beginPath();
      g.moveTo(s * 0.28, 0);
      g.lineTo(-4, -s * 0.17);
      g.lineTo(-4, s * 0.17);
      g.closePath();
      g.fill();
      g.fillStyle = '#7e8ba6';
      g.fillRect(2, spin > 0 ? -s * 0.08 : 0, 5, s * 0.08);
      g.restore();

      g.restore();
    }

    // Main loop
    ctx.raf((dt, time) => {
      if (shake > 0) shake = Math.max(0, shake - dt * 26);

      if (state === 'playing') {
        if (player.invuln > 0) player.invuln = Math.max(0, player.invuln - dt);
        if (player.drillAnim > 0) player.drillAnim = Math.max(0, player.drillAnim - dt);
        if (player.squashed > 0) player.squashed = Math.max(0, player.squashed - dt);
        if (player.moveCooldown > 0) player.moveCooldown = Math.max(0, player.moveCooldown - dt);

        // Held-key continuous movement / drilling
        if (player.moveCooldown <= 0 && player.squashed <= 0) {
          if (keysHeld.has('Space') || keysHeld.has('KeyJ')) {
            tryMoveOrAct(0, 0, true);
            player.moveCooldown = 0.14;
          } else if (keysHeld.has('ArrowDown') || keysHeld.has('KeyS')) {
            tryMoveOrAct(0, 1);
          } else if (keysHeld.has('ArrowLeft') || keysHeld.has('KeyA')) {
            tryMoveOrAct(-1, 0);
          } else if (keysHeld.has('ArrowRight') || keysHeld.has('KeyD')) {
            tryMoveOrAct(1, 0);
          }
        }

        // Player gravity (fall cleanly into empty space below)
        const belowPlayer = cellAt(player.col, player.row + 1);
        if (!isSolid(belowPlayer)) {
          player.fallVy += dt * 22;
          player.visY += player.fallVy * dt;
          if (player.visY >= player.row + 1) {
            player.row += 1;
            player.visY = player.row;
            collectAirIfPresent();
          }
        } else {
          player.fallVy = 0;
          player.visY = lerp(player.visY, player.row, clamp(dt * 18, 0, 1));
        }
        player.visX = lerp(player.visX, player.col, clamp(dt * 20, 0, 1));

        // Track depth & milestones
        const currentDepth = Math.max(0, player.row - 1);
        if (currentDepth > maxDepth) {
          score += (currentDepth - maxDepth) * 10;
          maxDepth = currentDepth;
          ctx.reportScore(score);
          if (maxDepth >= nextMilestone) {
            score += 300;
            oxygen = Math.min(100, oxygen + 30);
            addPopup(player.col, player.row - 1, `突破 -${nextMilestone}m! +300`, '#ffe869');
            ctx.audio.sfx('win', 'retro');
            nextMilestone += 50;
          }
        }

        // Oxygen drain (scales subtly with depth)
        const drainRate = 3.2 + Math.min(3.0, maxDepth * 0.015);
        oxygen = Math.max(0, oxygen - drainRate * dt);
        if (oxygen < 25) {
          airWarnTimer -= dt;
          if (airWarnTimer <= 0) {
            ctx.audio.playTone(880, 0.06, 'square', 0.12);
            airWarnTimer = 0.65;
          }
        }
        if (oxygen <= 0) {
          hurtPlayer('氧气耗尽');
        }

        updateBlockGravity(dt);
        updateHud();
      }

      // Smooth camera tracking
      const targetCam = Math.max(0, player.visY - 3.6);
      cameraY = lerp(cameraY, targetCam, clamp(dt * 7.5, 0, 1));

      // Update particles & popups
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 16 * dt;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }
      for (let i = popups.length - 1; i >= 0; i--) {
        const p = popups[i];
        p.y -= 1.6 * dt;
        p.life -= dt;
        if (p.life <= 0) popups.splice(i, 1);
      }

      // Layout calculation (responsive arcade shaft + HUD panel)
      const biome = getBiome(maxDepth);
      const sidePanelW = W >= 680 ? 210 : 0;
      const topBarH = sidePanelW === 0 ? 54 : 18;
      const availW = W - sidePanelW - 36;
      const availH = H - topBarH - 20;
      const tile = Math.floor(clamp(Math.min(availW / COLS, availH / 11), 24, 54));
      const boardW = tile * COLS;
      const boardX = Math.floor((W - sidePanelW - boardW) * 0.5);
      const boardY = topBarH;

      // Render Background
      g.save();
      g.fillStyle = biome.bg;
      g.fillRect(0, 0, W, H);

      // Retro horizontal strata bands
      g.fillStyle = biome.bg2;
      const stripeShift = Math.floor((cameraY * tile) % 48);
      for (let sy = -stripeShift; sy < H; sy += 48) {
        g.fillRect(0, sy, W, 24);
      }

      if (shake > 0.2) {
        g.translate(Math.round((Math.random() - 0.5) * shake), Math.round((Math.random() - 0.5) * shake));
      }

      // Shaft Frame
      g.fillStyle = '#0e0c1f';
      g.fillRect(boardX - 6, boardY - 4, boardW + 12, H - boardY + 4);
      g.strokeStyle = biome.accent;
      g.lineWidth = 4;
      g.strokeRect(boardX - 4, boardY - 2, boardW + 8, H - boardY + 2);

      // Clip inside shaft
      g.save();
      g.beginPath();
      g.rect(boardX, boardY, boardW, H - boardY);
      g.clip();

      // Surface sky above row 2
      const skyBottom = boardY + (2 - cameraY) * tile;
      if (skyBottom > boardY) {
        g.fillStyle = '#2d4b8e';
        g.fillRect(boardX, boardY, boardW, skyBottom - boardY);
        g.fillStyle = '#38d97c';
        g.fillRect(boardX, skyBottom - 6, boardW, 6);
      }

      // Depth guide lines every 10m
      const startRow = Math.max(0, Math.floor(cameraY) - 1);
      const endRow = Math.ceil(cameraY + (H - boardY) / tile) + 2;
      ensureRows(endRow + 6);

      for (let r = startRow; r <= endRow; r++) {
        const ry = boardY + (r - cameraY) * tile;
        if (r >= 2 && (r - 1) % 10 === 0) {
          g.fillStyle = 'rgba(255, 232, 105, 0.14)';
          g.fillRect(boardX, ry, boardW, 2);
        }
        for (let c = 0; c < COLS; c++) {
          const cell = grid[r]?.[c];
          if (cell) {
            drawPixelBlock(boardX + c * tile, ry, tile, cell, c, r, time);
          }
        }
      }

      // Driller character
      drawDriller(boardX + player.visX * tile, boardY + (player.visY - cameraY) * tile, tile, time);

      // Particles
      for (const p of particles) {
        g.fillStyle = p.color;
        g.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        g.fillRect(boardX + p.x * tile - p.size / 2, boardY + (p.y - cameraY) * tile - p.size / 2, p.size, p.size);
      }
      g.globalAlpha = 1;

      // Popups
      g.font = `900 13px ${FONT_PIXEL}`;
      g.textAlign = 'center';
      for (const p of popups) {
        g.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        const px = boardX + p.x * tile;
        const py = boardY + (p.y - cameraY) * tile;
        g.fillStyle = '#1d1936';
        g.fillText(p.text, px + 2, py + 2);
        g.fillStyle = p.color;
        g.fillText(p.text, px, py);
      }
      g.globalAlpha = 1;

      g.restore(); // End shaft clip

      // Retro 8-bit HUD Panel
      if (sidePanelW > 0) {
        const px = W - sidePanelW + 6;
        const py = 20;
        const pw = sidePanelW - 22;
        g.fillStyle = '#131026';
        g.fillRect(px, py, pw, H - 40);
        g.strokeStyle = '#ff8a3d';
        g.lineWidth = 3;
        g.strokeRect(px, py, pw, H - 40);

        g.textAlign = 'left';
        g.fillStyle = '#ffe869';
        g.font = `900 16px ${FONT_PIXEL}`;
        g.fillText('CORE DRILLER', px + 14, py + 28);

        g.fillStyle = '#9c94c4';
        g.font = `700 11px ${FONT_PIXEL}`;
        g.fillText('DEPTH / 深度', px + 14, py + 62);
        g.fillStyle = '#38b6ff';
        g.font = `900 28px ${FONT_PIXEL}`;
        g.fillText(`-${maxDepth}m`, px + 14, py + 92);
        g.fillStyle = biome.accent;
        g.font = `700 12px ${FONT_PIXEL}`;
        g.fillText(`[${biome.name}]`, px + 14, py + 112);

        // Oxygen Bar
        g.fillStyle = oxygen < 25 && Math.floor(time * 10) % 2 === 0 ? '#ff5263' : '#9c94c4';
        g.font = `700 11px ${FONT_PIXEL}`;
        g.fillText(`AIR / 氧气 ${Math.ceil(oxygen)}%`, px + 14, py + 148);
        g.fillStyle = '#090714';
        g.fillRect(px + 14, py + 158, pw - 28, 20);
        g.fillStyle = oxygen < 25 ? '#ff5263' : oxygen < 50 ? '#ff8a3d' : '#38b6ff';
        g.fillRect(px + 17, py + 161, Math.floor((pw - 34) * clamp(oxygen / 100, 0, 1)), 14);

        // Score
        g.fillStyle = '#9c94c4';
        g.font = `700 11px ${FONT_PIXEL}`;
        g.fillText('SCORE / 得分', px + 14, py + 210);
        g.fillStyle = '#ffe869';
        g.font = `900 22px ${FONT_PIXEL}`;
        g.fillText(`${score}`, px + 14, py + 236);

        g.fillStyle = '#9c94c4';
        g.font = `700 11px ${FONT_PIXEL}`;
        g.fillText(`HI-SCORE ${Math.max(score, bestScore)}`, px + 14, py + 258);

        // Lives
        g.fillStyle = '#9c94c4';
        g.fillText('LIVES / 生命', px + 14, py + 294);
        g.fillStyle = '#ff5263';
        g.font = `900 22px ${FONT_PIXEL}`;
        g.fillText('♥ '.repeat(lives) + '♡ '.repeat(Math.max(0, 3 - lives)), px + 14, py + 322);

        // Controls reminder
        g.fillStyle = '#7c74a6';
        g.font = `600 11px ${FONT_PIXEL}`;
        g.fillText('WASD/方向: 移动', px + 14, H - 84);
        g.fillText('SPACE: 钻掘岩块', px + 14, H - 64);
        g.fillText('W+左右: 攀爬台阶', px + 14, H - 44);
      } else {
        // Compact top bar for narrow viewports
        g.fillStyle = '#131026';
        g.fillRect(0, 0, W, 48);
        g.fillStyle = '#ffe869';
        g.font = `900 15px ${FONT_PIXEL}`;
        g.textAlign = 'left';
        g.fillText(`-${maxDepth}m  得分:${score}`, 14, 29);
        g.fillStyle = oxygen < 25 ? '#ff5263' : '#38b6ff';
        g.fillRect(W - 150, 16, Math.floor(100 * clamp(oxygen / 100, 0, 1)), 14);
        g.strokeStyle = '#ffe869';
        g.lineWidth = 2;
        g.strokeRect(W - 150, 16, 100, 14);
        g.fillStyle = '#ff5263';
        g.textAlign = 'right';
        g.fillText('♥'.repeat(lives), W - 12, 29);
      }

      g.restore();
    });

    ensureRows(30);
    updateHud();
    showOverlay('ready');

    return {
      destroy() {},
      restart() {
        startGame();
      },
    };
  },
};
