// p027 - 双人丝绒黑白棋 (2P Velvet Reversi)
// Visual Style: 翡翠绒布黄铜棋桌 (古典与桌游 / Emerald Velvet & Brushed Brass Parlor Table)
// Palette: ['#114b34', '#d4af37', '#f8fafc']

export default {
  id: 'p027',
  mount(container, ctx) {
    const { clamp, lerp, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;

    const PAL = {
      feltCenter: '#165b3f',
      feltMid: '#114b34',
      feltDeep: '#092c1e',
      boardFeltA: '#13543a',
      boardFeltB: '#0f4730',
      mahoganyDark: '#1d100a',
      mahoganyMid: '#361e13',
      mahoganyWarm: '#4f2c1c',
      brassBright: '#f3dc87',
      brass: '#d4af37',
      brassMid: '#a88424',
      brassDark: '#694f12',
      ivory: '#f8fafc',
      ivoryShade: '#cbd5e1',
      obsidian: '#11161d',
      obsidianMid: '#232c38',
      obsidianRim: '#3f4b5b',
      cream: '#f6ecd3',
      crimson: '#dc2626',
    };

    const DIRS = [
      [-1, -1], [-1, 0], [-1, 1],
      [0, -1],           [0, 1],
      [1, -1],  [1, 0],  [1, 1],
    ];
    const COL_LABELS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];

    // Persistent session streak & match tally (连胜战绩板)
    const series = {
      p1Wins: 0,
      p2Wins: 0,
      draws: 0,
      streakWho: 0, // 1 or 2
      streakCount: 0,
      bestStreak: 0,
    };

    // Game state
    let board = [];
    let turn = 1; // 1 = Black (P1), 2 = White (P2)
    let phase = 'playing'; // 'playing' | 'passing' | 'gameover'
    let showHints = true;
    let legalMap = new Map(); // "r,c" -> array of { r, c, dist }
    let history = [];
    let lastMove = null; // { r, c, player, flips }
    let hoverCell = null; // { r, c }
    let kbCursor = { 1: { r: 2, c: 3 }, 2: { r: 5, c: 4 } };
    let usingKbCursor = false;

    // Step timer & move statistics (步时统计)
    let moveTimer = 0;
    let stats = {};
    let totalMoves = 0;

    // Animations & visual juice
    let discAnims = new Map(); // "r,c" -> { from, to, delay, elapsed, dur, isPlace, soundPlayed }
    let particles = [];
    let rings = [];
    let callouts = [];
    let passTimer = 0;
    let passText = '';
    let placeCooldown = 0;
    let shakeTime = 0;
    let shakeMag = 0;
    let winWaveTime = 0;
    let winner = 0; // 0 = draw, 1 = P1, 2 = P2
    let elapsedTotal = 0;

    // Layout & clickable UI rects
    let layout = {
      wide: true,
      boardX: 0, boardY: 0, boardSize: 0, cell: 0, framePad: 0,
      leftPanel: null, rightPanel: null, topBar: null, bottomBar: null,
    };
    const buttons = {
      hints: { x: 0, y: 0, w: 0, h: 0 },
      undo: { x: 0, y: 0, w: 0, h: 0 },
      reset: { x: 0, y: 0, w: 0, h: 0 },
      rematch: { x: 0, y: 0, w: 0, h: 0 },
    };
    let hoveredBtn = null;

    function keyOf(r, c) {
      return `${r},${c}`;
    }

    function inBounds(r, c) {
      return r >= 0 && r < 8 && c >= 0 && c < 8;
    }

    function getFlips(b, r, col, player) {
      if (!inBounds(r, col) || b[r][col] !== 0) return [];
      const opp = 3 - player;
      const flips = [];
      for (let d = 0; d < 8; d++) {
        const dr = DIRS[d][0];
        const dc = DIRS[d][1];
        const line = [];
        let nr = r + dr;
        let nc = col + dc;
        let dist = 1;
        while (inBounds(nr, nc) && b[nr][nc] === opp) {
          line.push({ r: nr, c: nc, dist });
          nr += dr;
          nc += dc;
          dist++;
        }
        if (line.length > 0 && inBounds(nr, nc) && b[nr][nc] === player) {
          for (let i = 0; i < line.length; i++) flips.push(line[i]);
        }
      }
      return flips;
    }

    function computeLegalMoves(b, player) {
      const map = new Map();
      for (let r = 0; r < 8; r++) {
        for (let col = 0; col < 8; col++) {
          if (b[r][col] !== 0) continue;
          const flips = getFlips(b, r, col, player);
          if (flips.length > 0) map.set(keyOf(r, col), flips);
        }
      }
      return map;
    }

    function countDiscs(b = board) {
      let black = 0;
      let white = 0;
      for (let r = 0; r < 8; r++) {
        for (let col = 0; col < 8; col++) {
          if (b[r][col] === 1) black++;
          else if (b[r][col] === 2) white++;
        }
      }
      return { black, white };
    }

    function cloneBoard(b) {
      return b.map((row) => row.slice());
    }

    function fmtSec(sec) {
      const s = Math.max(0, sec);
      if (s < 60) return `${s.toFixed(1)}s`;
      const m = Math.floor(s / 60);
      const rem = (s % 60).toFixed(0).padStart(2, '0');
      return `${m}:${rem}`;
    }

    function updateHud() {
      const { black, white } = countDiscs();
      const who = turn === 1 ? '黑方(P1)' : '白方(P2)';
      const streakStr = series.streakCount >= 2
        ? ` | ${series.streakWho === 1 ? '黑' : '白'}${series.streakCount}连胜`
        : '';
      if (phase === 'gameover') {
        const res = winner === 0 ? '平局握手言和' : (winner === 1 ? '黑方胜出' : '白方胜出');
        ctx.setHudInfo(`终局 ${res} · 黑 ${black} : ${white} 白 · 战绩 ${series.p1Wins}-${series.p2Wins}${streakStr}`);
      } else {
        ctx.setHudInfo(`回合: ${who} · 黑 ${black} : ${white} 白 · 合法落点 ${legalMap.size}${streakStr}`);
      }
      ctx.reportScore(Math.max(black, white));
    }

    function resetGame() {
      board = Array.from({ length: 8 }, () => Array(8).fill(0));
      board[3][3] = 2;
      board[3][4] = 1;
      board[4][3] = 1;
      board[4][4] = 2;
      turn = 1;
      phase = 'playing';
      history = [];
      lastMove = null;
      discAnims.clear();
      particles = [];
      rings = [];
      callouts = [];
      passTimer = 0;
      passText = '';
      placeCooldown = 0;
      shakeTime = 0;
      winWaveTime = 0;
      winner = 0;
      moveTimer = 0;
      totalMoves = 0;
      stats = {
        1: { totalTime: 0, moves: 0, lastTime: 0, maxFlip: 0 },
        2: { totalTime: 0, moves: 0, lastTime: 0, maxFlip: 0 },
      };
      legalMap = computeLegalMoves(board, turn);
      kbCursor = { 1: { r: 2, c: 3 }, 2: { r: 5, c: 4 } };
      ctx.reportState('playing');
      updateHud();
    }

    function cellCenter(r, col) {
      return {
        x: layout.boardX + (col + 0.5) * layout.cell,
        y: layout.boardY + (r + 0.5) * layout.cell,
      };
    }

    function spawnSparks(x, y, color, count = 14, speed = 130) {
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
        const spd = speed * (0.45 + Math.random() * 0.75);
        particles.push({
          x, y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 18,
          r: 1.8 + Math.random() * 2.8,
          color,
          life: 0,
          maxLife: 0.45 + Math.random() * 0.35,
          gravity: 160,
        });
      }
    }

    function spawnRing(x, y, color, maxR) {
      rings.push({ x, y, color, r: maxR * 0.25, maxR, life: 0, maxLife: 0.42 });
    }

    function addCallout(text, x, y, color = PAL.brassBright, size = 20) {
      callouts.push({ text, x, y, color, size, life: 0, maxLife: 1.3 });
    }

    function spawnVictoryConfetti() {
      const cx = layout.boardX + layout.boardSize * 0.5;
      const cy = layout.boardY + layout.boardSize * 0.42;
      const colors = [PAL.brassBright, PAL.brass, PAL.ivory, '#34d399', '#fbbf24'];
      for (let i = 0; i < 64; i++) {
        const ang = -Math.PI * 0.5 + (Math.random() - 0.5) * Math.PI * 1.4;
        const spd = 140 + Math.random() * 260;
        particles.push({
          x: cx + (Math.random() - 0.5) * layout.boardSize * 0.45,
          y: cy + (Math.random() - 0.5) * 40,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 60,
          r: 3 + Math.random() * 3.5,
          color: colors[i % colors.length],
          life: 0,
          maxLife: 1.4 + Math.random() * 0.9,
          gravity: 240,
          isConfetti: true,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 10,
        });
      }
    }

    function playFlipTone(index, total) {
      const scale = [392.0, 440.0, 493.88, 523.25, 587.33, 659.25, 783.99, 880.0];
      const freq = scale[Math.min(scale.length - 1, index)];
      ctx.audio.playTone(freq, 0.09, 'triangle', 0.24, freq * 1.04);
      if (index === total - 1 && total >= 4) {
        ctx.audio.playTone(freq * 1.5, 0.16, 'sine', 0.18);
      }
    }

    function playCornerFanfare() {
      [523.25, 659.25, 783.99].forEach((f, idx) => {
        ctx.setTimeout(() => ctx.audio.playTone(f, 0.18, 'triangle', 0.24), idx * 55);
      });
    }

    function finishGame() {
      phase = 'gameover';
      winWaveTime = 0;
      const { black, white } = countDiscs();
      if (black > white) {
        winner = 1;
        series.p1Wins++;
        if (series.streakWho === 1) series.streakCount++;
        else { series.streakWho = 1; series.streakCount = 1; }
      } else if (white > black) {
        winner = 2;
        series.p2Wins++;
        if (series.streakWho === 2) series.streakCount++;
        else { series.streakWho = 2; series.streakCount = 1; }
      } else {
        winner = 0;
        series.draws++;
        series.streakWho = 0;
        series.streakCount = 0;
      }
      series.bestStreak = Math.max(series.bestStreak, series.streakCount);
      ctx.audio.sfx('win');
      spawnVictoryConfetti();
      ctx.reportState('won');
      updateHud();
    }

    function placeDisc(r, col) {
      if (phase !== 'playing' || placeCooldown > 0) return false;
      const flips = legalMap.get(keyOf(r, col));
      if (!flips || flips.length === 0) {
        ctx.audio.sfx('error');
        const p = cellCenter(r, col);
        spawnRing(p.x, p.y, PAL.crimson, layout.cell * 0.42);
        return false;
      }

      // Snapshot state for crisp Undo
      history.push({
        board: cloneBoard(board),
        turn,
        lastMove: lastMove ? { ...lastMove } : null,
        totalMoves,
        stats: {
          1: { ...stats[1] },
          2: { ...stats[2] },
        },
      });
      if (history.length > 64) history.shift();

      // Update step timing stats
      const player = turn;
      const opp = 3 - player;
      stats[player].totalTime += moveTimer;
      stats[player].moves += 1;
      stats[player].lastTime = moveTimer;
      stats[player].maxFlip = Math.max(stats[player].maxFlip, flips.length);
      moveTimer = 0;
      totalMoves++;

      // Apply placement & flips on logical board immediately
      board[r][col] = player;
      discAnims.set(keyOf(r, col), {
        from: player,
        to: player,
        delay: 0,
        elapsed: 0,
        dur: 0.22,
        isPlace: true,
        soundPlayed: true,
        order: 0,
        totalFlips: flips.length,
      });

      const sortedFlips = flips.slice().sort((a, b) => a.dist - b.dist);
      for (let i = 0; i < sortedFlips.length; i++) {
        const f = sortedFlips[i];
        board[f.r][f.c] = player;
        discAnims.set(keyOf(f.r, f.c), {
          from: opp,
          to: player,
          delay: 0.055 + (f.dist - 1) * 0.068 + (i % 2) * 0.014,
          elapsed: 0,
          dur: 0.34,
          isPlace: false,
          soundPlayed: false,
          order: i,
          totalFlips: sortedFlips.length,
        });
      }

      lastMove = { r, c: col, player, flips: flips.length };
      placeCooldown = 0.2;

      // Tactile audio & particle feedback
      ctx.audio.sfx('click', 'wood');
      ctx.audio.playNoise(0.035, 0.14, 400, 1800);
      const pos = cellCenter(r, col);
      spawnRing(pos.x, pos.y, PAL.brassBright, layout.cell * 0.62);
      spawnSparks(pos.x, pos.y, player === 1 ? PAL.brassBright : PAL.ivory, 10, 95);

      const isCorner = (r === 0 || r === 7) && (col === 0 || col === 7);
      if (isCorner) {
        playCornerFanfare();
        shakeTime = 0.18;
        shakeMag = 4;
        spawnSparks(pos.x, pos.y, PAL.brassBright, 22, 165);
        addCallout('占角稳胜!', pos.x, pos.y - layout.cell * 0.45, PAL.brassBright, 19);
      } else if (flips.length >= 4) {
        shakeTime = 0.16;
        shakeMag = Math.min(5, 2 + flips.length * 0.45);
        addCallout(`连翻 ×${flips.length}!`, pos.x, pos.y - layout.cell * 0.42, PAL.brassBright, 19);
      }

      // Compute next turn / auto-pass / gameover
      const oppLegal = computeLegalMoves(board, opp);
      if (oppLegal.size > 0) {
        turn = opp;
        legalMap = oppLegal;
      } else {
        const myLegal = computeLegalMoves(board, player);
        if (myLegal.size > 0) {
          legalMap = myLegal;
          phase = 'passing';
          passTimer = 1.25;
          const oppName = opp === 1 ? '黑方' : '白方';
          const myName = player === 1 ? '黑方' : '白方';
          passText = `${oppName}无合法落点 · ${myName}继续落子!`;
          ctx.audio.sfx('bell');
        } else {
          legalMap = new Map();
          finishGame();
          return true;
        }
      }

      updateHud();
      return true;
    }

    function undoMove() {
      if (history.length === 0) {
        ctx.audio.sfx('error');
        return;
      }
      const prev = history.pop();
      board = prev.board;
      turn = prev.turn;
      lastMove = prev.lastMove;
      totalMoves = prev.totalMoves;
      stats = prev.stats;
      moveTimer = 0;
      phase = 'playing';
      passTimer = 0;
      winner = 0;
      discAnims.clear();
      legalMap = computeLegalMoves(board, turn);
      ctx.audio.sfx('click', 'paper');
      ctx.reportState('playing');
      updateHud();
    }

    function computeLayout() {
      const wide = W >= 780 && W > H * 1.12;
      layout.wide = wide;

      if (wide) {
        const topH = 60;
        const botH = 52;
        const sideW = clamp(Math.floor(W * 0.235), 178, 250);
        const availW = W - sideW * 2 - 36;
        const availH = H - topH - botH - 22;
        const outerSize = Math.max(240, Math.min(availW, availH));
        const framePad = clamp(Math.floor(outerSize * 0.056), 18, 30);
        const boardSize = Math.floor((outerSize - framePad * 2) / 8) * 8;
        const totalOuter = boardSize + framePad * 2;
        const outerX = Math.floor((W - totalOuter) * 0.5);
        const outerY = Math.floor(topH + (H - topH - botH - totalOuter) * 0.5);

        layout.framePad = framePad;
        layout.boardSize = boardSize;
        layout.cell = boardSize / 8;
        layout.boardX = outerX + framePad;
        layout.boardY = outerY + framePad;

        const panelGap = 16;
        const lpW = Math.min(sideW - 10, outerX - panelGap * 2);
        const pH = Math.min(totalOuter, 380);
        const pY = Math.floor(outerY + (totalOuter - pH) * 0.5);
        layout.leftPanel = { x: Math.max(12, outerX - panelGap - lpW), y: pY, w: lpW, h: pH };
        layout.rightPanel = { x: outerX + totalOuter + panelGap, y: pY, w: lpW, h: pH };
        layout.topBar = { x: 16, y: 10, w: W - 32, h: 44 };
        layout.bottomBar = { x: 16, y: H - botH + 6, w: W - 32, h: 38 };
      } else {
        const topH = 82;
        const botH = 56;
        const availW = W - 24;
        const availH = H - topH - botH - 16;
        const outerSize = Math.max(220, Math.min(availW, availH));
        const framePad = clamp(Math.floor(outerSize * 0.055), 15, 24);
        const boardSize = Math.floor((outerSize - framePad * 2) / 8) * 8;
        const totalOuter = boardSize + framePad * 2;
        const outerX = Math.floor((W - totalOuter) * 0.5);
        const outerY = Math.floor(topH + (H - topH - botH - totalOuter) * 0.5);

        layout.framePad = framePad;
        layout.boardSize = boardSize;
        layout.cell = boardSize / 8;
        layout.boardX = outerX + framePad;
        layout.boardY = outerY + framePad;
        layout.leftPanel = null;
        layout.rightPanel = null;
        layout.topBar = { x: 12, y: 8, w: W - 24, h: 68 };
        layout.bottomBar = { x: 12, y: H - botH + 8, w: W - 24, h: 40 };
      }

      // Compute action button rects in bottom bar
      const btnH = 30;
      const btnY = Math.floor(layout.bottomBar.y + (layout.bottomBar.h - btnH) * 0.5);
      const btnW = wide ? 112 : 94;
      const gap = 12;
      const totalBW = btnW * 3 + gap * 2;
      const bx = Math.floor((W - totalBW) * 0.5);
      buttons.hints = { x: bx, y: btnY, w: btnW, h: btnH };
      buttons.undo = { x: bx + btnW + gap, y: btnY, w: btnW, h: btnH };
      buttons.reset = { x: bx + (btnW + gap) * 2, y: btnY, w: btnW, h: btnH };
    }

    function hitRect(px, py, r) {
      return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
    }

    function screenToCell(px, py) {
      const col = Math.floor((px - layout.boardX) / layout.cell);
      const row = Math.floor((py - layout.boardY) / layout.cell);
      if (inBounds(row, col)) return { r: row, c: col };
      return null;
    }

    // --- Drawing Helpers ---
    function roundRectPath(x, y, w, h, r) {
      const rr = Math.min(r, w * 0.5, h * 0.5);
      c.beginPath();
      c.moveTo(x + rr, y);
      c.arcTo(x + w, y, x + w, y + h, rr);
      c.arcTo(x + w, y + h, x, y + h, rr);
      c.arcTo(x, y + h, x, y, rr);
      c.arcTo(x, y, x + w, y, rr);
      c.closePath();
    }

    function drawBrassPanel(x, y, w, h, active = false) {
      c.save();
      roundRectPath(x, y, w, h, 10);
      const bg = c.createLinearGradient(x, y, x, y + h);
      bg.addColorStop(0, 'rgba(13, 44, 31, 0.88)');
      bg.addColorStop(1, 'rgba(7, 26, 18, 0.94)');
      c.fillStyle = bg;
      c.fill();

      c.lineWidth = active ? 2.2 : 1.2;
      c.strokeStyle = active ? PAL.brassBright : 'rgba(212, 175, 55, 0.45)';
      c.stroke();

      // Inner hairline filigree
      roundRectPath(x + 4, y + 4, w - 8, h - 8, 7);
      c.lineWidth = 0.75;
      c.strokeStyle = active ? 'rgba(243, 220, 135, 0.5)' : 'rgba(212, 175, 55, 0.2)';
      c.stroke();

      // Corner brass studs
      const studs = [
        [x + 9, y + 9], [x + w - 9, y + 9],
        [x + 9, y + h - 9], [x + w - 9, y + h - 9],
      ];
      c.fillStyle = active ? PAL.brassBright : PAL.brassMid;
      for (const [sx, sy] of studs) {
        c.beginPath();
        c.arc(sx, sy, 2.2, 0, Math.PI * 2);
        c.fill();
      }
      c.restore();
    }

    function drawDisc(cx, cy, radius, color, scaleX = 1, scaleY = 1, alpha = 1, rimHighlight = false) {
      c.save();
      c.globalAlpha = alpha;
      c.translate(cx, cy);

      // Velvet contact shadow
      c.save();
      c.scale(Math.max(0.25, Math.abs(scaleX)), scaleY);
      c.fillStyle = 'rgba(0, 0, 0, 0.44)';
      c.beginPath();
      c.ellipse(2.5, 4.5, radius * 0.98, radius * 0.94, 0, 0, Math.PI * 2);
      c.fill();
      c.restore();

      const absX = Math.abs(scaleX);
      // Mid-flip brass edge thickness when nearly vertical
      if (absX < 0.24) {
        c.fillStyle = PAL.brass;
        roundRectPath(-3.2, -radius * scaleY, 6.4, radius * 2 * scaleY, 3);
        c.fill();
        c.fillStyle = PAL.brassBright;
        c.fillRect(-1.2, -radius * scaleY * 0.85, 2.4, radius * 1.7 * scaleY);
      }

      c.scale(Math.max(0.06, absX), scaleY);

      // Outer gilded bevel ring
      const bevelGrad = c.createLinearGradient(-radius, -radius, radius, radius);
      bevelGrad.addColorStop(0, PAL.brassBright);
      bevelGrad.addColorStop(0.5, PAL.brassMid);
      bevelGrad.addColorStop(1, PAL.brassDark);
      c.fillStyle = bevelGrad;
      c.beginPath();
      c.arc(0, 0, radius, 0, Math.PI * 2);
      c.fill();

      // Main obsidian or ivory disc face
      const innerR = radius * 0.91;
      const g = c.createRadialGradient(-innerR * 0.32, -innerR * 0.34, innerR * 0.1, 0, 0, innerR);
      if (color === 1) {
        g.addColorStop(0, '#445163');
        g.addColorStop(0.32, '#1c242e');
        g.addColorStop(0.85, '#0b0e13');
        g.addColorStop(1, '#040608');
      } else {
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.55, '#f1f5f9');
        g.addColorStop(0.88, '#cfd8e3');
        g.addColorStop(1, '#94a3b8');
      }
      c.fillStyle = g;
      c.beginPath();
      c.arc(0, 0, innerR, 0, Math.PI * 2);
      c.fill();

      // Lathe-turned concentric groove
      c.strokeStyle = color === 1 ? 'rgba(212, 175, 55, 0.28)' : 'rgba(148, 124, 62, 0.32)';
      c.lineWidth = Math.max(1, radius * 0.06);
      c.beginPath();
      c.arc(0, 0, innerR * 0.72, 0, Math.PI * 2);
      c.stroke();

      // Specular crescent sheen
      c.fillStyle = color === 1 ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.75)';
      c.beginPath();
      c.ellipse(-innerR * 0.28, -innerR * 0.32, innerR * 0.32, innerR * 0.16, -0.55, 0, Math.PI * 2);
      c.fill();

      if (rimHighlight) {
        c.strokeStyle = PAL.brassBright;
        c.lineWidth = 2.4;
        c.beginPath();
        c.arc(0, 0, radius * 1.07, 0, Math.PI * 2);
        c.stroke();
      }
      c.restore();
    }

    function drawBoardFrameAndGrid() {
      const fp = layout.framePad;
      const ox = layout.boardX - fp;
      const oy = layout.boardY - fp;
      const oSize = layout.boardSize + fp * 2;

      // Table drop shadow
      c.save();
      c.shadowColor = 'rgba(0, 0, 0, 0.62)';
      c.shadowBlur = 28;
      c.shadowOffsetY = 10;
      roundRectPath(ox, oy, oSize, oSize, 14);
      c.fillStyle = PAL.mahoganyDark;
      c.fill();
      c.restore();

      // Polished mahogany bevel frame
      const frameGrad = c.createLinearGradient(ox, oy, ox + oSize, oy + oSize);
      frameGrad.addColorStop(0, PAL.mahoganyWarm);
      frameGrad.addColorStop(0.45, PAL.mahoganyMid);
      frameGrad.addColorStop(1, PAL.mahoganyDark);
      roundRectPath(ox, oy, oSize, oSize, 14);
      c.fillStyle = frameGrad;
      c.fill();

      // Outer brushed brass trim
      c.lineWidth = 2.5;
      const brassGrad = c.createLinearGradient(ox, oy, ox + oSize, oy + oSize);
      brassGrad.addColorStop(0, PAL.brassBright);
      brassGrad.addColorStop(0.5, PAL.brass);
      brassGrad.addColorStop(1, PAL.brassDark);
      c.strokeStyle = brassGrad;
      c.stroke();

      // Corner brass L-brackets
      const bracketLen = fp * 1.3;
      c.strokeStyle = PAL.brassBright;
      c.lineWidth = 2.2;
      const corners = [
        [ox + 5, oy + 5, 1, 1],
        [ox + oSize - 5, oy + 5, -1, 1],
        [ox + 5, oy + oSize - 5, 1, -1],
        [ox + oSize - 5, oy + oSize - 5, -1, -1],
      ];
      for (const [cx, cy, dx, dy] of corners) {
        c.beginPath();
        c.moveTo(cx + dx * bracketLen, cy);
        c.lineTo(cx, cy);
        c.lineTo(cx, cy + dy * bracketLen);
        c.stroke();
      }

      // Inner recessed brass lip
      c.fillStyle = PAL.brassDark;
      c.fillRect(layout.boardX - 3, layout.boardY - 3, layout.boardSize + 6, layout.boardSize + 6);
      c.strokeStyle = PAL.brass;
      c.lineWidth = 1.4;
      c.strokeRect(layout.boardX - 2, layout.boardY - 2, layout.boardSize + 4, layout.boardSize + 4);

      // Emerald velvet checkered cells
      for (let r = 0; r < 8; r++) {
        for (let col = 0; col < 8; col++) {
          const x = layout.boardX + col * layout.cell;
          const y = layout.boardY + r * layout.cell;
          c.fillStyle = (r + col) % 2 === 0 ? PAL.boardFeltA : PAL.boardFeltB;
          c.fillRect(x, y, layout.cell, layout.cell);
        }
      }

      // Overhead warm parlor lamp glow on the board
      const lamp = c.createRadialGradient(
        layout.boardX + layout.boardSize * 0.45,
        layout.boardY + layout.boardSize * 0.35,
        layout.boardSize * 0.05,
        layout.boardX + layout.boardSize * 0.5,
        layout.boardY + layout.boardSize * 0.5,
        layout.boardSize * 0.78
      );
      lamp.addColorStop(0, 'rgba(243, 220, 135, 0.11)');
      lamp.addColorStop(0.6, 'rgba(17, 75, 52, 0.0)');
      lamp.addColorStop(1, 'rgba(0, 0, 0, 0.25)');
      c.fillStyle = lamp;
      c.fillRect(layout.boardX, layout.boardY, layout.boardSize, layout.boardSize);

      // Inlaid thin brass grid wires
      c.strokeStyle = 'rgba(212, 175, 55, 0.34)';
      c.lineWidth = 1;
      c.beginPath();
      for (let i = 1; i < 8; i++) {
        const gx = layout.boardX + i * layout.cell;
        const gy = layout.boardY + i * layout.cell;
        c.moveTo(gx, layout.boardY);
        c.lineTo(gx, layout.boardY + layout.boardSize);
        c.moveTo(layout.boardX, gy);
        c.lineTo(layout.boardX + layout.boardSize, gy);
      }
      c.stroke();

      // 4 Traditional Reversi brass star dots
      c.fillStyle = PAL.brass;
      for (const sr of [2, 6]) {
        for (const sc of [2, 6]) {
          c.beginPath();
          c.arc(layout.boardX + sc * layout.cell, layout.boardY + sr * layout.cell, 3.3, 0, Math.PI * 2);
          c.fill();
        }
      }

      // Engraved gold coordinates (A-H, 1-8)
      c.fillStyle = 'rgba(243, 220, 135, 0.78)';
      c.font = `600 ${Math.max(10, Math.floor(fp * 0.48))}px Georgia, "Songti SC", serif`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      for (let i = 0; i < 8; i++) {
        const cx = layout.boardX + (i + 0.5) * layout.cell;
        const cy = layout.boardY + (i + 0.5) * layout.cell;
        c.fillText(COL_LABELS[i], cx, layout.boardY - fp * 0.52);
        c.fillText(COL_LABELS[i], cx, layout.boardY + layout.boardSize + fp * 0.52);
        c.fillText(String(i + 1), layout.boardX - fp * 0.52, cy);
        c.fillText(String(i + 1), layout.boardX + layout.boardSize + fp * 0.52, cy);
      }
    }

    function drawBoardContents() {
      const activeCursor = usingKbCursor ? kbCursor[turn] : hoverCell;
      const previewFlips = (phase === 'playing' && activeCursor)
        ? (legalMap.get(keyOf(activeCursor.r, activeCursor.c)) || null)
        : null;
      const previewSet = new Set();
      if (previewFlips) {
        for (const f of previewFlips) previewSet.add(keyOf(f.r, f.c));
      }

      // Highlight last move cell softly
      if (lastMove) {
        const x = layout.boardX + lastMove.c * layout.cell;
        const y = layout.boardY + lastMove.r * layout.cell;
        c.fillStyle = 'rgba(243, 220, 135, 0.14)';
        c.fillRect(x + 1, y + 1, layout.cell - 2, layout.cell - 2);
      }

      // Legal move brass indicators
      if (phase === 'playing' && showHints) {
        const pulse = 0.55 + 0.45 * Math.sin(elapsedTotal * 4.5);
        for (const [k, flips] of legalMap.entries()) {
          const [rStr, cStr] = k.split(',');
          const r = Number(rStr);
          const col = Number(cStr);
          const pos = cellCenter(r, col);
          const isHov = activeCursor && activeCursor.r === r && activeCursor.c === col;

          if (isHov) {
            // Subtle gilded tile wash + ghost disc
            c.fillStyle = 'rgba(212, 175, 55, 0.2)';
            c.fillRect(layout.boardX + col * layout.cell + 1, layout.boardY + r * layout.cell + 1, layout.cell - 2, layout.cell - 2);
            drawDisc(pos.x, pos.y, layout.cell * 0.39, turn, 1, 1, 0.42);
            // Flip count medallion
            c.fillStyle = PAL.mahoganyDark;
            c.beginPath();
            c.arc(pos.x, pos.y, layout.cell * 0.19, 0, Math.PI * 2);
            c.fill();
            c.strokeStyle = PAL.brassBright;
            c.lineWidth = 1.4;
            c.stroke();
            c.fillStyle = PAL.brassBright;
            c.font = `700 ${Math.max(11, Math.floor(layout.cell * 0.24))}px Georgia, sans-serif`;
            c.textAlign = 'center';
            c.textBaseline = 'middle';
            c.fillText(`+${flips.length}`, pos.x, pos.y + 0.5);
          } else {
            // Delicate brass ring & center pip
            c.strokeStyle = `rgba(243, 220, 135, ${0.38 + pulse * 0.32})`;
            c.lineWidth = 1.4;
            c.beginPath();
            c.arc(pos.x, pos.y, layout.cell * (0.16 + pulse * 0.03), 0, Math.PI * 2);
            c.stroke();

            c.fillStyle = turn === 1 ? 'rgba(17, 22, 29, 0.6)' : 'rgba(248, 250, 252, 0.65)';
            c.beginPath();
            c.arc(pos.x, pos.y, layout.cell * 0.075, 0, Math.PI * 2);
            c.fill();
          }
        }
      } else if (phase === 'playing' && activeCursor && previewFlips) {
        const pos = cellCenter(activeCursor.r, activeCursor.c);
        drawDisc(pos.x, pos.y, layout.cell * 0.39, turn, 1, 1, 0.32);
      }

      // Keyboard cursor corner reticle when using keyboard
      if (phase === 'playing' && usingKbCursor && activeCursor) {
        const x = layout.boardX + activeCursor.c * layout.cell + 3;
        const y = layout.boardY + activeCursor.r * layout.cell + 3;
        const s = layout.cell - 6;
        c.strokeStyle = PAL.brassBright;
        c.lineWidth = 2;
        c.strokeRect(x, y, s, s);
      }

      // Draw all discs with silky 3D flip interpolation
      const discR = layout.cell * 0.41;
      for (let r = 0; r < 8; r++) {
        for (let col = 0; col < 8; col++) {
          const val = board[r][col];
          if (val === 0) continue;
          const pos = cellCenter(r, col);
          const k = keyOf(r, col);
          const anim = discAnims.get(k);
          const willFlip = previewSet.has(k);

          let drawColor = val;
          let sx = 1;
          let sy = 1;
          let liftY = 0;

          if (anim) {
            if (anim.isPlace) {
              const t = clamp(anim.elapsed / anim.dur, 0, 1);
              // Elastic drop-in squash
              const ease = 1 - Math.pow(1 - t, 3);
              const pop = 1 + Math.sin(t * Math.PI) * 0.14;
              sx = lerp(1.32, 1, ease) * pop;
              sy = lerp(1.32, 1, ease) * (2 - pop * 0.99);
              liftY = -(1 - ease) * 14;
            } else {
              if (anim.elapsed < anim.delay) {
                drawColor = anim.from;
              } else {
                const t = clamp((anim.elapsed - anim.delay) / anim.dur, 0, 1);
                const angle = t * Math.PI;
                sx = Math.cos(angle);
                drawColor = t < 0.5 ? anim.from : anim.to;
                liftY = -Math.sin(angle) * (layout.cell * 0.22);
                sy = 1 + Math.sin(angle) * 0.08;
              }
            }
          } else if (phase === 'gameover' && val === winner) {
            const wave = Math.sin(winWaveTime * 5 - (r + col) * 0.55);
            if (wave > 0.2) liftY = -(wave - 0.2) * 5;
          }

          drawDisc(pos.x, pos.y + liftY, discR, drawColor, sx, sy, 1, willFlip && showHints);

          // Small brass dot on last placed piece
          if (lastMove && lastMove.r === r && lastMove.c === col && !anim) {
            c.fillStyle = PAL.brassBright;
            c.beginPath();
            c.arc(pos.x, pos.y, Math.max(2.6, layout.cell * 0.068), 0, Math.PI * 2);
            c.fill();
          }
        }
      }
    }

    function drawPlayerPlaque(panel, player, count, isActive) {
      drawBrassPanel(panel.x, panel.y, panel.w, panel.h, isActive);
      const cx = panel.x + panel.w * 0.5;
      const st = stats[player];
      const avg = st.moves > 0 ? st.totalTime / st.moves : 0;

      // Active turn golden ribbon
      if (isActive && phase !== 'gameover') {
        c.fillStyle = PAL.brass;
        roundRectPath(panel.x + 18, panel.y + 14, panel.w - 36, 22, 11);
        c.fill();
        c.fillStyle = PAL.mahoganyDark;
        c.font = '700 12px "PingFang SC", "Microsoft YaHei", sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText('● 当前落子回合', cx, panel.y + 25);
      } else {
        c.fillStyle = 'rgba(246, 236, 211, 0.5)';
        c.font = '600 12px "PingFang SC", "Microsoft YaHei", sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(player === 1 ? 'PLAYER 1 · 先手' : 'PLAYER 2 · 后手', cx, panel.y + 25);
      }

      // Large tactile disc emblem
      const emblemY = panel.y + 82;
      drawDisc(cx, emblemY, 30, player, 1, 1, 1, isActive && phase !== 'gameover');

      // Player title
      c.fillStyle = PAL.cream;
      c.font = '700 16px Georgia, "Songti SC", serif';
      c.textAlign = 'center';
      c.fillText(player === 1 ? 'P1 黑曜棋手' : 'P2 象牙棋手', cx, emblemY + 48);

      // Big score count
      c.fillStyle = PAL.brassBright;
      c.font = '700 42px Georgia, serif';
      c.fillText(String(count), cx, emblemY + 90);
      c.fillStyle = 'rgba(246, 236, 211, 0.62)';
      c.font = '500 11px "PingFang SC", sans-serif';
      c.fillText('当前棋子数', cx, emblemY + 114);

      // Brass divider
      c.strokeStyle = 'rgba(212, 175, 55, 0.3)';
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(panel.x + 18, emblemY + 130);
      c.lineTo(panel.x + panel.w - 18, emblemY + 130);
      c.stroke();

      // Step timing stats (步时统计)
      const statY = emblemY + 148;
      c.textAlign = 'left';
      c.fillStyle = 'rgba(246, 236, 211, 0.72)';
      c.font = '500 12px "PingFang SC", sans-serif';
      c.fillText('本步用时', panel.x + 18, statY);
      c.fillText('累计用时', panel.x + 18, statY + 24);
      c.fillText('步均耗时', panel.x + 18, statY + 48);
      c.fillText('单步最高翻子', panel.x + 18, statY + 72);

      c.textAlign = 'right';
      c.fillStyle = isActive && phase !== 'gameover' ? PAL.brassBright : PAL.cream;
      c.font = '700 13px "SF Mono", Menlo, monospace';
      const curT = isActive && phase !== 'gameover' ? moveTimer : st.lastTime;
      c.fillText(fmtSec(curT), panel.x + panel.w - 18, statY);
      c.fillStyle = PAL.cream;
      c.fillText(fmtSec(st.totalTime + (isActive && phase !== 'gameover' ? moveTimer : 0)), panel.x + panel.w - 18, statY + 24);
      c.fillText(st.moves > 0 ? fmtSec(avg) : '--', panel.x + panel.w - 18, statY + 48);
      c.fillStyle = PAL.brass;
      c.fillText(st.maxFlip > 0 ? `+${st.maxFlip} 子` : '--', panel.x + panel.w - 18, statY + 72);

      // Series wins footer inside plaque
      const wins = player === 1 ? series.p1Wins : series.p2Wins;
      const isHot = series.streakWho === player && series.streakCount >= 2;
      const footY = panel.y + panel.h - 28;
      c.textAlign = 'center';
      c.fillStyle = isHot ? PAL.brassBright : 'rgba(246, 236, 211, 0.78)';
      c.font = '700 13px "PingFang SC", sans-serif';
      c.fillText(isHot ? `♛ 胜场 ${wins} · ${series.streakCount}连胜!` : `战绩胜场: ${wins}`, cx, footY);
    }

    function drawTopChrome(black, white) {
      const tb = layout.topBar;
      if (layout.wide) {
        // Elegant parlor header + live territory gauge
        c.fillStyle = PAL.brassBright;
        c.font = `700 ${W < 960 ? 15 : 18}px Georgia, "Songti SC", serif`;
        c.textAlign = 'left';
        c.textBaseline = 'middle';
        c.fillText(W < 960 ? '✦ 丝绒黑白棋' : 'VELVET REVERSI · 丝绒黑白棋', tb.x + 6, tb.y + 20);

        // Center inlaid balance bar
        const barW = clamp(W * 0.21, 136, 280);
        const barH = 12;
        const bx = (W - barW) * 0.5;
        const by = tb.y + 14;
        const total = Math.max(1, black + white);
        const blackRatio = black / total;

        roundRectPath(bx, by, barW, barH, 6);
        c.fillStyle = PAL.ivory;
        c.fill();
        c.save();
        roundRectPath(bx, by, barW, barH, 6);
        c.clip();
        c.fillStyle = PAL.obsidian;
        c.fillRect(bx, by, barW * blackRatio, barH);
        c.restore();
        roundRectPath(bx, by, barW, barH, 6);
        c.strokeStyle = PAL.brass;
        c.lineWidth = 1.4;
        c.stroke();

        // Series plaque right
        c.textAlign = 'right';
        c.fillStyle = PAL.cream;
        c.font = `600 ${W < 960 ? 12 : 13}px "PingFang SC", sans-serif`;
        const streakTxt = series.streakCount >= 2
          ? ` ♛${series.streakWho === 1 ? '黑' : '白'}${series.streakCount}连胜`
          : '';
        c.fillText(`战绩 黑${series.p1Wins}:${series.p2Wins}白 (平${series.draws})${streakTxt}`, tb.x + tb.w - 6, tb.y + 20);
      } else {
        // Compact narrow header with both players + timers + streak
        drawBrassPanel(tb.x, tb.y, tb.w, tb.h, false);
        const mid = tb.x + tb.w * 0.5;

        // P1 left
        drawDisc(tb.x + 28, tb.y + 34, 15, 1, 1, 1, 1, turn === 1 && phase !== 'gameover');
        c.textAlign = 'left';
        c.textBaseline = 'middle';
        c.fillStyle = turn === 1 ? PAL.brassBright : PAL.cream;
        c.font = '700 15px Georgia, sans-serif';
        c.fillText(`黑 ${black}`, tb.x + 50, tb.y + 24);
        c.fillStyle = 'rgba(246,236,211,0.72)';
        c.font = '600 11px Menlo, monospace';
        const t1 = turn === 1 && phase !== 'gameover' ? moveTimer : stats[1].lastTime;
        c.fillText(`步时 ${fmtSec(t1)} · 胜${series.p1Wins}`, tb.x + 50, tb.y + 46);

        // P2 right
        drawDisc(tb.x + tb.w - 28, tb.y + 34, 15, 2, 1, 1, 1, turn === 2 && phase !== 'gameover');
        c.textAlign = 'right';
        c.fillStyle = turn === 2 ? PAL.brassBright : PAL.cream;
        c.font = '700 15px Georgia, sans-serif';
        c.fillText(`${white} 白`, tb.x + tb.w - 50, tb.y + 24);
        c.fillStyle = 'rgba(246,236,211,0.72)';
        c.font = '600 11px Menlo, monospace';
        const t2 = turn === 2 && phase !== 'gameover' ? moveTimer : stats[2].lastTime;
        c.fillText(`胜${series.p2Wins} · 步时 ${fmtSec(t2)}`, tb.x + tb.w - 50, tb.y + 46);

        // Center badge
        c.textAlign = 'center';
        c.fillStyle = PAL.brassBright;
        c.font = '700 13px "PingFang SC", sans-serif';
        c.fillText(turn === 1 ? '黑方回合' : '白方回合', mid, tb.y + 24);
        c.fillStyle = 'rgba(243, 220, 135, 0.75)';
        c.font = '600 11px "PingFang SC", sans-serif';
        const sLabel = series.streakCount >= 2 ? `♛${series.streakWho === 1 ? '黑' : '白'}${series.streakCount}连胜` : `落点 ${legalMap.size}`;
        c.fillText(sLabel, mid, tb.y + 46);
      }
    }

    function drawBrassButton(rect, label, active = false, hovered = false, primary = false) {
      c.save();
      roundRectPath(rect.x, rect.y, rect.w, rect.h, 7);
      if (primary) {
        const g = c.createLinearGradient(rect.x, rect.y, rect.x, rect.y + rect.h);
        g.addColorStop(0, hovered ? '#fae69c' : PAL.brassBright);
        g.addColorStop(1, hovered ? PAL.brass : PAL.brassMid);
        c.fillStyle = g;
        c.fill();
        c.strokeStyle = '#fff5cc';
        c.lineWidth = 1.5;
        c.stroke();
        c.fillStyle = PAL.mahoganyDark;
      } else {
        c.fillStyle = hovered
          ? 'rgba(212, 175, 55, 0.28)'
          : (active ? 'rgba(212, 175, 55, 0.16)' : 'rgba(10, 34, 24, 0.84)');
        c.fill();
        c.strokeStyle = hovered || active ? PAL.brassBright : 'rgba(212, 175, 55, 0.5)';
        c.lineWidth = 1.2;
        c.stroke();
        c.fillStyle = PAL.cream;
      }
      c.font = `700 ${primary ? 14 : 12}px "PingFang SC", "Microsoft YaHei", sans-serif`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(label, rect.x + rect.w * 0.5, rect.y + rect.h * 0.5 + 0.5);
      c.restore();
    }

    function drawBottomControls() {
      drawBrassButton(buttons.hints, showHints ? '✦ 提示: 开' : '✧ 提示: 关', showHints, hoveredBtn === 'hints');
      drawBrassButton(buttons.undo, `↶ 悔棋 (${history.length})`, false, hoveredBtn === 'undo');
      drawBrassButton(buttons.reset, '↻ 重开本局', false, hoveredBtn === 'reset');

      if (layout.wide && buttons.hints.x > 260) {
        c.fillStyle = 'rgba(246, 236, 211, 0.55)';
        c.font = '500 11px "PingFang SC", sans-serif';
        c.textAlign = 'left';
        c.textBaseline = 'middle';
        c.fillText('鼠标点击落子 · P1 WASD+空格', layout.bottomBar.x + 6, layout.bottomBar.y + layout.bottomBar.h * 0.5);
        c.textAlign = 'right';
        c.fillText('P2 IJKL+回车 · Z悔棋 · H提示', layout.bottomBar.x + layout.bottomBar.w - 6, layout.bottomBar.y + layout.bottomBar.h * 0.5);
      }
    }

    function drawPassBanner() {
      if (phase !== 'passing') return;
      const bw = Math.min(layout.boardSize + 40, 380);
      const bh = 54;
      const bx = layout.boardX + (layout.boardSize - bw) * 0.5;
      const by = layout.boardY + (layout.boardSize - bh) * 0.5;
      drawBrassPanel(bx, by, bw, bh, true);
      c.fillStyle = PAL.brassBright;
      c.font = '700 16px "PingFang SC", "Microsoft YaHei", serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(passText, bx + bw * 0.5, by + bh * 0.5);
    }

    function drawGameOverOverlay(black, white) {
      if (phase !== 'gameover') return;
      const cardW = clamp(layout.boardSize * 0.86, 280, 380);
      const cardH = 228;
      const cx = layout.boardX + layout.boardSize * 0.5;
      const cy = layout.boardY + layout.boardSize * 0.5;
      const x = cx - cardW * 0.5;
      const y = cy - cardH * 0.5;

      c.save();
      c.fillStyle = 'rgba(4, 18, 12, 0.56)';
      c.fillRect(layout.boardX, layout.boardY, layout.boardSize, layout.boardSize);
      drawBrassPanel(x, y, cardW, cardH, true);

      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = PAL.brassBright;
      c.font = '700 24px Georgia, "Songti SC", serif';
      const title = winner === 0 ? '势均力敌 · 握手言和' : (winner === 1 ? '♛ P1 黑曜棋手夺胜!' : '♛ P2 象牙棋手夺胜!');
      c.fillText(title, cx, y + 42);

      // Score comparison
      drawDisc(cx - 66, y + 92, 18, 1);
      drawDisc(cx + 66, y + 92, 18, 2);
      c.fillStyle = PAL.cream;
      c.font = '700 26px Georgia, serif';
      c.fillText(`${black}  :  ${white}`, cx, y + 92);

      // Match series & streak recap
      c.fillStyle = 'rgba(246, 236, 211, 0.85)';
      c.font = '600 13px "PingFang SC", sans-serif';
      const streakMsg = series.streakCount >= 2
        ? ` · ${series.streakWho === 1 ? '黑方' : '白方'} ${series.streakCount}连胜!`
        : '';
      c.fillText(`总战绩  黑 ${series.p1Wins} 胜 - ${series.p2Wins} 胜 白${streakMsg}`, cx, y + 134);

      const avg1 = stats[1].moves ? fmtSec(stats[1].totalTime / stats[1].moves) : '--';
      const avg2 = stats[2].moves ? fmtSec(stats[2].totalTime / stats[2].moves) : '--';
      c.fillStyle = 'rgba(243, 220, 135, 0.72)';
      c.font = '500 12px "SF Mono", Menlo, monospace';
      c.fillText(`均步用时  黑 ${avg1}  |  白 ${avg2}`, cx, y + 156);

      buttons.rematch = { x: cx - 88, y: y + 176, w: 176, h: 36 };
      drawBrassButton(buttons.rematch, '再来一局 (Space)', false, hoveredBtn === 'rematch', true);
      c.restore();
    }

    function update(dt) {
      elapsedTotal += dt;
      if (placeCooldown > 0) placeCooldown = Math.max(0, placeCooldown - dt);
      if (shakeTime > 0) shakeTime = Math.max(0, shakeTime - dt);

      if (phase === 'playing') {
        moveTimer += dt;
      } else if (phase === 'passing') {
        passTimer -= dt;
        if (passTimer <= 0) {
          phase = 'playing';
          moveTimer = 0;
        }
      } else if (phase === 'gameover') {
        winWaveTime += dt;
      }

      // Advance disc flip/place animations
      for (const [k, anim] of discAnims.entries()) {
        anim.elapsed += dt;
        if (!anim.isPlace && !anim.soundPlayed && anim.elapsed >= anim.delay + anim.dur * 0.35) {
          anim.soundPlayed = true;
          playFlipTone(anim.order, anim.totalFlips);
          const [rStr, cStr] = k.split(',');
          const p = cellCenter(Number(rStr), Number(cStr));
          spawnSparks(p.x, p.y, PAL.brassBright, 5, 70);
        }
        if (anim.elapsed >= anim.delay + anim.dur) {
          discAnims.delete(k);
        }
      }

      // Particles
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          particles.splice(i, 1);
          continue;
        }
        p.vy += p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.isConfetti) p.rot += p.vrot * dt;
      }

      // Rings
      for (let i = rings.length - 1; i >= 0; i--) {
        const rg = rings[i];
        rg.life += dt;
        if (rg.life >= rg.maxLife) rings.splice(i, 1);
      }

      // Callouts
      for (let i = callouts.length - 1; i >= 0; i--) {
        const cl = callouts[i];
        cl.life += dt;
        cl.y -= 26 * dt;
        if (cl.life >= cl.maxLife) callouts.splice(i, 1);
      }
    }

    function render() {
      // Emerald parlor felt surface
      ctx.styles.drawFelt(c, W, H, PAL.feltCenter, PAL.feltDeep);

      // Subtle brass corner ornaments on outer viewport
      c.save();
      c.strokeStyle = 'rgba(212, 175, 55, 0.18)';
      c.lineWidth = 1;
      c.strokeRect(8, 8, W - 16, H - 16);
      c.restore();

      const { black, white } = countDiscs();

      c.save();
      if (shakeTime > 0) {
        const sx = (Math.random() - 0.5) * shakeMag * (shakeTime / 0.18);
        const sy = (Math.random() - 0.5) * shakeMag * (shakeTime / 0.18);
        c.translate(sx, sy);
      }

      drawBoardFrameAndGrid();
      drawBoardContents();

      // Expanding brass rings
      for (const rg of rings) {
        const t = rg.life / rg.maxLife;
        c.save();
        c.globalAlpha = (1 - t) * 0.85;
        c.strokeStyle = rg.color;
        c.lineWidth = 2.4 * (1 - t) + 0.6;
        c.beginPath();
        c.arc(rg.x, rg.y, lerp(rg.r, rg.maxR, 1 - Math.pow(1 - t, 2)), 0, Math.PI * 2);
        c.stroke();
        c.restore();
      }

      // Sparks & confetti
      for (const p of particles) {
        const alpha = 1 - p.life / p.maxLife;
        c.save();
        c.globalAlpha = clamp(alpha, 0, 1);
        c.fillStyle = p.color;
        if (p.isConfetti) {
          c.translate(p.x, p.y);
          c.rotate(p.rot);
          c.fillRect(-p.r, -p.r * 0.5, p.r * 2, p.r);
        } else {
          c.beginPath();
          c.arc(p.x, p.y, p.r * alpha, 0, Math.PI * 2);
          c.fill();
        }
        c.restore();
      }

      c.restore();

      // Plaques & HUD chrome
      drawTopChrome(black, white);
      if (layout.wide && layout.leftPanel && layout.rightPanel) {
        drawPlayerPlaque(layout.leftPanel, 1, black, turn === 1);
        drawPlayerPlaque(layout.rightPanel, 2, white, turn === 2);
      }
      drawBottomControls();
      drawPassBanner();
      drawGameOverOverlay(black, white);

      // Floating callouts
      for (const cl of callouts) {
        const t = cl.life / cl.maxLife;
        c.save();
        c.globalAlpha = t < 0.18 ? t / 0.18 : 1 - (t - 0.18) / 0.82;
        c.font = `700 ${cl.size}px Georgia, "Songti SC", serif`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.strokeStyle = 'rgba(12, 8, 5, 0.85)';
        c.lineWidth = 4;
        c.strokeText(cl.text, cl.x, cl.y);
        c.fillStyle = cl.color;
        c.fillText(cl.text, cl.x, cl.y);
        c.restore();
      }
    }

    // --- Pointer & Keyboard Controls ---
    function getPointerPos(e) {
      const rect = view.canvas.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    }

    const onPointerMove = (e) => {
      const { x, y } = getPointerPos(e);
      usingKbCursor = false;
      hoverCell = screenToCell(x, y);

      let nextBtn = null;
      if (phase === 'gameover' && hitRect(x, y, buttons.rematch)) nextBtn = 'rematch';
      else if (hitRect(x, y, buttons.hints)) nextBtn = 'hints';
      else if (hitRect(x, y, buttons.undo)) nextBtn = 'undo';
      else if (hitRect(x, y, buttons.reset)) nextBtn = 'reset';
      hoveredBtn = nextBtn;

      const overLegal = phase === 'playing' && hoverCell && legalMap.has(keyOf(hoverCell.r, hoverCell.c));
      view.canvas.style.cursor = (nextBtn || overLegal) ? 'pointer' : 'default';
    };

    const onPointerLeave = () => {
      hoverCell = null;
      hoveredBtn = null;
    };

    const onPointerDown = (e) => {
      const { x, y } = getPointerPos(e);
      if (phase === 'gameover' && hitRect(x, y, buttons.rematch)) {
        ctx.audio.sfx('click', 'wood');
        resetGame();
        return;
      }
      if (hitRect(x, y, buttons.hints)) {
        showHints = !showHints;
        ctx.audio.sfx('click', 'wood');
        return;
      }
      if (hitRect(x, y, buttons.undo)) {
        undoMove();
        return;
      }
      if (hitRect(x, y, buttons.reset)) {
        ctx.audio.sfx('click', 'wood');
        resetGame();
        return;
      }
      if (phase === 'playing') {
        if (e.__arcadeSide && ((e.__arcadeSide === 'P1' && turn !== 1) || (e.__arcadeSide === 'P2' && turn !== 2))) {
          return;
        }
        const cell = screenToCell(x, y);
        if (cell) {
          usingKbCursor = false;
          placeDisc(cell.r, cell.c);
        }
      }
    };

    view.canvas.addEventListener('pointermove', onPointerMove);
    view.canvas.addEventListener('pointerleave', onPointerLeave);
    view.canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => {
      view.canvas.removeEventListener('pointermove', onPointerMove);
      view.canvas.removeEventListener('pointerleave', onPointerLeave);
      view.canvas.removeEventListener('pointerdown', onPointerDown);
    });

    ctx.onKey((e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if (e.repeat) return;

      if (phase === 'gameover' && (e.code === 'Space' || e.code === 'Enter')) {
        ctx.audio.sfx('click', 'wood');
        resetGame();
        return;
      }
      if (e.code === 'KeyH') {
        showHints = !showHints;
        ctx.audio.sfx('click', 'wood');
        return;
      }
      if (e.code === 'KeyZ') {
        undoMove();
        return;
      }
      if (e.code === 'KeyR') {
        resetGame();
        return;
      }

      if (phase !== 'playing') return;

      // P1 keyboard controls (WASD + Space) & P2 keyboard controls (Arrows + Enter)
      const isP1Key = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space'].includes(e.code);
      const isP2Key = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter'].includes(e.code);
      if ((turn === 1 && isP1Key) || (turn === 2 && isP2Key)) {
        usingKbCursor = true;
        const cur = kbCursor[turn];
        if (e.code === 'KeyW' || e.code === 'ArrowUp') cur.r = (cur.r + 7) % 8;
        else if (e.code === 'KeyS' || e.code === 'ArrowDown') cur.r = (cur.r + 1) % 8;
        else if (e.code === 'KeyA' || e.code === 'ArrowLeft') cur.c = (cur.c + 7) % 8;
        else if (e.code === 'KeyD' || e.code === 'ArrowRight') cur.c = (cur.c + 1) % 8;
        else if (e.code === 'Space' || e.code === 'Enter') {
          placeDisc(cur.r, cur.c);
          return;
        }
        ctx.audio.playTone(460, 0.025, 'sine', 0.08);
      }
    });

    ctx.onResize(() => {
      const sz = view.resize();
      W = sz.w;
      H = sz.h;
      computeLayout();
    });

    computeLayout();
    resetGame();

    ctx.raf((dt) => {
      update(dt);
      render();
    });

    return {
      destroy() {},
      restart() {
        resetGame();
      },
    };
  },
};
