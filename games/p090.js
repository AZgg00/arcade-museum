// p090 - 一笔封疆·和纸金箔 (Gold Leaf Territory)
// Visual Style: 和纸与金箔屏风 (Japanese Washi & Gold-Leaf Six-Panel Byōbu Folding Screen)
// Palette: ['#f6efe0', '#b8860b', '#1f3a5f']

export default {
  id: 'p090',
  mount(container, ctx) {
    const { clamp, lerp, createSeededRng, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;

    const PAL = {
      washi: '#f6efe0', washiLight: '#fcf8ef', washiWarm: '#ece1c8', washiDeep: '#dfd0b0',
      gold: '#b8860b', goldMid: '#cc9714', goldBright: '#e3b228', goldFoil: '#f5d264',
      goldPale: '#fbf0c4', goldDark: '#785404',
      indigo: '#1f3a5f', indigoMid: '#294c7a', indigoBright: '#3b6ca8', indigoMist: '#8ab0de',
      indigoPale: '#cfe0f5', indigoDark: '#102038',
      vermilion: '#bf3326', vermilionBright: '#e34c3e',
      sumi: '#1e1915', sumiSoft: '#574b3f',
      lacquer: '#211914', lacquerRim: '#3b2c22', brocade: '#634f36', white: '#ffffff',
    };

    // ---- Core Gameplay Constants ----
    const COLS = 100;
    const ROWS = 60;
    const TOTAL_CELLS = COLS * ROWS;
    const BASE_SPEED = 13.6; // cells per second
    const BOOST_MULT = 2.0;  // 2x speed during boost
    const BOOST_DUR = 1.0;   // 1.0s active duration
    const BOOST_CD = 4.0;    // 4.0s cooldown
    const ROUND_TIME = 90.0; // 90s per round
    const STEP_DT = 1 / 120; // fixed 120Hz grid simulation step

    const DEFAULT_TARGET = 3;
    function getTargetScore() {
      const cfg = ctx.getCustomScoreConfig?.();
      return cfg && cfg.targetScore > 0 ? cfg.targetScore : DEFAULT_TARGET;
    }

    // ---- Pre-allocated Grid & Flood-Fill Buffers (Zero GC) ----
    const owner = new Uint8Array(TOTAL_CELLS); // 0: empty washi, 1: P1 gold leaf, 2: P2 indigo ink
    const bfsVisited = new Uint8Array(TOTAL_CELLS);
    const bfsQueue = new Int32Array(TOTAL_CELLS);
    const cellNoise = new Float32Array(TOTAL_CELLS);
    const rng = createSeededRng(198090);
    for (let i = 0; i < TOTAL_CELLS; i++) cellNoise[i] = rng();

    // ---- Offscreen Procedural Layers ----
    const washiLayer = document.createElement('canvas');
    const washiCtx = washiLayer.getContext('2d');
    const terrLayer = document.createElement('canvas');
    const terrCtx = terrLayer.getContext('2d');
    let territoryDirty = true;

    const board = { x: 24, y: 68, w: 800, h: 480, cell: 8, frame: 13, dpr: 1 };

    const heldKeys = new Set();
    let ambientFlecks = [];
    let leafFlakes = [];
    let shatterShards = [];
    let claimWaves = [];
    let brushDrops = [];
    let callouts = [];
    let rematchRect = { x: 0, y: 0, w: 0, h: 0 };

    // First-load non-blocking tutorial card (~3.5s, dismissed early on any key)
    let tutorialTimer = 3.6;
    let tutorialDismissed = false;
    let state = null;

    // ---- Layout & Offscreen Baking ----
    function computeLayout() {
      const topReserve = 58; // Keeps top-right (x > W-190, y < 56) completely clear
      const botReserve = 34; // Persistent controls/rule strip
      const sidePad = Math.max(14, Math.floor(W * 0.02));
      const frame = clamp(Math.floor(Math.min(W, H) * 0.018), 9, 16);

      const availW = Math.max(220, W - sidePad * 2 - frame * 2);
      const availH = Math.max(140, H - topReserve - botReserve - frame * 2);
      const cell = Math.max(2, Math.min(availW / COLS, availH / ROWS));

      const bw = Math.round(COLS * cell);
      const bh = Math.round(ROWS * cell);
      const bx = Math.round((W - bw) / 2);
      const by = Math.round(topReserve + frame + (availH - bh) / 2);
      const dpr = clamp(view.dpr || 1, 1, 2);

      const sizeChanged = board.w !== bw || board.h !== bh || board.dpr !== dpr;
      board.x = bx;
      board.y = by;
      board.w = bw;
      board.h = bh;
      board.cell = bw / COLS;
      board.frame = frame;
      board.dpr = dpr;

      if (sizeChanged) {
        washiLayer.width = Math.max(1, Math.round(bw * dpr));
        washiLayer.height = Math.max(1, Math.round(bh * dpr));
        terrLayer.width = Math.max(1, Math.round(bw * dpr));
        terrLayer.height = Math.max(1, Math.round(bh * dpr));
        rebuildWashiLayer();
        territoryDirty = true;
      }
    }

    function cellToScreenX(gx) { return board.x + (gx + 0.5) * board.cell; }
    function cellToScreenY(gy) { return board.y + (gy + 0.5) * board.cell; }

    function rebuildWashiLayer() {
      const { w: bw, h: bh, dpr } = board;
      const wc = washiCtx;
      wc.save();
      wc.setTransform(dpr, 0, 0, dpr, 0, 0);
      wc.clearRect(0, 0, bw, bh);

      // Six-panel folding screen (Rokkyoku Byōbu 六曲屏风) angled panel illumination
      const panels = 6;
      const pw = bw / panels;
      for (let p = 0; p < panels; p++) {
        const px = p * pw;
        const grad = wc.createLinearGradient(px, 0, px + pw, bh * 0.25);
        grad.addColorStop(0, p % 2 === 0 ? '#faf4e6' : '#ece0c6');
        grad.addColorStop(1, p % 2 === 0 ? '#eee3ca' : '#f8f1e2');
        wc.fillStyle = grad;
        wc.fillRect(px, 0, pw + 0.6, bh);
      }

      // Soft warm vignette across handmade washi paper
      const vig = wc.createRadialGradient(bw * 0.5, bh * 0.5, bh * 0.15, bw * 0.5, bh * 0.5, bw * 0.68);
      vig.addColorStop(0, 'rgba(255, 251, 240, 0.22)');
      vig.addColorStop(1, 'rgba(186, 160, 118, 0.18)');
      wc.fillStyle = vig;
      wc.fillRect(0, 0, bw, bh);

      // Deterministic handmade kozo paper fibers & sunago gold dust flecks
      const paperRng = createSeededRng(90198);
      wc.lineCap = 'round';
      for (let i = 0; i < 420; i++) {
        const fx = paperRng() * bw;
        const fy = paperRng() * bh;
        const ang = paperRng() * Math.PI * 2;
        const len = 7 + paperRng() * 20;
        const bend = (paperRng() - 0.5) * 8;
        const ex = fx + Math.cos(ang) * len;
        const ey = fy + Math.sin(ang) * len;
        const mx = (fx + ex) * 0.5 - Math.sin(ang) * bend;
        const my = (fy + ey) * 0.5 + Math.cos(ang) * bend;
        wc.strokeStyle = i % 3 === 0 ? 'rgba(255, 252, 244, 0.42)' : 'rgba(196, 174, 138, 0.22)';
        wc.lineWidth = 0.5 + paperRng() * 0.7;
        wc.beginPath();
        wc.moveTo(fx, fy);
        wc.quadraticCurveTo(mx, my, ex, ey);
        wc.stroke();
      }

      for (let i = 0; i < 150; i++) {
        const gx = paperRng() * bw;
        const gy = paperRng() * bh;
        const sz = 0.9 + paperRng() * 1.9;
        wc.fillStyle = `rgba(184, 134, 11, ${0.1 + paperRng() * 0.22})`;
        wc.fillRect(gx, gy, sz, sz * (0.7 + paperRng() * 0.6));
      }

      // Subtle architectural 5x5 cell sumi-grid guide lines
      const cs = board.cell;
      if (cs >= 6.5) {
        wc.strokeStyle = 'rgba(96, 78, 52, 0.024)';
        wc.lineWidth = 0.6;
        wc.beginPath();
        for (let x = 1; x < COLS; x++) if (x % 5 !== 0) { wc.moveTo(x * cs, 0); wc.lineTo(x * cs, bh); }
        for (let y = 1; y < ROWS; y++) if (y % 5 !== 0) { wc.moveTo(0, y * cs); wc.lineTo(bw, y * cs); }
        wc.stroke();
      }

      wc.strokeStyle = 'rgba(96, 78, 52, 0.068)';
      wc.lineWidth = 0.8;
      wc.beginPath();
      for (let x = 5; x < COLS; x += 5) { wc.moveTo(x * cs, 0); wc.lineTo(x * cs, bh); }
      for (let y = 5; y < ROWS; y += 5) { wc.moveTo(0, y * cs); wc.lineTo(bw, y * cs); }
      wc.stroke();

      // Decorative Rimpa cloud-mist watermarks in opposite corners
      wc.fillStyle = 'rgba(184, 134, 11, 0.04)';
      wc.beginPath();
      wc.ellipse(bw * 0.14, bh * 0.16, bw * 0.12, bh * 0.045, 0, 0, Math.PI * 2);
      wc.ellipse(bw * 0.2, bh * 0.2, bw * 0.09, bh * 0.032, 0, 0, Math.PI * 2);
      wc.fill();

      wc.fillStyle = 'rgba(31, 58, 95, 0.038)';
      wc.beginPath();
      wc.ellipse(bw * 0.86, bh * 0.84, bw * 0.12, bh * 0.045, 0, 0, Math.PI * 2);
      wc.ellipse(bw * 0.8, bh * 0.8, bw * 0.09, bh * 0.032, 0, 0, Math.PI * 2);
      wc.fill();

      // Panel fold creases & silk hinge ties (5 vertical folds)
      for (let p = 1; p < panels; p++) {
        const fx = p * pw;
        const foldGrad = wc.createLinearGradient(fx - 6, 0, fx + 6, 0);
        if (p % 2 === 1) {
          foldGrad.addColorStop(0, 'rgba(72, 56, 36, 0)');
          foldGrad.addColorStop(0.46, 'rgba(72, 56, 36, 0.14)');
          foldGrad.addColorStop(0.54, 'rgba(255, 252, 245, 0.45)');
          foldGrad.addColorStop(1, 'rgba(255, 252, 245, 0)');
        } else {
          foldGrad.addColorStop(0, 'rgba(255, 252, 245, 0)');
          foldGrad.addColorStop(0.46, 'rgba(255, 252, 245, 0.42)');
          foldGrad.addColorStop(0.54, 'rgba(72, 56, 36, 0.13)');
          foldGrad.addColorStop(1, 'rgba(72, 56, 36, 0)');
        }
        wc.fillStyle = foldGrad;
        wc.fillRect(fx - 6, 0, 12, bh);

        wc.strokeStyle = 'rgba(84, 65, 42, 0.22)';
        wc.lineWidth = 1;
        wc.beginPath();
        wc.moveTo(fx, 0);
        wc.lineTo(fx, bh);
        wc.stroke();

        for (const hy of [bh * 0.14, bh * 0.5, bh * 0.86]) {
          wc.fillStyle = 'rgba(58, 44, 34, 0.34)';
          wc.fillRect(fx - 3, hy - 7, 6, 14);
          wc.fillStyle = 'rgba(184, 134, 11, 0.35)';
          wc.fillRect(fx - 3, hy - 1.2, 6, 2.4);
        }
      }
      wc.restore();
    }

    function findSealSpot(playerId, prefX, prefY) {
      const check3x3 = (cx, cy) => {
        if (cx < 1 || cx >= COLS - 1 || cy < 1 || cy >= ROWS - 1) return false;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            if (owner[(cy + dy) * COLS + (cx + dx)] !== playerId) return false;
          }
        }
        return true;
      };
      if (check3x3(prefX, prefY)) return { x: prefX, y: prefY };
      for (let y = 2; y < ROWS - 2; y += 2) {
        for (let x = 2; x < COLS - 2; x += 2) {
          if (check3x3(x, y)) return { x, y };
        }
      }
      return null;
    }

    function rebuildTerritoryLayer() {
      territoryDirty = false;
      const { w: bw, h: bh, cell: cs, dpr } = board;
      const tc = terrCtx;
      tc.save();
      tc.setTransform(dpr, 0, 0, dpr, 0, 0);
      tc.clearRect(0, 0, bw, bh);

      // Pass 1: Gold-leaf square foil sheets (P1) & Indigo-ink wash (P2)
      for (let y = 0; y < ROWS; y++) {
        const rowOff = y * COLS;
        const py = y * cs;
        const sheetY = (y / 5) | 0;
        for (let x = 0; x < COLS; x++) {
          const idx = rowOff + x;
          const own = owner[idx];
          if (own === 0) continue;

          const px = x * cs;
          const n = cellNoise[idx];
          if (own === 1) {
            const sheetTone = ((((x / 5) | 0) * 7 + sheetY * 13) % 5) * 3.5;
            const lum = Math.round(132 + sheetTone + (n - 0.5) * 22);
            tc.fillStyle = `rgba(${Math.min(232, lum + 62)}, ${Math.min(186, lum + 34)}, 14, 0.87)`;
            tc.fillRect(px - 0.25, py - 0.25, cs + 0.5, cs + 0.5);

            if (x % 5 === 0 && x > 0 && owner[idx - 1] === 1) {
              tc.fillStyle = 'rgba(250, 224, 132, 0.32)';
              tc.fillRect(px, py, Math.max(0.8, cs * 0.11), cs);
            }
            if (y % 5 === 0 && y > 0 && owner[idx - COLS] === 1) {
              tc.fillStyle = 'rgba(250, 224, 132, 0.28)';
              tc.fillRect(px, py, cs, Math.max(0.8, cs * 0.11));
            }
          } else {
            const wave = Math.sin(x * 0.45 + y * 0.25) * 6;
            const r = Math.round(clamp(28 + (n - 0.5) * 12 + wave * 0.5, 16, 48));
            const g = Math.round(clamp(55 + (n - 0.5) * 18 + wave, 36, 84));
            const b = Math.round(clamp(92 + (n - 0.5) * 24 + wave * 1.3, 66, 130));
            tc.fillStyle = `rgba(${r}, ${g}, ${b}, 0.86)`;
            tc.fillRect(px - 0.25, py - 0.25, cs + 0.5, cs + 0.5);
            if (n > 0.72) {
              tc.fillStyle = 'rgba(148, 186, 232, 0.12)';
              tc.fillRect(px + cs * 0.1, py + cs * 0.35, cs * 0.8, cs * 0.24);
            }
          }
        }
      }

      // Pass 2: Organic calligraphy brush edges & watercolor nijimi rim
      const rimBase = Math.max(1.3, cs * 0.22);
      tc.lineCap = 'round';
      for (let y = 0; y < ROWS; y++) {
        const rowOff = y * COLS;
        const py = y * cs;
        for (let x = 0; x < COLS; x++) {
          const idx = rowOff + x;
          const own = owner[idx];
          if (own === 0) continue;

          const px = x * cs;
          const n = cellNoise[idx];
          const wobble = (n - 0.5) * cs * 0.16;
          const topOpen = y === 0 || owner[idx - COLS] !== own;
          const botOpen = y === ROWS - 1 || owner[idx + COLS] !== own;
          const leftOpen = x === 0 || owner[idx - 1] !== own;
          const rightOpen = x === COLS - 1 || owner[idx + 1] !== own;
          if (!topOpen && !botOpen && !leftOpen && !rightOpen) continue;

          if (topOpen || leftOpen) {
            tc.strokeStyle = own === 1 ? 'rgba(253, 235, 162, 0.78)' : 'rgba(136, 178, 228, 0.45)';
            tc.lineWidth = Math.max(1, cs * (own === 1 ? 0.16 : 0.14));
            tc.beginPath();
            if (topOpen) { tc.moveTo(px, py + cs * 0.13); tc.lineTo(px + cs, py + cs * 0.13); }
            if (leftOpen) { tc.moveTo(px + cs * 0.13, py); tc.lineTo(px + cs * 0.13, py + cs); }
            tc.stroke();
          }

          tc.strokeStyle = own === 1 ? '#755103' : '#0e1d33';
          tc.lineWidth = rimBase * (0.85 + n * 0.42);
          tc.beginPath();
          if (topOpen) { tc.moveTo(px - 0.3, py + wobble * 0.5); tc.lineTo(px + cs + 0.3, py - wobble * 0.5); }
          if (botOpen) { tc.moveTo(px - 0.3, py + cs - wobble * 0.5); tc.lineTo(px + cs + 0.3, py + cs + wobble * 0.5); }
          if (leftOpen) { tc.moveTo(px + wobble * 0.5, py - 0.3); tc.lineTo(px - wobble * 0.5, py + cs + 0.3); }
          if (rightOpen) { tc.moveTo(px + cs - wobble * 0.5, py - 0.3); tc.lineTo(px + cs + wobble * 0.5, py + cs + 0.3); }
          tc.stroke();
        }
      }

      // Pass 3: Traditional Hanko Seal Emblem (落款) inside each player's domain
      const drawDomainSeal = (pid, prefX, prefY, kanji, col) => {
        const spot = findSealSpot(pid, prefX, prefY);
        if (!spot) return;
        const sx = (spot.x + 0.5) * cs;
        const sy = (spot.y + 0.5) * cs;
        const rad = cs * 1.25;
        tc.save();
        tc.globalAlpha = 0.52;
        tc.strokeStyle = col;
        tc.lineWidth = Math.max(1.1, cs * 0.15);
        tc.strokeRect(sx - rad, sy - rad, rad * 2, rad * 2);
        tc.fillStyle = col;
        tc.font = `900 ${Math.max(9, Math.round(cs * 1.55))}px "Kaiti SC", "STKaiti", Georgia, serif`;
        tc.textAlign = 'center';
        tc.textBaseline = 'middle';
        tc.fillText(kanji, sx, sy + cs * 0.06);
        tc.restore();
      };
      drawDomainSeal(1, 18, 20, '金', '#6e3b03');
      drawDomainSeal(2, 81, 39, '靛', '#cfe2fa');
      tc.restore();
    }

    // ---- Synthesized Traditional Japanese Instruments (Koto, Taiko, Hyōshigi) ----
    function playHyoshigi(high = false) {
      const f1 = high ? 1920 : 1660;
      const f2 = high ? 2860 : 2520;
      ctx.audio.playTone(f1, 0.065, 'sine', 0.22, f1 * 0.92);
      ctx.audio.playTone(f2, 0.045, 'triangle', 0.14, f2 * 0.94);
      ctx.audio.playNoise(0.025, 0.16, 1900, 6400);
    }

    function playKotoNote(freq, vol = 0.2, dur = 0.34) {
      ctx.audio.playNoise(0.022, vol * 0.45, 2400, 7200);
      ctx.audio.playTone(freq * 1.018, dur, 'triangle', vol, freq);
      ctx.audio.playTone(freq * 2, dur * 0.52, 'sine', vol * 0.35, freq * 1.995);
    }

    function playKotoClaimChord(claimedCount, isP1) {
      const scale = isP1
        ? [392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0]
        : [293.66, 329.63, 392.0, 440.0, 493.88, 587.33, 659.25];
      const notes = claimedCount >= 180 ? [0, 1, 2, 3, 5, 6]
        : claimedCount >= 65 ? [0, 2, 3, 5]
        : claimedCount >= 22 ? [0, 2, 3] : [0, 2];

      const stepMs = claimedCount >= 120 ? 44 : 52;
      notes.forEach((idx, i) => {
        const freq = scale[idx];
        const vol = clamp(0.16 + i * 0.02, 0.14, 0.26);
        if (i === 0) playKotoNote(freq, vol, 0.36);
        else ctx.setTimeout(() => playKotoNote(freq, vol, 0.34 + i * 0.04), i * stepMs);
      });
    }

    function playTaikoCut() {
      ctx.audio.playTone(124, 0.42, 'sine', 0.42, 42);
      ctx.audio.playTone(84, 0.48, 'triangle', 0.32, 35);
      ctx.audio.playTone(390, 0.085, 'sawtooth', 0.17, 118);
      ctx.audio.playNoise(0.11, 0.34, 480, 4200);
      ctx.setTimeout(() => {
        ctx.audio.playTone(96, 0.26, 'sine', 0.22, 44);
        ctx.audio.playNoise(0.05, 0.15, 700, 3200);
      }, 95);
    }

    function playBoostDash(isP1) {
      const base = isP1 ? 440 : 349.23;
      ctx.audio.playNoise(0.17, 0.18, 1100, 5200);
      ctx.audio.playTone(base, 0.16, 'triangle', 0.17, base * 1.75);
    }

    function playBrushClash() {
      ctx.audio.playTone(940, 0.13, 'triangle', 0.26, 610);
      ctx.audio.playTone(1410, 0.09, 'sine', 0.18, 1080);
      ctx.audio.playNoise(0.065, 0.24, 1400, 5800);
    }

    function playVictoryFanfare(isP1) {
      const arp = isP1
        ? [392.0, 440.0, 587.33, 659.25, 783.99, 1174.66]
        : [293.66, 329.63, 440.0, 493.88, 587.33, 880.0];
      playTaikoCut();
      arp.forEach((f, i) => ctx.setTimeout(() => playKotoNote(f, 0.22, 0.48), 70 + i * 65));
    }

    // ---- Ambient Gold & Ink Dust Motes ----
    function initAmbientFlecks() {
      ambientFlecks = [];
      for (let i = 0; i < 28; i++) {
        ambientFlecks.push({
          rx: Math.random(), ry: Math.random(),
          vx: (Math.random() - 0.5) * 0.012, vy: -0.006 - Math.random() * 0.012,
          size: 1.4 + Math.random() * 2.4, phase: Math.random() * Math.PI * 2,
          spin: (Math.random() - 0.5) * 2.8, isGold: i % 3 !== 0,
        });
      }
    }

    // ---- Particle & Callout Spawners ----
    function addCallout(text, gx, gy, color = PAL.sumi, dur = 1.15, size = 19) {
      callouts.push({
        text, gx: clamp(gx, 6, COLS - 7), gy: clamp(gy, 4, ROWS - 5),
        rise: 0, color, size, life: dur, maxLife: dur,
      });
    }

    function spawnClaimFlakes(claimedCells, anchorX, anchorY, playerId) {
      const total = claimedCells.length;
      if (total === 0) return;

      claimWaves.push({
        gx: anchorX, gy: anchorY, radius: 0.5,
        maxRadius: clamp(Math.sqrt(total) * 1.9 + 4, 5, 44),
        life: 0.58, maxLife: 0.58, playerId,
      });

      const sampleCount = clamp(Math.round(12 + Math.sqrt(total) * 3.4), 14, 96);
      const stride = Math.max(1, Math.floor(total / sampleCount));
      for (let i = 0; i < total && leafFlakes.length < 240; i += stride) {
        const idx = claimedCells[i];
        const cx = idx % COLS;
        const cy = (idx / COLS) | 0;
        leafFlakes.push({
          gx: cx + (Math.random() - 0.5) * 0.9, gy: cy + (Math.random() - 0.5) * 0.9 - 0.8,
          vx: (Math.random() - 0.5) * 3.6, vy: -1.8 - Math.random() * 2.8,
          rot: Math.random() * Math.PI * 2, vrot: (Math.random() - 0.5) * 9,
          tilt: Math.random() * Math.PI * 2, vtilt: 5 + Math.random() * 7,
          size: 0.42 + Math.random() * 0.58, life: 0.55 + Math.random() * 0.55,
          maxLife: 1.1, playerId,
        });
      }
    }

    function spawnTrailShatter(victim, cutGx, cutGy) {
      const cells = victim.trail.length > 0 ? victim.trail : [{ x: cutGx, y: cutGy }];
      for (let i = 0; i < cells.length; i++) {
        const cell = cells[i];
        const dx = cell.x - cutGx;
        const dy = cell.y - cutGy;
        const d = Math.hypot(dx, dy);
        const outAng = d > 0.2 ? Math.atan2(dy, dx) : Math.random() * Math.PI * 2;
        const count = cells.length > 45 ? 2 : 3;
        for (let k = 0; k < count; k++) {
          const ang = outAng + (Math.random() - 0.5) * 1.9;
          const spd = (5 + Math.random() * 13) / (1 + d * 0.04);
          shatterShards.push({
            gx: cell.x + (Math.random() - 0.5) * 0.5, gy: cell.y + (Math.random() - 0.5) * 0.5,
            vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd - 1.5,
            rot: Math.random() * Math.PI * 2, vrot: (Math.random() - 0.5) * 14,
            len: 0.55 + Math.random() * 0.85, thick: 0.22 + Math.random() * 0.28,
            life: 0.65 + Math.random() * 0.55, maxLife: 1.2,
            playerId: victim.id, isVermilion: d < 2.6 && k === 0,
          });
        }
      }

      for (let i = 0; i < 22; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 6 + Math.random() * 18;
        shatterShards.push({
          gx: cutGx, gy: cutGy, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
          rot: ang, vrot: (Math.random() - 0.5) * 10,
          len: 0.7 + Math.random() * 1.1, thick: 0.25 + Math.random() * 0.25,
          life: 0.5 + Math.random() * 0.45, maxLife: 0.95,
          playerId: victim.id, isVermilion: i % 2 === 0,
        });
      }
    }

    function spawnBrushSplash(gx, gy, playerId, count = 6, speed = 7) {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = speed * (0.4 + Math.random() * 0.8);
        brushDrops.push({
          gx, gy, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
          r: 0.16 + Math.random() * 0.24, life: 0.28 + Math.random() * 0.26,
          maxLife: 0.54, playerId,
        });
      }
    }

    // ---- Player & Round Setup ----
    function makePlayer(id, name, homeX, homeY, dx, dy) {
      return {
        id, name, homeX, homeY, startDir: { dx, dy },
        gx: homeX, gy: homeY, dir: { dx, dy }, stepProgress: 0,
        turnQueue: [], heldDirStack: [],
        trail: [], trailMask: new Uint8Array(TOTAL_CELLS),
        exitAnchor: { x: homeX, y: homeY }, warnedLong: false,
        boostTimer: 0, boostCd: 0, cells: 25, score: 0, alive: true,
        stats: { cuts: 0, bestClaimCells: 0, peakCells: 25 },
      };
    }

    function stampHomeTerritory(p) {
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          owner[(p.homeY + dy) * COLS + (p.homeX + dx)] = p.id;
        }
      }
    }

    function recountTerritories() {
      let c1 = 0;
      let c2 = 0;
      for (let i = 0; i < TOTAL_CELLS; i++) {
        if (owner[i] === 1) c1++;
        else if (owner[i] === 2) c2++;
      }
      state.p1.cells = c1;
      state.p2.cells = c2;
      if (c1 > state.p1.stats.peakCells) state.p1.stats.peakCells = c1;
      if (c2 > state.p2.stats.peakCells) state.p2.stats.peakCells = c2;
    }

    function setupRoundBoard() {
      owner.fill(0);
      leafFlakes = [];
      shatterShards = [];
      claimWaves = [];
      brushDrops = [];
      callouts = [];

      const resetPlayerForRound = (p) => {
        p.gx = p.homeX;
        p.gy = p.homeY;
        p.dir = { dx: p.startDir.dx, dy: p.startDir.dy };
        p.stepProgress = 0;
        p.turnQueue.length = 0;
        p.trail.length = 0;
        p.trailMask.fill(0);
        p.exitAnchor = { x: p.homeX, y: p.homeY };
        p.warnedLong = false;
        p.boostTimer = 0;
        p.boostCd = 0;
        p.alive = true;
      };

      resetPlayerForRound(state.p1);
      resetPlayerForRound(state.p2);
      stampHomeTerritory(state.p1);
      stampHomeTerritory(state.p2);
      recountTerritories();
      territoryDirty = true;

      state.phase = 'intro';
      state.introTimer = 0.72;
      state.roundTimer = ROUND_TIME;
      state.overtime = false;
      state.overtimeTimer = 0;
      state.warned15 = false;
      state.lastCountdownSec = 11;
      state.hitStop = 0;
      state.shake = 0;
      state.cutFlash = null;
      state.roundBannerTitle = '';
      state.roundBannerSub = '';
      state.roundWinner = 0;
    }

    function resetMatch() {
      heldKeys.clear();
      // C2 point-symmetric starting domains: upper-left (18, 20) & lower-right (81, 39)
      const p1 = makePlayer(1, 'P1 金箔', 18, 20, 1, 0);
      const p2 = makePlayer(2, 'P2 靛墨', 81, 39, -1, 0);

      state = {
        phase: 'intro', round: 1, time: 0, physAcc: 0,
        introTimer: 0.72, roundTimer: ROUND_TIME,
        overtime: false, overtimeTimer: 0, warned15: false, lastCountdownSec: 11,
        roundOverTimer: 0, matchOverAge: 0, hitStop: 0, shake: 0,
        winner: 0, roundWinner: 0, roundBannerTitle: '', roundBannerSub: '',
        cutFlash: null, p1, p2,
      };

      computeLayout();
      setupRoundBoard();
      ctx.reportState('playing');
      ctx.reportScore(0);
      updateHud();
      playHyoshigi(false);
    }

    function startNextRound(incrementRound = true) {
      if (incrementRound) state.round += 1;
      setupRoundBoard();
      updateHud();
      playHyoshigi(true);
    }

    function updateHud() {
      if (!state) return;
      ctx.setHudInfo(`P1 ${state.p1.score} : ${state.p2.score} P2 · 第${state.round}局 (先得${getTargetScore()}分)`);
    }

    // ---- Steering, Border Glide & Boost Logic ----
    function isOpposite(a, b) { return a.dx === -b.dx && a.dy === -b.dy; }
    function isSameDir(a, b) { return a.dx === b.dx && a.dy === b.dy; }
    function inBounds(x, y) { return x >= 0 && x < COLS && y >= 0 && y < ROWS; }

    function pushDirectionInput(p, dx, dy) {
      const nd = { dx, dy };
      for (let i = p.heldDirStack.length - 1; i >= 0; i--) {
        if (isSameDir(p.heldDirStack[i], nd)) p.heldDirStack.splice(i, 1);
      }
      p.heldDirStack.push(nd);

      const ref = p.turnQueue.length > 0 ? p.turnQueue[p.turnQueue.length - 1] : p.dir;
      if (!isSameDir(nd, ref) && !isOpposite(nd, ref) && p.turnQueue.length < 2) {
        p.turnQueue.push(nd);
      }
    }

    function releaseDirectionInput(p, dx, dy) {
      for (let i = p.heldDirStack.length - 1; i >= 0; i--) {
        if (p.heldDirStack[i].dx === dx && p.heldDirStack[i].dy === dy) p.heldDirStack.splice(i, 1);
      }
    }

    function pickSafePerpendicular(p, preferSign = 0) {
      const cands = p.dir.dx !== 0
        ? [
            { dx: 0, dy: preferSign !== 0 ? preferSign : (p.gy < ROWS / 2 ? 1 : -1) },
            { dx: 0, dy: preferSign !== 0 ? -preferSign : (p.gy < ROWS / 2 ? -1 : 1) },
          ]
        : [
            { dx: preferSign !== 0 ? preferSign : (p.gx < COLS / 2 ? 1 : -1), dy: 0 },
            { dx: preferSign !== 0 ? -preferSign : (p.gx < COLS / 2 ? -1 : 1), dy: 0 },
          ];

      let fallback = null;
      for (const d of cands) {
        const nx = p.gx + d.dx;
        const ny = p.gy + d.dy;
        if (!inBounds(nx, ny)) continue;
        if (!fallback) fallback = d;
        if (p.trailMask[ny * COLS + nx] === 0) return d;
      }
      return fallback || cands[0];
    }

    function chooseOutgoingDir(p) {
      let turned = false;
      while (p.turnQueue.length > 0) {
        const cand = p.turnQueue.shift();
        if (isSameDir(cand, p.dir) || isOpposite(cand, p.dir)) continue;
        if (inBounds(p.gx + cand.dx, p.gy + cand.dy)) {
          p.dir = cand;
          turned = true;
          break;
        }
      }

      if (!turned && p.heldDirStack.length > 0) {
        const held = p.heldDirStack[p.heldDirStack.length - 1];
        if (!isSameDir(held, p.dir) && !isOpposite(held, p.dir) && inBounds(p.gx + held.dx, p.gy + held.dy)) {
          p.dir = { dx: held.dx, dy: held.dy };
          turned = true;
        }
      }

      if (!inBounds(p.gx + p.dir.dx, p.gy + p.dir.dy)) {
        p.dir = pickSafePerpendicular(p, 0);
        spawnBrushSplash(p.gx, p.gy, p.id, 3, 4.5);
        ctx.audio.playNoise(0.02, 0.05, 1600, 4600);
      } else if (turned && p.trail.length > 0) {
        ctx.audio.playNoise(0.018, 0.035, 1500, 4200);
      }
    }

    function triggerBoost(p) {
      if (state.phase !== 'play' || p.boostCd > 0) return;
      p.boostTimer = BOOST_DUR;
      p.boostCd = BOOST_CD;
      playBoostDash(p.id === 1);
      spawnBrushSplash(p.gx, p.gy, p.id, 9, 10);
      addCallout('疾笔!', p.gx, p.gy - 2.2, p.id === 1 ? PAL.goldDark : PAL.indigo, 0.75, 17);
    }

    // ---- Proper Border Flood-Fill Territory Claiming ----
    function claimTerritory(p, entryGx, entryGy) {
      const q = p.id === 1 ? state.p2 : state.p1;
      const newlyClaimed = [];
      let stolenCount = 0;

      for (let i = 0; i < p.trail.length; i++) {
        const tc = p.trail[i];
        const idx = tc.y * COLS + tc.x;
        p.trailMask[idx] = 0;
        if (owner[idx] !== p.id) {
          if (owner[idx] === q.id) stolenCount++;
          owner[idx] = p.id;
          newlyClaimed.push(idx);
        }
      }
      p.trail.length = 0;
      p.warnedLong = false;

      // Flood-fill from all 4 map borders over cells NOT owned by p
      bfsVisited.fill(0);
      let head = 0;
      let tail = 0;

      for (let x = 0; x < COLS; x++) {
        if (owner[x] !== p.id && !bfsVisited[x]) { bfsVisited[x] = 1; bfsQueue[tail++] = x; }
        const botIdx = (ROWS - 1) * COLS + x;
        if (owner[botIdx] !== p.id && !bfsVisited[botIdx]) { bfsVisited[botIdx] = 1; bfsQueue[tail++] = botIdx; }
      }
      for (let y = 1; y < ROWS - 1; y++) {
        const leftIdx = y * COLS;
        if (owner[leftIdx] !== p.id && !bfsVisited[leftIdx]) { bfsVisited[leftIdx] = 1; bfsQueue[tail++] = leftIdx; }
        const rightIdx = y * COLS + (COLS - 1);
        if (owner[rightIdx] !== p.id && !bfsVisited[rightIdx]) { bfsVisited[rightIdx] = 1; bfsQueue[tail++] = rightIdx; }
      }

      while (head < tail) {
        const curr = bfsQueue[head++];
        const cx = curr % COLS;
        const cy = (curr / COLS) | 0;
        if (cx > 0) { const ni = curr - 1; if (!bfsVisited[ni] && owner[ni] !== p.id) { bfsVisited[ni] = 1; bfsQueue[tail++] = ni; } }
        if (cx < COLS - 1) { const ni = curr + 1; if (!bfsVisited[ni] && owner[ni] !== p.id) { bfsVisited[ni] = 1; bfsQueue[tail++] = ni; } }
        if (cy > 0) { const ni = curr - COLS; if (!bfsVisited[ni] && owner[ni] !== p.id) { bfsVisited[ni] = 1; bfsQueue[tail++] = ni; } }
        if (cy < ROWS - 1) { const ni = curr + COLS; if (!bfsVisited[ni] && owner[ni] !== p.id) { bfsVisited[ni] = 1; bfsQueue[tail++] = ni; } }
      }

      // Every cell not reached from border is enclosed -> claim it (can steal opponent cells!)
      for (let idx = 0; idx < TOTAL_CELLS; idx++) {
        if (!bfsVisited[idx] && owner[idx] !== p.id) {
          if (owner[idx] === q.id) stolenCount++;
          owner[idx] = p.id;
          newlyClaimed.push(idx);
        }
      }

      const gained = newlyClaimed.length;
      if (gained > p.stats.bestClaimCells) p.stats.bestClaimCells = gained;
      recountTerritories();
      territoryDirty = true;

      const qIdx = q.gy * COLS + q.gx;
      if (q.cells > 0 && q.trail.length === 0 && owner[qIdx] !== q.id) {
        q.exitAnchor = { x: q.gx, y: q.gy };
        q.trail.push({ x: q.gx, y: q.gy });
        q.trailMask[qIdx] = 1;
      }

      if (gained > 0) {
        spawnClaimFlakes(newlyClaimed, entryGx, entryGy, p.id);
        playKotoClaimChord(gained, p.id === 1);

        const pctStr = ((gained / TOTAL_CELLS) * 100).toFixed(1);
        const col = p.id === 1 ? PAL.goldDark : PAL.indigo;
        if (gained >= 240) {
          state.hitStop = Math.max(state.hitStop, 0.055);
          state.shake = Math.max(state.shake, 7.5);
          addCallout(`一笔乾坤! +${pctStr}%`, entryGx, entryGy - 2.6, col, 1.45, 23);
        } else if (gained >= 85) {
          state.shake = Math.max(state.shake, 4.5);
          addCallout(`大手笔! +${pctStr}%`, entryGx, entryGy - 2.4, col, 1.25, 20);
        } else if (gained >= 25) {
          addCallout(`妙笔封疆 +${pctStr}%`, entryGx, entryGy - 2.2, col, 1.1, 18);
        } else {
          addCallout(`封疆 +${pctStr}%`, entryGx, entryGy - 2.0, col, 0.85, 16);
        }
        if (stolenCount >= 20) {
          addCallout(p.id === 1 ? '蚕食靛疆!' : '破金夺地!', entryGx, entryGy + 2.4, PAL.vermilion, 1.15, 17);
        }
      }

      if (q.cells === 0) {
        endRound(p.id, '吞并全境!', `${p.name} 将对手疆域尽数合围吞没!`, { x: q.gx, y: q.gy, victim: q.id });
      } else if (state.overtime && state.p1.cells !== state.p2.cells) {
        const winId = state.p1.cells > state.p2.cells ? 1 : 2;
        endRound(winId, '加时破局!', `${winId === 1 ? state.p1.name : state.p2.name} 率先夺得领地优势!`, null);
      }
    }

    // ---- Round & Match Resolution ----
    function endRound(winnerId, title, subtitle, cutInfo) {
      if (state.phase !== 'play') return;
      state.phase = 'roundover';
      state.roundWinner = winnerId;
      state.roundBannerTitle = title;
      state.roundBannerSub = subtitle;
      state.roundOverTimer = 1.75;

      if (cutInfo) {
        const victim = cutInfo.victim === 1 ? state.p1 : state.p2;
        victim.alive = false;
        state.hitStop = 0.14;
        state.shake = 13;
        state.cutFlash = { gx: cutInfo.x, gy: cutInfo.y, life: 0.52, maxLife: 0.52 };
        spawnTrailShatter(victim, cutInfo.x, cutInfo.y);
        victim.trail.length = 0;
        victim.trailMask.fill(0);
        playTaikoCut();
        addCallout(title, cutInfo.x, cutInfo.y - 2.5, PAL.vermilion, 1.45, 23);
      } else {
        state.shake = 7;
        playHyoshigi(true);
      }

      if (winnerId === 1 || winnerId === 2) {
        const winP = winnerId === 1 ? state.p1 : state.p2;
        winP.score += 1;
        ctx.reportScore(Math.max(state.p1.score, state.p2.score));
        updateHud();
        if (winP.score >= getTargetScore()) state.roundOverTimer = 1.5;
      }
    }

    function resolveTimeUp() {
      if (state.phase !== 'play') return;
      const c1 = state.p1.cells;
      const c2 = state.p2.cells;
      const p1Pct = ((c1 / TOTAL_CELLS) * 100).toFixed(1);
      const p2Pct = ((c2 / TOTAL_CELLS) * 100).toFixed(1);

      if (c1 > c2) endRound(1, '时限裁决 · 金箔胜!', `领地占比 ${p1Pct}% 对 ${p2Pct}%`, null);
      else if (c2 > c1) endRound(2, '时限裁决 · 靛墨胜!', `领地占比 ${p2Pct}% 对 ${p1Pct}%`, null);
      else if (!state.overtime) {
        state.overtime = true;
        state.overtimeTimer = 15.0;
        playHyoshigi(true);
        addCallout('平分秋色! 加时决胜!', COLS * 0.5, ROWS * 0.5, PAL.vermilion, 1.5, 22);
      } else {
        endRound(0, '疆域平局 · 重赛此局!', `双方同为 ${p1Pct}%`, null);
      }
    }

    // ---- 120Hz Fixed-Timestep Grid Physics & Collision Engine ----
    function stepPhysics() {
      if (state.phase !== 'play') return;
      const { p1, p2 } = state;

      if (p1.boostTimer > 0) p1.boostTimer = Math.max(0, p1.boostTimer - STEP_DT);
      if (p1.boostCd > 0) p1.boostCd = Math.max(0, p1.boostCd - STEP_DT);
      if (p2.boostTimer > 0) p2.boostTimer = Math.max(0, p2.boostTimer - STEP_DT);
      if (p2.boostCd > 0) p2.boostCd = Math.max(0, p2.boostCd - STEP_DT);

      p1.stepProgress += BASE_SPEED * (p1.boostTimer > 0 ? BOOST_MULT : 1) * STEP_DT;
      p2.stepProgress += BASE_SPEED * (p2.boostTimer > 0 ? BOOST_MULT : 1) * STEP_DT;

      if (p1.boostTimer > 0 && Math.random() < 0.35) {
        spawnBrushSplash(p1.gx + p1.dir.dx * p1.stepProgress, p1.gy + p1.dir.dy * p1.stepProgress, 1, 1, 4);
      }
      if (p2.boostTimer > 0 && Math.random() < 0.35) {
        spawnBrushSplash(p2.gx + p2.dir.dx * p2.stepProgress, p2.gy + p2.dir.dy * p2.stepProgress, 2, 1, 4);
      }

      const s1 = p1.stepProgress >= 1;
      const s2 = p2.stepProgress >= 1;
      if (!s1 && !s2) return;

      const nx1 = s1 ? p1.gx + p1.dir.dx : p1.gx;
      const ny1 = s1 ? p1.gy + p1.dir.dy : p1.gy;
      const nx2 = s2 ? p2.gx + p2.dir.dx : p2.gx;
      const ny2 = s2 ? p2.gy + p2.dir.dy : p2.gy;

      // 1. Check Head-On Collision (same destination cell, cell-swap, or head-to-head edge meet)
      const bothSameCell = s1 && s2 && nx1 === nx2 && ny1 === ny2;
      const edgeSwap = s1 && s2 && nx1 === p2.gx && ny1 === p2.gy && nx2 === p1.gx && ny2 === p1.gy;
      const p1IntoP2Head = s1 && !s2 && nx1 === p2.gx && ny1 === p2.gy && p2.gx + p2.dir.dx === p1.gx && p2.gy + p2.dir.dy === p1.gy;
      const p2IntoP1Head = !s1 && s2 && nx2 === p1.gx && ny2 === p1.gy && p1.gx + p1.dir.dx === p2.gx && p1.gy + p1.dir.dy === p2.gy;

      if (bothSameCell || edgeSwap || p1IntoP2Head || p2IntoP1Head) {
        const idx1 = ny1 * COLS + nx1;
        const idx2 = ny2 * COLS + nx2;
        const effLen1 = owner[idx1] === 1 && p1.trail.length === 0 ? 0 : p1.trail.length + (s1 && owner[idx1] !== 1 ? 1 : 0);
        const effLen2 = owner[idx2] === 2 && p2.trail.length === 0 ? 0 : p2.trail.length + (s2 && owner[idx2] !== 2 ? 1 : 0);

        if (effLen1 < effLen2) {
          if (s1) {
            p1.stepProgress -= 1; p1.gx = nx1; p1.gy = ny1;
            if (owner[idx1] === 1 && p1.trail.length > 0) claimTerritory(p1, nx1, ny1);
          }
          p1.stats.cuts += 1;
          endRound(1, '短线破敌!', `迎头交锋 · P1墨线更短 (${effLen1} < ${effLen2}) 获胜!`, { x: nx2, y: ny2, victim: 2 });
          return;
        }
        if (effLen2 < effLen1) {
          if (s2) {
            p2.stepProgress -= 1; p2.gx = nx2; p2.gy = ny2;
            if (owner[idx2] === 2 && p2.trail.length > 0) claimTerritory(p2, nx2, ny2);
          }
          p2.stats.cuts += 1;
          endRound(2, '短线破敌!', `迎头交锋 · P2墨线更短 (${effLen2} < ${effLen1}) 获胜!`, { x: nx1, y: ny1, victim: 1 });
          return;
        }

        // Exact trail-length tie -> dramatic brush clash & 90° deflection!
        p1.stepProgress = 0;
        p2.stepProgress = 0;
        p1.dir = pickSafePerpendicular(p1, -1);
        p2.dir = pickSafePerpendicular(p2, 1);
        const mx = (p1.gx + p2.gx) * 0.5;
        const my = (p1.gy + p2.gy) * 0.5;
        spawnBrushSplash(mx, my, 1, 10, 11);
        spawnBrushSplash(mx, my, 2, 10, 11);
        state.shake = Math.max(state.shake, 7);
        playBrushClash();
        addCallout('双锋相抵!', mx, my - 2.2, PAL.vermilion, 1.0, 20);
        return;
      }

      // 2. Check Opponent Trail Cuts
      const nIdx1 = ny1 * COLS + nx1;
      const nIdx2 = ny2 * COLS + nx2;
      const p1CutP2 = s1 && p2.trailMask[nIdx1] === 1;
      const p2CutP1 = s2 && p1.trailMask[nIdx2] === 1;

      if (p1CutP2 && p2CutP1) {
        spawnTrailShatter(p1, nx2, ny2);
        spawnTrailShatter(p2, nx1, ny1);
        p1.trail.length = 0; p2.trail.length = 0;
        p1.trailMask.fill(0); p2.trailMask.fill(0);
        playTaikoCut();
        endRound(0, '双笔齐断!', '双方同时斩断敌线 · 此局重赛', null);
        return;
      }
      if (p1CutP2) {
        p1.stepProgress -= 1; p1.gx = nx1; p1.gy = ny1;
        const longGreed = p2.trail.length >= 34;
        if (owner[nIdx1] === 1 && p1.trail.length > 0) claimTerritory(p1, nx1, ny1);
        p1.stats.cuts += 1;
        endRound(1, longGreed ? '斩断贪念!' : '断墨斩线!', 'P1 金箔斩断对手墨线 · 赢下此局', { x: nx1, y: ny1, victim: 2 });
        return;
      }
      if (p2CutP1) {
        p2.stepProgress -= 1; p2.gx = nx2; p2.gy = ny2;
        const longGreed = p1.trail.length >= 34;
        if (owner[nIdx2] === 2 && p2.trail.length > 0) claimTerritory(p2, nx2, ny2);
        p2.stats.cuts += 1;
        endRound(2, longGreed ? '斩断贪念!' : '断墨斩线!', 'P2 靛墨斩断对手金线 · 赢下此局', { x: nx2, y: ny2, victim: 1 });
        return;
      }

      // 3. Check Self-Trail Cuts
      const p1Self = s1 && p1.trailMask[nIdx1] === 1;
      const p2Self = s2 && p2.trailMask[nIdx2] === 1;
      if (p1Self && p2Self) { endRound(0, '双双自断!', '同时触碰己线 · 此局重赛', null); return; }
      if (p1Self) { endRound(2, '自断金线!', 'P1 误触己方未合围画线 · P2 获胜', { x: nx1, y: ny1, victim: 1 }); return; }
      if (p2Self) { endRound(1, '自断墨线!', 'P2 误触己方未合围画线 · P1 获胜', { x: nx2, y: ny2, victim: 2 }); return; }

      // 4. Advance Players & Trigger Flood-Fill Claim on Territory Re-entry
      const advanceOne = (p, nx, ny, nIdx) => {
        if (state.phase !== 'play') return;
        const prevX = p.gx;
        const prevY = p.gy;
        p.stepProgress -= 1;
        p.gx = nx;
        p.gy = ny;

        if (owner[nIdx] === p.id) {
          if (p.trail.length > 0) claimTerritory(p, nx, ny);
        } else {
          if (p.trail.length === 0) {
            p.exitAnchor = { x: prevX, y: prevY };
            p.warnedLong = false;
          }
          p.trail.push({ x: nx, y: ny });
          p.trailMask[nIdx] = 1;
          if (p.trail.length === 36 && !p.warnedLong) {
            p.warnedLong = true;
            addCallout('孤军深入!', nx, ny - 2.2, PAL.vermilion, 0.95, 16);
          }
        }
        if (state.phase === 'play') chooseOutgoingDir(p);
      };

      if (s1) advanceOne(p1, nx1, ny1, nIdx1);
      if (s2) advanceOne(p2, nx2, ny2, nIdx2);
    }

    // ---- Main Frame Update ----
    function updateParticles(dt) {
      for (const af of ambientFlecks) {
        af.rx += af.vx * dt;
        af.ry += af.vy * dt;
        af.phase += af.spin * dt;
        if (af.ry < -0.04) { af.ry = 1.04; af.rx = Math.random(); }
        if (af.rx < -0.04) af.rx = 1.04;
        if (af.rx > 1.04) af.rx = -0.04;
      }

      for (let i = leafFlakes.length - 1; i >= 0; i--) {
        const f = leafFlakes[i];
        f.life -= dt;
        if (f.life <= 0) { leafFlakes.splice(i, 1); continue; }
        f.gx += f.vx * dt;
        f.gy += f.vy * dt;
        f.vy += 6.2 * dt;
        f.vx *= 1 - 1.8 * dt;
        f.rot += f.vrot * dt;
        f.tilt += f.vtilt * dt;
      }

      for (let i = claimWaves.length - 1; i >= 0; i--) {
        const w = claimWaves[i];
        w.life -= dt;
        if (w.life <= 0) { claimWaves.splice(i, 1); continue; }
        const prog = 1 - w.life / w.maxLife;
        w.radius = lerp(0.8, w.maxRadius, 1 - Math.pow(1 - prog, 2.4));
      }

      for (let i = shatterShards.length - 1; i >= 0; i--) {
        const s = shatterShards[i];
        s.life -= dt;
        if (s.life <= 0) { shatterShards.splice(i, 1); continue; }
        s.gx += s.vx * dt;
        s.gy += s.vy * dt;
        s.vx *= 1 - 2.6 * dt;
        s.vy = s.vy * (1 - 2.6 * dt) + 8.5 * dt;
        s.rot += s.vrot * dt;
      }

      for (let i = brushDrops.length - 1; i >= 0; i--) {
        const d = brushDrops[i];
        d.life -= dt;
        if (d.life <= 0) { brushDrops.splice(i, 1); continue; }
        d.gx += d.vx * dt;
        d.gy += d.vy * dt;
        d.vx *= 1 - 4.2 * dt;
        d.vy *= 1 - 4.2 * dt;
      }

      for (let i = callouts.length - 1; i >= 0; i--) {
        const co = callouts[i];
        co.life -= dt;
        co.rise += 18 * dt;
        if (co.life <= 0) callouts.splice(i, 1);
      }

      if (state.cutFlash) {
        state.cutFlash.life -= dt;
        if (state.cutFlash.life <= 0) state.cutFlash = null;
      }
    }

    function update(rawDt) {
      const dt = clamp(rawDt, 0, 0.05);
      state.time += dt;
      state.shake = Math.max(0, state.shake - dt * 32);

      if (tutorialTimer > 0) {
        tutorialTimer = Math.max(0, tutorialTimer - dt * (tutorialDismissed ? 3.2 : 1));
      }
      updateParticles(dt);

      if (state.hitStop > 0) {
        state.hitStop = Math.max(0, state.hitStop - dt);
        return;
      }

      if (state.phase === 'intro') {
        state.introTimer -= dt;
        if (state.introTimer <= 0) {
          state.phase = 'play';
          chooseOutgoingDir(state.p1);
          chooseOutgoingDir(state.p2);
        }
        return;
      }

      if (state.phase === 'play') {
        if (!state.overtime) {
          state.roundTimer = Math.max(0, state.roundTimer - dt);
          if (state.roundTimer <= 15 && !state.warned15) {
            state.warned15 = true;
            addCallout('最后十五秒!', COLS * 0.5, ROWS * 0.5, PAL.vermilion, 1.25, 21);
            playHyoshigi(false);
          }
          if (state.roundTimer <= 10 && state.roundTimer > 0) {
            const sec = Math.ceil(state.roundTimer);
            if (sec < state.lastCountdownSec) {
              state.lastCountdownSec = sec;
              ctx.audio.playTone(sec <= 3 ? 1320 : 980, 0.05, 'sine', 0.12);
            }
          }
        } else {
          state.overtimeTimer = Math.max(0, state.overtimeTimer - dt);
        }

        state.physAcc += dt;
        let safety = 0;
        while (state.physAcc >= STEP_DT && state.phase === 'play' && safety < 16) {
          state.physAcc -= STEP_DT;
          stepPhysics();
          safety++;
        }

        if (state.phase === 'play') {
          if (!state.overtime && state.roundTimer <= 0) resolveTimeUp();
          else if (state.overtime && state.overtimeTimer <= 0) resolveTimeUp();
        }
        return;
      }

      if (state.phase === 'roundover') {
        state.roundOverTimer -= dt;
        if (state.roundOverTimer <= 0) {
          const target = getTargetScore();
          if (state.p1.score >= target || state.p2.score >= target) {
            state.phase = 'matchover';
            state.matchOverAge = 0;
            state.winner = state.p1.score >= target ? 1 : 2;
            ctx.reportState('won');
            playVictoryFanfare(state.winner === 1);
          } else {
            startNextRound(state.roundWinner !== 0);
          }
        }
        return;
      }

      if (state.phase === 'matchover') state.matchOverAge += dt;
    }

    // ---- Drawing Helpers ----
    function drawRoundRect(x, y, w, h, r) {
      const rr = Math.min(r, w * 0.5, h * 0.5);
      c.beginPath();
      c.moveTo(x + rr, y);
      c.arcTo(x + w, y, x + w, y + h, rr);
      c.arcTo(x + w, y + h, x, y + h, rr);
      c.arcTo(x, y + h, x, y, rr);
      c.arcTo(x, y, x + w, y, rr);
      c.closePath();
    }

    function drawGalleryBackdrop() {
      const bgGrad = c.createLinearGradient(0, 0, 0, H);
      bgGrad.addColorStop(0, '#ded3be');
      bgGrad.addColorStop(0.55, '#d2c4ab');
      bgGrad.addColorStop(1, '#bfb094');
      c.fillStyle = bgGrad;
      c.fillRect(0, 0, W, H);

      c.strokeStyle = 'rgba(82, 65, 44, 0.05)';
      c.lineWidth = 1;
      c.beginPath();
      for (let y = 8; y < H; y += 6) { c.moveTo(0, y); c.lineTo(W, y); }
      c.stroke();

      for (const af of ambientFlecks) {
        const shimmer = 0.35 + 0.65 * Math.abs(Math.sin(af.phase));
        c.save();
        c.translate(af.rx * W, af.ry * H);
        c.rotate(af.phase * 0.5);
        c.fillStyle = af.isGold ? `rgba(218, 165, 32, ${0.24 * shimmer})` : `rgba(31, 58, 95, ${0.14 * shimmer})`;
        c.fillRect(-af.size * 0.5, -af.size * 0.5, af.size, af.size * 0.75);
        c.restore();
      }
    }

    function drawByobuScreenFrame() {
      const { x, y, w, h, frame } = board;
      const ox = x - frame;
      const oy = y - frame;
      const ow = w + frame * 2;
      const oh = h + frame * 2;

      c.save();
      c.shadowColor = 'rgba(24, 18, 12, 0.34)';
      c.shadowBlur = 24;
      c.shadowOffsetY = 8;
      drawRoundRect(ox, oy, ow, oh, 6);
      c.fillStyle = PAL.lacquer;
      c.fill();
      c.restore();

      drawRoundRect(ox, oy, ow, oh, 6);
      c.fillStyle = PAL.lacquer;
      c.fill();
      c.strokeStyle = '#4f3d2d';
      c.lineWidth = 1.5;
      c.stroke();

      // Inner gold-brocade silk mounting rim (金襴縁)
      const brocadeInset = Math.max(4, frame * 0.38);
      c.fillStyle = '#4a3b28';
      c.fillRect(ox + brocadeInset, oy + brocadeInset, ow - brocadeInset * 2, oh - brocadeInset * 2);
      c.strokeStyle = 'rgba(218, 172, 64, 0.62)';
      c.lineWidth = 1.1;
      c.strokeRect(ox + brocadeInset + 0.5, oy + brocadeInset + 0.5, ow - brocadeInset * 2 - 1, oh - brocadeInset * 2 - 1);

      // Engraved brass corner fittings (金具 kanagu)
      const kLen = Math.min(24, frame * 1.9);
      const kThick = Math.max(3, brocadeInset * 0.85);
      c.fillStyle = PAL.goldBright;
      for (const [cx, cy, sx, sy] of [[ox, oy, 1, 1], [ox + ow, oy, -1, 1], [ox, oy + oh, 1, -1], [ox + ow, oy + oh, -1, -1]]) {
        c.beginPath();
        c.moveTo(cx, cy);
        c.lineTo(cx + sx * kLen, cy);
        c.lineTo(cx + sx * kLen, cy + sy * kThick);
        c.lineTo(cx + sx * kThick, cy + sy * kThick);
        c.lineTo(cx + sx * kThick, cy + sy * kLen);
        c.lineTo(cx, cy + sy * kLen);
        c.closePath();
        c.fill();
      }

      c.drawImage(washiLayer, x, y, w, h);
      if (territoryDirty) rebuildTerritoryLayer();
      c.drawImage(terrLayer, x, y, w, h);

      c.strokeStyle = 'rgba(54, 40, 24, 0.35)';
      c.lineWidth = 1;
      c.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    }

    function drawLiveTrail(p) {
      if (p.trail.length === 0 || !p.alive) return;
      const cs = board.cell;
      const len = p.trail.length;
      const danger = clamp((len - 12) / 26, 0, 1);
      const pulse = 0.5 + 0.5 * Math.sin(state.time * (6 + danger * 13));
      const headVisX = cellToScreenX(p.gx + p.dir.dx * p.stepProgress);
      const headVisY = cellToScreenY(p.gy + p.dir.dy * p.stepProgress);

      c.save();
      c.lineCap = 'round';
      c.lineJoin = 'round';

      const buildTrailPath = () => {
        c.beginPath();
        c.moveTo(cellToScreenX(p.exitAnchor.x), cellToScreenY(p.exitAnchor.y));
        for (let i = 0; i < len; i++) c.lineTo(cellToScreenX(p.trail[i].x), cellToScreenY(p.trail[i].y));
        c.lineTo(headVisX, headVisY);
      };

      if (danger > 0.08) {
        buildTrailPath();
        c.strokeStyle = `rgba(224, 64, 52, ${(0.18 + 0.42 * pulse) * danger})`;
        c.lineWidth = cs * (1.05 + 0.38 * pulse * danger);
        c.stroke();
      }

      buildTrailPath();
      c.strokeStyle = p.id === 1 ? '#8a6204' : '#0f2038';
      c.lineWidth = Math.max(2.6, cs * 0.76);
      c.stroke();

      buildTrailPath();
      c.strokeStyle = p.id === 1
        ? (danger > 0.45 && pulse > 0.62 ? '#ffe58f' : PAL.goldBright)
        : (danger > 0.45 && pulse > 0.62 ? '#6ca3e3' : PAL.indigoBright);
      c.lineWidth = Math.max(1.8, cs * 0.52);
      c.stroke();

      buildTrailPath();
      c.strokeStyle = p.id === 1 ? 'rgba(255, 246, 196, 0.75)' : 'rgba(196, 222, 252, 0.62)';
      c.lineWidth = Math.max(0.9, cs * 0.17);
      c.stroke();

      if (len >= 24) {
        const badgeScale = 0.92 + 0.12 * pulse;
        c.save();
        c.translate(headVisX, headVisY - cs * 1.9);
        c.scale(badgeScale, badgeScale);
        c.font = `900 ${Math.max(10, Math.round(cs * 1.15))}px "PingFang SC", system-ui, sans-serif`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.lineWidth = 3;
        c.strokeStyle = PAL.washiLight;
        const txt = `险 ${len}`;
        c.strokeText(txt, 0, 0);
        c.fillStyle = PAL.vermilion;
        c.fillText(txt, 0, 0);
        c.restore();
      }
      c.restore();
    }

    function drawCalligraphyBrushHead(p) {
      if (!p.alive) return;
      const cs = board.cell;
      const vx = cellToScreenX(p.gx + p.dir.dx * p.stepProgress);
      const vy = cellToScreenY(p.gy + p.dir.dy * p.stepProgress);
      const isP1 = p.id === 1;
      const boosting = p.boostTimer > 0;

      c.save();
      c.translate(vx, vy);

      if (boosting) {
        const auraR = cs * (1.25 + 0.22 * Math.sin(state.time * 24));
        c.beginPath();
        c.arc(0, 0, auraR, 0, Math.PI * 2);
        c.fillStyle = isP1 ? 'rgba(245, 210, 100, 0.34)' : 'rgba(96, 155, 230, 0.34)';
        c.fill();
        c.strokeStyle = isP1 ? PAL.goldFoil : PAL.indigoMist;
        c.lineWidth = 2;
        c.stroke();
      } else if (p.boostCd > 0) {
        const readyFrac = 1 - p.boostCd / BOOST_CD;
        c.beginPath();
        c.arc(0, 0, cs * 0.92, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * readyFrac);
        c.strokeStyle = isP1 ? 'rgba(184, 134, 11, 0.45)' : 'rgba(31, 58, 95, 0.45)';
        c.lineWidth = 1.6;
        c.stroke();
      }

      c.beginPath();
      c.arc(0, 0, cs * 0.56, 0, Math.PI * 2);
      c.fillStyle = isP1 ? PAL.goldFoil : PAL.indigoBright;
      c.fill();
      c.lineWidth = 1.8;
      c.strokeStyle = isP1 ? '#5c3f02' : '#0b182b';
      c.stroke();

      // 3/4-perspective tilted Japanese fude (毛笔) brush tuft & bamboo handle
      const trailX = -p.dir.dx * cs * (boosting ? 0.55 : 0.32);
      const trailY = -p.dir.dy * cs * (boosting ? 0.55 : 0.32);
      const liftX = (isP1 ? -0.55 : 0.55) * cs + trailX * 0.4;
      const liftY = -cs * 1.65 + trailY * 0.35;

      c.beginPath();
      c.moveTo(0, cs * 0.2);
      c.lineTo(liftX + cs * 0.45, cs * 0.45);
      c.strokeStyle = 'rgba(28, 22, 16, 0.2)';
      c.lineWidth = cs * 0.55;
      c.lineCap = 'round';
      c.stroke();

      c.beginPath();
      c.moveTo(trailX * 0.35, trailY * 0.35);
      c.quadraticCurveTo(liftX * 0.45 - cs * 0.34, liftY * 0.45, liftX, liftY);
      c.lineTo(liftX + cs * 0.36, liftY + cs * 0.1);
      c.quadraticCurveTo(liftX * 0.45 + cs * 0.34, liftY * 0.45 + cs * 0.12, trailX * 0.35, trailY * 0.35);
      c.closePath();
      const tuftGrad = c.createLinearGradient(0, 0, liftX, liftY);
      tuftGrad.addColorStop(0, isP1 ? PAL.goldFoil : PAL.indigoBright);
      tuftGrad.addColorStop(0.55, isP1 ? PAL.gold : PAL.indigoDark);
      tuftGrad.addColorStop(1, isP1 ? '#f7f1e3' : '#efe7d6');
      c.fillStyle = tuftGrad;
      c.fill();
      c.strokeStyle = 'rgba(30, 24, 18, 0.55)';
      c.lineWidth = 1;
      c.stroke();

      const shaftEndX = liftX * 2.15 + cs * 0.18;
      const shaftEndY = liftY * 2.05;
      c.beginPath();
      c.moveTo(liftX + cs * 0.18, liftY + cs * 0.05);
      c.lineTo(shaftEndX, shaftEndY);
      c.strokeStyle = isP1 ? '#5e3a1e' : '#1f2836';
      c.lineWidth = Math.max(3, cs * 0.44);
      c.lineCap = 'round';
      c.stroke();

      c.beginPath();
      c.arc(liftX + cs * 0.18, liftY + cs * 0.05, Math.max(2, cs * 0.25), 0, Math.PI * 2);
      c.fillStyle = isP1 ? PAL.goldFoil : PAL.vermilionBright;
      c.fill();

      c.font = `900 ${Math.max(10, Math.round(cs * 1.05))}px "PingFang SC", Georgia, sans-serif`;
      c.textAlign = 'center';
      c.textBaseline = 'bottom';
      c.lineWidth = 3;
      c.strokeStyle = PAL.washiLight;
      const tag = isP1 ? 'P1' : 'P2';
      c.strokeText(tag, shaftEndX, shaftEndY - 3);
      c.fillStyle = isP1 ? PAL.goldDark : PAL.indigo;
      c.fillText(tag, shaftEndX, shaftEndY - 3);
      c.restore();
    }

    function drawDynamicEffects() {
      const cs = board.cell;

      for (const w of claimWaves) {
        const alpha = clamp(w.life / w.maxLife, 0, 1);
        c.save();
        c.beginPath();
        c.arc(cellToScreenX(w.gx), cellToScreenY(w.gy), w.radius * cs, 0, Math.PI * 2);
        c.strokeStyle = w.playerId === 1 ? `rgba(245, 210, 100, ${alpha * 0.72})` : `rgba(110, 166, 232, ${alpha * 0.72})`;
        c.lineWidth = Math.max(2, cs * 0.45 * alpha);
        c.stroke();
        c.restore();
      }

      // Fluttering 3D-foreshortened gold-leaf flakes & indigo blossoms
      for (const f of leafFlakes) {
        const alpha = clamp(f.life / Math.min(0.4, f.maxLife), 0, 1);
        const sz = cs * f.size;
        const flip = Math.cos(f.tilt);
        c.save();
        c.translate(cellToScreenX(f.gx), cellToScreenY(f.gy));
        c.rotate(f.rot);
        c.scale(1, Math.max(0.18, Math.abs(flip)));
        c.globalAlpha = alpha;
        if (f.playerId === 1) {
          c.fillStyle = flip > 0 ? PAL.goldFoil : PAL.gold;
          c.fillRect(-sz * 0.5, -sz * 0.5, sz, sz);
          c.strokeStyle = PAL.goldPale;
          c.lineWidth = 0.7;
          c.strokeRect(-sz * 0.5, -sz * 0.5, sz, sz);
        } else {
          c.fillStyle = flip > 0 ? PAL.indigoMist : PAL.indigo;
          c.beginPath();
          c.moveTo(0, -sz * 0.65);
          c.lineTo(sz * 0.55, 0);
          c.lineTo(0, sz * 0.65);
          c.lineTo(-sz * 0.55, 0);
          c.closePath();
          c.fill();
        }
        c.restore();
      }

      for (const d of brushDrops) {
        const alpha = clamp(d.life / d.maxLife, 0, 1);
        c.fillStyle = d.playerId === 1 ? `rgba(227, 178, 40, ${alpha})` : `rgba(47, 88, 143, ${alpha})`;
        c.beginPath();
        c.arc(cellToScreenX(d.gx), cellToScreenY(d.gy), cs * d.r, 0, Math.PI * 2);
        c.fill();
      }

      if (state.cutFlash) {
        const cf = state.cutFlash;
        const alpha = clamp(cf.life / cf.maxLife, 0, 1);
        const slashLen = cs * (3.2 + (1 - alpha) * 4.5);
        c.save();
        c.translate(cellToScreenX(cf.gx), cellToScreenY(cf.gy));
        c.globalAlpha = alpha;
        c.strokeStyle = PAL.vermilionBright;
        c.lineWidth = Math.max(2.5, cs * 0.45 * alpha);
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(-slashLen, -slashLen * 0.45);
        c.lineTo(slashLen, slashLen * 0.45);
        c.moveTo(-slashLen * 0.55, slashLen * 0.85);
        c.lineTo(slashLen * 0.55, -slashLen * 0.85);
        c.stroke();
        c.restore();
      }

      for (const s of shatterShards) {
        const alpha = clamp(s.life / Math.min(0.45, s.maxLife), 0, 1);
        const l = cs * s.len;
        const th = cs * s.thick;
        c.save();
        c.translate(cellToScreenX(s.gx), cellToScreenY(s.gy));
        c.rotate(s.rot);
        c.globalAlpha = alpha;
        c.fillStyle = s.isVermilion ? PAL.vermilionBright : (s.playerId === 1 ? PAL.goldBright : PAL.indigo);
        c.beginPath();
        c.moveTo(-l * 0.5, -th * 0.3);
        c.lineTo(l * 0.5, -th * 0.5);
        c.lineTo(l * 0.38, th * 0.5);
        c.lineTo(-l * 0.45, th * 0.25);
        c.closePath();
        c.fill();
        c.restore();
      }

      for (const co of callouts) {
        const alpha = clamp(co.life / Math.min(0.36, co.maxLife), 0, 1);
        const age = co.maxLife - co.life;
        const pop = age < 0.1 ? lerp(0.75, 1.08, age / 0.1) : 1;
        c.save();
        c.translate(cellToScreenX(co.gx), cellToScreenY(co.gy) - co.rise);
        c.scale(pop, pop);
        c.globalAlpha = alpha;
        c.font = `900 ${co.size}px "Kaiti SC", "PingFang SC", Georgia, serif`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.lineWidth = 4.5;
        c.strokeStyle = PAL.washiLight;
        c.strokeText(co.text, 0, 0);
        c.fillStyle = co.color;
        c.fillText(co.text, 0, 0);
        c.restore();
      }
    }

    // ---- Minimal Brush-Ink HUD (Strictly clears x > W-190, y < 56) ----
    function drawTopHud() {
      const maxRight = W - 196;
      const hudW = clamp(Math.min(680, maxRight - 14), 340, 680);
      const hudX = clamp((W - hudW) * 0.5, 14, Math.max(14, maxRight - hudW));
      const hudY = 7;
      const hudH = 44;

      c.save();
      c.shadowColor = 'rgba(28, 20, 12, 0.18)';
      c.shadowBlur = 10;
      drawRoundRect(hudX, hudY, hudW, hudH, 9);
      c.fillStyle = 'rgba(250, 244, 232, 0.93)';
      c.fill();
      c.shadowColor = 'transparent';
      c.strokeStyle = 'rgba(96, 74, 46, 0.42)';
      c.lineWidth = 1.2;
      c.stroke();

      const { p1, p2 } = state;
      const p1Pct = ((p1.cells / TOTAL_CELLS) * 100).toFixed(1);
      const p2Pct = ((p2.cells / TOTAL_CELLS) * 100).toFixed(1);
      const pipLimit = Math.min(getTargetScore(), 7);
      const midX = hudX + hudW * 0.5;
      const cy = hudY + hudH * 0.5;

      // P1 Big % Counter + Gold Seal + Round Pips + Boost Pill
      c.fillStyle = PAL.gold;
      drawRoundRect(hudX + 8, hudY + 8, 28, 28, 5);
      c.fill();
      c.fillStyle = PAL.washiLight;
      c.font = '900 13px "PingFang SC", Georgia, serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('P1', hudX + 22, cy);

      c.textAlign = 'left';
      c.fillStyle = PAL.goldDark;
      c.font = '900 22px Georgia, "PingFang SC", serif';
      c.fillText(`${p1Pct}%`, hudX + 43, cy + 1);

      for (let i = 0; i < pipLimit; i++) {
        c.beginPath();
        c.arc(hudX + 126 + i * 12, hudY + 15, 4.2, 0, Math.PI * 2);
        if (i < p1.score) { c.fillStyle = PAL.gold; c.fill(); }
        else { c.strokeStyle = 'rgba(136, 98, 12, 0.45)'; c.lineWidth = 1.2; c.stroke(); }
      }

      const p1BoostLabel = p1.boostTimer > 0 ? 'F 疾行!' : (p1.boostCd > 0 ? `F ${p1.boostCd.toFixed(1)}s` : 'F 疾笔就绪');
      c.font = '700 10.5px "PingFang SC", system-ui, sans-serif';
      c.fillStyle = p1.boostTimer > 0 ? PAL.vermilion : (p1.boostCd > 0 ? PAL.sumiSoft : PAL.goldDark);
      c.fillText(p1BoostLabel, hudX + 122, hudY + 31);

      // Center Territory Balance Bar & Round Clock
      const barW = clamp(hudW * 0.22, 86, 150);
      const barX = midX - barW * 0.5;
      const barY = hudY + 31;
      drawRoundRect(barX, barY, barW, 6, 3);
      c.fillStyle = PAL.washiDeep;
      c.fill();

      c.fillStyle = PAL.goldBright;
      c.fillRect(barX, barY, clamp((p1.cells / TOTAL_CELLS) * barW, 2, barW), 6);
      c.fillStyle = PAL.indigo;
      const w2 = clamp((p2.cells / TOTAL_CELLS) * barW, 2, barW);
      c.fillRect(barX + barW - w2, barY, w2, 6);

      c.textAlign = 'center';
      const secLeft = state.overtime ? Math.ceil(state.overtimeTimer) : Math.ceil(state.roundTimer);
      c.fillStyle = state.overtime || secLeft <= 15 ? PAL.vermilion : PAL.sumi;
      c.font = '900 17px Georgia, "PingFang SC", serif';
      c.fillText(state.overtime ? `加时 ${secLeft}s` : `${secLeft}s`, midX, hudY + 17);

      // P2 Big % Counter + Indigo Seal + Round Pips + Boost Pill
      const rx = hudX + hudW;
      c.fillStyle = PAL.indigo;
      drawRoundRect(rx - 36, hudY + 8, 28, 28, 5);
      c.fill();
      c.fillStyle = PAL.washiLight;
      c.font = '900 13px "PingFang SC", Georgia, serif';
      c.fillText('P2', rx - 22, cy);

      c.textAlign = 'right';
      c.fillStyle = PAL.indigo;
      c.font = '900 22px Georgia, "PingFang SC", serif';
      c.fillText(`${p2Pct}%`, rx - 43, cy + 1);

      for (let i = 0; i < pipLimit; i++) {
        c.beginPath();
        c.arc(rx - 126 - i * 12, hudY + 15, 4.2, 0, Math.PI * 2);
        if (i < p2.score) { c.fillStyle = PAL.indigo; c.fill(); }
        else { c.strokeStyle = 'rgba(31, 58, 95, 0.42)'; c.lineWidth = 1.2; c.stroke(); }
      }

      const p2BoostLabel = p2.boostTimer > 0 ? 'O 疾行!' : (p2.boostCd > 0 ? `O ${p2.boostCd.toFixed(1)}s` : 'O 疾笔就绪');
      c.font = '700 10.5px "PingFang SC", system-ui, sans-serif';
      c.fillStyle = p2.boostTimer > 0 ? PAL.vermilion : (p2.boostCd > 0 ? PAL.sumiSoft : PAL.indigo);
      c.fillText(p2BoostLabel, rx - 122, hudY + 31);
      c.restore();
    }

    function drawBottomControlsStrip() {
      const stripH = 24;
      const sy = H - stripH - 4;
      const sw = Math.min(760, W - 24);
      c.save();
      drawRoundRect((W - sw) * 0.5, sy, sw, stripH, 6);
      c.fillStyle = 'rgba(33, 25, 20, 0.82)';
      c.fill();
      c.strokeStyle = 'rgba(218, 172, 64, 0.35)';
      c.lineWidth = 1;
      c.stroke();

      c.fillStyle = '#f5ecd9';
      c.font = '700 11.5px "PingFang SC", system-ui, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      const fullText = W >= 780
        ? 'P1: WASD画线 · F加速 ｜ P2: IJKL画线 · O加速   ·   出疆画线，回疆围地；断敌墨线即胜'
        : 'P1: WASD画线 · F加速 ｜ P2: IJKL画线 · O加速';
      c.fillText(fullText, W * 0.5, sy + stripH * 0.5 + 0.5);
      c.restore();
    }

    // ---- Non-Blocking First-Load "玩法速览" Card ----
    function drawQuickGuideCard() {
      if (tutorialTimer <= 0 || state.phase === 'matchover') return;
      const alpha = clamp(tutorialTimer / 0.45, 0, 1);
      const cw = Math.min(426, W - 36);
      const ch = 152;
      const cx = (W - cw) * 0.5;
      const cy = board.y + 14;

      c.save();
      c.globalAlpha = alpha * 0.92;
      drawRoundRect(cx, cy, cw, ch, 12);
      c.fillStyle = 'rgba(30, 24, 19, 0.86)';
      c.fill();
      c.strokeStyle = PAL.goldBright;
      c.lineWidth = 1.6;
      c.stroke();

      c.fillStyle = PAL.goldFoil;
      c.font = '900 14px "PingFang SC", Georgia, serif';
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText('📜 玩法速览 · 一笔封疆', cx + 16, cy + 22);

      c.fillStyle = 'rgba(246, 239, 224, 0.6)';
      c.font = '600 11px "PingFang SC", system-ui, sans-serif';
      c.textAlign = 'right';
      c.fillText('不挡操作 · 任意键收起', cx + cw - 16, cy + 22);

      const dx = cx + 16;
      const dy = cy + 42;
      drawRoundRect(dx, dy, 84, 94, 8);
      c.fillStyle = 'rgba(246, 239, 224, 0.94)';
      c.fill();

      c.fillStyle = PAL.gold;
      c.fillRect(dx + 10, dy + 14, 24, 26);
      c.fillStyle = 'rgba(227, 178, 40, 0.32)';
      c.fillRect(dx + 34, dy + 14, 34, 26);
      c.strokeStyle = PAL.goldDark;
      c.lineWidth = 2.2;
      c.setLineDash([4, 3]);
      c.strokeRect(dx + 34, dy + 14, 34, 26);
      c.setLineDash([]);

      c.strokeStyle = PAL.goldBright;
      c.lineWidth = 2.5;
      c.beginPath(); c.moveTo(dx + 12, dy + 68); c.lineTo(dx + 72, dy + 68); c.stroke();

      c.strokeStyle = PAL.indigo;
      c.lineWidth = 2.8;
      c.beginPath(); c.moveTo(dx + 44, dy + 50); c.lineTo(dx + 44, dy + 82); c.stroke();

      c.strokeStyle = PAL.vermilionBright;
      c.lineWidth = 2.2;
      c.beginPath();
      c.moveTo(dx + 38, dy + 62); c.lineTo(dx + 50, dy + 74);
      c.moveTo(dx + 50, dy + 62); c.lineTo(dx + 38, dy + 74);
      c.stroke();

      const tx = dx + 98;
      c.textAlign = 'left';
      c.font = '700 12.5px "PingFang SC", system-ui, sans-serif';
      c.fillStyle = '#fff8ea';
      c.fillText('① 出疆画线，返回己方领地即合围圈地', tx, dy + 19);
      c.fillStyle = '#ffd5cf';
      c.fillText('② 在外被对手踩线即败！迎头撞短线者生', tx, dy + 47);
      c.fillStyle = PAL.goldFoil;
      c.fillText('③ F / O 疾笔加速2倍：突袭斩线或紧急回疆', tx, dy + 75);
      c.restore();
    }

    function drawCenterPhaseBanners() {
      if (state.phase === 'intro') {
        const alpha = clamp(state.introTimer / 0.25, 0, 1);
        const bw = 250;
        const bh = 58;
        const bx = (W - bw) * 0.5;
        const by = board.y + board.h * 0.5 - bh * 0.5;
        c.save();
        c.globalAlpha = alpha;
        drawRoundRect(bx, by, bw, bh, 10);
        c.fillStyle = 'rgba(28, 22, 17, 0.84)';
        c.fill();
        c.strokeStyle = PAL.goldBright;
        c.lineWidth = 1.6;
        c.stroke();
        c.fillStyle = PAL.washiLight;
        c.font = '900 22px "Kaiti SC", "PingFang SC", Georgia, serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(`第 ${state.round} 局 · 落笔封疆`, W * 0.5, by + bh * 0.5);
        c.restore();
      } else if (state.phase === 'roundover') {
        const bw = Math.min(410, W - 40);
        const bh = 84;
        const bx = (W - bw) * 0.5;
        const by = board.y + board.h * 0.5 - bh * 0.5;
        const accent = state.roundWinner === 1 ? PAL.goldBright : (state.roundWinner === 2 ? PAL.indigoMist : PAL.vermilionBright);

        c.save();
        c.shadowColor = 'rgba(0, 0, 0, 0.35)';
        c.shadowBlur = 18;
        drawRoundRect(bx, by, bw, bh, 12);
        c.fillStyle = 'rgba(28, 22, 17, 0.9)';
        c.fill();
        c.shadowColor = 'transparent';
        c.strokeStyle = accent;
        c.lineWidth = 2.2;
        c.stroke();

        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillStyle = accent;
        c.font = '900 23px "Kaiti SC", "PingFang SC", Georgia, serif';
        c.fillText(state.roundBannerTitle, W * 0.5, by + 31);
        c.fillStyle = PAL.washi;
        c.font = '700 13px "PingFang SC", system-ui, sans-serif';
        c.fillText(state.roundBannerSub, W * 0.5, by + 60);
        c.restore();
      }
    }

    function drawMatchOverOverlay() {
      if (state.phase !== 'matchover') return;
      c.save();
      c.fillStyle = 'rgba(22, 17, 13, 0.62)';
      c.fillRect(0, 0, W, H);

      const cw = Math.min(446, W - 36);
      const ch = 324;
      const cx = (W - cw) * 0.5;
      const cy = (H - ch) * 0.5;
      const isP1 = state.winner === 1;
      const winColor = isP1 ? PAL.goldDark : PAL.indigo;
      const winAccent = isP1 ? PAL.gold : PAL.indigoBright;
      const winTitle = isP1 ? 'P1 金箔宗师 · 一统屏风!' : 'P2 靛墨宗师 · 一统屏风!';

      c.shadowColor = 'rgba(0, 0, 0, 0.4)';
      c.shadowBlur = 30;
      drawRoundRect(cx, cy, cw, ch, 16);
      c.fillStyle = PAL.washiLight;
      c.fill();
      c.shadowColor = 'transparent';
      c.strokeStyle = winAccent;
      c.lineWidth = 3;
      c.stroke();

      drawRoundRect(cx + 8, cy + 8, cw - 16, ch - 16, 11);
      c.strokeStyle = 'rgba(184, 134, 11, 0.38)';
      c.lineWidth = 1.2;
      c.stroke();

      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = PAL.vermilion;
      c.font = '900 13px "PingFang SC", Georgia, serif';
      c.fillText('❖ 一笔封疆 · 和纸金箔屏风对决 ❖', W * 0.5, cy + 32);

      c.fillStyle = winColor;
      c.font = '900 24px "Kaiti SC", "PingFang SC", Georgia, serif';
      c.fillText(winTitle, W * 0.5, cy + 68);

      c.fillStyle = PAL.sumi;
      c.font = '900 36px Georgia, serif';
      c.fillText(`${state.p1.score}  :  ${state.p2.score}`, W * 0.5, cy + 112);

      drawRoundRect(cx + 22, cy + 140, cw - 44, 96, 10);
      c.fillStyle = PAL.washi;
      c.fill();
      c.strokeStyle = 'rgba(140, 110, 68, 0.34)';
      c.lineWidth = 1;
      c.stroke();

      const p1Best = ((state.p1.stats.bestClaimCells / TOTAL_CELLS) * 100).toFixed(1);
      const p2Best = ((state.p2.stats.bestClaimCells / TOTAL_CELLS) * 100).toFixed(1);
      const p1Peak = ((state.p1.stats.peakCells / TOTAL_CELLS) * 100).toFixed(1);
      const p2Peak = ((state.p2.stats.peakCells / TOTAL_CELLS) * 100).toFixed(1);

      c.fillStyle = PAL.sumiSoft;
      c.font = '700 12.5px "PingFang SC", system-ui, sans-serif';
      c.fillText(`斩断敌线:  P1 ${state.p1.stats.cuts} 次   ｜   P2 ${state.p2.stats.cuts} 次`, W * 0.5, cy + 162);
      c.fillText(`单笔最大围地:  P1 ${p1Best}%   ｜   P2 ${p2Best}%`, W * 0.5, cy + 188);
      c.fillText(`峰值领地占比:  P1 ${p1Peak}%   ｜   P2 ${p2Peak}%`, W * 0.5, cy + 214);

      const bw = 216;
      const bh = 44;
      const bx = W * 0.5 - bw * 0.5;
      const by = cy + ch - 64;
      rematchRect = { x: bx, y: by, w: bw, h: bh };

      drawRoundRect(bx, by, bw, bh, 10);
      c.fillStyle = winColor;
      c.fill();
      c.strokeStyle = PAL.goldFoil;
      c.lineWidth = 1.6;
      c.stroke();

      c.fillStyle = PAL.white;
      c.font = '900 15px "PingFang SC", Georgia, serif';
      c.fillText('再来一局 (空格 / 回车)', W * 0.5, by + bh * 0.5);
      c.restore();
    }

    // ---- Main Render Pipeline ----
    function render() {
      if (ctx.isHeadlessFastForward?.()) return;
      c.save();
      if (state.shake > 0.1) {
        const t = state.time || 0;
        c.translate(Math.sin(t * 97.3) * 0.5 * state.shake, Math.cos(t * 113.7) * 0.5 * state.shake);
      }
      drawGalleryBackdrop();
      drawByobuScreenFrame();
      drawLiveTrail(state.p1);
      drawLiveTrail(state.p2);
      drawDynamicEffects();
      drawCalligraphyBrushHead(state.p1);
      drawCalligraphyBrushHead(state.p2);
      drawTopHud();
      drawBottomControlsStrip();
      drawQuickGuideCard();
      drawCenterPhaseBanners();
      drawMatchOverOverlay();
      c.restore();
    }

    // ---- Strictly 5 Keys Per Player via ctx.onKey ----
    // P1: KeyW, KeyA, KeyS, KeyD, KeyF
    // P2: ArrowUp, ArrowLeft, ArrowDown, ArrowRight, Enter (hub maps IJKL/O to these)
    const PREVENT_CODES = new Set(['Space', 'Enter', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
    const P1_DIRS = { KeyW: [0, -1], KeyA: [-1, 0], KeyS: [0, 1], KeyD: [1, 0] };
    const P2_DIRS = { ArrowUp: [0, -1], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowRight: [1, 0] };

    ctx.onKey((e) => {
      if (PREVENT_CODES.has(e.code)) e.preventDefault();
      heldKeys.add(e.code);
      if (e.repeat) return;

      if (state.phase === 'matchover') {
        if ((e.code === 'Space' || e.code === 'Enter') && state.matchOverAge > 0.25) resetMatch();
        return;
      }

      if (tutorialTimer > 0.45) tutorialDismissed = true;

      if (P1_DIRS[e.code]) pushDirectionInput(state.p1, P1_DIRS[e.code][0], P1_DIRS[e.code][1]);
      else if (e.code === 'KeyF') triggerBoost(state.p1);
      else if (P2_DIRS[e.code]) pushDirectionInput(state.p2, P2_DIRS[e.code][0], P2_DIRS[e.code][1]);
      else if (e.code === 'Enter') triggerBoost(state.p2);
    }, 'keydown');

    ctx.onKey((e) => {
      heldKeys.delete(e.code);
      if (P1_DIRS[e.code]) releaseDirectionInput(state.p1, P1_DIRS[e.code][0], P1_DIRS[e.code][1]);
      else if (P2_DIRS[e.code]) releaseDirectionInput(state.p2, P2_DIRS[e.code][0], P2_DIRS[e.code][1]);
    }, 'keyup');

    const onPointerDown = (e) => {
      if (state.phase !== 'matchover') return;
      const rect = view.canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      const r = rematchRect;
      if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) resetMatch();
    };
    view.canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => view.canvas.removeEventListener('pointerdown', onPointerDown));

    ctx.onResize(() => {
      const sz = view.resize();
      W = sz.w;
      H = sz.h;
      computeLayout();
    });

    initAmbientFlecks();
    resetMatch();

    ctx.raf((dt) => {
      update(dt);
      render();
    });

    return {
      destroy() {},
      restart() { resetMatch(); },
    };
  },
};
