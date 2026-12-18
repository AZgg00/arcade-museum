// g024 — 大理石国际象棋 (Carrara Marble Chess)
// 完整 8×8 国际象棋：王车易位、吃过路兵、兵升变、将军/将杀/和棋检测、Alpha-Beta AI

export default {
  id: 'g024',
  mount(container, ctx) {
    container.innerHTML = '';
    container.style.cssText = 'position:relative;width:100%;height:100%;overflow:hidden;background:#ece9e2;user-select:none;font-family:"Songti SC","Noto Serif SC",Georgia,serif;';

    const hi = ctx.utils.createHiDPICanvas(container);
    let { canvas, ctx: g, w, h } = hi;

    const VAL = { P: 100, N: 320, B: 330, R: 500, Q: 900, K: 20000 };
    const GLYPH = {
      wK: '♔', wQ: '♕', wR: '♖', wB: '♗', wN: '♘', wP: '♙',
      bK: '♚', bQ: '♛', bR: '♜', bB: '♝', bN: '♞', bP: '♟',
    };
    const PST = {
      P: [
        0,0,0,0,0,0,0,0, 50,50,50,50,50,50,50,50, 10,10,20,30,30,20,10,10,
        5,5,10,26,26,10,5,5, 0,0,0,22,22,0,0,0, 5,-5,-10,0,0,-10,-5,5,
        5,10,10,-20,-20,10,10,5, 0,0,0,0,0,0,0,0
      ],
      N: [
        -50,-40,-30,-30,-30,-30,-40,-50, -40,-20,0,0,0,0,-20,-40,
        -30,0,10,15,15,10,0,-30, -30,5,15,20,20,15,5,-30,
        -30,0,15,20,20,15,0,-30, -30,5,10,15,15,10,5,-30,
        -40,-20,0,5,5,0,-20,-40, -50,-40,-30,-30,-30,-30,-40,-50
      ],
      B: [
        -20,-10,-10,-10,-10,-10,-10,-20, -10,0,0,0,0,0,0,-10,
        -10,0,5,10,10,5,0,-10, -10,5,5,10,10,5,5,-10,
        -10,0,10,10,10,10,0,-10, -10,10,10,10,10,10,10,-10,
        -10,5,0,0,0,0,5,-10, -20,-10,-10,-10,-10,-10,-10,-20
      ],
      R: [
        0,0,0,0,0,0,0,0, 5,10,10,10,10,10,10,5, -5,0,0,0,0,0,0,-5,
        -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5, -5,0,0,0,0,0,0,-5,
        -5,0,0,0,0,0,0,-5, 0,0,0,5,5,0,0,0
      ],
      Q: [
        -20,-10,-10,-5,-5,-10,-10,-20, -10,0,0,0,0,0,0,-10,
        -10,0,5,5,5,5,0,-10, -5,0,5,5,5,5,0,-5,
        0,0,5,5,5,5,0,-5, -10,5,5,5,5,5,0,-10,
        -10,0,5,0,0,0,0,-10, -20,-10,-10,-5,-5,-10,-10,-20
      ],
      K: [
        -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30,
        -30,-40,-40,-50,-50,-40,-40,-30, -30,-40,-40,-50,-50,-40,-40,-30,
        -20,-30,-30,-40,-40,-30,-30,-20, -10,-20,-20,-20,-20,-20,-20,-10,
        20,20,0,0,0,0,20,20, 20,30,10,0,0,10,30,20
      ]
    };
    const DIFFS = [
      { label: '学徒', depth: 2, noise: 45, bonus: 600 },
      { label: '雅士', depth: 3, noise: 10, bonus: 1100 },
      { label: '大师', depth: 3, noise: 0, qDepth: 2, bonus: 1800 },
    ];

    // Pre-generate procedural Carrara marble texture pattern
    const marblePat = (() => {
      const c = document.createElement('canvas');
      c.width = 256; c.height = 256;
      const m = c.getContext('2d');
      m.fillStyle = '#ece9e2';
      m.fillRect(0, 0, 256, 256);
      const rng = ctx.utils.createSeededRng(2401);
      for (let i = 0; i < 18; i++) {
        m.beginPath();
        let x = rng() * 256, y = rng() * 256;
        m.moveTo(x, y);
        for (let s = 0; s < 14; s++) {
          x += (rng() - 0.35) * 32;
          y += (rng() - 0.35) * 28;
          m.lineTo(x, y);
        }
        m.strokeStyle = i % 5 === 0 ? 'rgba(184,134,11,0.08)' : 'rgba(120,115,108,0.09)';
        m.lineWidth = 0.7 + rng() * 2.2;
        m.stroke();
      }
      return g.createPattern(c, 'repeat');
    })();

    // UI toolbar & overlays
    const bar = document.createElement('div');
    bar.style.cssText = 'position:absolute;top:10px;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:6px;flex-wrap:wrap;justify-content:center;padding:5px 12px;border-radius:999px;background:rgba(247,244,238,0.93);border:1.5px solid rgba(184,134,11,0.55);box-shadow:0 6px 20px rgba(43,43,43,0.14);z-index:10;color:#2b2b2b;font-size:12px;';
    container.appendChild(bar);

    const statusEl = document.createElement('span');
    statusEl.style.cssText = 'font-weight:700;padding:2px 9px;border-radius:999px;background:rgba(184,134,11,0.14);color:#7a5600;white-space:nowrap;';
    bar.appendChild(statusEl);

    const mkBtn = (txt, fn) => {
      const b = document.createElement('button');
      b.textContent = txt;
      b.style.cssText = 'cursor:pointer;border:1px solid rgba(184,134,11,0.45);border-radius:999px;background:#f7f4ee;color:#2b2b2b;padding:3px 10px;font-size:12px;font-family:inherit;font-weight:600;transition:all .15s;';
      b.onclick = fn;
      return b;
    };
    const diffBtns = DIFFS.map((d, i) => mkBtn(d.label, () => {
      diffIdx = i;
      updateButtons();
      ctx.audio.sfx('click', 'wood');
    }));
    diffBtns.forEach((b) => bar.appendChild(b));
    const undoBtn = mkBtn('悔棋', () => undoMove());
    const resetBtn = mkBtn('新局', () => resetGame());
    bar.append(undoBtn, resetBtn);

    const promoBox = document.createElement('div');
    promoBox.style.cssText = 'position:absolute;inset:0;display:none;align-items:center;justify-content:center;background:rgba(43,43,43,0.45);z-index:20;';
    container.appendChild(promoBox);

    let state, diffIdx = 1, sel = null, legalForSel = [], cursor = { r: 6, c: 4 };
    let aiTimer = null, anim = null, particles = [], pendingPromo = null, layout = null;

    function updateButtons() {
      diffBtns.forEach((b, i) => {
        const on = i === diffIdx;
        b.style.background = on ? '#b8860b' : '#f7f4ee';
        b.style.color = on ? '#fffdf8' : '#2b2b2b';
      });
    }

    function createInitialState() {
      const b = Array.from({ length: 8 }, () => Array(8).fill(null));
      const back = ['R', 'N', 'B', 'Q', 'K', 'B', 'N', 'R'];
      for (let c = 0; c < 8; c++) {
        b[0][c] = 'b' + back[c]; b[1][c] = 'bP';
        b[6][c] = 'wP'; b[7][c] = 'w' + back[c];
      }
      return {
        b, turn: 'w', castle: { wK: true, wQ: true, bK: true, bQ: true },
        ep: null, half: 0, ply: 0, last: null, history: [],
        capW: [], capB: [], over: false, resultText: '', aiThinking: false,
      };
    }

    const cloneBoard = (b) => b.map((row) => row.slice());
    const inB = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8;
    const opp = (col) => (col === 'w' ? 'b' : 'w');

    function findKing(b, col) {
      const target = col + 'K';
      for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) if (b[r][c] === target) return [r, c];
      return null;
    }

    function isAttacked(b, tr, tc, byCol) {
      const pDir = byCol === 'w' ? 1 : -1;
      for (const dc of [-1, 1]) {
        const pr = tr + pDir, pc = tc + dc;
        if (inB(pr, pc) && b[pr][pc] === byCol + 'P') return true;
      }
      const kn = [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];
      for (const [dr, dc] of kn) {
        const nr = tr + dr, nc = tc + dc;
        if (inB(nr, nc) && b[nr][nc] === byCol + 'N') return true;
      }
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
        if (!dr && !dc) continue;
        const nr = tr + dr, nc = tc + dc;
        if (inB(nr, nc) && b[nr][nc] === byCol + 'K') return true;
      }
      const diag = [[-1,-1],[-1,1],[1,-1],[1,1]];
      for (const [dr, dc] of diag) {
        let nr = tr + dr, nc = tc + dc;
        while (inB(nr, nc)) {
          const p = b[nr][nc];
          if (p) { if (p === byCol + 'B' || p === byCol + 'Q') return true; break; }
          nr += dr; nc += dc;
        }
      }
      const orth = [[-1,0],[1,0],[0,-1],[0,1]];
      for (const [dr, dc] of orth) {
        let nr = tr + dr, nc = tc + dc;
        while (inB(nr, nc)) {
          const p = b[nr][nc];
          if (p) { if (p === byCol + 'R' || p === byCol + 'Q') return true; break; }
          nr += dr; nc += dc;
        }
      }
      return false;
    }

    function inCheck(b, col) {
      const k = findKing(b, col);
      return k ? isAttacked(b, k[0], k[1], opp(col)) : false;
    }

    function applyMoveRaw(pos, m) {
      const b = cloneBoard(pos.b);
      const castle = { ...pos.castle };
      const piece = b[m.fr][m.fc];
      const col = piece[0], type = piece[1];
      let captured = b[m.tr][m.tc];
      b[m.fr][m.fc] = null;
      if (m.epCapture) {
        captured = b[m.fr][m.tc];
        b[m.fr][m.tc] = null;
      }
      b[m.tr][m.tc] = m.promo ? col + m.promo : piece;
      if (m.castle === 'K') { b[m.tr][5] = b[m.tr][7]; b[m.tr][7] = null; }
      if (m.castle === 'Q') { b[m.tr][3] = b[m.tr][0]; b[m.tr][0] = null; }
      if (type === 'K') { castle[col + 'K'] = false; castle[col + 'Q'] = false; }
      if (m.fr === 7 && m.fc === 0) castle.wQ = false;
      if (m.fr === 7 && m.fc === 7) castle.wK = false;
      if (m.fr === 0 && m.fc === 0) castle.bQ = false;
      if (m.fr === 0 && m.fc === 7) castle.bK = false;
      if (m.tr === 7 && m.tc === 0) castle.wQ = false;
      if (m.tr === 7 && m.tc === 7) castle.wK = false;
      if (m.tr === 0 && m.tc === 0) castle.bQ = false;
      if (m.tr === 0 && m.tc === 7) castle.bK = false;
      const ep = type === 'P' && Math.abs(m.tr - m.fr) === 2 ? [(m.fr + m.tr) >> 1, m.fc] : null;
      return { b, turn: opp(col), castle, ep, captured, half: (type === 'P' || captured) ? 0 : (pos.half || 0) + 1 };
    }

    function genLegalMoves(pos, onlyCaptures = false) {
      const { b, turn: col, castle, ep } = pos;
      const pseudo = [];
      const dir = col === 'w' ? -1 : 1;
      const startRow = col === 'w' ? 6 : 1;
      const promoRow = col === 'w' ? 0 : 7;

      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const p = b[r][c];
          if (!p || p[0] !== col) continue;
          const t = p[1];
          if (t === 'P') {
            const nr = r + dir;
            if (!onlyCaptures && inB(nr, c) && !b[nr][c]) {
              if (nr === promoRow) ['Q','R','B','N'].forEach((pr) => pseudo.push({ fr: r, fc: c, tr: nr, tc: c, promo: pr }));
              else {
                pseudo.push({ fr: r, fc: c, tr: nr, tc: c });
                if (r === startRow && !b[r + 2 * dir][c]) pseudo.push({ fr: r, fc: c, tr: r + 2 * dir, tc: c });
              }
            }
            for (const dc of [-1, 1]) {
              const nc = c + dc;
              if (!inB(nr, nc)) continue;
              if (b[nr][nc] && b[nr][nc][0] !== col) {
                if (nr === promoRow) ['Q','R','B','N'].forEach((pr) => pseudo.push({ fr: r, fc: c, tr: nr, tc: nc, promo: pr, cap: b[nr][nc] }));
                else pseudo.push({ fr: r, fc: c, tr: nr, tc: nc, cap: b[nr][nc] });
              } else if (ep && ep[0] === nr && ep[1] === nc) {
                pseudo.push({ fr: r, fc: c, tr: nr, tc: nc, epCapture: true, cap: opp(col) + 'P' });
              }
            }
          } else if (t === 'N') {
            for (const [dr, dc] of [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]]) {
              const nr = r + dr, nc = c + dc;
              if (inB(nr, nc) && (!b[nr][nc] || b[nr][nc][0] !== col)) {
                if (!onlyCaptures || b[nr][nc]) pseudo.push({ fr: r, fc: c, tr: nr, tc: nc, cap: b[nr][nc] });
              }
            }
          } else if (t === 'K') {
            for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
              if (!dr && !dc) continue;
              const nr = r + dr, nc = c + dc;
              if (inB(nr, nc) && (!b[nr][nc] || b[nr][nc][0] !== col)) {
                if (!onlyCaptures || b[nr][nc]) pseudo.push({ fr: r, fc: c, tr: nr, tc: nc, cap: b[nr][nc] });
              }
            }
            if (!onlyCaptures && !inCheck(b, col)) {
              const row = col === 'w' ? 7 : 0;
              if (r === row && c === 4) {
                if (castle[col + 'K'] && !b[row][5] && !b[row][6] && b[row][7] === col + 'R' &&
                    !isAttacked(b, row, 5, opp(col)) && !isAttacked(b, row, 6, opp(col))) {
                  pseudo.push({ fr: row, fc: 4, tr: row, tc: 6, castle: 'K' });
                }
                if (castle[col + 'Q'] && !b[row][3] && !b[row][2] && !b[row][1] && b[row][0] === col + 'R' &&
                    !isAttacked(b, row, 3, opp(col)) && !isAttacked(b, row, 2, opp(col))) {
                  pseudo.push({ fr: row, fc: 4, tr: row, tc: 2, castle: 'Q' });
                }
              }
            }
          } else {
            const dirs = t === 'B' ? [[-1,-1],[-1,1],[1,-1],[1,1]]
              : t === 'R' ? [[-1,0],[1,0],[0,-1],[0,1]]
              : [[-1,-1],[-1,1],[1,-1],[1,1],[-1,0],[1,0],[0,-1],[0,1]];
            for (const [dr, dc] of dirs) {
              let nr = r + dr, nc = c + dc;
              while (inB(nr, nc)) {
                const target = b[nr][nc];
                if (!target) {
                  if (!onlyCaptures) pseudo.push({ fr: r, fc: c, tr: nr, tc: nc });
                } else {
                  if (target[0] !== col) pseudo.push({ fr: r, fc: c, tr: nr, tc: nc, cap: target });
                  break;
                }
                nr += dr; nc += dc;
              }
            }
          }
        }
      }
      return pseudo.filter((m) => !inCheck(applyMoveRaw(pos, m).b, col));
    }

    function evaluate(b) {
      let score = 0;
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const p = b[r][c];
          if (!p) continue;
          const col = p[0], t = p[1];
          const idx = col === 'w' ? r * 8 + c : (7 - r) * 8 + c;
          const v = VAL[t] + PST[t][idx];
          score += col === 'b' ? v : -v; // Positive favors Black (AI)
        }
      }
      return score;
    }

    function orderMoves(moves, b) {
      return moves.sort((a, z) => {
        const sa = (a.cap ? VAL[a.cap[1]] * 10 - VAL[b[a.fr][a.fc][1]] : 0) + (a.promo ? VAL[a.promo] : 0) + (a.castle ? 60 : 0);
        const sz = (z.cap ? VAL[z.cap[1]] * 10 - VAL[b[z.fr][z.fc][1]] : 0) + (z.promo ? VAL[z.promo] : 0) + (z.castle ? 60 : 0);
        return sz - sa;
      });
    }

    function quiesce(pos, alpha, beta, qd) {
      const stand = pos.turn === 'b' ? evaluate(pos.b) : -evaluate(pos.b);
      if (stand >= beta) return beta;
      if (stand > alpha) alpha = stand;
      if (qd <= 0) return alpha;
      const caps = orderMoves(genLegalMoves(pos, true), pos.b);
      for (const m of caps) {
        const next = applyMoveRaw(pos, m);
        const val = -quiesce(next, -beta, -alpha, qd - 1);
        if (val >= beta) return beta;
        if (val > alpha) alpha = val;
      }
      return alpha;
    }

    function negamax(pos, depth, alpha, beta, qd) {
      const moves = genLegalMoves(pos);
      if (!moves.length) {
        return inCheck(pos.b, pos.turn) ? -19000 - depth * 10 : 0;
      }
      if (depth === 0) return qd ? quiesce(pos, alpha, beta, qd) : (pos.turn === 'b' ? evaluate(pos.b) : -evaluate(pos.b));
      orderMoves(moves, pos.b);
      let best = -Infinity;
      for (const m of moves) {
        const next = applyMoveRaw(pos, m);
        const val = -negamax(next, depth - 1, -beta, -alpha, qd);
        if (val > best) best = val;
        if (val > alpha) alpha = val;
        if (alpha >= beta) break;
      }
      return best;
    }

    function pickAiMove() {
      const cfg = DIFFS[diffIdx];
      const moves = orderMoves(genLegalMoves(state), state.b);
      if (!moves.length) return null;
      let bestMove = moves[0], bestScore = -Infinity;
      for (const m of moves) {
        const next = applyMoveRaw(state, m);
        let val = -negamax(next, cfg.depth - 1, -Infinity, Infinity, cfg.qDepth || 0);
        if (cfg.noise) val += (Math.random() - 0.5) * cfg.noise;
        if (val > bestScore) { bestScore = val; bestMove = m; }
      }
      return bestMove;
    }

    function isInsufficient(b) {
      const pieces = [];
      for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
        if (b[r][c] && b[r][c][1] !== 'K') pieces.push(b[r][c][1]);
      }
      return pieces.length === 0 || (pieces.length === 1 && (pieces[0] === 'B' || pieces[0] === 'N'));
    }

    function spawnCaptureSparks(r, c) {
      if (!layout) return;
      const x = layout.bx + (c + 0.5) * layout.sq;
      const y = layout.by + (r + 0.5) * layout.sq;
      for (let i = 0; i < 16; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 40 + Math.random() * 110;
        particles.push({ x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, life: 0.45 + Math.random() * 0.25, max: 0.7, r: 2 + Math.random() * 2.5 });
      }
    }

    function commitMove(m) {
      const snap = {
        b: cloneBoard(state.b), turn: state.turn, castle: { ...state.castle },
        ep: state.ep ? state.ep.slice() : null, half: state.half, ply: state.ply,
        last: state.last, capW: state.capW.slice(), capB: state.capB.slice(),
      };
      state.history.push(snap);
      const movingPiece = state.b[m.fr][m.fc];
      const next = applyMoveRaw(state, m);
      state.b = next.b; state.turn = next.turn; state.castle = next.castle;
      state.ep = next.ep; state.half = next.half; state.ply++;
      state.last = { fr: m.fr, fc: m.fc, tr: m.tr, tc: m.tc };
      if (next.captured) {
        if (next.captured[0] === 'b') state.capW.push(next.captured);
        else state.capB.push(next.captured);
        spawnCaptureSparks(m.tr, m.tc);
        ctx.audio.sfx('hit', 'wood');
      } else if (m.castle) {
        ctx.audio.sfx('bell', 'wood');
      } else {
        ctx.audio.sfx('click', 'wood');
      }
      anim = { piece: m.promo ? movingPiece[0] + m.promo : movingPiece, fr: m.fr, fc: m.fc, tr: m.tr, tc: m.tc, t: 0, dur: 0.19 };
      sel = null; legalForSel = [];
      checkGameEnd();
      updateHud();

      if (!state.over && state.turn === 'b') {
        state.aiThinking = true;
        updateHud();
        aiTimer = ctx.setTimeout(() => {
          state.aiThinking = false;
          if (state.over) return;
          const aiMove = pickAiMove();
          if (aiMove) commitMove(aiMove);
        }, 280);
      }
    }

    function checkGameEnd() {
      const moves = genLegalMoves(state);
      const chk = inCheck(state.b, state.turn);
      if (!moves.length) {
        state.over = true;
        if (chk) {
          const whiteWon = state.turn === 'b';
          state.resultText = whiteWon ? '将杀！白方获胜' : '被将杀，黑方获胜';
          const mat = state.capW.reduce((s, p) => s + VAL[p[1]], 0);
          const sc = whiteWon ? DIFFS[diffIdx].bonus + Math.max(0, 600 - state.ply * 8) + Math.round(mat / 5) : Math.max(50, Math.round(mat / 10));
          ctx.reportScore(sc);
          ctx.reportState(whiteWon ? 'won' : 'gameover');
          ctx.audio.sfx(whiteWon ? 'win' : 'lose', 'wood');
        } else {
          state.resultText = '逼和（僵局和棋）';
          ctx.reportScore(400);
          ctx.reportState('gameover');
        }
      } else if (state.half >= 100 || isInsufficient(state.b)) {
        state.over = true;
        state.resultText = state.half >= 100 ? '五十回合规则和棋' : '子力不足和棋';
        ctx.reportScore(350);
        ctx.reportState('gameover');
      } else if (chk) {
        ctx.audio.sfx('rim', 'wood');
      }
    }

    function openPromotionPicker(moves) {
      pendingPromo = moves;
      promoBox.innerHTML = '';
      const card = document.createElement('div');
      card.style.cssText = 'background:#f5f2eb;border:2px solid #b8860b;border-radius:14px;padding:16px 20px;box-shadow:0 16px 40px rgba(0,0,0,0.35);text-align:center;color:#2b2b2b;';
      card.innerHTML = '<div style="font-weight:700;margin-bottom:10px;color:#7a5600;">选择兵升变棋子</div>';
      const row = document.createElement('div');
      row.style.cssText = 'display:flex;gap:10px;';
      const names = { Q: '后', R: '车', B: '象', N: '马' };
      for (const t of ['Q', 'R', 'B', 'N']) {
        const m = moves.find((x) => x.promo === t);
        const btn = document.createElement('button');
        btn.style.cssText = 'cursor:pointer;width:58px;height:66px;border-radius:10px;border:1.5px solid #b8860b;background:#fffdf8;font-size:32px;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#2b2b2b;font-family:inherit;';
        btn.innerHTML = `<span>${GLYPH['w' + t]}</span><span style="font-size:11px;margin-top:-2px;">${names[t]}</span>`;
        btn.onclick = () => { promoBox.style.display = 'none'; pendingPromo = null; commitMove(m); };
        row.appendChild(btn);
      }
      card.appendChild(row);
      promoBox.appendChild(card);
      promoBox.style.display = 'flex';
    }

    function undoMove() {
      if (state.aiThinking || pendingPromo || !state.history.length) return;
      const steps = state.turn === 'w' && state.history.length >= 2 ? 2 : 1;
      for (let i = 0; i < steps; i++) {
        const snap = state.history.pop();
        if (!snap) break;
        Object.assign(state, snap, { over: false, resultText: '', aiThinking: false });
      }
      sel = null; legalForSel = []; anim = null;
      ctx.reportState('playing');
      ctx.audio.sfx('click', 'paper');
      updateHud();
    }

    function handleSquare(r, c) {
      if (state.over || state.aiThinking || state.turn !== 'w' || pendingPromo) return;
      cursor = { r, c };
      const matching = legalForSel.filter((m) => m.tr === r && m.tc === c);
      if (matching.length) {
        if (matching.length > 1) openPromotionPicker(matching);
        else commitMove(matching[0]);
        return;
      }
      const p = state.b[r][c];
      if (p && p[0] === 'w') {
        sel = [r, c];
        legalForSel = genLegalMoves(state).filter((m) => m.fr === r && m.fc === c);
        ctx.audio.sfx('click', 'paper');
      } else {
        sel = null; legalForSel = [];
      }
    }

    function updateHud() {
      const chk = !state.over && inCheck(state.b, state.turn);
      const txt = state.over ? state.resultText
        : state.aiThinking ? '黑方思考中…'
        : chk ? '将军！轮到白方应将'
        : `第 ${Math.floor(state.ply / 2) + 1} 回合 · 轮到白方`;
      statusEl.textContent = txt;
      ctx.setHudInfo(`大理石棋室 · ${DIFFS[diffIdx].label} · ${txt}`);
    }

    function computeLayout() {
      const padTop = 58, padBot = 36, padSide = 24;
      const size = Math.max(200, Math.min(w - padSide * 2, h - padTop - padBot));
      const sq = Math.floor(size / 8);
      const boardPx = sq * 8;
      const bx = Math.floor((w - boardPx) / 2);
      const by = Math.floor(padTop + (h - padTop - padBot - boardPx) / 2);
      layout = { bx, by, sq, boardPx };
    }

    function drawPiece(piece, cx, cy, sq, lifted = false) {
      const isW = piece[0] === 'w';
      const rad = sq * 0.41;
      g.save();
      g.translate(cx, cy - (lifted ? sq * 0.08 : 0));
      // Soft classical shadow
      g.beginPath();
      g.ellipse(0, rad * 0.24, rad * 0.94, rad * 0.84, 0, 0, Math.PI * 2);
      g.fillStyle = lifted ? 'rgba(20,18,15,0.34)' : 'rgba(20,18,15,0.24)';
      g.fill();

      // Marble / Obsidian sculpted medallion base
      const grad = g.createRadialGradient(-rad * 0.3, -rad * 0.35, rad * 0.1, 0, 0, rad);
      if (isW) {
        grad.addColorStop(0, '#ffffff');
        grad.addColorStop(0.65, '#f0ebe0');
        grad.addColorStop(1, '#cfc6b5');
      } else {
        grad.addColorStop(0, '#57534e');
        grad.addColorStop(0.55, '#2b2b2b');
        grad.addColorStop(1, '#141312');
      }
      g.beginPath();
      g.arc(0, 0, rad, 0, Math.PI * 2);
      g.fillStyle = grad;
      g.fill();
      g.lineWidth = Math.max(1.5, sq * 0.042);
      g.strokeStyle = isW ? '#b8860b' : '#c99a2e';
      g.stroke();

      // Inner engraved ring
      g.beginPath();
      g.arc(0, 0, rad * 0.82, 0, Math.PI * 2);
      g.lineWidth = 1;
      g.strokeStyle = isW ? 'rgba(184,134,11,0.35)' : 'rgba(236,233,226,0.22)';
      g.stroke();

      // Piece glyph
      g.font = `700 ${Math.round(sq * 0.58)}px "Apple Symbols","Segoe UI Symbol","Noto Serif",serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillStyle = isW ? '#2b2b2b' : '#f3e7c9';
      g.fillText(GLYPH[piece], 0, sq * 0.03);
      g.restore();
    }

    function render(dt, t) {
      if (!layout) computeLayout();
      const { bx, by, sq, boardPx } = layout;

      // Marble salon backdrop
      g.fillStyle = marblePat || '#ece9e2';
      g.fillRect(0, 0, w, h);
      const vig = g.createRadialGradient(w / 2, h / 2, boardPx * 0.3, w / 2, h / 2, Math.max(w, h) * 0.72);
      vig.addColorStop(0, 'rgba(255,253,248,0.22)');
      vig.addColorStop(1, 'rgba(43,40,35,0.22)');
      g.fillStyle = vig;
      g.fillRect(0, 0, w, h);

      // Gilded architectural board frame
      const frame = Math.max(12, Math.round(sq * 0.28));
      g.save();
      g.shadowColor = 'rgba(25,22,18,0.28)';
      g.shadowBlur = 24;
      g.shadowOffsetY = 10;
      g.fillStyle = '#2b2b2b';
      g.fillRect(bx - frame, by - frame, boardPx + frame * 2, boardPx + frame * 2);
      g.restore();

      g.strokeStyle = '#b8860b';
      g.lineWidth = 2.5;
      g.strokeRect(bx - frame + 3, by - frame + 3, boardPx + frame * 2 - 6, boardPx + frame * 2 - 6);
      g.lineWidth = 1;
      g.strokeStyle = 'rgba(236,233,226,0.35)';
      g.strokeRect(bx - 2, by - 2, boardPx + 4, boardPx + 4);

      const kingInChk = !state.over && inCheck(state.b, state.turn) ? findKing(state.b, state.turn) : null;

      // Squares
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const x = bx + c * sq, y = by + r * sq;
          const light = (r + c) % 2 === 0;
          g.fillStyle = light ? '#f4f1ea' : '#4a4743';
          g.fillRect(x, y, sq, sq);
          // Subtle stone sheen
          g.fillStyle = light ? 'rgba(184,134,11,0.035)' : 'rgba(255,255,255,0.03)';
          if ((r * 7 + c * 13) % 3 === 0) g.fillRect(x, y, sq, sq * 0.45);

          if (state.last && ((state.last.fr === r && state.last.fc === c) || (state.last.tr === r && state.last.tc === c))) {
            g.fillStyle = 'rgba(184,134,11,0.28)';
            g.fillRect(x, y, sq, sq);
          }
          if (sel && sel[0] === r && sel[1] === c) {
            g.fillStyle = 'rgba(184,134,11,0.42)';
            g.fillRect(x, y, sq, sq);
          }
          if (kingInChk && kingInChk[0] === r && kingInChk[1] === c) {
            const pulse = 0.45 + Math.sin(t * 7) * 0.2;
            const kg = g.createRadialGradient(x + sq / 2, y + sq / 2, 2, x + sq / 2, y + sq / 2, sq * 0.6);
            kg.addColorStop(0, `rgba(200,35,35,${pulse})`);
            kg.addColorStop(1, 'rgba(200,35,35,0)');
            g.fillStyle = kg;
            g.fillRect(x, y, sq, sq);
          }
          if (cursor.r === r && cursor.c === c && !state.over) {
            g.strokeStyle = 'rgba(184,134,11,0.65)';
            g.lineWidth = 1.5;
            g.strokeRect(x + 2, y + 2, sq - 4, sq - 4);
          }
        }
      }

      // Engraved brass coordinates
      g.fillStyle = '#d4b062';
      g.font = `600 ${Math.max(9, Math.round(frame * 0.56))}px Georgia,serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      for (let i = 0; i < 8; i++) {
        g.fillText('abcdefgh'[i], bx + (i + 0.5) * sq, by + boardPx + frame * 0.52);
        g.fillText(String(8 - i), bx - frame * 0.52, by + (i + 0.5) * sq);
      }

      // Legal move indicators
      const targets = new Map();
      for (const m of legalForSel) targets.set(m.tr + ',' + m.tc, m);
      for (const m of targets.values()) {
        const cx = bx + (m.tc + 0.5) * sq, cy = by + (m.tr + 0.5) * sq;
        if (m.cap || m.epCapture) {
          g.beginPath();
          g.arc(cx, cy, sq * 0.44, 0, Math.PI * 2);
          g.strokeStyle = '#b8860b';
          g.lineWidth = 3;
          g.stroke();
        } else {
          g.beginPath();
          g.arc(cx, cy, sq * 0.14, 0, Math.PI * 2);
          g.fillStyle = 'rgba(184,134,11,0.78)';
          g.fill();
        }
      }

      // Pieces
      if (anim) {
        anim.t += dt;
        if (anim.t >= anim.dur) anim = null;
      }
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const p = state.b[r][c];
          if (!p) continue;
          if (anim && anim.tr === r && anim.tc === c) continue;
          drawPiece(p, bx + (c + 0.5) * sq, by + (r + 0.5) * sq, sq, sel && sel[0] === r && sel[1] === c);
        }
      }
      if (anim) {
        const u = Math.min(1, anim.t / anim.dur);
        const ease = 1 - Math.pow(1 - u, 3);
        const cx = bx + (ctx.utils.lerp(anim.fc, anim.tc, ease) + 0.5) * sq;
        const cy = by + (ctx.utils.lerp(anim.fr, anim.tr, ease) + 0.5) * sq;
        drawPiece(anim.piece, cx, cy, sq, true);
      }

      // Gold capture dust particles
      for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += 120 * dt; pt.life -= dt;
        if (pt.life <= 0) { particles.splice(i, 1); continue; }
        g.globalAlpha = Math.max(0, pt.life / pt.max);
        g.fillStyle = '#d4a017';
        g.beginPath(); g.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2); g.fill();
      }
      g.globalAlpha = 1;

      // Bottom captured trays
      g.fillStyle = '#4a453c';
      g.font = '13px "Songti SC",serif';
      g.textAlign = 'left';
      g.fillText('白方吃子: ' + (state.capW.map((p) => GLYPH[p]).join('') || '—'), bx, by + boardPx + frame + 15);
      g.textAlign = 'right';
      g.fillText('黑方吃子: ' + (state.capB.map((p) => GLYPH[p]).join('') || '—'), bx + boardPx, by + boardPx + frame + 15);

      // Game-over ribbon
      if (state.over) {
        g.fillStyle = 'rgba(43,43,43,0.78)';
        const rw = Math.min(boardPx * 0.86, 300), rh = 72;
        const rx = bx + (boardPx - rw) / 2, ry = by + (boardPx - rh) / 2;
        g.fillRect(rx, ry, rw, rh);
        g.strokeStyle = '#b8860b';
        g.lineWidth = 2;
        g.strokeRect(rx + 4, ry + 4, rw - 8, rh - 8);
        g.fillStyle = '#f5ebd1';
        g.font = '700 20px "Songti SC",serif';
        g.textAlign = 'center';
        g.fillText(state.resultText, bx + boardPx / 2, ry + 32);
        g.font = '12px "Songti SC",serif';
        g.fillStyle = '#d4b062';
        g.fillText('点击上方「新局」再战一盘', bx + boardPx / 2, ry + 54);
      }
    }

    const onPointerDown = (e) => {
      if (!layout) return;
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left, y = e.clientY - rect.top;
      const c = Math.floor((x - layout.bx) / layout.sq);
      const r = Math.floor((y - layout.by) / layout.sq);
      if (inB(r, c)) handleSquare(r, c);
    };
    canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => canvas.removeEventListener('pointerdown', onPointerDown));

    ctx.onKey((e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
      if (e.key === 'ArrowUp') cursor.r = (cursor.r + 7) % 8;
      else if (e.key === 'ArrowDown') cursor.r = (cursor.r + 1) % 8;
      else if (e.key === 'ArrowLeft') cursor.c = (cursor.c + 7) % 8;
      else if (e.key === 'ArrowRight') cursor.c = (cursor.c + 1) % 8;
      else if (e.key === ' ' || e.key === 'Enter') handleSquare(cursor.r, cursor.c);
      else if (e.key === 'z' || e.key === 'Z') undoMove();
    });

    ctx.onResize(() => {
      const sz = hi.resize();
      w = sz.w; h = sz.h;
      computeLayout();
    });

    function resetGame() {
      if (aiTimer) aiTimer();
      promoBox.style.display = 'none';
      pendingPromo = null; sel = null; legalForSel = []; anim = null; particles = [];
      state = createInitialState();
      updateButtons();
      ctx.reportState('playing');
      updateHud();
    }

    resetGame();
    computeLayout();
    ctx.raf(render);

    return {
      restart: resetGame,
      destroy() { if (aiTimer) aiTimer(); },
    };
  },
};
