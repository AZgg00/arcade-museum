// p028 - 双人黑金四子连珠 (2P Art Deco Connect 4)
// Visual Style: 装饰艺术黑金爵士 (古典与桌游 / 1920s Art Deco Black & Gold Jazz Lounge)
// Palette: ['#121218', '#eab308', '#e11d48']

export default {
  id: 'p028',
  mount(container, ctx) {
    const { clamp, lerp, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;

    const COLS = 7;
    const ROWS = 6;
    const TARGET_WINS = 3; // 五局三胜 (BO5)
    const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];

    const PAL = {
      bgDeep: '#09090e',
      bgMain: '#121218',
      bgPanel: '#171722',
      rackDark: '#14141e',
      rackMid: '#1f1f2e',
      goldBright: '#fef08a',
      gold: '#eab308',
      goldMid: '#ca8a04',
      goldDark: '#714b08',
      rubyBright: '#fda4af',
      ruby: '#e11d48',
      rubyMid: '#be123c',
      rubyDark: '#6b0b24',
      ivory: '#faf5e8',
      muted: '#94a3b8',
    };

    // Match (BO5) & Round State
    let board = [];
    let p1Wins = 0;
    let p2Wins = 0;
    let roundNum = 1;
    let roundStarter = 1;
    let turn = 1; // 1 = Gold (P1), 2 = Ruby (P2)
    let phase = 'playing'; // 'playing' | 'roundover' | 'matchover'
    let roundWinner = 0; // 0 draw, 1 P1, 2 P2
    let winCells = []; // [{ r, c }]
    let winSegments = []; // [{ r1, c1, r2, c2 }]
    let lastMove = null;
    let moveCount = 0;
    let overlayGuard = 0;

    // Cursors & falling token physics
    const colCursor = { 1: 3, 2: 3 };
    let visualCursorX = 0;
    let falling = null; // { col, targetRow, player, y, targetY, vy, bounces, scaleX, scaleY }
    let fullColFlash = { col: -1, timer: 0 };

    // Visual juice
    let elapsed = 0;
    let shakeTime = 0;
    let shakeMag = 0;
    let hitStop = 0;
    let winAnimTime = 0;
    let dustMotes = [];
    let particles = [];
    let rings = [];
    let callouts = [];

    // Cached offscreen Art Deco rack front mask (for authentic drop-behind-frame depth)
    let rackMaskCanvas = null;
    let rackMaskDirty = true;

    // Layout & buttons
    const layout = {
      rackX: 0, rackY: 0, rackW: 0, rackH: 0,
      cell: 60, padX: 16, padY: 16, holeR: 23,
      hoverY: 0,
      headerH: 74, footerH: 48,
    };
    const buttons = {
      action: { x: 0, y: 0, w: 0, h: 0 },
      reset: { x: 0, y: 0, w: 0, h: 0 },
    };
    let hoveredBtn = null;

    function initDustMotes() {
      dustMotes = [];
      for (let i = 0; i < 36; i++) {
        dustMotes.push({
          x: Math.random() * W,
          y: Math.random() * H,
          r: 0.9 + Math.random() * 1.9,
          vx: (Math.random() - 0.5) * 10,
          vy: -5 - Math.random() * 12,
          phase: Math.random() * Math.PI * 2,
          alpha: 0.14 + Math.random() * 0.28,
        });
      }
    }

    function cellCenter(r, col) {
      return {
        x: layout.rackX + layout.padX + (col + 0.5) * layout.cell,
        y: layout.rackY + layout.padY + (r + 0.5) * layout.cell,
      };
    }

    function lowestOpenRow(col) {
      if (col < 0 || col >= COLS) return -1;
      for (let r = ROWS - 1; r >= 0; r--) {
        if (board[r][col] === 0) return r;
      }
      return -1;
    }

    function updateHud() {
      const scoreText = `BO5 五局三胜  P1鎏金 ${p1Wins} : ${p2Wins} P2绯红`;
      if (phase === 'matchover') {
        const champ = p1Wins >= TARGET_WINS ? 'P1 鎏金夺冠!' : 'P2 绯红夺冠!';
        ctx.setHudInfo(`${champ} · ${scoreText}`);
      } else if (phase === 'roundover') {
        const res = roundWinner === 0 ? '本局平局' : (roundWinner === 1 ? 'P1 鎏金胜出本局' : 'P2 绯红胜出本局');
        ctx.setHudInfo(`第${roundNum}局 ${res} · ${scoreText}`);
      } else {
        const who = turn === 1 ? 'P1 鎏金回合' : 'P2 绯红回合';
        ctx.setHudInfo(`第${roundNum}局 · ${who} · ${scoreText}`);
      }
      ctx.reportScore(Math.max(p1Wins, p2Wins));
    }

    function startRound(keepStarter = false) {
      board = Array.from({ length: ROWS }, () => Array(COLS).fill(0));
      if (!keepStarter) {
        roundStarter = (roundNum % 2 === 1) ? 1 : 2;
      }
      turn = roundStarter;
      phase = 'playing';
      roundWinner = 0;
      winCells = [];
      winSegments = [];
      lastMove = null;
      moveCount = 0;
      falling = null;
      overlayGuard = 0;
      winAnimTime = 0;
      colCursor[1] = 3;
      colCursor[2] = 3;
      visualCursorX = cellCenter(0, 3).x;
      addCallout(
        `第 ${roundNum} 局 · ${turn === 1 ? 'P1 鎏金先手' : 'P2 绯红先手'}`,
        W * 0.5,
        layout.rackY + layout.rackH * 0.45,
        turn === 1 ? PAL.goldBright : PAL.rubyBright,
        22
      );
      ctx.reportState('playing');
      updateHud();
    }

    function resetMatch() {
      p1Wins = 0;
      p2Wins = 0;
      roundNum = 1;
      roundStarter = 1;
      particles = [];
      rings = [];
      callouts = [];
      startRound(true);
    }

    function spawnSparks(x, y, color, count = 14, speed = 150) {
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
        const spd = speed * (0.4 + Math.random() * 0.8);
        particles.push({
          x, y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 35,
          r: 1.8 + Math.random() * 2.8,
          color,
          life: 0,
          maxLife: 0.4 + Math.random() * 0.35,
          gravity: 280,
          diamond: true,
        });
      }
    }

    function spawnRing(x, y, color, maxR) {
      rings.push({ x, y, color, r: maxR * 0.25, maxR, life: 0, maxLife: 0.45 });
    }

    function addCallout(text, x, y, color = PAL.goldBright, size = 20) {
      callouts.push({ text, x, y, color, size, life: 0, maxLife: 1.35 });
    }

    function spawnJazzConfetti(player) {
      const palette = player === 1
        ? [PAL.goldBright, PAL.gold, PAL.ivory, '#f59e0b']
        : [PAL.rubyBright, PAL.ruby, PAL.goldBright, PAL.ivory];
      for (let i = 0; i < 68; i++) {
        const ang = -Math.PI * 0.5 + (Math.random() - 0.5) * Math.PI * 1.45;
        const spd = 160 + Math.random() * 300;
        particles.push({
          x: W * 0.5 + (Math.random() - 0.5) * layout.rackW * 0.6,
          y: layout.rackY + layout.rackH * 0.35,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 65,
          r: 3 + Math.random() * 3.8,
          color: palette[i % palette.length],
          life: 0,
          maxLife: 1.4 + Math.random() * 0.9,
          gravity: 250,
          confetti: true,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 11,
        });
      }
    }

    function playBounceSound(bounceIdx, player) {
      const base = player === 1 ? 520 : 440;
      const pitch = base * (1 + bounceIdx * 0.22);
      const vol = bounceIdx === 0 ? 0.34 : 0.16;
      ctx.audio.playTone(pitch, 0.065, 'triangle', vol, pitch * 0.72);
      ctx.audio.playNoise(0.03, bounceIdx === 0 ? 0.2 : 0.09, 1400, 5600);
    }

    function playJazzWinChord(isMatch) {
      // Art Deco brass / vibraphone major 9th jazz arpeggio
      const notes = isMatch
        ? [261.63, 329.63, 392.0, 493.88, 587.33, 783.99, 1046.5]
        : [329.63, 392.0, 493.88, 587.33, 783.99];
      notes.forEach((f, i) => {
        ctx.setTimeout(() => {
          ctx.audio.playTone(f, isMatch ? 0.32 : 0.24, 'triangle', 0.25);
          ctx.audio.playTone(f * 2, 0.14, 'sine', 0.09);
        }, i * 72);
      });
    }

    function checkWin(r, col, player) {
      const axes = [
        [0, 1],
        [1, 0],
        [1, 1],
        [-1, 1],
      ];
      const cellMap = new Map();
      const segs = [];

      for (const [dr, dc] of axes) {
        const line = [{ r, c: col }];
        let nr = r + dr;
        let nc = col + dc;
        while (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS && board[nr][nc] === player) {
          line.push({ r: nr, c: nc });
          nr += dr;
          nc += dc;
        }
        nr = r - dr;
        nc = col - dc;
        while (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS && board[nr][nc] === player) {
          line.unshift({ r: nr, c: nc });
          nr -= dr;
          nc -= dc;
        }
        if (line.length >= 4) {
          segs.push({
            r1: line[0].r, c1: line[0].c,
            r2: line[line.length - 1].r, c2: line[line.length - 1].c,
          });
          for (const pt of line) cellMap.set(`${pt.r},${pt.c}`, pt);
        }
      }
      return { cells: Array.from(cellMap.values()), segments: segs };
    }

    function dropInColumn(col, actor = turn) {
      if (phase !== 'playing' || falling || actor !== turn) return false;
      const targetRow = lowestOpenRow(col);
      if (targetRow < 0) {
        fullColFlash = { col, timer: 0.32 };
        shakeTime = 0.12;
        shakeMag = 3.5;
        ctx.audio.sfx('error');
        return false;
      }

      colCursor[turn] = col;
      const target = cellCenter(targetRow, col);
      visualCursorX = target.x;

      falling = {
        col,
        targetRow,
        player: turn,
        y: layout.hoverY,
        targetY: target.y,
        vy: layout.cell * 1.4,
        bounces: 0,
        scaleX: 1,
        scaleY: 1,
      };
      ctx.audio.playTone(turn === 1 ? 660 : 540, 0.06, 'sine', 0.18, turn === 1 ? 420 : 350);
      return true;
    }

    function settleFallingToken() {
      const f = falling;
      falling = null;
      board[f.targetRow][f.col] = f.player;
      lastMove = { r: f.targetRow, c: f.col, player: f.player };
      moveCount++;

      const res = checkWin(f.targetRow, f.col, f.player);
      if (res.cells.length >= 4) {
        winCells = res.cells;
        winSegments = res.segments;
        roundWinner = f.player;
        if (f.player === 1) p1Wins++;
        else p2Wins++;

        hitStop = 0.08;
        shakeTime = 0.28;
        shakeMag = 7;
        winAnimTime = 0;
        overlayGuard = 0.45;

        const isMatchWin = p1Wins >= TARGET_WINS || p2Wins >= TARGET_WINS;
        phase = isMatchWin ? 'matchover' : 'roundover';
        playJazzWinChord(isMatchWin);
        spawnJazzConfetti(f.player);

        for (const pt of winCells) {
          const p = cellCenter(pt.r, pt.c);
          spawnRing(p.x, p.y, f.player === 1 ? PAL.goldBright : PAL.rubyBright, layout.cell * 0.72);
        }
        if (isMatchWin) {
          ctx.reportState('won');
        }
        updateHud();
        return;
      }

      if (moveCount >= ROWS * COLS) {
        roundWinner = 0;
        phase = 'roundover';
        overlayGuard = 0.4;
        ctx.audio.sfx('bell');
        updateHud();
        return;
      }

      // Switch turn cleanly
      turn = 3 - f.player;
      updateHud();
    }

    // --- Layout & Offscreen Rack Mask ---
    function buildRackMask() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rw = Math.ceil(layout.rackW);
      const rh = Math.ceil(layout.rackH);
      if (!rackMaskCanvas) rackMaskCanvas = document.createElement('canvas');
      rackMaskCanvas.width = Math.max(1, Math.floor(rw * dpr));
      rackMaskCanvas.height = Math.max(1, Math.floor(rh * dpr));
      const g = rackMaskCanvas.getContext('2d');
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, rw, rh);

      // Art Deco obsidian lacquer facade
      const bodyGrad = g.createLinearGradient(0, 0, rw, rh);
      bodyGrad.addColorStop(0, '#232334');
      bodyGrad.addColorStop(0.5, '#151520');
      bodyGrad.addColorStop(1, '#0d0d15');
      g.fillStyle = bodyGrad;
      roundPathOn(g, 0, 0, rw, rh, 14);
      g.fill();

      // Subtle vertical Art Deco fluted pinstripes on facade
      g.strokeStyle = 'rgba(234, 179, 8, 0.08)';
      g.lineWidth = 1;
      for (let x = 10; x < rw; x += 10) {
        g.beginPath();
        g.moveTo(x, 6);
        g.lineTo(x, rh - 6);
        g.stroke();
      }

      // Punch out the 42 circular apertures so falling tokens appear genuinely inside!
      g.save();
      g.globalCompositeOperation = 'destination-out';
      for (let r = 0; r < ROWS; r++) {
        for (let col = 0; col < COLS; col++) {
          const cx = layout.padX + (col + 0.5) * layout.cell;
          const cy = layout.padY + (r + 0.5) * layout.cell;
          g.beginPath();
          g.arc(cx, cy, layout.holeR, 0, Math.PI * 2);
          g.fill();
        }
      }
      g.restore();

      // Draw chamfered brushed-gold rims around every aperture
      for (let r = 0; r < ROWS; r++) {
        for (let col = 0; col < COLS; col++) {
          const cx = layout.padX + (col + 0.5) * layout.cell;
          const cy = layout.padY + (r + 0.5) * layout.cell;
          const rimGrad = g.createLinearGradient(cx - layout.holeR, cy - layout.holeR, cx + layout.holeR, cy + layout.holeR);
          rimGrad.addColorStop(0, PAL.goldDark);
          rimGrad.addColorStop(0.45, PAL.gold);
          rimGrad.addColorStop(1, PAL.goldBright);
          g.strokeStyle = rimGrad;
          g.lineWidth = 2.1;
          g.beginPath();
          g.arc(cx, cy, layout.holeR + 0.8, 0, Math.PI * 2);
          g.stroke();
        }
      }

      // Outer gilded double border & corner stepped Deco chevrons
      g.strokeStyle = PAL.gold;
      g.lineWidth = 2.6;
      roundPathOn(g, 1.5, 1.5, rw - 3, rh - 3, 13);
      g.stroke();

      g.strokeStyle = 'rgba(254, 240, 138, 0.38)';
      g.lineWidth = 1;
      roundPathOn(g, 6, 6, rw - 12, rh - 12, 9);
      g.stroke();

      rackMaskDirty = false;
    }

    function roundPathOn(g, x, y, w, h, r) {
      const rr = Math.min(r, w * 0.5, h * 0.5);
      g.beginPath();
      g.moveTo(x + rr, y);
      g.arcTo(x + w, y, x + w, y + h, rr);
      g.arcTo(x + w, y + h, x, y + h, rr);
      g.arcTo(x, y + h, x, y, rr);
      g.arcTo(x, y, x + w, y, rr);
      g.closePath();
    }

    function computeLayout() {
      layout.headerH = H < 520 ? 64 : 78;
      layout.footerH = H < 520 ? 40 : 48;
      const hoverSpace = clamp(Math.floor(H * 0.11), 46, 74);
      const availW = W - 40;
      const availH = H - layout.headerH - layout.footerH - hoverSpace - 24;

      const cellByW = Math.floor((availW - 28) / COLS);
      const cellByH = Math.floor((availH - 28) / ROWS);
      layout.cell = clamp(Math.min(cellByW, cellByH), 34, 86);
      layout.padX = clamp(Math.floor(layout.cell * 0.28), 10, 22);
      layout.padY = clamp(Math.floor(layout.cell * 0.26), 10, 20);
      layout.holeR = Math.floor(layout.cell * 0.405);
      layout.rackW = COLS * layout.cell + layout.padX * 2;
      layout.rackH = ROWS * layout.cell + layout.padY * 2;
      layout.rackX = Math.floor((W - layout.rackW) * 0.5);
      layout.rackY = Math.floor(layout.headerH + hoverSpace + (availH - layout.rackH) * 0.5);
      layout.hoverY = layout.rackY - layout.cell * 0.58;

      buttons.reset = { x: W - 92, y: Math.floor(layout.headerH * 0.52 - 14), w: 76, h: 28 };
      visualCursorX = cellCenter(0, colCursor[turn]).x;
      rackMaskDirty = true;
    }

    // --- Drawing Helpers ---
    function drawDecoBackdrop() {
      // Deep jazz obsidian radial vignette
      const bg = c.createRadialGradient(W * 0.5, H * 0.46, 30, W * 0.5, H * 0.5, Math.max(W, H) * 0.78);
      bg.addColorStop(0, '#1c1a27');
      bg.addColorStop(0.55, PAL.bgMain);
      bg.addColorStop(1, PAL.bgDeep);
      c.fillStyle = bg;
      c.fillRect(0, 0, W, H);

      // Rotating faint Chrysler Art Deco sunburst rays behind rack
      const cx = W * 0.5;
      const cy = layout.rackY + layout.rackH * 0.52;
      const maxR = Math.hypot(W, H) * 0.72;
      c.save();
      c.translate(cx, cy);
      const rayCount = 24;
      for (let i = 0; i < rayCount; i++) {
        const a0 = (i / rayCount) * Math.PI * 2 + elapsed * 0.02;
        const a1 = a0 + (Math.PI / rayCount) * 0.52;
        c.fillStyle = i % 2 === 0 ? 'rgba(234, 179, 8, 0.032)' : 'rgba(225, 29, 72, 0.018)';
        c.beginPath();
        c.moveTo(0, 0);
        c.arc(0, 0, maxR, a0, a1);
        c.closePath();
        c.fill();
      }
      // Concentric Art Deco geometric arcs
      c.strokeStyle = 'rgba(234, 179, 8, 0.07)';
      c.lineWidth = 1;
      for (let k = 1; k <= 4; k++) {
        c.beginPath();
        c.arc(0, 0, k * Math.min(W, H) * 0.22, 0, Math.PI * 2);
        c.stroke();
      }
      c.restore();

      // Stepped Art Deco outer frame border
      c.save();
      c.strokeStyle = 'rgba(234, 179, 8, 0.26)';
      c.lineWidth = 1.2;
      c.strokeRect(10, 10, W - 20, H - 20);
      const step = 18;
      c.strokeStyle = 'rgba(234, 179, 8, 0.55)';
      c.lineWidth = 1.6;
      const corners = [
        [10, 10, 1, 1],
        [W - 10, 10, -1, 1],
        [10, H - 10, 1, -1],
        [W - 10, H - 10, -1, -1],
      ];
      for (const [x0, y0, dx, dy] of corners) {
        c.beginPath();
        c.moveTo(x0, y0 + dy * step * 2);
        c.lineTo(x0 + dx * 6, y0 + dy * step * 2);
        c.lineTo(x0 + dx * 6, y0 + dy * 6);
        c.lineTo(x0 + dx * step * 2, y0 + dy * 6);
        c.lineTo(x0 + dx * step * 2, y0);
        c.stroke();
      }
      c.restore();

      // Warm floating gold jazz dust motes
      for (const m of dustMotes) {
        const flicker = 0.5 + 0.5 * Math.sin(elapsed * 2.2 + m.phase);
        c.fillStyle = `rgba(254, 240, 138, ${m.alpha * flicker})`;
        c.beginPath();
        c.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        c.fill();
      }
    }

    function drawToken(cx, cy, radius, player, scaleX = 1, scaleY = 1, alpha = 1, glow = false) {
      c.save();
      c.globalAlpha = alpha;
      c.translate(cx, cy);
      c.scale(scaleX, scaleY);

      if (glow) {
        c.shadowColor = player === 1 ? PAL.goldBright : PAL.rubyBright;
        c.shadowBlur = 18;
      }

      // Metallic rim
      const outerGrad = c.createLinearGradient(-radius, -radius, radius, radius);
      if (player === 1) {
        outerGrad.addColorStop(0, PAL.goldBright);
        outerGrad.addColorStop(0.5, PAL.gold);
        outerGrad.addColorStop(1, PAL.goldDark);
      } else {
        outerGrad.addColorStop(0, PAL.rubyBright);
        outerGrad.addColorStop(0.5, PAL.ruby);
        outerGrad.addColorStop(1, PAL.rubyDark);
      }
      c.fillStyle = outerGrad;
      c.beginPath();
      c.arc(0, 0, radius, 0, Math.PI * 2);
      c.fill();
      c.shadowBlur = 0;

      // Recessed enamel inner face
      const innerR = radius * 0.82;
      const faceGrad = c.createRadialGradient(-innerR * 0.3, -innerR * 0.32, innerR * 0.1, 0, 0, innerR);
      if (player === 1) {
        faceGrad.addColorStop(0, '#fef9c3');
        faceGrad.addColorStop(0.35, '#eab308');
        faceGrad.addColorStop(0.88, '#a16207');
        faceGrad.addColorStop(1, '#713f12');
      } else {
        faceGrad.addColorStop(0, '#fecdd3');
        faceGrad.addColorStop(0.32, '#e11d48');
        faceGrad.addColorStop(0.88, '#9f1239');
        faceGrad.addColorStop(1, '#580a20');
      }
      c.fillStyle = faceGrad;
      c.beginPath();
      c.arc(0, 0, innerR, 0, Math.PI * 2);
      c.fill();

      // Art Deco geometric medallion relief (diamond + rays for Gold, octagonal star for Ruby)
      c.strokeStyle = player === 1 ? 'rgba(255, 251, 235, 0.55)' : 'rgba(254, 240, 138, 0.52)';
      c.lineWidth = Math.max(1.1, radius * 0.065);
      c.beginPath();
      c.arc(0, 0, innerR * 0.72, 0, Math.PI * 2);
      c.stroke();

      const dR = innerR * 0.44;
      c.beginPath();
      if (player === 1) {
        // 4-point Gatsby sunburst diamond
        c.moveTo(0, -dR);
        c.lineTo(dR * 0.42, -dR * 0.42);
        c.lineTo(dR, 0);
        c.lineTo(dR * 0.42, dR * 0.42);
        c.lineTo(0, dR);
        c.lineTo(-dR * 0.42, dR * 0.42);
        c.lineTo(-dR, 0);
        c.lineTo(-dR * 0.42, -dR * 0.42);
      } else {
        // Art Deco faceted jewel diamond
        c.moveTo(0, -dR);
        c.lineTo(dR * 0.78, 0);
        c.lineTo(0, dR);
        c.lineTo(-dR * 0.78, 0);
      }
      c.closePath();
      c.fillStyle = player === 1 ? 'rgba(255, 251, 235, 0.35)' : 'rgba(254, 240, 138, 0.28)';
      c.fill();
      c.stroke();

      // Glossy specular highlight arc
      c.fillStyle = 'rgba(255, 255, 255, 0.28)';
      c.beginPath();
      c.ellipse(-innerR * 0.26, -innerR * 0.34, innerR * 0.34, innerR * 0.14, -0.5, 0, Math.PI * 2);
      c.fill();

      c.restore();
    }

    function drawDecoHeader() {
      const cy = layout.headerH * 0.52;
      const midX = W * 0.5;
      const compact = W < 620;

      // Center BO5 Marquee Medallion
      const badgeW = compact ? 132 : 176;
      const badgeH = 44;
      c.save();
      roundPathOn(c, midX - badgeW * 0.5, cy - badgeH * 0.5, badgeW, badgeH, 6);
      c.fillStyle = 'rgba(18, 18, 28, 0.94)';
      c.fill();
      c.strokeStyle = PAL.gold;
      c.lineWidth = 1.6;
      c.stroke();

      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = PAL.goldBright;
      c.font = `700 ${compact ? 11 : 12}px Georgia, "Songti SC", serif`;
      c.fillText('BO5 · 五局三胜', midX, cy - 9);
      c.fillStyle = PAL.ivory;
      c.font = `700 ${compact ? 12 : 13}px "PingFang SC", sans-serif`;
      c.fillText(`第 ${roundNum} 局`, midX, cy + 10);

      // P1 Gold Plaque (Left of center) & P2 Ruby Plaque (Right of center)
      const showResetBtn = W >= 860;
      const sideMargin = showResetBtn ? 104 : 24;
      const sideW = clamp(Math.floor(midX - badgeW * 0.5 - 12 - sideMargin), 116, 224);
      const p1X = midX - badgeW * 0.5 - 12 - sideW;
      const p2X = midX + badgeW * 0.5 + 12;
      const pY = cy - 24;
      const pH = 48;

      drawScorePlaque(p1X, pY, sideW, pH, 1, p1Wins, turn === 1 && phase === 'playing', true);
      drawScorePlaque(p2X, pY, sideW, pH, 2, p2Wins, turn === 2 && phase === 'playing', false);

      // Small top-right reset match button (guaranteed non-overlapping)
      if (showResetBtn) {
        drawDecoButton(buttons.reset, '重开BO5', hoveredBtn === 'reset', false);
      }
      c.restore();
    }

    function drawScorePlaque(x, y, w, h, player, wins, active, alignRight) {
      const accent = player === 1 ? PAL.gold : PAL.ruby;
      const bright = player === 1 ? PAL.goldBright : PAL.rubyBright;

      c.save();
      roundPathOn(c, x, y, w, h, 8);
      c.fillStyle = active ? 'rgba(28, 26, 40, 0.96)' : 'rgba(16, 16, 24, 0.84)';
      c.fill();
      c.strokeStyle = active ? bright : 'rgba(234, 179, 8, 0.32)';
      c.lineWidth = active ? 2.2 : 1.1;
      c.stroke();

      if (active) {
        c.fillStyle = accent;
        c.fillRect(alignRight ? x + w - 4 : x, y + 8, 4, h - 16);
      }

      const tokenX = alignRight ? x + 24 : x + w - 24;
      drawToken(tokenX, y + h * 0.5, 14, player, 1, 1, 1, active);

      const textX = alignRight ? x + 46 : x + w - 46;
      c.textAlign = alignRight ? 'left' : 'right';
      c.textBaseline = 'middle';
      c.fillStyle = active ? bright : PAL.ivory;
      c.font = `700 ${w < 150 ? 12 : 14}px "PingFang SC", Georgia, serif`;
      c.fillText(player === 1 ? 'P1 鎏金' : 'P2 绯红', textX, y + 15);

      // 3 Art Deco Diamond Win Pips
      for (let i = 0; i < TARGET_WINS; i++) {
        const px = alignRight ? textX + 8 + i * 18 : textX - 8 - i * 18;
        const py = y + 34;
        const filled = i < wins;
        c.save();
        c.translate(px, py);
        c.rotate(Math.PI * 0.25);
        c.fillStyle = filled ? accent : 'rgba(255, 255, 255, 0.08)';
        c.strokeStyle = filled ? bright : 'rgba(234, 179, 8, 0.45)';
        c.lineWidth = 1.2;
        c.fillRect(-5, -5, 10, 10);
        c.strokeRect(-5, -5, 10, 10);
        c.restore();
      }

      // Numeric wins on inner edge
      const numX = alignRight ? x + w - 16 : x + 16;
      c.textAlign = alignRight ? 'right' : 'left';
      c.fillStyle = bright;
      c.font = '700 22px Georgia, serif';
      c.fillText(String(wins), numX, y + h * 0.5 + 1);
      c.restore();
    }

    function drawRackAndTokens() {
      if (rackMaskDirty) buildRackMask();

      const rx = layout.rackX;
      const ry = layout.rackY;
      const rw = layout.rackW;
      const rh = layout.rackH;
      const activeCol = colCursor[turn];

      // Fluted Art Deco side legs & base pedestal
      c.save();
      const baseGrad = c.createLinearGradient(rx - 14, ry + rh, rx + rw + 14, ry + rh + 16);
      baseGrad.addColorStop(0, PAL.goldDark);
      baseGrad.addColorStop(0.5, PAL.gold);
      baseGrad.addColorStop(1, PAL.goldDark);
      c.fillStyle = baseGrad;
      roundPathOn(c, rx - 14, ry + rh - 4, rw + 28, 13, 4);
      c.fill();

      // Rack drop shadow
      c.shadowColor = 'rgba(0, 0, 0, 0.72)';
      c.shadowBlur = 32;
      c.shadowOffsetY = 12;
      roundPathOn(c, rx, ry, rw, rh, 14);
      c.fillStyle = '#090910';
      c.fill();
      c.restore();

      // Rack dark velvet interior cavity
      c.save();
      roundPathOn(c, rx + 2, ry + 2, rw - 4, rh - 4, 12);
      c.fillStyle = '#090910';
      c.fill();

      // Active column subtle vertical spotlight beam inside the rack
      if (phase === 'playing') {
        const colX = rx + layout.padX + activeCol * layout.cell;
        const beamGrad = c.createLinearGradient(0, layout.hoverY, 0, ry + rh);
        if (fullColFlash.col === activeCol && fullColFlash.timer > 0) {
          beamGrad.addColorStop(0, 'rgba(239, 68, 68, 0.32)');
          beamGrad.addColorStop(1, 'rgba(239, 68, 68, 0.06)');
        } else if (turn === 1) {
          beamGrad.addColorStop(0, 'rgba(234, 179, 8, 0.22)');
          beamGrad.addColorStop(1, 'rgba(234, 179, 8, 0.04)');
        } else {
          beamGrad.addColorStop(0, 'rgba(225, 29, 72, 0.22)');
          beamGrad.addColorStop(1, 'rgba(225, 29, 72, 0.04)');
        }
        c.fillStyle = beamGrad;
        c.fillRect(colX + 3, ry + 4, layout.cell - 6, rh - 8);
      }

      // Faint vertical brass guide rails inside cavity
      c.strokeStyle = 'rgba(234, 179, 8, 0.1)';
      c.lineWidth = 1;
      for (let col = 1; col < COLS; col++) {
        const gx = rx + layout.padX + col * layout.cell;
        c.beginPath();
        c.moveTo(gx, ry + 8);
        c.lineTo(gx, ry + rh - 8);
        c.stroke();
      }

      // Landing preview ring inside target slot
      if (phase === 'playing' && !falling) {
        const targetRow = lowestOpenRow(activeCol);
        if (targetRow >= 0) {
          const p = cellCenter(targetRow, activeCol);
          const pulse = 0.5 + 0.5 * Math.sin(elapsed * 5.2);
          c.save();
          c.strokeStyle = turn === 1
            ? `rgba(254, 240, 138, ${0.32 + pulse * 0.42})`
            : `rgba(253, 164, 175, ${0.32 + pulse * 0.42})`;
          c.lineWidth = 2;
          c.setLineDash([5, 5]);
          c.beginPath();
          c.arc(p.x, p.y, layout.holeR * 0.78, 0, Math.PI * 2);
          c.stroke();
          c.restore();
        }
      }

      // Settled tokens (drawn INSIDE the cavity, behind the rack mask!)
      const tokenR = layout.holeR * 1.04;
      const winSet = new Set(winCells.map((pt) => `${pt.r},${pt.c}`));
      for (let r = 0; r < ROWS; r++) {
        for (let col = 0; col < COLS; col++) {
          const val = board[r][col];
          if (val === 0) continue;
          const p = cellCenter(r, col);
          const isWin = winSet.has(`${r},${col}`);
          const pulseScale = isWin ? 1 + 0.06 * Math.sin(winAnimTime * 9) : 1;
          drawToken(p.x, p.y, tokenR, val, pulseScale, pulseScale, 1, isWin);
        }
      }

      // Falling / bouncing token (also behind front plate once entering rack!)
      if (falling) {
        const fx = cellCenter(0, falling.col).x;
        drawToken(fx, falling.y, tokenR, falling.player, falling.scaleX, falling.scaleY, 1, true);
      }

      // Stamp the cached Art Deco front facade on top of cavity & tokens!
      if (rackMaskCanvas) {
        c.drawImage(rackMaskCanvas, rx, ry, rw, rh);
      }

      // Subtle last-move Art Deco diamond pin on top of mask
      if (lastMove && phase === 'playing') {
        const lp = cellCenter(lastMove.r, lastMove.c);
        c.save();
        c.translate(lp.x, lp.y);
        c.rotate(Math.PI * 0.25);
        c.fillStyle = PAL.ivory;
        c.fillRect(-3, -3, 6, 6);
        c.restore();
      }

      // Roman numeral column indices along bottom brass bezel
      c.fillStyle = 'rgba(254, 240, 138, 0.72)';
      c.font = `700 ${Math.max(9, Math.floor(layout.cell * 0.17))}px Georgia, serif`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      for (let col = 0; col < COLS; col++) {
        const cx = rx + layout.padX + (col + 0.5) * layout.cell;
        c.fillText(ROMAN[col], cx, ry + rh + 4);
      }

      // Hovering active token & Art Deco chevron pointer ABOVE the rack
      if (phase === 'playing' && !falling) {
        const bob = Math.sin(elapsed * 4.5) * 3.5;
        const hy = layout.hoverY + bob;
        const canDrop = lowestOpenRow(activeCol) >= 0;
        drawToken(visualCursorX, hy, layout.holeR * 0.96, turn, 1, 1, canDrop ? 1 : 0.4, canDrop);

        // Downward Gatsby gold chevron pointer
        c.fillStyle = turn === 1 ? PAL.goldBright : PAL.rubyBright;
        c.beginPath();
        c.moveTo(visualCursorX, ry - 5);
        c.lineTo(visualCursorX - 7, ry - 14);
        c.lineTo(visualCursorX + 7, ry - 14);
        c.closePath();
        c.fill();
      }

      // Winning 4+ golden filament beam & radiant rings
      if (winSegments.length > 0) {
        const glowPulse = 0.65 + 0.35 * Math.sin(winAnimTime * 8);
        c.save();
        c.lineCap = 'round';
        for (const seg of winSegments) {
          const p1 = cellCenter(seg.r1, seg.c1);
          const p2 = cellCenter(seg.r2, seg.c2);
          c.shadowColor = roundWinner === 1 ? PAL.goldBright : PAL.rubyBright;
          c.shadowBlur = 20;
          c.strokeStyle = roundWinner === 1
            ? `rgba(254, 240, 138, ${0.75 + glowPulse * 0.25})`
            : `rgba(253, 164, 175, ${0.75 + glowPulse * 0.25})`;
          c.lineWidth = 6;
          c.beginPath();
          c.moveTo(p1.x, p1.y);
          c.lineTo(p2.x, p2.y);
          c.stroke();

          c.strokeStyle = '#ffffff';
          c.lineWidth = 2;
          c.stroke();
        }
        for (const pt of winCells) {
          const p = cellCenter(pt.r, pt.c);
          c.strokeStyle = PAL.goldBright;
          c.lineWidth = 2.6;
          c.beginPath();
          c.arc(p.x, p.y, layout.holeR + 3 + glowPulse * 3, 0, Math.PI * 2);
          c.stroke();
        }
        c.restore();
      }
      c.restore();
    }

    function drawKeycap(x, y, label, active = false, accent = PAL.gold) {
      c.save();
      c.font = '700 11px "SF Mono", Menlo, monospace';
      const w = Math.max(22, c.measureText(label).width + 12);
      const h = 21;
      roundPathOn(c, x, y - h * 0.5, w, h, 4);
      c.fillStyle = active ? 'rgba(234, 179, 8, 0.22)' : 'rgba(24, 24, 36, 0.9)';
      c.fill();
      c.strokeStyle = active ? accent : 'rgba(234, 179, 8, 0.38)';
      c.lineWidth = 1.1;
      c.stroke();
      c.fillStyle = active ? PAL.ivory : 'rgba(250, 245, 232, 0.78)';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(label, x + w * 0.5, y + 0.5);
      c.restore();
      return w;
    }

    function drawFooterKeycaps() {
      const fy = H - layout.footerH * 0.46;
      const p1Active = turn === 1 && phase === 'playing';
      const p2Active = turn === 2 && phase === 'playing';

      c.save();
      c.font = '600 11px "PingFang SC", sans-serif';
      c.textBaseline = 'middle';

      if (W >= 620) {
        // P1 left hints
        let x = 22;
        c.fillStyle = p1Active ? PAL.goldBright : PAL.muted;
        c.textAlign = 'left';
        c.fillText('P1', x, fy);
        x += 22;
        x += drawKeycap(x, fy, 'A', p1Active, PAL.gold) + 4;
        x += drawKeycap(x, fy, 'D', p1Active, PAL.gold) + 6;
        x += drawKeycap(x, fy, 'SPACE', p1Active, PAL.gold) + 8;
        c.fillStyle = 'rgba(250, 245, 232, 0.58)';
        c.fillText('选列/落子', x, fy);

        // Center mouse hint
        c.textAlign = 'center';
        c.fillStyle = 'rgba(234, 179, 8, 0.7)';
        c.fillText('◆ 鼠标点击棋列亦可落子 ◆', W * 0.5, fy);

        // P2 right hints
        let rx = W - 22;
        c.textAlign = 'right';
        c.fillStyle = 'rgba(250, 245, 232, 0.58)';
        c.fillText('选列/落子', rx, fy);
        rx -= 58;
        const enterW = 50;
        drawKeycap(rx - enterW, fy, 'ENTER', p2Active, PAL.ruby);
        rx -= enterW + 6;
        drawKeycap(rx - 22, fy, '→', p2Active, PAL.ruby);
        rx -= 26;
        drawKeycap(rx - 22, fy, '←', p2Active, PAL.ruby);
        rx -= 28;
        c.fillStyle = p2Active ? PAL.rubyBright : PAL.muted;
        c.fillText('P2', rx, fy);
      } else {
        c.textAlign = 'center';
        c.fillStyle = 'rgba(250, 245, 232, 0.75)';
        c.fillText('鼠标点击棋列  |  P1: A/D+空格  |  P2: J/L+回车', W * 0.5, fy);
      }
      c.restore();
    }

    function drawDecoButton(rect, label, hovered, primary = true) {
      c.save();
      roundPathOn(c, rect.x, rect.y, rect.w, rect.h, 6);
      if (primary) {
        const g = c.createLinearGradient(rect.x, rect.y, rect.x, rect.y + rect.h);
        g.addColorStop(0, hovered ? '#fef9c3' : PAL.goldBright);
        g.addColorStop(1, hovered ? PAL.gold : PAL.goldMid);
        c.fillStyle = g;
        c.fill();
        c.strokeStyle = '#ffffff';
        c.lineWidth = 1.4;
        c.stroke();
        c.fillStyle = PAL.bgDeep;
      } else {
        c.fillStyle = hovered ? 'rgba(234, 179, 8, 0.25)' : 'rgba(18, 18, 28, 0.88)';
        c.fill();
        c.strokeStyle = hovered ? PAL.goldBright : 'rgba(234, 179, 8, 0.55)';
        c.lineWidth = 1.2;
        c.stroke();
        c.fillStyle = PAL.goldBright;
      }
      c.font = `700 ${primary ? 14 : 11}px "PingFang SC", Georgia, sans-serif`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(label, rect.x + rect.w * 0.5, rect.y + rect.h * 0.5 + 0.5);
      c.restore();
    }

    function drawOutcomeBanner() {
      if (phase === 'playing') return;

      const isMatch = phase === 'matchover';
      const cardW = clamp(layout.rackW * 0.82, 280, 390);
      const cardH = isMatch ? 196 : 156;
      const cx = W * 0.5;
      const cy = isMatch
        ? layout.rackY + layout.rackH * 0.5
        : Math.max(layout.headerH + cardH * 0.5 + 8, layout.rackY + cardH * 0.38);
      const x = cx - cardW * 0.5;
      const y = cy - cardH * 0.5;

      c.save();
      roundPathOn(c, x, y, cardW, cardH, 10);
      c.fillStyle = 'rgba(12, 12, 19, 0.94)';
      c.fill();
      const accent = roundWinner === 1 ? PAL.goldBright : (roundWinner === 2 ? PAL.rubyBright : PAL.gold);
      c.strokeStyle = accent;
      c.lineWidth = 2.2;
      c.stroke();

      roundPathOn(c, x + 5, y + 5, cardW - 10, cardH - 10, 7);
      c.strokeStyle = 'rgba(234, 179, 8, 0.35)';
      c.lineWidth = 1;
      c.stroke();

      c.textAlign = 'center';
      c.textBaseline = 'middle';

      if (isMatch) {
        c.fillStyle = PAL.goldBright;
        c.font = '700 13px Georgia, serif';
        c.fillText('★ ART DECO GRAND CHAMPION ★', cx, y + 30);

        c.fillStyle = accent;
        c.font = '700 26px Georgia, "Songti SC", serif';
        c.fillText(p1Wins >= TARGET_WINS ? '♛ P1 鎏金问鼎总冠军!' : '♛ P2 绯红问鼎总冠军!', cx, y + 66);

        c.fillStyle = PAL.ivory;
        c.font = '700 20px Georgia, serif';
        c.fillText(`五局三胜终局  ${p1Wins}  :  ${p2Wins}`, cx, y + 106);

        buttons.action = { x: cx - 96, y: y + 136, w: 192, h: 38 };
        drawDecoButton(buttons.action, '再来一场 BO5 (Space)', hoveredBtn === 'action', true);
      } else {
        c.fillStyle = accent;
        c.font = '700 22px Georgia, "Songti SC", serif';
        const title = roundWinner === 0
          ? '棋盘已满 · 本局平局!'
          : (roundWinner === 1 ? '✦ P1 鎏金四子连珠!' : '✦ P2 绯红四子连珠!');
        c.fillText(title, cx, y + 38);

        c.fillStyle = PAL.ivory;
        c.font = '600 14px "PingFang SC", sans-serif';
        c.fillText(`五局三胜比分  P1 ${p1Wins} : ${p2Wins} P2`, cx, y + 72);

        buttons.action = { x: cx - 94, y: y + 98, w: 188, h: 36 };
        const btnLabel = roundWinner === 0 ? '重赛本局 (Space)' : `进入第 ${roundNum + 1} 局 (Space)`;
        drawDecoButton(buttons.action, btnLabel, hoveredBtn === 'action', true);
      }
      c.restore();
    }

    function advanceAfterOutcome() {
      if (overlayGuard > 0) return;
      ctx.audio.sfx('click', 'wood');
      if (phase === 'matchover') {
        resetMatch();
      } else if (phase === 'roundover') {
        if (roundWinner !== 0) roundNum++;
        startRound(roundWinner === 0);
      }
    }

    function update(dt) {
      elapsed += dt;

      if (hitStop > 0) {
        hitStop = Math.max(0, hitStop - dt);
        return;
      }

      if (overlayGuard > 0) overlayGuard = Math.max(0, overlayGuard - dt);
      if (shakeTime > 0) shakeTime = Math.max(0, shakeTime - dt);
      if (fullColFlash.timer > 0) fullColFlash.timer = Math.max(0, fullColFlash.timer - dt);
      if (phase !== 'playing') winAnimTime += dt;

      // Smoothly glide hovering token to active player's selected column
      const targetX = cellCenter(0, colCursor[turn]).x;
      visualCursorX = lerp(visualCursorX, targetX, Math.min(1, dt * 18));

      // Bouncy gravity drop physics
      if (falling) {
        const g = layout.cell * 48;
        falling.vy += g * dt;
        falling.y += falling.vy * dt;
        // Relax squash/stretch back toward 1
        falling.scaleX = lerp(falling.scaleX, 1, Math.min(1, dt * 16));
        falling.scaleY = lerp(falling.scaleY, 1, Math.min(1, dt * 16));

        if (falling.y >= falling.targetY) {
          falling.y = falling.targetY;
          const impactSpeed = Math.abs(falling.vy);
          const fx = cellCenter(0, falling.col).x;

          if (falling.bounces === 0) {
            playBounceSound(0, falling.player);
            shakeTime = 0.1;
            shakeMag = clamp(impactSpeed / (layout.cell * 6.5), 1.6, 4.2);
            spawnSparks(fx, falling.targetY + layout.holeR * 0.4, falling.player === 1 ? PAL.goldBright : PAL.rubyBright, 10, 120);
            falling.scaleX = 1.13;
            falling.scaleY = 0.87;
            falling.vy = -impactSpeed * 0.35;
            falling.bounces = 1;
          } else if (falling.bounces === 1 && impactSpeed > layout.cell * 2.1) {
            playBounceSound(1, falling.player);
            spawnSparks(fx, falling.targetY + layout.holeR * 0.4, PAL.goldBright, 5, 75);
            falling.scaleX = 1.06;
            falling.scaleY = 0.94;
            falling.vy = -impactSpeed * 0.28;
            falling.bounces = 2;
          } else {
            falling.y = falling.targetY;
            settleFallingToken();
          }
        }
      }

      // Dust motes
      for (const m of dustMotes) {
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        if (m.y < -10) { m.y = H + 10; m.x = Math.random() * W; }
        if (m.x < -10) m.x = W + 10;
        if (m.x > W + 10) m.x = -10;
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
        if (p.confetti) p.rot += p.vrot * dt;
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
        cl.y -= 24 * dt;
        if (cl.life >= cl.maxLife) callouts.splice(i, 1);
      }
    }

    function render() {
      drawDecoBackdrop();

      c.save();
      if (shakeTime > 0) {
        const sx = (Math.random() - 0.5) * shakeMag * 1.4;
        const sy = (Math.random() - 0.5) * shakeMag * 1.4;
        c.translate(sx, sy);
      }

      drawRackAndTokens();

      // Expanding rings
      for (const rg of rings) {
        const t = rg.life / rg.maxLife;
        c.save();
        c.globalAlpha = (1 - t) * 0.9;
        c.strokeStyle = rg.color;
        c.lineWidth = 2.6 * (1 - t) + 0.6;
        c.beginPath();
        c.arc(rg.x, rg.y, lerp(rg.r, rg.maxR, 1 - Math.pow(1 - t, 2)), 0, Math.PI * 2);
        c.stroke();
        c.restore();
      }

      // Particles & confetti
      for (const p of particles) {
        const alpha = clamp(1 - p.life / p.maxLife, 0, 1);
        c.save();
        c.globalAlpha = alpha;
        c.fillStyle = p.color;
        c.translate(p.x, p.y);
        if (p.confetti) {
          c.rotate(p.rot);
          c.fillRect(-p.r, -p.r * 0.5, p.r * 2, p.r);
        } else {
          c.rotate(Math.PI * 0.25);
          const s = p.r * alpha;
          c.fillRect(-s, -s, s * 2, s * 2);
        }
        c.restore();
      }

      c.restore();

      drawDecoHeader();
      drawFooterKeycaps();
      drawOutcomeBanner();

      // Floating callouts
      for (const cl of callouts) {
        const t = cl.life / cl.maxLife;
        c.save();
        c.globalAlpha = t < 0.16 ? t / 0.16 : 1 - (t - 0.16) / 0.84;
        c.font = `700 ${cl.size}px Georgia, "Songti SC", serif`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.strokeStyle = 'rgba(9, 9, 14, 0.92)';
        c.lineWidth = 5;
        c.strokeText(cl.text, cl.x, cl.y);
        c.fillStyle = cl.color;
        c.fillText(cl.text, cl.x, cl.y);
        c.restore();
      }
    }

    // --- Pointer & Keyboard Inputs ---
    function getPointerPos(e) {
      const rect = view.canvas.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    }

    function hitRect(px, py, r) {
      return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
    }

    function colFromX(px, py) {
      if (py < layout.headerH || py > layout.rackY + layout.rackH + 20) return -1;
      const localX = px - (layout.rackX + layout.padX);
      if (localX < -10 || localX > COLS * layout.cell + 10) return -1;
      return clamp(Math.floor(localX / layout.cell), 0, COLS - 1);
    }

    const onPointerMove = (e) => {
      const { x, y } = getPointerPos(e);
      let nextBtn = null;
      if (phase !== 'playing' && hitRect(x, y, buttons.action)) nextBtn = 'action';
      else if (W >= 860 && hitRect(x, y, buttons.reset)) nextBtn = 'reset';
      hoveredBtn = nextBtn;

      const col = colFromX(x, y);
      if (phase === 'playing' && !falling && col >= 0) {
        if (colCursor[turn] !== col) {
          colCursor[turn] = col;
          ctx.audio.playTone(420 + col * 24, 0.02, 'sine', 0.06);
        }
      }
      view.canvas.style.cursor = (nextBtn || (phase === 'playing' && col >= 0)) ? 'pointer' : 'default';
    };

    const onPointerDown = (e) => {
      const { x, y } = getPointerPos(e);
      if (phase !== 'playing' && hitRect(x, y, buttons.action)) {
        advanceAfterOutcome();
        return;
      }
      if (W >= 860 && hitRect(x, y, buttons.reset)) {
        ctx.audio.sfx('click', 'wood');
        resetMatch();
        return;
      }
      if (phase === 'playing' && !falling) {
        if (e.__arcadeSide && ((e.__arcadeSide === 'P1' && turn !== 1) || (e.__arcadeSide === 'P2' && turn !== 2))) {
          return;
        }
        const col = colFromX(x, y);
        if (col >= 0) {
          dropInColumn(col, turn);
        }
      }
    };

    view.canvas.addEventListener('pointermove', onPointerMove);
    view.canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => {
      view.canvas.removeEventListener('pointermove', onPointerMove);
      view.canvas.removeEventListener('pointerdown', onPointerDown);
    });

    ctx.onKey((e) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if (e.repeat) return;

      if (e.code === 'KeyR') {
        ctx.audio.sfx('click', 'wood');
        resetMatch();
        return;
      }

      if (phase !== 'playing') {
        if (e.code === 'Space' || e.code === 'Enter') {
          advanceAfterOutcome();
        }
        return;
      }

      // P1 controls: A / D + Space (allow pre-aiming even during opponent's drop!)
      if (e.code === 'KeyA') {
        colCursor[1] = (colCursor[1] + COLS - 1) % COLS;
        if (turn === 1) ctx.audio.playTone(430 + colCursor[1] * 24, 0.024, 'sine', 0.08);
      } else if (e.code === 'KeyD') {
        colCursor[1] = (colCursor[1] + 1) % COLS;
        if (turn === 1) ctx.audio.playTone(430 + colCursor[1] * 24, 0.024, 'sine', 0.08);
      } else if (e.code === 'Space') {
        if (turn === 1) dropInColumn(colCursor[1], 1);
      }

      // P2 controls: ArrowLeft / ArrowRight + Enter
      if (e.code === 'ArrowLeft') {
        colCursor[2] = (colCursor[2] + COLS - 1) % COLS;
        if (turn === 2) ctx.audio.playTone(380 + colCursor[2] * 24, 0.024, 'sine', 0.08);
      } else if (e.code === 'ArrowRight') {
        colCursor[2] = (colCursor[2] + 1) % COLS;
        if (turn === 2) ctx.audio.playTone(380 + colCursor[2] * 24, 0.024, 'sine', 0.08);
      } else if (e.code === 'Enter') {
        if (turn === 2) dropInColumn(colCursor[2], 2);
      }
    });

    ctx.onResize(() => {
      const sz = view.resize();
      W = sz.w;
      H = sz.h;
      computeLayout();
    });

    initDustMotes();
    computeLayout();
    resetMatch();

    ctx.raf((dt) => {
      update(dt);
      render();
    });

    return {
      destroy() {},
      restart() {
        resetMatch();
      },
    };
  },
};
