// p016 - 双人宋瓷五子棋 (2P Celadon Gomoku)
// Visual Style: 宋瓷青釉双人对弈盘 (Song Dynasty Ru-ware Celadon Porcelain Goban)
// Palette: ['#e8f0ec', '#1f4e5f', '#b45309']

export default {
  id: 'p016',
  mount(container, ctx) {
    const { clamp, lerp, createHiDPICanvas, createSeededRng } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;

    const PAL = {
      bg: '#e8f0ec',
      bgEdge: '#cdded6',
      board: '#dfece5',
      boardInner: '#e7f2ec',
      teal: '#1f4e5f',
      tealDark: '#13333f',
      tealSoft: 'rgba(31, 78, 95, 0.42)',
      bronze: '#b45309',
      bronzeBright: '#d97706',
      bronzeSoft: 'rgba(180, 83, 9, 0.22)',
      seal: '#a33224',
      ink: '#172a30',
      ivory: '#faf8f2',
      crackle: 'rgba(31, 78, 95, 0.085)',
    };

    const SIZE = 15;
    const TURN_TIME = 30.0; // Seconds per move (落子读秒)
    const WINS_NEEDED = 3;  // BO5 (五局三胜)
    const STAR_POINTS = [
      [3, 3], [3, 11], [7, 7], [11, 3], [11, 11],
    ];
    const COL_LABELS = 'ABCDEFGHIJKLMNO';

    let crackleLines = [];
    let state = null;
    let hoverCell = null; // { r, c }
    let ripples = [];
    let particles = [];
    let toast = null; // { text, life, maxLife }

    // Interactive canvas UI hitboxes
    let btnUndoRect = { x: 0, y: 0, w: 0, h: 0 };
    let btnAcceptRect = { x: 0, y: 0, w: 0, h: 0 };
    let btnDeclineRect = { x: 0, y: 0, w: 0, h: 0 };
    let btnNextRect = { x: 0, y: 0, w: 0, h: 0 };

    function generateCrackle() {
      // Procedural Song Ge-ware ice-crackle glaze (冰裂纹)
      const rng = createSeededRng(108209);
      crackleLines = [];
      for (let i = 0; i < 34; i++) {
        let x = rng();
        let y = rng();
        let ang = rng() * Math.PI * 2;
        const pts = [{ x, y }];
        const segs = 3 + Math.floor(rng() * 5);
        for (let s = 0; s < segs; s++) {
          const len = 0.03 + rng() * 0.08;
          ang += (rng() - 0.5) * 1.15;
          x += Math.cos(ang) * len;
          y += Math.sin(ang) * len;
          pts.push({ x, y });
        }
        crackleLines.push(pts);
      }
    }

    function streakBadge(streak) {
      if (streak >= 4) return `${streak}连胜 · 窑变国手`;
      if (streak === 3) return '三连胜 · 青釉大师';
      if (streak === 2) return '二连胜 · 润玉锋芒';
      return '';
    }

    function createEmptyGrid() {
      return Array.from({ length: SIZE }, () => Array(SIZE).fill(0));
    }

    function resetMatch(keepMatch = false) {
      ripples = [];
      particles = [];
      toast = null;

      if (!keepMatch || !state) {
        state = {
          phase: 'playing', // 'playing' | 'undo_req' | 'roundover' | 'matchover'
          round: 1,
          grid: createEmptyGrid(),
          history: [], // [{ r, c, player, stone }]
          blackPlayer: 0, // Player 0 (P1) plays Black on odd rounds; Player 1 (P2) on even rounds
          turnPlayer: 0,  // 0 = P1, 1 = P2
          turnTimer: TURN_TIME,
          lastBeepSec: 6,
          winLine: null, // [{ r, c }, ...]
          winAnim: 0,
          roundWinner: -1,
          winReason: '',
          matchWinner: -1,
          undoRequester: -1,
          cursor: { r: 7, c: 7, active: false },
          players: [
            { idx: 0, name: 'P1 青岚居士', short: 'P1', wins: 0, streak: 0, maxStreak: 0, undosUsed: 0 },
            { idx: 1, name: 'P2 汝窑墨客', short: 'P2', wins: 0, streak: 0, maxStreak: 0, undosUsed: 0 },
          ],
        };
      } else {
        state.round += 1;
        state.phase = 'playing';
        state.grid = createEmptyGrid();
        state.history = [];
        state.blackPlayer = (state.round - 1) % 2;
        state.turnPlayer = state.blackPlayer; // Black always opens
        state.turnTimer = TURN_TIME;
        state.lastBeepSec = 6;
        state.winLine = null;
        state.winAnim = 0;
        state.roundWinner = -1;
        state.winReason = '';
        state.undoRequester = -1;
      }

      ctx.reportState('playing');
      updateHud();
    }

    function stoneColorForPlayer(pIdx) {
      // 1 = Black (墨玉), 2 = White (汝瓷)
      return pIdx === state.blackPlayer ? 1 : 2;
    }

    function showToast(text) {
      toast = { text, life: 2.0, maxLife: 2.0 };
    }

    function updateHud() {
      if (!state) return;
      const p1 = state.players[0];
      const p2 = state.players[1];
      const cur = state.players[state.turnPlayer];
      const stoneName = stoneColorForPlayer(cur.idx) === 1 ? '执黑' : '执白';
      ctx.setHudInfo(
        `P1 ${p1.wins} : ${p2.wins} P2 · 第${state.round}局 (五局三胜) · ${cur.short}(${stoneName})落子 · ${Math.ceil(state.turnTimer)}s`
      );
      ctx.reportScore(Math.max(p1.wins, p2.wins));
    }

    function playPorcelainClink(isBlack) {
      // Crisp celadon-on-porcelain acoustic clink
      const base = isBlack ? 520 : 640;
      ctx.audio.playTone(base, 0.055, 'triangle', 0.34, base * 0.56);
      ctx.audio.playTone(base * 2.15, 0.09, 'sine', 0.14, base * 1.8);
      ctx.audio.playNoise(0.028, 0.14, 1800, 6200);
    }

    function getLayout() {
      const topH = 60;
      const botH = 44;
      const sideSpace = W >= 740 ? 186 : 0;
      const availW = W - sideSpace * 2 - 28;
      const availH = H - topH - botH - 18;
      const boardSize = Math.max(240, Math.min(availW, availH, 560));
      const pad = Math.max(20, Math.round(boardSize * 0.068));
      const cell = (boardSize - pad * 2) / (SIZE - 1);
      const bx = Math.round((W - boardSize) * 0.5);
      const by = Math.round(topH + (H - topH - botH - boardSize) * 0.5);
      return {
        bx, by, boardSize, pad, cell,
        gridX: bx + pad,
        gridY: by + pad,
        sideMode: sideSpace > 0,
        sideSpace,
      };
    }

    function cellToScreen(r, col, L) {
      return {
        x: L.gridX + col * L.cell,
        y: L.gridY + r * L.cell,
      };
    }

    function screenToCell(sx, sy, L) {
      const col = Math.round((sx - L.gridX) / L.cell);
      const row = Math.round((sy - L.gridY) / L.cell);
      if (row < 0 || row >= SIZE || col < 0 || col >= SIZE) return null;
      const pos = cellToScreen(row, col, L);
      if (Math.hypot(sx - pos.x, sy - pos.y) > L.cell * 0.48) return null;
      return { r: row, c: col };
    }

    function checkWin(r, col, stone) {
      const dirs = [[0, 1], [1, 0], [1, 1], [1, -1]];
      for (const [dr, dc] of dirs) {
        const line = [{ r, c: col }];
        for (const sign of [-1, 1]) {
          let nr = r + dr * sign;
          let nc = col + dc * sign;
          while (nr >= 0 && nr < SIZE && nc >= 0 && nc < SIZE && state.grid[nr][nc] === stone) {
            if (sign === -1) line.unshift({ r: nr, c: nc });
            else line.push({ r: nr, c: nc });
            nr += dr * sign;
            nc += dc * sign;
          }
        }
        if (line.length >= 5) return line;
      }
      return null;
    }

    function concludeRound(winnerIdx, reason) {
      state.roundWinner = winnerIdx;
      state.winReason = reason;
      state.winAnim = 0;

      if (winnerIdx >= 0) {
        const winP = state.players[winnerIdx];
        const loseP = state.players[1 - winnerIdx];
        winP.wins += 1;
        winP.streak += 1;
        if (winP.streak > winP.maxStreak) winP.maxStreak = winP.streak;
        loseP.streak = 0;

        if (winP.wins >= WINS_NEEDED) {
          state.phase = 'matchover';
          state.matchWinner = winnerIdx;
          ctx.reportState('won');
          ctx.audio.sfx('win', 'guzheng');
        } else {
          state.phase = 'roundover';
          ctx.audio.sfx('score', 'guzheng');
        }
      } else {
        // Draw (board full)
        state.phase = 'roundover';
        ctx.audio.sfx('bell');
      }

      // Celebratory gold-celadon dust particles
      if (state.winLine) {
        const L = getLayout();
        for (const pt of state.winLine) {
          const p = cellToScreen(pt.r, pt.c, L);
          for (let i = 0; i < 8; i++) {
            const ang = Math.random() * Math.PI * 2;
            const spd = 24 + Math.random() * 68;
            particles.push({
              x: p.x, y: p.y,
              vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
              r: 2 + Math.random() * 2.6,
              color: i % 2 === 0 ? PAL.bronzeBright : PAL.teal,
              life: 0.7 + Math.random() * 0.5,
              maxLife: 1.2,
            });
          }
        }
      }

      updateHud();
    }

    function placeStone(r, col) {
      if (state.phase !== 'playing') return;
      if (r < 0 || r >= SIZE || col < 0 || col >= SIZE) return;
      if (state.grid[r][col] !== 0) {
        ctx.audio.sfx('click', 'paper');
        return;
      }

      const pIdx = state.turnPlayer;
      const stone = stoneColorForPlayer(pIdx);
      state.grid[r][col] = stone;
      state.history.push({ r, c: col, player: pIdx, stone });

      const L = getLayout();
      const pos = cellToScreen(r, col, L);
      ripples.push({
        x: pos.x,
        y: pos.y,
        r: L.cell * 0.3,
        maxR: L.cell * 1.45,
        color: stone === 1 ? PAL.teal : PAL.bronze,
        life: 0.52,
        maxLife: 0.52,
      });

      playPorcelainClink(stone === 1);

      const winLine = checkWin(r, col, stone);
      if (winLine) {
        state.winLine = winLine;
        const stoneStr = stone === 1 ? '黑棋' : '白棋';
        concludeRound(pIdx, `${stoneStr}五子连珠!`);
        return;
      }

      if (state.history.length >= SIZE * SIZE) {
        concludeRound(-1, '棋盘落满 · 和棋收官');
        return;
      }

      state.turnPlayer = 1 - pIdx;
      state.turnTimer = TURN_TIME;
      state.lastBeepSec = 6;
      updateHud();
    }

    function requestUndo() {
      if (state.phase !== 'playing' || state.history.length === 0) {
        showToast('尚无落子可悔');
        return;
      }
      // Requester is the player who made the most recent move
      const lastMove = state.history[state.history.length - 1];
      state.undoRequester = lastMove.player;
      state.phase = 'undo_req';
      ctx.audio.sfx('bell');
    }

    function resolveUndo(accepted) {
      if (state.phase !== 'undo_req') return;
      if (accepted && state.history.length > 0) {
        const last = state.history.pop();
        state.grid[last.r][last.c] = 0;
        state.turnPlayer = last.player;
        state.turnTimer = TURN_TIME;
        state.lastBeepSec = 6;
        state.players[last.player].undosUsed += 1;
        state.phase = 'playing';
        showToast(`对手已同意 · ${state.players[last.player].short} 重新落子`);
        ctx.audio.sfx('click', 'ink');
        updateHud();
      } else {
        state.phase = 'playing';
        showToast('对手婉拒悔棋 · 落子无悔，继续对弈');
        ctx.audio.sfx('click', 'paper');
      }
    }

    function update(dt) {
      if (!state) return;

      if (state.phase === 'playing') {
        state.turnTimer -= dt;
        const secLeft = Math.ceil(state.turnTimer);
        if (secLeft <= 5 && secLeft > 0 && secLeft < state.lastBeepSec) {
          state.lastBeepSec = secLeft;
          ctx.audio.playTone(secLeft === 1 ? 880 : 660, 0.08, 'sine', 0.18);
          updateHud();
        }
        if (state.turnTimer <= 0) {
          state.turnTimer = 0;
          const winnerIdx = 1 - state.turnPlayer;
          concludeRound(winnerIdx, `${state.players[state.turnPlayer].short} 读秒超时判负`);
        }
      }

      if (state.winLine) {
        state.winAnim = Math.min(1, state.winAnim + dt * 2.2);
      }

      for (let i = ripples.length - 1; i >= 0; i--) {
        const rp = ripples[i];
        rp.life -= dt;
        if (rp.life <= 0) ripples.splice(i, 1);
      }
      for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.life -= dt;
        if (pt.life <= 0) { particles.splice(i, 1); continue; }
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vx *= 0.96;
        pt.vy *= 0.96;
      }
      if (toast) {
        toast.life -= dt;
        if (toast.life <= 0) toast = null;
      }
    }

    function drawCeladonBackground() {
      const grad = c.createRadialGradient(W * 0.5, H * 0.45, 30, W * 0.5, H * 0.5, Math.max(W, H) * 0.78);
      grad.addColorStop(0, '#eef5f1');
      grad.addColorStop(0.65, PAL.bg);
      grad.addColorStop(1, PAL.bgEdge);
      c.fillStyle = grad;
      c.fillRect(0, 0, W, H);

      // Subtle Song Ge-ware ice-crackle glaze network
      c.save();
      c.strokeStyle = PAL.crackle;
      c.lineWidth = 1;
      for (const pts of crackleLines) {
        c.beginPath();
        c.moveTo(pts[0].x * W, pts[0].y * H);
        for (let i = 1; i < pts.length; i++) {
          c.lineTo(pts[i].x * W, pts[i].y * H);
        }
        c.stroke();
      }

      // Delicate corner Song cloud/frame filigree
      c.strokeStyle = 'rgba(31, 78, 95, 0.22)';
      c.lineWidth = 1.5;
      c.strokeRect(10, 10, W - 20, H - 20);
      c.strokeStyle = 'rgba(180, 83, 9, 0.22)';
      c.lineWidth = 1;
      c.strokeRect(15, 15, W - 30, H - 30);
      c.restore();
    }

    function drawStone(x, y, radius, stone, alpha = 1) {
      c.save();
      c.globalAlpha = alpha;

      // Soft celadon-table drop shadow
      c.fillStyle = 'rgba(19, 51, 63, 0.24)';
      c.beginPath();
      c.arc(x + 1.8, y + 2.4, radius, 0, Math.PI * 2);
      c.fill();

      if (stone === 1) {
        // Black obsidian-jade kiln stone (墨玉黑子)
        const g = c.createRadialGradient(x - radius * 0.32, y - radius * 0.34, radius * 0.08, x, y, radius);
        g.addColorStop(0, '#476b78');
        g.addColorStop(0.35, '#1b353f');
        g.addColorStop(1, '#0b181d');
        c.fillStyle = g;
        c.beginPath();
        c.arc(x, y, radius, 0, Math.PI * 2);
        c.fill();

        // Glaze specular highlight
        c.fillStyle = 'rgba(232, 240, 236, 0.34)';
        c.beginPath();
        c.ellipse(x - radius * 0.32, y - radius * 0.32, radius * 0.26, radius * 0.14, -Math.PI * 0.25, 0, Math.PI * 2);
        c.fill();
      } else {
        // White Ru-ware celadon porcelain stone (汝瓷白子)
        const g = c.createRadialGradient(x - radius * 0.3, y - radius * 0.34, radius * 0.08, x, y, radius);
        g.addColorStop(0, '#ffffff');
        g.addColorStop(0.65, '#f2f5f2');
        g.addColorStop(1, '#c5d6cf');
        c.fillStyle = g;
        c.beginPath();
        c.arc(x, y, radius, 0, Math.PI * 2);
        c.fill();

        c.strokeStyle = 'rgba(31, 78, 95, 0.35)';
        c.lineWidth = 1;
        c.stroke();

        // Subtle warm sheen
        c.fillStyle = 'rgba(255, 255, 255, 0.72)';
        c.beginPath();
        c.ellipse(x - radius * 0.3, y - radius * 0.32, radius * 0.24, radius * 0.13, -Math.PI * 0.25, 0, Math.PI * 2);
        c.fill();
      }
      c.restore();
    }

    function drawBoard(L, t) {
      const { bx, by, boardSize, pad, cell, gridX, gridY } = L;
      c.save();

      // Ceramic shadow beneath porcelain board
      c.fillStyle = 'rgba(19, 51, 63, 0.16)';
      c.fillRect(bx + 6, by + 8, boardSize, boardSize);

      // Celadon glazed board body
      const bGrad = c.createLinearGradient(bx, by, bx + boardSize, by + boardSize);
      bGrad.addColorStop(0, '#ebf4ef');
      bGrad.addColorStop(0.5, PAL.board);
      bGrad.addColorStop(1, '#cfe1d8');
      c.fillStyle = bGrad;
      c.fillRect(bx, by, boardSize, boardSize);

      // Outer antique bronze + teal double inlay rim
      c.strokeStyle = PAL.teal;
      c.lineWidth = 3;
      c.strokeRect(bx, by, boardSize, boardSize);
      c.strokeStyle = PAL.bronze;
      c.lineWidth = 1.2;
      c.strokeRect(bx + 5, by + 5, boardSize - 10, boardSize - 10);

      // 15x15 Grid lines
      const span = cell * (SIZE - 1);
      c.strokeStyle = 'rgba(31, 78, 95, 0.52)';
      c.lineWidth = 1;
      c.beginPath();
      for (let i = 0; i < SIZE; i++) {
        const x = gridX + i * cell;
        const y = gridY + i * cell;
        c.moveTo(x, gridY);
        c.lineTo(x, gridY + span);
        c.moveTo(gridX, y);
        c.lineTo(gridX + span, y);
      }
      c.stroke();

      // Thicker outer grid edge
      c.strokeStyle = PAL.teal;
      c.lineWidth = 1.8;
      c.strokeRect(gridX, gridY, span, span);

      // Subtle coordinate engravings
      c.fillStyle = 'rgba(31, 78, 95, 0.45)';
      c.font = '600 9px ui-monospace, Menlo, monospace';
      c.textAlign = 'center';
      for (let i = 0; i < SIZE; i++) {
        c.fillText(COL_LABELS[i], gridX + i * cell, gridY - pad * 0.44);
        c.fillText(String(SIZE - i), gridX - pad * 0.52, gridY + i * cell + 3);
      }

      // Classic 5 Star Points (天元与四星位) with antique bronze diamond-dot inlays
      for (const [sr, sc] of STAR_POINTS) {
        const p = cellToScreen(sr, sc, L);
        const isTengen = sr === 7 && sc === 7;
        c.fillStyle = isTengen ? PAL.bronze : PAL.teal;
        c.beginPath();
        c.arc(p.x, p.y, isTengen ? 4.2 : 3.3, 0, Math.PI * 2);
        c.fill();
        if (isTengen) {
          c.strokeStyle = PAL.bronze;
          c.lineWidth = 1;
          c.beginPath();
          c.arc(p.x, p.y, 7.5, 0, Math.PI * 2);
          c.stroke();
        }
      }

      // Celadon placement ripples
      for (const rp of ripples) {
        const u = 1 - rp.life / rp.maxLife;
        c.save();
        c.strokeStyle = rp.color;
        c.globalAlpha = (1 - u) * 0.55;
        c.lineWidth = 2;
        c.beginPath();
        c.arc(rp.x, rp.y, lerp(rp.r, rp.maxR, u), 0, Math.PI * 2);
        c.stroke();
        c.restore();
      }

      // Hover / Keyboard cursor preview
      const preview = hoverCell || (state.cursor.active ? state.cursor : null);
      if (state.phase === 'playing' && preview && state.grid[preview.r][preview.c] === 0) {
        const pos = cellToScreen(preview.r, preview.c, L);
        const nextStone = stoneColorForPlayer(state.turnPlayer);
        drawStone(pos.x, pos.y, cell * 0.43, nextStone, 0.34);
        c.strokeStyle = PAL.bronze;
        c.lineWidth = 1.4;
        c.beginPath();
        c.arc(pos.x, pos.y, cell * 0.46 + Math.sin(t * 6) * 1.2, 0, Math.PI * 2);
        c.stroke();
      }

      // Placed stones
      const stoneR = cell * 0.44;
      for (let r = 0; r < SIZE; r++) {
        for (let col = 0; col < SIZE; col++) {
          const st = state.grid[r][col];
          if (st !== 0) {
            const p = cellToScreen(r, col, L);
            drawStone(p.x, p.y, stoneR, st, 1);
          }
        }
      }

      // Latest move vermilion/bronze ring highlight
      if (state.history.length > 0) {
        const last = state.history[state.history.length - 1];
        const p = cellToScreen(last.r, last.c, L);
        c.strokeStyle = last.stone === 1 ? PAL.bronzeBright : PAL.seal;
        c.lineWidth = 2;
        c.beginPath();
        c.arc(p.x, p.y, stoneR * 0.42, 0, Math.PI * 2);
        c.stroke();
      }

      // Winning 5-in-a-row animated golden-bronze calligraphy stroke
      if (state.winLine && state.winLine.length >= 5) {
        const a = cellToScreen(state.winLine[0].r, state.winLine[0].c, L);
        const b = cellToScreen(state.winLine[state.winLine.length - 1].r, state.winLine[state.winLine.length - 1].c, L);
        const ex = lerp(a.x, b.x, state.winAnim);
        const ey = lerp(a.y, b.y, state.winAnim);

        c.save();
        c.strokeStyle = 'rgba(217, 119, 6, 0.45)';
        c.lineWidth = 10;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(a.x, a.y);
        c.lineTo(ex, ey);
        c.stroke();

        c.strokeStyle = PAL.bronze;
        c.lineWidth = 4;
        c.beginPath();
        c.moveTo(a.x, a.y);
        c.lineTo(ex, ey);
        c.stroke();
        c.restore();
      }

      c.restore();
    }

    function drawPlayerPlaque(p, x, y, w, h, t) {
      const isTurn = state.phase === 'playing' && state.turnPlayer === p.idx;
      const stone = stoneColorForPlayer(p.idx);
      const badge = streakBadge(p.streak);

      c.save();
      c.fillStyle = isTurn ? 'rgba(250, 248, 242, 0.95)' : 'rgba(232, 240, 236, 0.8)';
      c.strokeStyle = isTurn ? PAL.bronze : PAL.tealSoft;
      c.lineWidth = isTurn ? 2.4 : 1.2;
      c.fillRect(x, y, w, h);
      c.strokeRect(x, y, w, h);

      // Top accent strip
      c.fillStyle = isTurn ? PAL.bronze : PAL.teal;
      c.fillRect(x, y, w, 4);

      // Stone emblem + Name
      drawStone(x + 24, y + 30, 11, stone, 1);
      c.fillStyle = PAL.tealDark;
      c.font = '800 14px "PingFang SC", "Songti SC", serif';
      c.textAlign = 'left';
      c.fillText(p.name, x + 42, y + 28);

      c.fillStyle = PAL.teal;
      c.font = '600 11px "PingFang SC", system-ui, sans-serif';
      c.fillText(stone === 1 ? '执黑先手 · 墨玉子' : '执白后手 · 汝瓷子', x + 42, y + 44);

      // Match Wins (large calligraphy numeral + BO5 pips)
      c.fillStyle = PAL.ink;
      c.font = '900 32px Georgia, serif';
      c.textAlign = 'center';
      c.fillText(String(p.wins), x + w * 0.5, y + 86);

      for (let i = 0; i < WINS_NEEDED; i++) {
        const px = x + w * 0.5 + (i - 1) * 18;
        const py = y + 102;
        c.beginPath();
        c.arc(px, py, 5, 0, Math.PI * 2);
        if (i < p.wins) {
          c.fillStyle = PAL.bronze;
          c.fill();
        } else {
          c.strokeStyle = PAL.tealSoft;
          c.lineWidth = 1.4;
          c.stroke();
        }
      }

      // Per-move Radial Porcelain Shot Clock for active player
      if (isTurn) {
        const cx = x + w * 0.5;
        const cy = y + 150;
        const r = 24;
        const frac = clamp(state.turnTimer / TURN_TIME, 0, 1);
        const urgent = state.turnTimer <= 5.5;

        c.strokeStyle = 'rgba(31, 78, 95, 0.16)';
        c.lineWidth = 4;
        c.beginPath();
        c.arc(cx, cy, r, 0, Math.PI * 2);
        c.stroke();

        c.strokeStyle = urgent ? PAL.seal : PAL.bronze;
        c.lineWidth = 4.5;
        c.beginPath();
        c.arc(cx, cy, r, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * frac);
        c.stroke();

        c.fillStyle = urgent ? PAL.seal : PAL.tealDark;
        c.font = '800 15px ui-monospace, Menlo, monospace';
        c.textAlign = 'center';
        c.fillText(`${Math.ceil(state.turnTimer)}s`, cx, cy + 5);

        c.fillStyle = urgent ? PAL.seal : PAL.bronze;
        c.font = '700 11px "PingFang SC", system-ui, sans-serif';
        const pulse = urgent ? (Math.sin(t * 10) > 0 ? '读秒告急!' : '请速落子') : '请落子';
        c.fillText(pulse, cx, cy + 40);
      } else {
        c.fillStyle = 'rgba(31, 78, 95, 0.45)';
        c.font = '600 12px "PingFang SC", system-ui, sans-serif';
        c.textAlign = 'center';
        c.fillText('静候落子', x + w * 0.5, y + 152);
      }

      // Win Streak Badge (连胜徽章)
      if (badge) {
        const bw = w - 20;
        const bx = x + 10;
        const by = y + h - 34;
        c.fillStyle = PAL.seal;
        c.fillRect(bx, by, bw, 22);
        c.fillStyle = PAL.ivory;
        c.font = '700 11px "PingFang SC", serif';
        c.textAlign = 'center';
        c.fillText(`✦ ${badge}`, x + w * 0.5, by + 15);
      }

      c.restore();
    }

    function drawUI(L, t) {
      const p1 = state.players[0];
      const p2 = state.players[1];

      // Top Song Dynasty Header Bar
      c.save();
      c.fillStyle = PAL.tealDark;
      c.font = '900 18px "Songti SC", "PingFang SC", Georgia, serif';
      c.textAlign = 'center';
      c.fillText(`宋瓷五子棋 · 第 ${state.round} 局`, W * 0.5, 32);

      c.fillStyle = PAL.teal;
      c.font = '600 11px "PingFang SC", system-ui, sans-serif';
      c.fillText(
        `五局三胜  ·  P1 ${p1.wins} : ${p2.wins} P2  ·  已落 ${state.history.length} 子`,
        W * 0.5,
        50
      );

      // Decorative vermilion kiln seal beside title
      const sx = W * 0.5 - 118;
      c.fillStyle = PAL.seal;
      c.fillRect(sx, 18, 18, 18);
      c.fillStyle = PAL.ivory;
      c.font = '700 10px serif';
      c.fillText('宋', sx + 9, 31);
      c.restore();

      // Side plaques on wide screens, or compact top corners on narrow screens
      if (L.sideMode) {
        const pw = Math.min(164, L.sideSpace - 18);
        const ph = Math.min(242, L.boardSize * 0.65);
        const py = L.by + Math.max(0, (L.boardSize - ph) * 0.35);
        drawPlayerPlaque(p1, L.bx - pw - 16, py, pw, ph, t);
        drawPlayerPlaque(p2, L.bx + L.boardSize + 16, py, pw, ph, t);
      } else {
        // Compact corner badges
        c.save();
        c.font = '700 12px "PingFang SC", system-ui, sans-serif';
        c.fillStyle = state.turnPlayer === 0 ? PAL.bronze : PAL.teal;
        c.textAlign = 'left';
        c.fillText(`${p1.short}(${stoneColorForPlayer(0) === 1 ? '黑' : '白'}) ${p1.wins}胜`, 22, 34);
        c.fillStyle = state.turnPlayer === 1 ? PAL.bronze : PAL.teal;
        c.textAlign = 'right';
        c.fillText(`${p2.short}(${stoneColorForPlayer(1) === 1 ? '黑' : '白'}) ${p2.wins}胜 · ${Math.ceil(state.turnTimer)}s`, W - 22, 34);
        c.restore();
      }

      // Bottom bar: Undo Negotiation button + Controls hint
      const botY = H - 36;
      const uw = 128;
      const uh = 28;
      const ux = W * 0.5 - uw * 0.5;
      btnUndoRect = { x: ux, y: botY, w: uw, h: uh };

      const canUndo = state.phase === 'playing' && state.history.length > 0;
      c.save();
      c.fillStyle = canUndo ? PAL.ivory : 'rgba(232, 240, 236, 0.5)';
      c.strokeStyle = canUndo ? PAL.teal : PAL.tealSoft;
      c.lineWidth = 1.4;
      c.fillRect(ux, botY, uw, uh);
      c.strokeRect(ux, botY, uw, uh);

      c.fillStyle = canUndo ? PAL.tealDark : PAL.tealSoft;
      c.font = '700 12px "PingFang SC", system-ui, sans-serif';
      c.textAlign = 'center';
      c.fillText('请求悔棋协商 [U]', ux + uw * 0.5, botY + 18);

      c.fillStyle = 'rgba(31, 78, 95, 0.65)';
      c.font = '600 11px "PingFang SC", system-ui, sans-serif';
      c.textAlign = 'left';
      if (W > 640) {
        c.fillText('点击棋盘交点落子 · 每步30秒读秒', 24, botY + 18);
        c.textAlign = 'right';
        c.fillText('每局黑白互换先手 · IJKL+空格亦可落子', W - 24, botY + 18);
      }
      c.restore();

      // Toast notice
      if (toast) {
        c.save();
        c.globalAlpha = clamp(toast.life / 0.4, 0, 1);
        const tw = Math.min(340, W - 40);
        const tx = W * 0.5 - tw * 0.5;
        const ty = L.by + 12;
        c.fillStyle = PAL.tealDark;
        c.fillRect(tx, ty, tw, 32);
        c.strokeStyle = PAL.bronze;
        c.lineWidth = 1.4;
        c.strokeRect(tx, ty, tw, 32);
        c.fillStyle = PAL.ivory;
        c.font = '700 12px "PingFang SC", system-ui, sans-serif';
        c.textAlign = 'center';
        c.fillText(toast.text, W * 0.5, ty + 20);
        c.restore();
      }
    }

    function drawOverlays() {
      if (state.phase === 'undo_req') {
        const reqP = state.players[state.undoRequester];
        const oppP = state.players[1 - state.undoRequester];
        c.save();
        c.fillStyle = 'rgba(19, 51, 63, 0.45)';
        c.fillRect(0, 0, W, H);

        const cw = Math.min(390, W - 36);
        const ch = 158;
        const cx = W * 0.5 - cw * 0.5;
        const cy = H * 0.5 - ch * 0.5;

        c.fillStyle = PAL.ivory;
        c.strokeStyle = PAL.bronze;
        c.lineWidth = 2.5;
        c.fillRect(cx, cy, cw, ch);
        c.strokeRect(cx + 5, cy + 5, cw - 10, ch - 10);

        c.fillStyle = PAL.tealDark;
        c.font = '800 18px "Songti SC", "PingFang SC", serif';
        c.textAlign = 'center';
        c.fillText('悔棋协商', W * 0.5, cy + 36);

        c.fillStyle = PAL.teal;
        c.font = '600 13px "PingFang SC", system-ui, sans-serif';
        c.fillText(`${reqP.name} 请求收回上一手，${oppP.short} 是否同意？`, W * 0.5, cy + 68);

        const bw = 128;
        const bh = 38;
        const by = cy + ch - 56;
        btnAcceptRect = { x: W * 0.5 - bw - 12, y: by, w: bw, h: bh };
        btnDeclineRect = { x: W * 0.5 + 12, y: by, w: bw, h: bh };

        // Accept
        c.fillStyle = PAL.teal;
        c.fillRect(btnAcceptRect.x, by, bw, bh);
        c.fillStyle = PAL.ivory;
        c.font = '700 13px "PingFang SC", system-ui, sans-serif';
        c.fillText('同意悔棋 [Y]', btnAcceptRect.x + bw * 0.5, by + 24);

        // Decline
        c.fillStyle = PAL.bg;
        c.strokeStyle = PAL.bronze;
        c.lineWidth = 1.6;
        c.fillRect(btnDeclineRect.x, by, bw, bh);
        c.strokeRect(btnDeclineRect.x, by, bw, bh);
        c.fillStyle = PAL.bronze;
        c.fillText('婉拒 [N]', btnDeclineRect.x + bw * 0.5, by + 24);
        c.restore();
      } else if (state.phase === 'roundover') {
        // Non-obstructive bottom-floating result strip so players can still inspect the winning 5-in-a-row!
        const winP = state.roundWinner >= 0 ? state.players[state.roundWinner] : null;
        const bw = Math.min(430, W - 36);
        const bh = 104;
        const bx = W * 0.5 - bw * 0.5;
        const by = H - bh - 50;

        c.save();
        c.fillStyle = 'rgba(250, 248, 242, 0.96)';
        c.strokeStyle = PAL.bronze;
        c.lineWidth = 2.5;
        c.fillRect(bx, by, bw, bh);
        c.strokeRect(bx + 4, by + 4, bw - 8, bh - 8);

        c.fillStyle = PAL.tealDark;
        c.font = '800 18px "Songti SC", "PingFang SC", serif';
        c.textAlign = 'center';
        const title = winP ? `第 ${state.round} 局 · ${winP.name} 胜出!` : `第 ${state.round} 局 · 和棋`;
        c.fillText(title, W * 0.5, by + 32);

        c.fillStyle = PAL.bronze;
        c.font = '600 12px "PingFang SC", system-ui, sans-serif';
        c.fillText(`${state.winReason} · 比分 P1 ${state.players[0].wins} : ${state.players[1].wins} P2`, W * 0.5, by + 54);

        const nbw = 154;
        const nbh = 32;
        btnNextRect = { x: W * 0.5 - nbw * 0.5, y: by + 64, w: nbw, h: nbh };
        c.fillStyle = PAL.teal;
        c.fillRect(btnNextRect.x, btnNextRect.y, nbw, nbh);
        c.fillStyle = PAL.ivory;
        c.font = '700 13px "PingFang SC", system-ui, sans-serif';
        c.fillText('下一局 · 互换先手 [空格]', W * 0.5, btnNextRect.y + 21);
        c.restore();
      } else if (state.phase === 'matchover') {
        const p1 = state.players[0];
        const p2 = state.players[1];
        const winP = state.players[state.matchWinner];

        c.save();
        c.fillStyle = 'rgba(19, 51, 63, 0.55)';
        c.fillRect(0, 0, W, H);

        const cw = Math.min(450, W - 36);
        const ch = 250;
        const cx = W * 0.5 - cw * 0.5;
        const cy = H * 0.5 - ch * 0.5;

        c.fillStyle = PAL.ivory;
        c.strokeStyle = PAL.bronze;
        c.lineWidth = 3.5;
        c.fillRect(cx, cy, cw, ch);
        c.strokeRect(cx + 6, cy + 6, cw - 12, ch - 12);

        // Kiln seal stamp
        c.fillStyle = PAL.seal;
        c.fillRect(cx + cw - 42, cy + 18, 24, 24);
        c.fillStyle = PAL.ivory;
        c.font = '700 12px serif';
        c.textAlign = 'center';
        c.fillText('胜', cx + cw - 30, cy + 35);

        c.fillStyle = PAL.tealDark;
        c.font = '900 24px "Songti SC", "PingFang SC", serif';
        c.fillText(`${winP.name} 荣膺宋瓷棋圣!`, W * 0.5, cy + 52);

        c.fillStyle = PAL.bronze;
        c.font = '900 34px Georgia, serif';
        c.fillText(`P1  ${p1.wins}  :  ${p2.wins}  P2`, W * 0.5, cy + 102);

        c.fillStyle = PAL.teal;
        c.font = '600 12px "PingFang SC", system-ui, sans-serif';
        c.fillText(
          `最高连胜: P1 ${p1.maxStreak}连胜 · P2 ${p2.maxStreak}连胜  |  终局: ${state.winReason}`,
          W * 0.5,
          cy + 138
        );

        const nbw = 192;
        const nbh = 44;
        btnNextRect = { x: W * 0.5 - nbw * 0.5, y: cy + ch - 68, w: nbw, h: nbh };
        c.fillStyle = PAL.teal;
        c.fillRect(btnNextRect.x, btnNextRect.y, nbw, nbh);
        c.strokeStyle = PAL.bronze;
        c.lineWidth = 2;
        c.strokeRect(btnNextRect.x, btnNextRect.y, nbw, nbh);
        c.fillStyle = PAL.ivory;
        c.font = '800 15px "PingFang SC", system-ui, sans-serif';
        c.fillText('再弈一局 [空格 / R]', W * 0.5, btnNextRect.y + 27);
        c.restore();
      }
    }

    function render(t) {
      const L = getLayout();
      drawCeladonBackground();
      drawBoard(L, t);

      // Floating porcelain dust particles
      for (const pt of particles) {
        c.save();
        c.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
        c.fillStyle = pt.color;
        c.beginPath();
        c.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }

      drawUI(L, t);
      drawOverlays();
    }

    function hitRect(x, y, rect) {
      return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
    }

    function onPointerMove(e) {
      const rect = view.canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const L = getLayout();
      hoverCell = screenToCell(x, y, L);
      if (hoverCell) state.cursor.active = false;
    }

    function onPointerLeave() {
      hoverCell = null;
    }

    function onPointerDown(e) {
      const rect = view.canvas.getBoundingClientRect();
      const x = (e.clientX - rect.left) * (W / (rect.width || W));
      const y = (e.clientY - rect.top) * (H / (rect.height || H));

      if (state.phase === 'undo_req') {
        if (hitRect(x, y, btnAcceptRect)) resolveUndo(true);
        else if (hitRect(x, y, btnDeclineRect)) resolveUndo(false);
        return;
      }

      if (state.phase === 'roundover') {
        if (hitRect(x, y, btnNextRect)) {
          ctx.audio.sfx('click', 'ink');
          resetMatch(true);
        }
        return;
      }

      if (state.phase === 'matchover') {
        if (hitRect(x, y, btnNextRect)) {
          ctx.audio.sfx('click', 'ink');
          resetMatch(false);
        }
        return;
      }

      if (state.phase === 'playing') {
        if (e.__arcadeSide && ((e.__arcadeSide === 'P1' && state.turnPlayer !== 0) || (e.__arcadeSide === 'P2' && state.turnPlayer !== 1))) {
          return;
        }
        if (hitRect(x, y, btnUndoRect)) {
          requestUndo();
          return;
        }
        const L = getLayout();
        const cell = screenToCell(x, y, L);
        if (cell) {
          placeStone(cell.r, cell.c);
        }
      }
    }

    view.canvas.addEventListener('pointermove', onPointerMove);
    view.canvas.addEventListener('pointerleave', onPointerLeave);
    view.canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => {
      view.canvas.removeEventListener('pointermove', onPointerMove);
      view.canvas.removeEventListener('pointerleave', onPointerLeave);
      view.canvas.removeEventListener('pointerdown', onPointerDown);
    });

    ctx.onKey((e) => {
      const code = e.code || '';
      const key = (e.key || '').toLowerCase();
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code) || key === ' ') {
        e.preventDefault();
      }
      if (e.repeat) return;

      if (state.phase === 'undo_req') {
        if (code === 'KeyY' || key === 'y' || code === 'Enter') resolveUndo(true);
        else if (code === 'KeyN' || key === 'n' || code === 'Escape') resolveUndo(false);
        return;
      }

      if (state.phase === 'roundover') {
        if (code === 'Space' || code === 'Enter') {
          ctx.audio.sfx('click', 'ink');
          resetMatch(true);
        }
        return;
      }

      if (state.phase === 'matchover') {
        if (code === 'Space' || code === 'Enter' || code === 'KeyR' || key === 'r') {
          ctx.audio.sfx('click', 'ink');
          resetMatch(false);
        }
        return;
      }

      if (state.phase === 'playing') {
        if (e.__arcadeSide && ((e.__arcadeSide === 'P1' && state.turnPlayer !== 0) || (e.__arcadeSide === 'P2' && state.turnPlayer !== 1))) {
          return;
        }
        const isP1Key = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'KeyF'].includes(code);
        const isP2Key = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter'].includes(code);
        if ((isP1Key && state.turnPlayer !== 0) || (isP2Key && state.turnPlayer !== 1)) {
          return;
        }
        if (code === 'KeyU' || key === 'u') {
          requestUndo();
          return;
        }
        if (code === 'ArrowUp' || code === 'KeyW' || key === 'w') {
          state.cursor.active = true;
          state.cursor.r = clamp(state.cursor.r - 1, 0, SIZE - 1);
        } else if (code === 'ArrowDown' || code === 'KeyS' || key === 's') {
          state.cursor.active = true;
          state.cursor.r = clamp(state.cursor.r + 1, 0, SIZE - 1);
        } else if (code === 'ArrowLeft' || code === 'KeyA' || key === 'a') {
          state.cursor.active = true;
          state.cursor.c = clamp(state.cursor.c - 1, 0, SIZE - 1);
        } else if (code === 'ArrowRight' || code === 'KeyD' || key === 'd') {
          state.cursor.active = true;
          state.cursor.c = clamp(state.cursor.c + 1, 0, SIZE - 1);
        } else if ((code === 'Space' || code === 'Enter' || key === ' ') && state.cursor.active) {
          placeStone(state.cursor.r, state.cursor.c);
        }
      }
    }, 'keydown');

    ctx.onResize(() => {
      const sz = view.resize();
      W = sz.w;
      H = sz.h;
    });

    generateCrackle();
    resetMatch(false);

    ctx.raf((dt, t) => {
      update(dt);
      render(t);
    });

    return {
      destroy() {},
      restart() {
        resetMatch(false);
      },
    };
  },
};
