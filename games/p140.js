// p140 - 时空悖论实时象棋 (Bullet-Time Micro Chess)
// Visual Style: Cyber-Marble 6x6 Real-Time Chess (obsidian marble tiles, holographic circuit borders, zero-turn chrono cooldown rings)

export default {
  id: 'p140',
  mount(container, ctx) {
    const { clamp, lerp, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;

    const PAL = {
      bg: '#090d14',
      frame: '#141c2b',
      tileDark: '#1b2434',
      tileLight: '#2b3950',
      p1: '#38bdf8',
      p1Bright: '#e0f2fe',
      p1Dim: 'rgba(56, 189, 248, 0.25)',
      p2: '#f43f5e',
      p2Bright: '#ffe4e6',
      p2Dim: 'rgba(244, 63, 94, 0.25)',
      gold: '#facc15',
      cooldown: '#a855f7',
      white: '#f8fafc',
      muted: 'rgba(248, 250, 252, 0.54)',
    };

    const FONT = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, sans-serif';
    const MONO = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace';

    const DEFAULT_TARGET = 3;
    function getTargetScore() {
      const cfg = ctx.getCustomScoreConfig?.();
      return cfg && cfg.targetScore > 0 ? cfg.targetScore : DEFAULT_TARGET;
    }

    const N = 6;
    const PIECE_CD = 2.5;
    const DASH_DUR = 0.17;
    const GLYPH = { K: '♚', Q: '♛', R: '♜', N: '♞', P: '♟' };
    const CN_NAME = { K: '王', Q: '后', R: '车', N: '马', P: '兵' };

    const layout = { bx: 0, by: 0, bs: 396, cell: 66, footerH: 28 };
    let rematchRect = { x: 0, y: 0, w: 0, h: 0 };

    function computeLayout() {
      const topH = 74;
      const availH = Math.max(220, H - topH - layout.footerH - 22);
      const availW = Math.max(240, W - 240);
      const bs = Math.floor(clamp(Math.min(availH, availW), 228, 468) / N) * N;
      layout.bs = bs;
      layout.cell = bs / N;
      layout.bx = Math.floor((W - bs) * 0.5);
      layout.by = Math.floor(topH + (availH - bs) * 0.5);
    }

    function cellXY(r, col) {
      return {
        x: layout.bx + (col + 0.5) * layout.cell,
        y: layout.by + (r + 0.5) * layout.cell,
      };
    }

    // ---- Audio (Cyber Chrono Chess Synthesis) ----
    function playSelect(owner) {
      const f = owner === 1 ? 660 : 540;
      ctx.audio.playTone(f, 0.045, 'triangle', 0.16, f * 1.2);
    }

    function playMoveWhoosh(owner) {
      const f = owner === 1 ? 420 : 350;
      ctx.audio.playTone(f, 0.09, 'sine', 0.2, f * 1.55);
      ctx.audio.playNoise(0.045, 0.12, 1400, 4800);
    }

    function playCapture(isKing) {
      if (isKing) {
        ctx.audio.playNoise(0.28, 0.36, 120, 2600);
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
          ctx.setTimeout(() => ctx.audio.playTone(f, 0.24, 'sawtooth', 0.2), i * 75);
        });
      } else {
        ctx.audio.playTone(280, 0.11, 'sawtooth', 0.22, 110);
        ctx.audio.playNoise(0.07, 0.22, 800, 3800);
      }
    }

    function playPromote() {
      [587.33, 880, 1174.66].forEach((f, i) => {
        ctx.setTimeout(() => ctx.audio.playTone(f, 0.15, 'triangle', 0.22), i * 50);
      });
    }

    // ---- State ----
    let state = null;
    let particles = [];
    let trails = [];
    let callouts = [];

    function spawnSparks(x, y, color, count = 16) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = 55 + Math.random() * 185;
        particles.push({
          x, y,
          vx: Math.cos(a) * s, vy: Math.sin(a) * s,
          r: 2 + Math.random() * 2.8,
          color,
          life: 0.32 + Math.random() * 0.34,
          maxLife: 0.66,
        });
      }
    }

    function addCallout(text, x, y, color = PAL.gold) {
      callouts.push({ text, x, y, color, life: 1.2, maxLife: 1.2 });
    }

    function createInitialPieces() {
      const pieces = [];
      const back = ['R', 'N', 'Q', 'K', 'N', 'R'];
      let seq = 1;
      const add = (owner, type, r, col) => {
        pieces.push({
          id: seq++,
          owner, type,
          r, c: col,
          visR: r, visC: col,
          cd: 0,
          moveAnim: null, // { fromR, fromC, toR, toC, t }
          readyFlash: 0,
        });
      };
      // Row 0 & 1: P2 (top, moving +r down)
      for (let col = 0; col < N; col++) {
        add(2, back[col], 0, col);
        add(2, 'P', 1, col);
      }
      // Row 4 & 5: P1 (bottom, moving -r up)
      for (let col = 0; col < N; col++) {
        add(1, 'P', 4, col);
        add(1, back[col], 5, col);
      }
      return pieces;
    }

    function updateHud() {
      if (!state) return;
      ctx.setHudInfo(`P1 ${state.scores[1]} : ${state.scores[2]} P2 · 实时象棋 第${state.round}局 · 零回合制 斩王即胜 (先得${getTargetScore()}分)`);
    }

    function initRound() {
      state.pieces = createInitialPieces();
      state.cursors = { 1: { r: 4, c: 3 }, 2: { r: 1, c: 2 } };
      state.cursorVis = {
        1: { r: 4, c: 3 },
        2: { r: 1, c: 2 },
      };
      state.selectedId = { 1: null, 2: null };
      state.phase = 'play';
      state.roundTimer = 0;
      state.banner = `ROUND ${state.round} · 零回合实时开战! 斩杀敌王!`;
      state.bannerTimer = 1.3;
      updateHud();
    }

    function resetMatch() {
      particles = [];
      trails = [];
      callouts = [];
      state = {
        time: 0,
        phase: 'play', // 'play' | 'roundover' | 'matchover'
        round: 1,
        scores: { 1: 0, 2: 0 },
        winner: 0,
        pieces: [],
        cursors: { 1: { r: 4, c: 3 }, 2: { r: 1, c: 2 } },
        cursorVis: { 1: { r: 4, c: 3 }, 2: { r: 1, c: 2 } },
        selectedId: { 1: null, 2: null },
        roundTimer: 0,
        banner: '',
        bannerTimer: 0,
        shake: 0,
        captures: { 1: 0, 2: 0 },
      };
      initRound();
      ctx.reportState('playing');
      ctx.reportScore(0);
      ctx.audio.sfx('bell', 'retro');
    }

    function pieceAt(r, col, ignoreId = -1) {
      for (const p of state.pieces) {
        if (p.id === ignoreId) continue;
        if (!p.moveAnim && p.r === r && p.c === col) return p;
        // Also check destination of friendly moving piece so two friendly pieces never collide on same square
        if (p.moveAnim && p.moveAnim.toR === r && p.moveAnim.toC === col) return p;
      }
      return null;
    }

    function getLegalMoves(piece) {
      if (!piece || piece.cd > 0 || piece.moveAnim) return [];
      const moves = [];
      const inBounds = (r, col) => r >= 0 && r < N && col >= 0 && col < N;

      const trySquare = (r, col) => {
        if (!inBounds(r, col)) return false;
        const occ = pieceAt(r, col, piece.id);
        if (!occ) {
          moves.push({ r, c: col, capture: false });
          return true; // continue ray
        }
        if (occ.owner !== piece.owner) {
          moves.push({ r, c: col, capture: true });
        }
        return false; // stop ray
      };

      if (piece.type === 'K') {
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            if (dr === 0 && dc === 0) continue;
            trySquare(piece.r + dr, piece.c + dc);
          }
        }
      } else if (piece.type === 'N') {
        const jumps = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
        for (const [dr, dc] of jumps) trySquare(piece.r + dr, piece.c + dc);
      } else if (piece.type === 'R' || piece.type === 'Q') {
        const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
        if (piece.type === 'Q') dirs.push([-1, -1], [-1, 1], [1, -1], [1, 1]);
        for (const [dr, dc] of dirs) {
          for (let k = 1; k < N; k++) {
            if (!trySquare(piece.r + dr * k, piece.c + dc * k)) break;
          }
        }
      } else if (piece.type === 'P') {
        const fwd = piece.owner === 1 ? -1 : 1;
        const nr = piece.r + fwd;
        if (inBounds(nr, piece.c) && !pieceAt(nr, piece.c, piece.id)) {
          moves.push({ r: nr, c: piece.c, capture: false });
        }
        for (const dc of [-1, 1]) {
          const nc = piece.c + dc;
          if (!inBounds(nr, nc)) continue;
          const occ = pieceAt(nr, nc, piece.id);
          if (occ && occ.owner !== piece.owner) {
            moves.push({ r: nr, c: nc, capture: true });
          }
        }
      }
      return moves;
    }

    function handleCellAction(playerId, r, col) {
      if (!state || state.phase !== 'play') return;
      const selId = state.selectedId[playerId];
      const selPiece = selId !== null ? state.pieces.find((p) => p.id === selId) : null;

      // If a piece is selected and target cell is one of its legal moves -> LAUNCH!
      if (selPiece && selPiece.cd <= 0 && !selPiece.moveAnim) {
        const legal = getLegalMoves(selPiece);
        const target = legal.find((m) => m.r === r && m.c === col);
        if (target) {
          selPiece.moveAnim = {
            fromR: selPiece.r,
            fromC: selPiece.c,
            toR: r,
            toC: col,
            t: 0,
          };
          state.selectedId[playerId] = null;
          playMoveWhoosh(playerId);
          return;
        }
      }

      // Otherwise check if player clicked/pressed on one of their own ready pieces
      const clickedOwn = state.pieces.find((p) => p.owner === playerId && !p.moveAnim && p.r === r && p.c === col);
      if (clickedOwn) {
        if (clickedOwn.id === selId) {
          state.selectedId[playerId] = null;
          playSelect(playerId);
        } else if (clickedOwn.cd <= 0) {
          state.selectedId[playerId] = clickedOwn.id;
          playSelect(playerId);
        } else {
          ctx.audio.playTone(180, 0.055, 'sawtooth', 0.14, 140);
          const pt = cellXY(r, col);
          addCallout(`冷却 ${clickedOwn.cd.toFixed(1)}s`, pt.x, pt.y - 14, PAL.cooldown);
        }
      } else {
        state.selectedId[playerId] = null;
      }
    }

    function moveCursor(playerId, dr, dc) {
      if (!state || state.phase !== 'play') return;
      const cur = state.cursors[playerId];
      cur.r = (cur.r + dr + N) % N;
      cur.c = (cur.c + dc + N) % N;
      ctx.audio.playTone(playerId === 1 ? 520 : 450, 0.025, 'triangle', 0.08);
    }

    function completePieceMove(p) {
      const { toR, toC } = p.moveAnim;
      p.moveAnim = null;

      // Prevent overlap with friendly stationary piece
      const friendlyBlock = state.pieces.find((o) => o.id !== p.id && o.owner === p.owner && !o.moveAnim && o.r === toR && o.c === toC);
      if (friendlyBlock) {
        p.visR = p.r; p.visC = p.c;
        return;
      }

      // Check capture of enemy piece on arrival square!
      const victimIdx = state.pieces.findIndex((o) => o.id !== p.id && o.owner !== p.owner && !o.moveAnim && o.r === toR && o.c === toC);
      p.r = toR; p.c = toC;
      p.visR = toR; p.visC = toC;
      p.cd = PIECE_CD;

      const destPt = cellXY(toR, toC);
      let kingKilled = false;

      if (victimIdx >= 0) {
        const victim = state.pieces[victimIdx];
        state.pieces.splice(victimIdx, 1);
        if (state.selectedId[victim.owner] === victim.id) state.selectedId[victim.owner] = null;
        state.captures[p.owner] += 1;
        kingKilled = victim.type === 'K';
        state.shake = kingKilled ? 12 : 5.5;
        playCapture(kingKilled);
        spawnSparks(destPt.x, destPt.y, victim.owner === 1 ? PAL.p1 : PAL.p2, kingKilled ? 32 : 16);
        addCallout(kingKilled ? '👑 斩王绝杀!' : `吃 ${CN_NAME[victim.type]}!`, destPt.x, destPt.y - 16, PAL.gold);
      }

      // Pawn Promotion on enemy back rank!
      if (p.type === 'P' && ((p.owner === 1 && p.r === 0) || (p.owner === 2 && p.r === N - 1))) {
        p.type = 'Q';
        playPromote();
        spawnSparks(destPt.x, destPt.y, PAL.gold, 20);
        addCallout('升变皇后 ♛!', destPt.x, destPt.y - 18, PAL.gold);
      }

      if (kingKilled) {
        const winnerId = p.owner;
        state.scores[winnerId] += 1;
        ctx.reportScore(Math.max(state.scores[1], state.scores[2]));
        updateHud();

        if (state.scores[winnerId] >= getTargetScore()) {
          state.phase = 'matchover';
          state.winner = winnerId;
          ctx.reportState('won');
        } else {
          state.phase = 'roundover';
          state.roundTimer = 2.0;
          state.banner = `P${winnerId} 斩杀敌方国王得分!`;
          state.bannerTimer = 1.9;
        }
      }
    }

    function update(dt) {
      if (!state) return;
      state.time += dt;
      if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 24);
      if (state.bannerTimer > 0) state.bannerTimer = Math.max(0, state.bannerTimer - dt);

      // Smooth cursor interpolation
      for (const pid of [1, 2]) {
        state.cursorVis[pid].r = lerp(state.cursorVis[pid].r, state.cursors[pid].r, Math.min(1, dt * 24));
        state.cursorVis[pid].c = lerp(state.cursorVis[pid].c, state.cursors[pid].c, Math.min(1, dt * 24));
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.x += pt.vx * dt; pt.y += pt.vy * dt;
        pt.vx *= 0.92; pt.vy *= 0.92;
        pt.life -= dt;
        if (pt.life <= 0) particles.splice(i, 1);
      }
      for (let i = trails.length - 1; i >= 0; i--) {
        trails[i].life -= dt;
        if (trails[i].life <= 0) trails.splice(i, 1);
      }
      for (let i = callouts.length - 1; i >= 0; i--) {
        const co = callouts[i];
        co.life -= dt; co.y -= dt * 20;
        if (co.life <= 0) callouts.splice(i, 1);
      }

      if (state.phase === 'roundover') {
        state.roundTimer -= dt;
        if (state.roundTimer <= 0) {
          state.round += 1;
          initRound();
        }
        return;
      }
      if (state.phase !== 'play') return;

      // Update pieces cooldowns & real-time dash animations
      for (let i = state.pieces.length - 1; i >= 0; i--) {
        const p = state.pieces[i];
        if (!p) continue;
        if (p.readyFlash > 0) p.readyFlash = Math.max(0, p.readyFlash - dt * 3);

        if (p.cd > 0) {
          p.cd = Math.max(0, p.cd - dt);
          if (p.cd === 0) {
            p.readyFlash = 1.0;
            ctx.audio.playTone(p.owner === 1 ? 880 : 740, 0.035, 'sine', 0.06);
          }
        }

        if (p.moveAnim) {
          p.moveAnim.t += dt / DASH_DUR;
          const ease = 1 - Math.pow(1 - clamp(p.moveAnim.t, 0, 1), 3);
          p.visR = lerp(p.moveAnim.fromR, p.moveAnim.toR, ease);
          p.visC = lerp(p.moveAnim.fromC, p.moveAnim.toC, ease);
          const tp = cellXY(p.visR, p.visC);
          trails.push({ x: tp.x, y: tp.y, color: p.owner === 1 ? PAL.p1 : PAL.p2, life: 0.16, maxLife: 0.16 });

          if (p.moveAnim.t >= 1) {
            completePieceMove(p);
            if (state.phase !== 'play') return;
          }
        }
      }
    }

    // ---- Rendering (Cyber-Marble 6x6 Holographic Chess) ----
    function render() {
      c.save();
      if (state.shake > 0.1) {
        c.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
      }

      // Deep cyber-obsidian void backdrop
      const bg = c.createRadialGradient(W * 0.5, H * 0.5, 40, W * 0.5, H * 0.5, Math.max(W, H) * 0.72);
      bg.addColorStop(0, '#131d2f');
      bg.addColorStop(1, PAL.bg);
      c.fillStyle = bg;
      c.fillRect(0, 0, W, H);

      // Top HUD (leaving top-right clean!)
      c.textBaseline = 'middle';
      c.textAlign = 'left';
      c.fillStyle = PAL.p1Bright;
      c.font = `900 19px ${FONT}`;
      c.fillText('时空悖论实时象棋', 18, 22);
      c.fillStyle = PAL.muted;
      c.font = `700 11px ${MONO}`;
      c.fillText(`BULLET-TIME 6×6 CHESS · 零回合 · 冷却 2.5s`, 18, 43);

      const midX = W * 0.5;
      c.fillStyle = PAL.frame;
      c.strokeStyle = 'rgba(56, 189, 248, 0.35)';
      c.lineWidth = 2;
      c.beginPath(); c.roundRect(midX - 156, 8, 312, 44, 10); c.fill(); c.stroke();
      c.font = `900 19px ${MONO}`;
      c.fillStyle = PAL.p1; c.textAlign = 'left'; c.fillText(`P1 ${state.scores[1]}`, midX - 140, 30);
      c.fillStyle = PAL.p2; c.textAlign = 'right'; c.fillText(`${state.scores[2]} P2`, midX + 140, 30);
      c.fillStyle = PAL.gold; c.font = `800 12px ${FONT}`; c.textAlign = 'center';
      c.fillText(`第${state.round}局 · 先得${getTargetScore()}分`, midX, 30);

      // Cyber-Marble Chessboard Frame
      const { bx, by, bs, cell } = layout;
      c.fillStyle = PAL.frame;
      c.strokeStyle = 'rgba(168, 85, 247, 0.5)';
      c.lineWidth = 3;
      c.beginPath(); c.roundRect(bx - 10, by - 10, bs + 20, bs + 20, 12); c.fill(); c.stroke();

      // 6x6 Marble Tiles
      for (let r = 0; r < N; r++) {
        for (let col = 0; col < N; col++) {
          const x = bx + col * cell;
          const y = by + r * cell;
          c.fillStyle = (r + col) % 2 === 0 ? PAL.tileLight : PAL.tileDark;
          c.fillRect(x, y, cell, cell);

          // Subtle diagonal marble vein
          c.strokeStyle = 'rgba(255, 255, 255, 0.035)';
          c.lineWidth = 1;
          c.beginPath();
          c.moveTo(x + 4, y + cell - 4);
          c.lineTo(x + cell - 4, y + 4);
          c.stroke();
        }
      }

      // Highlight Selected Pieces & Legal Tactical Move Dots!
      for (const pid of [1, 2]) {
        const sid = state.selectedId[pid];
        if (sid === null) continue;
        const p = state.pieces.find((x) => x.id === sid);
        if (!p || p.cd > 0 || p.moveAnim) continue;
        const col = pid === 1 ? PAL.p1 : PAL.p2;
        const dim = pid === 1 ? PAL.p1Dim : PAL.p2Dim;

        c.fillStyle = dim;
        c.fillRect(bx + p.c * cell + 2, by + p.r * cell + 2, cell - 4, cell - 4);

        const legal = getLegalMoves(p);
        for (const mv of legal) {
          const pt = cellXY(mv.r, mv.c);
          if (mv.capture) {
            c.strokeStyle = PAL.gold;
            c.lineWidth = 3;
            c.strokeRect(bx + mv.c * cell + 5, by + mv.r * cell + 5, cell - 10, cell - 10);
          } else {
            c.fillStyle = col;
            c.globalAlpha = 0.65;
            c.beginPath(); c.arc(pt.x, pt.y, cell * 0.14, 0, Math.PI * 2); c.fill();
            c.globalAlpha = 1;
          }
        }
      }

      // Holographic Motion Trails
      for (const tr of trails) {
        c.save();
        c.globalAlpha = clamp(tr.life / tr.maxLife, 0, 1) * 0.45;
        c.fillStyle = tr.color;
        c.beginPath(); c.arc(tr.x, tr.y, cell * 0.28, 0, Math.PI * 2); c.fill();
        c.restore();
      }

      // Draw Chess Pieces + 2.5s Chrono-Cooldown Rings!
      for (const p of state.pieces) {
        const vr = ctx.smoothNet ? ctx.smoothNet(`cp${p.id}r`, p.visR, 0.8, 3.5) : p.visR;
        const vc = ctx.smoothNet ? ctx.smoothNet(`cp${p.id}c`, p.visC, 0.8, 3.5) : p.visC;
        const pt = cellXY(vr, vc);
        const isP1 = p.owner === 1;
        const col = isP1 ? PAL.p1 : PAL.p2;
        const hi = isP1 ? PAL.p1Bright : PAL.p2Bright;
        const rad = cell * 0.37;

        c.save();
        // Ready-pulse halo when cooldown finishes
        if (p.readyFlash > 0.05) {
          c.strokeStyle = hi;
          c.globalAlpha = p.readyFlash;
          c.lineWidth = 3;
          c.beginPath(); c.arc(pt.x, pt.y, rad + (1 - p.readyFlash) * 14, 0, Math.PI * 2); c.stroke();
          c.globalAlpha = 1;
        }

        // Piece metallic cyber-disc base
        c.fillStyle = p.cd > 0 ? '#1e1b2e' : (isP1 ? '#0e3550' : '#4a1222');
        c.strokeStyle = p.type === 'K' ? PAL.gold : (p.cd > 0 ? PAL.cooldown : col);
        c.lineWidth = p.type === 'K' ? 3 : 2.2;
        c.beginPath(); c.arc(pt.x, pt.y, rad, 0, Math.PI * 2); c.fill(); c.stroke();

        // 2.5s Visual Chrono-Cooldown Ring draining smoothly!
        if (p.cd > 0) {
          const frac = clamp(p.cd / PIECE_CD, 0, 1);
          c.strokeStyle = PAL.cooldown;
          c.lineWidth = 4.5;
          c.beginPath();
          c.arc(pt.x, pt.y, rad + 3, -Math.PI * 0.5, -Math.PI * 0.5 + frac * Math.PI * 2);
          c.stroke();

          // Darkened radial pie wedge overlay
          c.fillStyle = 'rgba(9, 13, 20, 0.52)';
          c.beginPath();
          c.moveTo(pt.x, pt.y);
          c.arc(pt.x, pt.y, rad, -Math.PI * 0.5, -Math.PI * 0.5 + frac * Math.PI * 2);
          c.closePath();
          c.fill();
        }

        // Crisp Chess Piece Glyph
        c.fillStyle = p.cd > 0 ? 'rgba(248, 250, 252, 0.45)' : hi;
        c.font = `900 ${Math.round(cell * 0.5)}px ${FONT}`;
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(GLYPH[p.type], pt.x, pt.y + 1);

        // Cooldown seconds readout
        if (p.cd > 0) {
          c.fillStyle = PAL.white;
          c.font = `900 ${Math.round(cell * 0.19)}px ${MONO}`;
          c.fillText(p.cd.toFixed(1), pt.x, pt.y + rad * 0.62);
        }
        c.restore();
      }

      // Draw Both Independent Real-Time Cursors!
      if (state.phase === 'play') {
        for (const pid of [1, 2]) {
          const cv = state.cursorVis[pid];
          const vr = ctx.smoothNet ? ctx.smoothNet(`cc${pid}r`, cv.r, 0.9, 3.5) : cv.r;
          const vc = ctx.smoothNet ? ctx.smoothNet(`cc${pid}c`, cv.c, 0.9, 3.5) : cv.c;
          const pt = cellXY(vr, vc);
          const col = pid === 1 ? PAL.p1 : PAL.p2;
          const inset = pid === 1 ? 3 : 7;
          const half = cell * 0.5 - inset;

          c.save();
          c.strokeStyle = col;
          c.lineWidth = 3;
          c.shadowColor = col;
          c.shadowBlur = 10;
          const crn = 11;
          const x0 = pt.x - half, y0 = pt.y - half, x1 = pt.x + half, y1 = pt.y + half;
          c.beginPath();
          c.moveTo(x0, y0 + crn); c.lineTo(x0, y0); c.lineTo(x0 + crn, y0);
          c.moveTo(x1 - crn, y0); c.lineTo(x1, y0); c.lineTo(x1, y0 + crn);
          c.moveTo(x0, y1 - crn); c.lineTo(x0, y1); c.lineTo(x0 + crn, y1);
          c.moveTo(x1 - crn, y1); c.lineTo(x1, y1); c.lineTo(x1, y1 - crn);
          c.stroke();
          c.restore();
        }
      }

      // Sparks & Callouts
      for (const pt of particles) {
        c.save();
        c.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
        c.fillStyle = pt.color;
        c.beginPath(); c.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2); c.fill();
        c.restore();
      }
      for (const co of callouts) {
        c.save();
        c.globalAlpha = clamp(co.life / co.maxLife, 0, 1);
        c.fillStyle = co.color;
        c.font = `900 15px ${FONT}`;
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(co.text, co.x, co.y);
        c.restore();
      }

      // Banner
      if (state.bannerTimer > 0 && state.phase !== 'matchover') {
        c.save();
        c.globalAlpha = clamp(state.bannerTimer * 1.4, 0, 1);
        c.fillStyle = 'rgba(9, 13, 20, 0.92)';
        c.strokeStyle = PAL.gold;
        c.lineWidth = 2;
        c.beginPath(); c.roundRect(W * 0.5 - 205, H * 0.5 - 26, 410, 52, 10); c.fill(); c.stroke();
        c.fillStyle = PAL.white;
        c.font = `900 18px ${FONT}`;
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(state.banner, W * 0.5, H * 0.5);
        c.restore();
      }

      // Footer
      c.fillStyle = '#06090f';
      c.fillRect(0, H - layout.footerH, W, layout.footerH);
      c.fillStyle = PAL.muted;
      c.font = `700 12px ${FONT}`;
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('P1(青·下): WASD移光标 + F/空格选子与落子 ｜ P2(红·上): IJKL/方向键移光标 + O/回车选子与落子 ｜ 零回合制，走子后冷却2.5秒，斩王即胜!', W * 0.5, H - layout.footerH * 0.5);

      // Match-over
      if (state.phase === 'matchover') {
        c.save();
        c.fillStyle = 'rgba(6, 9, 15, 0.8)';
        c.fillRect(0, 0, W, H);
        const cw = Math.min(420, W - 36), ch = 258;
        const cx = (W - cw) * 0.5, cy = (H - ch) * 0.5;
        const winCol = state.winner === 1 ? PAL.p1 : PAL.p2;

        c.fillStyle = PAL.frame;
        c.strokeStyle = winCol;
        c.lineWidth = 4;
        c.beginPath(); c.roundRect(cx, cy, cw, ch, 14); c.fill(); c.stroke();

        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillStyle = PAL.gold;
        c.font = `900 13px ${MONO}`;
        c.fillText('CHRONO GRANDMASTER · REAL-TIME CHECKMATE', W * 0.5, cy + 34);

        c.fillStyle = winCol;
        c.font = `900 25px ${FONT}`;
        c.fillText(`P${state.winner} 称霸实时象棋!`, W * 0.5, cy + 76);

        c.fillStyle = PAL.white;
        c.font = `900 38px ${MONO}`;
        c.fillText(`${state.scores[1]}  :  ${state.scores[2]}`, W * 0.5, cy + 124);

        c.fillStyle = PAL.muted;
        c.font = `700 12px ${FONT}`;
        c.fillText(`总吃子数: P1 ${state.captures[1]} 枚 · P2 ${state.captures[2]} 枚`, W * 0.5, cy + 162);

        const bw = 210, bh = 44;
        const bx = W * 0.5 - bw * 0.5, by = cy + ch - 58;
        rematchRect = { x: bx, y: by, w: bw, h: bh };
        c.fillStyle = winCol;
        c.beginPath(); c.roundRect(bx, by, bw, bh, 10); c.fill();
        c.fillStyle = PAL.bg;
        c.font = `900 15px ${FONT}`;
        c.fillText('再来一局 (空格 / 回车)', W * 0.5, by + bh * 0.5);
        c.restore();
      }

      c.restore();
    }

    // ---- Inputs ----
    const PREVENT = new Set(['Space', 'Enter', 'NumpadEnter', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
    ctx.onKey((e) => {
      if (PREVENT.has(e.code)) e.preventDefault();
      if (e.repeat || !state) return;

      if (state.phase === 'matchover') {
        if (e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter') resetMatch();
        return;
      }

      // P1
      if (e.code === 'KeyW') moveCursor(1, -1, 0);
      else if (e.code === 'KeyS') moveCursor(1, 1, 0);
      else if (e.code === 'KeyA') moveCursor(1, 0, -1);
      else if (e.code === 'KeyD') moveCursor(1, 0, 1);
      else if (e.code === 'KeyF' || e.code === 'Space') handleCellAction(1, state.cursors[1].r, state.cursors[1].c);

      // P2
      else if (e.code === 'ArrowUp' || e.code === 'KeyI') moveCursor(2, -1, 0);
      else if (e.code === 'ArrowDown' || e.code === 'KeyK') moveCursor(2, 1, 0);
      else if (e.code === 'ArrowLeft' || e.code === 'KeyJ') moveCursor(2, 0, -1);
      else if (e.code === 'ArrowRight' || e.code === 'KeyL') moveCursor(2, 0, 1);
      else if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'KeyO') handleCellAction(2, state.cursors[2].r, state.cursors[2].c);
    }, 'keydown');

    const onPointerDown = (e) => {
      if (!state) return;
      const rect = view.canvas.getBoundingClientRect();
      const px = (e.clientX - rect.left) * (W / Math.max(1, rect.width));
      const py = (e.clientY - rect.top) * (H / Math.max(1, rect.height));

      if (state.phase === 'matchover') {
        const r = rematchRect;
        if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) resetMatch();
        return;
      }

      if (state.phase !== 'play') return;
      if (px < layout.bx || px >= layout.bx + layout.bs || py < layout.by || py >= layout.by + layout.bs) return;
      const col = clamp(Math.floor((px - layout.bx) / layout.cell), 0, N - 1);
      const r = clamp(Math.floor((py - layout.by) / layout.cell), 0, N - 1);

      // Strictly enforce online side isolation when e.__arcadeSide is present!
      if (e.__arcadeSide) {
        const sideId = e.__arcadeSide === 'P1' ? 1 : 2;
        state.cursors[sideId] = { r, c: col };
        handleCellAction(sideId, r, col);
        return;
      }

      // Offline hot-seat mouse click: route to whichever player owns a legal target or clicked piece
      for (const pid of [1, 2]) {
        const sid = state.selectedId[pid];
        if (sid !== null) {
          const sp = state.pieces.find((x) => x.id === sid);
          if (sp && getLegalMoves(sp).some((m) => m.r === r && m.c === col)) {
            state.cursors[pid] = { r, c: col };
            handleCellAction(pid, r, col);
            return;
          }
        }
      }
      const clicked = state.pieces.find((p) => !p.moveAnim && p.r === r && p.c === col);
      if (clicked) {
        state.cursors[clicked.owner] = { r, c: col };
        handleCellAction(clicked.owner, r, col);
      }
    };
    view.canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => view.canvas.removeEventListener('pointerdown', onPointerDown));

    ctx.onResize(() => {
      const sz = view.resize();
      W = sz.w;
      H = sz.h;
      computeLayout();
    });

    computeLayout();
    resetMatch();

    ctx.raf((dt) => {
      update(dt);
      render();
    });

    const cleanup = () => {};
    cleanup.destroy = cleanup;
    cleanup.restart = () => resetMatch();
    return cleanup;
  },
};
