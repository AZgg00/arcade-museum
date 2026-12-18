// p029 - 双人蜂巢孢子大战 (2P Botanical Hexxagon)
// Visual Style: 热带植物水彩标本 (Tropical Botanical Watercolor Herbarium)
// Palette: ['#f5f1e6', '#2d6a4f', '#d95d39']

export default {
  id: 'p029',
  mount(container, ctx) {
    const { clamp, lerp, dist, createSeededRng, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w, H = view.h;

    const PAL = {
      paper: '#f5f1e6',
      paperWarm: '#ece4d2',
      ink: '#2a2c24',
      inkSoft: 'rgba(42, 44, 36, 0.58)',
      inkLine: 'rgba(42, 44, 36, 0.22)',
      p1: '#2d6a4f',
      p1Light: '#52b788',
      p1Deep: '#1b4332',
      p1Wash: 'rgba(45, 106, 79, 0.18)',
      p2: '#d95d39',
      p2Light: '#f48c64',
      p2Deep: '#8c2f19',
      p2Wash: 'rgba(217, 93, 57, 0.18)',
      gold: '#c99738',
      hollow: '#d5ccb8',
      hollowDeep: '#a69a82',
      cellFill: '#faf6ec',
      cellHover: '#fffdf7',
    };

    const DIRS = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];
    const RADIUS = 4;
    const SERIES_TARGET = 2; // BO3 (First to 2 rounds)

    const PLATES = [
      { id: 'classic', name: '经典三泉', hollows: [[0, -1], [1, 0], [-1, 1]] },
      { id: 'atoll', name: '翡翠环礁', hollows: [[0, 0], [-2, 0], [2, 0], [0, -2], [0, 2], [2, -2], [-2, 2]] },
      { id: 'full', name: '满巢盛放', hollows: [] },
    ];

    const keyOf = (q, r) => `${q},${r}`;
    const hexDist = (a, b) => (Math.abs(a.q - b.q) + Math.abs(a.r - b.r) + Math.abs((a.q + a.r) - (b.q + b.r))) * 0.5;

    let bgCanvas = null, bgW = 0, bgH = 0;
    let plateIdx = 0;
    let seriesWins = [0, 0];
    let roundNum = 1;

    // Board & match state
    let cells = [];
    let cellMap = new Map();
    let turn = 1; // 1 = P1 Emerald, 2 = P2 Terracotta
    let selectedKey = null;
    let hoverKey = null;
    let lastMove = null; // { fromKey, toKey, type }
    let phase = 'playing'; // 'playing' | 'animating' | 'autofill' | 'roundover' | 'matchover'
    let roundWinner = 0; // 0 tie, 1 P1, 2 P2
    let p1Count = 3, p2Count = 3, emptyCount = 52;
    let moveCount = 0;
    let bestComboTurn = [0, 0];
    let shake = 0;
    let clock = 0;

    // Keyboard cursor (only shown if player uses keyboard)
    let kbActive = false;
    let kbCursorKey = '0,-4';

    // Animations & VFX
    let travelAnim = null; // { player, from, to, type, t, dur, converts }
    let convertQueue = []; // [{ cell, toPlayer, delay }]
    let autoFillQueue = []; // [{ cell, toPlayer, timer }]
    let autoFillTimer = 0;
    let particles = [];
    let ripples = [];
    let callouts = [];

    // Interactive UI hit rects
    let plateBtnRects = [];
    let actionBtnRect = { x: 0, y: 0, w: 0, h: 0 };

    function getLayout() {
      const topH = clamp(H * 0.155, 76, 108);
      const botH = clamp(H * 0.115, 52, 74);
      const availW = Math.max(260, W - 48);
      const availH = Math.max(220, H - topH - botH);
      const sizeW = availW / (Math.sqrt(3) * (RADIUS * 2 + 1.35));
      const sizeH = availH / (RADIUS * 3 + 2.45);
      const hexSize = clamp(Math.min(sizeW, sizeH), 16, 44);
      const cx = W * 0.5;
      const cy = topH + availH * 0.5;
      return { topH, botH, hexSize, cx, cy };
    }

    function hexToPixel(q, r, lay) {
      return {
        x: lay.cx + lay.hexSize * Math.sqrt(3) * (q + r * 0.5),
        y: lay.cy + lay.hexSize * 1.5 * r,
      };
    }

    function buildBotanicalBackdrop() {
      if (bgCanvas && bgW === W && bgH === H) return;
      bgW = W; bgH = H;
      bgCanvas = document.createElement('canvas');
      bgCanvas.width = W; bgCanvas.height = H;
      const g = bgCanvas.getContext('2d');
      const rng = createSeededRng(29137);

      // Warm archival watercolor cotton paper
      const grad = g.createRadialGradient(W * 0.5, H * 0.45, 30, W * 0.5, H * 0.5, Math.max(W, H) * 0.78);
      grad.addColorStop(0, '#faf6ec');
      grad.addColorStop(0.65, PAL.paper);
      grad.addColorStop(1, '#e5dcc7');
      g.fillStyle = grad;
      g.fillRect(0, 0, W, H);

      // Soft botanical watercolor pigment washes in corners
      const washes = [
        { x: W * 0.08, y: H * 0.16, r: Math.min(W, H) * 0.34, col: 'rgba(45, 106, 79, 0.085)' },
        { x: W * 0.92, y: H * 0.84, r: Math.min(W, H) * 0.34, col: 'rgba(217, 93, 57, 0.085)' },
        { x: W * 0.88, y: H * 0.18, r: Math.min(W, H) * 0.25, col: 'rgba(201, 151, 56, 0.065)' },
        { x: W * 0.12, y: H * 0.85, r: Math.min(W, H) * 0.26, col: 'rgba(82, 183, 136, 0.065)' },
      ];
      for (const w of washes) {
        const wg = g.createRadialGradient(w.x, w.y, 4, w.x, w.y, w.r);
        wg.addColorStop(0, w.col);
        wg.addColorStop(1, 'rgba(245, 241, 230, 0)');
        g.fillStyle = wg;
        g.beginPath();
        g.arc(w.x, w.y, w.r, 0, Math.PI * 2);
        g.fill();
      }

      // Pressed tropical fern fronds in corners (watercolor ink silhouettes)
      function drawFern(ox, oy, angle, scale, col) {
        g.save();
        g.translate(ox, oy);
        g.rotate(angle);
        g.scale(scale, scale);
        g.strokeStyle = col;
        g.fillStyle = col;
        g.lineWidth = 1.6;
        g.beginPath();
        g.moveTo(0, 0);
        g.quadraticCurveTo(55, -16, 130, -4);
        g.stroke();
        for (let i = 1; i <= 10; i++) {
          const t = i / 11;
          const bx = t * 124;
          const by = -Math.sin(t * Math.PI) * 11;
          const len = (1 - t * 0.68) * 32;
          for (const side of [-1, 1]) {
            g.beginPath();
            g.moveTo(bx, by);
            g.quadraticCurveTo(bx + len * 0.45, by + side * len * 0.65, bx + len * 0.85, by + side * len);
            g.quadraticCurveTo(bx + len * 0.2, by + side * len * 0.72, bx, by);
            g.fill();
          }
        }
        g.restore();
      }
      const sFern = clamp(Math.min(W, H) / 560, 0.72, 1.25);
      drawFern(18, H - 18, -0.82, sFern, 'rgba(45, 106, 79, 0.13)');
      drawFern(22, 22, 0.62, sFern * 0.85, 'rgba(45, 106, 79, 0.10)');
      drawFern(W - 18, 22, 2.38, sFern, 'rgba(217, 93, 57, 0.12)');
      drawFern(W - 22, H - 18, -2.52, sFern * 0.88, 'rgba(217, 93, 57, 0.11)');

      // Fine paper fiber speckles
      for (let i = 0; i < Math.floor((W * H) / 480); i++) {
        const px = rng() * W, py = rng() * H;
        g.fillStyle = rng() > 0.5 ? 'rgba(92, 74, 48, 0.045)' : 'rgba(255, 255, 255, 0.22)';
        g.fillRect(px, py, 1.5, 1.5);
      }

      // Vintage archival herbarium double-line frame
      const m = 10;
      g.strokeStyle = 'rgba(42, 44, 36, 0.20)';
      g.lineWidth = 1.2;
      g.strokeRect(m, m, W - m * 2, H - m * 2);
      g.strokeStyle = 'rgba(42, 44, 36, 0.10)';
      g.lineWidth = 0.8;
      g.strokeRect(m + 4, m + 4, W - (m + 4) * 2, H - (m + 4) * 2);
    }

    function initBoard() {
      cells = [];
      cellMap = new Map();
      const hollows = new Set(PLATES[plateIdx].hollows.map(([q, r]) => keyOf(q, r)));

      for (let q = -RADIUS; q <= RADIUS; q++) {
        const r1 = Math.max(-RADIUS, -q - RADIUS);
        const r2 = Math.min(RADIUS, -q + RADIUS);
        for (let r = r1; r <= r2; r++) {
          const k = keyOf(q, r);
          const cell = {
            q, r, key: k,
            blocked: hollows.has(k),
            owner: 0, // 0 empty, 1 P1, 2 P2
            scale: 1,
            pulse: Math.random() * Math.PI * 2,
            flipAnim: 0, // >0 while flipping
            flipFrom: 0,
            seed: ((q + 11) * 73 + (r + 17) * 151) & 1023,
          };
          cells.push(cell);
          cellMap.set(k, cell);
        }
      }

      // Classic alternating 6-corner Hexxagon start
      const p1Start = [[0, -4], [4, 0], [-4, 4]];
      const p2Start = [[4, -4], [0, 4], [-4, 0]];
      for (const [q, r] of p1Start) cellMap.get(keyOf(q, r)).owner = 1;
      for (const [q, r] of p2Start) cellMap.get(keyOf(q, r)).owner = 2;

      turn = roundNum % 2 === 1 ? 1 : 2;
      selectedKey = null;
      hoverKey = null;
      lastMove = null;
      phase = 'playing';
      roundWinner = 0;
      moveCount = 0;
      travelAnim = null;
      convertQueue = [];
      autoFillQueue = [];
      particles = [];
      ripples = [];
      callouts = [];
      kbCursorKey = turn === 1 ? '0,-4' : '4,-4';

      recount();
      ctx.reportState('playing');
      syncHud();
    }

    function recount() {
      let c1 = 0, c2 = 0, emp = 0;
      for (const cell of cells) {
        if (cell.blocked) continue;
        if (cell.owner === 1) c1++;
        else if (cell.owner === 2) c2++;
        else emp++;
      }
      p1Count = c1; p2Count = c2; emptyCount = emp;
      ctx.reportScore(Math.max(p1Count, p2Count));
    }

    function syncHud() {
      const turnLabel = turn === 1 ? 'P1 翡翠回合' : 'P2 赤陶回合';
      ctx.setHudInfo(`P1 ${p1Count} : ${p2Count} P2 ｜ BO3 ${seriesWins[0]}-${seriesWins[1]} ｜ ${turnLabel}`);
    }

    function getNeighbors(cell) {
      const list = [];
      for (const [dq, dr] of DIRS) {
        const n = cellMap.get(keyOf(cell.q + dq, cell.r + dr));
        if (n && !n.blocked) list.push(n);
      }
      return list;
    }

    function getValidTargets(fromCell) {
      const cloneTargets = [];
      const leapTargets = [];
      for (const cell of cells) {
        if (cell.blocked || cell.owner !== 0) continue;
        const d = hexDist(fromCell, cell);
        if (d === 1) cloneTargets.push(cell);
        else if (d === 2) leapTargets.push(cell);
      }
      return { cloneTargets, leapTargets };
    }

    function playerHasMoves(player) {
      for (const cell of cells) {
        if (cell.owner !== player) continue;
        for (const other of cells) {
          if (!other.blocked && other.owner === 0 && hexDist(cell, other) <= 2) return true;
        }
      }
      return false;
    }

    function spawnPollen(x, y, player, count = 12, speed = 85) {
      const cols = player === 1
        ? [PAL.p1, PAL.p1Light, '#95d5b2', PAL.gold]
        : [PAL.p2, PAL.p2Light, '#f7b267', '#f5f1e6'];
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = speed * (0.35 + Math.random() * 0.85);
        particles.push({
          x, y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 16,
          r: 2.2 + Math.random() * 3.8,
          col: cols[i % cols.length],
          life: 0.48 + Math.random() * 0.42,
          maxLife: 0.9,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 6,
          petal: i % 2 === 0,
        });
      }
    }

    function spawnRipple(x, y, player, maxR) {
      ripples.push({
        x, y,
        r: 6,
        maxR,
        col: player === 1 ? PAL.p1 : PAL.p2,
        life: 0.52,
        maxLife: 0.52,
      });
    }

    function addCallout(x, y, text, color, size = 18) {
      callouts.push({ x, y, vy: -34, text, color, size, life: 1.15, maxLife: 1.15 });
    }

    function playBotanicalChime(step, player) {
      const scale = player === 1
        ? [329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99]
        : [293.66, 349.23, 440.0, 493.88, 587.33, 659.25, 739.99];
      const f = scale[Math.min(step, scale.length - 1)];
      ctx.audio.playTone(f, 0.22, 'triangle', 0.24);
      ctx.audio.playTone(f * 2, 0.14, 'sine', 0.08);
    }

    function executeMove(fromCell, toCell) {
      const d = hexDist(fromCell, toCell);
      if (d !== 1 && d !== 2) return;
      const moveType = d === 1 ? 'clone' : 'leap';
      const player = turn;
      const lay = getLayout();
      const pFrom = hexToPixel(fromCell.q, fromCell.r, lay);
      const pTo = hexToPixel(toCell.q, toCell.r, lay);

      selectedKey = null;
      lastMove = { fromKey: fromCell.key, toKey: toCell.key, type: moveType };
      moveCount++;

      if (moveType === 'leap') {
        fromCell.owner = 0;
        ctx.audio.playTone(player === 1 ? 310 : 280, 0.15, 'sine', 0.22, player === 1 ? 520 : 460);
      } else {
        fromCell.scale = 1.24;
        ctx.audio.sfx('click', 'wood');
      }

      spawnPollen(pFrom.x, pFrom.y, player, 8, 55);

      const enemiesToFlip = getNeighbors(toCell).filter(n => n.owner === 3 - player);
      phase = 'animating';
      travelAnim = {
        player,
        from: fromCell,
        to: toCell,
        type: moveType,
        t: 0,
        dur: moveType === 'clone' ? 0.18 : 0.25,
        converts: enemiesToFlip,
      };
    }

    function finishTravelAndAssimilate() {
      const anim = travelAnim;
      travelAnim = null;
      const lay = getLayout();
      const pTo = hexToPixel(anim.to.q, anim.to.r, lay);

      anim.to.owner = anim.player;
      anim.to.scale = 1.32;
      spawnPollen(pTo.x, pTo.y, anim.player, 14, 92);
      spawnRipple(pTo.x, pTo.y, anim.player, lay.hexSize * (anim.converts.length > 0 ? 3.2 : 1.7));

      if (anim.converts.length > 0) {
        bestComboTurn[anim.player - 1] = Math.max(bestComboTurn[anim.player - 1], anim.converts.length);
        if (anim.converts.length >= 3) {
          shake = Math.min(9, 3.5 + anim.converts.length * 1.1);
          addCallout(pTo.x, pTo.y - lay.hexSize, `+${anim.converts.length} 逆转同化!`, anim.player === 1 ? PAL.p1Deep : PAL.p2Deep, 22);
        } else {
          addCallout(pTo.x, pTo.y - lay.hexSize * 0.85, `+${anim.converts.length} 同化`, anim.player === 1 ? PAL.p1 : PAL.p2, 16);
        }
        anim.converts.forEach((cell, idx) => {
          convertQueue.push({ cell, toPlayer: anim.player, delay: 0.045 + idx * 0.068, step: idx });
        });
      } else {
        ctx.audio.playTone(anim.player === 1 ? 440 : 392, 0.11, 'triangle', 0.18);
        recount();
        advanceTurn();
      }
    }

    function advanceTurn() {
      recount();
      if (emptyCount === 0 || p1Count === 0 || p2Count === 0) {
        concludeRound();
        return;
      }
      turn = 3 - turn;
      if (!playerHasMoves(turn)) {
        // Authentic Hexxagon auto-fill rule
        const beneficiary = 3 - turn;
        const lay = getLayout();
        addCallout(lay.cx, lay.cy, `${turn === 1 ? '翡翠' : '赤陶'}无步可走 · 自动归巢!`, beneficiary === 1 ? PAL.p1Deep : PAL.p2Deep, 21);
        ctx.audio.sfx('bell', 'ink');
        autoFillQueue = cells
          .filter(cell => !cell.blocked && cell.owner === 0)
          .sort((a, b) => hexDist(a, { q: 0, r: 0 }) - hexDist(b, { q: 0, r: 0 }))
          .map(cell => ({ cell, toPlayer: beneficiary }));
        autoFillTimer = 0.25;
        phase = 'autofill';
        syncHud();
        return;
      }
      phase = 'playing';
      syncHud();
    }

    function concludeRound() {
      recount();
      if (p1Count > p2Count) {
        roundWinner = 1;
        seriesWins[0]++;
      } else if (p2Count > p1Count) {
        roundWinner = 2;
        seriesWins[1]++;
      } else {
        roundWinner = 0;
      }
      phase = (seriesWins[0] >= SERIES_TARGET || seriesWins[1] >= SERIES_TARGET) ? 'matchover' : 'roundover';
      ctx.audio.sfx('win', 'guzheng');
      ctx.reportState('won');
      const winText = roundWinner === 0 ? '平局!' : `P${roundWinner} 获胜!`;
      ctx.setHudInfo(`终局 P1 ${p1Count} : ${p2Count} P2 ｜ ${winText} ｜ BO3 ${seriesWins[0]}-${seriesWins[1]}`);
    }

    function nextRoundOrRematch() {
      if (phase === 'matchover') {
        seriesWins = [0, 0];
        roundNum = 1;
        bestComboTurn = [0, 0];
      } else {
        roundNum++;
      }
      initBoard();
    }

    function pickCellAt(mx, my) {
      const lay = getLayout();
      let best = null;
      let bestD = lay.hexSize * 0.94;
      for (const cell of cells) {
        if (cell.blocked) continue;
        const pt = hexToPixel(cell.q, cell.r, lay);
        const d = dist(mx, my, pt.x, pt.y);
        if (d < bestD) {
          bestD = d;
          best = cell;
        }
      }
      return best;
    }

    function handleCellInteract(cell) {
      if (phase !== 'playing' || !cell || cell.blocked) return;
      if (cell.owner === turn) {
        if (selectedKey === cell.key) {
          selectedKey = null;
        } else {
          selectedKey = cell.key;
          cell.scale = 1.15;
          ctx.audio.sfx('click', 'paper');
        }
        return;
      }
      if (selectedKey && cell.owner === 0) {
        const fromCell = cellMap.get(selectedKey);
        const d = hexDist(fromCell, cell);
        if (d === 1 || d === 2) {
          executeMove(fromCell, cell);
        } else {
          selectedKey = null;
        }
      }
    }

    function getPointerPos(e) {
      const rect = view.canvas.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    }

    function inRect(x, y, r) {
      return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
    }

    const onPointerMove = (e) => {
      kbActive = false;
      const { x, y } = getPointerPos(e);
      if (phase === 'playing') {
        if (e.__arcadeSide && ((e.__arcadeSide === 'P1' && turn !== 1) || (e.__arcadeSide === 'P2' && turn !== 2))) {
          return;
        }
        const cell = pickCellAt(x, y);
        hoverKey = cell ? cell.key : null;
        let overBtn = plateBtnRects.some(r => inRect(x, y, r));
        view.canvas.style.cursor = (cell || overBtn) ? 'pointer' : 'default';
      } else if (phase === 'roundover' || phase === 'matchover') {
        view.canvas.style.cursor = inRect(x, y, actionBtnRect) ? 'pointer' : 'default';
      } else {
        view.canvas.style.cursor = 'default';
      }
    };

    const onPointerDown = (e) => {
      ctx.audio.ensure();
      const { x, y } = getPointerPos(e);
      if (phase === 'roundover' || phase === 'matchover') {
        if (inRect(x, y, actionBtnRect)) {
          ctx.audio.sfx('click', 'wood');
          nextRoundOrRematch();
        }
        return;
      }
      for (let i = 0; i < plateBtnRects.length; i++) {
        if (inRect(x, y, plateBtnRects[i]) && plateIdx !== i) {
          plateIdx = i;
          seriesWins = [0, 0];
          roundNum = 1;
          ctx.audio.sfx('click', 'paper');
          initBoard();
          return;
        }
      }
      if (phase === 'playing') {
        if (e.__arcadeSide && ((e.__arcadeSide === 'P1' && turn !== 1) || (e.__arcadeSide === 'P2' && turn !== 2))) {
          return;
        }
        const cell = pickCellAt(x, y);
        if (cell) handleCellInteract(cell);
        else selectedKey = null;
      }
    };

    view.canvas.addEventListener('pointermove', onPointerMove);
    view.canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => {
      view.canvas.removeEventListener('pointermove', onPointerMove);
      view.canvas.removeEventListener('pointerdown', onPointerDown);
    });

    // Optional couch keyboard controls (P1: WASD+Space, P2: Arrows+Enter)
    ctx.onKey((e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if (e.repeat) return;
      ctx.audio.ensure();

      if (phase === 'roundover' || phase === 'matchover') {
        if (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyR') {
          ctx.audio.sfx('click', 'wood');
          nextRoundOrRematch();
        }
        return;
      }
      if (phase !== 'playing') return;

      const isP1Move = turn === 1 && ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space'].includes(e.code);
      const isP2Move = turn === 2 && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter'].includes(e.code);
      if (!isP1Move && !isP2Move) return;

      kbActive = true;
      const cur = cellMap.get(kbCursorKey) || cells[0];
      if ((turn === 1 && e.code === 'Space') || (turn === 2 && e.code === 'Enter')) {
        handleCellInteract(cur);
        return;
      }
      let dx = 0, dy = 0;
      if (e.code === 'KeyA' || e.code === 'ArrowLeft') dx = -1;
      if (e.code === 'KeyD' || e.code === 'ArrowRight') dx = 1;
      if (e.code === 'KeyW' || e.code === 'ArrowUp') dy = -1;
      if (e.code === 'KeyS' || e.code === 'ArrowDown') dy = 1;

      const lay = getLayout();
      const cp = hexToPixel(cur.q, cur.r, lay);
      let best = cur, bestScore = Infinity;
      for (const cand of cells) {
        if (cand.blocked || cand.key === cur.key) continue;
        const pp = hexToPixel(cand.q, cand.r, lay);
        const vx = pp.x - cp.x, vy = pp.y - cp.y;
        const proj = vx * dx + vy * dy;
        if (proj <= 5) continue;
        const perp = Math.abs(vx * dy - vy * dx);
        const sc = proj + perp * 1.1;
        if (sc < bestScore) { bestScore = sc; best = cand; }
      }
      kbCursorKey = best.key;
      hoverKey = best.key;
    }, 'keydown');

    ctx.onResize(() => {
      const sz = view.resize();
      W = sz.w; H = sz.h;
      bgCanvas = null;
    });

    // --- DRAWING HELPERS ---
    function traceHex(g, x, y, r) {
      g.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i - Math.PI / 6;
        const px = x + Math.cos(a) * r;
        const py = y + Math.sin(a) * r;
        if (i === 0) g.moveTo(px, py);
        else g.lineTo(px, py);
      }
      g.closePath();
    }

    function drawSpore(g, x, y, r, player, t, seed, extraScale = 1, alpha = 1) {
      g.save();
      g.translate(x, y);
      const breath = 1 + Math.sin(t * 2.6 + seed * 0.13) * 0.032;
      g.scale(extraScale * breath, extraScale * breath);
      g.globalAlpha = alpha;

      const base = player === 1 ? PAL.p1 : PAL.p2;
      const light = player === 1 ? PAL.p1Light : PAL.p2Light;
      const deep = player === 1 ? PAL.p1Deep : PAL.p2Deep;

      // Soft watercolor pigment bleed halo
      const halo = g.createRadialGradient(0, 0, r * 0.3, 0, 0, r * 1.18);
      halo.addColorStop(0, player === 1 ? 'rgba(45,106,79,0.28)' : 'rgba(217,93,57,0.28)');
      halo.addColorStop(1, 'rgba(245,241,230,0)');
      g.fillStyle = halo;
      g.beginPath();
      g.arc(0, 0, r * 1.18, 0, Math.PI * 2);
      g.fill();

      // Main botanical spore watercolor body
      const body = g.createRadialGradient(-r * 0.28, -r * 0.28, r * 0.1, 0, 0, r);
      body.addColorStop(0, light);
      body.addColorStop(0.68, base);
      body.addColorStop(1, deep);
      g.fillStyle = body;
      g.beginPath();
      g.arc(0, 0, r * 0.88, 0, Math.PI * 2);
      g.fill();

      // Hand-inked rim
      g.strokeStyle = deep;
      g.lineWidth = Math.max(1.2, r * 0.08);
      g.stroke();

      // Botanical specimen inner motif: P1 Emerald Fern Rosette vs P2 Terracotta Hibiscus Petals
      const petals = player === 1 ? 6 : 5;
      g.save();
      g.rotate((seed % 12) * 0.26 + Math.sin(t * 0.7 + seed) * 0.04);
      for (let i = 0; i < petals; i++) {
        g.save();
        g.rotate((Math.PI * 2 * i) / petals);
        if (player === 1) {
          g.fillStyle = 'rgba(216, 243, 220, 0.42)';
          g.beginPath();
          g.moveTo(0, -r * 0.12);
          g.quadraticCurveTo(r * 0.24, -r * 0.42, 0, -r * 0.68);
          g.quadraticCurveTo(-r * 0.24, -r * 0.42, 0, -r * 0.12);
          g.fill();
        } else {
          g.fillStyle = 'rgba(255, 232, 214, 0.45)';
          g.beginPath();
          g.ellipse(0, -r * 0.42, r * 0.22, r * 0.30, 0, 0, Math.PI * 2);
          g.fill();
        }
        g.restore();
      }
      g.restore();

      // Golden botanical stamen / dew core
      g.fillStyle = player === 1 ? '#e9f5db' : '#fde8c8';
      g.beginPath();
      g.arc(0, 0, r * 0.2, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = PAL.gold;
      g.beginPath();
      g.arc(0, 0, r * 0.1, 0, Math.PI * 2);
      g.fill();

      // Watercolor glossy dew highlight
      g.fillStyle = 'rgba(255, 255, 255, 0.38)';
      g.beginPath();
      g.ellipse(-r * 0.3, -r * 0.3, r * 0.2, r * 0.11, -0.6, 0, Math.PI * 2);
      g.fill();

      g.restore();
    }

    function drawHUD(lay) {
      // Top Herbarium Specimen Header & Score Balance Bar
      const padX = clamp(W * 0.04, 18, 42);
      const topY = 18;
      const barW = Math.min(460, W - padX * 2 - 220);
      const cx = W * 0.5;

      // Left P1 Specimen Card
      const cardW = clamp(W * 0.22, 128, 210);
      const cardH = clamp(lay.topH - 22, 52, 68);
      const drawPlayerBadge = (x, player, count, wins, alignRight) => {
        const active = (phase === 'playing' || phase === 'animating') && turn === player;
        const col = player === 1 ? PAL.p1 : PAL.p2;
        const deep = player === 1 ? PAL.p1Deep : PAL.p2Deep;
        c.save();
        c.fillStyle = active ? (player === 1 ? 'rgba(45,106,79,0.14)' : 'rgba(217,93,57,0.15)') : 'rgba(250,246,236,0.78)';
        c.strokeStyle = active ? col : PAL.inkLine;
        c.lineWidth = active ? 2.4 : 1.2;
        c.beginPath();
        c.roundRect(x, topY, cardW, cardH, 10);
        c.fill();
        c.stroke();

        // Mini spore emblem
        const sx = alignRight ? x + cardW - 24 : x + 24;
        drawSpore(c, sx, topY + cardH * 0.5, 14, player, clock, player * 17, active ? 1.06 : 0.94);

        const tx = alignRight ? x + cardW - 46 : x + 46;
        c.textAlign = alignRight ? 'right' : 'left';
        c.textBaseline = 'middle';
        c.fillStyle = deep;
        c.font = `700 ${clamp(cardH * 0.25, 12, 15)}px "Georgia", serif`;
        c.fillText(player === 1 ? 'P1 翡翠蕨孢' : 'P2 赤陶花孢', tx, topY + cardH * 0.30);

        // Big count + BO3 pips
        c.font = `800 ${clamp(cardH * 0.38, 18, 24)}px "Georgia", serif`;
        c.fillStyle = col;
        c.fillText(`${count}`, tx, topY + cardH * 0.68);

        // BO3 series pips beside count
        const pipBase = alignRight ? x + 16 : x + cardW - 16;
        for (let i = 0; i < SERIES_TARGET; i++) {
          const px = alignRight ? pipBase + i * 14 : pipBase - i * 14;
          const py = topY + cardH * 0.68;
          c.beginPath();
          c.arc(px, py, 4.5, 0, Math.PI * 2);
          if (i < wins) {
            c.fillStyle = col;
            c.fill();
          } else {
            c.strokeStyle = PAL.inkSoft;
            c.lineWidth = 1.2;
            c.stroke();
          }
        }
        c.restore();
      };

      drawPlayerBadge(padX, 1, p1Count, seriesWins[0], false);
      drawPlayerBadge(W - padX - cardW, 2, p2Count, seriesWins[1], true);

      // Center Title + Territory Balance Ribbon
      c.save();
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = PAL.ink;
      c.font = `700 ${clamp(W * 0.02, 13, 17)}px "Georgia", serif`;
      c.fillText(`第 ${roundNum} 局 · 蜂巢孢子标本`, cx, topY + 14);

      const turnText = phase === 'autofill'
        ? '全面归巢同化中...'
        : (turn === 1 ? '▶ 翡翠孢子行动' : '赤陶孢子行动 ◀');
      c.fillStyle = turn === 1 ? PAL.p1 : PAL.p2;
      c.font = `700 12px system-ui, sans-serif`;
      c.fillText(turnText, cx, topY + 32);

      // Territory ratio bar
      if (barW > 90) {
        const bx = cx - barW * 0.5;
        const by = topY + 45;
        const bh = 10;
        const tot = Math.max(1, p1Count + p2Count);
        const r1 = p1Count / tot;
        c.fillStyle = '#ddd3be';
        c.beginPath();
        c.roundRect(bx, by, barW, bh, 5);
        c.fill();

        c.fillStyle = PAL.p1;
        c.beginPath();
        c.roundRect(bx, by, Math.max(6, barW * r1), bh, [5, 0, 0, 5]);
        c.fill();

        c.fillStyle = PAL.p2;
        c.beginPath();
        c.roundRect(bx + barW * r1, by, Math.max(6, barW * (1 - r1)), bh, [0, 5, 5, 0]);
        c.fill();

        c.strokeStyle = PAL.ink;
        c.lineWidth = 1;
        c.beginPath();
        c.roundRect(bx, by, barW, bh, 5);
        c.stroke();
      }
      c.restore();

      // Bottom Footer: Control legend + Plate Layout switcher
      const footY = H - lay.botH * 0.5;
      c.save();
      c.font = `600 12px system-ui, sans-serif`;
      c.fillStyle = PAL.inkSoft;
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      const legend = W > 640
        ? '点击己方孢子 → 绿圈近邻分裂(+1) ｜ 琥珀虚环两格跃迁 ｜ 落点四周敌孢全部同化!'
        : '点己方孢子 → 近邻分裂 / 两格跃迁同化周边敌孢';
      c.fillText(legend, padX, footY);

      // Plate buttons on bottom-right
      plateBtnRects = [];
      let bx = W - padX;
      for (let i = PLATES.length - 1; i >= 0; i--) {
        const label = PLATES[i].name;
        const bw = 66, bh = 26;
        bx -= bw;
        const rect = { x: bx, y: footY - bh * 0.5, w: bw, h: bh };
        plateBtnRects[i] = rect;
        const active = plateIdx === i;
        c.fillStyle = active ? PAL.ink : 'rgba(250, 246, 236, 0.85)';
        c.strokeStyle = active ? PAL.ink : PAL.inkLine;
        c.lineWidth = 1.2;
        c.beginPath();
        c.roundRect(rect.x, rect.y, rect.w, rect.h, 6);
        c.fill();
        c.stroke();
        c.fillStyle = active ? PAL.paper : PAL.ink;
        c.font = '600 11px system-ui, sans-serif';
        c.textAlign = 'center';
        c.fillText(label, rect.x + rect.w * 0.5, rect.y + rect.h * 0.5 + 0.5);
        bx -= 6;
      }
      c.restore();
    }

    function drawEndOverlay() {
      c.save();
      c.fillStyle = 'rgba(28, 30, 24, 0.42)';
      c.fillRect(0, 0, W, H);

      const cw = clamp(W * 0.52, 300, 440);
      const ch = clamp(H * 0.48, 240, 305);
      const cx = (W - cw) * 0.5;
      const cy = (H - ch) * 0.5;

      // Specimen archival card
      c.fillStyle = '#fbf7ee';
      c.strokeStyle = roundWinner === 1 ? PAL.p1 : roundWinner === 2 ? PAL.p2 : PAL.gold;
      c.lineWidth = 3;
      c.beginPath();
      c.roundRect(cx, cy, cw, ch, 16);
      c.fill();
      c.stroke();

      c.strokeStyle = PAL.inkLine;
      c.lineWidth = 1;
      c.beginPath();
      c.roundRect(cx + 8, cy + 8, cw - 16, ch - 16, 11);
      c.stroke();

      c.textAlign = 'center';
      c.textBaseline = 'middle';

      const isMatch = phase === 'matchover';
      const title = roundWinner === 0
        ? '本局旗鼓相当 · 平局!'
        : (isMatch ? `🏆 P${roundWinner} ${roundWinner === 1 ? '翡翠蕨孢' : '赤陶花孢'} 荣膺总冠军!` : `P${roundWinner} ${roundWinner === 1 ? '翡翠蕨孢' : '赤陶花孢'} 赢得本局!`);
      c.fillStyle = roundWinner === 1 ? PAL.p1Deep : roundWinner === 2 ? PAL.p2Deep : PAL.ink;
      c.font = `800 ${clamp(cw * 0.058, 18, 24)}px "Georgia", serif`;
      c.fillText(title, W * 0.5, cy + 48);

      // Score comparison
      c.font = `800 34px "Georgia", serif`;
      c.fillStyle = PAL.p1;
      c.fillText(`${p1Count}`, W * 0.5 - 66, cy + 106);
      c.fillStyle = PAL.inkSoft;
      c.font = `700 22px "Georgia", serif`;
      c.fillText(':', W * 0.5, cy + 105);
      c.font = `800 34px "Georgia", serif`;
      c.fillStyle = PAL.p2;
      c.fillText(`${p2Count}`, W * 0.5 + 66, cy + 106);

      // Sub-stats
      c.fillStyle = PAL.inkSoft;
      c.font = '600 13px system-ui, sans-serif';
      c.fillText(`三局两胜战绩：P1 ${seriesWins[0]} 胜  —  P2 ${seriesWins[1]} 胜`, W * 0.5, cy + 148);
      c.fillText(`单步最高同化：P1 +${bestComboTurn[0]}  ｜  P2 +${bestComboTurn[1]}  ｜  总回合 ${moveCount}`, W * 0.5, cy + 174);

      // Rematch / Next Round Button
      const bw = 200, bh = 44;
      actionBtnRect = { x: W * 0.5 - bw * 0.5, y: cy + ch - 68, w: bw, h: bh };
      const btnCol = roundWinner === 2 ? PAL.p2 : PAL.p1;
      c.fillStyle = btnCol;
      c.beginPath();
      c.roundRect(actionBtnRect.x, actionBtnRect.y, bw, bh, 22);
      c.fill();
      c.fillStyle = '#fffdf7';
      c.font = '700 15px system-ui, sans-serif';
      c.fillText(isMatch ? '再来一盘 BO3 (Space)' : '进入下一局 (Space)', W * 0.5, actionBtnRect.y + bh * 0.5 + 1);
      c.restore();
    }

    function update(dt) {
      clock += dt;
      shake = Math.max(0, shake - dt * 26);

      // Smooth spring-back scale & flip animations on cells
      for (const cell of cells) {
        cell.scale = lerp(cell.scale, 1, Math.min(1, dt * 11));
        if (cell.flipAnim > 0) cell.flipAnim = Math.max(0, cell.flipAnim - dt * 4.2);
      }

      // Active travel animation (clone/leap)
      if (travelAnim) {
        travelAnim.t += dt;
        if (travelAnim.t >= travelAnim.dur) {
          finishTravelAndAssimilate();
        }
      }

      // Staggered assimilation conversions
      if (convertQueue.length > 0) {
        const lay = getLayout();
        for (let i = convertQueue.length - 1; i >= 0; i--) {
          const item = convertQueue[i];
          item.delay -= dt;
          if (item.delay <= 0) {
            item.cell.flipFrom = item.cell.owner;
            item.cell.owner = item.toPlayer;
            item.cell.flipAnim = 1;
            item.cell.scale = 1.28;
            const pt = hexToPixel(item.cell.q, item.cell.r, lay);
            spawnPollen(pt.x, pt.y, item.toPlayer, 10, 78);
            playBotanicalChime(item.step, item.toPlayer);
            convertQueue.splice(i, 1);
          }
        }
        if (convertQueue.length === 0 && !travelAnim && phase === 'animating') {
          recount();
          advanceTurn();
        }
      }

      // Auto-fill cascade when opponent has no moves
      if (phase === 'autofill') {
        autoFillTimer -= dt;
        const stepInterval = Math.min(0.055, 0.9 / Math.max(1, autoFillQueue.length));
        if (autoFillTimer <= 0 && autoFillQueue.length > 0) {
          const item = autoFillQueue.shift();
          item.cell.owner = item.toPlayer;
          item.cell.scale = 1.26;
          const lay = getLayout();
          const pt = hexToPixel(item.cell.q, item.cell.r, lay);
          spawnPollen(pt.x, pt.y, item.toPlayer, 6, 56);
          playBotanicalChime(autoFillQueue.length % 7, item.toPlayer);
          recount();
          autoFillTimer = stepInterval;
        }
        if (autoFillQueue.length === 0 && autoFillTimer <= -0.25) {
          concludeRound();
        }
      }

      // Update particles, ripples, callouts
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life -= dt;
        if (p.life <= 0) { particles.splice(i, 1); continue; }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.94;
        p.vy = p.vy * 0.94 + 28 * dt;
        p.rot += p.vrot * dt;
      }
      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i];
        rp.life -= dt;
        if (rp.life <= 0) { ripples.splice(i, 1); continue; }
        rp.r = lerp(rp.maxR, 6, rp.life / rp.maxLife);
      }
      for (let i = callouts.length - 1; i >= 0; i--) {
        const cl = callouts[i];
        cl.life -= dt;
        if (cl.life <= 0) { callouts.splice(i, 1); continue; }
        cl.y += cl.vy * dt;
        cl.vy *= 0.95;
      }
    }

    function render() {
      buildBotanicalBackdrop();
      const lay = getLayout();

      c.save();
      if (shake > 0.2) {
        c.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
      }
      c.drawImage(bgCanvas, 0, 0);

      // Compute selected cell's valid moves & hover assimilation preview
      const selCell = selectedKey ? cellMap.get(selectedKey) : null;
      const cloneSet = new Set();
      const leapSet = new Set();
      const previewFlipSet = new Set();
      let hoverValidType = null;

      if (selCell && phase === 'playing') {
        const { cloneTargets, leapTargets } = getValidTargets(selCell);
        for (const t of cloneTargets) cloneSet.add(t.key);
        for (const t of leapTargets) leapSet.add(t.key);
        if (hoverKey && (cloneSet.has(hoverKey) || leapSet.has(hoverKey))) {
          hoverValidType = cloneSet.has(hoverKey) ? 'clone' : 'leap';
          const targetCell = cellMap.get(hoverKey);
          for (const nb of getNeighbors(targetCell)) {
            if (nb.owner === 3 - turn) previewFlipSet.add(nb.key);
          }
        }
      }

      // Soft botanical plate shadow behind hex board
      const plateR = lay.hexSize * (RADIUS * 1.75 + 1.3);
      const plateGrad = c.createRadialGradient(lay.cx, lay.cy, plateR * 0.25, lay.cx, lay.cy, plateR);
      plateGrad.addColorStop(0, 'rgba(42, 44, 36, 0.055)');
      plateGrad.addColorStop(1, 'rgba(42, 44, 36, 0)');
      c.fillStyle = plateGrad;
      c.beginPath();
      c.arc(lay.cx, lay.cy, plateR, 0, Math.PI * 2);
      c.fill();

      // Draw all hex cells
      for (const cell of cells) {
        const pt = hexToPixel(cell.q, cell.r, lay);
        const hr = lay.hexSize * 0.945;

        if (cell.blocked) {
          // Blocked dew hollow / mossy stone recess
          traceHex(c, pt.x, pt.y, hr * 0.86);
          c.fillStyle = PAL.hollow;
          c.fill();
          c.strokeStyle = PAL.hollowDeep;
          c.lineWidth = 1.2;
          c.stroke();
          // Decorative pressed seed-pod lines
          c.strokeStyle = 'rgba(84, 76, 62, 0.28)';
          c.beginPath();
          c.arc(pt.x, pt.y, hr * 0.36, 0, Math.PI * 2);
          c.stroke();
          continue;
        }

        const isSel = selectedKey === cell.key;
        const isClone = cloneSet.has(cell.key);
        const isLeap = leapSet.has(cell.key);
        const isHover = hoverKey === cell.key;
        const isLastTo = lastMove && lastMove.toKey === cell.key;

        traceHex(c, pt.x, pt.y, hr);
        if (isSel) {
          c.fillStyle = turn === 1 ? 'rgba(45, 106, 79, 0.20)' : 'rgba(217, 93, 57, 0.20)';
        } else if (isClone) {
          c.fillStyle = isHover
            ? (turn === 1 ? 'rgba(82, 183, 136, 0.36)' : 'rgba(244, 140, 100, 0.36)')
            : (turn === 1 ? 'rgba(82, 183, 136, 0.19)' : 'rgba(244, 140, 100, 0.19)');
        } else if (isLeap) {
          c.fillStyle = isHover ? 'rgba(201, 151, 56, 0.30)' : 'rgba(201, 151, 56, 0.13)';
        } else if (isHover && cell.owner === turn && phase === 'playing') {
          c.fillStyle = PAL.cellHover;
        } else {
          c.fillStyle = PAL.cellFill;
        }
        c.fill();

        // Cell ink border
        c.strokeStyle = isSel
          ? (turn === 1 ? PAL.p1 : PAL.p2)
          : isClone
            ? (turn === 1 ? PAL.p1 : PAL.p2)
            : isLeap
              ? PAL.gold
              : 'rgba(62, 60, 48, 0.25)';
        c.lineWidth = isSel ? 2.6 : (isClone || isLeap) ? 1.8 : 1.05;
        if (isLeap && !isHover) c.setLineDash([4, 3]);
        c.stroke();
        c.setLineDash([]);

        // Move target indicator glyph inside empty valid cells
        if (isClone || isLeap) {
          const pulse = 0.72 + Math.sin(clock * 5.2 + cell.seed) * 0.22;
          c.save();
          c.globalAlpha = isHover ? 0.95 : pulse * 0.72;
          c.fillStyle = isClone ? (turn === 1 ? PAL.p1 : PAL.p2) : PAL.gold;
          if (isClone) {
            c.beginPath();
            c.arc(pt.x, pt.y, lay.hexSize * 0.22, 0, Math.PI * 2);
            c.fill();
          } else {
            c.strokeStyle = PAL.gold;
            c.lineWidth = 2;
            c.beginPath();
            c.arc(pt.x, pt.y, lay.hexSize * 0.25, 0, Math.PI * 2);
            c.stroke();
          }
          c.restore();
        }

        // Last move subtle botanical dot
        if (isLastTo) {
          c.fillStyle = PAL.gold;
          c.beginPath();
          c.arc(pt.x, pt.y - hr * 0.66, 3, 0, Math.PI * 2);
          c.fill();
        }

        // Draw occupying spore
        if (cell.owner !== 0) {
          const flipSquash = cell.flipAnim > 0 ? Math.abs(Math.cos(cell.flipAnim * Math.PI)) : 1;
          const displayOwner = (cell.flipAnim > 0.5 && cell.flipFrom) ? cell.flipFrom : cell.owner;
          c.save();
          c.translate(pt.x, pt.y);
          c.scale(Math.max(0.14, flipSquash), 1);
          drawSpore(c, 0, 0, lay.hexSize * 0.66, displayOwner, clock, cell.seed, cell.scale);
          c.restore();

          // Preview assimilation target ring when hovering a valid move!
          if (previewFlipSet.has(cell.key)) {
            c.save();
            c.strokeStyle = turn === 1 ? PAL.p1 : PAL.p2;
            c.lineWidth = 2.6;
            c.setLineDash([4, 3]);
            c.beginPath();
            c.arc(pt.x, pt.y, lay.hexSize * 0.74 + Math.sin(clock * 12) * 2, 0, Math.PI * 2);
            c.stroke();
            c.restore();
          }
        }

        // Keyboard cursor highlight
        if (kbActive && kbCursorKey === cell.key && phase === 'playing') {
          traceHex(c, pt.x, pt.y, hr * 1.03);
          c.strokeStyle = PAL.ink;
          c.lineWidth = 2.2;
          c.stroke();
        }
      }

      // Hover path trajectory arrow + capture count badge
      if (selCell && hoverValidType && hoverKey) {
        const toCell = cellMap.get(hoverKey);
        const p1 = hexToPixel(selCell.q, selCell.r, lay);
        const p2 = hexToPixel(toCell.q, toCell.r, lay);
        c.save();
        c.strokeStyle = hoverValidType === 'clone' ? (turn === 1 ? PAL.p1 : PAL.p2) : PAL.gold;
        c.lineWidth = 2.5;
        c.setLineDash([6, 4]);
        c.beginPath();
        c.moveTo(p1.x, p1.y);
        const mx = (p1.x + p2.x) * 0.5;
        const my = (p1.y + p2.y) * 0.5 - (hoverValidType === 'leap' ? 28 : 8);
        c.quadraticCurveTo(mx, my, p2.x, p2.y);
        c.stroke();
        c.setLineDash([]);

        // Ghost preview spore + badge
        drawSpore(c, p2.x, p2.y, lay.hexSize * 0.62, turn, clock, 7, 1, 0.52);
        const badgeText = previewFlipSet.size > 0
          ? `${hoverValidType === 'clone' ? '分裂' : '跃迁'} +${previewFlipSet.size}同化`
          : (hoverValidType === 'clone' ? '+1 分裂' : '跃迁');
        c.font = '700 11px system-ui, sans-serif';
        const tw = c.measureText(badgeText).width + 14;
        c.fillStyle = PAL.ink;
        c.beginPath();
        c.roundRect(p2.x - tw * 0.5, p2.y - lay.hexSize - 12, tw, 20, 10);
        c.fill();
        c.fillStyle = '#fffdf7';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(badgeText, p2.x, p2.y - lay.hexSize - 2);
        c.restore();
      }

      // Active leaping/cloning spore animation
      if (travelAnim) {
        const p1 = hexToPixel(travelAnim.from.q, travelAnim.from.r, lay);
        const p2 = hexToPixel(travelAnim.to.q, travelAnim.to.r, lay);
        const u = clamp(travelAnim.t / travelAnim.dur, 0, 1);
        const ease = 1 - Math.pow(1 - u, 3);
        const x = lerp(p1.x, p2.x, ease);
        const arcH = travelAnim.type === 'leap' ? Math.sin(u * Math.PI) * lay.hexSize * 1.45 : Math.sin(u * Math.PI) * 8;
        const y = lerp(p1.y, p2.y, ease) - arcH;
        const sc = 1 + Math.sin(u * Math.PI) * (travelAnim.type === 'leap' ? 0.32 : 0.16);
        if (travelAnim.type === 'leap') {
          c.fillStyle = 'rgba(42, 44, 36, 0.18)';
          c.beginPath();
          c.ellipse(x, lerp(p1.y, p2.y, ease) + 8, lay.hexSize * 0.45, lay.hexSize * 0.22, 0, 0, Math.PI * 2);
          c.fill();
        }
        drawSpore(c, x, y, lay.hexSize * 0.66, travelAnim.player, clock, 33, sc);
      }

      // Watercolor ripples
      for (const rp of ripples) {
        c.save();
        c.globalAlpha = (rp.life / rp.maxLife) * 0.55;
        c.strokeStyle = rp.col;
        c.lineWidth = 3 * (rp.life / rp.maxLife);
        c.beginPath();
        c.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
        c.stroke();
        c.restore();
      }

      // Pollen & petal particles
      for (const p of particles) {
        c.save();
        c.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        c.translate(p.x, p.y);
        c.rotate(p.rot);
        c.fillStyle = p.col;
        c.beginPath();
        if (p.petal) c.ellipse(0, 0, p.r * 1.35, p.r * 0.65, 0, 0, Math.PI * 2);
        else c.arc(0, 0, p.r, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }

      // Floating watercolor callouts
      for (const cl of callouts) {
        c.save();
        c.globalAlpha = clamp(cl.life / cl.maxLife, 0, 1);
        c.font = `800 ${cl.size}px "Georgia", serif`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.lineWidth = 4;
        c.strokeStyle = '#faf6ec';
        c.strokeText(cl.text, cl.x, cl.y);
        c.fillStyle = cl.color;
        c.fillText(cl.text, cl.x, cl.y);
        c.restore();
      }

      drawHUD(lay);
      if (phase === 'roundover' || phase === 'matchover') drawEndOverlay();
      c.restore();
    }

    initBoard();

    ctx.raf((dt) => {
      update(dt);
      render();
    });

    return {
      restart() {
        seriesWins = [0, 0];
        roundNum = 1;
        bestComboTurn = [0, 0];
        initBoard();
      },
      destroy() {},
    };
  },
};
