// p015 - 双人建构方块对战 (2P Split Tetris Versus)
// Visual Style: 建构主义双屏海报 (Constructivist / Bauhaus Agitprop Split Poster)
// Palette: ['#ece5d5', '#c92a2a', '#18181b']

export default {
  id: 'p015',
  mount(container, ctx) {
    const { clamp, lerp, createHiDPICanvas, createSeededRng } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;

    const PAL = {
      paper: '#ece5d5',
      paperDark: '#dfd4be',
      red: '#c92a2a',
      redBright: '#e03131',
      ink: '#18181b',
      inkSoft: '#3f3f46',
      cream: '#f7f2e7',
      ochre: '#d97706',
      steel: '#26466d',
      olive: '#4d6b3c',
      garb: '#52525b',
    };

    const COLS = 10;
    const ROWS = 20;
    const WINS_NEEDED = 3; // BO5 (五局三胜)
    const DAS = 0.135;
    const ARR = 0.034;
    const LOCK_DELAY = 0.45;

    // 7 Tetrominoes with Constructivist palette & geometric emblem style
    const PIECES = [
      { id: 'I', color: '#26466d', motif: 'bar', mats: [
        [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]],
        [[0,0,1,0],[0,0,1,0],[0,0,1,0],[0,0,1,0]],
        [[0,0,0,0],[0,0,0,0],[1,1,1,1],[0,0,0,0]],
        [[0,1,0,0],[0,1,0,0],[0,1,0,0],[0,1,0,0]],
      ]},
      { id: 'O', color: '#d97706', motif: 'square', mats: [
        [[1,1],[1,1]],
        [[1,1],[1,1]],
        [[1,1],[1,1]],
        [[1,1],[1,1]],
      ]},
      { id: 'T', color: '#c92a2a', motif: 'tri', mats: [
        [[0,1,0],[1,1,1],[0,0,0]],
        [[0,1,0],[0,1,1],[0,1,0]],
        [[0,0,0],[1,1,1],[0,1,0]],
        [[0,1,0],[1,1,0],[0,1,0]],
      ]},
      { id: 'S', color: '#4d6b3c', motif: 'diag', mats: [
        [[0,1,1],[1,1,0],[0,0,0]],
        [[0,1,0],[0,1,1],[0,0,1]],
        [[0,0,0],[0,1,1],[1,1,0]],
        [[1,0,0],[1,1,0],[0,1,0]],
      ]},
      { id: 'Z', color: '#991b1b', motif: 'cross', mats: [
        [[1,1,0],[0,1,1],[0,0,0]],
        [[0,0,1],[0,1,1],[0,1,0]],
        [[0,0,0],[1,1,0],[0,1,1]],
        [[0,1,0],[1,1,0],[1,0,0]],
      ]},
      { id: 'J', color: '#18181b', motif: 'dot', mats: [
        [[1,0,0],[1,1,1],[0,0,0]],
        [[0,1,1],[0,1,0],[0,1,0]],
        [[0,0,0],[1,1,1],[0,0,1]],
        [[0,1,0],[0,1,0],[1,1,0]],
      ]},
      { id: 'L', color: '#b45309', motif: 'corner', mats: [
        [[0,0,1],[1,1,1],[0,0,0]],
        [[0,1,0],[0,1,0],[0,1,1]],
        [[0,0,0],[1,1,1],[1,0,0]],
        [[1,1,0],[0,1,0],[0,1,0]],
      ]},
    ];

    const GARBAGE_COLOR = '#57534e';
    const KICK_OFFSETS = [
      [0, 0], [-1, 0], [1, 0], [0, -1], [-2, 0], [2, 0], [-1, -1], [1, -1], [0, 1],
    ];

    let state = null;
    let particles = [];
    let beams = [];
    let floaters = [];
    let paperPat = null;
    let rematchRect = { x: 0, y: 0, w: 0, h: 0 };

    function buildPosterTexture() {
      const nc = document.createElement('canvas');
      nc.width = 72;
      nc.height = 72;
      const ng = nc.getContext('2d');
      ng.fillStyle = '#18181b';
      ng.globalAlpha = 0.04;
      for (let i = 0; i < 360; i++) {
        ng.fillRect(Math.floor(Math.random() * 72), Math.floor(Math.random() * 72), 1, 1);
      }
      paperPat = c.createPattern(nc, 'repeat');
    }

    function createBagStream(seed) {
      const rng = createSeededRng(seed);
      const seq = [];
      function ensure(n) {
        while (seq.length <= n + 8) {
          const bag = [0, 1, 2, 3, 4, 5, 6];
          for (let i = bag.length - 1; i > 0; i--) {
            const j = Math.floor(rng() * (i + 1));
            [bag[i], bag[j]] = [bag[j], bag[i]];
          }
          seq.push(...bag);
        }
      }
      return {
        get(i) {
          ensure(i);
          return seq[i];
        },
      };
    }

    function makeEmptyBoard() {
      return Array.from({ length: ROWS }, () => Array(COLS).fill(null));
    }

    function makePlayer(idx, wins = 0, stats = null) {
      return {
        idx,
        name: idx === 0 ? 'P1 红色先锋' : 'P2 墨黑工坊',
        short: idx === 0 ? 'P1' : 'P2',
        accent: idx === 0 ? PAL.red : PAL.ink,
        board: makeEmptyBoard(),
        bagCursor: 0,
        cur: null, // { typeIdx, rot, x, y }
        holdIdx: -1,
        holdUsed: false,
        pendingGarbage: [], // [{ count, timer, hole }]
        dropTimer: 0,
        lockTimer: 0,
        lockMoves: 0,
        combo: -1,
        b2b: false,
        alive: true,
        shake: 0,
        flashRows: [], // [{ row, life }]
        // Input states
        heldLeft: false,
        heldRight: false,
        heldDown: false,
        moveDir: 0,
        dasTimer: 0,
        arrTimer: 0,
        // Match stats
        wins,
        linesCleared: stats ? stats.linesCleared : 0,
        garbageSent: stats ? stats.garbageSent : 0,
        maxCombo: stats ? stats.maxCombo : 0,
      };
    }

    function resetMatch(keepScores = false) {
      particles = [];
      beams = [];
      floaters = [];

      const prevP1 = state?.players?.[0];
      const prevP2 = state?.players?.[1];
      const round = keepScores && state ? state.round + 1 : 1;
      const seed = Math.floor(Math.random() * 1e9) ^ (round * 2654435761);
      const stream = createBagStream(seed);

      const p1 = makePlayer(0, keepScores && prevP1 ? prevP1.wins : 0, keepScores ? prevP1 : null);
      const p2 = makePlayer(1, keepScores && prevP2 ? prevP2.wins : 0, keepScores ? prevP2 : null);

      state = {
        phase: 'countdown', // 'countdown' | 'playing' | 'roundover' | 'matchover'
        round,
        stream,
        players: [p1, p2],
        countdown: 2.1,
        lastCountNum: 3,
        elapsed: 0,
        roundTimer: 0,
        roundWinner: -1,
        matchWinner: -1,
        bannerTitle: '',
        bannerSub: '',
        globalShake: 0,
      };

      spawnPiece(p1);
      spawnPiece(p2);
      ctx.reportState('playing');
      updateHud();
    }

    function updateHud() {
      if (!state) return;
      const p1 = state.players[0];
      const p2 = state.players[1];
      ctx.setHudInfo(`P1 ${p1.wins} : ${p2.wins} P2 · 第${state.round}局 (五局三胜) · 消行灌垃圾对抗`);
      ctx.reportScore(Math.max(p1.wins, p2.wins));
    }

    function getMat(typeIdx, rot) {
      return PIECES[typeIdx].mats[rot & 3];
    }

    function collides(board, typeIdx, rot, px, py) {
      const m = getMat(typeIdx, rot);
      for (let r = 0; r < m.length; r++) {
        for (let col = 0; col < m[r].length; col++) {
          if (!m[r][col]) continue;
          const bx = px + col;
          const by = py + r;
          if (bx < 0 || bx >= COLS || by >= ROWS) return true;
          if (by >= 0 && board[by][bx]) return true;
        }
      }
      return false;
    }

    function spawnPiece(p, forcedTypeIdx = -1) {
      const typeIdx = forcedTypeIdx >= 0 ? forcedTypeIdx : state.stream.get(p.bagCursor++);
      const m = getMat(typeIdx, 0);
      const sx = Math.floor((COLS - m[0].length) / 2);
      const sy = typeIdx === 0 ? -1 : 0;
      p.cur = { typeIdx, rot: 0, x: sx, y: sy };
      p.dropTimer = 0;
      p.lockTimer = 0;
      p.lockMoves = 0;

      if (collides(p.board, typeIdx, 0, sx, sy)) {
        // Try 1 row higher before declaring KO
        if (!collides(p.board, typeIdx, 0, sx, sy - 1)) {
          p.cur.y = sy - 1;
        } else {
          p.alive = false;
          triggerKO(1 - p.idx);
        }
      }
    }

    function triggerKO(winnerIdx) {
      if (state.phase !== 'playing') return;
      const winner = state.players[winnerIdx];
      const loser = state.players[1 - winnerIdx];
      winner.wins += 1;
      state.roundWinner = winnerIdx;
      state.globalShake = 14;
      loser.shake = 16;
      updateHud();

      if (winner.wins >= WINS_NEEDED) {
        state.phase = 'matchover';
        state.matchWinner = winnerIdx;
        state.bannerTitle = `${winner.name} 制霸双屏!`;
        state.bannerSub = `五局三胜总比分  P1 ${state.players[0].wins} : ${state.players[1].wins} P2`;
        ctx.reportState('won');
        ctx.audio.sfx('win', 'retro');
      } else {
        state.phase = 'roundover';
        state.roundTimer = 2.3;
        state.bannerTitle = `第 ${state.round} 局 · ${winner.name} K.O. 胜出!`;
        state.bannerSub = `当前比分 P1 ${state.players[0].wins} : ${state.players[1].wins} P2 · 准备下一回合`;
        ctx.audio.sfx('explosion');
      }
    }

    function getGhostY(p) {
      if (!p.cur) return 0;
      let gy = p.cur.y;
      while (!collides(p.board, p.cur.typeIdx, p.cur.rot, p.cur.x, gy + 1)) {
        gy++;
      }
      return gy;
    }

    function movePiece(p, dx, dy) {
      if (!p.cur || !p.alive) return false;
      if (!collides(p.board, p.cur.typeIdx, p.cur.rot, p.cur.x + dx, p.cur.y + dy)) {
        p.cur.x += dx;
        p.cur.y += dy;
        if (dx !== 0 && p.lockTimer > 0 && p.lockMoves < 12) {
          p.lockTimer = 0;
          p.lockMoves += 1;
        }
        return true;
      }
      return false;
    }

    function rotatePiece(p, dir = 1) {
      if (!p.cur || !p.alive) return false;
      const nextRot = (p.cur.rot + dir + 4) & 3;
      for (const [kx, ky] of KICK_OFFSETS) {
        if (!collides(p.board, p.cur.typeIdx, nextRot, p.cur.x + kx, p.cur.y + ky)) {
          p.cur.rot = nextRot;
          p.cur.x += kx;
          p.cur.y += ky;
          if (p.lockTimer > 0 && p.lockMoves < 12) {
            p.lockTimer = 0;
            p.lockMoves += 1;
          }
          ctx.audio.sfx('click', 'retro');
          return true;
        }
      }
      return false;
    }

    function holdPiece(p) {
      if (!p.cur || !p.alive || p.holdUsed) return;
      const curType = p.cur.typeIdx;
      p.holdUsed = true;
      if (p.holdIdx < 0) {
        p.holdIdx = curType;
        spawnPiece(p);
      } else {
        const swap = p.holdIdx;
        p.holdIdx = curType;
        spawnPiece(p, swap);
      }
      ctx.audio.sfx('click', 'paper');
    }

    function hardDrop(p) {
      if (!p.cur || !p.alive) return;
      const gy = getGhostY(p);
      const distRows = gy - p.cur.y;
      p.cur.y = gy;
      if (distRows > 1) p.shake = Math.max(p.shake, 4.5);
      ctx.audio.sfx('drum', 'wood');
      lockCurrentPiece(p);
    }

    function getLayout() {
      const topBar = 64;
      const botBar = 46;
      const availH = Math.max(240, H - topBar - botBar);
      const centerW = clamp(W * 0.14, 96, 152);
      const sidePanelW = clamp(W * 0.085, 60, 92);
      const maxBoardW = (W - centerW - sidePanelW * 2 - 64) * 0.5;
      const cell = Math.max(12, Math.floor(Math.min(availH / ROWS, maxBoardW / COLS)));
      const boardW = cell * COLS;
      const boardH = cell * ROWS;
      const boardY = topBar + Math.floor((availH - boardH) * 0.5);
      const cx = W * 0.5;
      const p1X = Math.floor(cx - centerW * 0.5 - boardW - 14);
      const p2X = Math.floor(cx + centerW * 0.5 + 14);
      return { cell, boardW, boardH, boardY, p1X, p2X, centerW, sidePanelW, topBar };
    }

    function boardCenterScreen(idx) {
      const L = getLayout();
      const bx = idx === 0 ? L.p1X : L.p2X;
      return { x: bx + L.boardW * 0.5, y: L.boardY + L.boardH * 0.45 };
    }

    function addFloater(idx, text, color, size = 18) {
      const pos = boardCenterScreen(idx);
      floaters.push({ x: pos.x, y: pos.y, text, color, size, life: 1.15, maxLife: 1.15 });
    }

    function applyIncomingGarbage(p) {
      let totalToAdd = 0;
      const keep = [];
      for (const g of p.pendingGarbage) {
        if (g.timer <= 0) {
          totalToAdd += g.count;
        } else {
          keep.push(g);
        }
      }
      p.pendingGarbage = keep;
      if (totalToAdd <= 0) return;

      const cap = Math.min(totalToAdd, 10);
      // Check if pushing rows knocks existing blocks above top
      let hole = Math.floor(Math.random() * COLS);
      for (let k = 0; k < cap; k++) {
        // 30% chance to shift hole so garbage has realistic jagged drill columns
        if (k > 0 && Math.random() < 0.35) {
          hole = Math.floor(Math.random() * COLS);
        }
        p.board.shift();
        const row = Array.from({ length: COLS }, (_, col) =>
          col === hole ? null : { color: GARBAGE_COLOR, motif: 'garb' }
        );
        p.board.push(row);
      }
      p.shake = Math.max(p.shake, 7);
      ctx.audio.sfx('hit');
    }

    function lockCurrentPiece(p) {
      const cur = p.cur;
      if (!cur) return;
      const piece = PIECES[cur.typeIdx];
      const m = getMat(cur.typeIdx, cur.rot);
      let toppedOut = false;

      for (let r = 0; r < m.length; r++) {
        for (let col = 0; col < m[r].length; col++) {
          if (!m[r][col]) continue;
          const bx = cur.x + col;
          const by = cur.y + r;
          if (by < 0) {
            toppedOut = true;
          } else if (by < ROWS && bx >= 0 && bx < COLS) {
            p.board[by][bx] = { color: piece.color, motif: piece.motif };
          }
        }
      }

      if (toppedOut) {
        p.alive = false;
        triggerKO(1 - p.idx);
        return;
      }

      // Detect cleared lines
      const fullRows = [];
      for (let r = 0; r < ROWS; r++) {
        if (p.board[r].every((cell) => cell !== null)) {
          fullRows.push(r);
        }
      }

      if (fullRows.length > 0) {
        const L = getLayout();
        const bx = p.idx === 0 ? L.p1X : L.p2X;
        // Spawn slice particles along cleared rows
        for (const row of fullRows) {
          p.flashRows.push({ row, life: 0.24 });
          for (let col = 0; col < COLS; col++) {
            const cellData = p.board[row][col];
            particles.push({
              x: bx + col * L.cell + L.cell * 0.5,
              y: L.boardY + row * L.cell + L.cell * 0.5,
              vx: (Math.random() - 0.5) * 260,
              vy: -60 - Math.random() * 140,
              size: L.cell * 0.42,
              color: cellData ? cellData.color : PAL.red,
              life: 0.45 + Math.random() * 0.2,
              maxLife: 0.65,
            });
          }
        }

        // Remove cleared rows
        for (let i = fullRows.length - 1; i >= 0; i--) {
          p.board.splice(fullRows[i], 1);
        }
        while (p.board.length < ROWS) {
          p.board.unshift(Array(COLS).fill(null));
        }

        const n = fullRows.length;
        p.linesCleared += n;
        p.combo += 1;
        if (p.combo > p.maxCombo) p.maxCombo = p.combo;

        // Calculate Versus garbage output:
        // Double -> 1, Triple -> 2, Tetris (4) -> 4; B2B Tetris -> +1; Combo bonus
        let attack = n === 2 ? 1 : n === 3 ? 2 : n >= 4 ? 4 : 0;
        if (n >= 4) {
          if (p.b2b) attack += 1;
          p.b2b = true;
        } else {
          p.b2b = false;
        }
        if (p.combo >= 1) {
          attack += Math.min(3, Math.floor((p.combo + 1) / 2));
        }

        // Sound + callout
        if (n >= 4) {
          ctx.audio.sfx('win', 'retro');
          p.shake = Math.max(p.shake, 9);
          addFloater(p.idx, `四连消! +${attack}`, PAL.red, 22);
        } else if (n === 3) {
          ctx.audio.sfx('score', 'retro');
          addFloater(p.idx, `三消! +${attack}`, PAL.ochre, 19);
        } else if (n === 2) {
          ctx.audio.sfx('score', 'retro');
          addFloater(p.idx, `双消 +${attack}`, p.accent, 17);
        } else {
          ctx.audio.sfx('coin', 'retro');
          if (p.combo >= 1) addFloater(p.idx, `连击 ×${p.combo + 1}`, PAL.steel, 16);
        }

        // Counter-cancel own pending garbage first, then send remainder to opponent!
        if (attack > 0) {
          let rem = attack;
          let cancelled = 0;
          while (rem > 0 && p.pendingGarbage.length > 0) {
            const first = p.pendingGarbage[0];
            const cut = Math.min(rem, first.count);
            first.count -= cut;
            rem -= cut;
            cancelled += cut;
            if (first.count <= 0) p.pendingGarbage.shift();
          }
          if (cancelled > 0) {
            addFloater(p.idx, `抵消 -${cancelled}`, PAL.olive, 15);
          }
          if (rem > 0) {
            const opp = state.players[1 - p.idx];
            opp.pendingGarbage.push({ count: rem, timer: 1.05 });
            p.garbageSent += rem;
            const from = boardCenterScreen(p.idx);
            const to = boardCenterScreen(opp.idx);
            beams.push({
              x0: from.x, y0: from.y,
              x1: to.x, y1: to.y,
              color: p.accent,
              count: rem,
              t: 0,
              dur: 0.36,
            });
          }
        }
      } else {
        p.combo = -1;
        // No clear on this piece -> pending ready garbage rises!
        applyIncomingGarbage(p);
      }

      p.holdUsed = false;
      spawnPiece(p);
    }

    function updatePlayer(p, dt) {
      if (!p.alive || !p.cur) return;

      p.shake = Math.max(0, p.shake - dt * 32);
      for (let i = p.flashRows.length - 1; i >= 0; i--) {
        p.flashRows[i].life -= dt;
        if (p.flashRows[i].life <= 0) p.flashRows.splice(i, 1);
      }

      // Tick pending garbage warnings
      for (const g of p.pendingGarbage) {
        g.timer = Math.max(0, g.timer - dt);
      }

      // Horizontal DAS/ARR
      const wantDir = p.heldLeft && !p.heldRight ? -1 : p.heldRight && !p.heldLeft ? 1 : 0;
      if (wantDir !== 0) {
        if (wantDir !== p.moveDir) {
          p.moveDir = wantDir;
          p.dasTimer = 0;
          p.arrTimer = 0;
        } else {
          p.dasTimer += dt;
          if (p.dasTimer >= DAS) {
            p.arrTimer += dt;
            while (p.arrTimer >= ARR) {
              p.arrTimer -= ARR;
              if (!movePiece(p, wantDir, 0)) break;
            }
          }
        }
      } else {
        p.moveDir = 0;
        p.dasTimer = 0;
        p.arrTimer = 0;
      }

      // Gravity accelerates gradually over the round
      const baseInterval = Math.max(0.14, 0.72 - state.elapsed * 0.0055);
      const dropInterval = p.heldDown ? Math.min(0.045, baseInterval * 0.14) : baseInterval;
      p.dropTimer += dt;

      const onGround = collides(p.board, p.cur.typeIdx, p.cur.rot, p.cur.x, p.cur.y + 1);
      if (onGround) {
        p.lockTimer += dt * (p.heldDown ? 1.8 : 1);
        if (p.lockTimer >= LOCK_DELAY) {
          ctx.audio.sfx('click', 'wood');
          lockCurrentPiece(p);
        }
      } else {
        p.lockTimer = 0;
        while (p.dropTimer >= dropInterval) {
          p.dropTimer -= dropInterval;
          if (!movePiece(p, 0, 1)) break;
        }
      }
    }

    function update(dt) {
      if (!state) return;
      state.globalShake = Math.max(0, state.globalShake - dt * 30);

      if (state.phase === 'countdown') {
        state.countdown -= dt;
        const num = Math.ceil(state.countdown / 0.65);
        if (num !== state.lastCountNum && num >= 1) {
          state.lastCountNum = num;
          ctx.audio.sfx('rim');
        }
        if (state.countdown <= 0) {
          state.phase = 'playing';
          ctx.audio.sfx('bell');
        }
      } else if (state.phase === 'playing') {
        state.elapsed += dt;
        updatePlayer(state.players[0], dt);
        if (state.phase === 'playing') {
          updatePlayer(state.players[1], dt);
        }
      } else if (state.phase === 'roundover') {
        state.roundTimer -= dt;
        if (state.roundTimer <= 0) {
          resetMatch(true);
        }
      }

      // Update particles, attack beams, floaters
      for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.life -= dt;
        if (pt.life <= 0) { particles.splice(i, 1); continue; }
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vy += 420 * dt;
      }
      for (let i = beams.length - 1; i >= 0; i--) {
        beams[i].t += dt;
        if (beams[i].t >= beams[i].dur) beams.splice(i, 1);
      }
      for (let i = floaters.length - 1; i >= 0; i--) {
        floaters[i].life -= dt;
        floaters[i].y -= 28 * dt;
        if (floaters[i].life <= 0) floaters.splice(i, 1);
      }
    }

    function drawBlock(x, y, size, color, motif, alpha = 1) {
      c.save();
      c.globalAlpha = alpha;
      c.fillStyle = color;
      c.fillRect(x, y, size, size);

      // Bold Constructivist inner graphic motif
      c.fillStyle = 'rgba(236, 229, 213, 0.28)';
      if (motif === 'bar') {
        c.fillRect(x + 2, y + size * 0.36, size - 4, size * 0.28);
      } else if (motif === 'square') {
        c.fillRect(x + size * 0.25, y + size * 0.25, size * 0.5, size * 0.5);
      } else if (motif === 'tri') {
        c.beginPath();
        c.moveTo(x + size * 0.5, y + 3);
        c.lineTo(x + size - 3, y + size - 3);
        c.lineTo(x + 3, y + size - 3);
        c.closePath();
        c.fill();
      } else if (motif === 'diag') {
        c.beginPath();
        c.moveTo(x, y + size);
        c.lineTo(x + size, y);
        c.lineTo(x + size, y + size);
        c.closePath();
        c.fill();
      } else if (motif === 'dot') {
        c.beginPath();
        c.arc(x + size * 0.5, y + size * 0.5, size * 0.24, 0, Math.PI * 2);
        c.fill();
      } else if (motif === 'corner') {
        c.fillRect(x + 2, y + 2, size * 0.42, size * 0.42);
      } else if (motif === 'cross') {
        c.fillRect(x + size * 0.4, y + 2, size * 0.2, size - 4);
        c.fillRect(x + 2, y + size * 0.4, size - 4, size * 0.2);
      } else if (motif === 'garb') {
        c.fillStyle = 'rgba(24, 24, 27, 0.45)';
        c.fillRect(x + 3, y + 3, size - 6, size - 6);
      }

      // Crisp black poster stroke
      c.strokeStyle = PAL.ink;
      c.lineWidth = 1.4;
      c.strokeRect(x + 0.5, y + 0.5, size - 1, size - 1);
      c.restore();
    }

    function drawMiniPiece(typeIdx, cx, cy, miniCell) {
      if (typeIdx < 0) return;
      const piece = PIECES[typeIdx];
      const m = piece.mats[0];
      let minR = 9, maxR = -1, minC = 9, maxC = -1;
      for (let r = 0; r < m.length; r++) {
        for (let col = 0; col < m[r].length; col++) {
          if (m[r][col]) {
            minR = Math.min(minR, r); maxR = Math.max(maxR, r);
            minC = Math.min(minC, col); maxC = Math.max(maxC, col);
          }
        }
      }
      const pw = (maxC - minC + 1) * miniCell;
      const ph = (maxR - minR + 1) * miniCell;
      const ox = cx - pw * 0.5;
      const oy = cy - ph * 0.5;
      for (let r = minR; r <= maxR; r++) {
        for (let col = minC; col <= maxC; col++) {
          if (m[r][col]) {
            drawBlock(ox + (col - minC) * miniCell, oy + (r - minR) * miniCell, miniCell, piece.color, piece.motif);
          }
        }
      }
    }

    function drawPosterBackdrop() {
      c.fillStyle = PAL.paper;
      c.fillRect(0, 0, W, H);
      if (paperPat) {
        c.fillStyle = paperPat;
        c.fillRect(0, 0, W, H);
      }

      // Iconic Constructivist red diagonal wedge & black structural beams
      c.save();
      c.fillStyle = 'rgba(201, 42, 42, 0.11)';
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(W * 0.44, 0);
      c.lineTo(W * 0.24, H);
      c.lineTo(0, H);
      c.closePath();
      c.fill();

      c.fillStyle = 'rgba(24, 24, 27, 0.065)';
      c.beginPath();
      c.moveTo(W, H);
      c.lineTo(W * 0.58, H);
      c.lineTo(W * 0.78, 0);
      c.lineTo(W, 0);
      c.closePath();
      c.fill();

      // Bold poster framing rules
      c.strokeStyle = PAL.ink;
      c.lineWidth = 3;
      c.strokeRect(8, 8, W - 16, H - 16);
      c.restore();
    }

    function drawBoard(p, bx, by, L) {
      const { cell, boardW, boardH } = L;
      c.save();
      if (p.shake > 0.2) {
        c.translate((Math.random() - 0.5) * p.shake, (Math.random() - 0.5) * p.shake);
      }

      // Hard poster drop shadow
      c.fillStyle = PAL.ink;
      c.fillRect(bx + 6, by + 6, boardW, boardH);

      // Board canvas surface
      c.fillStyle = PAL.cream;
      c.fillRect(bx, by, boardW, boardH);

      // Architectural grid lines
      c.strokeStyle = 'rgba(24, 24, 27, 0.09)';
      c.lineWidth = 1;
      c.beginPath();
      for (let col = 1; col < COLS; col++) {
        c.moveTo(bx + col * cell, by);
        c.lineTo(bx + col * cell, by + boardH);
      }
      for (let r = 1; r < ROWS; r++) {
        c.moveTo(bx, by + r * cell);
        c.lineTo(bx + boardW, by + r * cell);
      }
      c.stroke();

      // Danger line at row 4
      c.strokeStyle = 'rgba(201, 42, 42, 0.28)';
      c.setLineDash([4, 4]);
      c.beginPath();
      c.moveTo(bx, by + 4 * cell);
      c.lineTo(bx + boardW, by + 4 * cell);
      c.stroke();
      c.setLineDash([]);

      // Settled blocks
      for (let r = 0; r < ROWS; r++) {
        for (let col = 0; col < COLS; col++) {
          const cellData = p.board[r][col];
          if (cellData) {
            drawBlock(bx + col * cell, by + r * cell, cell, cellData.color, cellData.motif);
          }
        }
      }

      // Line clear red/cream flash
      for (const fr of p.flashRows) {
        c.fillStyle = `rgba(201, 42, 42, ${clamp(fr.life / 0.24, 0, 1) * 0.75})`;
        c.fillRect(bx, by + fr.row * cell, boardW, cell);
      }

      // Ghost & Active piece
      if (p.cur && p.alive) {
        const piece = PIECES[p.cur.typeIdx];
        const m = getMat(p.cur.typeIdx, p.cur.rot);
        const gy = getGhostY(p);

        // Ghost outline
        c.save();
        c.strokeStyle = piece.color;
        c.lineWidth = 1.6;
        c.setLineDash([3, 2]);
        for (let r = 0; r < m.length; r++) {
          for (let col = 0; col < m[r].length; col++) {
            if (!m[r][col]) continue;
            const byCell = gy + r;
            if (byCell < 0) continue;
            c.strokeRect(bx + (p.cur.x + col) * cell + 2, by + byCell * cell + 2, cell - 4, cell - 4);
          }
        }
        c.restore();

        // Active piece
        for (let r = 0; r < m.length; r++) {
          for (let col = 0; col < m[r].length; col++) {
            if (!m[r][col]) continue;
            const byCell = p.cur.y + r;
            if (byCell < 0) continue;
            drawBlock(bx + (p.cur.x + col) * cell, by + byCell * cell, cell, piece.color, piece.motif);
          }
        }
      }

      // Pending garbage vertical warning bar along inner edge of board
      const totalGarb = p.pendingGarbage.reduce((sum, g) => sum + g.count, 0);
      const gaugeX = p.idx === 0 ? bx + boardW + 4 : bx - 10;
      c.fillStyle = 'rgba(24, 24, 27, 0.14)';
      c.fillRect(gaugeX, by, 6, boardH);
      if (totalGarb > 0) {
        const gH = Math.min(boardH, totalGarb * cell);
        const ready = p.pendingGarbage.some((g) => g.timer <= 0.15);
        c.fillStyle = ready ? PAL.redBright : PAL.ochre;
        c.fillRect(gaugeX, by + boardH - gH, 6, gH);
      }

      // Heavy Constructivist board border
      c.strokeStyle = p.accent;
      c.lineWidth = 3;
      c.strokeRect(bx, by, boardW, boardH);

      // Outer side panel (NEXT queue + HOLD)
      const panelW = Math.min(78, L.sidePanelW);
      const px = p.idx === 0 ? bx - panelW - 10 : bx + boardW + 10;
      if (px >= 12 && px + panelW <= W - 12) {
        // NEXT box
        const nextH = Math.min(boardH * 0.56, 178);
        c.fillStyle = PAL.cream;
        c.fillRect(px, by, panelW, nextH);
        c.strokeStyle = PAL.ink;
        c.lineWidth = 2;
        c.strokeRect(px, by, panelW, nextH);

        c.fillStyle = p.accent;
        c.fillRect(px, by, panelW, 20);
        c.fillStyle = PAL.cream;
        c.font = '800 10px ui-monospace, Menlo, monospace';
        c.textAlign = 'center';
        c.fillText('NEXT', px + panelW * 0.5, by + 14);

        const mini = Math.max(8, Math.floor(cell * 0.56));
        for (let k = 0; k < 3; k++) {
          const nextType = state.stream.get(p.bagCursor + k);
          drawMiniPiece(nextType, px + panelW * 0.5, by + 44 + k * ((nextH - 32) / 3), mini);
        }

        // HOLD box
        const holdY = by + nextH + 10;
        const holdH = 68;
        if (holdY + holdH <= by + boardH) {
          c.fillStyle = PAL.cream;
          c.fillRect(px, holdY, panelW, holdH);
          c.strokeStyle = PAL.ink;
          c.lineWidth = 2;
          c.strokeRect(px, holdY, panelW, holdH);
          c.fillStyle = PAL.ink;
          c.fillRect(px, holdY, panelW, 18);
          c.fillStyle = PAL.cream;
          c.font = '800 10px ui-monospace, Menlo, monospace';
          c.fillText(p.idx === 0 ? 'HOLD [Q]' : 'HOLD [⇧]', px + panelW * 0.5, holdY + 12);
          drawMiniPiece(p.holdIdx, px + panelW * 0.5, holdY + 43, mini);
        }
      }

      c.restore();
    }

    function drawCenterColumn(L) {
      const p1 = state.players[0];
      const p2 = state.players[1];
      const cx = W * 0.5;

      // Top Constructivist banner header
      c.save();
      c.fillStyle = PAL.ink;
      c.fillRect(16, 14, W - 32, 42);

      // P1 banner left
      c.fillStyle = PAL.red;
      c.fillRect(16, 14, W * 0.36, 42);
      c.fillStyle = PAL.cream;
      c.font = '900 15px "PingFang SC", system-ui, sans-serif';
      c.textAlign = 'left';
      c.fillText(p1.name, 28, 40);

      // P2 banner right
      c.fillStyle = PAL.cream;
      c.textAlign = 'right';
      c.fillText(p2.name, W - 28, 40);

      // Center Score Stamp
      c.fillStyle = PAL.paper;
      const sbW = 148;
      c.fillRect(cx - sbW * 0.5, 10, sbW, 50);
      c.strokeStyle = PAL.ink;
      c.lineWidth = 3;
      c.strokeRect(cx - sbW * 0.5, 10, sbW, 50);

      c.fillStyle = PAL.red;
      c.font = '900 28px ui-monospace, Menlo, sans-serif';
      c.textAlign = 'right';
      c.fillText(String(p1.wins), cx - 18, 45);
      c.fillStyle = PAL.ink;
      c.textAlign = 'center';
      c.font = '900 20px ui-monospace, Menlo, sans-serif';
      c.fillText(':', cx, 42);
      c.textAlign = 'left';
      c.font = '900 28px ui-monospace, Menlo, sans-serif';
      c.fillText(String(p2.wins), cx + 18, 45);

      // Center VS column info between the two boards
      const midY = L.boardY + L.boardH * 0.5;
      // Red geometric circle emblem
      c.fillStyle = PAL.red;
      c.beginPath();
      c.arc(cx, midY - 64, 28, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = PAL.ink;
      c.lineWidth = 2.5;
      c.stroke();

      c.fillStyle = PAL.cream;
      c.font = '900 18px ui-monospace, Menlo, sans-serif';
      c.textAlign = 'center';
      c.fillText('VS', cx, midY - 58);

      // Round pips (BO5)
      c.fillStyle = PAL.ink;
      c.font = '800 11px "PingFang SC", system-ui, sans-serif';
      c.fillText(`第 ${state.round} 局`, cx, midY - 14);
      c.fillStyle = PAL.inkSoft;
      c.font = '700 10px "PingFang SC", system-ui, sans-serif';
      c.fillText('五局三胜', cx, midY + 2);

      // Attack reference legend
      const cardW = Math.min(L.centerW - 10, 118);
      const cardX = cx - cardW * 0.5;
      const cardY = midY + 22;
      c.fillStyle = PAL.cream;
      c.strokeStyle = PAL.ink;
      c.lineWidth = 1.8;
      c.fillRect(cardX, cardY, cardW, 74);
      c.strokeRect(cardX, cardY, cardW, 74);

      c.fillStyle = PAL.ink;
      c.font = '800 10px "PingFang SC", system-ui, sans-serif';
      c.fillText('消行灌垃圾', cx, cardY + 16);
      c.font = '700 10px ui-monospace, Menlo, monospace';
      c.fillStyle = PAL.inkSoft;
      c.fillText('双消 → +1行', cx, cardY + 34);
      c.fillText('三消 → +2行', cx, cardY + 50);
      c.fillStyle = PAL.red;
      c.fillText('四消 → +4行!', cx, cardY + 66);

      // Bottom keycap control strip
      const botY = H - 20;
      c.fillStyle = PAL.ink;
      c.font = '700 11px "PingFang SC", ui-monospace, sans-serif';
      c.textAlign = 'left';
      c.fillText('P1: [A/D]移动 [W]旋转 [S]缓降 [空格]瞬落 [Q]暂存', 22, botY);
      c.textAlign = 'right';
      c.fillText('P2: [J/L]移动 [I]旋转 [K]缓降 [回车]瞬落 [右Shift]暂存', W - 22, botY);
      c.restore();
    }

    function drawOverlays() {
      if (state.phase === 'countdown') {
        const n = Math.max(1, Math.ceil(state.countdown / 0.65));
        c.save();
        c.fillStyle = 'rgba(24, 24, 27, 0.35)';
        c.fillRect(0, 0, W, H);
        c.fillStyle = PAL.red;
        c.beginPath();
        c.arc(W * 0.5, H * 0.5, 58, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = PAL.ink;
        c.lineWidth = 4;
        c.stroke();
        c.fillStyle = PAL.cream;
        c.font = '900 54px ui-monospace, Menlo, sans-serif';
        c.textAlign = 'center';
        c.fillText(String(n), W * 0.5, H * 0.5 + 18);
        c.restore();
      } else if (state.phase === 'roundover') {
        const bw = Math.min(440, W - 40);
        const bh = 98;
        const bx = W * 0.5 - bw * 0.5;
        const by = H * 0.5 - bh * 0.5;
        const accent = state.players[state.roundWinner].accent;
        c.save();
        c.fillStyle = PAL.ink;
        c.fillRect(bx + 7, by + 7, bw, bh);
        c.fillStyle = PAL.cream;
        c.strokeStyle = accent;
        c.lineWidth = 4;
        c.fillRect(bx, by, bw, bh);
        c.strokeRect(bx, by, bw, bh);
        c.fillStyle = accent;
        c.font = '900 22px "PingFang SC", system-ui, sans-serif';
        c.textAlign = 'center';
        c.fillText(state.bannerTitle, W * 0.5, by + 42);
        c.fillStyle = PAL.inkSoft;
        c.font = '700 13px "PingFang SC", system-ui, sans-serif';
        c.fillText(state.bannerSub, W * 0.5, by + 72);
        c.restore();
      } else if (state.phase === 'matchover') {
        const p1 = state.players[0];
        const p2 = state.players[1];
        const winner = state.players[state.matchWinner];
        c.save();
        c.fillStyle = 'rgba(24, 24, 27, 0.65)';
        c.fillRect(0, 0, W, H);

        const cw = Math.min(480, W - 36);
        const ch = 268;
        const cx = W * 0.5 - cw * 0.5;
        const cy = H * 0.5 - ch * 0.5;

        c.fillStyle = PAL.ink;
        c.fillRect(cx + 8, cy + 8, cw, ch);
        c.fillStyle = PAL.paper;
        c.strokeStyle = winner.accent;
        c.lineWidth = 4;
        c.fillRect(cx, cy, cw, ch);
        c.strokeRect(cx, cy, cw, ch);

        // Top red Constructivist ribbon
        c.fillStyle = winner.accent;
        c.fillRect(cx, cy, cw, 56);
        c.fillStyle = PAL.cream;
        c.font = '900 24px "PingFang SC", system-ui, sans-serif';
        c.textAlign = 'center';
        c.fillText(state.bannerTitle, W * 0.5, cy + 37);

        c.fillStyle = PAL.ink;
        c.font = '900 34px ui-monospace, Menlo, sans-serif';
        c.fillText(`P1  ${p1.wins}  :  ${p2.wins}  P2`, W * 0.5, cy + 106);

        c.fillStyle = PAL.inkSoft;
        c.font = '700 12px "PingFang SC", ui-monospace, sans-serif';
        c.fillText(`P1 消行 ${p1.linesCleared} · 灌入 ${p1.garbageSent}行   |   P2 消行 ${p2.linesCleared} · 灌入 ${p2.garbageSent}行`, W * 0.5, cy + 144);
        c.fillText(`最高连击: P1 ×${Math.max(0, p1.maxCombo + 1)}   |   P2 ×${Math.max(0, p2.maxCombo + 1)}`, W * 0.5, cy + 168);

        // Instant Rematch button
        const bw = 200;
        const bh = 46;
        const bx = W * 0.5 - bw * 0.5;
        const by = cy + ch - 68;
        rematchRect = { x: bx, y: by, w: bw, h: bh };

        c.fillStyle = PAL.ink;
        c.fillRect(bx + 4, by + 4, bw, bh);
        c.fillStyle = PAL.red;
        c.fillRect(bx, by, bw, bh);
        c.strokeStyle = PAL.ink;
        c.lineWidth = 2;
        c.strokeRect(bx, by, bw, bh);
        c.fillStyle = PAL.cream;
        c.font = '900 15px "PingFang SC", system-ui, sans-serif';
        c.fillText('再来一局 [空格 / R]', W * 0.5, by + 29);
        c.restore();
      }
    }

    function render() {
      const L = getLayout();
      c.save();
      if (state.globalShake > 0.2) {
        c.translate((Math.random() - 0.5) * state.globalShake, (Math.random() - 0.5) * state.globalShake);
      }

      drawPosterBackdrop();
      drawCenterColumn(L);
      drawBoard(state.players[0], L.p1X, L.boardY, L);
      drawBoard(state.players[1], L.p2X, L.boardY, L);

      // Attack beams flying across center
      for (const b of beams) {
        const u = clamp(b.t / b.dur, 0, 1);
        const mx = lerp(b.x0, b.x1, u);
        const my = lerp(b.y0, b.y1, u) - Math.sin(u * Math.PI) * 58;
        c.save();
        c.strokeStyle = b.color;
        c.lineWidth = 4;
        c.beginPath();
        c.moveTo(b.x0, b.y0);
        c.quadraticCurveTo((b.x0 + b.x1) * 0.5, (b.y0 + b.y1) * 0.5 - 80, mx, my);
        c.stroke();
        c.fillStyle = PAL.red;
        c.beginPath();
        c.arc(mx, my, 9, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = PAL.cream;
        c.font = '900 11px ui-monospace, Menlo, monospace';
        c.textAlign = 'center';
        c.fillText(`+${b.count}`, mx, my + 4);
        c.restore();
      }

      // Particles
      for (const pt of particles) {
        c.save();
        c.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
        c.fillStyle = pt.color;
        c.fillRect(pt.x - pt.size * 0.5, pt.y - pt.size * 0.5, pt.size, pt.size);
        c.restore();
      }

      // Floaters
      for (const fl of floaters) {
        c.save();
        c.globalAlpha = clamp(fl.life / (fl.maxLife * 0.5), 0, 1);
        c.font = `900 ${fl.size}px "PingFang SC", system-ui, sans-serif`;
        c.textAlign = 'center';
        c.lineWidth = 4;
        c.strokeStyle = PAL.cream;
        c.strokeText(fl.text, fl.x, fl.y);
        c.fillStyle = fl.color;
        c.fillText(fl.text, fl.x, fl.y);
        c.restore();
      }

      c.restore();
      drawOverlays();
    }

    // Simultaneous 2P keyboard input using e.code AND e.key (IME & CapsLock safe!)
    function matchAction(e) {
      const code = e.code || '';
      const key = (e.key || '').toLowerCase();
      // P1: A/D/W/S + Space + Q(Hold)
      if (code === 'KeyA' || key === 'a') return { p: 0, act: 'left' };
      if (code === 'KeyD' || key === 'd') return { p: 0, act: 'right' };
      if (code === 'KeyW' || key === 'w') return { p: 0, act: 'rotate' };
      if (code === 'KeyS' || key === 's') return { p: 0, act: 'down' };
      if (code === 'Space' || key === ' ') return { p: 0, act: 'drop' };
      if (code === 'KeyQ' || key === 'q' || code === 'KeyC' || key === 'c') return { p: 0, act: 'hold' };

      // P2: Arrows + Enter + ShiftRight(Hold)
      if (code === 'ArrowLeft') return { p: 1, act: 'left' };
      if (code === 'ArrowRight') return { p: 1, act: 'right' };
      if (code === 'ArrowUp') return { p: 1, act: 'rotate' };
      if (code === 'ArrowDown') return { p: 1, act: 'down' };
      if (code === 'Enter' || code === 'NumpadEnter') return { p: 1, act: 'drop' };
      if (code === 'ShiftRight' || code === 'Slash') return { p: 1, act: 'hold' };
      return null;
    }

    ctx.onKey((e) => {
      const code = e.code || '';
      const key = (e.key || '').toLowerCase();
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code) || key === ' ') {
        e.preventDefault();
      }

      if (state.phase === 'matchover') {
        if (!e.repeat && (code === 'Space' || code === 'Enter' || code === 'KeyR' || key === 'r')) {
          ctx.audio.sfx('click', 'retro');
          resetMatch(false);
        }
        return;
      }

      const m = matchAction(e);
      if (!m) return;
      const p = state.players[m.p];

      if (m.act === 'left') {
        if (!p.heldLeft && state.phase === 'playing') movePiece(p, -1, 0);
        p.heldLeft = true;
      } else if (m.act === 'right') {
        if (!p.heldRight && state.phase === 'playing') movePiece(p, 1, 0);
        p.heldRight = true;
      } else if (m.act === 'down') {
        p.heldDown = true;
      } else if (state.phase === 'playing' && !e.repeat) {
        if (m.act === 'rotate') rotatePiece(p, 1);
        else if (m.act === 'drop') hardDrop(p);
        else if (m.act === 'hold') holdPiece(p);
      }
    }, 'keydown');

    ctx.onKey((e) => {
      const m = matchAction(e);
      if (!m || !state) return;
      const p = state.players[m.p];
      if (m.act === 'left') p.heldLeft = false;
      else if (m.act === 'right') p.heldRight = false;
      else if (m.act === 'down') p.heldDown = false;
    }, 'keyup');

    function handlePointerDown(e) {
      if (state.phase !== 'matchover') return;
      const rect = view.canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      if (x >= rematchRect.x && x <= rematchRect.x + rematchRect.w &&
          y >= rematchRect.y && y <= rematchRect.y + rematchRect.h) {
        ctx.audio.sfx('click', 'retro');
        resetMatch(false);
      }
    }

    view.canvas.addEventListener('pointerdown', handlePointerDown);
    ctx.addCleanup(() => view.canvas.removeEventListener('pointerdown', handlePointerDown));

    ctx.onResize(() => {
      const sz = view.resize();
      W = sz.w;
      H = sz.h;
    });

    buildPosterTexture();
    resetMatch(false);

    ctx.raf((dt) => {
      update(dt);
      render();
    });

    return {
      destroy() {},
      restart() {
        resetMatch(false);
      },
    };
  },
};
