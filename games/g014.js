// g014 - 掌机点阵扫雷 (Pocket LCD Minesweeper)
// 1989 Olive-Green Dot-Matrix Handheld LCD Aesthetic

const DIFFS = [
  { id: 'easy', name: '初级', cols: 9, rows: 9, mines: 10, base: 1000, mult: 3 },
  { id: 'med', name: '中级', cols: 14, rows: 12, mines: 28, base: 2500, mult: 5 },
  { id: 'hard', name: '高级', cols: 20, rows: 14, mines: 54, base: 5000, mult: 8 },
];

// 4-shade authentic 1989 DMG olive LCD palette
const C_BG = '#9bbc0f';
const C_LIGHT = '#8bac0f';
const C_MID = '#306230';
const C_DARK = '#0f380f';

// 5x7 crisp pixel font for numbers 1-8
const NUM_BITS = {
  1: ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  2: ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
  3: ['01110', '10001', '00001', '00110', '00001', '10001', '01110'],
  4: ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  5: ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  6: ['01110', '10000', '11110', '10001', '10001', '10001', '01110'],
  7: ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  8: ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
};

const FLAG_BITS = [
  '0011000',
  '0111000',
  '1111000',
  '0011000',
  '0001000',
  '0011100',
  '0111110',
];

const MINE_BITS = [
  '0001000',
  '0101010',
  '0011100',
  '1110111',
  '0011100',
  '0101010',
  '0001000',
];

// 7-segment digit bitmasks: a,b,c,d,e,f,g
const SEG7 = [
  0b1111110, 0b0110000, 0b1101101, 0b1111001, 0b0110011,
  0b1011011, 0b1011111, 0b1110000, 0b1111111, 0b1111011,
];

export default {
  id: 'g014',
  mount(container, ctx) {
    const view = ctx.utils.createHiDPICanvas(container, { pixelated: true });
    const { canvas, ctx: g } = view;
    let W = view.w, H = view.h;

    let diffIdx = 0;
    let diff = DIFFS[0];
    let grid = []; // { mine, open, flag, adj, anim, hit }
    let state = 'ready'; // ready | playing | won | lost
    let flagMode = false; // for single-button / touch convenience
    let flagsPlaced = 0;
    let revealedCount = 0;
    let elapsed = 0;
    let hover = { r: -1, c: -1 };
    let cursor = { r: 0, c: 0, active: false };
    let pressing = false;
    let chordPreview = [];
    let particles = [];
    let shake = 0;
    let blinkT = 0;

    // Layout geometry updated on resize / difficulty change
    let L = {
      bezelX: 0, bezelY: 0, bezelW: 0, bezelH: 0,
      lcdX: 0, lcdY: 0, lcdW: 0, lcdH: 0,
      hudH: 48, boardX: 0, boardY: 0, cell: 24,
      faceRect: { x: 0, y: 0, w: 32, h: 32 },
      diffRects: [],
      modeRect: { x: 0, y: 0, w: 60, h: 22 },
      retryRect: null,
    };

    function computeLayout() {
      const pad = Math.max(12, Math.min(W, H) * 0.032);
      const maxBezelW = Math.min(W - pad * 2, 860);
      const maxBezelH = Math.min(H - pad * 2, 620);
      const bezelPadX = Math.max(24, Math.min(48, maxBezelW * 0.055));
      const bezelPadTop = Math.max(28, Math.min(40, maxBezelH * 0.065));
      const bezelPadBot = Math.max(30, Math.min(44, maxBezelH * 0.075));

      const availW = maxBezelW - bezelPadX * 2;
      const availH = maxBezelH - bezelPadTop - bezelPadBot;
      const hudH = Math.max(46, Math.min(58, availH * 0.14));
      const footH = 30;
      const boardPad = 10;

      const cell = Math.max(
        14,
        Math.floor(Math.min(
          (availW - boardPad * 2) / diff.cols,
          (availH - hudH - footH - boardPad * 2) / diff.rows
        ))
      );

      const boardW = cell * diff.cols;
      const boardH = cell * diff.rows;
      const lcdW = Math.max(boardW + boardPad * 2, 310);
      const lcdH = hudH + boardH + footH + boardPad * 2;
      const bezelW = lcdW + bezelPadX * 2;
      const bezelH = lcdH + bezelPadTop + bezelPadBot;
      const bezelX = Math.floor((W - bezelW) / 2);
      const bezelY = Math.floor((H - bezelH) / 2);
      const lcdX = bezelX + bezelPadX;
      const lcdY = bezelY + bezelPadTop;
      const boardX = lcdX + Math.floor((lcdW - boardW) / 2);
      const boardY = lcdY + hudH + boardPad;

      const faceSize = Math.min(34, Math.floor(hudH - 12));
      L = {
        bezelX, bezelY, bezelW, bezelH,
        lcdX, lcdY, lcdW, lcdH,
        hudH, footH, boardX, boardY, boardW, boardH, cell,
        faceRect: {
          x: Math.floor(lcdX + lcdW / 2 - faceSize / 2),
          y: Math.floor(lcdY + (hudH - faceSize) / 2),
          w: faceSize,
          h: faceSize,
        },
        diffRects: [],
        modeRect: { x: 0, y: 0, w: 0, h: 0 },
        retryRect: null,
      };

      // Bottom LCD toolbar buttons: 3 difficulties + dig/flag toggle
      const footY = lcdY + lcdH - footH + 4;
      const btnH = footH - 8;
      let bx = lcdX + 10;
      for (let i = 0; i < DIFFS.length; i++) {
        const bw = 54;
        L.diffRects.push({ x: bx, y: footY, w: bw, h: btnH, idx: i });
        bx += bw + 6;
      }
      const mw = 84;
      L.modeRect = { x: lcdX + lcdW - mw - 10, y: footY, w: mw, h: btnH };
    }

    function initGame(newDiffIdx = diffIdx) {
      diffIdx = newDiffIdx;
      diff = DIFFS[diffIdx];
      grid = Array.from({ length: diff.rows }, () =>
        Array.from({ length: diff.cols }, () => ({
          mine: false, open: false, flag: false, adj: 0, anim: 0, hit: false,
        }))
      );
      state = 'ready';
      flagsPlaced = 0;
      revealedCount = 0;
      elapsed = 0;
      pressing = false;
      chordPreview = [];
      particles = [];
      shake = 0;
      cursor = { r: Math.floor(diff.rows / 2), c: Math.floor(diff.cols / 2), active: false };
      computeLayout();
      ctx.reportState('playing');
      updateHud();
    }

    function inBounds(r, c) {
      return r >= 0 && r < diff.rows && c >= 0 && c < diff.cols;
    }

    function neighbors(r, c) {
      const out = [];
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (dr === 0 && dc === 0) continue;
          const nr = r + dr, nc = c + dc;
          if (inBounds(nr, nc)) out.push([nr, nc]);
        }
      }
      return out;
    }

    function placeMines(safeR, safeC) {
      const candidates = [];
      const fallback = [];
      for (let r = 0; r < diff.rows; r++) {
        for (let c = 0; c < diff.cols; c++) {
          const d = Math.max(Math.abs(r - safeR), Math.abs(c - safeC));
          if (d > 1) candidates.push([r, c]);
          else if (d === 1) fallback.push([r, c]);
        }
      }
      // Fisher-Yates shuffle
      for (let i = candidates.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
      }
      const pool = candidates.concat(fallback);
      for (let i = 0; i < diff.mines && i < pool.length; i++) {
        const [r, c] = pool[i];
        grid[r][c].mine = true;
      }
      for (let r = 0; r < diff.rows; r++) {
        for (let c = 0; c < diff.cols; c++) {
          if (grid[r][c].mine) continue;
          let count = 0;
          for (const [nr, nc] of neighbors(r, c)) {
            if (grid[nr][nc].mine) count++;
          }
          grid[r][c].adj = count;
        }
      }
    }

    function spawnBurst(r, c, count, dark = true) {
      const cx = L.boardX + (c + 0.5) * L.cell;
      const cy = L.boardY + (r + 0.5) * L.cell;
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 28 + Math.random() * 88;
        particles.push({
          x: cx, y: cy,
          vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 16,
          size: 2 + Math.floor(Math.random() * 3),
          life: 0.35 + Math.random() * 0.35,
          maxLife: 0.7,
          color: dark ? C_DARK : C_MID,
        });
      }
    }

    function updateHud() {
      const rem = diff.mines - flagsPlaced;
      const totalSafe = diff.rows * diff.cols - diff.mines;
      const pct = Math.floor((revealedCount / totalSafe) * 100);
      ctx.setHudInfo(`${diff.name} ${diff.cols}×${diff.rows} · 剩雷 ${rem} · ${pct}% · ${Math.floor(elapsed)}s`);
    }

    function revealCell(r, c) {
      if (state === 'won' || state === 'lost' || !inBounds(r, c)) return;
      const cell = grid[r][c];
      if (cell.flag) return;

      if (state === 'ready') {
        placeMines(r, c);
        state = 'playing';
      }

      if (cell.open) {
        chordCell(r, c);
        return;
      }

      if (cell.mine) {
        cell.open = true;
        cell.hit = true;
        triggerLose(r, c);
        return;
      }

      // BFS flood reveal with staggered ripple animation
      const queue = [[r, c, 0]];
      const visited = new Set([`${r},${c}`]);
      let openedNow = 0;

      while (queue.length) {
        const [cr, cc, distStep] = queue.shift();
        const cur = grid[cr][cc];
        if (cur.open || cur.flag || cur.mine) continue;
        cur.open = true;
        cur.anim = Math.max(0.01, 1 - Math.min(0.65, distStep * 0.08));
        revealedCount++;
        openedNow++;
        if (cur.adj === 0) {
          for (const [nr, nc] of neighbors(cr, cc)) {
            const key = `${nr},${nc}`;
            if (!visited.has(key) && !grid[nr][nc].open && !grid[nr][nc].flag) {
              visited.add(key);
              queue.push([nr, nc, distStep + 1]);
            }
          }
        }
      }

      if (openedNow > 1) {
        ctx.audio.playTone(520, 0.05, 'square', 0.16, 780);
        spawnBurst(r, c, Math.min(10, 3 + Math.floor(openedNow / 4)), false);
      } else {
        ctx.audio.sfx('click', 'retro');
      }

      checkWin();
      updateHud();
    }

    function chordCell(r, c) {
      const cell = grid[r][c];
      if (!cell.open || cell.adj <= 0) return;
      const nbs = neighbors(r, c);
      let flags = 0;
      for (const [nr, nc] of nbs) if (grid[nr][nc].flag) flags++;
      if (flags !== cell.adj) {
        ctx.audio.playTone(220, 0.04, 'square', 0.12);
        return;
      }
      let hitMine = null;
      let anyOpened = false;
      for (const [nr, nc] of nbs) {
        const nb = grid[nr][nc];
        if (!nb.open && !nb.flag) {
          if (nb.mine) {
            nb.open = true;
            nb.hit = true;
            hitMine = [nr, nc];
          } else {
            revealCell(nr, nc);
            anyOpened = true;
          }
        }
      }
      if (hitMine) {
        triggerLose(hitMine[0], hitMine[1]);
      } else if (anyOpened) {
        ctx.audio.sfx('score', 'lcd');
      }
    }

    function toggleFlag(r, c) {
      if (state === 'won' || state === 'lost' || !inBounds(r, c)) return;
      const cell = grid[r][c];
      if (cell.open) return;
      cell.flag = !cell.flag;
      flagsPlaced += cell.flag ? 1 : -1;
      ctx.audio.playTone(cell.flag ? 740 : 420, 0.045, 'square', 0.16, cell.flag ? 920 : 300);
      spawnBurst(r, c, 4, true);
      updateHud();
    }

    function checkWin() {
      const totalSafe = diff.rows * diff.cols - diff.mines;
      if (revealedCount >= totalSafe) {
        state = 'won';
        for (let r = 0; r < diff.rows; r++) {
          for (let c = 0; c < diff.cols; c++) {
            if (grid[r][c].mine && !grid[r][c].flag) {
              grid[r][c].flag = true;
              flagsPlaced++;
            }
          }
        }
        const timeBonus = Math.max(0, 480 - Math.floor(elapsed)) * diff.mult;
        const score = diff.base + timeBonus;
        ctx.reportScore(score);
        ctx.reportState('won');
        ctx.audio.sfx('win', 'retro');
        spawnBurst(Math.floor(diff.rows / 2), Math.floor(diff.cols / 2), 24, true);
      }
    }

    function triggerLose(r, c) {
      state = 'lost';
      shake = 0.45;
      for (let rr = 0; rr < diff.rows; rr++) {
        for (let cc = 0; cc < diff.cols; cc++) {
          if (grid[rr][cc].mine && !grid[rr][cc].flag) grid[rr][cc].open = true;
        }
      }
      ctx.reportState('gameover');
      ctx.audio.sfx('explosion', 'retro');
      spawnBurst(r, c, 26, true);
      updateHud();
    }

    // ---- Pixel Drawing Helpers ----
    function drawBitmap(bits, cx, cy, size, color) {
      const rows = bits.length;
      const cols = bits[0].length;
      const px = Math.max(1, Math.floor(size / Math.max(rows, cols)));
      const ox = Math.floor(cx - (cols * px) / 2);
      const oy = Math.floor(cy - (rows * px) / 2);
      g.fillStyle = color;
      for (let r = 0; r < rows; r++) {
        const line = bits[r];
        for (let c = 0; c < cols; c++) {
          if (line[c] === '1') g.fillRect(ox + c * px, oy + r * px, px, px);
        }
      }
    }

    function draw7SegDigit(val, x, y, w, h, ghost = false) {
      const t = Math.max(2, Math.floor(w * 0.22));
      const midY = y + Math.floor(h / 2) - Math.floor(t / 2);
      const segs = [
        [x + t, y, w - t * 2, t],                       // a
        [x + w - t, y + t, t, Math.floor(h / 2) - t],   // b
        [x + w - t, midY + t, t, h - (midY - y) - t * 2], // c
        [x + t, y + h - t, w - t * 2, t],               // d
        [x, midY + t, t, h - (midY - y) - t * 2],       // e
        [x, y + t, t, Math.floor(h / 2) - t],           // f
        [x + t, midY, w - t * 2, t],                    // g
      ];
      const mask = val === '-' ? 0b0000001 : (SEG7[val] ?? 0);
      for (let i = 0; i < 7; i++) {
        const lit = (mask >> (6 - i)) & 1;
        if (lit) {
          g.fillStyle = C_DARK;
          g.fillRect(...segs[i]);
        } else if (ghost) {
          g.fillStyle = 'rgba(15, 56, 15, 0.14)';
          g.fillRect(...segs[i]);
        }
      }
    }

    function drawCounter(num, x, y, h) {
      const clamped = ctx.utils.clamp(Math.floor(num), -99, 999);
      const str = clamped < 0
        ? '-' + String(Math.abs(clamped)).padStart(2, '0')
        : String(clamped).padStart(3, '0');
      const dw = Math.floor(h * 0.56);
      const gap = 4;
      const boxW = dw * 3 + gap * 4;
      // Recessed LCD counter box
      g.fillStyle = C_LIGHT;
      g.fillRect(x, y, boxW, h + 8);
      g.strokeStyle = C_DARK;
      g.lineWidth = 2;
      g.strokeRect(x + 1, y + 1, boxW - 2, h + 6);
      for (let i = 0; i < 3; i++) {
        const ch = str[i] === '-' ? '-' : Number(str[i]);
        draw7SegDigit(ch, x + gap + i * (dw + gap), y + 4, dw, h, true);
      }
    }

    function drawSmiley(rect) {
      const { x, y, w, h } = rect;
      g.fillStyle = C_LIGHT;
      g.fillRect(x, y, w, h);
      g.strokeStyle = C_DARK;
      g.lineWidth = 2;
      g.strokeRect(x + 1, y + 1, w - 2, h - 2);
      // Inner bevel
      g.fillStyle = C_BG;
      g.fillRect(x + 2, y + 2, w - 4, 2);
      g.fillRect(x + 2, y + 2, 2, h - 4);

      const cx = x + w / 2, cy = y + h / 2;
      const r = Math.floor(w * 0.34);
      g.strokeStyle = C_DARK;
      g.lineWidth = 2;
      g.beginPath();
      g.arc(cx, cy, r, 0, Math.PI * 2);
      g.stroke();

      g.fillStyle = C_DARK;
      if (state === 'lost') {
        // X eyes
        for (const s of [-1, 1]) {
          const ex = cx + s * r * 0.36, ey = cy - r * 0.2;
          g.fillRect(ex - 2, ey - 2, 2, 2);
          g.fillRect(ex + 1, ey - 2, 2, 2);
          g.fillRect(ex - 1, ey, 3, 2);
          g.fillRect(ex - 2, ey + 2, 2, 2);
          g.fillRect(ex + 1, ey + 2, 2, 2);
        }
        g.beginPath();
        g.arc(cx, cy + r * 0.55, r * 0.36, Math.PI * 1.15, Math.PI * 1.85);
        g.stroke();
      } else if (state === 'won') {
        // Pixel sunglasses
        g.fillRect(cx - r * 0.72, cy - r * 0.35, r * 1.44, 3);
        g.fillRect(cx - r * 0.62, cy - r * 0.25, r * 0.5, r * 0.36);
        g.fillRect(cx + r * 0.12, cy - r * 0.25, r * 0.5, r * 0.36);
        g.beginPath();
        g.arc(cx, cy + r * 0.1, r * 0.45, 0.15 * Math.PI, 0.85 * Math.PI);
        g.stroke();
      } else if (pressing) {
        g.fillRect(cx - r * 0.42, cy - r * 0.3, 3, 3);
        g.fillRect(cx + r * 0.18, cy - r * 0.3, 3, 3);
        g.beginPath();
        g.arc(cx, cy + r * 0.28, r * 0.22, 0, Math.PI * 2);
        g.stroke();
      } else {
        g.fillRect(cx - r * 0.42, cy - r * 0.3, 3, 3);
        g.fillRect(cx + r * 0.18, cy - r * 0.3, 3, 3);
        g.beginPath();
        g.arc(cx, cy + r * 0.08, r * 0.42, 0.15 * Math.PI, 0.85 * Math.PI);
        g.stroke();
      }
    }

    function drawHandheldShell() {
      // Classic 1989 matte grey-beige DMG plastic tabletop backdrop
      const bgGrad = g.createLinearGradient(0, 0, 0, H);
      bgGrad.addColorStop(0, '#d7d5cb');
      bgGrad.addColorStop(1, '#bbb8ac');
      g.fillStyle = bgGrad;
      g.fillRect(0, 0, W, H);

      // Subtle plastic grain lines
      g.fillStyle = 'rgba(0,0,0,0.03)';
      for (let y = 0; y < H; y += 6) g.fillRect(0, y, W, 1);

      // Outer dark grey LCD bezel lens (DMG iconic rounded bottom-right corner)
      const { bezelX: bx, bezelY: by, bezelW: bw, bezelH: bh } = L;
      g.save();
      g.shadowColor = 'rgba(0,0,0,0.28)';
      g.shadowBlur = 18;
      g.shadowOffsetY = 6;
      g.fillStyle = '#5c6066';
      g.beginPath();
      g.roundRect(bx, by, bw, bh, [14, 14, 38, 14]);
      g.fill();
      g.restore();

      // Inner bezel highlight border
      g.strokeStyle = '#757a82';
      g.lineWidth = 2;
      g.beginPath();
      g.roundRect(bx + 2, by + 2, bw - 4, bh - 4, [12, 12, 36, 12]);
      g.stroke();

      // Iconic magenta & navy top stripes on bezel
      const stripeY = by + 13;
      const textX = bx + bw * 0.5;
      g.fillStyle = '#7c2b59';
      g.fillRect(bx + 18, stripeY - 3, bw * 0.22, 2);
      g.fillRect(bx + bw - 18 - bw * 0.22, stripeY - 3, bw * 0.22, 2);
      g.fillStyle = '#253263';
      g.fillRect(bx + 18, stripeY + 2, bw * 0.22, 2);
      g.fillRect(bx + bw - 18 - bw * 0.22, stripeY + 2, bw * 0.22, 2);

      g.fillStyle = '#d4d6d9';
      g.font = 'bold 10px monospace';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('DOT MATRIX · POCKET SWEEPER 1989', textX, stripeY);

      // Battery LED indicator on left bezel
      const ledX = bx + (L.lcdX - bx) * 0.5;
      const ledY = L.lcdY + 52;
      const ledGlow = g.createRadialGradient(ledX, ledY, 1, ledX, ledY, 9);
      ledGlow.addColorStop(0, '#ff4d4d');
      ledGlow.addColorStop(0.5, 'rgba(220,38,38,0.45)');
      ledGlow.addColorStop(1, 'rgba(220,38,38,0)');
      g.fillStyle = ledGlow;
      g.beginPath();
      g.arc(ledX, ledY, 9, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#ef4444';
      g.beginPath();
      g.arc(ledX, ledY, 3.5, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#c5c7cc';
      g.font = 'bold 7px monospace';
      g.fillText('BATT', ledX, ledY + 13);

      // Bottom embossed logo
      g.fillStyle = '#b4b8bf';
      g.font = 'italic bold 12px monospace';
      g.textAlign = 'left';
      g.fillText('GAME POCKET · 掌机扫雷', L.lcdX, L.lcdY + L.lcdH + 17);
      g.textAlign = 'right';
      g.font = '10px monospace';
      g.fillText('左键翻开/扫格 · 右键插旗 · R重开', L.lcdX + L.lcdW, L.lcdY + L.lcdH + 17);
    }

    function drawLCD() {
      const { lcdX, lcdY, lcdW, lcdH, boardX, boardY, boardW, boardH, cell } = L;

      // Recessed LCD glass clip
      g.save();
      g.beginPath();
      g.rect(lcdX, lcdY, lcdW, lcdH);
      g.clip();

      // Use built-in GameBoy LCD style renderer inside screen
      g.save();
      g.translate(lcdX, lcdY);
      ctx.styles.drawGameBoyLCD(g, lcdW, lcdH);
      g.restore();

      // Inner screen cast shadow from top-left bezel lip
      g.fillStyle = 'rgba(15, 56, 15, 0.22)';
      g.fillRect(lcdX, lcdY, lcdW, 4);
      g.fillRect(lcdX, lcdY, 4, lcdH);

      // Top HUD bar inside LCD
      const segH = Math.min(26, L.hudH - 18);
      const segY = lcdY + Math.floor((L.hudH - segH - 8) / 2);
      drawCounter(diff.mines - flagsPlaced, lcdX + 10, segY, segH);
      drawCounter(Math.floor(elapsed), lcdX + lcdW - (Math.floor(segH * 0.56) * 3 + 16) - 10, segY, segH);
      drawSmiley(L.faceRect);

      // Divider line
      g.fillStyle = C_DARK;
      g.fillRect(lcdX + 8, lcdY + L.hudH - 2, lcdW - 16, 2);

      // Board outer frame
      g.strokeStyle = C_DARK;
      g.lineWidth = 2;
      g.strokeRect(boardX - 2, boardY - 2, boardW + 4, boardH + 4);

      const chordSet = new Set(chordPreview.map(([r, c]) => `${r},${c}`));

      // Draw cells
      for (let r = 0; r < diff.rows; r++) {
        for (let c = 0; c < diff.cols; c++) {
          const tile = grid[r][c];
          const x = boardX + c * cell;
          const y = boardY + r * cell;
          const isHover = (hover.r === r && hover.c === c) || (cursor.active && cursor.r === r && cursor.c === c);
          const isChord = chordSet.has(`${r},${c}`);

          if (tile.open) {
            if (tile.hit) {
              g.fillStyle = Math.floor(blinkT * 6) % 2 === 0 ? C_DARK : C_MID;
              g.fillRect(x, y, cell, cell);
            } else {
              g.fillStyle = C_BG;
              g.fillRect(x, y, cell, cell);
            }
            // Subtle dot grid border for opened tile
            g.strokeStyle = 'rgba(48, 98, 48, 0.32)';
            g.lineWidth = 1;
            g.strokeRect(x + 0.5, y + 0.5, cell - 1, cell - 1);

            // Ripple flash on freshly revealed tiles
            if (tile.anim > 0) {
              g.fillStyle = `rgba(15, 56, 15, ${(tile.anim * 0.35).toFixed(2)})`;
              g.fillRect(x + 1, y + 1, cell - 2, cell - 2);
            }

            if (tile.mine) {
              drawBitmap(MINE_BITS, x + cell / 2, y + cell / 2, cell * 0.72, tile.hit ? C_BG : C_DARK);
            } else if (tile.adj > 0) {
              const col = tile.adj === 1 ? C_MID : C_DARK;
              drawBitmap(NUM_BITS[tile.adj], x + cell / 2, y + cell / 2, cell * 0.64, col);
              // Extra underline indicator for high numbers (4+) for instant LCD readability
              if (tile.adj >= 4) {
                g.fillStyle = C_DARK;
                g.fillRect(x + 4, y + cell - 3, cell - 8, 1);
              }
            }
          } else {
            // Unrevealed raised LCD block
            const dep = (pressing && isHover && !tile.flag) || isChord;
            g.fillStyle = dep ? C_BG : (isHover ? '#92b40f' : C_LIGHT);
            g.fillRect(x, y, cell, cell);

            if (!dep) {
              // Top-left bright highlight
              g.fillStyle = C_BG;
              g.fillRect(x, y, cell - 1, 2);
              g.fillRect(x, y, 2, cell - 1);
              // Bottom-right dark shadow
              g.fillStyle = C_MID;
              g.fillRect(x + 1, y + cell - 2, cell - 1, 2);
              g.fillRect(x + cell - 2, y + 1, 2, cell - 1);
              // Subtle dither dot in center when unflagged
              if (!tile.flag && cell >= 18) {
                g.fillStyle = 'rgba(15, 56, 15, 0.16)';
                g.fillRect(x + Math.floor(cell / 2) - 1, y + Math.floor(cell / 2) - 1, 2, 2);
              }
            } else {
              g.strokeStyle = C_MID;
              g.lineWidth = 1;
              g.strokeRect(x + 0.5, y + 0.5, cell - 1, cell - 1);
            }

            if (tile.flag) {
              drawBitmap(FLAG_BITS, x + cell / 2, y + cell / 2, cell * 0.68, C_DARK);
              // Wrong flag X on game over
              if (state === 'lost' && !tile.mine) {
                g.strokeStyle = C_DARK;
                g.lineWidth = 2;
                g.beginPath();
                g.moveTo(x + 3, y + 3);
                g.lineTo(x + cell - 3, y + cell - 3);
                g.moveTo(x + cell - 3, y + 3);
                g.lineTo(x + 3, y + cell - 3);
                g.stroke();
              }
            }
          }

          if (isHover && state !== 'won' && state !== 'lost') {
            g.strokeStyle = C_DARK;
            g.lineWidth = 2;
            g.strokeRect(x + 1, y + 1, cell - 2, cell - 2);
          }
        }
      }

      // Bottom LCD toolbar: Difficulty tabs + Dig/Flag toggle
      g.font = 'bold 11px monospace';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      for (const b of L.diffRects) {
        const active = b.idx === diffIdx;
        g.fillStyle = active ? C_DARK : C_LIGHT;
        g.fillRect(b.x, b.y, b.w, b.h);
        g.strokeStyle = C_DARK;
        g.lineWidth = 1.5;
        g.strokeRect(b.x + 0.5, b.y + 0.5, b.w - 1, b.h - 1);
        g.fillStyle = active ? C_BG : C_DARK;
        g.fillText(DIFFS[b.idx].name, b.x + b.w / 2, b.y + b.h / 2 + 0.5);
      }

      const mr = L.modeRect;
      g.fillStyle = flagMode ? C_DARK : C_LIGHT;
      g.fillRect(mr.x, mr.y, mr.w, mr.h);
      g.strokeStyle = C_DARK;
      g.lineWidth = 1.5;
      g.strokeRect(mr.x + 0.5, mr.y + 0.5, mr.w - 1, mr.h - 1);
      g.fillStyle = flagMode ? C_BG : C_DARK;
      g.fillText(flagMode ? '模式: 插旗' : '模式: 扫雷', mr.x + mr.w / 2, mr.y + mr.h / 2 + 0.5);

      // Particles
      for (const p of particles) {
        g.globalAlpha = Math.max(0, p.life / p.maxLife);
        g.fillStyle = p.color;
        g.fillRect(Math.floor(p.x), Math.floor(p.y), p.size, p.size);
      }
      g.globalAlpha = 1;

      // End-of-game crisp LCD modal banner
      if (state === 'won' || state === 'lost') {
        const bw = Math.min(boardW - 12, 236);
        const bh = 86;
        const bx = Math.floor(boardX + (boardW - bw) / 2);
        const by = Math.floor(boardY + (boardH - bh) / 2);
        g.fillStyle = C_BG;
        g.fillRect(bx, by, bw, bh);
        g.strokeStyle = C_DARK;
        g.lineWidth = 3;
        g.strokeRect(bx + 1.5, by + 1.5, bw - 3, bh - 3);
        g.strokeStyle = C_MID;
        g.lineWidth = 1;
        g.strokeRect(bx + 5, by + 5, bw - 10, bh - 10);

        g.fillStyle = C_DARK;
        g.font = 'bold 16px monospace';
        g.textAlign = 'center';
        g.fillText(state === 'won' ? '★ 扫雷成功 ★' : '× 触发地雷 ×', bx + bw / 2, by + 24);
        g.font = 'bold 11px monospace';
        const sub = state === 'won'
          ? `用时 ${Math.floor(elapsed)} 秒 · 难度 ${diff.name}`
          : `已安全排开 ${revealedCount} 格`;
        g.fillText(sub, bx + bw / 2, by + 44);

        const rw = 104, rh = 22;
        const rx = Math.floor(bx + (bw - rw) / 2);
        const ry = by + bh - rh - 10;
        L.retryRect = { x: rx, y: ry, w: rw, h: rh };
        g.fillStyle = C_DARK;
        g.fillRect(rx, ry, rw, rh);
        g.fillStyle = C_BG;
        g.font = 'bold 12px monospace';
        g.fillText('再来一局 [R]', rx + rw / 2, ry + rh / 2 + 0.5);
      } else {
        L.retryRect = null;
      }

      g.restore();
    }

    function render() {
      g.save();
      if (shake > 0) {
        const mag = shake * 8;
        g.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
      }
      drawHandheldShell();
      drawLCD();
      g.restore();
    }

    // ---- Input Handling ----
    function hitRect(px, py, r) {
      return r && px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
    }

    function pointToCell(px, py) {
      const c = Math.floor((px - L.boardX) / L.cell);
      const r = Math.floor((py - L.boardY) / L.cell);
      return inBounds(r, c) ? { r, c } : { r: -1, c: -1 };
    }

    function getPointer(e) {
      const rect = canvas.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    }

    function onMouseMove(e) {
      const { x, y } = getPointer(e);
      hover = pointToCell(x, y);
      cursor.active = false;
      const overBtn =
        hitRect(x, y, L.faceRect) ||
        hitRect(x, y, L.modeRect) ||
        hitRect(x, y, L.retryRect) ||
        L.diffRects.some((b) => hitRect(x, y, b)) ||
        hover.r >= 0;
      canvas.style.cursor = overBtn ? 'pointer' : 'default';

      if (pressing && hover.r >= 0) {
        const cell = grid[hover.r][hover.c];
        chordPreview = cell.open && cell.adj > 0
          ? neighbors(hover.r, hover.c).filter(([nr, nc]) => !grid[nr][nc].open && !grid[nr][nc].flag)
          : [];
      } else {
        chordPreview = [];
      }
    }

    function onMouseDown(e) {
      const { x, y } = getPointer(e);
      if (e.button === 2) {
        const cell = pointToCell(x, y);
        if (cell.r >= 0) toggleFlag(cell.r, cell.c);
        return;
      }
      if (e.button !== 0) return;

      if (hitRect(x, y, L.faceRect) || hitRect(x, y, L.retryRect)) {
        ctx.audio.sfx('click', 'retro');
        initGame(diffIdx);
        return;
      }
      for (const b of L.diffRects) {
        if (hitRect(x, y, b)) {
          ctx.audio.sfx('click', 'retro');
          initGame(b.idx);
          return;
        }
      }
      if (hitRect(x, y, L.modeRect)) {
        flagMode = !flagMode;
        ctx.audio.sfx('click', 'retro');
        return;
      }

      const pos = pointToCell(x, y);
      if (pos.r >= 0) {
        pressing = true;
        hover = pos;
        const cell = grid[pos.r][pos.c];
        if (cell.open && cell.adj > 0) {
          chordPreview = neighbors(pos.r, pos.c).filter(([nr, nc]) => !grid[nr][nc].open && !grid[nr][nc].flag);
        }
      }
    }

    function onMouseUp(e) {
      if (e.button !== 0 || !pressing) return;
      pressing = false;
      chordPreview = [];
      const { x, y } = getPointer(e);
      const pos = pointToCell(x, y);
      if (pos.r >= 0) {
        if (flagMode && !grid[pos.r][pos.c].open) toggleFlag(pos.r, pos.c);
        else revealCell(pos.r, pos.c);
      }
    }

    function onContextMenu(e) {
      e.preventDefault();
    }

    canvas.addEventListener('mousemove', onMouseMove);
    canvas.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    canvas.addEventListener('contextmenu', onContextMenu);
    ctx.addCleanup(() => {
      canvas.removeEventListener('mousemove', onMouseMove);
      canvas.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      canvas.removeEventListener('contextmenu', onContextMenu);
    });

    ctx.onKey((e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
        e.preventDefault();
      }
      if (e.key === 'r' || e.key === 'R') {
        initGame(diffIdx);
        return;
      }
      if (e.key === '1' || e.key === '2' || e.key === '3') {
        initGame(Number(e.key) - 1);
        return;
      }
      if (e.key === 'ArrowUp' || e.key === 'w') {
        cursor.active = true;
        cursor.r = (cursor.r - 1 + diff.rows) % diff.rows;
      } else if (e.key === 'ArrowDown' || e.key === 's') {
        cursor.active = true;
        cursor.r = (cursor.r + 1) % diff.rows;
      } else if (e.key === 'ArrowLeft' || e.key === 'a') {
        cursor.active = true;
        cursor.c = (cursor.c - 1 + diff.cols) % diff.cols;
      } else if (e.key === 'ArrowRight' || e.key === 'd') {
        cursor.active = true;
        cursor.c = (cursor.c + 1) % diff.cols;
      } else if (e.key === ' ' || e.key === 'Enter') {
        if (state === 'won' || state === 'lost') initGame(diffIdx);
        else if (cursor.active) revealCell(cursor.r, cursor.c);
      } else if (e.key === 'f' || e.key === 'F') {
        const tgt = hover.r >= 0 ? hover : (cursor.active ? cursor : null);
        if (tgt) toggleFlag(tgt.r, tgt.c);
      }
    });

    ctx.onResize(() => {
      const s = view.resize();
      W = s.w;
      H = s.h;
      computeLayout();
    });

    let lastSec = -1;
    ctx.raf((dt) => {
      blinkT += dt;
      if (state === 'playing') {
        elapsed = Math.min(999, elapsed + dt);
        const sec = Math.floor(elapsed);
        if (sec !== lastSec) {
          lastSec = sec;
          updateHud();
        }
      }
      if (shake > 0) shake = Math.max(0, shake - dt * 1.4);

      for (let r = 0; r < diff.rows; r++) {
        for (let c = 0; c < diff.cols; c++) {
          if (grid[r][c].anim > 0) {
            grid[r][c].anim = Math.max(0, grid[r][c].anim - dt * 4.5);
          }
        }
      }
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 210 * dt;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }

      render();
    });

    initGame(0);

    return {
      restart() { initGame(diffIdx); },
      destroy() {},
    };
  },
};
