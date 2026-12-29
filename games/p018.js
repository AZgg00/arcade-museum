// p018 - 双人法式厨房协作 (2P Co-op Kitchen Rush)
// Visual Style: 暖调法式餐馆手绘 (纸艺与印刷 / Warm French Bistro Hand-Drawn Watercolor & Ink)
// Palette: ['#fdf6ec', '#c2410c', '#15803d']

export default {
  id: 'p018',
  mount(container, ctx) {
    const { clamp, lerp, dist, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w, H = view.h;

    const PAL = {
      paper: '#fdf6ec',
      tileA: '#f7ebda',
      tileB: '#eedcc4',
      ink: '#3b2416',
      inkSoft: 'rgba(59, 36, 22, 0.55)',
      wood: '#d9b082',
      woodDark: '#b68352',
      marble: '#faf4ea',
      marbleEdge: '#cbb8a1',
      p1: '#c2410c',
      p1Light: '#fdba74',
      p2: '#15803d',
      p2Light: '#86efac',
      tomato: '#dc2626',
      steak: '#991b1b',
      steakCooked: '#7c2d12',
      greens: '#16a34a',
      gold: '#d97706',
      goldBright: '#f59e0b',
      copper: '#c2410c',
      danger: '#dc2626',
      creamCard: '#fffbf2',
    };

    const MATCH_DURATION = 90;
    const STAR_THRESHOLDS = [400, 850, 1350];
    const COLS = 11;
    const ROWS = 7;
    const held = new Set();

    const RECIPES = [
      { id: 'tomate', name: '普罗旺斯烩番茄', needs: [{ ing: 'tomato', state: 'cooked' }], base: 130, patience: 34, minTime: 0 },
      { id: 'steak_salad', name: '香煎法式牛排', needs: [{ ing: 'steak', state: 'cooked' }, { ing: 'greens', state: 'chopped' }], base: 190, patience: 40, minTime: 0 },
      { id: 'boeuf_tomate', name: '勃艮第番茄牛排', needs: [{ ing: 'steak', state: 'cooked' }, { ing: 'tomato', state: 'cooked' }], base: 230, patience: 44, minTime: 18 },
      { id: 'grand_bistro', name: '三星主厨全餐', needs: [{ ing: 'steak', state: 'cooked' }, { ing: 'tomato', state: 'cooked' }, { ing: 'greens', state: 'chopped' }], base: 310, patience: 50, minTime: 32 },
    ];

    const ING_META = {
      steak: { label: '牛排', needCook: true, rawCol: '#b91c1c', cookCol: '#78350f' },
      tomato: { label: '番茄', needCook: true, rawCol: '#ef4444', cookCol: '#c2410c' },
      greens: { label: '鲜蔬', needCook: false, rawCol: '#15803d', cookCol: '#15803d' },
    };

    let paperPattern = null;
    function getPaperPattern() {
      if (paperPattern) return paperPattern;
      const p = document.createElement('canvas');
      p.width = 72;
      p.height = 72;
      const g = p.getContext('2d');
      g.fillStyle = 'rgba(139, 90, 43, 0.045)';
      for (let i = 0; i < 120; i++) {
        g.fillRect(Math.floor(Math.random() * 72), Math.floor(Math.random() * 72), 1, 1);
      }
      paperPattern = c.createPattern(p, 'repeat');
      return paperPattern;
    }

    let rematchRect = { x: 0, y: 0, w: 0, h: 0 };
    let state = null;

    function getLayout() {
      const topH = 98;
      const botH = 44;
      const availW = W - 28;
      const availH = H - topH - botH - 12;
      const tile = Math.max(32, Math.floor(Math.min(availW / COLS, availH / ROWS)));
      const boardW = tile * COLS;
      const boardH = tile * ROWS;
      const ox = Math.floor((W - boardW) * 0.5);
      const oy = Math.floor(topH + (availH - boardH) * 0.5 + 4);
      return { tile, ox, oy, boardW, boardH, topH, botH };
    }

    function buildGrid() {
      const grid = [];
      for (let r = 0; r < ROWS; r++) {
        const row = [];
        for (let col = 0; col < COLS; col++) {
          let type = 'floor';
          if (r === 0 || r === ROWS - 1 || col === 0 || col === COLS - 1) type = 'counter';
          if (col === 5) type = (r === 0 || r === ROWS - 1) ? 'pillar' : 'pass';
          row.push({ type, item: null, sizzleTick: 0, chopAnim: 0 });
        }
        grid.push(row);
      }
      // Left Zone: P1 Crates, Cutting Boards, Trash
      grid[1][0].type = 'crate_steak';
      grid[3][0].type = 'crate_tomato';
      grid[5][0].type = 'crate_greens';
      grid[6][0].type = 'trash';
      grid[0][2].type = 'board';
      grid[6][2].type = 'board';
      // Right Zone: P2 Copper Stoves, Clean Plates, Service Window, Trash
      grid[0][7].type = 'stove';
      grid[0][9].type = 'stove';
      grid[6][8].type = 'stove';
      grid[1][10].type = 'plates';
      grid[3][10].type = 'serve';
      grid[4][10].type = 'serve';
      grid[6][10].type = 'trash';
      return grid;
    }

    function isReadyForPlate(item) {
      if (!item || item.kind !== 'food') return false;
      if (item.ing === 'greens') return item.state === 'chopped';
      return item.state === 'cooked';
    }

    function canAddToPlate(plate, food) {
      if (!plate || plate.kind !== 'plate' || !isReadyForPlate(food)) return false;
      return !plate.items.some((it) => it.ing === food.ing);
    }

    function makeChef(id, name, color, col, row, facingX) {
      return {
        id,
        name,
        color,
        x: col + 0.5,
        y: row + 0.5,
        fx: facingX,
        fy: 0,
        holding: null,
        walkPhase: 0,
        chopSfxCd: 0,
        actionPop: 0,
      };
    }

    function spawnOrder(forceEasy = false) {
      const elapsed = MATCH_DURATION - state.timeLeft;
      const pool = forceEasy
        ? RECIPES.slice(0, 2)
        : RECIPES.filter((r) => elapsed >= r.minTime);
      const recipe = pool[Math.floor(Math.random() * pool.length)];
      state.nextOrderId += 1;
      state.orders.push({
        uid: state.nextOrderId,
        recipe,
        timeLeft: recipe.patience,
        maxTime: recipe.patience,
        pop: 1,
      });
    }

    function addFloat(gx, gy, text, color) {
      state.floats.push({ gx, gy, text, color, life: 1.15, maxLife: 1.15 });
    }

    function addParticles(gx, gy, color, count, speed = 1.6) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = (0.4 + Math.random() * 0.9) * speed;
        state.particles.push({
          gx,
          gy,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 0.5,
          r: 2 + Math.random() * 2.8,
          color,
          life: 0.45 + Math.random() * 0.25,
          maxLife: 0.7,
        });
      }
    }

    function resetMatch() {
      state = {
        phase: 'playing', // 'playing' | 'finished'
        timeLeft: MATCH_DURATION,
        score: 0,
        served: 0,
        missed: 0,
        combo: 0,
        maxCombo: 0,
        p1Chops: 0,
        p2Sears: 0,
        nextOrderId: 0,
        orderTimer: 5.5,
        shake: 0,
        bellPulse: 0,
        grid: buildGrid(),
        orders: [],
        particles: [],
        floats: [],
        p1: makeChef(1, 'P1 备菜厨', PAL.p1, 2.5, 3, -1),
        p2: makeChef(2, 'P2 主火厨', PAL.p2, 7.5, 3, 1),
      };
      spawnOrder(true);
      spawnOrder(true);
      ctx.reportState('playing');
      ctx.reportScore(0);
      updateHud();
      ctx.audio.sfx('bell', 'wood');
    }

    function getStars(score) {
      let s = 0;
      for (const th of STAR_THRESHOLDS) if (score >= th) s += 1;
      return s;
    }

    function updateHud() {
      if (!state) return;
      const sec = Math.max(0, Math.ceil(state.timeLeft));
      const stars = getStars(state.score);
      const starStr = '★'.repeat(stars) + '☆'.repeat(3 - stars);
      ctx.setHudInfo(`得分 ${state.score} ${starStr} · 连击 x${Math.max(1, state.combo)} · 剩余 ${sec}s`);
    }

    function getTargetTile(chef) {
      const tx = Math.floor(chef.x + chef.fx * 0.76);
      const ty = Math.floor(chef.y + chef.fy * 0.76);
      if (tx >= 0 && tx < COLS && ty >= 0 && ty < ROWS && state.grid[ty][tx].type !== 'floor' && state.grid[ty][tx].type !== 'pillar') {
        return { col: tx, row: ty, cell: state.grid[ty][tx] };
      }
      // Fallback: nearest interactable neighbor in front hemisphere
      let best = null;
      let bestScore = Infinity;
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (dr === 0 && dc === 0) continue;
          const nc = Math.floor(chef.x) + dc;
          const nr = Math.floor(chef.y) + dr;
          if (nc < 0 || nc >= COLS || nr < 0 || nr >= ROWS) continue;
          const cell = state.grid[nr][nc];
          if (cell.type === 'floor' || cell.type === 'pillar') continue;
          const d = dist(chef.x, chef.y, nc + 0.5, nr + 0.5);
          if (d > 1.25) continue;
          const dot = ((nc + 0.5 - chef.x) * chef.fx + (nr + 0.5 - chef.y) * chef.fy) / (d || 1);
          const sc = d - dot * 0.45;
          if (sc < bestScore) { bestScore = sc; best = { col: nc, row: nr, cell }; }
        }
      }
      return best;
    }

    function applyChop(chef, target, amount) {
      const item = target.cell.item;
      if (!item || item.kind !== 'food' || item.state !== 'raw') return;
      item.progress = Math.min(1, item.progress + amount);
      target.cell.chopAnim = 0.16;
      chef.actionPop = 0.14;
      if (chef.chopSfxCd <= 0) {
        ctx.audio.sfx('click', 'wood');
        chef.chopSfxCd = 0.16;
        addParticles(target.col + 0.5, target.row + 0.5, ING_META[item.ing].rawCol, 4, 1.3);
      }
      if (item.progress >= 1) {
        item.state = 'chopped';
        item.progress = 1;
        state.p1Chops += 1;
        addParticles(target.col + 0.5, target.row + 0.5, '#fef08a', 10, 1.8);
        addFloat(target.col + 0.5, target.row + 0.2, `${ING_META[item.ing].label}切好!`, PAL.p2);
        ctx.audio.playTone(660, 0.09, 'triangle', 0.25, 920);
      }
    }

    function servePlate(chef, target) {
      const plate = chef.holding;
      if (!plate || plate.kind !== 'plate' || plate.items.length === 0) {
        addFloat(target.col + 0.2, target.row + 0.2, '请先装盘!', PAL.gold);
        ctx.audio.sfx('click', 'paper');
        return;
      }
      // Find matching order (preferring most urgent!)
      let matchIdx = -1;
      let lowestTime = Infinity;
      for (let i = 0; i < state.orders.length; i++) {
        const ord = state.orders[i];
        if (ord.recipe.needs.length !== plate.items.length) continue;
        const ok = ord.recipe.needs.every((req) =>
          plate.items.some((it) => it.ing === req.ing && it.state === req.state)
        );
        if (ok && ord.timeLeft < lowestTime) {
          lowestTime = ord.timeLeft;
          matchIdx = i;
        }
      }
      if (matchIdx === -1) {
        addFloat(target.col + 0.1, target.row + 0.2, '与订单不符!', PAL.danger);
        ctx.audio.sfx('error', 'wood');
        state.shake = Math.max(state.shake, 5);
        return;
      }

      const ord = state.orders.splice(matchIdx, 1)[0];
      chef.holding = null;
      state.served += 1;
      state.combo += 1;
      state.maxCombo = Math.max(state.maxCombo, state.combo);
      const speedFrac = ord.timeLeft / ord.maxTime;
      const tip = Math.round(speedFrac * 60);
      const comboMult = 1 + Math.min(3, state.combo - 1) * 0.15;
      const gained = Math.round((ord.recipe.base + tip) * comboMult);
      state.score += gained;
      state.bellPulse = 1;
      state.shake = Math.max(state.shake, 6);

      addParticles(target.col + 0.5, target.row + 0.5, PAL.goldBright, 22, 2.4);
      addFloat(target.col - 0.1, target.row + 0.2, `+${gained}分!`, PAL.p2);
      if (state.combo >= 2) {
        addFloat(target.col - 0.1, target.row + 0.6, `默契连击 x${state.combo}`, PAL.gold);
      }
      ctx.audio.sfx('bell', 'default');
      ctx.audio.sfx('score', 'default');
      ctx.reportScore(state.score);
      updateHud();

      if (state.orders.length < 2) spawnOrder();
    }

    function interact(chef) {
      if (state.phase !== 'playing') return;
      const target = getTargetTile(chef);
      if (!target) return;
      const cell = target.cell;
      const holding = chef.holding;
      chef.actionPop = 0.15;

      // 1. Trash bin
      if (cell.type === 'trash') {
        if (!holding) return;
        if (holding.kind === 'plate') {
          if (holding.items.length > 0) {
            holding.items = [];
            addFloat(target.col + 0.5, target.row + 0.2, '已清空瓷盘', PAL.inkSoft);
            ctx.audio.sfx('click', 'paper');
          }
        } else {
          chef.holding = null;
          addParticles(target.col + 0.5, target.row + 0.5, '#78716c', 8, 1.4);
          ctx.audio.sfx('click', 'paper');
        }
        return;
      }

      // 2. Service Window
      if (cell.type === 'serve') {
        servePlate(chef, target);
        return;
      }

      // 3. Ingredient Crates
      if (cell.type.startsWith('crate_')) {
        const ing = cell.type.replace('crate_', '');
        if (!holding) {
          chef.holding = { kind: 'food', ing, state: 'raw', progress: 0, burn: 0 };
          ctx.audio.sfx('click', 'wood');
          addParticles(target.col + 0.5, target.row + 0.5, ING_META[ing].rawCol, 6, 1.1);
        } else if (holding.kind === 'food' && holding.ing === ing && holding.state === 'raw') {
          chef.holding = null;
          ctx.audio.sfx('click', 'wood');
        }
        return;
      }

      // 4. Clean Plate Stack
      if (cell.type === 'plates') {
        if (!holding) {
          chef.holding = { kind: 'plate', items: [] };
          ctx.audio.sfx('rim', 'default');
        } else if (isReadyForPlate(holding)) {
          chef.holding = { kind: 'plate', items: [{ ing: holding.ing, state: holding.state }] };
          ctx.audio.sfx('rim', 'default');
          addFloat(target.col + 0.2, target.row + 0.2, '已装盘!', PAL.p2);
        } else if (holding.kind === 'plate' && holding.items.length === 0) {
          chef.holding = null;
          ctx.audio.sfx('rim', 'default');
        }
        return;
      }

      // 5. Cutting Board
      if (cell.type === 'board') {
        if (!cell.item && holding && holding.kind === 'food') {
          cell.item = holding;
          chef.holding = null;
          ctx.audio.sfx('click', 'wood');
          if (cell.item.state === 'raw') applyChop(chef, target, 0.25);
        } else if (cell.item && !holding) {
          if (cell.item.kind === 'food' && cell.item.state === 'raw') {
            applyChop(chef, target, 0.30);
          } else {
            chef.holding = cell.item;
            cell.item = null;
            ctx.audio.sfx('click', 'wood');
          }
        } else if (cell.item && holding && holding.kind === 'plate' && canAddToPlate(holding, cell.item)) {
          holding.items.push({ ing: cell.item.ing, state: cell.item.state });
          cell.item = null;
          ctx.audio.sfx('rim', 'default');
        }
        return;
      }

      // 6. Copper Stove / Pan
      if (cell.type === 'stove') {
        if (!cell.item && holding) {
          if (holding.kind === 'food' && holding.state === 'chopped' && ING_META[holding.ing].needCook) {
            cell.item = holding;
            cell.item.progress = 0;
            cell.item.burn = 0;
            chef.holding = null;
            ctx.audio.playNoise(0.14, 0.22, 1600, 6500);
            addParticles(target.col + 0.5, target.row + 0.5, PAL.goldBright, 8, 1.3);
          } else if (holding.kind === 'food' && holding.state === 'raw') {
            addFloat(target.col + 0.5, target.row + 0.2, '需先由P1切配!', PAL.p1);
            ctx.audio.sfx('error', 'wood');
          } else if (holding.kind === 'food' && holding.ing === 'greens') {
            addFloat(target.col + 0.5, target.row + 0.2, '鲜蔬直接装盘!', PAL.p2);
            ctx.audio.sfx('click', 'paper');
          }
        } else if (cell.item && !holding) {
          chef.holding = cell.item;
          cell.item = null;
          ctx.audio.sfx('click', 'wood');
        } else if (cell.item && holding && holding.kind === 'plate') {
          if (canAddToPlate(holding, cell.item)) {
            holding.items.push({ ing: cell.item.ing, state: cell.item.state });
            cell.item = null;
            ctx.audio.sfx('rim', 'default');
            addParticles(target.col + 0.5, target.row + 0.5, '#fef08a', 8, 1.4);
          } else if (cell.item.state === 'burnt') {
            addFloat(target.col + 0.5, target.row + 0.2, '烤焦了!空手丢垃圾桶', PAL.danger);
            ctx.audio.sfx('error', 'wood');
          }
        }
        return;
      }

      // 7. Counter or Shared Pass-Through Counter (Smart plating!)
      if (cell.type === 'counter' || cell.type === 'pass') {
        if (!cell.item && holding) {
          cell.item = holding;
          chef.holding = null;
          ctx.audio.sfx('click', 'wood');
        } else if (cell.item && !holding) {
          chef.holding = cell.item;
          cell.item = null;
          ctx.audio.sfx('click', 'wood');
        } else if (cell.item && holding) {
          // Combine food onto plate in either direction!
          if (cell.item.kind === 'plate' && canAddToPlate(cell.item, holding)) {
            cell.item.items.push({ ing: holding.ing, state: holding.state });
            chef.holding = null;
            ctx.audio.sfx('rim', 'default');
            addParticles(target.col + 0.5, target.row + 0.5, '#fef08a', 7, 1.2);
          } else if (holding.kind === 'plate' && canAddToPlate(holding, cell.item)) {
            holding.items.push({ ing: cell.item.ing, state: cell.item.state });
            cell.item = null;
            ctx.audio.sfx('rim', 'default');
            addParticles(target.col + 0.5, target.row + 0.5, '#fef08a', 7, 1.2);
          } else if (cell.item.kind === 'plate' && holding.kind === 'plate') {
            // Merge non-overlapping items onto counter plate
            let moved = false;
            for (let i = holding.items.length - 1; i >= 0; i--) {
              const it = holding.items[i];
              if (!cell.item.items.some((x) => x.ing === it.ing)) {
                cell.item.items.push(it);
                holding.items.splice(i, 1);
                moved = true;
              }
            }
            if (moved) ctx.audio.sfx('rim', 'default');
          }
        }
      }
    }

    function updateChef(chef, dt, up, down, left, right, holdActCode) {
      let mx = 0, my = 0;
      if (held.has(left)) mx -= 1;
      if (held.has(right)) mx += 1;
      if (held.has(up)) my -= 1;
      if (held.has(down)) my += 1;

      chef.chopSfxCd = Math.max(0, chef.chopSfxCd - dt);
      chef.actionPop = Math.max(0, chef.actionPop - dt);

      if (mx !== 0 || my !== 0) {
        const len = Math.hypot(mx, my);
        mx /= len;
        my /= len;
        chef.fx = mx;
        chef.fy = my;
        const speed = 4.65;
        const nx = chef.x + mx * speed * dt;
        const ny = chef.y + my * speed * dt;

        // Zone-locked floor bounds (P1: cols 1..4, P2: cols 6..9; rows 1..5)
        const minX = chef.id === 1 ? 1.32 : 6.32;
        const maxX = chef.id === 1 ? 4.68 : 9.68;
        chef.x = clamp(nx, minX, maxX);
        chef.y = clamp(ny, 1.32, 5.68);
        chef.walkPhase += dt * 13;
      }

      // Continuous chopping while holding action key near raw food on board
      if (held.has(holdActCode) && !chef.holding) {
        const target = getTargetTile(chef);
        if (target && target.cell.type === 'board' && target.cell.item && target.cell.item.state === 'raw') {
          applyChop(chef, target, dt * 0.92);
        }
      }
    }

    function update(dt) {
      state.shake = Math.max(0, state.shake - dt * 26);
      state.bellPulse = Math.max(0, state.bellPulse - dt * 2.5);

      for (let i = state.particles.length - 1; i >= 0; i--) {
        const p = state.particles[i];
        p.gx += p.vx * dt;
        p.gy += p.vy * dt;
        p.life -= dt;
        if (p.life <= 0) state.particles.splice(i, 1);
      }
      for (let i = state.floats.length - 1; i >= 0; i--) {
        const f = state.floats[i];
        f.gy -= dt * 0.65;
        f.life -= dt;
        if (f.life <= 0) state.floats.splice(i, 1);
      }

      if (state.phase !== 'playing') return;

      const prevSec = Math.ceil(state.timeLeft);
      state.timeLeft = Math.max(0, state.timeLeft - dt);
      const curSec = Math.ceil(state.timeLeft);
      if (curSec !== prevSec) {
        updateHud();
        if (curSec <= 10 && curSec > 0) ctx.audio.playTone(880, 0.05, 'triangle', 0.16);
      }

      if (state.timeLeft <= 0) {
        state.phase = 'finished';
        const stars = getStars(state.score);
        ctx.reportScore(state.score);
        ctx.reportState(stars >= 1 ? 'won' : 'gameover');
        ctx.audio.sfx(stars >= 1 ? 'win' : 'lose', 'default');
        return;
      }

      updateChef(state.p1, dt, 'KeyW', 'KeyS', 'KeyA', 'KeyD', 'KeyF');
      updateChef(state.p2, dt, 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter');

      // Update stoves & boards
      for (let r = 0; r < ROWS; r++) {
        for (let col = 0; col < COLS; col++) {
          const cell = state.grid[r][col];
          cell.chopAnim = Math.max(0, cell.chopAnim - dt);
          if (cell.type === 'stove' && cell.item && cell.item.kind === 'food') {
            const it = cell.item;
            cell.sizzleTick += dt;
            if (it.state === 'chopped') {
              it.progress += dt / 3.0;
              if (cell.sizzleTick > 0.32) {
                cell.sizzleTick = 0;
                addParticles(col + 0.5, r + 0.45, '#fde68a', 2, 0.7);
              }
              if (it.progress >= 1) {
                it.progress = 1;
                it.state = 'cooked';
                state.p2Sears += 1;
                addParticles(col + 0.5, r + 0.4, '#fef08a', 10, 1.5);
                addFloat(col + 0.5, r + 0.15, `${ING_META[it.ing].label}出锅!`, PAL.p2);
                ctx.audio.playTone(784, 0.11, 'sine', 0.24, 1046);
              }
            } else if (it.state === 'cooked') {
              it.burn += dt / 6.2;
              if (it.burn > 0.45 && cell.sizzleTick > 0.28) {
                cell.sizzleTick = 0;
                addParticles(col + 0.5, r + 0.4, '#57534e', 2, 0.8);
                if (it.burn > 0.65) ctx.audio.playTone(520, 0.04, 'sawtooth', 0.1);
              }
              if (it.burn >= 1) {
                it.state = 'burnt';
                addParticles(col + 0.5, r + 0.4, '#292524', 14, 1.5);
                addFloat(col + 0.5, r + 0.15, '烧焦啦!', PAL.danger);
                ctx.audio.sfx('explosion', 'paper');
              }
            }
          }
        }
      }

      // Update order tickets
      state.orderTimer -= dt;
      const targetOrders = state.timeLeft < 45 ? 4 : 3;
      if (state.orderTimer <= 0 && state.orders.length < targetOrders) {
        spawnOrder();
        state.orderTimer = state.timeLeft < 35 ? 6.5 : 8.5;
      }

      for (let i = state.orders.length - 1; i >= 0; i--) {
        const ord = state.orders[i];
        ord.pop = Math.max(0, ord.pop - dt * 3);
        ord.timeLeft -= dt;
        if (ord.timeLeft <= 0) {
          state.orders.splice(i, 1);
          state.missed += 1;
          state.combo = 0;
          state.score = Math.max(0, state.score - 40);
          state.shake = Math.max(state.shake, 7);
          ctx.audio.sfx('lose', 'paper');
          updateHud();
          if (state.orders.length === 0) spawnOrder();
        }
      }
    }

    // --- Hand-drawn Bistro Illustration Helpers ---
    function drawIngIcon(x, y, size, ing, stateStr) {
      c.save();
      c.translate(x, y);
      c.strokeStyle = PAL.ink;
      c.lineWidth = 1.6;
      if (stateStr === 'burnt') {
        c.fillStyle = '#292524';
        c.beginPath();
        c.arc(0, 0, size * 0.45, 0, Math.PI * 2);
        c.fill();
        c.stroke();
        c.strokeStyle = '#78716c';
        c.beginPath();
        c.moveTo(-size * 0.2, -size * 0.2);
        c.lineTo(size * 0.2, size * 0.2);
        c.moveTo(size * 0.2, -size * 0.2);
        c.lineTo(-size * 0.2, size * 0.2);
        c.stroke();
        c.restore();
        return;
      }

      if (ing === 'tomato') {
        c.fillStyle = stateStr === 'cooked' ? '#c2410c' : '#ef4444';
        if (stateStr === 'raw') {
          c.beginPath();
          c.arc(0, 1, size * 0.42, 0, Math.PI * 2);
          c.fill();
          c.stroke();
          c.fillStyle = '#15803d';
          c.beginPath();
          c.arc(0, -size * 0.32, size * 0.14, 0, Math.PI * 2);
          c.fill();
        } else {
          // Sliced/roasted tomato rounds
          for (const [dx, dy] of [[-size * 0.16, -size * 0.08], [size * 0.16, size * 0.1]]) {
            c.beginPath();
            c.arc(dx, dy, size * 0.27, 0, Math.PI * 2);
            c.fill();
            c.stroke();
            c.fillStyle = stateStr === 'cooked' ? '#fdba74' : '#fca5a5';
            c.beginPath();
            c.arc(dx, dy, size * 0.12, 0, Math.PI * 2);
            c.fill();
            c.fillStyle = stateStr === 'cooked' ? '#c2410c' : '#ef4444';
          }
        }
      } else if (ing === 'steak') {
        c.fillStyle = stateStr === 'cooked' ? '#7c2d12' : '#dc2626';
        c.beginPath();
        c.ellipse(0, 0, size * 0.46, size * 0.32, -0.25, 0, Math.PI * 2);
        c.fill();
        c.stroke();
        if (stateStr === 'raw') {
          c.strokeStyle = '#fecaca';
          c.lineWidth = 1.6;
          c.beginPath();
          c.moveTo(-size * 0.22, -size * 0.05);
          c.lineTo(size * 0.18, size * 0.06);
          c.stroke();
        } else if (stateStr === 'chopped') {
          c.strokeStyle = PAL.ink;
          c.beginPath();
          c.moveTo(-size * 0.12, -size * 0.24);
          c.lineTo(-size * 0.04, size * 0.24);
          c.moveTo(size * 0.12, -size * 0.22);
          c.lineTo(size * 0.2, size * 0.22);
          c.stroke();
        } else {
          // Grill sear stripes
          c.strokeStyle = '#451a03';
          c.lineWidth = 2;
          for (let k = -1; k <= 1; k++) {
            c.beginPath();
            c.moveTo(k * size * 0.16 - 4, -size * 0.2);
            c.lineTo(k * size * 0.16 + 4, size * 0.2);
            c.stroke();
          }
        }
      } else if (ing === 'greens') {
        c.fillStyle = stateStr === 'chopped' ? '#22c55e' : '#15803d';
        if (stateStr === 'raw') {
          for (const [dx, dy, a] of [[-4, 0, -0.5], [4, 0, 0.5], [0, -4, 0]]) {
            c.save();
            c.translate(dx, dy);
            c.rotate(a);
            c.beginPath();
            c.ellipse(0, 0, size * 0.24, size * 0.36, 0, 0, Math.PI * 2);
            c.fill();
            c.stroke();
            c.restore();
          }
        } else {
          // Crisp chopped herb & salad ribbons
          for (const [dx, dy, r] of [[-6, -3, 0.3], [5, -4, -0.4], [-2, 5, 0.1], [6, 4, -0.2]]) {
            c.save();
            c.translate(dx, dy);
            c.rotate(r);
            c.beginPath();
            c.roundRect(-size * 0.18, -size * 0.09, size * 0.36, size * 0.18, 3);
            c.fill();
            c.stroke();
            c.restore();
          }
        }
      }
      c.restore();
    }

    function drawItem(x, y, size, item) {
      if (!item) return;
      if (item.kind === 'food') {
        drawIngIcon(x, y, size, item.ing, item.state);
        return;
      }
      // Porcelain French Plate with rim & assembled ingredients
      c.save();
      c.fillStyle = '#ffffff';
      c.strokeStyle = PAL.ink;
      c.lineWidth = 1.8;
      c.beginPath();
      c.arc(x, y, size * 0.48, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      c.strokeStyle = '#d6c3aa';
      c.lineWidth = 1.2;
      c.beginPath();
      c.arc(x, y, size * 0.35, 0, Math.PI * 2);
      c.stroke();

      const n = item.items.length;
      for (let i = 0; i < n; i++) {
        const sub = item.items[i];
        const ang = (i * Math.PI * 2) / Math.max(1, n) - Math.PI / 2;
        const rad = n === 1 ? 0 : size * 0.17;
        drawIngIcon(x + Math.cos(ang) * rad, y + Math.sin(ang) * rad, size * (n === 1 ? 0.72 : 0.56), sub.ing, sub.state);
      }
      c.restore();
    }

    function drawChef(chef, layout, t) {
      const { tile, ox, oy } = layout;
      const kPre = chef.id === 1 ? 'p1' : 'p2';
      const rawPx = ox + chef.x * tile;
      const rawPy = oy + chef.y * tile;
      const px = ctx.smoothNet ? ctx.smoothNet(kPre + 'x', rawPx, 7.2, 180) : rawPx;
      const py = ctx.smoothNet ? ctx.smoothNet(kPre + 'y', rawPy, 7.2, 180) : rawPy;
      const bob = Math.sin(chef.walkPhase) * 2.2;
      const rad = tile * 0.34;

      c.save();
      c.translate(px, py + bob);

      // Soft drop shadow
      c.fillStyle = 'rgba(59, 36, 22, 0.2)';
      c.beginPath();
      c.ellipse(0, rad * 0.85, rad * 0.95, rad * 0.45, 0, 0, Math.PI * 2);
      c.fill();

      // Chef apron body
      c.fillStyle = chef.color;
      c.strokeStyle = PAL.ink;
      c.lineWidth = 2;
      c.beginPath();
      c.arc(0, 0, rad, 0, Math.PI * 2);
      c.fill();
      c.stroke();

      // Facing nose indicator / hands
      const hx = chef.fx * rad * 0.9;
      const hy = chef.fy * rad * 0.9;
      c.fillStyle = '#fde6c8';
      c.beginPath();
      c.arc(hx, hy, rad * 0.32, 0, Math.PI * 2);
      c.fill();
      c.stroke();

      // Tall pleated white French Toque hat!
      c.fillStyle = '#fffdf8';
      c.beginPath();
      c.arc(-rad * 0.22, -rad * 0.25, rad * 0.36, 0, Math.PI * 2);
      c.arc(rad * 0.22, -rad * 0.25, rad * 0.36, 0, Math.PI * 2);
      c.arc(0, -rad * 0.42, rad * 0.4, 0, Math.PI * 2);
      c.fill();
      c.stroke();

      // P1 / P2 badge on hat
      c.fillStyle = chef.color;
      c.font = `800 ${Math.max(9, Math.floor(tile * 0.22))}px system-ui, sans-serif`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(chef.id === 1 ? 'P1' : 'P2', 0, -rad * 0.34);

      // Held item carried out front
      if (chef.holding) {
        const lift = chef.actionPop > 0 ? -4 : 0;
        drawItem(chef.fx * rad * 1.18, chef.fy * rad * 1.18 + lift, tile * 0.62, chef.holding);
      }
      c.restore();
    }

    function drawTopRail() {
      // French Striped Awning Header Strip
      const stripeW = 28;
      for (let x = 0; x < W; x += stripeW) {
        c.fillStyle = (Math.floor(x / stripeW) % 2 === 0) ? '#c2410c' : '#fdf6ec';
        c.fillRect(x, 0, stripeW, 12);
      }
      c.strokeStyle = PAL.ink;
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(0, 12);
      c.lineTo(W, 12);
      c.stroke();

      // Brass Order Ticket Rail
      c.fillStyle = '#b45309';
      c.fillRect(14, 18, W - 28, 5);

      // Hanging Paper Order Tickets (left-to-center, guaranteed zero overlap with right plaque)
      const ticketGap = 8;
      const ticketW = Math.max(78, Math.min(132, Math.floor((W - 236 - ticketGap * 3) / 4)));
      for (let i = 0; i < state.orders.length; i++) {
        const ord = state.orders[i];
        const tx = 18 + i * (ticketW + ticketGap);
        const ty = 20 - ord.pop * 10;
        const th = 72;

        // Card paper shadow + cream body
        c.fillStyle = 'rgba(59, 36, 22, 0.14)';
        c.fillRect(tx + 3, ty + 4, ticketW, th);
        c.fillStyle = PAL.creamCard;
        c.strokeStyle = PAL.ink;
        c.lineWidth = 1.6;
        c.beginPath();
        c.roundRect(tx, ty, ticketW, th, 4);
        c.fill();
        c.stroke();

        // Brass clip pin
        c.fillStyle = '#d97706';
        c.fillRect(tx + ticketW * 0.5 - 10, ty - 3, 20, 6);

        // Patience bar
        const frac = clamp(ord.timeLeft / ord.maxTime, 0, 1);
        c.fillStyle = '#e7d8c3';
        c.fillRect(tx + 6, ty + 8, ticketW - 12, 6);
        c.fillStyle = frac > 0.5 ? PAL.p2 : frac > 0.25 ? PAL.goldBright : PAL.danger;
        c.fillRect(tx + 6, ty + 8, (ticketW - 12) * frac, 6);

        // Recipe title
        c.fillStyle = PAL.ink;
        c.font = '700 11px Georgia, "Songti SC", serif';
        c.textAlign = 'center';
        c.fillText(ord.recipe.name, tx + ticketW * 0.5, ty + 27);

        // Ingredient icons + 🔥/🔪 badge
        const n = ord.recipe.needs.length;
        const step = Math.min(36, (ticketW - 16) / n);
        const startX = tx + ticketW * 0.5 - ((n - 1) * step) * 0.5;
        for (let k = 0; k < n; k++) {
          const req = ord.recipe.needs[k];
          const ix = startX + k * step;
          const iy = ty + 49;
          drawIngIcon(ix, iy, 24, req.ing, req.state);
          c.font = '700 9px system-ui, sans-serif';
          c.fillStyle = req.state === 'cooked' ? PAL.p1 : PAL.p2;
          c.fillText(req.state === 'cooked' ? '煎' : '切', ix + 11, iy + 13);
        }
      }

      // Top-right Bistro Score & Clock Plaque
      const pw = 192;
      const px = W - pw - 16;
      const py = 18;
      c.fillStyle = '#3b2416';
      c.strokeStyle = '#d97706';
      c.lineWidth = 2;
      c.beginPath();
      c.roundRect(px, py, pw, 72, 8);
      c.fill();
      c.stroke();

      const sec = Math.max(0, Math.ceil(state.timeLeft));
      c.textAlign = 'left';
      c.fillStyle = sec <= 15 ? '#fca5a5' : '#fdf6ec';
      c.font = '800 22px Georgia, serif';
      c.fillText(`${sec}s`, px + 14, py + 31);

      c.textAlign = 'right';
      c.fillStyle = '#fde68a';
      c.font = '800 20px Georgia, serif';
      c.fillText(`${state.score}分`, px + pw - 12, py + 31);

      // Live Star Progress
      const stars = getStars(state.score);
      c.textAlign = 'left';
      c.font = '700 15px system-ui, sans-serif';
      c.fillStyle = '#f59e0b';
      c.fillText('★'.repeat(stars) + '☆'.repeat(3 - stars), px + 14, py + 56);
      c.textAlign = 'right';
      c.fillStyle = state.combo >= 2 ? '#86efac' : '#d6c3aa';
      c.font = '700 12px system-ui, sans-serif';
      c.fillText(state.combo >= 2 ? `连击 x${state.combo}` : `已出餐 ${state.served}`, px + pw - 12, py + 56);
    }

    function drawKitchen(layout, t) {
      const { tile, ox, oy, boardW, boardH } = layout;

      // Outer bistro frame
      c.fillStyle = 'rgba(59, 36, 22, 0.14)';
      c.fillRect(ox + 6, oy + 6, boardW, boardH);

      const p1Target = getTargetTile(state.p1);
      const p2Target = getTargetTile(state.p2);

      for (let r = 0; r < ROWS; r++) {
        for (let col = 0; col < COLS; col++) {
          const cell = state.grid[r][col];
          const x = ox + col * tile;
          const y = oy + r * tile;

          // Checkered terracotta/cream bistro floor
          c.fillStyle = (r + col) % 2 === 0 ? PAL.tileA : PAL.tileB;
          c.fillRect(x, y, tile, tile);

          if (cell.type !== 'floor') {
            // Base counter fill by station role
            if (cell.type === 'pass') {
              c.fillStyle = PAL.marble;
            } else if (cell.type === 'pillar') {
              c.fillStyle = '#6b4226';
            } else if (cell.type === 'serve') {
              c.fillStyle = state.bellPulse > 0 ? '#fde68a' : '#fef3c7';
            } else {
              c.fillStyle = PAL.wood;
            }
            c.fillRect(x + 1, y + 1, tile - 2, tile - 2);
            c.strokeStyle = PAL.ink;
            c.lineWidth = 1.5;
            c.strokeRect(x + 1, y + 1, tile - 2, tile - 2);

            // Station specific art
            if (cell.type === 'pillar') {
              // Potted French rosemary bush
              c.fillStyle = '#c2410c';
              c.beginPath();
              c.arc(x + tile * 0.5, y + tile * 0.5, tile * 0.28, 0, Math.PI * 2);
              c.fill();
              c.fillStyle = '#15803d';
              c.beginPath();
              c.arc(x + tile * 0.5, y + tile * 0.5, tile * 0.18, 0, Math.PI * 2);
              c.fill();
            } else if (cell.type === 'pass') {
              // Marble veining + directional arrow hint
              c.strokeStyle = 'rgba(139, 90, 43, 0.22)';
              c.lineWidth = 1;
              c.beginPath();
              c.moveTo(x + 6, y + tile * 0.35);
              c.lineTo(x + tile - 8, y + tile * 0.65);
              c.stroke();
              if (r === 3 && !cell.item) {
                c.fillStyle = 'rgba(59, 36, 22, 0.32)';
                c.font = '700 10px system-ui, sans-serif';
                c.textAlign = 'center';
                c.fillText('传菜台', x + tile * 0.5, y + tile * 0.55);
              }
            } else if (cell.type.startsWith('crate_')) {
              const ing = cell.type.replace('crate_', '');
              c.fillStyle = '#b68352';
              c.fillRect(x + 5, y + 5, tile - 10, tile - 10);
              c.strokeStyle = PAL.ink;
              c.strokeRect(x + 5, y + 5, tile - 10, tile - 10);
              drawIngIcon(x + tile * 0.5, y + tile * 0.45, tile * 0.64, ing, 'raw');
              c.fillStyle = PAL.ink;
              c.font = '700 9px system-ui, sans-serif';
              c.textAlign = 'center';
              c.fillText(ING_META[ing].label, x + tile * 0.5, y + tile - 5);
            } else if (cell.type === 'board') {
              c.fillStyle = '#f3dfc1';
              c.strokeStyle = PAL.ink;
              c.lineWidth = 1.5;
              c.beginPath();
              c.roundRect(x + 6, y + 7, tile - 12, tile - 14, 4);
              c.fill();
              c.stroke();
              // Chopping knife silhouette when idle or slashing!
              c.save();
              c.translate(x + tile * 0.72, y + tile * 0.32);
              c.rotate(cell.chopAnim > 0 ? -0.9 : -0.3);
              c.fillStyle = '#cbd5e1';
              c.fillRect(-10, -2, 12, 5);
              c.fillStyle = PAL.ink;
              c.fillRect(2, -1, 6, 3);
              c.restore();
            } else if (cell.type === 'stove') {
              // Brass gas burner + Copper skillet
              c.fillStyle = '#292524';
              c.beginPath();
              c.arc(x + tile * 0.5, y + tile * 0.5, tile * 0.36, 0, Math.PI * 2);
              c.fill();
              if (cell.item) {
                const flick = 0.8 + 0.2 * Math.sin(t * 22);
                c.strokeStyle = `rgba(249, 115, 22, ${flick})`;
                c.lineWidth = 2.5;
                c.beginPath();
                c.arc(x + tile * 0.5, y + tile * 0.5, tile * 0.38, 0, Math.PI * 2);
                c.stroke();
              }
              c.fillStyle = '#44403c';
              c.strokeStyle = PAL.copper;
              c.lineWidth = 2.5;
              c.beginPath();
              c.arc(x + tile * 0.5, y + tile * 0.5, tile * 0.28, 0, Math.PI * 2);
              c.fill();
              c.stroke();
            } else if (cell.type === 'plates') {
              for (let k = 0; k < 3; k++) {
                c.fillStyle = '#ffffff';
                c.strokeStyle = PAL.ink;
                c.lineWidth = 1.4;
                c.beginPath();
                c.arc(x + tile * 0.5, y + tile * 0.52 - k * 3, tile * 0.3, 0, Math.PI * 2);
                c.fill();
                c.stroke();
              }
              c.fillStyle = PAL.ink;
              c.font = '700 9px system-ui, sans-serif';
              c.textAlign = 'center';
              c.fillText('瓷盘', x + tile * 0.5, y + tile - 5);
            } else if (cell.type === 'serve') {
              // Brass Service Bell icon
              const scale = 1 + state.bellPulse * 0.16;
              c.save();
              c.translate(x + tile * 0.5, y + tile * 0.45);
              c.scale(scale, scale);
              c.fillStyle = '#f59e0b';
              c.strokeStyle = PAL.ink;
              c.lineWidth = 1.6;
              c.beginPath();
              c.arc(0, 3, tile * 0.24, Math.PI, 0);
              c.closePath();
              c.fill();
              c.stroke();
              c.fillRect(-tile * 0.27, 3, tile * 0.54, 4);
              c.restore();
              c.fillStyle = PAL.p1;
              c.font = '800 9px system-ui, sans-serif';
              c.textAlign = 'center';
              c.fillText('出餐口', x + tile * 0.5, y + tile - 5);
            } else if (cell.type === 'trash') {
              c.fillStyle = '#78716c';
              c.strokeStyle = PAL.ink;
              c.beginPath();
              c.arc(x + tile * 0.5, y + tile * 0.46, tile * 0.26, 0, Math.PI * 2);
              c.fill();
              c.stroke();
              c.fillStyle = PAL.ink;
              c.font = '700 9px system-ui, sans-serif';
              c.textAlign = 'center';
              c.fillText('厨余', x + tile * 0.5, y + tile - 5);
            }

            // Item sitting on this station
            if (cell.item) {
              drawItem(x + tile * 0.5, y + tile * 0.5, tile * 0.72, cell.item);

              // Progress bar for chopping or cooking or burning!
              if (cell.item.kind === 'food') {
                const it = cell.item;
                if (cell.type === 'board' && it.state === 'raw' && it.progress > 0) {
                  drawMiniBar(x + 6, y + tile - 10, tile - 12, it.progress, PAL.p2);
                } else if (cell.type === 'stove' && it.state === 'chopped') {
                  drawMiniBar(x + 6, y + tile - 10, tile - 12, it.progress, PAL.goldBright);
                } else if (cell.type === 'stove' && it.state === 'cooked') {
                  // Done badge + burn warning!
                  c.fillStyle = PAL.p2;
                  c.beginPath();
                  c.arc(x + tile - 10, y + 10, 7, 0, Math.PI * 2);
                  c.fill();
                  c.fillStyle = '#ffffff';
                  c.font = '800 10px system-ui, sans-serif';
                  c.textAlign = 'center';
                  c.fillText('✓', x + tile - 10, y + 13.5);
                  if (it.burn > 0.2) {
                    const warnCol = it.burn > 0.65 && Math.floor(t * 10) % 2 === 0 ? '#ffffff' : PAL.danger;
                    drawMiniBar(x + 6, y + tile - 10, tile - 12, it.burn, warnCol);
                  }
                }
              }
            }
          }

          // Highlight targeted station for P1 / P2
          const isP1 = p1Target && p1Target.col === col && p1Target.row === r;
          const isP2 = p2Target && p2Target.col === col && p2Target.row === r;
          if (isP1) {
            c.strokeStyle = PAL.p1;
            c.lineWidth = 3;
            c.strokeRect(x + 2.5, y + 2.5, tile - 5, tile - 5);
          }
          if (isP2) {
            const pad = isP1 ? 6 : 2.5;
            c.strokeStyle = PAL.p2;
            c.lineWidth = 3;
            c.strokeRect(x + pad, y + pad, tile - pad * 2, tile - pad * 2);
          }
        }
      }

      // Zone labels softly stenciled on floor
      c.save();
      c.globalAlpha = 0.22;
      c.fillStyle = PAL.ink;
      c.font = 'italic 700 15px Georgia, "Songti SC", serif';
      c.textAlign = 'center';
      c.fillText('P1 切配区 · PREP', ox + 3 * tile, oy + 3.55 * tile);
      c.fillText('P2 煎烤装盘 · SAUTÉ', ox + 8 * tile, oy + 3.55 * tile);
      c.restore();

      // Chefs
      drawChef(state.p1, layout, t);
      drawChef(state.p2, layout, t);

      // Particles & Floating texts
      for (const p of state.particles) {
        c.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        c.fillStyle = p.color;
        c.beginPath();
        c.arc(ox + p.gx * tile, oy + p.gy * tile, p.r, 0, Math.PI * 2);
        c.fill();
      }
      c.globalAlpha = 1;

      for (const f of state.floats) {
        c.globalAlpha = clamp(f.life / f.maxLife, 0, 1);
        c.font = '800 13px system-ui, -apple-system, sans-serif';
        c.textAlign = 'center';
        c.fillStyle = PAL.paper;
        c.fillText(f.text, ox + f.gx * tile + 1, oy + f.gy * tile + 1);
        c.fillStyle = f.color;
        c.fillText(f.text, ox + f.gx * tile, oy + f.gy * tile);
      }
      c.globalAlpha = 1;
    }

    function drawMiniBar(x, y, w, frac, color) {
      c.fillStyle = PAL.ink;
      c.fillRect(x - 1, y - 1, w + 2, 7);
      c.fillStyle = '#f5ebe0';
      c.fillRect(x, y, w, 5);
      c.fillStyle = color;
      c.fillRect(x, y, w * clamp(frac, 0, 1), 5);
    }

    function drawBottomBar() {
      c.save();
      const fy = H - 36;
      c.fillStyle = '#efe3d1';
      c.fillRect(0, fy, W, 36);
      c.strokeStyle = PAL.ink;
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(0, fy);
      c.lineTo(W, fy);
      c.stroke();

      c.textBaseline = 'middle';
      c.font = '700 11.5px system-ui, -apple-system, sans-serif';
      c.textAlign = 'left';
      c.fillStyle = PAL.p1;
      c.fillText('P1 左厨: [WASD]移动  [F]拿取/切配/放传菜台', 16, fy + 18);
      c.textAlign = 'right';
      c.fillStyle = PAL.p2;
      c.fillText('P2 右厨: [IKJL]移动  [Enter]煎烤/装盘/按铃出餐', W - 16, fy + 18);
      c.restore();
    }

    function drawFinishOverlay() {
      if (state.phase !== 'finished') return;
      c.fillStyle = 'rgba(59, 36, 22, 0.62)';
      c.fillRect(0, 0, W, H);

      const cw = Math.min(440, W - 36);
      const ch = 296;
      const cx = (W - cw) * 0.5;
      const cy = (H - ch) * 0.5;

      // Illustrated French Menu Card
      c.fillStyle = PAL.creamCard;
      c.strokeStyle = PAL.ink;
      c.lineWidth = 3;
      c.beginPath();
      c.roundRect(cx, cy, cw, ch, 12);
      c.fill();
      c.stroke();
      c.strokeStyle = '#d97706';
      c.lineWidth = 1.5;
      c.strokeRect(cx + 8, cy + 8, cw - 16, ch - 16);

      const stars = getStars(state.score);
      const rank = stars === 3 ? '米其林三星主厨！' : stars === 2 ? '巴黎人气名厨！' : stars === 1 ? '法式小馆达标！' : '厨房还需多磨合！';

      c.textAlign = 'center';
      c.fillStyle = PAL.p1;
      c.font = '800 24px Georgia, "Songti SC", serif';
      c.fillText('90秒晚市营业结算', W * 0.5, cy + 44);

      c.font = '800 36px system-ui, sans-serif';
      c.fillStyle = '#f59e0b';
      c.fillText('★'.repeat(stars) + '☆'.repeat(3 - stars), W * 0.5, cy + 88);

      c.fillStyle = PAL.ink;
      c.font = '700 17px Georgia, "Songti SC", serif';
      c.fillText(`${rank}  ·  总分 ${state.score}`, W * 0.5, cy + 122);

      c.fillStyle = PAL.inkSoft;
      c.font = '600 13px system-ui, -apple-system, sans-serif';
      c.fillText(`成功出餐 ${state.served} 道  ·  最高连击 x${Math.max(1, state.maxCombo)}  ·  超时 ${state.missed}`, W * 0.5, cy + 154);
      c.fillText(`P1切配 ${state.p1Chops} 次  ·  P2煎烤 ${state.p2Sears} 次  ·  历史最高 ${ctx.getBestScore()}`, W * 0.5, cy + 178);
      c.fillText(`三星标准: ★${STAR_THRESHOLDS[0]}  ★★${STAR_THRESHOLDS[1]}  ★★★${STAR_THRESHOLDS[2]}`, W * 0.5, cy + 202);

      // Rematch button
      const bw = 220, bh = 44;
      const bx = W * 0.5 - bw * 0.5;
      const by = cy + 226;
      rematchRect = { x: bx, y: by, w: bw, h: bh };
      c.fillStyle = PAL.p2;
      c.strokeStyle = PAL.ink;
      c.lineWidth = 2;
      c.beginPath();
      c.roundRect(bx, by, bw, bh, 8);
      c.fill();
      c.stroke();

      c.fillStyle = '#fffbf2';
      c.font = '800 15px system-ui, -apple-system, sans-serif';
      c.fillText('再来一局  [Space / Enter]', W * 0.5, by + 27);
    }

    function render(t) {
      c.fillStyle = PAL.paper;
      c.fillRect(0, 0, W, H);
      const pat = getPaperPattern();
      if (pat) {
        c.fillStyle = pat;
        c.fillRect(0, 0, W, H);
      }

      const layout = getLayout();
      c.save();
      if (state.shake > 0.2) {
        c.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
      }
      drawKitchen(layout, t);
      c.restore();

      drawTopRail();
      drawBottomBar();
      drawFinishOverlay();
    }

    ctx.onKey((e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      held.add(e.code);
      if (e.repeat) return;

      if (state.phase === 'finished') {
        if (e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter') resetMatch();
        return;
      }

      if (e.code === 'KeyF') interact(state.p1);
      if (e.code === 'Enter' || e.code === 'NumpadEnter') interact(state.p2);
    }, 'keydown');

    ctx.onKey((e) => {
      held.delete(e.code);
    }, 'keyup');

    const onClick = (e) => {
      if (state.phase !== 'finished') return;
      const rect = view.canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      if (mx >= rematchRect.x && mx <= rematchRect.x + rematchRect.w &&
          my >= rematchRect.y && my <= rematchRect.y + rematchRect.h) {
        resetMatch();
      }
    };
    const onBlur = () => held.clear();
    window.addEventListener('blur', onBlur);
    ctx.addCleanup(() => window.removeEventListener('blur', onBlur));

    view.canvas.addEventListener('click', onClick);
    ctx.addCleanup(() => view.canvas.removeEventListener('click', onClick));

    ctx.onResize(() => {
      const sz = view.resize();
      W = sz.w;
      H = sz.h;
    });

    resetMatch();
    ctx.raf((dt, t) => {
      update(dt);
      render(t);
    });

    return {
      destroy() {},
      restart() {
        held.clear();
        resetMatch();
      },
    };
  },
};
