// g018 - 桧木华容道 (Hinoki Klotski)
// Japanese Hinoki Cypress Joinery & Crimson Urushi Lacquer Aesthetic

// 8 mathematically BFS-verified classic 4x5 Klotski formations (progressive difficulty)
// Piece tuple: [name, x, y, w, h], index 0 is always the 2x2 Cao Cao main block
const LEVELS = [
  {
    name: '近在咫尺', par: 25,
    pieces: [
      ['曹操', 0, 1, 2, 2], ['张飞', 2, 1, 1, 2], ['赵云', 3, 1, 1, 2], ['关羽', 0, 0, 2, 1],
      ['张辽', 2, 0, 2, 1], ['许褚', 0, 3, 2, 1], ['卒', 2, 3, 1, 1], ['卒', 3, 3, 1, 1],
      ['卒', 0, 4, 1, 1], ['卒', 1, 4, 1, 1],
    ],
  },
  {
    name: '捷足先登', par: 31,
    pieces: [
      ['曹操', 1, 1, 2, 2], ['张飞', 0, 0, 1, 2], ['赵云', 3, 0, 1, 2], ['关羽', 1, 3, 2, 1],
      ['卒', 1, 0, 1, 1], ['卒', 2, 0, 1, 1], ['卒', 0, 2, 1, 1], ['卒', 3, 2, 1, 1],
      ['卒', 0, 3, 1, 1], ['卒', 3, 3, 1, 1], ['卒', 0, 4, 1, 1], ['卒', 3, 4, 1, 1],
    ],
  },
  {
    name: '守口如瓶', par: 55,
    pieces: [
      ['曹操', 1, 0, 2, 2], ['张飞', 0, 0, 1, 2], ['赵云', 3, 0, 1, 2], ['关羽', 1, 3, 2, 1],
      ['卒', 0, 2, 1, 1], ['卒', 1, 2, 1, 1], ['卒', 2, 2, 1, 1], ['卒', 3, 2, 1, 1],
      ['卒', 0, 3, 1, 1], ['卒', 3, 3, 1, 1], ['卒', 0, 4, 1, 1], ['卒', 3, 4, 1, 1],
    ],
  },
  {
    name: '左右布兵', par: 62,
    pieces: [
      ['曹操', 1, 0, 2, 2], ['张飞', 0, 2, 1, 2], ['赵云', 3, 2, 1, 2], ['关羽', 1, 2, 2, 1],
      ['张辽', 1, 3, 2, 1], ['卒', 0, 0, 1, 1], ['卒', 0, 1, 1, 1], ['卒', 3, 0, 1, 1],
      ['卒', 3, 1, 1, 1], ['卒', 0, 4, 1, 1], ['卒', 3, 4, 1, 1],
    ],
  },
  {
    name: '齐头并进', par: 85,
    pieces: [
      ['曹操', 1, 0, 2, 2], ['张飞', 0, 0, 1, 2], ['赵云', 3, 0, 1, 2], ['关羽', 1, 3, 2, 1],
      ['马超', 0, 3, 1, 2], ['黄忠', 3, 3, 1, 2], ['卒', 0, 2, 1, 1], ['卒', 1, 2, 1, 1],
      ['卒', 2, 2, 1, 1], ['卒', 3, 2, 1, 1],
    ],
  },
  {
    name: '兵分三路', par: 92,
    pieces: [
      ['曹操', 1, 0, 2, 2], ['张飞', 0, 1, 1, 2], ['赵云', 3, 1, 1, 2], ['关羽', 1, 2, 2, 1],
      ['马超', 0, 3, 1, 2], ['黄忠', 3, 3, 1, 2], ['卒', 0, 0, 1, 1], ['卒', 3, 0, 1, 1],
      ['卒', 1, 3, 1, 1], ['卒', 2, 3, 1, 1],
    ],
  },
  {
    name: '指挥若定', par: 100,
    pieces: [
      ['曹操', 1, 0, 2, 2], ['张飞', 0, 0, 1, 2], ['赵云', 3, 0, 1, 2], ['关羽', 1, 2, 2, 1],
      ['马超', 0, 3, 1, 2], ['黄忠', 3, 3, 1, 2], ['卒', 0, 2, 1, 1], ['卒', 3, 2, 1, 1],
      ['卒', 1, 3, 1, 1], ['卒', 2, 3, 1, 1],
    ],
  },
  {
    name: '横刀立马', par: 116,
    pieces: [
      ['曹操', 1, 0, 2, 2], ['张飞', 0, 0, 1, 2], ['赵云', 3, 0, 1, 2], ['关羽', 1, 2, 2, 1],
      ['马超', 0, 2, 1, 2], ['黄忠', 3, 2, 1, 2], ['卒', 1, 3, 1, 1], ['卒', 2, 3, 1, 1],
      ['卒', 0, 4, 1, 1], ['卒', 3, 4, 1, 1],
    ],
  },
];

const COLS = 4;
const ROWS = 5;

export default {
  id: 'g018',
  mount(container, ctx) {
    const view = ctx.utils.createHiDPICanvas(container);
    const { canvas, ctx: g } = view;
    let W = view.w, H = view.h;

    let levelIdx = 0;
    let pieces = []; // { id, name, x, y, w, h, vx, vy, seed }
    let moves = 0;
    let history = [];
    let cleared = new Set();
    let bestScores = new Map();
    let selectedId = 0;
    let drag = null; // { id, startPx, startPy, origX, origY, curX, curY, moved }
    let hintMove = null; // { id, dx, dy, timer }
    let state = 'playing'; // playing | exiting | won
    let exitProgress = 0;
    let particles = [];
    let time = 0;

    let L = {
      boardX: 0, boardY: 0, cell: 64, boardW: 256, boardH: 320,
      frame: 18,
      levelBtns: [],
      undoBtn: null, hintBtn: null, resetBtn: null,
      nextBtn: null, replayBtn: null,
    };

    function computeLayout() {
      const wide = W >= 620;
      const frame = Math.max(14, Math.min(22, Math.floor(Math.min(W, H) * 0.035)));
      if (wide) {
        const panelW = Math.min(230, Math.max(185, W * 0.3));
        const availW = W - panelW - 56 - frame * 2;
        const availH = H - 72 - frame * 2;
        const cell = Math.max(44, Math.floor(Math.min(availW / COLS, availH / ROWS)));
        const boardW = cell * COLS;
        const boardH = cell * ROWS;
        const totalW = boardW + frame * 2 + 28 + panelW;
        const startX = Math.floor((W - totalW) / 2);
        const boardX = startX + frame;
        const boardY = Math.floor((H - boardH) / 2) - 4;
        const px = startX + boardW + frame * 2 + 28;
        const py = boardY - frame;

        L = {
          wide: true, boardX, boardY, cell, boardW, boardH, frame,
          panelX: px, panelY: py, panelW, panelH: boardH + frame * 2,
          levelBtns: [], undoBtn: null, hintBtn: null, resetBtn: null,
          nextBtn: null, replayBtn: null,
        };
        const btnW = Math.floor((panelW - 8) / 2);
        const btnH = Math.min(34, Math.floor((L.panelH - 178) / 4));
        const gridTop = py + 92;
        for (let i = 0; i < LEVELS.length; i++) {
          const col = i % 2, row = Math.floor(i / 2);
          L.levelBtns.push({
            x: px + col * (btnW + 8),
            y: gridTop + row * (btnH + 7),
            w: btnW, h: btnH, idx: i,
          });
        }
        const actY = py + L.panelH - 74;
        const aw = Math.floor((panelW - 12) / 3);
        L.undoBtn = { x: px, y: actY, w: aw, h: 32 };
        L.hintBtn = { x: px + aw + 6, y: actY, w: aw, h: 32 };
        L.resetBtn = { x: px + (aw + 6) * 2, y: actY, w: aw, h: 32 };
      } else {
        const topH = 74;
        const botH = 54;
        const availW = W - 28 - frame * 2;
        const availH = H - topH - botH - 28 - frame * 2;
        const cell = Math.max(38, Math.floor(Math.min(availW / COLS, availH / ROWS)));
        const boardW = cell * COLS;
        const boardH = cell * ROWS;
        const boardX = Math.floor((W - boardW) / 2);
        const boardY = topH + frame + Math.floor((availH - boardH) / 2);

        L = {
          wide: false, boardX, boardY, cell, boardW, boardH, frame,
          panelX: boardX - frame, panelY: 10, panelW: boardW + frame * 2, panelH: topH,
          levelBtns: [], undoBtn: null, hintBtn: null, resetBtn: null,
          nextBtn: null, replayBtn: null,
        };
        const bw = Math.floor((L.panelW - 21) / 8);
        for (let i = 0; i < LEVELS.length; i++) {
          L.levelBtns.push({ x: L.panelX + i * (bw + 3), y: 42, w: bw, h: 26, idx: i });
        }
        const actY = boardY + boardH + frame + 14;
        const aw = Math.floor((L.panelW - 16) / 3);
        L.undoBtn = { x: L.panelX, y: actY, w: aw, h: 30 };
        L.hintBtn = { x: L.panelX + aw + 8, y: actY, w: aw, h: 30 };
        L.resetBtn = { x: L.panelX + (aw + 8) * 2, y: actY, w: aw, h: 30 };
      }
    }

    function loadLevel(idx) {
      levelIdx = idx;
      const lv = LEVELS[levelIdx];
      pieces = lv.pieces.map((p, i) => ({
        id: i, name: p[0], x: p[1], y: p[2], w: p[3], h: p[4],
        vx: p[1], vy: p[2], seed: (idx + 1) * 97 + i * 31,
      }));
      moves = 0;
      history = [];
      selectedId = 0;
      drag = null;
      hintMove = null;
      state = 'playing';
      exitProgress = 0;
      particles = [];
      ctx.reportState('playing');
      updateHud();
    }

    function updateHud() {
      const lv = LEVELS[levelIdx];
      ctx.setHudInfo(`第${levelIdx + 1}阵「${lv.name}」 · 步数 ${moves} (最优 ${lv.par}) · 已破 ${cleared.size}/${LEVELS.length} 阵`);
    }

    function buildOccupancy(excludeId = -1) {
      const occ = new Int8Array(COLS * ROWS).fill(-1);
      for (const p of pieces) {
        if (p.id === excludeId) continue;
        for (let dy = 0; dy < p.h; dy++) {
          for (let dx = 0; dx < p.w; dx++) {
            occ[(p.y + dy) * COLS + (p.x + dx)] = p.id;
          }
        }
      }
      return occ;
    }

    function canPlace(p, nx, ny, occ) {
      if (nx < 0 || nx + p.w > COLS || ny < 0 || ny + p.h > ROWS) return false;
      for (let dy = 0; dy < p.h; dy++) {
        for (let dx = 0; dx < p.w; dx++) {
          if (occ[(ny + dy) * COLS + (nx + dx)] !== -1) return false;
        }
      }
      return true;
    }

    function stepPiece(id, dx, dy) {
      if (state !== 'playing') return false;
      const p = pieces[id];
      const occ = buildOccupancy(id);
      if (!canPlace(p, p.x + dx, p.y + dy, occ)) return false;
      history.push({ id, x: p.x, y: p.y, delta: 1 });
      p.x += dx;
      p.y += dy;
      moves++;
      hintMove = null;
      ctx.audio.sfx('click', 'wood');
      checkWin();
      updateHud();
      return true;
    }

    function undoMove() {
      if (!history.length || state !== 'playing') return;
      const last = history.pop();
      const p = pieces[last.id];
      p.x = last.x;
      p.y = last.y;
      moves = Math.max(0, moves - (last.delta || 1));
      hintMove = null;
      ctx.audio.playTone(460, 0.04, 'triangle', 0.22, 340);
      updateHud();
    }

    function checkWin() {
      const cao = pieces[0];
      if (cao.x === 1 && cao.y === 3) {
        state = 'exiting';
        exitProgress = 0;
        cleared.add(levelIdx);
        const lv = LEVELS[levelIdx];
        const efficiency = Math.max(200, Math.round(1000 * (lv.par / Math.max(lv.par, moves))));
        bestScores.set(levelIdx, Math.max(bestScores.get(levelIdx) || 0, efficiency));
        let total = 0;
        for (const v of bestScores.values()) total += v;
        ctx.reportScore(total);
        ctx.reportState('won');
        ctx.audio.sfx('win', 'guzheng');
        // Celebration gold lacquer sparks at southern exit
        const ex = L.boardX + L.cell * 2;
        const ey = L.boardY + L.boardH;
        for (let i = 0; i < 28; i++) {
          const a = -Math.PI * Math.random();
          const sp = 55 + Math.random() * 140;
          particles.push({
            x: ex + (Math.random() - 0.5) * L.cell * 1.4,
            y: ey - 8,
            vx: Math.cos(a) * sp,
            vy: Math.sin(a) * sp - 35,
            size: 3 + Math.random() * 4,
            color: i % 3 === 0 ? '#f6d379' : (i % 3 === 1 ? '#8b2635' : '#deb887'),
            life: 0.9 + Math.random() * 0.5,
            maxLife: 1.4,
          });
        }
        updateHud();
      }
    }

    // Instant BFS hint solver from current board state
    function computeHint() {
      if (state !== 'playing') return;
      const n = pieces.length;
      const encode = (pos) => {
        const b = new Uint8Array(20);
        for (let i = 0; i < n; i++) {
          const [x, y] = pos[i], w = pieces[i].w, h = pieces[i].h;
          const code = w === 2 && h === 2 ? 4 : w === 1 && h === 2 ? 3 : w === 2 && h === 1 ? 2 : 1;
          for (let dy = 0; dy < h; dy++) {
            for (let dx = 0; dx < w; dx++) b[(y + dy) * 4 + (x + dx)] = code;
          }
        }
        return String.fromCharCode(...b);
      };
      const start = pieces.map((p) => [p.x, p.y]);
      const q = [{ pos: start, first: null }];
      const seen = new Set([encode(start)]);
      const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      let head = 0;
      while (head < q.length && head < 35000) {
        const cur = q[head++];
        if (cur.pos[0][0] === 1 && cur.pos[0][1] === 3) {
          if (cur.first) {
            hintMove = { ...cur.first, timer: 4.5 };
            selectedId = cur.first.id;
            ctx.audio.sfx('bell', 'guzheng');
          }
          return;
        }
        const occ = new Int8Array(20).fill(-1);
        for (let i = 0; i < n; i++) {
          const [x, y] = cur.pos[i], w = pieces[i].w, h = pieces[i].h;
          for (let dy = 0; dy < h; dy++) {
            for (let dx = 0; dx < w; dx++) occ[(y + dy) * 4 + (x + dx)] = i;
          }
        }
        for (let i = 0; i < n; i++) {
          const [x, y] = cur.pos[i], w = pieces[i].w, h = pieces[i].h;
          for (const [dx, dy] of dirs) {
            const nx = x + dx, ny = y + dy;
            if (nx < 0 || nx + w > 4 || ny < 0 || ny + h > 5) continue;
            let ok = true;
            for (let r = 0; r < h && ok; r++) {
              for (let c = 0; c < w; c++) {
                const v = occ[(ny + r) * 4 + (nx + c)];
                if (v !== -1 && v !== i) { ok = false; break; }
              }
            }
            if (!ok) continue;
            const np = cur.pos.slice();
            np[i] = [nx, ny];
            const key = encode(np);
            if (!seen.has(key)) {
              seen.add(key);
              q.push({ pos: np, first: cur.first || { id: i, dx, dy } });
            }
          }
        }
      }
    }

    // ---- Japanese Hinoki Craftsmanship Rendering ----
    function drawTatamiBackdrop() {
      // Warm washi / woven tatami table backdrop
      const grad = g.createRadialGradient(W * 0.45, H * 0.4, 40, W * 0.5, H * 0.5, Math.max(W, H) * 0.78);
      grad.addColorStop(0, '#eee2cc');
      grad.addColorStop(0.7, '#dfd0b4');
      grad.addColorStop(1, '#c8b28d');
      g.fillStyle = grad;
      g.fillRect(0, 0, W, H);

      // Subtle tatami rush weave horizontal lines
      g.fillStyle = 'rgba(61, 37, 20, 0.032)';
      for (let y = 0; y < H; y += 5) g.fillRect(0, y, W, 1);

      // Indigo-brown kimono brocade mat borders at top & bottom edges
      g.fillStyle = 'rgba(61, 37, 20, 0.14)';
      g.fillRect(0, 0, W, 6);
      g.fillRect(0, H - 6, W, 6);
    }

    function drawJoineryBox() {
      const { boardX: bx, boardY: by, boardW: bw, boardH: bh, frame: fr, cell } = L;
      const fx = bx - fr, fy = by - fr, fw = bw + fr * 2, fh = bh + fr * 2;
      const exitX = bx + cell;
      const exitW = cell * 2;

      // Soft table shadow under cedar box
      g.save();
      g.shadowColor = 'rgba(42, 22, 10, 0.34)';
      g.shadowBlur = 24;
      g.shadowOffsetY = 10;
      g.fillStyle = '#3d2514';
      g.beginPath();
      g.roundRect(fx, fy, fw, fh, 8);
      g.fill();
      g.restore();

      // Rich walnut / yakisugi wood frame grain
      const fGrad = g.createLinearGradient(fx, fy, fx + fw, fy + fh);
      fGrad.addColorStop(0, '#5a3820');
      fGrad.addColorStop(0.5, '#3d2514');
      fGrad.addColorStop(1, '#2b180b');
      g.fillStyle = fGrad;
      g.beginPath();
      g.roundRect(fx, fy, fw, fh, 8);
      g.fill();

      // Dovetail joinery marks (組木) at 4 corners
      g.fillStyle = '#deb887';
      g.globalAlpha = 0.28;
      const dt = 4;
      for (const [cx, cy] of [[fx + 4, fy + 4], [fx + fw - 10, fy + 4], [fx + 4, fy + fh - 10], [fx + fw - 10, fy + fh - 10]]) {
        g.fillRect(cx, cy, 6, dt);
        g.fillRect(cx, cy + 5, 6, 2);
      }
      g.globalAlpha = 1;

      // Subtle beveled top edge of box frame
      g.strokeStyle = 'rgba(222, 184, 135, 0.35)';
      g.lineWidth = 1.5;
      g.beginPath();
      g.roundRect(fx + 1.5, fy + 1.5, fw - 3, fh - 3, 7);
      g.stroke();

      // Carved Southern Exit Gate notch (南门出口)
      g.fillStyle = '#24140a';
      g.fillRect(exitX - 2, by + bh, exitW + 4, fr + 2);
      // Crimson lacquer & gold threshold inlay
      const glow = 0.55 + Math.sin(time * 3.2) * 0.2;
      g.fillStyle = `rgba(139, 38, 53, ${glow.toFixed(2)})`;
      g.fillRect(exitX + 4, by + bh + 2, exitW - 8, fr - 4);
      g.fillStyle = '#f3d186';
      g.font = 'bold 10px "Songti SC", Georgia, serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('▼ 华 容 出 口 ▼', exitX + exitW / 2, by + bh + fr / 2 + 0.5);

      // Recessed dark cedar board bed
      g.fillStyle = '#29170b';
      g.fillRect(bx, by, bw, bh);

      // Subtle engraved 4x5 joinery grid grooves on the bed
      g.strokeStyle = 'rgba(222, 184, 135, 0.1)';
      g.lineWidth = 1;
      for (let c = 1; c < COLS; c++) {
        g.beginPath();
        g.moveTo(bx + c * cell, by);
        g.lineTo(bx + c * cell, by + bh);
        g.stroke();
      }
      for (let r = 1; r < ROWS; r++) {
        g.beginPath();
        g.moveTo(bx, by + r * cell);
        g.lineTo(bx + bw, by + r * cell);
        g.stroke();
      }
    }

    function drawWoodenBlock(p) {
      const { boardX: bx, boardY: by, cell } = L;
      const isMain = p.id === 0;
      const isDragging = drag && drag.id === p.id;
      const isSelected = selectedId === p.id && state === 'playing';
      const pad = 3;

      let px = bx + p.vx * cell + pad;
      let py = by + p.vy * cell + pad;
      if (isMain && (state === 'exiting' || state === 'won')) {
        py += exitProgress * cell * 0.95;
      }
      const pw = p.w * cell - pad * 2;
      const ph = p.h * cell - pad * 2;

      g.save();
      if (isDragging) {
        g.shadowColor = 'rgba(24, 12, 4, 0.48)';
        g.shadowBlur = 16;
        g.shadowOffsetY = 6;
        py -= 2;
      } else {
        g.shadowColor = 'rgba(20, 10, 4, 0.36)';
        g.shadowBlur = 6;
        g.shadowOffsetY = 3;
      }

      // Base wood / lacquer tone by piece role
      let cTop, cBot, borderCol, inkCol;
      if (isMain) {
        cTop = '#a12f3f'; cBot = '#741d2a'; borderCol = '#e6c273'; inkCol = '#f8df9b';
      } else if (p.w === 2 && p.h === 1) {
        cTop = '#d3a56f'; cBot = '#b8854e'; borderCol = '#7b502a'; inkCol = '#3d2514';
      } else if (p.w === 1 && p.h === 2) {
        cTop = '#e4c293'; cBot = '#cba16b'; borderCol = '#8a6035'; inkCol = '#3d2514';
      } else {
        cTop = '#edd3aa'; cBot = '#d7b482'; borderCol = '#966d42'; inkCol = '#4a2e19';
      }

      const grad = g.createLinearGradient(px, py, px + pw, py + ph);
      grad.addColorStop(0, cTop);
      grad.addColorStop(1, cBot);
      g.fillStyle = grad;
      g.beginPath();
      g.roundRect(px, py, pw, ph, 6);
      g.fill();
      g.restore();

      // Procedural Hinoki wood grain clipped inside block
      g.save();
      g.beginPath();
      g.roundRect(px + 1, py + 1, pw - 2, ph - 2, 5);
      g.clip();
      const rng = ctx.utils.createSeededRng(p.seed);
      g.strokeStyle = isMain ? 'rgba(255, 224, 150, 0.08)' : 'rgba(92, 52, 20, 0.11)';
      g.lineWidth = 1.2;
      const horizontalGrain = p.w >= p.h;
      if (horizontalGrain) {
        for (let y = py + 4; y < py + ph; y += 6) {
          const amp = 1.5 + rng() * 2.5;
          const phase = rng() * 6;
          g.beginPath();
          g.moveTo(px, y);
          g.bezierCurveTo(px + pw * 0.35, y + Math.sin(phase) * amp, px + pw * 0.7, y - Math.cos(phase) * amp, px + pw, y);
          g.stroke();
        }
      } else {
        for (let x = px + 4; x < px + pw; x += 6) {
          const amp = 1.5 + rng() * 2.5;
          const phase = rng() * 6;
          g.beginPath();
          g.moveTo(x, py);
          g.bezierCurveTo(x + Math.sin(phase) * amp, py + ph * 0.35, x - Math.cos(phase) * amp, py + ph * 0.7, x, py + ph);
          g.stroke();
        }
      }

      // Chamfered sunlit top-left bevel & warm bottom-right lip
      g.fillStyle = isMain ? 'rgba(255, 226, 170, 0.22)' : 'rgba(255, 248, 232, 0.36)';
      g.fillRect(px, py, pw, 3);
      g.fillRect(px, py, 3, ph);
      g.fillStyle = 'rgba(42, 22, 8, 0.26)';
      g.fillRect(px, py + ph - 3, pw, 3);
      g.fillRect(px + pw - 3, py, 3, ph);
      g.restore();

      // Engraved inner frame border
      g.strokeStyle = isSelected ? '#f6d379' : borderCol;
      g.lineWidth = isSelected ? 2.2 : (isMain ? 1.8 : 1.1);
      g.beginPath();
      g.roundRect(px + 5, py + 5, pw - 10, ph - 10, 4);
      g.stroke();

      if (isMain) {
        // Ornate corner gold maki-e accents for Cao Cao crimson lacquer piece
        g.strokeStyle = 'rgba(246, 211, 121, 0.6)';
        g.lineWidth = 1;
        g.strokeRect(px + 9, py + 9, pw - 18, ph - 18);
        // Subtle crimson seal circle behind name
        g.fillStyle = 'rgba(246, 211, 121, 0.12)';
        g.beginPath();
        g.arc(px + pw / 2, py + ph / 2, Math.min(pw, ph) * 0.3, 0, Math.PI * 2);
        g.fill();
      }

      // Branded calligraphy label (焼印 / 蒔絵)
      g.fillStyle = inkCol;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      if (isMain) {
        g.font = `bold ${Math.floor(cell * 0.44)}px "Kaiti SC", "Songti SC", Georgia, serif`;
        g.fillText(p.name, px + pw / 2, py + ph / 2 + 1);
      } else if (p.w === 1 && p.h === 2) {
        g.font = `bold ${Math.floor(cell * 0.34)}px "Kaiti SC", "Songti SC", Georgia, serif`;
        g.fillText(p.name[0], px + pw / 2, py + ph * 0.36);
        g.fillText(p.name[1] || '', px + pw / 2, py + ph * 0.66);
      } else if (p.w === 2 && p.h === 1) {
        g.font = `bold ${Math.floor(cell * 0.34)}px "Kaiti SC", "Songti SC", Georgia, serif`;
        g.fillText(p.name[0] + '  ' + (p.name[1] || ''), px + pw / 2, py + ph / 2 + 1);
      } else {
        g.font = `bold ${Math.floor(cell * 0.34)}px "Kaiti SC", "Songti SC", Georgia, serif`;
        g.fillText(p.name, px + pw / 2, py + ph / 2 + 1);
      }
    }

    function drawHintArrow() {
      if (!hintMove || state !== 'playing') return;
      const p = pieces[hintMove.id];
      const cx = L.boardX + (p.vx + p.w / 2) * L.cell;
      const cy = L.boardY + (p.vy + p.h / 2) * L.cell;
      const pulse = Math.sin(time * 7) * 5;
      const tx = cx + hintMove.dx * (L.cell * 0.55 + pulse);
      const ty = cy + hintMove.dy * (L.cell * 0.55 + pulse);

      g.save();
      g.strokeStyle = '#ffdf73';
      g.fillStyle = '#ffdf73';
      g.shadowColor = 'rgba(0,0,0,0.6)';
      g.shadowBlur = 8;
      g.lineWidth = 4;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(cx, cy);
      g.lineTo(tx, ty);
      g.stroke();

      const ang = Math.atan2(hintMove.dy, hintMove.dx);
      g.beginPath();
      g.moveTo(tx + Math.cos(ang) * 4, ty + Math.sin(ang) * 4);
      g.lineTo(tx - Math.cos(ang - 0.6) * 11, ty - Math.sin(ang - 0.6) * 11);
      g.lineTo(tx - Math.cos(ang + 0.6) * 11, ty - Math.sin(ang + 0.6) * 11);
      g.closePath();
      g.fill();
      g.restore();
    }

    function drawUI() {
      const lv = LEVELS[levelIdx];
      if (L.wide) {
        // Right side Hinoki lacquer info plaque
        const { panelX: px, panelY: py, panelW: pw, panelH: ph } = L;
        g.fillStyle = 'rgba(61, 37, 20, 0.08)';
        g.beginPath();
        g.roundRect(px - 10, py, pw + 20, ph, 10);
        g.fill();

        g.fillStyle = '#3d2514';
        g.font = 'bold 22px "Kaiti SC", "Songti SC", Georgia, serif';
        g.textAlign = 'left';
        g.textBaseline = 'top';
        g.fillText('桧木华容道', px, py + 10);

        g.fillStyle = '#8b2635';
        g.font = 'bold 13px "Songti SC", serif';
        g.fillText(`第 ${levelIdx + 1} 阵 · ${lv.name}`, px, py + 40);

        g.fillStyle = '#5c3c22';
        g.font = '12px sans-serif';
        g.fillText(`步数 ${moves}  /  最优 ${lv.par}`, px, py + 62);

        // Footer hint inside side panel
        g.fillStyle = '#6f5036';
        g.font = '11px sans-serif';
        g.fillText('拖拽滑块 · 方向键微调', px, py + ph - 30);
        g.fillText('Z 撤销 · H 提示 · R 重置', px, py + ph - 14);
      } else {
        g.fillStyle = '#3d2514';
        g.font = 'bold 16px "Songti SC", Georgia, serif';
        g.textAlign = 'left';
        g.textBaseline = 'top';
        g.fillText(`第${levelIdx + 1}阵「${lv.name}」`, L.panelX, 14);
        g.fillStyle = '#8b2635';
        g.font = 'bold 12px sans-serif';
        g.textAlign = 'right';
        g.fillText(`步数 ${moves} / 最优 ${lv.par}`, L.panelX + L.panelW, 17);
      }

      // 8 Classic formation buttons
      for (const b of L.levelBtns) {
        const active = b.idx === levelIdx;
        const done = cleared.has(b.idx);
        g.fillStyle = active ? '#8b2635' : (done ? '#d9bc8e' : '#ead7b7');
        g.beginPath();
        g.roundRect(b.x, b.y, b.w, b.h, 5);
        g.fill();
        g.strokeStyle = active ? '#f0ca75' : '#8b633c';
        g.lineWidth = active ? 1.6 : 1;
        g.stroke();

        g.fillStyle = active ? '#f9e3a8' : '#3d2514';
        g.font = L.wide ? 'bold 12px "Songti SC", serif' : 'bold 11px monospace';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        const label = L.wide
          ? `${b.idx + 1}.${LEVELS[b.idx].name}${done ? '✓' : ''}`
          : `${b.idx + 1}${done ? '✓' : ''}`;
        g.fillText(label, b.x + b.w / 2, b.y + b.h / 2 + 0.5);
      }

      // Action buttons: Undo, Hint, Reset
      const drawAct = (r, label, accent = false) => {
        if (!r) return;
        g.fillStyle = accent ? '#8b2635' : '#3d2514';
        g.beginPath();
        g.roundRect(r.x, r.y, r.w, r.h, 5);
        g.fill();
        g.strokeStyle = '#d4aa6a';
        g.lineWidth = 1;
        g.stroke();
        g.fillStyle = '#f5e6cc';
        g.font = 'bold 12px sans-serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(label, r.x + r.w / 2, r.y + r.h / 2 + 0.5);
      };
      drawAct(L.undoBtn, '撤销', false);
      drawAct(L.hintBtn, '提示', true);
      drawAct(L.resetBtn, '重置', false);
    }

    function drawWinOverlay() {
      if (state !== 'won') {
        L.nextBtn = null;
        L.replayBtn = null;
        return;
      }
      const { boardX: bx, boardY: by, boardW: bw, boardH: bh } = L;
      const lv = LEVELS[levelIdx];
      const stars = moves <= Math.ceil(lv.par * 1.15) ? '★★★' : (moves <= Math.ceil(lv.par * 1.6) ? '★★☆' : '★☆☆');

      g.save();
      g.fillStyle = 'rgba(42, 22, 10, 0.84)';
      g.beginPath();
      g.roundRect(bx, by, bw, bh, 6);
      g.fill();
      g.strokeStyle = '#e6c273';
      g.lineWidth = 2;
      g.strokeRect(bx + 12, by + 12, bw - 24, bh - 24);

      const cx = bx + bw / 2;
      const cy = by + bh / 2;
      g.textAlign = 'center';
      g.textBaseline = 'middle';

      g.fillStyle = '#f8df9b';
      g.font = 'bold 24px "Kaiti SC", "Songti SC", serif';
      g.fillText(cleared.size === LEVELS.length ? '八阵全破！' : '突出重围！', cx, cy - 52);

      g.fillStyle = '#e6c273';
      g.font = '20px serif';
      g.fillText(stars, cx, cy - 20);

      g.fillStyle = '#f3e5d0';
      g.font = '13px sans-serif';
      g.fillText(`「${lv.name}」用时 ${moves} 步（最优 ${lv.par} 步）`, cx, cy + 10);

      const btnW = Math.min(104, Math.floor((bw - 44) / 2));
      const btnH = 34;
      const hasNext = levelIdx < LEVELS.length - 1;
      if (hasNext) {
        L.nextBtn = { x: cx - btnW - 6, y: cy + 38, w: btnW, h: btnH };
        L.replayBtn = { x: cx + 6, y: cy + 38, w: btnW, h: btnH };
      } else {
        L.nextBtn = null;
        L.replayBtn = { x: cx - btnW / 2, y: cy + 38, w: btnW, h: btnH };
      }

      if (L.nextBtn) {
        g.fillStyle = '#8b2635';
        g.beginPath();
        g.roundRect(L.nextBtn.x, L.nextBtn.y, L.nextBtn.w, L.nextBtn.h, 6);
        g.fill();
        g.strokeStyle = '#f0ca75';
        g.lineWidth = 1.2;
        g.stroke();
        g.fillStyle = '#f9e3a8';
        g.font = 'bold 13px sans-serif';
        g.fillText('下一古阵', L.nextBtn.x + L.nextBtn.w / 2, L.nextBtn.y + L.nextBtn.h / 2 + 0.5);
      }

      g.fillStyle = '#deb887';
      g.beginPath();
      g.roundRect(L.replayBtn.x, L.replayBtn.y, L.replayBtn.w, L.replayBtn.h, 6);
      g.fill();
      g.fillStyle = '#3d2514';
      g.font = 'bold 13px sans-serif';
      g.fillText('重玩本阵', L.replayBtn.x + L.replayBtn.w / 2, L.replayBtn.y + L.replayBtn.h / 2 + 0.5);
      g.restore();
    }

    function render() {
      drawTatamiBackdrop();
      drawJoineryBox();

      // Draw non-dragged blocks first, dragged block on top
      for (const p of pieces) {
        if (!drag || drag.id !== p.id) drawWoodenBlock(p);
      }
      if (drag) drawWoodenBlock(pieces[drag.id]);

      drawHintArrow();
      drawUI();

      for (const pt of particles) {
        g.globalAlpha = Math.max(0, pt.life / pt.maxLife);
        g.fillStyle = pt.color;
        g.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
      }
      g.globalAlpha = 1;

      drawWinOverlay();
    }

    // ---- Tactile Drag & Input Handling ----
    function hitRect(px, py, r) {
      return r && px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
    }

    function getPt(e) {
      const rect = canvas.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    }

    function pieceAt(px, py) {
      const gx = (px - L.boardX) / L.cell;
      const gy = (py - L.boardY) / L.cell;
      for (let i = pieces.length - 1; i >= 0; i--) {
        const p = pieces[i];
        if (gx >= p.x && gx <= p.x + p.w && gy >= p.y && gy <= p.y + p.h) return p;
      }
      return null;
    }

    // Compute constrained continuous drag offset along free corridors (supports 1-cell, 2-cell & L-turns)
    function updateDragPosition(px, py) {
      const p = pieces[drag.id];
      const occ = buildOccupancy(p.id);
      const rawDx = (px - drag.startPx) / L.cell;
      const rawDy = (py - drag.startPy) / L.cell;

      // Determine legal reach from current integer cell (drag.curX, drag.curY)
      const relX = rawDx - (drag.curX - drag.origX);
      const relY = rawDy - (drag.curY - drag.origY);

      // Step integer anchor when dragged more than 0.62 cell into an open neighbor
      const tryAdvance = (dx, dy) => {
        if (canPlace(p, drag.curX + dx, drag.curY + dy, occ)) {
          drag.curX += dx;
          drag.curY += dy;
          p.x = drag.curX;
          p.y = drag.curY;
          drag.moved = true;
          ctx.audio.sfx('click', 'wood');
          return true;
        }
        return false;
      };

      if (Math.abs(relX) >= Math.abs(relY)) {
        if (relX > 0.62) tryAdvance(1, 0);
        else if (relX < -0.62) tryAdvance(-1, 0);
        else if (relY > 0.62) tryAdvance(0, 1);
        else if (relY < -0.62) tryAdvance(0, -1);
      } else {
        if (relY > 0.62) tryAdvance(0, 1);
        else if (relY < -0.62) tryAdvance(0, -1);
        else if (relX > 0.62) tryAdvance(1, 0);
        else if (relX < -0.62) tryAdvance(-1, 0);
      }

      // Smooth visual slide constrained to available neighbor directions from (drag.curX, drag.curY)
      const rX = rawDx - (drag.curX - drag.origX);
      const rY = rawDy - (drag.curY - drag.origY);
      const canR = canPlace(p, drag.curX + 1, drag.curY, occ);
      const canL = canPlace(p, drag.curX - 1, drag.curY, occ);
      const canD = canPlace(p, drag.curX, drag.curY + 1, occ);
      const canU = canPlace(p, drag.curX, drag.curY - 1, occ);

      let ox = 0, oy = 0;
      if (Math.abs(rX) >= Math.abs(rY) && (rX > 0 ? canR : canL)) {
        ox = ctx.utils.clamp(rX, canL ? -0.95 : 0, canR ? 0.95 : 0);
      } else if (rY > 0 ? canD : canU) {
        oy = ctx.utils.clamp(rY, canU ? -0.95 : 0, canD ? 0.95 : 0);
      } else if (rX > 0 ? canR : canL) {
        ox = ctx.utils.clamp(rX, canL ? -0.95 : 0, canR ? 0.95 : 0);
      }
      p.vx = drag.curX + ox;
      p.vy = drag.curY + oy;
    }

    function onPointerDown(e) {
      const pt = getPt(e);
      if (hitRect(pt.x, pt.y, L.nextBtn)) {
        ctx.audio.sfx('click', 'wood');
        loadLevel(levelIdx + 1);
        return;
      }
      if (hitRect(pt.x, pt.y, L.replayBtn) || hitRect(pt.x, pt.y, L.resetBtn)) {
        ctx.audio.sfx('click', 'wood');
        loadLevel(levelIdx);
        return;
      }
      if (hitRect(pt.x, pt.y, L.undoBtn)) { undoMove(); return; }
      if (hitRect(pt.x, pt.y, L.hintBtn)) { computeHint(); return; }
      for (const b of L.levelBtns) {
        if (hitRect(pt.x, pt.y, b)) {
          ctx.audio.sfx('click', 'wood');
          loadLevel(b.idx);
          return;
        }
      }

      if (state !== 'playing') return;
      const p = pieceAt(pt.x, pt.y);
      if (p) {
        selectedId = p.id;
        drag = {
          id: p.id, startPx: pt.x, startPy: pt.y,
          origX: p.x, origY: p.y, curX: p.x, curY: p.y, moved: false,
        };
      }
    }

    function onPointerMove(e) {
      const pt = getPt(e);
      if (drag && state === 'playing') {
        updateDragPosition(pt.x, pt.y);
        canvas.style.cursor = 'grabbing';
        return;
      }
      const overBtn =
        hitRect(pt.x, pt.y, L.undoBtn) ||
        hitRect(pt.x, pt.y, L.hintBtn) ||
        hitRect(pt.x, pt.y, L.resetBtn) ||
        hitRect(pt.x, pt.y, L.nextBtn) ||
        hitRect(pt.x, pt.y, L.replayBtn) ||
        L.levelBtns.some((b) => hitRect(pt.x, pt.y, b));
      if (overBtn) canvas.style.cursor = 'pointer';
      else if (state === 'playing' && pieceAt(pt.x, pt.y)) canvas.style.cursor = 'grab';
      else canvas.style.cursor = 'default';
    }

    function onPointerUp(e) {
      if (!drag) return;
      const d = drag;
      const p = pieces[d.id];
      drag = null;

      if (p.x !== d.origX || p.y !== d.origY) {
        // Count discrete steps moved cleanly
        const delta = Math.abs(p.x - d.origX) + Math.abs(p.y - d.origY);
        history.push({ id: p.id, x: d.origX, y: d.origY, delta });
        moves += delta;
        hintMove = null;
        checkWin();
        updateHud();
      } else if (!d.moved) {
        // Smart tap-to-nudge: if piece has exactly 1 legal move direction, slide it automatically
        const occ = buildOccupancy(p.id);
        const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) =>
          canPlace(p, p.x + dx, p.y + dy, occ)
        );
        if (dirs.length === 1) {
          stepPiece(p.id, dirs[0][0], dirs[0][1]);
        } else if (dirs.length > 1) {
          const pt = getPt(e);
          const dx = pt.x - d.startPx, dy = pt.y - d.startPy;
          if (Math.hypot(dx, dy) > 8) {
            const pref = Math.abs(dx) > Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)];
            stepPiece(p.id, pref[0], pref[1]);
          }
        }
      }
    }

    canvas.style.touchAction = 'none';
    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    ctx.addCleanup(() => {
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    });

    ctx.onKey((e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
        e.preventDefault();
      }
      if (e.key === 'ArrowUp' || e.key === 'w') stepPiece(selectedId, 0, -1);
      else if (e.key === 'ArrowDown' || e.key === 's') stepPiece(selectedId, 0, 1);
      else if (e.key === 'ArrowLeft' || e.key === 'a') stepPiece(selectedId, -1, 0);
      else if (e.key === 'ArrowRight' || e.key === 'd') stepPiece(selectedId, 1, 0);
      else if (e.key === 'z' || e.key === 'Z') undoMove();
      else if (e.key === 'h' || e.key === 'H') computeHint();
      else if (e.key === 'r' || e.key === 'R') loadLevel(levelIdx);
      else if (e.key >= '1' && e.key <= '8') loadLevel(Number(e.key) - 1);
    });

    ctx.onResize(() => {
      const s = view.resize();
      W = s.w;
      H = s.h;
      computeLayout();
    });

    ctx.raf((dt) => {
      time += dt;
      if (hintMove) {
        hintMove.timer -= dt;
        if (hintMove.timer <= 0) hintMove = null;
      }
      if (state === 'exiting') {
        exitProgress = Math.min(1, exitProgress + dt * 1.9);
        if (exitProgress >= 1) state = 'won';
      }

      // Smooth damped wood glide snap for non-dragged blocks
      const k = 1 - Math.exp(-22 * dt);
      for (const p of pieces) {
        if (!drag || drag.id !== p.id) {
          p.vx = ctx.utils.lerp(p.vx, p.x, k);
          p.vy = ctx.utils.lerp(p.vy, p.y, k);
          if (Math.abs(p.vx - p.x) < 0.002) p.vx = p.x;
          if (Math.abs(p.vy - p.y) < 0.002) p.vy = p.y;
        }
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vy += 200 * dt;
        pt.life -= dt;
        if (pt.life <= 0) particles.splice(i, 1);
      }

      render();
    });

    computeLayout();
    loadLevel(0);

    return {
      restart() { loadLevel(levelIdx); },
      destroy() {},
    };
  },
};
