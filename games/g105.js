// g105 - 超光速变道闪避 (Hyper-Speed Lane Snap)
// Visual Style: 全息光速隧道 (霓虹与幻彩) | Palette: ['#07051a', '#06b6d4', '#f43f5e']

export default {
  id: 'g105',
  mount(container, ctx) {
    const { clamp, lerp, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;

    const PAL = {
      bg: '#07051a',
      cyan: '#06b6d4',
      cyanBright: '#67e8f9',
      crimson: '#f43f5e',
      crimsonGlow: '#fb7185',
      violet: '#8b5cf6',
      amber: '#fbbf24',
      white: '#f8fafc',
    };

    const TOTAL_GATES = 24;
    const MAX_SHIELDS = 3;
    const LANE_OFFSETS = [-1, 0, 1];

    // Pre-generate tunnel star streaks
    const stars = Array.from({ length: 72 }, () => ({
      angle: Math.random() * Math.PI * 2,
      z: Math.random(),
      speed: 0.55 + Math.random() * 0.9,
      hue: Math.random() > 0.35 ? PAL.cyan : PAL.violet,
    }));

    let state = null;

    function getRank(avgMs, shields, perfects) {
      if (shields <= 0) return { grade: 'C', title: '跃迁中断 · 护盾击穿', color: PAL.crimson };
      if (avgMs <= 215 && shields === MAX_SHIELDS && perfects >= 10) {
        return { grade: 'S+', title: '超光速幻影 · 零伤通关', color: '#fde047' };
      }
      if (avgMs <= 265 && shields >= 2) {
        return { grade: 'S', title: '星际领航王 · 毫秒切道', color: PAL.cyanBright };
      }
      if (avgMs <= 340) {
        return { grade: 'A', title: '曲速驾驶员 · 反应迅捷', color: PAL.cyan };
      }
      if (avgMs <= 430) {
        return { grade: 'B', title: '轨道巡航员 · 稳步进阶', color: PAL.amber };
      }
      return { grade: 'C', title: '见习舵手 · 加快切道', color: PAL.crimsonGlow };
    }

    function resetState(startImmediately = false) {
      state = {
        phase: startImmediately ? 'playing' : 'title',
        score: 0,
        shields: MAX_SHIELDS,
        lane: 1, // 0=left, 1=center, 2=right
        visualLane: 1,
        bankTilt: 0,
        warpMult: 1.0,
        streak: 0,
        maxStreak: 0,
        perfects: 0,
        feintsRead: 0,
        gatesCleared: 0,
        gatesSpawned: 0,
        reactionTimes: [],
        lastMs: null,
        activeGate: null,
        nextGateDelay: 0.75,
        ringOffset: 0,
        elapsed: 0,
        hitStop: 0,
        shake: 0,
        fovKick: 0,
        damageFlash: 0,
        cyanFlash: 0,
        ghosts: [],
        particles: [],
        popups: [],
        sectorText: startImmediately ? 'SECTOR 1 · 曲速引擎启动' : '',
        sectorTimer: startImmediately ? 1.4 : 0,
        lastSector: 1,
      };
      updateHud();
      if (startImmediately) {
        ctx.reportState('playing');
        ctx.reportScore(0);
      }
    }

    function currentSector() {
      const n = state.gatesSpawned;
      if (n < 6) return 1;
      if (n < 12) return 2;
      if (n < 18) return 3;
      return 4;
    }

    function updateHud() {
      if (!state) return;
      const avg = state.reactionTimes.length
        ? Math.round(state.reactionTimes.reduce((a, b) => a + b, 0) / state.reactionTimes.length)
        : 0;
      const sh = '◆'.repeat(Math.max(0, state.shields)) + '◇'.repeat(Math.max(0, MAX_SHIELDS - state.shields));
      const msStr = avg ? `均速 ${avg}ms` : '准备切道';
      ctx.setHudInfo(`${sh} · ${state.warpMult.toFixed(1)}x 光速 · ${state.gatesCleared}/${TOTAL_GATES} 闸门 · ${msStr}`);
    }

    // 3D tunnel projection helper: z in [0..1] (0 = player plane, 1 = far vanishing point)
    function project(laneCoord, z) {
      const vpX = W * 0.5 - state.bankTilt * 24;
      const vpY = H * 0.36;
      const scale = 1 / (0.14 + z * 2.15) * (1 + state.fovKick * 0.14);
      const baseLaneW = Math.min(W, H) * 0.155;
      const x = vpX + laneCoord * baseLaneW * scale * 0.25;
      const y = vpY + H * 0.088 * scale;
      return { x, y, scale, laneW: baseLaneW * scale * 0.25 };
    }

    function spawnParticles(x, y, color, count = 16, speed = 260) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = speed * (0.3 + Math.random() * 0.9);
        state.particles.push({
          x,
          y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          life: 0.28 + Math.random() * 0.34,
          maxLife: 0.62,
          r: 2 + Math.random() * 3,
          color,
        });
      }
    }

    function addPopup(x, y, text, sub, color, big = false) {
      state.popups.push({
        x: clamp(x, 110, W - 110),
        y: clamp(y, 75, H - 75),
        text,
        sub,
        color,
        big,
        life: 1.0,
        maxLife: 1.0,
      });
    }

    function spawnNextGate() {
      if (state.gatesSpawned >= TOTAL_GATES) return;

      const sec = currentSector();
      if (sec !== state.lastSector) {
        state.lastSector = sec;
        const names = {
          2: 'SECTOR 2 · 欺骗预警上线',
          3: 'SECTOR 3 · 亚光速连环切道',
          4: 'SECTOR 4 · 超光速极限冲刺',
        };
        state.sectorText = names[sec] || '';
        state.sectorTimer = 1.45;
        ctx.audio.playTone(520, 0.1, 'sawtooth', 0.18, 980);
      }

      state.gatesSpawned++;

      // Decide if this gate has a glitch feint before true lock
      const isFeint = sec >= 2 && Math.random() < (sec === 2 ? 0.24 : 0.34);
      const isHoldFeint = isFeint && Math.random() < 0.42; // fake warns your lane, then locks the OTHER 2 lanes!

      // Build final blocked array (always 2 blocked lanes, 1 safe lane)
      let safeLane;
      if (isHoldFeint) {
        safeLane = state.lane;
      } else {
        const others = [0, 1, 2].filter((l) => l !== state.lane);
        safeLane = others[Math.floor(Math.random() * others.length)];
      }
      const finalBlocked = [0, 1, 2].map((l) => l !== safeLane);

      // Fake blocked preview for feints
      let fakeBlocked = null;
      if (isFeint) {
        const fakeSafe = (safeLane + 1 + Math.floor(Math.random() * 2)) % 3;
        fakeBlocked = [0, 1, 2].map((l) => l !== fakeSafe);
      }

      // Gate approach speed (z goes from 1.0 down to 0.0)
      // Telegraph locks around z = 0.72 so player gets crisp reaction window
      const speed = 0.78 + (sec - 1) * 0.16 + Math.min(state.streak, 12) * 0.018;
      const feintDur = isFeint ? (sec >= 3 ? 0.18 : 0.22) : 0;

      state.activeGate = {
        z: 1.0,
        speed,
        isFeint,
        isHoldFeint,
        feintLeft: feintDur,
        fakeBlocked,
        finalBlocked,
        blocked: isFeint ? fakeBlocked : finalBlocked,
        locked: !isFeint,
        armedPerf: isFeint ? 0 : performance.now(),
        requiredMove: !isHoldFeint,
        reactMs: null,
        movedEarlyDuringFeint: false,
        resolved: false,
      };

      // Telegraph sound
      if (isFeint) {
        ctx.audio.playTone(420, 0.08, 'square', 0.14, 290);
      } else {
        ctx.audio.playTone(760, 0.07, 'triangle', 0.18, 920);
      }
    }

    function finishGame(won) {
      state.phase = won ? 'won' : 'gameover';
      ctx.reportScore(state.score);
      ctx.reportState(won ? 'won' : 'gameover');
      ctx.audio.sfx(won ? 'win' : 'lose', 'retro');
      updateHud();
    }

    function snapToLane(targetLane) {
      if (state.phase !== 'playing') return;
      const next = clamp(targetLane, 0, 2);
      if (next === state.lane) return;

      const prevP = project(LANE_OFFSETS[state.lane], 0.04);
      state.ghosts.push({ lane: state.lane, life: 0.24, maxLife: 0.24 });

      const dir = next - state.lane;
      state.lane = next;
      state.bankTilt = clamp(dir * 1.15, -1.3, 1.3);

      // Crisp hyperspace lane-snap whoosh
      ctx.audio.playTone(dir > 0 ? 520 : 440, 0.065, 'triangle', 0.22, dir > 0 ? 860 : 720);
      spawnParticles(prevP.x, prevP.y, PAL.cyan, 8, 170);

      // Measure reaction time if an active gate is locked and waiting for dodge
      const g = state.activeGate;
      if (g && !g.resolved) {
        if (!g.locked) {
          g.movedEarlyDuringFeint = true;
        } else if (g.reactMs === null && g.requiredMove && !g.blocked[state.lane]) {
          g.reactMs = Math.max(70, Math.round(performance.now() - g.armedPerf));
          state.lastMs = g.reactMs;
          // Immediate subtle lock-in feedback!
          if (g.reactMs <= 215) {
            ctx.audio.playTone(1046, 0.07, 'sine', 0.2, 1396);
          }
        }
      }
    }

    function resolveGate(g) {
      g.resolved = true;
      const shipP = project(LANE_OFFSETS[state.lane], 0.04);

      if (g.blocked[state.lane]) {
        // HIT LASER BARRIER!
        state.shields = Math.max(0, state.shields - 1);
        state.streak = 0;
        state.warpMult = Math.max(1.0, +(state.warpMult - 0.8).toFixed(1));
        state.damageFlash = 1.0;
        state.shake = 18;
        state.hitStop = 0.055;
        ctx.audio.sfx('explosion');
        spawnParticles(shipP.x, shipP.y - 10, PAL.crimson, 26, 320);
        addPopup(shipP.x, shipP.y - 46, '激光撞击!', '护盾 -1 · 曲速下降', PAL.crimson, true);
        updateHud();
        if (state.shields <= 0) {
          finishGame(false);
        }
        return;
      }

      // CLEAN DODGE!
      state.gatesCleared++;
      state.streak++;
      state.maxStreak = Math.max(state.maxStreak, state.streak);
      state.fovKick = 1.0;
      state.cyanFlash = 0.35;

      // Climb warp multiplier smoothly up to 8.0x
      state.warpMult = Math.min(8.0, +(1.0 + state.streak * 0.35).toFixed(1));

      let gained = 0;
      if (!g.requiredMove && !g.movedEarlyDuringFeint) {
        // Mastered a Hold Feint!
        state.feintsRead++;
        state.perfects++;
        gained = Math.round(280 * state.warpMult);
        state.hitStop = 0.028;
        ctx.audio.playTone(660, 0.09, 'sine', 0.24, 1320);
        spawnParticles(shipP.x, shipP.y, '#fde047', 18, 220);
        addPopup(shipP.x, shipP.y - 48, '识破欺骗帧!', `冷静守道 +${gained}`, '#fde047', true);
      } else {
        // Compute reaction time (if already dodged cleanly, use g.reactMs; else fallback)
        const rt = g.reactMs !== null
          ? g.reactMs
          : Math.max(95, Math.round(performance.now() - g.armedPerf));
        state.reactionTimes.push(rt);
        state.lastMs = rt;

        if (rt <= 215) {
          state.perfects++;
          gained = Math.round(320 * state.warpMult);
          state.hitStop = 0.032;
          state.shake = Math.max(state.shake, 5);
          ctx.audio.playTone(880 + Math.min(state.streak, 10) * 45, 0.11, 'triangle', 0.25, 1480);
          spawnParticles(shipP.x, shipP.y, PAL.cyanBright, 20, 250);
          addPopup(shipP.x, shipP.y - 48, `${rt} ms · 光速切道!`, `PERFECT +${gained}`, '#fde047', true);
        } else if (rt <= 325) {
          gained = Math.round(220 * state.warpMult);
          ctx.audio.sfx('score', 'retro');
          spawnParticles(shipP.x, shipP.y, PAL.cyan, 14, 190);
          addPopup(shipP.x, shipP.y - 44, `${rt} ms · 极速变道`, `GREAT +${gained}`, PAL.cyanBright, false);
        } else {
          gained = Math.round(140 * state.warpMult);
          ctx.audio.sfx('click', 'retro');
          spawnParticles(shipP.x, shipP.y, PAL.violet, 10, 140);
          addPopup(shipP.x, shipP.y - 42, `${rt} ms · 惊险擦过`, `SAFE +${gained}`, PAL.white, false);
        }
      }

      state.score += gained;
      ctx.reportScore(state.score);
      updateHud();

      if (state.gatesCleared >= TOTAL_GATES) {
        finishGame(true);
      }
    }

    function update(dt) {
      state.elapsed += dt;
      state.shake = Math.max(0, state.shake - dt * 45);
      state.fovKick = Math.max(0, state.fovKick - dt * 4.2);
      state.damageFlash = Math.max(0, state.damageFlash - dt * 2.8);
      state.cyanFlash = Math.max(0, state.cyanFlash - dt * 2.6);
      if (state.sectorTimer > 0) state.sectorTimer = Math.max(0, state.sectorTimer - dt);

      if (state.hitStop > 0) {
        state.hitStop = Math.max(0, state.hitStop - dt);
        return;
      }

      // Smooth ship visual glide & banking
      const tunnelSpeed = state.phase === 'playing' ? 0.65 + state.warpMult * 0.22 : 0.45;
      state.ringOffset = (state.ringOffset + dt * tunnelSpeed * 1.65) % 1;
      state.visualLane = lerp(state.visualLane, state.lane, Math.min(1, dt * 26));
      state.bankTilt = lerp(state.bankTilt, 0, Math.min(1, dt * 10));

      for (const s of stars) {
        s.z -= dt * s.speed * (0.45 + tunnelSpeed * 0.7);
        if (s.z <= 0.02) {
          s.z = 1.0;
          s.angle = Math.random() * Math.PI * 2;
        }
      }

      for (let i = state.ghosts.length - 1; i >= 0; i--) {
        state.ghosts[i].life -= dt;
        if (state.ghosts[i].life <= 0) state.ghosts.splice(i, 1);
      }
      for (let i = state.particles.length - 1; i >= 0; i--) {
        const p = state.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        if (p.life <= 0) state.particles.splice(i, 1);
      }
      for (let i = state.popups.length - 1; i >= 0; i--) {
        const pop = state.popups[i];
        pop.y -= 34 * dt;
        pop.life -= dt;
        if (pop.life <= 0) state.popups.splice(i, 1);
      }

      if (state.phase !== 'playing') return;

      // Active gate motion & feint transition
      const g = state.activeGate;
      if (g) {
        if (!g.locked) {
          g.feintLeft -= dt;
          if (g.feintLeft <= 0) {
            g.locked = true;
            g.blocked = g.finalBlocked;
            g.armedPerf = performance.now();
            // Re-evaluate requiredMove based on player's position at true lock
            g.requiredMove = g.blocked[state.lane];
            ctx.audio.playTone(860, 0.075, 'sawtooth', 0.2, 620);
          }
        }
        g.z -= dt * g.speed;
        if (g.z <= 0.06 && !g.resolved) {
          resolveGate(g);
        }
        if (g.z <= -0.08) {
          state.activeGate = null;
          const sec = currentSector();
          state.nextGateDelay = Math.max(0.2, 0.44 - sec * 0.06 + Math.random() * 0.16);
        }
      } else if (state.gatesSpawned < TOTAL_GATES) {
        state.nextGateDelay -= dt;
        if (state.nextGateDelay <= 0) {
          spawnNextGate();
        }
      }
    }

    function drawTunnel() {
      // Deep space indigo radial backdrop
      const vpX = W * 0.5 - state.bankTilt * 24;
      const vpY = H * 0.36;
      const bg = c.createRadialGradient(vpX, vpY, 12, vpX, vpY, Math.max(W, H) * 0.85);
      bg.addColorStop(0, '#161042');
      bg.addColorStop(0.38, '#0c0829');
      bg.addColorStop(1, PAL.bg);
      c.fillStyle = bg;
      c.fillRect(0, 0, W, H);

      // Hyperspace radial warp stars
      c.save();
      for (const s of stars) {
        const d1 = (1 - s.z) * Math.max(W, H) * 0.65;
        const streakLen = (14 + state.warpMult * 12) * (1 - s.z);
        const x1 = vpX + Math.cos(s.angle) * d1;
        const y1 = vpY + Math.sin(s.angle) * d1;
        const x2 = vpX + Math.cos(s.angle) * Math.max(4, d1 - streakLen);
        const y2 = vpY + Math.sin(s.angle) * Math.max(4, d1 - streakLen);
        c.strokeStyle = s.hue;
        c.globalAlpha = clamp((1 - s.z) * 0.75, 0.08, 0.8);
        c.lineWidth = 1.2 + (1 - s.z) * 1.4;
        c.beginPath();
        c.moveTo(x2, y2);
        c.lineTo(x1, y1);
        c.stroke();
      }
      c.restore();

      // Octagonal neon perspective tunnel rings
      c.save();
      const ringCount = 12;
      for (let i = 0; i < ringCount; i++) {
        const z = ((i + (1 - state.ringOffset)) / ringCount);
        const sc = 1 / (0.14 + z * 2.15) * (1 + state.fovKick * 0.14);
        const rx = Math.min(W, H) * 0.145 * sc;
        const ry = Math.min(W, H) * 0.105 * sc;
        const alpha = clamp((1 - z) * 0.55, 0.04, 0.55);

        c.strokeStyle = i % 2 === 0
          ? `rgba(6, 182, 212, ${alpha})`
          : `rgba(139, 92, 246, ${alpha * 0.8})`;
        c.lineWidth = 1 + (1 - z) * 2.2;
        c.beginPath();
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2 + Math.PI / 8;
          const px = vpX + Math.cos(a) * rx;
          const py = vpY + Math.sin(a) * ry;
          if (k === 0) c.moveTo(px, py);
          else c.lineTo(px, py);
        }
        c.closePath();
        c.stroke();
      }

      // 3-lane holographic track surface
      const farL = project(-1.5, 1.0);
      const farR = project(1.5, 1.0);
      const nearL = project(-1.5, 0.0);
      const nearR = project(1.5, 0.0);

      const deckGrad = c.createLinearGradient(0, vpY, 0, H);
      deckGrad.addColorStop(0, 'rgba(6, 182, 212, 0.04)');
      deckGrad.addColorStop(1, 'rgba(6, 182, 212, 0.18)');
      c.fillStyle = deckGrad;
      c.beginPath();
      c.moveTo(farL.x, farL.y);
      c.lineTo(farR.x, farR.y);
      c.lineTo(nearR.x, nearR.y);
      c.lineTo(nearL.x, nearL.y);
      c.closePath();
      c.fill();

      // Highlight player's current lane floor ribbon
      const lOff = LANE_OFFSETS[state.lane];
      const fA = project(lOff - 0.48, 1.0);
      const fB = project(lOff + 0.48, 1.0);
      const nA = project(lOff - 0.48, 0.0);
      const nB = project(lOff + 0.48, 0.0);
      c.fillStyle = 'rgba(6, 182, 212, 0.16)';
      c.beginPath();
      c.moveTo(fA.x, fA.y);
      c.lineTo(fB.x, fB.y);
      c.lineTo(nB.x, nB.y);
      c.lineTo(nA.x, nA.y);
      c.closePath();
      c.fill();

      // Lane boundary rails
      const rails = [-1.5, -0.5, 0.5, 1.5];
      rails.forEach((r, idx) => {
        const p1 = project(r, 1.0);
        const p2 = project(r, 0.0);
        c.strokeStyle = idx === 0 || idx === 3 ? PAL.cyan : 'rgba(6, 182, 212, 0.45)';
        c.lineWidth = idx === 0 || idx === 3 ? 2.4 : 1.3;
        c.beginPath();
        c.moveTo(p1.x, p1.y);
        c.lineTo(p2.x, p2.y);
        c.stroke();
      });

      // Flowing speed chevrons down each lane
      for (let r = 0; r < 6; r++) {
        const z = ((r + (1 - state.ringOffset)) / 6);
        const alpha = clamp((1 - z) * 0.45, 0.05, 0.45);
        c.strokeStyle = `rgba(103, 232, 249, ${alpha})`;
        c.lineWidth = 1.6;
        for (const lo of LANE_OFFSETS) {
          const p = project(lo, z);
          const w = p.laneW * 0.34;
          const h = w * 0.35;
          c.beginPath();
          c.moveTo(p.x - w, p.y - h);
          c.lineTo(p.x, p.y + h);
          c.lineTo(p.x + w, p.y - h);
          c.stroke();
        }
      }
      c.restore();
    }

    function drawLaserGate() {
      const g = state.activeGate;
      if (!g || g.z < 0) return;

      const z = clamp(g.z, 0.01, 1.0);
      const isGlitch = !g.locked;

      c.save();
      for (let lane = 0; lane < 3; lane++) {
        const lo = LANE_OFFSETS[lane];
        const p = project(lo, z);
        const cellW = p.laneW * 0.92;
        const gateH = p.laneW * 1.15;
        const blocked = g.blocked[lane];

        if (blocked) {
          const col = isGlitch ? PAL.amber : PAL.crimson;
          const fillAlpha = isGlitch ? 0.25 + Math.sin(state.elapsed * 55) * 0.12 : 0.32 + (1 - z) * 0.35;

          // Laser barrier panel
          c.fillStyle = isGlitch ? `rgba(251, 191, 36, ${fillAlpha})` : `rgba(244, 63, 94, ${fillAlpha})`;
          c.fillRect(p.x - cellW / 2, p.y - gateH, cellW, gateH);

          // Glowing laser horizontal beams
          c.strokeStyle = col;
          c.shadowColor = col;
          c.shadowBlur = 14;
          c.lineWidth = Math.max(2, 3.6 * (1 - z * 0.55));
          c.strokeRect(p.x - cellW / 2, p.y - gateH, cellW, gateH);

          for (let b = 1; b <= 3; b++) {
            const by = p.y - (gateH * b) / 4;
            c.beginPath();
            c.moveTo(p.x - cellW / 2, by);
            c.lineTo(p.x + cellW / 2, by);
            c.stroke();
          }

          // Cross warning X
          c.shadowBlur = 0;
          c.strokeStyle = '#fff1f2';
          c.lineWidth = Math.max(1.5, 2.2 * (1 - z * 0.5));
          const pad = cellW * 0.24;
          c.beginPath();
          c.moveTo(p.x - cellW / 2 + pad, p.y - gateH + pad);
          c.lineTo(p.x + cellW / 2 - pad, p.y - pad);
          c.moveTo(p.x + cellW / 2 - pad, p.y - gateH + pad);
          c.lineTo(p.x - cellW / 2 + pad, p.y - pad);
          c.stroke();
        } else {
          // Safe cyan holographic passage arch!
          const col = isGlitch ? PAL.violet : PAL.cyanBright;
          c.strokeStyle = col;
          c.shadowColor = col;
          c.shadowBlur = 10;
          c.lineWidth = Math.max(1.8, 3 * (1 - z * 0.5));
          c.beginPath();
          c.moveTo(p.x - cellW * 0.44, p.y);
          c.lineTo(p.x - cellW * 0.44, p.y - gateH * 0.9);
          c.lineTo(p.x + cellW * 0.44, p.y - gateH * 0.9);
          c.lineTo(p.x + cellW * 0.44, p.y);
          c.stroke();
          c.shadowBlur = 0;

          if (z < 0.85 && !isGlitch) {
            c.fillStyle = PAL.cyanBright;
            c.font = `bold ${Math.max(10, Math.round(cellW * 0.2))}px monospace`;
            c.textAlign = 'center';
            c.fillText('PASS', p.x, p.y - gateH * 0.45);
          }
        }
      }

      // Glitch feint banner
      if (isGlitch) {
        c.fillStyle = PAL.amber;
        c.font = 'bold 14px monospace';
        c.textAlign = 'center';
        c.fillText('⚠ GLITCH SIGNAL · 预警干扰', W * 0.5, H * 0.22);
      }

      // Instant top-of-screen lane indicator dots for ultra-fast peripheral reading
      const indY = 66;
      const indGap = 54;
      for (let lane = 0; lane < 3; lane++) {
        const ix = W * 0.5 + (lane - 1) * indGap;
        const blocked = g.blocked[lane];
        c.fillStyle = isGlitch
          ? 'rgba(251, 191, 36, 0.7)'
          : blocked
            ? PAL.crimson
            : PAL.cyanBright;
        c.beginPath();
        c.roundRect(ix - 18, indY - 6, 36, 12, 4);
        c.fill();
      }
      c.restore();
    }

    function drawShipAt(laneCoord, alpha = 1, tilt = 0) {
      const p = project(laneCoord, 0.04);
      const sz = Math.min(W, H) * 0.075;

      c.save();
      c.globalAlpha = alpha;
      c.translate(p.x, p.y - sz * 0.35);
      c.rotate(tilt * 0.26);

      // Engine plasma glow
      const glow = c.createRadialGradient(0, sz * 0.45, 2, 0, sz * 0.45, sz * 0.85);
      glow.addColorStop(0, 'rgba(103, 232, 249, 0.9)');
      glow.addColorStop(0.5, 'rgba(6, 182, 212, 0.35)');
      glow.addColorStop(1, 'rgba(6, 182, 212, 0)');
      c.fillStyle = glow;
      c.beginPath();
      c.arc(0, sz * 0.45, sz * 0.85, 0, Math.PI * 2);
      c.fill();

      // Delta-wing holographic ship hull
      c.fillStyle = '#0c1b33';
      c.strokeStyle = PAL.cyanBright;
      c.lineWidth = 2.4;
      c.shadowColor = PAL.cyan;
      c.shadowBlur = 12;
      c.beginPath();
      c.moveTo(0, -sz * 0.88);
      c.lineTo(sz * 0.88, sz * 0.45);
      c.lineTo(sz * 0.28, sz * 0.28);
      c.lineTo(0, sz * 0.55);
      c.lineTo(-sz * 0.28, sz * 0.28);
      c.lineTo(-sz * 0.88, sz * 0.45);
      c.closePath();
      c.fill();
      c.stroke();

      // Cockpit core
      c.shadowBlur = 0;
      c.fillStyle = PAL.white;
      c.beginPath();
      c.moveTo(0, -sz * 0.44);
      c.lineTo(sz * 0.16, sz * 0.08);
      c.lineTo(0, sz * 0.2);
      c.lineTo(-sz * 0.16, sz * 0.08);
      c.closePath();
      c.fill();

      // Twin thruster flames
      const flame = sz * (0.28 + Math.sin(state.elapsed * 45) * 0.08 + state.warpMult * 0.04);
      c.fillStyle = PAL.crimsonGlow;
      c.beginPath();
      c.moveTo(-sz * 0.22, sz * 0.35);
      c.lineTo(-sz * 0.12, sz * 0.35 + flame);
      c.lineTo(-sz * 0.04, sz * 0.35);
      c.moveTo(sz * 0.04, sz * 0.35);
      c.lineTo(sz * 0.12, sz * 0.35 + flame);
      c.lineTo(sz * 0.22, sz * 0.35);
      c.fill();

      c.restore();
    }

    function drawHUD() {
      // Screen flashes
      if (state.cyanFlash > 0) {
        c.fillStyle = `rgba(6, 182, 212, ${state.cyanFlash * 0.22})`;
        c.fillRect(0, 0, W, H);
      }
      if (state.damageFlash > 0) {
        c.fillStyle = `rgba(244, 63, 94, ${state.damageFlash * 0.36})`;
        c.fillRect(0, 0, W, H);
      }

      c.save();
      // Top-left Warp & Score
      c.textAlign = 'left';
      c.fillStyle = PAL.cyanBright;
      c.font = 'bold 14px monospace';
      c.fillText(`WARP ${state.warpMult.toFixed(1)}x`, 22, 32);
      c.fillStyle = 'rgba(248, 250, 252, 0.78)';
      c.font = '12px monospace';
      c.fillText(`SCORE ${state.score} · STREAK ${state.streak}`, 22, 50);

      // Top-right Shields & Progress
      c.textAlign = 'right';
      c.fillStyle = state.shields === 1 ? PAL.crimson : PAL.cyanBright;
      c.font = 'bold 14px monospace';
      c.fillText(`SHIELD ${'◆'.repeat(state.shields)}${'◇'.repeat(MAX_SHIELDS - state.shields)}`, W - 22, 32);
      c.fillStyle = 'rgba(248, 250, 252, 0.78)';
      c.font = '12px monospace';
      const msTxt = state.lastMs ? `${state.lastMs} ms` : '-- ms';
      c.fillText(`GATES ${state.gatesCleared}/${TOTAL_GATES} · ${msTxt}`, W - 22, 50);

      // Bottom keycap lane hints
      if (state.phase === 'playing') {
        const labels = ['A / ←', 'MID', 'D / →'];
        for (let i = 0; i < 3; i++) {
          const p = project(LANE_OFFSETS[i], 0.01);
          const active = i === state.lane;
          c.fillStyle = active ? 'rgba(6, 182, 212, 0.28)' : 'rgba(15, 23, 42, 0.55)';
          c.strokeStyle = active ? PAL.cyanBright : 'rgba(6, 182, 212, 0.3)';
          c.lineWidth = 1.4;
          c.beginPath();
          c.roundRect(p.x - 32, H - 34, 64, 22, 6);
          c.fill();
          c.stroke();
          c.fillStyle = active ? PAL.white : 'rgba(148, 163, 184, 0.8)';
          c.font = 'bold 11px monospace';
          c.textAlign = 'center';
          c.fillText(labels[i], p.x, H - 19);
        }
      }

      // Sector announcement
      if (state.sectorTimer > 0 && state.phase === 'playing') {
        c.globalAlpha = clamp(state.sectorTimer * 1.4, 0, 1);
        c.fillStyle = 'rgba(7, 5, 26, 0.82)';
        c.strokeStyle = PAL.cyan;
        c.lineWidth = 1.6;
        c.beginPath();
        c.roundRect(W / 2 - 140, 88, 280, 32, 6);
        c.fill();
        c.stroke();
        c.fillStyle = PAL.cyanBright;
        c.font = 'bold 13px monospace';
        c.textAlign = 'center';
        c.fillText(state.sectorText, W / 2, 109);
      }
      c.restore();
    }

    function drawOverlay() {
      if (state.phase === 'playing') return;

      c.save();
      c.fillStyle = 'rgba(7, 5, 26, 0.78)';
      c.fillRect(0, 0, W, H);

      const cw = Math.min(460, W - 40);
      const ch = state.phase === 'title' ? 280 : 334;
      const cx = (W - cw) / 2;
      const cy = (H - ch) / 2;

      c.fillStyle = '#0b0826';
      c.strokeStyle = PAL.cyan;
      c.lineWidth = 2;
      c.shadowColor = PAL.cyan;
      c.shadowBlur = 16;
      c.beginPath();
      c.roundRect(cx, cy, cw, ch, 12);
      c.fill();
      c.stroke();
      c.shadowBlur = 0;

      c.textAlign = 'center';

      if (state.phase === 'title') {
        c.fillStyle = PAL.cyan;
        c.font = 'bold 12px monospace';
        c.fillText('HOLOGRAPHIC HYPERSPACE // G-105', W / 2, cy + 34);

        c.fillStyle = PAL.white;
        c.font = 'bold 28px sans-serif';
        c.fillText('超光速变道闪避', W / 2, cy + 74);

        c.fillStyle = PAL.cyanBright;
        c.font = '14px sans-serif';
        c.fillText('A/D 或 ←/→（也可点击轨道）毫秒切入青色通道', W / 2, cy + 114);
        c.fillStyle = PAL.amber;
        c.fillText('警惕琥珀色「欺骗预警」，锁定真闸门后再闪避!', W / 2, cy + 144);

        c.fillStyle = 'rgba(248, 250, 252, 0.65)';
        c.font = '12px monospace';
        c.fillText(`穿越 ${TOTAL_GATES} 道激光闸门 · 连续光速闪避最高 8.0x 倍率`, W / 2, cy + 178);

        const bw = 220;
        const bh = 44;
        c.fillStyle = PAL.cyan;
        c.beginPath();
        c.roundRect(W / 2 - bw / 2, cy + ch - 70, bw, bh, 8);
        c.fill();
        c.fillStyle = '#07051a';
        c.font = 'bold 16px sans-serif';
        c.fillText('按空格 / 点击 启动跃迁', W / 2, cy + ch - 42);
      } else {
        const avg = state.reactionTimes.length
          ? Math.round(state.reactionTimes.reduce((a, b) => a + b, 0) / state.reactionTimes.length)
          : 0;
        const bestMs = state.reactionTimes.length ? Math.min(...state.reactionTimes) : 0;
        const rank = getRank(avg || 999, state.shields, state.perfects);

        c.fillStyle = state.phase === 'won' ? PAL.cyanBright : PAL.crimson;
        c.font = 'bold 13px monospace';
        c.fillText(state.phase === 'won' ? 'LIGHTSPEED CLEAR // 隧道突破' : 'SHIELD DEPLETED // 跃迁终止', W / 2, cy + 32);

        c.fillStyle = rank.color;
        c.font = 'bold 54px monospace';
        c.fillText(rank.grade, W / 2, cy + 90);

        c.fillStyle = PAL.white;
        c.font = 'bold 16px sans-serif';
        c.fillText(rank.title, W / 2, cy + 120);

        const stats = [
          ['最终得分', `${state.score}`],
          ['平均反应', avg ? `${avg} ms` : '--'],
          ['最快切道', bestMs ? `${bestMs} ms` : '--'],
          ['光速完美', `${state.perfects} 次`],
          ['最高连击', `${state.maxStreak}x`],
          ['识破欺骗', `${state.feintsRead} 次`],
        ];
        c.font = '13px monospace';
        stats.forEach(([k, v], idx) => {
          const col = idx % 2;
          const row = Math.floor(idx / 2);
          const sx = cx + 36 + col * (cw * 0.48);
          const sy = cy + 160 + row * 28;
          c.textAlign = 'left';
          c.fillStyle = 'rgba(103, 232, 249, 0.72)';
          c.fillText(k, sx, sy);
          c.textAlign = 'right';
          c.fillStyle = PAL.white;
          c.fillText(v, sx + cw * 0.42, sy);
        });

        const bw = 220;
        const bh = 42;
        c.fillStyle = PAL.cyan;
        c.beginPath();
        c.roundRect(W / 2 - bw / 2, cy + ch - 62, bw, bh, 8);
        c.fill();
        c.fillStyle = '#07051a';
        c.textAlign = 'center';
        c.font = 'bold 15px sans-serif';
        c.fillText('按空格 / 点击 再次跃迁', W / 2, cy + ch - 36);
      }

      c.restore();
    }

    function render() {
      c.save();
      if (state.shake > 0.2) {
        c.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
      }

      drawTunnel();
      drawLaserGate();

      // Afterimage lane ghosts
      for (const gh of state.ghosts) {
        const a = clamp((gh.life / gh.maxLife) * 0.42, 0, 0.45);
        drawShipAt(LANE_OFFSETS[gh.lane], a, 0);
      }

      // Main interceptor ship
      drawShipAt(lerp(-1, 1, state.visualLane / 2), 1, state.bankTilt);

      // Particles
      for (const p of state.particles) {
        c.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        c.fillStyle = p.color;
        c.beginPath();
        c.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        c.fill();
      }
      c.globalAlpha = 1;

      // Floating ms popups
      for (const pop of state.popups) {
        const a = clamp(pop.life / 0.35, 0, 1);
        c.save();
        c.globalAlpha = a;
        c.textAlign = 'center';
        c.fillStyle = pop.color;
        c.font = pop.big ? 'bold 19px monospace' : 'bold 15px monospace';
        c.fillText(pop.text, pop.x, pop.y);
        if (pop.sub) {
          c.fillStyle = PAL.white;
          c.font = 'bold 11px monospace';
          c.fillText(pop.sub, pop.x, pop.y + 16);
        }
        c.restore();
      }

      drawHUD();
      drawOverlay();
      c.restore();
    }

    // Keyboard input (code + key case-insensitive, ignore repeat, preventDefault on arrows/space)
    ctx.onKey((e) => {
      const code = e.code;
      const key = (e.key || '').toLowerCase();

      if (code === 'ArrowLeft' || code === 'ArrowRight' || code === 'ArrowUp' || code === 'ArrowDown' || code === 'Space') {
        e.preventDefault();
      }
      if (e.repeat) return;

      if (state.phase !== 'playing') {
        if (code === 'Space' || code === 'Enter') {
          resetState(true);
          ctx.audio.sfx('click', 'retro');
        }
        return;
      }

      if (code === 'ArrowLeft' || code === 'KeyA' || key === 'a') {
        snapToLane(state.lane - 1);
      } else if (code === 'ArrowRight' || code === 'KeyD' || key === 'd') {
        snapToLane(state.lane + 1);
      } else if (code === 'Digit1' || key === '1') {
        snapToLane(0);
      } else if (code === 'Digit2' || key === '2') {
        snapToLane(1);
      } else if (code === 'Digit3' || key === '3') {
        snapToLane(2);
      }
    });

    // Pointer / touch direct lane snapping & overlay start
    const canvas = view.canvas;
    const onPointerDown = (e) => {
      e.preventDefault();
      if (state.phase !== 'playing') {
        resetState(true);
        ctx.audio.sfx('click', 'retro');
        return;
      }
      const rect = canvas.getBoundingClientRect();
      const relX = (e.clientX - rect.left) / rect.width;
      const lane = relX < 0.35 ? 0 : relX > 0.65 ? 2 : 1;
      snapToLane(lane);
    };
    canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => canvas.removeEventListener('pointerdown', onPointerDown));

    ctx.onResize(() => {
      const s = view.resize();
      W = s.w;
      H = s.h;
    });

    resetState(false);

    ctx.raf((dt) => {
      update(dt);
      render();
    });

    return {
      destroy() {},
      restart() {
        resetState(true);
      },
    };
  },
};
