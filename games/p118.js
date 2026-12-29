// p118 - 太空垃圾回收大亨 (Orbital Scrap Magnet)
// Visual Style: 洁白橙色NASA轨道工程蓝图 (Clean Orbital White-Orange NASA Schematic)
// Palette: ['#f3f6fa', '#dce4ee', '#1d2b3a', '#f25c2a', '#1b6cd4', '#e0a92e']

export default {
  id: 'p118',
  mount(container, ctx) {
    const { clamp, lerp, dist, createSeededRng, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;
    const TAU = Math.PI * 2;

    const PAL = {
      bg: '#f3f6fa',
      grid: 'rgba(29, 43, 58, 0.08)',
      gridBold: 'rgba(29, 43, 58, 0.16)',
      ink: '#1d2b3a',
      inkSoft: '#5c6e82',
      p1: '#f25c2a',
      p1Soft: 'rgba(242, 92, 42, 0.14)',
      p2: '#1b6cd4',
      p2Soft: 'rgba(27, 108, 212, 0.14)',
      foil: '#e8b339',
      solar: '#2b598a',
      hull: '#cfd8e3',
      alert: '#d93829',
    };
    const FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Helvetica Neue",sans-serif';
    const MONO = '"JetBrains Mono","Courier New",monospace';

    const DEFAULT_TARGET = 25;
    function getTargetScore() {
      const cfg = ctx.getCustomScoreConfig?.();
      if (!cfg) return DEFAULT_TARGET;
      if (cfg.targetScore > 0) return cfg.targetScore;
      if (cfg.target > 0) return cfg.target;
      return DEFAULT_TARGET;
    }

    const FW = 1280;
    const FH = 720;
    const ARENA = { x: 42, y: 78, w: FW - 84, h: FH - 118 };
    const BAYS = [
      { owner: 1, x: 112, y: 376, r: 58 },
      { owner: 2, x: FW - 112, y: 376, r: 58 },
    ];
    const ROUND_TIME = 75;
    const STEP = 1 / 60;

    const VM = { ox: 0, oy: 0, s: 1 };
    function computeVM() {
      const s = Math.max(0.1, Math.min(W / FW, H / FH));
      VM.s = s;
      VM.ox = (W - FW * s) * 0.5;
      VM.oy = (H - FH * s) * 0.5;
    }
    const sm = (k, v, step = 18, reset = 220) => (ctx.smoothNet ? ctx.smoothNet(k, v, step, reset) : v);

    const decoRng = createSeededRng(118204);
    const orbitTicks = Array.from({ length: 18 }, (_, i) => (i / 18) * TAU + decoRng() * 0.05);

    const held = new Set();
    let state = null;
    let rematchRect = { x: 0, y: 0, w: 0, h: 0 };
    let acc = 0;

    function playAccrete(val) {
      ctx.audio.playNoise(0.03, 0.14, 1500, 4800);
      ctx.audio.playTone(val >= 4 ? 784 : val >= 2 ? 620 : 480, 0.08, 'triangle', 0.15, val >= 4 ? 1046 : 680);
    }
    function playSling() {
      ctx.audio.playTone(620, 0.16, 'sawtooth', 0.16, 190);
      ctx.audio.playNoise(0.11, 0.2, 800, 3800);
    }
    function playTractor() {
      ctx.audio.playTone(260, 0.18, 'sine', 0.14, 620);
    }
    function playScrapCrash() {
      ctx.audio.playNoise(0.2, 0.34, 300, 3400);
      ctx.audio.playTone(165, 0.2, 'sawtooth', 0.2, 58);
    }
    function playBank(pts, isP1) {
      const base = isP1 ? 523.25 : 440;
      const count = Math.min(4, Math.max(2, Math.ceil(pts / 2)));
      for (let i = 0; i < count; i++) {
        ctx.setTimeout(() => ctx.audio.playTone(base * (1 + i * 0.25), 0.14, 'triangle', 0.16), i * 55);
      }
    }
    function playWin() {
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
        ctx.setTimeout(() => ctx.audio.playTone(f, 0.22, 'triangle', 0.17), i * 85);
      });
    }

    function addParticle(x, y, col, n = 10, spd = 140, r = 3.5) {
      for (let i = 0; i < n; i++) {
        if (state.particles.length > 240) state.particles.shift();
        const a = Math.random() * TAU;
        const v = spd * (0.3 + Math.random() * 0.85);
        state.particles.push({
          x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
          life: 0.32 + Math.random() * 0.4, max: 0.72, col, r: r * (0.6 + Math.random() * 0.7),
        });
      }
    }

    function addCallout(text, x, y, col) {
      state.callouts.push({ text, x, y, col, life: 1.05, max: 1.05 });
      if (state.callouts.length > 14) state.callouts.shift();
    }

    function makeShip(id) {
      return {
        id,
        name: id === 1 ? 'P1 橙翼回收艇' : 'P2 蓝航回收艇',
        color: id === 1 ? PAL.p1 : PAL.p2,
        x: id === 1 ? 260 : FW - 260,
        y: 376,
        vx: 0,
        vy: 0,
        heading: id === 1 ? 0 : Math.PI,
        score: 0,
        attached: [], // { kind, val, r, ang, dist, rot }
        actionCd: 0,
        stunT: 0,
        pulseT: 0,
        stats: { banked: 0, maxHaul: 0, hits: 0, knocked: 0 },
      };
    }

    function shipHullRadius(s) {
      return 20 + Math.min(34, s.attached.length * 4.5);
    }

    function spawnScrap(kind = null, x = null, y = null, vx = null, vy = null) {
      if (state.debris.length >= 24) return;
      const roll = Math.random();
      const k = kind || (roll < 0.16 ? 'core' : roll < 0.48 ? 'dish' : 'panel');
      const val = k === 'core' ? 4 : k === 'dish' ? 2 : 1;
      const r = k === 'core' ? 14 : k === 'dish' ? 12 : 10;
      const sx = x != null ? x : 240 + Math.random() * (FW - 480);
      const sy = y != null ? y : 115 + Math.random() * (FH - 205);
      const svx = vx != null ? vx : (Math.random() - 0.5) * 44;
      const svy = vy != null ? vy : (Math.random() - 0.5) * 44;
      state.debris.push({
        id: state.nextId++,
        kind: k, val, r,
        x: sx, y: sy, vx: svx, vy: svy,
        rot: Math.random() * TAU,
        vrot: (Math.random() - 0.5) * 2.4,
        graceT: 0,
      });
    }

    function updateHud() {
      if (!state) return;
      const s1 = state.ships[0], s2 = state.ships[1];
      ctx.setHudInfo(`P1 ${s1.score} : ${s2.score} P2 · 回收目标${getTargetScore()} · ${Math.ceil(state.timeLeft)}s`);
    }

    function resetMatch() {
      held.clear();
      state = {
        phase: 'play',
        time: 0,
        timeLeft: ROUND_TIME,
        nextId: 1,
        showerCd: 15,
        overT: 0,
        winner: 0,
        reason: '',
        shake: 0,
        cardT: 3.6,
        ships: [makeShip(1), makeShip(2)],
        debris: [],
        balls: [],
        waves: [],
        particles: [],
        callouts: [],
      };
      for (let i = 0; i < 14; i++) spawnScrap();
      spawnScrap('core', FW * 0.5, 376, 0, 0);
      ctx.reportState('playing');
      ctx.reportScore(0);
      updateHud();
    }

    function bankHaul(s) {
      if (s.attached.length === 0) return;
      const bay = BAYS[s.id - 1];
      let sum = 0;
      for (const piece of s.attached) sum += piece.val;
      const bonus = s.attached.length >= 4 ? 2 : 0;
      const total = sum + bonus;
      if (s.attached.length > s.stats.maxHaul) s.stats.maxHaul = s.attached.length;
      s.attached.length = 0;
      s.score += total;
      s.stats.banked += total;
      addParticle(bay.x, bay.y, s.color, 20, 170, 4.5);
      addCallout(bonus > 0 ? `满载回收 +${total} (含+${bonus}奖)!` : `入舱回收 +${total}!`, bay.x + (s.id === 1 ? 45 : -45), bay.y - 42, s.color);
      playBank(total, s.id === 1);
      ctx.reportScore(Math.max(state.ships[0].score, state.ships[1].score));
      updateHud();
      if (s.score >= getTargetScore()) {
        finishMatch(s.id, `率先完成 ${getTargetScore()} 吨轨道回收指标!`);
      }
    }

    function triggerMagnetAction(s) {
      if (!state || state.phase !== 'play' || s.actionCd > 0 || s.stunT > 0) return;
      const bay = BAYS[s.id - 1];
      // If close to own salvage bay with scrap, bank immediately!
      if (s.attached.length > 0 && dist(s.x, s.y, bay.x, bay.y) < bay.r + shipHullRadius(s) + 34) {
        s.actionCd = 0.3;
        bankHaul(s);
        return;
      }

      if (s.attached.length > 0) {
        // SLINGSHOT HEAVY SCRAP BALL!
        s.actionCd = 0.65;
        const count = Math.min(2, s.attached.length);
        const launched = s.attached.splice(s.attached.length - count, count);
        let massVal = 0;
        for (const p of launched) massVal += p.val;
        const dirX = Math.cos(s.heading);
        const dirY = Math.sin(s.heading);
        const hr = shipHullRadius(s);
        state.balls.push({
          id: state.nextId++,
          owner: s.id,
          x: s.x + dirX * (hr + 12),
          y: s.y + dirY * (hr + 12),
          vx: dirX * 520 + s.vx * 0.25,
          vy: dirY * 520 + s.vy * 0.25,
          r: 13 + count * 4,
          pieces: launched,
          val: massVal,
          life: 2.2,
          rot: 0,
        });
        // Newton 3rd law zero-G recoil!
        s.vx -= dirX * 120;
        s.vy -= dirY * 120;
        addParticle(s.x + dirX * hr, s.y + dirY * hr, s.color, 12, 160, 3.5);
        addCallout('磁力弹射!', s.x, s.y - 32, s.color);
        playSling();
      } else {
        // MAGNETIC TRACTOR PULSE: yanks nearby floating scrap toward hull!
        s.actionCd = 1.1;
        s.pulseT = 1;
        const RAD = 240;
        state.waves.push({ x: s.x, y: s.y, r: RAD, targetR: 18, life: 0.36, maxLife: 0.36, col: s.color });
        let pulled = 0;
        for (const db of state.debris) {
          const d = dist(s.x, s.y, db.x, db.y);
          if (d < RAD && d > 1) {
            const nx = (s.x - db.x) / d, ny = (s.y - db.y) / d;
            db.vx += nx * 270;
            db.vy += ny * 270;
            pulled++;
          }
        }
        addCallout(pulled > 0 ? `牵引捕获 ×${pulled}` : '磁力脉冲', s.x, s.y - 30, s.color);
        playTractor();
      }
    }

    function finishMatch(winner, reason) {
      if (state.phase === 'matchover') return;
      state.phase = 'matchover';
      state.winner = winner;
      state.reason = reason;
      state.overT = 0;
      ctx.reportScore(Math.max(state.ships[0].score, state.ships[1].score));
      ctx.reportState('won');
      updateHud();
      playWin();
    }

    function stepSim(h) {
      if (!state) return;
      state.time += h;
      if (state.cardT > 0) state.cardT = Math.max(0, state.cardT - h);
      if (state.shake > 0) state.shake = Math.max(0, state.shake - h * 22);

      if (state.phase === 'matchover') {
        state.overT += h;
        updateVfx(h);
        return;
      }

      const prevSec = Math.ceil(state.timeLeft);
      state.timeLeft = Math.max(0, state.timeLeft - h);
      if (Math.ceil(state.timeLeft) !== prevSec) updateHud();

      // Periodic Orbital Debris Shower
      state.showerCd -= h;
      if (state.showerCd <= 0) {
        state.showerCd = 16;
        for (let k = 0; k < 4; k++) {
          spawnScrap(k === 0 ? 'core' : 'dish', FW * 0.5 + (Math.random() - 0.5) * 180, ARENA.y + 24, (Math.random() - 0.5) * 90, 55 + Math.random() * 45);
        }
        addCallout('🛰 卫星解体·金核碎片雨!', FW * 0.5, ARENA.y + 30, PAL.foil);
        playTractor();
      }

      if (state.debris.length < 13 && Math.random() < h * 2.2) spawnScrap();

      // 1. Zero-G Ship Thrusters & Katamari Hull Physics
      for (const s of state.ships) {
        s.actionCd = Math.max(0, s.actionCd - h);
        s.stunT = Math.max(0, s.stunT - h);
        s.pulseT = Math.max(0, s.pulseT - h * 3);

        let ix = 0, iy = 0;
        if (s.stunT <= 0) {
          if (s.id === 1) {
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
        }
        const len = Math.hypot(ix, iy);
        if (len > 0) {
          ix /= len; iy /= len;
          s.heading = Math.atan2(iy, ix);
        }

        // Heavier Katamari mass = slightly slower thrust acceleration
        const massDrag = 1 / (1 + s.attached.length * 0.065);
        const thrust = 690 * massDrag;
        s.vx += ix * thrust * h;
        s.vy += iy * thrust * h;
        // Soft orbital RCS stabilizer drag
        s.vx *= Math.max(0, 1 - 1.85 * h);
        s.vy *= Math.max(0, 1 - 1.85 * h);
        const maxV = 340 * (0.85 + 0.15 * massDrag);
        const sp = Math.hypot(s.vx, s.vy);
        if (sp > maxV && sp > 0) { s.vx *= maxV / sp; s.vy *= maxV / sp; }

        s.x += s.vx * h;
        s.y += s.vy * h;
        const hr = shipHullRadius(s);
        if (s.x < ARENA.x + hr) { s.x = ARENA.x + hr; s.vx = Math.abs(s.vx) * 0.6; }
        if (s.x > ARENA.x + ARENA.w - hr) { s.x = ARENA.x + ARENA.w - hr; s.vx = -Math.abs(s.vx) * 0.6; }
        if (s.y < ARENA.y + hr) { s.y = ARENA.y + hr; s.vy = Math.abs(s.vy) * 0.6; }
        if (s.y > ARENA.y + ARENA.h - hr) { s.y = ARENA.y + ARENA.h - hr; s.vy = -Math.abs(s.vy) * 0.6; }

        // Auto-bank when docking cleanly inside own Salvage Bay
        const bay = BAYS[s.id - 1];
        if (s.attached.length > 0 && dist(s.x, s.y, bay.x, bay.y) < bay.r + 12) {
          bankHaul(s);
          if (state.phase === 'matchover') return;
        }
      }

      // Ship-ship zero-G collision bounce
      const s1 = state.ships[0], s2 = state.ships[1];
      const minD = shipHullRadius(s1) + shipHullRadius(s2);
      const sd = dist(s1.x, s1.y, s2.x, s2.y);
      if (sd < minD && sd > 0.001) {
        const nx = (s2.x - s1.x) / sd, ny = (s2.y - s1.y) / sd;
        const overlap = (minD - sd) * 0.5;
        s1.x -= nx * overlap; s1.y -= ny * overlap;
        s2.x += nx * overlap; s2.y += ny * overlap;
        const tmpVx = s1.vx, tmpVy = s1.vy;
        s1.vx = s2.vx * 0.85 - nx * 90; s1.vy = s2.vy * 0.85 - ny * 90;
        s2.vx = tmpVx * 0.85 + nx * 90; s2.vy = tmpVy * 0.85 + ny * 90;
      }

      // 2. Drifting Debris Physics & Magnetic Hull Accretion (Katamari growth!)
      for (let i = state.debris.length - 1; i >= 0; i--) {
        const db = state.debris[i];
        db.graceT = Math.max(0, db.graceT - h);
        db.x += db.vx * h;
        db.y += db.vy * h;
        db.vx *= Math.max(0, 1 - 0.55 * h);
        db.vy *= Math.max(0, 1 - 0.55 * h);
        db.rot += db.vrot * h;

        if (db.x < ARENA.x + 20) { db.x = ARENA.x + 20; db.vx = Math.abs(db.vx); }
        if (db.x > ARENA.x + ARENA.w - 20) { db.x = ARENA.x + ARENA.w - 20; db.vx = -Math.abs(db.vx); }
        if (db.y < ARENA.y + 20) { db.y = ARENA.y + 20; db.vy = Math.abs(db.vy); }
        if (db.y > ARENA.y + ARENA.h - 20) { db.y = ARENA.y + ARENA.h - 20; db.vy = -Math.abs(db.vy); }

        if (db.graceT <= 0) {
          let accreted = false;
          for (const s of state.ships) {
            if (s.stunT > 0 || s.attached.length >= 9) continue;
            const hr = shipHullRadius(s);
            const d = dist(s.x, s.y, db.x, db.y);
            // Gentle magnetic pull within aura
            if (d < hr + 64 && d > 1) {
              db.vx += ((s.x - db.x) / d) * 240 * h;
              db.vy += ((s.y - db.y) / d) * 240 * h;
            }
            if (d < hr + db.r + 4) {
              const ang = Math.atan2(db.y - s.y, db.x - s.x) - s.heading;
              const ringDist = 20 + Math.floor(s.attached.length / 4) * 11 + (s.attached.length % 2) * 4;
              s.attached.push({ kind: db.kind, val: db.val, r: db.r, ang, dist: ringDist, rot: db.rot });
              addParticle(db.x, db.y, s.color, 7, 90, 3);
              playAccrete(db.val);
              state.debris.splice(i, 1);
              accreted = true;
              break;
            }
          }
          if (accreted) continue;
        }
      }

      // 3. Slingshot Heavy Scrap Balls -> Shatter rival's accreted Katamari haul!
      for (let i = state.balls.length - 1; i >= 0; i--) {
        const b = state.balls[i];
        b.life -= h;
        b.x += b.vx * h;
        b.y += b.vy * h;
        b.rot += h * 9;

        // Bounce off arena boundaries
        if (b.x < ARENA.x + b.r || b.x > ARENA.x + ARENA.w - b.r) b.vx *= -0.82;
        if (b.y < ARENA.y + b.r || b.y > ARENA.y + ARENA.h - b.r) b.vy *= -0.82;

        const targetShip = state.ships[b.owner === 1 ? 1 : 0];
        const shooter = state.ships[b.owner - 1];
        const hr = shipHullRadius(targetShip);

        if (dist(b.x, b.y, targetShip.x, targetShip.y) < hr + b.r) {
          targetShip.stunT = 0.65;
          targetShip.vx += b.vx * 0.45;
          targetShip.vy += b.vy * 0.45;
          shooter.stats.hits++;
          state.shake = Math.max(state.shake, 9);

          // Knock loose half of rival's attached scrap into stealable debris!
          const dropCount = Math.max(1, Math.ceil(targetShip.attached.length * 0.55));
          const dropped = targetShip.attached.splice(0, Math.min(dropCount, targetShip.attached.length));
          shooter.stats.knocked += dropped.length;
          for (const piece of dropped) {
            const a = Math.random() * TAU;
            spawnScrap(piece.kind, targetShip.x + Math.cos(a) * 28, targetShip.y + Math.sin(a) * 28, Math.cos(a) * 180, Math.sin(a) * 180);
            const last = state.debris[state.debris.length - 1];
            if (last) last.graceT = 0.55;
          }
          // Also release the ball's own pieces back into space
          for (const piece of b.pieces) {
            const a = Math.random() * TAU;
            spawnScrap(piece.kind, b.x, b.y, Math.cos(a) * 130, Math.sin(a) * 130);
            const last = state.debris[state.debris.length - 1];
            if (last) last.graceT = 0.45;
          }
          addParticle(targetShip.x, targetShip.y, PAL.alert, 24, 210, 4.5);
          addCallout(dropped.length > 0 ? `撞飞废料 ×${dropped.length}!` : '重击晕眩!', targetShip.x, targetShip.y - 34, shooter.color);
          playScrapCrash();
          state.balls.splice(i, 1);
          continue;
        }

        if (b.life <= 0) {
          for (const piece of b.pieces) {
            spawnScrap(piece.kind, b.x, b.y, b.vx * 0.15, b.vy * 0.15);
          }
          state.balls.splice(i, 1);
        }
      }

      if (state.timeLeft <= 0) {
        finishMatch(s1.score >= s2.score ? 1 : 2, '轨道窗口关闭 · 总回收吨位胜出!');
      }

      updateVfx(h);
    }

    function updateVfx(h) {
      for (let i = state.waves.length - 1; i >= 0; i--) {
        const w = state.waves[i];
        w.life -= h;
        w.r = lerp(w.targetR, 240, w.life / w.maxLife);
        if (w.life <= 0) state.waves.splice(i, 1);
      }
      for (let i = state.particles.length - 1; i >= 0; i--) {
        const pt = state.particles[i];
        pt.life -= h;
        pt.x += pt.vx * h;
        pt.y += pt.vy * h;
        pt.vx *= Math.max(0, 1 - 3.5 * h);
        pt.vy *= Math.max(0, 1 - 3.5 * h);
        if (pt.life <= 0) state.particles.splice(i, 1);
      }
      for (let i = state.callouts.length - 1; i >= 0; i--) {
        state.callouts[i].life -= h;
        if (state.callouts[i].life <= 0) state.callouts.splice(i, 1);
      }
    }

    // ---- Rendering (Clean NASA Orbital Schematic) ----
    function rr(x, y, w, h, r) {
      c.beginPath();
      c.roundRect(x, y, w, h, r);
    }

    function drawScrapPiece(x, y, rot, kind, r) {
      c.save();
      c.translate(x, y);
      c.rotate(rot);
      if (kind === 'core') {
        // Golden Kapton Foil Telemetry Core
        c.fillStyle = PAL.foil;
        c.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (k / 6) * TAU;
          if (k === 0) c.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        c.closePath();
        c.fill();
        c.strokeStyle = PAL.ink;
        c.lineWidth = 1.8;
        c.stroke();
        c.fillStyle = PAL.ink;
        c.font = `900 10px ${MONO}`;
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText('4T', 0, 0.5);
      } else if (kind === 'dish') {
        // White-silver Satellite Radar Dish
        c.fillStyle = '#ffffff';
        c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill();
        c.strokeStyle = PAL.ink;
        c.lineWidth = 1.8;
        c.stroke();
        c.strokeStyle = PAL.p1;
        c.lineWidth = 1.6;
        c.beginPath(); c.moveTo(-r * 0.5, 0); c.lineTo(r * 0.5, 0); c.moveTo(0, -r * 0.5); c.lineTo(0, r * 0.5); c.stroke();
      } else {
        // Blue Solar Wing Panel
        c.fillStyle = PAL.solar;
        c.fillRect(-r * 1.15, -r * 0.65, r * 2.3, r * 1.3);
        c.strokeStyle = PAL.ink;
        c.lineWidth = 1.5;
        c.strokeRect(-r * 1.15, -r * 0.65, r * 2.3, r * 1.3);
        c.strokeStyle = 'rgba(255,255,255,0.45)';
        c.lineWidth = 1;
        c.beginPath(); c.moveTo(0, -r * 0.65); c.lineTo(0, r * 0.65); c.stroke();
      }
      c.restore();
    }

    function render() {
      c.save();
      c.fillStyle = PAL.bg;
      c.fillRect(0, 0, W, H);
      c.translate(VM.ox, VM.oy);
      c.scale(VM.s, VM.s);

      if (state.shake > 0.1) {
        c.translate(Math.sin(state.time * 73) * state.shake, Math.cos(state.time * 89) * state.shake);
      }

      // Technical NASA drafting grid & concentric orbital guide rings
      c.strokeStyle = PAL.grid;
      c.lineWidth = 1;
      for (let gx = ARENA.x; gx <= ARENA.x + ARENA.w; gx += 40) {
        c.beginPath(); c.moveTo(gx, ARENA.y); c.lineTo(gx, ARENA.y + ARENA.h); c.stroke();
      }
      for (let gy = ARENA.y; gy <= ARENA.y + ARENA.h; gy += 40) {
        c.beginPath(); c.moveTo(ARENA.x, gy); c.lineTo(ARENA.x + ARENA.w, gy); c.stroke();
      }

      const cx = FW * 0.5, cy = ARENA.y + ARENA.h * 0.5;
      c.strokeStyle = PAL.gridBold;
      c.lineWidth = 1.2;
      c.setLineDash([7, 7]);
      for (const rad of [110, 210, 320]) {
        c.beginPath(); c.arc(cx, cy, rad, 0, TAU); c.stroke();
      }
      c.setLineDash([]);
      // Orbital degree tick markers
      for (const a of orbitTicks) {
        c.beginPath();
        c.moveTo(cx + Math.cos(a) * 204, cy + Math.sin(a) * 204);
        c.lineTo(cx + Math.cos(a) * 216, cy + Math.sin(a) * 216);
        c.stroke();
      }

      // Arena blueprint border
      c.strokeStyle = PAL.ink;
      c.lineWidth = 2;
      c.strokeRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);

      // Salvage Docking Bays (Left P1, Right P2)
      for (const bay of BAYS) {
        const col = bay.owner === 1 ? PAL.p1 : PAL.p2;
        const sc = state.ships[bay.owner - 1].score;
        c.fillStyle = bay.owner === 1 ? PAL.p1Soft : PAL.p2Soft;
        c.beginPath(); c.arc(bay.x, bay.y, bay.r, 0, TAU); c.fill();
        c.strokeStyle = col;
        c.lineWidth = 2.8;
        c.setLineDash([10, 6]);
        c.beginPath(); c.arc(bay.x, bay.y, bay.r, state.time * 0.5, state.time * 0.5 + TAU); c.stroke();
        c.setLineDash([]);

        c.fillStyle = PAL.ink;
        c.font = `900 13px ${MONO}`;
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(`BAY-0${bay.owner}`, bay.x, bay.y - 14);
        c.fillStyle = col;
        c.font = `900 22px ${MONO}`;
        c.fillText(`${sc}T`, bay.x, bay.y + 10);
      }

      // Magnetic Tractor Waves
      for (const w of state.waves) {
        c.strokeStyle = w.col;
        c.globalAlpha = clamp(w.life / w.maxLife, 0, 1);
        c.lineWidth = 3;
        c.setLineDash([8, 6]);
        c.beginPath(); c.arc(w.x, w.y, w.r, 0, TAU); c.stroke();
        c.setLineDash([]);
      }
      c.globalAlpha = 1;

      // Floating Debris Field (first 10 smoothed)
      for (let i = 0; i < state.debris.length; i++) {
        const db = state.debris[i];
        const dx = i < 10 ? sm(`dbx${db.id % 10}`, db.x, 18, 220) : db.x;
        const dy = i < 10 ? sm(`dby${db.id % 10}`, db.y, 18, 220) : db.y;
        drawScrapPiece(dx, dy, db.rot, db.kind, db.r);
      }

      // Slingshot Scrap Cannonballs
      for (let i = 0; i < state.balls.length; i++) {
        const b = state.balls[i];
        const bx = i < 4 ? sm(`blx${i}`, b.x, 26, 260) : b.x;
        const by = i < 4 ? sm(`bly${i}`, b.y, 26, 260) : b.y;
        const col = b.owner === 1 ? PAL.p1 : PAL.p2;
        c.fillStyle = 'rgba(29, 43, 58, 0.16)';
        c.beginPath(); c.arc(bx, by, b.r + 5, 0, TAU); c.fill();
        c.fillStyle = col;
        c.beginPath(); c.arc(bx, by, b.r, 0, TAU); c.fill();
        c.strokeStyle = PAL.ink;
        c.lineWidth = 2.5;
        c.stroke();
        c.fillStyle = '#ffffff';
        c.font = `900 11px ${MONO}`;
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(`${b.val}T`, bx, by + 0.5);
      }

      // Orbital Salvage Tugs + Katamari Accreted Scrap Ring (wrapped in smoothNet!)
      for (const s of state.ships) {
        const sx = sm(s.id === 1 ? 's1x' : 's2x', s.x, 18, 220);
        const sy = sm(s.id === 1 ? 's1y' : 's2y', s.y, 18, 220);
        const hr = shipHullRadius(s);

        // Magnetic field ring
        c.strokeStyle = s.color;
        c.globalAlpha = 0.28;
        c.lineWidth = 1.8;
        c.setLineDash([5, 5]);
        c.beginPath(); c.arc(sx, sy, hr + 16, 0, TAU); c.stroke();
        c.setLineDash([]);
        c.globalAlpha = 1;

        // Draw Katamari accreted scrap clustered around hull!
        for (const piece of s.attached) {
          const a = s.heading + piece.ang;
          const px = sx + Math.cos(a) * piece.dist;
          const py = sy + Math.sin(a) * piece.dist;
          drawScrapPiece(px, py, piece.rot + s.heading, piece.kind, piece.r);
        }

        // NASA Tug Spacecraft Capsule
        c.save();
        c.translate(sx, sy);
        c.rotate(s.heading);
        // RCS thruster flame if moving
        if (Math.hypot(s.vx, s.vy) > 45 && s.stunT <= 0) {
          c.fillStyle = PAL.foil;
          c.beginPath();
          c.moveTo(-16, -5);
          c.lineTo(-27 - Math.sin(state.time * 40) * 5, 0);
          c.lineTo(-16, 5);
          c.closePath();
          c.fill();
        }
        // White capsule hull with color stripe
        c.fillStyle = '#ffffff';
        c.beginPath();
        c.moveTo(20, 0);
        c.lineTo(-12, -13);
        c.lineTo(-16, 0);
        c.lineTo(-12, 13);
        c.closePath();
        c.fill();
        c.strokeStyle = s.stunT > 0 ? PAL.alert : PAL.ink;
        c.lineWidth = 2.4;
        c.stroke();

        // Colored cockpit nose band
        c.fillStyle = s.color;
        c.beginPath();
        c.moveTo(20, 0);
        c.lineTo(4, -7);
        c.lineTo(4, 7);
        c.closePath();
        c.fill();
        c.restore();

        // Telemetry tag showing onboard tonnage
        let haulVal = 0;
        for (const p of s.attached) haulVal += p.val;
        c.fillStyle = PAL.ink;
        c.font = `900 11px ${MONO}`;
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(haulVal > 0 ? `P${s.id} [${haulVal}T]` : `P${s.id}`, sx, sy - hr - 12);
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
        c.font = `900 17px ${FONT}`;
        c.textAlign = 'center';
        c.strokeStyle = PAL.bg;
        c.lineWidth = 4;
        c.strokeText(co.text, co.x, co.y - p * 24);
        c.fillStyle = co.col;
        c.fillText(co.text, co.x, co.y - p * 24);
      }
      c.globalAlpha = 1;

      // Top NASA Telemetry Header (leaves top-right clear)
      const s1 = state.ships[0], s2 = state.ships[1];
      c.fillStyle = '#ffffff';
      rr(115, 12, 860, 52, 8);
      c.fill();
      c.strokeStyle = PAL.ink;
      c.lineWidth = 2;
      c.stroke();

      c.textBaseline = 'middle';
      c.font = `900 20px ${MONO}`;
      c.textAlign = 'left'; c.fillStyle = PAL.p1; c.fillText(`P1 ${s1.score}T (附着${s1.attached.length}件)`, 138, 38);
      c.textAlign = 'right'; c.fillStyle = PAL.p2; c.fillText(`(附着${s2.attached.length}件) ${s2.score}T P2`, 952, 38);
      c.textAlign = 'center'; c.fillStyle = PAL.ink; c.font = `900 18px ${FONT}`;
      c.fillText(`🛰 太空垃圾回收大亨 · T-${Math.ceil(state.timeLeft)}s (目标${getTargetScore()}T)`, 545, 38);

      // Bottom control bar
      c.fillStyle = PAL.ink;
      c.fillRect(0, FH - 34, FW, 34);
      c.fillStyle = '#e5edf5';
      c.font = `600 13.5px ${FONT}`;
      c.fillText('P1: WASD失重推进 · F/Space磁力弹射/牵引  ｜  P2: IJKL/方向键推进 · O/Enter磁力弹射/牵引  ｜  吸附太空废料返航入舱(4件+2奖)，弹射重球撞飞对手货舱!', FW * 0.5, FH - 17);

      // Opening quick card
      if (state.cardT > 0) {
        c.globalAlpha = clamp(state.cardT / 0.4, 0, 0.96);
        c.fillStyle = '#ffffff';
        rr(FW * 0.5 - 295, 122, 590, 126, 10);
        c.fill();
        c.strokeStyle = PAL.p1;
        c.lineWidth = 2.5;
        c.stroke();
        c.fillStyle = PAL.ink;
        c.font = `900 20px ${FONT}`;
        c.fillText('🛰 太空垃圾回收大亨 · NASA任务简报', FW * 0.5, 150);
        c.font = `600 15px ${FONT}`;
        c.fillText('① 零重力飞近卫星碎片会自动磁吸滚雪球，运回己方 BAY 回收舱计分！', FW * 0.5, 182);
        c.fillText('② 一次带回 4件以上触发【满载奖金 +2T】，金箔遥测核单件 4T！', FW * 0.5, 208);
        c.fillText('③ 满载时按 F / O 弹射压缩废料球砸击对手，空载时释放磁力牵引波！', FW * 0.5, 232);
        c.globalAlpha = 1;
      }

      // Match over modal
      if (state.phase === 'matchover') {
        const a = clamp(state.overT / 0.35, 0, 1);
        c.fillStyle = `rgba(29, 43, 58, ${0.68 * a})`;
        c.fillRect(0, 0, FW, FH);
        c.save();
        c.globalAlpha = a;
        const cw = 540, ch = 342;
        const cx0 = FW * 0.5 - cw * 0.5, cy0 = FH * 0.5 - ch * 0.5;
        c.fillStyle = '#ffffff';
        rr(cx0, cy0, cw, ch, 14);
        c.fill();
        c.strokeStyle = state.winner === 1 ? PAL.p1 : PAL.p2;
        c.lineWidth = 3.5;
        c.stroke();

        c.fillStyle = state.winner === 1 ? PAL.p1 : PAL.p2;
        c.font = `900 30px ${FONT}`;
        c.fillText(`P${state.winner} 登顶轨道回收巨头!`, FW * 0.5, cy0 + 48);
        c.fillStyle = PAL.ink;
        c.font = `700 17px ${FONT}`;
        c.fillText(`${state.reason}  (${s1.score}T : ${s2.score}T)`, FW * 0.5, cy0 + 84);

        const rows = [
          ['总回收吨位', `${s1.score}T`, `${s2.score}T`],
          ['单趟最大吸附', `${s1.stats.maxHaul}件`, `${s2.stats.maxHaul}件`],
          ['废料球命中', s1.stats.hits, s2.stats.hits],
          ['震落对手废料', `${s1.stats.knocked}件`, `${s2.stats.knocked}件`],
        ];
        rows.forEach((row, idx) => {
          const ry = cy0 + 132 + idx * 31;
          c.font = `700 16px ${FONT}`;
          c.textAlign = 'left'; c.fillStyle = PAL.inkSoft; c.fillText(row[0], cx0 + 74, ry);
          c.textAlign = 'center'; c.fillStyle = PAL.p1; c.fillText(String(row[1]), cx0 + 340, ry);
          c.fillStyle = PAL.p2; c.fillText(String(row[2]), cx0 + 455, ry);
        });

        const bw = 205, bh = 46;
        const bx = FW * 0.5 - bw * 0.5, by = cy0 + ch - 70;
        c.fillStyle = PAL.p1;
        rr(bx, by, bw, bh, 10);
        c.fill();
        c.fillStyle = '#ffffff';
        c.font = `900 20px ${FONT}`;
        c.textAlign = 'center';
        c.fillText('再次出舱', FW * 0.5, by + bh * 0.5 + 1);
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
      if (code === 'KeyF' || code === 'Space') triggerMagnetAction(state.ships[0]);
      else if (code === 'Enter' || code === 'KeyO') triggerMagnetAction(state.ships[1]);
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
