// p022 - 双人喷漆涂地大战 (2P Street Paint Turf)
// Visual Style: 街头喷漆水泥墙 (Urban Concrete Wall & Risograph Stencil Print)
// Palette: ['#e5e7eb', '#ec4899', '#14b8a6']

export default {
  id: 'p022',
  mount(container, ctx) {
    const { clamp, lerp, dist, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w, H = view.h;

    const PAL = {
      concrete: '#e5e7eb',
      concreteMid: '#d4d7dd',
      concreteDark: '#9ca3af',
      stencilInk: '#18181b',
      tapeCream: '#fef3c7',
      tapeBorder: '#d97706',
      p1: '#ec4899',
      p1Dark: '#be185d',
      p1Light: '#f9a8d4',
      p2: '#14b8a6',
      p2Dark: '#0f766e',
      p2Light: '#99f6e4',
      gold: '#facc15',
      bombRed: '#f97316',
    };

    // Normalized logical arena dimensions (resizing preserves 100% of painted art!)
    const AW = 640;
    const AH = 384;
    const GRID_W = 128;
    const GRID_H = 76;
    const TOTAL_CELLS = GRID_W * GRID_H;
    const MATCH_DURATION = 45.0;

    // Persistent offscreen canvases for concrete wall & live spray-paint layer
    const wallCanvas = document.createElement('canvas');
    wallCanvas.width = AW;
    wallCanvas.height = AH;
    const wallCtx = wallCanvas.getContext('2d');

    const paintCanvas = document.createElement('canvas');
    paintCanvas.width = AW;
    paintCanvas.height = AH;
    const paintCtx = paintCanvas.getContext('2d');

    let grid = new Uint8Array(TOTAL_CELLS);
    let p1Cells = 0;
    let p2Cells = 0;

    const heldKeys = new Set();
    let state = null;
    let particles = [];
    let shockwaves = [];
    let callouts = [];
    let rematchBtnRect = { x: 0, y: 0, w: 0, h: 0 };

    // Two symmetrical concrete drain bumpers for tactical flank play without snagging
    const BUMPERS = [
      { x: AW * 0.28, y: AH * 0.5, r: 22 },
      { x: AW * 0.72, y: AH * 0.5, r: 22 },
    ];

    function buildConcreteWall() {
      const g = wallCtx;
      g.fillStyle = PAL.concrete;
      g.fillRect(0, 0, AW, AH);

      // Subtle concrete poured-slab gradient
      const slabGrad = g.createLinearGradient(0, 0, AW, AH);
      slabGrad.addColorStop(0, 'rgba(255,255,255,0.28)');
      slabGrad.addColorStop(0.5, 'rgba(156,163,175,0.08)');
      slabGrad.addColorStop(1, 'rgba(75,85,99,0.16)');
      g.fillStyle = slabGrad;
      g.fillRect(0, 0, AW, AH);

      // Deterministic cement aggregate & riso grain
      let seed = 2022;
      const rand = () => {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        return seed / 4294967296;
      };
      for (let i = 0; i < 4200; i++) {
        const x = rand() * AW;
        const y = rand() * AH;
        const s = rand() < 0.8 ? 1 : 2;
        g.fillStyle = rand() < 0.5
          ? `rgba(24, 24, 27, ${0.03 + rand() * 0.06})`
          : `rgba(255, 255, 255, ${0.06 + rand() * 0.08})`;
        g.fillRect(x, y, s, s);
      }

      // Concrete wall formwork expansion seams & tie-rod bolt holes
      g.strokeStyle = 'rgba(24, 24, 27, 0.11)';
      g.lineWidth = 1.5;
      const cols = 4;
      const rows = 3;
      for (let i = 1; i < cols; i++) {
        const x = Math.round((AW / cols) * i) + 0.5;
        g.beginPath();
        g.moveTo(x, 0);
        g.lineTo(x, AH);
        g.stroke();
      }
      for (let j = 1; j < rows; j++) {
        const y = Math.round((AH / rows) * j) + 0.5;
        g.beginPath();
        g.moveTo(0, y);
        g.lineTo(AW, y);
        g.stroke();
      }
      for (let i = 0; i < cols; i++) {
        for (let j = 0; j < rows; j++) {
          const cx = (i + 0.5) * (AW / cols);
          const cy = (j + 0.5) * (AH / rows);
          for (const ox of [-52, 52]) {
            g.fillStyle = 'rgba(24, 24, 27, 0.14)';
            g.beginPath();
            g.arc(cx + ox, cy, 3, 0, Math.PI * 2);
            g.fill();
            g.fillStyle = 'rgba(255, 255, 255, 0.35)';
            g.beginPath();
            g.arc(cx + ox - 0.8, cy - 0.8, 1.3, 0, Math.PI * 2);
            g.fill();
          }
        }
      }

      // Faint street-art center stencil watermark
      g.save();
      g.strokeStyle = 'rgba(24, 24, 27, 0.08)';
      g.lineWidth = 3;
      g.setLineDash([12, 8]);
      g.beginPath();
      g.arc(AW * 0.5, AH * 0.5, 62, 0, Math.PI * 2);
      g.stroke();
      g.setLineDash([]);
      g.fillStyle = 'rgba(24, 24, 27, 0.075)';
      g.font = '900 13px ui-monospace, SFMono-Regular, monospace';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('TURF // 022', AW * 0.5, AH * 0.5);
      g.restore();

      // Hairline concrete cracks near corners
      g.strokeStyle = 'rgba(24, 24, 27, 0.13)';
      g.lineWidth = 1;
      for (const [sx, sy, dx, dy] of [
        [24, 18, 12, 9],
        [AW - 32, AH - 24, -14, -8],
      ]) {
        g.beginPath();
        g.moveTo(sx, sy);
        g.lineTo(sx + dx, sy + dy * 0.6);
        g.lineTo(sx + dx * 1.9, sy + dy * 1.5);
        g.stroke();
      }
    }

    function getLayout() {
      const topHud = clamp(H * 0.155, 82, 112);
      const bottomHud = clamp(H * 0.105, 50, 72);
      const padX = clamp(W * 0.04, 18, 46);
      const availW = Math.max(260, W - padX * 2);
      const availH = Math.max(170, H - topHud - bottomHud);
      const aspect = AW / AH;
      let aw = availW;
      let ah = aw / aspect;
      if (ah > availH) {
        ah = availH;
        aw = ah * aspect;
      }
      const ax = (W - aw) * 0.5;
      const ay = topHud + (availH - ah) * 0.5;
      return {
        ax, ay, aw, ah,
        scale: aw / AW,
        topHud, bottomHud,
      };
    }

    // Stamp paint onto both ownership grid and organic spray-paint canvas
    function paintBlob(x, y, radius, team, opts = {}) {
      const colMain = team === 1 ? PAL.p1 : PAL.p2;
      const colDark = team === 1 ? PAL.p1Dark : PAL.p2Dark;
      const colLight = team === 1 ? PAL.p1Light : PAL.p2Light;

      // 1. Update ownership grid (exact fast circle fill)
      const gx0 = clamp(Math.floor(((x - radius) / AW) * GRID_W), 0, GRID_W - 1);
      const gx1 = clamp(Math.ceil(((x + radius) / AW) * GRID_W), 0, GRID_W - 1);
      const gy0 = clamp(Math.floor(((y - radius) / AH) * GRID_H), 0, GRID_H - 1);
      const gy1 = clamp(Math.ceil(((y + radius) / AH) * GRID_H), 0, GRID_H - 1);
      const rSq = radius * radius;
      const cellW = AW / GRID_W;
      const cellH = AH / GRID_H;

      let newlyPainted = 0;
      for (let gy = gy0; gy <= gy1; gy++) {
        const cy = (gy + 0.5) * cellH;
        const dy = cy - y;
        const dySq = dy * dy;
        const rowOff = gy * GRID_W;
        for (let gx = gx0; gx <= gx1; gx++) {
          const cx = (gx + 0.5) * cellW;
          const dx = cx - x;
          if (dx * dx + dySq <= rSq) {
            const idx = rowOff + gx;
            const prev = grid[idx];
            if (prev !== team) {
              if (prev === 1) p1Cells--;
              else if (prev === 2) p2Cells--;
              grid[idx] = team;
              if (team === 1) p1Cells++;
              else p2Cells++;
              newlyPainted++;
            }
          }
        }
      }

      // 2. Render rich street spray paint + mist splatter + gloss highlight onto offscreen canvas
      const g = paintCtx;
      g.save();
      // Slightly darker edge rim for thick wet acrylic paint look
      g.fillStyle = colDark;
      g.beginPath();
      g.arc(x, y, radius * 1.04, 0, Math.PI * 2);
      g.fill();

      // Core vibrant color
      g.fillStyle = colMain;
      g.beginPath();
      g.arc(x, y, radius * 0.94, 0, Math.PI * 2);
      g.fill();

      // Organic mist droplets around rim
      const mistCount = opts.mist ?? (radius > 28 ? 14 : 6);
      for (let i = 0; i < mistCount; i++) {
        const ang = Math.random() * Math.PI * 2;
        const d = radius * (0.85 + Math.random() * (opts.splatterSpread ?? 0.65));
        const mr = Math.max(1.3, radius * (0.06 + Math.random() * 0.14));
        g.fillStyle = Math.random() < 0.25 ? colDark : colMain;
        g.beginPath();
        g.arc(x + Math.cos(ang) * d, y + Math.sin(ang) * d, mr, 0, Math.PI * 2);
        g.fill();
      }

      // Risograph / wet paint highlight speckle
      if (opts.gloss !== false) {
        g.fillStyle = colLight;
        g.globalAlpha = 0.36;
        g.beginPath();
        g.arc(x - radius * 0.24, y - radius * 0.24, radius * 0.26, 0, Math.PI * 2);
        g.fill();
      }

      // Paint drip streak for big blasts / dashes
      if (opts.drip && Math.random() < 0.65) {
        g.globalAlpha = 0.85;
        g.fillStyle = colMain;
        const dripX = x + (Math.random() - 0.5) * radius * 0.9;
        const dripLen = 8 + Math.random() * 18;
        g.fillRect(dripX - 1.5, y + radius * 0.5, 3, dripLen);
        g.beginPath();
        g.arc(dripX, y + radius * 0.5 + dripLen, 2.2, 0, Math.PI * 2);
        g.fill();
      }
      g.restore();

      return newlyPainted;
    }

    function paintRollerStrip(x, y, angle, halfWidth, thickness, team) {
      // Sample circles along perpendicular roller bar for seamless swath
      const perpX = -Math.sin(angle);
      const perpY = Math.cos(angle);
      const samples = 5;
      for (let i = 0; i < samples; i++) {
        const t = (i / (samples - 1)) * 2 - 1;
        paintBlob(x + perpX * t * halfWidth, y + perpY * t * halfWidth, thickness, team, {
          mist: 2,
          gloss: i === 2,
          splatterSpread: 0.35,
        });
      }
    }

    function getCellTeamAt(x, y) {
      const gx = clamp(Math.floor((x / AW) * GRID_W), 0, GRID_W - 1);
      const gy = clamp(Math.floor((y / AH) * GRID_H), 0, GRID_H - 1);
      return grid[gy * GRID_W + gx];
    }

    function makePlayer(team) {
      return {
        team,
        x: team === 1 ? AW * 0.14 : AW * 0.86,
        y: AH * 0.5,
        vx: 0,
        vy: 0,
        angle: team === 1 ? 0 : Math.PI,
        r: 14,
        dashEnergy: 1.0, // 0..1
        dashTimer: 0,
        dashVx: 0,
        dashVy: 0,
        rollerTimer: 0,
        turboTimer: 0,
        stunTimer: 0,
        paintDistAcc: 0,
        powerupsGrabbed: 0,
        bumpsWon: 0,
        nozzleFlash: 0,
      };
    }

    function resetMatch() {
      grid.fill(0);
      p1Cells = 0;
      p2Cells = 0;
      paintCtx.clearRect(0, 0, AW, AH);
      particles = [];
      shockwaves = [];
      callouts = [];

      state = {
        phase: 'playing', // 'playing' | 'gameover'
        timeLeft: MATCH_DURATION,
        lastCountdownBeep: 6,
        p1: makePlayer(1),
        p2: makePlayer(2),
        pickups: [],
        pickupSpawnTimer: 2.6,
        hitStop: 0,
        shake: 0,
        overLock: 0,
        winner: 0, // 1, 2, or 0 tie
      };

      // Initial starting turf splash for both players
      paintBlob(state.p1.x, state.p1.y, 30, 1, { mist: 12, drip: true });
      paintBlob(state.p2.x, state.p2.y, 30, 2, { mist: 12, drip: true });

      ctx.reportState('playing');
      ctx.reportScore(0);
      updateHud();
    }

    function getPercentages() {
      const p1Pct = (p1Cells / TOTAL_CELLS) * 100;
      const p2Pct = (p2Cells / TOTAL_CELLS) * 100;
      return { p1Pct, p2Pct };
    }

    function updateHud() {
      if (!state) return;
      const { p1Pct, p2Pct } = getPercentages();
      const sec = Math.max(0, state.timeLeft).toFixed(1);
      ctx.setHudInfo(`P1 粉红 ${p1Pct.toFixed(1)}% vs P2 青绿 ${p2Pct.toFixed(1)}% · 剩余 ${sec}s`);
    }

    function spawnParticles(x, y, count, color, speed = 180, size = 3.5) {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = speed * (0.25 + Math.random() * 0.9);
        particles.push({
          x, y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          r: size * (0.5 + Math.random() * 0.8),
          life: 0.25 + Math.random() * 0.3,
          maxLife: 0.55,
          color,
        });
      }
    }

    function addShockwave(x, y, color, maxR = 65) {
      shockwaves.push({ x, y, r: 8, maxR, color, life: 0.32, maxLife: 0.32 });
    }

    function addCallout(x, y, text, color, size = 18) {
      callouts.push({ x, y, vy: -36, text, color, size, life: 0.95, maxLife: 0.95 });
    }

    function playSpraySound(intensity = 1) {
      ctx.audio.playNoise(0.11, 0.22 * intensity, 1600, 6200);
      ctx.audio.playTone(320 + intensity * 120, 0.08, 'triangle', 0.18, 520);
    }

    function triggerDash(p) {
      if (!state || state.phase !== 'playing') return;
      if (p.dashEnergy < 0.99 || p.dashTimer > 0) return;

      p.dashEnergy = 0;
      p.dashTimer = 0.26;
      p.nozzleFlash = 0.26;
      const spd = 480;
      p.dashVx = Math.cos(p.angle) * spd;
      p.dashVy = Math.sin(p.angle) * spd;

      // Instant burst paint splat at launch point
      const teamCol = p.team === 1 ? PAL.p1 : PAL.p2;
      paintBlob(p.x, p.y, p.rollerTimer > 0 ? 34 : 26, p.team, { mist: 14, drip: true, splatterSpread: 0.9 });
      addShockwave(p.x, p.y, teamCol, 48);
      spawnParticles(p.x, p.y, 16, teamCol, 220, 4);
      state.shake = Math.max(state.shake, 4.5);
      playSpraySound(1.25);
    }

    function spawnPickup() {
      if (state.pickups.length >= 3) return;
      const types = ['roller', 'bomb', 'turbo'];
      // Bias slightly toward roller & bomb since they are the headline chaotic pickups
      const roll = Math.random();
      const type = roll < 0.42 ? 'roller' : (roll < 0.84 ? 'bomb' : 'turbo');
      void types;

      for (let attempt = 0; attempt < 12; attempt++) {
        const x = 68 + Math.random() * (AW - 136);
        const y = 54 + Math.random() * (AH - 108);
        let ok = true;
        for (const b of BUMPERS) {
          if (dist(x, y, b.x, b.y) < b.r + 36) ok = false;
        }
        for (const pk of state.pickups) {
          if (dist(x, y, pk.x, pk.y) < 70) ok = false;
        }
        if (dist(x, y, state.p1.x, state.p1.y) < 55 || dist(x, y, state.p2.x, state.p2.y) < 55) ok = false;
        if (ok) {
          state.pickups.push({
            x, y,
            type,
            r: 17,
            age: 0,
            ttl: 11.5,
          });
          ctx.audio.playTone(640, 0.09, 'sine', 0.16, 880);
          return;
        }
      }
    }

    function applyPickup(p, pk) {
      const teamCol = p.team === 1 ? PAL.p1 : PAL.p2;
      p.powerupsGrabbed += 1;

      if (pk.type === 'roller') {
        p.rollerTimer = 5.2;
        paintBlob(p.x, p.y, 32, p.team, { mist: 12 });
        addShockwave(pk.x, pk.y, PAL.gold, 62);
        spawnParticles(pk.x, pk.y, 18, PAL.gold, 210, 4);
        addCallout(pk.x, pk.y - 16, '巨型滚筒!!', PAL.gold, 19);
        ctx.audio.sfx('coin', 'paper');
        ctx.audio.playTone(220, 0.18, 'sawtooth', 0.2, 440);
      } else if (pk.type === 'bomb') {
        // Massive street-art ink bomb explosion!
        const bombR = 96;
        paintBlob(pk.x, pk.y, bombR, p.team, { mist: 28, drip: true, splatterSpread: 0.72 });
        // Extra radial splatter streaks around the blast
        for (let k = 0; k < 10; k++) {
          const ang = (k / 10) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
          const d = bombR * (0.72 + Math.random() * 0.45);
          paintBlob(
            clamp(pk.x + Math.cos(ang) * d, 8, AW - 8),
            clamp(pk.y + Math.sin(ang) * d, 8, AH - 8),
            16 + Math.random() * 14,
            p.team,
            { mist: 5, drip: true, gloss: false }
          );
        }
        // Push enemy back if near blast
        const enemy = p.team === 1 ? state.p2 : state.p1;
        const ed = dist(pk.x, pk.y, enemy.x, enemy.y);
        if (ed < 145) {
          const ang = Math.atan2(enemy.y - pk.y, enemy.x - pk.x);
          enemy.vx += Math.cos(ang) * 380;
          enemy.vy += Math.sin(ang) * 380;
          enemy.stunTimer = 0.22;
        }
        state.hitStop = 0.055;
        state.shake = Math.max(state.shake, 12);
        addShockwave(pk.x, pk.y, teamCol, 125);
        addShockwave(pk.x, pk.y, PAL.gold, 90);
        spawnParticles(pk.x, pk.y, 38, teamCol, 340, 5.5);
        addCallout(pk.x, pk.y - 18, '墨水炸弹 BOOM!', teamCol, 22);
        ctx.audio.sfx('explosion', 'paper');
      } else {
        // Hyper Spray Can Turbo
        p.turboTimer = 4.5;
        p.dashEnergy = 1.0;
        paintBlob(pk.x, pk.y, 44, p.team, { mist: 16, drip: true });
        addShockwave(pk.x, pk.y, teamCol, 70);
        spawnParticles(pk.x, pk.y, 20, teamCol, 240, 4);
        addCallout(pk.x, pk.y - 16, '加压喷罐 MAX!', teamCol, 18);
        ctx.audio.sfx('score', 'paper');
      }
    }

    function updatePlayer(p, up, down, left, right, dt) {
      const ix = (heldKeys.has(right) ? 1 : 0) - (heldKeys.has(left) ? 1 : 0);
      const iy = (heldKeys.has(down) ? 1 : 0) - (heldKeys.has(up) ? 1 : 0);
      const hasInput = ix !== 0 || iy !== 0;

      if (p.rollerTimer > 0) p.rollerTimer = Math.max(0, p.rollerTimer - dt);
      if (p.turboTimer > 0) p.turboTimer = Math.max(0, p.turboTimer - dt);
      if (p.stunTimer > 0) p.stunTimer = Math.max(0, p.stunTimer - dt);
      if (p.nozzleFlash > 0) p.nozzleFlash = Math.max(0, p.nozzleFlash - dt);

      // Recharge spray dash pressure
      const rechargeRate = p.turboTimer > 0 ? 0.78 : 0.46;
      if (p.dashTimer <= 0) {
        p.dashEnergy = Math.min(1.0, p.dashEnergy + dt * rechargeRate);
      }

      if (hasInput && p.stunTimer <= 0) {
        const targetAng = Math.atan2(iy, ix);
        // Shortest angular interpolation
        let diff = targetAng - p.angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        p.angle += diff * clamp(dt * 18, 0, 1);
      }

      // Turf speed modifier: own wet paint boosts speed, enemy paint slows slightly
      const underTeam = getCellTeamAt(p.x, p.y);
      let turfMul = 1.0;
      if (underTeam === p.team) turfMul = 1.14;
      else if (underTeam !== 0) turfMul = 0.86;
      if (p.turboTimer > 0) turfMul *= 1.2;

      const baseSpeed = 208 * turfMul;
      const prevX = p.x;
      const prevY = p.y;

      if (p.dashTimer > 0) {
        p.dashTimer = Math.max(0, p.dashTimer - dt);
        p.vx = p.dashVx;
        p.vy = p.dashVy;
      } else if (p.stunTimer > 0) {
        p.vx *= Math.pow(0.05, dt);
        p.vy *= Math.pow(0.05, dt);
      } else {
        let tvx = 0, tvy = 0;
        if (hasInput) {
          const len = Math.hypot(ix, iy);
          tvx = (ix / len) * baseSpeed;
          tvy = (iy / len) * baseSpeed;
        }
        p.vx = lerp(p.vx, tvx, clamp(dt * 16, 0, 1));
        p.vy = lerp(p.vy, tvy, clamp(dt * 16, 0, 1));
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;

      // Arena wall bounds
      const pad = p.r + 3;
      if (p.x < pad) { p.x = pad; p.vx = Math.abs(p.vx) * 0.25; }
      if (p.x > AW - pad) { p.x = AW - pad; p.vx = -Math.abs(p.vx) * 0.25; }
      if (p.y < pad) { p.y = pad; p.vy = Math.abs(p.vy) * 0.25; }
      if (p.y > AH - pad) { p.y = AH - pad; p.vy = -Math.abs(p.vy) * 0.25; }

      // Smooth circular bumper collision
      for (const b of BUMPERS) {
        const dx = p.x - b.x;
        const dy = p.y - b.y;
        const d = Math.hypot(dx, dy);
        const minD = p.r + b.r;
        if (d < minD && d > 0.001) {
          const nx = dx / d;
          const ny = dy / d;
          p.x = b.x + nx * minD;
          p.y = b.y + ny * minD;
          const vn = p.vx * nx + p.vy * ny;
          if (vn < 0) {
            p.vx -= 1.45 * vn * nx;
            p.vy -= 1.45 * vn * ny;
          }
        }
      }

      // Paint deposition as player moves or dashes
      const moved = Math.hypot(p.x - prevX, p.y - prevY);
      p.paintDistAcc += moved;
      const stepDist = p.dashTimer > 0 ? 7 : 9;
      if (p.paintDistAcc >= stepDist) {
        p.paintDistAcc = 0;
        const teamCol = p.team === 1 ? PAL.p1 : PAL.p2;
        if (p.rollerTimer > 0) {
          const rx = p.x + Math.cos(p.angle) * 16;
          const ry = p.y + Math.sin(p.angle) * 16;
          paintRollerStrip(rx, ry, p.angle, 30, 15, p.team);
          if (Math.random() < 0.45) {
            spawnParticles(rx, ry, 2, teamCol, 90, 3);
          }
        } else if (p.dashTimer > 0) {
          paintBlob(p.x, p.y, 24, p.team, { mist: 6, drip: true });
          spawnParticles(p.x, p.y, 3, teamCol, 130, 3.2);
        } else {
          const brushR = p.turboTimer > 0 ? 22 : 16;
          paintBlob(p.x, p.y, brushR, p.team, { mist: 4 });
          if (Math.random() < 0.25) {
            spawnParticles(p.x, p.y, 1, teamCol, 70, 2.2);
          }
        }
      }
    }

    function resolvePlayerCollision() {
      const a = state.p1;
      const b = state.p2;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const minD = a.r + b.r + 2;
      if (d >= minD || d < 0.001) return;

      const nx = dx / d;
      const ny = dy / d;
      const overlap = (minD - d) * 0.5;
      a.x -= nx * overlap;
      a.y -= ny * overlap;
      b.x += nx * overlap;
      b.y += ny * overlap;

      const midX = (a.x + b.x) * 0.5;
      const midY = (a.y + b.y) * 0.5;

      // Dash tackle check!
      const aDashing = a.dashTimer > 0 || a.rollerTimer > 0;
      const bDashing = b.dashTimer > 0 || b.rollerTimer > 0;

      if (aDashing && !bDashing) {
        b.vx = nx * 360;
        b.vy = ny * 360;
        b.stunTimer = 0.25;
        a.bumpsWon += 1;
        paintBlob(midX, midY, 36, 1, { mist: 14, drip: true });
        addShockwave(midX, midY, PAL.p1, 56);
        spawnParticles(midX, midY, 18, PAL.p1, 240, 4);
        addCallout(midX, midY - 14, '撞飞!', PAL.p1, 17);
        state.hitStop = 0.04;
        state.shake = Math.max(state.shake, 7);
        ctx.audio.sfx('hit', 'paper');
      } else if (bDashing && !aDashing) {
        a.vx = -nx * 360;
        a.vy = -ny * 360;
        a.stunTimer = 0.25;
        b.bumpsWon += 1;
        paintBlob(midX, midY, 36, 2, { mist: 14, drip: true });
        addShockwave(midX, midY, PAL.p2, 56);
        spawnParticles(midX, midY, 18, PAL.p2, 240, 4);
        addCallout(midX, midY - 14, '撞飞!', PAL.p2, 17);
        state.hitStop = 0.04;
        state.shake = Math.max(state.shake, 7);
        ctx.audio.sfx('hit', 'paper');
      } else {
        // Mutual bounce clash
        a.vx = -nx * 220;
        a.vy = -ny * 220;
        b.vx = nx * 220;
        b.vy = ny * 220;
        spawnParticles(midX, midY, 10, PAL.gold, 170, 3);
        state.shake = Math.max(state.shake, 3.5);
        ctx.audio.sfx('rim', 'paper');
      }
    }

    function update(dt) {
      // Animate VFX even during hitStop
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= Math.pow(0.06, dt);
        p.vy *= Math.pow(0.06, dt);
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }
      for (let i = shockwaves.length - 1; i >= 0; i--) {
        const s = shockwaves[i];
        s.life -= dt;
        const t = 1 - s.life / s.maxLife;
        s.r = lerp(8, s.maxR, 1 - Math.pow(1 - t, 3));
        if (s.life <= 0) shockwaves.splice(i, 1);
      }
      for (let i = callouts.length - 1; i >= 0; i--) {
        const cl = callouts[i];
        cl.y += cl.vy * dt;
        cl.life -= dt;
        if (cl.life <= 0) callouts.splice(i, 1);
      }

      if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 26);
      if (state.overLock > 0) state.overLock = Math.max(0, state.overLock - dt);
      if (state.hitStop > 0) {
        state.hitStop = Math.max(0, state.hitStop - dt);
        return;
      }

      if (state.phase !== 'playing') return;

      // Countdown timer
      state.timeLeft = Math.max(0, state.timeLeft - dt);
      const secCeil = Math.ceil(state.timeLeft);
      if (secCeil <= 5 && secCeil >= 1 && secCeil < state.lastCountdownBeep) {
        state.lastCountdownBeep = secCeil;
        ctx.audio.sfx('rim', 'paper');
      }
      if (state.timeLeft <= 0) {
        state.phase = 'gameover';
        state.overLock = 0.7;
        const { p1Pct, p2Pct } = getPercentages();
        if (Math.abs(p1Pct - p2Pct) < 0.05) {
          state.winner = 0;
        } else {
          state.winner = p1Pct > p2Pct ? 1 : 2;
        }
        ctx.reportScore(Math.round(Math.max(p1Pct, p2Pct)));
        ctx.reportState('won');
        ctx.audio.sfx('win', 'paper');
        spawnParticles(AW * 0.5, AH * 0.5, 42, state.winner === 2 ? PAL.p2 : PAL.p1, 280, 5);
        spawnParticles(AW * 0.5, AH * 0.5, 24, PAL.gold, 240, 4.5);
        updateHud();
        return;
      }

      // Update both players simultaneously
      updatePlayer(state.p1, 'KeyW', 'KeyS', 'KeyA', 'KeyD', dt);
      updatePlayer(state.p2, 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', dt);
      resolvePlayerCollision();

      // Powerup spawning (faster in final 12 seconds!)
      state.pickupSpawnTimer -= dt;
      if (state.pickupSpawnTimer <= 0) {
        spawnPickup();
        state.pickupSpawnTimer = state.timeLeft <= 12 ? 3.2 : 5.0;
      }

      // Check pickup collection & TTL
      for (let i = state.pickups.length - 1; i >= 0; i--) {
        const pk = state.pickups[i];
        pk.age += dt;
        if (pk.age >= pk.ttl) {
          state.pickups.splice(i, 1);
          continue;
        }
        const d1 = dist(state.p1.x, state.p1.y, pk.x, pk.y);
        const d2 = dist(state.p2.x, state.p2.y, pk.x, pk.y);
        const grabR = pk.r + 16;
        if (d1 < grabR && d1 <= d2) {
          applyPickup(state.p1, pk);
          state.pickups.splice(i, 1);
        } else if (d2 < grabR) {
          applyPickup(state.p2, pk);
          state.pickups.splice(i, 1);
        }
      }

      // Live HUD & score report
      const { p1Pct, p2Pct } = getPercentages();
      ctx.reportScore(Math.round(Math.max(p1Pct, p2Pct)));
      updateHud();
    }

    function drawBumper(b) {
      c.save();
      c.translate(b.x, b.y);
      // Drop shadow
      c.fillStyle = 'rgba(24, 24, 27, 0.25)';
      c.beginPath();
      c.arc(2.5, 3.5, b.r, 0, Math.PI * 2);
      c.fill();

      // Concrete/iron street manhole bumper
      c.fillStyle = '#3f3f46';
      c.beginPath();
      c.arc(0, 0, b.r, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = PAL.stencilInk;
      c.lineWidth = 2.5;
      c.stroke();

      // Hazard stencil stripes inside ring
      c.strokeStyle = '#d4d4d8';
      c.lineWidth = 2;
      c.setLineDash([5, 4]);
      c.beginPath();
      c.arc(0, 0, b.r - 5.5, 0, Math.PI * 2);
      c.stroke();
      c.setLineDash([]);

      c.fillStyle = '#71717a';
      c.beginPath();
      c.arc(0, 0, 5, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }

    function drawPickup(pk, t) {
      const pulse = 1 + Math.sin(t * 7 + pk.x) * 0.1;
      const blink = pk.ttl - pk.age < 2.2 ? (Math.sin(t * 22) > 0 ? 1 : 0.4) : 1;

      c.save();
      c.translate(pk.x, pk.y);
      c.globalAlpha = blink;

      // Pulsing stencil target ring
      c.strokeStyle = pk.type === 'bomb' ? PAL.bombRed : (pk.type === 'roller' ? PAL.gold : '#a855f7');
      c.lineWidth = 2.4;
      c.setLineDash([6, 4]);
      c.beginPath();
      c.arc(0, 0, pk.r * 1.25 * pulse, 0, Math.PI * 2);
      c.stroke();
      c.setLineDash([]);

      // Paper sticker badge base
      c.scale(pulse, pulse);
      c.fillStyle = '#ffffff';
      c.beginPath();
      c.arc(0, 0, pk.r, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = PAL.stencilInk;
      c.lineWidth = 2.4;
      c.stroke();

      if (pk.type === 'roller') {
        // Giant Paint Roller icon
        c.fillStyle = PAL.gold;
        roundRect(c, -10, -9, 20, 8, 3);
        c.fill();
        c.strokeStyle = PAL.stencilInk;
        c.lineWidth = 1.8;
        c.stroke();
        // Roller wire frame + handle
        c.beginPath();
        c.moveTo(10, -5);
        c.lineTo(12, -5);
        c.lineTo(12, 1);
        c.lineTo(0, 1);
        c.lineTo(0, 10);
        c.stroke();
        c.fillStyle = PAL.stencilInk;
        c.fillRect(-2.5, 4, 5, 7);
      } else if (pk.type === 'bomb') {
        // Street Ink Bomb icon
        c.fillStyle = PAL.stencilInk;
        c.beginPath();
        c.arc(0, 2, 8.5, 0, Math.PI * 2);
        c.fill();
        // Sparking fuse
        c.strokeStyle = PAL.bombRed;
        c.lineWidth = 2.2;
        c.beginPath();
        c.moveTo(3, -6);
        c.quadraticCurveTo(8, -11, 10, -7);
        c.stroke();
        c.fillStyle = PAL.gold;
        c.beginPath();
        c.arc(10, -7, 3.2, 0, Math.PI * 2);
        c.fill();
        // Skull/splat center dot
        c.fillStyle = PAL.bombRed;
        c.beginPath();
        c.arc(-1, 2, 3, 0, Math.PI * 2);
        c.fill();
      } else {
        // Hyper Spray Can icon
        c.fillStyle = '#a855f7';
        roundRect(c, -6, -5, 12, 14, 2);
        c.fill();
        c.strokeStyle = PAL.stencilInk;
        c.lineWidth = 1.6;
        c.stroke();
        c.fillStyle = '#f8fafc';
        c.fillRect(-3, -9, 6, 4);
        c.fillStyle = PAL.gold;
        c.fillRect(-3, -1, 6, 4);
      }

      // Small Chinese stencil label underneath
      c.scale(1 / pulse, 1 / pulse);
      const label = pk.type === 'roller' ? '巨型滚筒' : (pk.type === 'bomb' ? '墨水炸弹' : '加压喷罐');
      c.font = '900 10px "PingFang SC", system-ui, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'top';
      c.lineWidth = 3;
      c.strokeStyle = '#ffffff';
      c.strokeText(label, 0, pk.r + 4);
      c.fillStyle = PAL.stencilInk;
      c.fillText(label, 0, pk.r + 4);

      c.restore();
    }

    function drawPlayer(p, t) {
      const col = p.team === 1 ? PAL.p1 : PAL.p2;
      const colDark = p.team === 1 ? PAL.p1Dark : PAL.p2Dark;
      const kPre = p.team === 1 ? 'p1' : 'p2';
      const vx = ctx.smoothNet ? ctx.smoothNet(kPre + 'x', p.x, 7.2, 180) : p.x;
      const vy = ctx.smoothNet ? ctx.smoothNet(kPre + 'y', p.y, 7.2, 180) : p.y;

      c.save();
      c.translate(vx, vy);

      // Active Giant Paint Roller mounted ahead of player!
      if (p.rollerTimer > 0) {
        c.save();
        c.rotate(p.angle);
        // Roller arms
        c.strokeStyle = PAL.stencilInk;
        c.lineWidth = 3;
        c.beginPath();
        c.moveTo(6, -12);
        c.lineTo(18, -28);
        c.moveTo(6, 12);
        c.lineTo(18, 28);
        c.stroke();
        // Thick spinning paint roller cylinder
        c.fillStyle = col;
        roundRect(c, 13, -32, 13, 64, 5);
        c.fill();
        c.strokeStyle = PAL.stencilInk;
        c.lineWidth = 2.2;
        c.stroke();
        // Animated rolling texture lines
        const rollOff = ((t * 48) % 10);
        c.strokeStyle = 'rgba(255,255,255,0.5)';
        c.lineWidth = 1.8;
        for (let ry = -26 + rollOff; ry <= 26; ry += 10) {
          c.beginPath();
          c.moveTo(15, ry);
          c.lineTo(24, ry);
          c.stroke();
        }
        c.restore();
      }

      // Turbo aura ring
      if (p.turboTimer > 0) {
        c.strokeStyle = PAL.gold;
        c.lineWidth = 2.5;
        c.beginPath();
        c.arc(0, 0, p.r + 6 + Math.sin(t * 18) * 2, 0, Math.PI * 2);
        c.stroke();
      }

      // Drop shadow
      c.fillStyle = 'rgba(24, 24, 27, 0.30)';
      c.beginPath();
      c.arc(2, 3.5, p.r, 0, Math.PI * 2);
      c.fill();

      c.save();
      c.rotate(p.angle);

      // Spray mist cone during dash
      if (p.nozzleFlash > 0) {
        const coneGrad = c.createRadialGradient(p.r, 0, 2, p.r + 18, 0, 26);
        coneGrad.addColorStop(0, col);
        coneGrad.addColorStop(1, 'rgba(255,255,255,0)');
        c.fillStyle = coneGrad;
        c.beginPath();
        c.moveTo(p.r - 2, 0);
        c.lineTo(p.r + 30, -16);
        c.lineTo(p.r + 30, 16);
        c.closePath();
        c.fill();
      }

      // Spray nozzle tip pointing forward
      c.fillStyle = '#ffffff';
      c.strokeStyle = PAL.stencilInk;
      c.lineWidth = 2;
      roundRect(c, p.r - 4, -5, 9, 10, 2.5);
      c.fill();
      c.stroke();

      // Metallic spray-can cap body (top-down view)
      c.fillStyle = '#ffffff';
      c.beginPath();
      c.arc(0, 0, p.r, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = PAL.stencilInk;
      c.lineWidth = 2.6;
      c.stroke();

      // Colored inner paint ring
      c.fillStyle = col;
      c.beginPath();
      c.arc(0, 0, p.r - 3.5, 0, Math.PI * 2);
      c.fill();

      // Center nozzle button
      c.fillStyle = colDark;
      c.beginPath();
      c.arc(0, 0, 4.5, 0, Math.PI * 2);
      c.fill();
      c.restore();

      // P1/P2 stencil badge above player
      c.fillStyle = PAL.stencilInk;
      roundRect(c, -13, -p.r - 17, 26, 13, 3);
      c.fill();
      c.fillStyle = '#ffffff';
      c.font = '900 9px ui-monospace, SFMono-Regular, monospace';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(p.team === 1 ? 'P1' : 'P2', 0, -p.r - 10);

      // Dash pressure bar directly under player
      const bw = 28;
      const bh = 4;
      const by = p.r + 5;
      c.fillStyle = 'rgba(24, 24, 27, 0.65)';
      c.fillRect(-bw * 0.5, by, bw, bh);
      c.fillStyle = p.dashEnergy >= 0.99 ? PAL.gold : col;
      c.fillRect(-bw * 0.5, by, bw * p.dashEnergy, bh);

      c.restore();
    }

    function drawTopStencilHud(L) {
      const { p1Pct, p2Pct } = getPercentages();
      const padX = L.ax;
      const barY = clamp(L.topHud * 0.18, 12, 20);
      const barW = L.aw;
      const barH = 26;

      c.save();

      // Masking-tape angled strips holding top scoreboard onto concrete wall
      const drawTape = (tx, ty, tw, th, rot) => {
        c.save();
        c.translate(tx, ty);
        c.rotate(rot);
        c.fillStyle = 'rgba(254, 243, 199, 0.88)';
        c.fillRect(-tw * 0.5, -th * 0.5, tw, th);
        c.strokeStyle = 'rgba(217, 119, 6, 0.28)';
        c.lineWidth = 1;
        c.strokeRect(-tw * 0.5, -th * 0.5, tw, th);
        c.restore();
      };
      drawTape(padX + 16, barY + 4, 34, 12, -0.22);
      drawTape(padX + barW - 16, barY + 4, 34, 12, 0.22);

      // Live Turf Tug-of-War Bar
      c.fillStyle = '#d1d5db';
      roundRect(c, padX, barY, barW, barH, 6);
      c.fill();

      const p1W = (p1Pct / 100) * barW;
      const p2W = (p2Pct / 100) * barW;

      c.save();
      roundRect(c, padX, barY, barW, barH, 6);
      c.clip();
      c.fillStyle = PAL.p1;
      c.fillRect(padX, barY, p1W, barH);
      c.fillStyle = PAL.p2;
      c.fillRect(padX + barW - p2W, barY, p2W, barH);
      // Subtle riso diagonal stripe highlight
      c.fillStyle = 'rgba(255,255,255,0.16)';
      c.fillRect(padX, barY, barW, barH * 0.42);
      c.restore();

      c.strokeStyle = PAL.stencilInk;
      c.lineWidth = 2.5;
      roundRect(c, padX, barY, barW, barH, 6);
      c.stroke();

      // P1 & P2 percentage labels inside/over bar
      c.font = '900 14px "PingFang SC", system-ui, sans-serif';
      c.textBaseline = 'middle';
      c.textAlign = 'left';
      c.lineWidth = 3.5;
      c.strokeStyle = PAL.stencilInk;
      const p1Text = `P1 粉红 ${p1Pct.toFixed(1)}%`;
      c.strokeText(p1Text, padX + 10, barY + barH * 0.5 + 0.5);
      c.fillStyle = '#ffffff';
      c.fillText(p1Text, padX + 10, barY + barH * 0.5 + 0.5);

      c.textAlign = 'right';
      const p2Text = `${p2Pct.toFixed(1)}% 青绿 P2`;
      c.strokeText(p2Text, padX + barW - 10, barY + barH * 0.5 + 0.5);
      c.fillStyle = '#ffffff';
      c.fillText(p2Text, padX + barW - 10, barY + barH * 0.5 + 0.5);

      // Center Stencil Countdown Timer Box
      const urgent = state.timeLeft <= 10 && state.phase === 'playing';
      const timerW = 112;
      const timerH = 34;
      const tx = W * 0.5 - timerW * 0.5;
      const ty = barY + barH + 7;

      c.fillStyle = urgent ? '#dc2626' : PAL.stencilInk;
      roundRect(c, tx, ty, timerW, timerH, 6);
      c.fill();
      c.strokeStyle = urgent ? PAL.gold : '#ffffff';
      c.lineWidth = 2;
      c.stroke();

      c.fillStyle = urgent ? PAL.gold : '#ffffff';
      c.font = '900 20px ui-monospace, SFMono-Regular, monospace';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(`${Math.max(0, state.timeLeft).toFixed(1)}s`, W * 0.5, ty + timerH * 0.5 + 1);

      // Active buff status pills flanking the timer
      const drawStatus = (p, alignX, isLeft) => {
        const parts = [];
        if (p.rollerTimer > 0) parts.push(`滚筒 ${p.rollerTimer.toFixed(1)}s`);
        if (p.turboTimer > 0) parts.push(`加压 ${p.turboTimer.toFixed(1)}s`);
        if (parts.length === 0) {
          parts.push(p.dashEnergy >= 0.99 ? '喷射冲刺就绪!' : `充能 ${Math.round(p.dashEnergy * 100)}%`);
        }
        const txt = parts.join(' · ');
        c.font = '800 12px "PingFang SC", system-ui, sans-serif';
        c.textAlign = isLeft ? 'left' : 'right';
        c.fillStyle = p.team === 1 ? PAL.p1Dark : PAL.p2Dark;
        c.fillText(txt, alignX, ty + timerH * 0.5);
      };
      drawStatus(state.p1, padX + 4, true);
      drawStatus(state.p2, padX + barW - 4, false);

      c.restore();
    }

    function drawKeycapHints(L) {
      const y = H - L.bottomHud * 0.5;
      c.save();
      c.textBaseline = 'middle';

      const drawKey = (x, label, active, accent) => {
        c.font = '800 11px ui-monospace, SFMono-Regular, monospace';
        const kw = Math.max(22, c.measureText(label).width + 10);
        c.fillStyle = active ? accent : '#ffffff';
        roundRect(c, x, y - 11, kw, 22, 4);
        c.fill();
        c.strokeStyle = PAL.stencilInk;
        c.lineWidth = 1.6;
        c.stroke();
        c.fillStyle = active ? '#ffffff' : PAL.stencilInk;
        c.textAlign = 'center';
        c.fillText(label, x + kw * 0.5, y + 0.5);
        return kw;
      };

      // Left P1 controls
      let lx = Math.max(16, L.ax);
      c.fillStyle = PAL.p1Dark;
      c.font = '900 13px "PingFang SC", system-ui, sans-serif';
      c.textAlign = 'left';
      c.fillText('P1', lx, y);
      lx += 24;
      lx += drawKey(lx, 'W', heldKeys.has('KeyW'), PAL.p1) + 3;
      lx += drawKey(lx, 'A', heldKeys.has('KeyA'), PAL.p1) + 3;
      lx += drawKey(lx, 'S', heldKeys.has('KeyS'), PAL.p1) + 3;
      lx += drawKey(lx, 'D', heldKeys.has('KeyD'), PAL.p1) + 6;
      lx += drawKey(lx, 'F', heldKeys.has('KeyF') || state.p1.dashTimer > 0, PAL.p1) + 6;
      c.fillStyle = PAL.stencilInk;
      c.font = '800 12px "PingFang SC", system-ui, sans-serif';
      c.textAlign = 'left';
      c.fillText('喷漆冲刺', lx, y);

      // Right P2 controls
      const rxEnd = Math.min(W - 16, L.ax + L.aw);
      c.fillStyle = PAL.stencilInk;
      c.font = '800 12px "PingFang SC", system-ui, sans-serif';
      c.textAlign = 'right';
      c.fillText('喷漆冲刺', rxEnd, y);
      let rx = rxEnd - 54;
      rx -= 44;
      drawKey(rx, '回车', heldKeys.has('Enter') || heldKeys.has('NumpadEnter') || state.p2.dashTimer > 0, PAL.p2);
      rx -= 4;
      rx -= 24;
      drawKey(rx, '→', heldKeys.has('ArrowRight'), PAL.p2);
      rx -= 25;
      drawKey(rx, '↓', heldKeys.has('ArrowDown'), PAL.p2);
      rx -= 25;
      drawKey(rx, '←', heldKeys.has('ArrowLeft'), PAL.p2);
      rx -= 25;
      drawKey(rx, '↑', heldKeys.has('ArrowUp'), PAL.p2);
      rx -= 8;
      c.fillStyle = PAL.p2Dark;
      c.font = '900 13px "PingFang SC", system-ui, sans-serif';
      c.textAlign = 'right';
      c.fillText('P2', rx, y);

      c.fillStyle = '#52525b';
      c.font = '700 12px "PingFang SC", system-ui, sans-serif';
      c.textAlign = 'center';
      c.fillText('己方漆面加速 · 抢夺巨型滚筒 & 墨水炸弹 · 45秒地盘决胜', W * 0.5, y);

      c.restore();
    }

    function drawGameOverOverlay() {
      if (state.phase !== 'gameover') return;
      const { p1Pct, p2Pct } = getPercentages();

      c.save();
      c.fillStyle = 'rgba(24, 24, 27, 0.62)';
      c.fillRect(0, 0, W, H);

      const cw = clamp(W * 0.56, 340, 480);
      const ch = 274;
      const cx = (W - cw) * 0.5;
      const cy = (H - ch) * 0.5;

      // Street poster card with hard riso offset shadow
      c.fillStyle = state.winner === 1 ? PAL.p1 : (state.winner === 2 ? PAL.p2 : PAL.gold);
      roundRect(c, cx + 8, cy + 8, cw, ch, 10);
      c.fill();

      c.fillStyle = '#f8fafc';
      roundRect(c, cx, cy, cw, ch, 10);
      c.fill();
      c.strokeStyle = PAL.stencilInk;
      c.lineWidth = 4;
      c.stroke();

      // Header stencil banner
      const winColor = state.winner === 1 ? PAL.p1 : (state.winner === 2 ? PAL.p2 : PAL.stencilInk);
      const winTitle = state.winner === 1
        ? 'P1 粉红涂鸦王胜出!'
        : (state.winner === 2 ? 'P2 青绿喷漆王胜出!' : '世纪平局!!');

      c.fillStyle = winColor;
      roundRect(c, cx + 12, cy + 12, cw - 24, 52, 6);
      c.fill();

      c.fillStyle = '#ffffff';
      c.font = '900 25px "PingFang SC", system-ui, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(winTitle, W * 0.5, cy + 39);

      // Territory breakdown bars
      c.font = '900 32px ui-monospace, SFMono-Regular, monospace';
      c.fillStyle = PAL.p1Dark;
      c.textAlign = 'right';
      c.fillText(`${p1Pct.toFixed(1)}%`, W * 0.5 - 24, cy + 104);

      c.fillStyle = PAL.stencilInk;
      c.font = '900 18px system-ui, sans-serif';
      c.textAlign = 'center';
      c.fillText('VS', W * 0.5, cy + 104);

      c.font = '900 32px ui-monospace, SFMono-Regular, monospace';
      c.fillStyle = PAL.p2Dark;
      c.textAlign = 'left';
      c.fillText(`${p2Pct.toFixed(1)}%`, W * 0.5 + 24, cy + 104);

      // Visual ratio bar
      const rbW = cw - 56;
      const rbX = cx + 28;
      const rbY = cy + 132;
      const rbH = 18;
      const sum = Math.max(0.01, p1Pct + p2Pct);
      c.fillStyle = '#e5e7eb';
      c.fillRect(rbX, rbY, rbW, rbH);
      c.fillStyle = PAL.p1;
      c.fillRect(rbX, rbY, rbW * (p1Pct / sum), rbH);
      c.fillStyle = PAL.p2;
      c.fillRect(rbX + rbW * (p1Pct / sum), rbY, rbW * (p2Pct / sum), rbH);
      c.strokeStyle = PAL.stencilInk;
      c.lineWidth = 2;
      c.strokeRect(rbX, rbY, rbW, rbH);

      // Extra couch stats
      c.fillStyle = '#3f3f46';
      c.font = '700 13px "PingFang SC", system-ui, sans-serif';
      c.textAlign = 'center';
      c.fillText(
        `道具抢夺 P1:${state.p1.powerupsGrabbed} / P2:${state.p2.powerupsGrabbed}  ·  撞飞对手 P1:${state.p1.bumpsWon} / P2:${state.p2.bumpsWon}`,
        W * 0.5,
        cy + 174
      );

      // Instant Rematch button
      const btnW = 204;
      const btnH = 48;
      const btnX = W * 0.5 - btnW * 0.5;
      const btnY = cy + ch - 68;
      rematchBtnRect = { x: btnX, y: btnY, w: btnW, h: btnH };

      c.fillStyle = PAL.stencilInk;
      roundRect(c, btnX, btnY, btnW, btnH, 8);
      c.fill();
      c.strokeStyle = PAL.gold;
      c.lineWidth = 2.5;
      c.stroke();

      c.fillStyle = PAL.gold;
      c.font = '900 17px "PingFang SC", system-ui, sans-serif';
      c.fillText('再来一局 (空格/点击)', W * 0.5, btnY + btnH * 0.5 + 1);
      c.restore();
    }

    function render(t) {
      const L = getLayout();

      // Outer concrete gallery backdrop
      c.fillStyle = '#d1d5db';
      c.fillRect(0, 0, W, H);

      // Subtle urban blueprint/concrete diagonal stripe pattern in outer margin
      c.save();
      c.fillStyle = 'rgba(24, 24, 27, 0.035)';
      for (let x = -H; x < W + H; x += 28) {
        c.beginPath();
        c.moveTo(x, 0);
        c.lineTo(x + 10, 0);
        c.lineTo(x - H + 10, H);
        c.lineTo(x - H, H);
        c.closePath();
        c.fill();
      }
      c.restore();

      c.save();
      if (state.shake > 0.1) {
        c.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
      }

      // Hard stencil drop shadow under concrete arena wall
      c.fillStyle = 'rgba(24, 24, 27, 0.22)';
      roundRect(c, L.ax + 6, L.ay + 8, L.aw, L.ah, 6);
      c.fill();

      // Transform into logical arena coordinates (AW x AH)
      c.save();
      c.translate(L.ax, L.ay);
      c.scale(L.scale, L.scale);

      // Clip cleanly inside arena wall
      c.beginPath();
      c.rect(0, 0, AW, AH);
      c.clip();

      // 1. Concrete wall base
      c.drawImage(wallCanvas, 0, 0);

      // 2. Live accumulated spray paint layer
      c.drawImage(paintCanvas, 0, 0);

      // 3. Final 10 seconds edge rush vignette
      if (state.phase === 'playing' && state.timeLeft <= 10) {
        const pulse = 0.08 + Math.abs(Math.sin(t * 7)) * 0.1;
        c.strokeStyle = `rgba(250, 204, 21, ${pulse + 0.25})`;
        c.lineWidth = 8;
        c.strokeRect(4, 4, AW - 8, AH - 8);
      }

      // 4. Concrete drain bumpers
      for (const b of BUMPERS) drawBumper(b);

      // 5. Shockwaves
      for (const s of shockwaves) {
        const a = clamp(s.life / s.maxLife, 0, 1);
        c.save();
        c.strokeStyle = s.color;
        c.globalAlpha = a * 0.85;
        c.lineWidth = 2 + a * 5;
        c.beginPath();
        c.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        c.stroke();
        c.restore();
      }

      // 6. Pickups (Giant Roller, Ink Bomb, Hyper Spray Can)
      for (const pk of state.pickups) drawPickup(pk, t);

      // 7. Players
      drawPlayer(state.p1, t);
      drawPlayer(state.p2, t);

      // 8. Spray particles
      for (const p of particles) {
        c.save();
        c.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        c.fillStyle = p.color;
        c.beginPath();
        c.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }

      // 9. Action callouts
      for (const cl of callouts) {
        c.save();
        c.globalAlpha = clamp(cl.life / cl.maxLife, 0, 1);
        c.font = `900 ${cl.size}px "PingFang SC", system-ui, sans-serif`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.lineWidth = 4;
        c.strokeStyle = PAL.stencilInk;
        c.strokeText(cl.text, cl.x, cl.y);
        c.fillStyle = cl.color;
        c.fillText(cl.text, cl.x, cl.y);
        c.restore();
      }

      c.restore(); // end arena logical space

      // Crisp stencil border around concrete wall
      c.strokeStyle = PAL.stencilInk;
      c.lineWidth = 3.5;
      c.strokeRect(L.ax, L.ay, L.aw, L.ah);

      c.restore(); // end shake

      // Top HUD & Bottom Keycap Hints & Game Over Poster
      drawTopStencilHud(L);
      drawKeycapHints(L);
      drawGameOverOverlay();
    }

    function roundRect(ctx2d, x, y, w, h, r) {
      const rr = Math.min(r, w * 0.5, h * 0.5);
      ctx2d.beginPath();
      ctx2d.moveTo(x + rr, y);
      ctx2d.arcTo(x + w, y, x + w, y + h, rr);
      ctx2d.arcTo(x + w, y + h, x, y + h, rr);
      ctx2d.arcTo(x, y + h, x, y, rr);
      ctx2d.arcTo(x, y, x + w, y, rr);
      ctx2d.closePath();
    }

    // Strict e.code keyboard handling (CapsLock & Chinese IME safe)
    ctx.onKey((e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      heldKeys.add(e.code);

      if (e.repeat) return;

      if (state.phase === 'gameover') {
        if (state.overLock <= 0 && (e.code === 'Space' || e.code === 'KeyR' || e.code === 'Enter' || e.code === 'NumpadEnter')) {
          ctx.audio.sfx('click', 'paper');
          resetMatch();
        }
        return;
      }

      if (e.code === 'KeyF') {
        triggerDash(state.p1);
      } else if (e.code === 'Enter' || e.code === 'NumpadEnter') {
        triggerDash(state.p2);
      }
    }, 'keydown');

    ctx.onKey((e) => {
      heldKeys.delete(e.code);
    }, 'keyup');

    const onBlur = () => heldKeys.clear();
    window.addEventListener('blur', onBlur);
    ctx.addCleanup(() => window.removeEventListener('blur', onBlur));

    const onPointerDown = (e) => {
      if (state.phase !== 'gameover') return;
      const rect = view.canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const b = rematchBtnRect;
      if (mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h) {
        ctx.audio.sfx('click', 'paper');
        resetMatch();
      }
    };
    view.canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => view.canvas.removeEventListener('pointerdown', onPointerDown));

    ctx.onResize(() => {
      const s = view.resize();
      W = s.w;
      H = s.h;
    });

    buildConcreteWall();
    resetMatch();

    ctx.raf((dt, t) => {
      update(dt);
      render(t);
    });

    return {
      destroy() {},
      restart() {
        resetMatch();
      },
    };
  },
};
