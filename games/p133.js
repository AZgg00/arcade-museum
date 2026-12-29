// p133 - 音波干涉·共振擂台 (Wave Interference Arena)
// Visual Style: Phosphor Lissajous Oscilloscope Neon (CRT green-black, glowing sine wave rings, constructive gold crests & cyan destructive nodes)

export default {
  id: 'p133',
  mount(container, ctx) {
    const { clamp, lerp, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;

    const PAL = {
      bg: '#030b08',
      panel: '#061510',
      grid: 'rgba(34, 255, 153, 0.08)',
      gridBold: 'rgba(34, 255, 153, 0.18)',
      p1: '#22ff99',
      p1Dim: 'rgba(34, 255, 153, 0.35)',
      p2: '#ff4da6',
      p2Dim: 'rgba(255, 77, 166, 0.35)',
      constructive: '#fff59d',
      constructiveGlow: '#facc15',
      destructive: '#38bdf8',
      danger: '#ef4444',
      text: '#d8fff0',
      muted: 'rgba(216, 255, 240, 0.55)',
    };

    const FONT = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", system-ui, sans-serif';
    const MONO = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace';

    const DEFAULT_TARGET = 5;
    function getTargetScore() {
      const cfg = ctx.getCustomScoreConfig?.();
      return cfg && cfg.targetScore > 0 ? cfg.targetScore : DEFAULT_TARGET;
    }

    const ARENA_BASE_R = 250;
    const ARENA_MIN_R = 165;
    const PLAYER_R = 16;
    const WAVE_SPEED = 240;
    const WAVE_SIGMA = 36;
    const WAVE_K = 0.145;
    const WAVE_COOLDOWN = 0.52;

    const layout = { cx: 0, cy: 0, scale: 1, footerH: 28 };
    let rematchRect = { x: 0, y: 0, w: 0, h: 0 };

    function computeLayout() {
      const topH = 66;
      const availH = Math.max(220, H - topH - layout.footerH - 16);
      const availW = Math.max(260, W - 40);
      layout.scale = Math.min(availW / 660, availH / 540);
      layout.cx = W * 0.5;
      layout.cy = topH + availH * 0.5;
    }

    function toSX(lx) { return layout.cx + lx * layout.scale; }
    function toSY(ly) { return layout.cy + ly * layout.scale; }

    // ---- Audio Synthesis (Oscilloscope Sine & Harmonic Resonance) ----
    function playWaveEmit(owner) {
      const f = owner === 1 ? 392 : 330;
      ctx.audio.playTone(f, 0.14, 'sine', 0.22, f * 1.45);
      ctx.audio.playTone(f * 2, 0.09, 'triangle', 0.1, f * 1.2);
    }

    function playWaveHit(constructive) {
      if (constructive) {
        ctx.audio.playTone(587.33, 0.22, 'sawtooth', 0.26, 180);
        ctx.audio.playTone(880, 0.18, 'sine', 0.24, 1320);
        ctx.audio.playNoise(0.09, 0.24, 900, 5200);
      } else {
        ctx.audio.playTone(260, 0.1, 'triangle', 0.22, 130);
        ctx.audio.playNoise(0.045, 0.14, 700, 3200);
      }
    }

    function playNodeSurf() {
      ctx.audio.playTone(740, 0.08, 'sine', 0.12, 988);
    }

    function playRingOut() {
      ctx.audio.playTone(520, 0.32, 'sawtooth', 0.26, 90);
      ctx.audio.playNoise(0.18, 0.25, 220, 2400);
      ctx.setTimeout(() => ctx.audio.playTone(880, 0.22, 'triangle', 0.24), 140);
    }

    // ---- State ----
    const held = new Set();
    let state = null;
    let particles = [];
    let callouts = [];

    function spawnSparks(lx, ly, color, count = 14, speed = 210) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = speed * (0.3 + Math.random() * 0.85);
        particles.push({
          x: lx, y: ly,
          vx: Math.cos(a) * s,
          vy: Math.sin(a) * s,
          r: 1.8 + Math.random() * 2.5,
          color,
          life: 0.25 + Math.random() * 0.3,
          maxLife: 0.55,
        });
      }
    }

    function addCallout(text, lx, ly, color = PAL.constructive, dur = 1.0) {
      callouts.push({ text, x: lx, y: ly, color, life: dur, maxLife: dur });
    }

    function makePlayer(id, x, y, color) {
      return {
        id, x, y, vx: 0, vy: 0,
        color,
        cd: 0,
        nodeShield: 0,
        hitFlash: 0,
        ringOut: false,
        facing: id === 1 ? 0 : Math.PI,
        wavesFired: 0,
        megaHits: 0,
        nodeSurfs: 0,
      };
    }

    function updateHud() {
      if (!state) return;
      ctx.setHudInfo(`P1 ${state.scores[1]} : ${state.scores[2]} P2 · 音波共振擂台 第${state.round}回合 (先得${getTargetScore()}分)`);
    }

    function initRound() {
      state.players = [
        makePlayer(1, -135, 0, PAL.p1),
        makePlayer(2, 135, 0, PAL.p2),
      ];
      state.waves = [];
      state.roundTime = 0;
      state.arenaR = ARENA_BASE_R;
      state.phase = 'play';
      state.roundTimer = 0;
      state.hitStop = 0;
      state.banner = `ROUND ${state.round} · 波形共振开始!`;
      state.bannerTimer = 1.1;
      updateHud();
    }

    function resetMatch() {
      held.clear();
      particles = [];
      callouts = [];
      state = {
        time: 0,
        roundTime: 0,
        phase: 'play', // 'play' | 'roundover' | 'matchover'
        round: 1,
        scores: { 1: 0, 2: 0 },
        winner: 0,
        arenaR: ARENA_BASE_R,
        players: [],
        waves: [],
        waveSeq: 1,
        hitStop: 0,
        shake: 0,
        banner: '',
        bannerTimer: 0,
        roundTimer: 0,
        megaCount: 0,
      };
      initRound();
      ctx.reportState('playing');
      ctx.reportScore(0);
      ctx.audio.sfx('bell', 'retro');
    }

    function emitWave(player) {
      if (!state || state.phase !== 'play' || player.ringOut || player.cd > 0) return;
      player.cd = WAVE_COOLDOWN;
      player.wavesFired += 1;
      const wid = state.waveSeq++;
      state.waves.push({
        id: wid,
        owner: player.id,
        x: player.x,
        y: player.y,
        r: 14,
        maxR: 540,
        amp: 1.0,
        hitCooldown: new Map(), // targetId -> timer
      });
      playWaveEmit(player.id);
      spawnSparks(player.x, player.y, player.color, 10, 140);
      // Slight subtle recoil opposite facing
      player.vx -= Math.cos(player.facing) * 26;
      player.vy -= Math.sin(player.facing) * 26;
    }

    // Superposition query at logical coordinate (px, py)
    function sampleSuperposition(px, py) {
      let net = 0;
      let absSum = 0;
      let p1Sum = 0;
      let p2Sum = 0;
      let gx = 0;
      let gy = 0;
      let activeCount = 0;

      for (let i = 0; i < state.waves.length; i++) {
        const w = state.waves[i];
        const dx = px - w.x;
        const dy = py - w.y;
        const d = Math.hypot(dx, dy);
        const diff = d - w.r;
        if (Math.abs(diff) > 96) continue;

        const decay = clamp(1 - w.r / w.maxR, 0.15, 1);
        const env = Math.exp(-(diff * diff) / (2 * WAVE_SIGMA * WAVE_SIGMA)) * decay;
        const val = w.amp * env * Math.cos(diff * WAVE_K);
        net += val;
        absSum += Math.abs(val);
        if (w.owner === 1) p1Sum += val;
        else p2Sum += val;
        if (Math.abs(val) > 0.18) activeCount += 1;

        if (d > 1e-3 && val > 0) {
          gx += (dx / d) * val;
          gy += (dy / d) * val;
        }
      }

      const constructive = activeCount >= 2 && Math.abs(net) > 1.18;
      const destructive = activeCount >= 2 && absSum > 0.78 && Math.abs(net) < 0.28;
      return { net, absSum, p1Sum, p2Sum, gx, gy, constructive, destructive };
    }

    function update(dt) {
      if (!state) return;
      state.time += dt;
      if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 24);
      if (state.bannerTimer > 0) state.bannerTimer = Math.max(0, state.bannerTimer - dt);

      if (state.hitStop > 0) {
        state.hitStop = Math.max(0, state.hitStop - dt);
        return;
      }

      if (state.phase === 'roundover') {
        state.roundTimer -= dt;
        if (state.roundTimer <= 0) {
          state.round += 1;
          initRound();
        }
      }

      // Particles & callouts
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.92;
        p.vy *= 0.92;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }
      for (let i = callouts.length - 1; i >= 0; i--) {
        const co = callouts[i];
        co.life -= dt;
        co.y -= dt * 24;
        if (co.life <= 0) callouts.splice(i, 1);
      }

      if (state.phase !== 'play') return;

      state.roundTime += dt;
      // Gentle arena contraction after 20s to intensify resonance duels
      if (state.roundTime > 20) {
        state.arenaR = Math.max(ARENA_MIN_R, ARENA_BASE_R - (state.roundTime - 20) * 4.5);
      }

      // Advance waves
      for (let i = state.waves.length - 1; i >= 0; i--) {
        const w = state.waves[i];
        w.r += WAVE_SPEED * dt;
        for (const [tid, tm] of w.hitCooldown.entries()) {
          if (tm - dt <= 0) w.hitCooldown.delete(tid);
          else w.hitCooldown.set(tid, tm - dt);
        }
        if (w.r >= w.maxR) {
          state.waves.splice(i, 1);
        }
      }

      // Player movement & wave-field interaction
      for (let idx = 0; idx < 2; idx++) {
        const pl = state.players[idx];
        if (pl.ringOut) continue;
        if (pl.cd > 0) pl.cd = Math.max(0, pl.cd - dt);
        if (pl.hitFlash > 0) pl.hitFlash = Math.max(0, pl.hitFlash - dt * 3.5);
        if (pl.nodeShield > 0) pl.nodeShield = Math.max(0, pl.nodeShield - dt);

        let ix = 0;
        let iy = 0;
        if (pl.id === 1) {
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

        if (ix !== 0 || iy !== 0) {
          const mag = Math.hypot(ix, iy);
          ix /= mag; iy /= mag;
          pl.facing = Math.atan2(iy, ix);
        }

        // Check superposition at player's exact position
        const field = sampleSuperposition(pl.x, pl.y);
        if (field.destructive) {
          if (pl.nodeShield <= 0.1) {
            pl.nodeSurfs += 1;
            playNodeSurf();
            addCallout('相消冲浪!', pl.x, pl.y - 24, PAL.destructive, 0.7);
          }
          pl.nodeShield = 0.45;
        }

        const accel = pl.nodeShield > 0 ? 1120 : 880;
        pl.vx += ix * accel * dt;
        pl.vy += iy * accel * dt;

        // Wave hits from rival waves (or any constructive mega-crest!)
        for (let wi = 0; wi < state.waves.length; wi++) {
          const w = state.waves[wi];
          const dx = pl.x - w.x;
          const dy = pl.y - w.y;
          const d = Math.hypot(dx, dy);
          const diff = Math.abs(d - w.r);

          // Own wave doesn't hurt you unless it constructively overlaps with rival's wave
          const hostile = w.owner !== pl.id;
          const isMegaBoost = field.constructive && Math.abs(pl.id === 1 ? field.p2Sum : field.p1Sum) > 0.35;
          if (!hostile && !isMegaBoost) continue;

          if (diff < 18 && d > 16 && !w.hitCooldown.has(pl.id)) {
            w.hitCooldown.set(pl.id, 0.26);
            const nx = dx / d;
            const ny = dy / d;
            const decay = clamp(1 - w.r / w.maxR, 0.35, 1);
            const shieldMult = pl.nodeShield > 0 ? 0.3 : 1.0;
            const megaMult = field.constructive ? 2.15 : 1.0;
            const impulse = 275 * decay * megaMult * shieldMult;

            pl.vx += nx * impulse;
            pl.vy += ny * impulse;
            pl.hitFlash = 1.0;

            if (field.constructive && pl.nodeShield <= 0) {
              state.hitStop = 0.035;
              state.shake = Math.max(state.shake, 9);
              state.megaCount += 1;
              const attacker = state.players[1 - idx];
              attacker.megaHits += 1;
              playWaveHit(true);
              spawnSparks(pl.x, pl.y, PAL.constructive, 22, 290);
              addCallout('⚡ 相长共振 ×2.2!', pl.x, pl.y - 26, PAL.constructive, 0.95);
            } else {
              state.shake = Math.max(state.shake, 3.5);
              playWaveHit(false);
              spawnSparks(pl.x, pl.y, w.owner === 1 ? PAL.p1 : PAL.p2, 10, 175);
            }
          }
        }

        // Smooth air damping
        const drag = Math.pow(0.055, dt);
        pl.vx *= drag;
        pl.vy *= drag;
        const maxSpd = 640;
        const spd = Math.hypot(pl.vx, pl.vy);
        if (spd > maxSpd) {
          pl.vx = (pl.vx / spd) * maxSpd;
          pl.vy = (pl.vy / spd) * maxSpd;
        }

        pl.x += pl.vx * dt;
        pl.y += pl.vy * dt;
      }

      // Player-player elastic bump
      const p1 = state.players[0];
      const p2 = state.players[1];
      if (!p1.ringOut && !p2.ringOut) {
        const dx = p2.x - p1.x;
        const dy = p2.y - p1.y;
        const d = Math.hypot(dx, dy);
        const minD = PLAYER_R * 2;
        if (d < minD && d > 1e-4) {
          const nx = dx / d;
          const ny = dy / d;
          const push = (minD - d) * 0.52;
          p1.x -= nx * push; p1.y -= ny * push;
          p2.x += nx * push; p2.y += ny * push;
          const rvx = p2.vx - p1.vx;
          const rvy = p2.vy - p1.vy;
          const rvn = rvx * nx + rvy * ny;
          if (rvn < 0) {
            const j = -0.9 * rvn;
            p1.vx -= j * nx; p1.vy -= j * ny;
            p2.vx += j * nx; p2.vy += j * ny;
            ctx.audio.playTone(460, 0.05, 'sine', 0.14, 300);
          }
        }
      }

      // Ring-out check
      const out1 = Math.hypot(p1.x, p1.y) > state.arenaR + 6;
      const out2 = Math.hypot(p2.x, p2.y) > state.arenaR + 6;
      if (out1 || out2) {
        let roundWinner = 0;
        if (out1 && !out2) { p1.ringOut = true; roundWinner = 2; }
        else if (out2 && !out1) { p2.ringOut = true; roundWinner = 1; }
        else {
          p1.ringOut = true; p2.ringOut = true;
          roundWinner = Math.hypot(p1.x, p1.y) > Math.hypot(p2.x, p2.y) ? 2 : 1;
        }

        state.scores[roundWinner] += 1;
        state.shake = 10;
        playRingOut();
        const loser = roundWinner === 1 ? p2 : p1;
        spawnSparks(loser.x, loser.y, loser.color, 28, 320);
        ctx.reportScore(Math.max(state.scores[1], state.scores[2]));
        updateHud();

        if (state.scores[roundWinner] >= getTargetScore()) {
          state.phase = 'matchover';
          state.winner = roundWinner;
          ctx.reportState('won');
        } else {
          state.phase = 'roundover';
          state.roundTimer = 1.6;
          state.banner = `P${roundWinner} 振飞对手得分!`;
          state.bannerTimer = 1.5;
        }
      }
    }

    // ---- Rendering (CRT Phosphor Oscilloscope) ----
    function drawLissajousDecor(cx, cy, rad, freqX, freqY, phase, color) {
      c.save();
      c.strokeStyle = color;
      c.lineWidth = 1.3;
      c.globalAlpha = 0.24;
      c.beginPath();
      for (let i = 0; i <= 90; i++) {
        const t = (i / 90) * Math.PI * 2;
        const x = cx + Math.sin(freqX * t + phase) * rad;
        const y = cy + Math.sin(freqY * t) * rad;
        if (i === 0) c.moveTo(x, y);
        else c.lineTo(x, y);
      }
      c.stroke();
      c.restore();
    }

    function drawWaveFieldGrid() {
      // Sample 2D wave interference lattice inside arena!
      const step = 22;
      const rLimit = state.arenaR;
      const rSq = rLimit * rLimit;

      for (let ly = -rLimit; ly <= rLimit; ly += step) {
        for (let lx = -rLimit; lx <= rLimit; lx += step) {
          if (lx * lx + ly * ly > rSq) continue;
          const f = sampleSuperposition(lx, ly);
          const mag = Math.abs(f.net);
          if (mag < 0.14 && !f.destructive) {
            c.fillStyle = 'rgba(34, 255, 153, 0.12)';
            c.fillRect(toSX(lx) - 1, toSY(ly) - 1, 2, 2);
            continue;
          }

          const sx = toSX(lx);
          const sy = toSY(ly);
          if (f.constructive) {
            const rad = (4.5 + clamp(mag, 0, 2.2) * 3.2) * layout.scale;
            c.fillStyle = PAL.constructive;
            c.beginPath();
            c.arc(sx, sy, rad, 0, Math.PI * 2);
            c.fill();
          } else if (f.destructive) {
            const rad = 5.5 * layout.scale;
            c.strokeStyle = PAL.destructive;
            c.lineWidth = 1.6;
            c.beginPath();
            c.arc(sx, sy, rad, 0, Math.PI * 2);
            c.stroke();
          } else {
            const rad = (1.6 + clamp(mag, 0, 1.4) * 3.6) * layout.scale;
            c.fillStyle = Math.abs(f.p1Sum) >= Math.abs(f.p2Sum) ? PAL.p1 : PAL.p2;
            c.globalAlpha = clamp(mag * 0.78, 0.16, 0.85);
            c.beginPath();
            c.arc(sx, sy, rad, 0, Math.PI * 2);
            c.fill();
            c.globalAlpha = 1;
          }
        }
      }
    }

    function render() {
      c.save();
      if (state.shake > 0.1) {
        c.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
      }

      // Deep CRT phosphor backdrop
      c.fillStyle = PAL.bg;
      c.fillRect(0, 0, W, H);

      // Oscilloscope graticule lines
      c.strokeStyle = PAL.grid;
      c.lineWidth = 1;
      for (let x = 0; x < W; x += 36) {
        c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke();
      }
      for (let y = 0; y < H; y += 36) {
        c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke();
      }

      // Decorative Lissajous side scopes on wide screens
      if (layout.cx - state.arenaR * layout.scale > 110) {
        drawLissajousDecor(64, H * 0.52, 42, 3, 2, state.time * 1.4, PAL.p1);
        drawLissajousDecor(W - 64, H * 0.52, 42, 3, 4, -state.time * 1.6, PAL.p2);
      }

      // Arena resonance boundary ring
      const arPx = state.arenaR * layout.scale;
      const basePx = ARENA_BASE_R * layout.scale;

      // Outer ghost ring if shrinking
      if (state.arenaR < ARENA_BASE_R - 1) {
        c.strokeStyle = 'rgba(239, 68, 68, 0.25)';
        c.setLineDash([6, 6]);
        c.lineWidth = 1.5;
        c.beginPath();
        c.arc(layout.cx, layout.cy, basePx, 0, Math.PI * 2);
        c.stroke();
        c.setLineDash([]);
      }

      // Arena interior plate
      const plateG = c.createRadialGradient(layout.cx, layout.cy, 20, layout.cx, layout.cy, arPx);
      plateG.addColorStop(0, '#0a231a');
      plateG.addColorStop(0.85, '#061711');
      plateG.addColorStop(1, '#102820');
      c.fillStyle = plateG;
      c.beginPath();
      c.arc(layout.cx, layout.cy, arPx, 0, Math.PI * 2);
      c.fill();

      // Polar scope crosshairs
      c.strokeStyle = PAL.gridBold;
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(layout.cx - arPx, layout.cy); c.lineTo(layout.cx + arPx, layout.cy);
      c.moveTo(layout.cx, layout.cy - arPx); c.lineTo(layout.cx, layout.cy + arPx);
      c.stroke();
      c.beginPath();
      c.arc(layout.cx, layout.cy, arPx * 0.5, 0, Math.PI * 2);
      c.stroke();

      // 2D Superposition Field Lattice
      drawWaveFieldGrid();

      // Expanding circular wave crest rings (clipped to arena + small spill)
      c.save();
      c.beginPath();
      c.arc(layout.cx, layout.cy, arPx + 24, 0, Math.PI * 2);
      c.clip();
      for (const w of state.waves) {
        const wr = (ctx.smoothNet ? ctx.smoothNet(`w${w.id}`, w.r, 18, 120) : w.r) * layout.scale;
        const alpha = clamp((1 - w.r / w.maxR) * 0.85, 0, 0.85);
        const col = w.owner === 1 ? PAL.p1 : PAL.p2;
        c.strokeStyle = col;
        c.globalAlpha = alpha;
        c.lineWidth = 3;
        c.beginPath();
        c.arc(toSX(w.x), toSY(w.y), wr, 0, Math.PI * 2);
        c.stroke();

        // Trailing harmonic sub-ring
        if (wr > 24 * layout.scale) {
          c.globalAlpha = alpha * 0.38;
          c.lineWidth = 1.4;
          c.beginPath();
          c.arc(toSX(w.x), toSY(w.y), wr - 22 * layout.scale, 0, Math.PI * 2);
          c.stroke();
        }
      }
      c.restore();

      // Glowing Arena Rim
      c.save();
      c.strokeStyle = state.roundTime > 20 ? PAL.danger : PAL.p1;
      c.lineWidth = 3.5;
      c.shadowColor = c.strokeStyle;
      c.shadowBlur = 14;
      c.beginPath();
      c.arc(layout.cx, layout.cy, arPx, 0, Math.PI * 2);
      c.stroke();
      c.restore();

      // Draw Players
      for (const pl of state.players) {
        if (pl.ringOut) continue;
        const lx = ctx.smoothNet ? ctx.smoothNet(`p${pl.id}x`, pl.x, 14, 190) : pl.x;
        const ly = ctx.smoothNet ? ctx.smoothNet(`p${pl.id}y`, pl.y, 14, 190) : pl.y;
        const sx = toSX(lx);
        const sy = toSY(ly);
        const pr = PLAYER_R * layout.scale;

        c.save();
        // Destructive node surf shield halo
        if (pl.nodeShield > 0) {
          c.strokeStyle = PAL.destructive;
          c.lineWidth = 3;
          c.shadowColor = PAL.destructive;
          c.shadowBlur = 12;
          c.beginPath();
          c.arc(sx, sy, pr + 8 * layout.scale, 0, Math.PI * 2);
          c.stroke();
        }

        // Cooldown readiness ring
        const readyFrac = 1 - clamp(pl.cd / WAVE_COOLDOWN, 0, 1);
        c.strokeStyle = pl.color;
        c.lineWidth = 2.4;
        c.beginPath();
        c.arc(sx, sy, pr + 4 * layout.scale, -Math.PI * 0.5, -Math.PI * 0.5 + readyFrac * Math.PI * 2);
        c.stroke();

        // Oscillator emitter core
        c.shadowColor = pl.hitFlash > 0.2 ? PAL.constructive : pl.color;
        c.shadowBlur = 14;
        c.fillStyle = pl.hitFlash > 0.2 ? '#ffffff' : pl.color;
        c.beginPath();
        c.arc(sx, sy, pr, 0, Math.PI * 2);
        c.fill();
        c.shadowBlur = 0;

        c.fillStyle = PAL.bg;
        c.font = `900 ${Math.round(12 * layout.scale)}px ${MONO}`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(`P${pl.id}`, sx, sy + 0.5);
        c.restore();
      }

      // Sparks & Callouts
      for (const p of particles) {
        c.save();
        c.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        c.fillStyle = p.color;
        c.beginPath();
        c.arc(toSX(p.x), toSY(p.y), p.r * layout.scale, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }
      for (const co of callouts) {
        c.save();
        c.globalAlpha = clamp(co.life / co.maxLife, 0, 1);
        c.fillStyle = co.color;
        c.font = `900 15px ${FONT}`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(co.text, toSX(co.x), toSY(co.y));
        c.restore();
      }

      // Top HUD (leaving top-right clean)
      c.textBaseline = 'middle';
      c.textAlign = 'left';
      c.fillStyle = PAL.p1;
      c.font = `900 19px ${FONT}`;
      c.fillText('音波干涉·共振擂台', 18, 24);
      c.fillStyle = PAL.muted;
      c.font = `600 11px ${MONO}`;
      c.fillText('WAVE SUPERPOSITION ARENA · 金=相长2.2× · 蓝=相消护盾', 18, 45);

      const midX = W * 0.5;
      c.fillStyle = 'rgba(6, 21, 16, 0.85)';
      c.strokeStyle = PAL.gridBold;
      c.lineWidth = 1.5;
      c.beginPath(); c.roundRect(midX - 150, 10, 300, 42, 10); c.fill(); c.stroke();

      c.font = `900 20px ${MONO}`;
      c.textAlign = 'right';
      c.fillStyle = PAL.p1;
      c.fillText(`P1  ${state.scores[1]}`, midX - 24, 31);
      c.textAlign = 'center';
      c.fillStyle = PAL.text;
      c.fillText(':', midX, 30);
      c.textAlign = 'left';
      c.fillStyle = PAL.p2;
      c.fillText(`${state.scores[2]}  P2`, midX + 24, 31);

      // Banner
      if (state.bannerTimer > 0 && state.phase !== 'matchover') {
        c.save();
        c.globalAlpha = clamp(state.bannerTimer * 1.4, 0, 1);
        c.fillStyle = 'rgba(3, 11, 8, 0.88)';
        c.strokeStyle = PAL.constructive;
        c.lineWidth = 2;
        c.beginPath(); c.roundRect(W * 0.5 - 175, H * 0.5 - 26, 350, 52, 10); c.fill(); c.stroke();
        c.fillStyle = PAL.text;
        c.font = `900 19px ${FONT}`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(state.banner, W * 0.5, H * 0.5);
        c.restore();
      }

      // Footer
      c.fillStyle = 'rgba(3, 11, 8, 0.92)';
      c.fillRect(0, H - layout.footerH, W, layout.footerH);
      c.strokeStyle = PAL.gridBold;
      c.lineWidth = 1;
      c.beginPath(); c.moveTo(0, H - layout.footerH + 0.5); c.lineTo(W, H - layout.footerH + 0.5); c.stroke();
      c.fillStyle = PAL.muted;
      c.font = `700 12px ${FONT}`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('P1(绿): WASD移动 + F/空格发波 ｜ P2(粉): IJKL/方向键移动 + O/回车发波 ｜ 波峰叠加=金色2.2×暴击，反相抵消=蓝盾冲浪!', W * 0.5, H - layout.footerH * 0.5);

      // Match-over
      if (state.phase === 'matchover') {
        c.save();
        c.fillStyle = 'rgba(3, 11, 8, 0.8)';
        c.fillRect(0, 0, W, H);
        const cw = Math.min(420, W - 36);
        const ch = 262;
        const cx = (W - cw) * 0.5;
        const cy = (H - ch) * 0.5;
        const winCol = state.winner === 1 ? PAL.p1 : PAL.p2;

        c.fillStyle = PAL.panel;
        c.strokeStyle = winCol;
        c.lineWidth = 3;
        c.beginPath(); c.roundRect(cx, cy, cw, ch, 16); c.fill(); c.stroke();

        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillStyle = PAL.constructive;
        c.font = `800 13px ${MONO}`;
        c.fillText('RESONANCE OVERLOAD · OSCILLOSCOPE CHAMPION', W * 0.5, cy + 34);

        c.fillStyle = winCol;
        c.font = `900 26px ${FONT}`;
        c.fillText(`P${state.winner} 制霸共振擂台!`, W * 0.5, cy + 76);

        c.fillStyle = PAL.text;
        c.font = `900 38px ${MONO}`;
        c.fillText(`${state.scores[1]}  :  ${state.scores[2]}`, W * 0.5, cy + 124);

        c.fillStyle = PAL.muted;
        c.font = `600 12px ${FONT}`;
        c.fillText(`总共振暴击 ${state.megaCount} 次 · P1相消冲浪 ${state.players[0].nodeSurfs} / P2 ${state.players[1].nodeSurfs}`, W * 0.5, cy + 162);

        const bw = 210;
        const bh = 44;
        const bx = W * 0.5 - bw * 0.5;
        const by = cy + ch - 60;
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

    // ---- Input ----
    const PREVENT = new Set(['Space', 'Enter', 'NumpadEnter', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
    ctx.onKey((e) => {
      if (PREVENT.has(e.code)) e.preventDefault();
      held.add(e.code);
      if (e.repeat || !state) return;

      if (state.phase === 'matchover') {
        if (e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter') resetMatch();
        return;
      }

      if (e.code === 'KeyF' || e.code === 'Space') emitWave(state.players[0]);
      else if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'KeyO') emitWave(state.players[1]);
    }, 'keydown');

    ctx.onKey((e) => {
      held.delete(e.code);
    }, 'keyup');

    const onPointerDown = (e) => {
      if (!state || state.phase !== 'matchover') return;
      const rect = view.canvas.getBoundingClientRect();
      const px = (e.clientX - rect.left) * (W / Math.max(1, rect.width));
      const py = (e.clientY - rect.top) * (H / Math.max(1, rect.height));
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

    computeLayout();
    resetMatch();

    ctx.raf((dt) => {
      update(dt);
      render();
    });

    const cleanup = () => { held.clear(); };
    cleanup.destroy = cleanup;
    cleanup.restart = () => { held.clear(); resetMatch(); };
    return cleanup;
  },
};
