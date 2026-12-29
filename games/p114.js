// p114 - 火山岛屿·板块漂移 (Tectonic Drift Clash)
// Visual Style: 热带等高线地形图 (Tropical Topographic Contour Map)
// Palette: ['#0d2638', '#15465e', '#ff5a1f', '#e8d5a3', '#528e50', '#f4c430']

export default {
  id: 'p114',
  mount(container, ctx) {
    const { clamp, lerp, dist, createSeededRng, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;
    const TAU = Math.PI * 2;

    const PAL = {
      trench: '#0b2233',
      sea: '#123e54',
      magma: '#ff521b',
      magmaCore: '#ffb627',
      sand: '#e8d5a3',
      jungle1: '#7eb367',
      jungle2: '#4d8a4b',
      peak: '#355c39',
      basalt: '#3a3532',
      contour: 'rgba(34, 48, 36, 0.34)',
      gold: '#ffd147',
      p1: '#e63946',
      p2: '#2ec4b6',
      ink: '#f6f2e2',
      inkSoft: '#9ec2d4',
    };
    const FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif';

    const DEFAULT_TARGET = 12;
    function getTargetScore() {
      const cfg = ctx.getCustomScoreConfig?.();
      if (!cfg) return DEFAULT_TARGET;
      if (cfg.targetScore > 0) return cfg.targetScore;
      if (cfg.target > 0) return cfg.target;
      return DEFAULT_TARGET;
    }

    const FW = 1280;
    const FH = 720;
    const ARENA = { x: 48, y: 80, w: FW - 96, h: FH - 124 };
    const ROUND_TIME = 75;
    const STEP = 1 / 60;

    const VM = { ox: 0, oy: 0, s: 1 };
    function computeVM() {
      const s = Math.max(0.1, Math.min(W / FW, H / FH));
      VM.s = s;
      VM.ox = (W - FW * s) * 0.5;
      VM.oy = (H - FH * s) * 0.5;
    }
    const sm = (k, v, step = 18, reset = 240) => (ctx.smoothNet ? ctx.smoothNet(k, v, step, reset) : v);

    const decoRng = createSeededRng(114888);
    const magmaBlobs = Array.from({ length: 24 }, () => ({
      x: ARENA.x + decoRng() * ARENA.w,
      y: ARENA.y + decoRng() * ARENA.h,
      r: 36 + decoRng() * 68,
      phase: decoRng() * TAU,
    }));

    const held = new Set();
    let state = null;
    let rematchRect = { x: 0, y: 0, w: 0, h: 0 };
    let acc = 0;

    function playSeismicShove() {
      ctx.audio.playTone(98, 0.32, 'sawtooth', 0.24, 42);
      ctx.audio.playNoise(0.24, 0.26, 80, 620);
    }
    function playEruption() {
      ctx.audio.playNoise(0.22, 0.22, 160, 1400);
      ctx.audio.playTone(140, 0.22, 'triangle', 0.2, 520);
      ctx.setTimeout(() => ctx.audio.playTone(784, 0.16, 'sine', 0.14), 100);
    }
    function playClaim(val, isP1) {
      const base = isP1 ? 523 : 440;
      ctx.audio.playTone(base, 0.11, 'triangle', 0.18, base * 1.5);
      if (val >= 2) ctx.setTimeout(() => ctx.audio.playTone(base * 2, 0.18, 'sine', 0.16), 65);
    }
    function playLavaFall() {
      ctx.audio.playNoise(0.26, 0.25, 1100, 4800);
      ctx.audio.playTone(320, 0.25, 'sawtooth', 0.18, 85);
    }
    function playWin() {
      [440, 554.37, 659.25, 880, 1108.73].forEach((f, i) => {
        ctx.setTimeout(() => ctx.audio.playTone(f, 0.22, 'triangle', 0.18), i * 85);
      });
    }

    function addParticle(x, y, col, n = 10, spd = 140, r = 4) {
      for (let i = 0; i < n; i++) {
        if (state.particles.length > 260) state.particles.shift();
        const a = Math.random() * TAU;
        const v = spd * (0.35 + Math.random() * 0.85);
        state.particles.push({
          x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
          life: 0.35 + Math.random() * 0.45, max: 0.8, col, r: r * (0.6 + Math.random() * 0.8),
        });
      }
    }

    function addCallout(text, x, y, col) {
      state.callouts.push({ text, x, y, col, life: 1.1, max: 1.1 });
      if (state.callouts.length > 14) state.callouts.shift();
    }

    function makePlate(id, x, y, r, rot) {
      return {
        id, x, y, vx: 0, vy: 0, r, rot, vrot: (id % 2 === 0 ? 1 : -1) * 0.04,
        glow: 0, bumpCd: 0,
      };
    }

    function makePlayer(id, x, y) {
      return {
        id,
        name: id === 1 ? 'P1 火山探险家' : 'P2 群岛领航员',
        color: id === 1 ? PAL.p1 : PAL.p2,
        x, y, vx: 0, vy: 0,
        heading: id === 1 ? 0 : Math.PI,
        score: 0,
        shoveCd: 0,
        lavaT: 0,
        invulnT: 0,
        plateId: -1,
        stats: { gold: 0, shoves: 0, eruptions: 0, falls: 0 },
      };
    }

    function findSupportingPlate(x, y) {
      let best = null;
      let bestRatio = 1.02;
      for (const pl of state.plates) {
        const d = dist(x, y, pl.x, pl.y);
        // Hex plate effective collision radius ~0.92 * r
        const ratio = d / (pl.r * 0.94);
        if (ratio < bestRatio) {
          bestRatio = ratio;
          best = pl;
        }
      }
      return best;
    }

    function spawnGoldOnPlate(pl, val = 1, xOff = 0, yOff = 0) {
      if (state.golds.length >= 9) return;
      const a = Math.random() * TAU;
      const rad = Math.random() * pl.r * 0.45;
      state.golds.push({
        plateId: pl.id,
        ox: clamp(xOff + Math.cos(a) * rad, -pl.r * 0.62, pl.r * 0.62),
        oy: clamp(yOff + Math.sin(a) * rad, -pl.r * 0.62, pl.r * 0.62),
        val,
        life: 14,
        age: 0,
      });
    }

    function updateHud() {
      if (!state) return;
      const p1 = state.players[0], p2 = state.players[1];
      ctx.setHudInfo(`P1 ${p1.score} : ${p2.score} P2 · 目标${getTargetScore()}金 · ${Math.ceil(state.timeLeft)}s`);
    }

    function resetMatch() {
      held.clear();
      const cx = FW * 0.5, cy = ARENA.y + ARENA.h * 0.5;
      const plates = [
        makePlate(0, cx, cy, 118, 0),
        makePlate(1, cx - 220, cy - 115, 112, 0.2),
        makePlate(2, cx + 220, cy + 115, 112, 0.2),
        makePlate(3, cx - 220, cy + 115, 108, 0.5),
        makePlate(4, cx + 220, cy - 115, 108, 0.5),
        makePlate(5, cx - 425, cy, 105, 0.1),
        makePlate(6, cx + 425, cy, 105, 0.1),
      ];

      state = {
        phase: 'play',
        time: 0,
        timeLeft: ROUND_TIME,
        overT: 0,
        winner: 0,
        reason: '',
        shake: 0,
        cardT: 3.6,
        quakeT: 9.0,
        plates,
        players: [
          makePlayer(1, plates[5].x, plates[5].y),
          makePlayer(2, plates[6].x, plates[6].y),
        ],
        golds: [],
        waves: [],
        particles: [],
        callouts: [],
      };

      spawnGoldOnPlate(plates[0], 2);
      spawnGoldOnPlate(plates[1], 1);
      spawnGoldOnPlate(plates[2], 1);
      ctx.reportState('playing');
      ctx.reportScore(0);
      updateHud();
    }

    function triggerSeismicShove(p) {
      if (!state || state.phase !== 'play' || p.shoveCd > 0 || p.lavaT > 0) return;
      const pl = findSupportingPlate(p.x, p.y);
      if (!pl) return;
      p.shoveCd = 2.2;
      p.stats.shoves++;
      const dirX = Math.cos(p.heading);
      const dirY = Math.sin(p.heading);
      pl.vx += dirX * 290;
      pl.vy += dirY * 290;
      pl.glow = 1;
      state.shake = Math.max(state.shake, 7);
      state.waves.push({ x: p.x, y: p.y, r: 16, max: 130, life: 0.4, maxLife: 0.4, col: p.color });
      addParticle(pl.x, pl.y, PAL.magmaCore, 16, 170, 4.5);
      addCallout('板块推撞!', pl.x, pl.y - 36, p.color);
      playSeismicShove();

      // If rival is on same plate within close range, nudge rival!
      const rival = state.players[p.id === 1 ? 1 : 0];
      if (rival.lavaT <= 0 && dist(p.x, p.y, rival.x, rival.y) < 120) {
        const ang = Math.atan2(rival.y - p.y, rival.x - p.x);
        rival.vx += Math.cos(ang) * 260;
        rival.vy += Math.sin(ang) * 260;
      }
    }

    function finishMatch(winner, reason) {
      if (state.phase === 'matchover') return;
      state.phase = 'matchover';
      state.winner = winner;
      state.reason = reason;
      state.overT = 0;
      ctx.reportScore(Math.max(state.players[0].score, state.players[1].score));
      ctx.reportState('won');
      updateHud();
      playWin();
    }

    function stepSim(h) {
      if (!state) return;
      state.time += h;
      if (state.cardT > 0) state.cardT = Math.max(0, state.cardT - h);
      if (state.shake > 0) state.shake = Math.max(0, state.shake - h * 20);

      if (state.phase === 'matchover') {
        state.overT += h;
        updateVfx(h);
        return;
      }

      const prevSec = Math.ceil(state.timeLeft);
      state.timeLeft = Math.max(0, state.timeLeft - h);
      if (Math.ceil(state.timeLeft) !== prevSec) updateHud();

      // Periodic Natural Mantle Convection Quake (shifts plates organically!)
      state.quakeT -= h;
      if (state.quakeT <= 0) {
        state.quakeT = 11.5;
        state.shake = Math.max(state.shake, 5);
        for (const pl of state.plates) {
          const a = Math.random() * TAU;
          pl.vx += Math.cos(a) * 95;
          pl.vy += Math.sin(a) * 95;
        }
        addCallout('🌋 地幔涌动·板块漂移!', FW * 0.5, ARENA.y + 30, PAL.magmaCore);
        playSeismicShove();
      }

      // 1. Update drifting hexagonal tectonic plates
      const cx = FW * 0.5, cy = ARENA.y + ARENA.h * 0.5;
      for (const pl of state.plates) {
        pl.glow = Math.max(0, pl.glow - h * 2.2);
        pl.bumpCd = Math.max(0, pl.bumpCd - h);
        // Gentle orbital/convection current + mild centering pull so archipelago stays lively
        pl.vx += (cx - pl.x) * 0.08 * h;
        pl.vy += (cy - pl.y) * 0.08 * h;
        pl.vx *= Math.max(0, 1 - 1.35 * h);
        pl.vy *= Math.max(0, 1 - 1.35 * h);
        pl.x += pl.vx * h;
        pl.y += pl.vy * h;
        pl.rot += pl.vrot * h;

        // Bounce cleanly inside ocean arena bounds
        const pad = pl.r * 0.85;
        if (pl.x < ARENA.x + pad) { pl.x = ARENA.x + pad; pl.vx = Math.abs(pl.vx) * 0.7; }
        if (pl.x > ARENA.x + ARENA.w - pad) { pl.x = ARENA.x + ARENA.w - pad; pl.vx = -Math.abs(pl.vx) * 0.7; }
        if (pl.y < ARENA.y + pad) { pl.y = ARENA.y + pad; pl.vy = Math.abs(pl.vy) * 0.7; }
        if (pl.y > ARENA.y + ARENA.h - pad) { pl.y = ARENA.y + ARENA.h - pad; pl.vy = -Math.abs(pl.vy) * 0.7; }
      }

      // 2. Plate-Plate Collisions -> Erupt Gold Volcanic Islands along collision seam!
      for (let i = 0; i < state.plates.length; i++) {
        for (let j = i + 1; j < state.plates.length; j++) {
          const a = state.plates[i];
          const b = state.plates[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const d = Math.hypot(dx, dy);
          const minD = (a.r + b.r) * 0.88;
          if (d < minD && d > 0.001) {
            const nx = dx / d, ny = dy / d;
            const overlap = minD - d;
            a.x -= nx * overlap * 0.5;
            a.y -= ny * overlap * 0.5;
            b.x += nx * overlap * 0.5;
            b.y += ny * overlap * 0.5;

            const rvx = b.vx - a.vx;
            const rvy = b.vy - a.vy;
            const vn = rvx * nx + rvy * ny;
            if (vn < 0) {
              const imp = -vn * 0.85;
              a.vx -= nx * imp; a.vy -= ny * imp;
              b.vx += nx * imp; b.vy += ny * imp;
              if (imp > 75 && a.bumpCd <= 0 && b.bumpCd <= 0) {
                a.bumpCd = 1.8; b.bumpCd = 1.8;
                a.glow = 1; b.glow = 1;
                const sx = (a.x + b.x) * 0.5;
                const sy = (a.y + b.y) * 0.5;
                const isCrown = imp > 175;
                spawnGoldOnPlate(Math.random() < 0.5 ? a : b, isCrown ? 2 : 1, (sx - a.x) * 0.3, (sy - a.y) * 0.3);
                state.shake = Math.max(state.shake, 6);
                addParticle(sx, sy, PAL.magmaCore, 18, 190, 5);
                addCallout(isCrown ? '火山喷金 +2!' : '金岛隆起!', sx, sy - 20, PAL.gold);
                playEruption();
              }
            }
          }
        }
      }

      // Keep at least 3 gold nodes active
      if (state.golds.length < 3 && Math.random() < h * 1.4) {
        const pl = state.plates[Math.floor(Math.random() * state.plates.length)];
        spawnGoldOnPlate(pl, Math.random() < 0.25 ? 2 : 1);
      }

      // 3. Move Players across plates (inheriting drift velocity!) & check magma rifts
      const target = getTargetScore();
      for (const p of state.players) {
        p.shoveCd = Math.max(0, p.shoveCd - h);
        p.invulnT = Math.max(0, p.invulnT - h);

        if (p.lavaT > 0) {
          p.lavaT -= h;
          if (p.lavaT <= 0) {
            // Respawn onto safest plate farthest from rival
            const rival = state.players[p.id === 1 ? 1 : 0];
            let bestPl = state.plates[0], bestD = -1;
            for (const pl of state.plates) {
              const dd = dist(pl.x, pl.y, rival.x, rival.y);
              if (dd > bestD) { bestD = dd; bestPl = pl; }
            }
            p.x = bestPl.x;
            p.y = bestPl.y;
            p.vx = 0; p.vy = 0;
            p.invulnT = 1.2;
            addParticle(p.x, p.y, p.color, 12, 110, 4);
          }
          continue;
        }

        let ix = 0, iy = 0;
        if (p.id === 1) {
          if (held.has('KeyA')) ix -= 1;
          if (held.has('KeyD')) ix += 1;
          if (held.has('KeyW')) iy -= 1;
          if (held.has('KeyS')) iy += 1;
        } else {
          if (held.has('ArrowLeft') || held.has('KeyJ')) ix -= 1;
          if (held.has('ArrowRight') || held.has('KeyL')) ix += 1;
          if (held.has('ArrowUp') || held.has('KeyI')) iy -= 1;
          if (held.has('ArrowDown') || held.has('KeyK')) iy += 1;
        }
        const len = Math.hypot(ix, iy);
        if (len > 0) {
          ix /= len; iy /= len;
          p.heading = Math.atan2(iy, ix);
        }

        const pl = findSupportingPlate(p.x, p.y);
        const driftVx = pl ? pl.vx : 0;
        const driftVy = pl ? pl.vy : 0;
        const RUN_SPD = 295;
        const k = 1 - Math.exp(-11 * h);
        p.vx += (ix * RUN_SPD - p.vx) * k;
        p.vy += (iy * RUN_SPD - p.vy) * k;

        p.x = clamp(p.x + (p.vx + driftVx * 0.92) * h, ARENA.x + 16, ARENA.x + ARENA.w - 16);
        p.y = clamp(p.y + (p.vy + driftVy * 0.92) * h, ARENA.y + 16, ARENA.y + ARENA.h - 16);

        const nowPl = findSupportingPlate(p.x, p.y);
        p.plateId = nowPl ? nowPl.id : -1;

        // Fell into glowing magma rift!
        if (!nowPl && p.invulnT <= 0) {
          p.lavaT = 1.0;
          p.stats.falls++;
          if (p.score > 0) {
            p.score = Math.max(0, p.score - 1);
            updateHud();
          }
          state.shake = Math.max(state.shake, 7);
          addParticle(p.x, p.y, PAL.magma, 20, 180, 5);
          addCallout('坠入岩浆 -1!', p.x, p.y - 16, PAL.magmaCore);
          playLavaFall();
        }
      }

      // Player-player bump
      const p1 = state.players[0], p2 = state.players[1];
      if (p1.lavaT <= 0 && p2.lavaT <= 0) {
        const dd = dist(p1.x, p1.y, p2.x, p2.y);
        if (dd < 34 && dd > 0.001) {
          const nx = (p2.x - p1.x) / dd, ny = (p2.y - p1.y) / dd;
          const push = (34 - dd) * 0.5;
          p1.x -= nx * push; p1.y -= ny * push;
          p2.x += nx * push; p2.y += ny * push;
        }
      }

      // 4. Gold Volcanic Islands collection
      for (let i = state.golds.length - 1; i >= 0; i--) {
        const g = state.golds[i];
        g.age += h;
        g.life -= h;
        const pl = state.plates[g.plateId];
        const gx = pl.x + g.ox;
        const gy = pl.y + g.oy;
        let collected = false;
        for (const p of state.players) {
          if (p.lavaT > 0) continue;
          if (dist(p.x, p.y, gx, gy) < 30) {
            p.score += g.val;
            p.stats.gold += g.val;
            addParticle(gx, gy, PAL.gold, g.val >= 2 ? 22 : 14, 160, 4.5);
            addCallout(g.val >= 2 ? `皇冠火山金 +${g.val}!` : `+${g.val} 金矿`, gx, gy - 22, PAL.gold);
            playClaim(g.val, p.id === 1);
            ctx.reportScore(Math.max(p1.score, p2.score));
            updateHud();
            collected = true;
            if (p.score >= target) {
              finishMatch(p.id, `率先夺得 ${target} 座火山金岛!`);
              return;
            }
            break;
          }
        }
        if (collected || g.life <= 0) state.golds.splice(i, 1);
      }

      if (state.timeLeft <= 0) {
        finishMatch(p1.score >= p2.score ? 1 : 2, '地质纪元终结 · 金岛积分胜出!');
      }

      updateVfx(h);
    }

    function updateVfx(h) {
      for (let i = state.waves.length - 1; i >= 0; i--) {
        const w = state.waves[i];
        w.life -= h;
        w.r = lerp(16, w.max, 1 - w.life / w.maxLife);
        if (w.life <= 0) state.waves.splice(i, 1);
      }
      for (let i = state.particles.length - 1; i >= 0; i--) {
        const pt = state.particles[i];
        pt.life -= h;
        pt.x += pt.vx * h;
        pt.y += pt.vy * h;
        pt.vx *= Math.max(0, 1 - 3.8 * h);
        pt.vy *= Math.max(0, 1 - 3.8 * h);
        if (pt.life <= 0) state.particles.splice(i, 1);
      }
      for (let i = state.callouts.length - 1; i >= 0; i--) {
        state.callouts[i].life -= h;
        if (state.callouts[i].life <= 0) state.callouts.splice(i, 1);
      }
    }

    // ---- Rendering (Tropical Topographic Contour Map) ----
    function rr(x, y, w, h, r) {
      c.beginPath();
      c.roundRect(x, y, w, h, r);
    }

    function hexPath(x, y, r, rot) {
      c.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = rot + (k / 6) * TAU;
        const px = x + Math.cos(a) * r;
        const py = y + Math.sin(a) * r;
        if (k === 0) c.moveTo(px, py);
        else c.lineTo(px, py);
      }
      c.closePath();
    }

    function drawPlate(pl) {
      const px = sm(`plx${pl.id}`, pl.x, 16, 200);
      const py = sm(`ply${pl.id}`, pl.y, 16, 200);

      // Coastal shallow shelf glow
      hexPath(px, py, pl.r + 11, pl.rot);
      c.fillStyle = pl.glow > 0.1 ? 'rgba(255, 182, 39, 0.38)' : 'rgba(42, 134, 158, 0.28)';
      c.fill();

      // Sand shore contour
      hexPath(px, py, pl.r, pl.rot);
      c.fillStyle = PAL.sand;
      c.fill();
      c.strokeStyle = pl.glow > 0.1 ? PAL.magmaCore : '#8f7d58';
      c.lineWidth = pl.glow > 0.1 ? 3.5 : 2;
      c.stroke();

      // Elevation contours (tropical topographic rings!)
      const layers = [
        { scale: 0.84, fill: PAL.jungle1 },
        { scale: 0.65, fill: PAL.jungle2 },
        { scale: 0.44, fill: PAL.peak },
        { scale: 0.22, fill: PAL.basalt },
      ];
      for (const ly of layers) {
        hexPath(px, py, pl.r * ly.scale, pl.rot + 0.08);
        c.fillStyle = ly.fill;
        c.fill();
        c.strokeStyle = PAL.contour;
        c.lineWidth = 1.2;
        c.stroke();
      }
      // Subtle volcanic caldera dot
      c.fillStyle = pl.glow > 0.1 ? PAL.magma : '#593326';
      c.beginPath(); c.arc(px, py, 7, 0, TAU); c.fill();
    }

    function render() {
      c.save();
      c.fillStyle = PAL.trench;
      c.fillRect(0, 0, W, H);
      c.translate(VM.ox, VM.oy);
      c.scale(VM.s, VM.s);

      if (state.shake > 0.1) {
        c.translate(Math.sin(state.time * 71) * state.shake, Math.cos(state.time * 83) * state.shake);
      }

      // Magma oceanic trench background
      c.fillStyle = PAL.sea;
      rr(ARENA.x, ARENA.y, ARENA.w, ARENA.h, 16);
      c.fill();

      // Glowing undersea magma convection veins
      c.save();
      rr(ARENA.x, ARENA.y, ARENA.w, ARENA.h, 16);
      c.clip();
      for (const mb of magmaBlobs) {
        const pulse = 0.85 + Math.sin(state.time * 2.2 + mb.phase) * 0.15;
        const grad = c.createRadialGradient(mb.x, mb.y, 4, mb.x, mb.y, mb.r * pulse);
        grad.addColorStop(0, 'rgba(255, 98, 28, 0.34)');
        grad.addColorStop(0.55, 'rgba(214, 52, 18, 0.14)');
        grad.addColorStop(1, 'rgba(18, 62, 84, 0)');
        c.fillStyle = grad;
        c.beginPath(); c.arc(mb.x, mb.y, mb.r * pulse, 0, TAU); c.fill();
      }
      // Cartographic latitude/longitude grid lines
      c.strokeStyle = 'rgba(232, 213, 163, 0.08)';
      c.lineWidth = 1;
      for (let gx = ARENA.x + 80; gx < ARENA.x + ARENA.w; gx += 80) {
        c.beginPath(); c.moveTo(gx, ARENA.y); c.lineTo(gx, ARENA.y + ARENA.h); c.stroke();
      }
      for (let gy = ARENA.y + 80; gy < ARENA.y + ARENA.h; gy += 80) {
        c.beginPath(); c.moveTo(ARENA.x, gy); c.lineTo(ARENA.x + ARENA.w, gy); c.stroke();
      }
      c.restore();

      c.strokeStyle = 'rgba(232, 213, 163, 0.35)';
      c.lineWidth = 2;
      rr(ARENA.x, ARENA.y, ARENA.w, ARENA.h, 16);
      c.stroke();

      // Draw Tectonic Plates
      for (const pl of state.plates) drawPlate(pl);

      // Draw Erupted Gold Crystals
      for (const g of state.golds) {
        const pl = state.plates[g.plateId];
        const px = sm(`plx${pl.id}`, pl.x, 16, 200);
        const py = sm(`ply${pl.id}`, pl.y, 16, 200);
        const gx = px + g.ox;
        const gy = py + g.oy;
        const bob = Math.sin(state.time * 5 + g.ox) * 3;
        const rad = g.val >= 2 ? 17 : 13;

        c.fillStyle = 'rgba(255, 209, 71, 0.32)';
        c.beginPath(); c.arc(gx, gy + bob, rad + 7, 0, TAU); c.fill();
        c.fillStyle = PAL.gold;
        c.beginPath();
        c.moveTo(gx, gy + bob - rad);
        c.lineTo(gx + rad * 0.85, gy + bob);
        c.lineTo(gx, gy + bob + rad);
        c.lineTo(gx - rad * 0.85, gy + bob);
        c.closePath();
        c.fill();
        c.strokeStyle = '#ffffff';
        c.lineWidth = 2;
        c.stroke();
        c.fillStyle = '#3a2204';
        c.font = `900 ${g.val >= 2 ? 13 : 11}px ${FONT}`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(`+${g.val}`, gx, gy + bob + 1);
      }

      // Seismic shockwaves
      for (const w of state.waves) {
        c.strokeStyle = w.col;
        c.globalAlpha = clamp(w.life / w.maxLife, 0, 1);
        c.lineWidth = 4;
        c.beginPath(); c.arc(w.x, w.y, w.r, 0, TAU); c.stroke();
      }
      c.globalAlpha = 1;

      // Players (wrapped in smoothNet!)
      for (const p of state.players) {
        if (p.lavaT > 0) continue;
        const vx = sm(p.id === 1 ? 'p1x' : 'p2x', p.x, 18, 220);
        const vy = sm(p.id === 1 ? 'p1y' : 'p2y', p.y, 18, 220);

        c.save();
        c.translate(vx, vy);
        // Facing seismic shove indicator arrow
        c.rotate(p.heading);
        c.fillStyle = p.shoveCd <= 0 ? PAL.gold : 'rgba(255,255,255,0.35)';
        c.beginPath();
        c.moveTo(25, 0);
        c.lineTo(15, -7);
        c.lineTo(15, 7);
        c.closePath();
        c.fill();
        c.restore();

        // Explorer body
        c.fillStyle = 'rgba(0,0,0,0.35)';
        c.beginPath(); c.ellipse(vx, vy + 10, 14, 7, 0, 0, TAU); c.fill();
        c.fillStyle = p.color;
        c.beginPath(); c.arc(vx, vy, 15, 0, TAU); c.fill();
        c.strokeStyle = p.invulnT > 0 ? PAL.gold : '#ffffff';
        c.lineWidth = 2.8;
        c.stroke();
        c.fillStyle = '#ffffff';
        c.font = `900 12px ${FONT}`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(`P${p.id}`, vx, vy + 0.5);

        // Shove cooldown ring
        if (p.shoveCd > 0) {
          c.strokeStyle = PAL.magmaCore;
          c.lineWidth = 2.5;
          c.beginPath();
          c.arc(vx, vy, 20, -Math.PI * 0.5, -Math.PI * 0.5 + TAU * (1 - p.shoveCd / 2.2));
          c.stroke();
        }
      }

      // Particles & callouts
      for (const pt of state.particles) {
        c.globalAlpha = clamp(pt.life / pt.max, 0, 1);
        c.fillStyle = pt.col;
        c.beginPath(); c.arc(pt.x, pt.y, pt.r, 0, TAU); c.fill();
      }
      c.globalAlpha = 1;

      for (const co of state.callouts) {
        const p = 1 - co.life / co.max;
        c.globalAlpha = clamp(co.life / 0.35, 0, 1);
        c.font = `900 18px ${FONT}`;
        c.textAlign = 'center';
        c.strokeStyle = '#0b2233';
        c.lineWidth = 4;
        c.strokeText(co.text, co.x, co.y - p * 26);
        c.fillStyle = co.col;
        c.fillText(co.text, co.x, co.y - p * 26);
      }
      c.globalAlpha = 1;

      // Top HUD (leaves top-right clear)
      const p1 = state.players[0], p2 = state.players[1];
      c.fillStyle = 'rgba(11, 34, 51, 0.92)';
      rr(115, 12, 860, 54, 12);
      c.fill();
      c.strokeStyle = 'rgba(232, 213, 163, 0.45)';
      c.lineWidth = 1.6;
      c.stroke();

      c.textBaseline = 'middle';
      c.font = `900 22px ${FONT}`;
      c.textAlign = 'left'; c.fillStyle = PAL.p1; c.fillText(`P1 ${p1.score}金`, 144, 39);
      c.textAlign = 'right'; c.fillStyle = PAL.p2; c.fillText(`${p2.score}金 P2`, 946, 39);
      c.textAlign = 'center'; c.fillStyle = PAL.sand; c.font = `900 19px ${FONT}`;
      c.fillText(`🌋 火山岛屿·板块漂移 · ${Math.ceil(state.timeLeft)}s (目标${getTargetScore()}金)`, 545, 39);

      // Bottom controls bar
      c.fillStyle = 'rgba(8, 25, 38, 0.92)';
      c.fillRect(0, FH - 34, FW, 34);
      c.fillStyle = PAL.inkSoft;
      c.font = `600 13.5px ${FONT}`;
      c.fillText('P1: WASD奔跑 · F/Space地震推撞板块  ｜  P2: IJKL/方向键奔跑 · O/Enter地震推撞  ｜  撞击板块喷发金岛，小心别掉进裂谷岩浆!', FW * 0.5, FH - 17);

      // Opening quick card
      if (state.cardT > 0) {
        c.globalAlpha = clamp(state.cardT / 0.4, 0, 0.94);
        c.fillStyle = 'rgba(11, 34, 51, 0.95)';
        rr(FW * 0.5 - 290, 118, 580, 124, 14);
        c.fill();
        c.strokeStyle = PAL.gold;
        c.lineWidth = 2;
        c.stroke();
        c.fillStyle = PAL.gold;
        c.font = `900 20px ${FONT}`;
        c.fillText('🌋 火山岛屿·板块漂移', FW * 0.5, 146);
        c.fillStyle = PAL.ink;
        c.font = `600 15px ${FONT}`;
        c.fillText('① 7块六边形大陆板块在岩浆海上漂移，脚下板块会带着你滑动！', FW * 0.5, 178);
        c.fillText('② 按 F / O 发动【地震推撞】，推动脚下板块撞击其他大陆喷发金矿！', FW * 0.5, 204);
        c.fillText('③ 也能抽走对手脚下的板块令其坠入岩浆裂谷(-1分)！', FW * 0.5, 228);
        c.globalAlpha = 1;
      }

      // Match over modal
      if (state.phase === 'matchover') {
        const a = clamp(state.overT / 0.35, 0, 1);
        c.fillStyle = `rgba(9, 24, 36, ${0.72 * a})`;
        c.fillRect(0, 0, FW, FH);
        c.save();
        c.globalAlpha = a;
        const cw = 540, ch = 336;
        const cx0 = FW * 0.5 - cw * 0.5, cy0 = FH * 0.5 - ch * 0.5;
        c.fillStyle = '#0f2d42';
        rr(cx0, cy0, cw, ch, 16);
        c.fill();
        c.strokeStyle = state.winner === 1 ? PAL.p1 : PAL.p2;
        c.lineWidth = 3;
        c.stroke();

        c.fillStyle = state.winner === 1 ? PAL.p1 : PAL.p2;
        c.font = `900 32px ${FONT}`;
        c.fillText(`P${state.winner} 称霸火山群岛!`, FW * 0.5, cy0 + 48);
        c.fillStyle = PAL.gold;
        c.font = `700 17px ${FONT}`;
        c.fillText(`${state.reason}  (${p1.score} : ${p2.score})`, FW * 0.5, cy0 + 84);

        const rows = [
          ['采集火山金', p1.stats.gold, p2.stats.gold],
          ['地震推撞次数', p1.stats.shoves, p2.stats.shoves],
          ['坠入岩浆次数', p1.stats.falls, p2.stats.falls],
        ];
        rows.forEach((row, idx) => {
          const ry = cy0 + 136 + idx * 34;
          c.font = `700 16px ${FONT}`;
          c.textAlign = 'left'; c.fillStyle = PAL.inkSoft; c.fillText(row[0], cx0 + 76, ry);
          c.textAlign = 'center'; c.fillStyle = PAL.p1; c.fillText(String(row[1]), cx0 + 335, ry);
          c.fillStyle = PAL.p2; c.fillText(String(row[2]), cx0 + 455, ry);
        });

        const bw = 205, bh = 46;
        const bx = FW * 0.5 - bw * 0.5, by = cy0 + ch - 70;
        c.fillStyle = PAL.gold;
        rr(bx, by, bw, bh, 12);
        c.fill();
        c.fillStyle = '#0b2233';
        c.font = `900 20px ${FONT}`;
        c.textAlign = 'center';
        c.fillText('再来一局', FW * 0.5, by + bh * 0.5 + 1);
        rematchRect = { x: bx, y: by, w: bw, h: bh };
        c.restore();
      } else {
        rematchRect = { x: 0, y: 0, w: 0, h: 0 };
      }

      c.restore();
    }

    const PREVENT = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Enter', 'NumpadEnter']);
    const P1_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyF', 'Space']);
    const P2_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyI', 'KeyJ', 'KeyK', 'KeyL', 'KeyO', 'Enter', 'NumpadEnter']);

    ctx.onKey((e) => {
      const code = e.code === 'NumpadEnter' ? 'Enter' : e.code;
      if (e.__arcadeSide === 'P1' && !P1_KEYS.has(code)) return;
      if (e.__arcadeSide === 'P2' && !P2_KEYS.has(code)) return;
      if (PREVENT.has(e.code)) e.preventDefault?.();
      held.add(code);
      if (e.repeat) return;
      if (state && state.cardT > 0) state.cardT = Math.min(state.cardT, 0.25);

      if (state.phase === 'matchover') {
        if ((code === 'Space' || code === 'Enter' || code === 'KeyF' || code === 'KeyO') && state.overT > 0.55) {
          resetMatch();
        }
        return;
      }
      if (code === 'KeyF' || code === 'Space') triggerSeismicShove(state.players[0]);
      else if (code === 'Enter' || code === 'KeyO') triggerSeismicShove(state.players[1]);
    }, 'keydown');

    ctx.onKey((e) => {
      const code = e.code === 'NumpadEnter' ? 'Enter' : e.code;
      if (e.__arcadeSide === 'P1' && !P1_KEYS.has(code)) return;
      if (e.__arcadeSide === 'P2' && !P2_KEYS.has(code)) return;
      held.delete(code);
    }, 'keyup');

    const onPointerDown = (e) => {
      if (e.__arcadeSide && e.__arcadeSide !== 'P1' && e.__arcadeSide !== 'P2') return;
      if (state && state.cardT > 0) state.cardT = Math.min(state.cardT, 0.2);
      if (!state || state.phase !== 'matchover' || state.overT < 0.4) return;
      const rect = view.canvas.getBoundingClientRect();
      const lx = (e.clientX - rect.left - VM.ox) / VM.s;
      const ly = (e.clientY - rect.top - VM.oy) / VM.s;
      const r = rematchRect;
      if (lx >= r.x && lx <= r.x + r.w && ly >= r.y && ly <= r.y + r.h) resetMatch();
    };
    view.canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => view.canvas.removeEventListener('pointerdown', onPointerDown));

    ctx.onResize(() => {
      const sz = view.resize();
      W = sz.w;
      H = sz.h;
      computeVM();
    });

    computeVM();
    resetMatch();

    ctx.raf((dt) => {
      const clamped = Math.min(0.05, Math.max(0.001, dt));
      if (Math.abs(clamped - STEP) < 1e-6) {
        stepSim(STEP);
      } else {
        acc += clamped;
        let guard = 0;
        while (acc >= STEP - 1e-9 && guard++ < 4) {
          acc = Math.max(0, acc - STEP);
          stepSim(STEP);
        }
      }
      render();
    });

    const cleanup = () => { held.clear(); state = null; };
    cleanup.destroy = cleanup;
    cleanup.restart = () => resetMatch();
    return cleanup;
  },
};
