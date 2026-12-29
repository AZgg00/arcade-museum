// p110 - 幽灵船长与灯塔罗盘 (Ghost Ship Compass)
// Visual Style: 深海荧光航海图 (Deep-Sea Bioluminescent Nautical Chart: abyssal indigo, cyan plankton, golden lighthouse cones)
// Palette: ['#05111e', '#0d2d44', '#22f3d8', '#e8c56b', '#fef08a', '#a78bfa', '#ff4d6d']

export default {
  id: 'p110',
  mount(container, ctx) {
    const { clamp, dist, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;

    const LW = 1280;
    const LH = 720;
    const SEA = { x: 88, y: 98, w: 1104, h: 562 };
    const DEFAULT_TARGET = 7;
    const SHIP_SPD = 215;
    const LH_RANGE = 250;
    const LH_ARC = 0.34;

    const PAL = {
      abyss: '#040c16',
      sea: '#071828',
      contour: 'rgba(34, 243, 216, 0.12)',
      rhumb: 'rgba(232, 197, 107, 0.08)',
      cyan: '#22f3d8',
      violet: '#a78bfa',
      gold: '#e8c56b',
      goldBright: '#fef08a',
      flare: '#ff4d6d',
      island: '#183747',
      reef: '#143342',
      reefLit: '#38bdf8',
      white: '#f0fdf4',
    };

    // 6 Rotating Island Lighthouses
    const LH_DEFS = [
      { id: 0, x: 240, y: 215, r: 22, speed: 0.72, startA: 0.4 },
      { id: 1, x: 640, y: 185, r: 22, speed: -0.68, startA: 2.1 },
      { id: 2, x: 1040, y: 215, r: 22, speed: 0.76, startA: 3.7 },
      { id: 3, x: 240, y: 545, r: 22, speed: -0.74, startA: 5.1 },
      { id: 4, x: 640, y: 575, r: 22, speed: 0.70, startA: 1.2 },
      { id: 5, x: 1040, y: 545, r: 22, speed: -0.78, startA: 4.3 },
    ];

    // 10 Submerged Jagged Reefs (mostly veiled in fog until swept by lighthouse beams!)
    const REEFS = [
      { x: 430, y: 240, r: 26 },
      { x: 850, y: 240, r: 26 },
      { x: 430, y: 520, r: 26 },
      { x: 850, y: 520, r: 26 },
      { x: 360, y: 380, r: 28 },
      { x: 920, y: 380, r: 28 },
      { x: 540, y: 325, r: 22 },
      { x: 740, y: 435, r: 22 },
      { x: 540, y: 445, r: 22 },
      { x: 740, y: 315, r: 22 },
    ];

    const PREVENT = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Enter']);
    const held = new Set();
    let rematchRect = { x: 0, y: 0, w: 0, h: 0 };
    let lastHud = '';

    function getTargetScore() {
      const cfg = ctx.getCustomScoreConfig?.();
      return cfg && cfg.targetScore > 0 ? cfg.targetScore : DEFAULT_TARGET;
    }

    function sm(key, val, maxStep = 14, teleportReset = 180) {
      return ctx.smoothNet ? ctx.smoothNet(key, val, maxStep, teleportReset) : val;
    }

    function getTransform() {
      const s = Math.min(W / LW, H / LH);
      return { s, ox: (W - LW * s) * 0.5, oy: (H - LH * s) * 0.5 };
    }

    function sfxCompassGet() {
      ctx.audio.playTone(587, 0.1, 'sine', 0.2, 880);
      ctx.setTimeout(() => ctx.audio.playTone(1174, 0.18, 'triangle', 0.2), 75);
    }
    function sfxFlareLaunch() {
      ctx.audio.playNoise(0.12, 0.16, 1600, 6000);
      ctx.audio.playTone(440, 0.18, 'triangle', 0.18, 920);
    }
    function sfxLureVortex() {
      ctx.audio.playTone(320, 0.28, 'sawtooth', 0.2, 120);
      ctx.audio.playNoise(0.22, 0.24, 300, 2200);
    }
    function sfxReefCrash() {
      ctx.audio.playNoise(0.24, 0.34, 90, 1400);
      ctx.audio.playTone(135, 0.22, 'sawtooth', 0.24, 52);
    }

    let state = null;

    function addCallout(text, x, y, color, dur = 1.3) {
      state.callouts.push({ text, x, y, color, life: dur, max: dur });
      if (state.callouts.length > 10) state.callouts.shift();
    }

    function spawnGlow(x, y, color, count = 16, spd = 150) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = spd * (0.25 + Math.random() * 0.85);
        state.sparks.push({
          x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
          r: 2 + Math.random() * 3.8, color, life: 0.4 + Math.random() * 0.4, max: 0.8,
        });
      }
    }

    function randomSafeSeaPos() {
      for (let t = 0; t < 45; t++) {
        const x = SEA.x + 65 + Math.random() * (SEA.w - 130);
        const y = SEA.y + 65 + Math.random() * (SEA.h - 130);
        let bad = false;
        for (const lh of LH_DEFS) if (dist(x, y, lh.x, lh.y) < 62) { bad = true; break; }
        if (!bad) for (const rf of REEFS) if (dist(x, y, rf.x, rf.y) < 58) { bad = true; break; }
        if (!bad) return { x, y };
      }
      return { x: 640, y: 380 };
    }

    function spawnCompass() {
      const pos = randomSafeSeaPos();
      state.compasses.push({ id: ++state.seq, x: pos.x, y: pos.y, pulse: 0 });
    }

    function makeShip(id, x, y, ang, color) {
      return {
        id, x, y, vx: 0, vy: 0, ang, color,
        score: 0,
        flareCd: 0,
        boostT: 0,
        stunT: 0,
        luredT: 0,
        luredBy: 0,
        wake: [],
        wakeTimer: 0,
        compassesGot: 0,
        reefTraps: 0,
      };
    }

    function resetMatch() {
      held.clear();
      state = {
        seq: 0,
        phase: 'play',
        time: 0,
        winner: 0,
        matchOverT: 0,
        shake: 0,
        lighthouses: LH_DEFS.map((d) => ({ ...d, ang: d.startA })),
        p1: makeShip(1, 165, 380, 0, PAL.cyan),
        p2: makeShip(2, 1115, 380, Math.PI, PAL.violet),
        compasses: [],
        flares: [], // { id, owner, x, y, vx, vy, life }
        sparks: [],
        callouts: [],
      };
      spawnCompass();
      spawnCompass();
      lastHud = '';
      ctx.reportState('playing');
      ctx.reportScore(0);
      updateHud();
    }

    function updateHud() {
      if (!state) return;
      const txt = `P1 ${state.p1.score} : ${state.p2.score} P2 · 黄金罗盘+1 / 诱敌触礁+1 (先得${getTargetScore()}分)`;
      if (txt !== lastHud) {
        lastHud = txt;
        ctx.setHudInfo(txt);
      }
    }

    function awardPoint(ship, pts) {
      if (state.phase !== 'play') return;
      ship.score += pts;
      ctx.reportScore(Math.max(state.p1.score, state.p2.score));
      updateHud();
      if (ship.score >= getTargetScore()) {
        state.phase = 'matchover';
        state.winner = ship.id;
        state.matchOverT = 0;
        ctx.audio.sfx('win', 'default');
        ctx.reportState('won');
      }
    }

    function angleDiff(a, b) {
      let d = a - b;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      return d;
    }

    function isLitByLighthouse(x, y) {
      for (const lh of state.lighthouses) {
        const d = dist(lh.x, lh.y, x, y);
        if (d <= LH_RANGE) {
          const da = Math.abs(angleDiff(Math.atan2(y - lh.y, x - lh.x), lh.ang));
          if (da <= LH_ARC) return true;
        }
      }
      return false;
    }

    function fireDecoyFlare(ship) {
      if (state.phase !== 'play' || ship.flareCd > 0 || ship.stunT > 0) return;
      ship.flareCd = 2.9;
      sfxFlareLaunch();
      const fx = clamp(ship.x + Math.cos(ship.ang) * 32, SEA.x + 28, SEA.x + SEA.w - 28);
      const fy = clamp(ship.y + Math.sin(ship.ang) * 32, SEA.y + 28, SEA.y + SEA.h - 28);
      state.flares.push({
        id: ++state.seq,
        owner: ship.id,
        x: fx,
        y: fy,
        vx: Math.cos(ship.ang) * 235,
        vy: Math.sin(ship.ang) * 235,
        life: 8.5,
      });
      spawnGlow(fx, fy, PAL.flare, 10, 110);
      addCallout('发射假信号弹!', ship.x, ship.y - 26, PAL.flare, 0.9);
    }

    function readDir(pid) {
      let dx = 0;
      let dy = 0;
      if (pid === 1) {
        if (held.has('KeyA')) dx -= 1;
        if (held.has('KeyD')) dx += 1;
        if (held.has('KeyW')) dy -= 1;
        if (held.has('KeyS')) dy += 1;
      } else {
        if (held.has('ArrowLeft') || held.has('KeyJ')) dx -= 1;
        if (held.has('ArrowRight') || held.has('KeyL')) dx += 1;
        if (held.has('ArrowUp') || held.has('KeyI')) dy -= 1;
        if (held.has('ArrowDown') || held.has('KeyK')) dy += 1;
      }
      const len = Math.hypot(dx, dy);
      if (len > 0.01) { dx /= len; dy /= len; }
      return { dx, dy, moving: len > 0.01 };
    }

    function updateShip(ship, dt) {
      if (ship.flareCd > 0) ship.flareCd = Math.max(0, ship.flareCd - dt);
      if (ship.boostT > 0) ship.boostT = Math.max(0, ship.boostT - dt);
      if (ship.luredT > 0) ship.luredT = Math.max(0, ship.luredT - dt);

      if (ship.stunT > 0) {
        ship.stunT = Math.max(0, ship.stunT - dt);
        ship.x += ship.vx * dt;
        ship.y += ship.vy * dt;
        ship.vx *= 0.92;
        ship.vy *= 0.92;
        ship.ang += 6 * dt;
      } else {
        const inp = readDir(ship.id);
        const spd = ship.boostT > 0 ? SHIP_SPD * 1.35 : SHIP_SPD;
        ship.vx = ship.vx * 0.84 + inp.dx * spd * 0.16;
        ship.vy = ship.vy * 0.84 + inp.dy * spd * 0.16;
        ship.x += ship.vx * dt;
        ship.y += ship.vy * dt;
        if (inp.moving) {
          const tgt = Math.atan2(inp.dy, inp.dx);
          ship.ang += angleDiff(tgt, ship.ang) * clamp(dt * 11, 0, 1);
        }
      }

      // Sea bounds
      ship.x = clamp(ship.x, SEA.x + 20, SEA.x + SEA.w - 20);
      ship.y = clamp(ship.y, SEA.y + 20, SEA.y + SEA.h - 20);

      // Lighthouse island soft collision
      for (const lh of state.lighthouses) {
        const d = dist(ship.x, ship.y, lh.x, lh.y);
        const minD = lh.r + 18;
        if (d < minD && d > 0.01) {
          ship.x = lh.x + ((ship.x - lh.x) / d) * minD;
          ship.y = lh.y + ((ship.y - lh.y) / d) * minD;
        }
      }

      // Jagged Reef collision!
      for (const rf of REEFS) {
        const d = dist(ship.x, ship.y, rf.x, rf.y);
        const minD = rf.r + 14;
        if (d < minD && d > 0.01) {
          const nx = (ship.x - rf.x) / d;
          const ny = (ship.y - rf.y) / d;
          ship.x = rf.x + nx * (minD + 4);
          ship.y = rf.y + ny * (minD + 4);
          ship.vx = nx * 240;
          ship.vy = ny * 240;
          if (ship.stunT <= 0) {
            ship.stunT = 1.05;
            sfxReefCrash();
            state.shake = 10;
            spawnGlow(rf.x + nx * rf.r, rf.y + ny * rf.r, PAL.flare, 18, 170);
            if (ship.luredT > 0 && ship.luredBy !== ship.id) {
              const rival = ship.luredBy === 1 ? state.p1 : state.p2;
              rival.reefTraps += 1;
              ship.luredT = 0;
              addCallout(`诱敌触礁! P${rival.id}+1!`, ship.x, ship.y - 28, PAL.goldBright, 1.4);
              awardPoint(rival, 1);
            } else {
              addCallout('触礁失控!', ship.x, ship.y - 26, PAL.flare, 1.0);
            }
          }
        }
      }

      // Bioluminescent wake trail
      ship.wakeTimer += dt;
      if (ship.wakeTimer >= 0.06 && Math.hypot(ship.vx, ship.vy) > 35) {
        ship.wakeTimer = 0;
        ship.wake.push({ x: ship.x, y: ship.y, life: 0.75 });
        if (ship.wake.length > 16) ship.wake.shift();
      }
      for (let i = ship.wake.length - 1; i >= 0; i--) {
        ship.wake[i].life -= dt;
        if (ship.wake[i].life <= 0) ship.wake.splice(i, 1);
      }
    }

    function update(dt) {
      if (!state) return;
      dt = Math.min(0.05, Math.max(0, dt || 0));
      state.time += dt;
      if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 28);

      for (const lh of state.lighthouses) {
        lh.ang += lh.speed * dt;
      }

      for (let i = state.sparks.length - 1; i >= 0; i--) {
        const s = state.sparks[i];
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.vx *= 0.93;
        s.vy *= 0.93;
        s.life -= dt;
        if (s.life <= 0) state.sparks.splice(i, 1);
      }
      for (let i = state.callouts.length - 1; i >= 0; i--) {
        state.callouts[i].y -= 20 * dt;
        state.callouts[i].life -= dt;
        if (state.callouts[i].life <= 0) state.callouts.splice(i, 1);
      }

      if (state.phase !== 'play') {
        state.matchOverT += dt;
        return;
      }

      updateShip(state.p1, dt);
      updateShip(state.p2, dt);

      // Update Decoy Flares
      for (let i = state.flares.length - 1; i >= 0; i--) {
        const fl = state.flares[i];
        fl.life -= dt;
        fl.x = clamp(fl.x + fl.vx * dt, SEA.x + 22, SEA.x + SEA.w - 22);
        fl.y = clamp(fl.y + fl.vy * dt, SEA.y + 22, SEA.y + SEA.h - 22);
        fl.vx *= 0.94;
        fl.vy *= 0.94;
        if (fl.life <= 0) { state.flares.splice(i, 1); continue; }

        const victim = fl.owner === 1 ? state.p2 : state.p1;
        if (dist(fl.x, fl.y, victim.x, victim.y) < 34) {
          // Lured into false flare! Yank victim toward nearest reef!
          state.flares.splice(i, 1);
          sfxLureVortex();
          state.shake = 11;
          let nearReef = REEFS[0];
          let bestD = 9999;
          for (const rf of REEFS) {
            const rd = dist(victim.x, victim.y, rf.x, rf.y);
            if (rd < bestD) { bestD = rd; nearReef = rf; }
          }
          const pullAng = Math.atan2(nearReef.y - victim.y, nearReef.x - victim.x);
          victim.vx = Math.cos(pullAng) * 340;
          victim.vy = Math.sin(pullAng) * 340;
          victim.stunT = 0.82;
          victim.luredT = 2.4;
          victim.luredBy = fl.owner;
          spawnGlow(fl.x, fl.y, PAL.flare, 24, 220);
          addCallout('误入假信号漩涡!', victim.x, victim.y - 28, PAL.flare, 1.3);
        }
      }

      // Golden Compass captures
      for (let i = state.compasses.length - 1; i >= 0; i--) {
        const cp = state.compasses[i];
        cp.pulse += dt * 4;
        let winnerShip = null;
        if (dist(cp.x, cp.y, state.p1.x, state.p1.y) < 34) winnerShip = state.p1;
        else if (dist(cp.x, cp.y, state.p2.x, state.p2.y) < 34) winnerShip = state.p2;
        if (winnerShip) {
          state.compasses.splice(i, 1);
          winnerShip.compassesGot += 1;
          winnerShip.boostT = 1.6;
          sfxCompassGet();
          spawnGlow(cp.x, cp.y, PAL.goldBright, 22, 180);
          addCallout(`P${winnerShip.id} 夺罗盘 +1!`, cp.x, cp.y - 26, PAL.goldBright, 1.1);
          awardPoint(winnerShip, 1);
          if (state.phase === 'play') spawnCompass();
        }
      }
    }

    function rr(x, y, w, h, r) {
      const rad = Math.max(0, Math.min(r, w * 0.5, h * 0.5));
      c.beginPath();
      c.moveTo(x + rad, y);
      c.lineTo(x + w - rad, y);
      c.quadraticCurveTo(x + w, y, x + w, y + rad);
      c.lineTo(x + w, y + h - rad);
      c.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
      c.lineTo(x + rad, y + h);
      c.quadraticCurveTo(x, y + h, x, y + h - rad);
      c.lineTo(x, y + rad);
      c.quadraticCurveTo(x, y, x + rad, y);
      c.closePath();
    }

    function drawNauticalChart() {
      c.fillStyle = PAL.abyss;
      c.fillRect(0, 0, LW, LH);

      // Abyssal chart sea surface
      c.fillStyle = PAL.sea;
      c.fillRect(SEA.x, SEA.y, SEA.w, SEA.h);

      // Antique nautical rhumb lines radiating from center compass rose
      c.save();
      c.beginPath();
      c.rect(SEA.x, SEA.y, SEA.w, SEA.h);
      c.clip();

      c.strokeStyle = PAL.rhumb;
      c.lineWidth = 1;
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        c.beginPath();
        c.moveTo(640, 380);
        c.lineTo(640 + Math.cos(a) * 720, 380 + Math.sin(a) * 720);
        c.stroke();
      }
      c.strokeStyle = PAL.contour;
      for (const r of [110, 220, 340, 480]) {
        c.beginPath();
        c.arc(640, 380, r, 0, Math.PI * 2);
        c.stroke();
      }

      // 6 Rotating Golden Lighthouse Visibility Cones!
      for (const lh of state.lighthouses) {
        const visAng = sm(`lh${lh.id}`, lh.ang, 0.25, 3.0);
        const bg = c.createRadialGradient(lh.x, lh.y, 12, lh.x, lh.y, LH_RANGE);
        bg.addColorStop(0, 'rgba(254, 240, 138, 0.44)');
        bg.addColorStop(0.65, 'rgba(232, 197, 107, 0.18)');
        bg.addColorStop(1, 'rgba(232, 197, 107, 0)');
        c.fillStyle = bg;
        c.beginPath();
        c.moveTo(lh.x, lh.y);
        c.arc(lh.x, lh.y, LH_RANGE, visAng - LH_ARC, visAng + LH_ARC);
        c.closePath();
        c.fill();
      }

      // Submerged Reefs (dim ghostly outlines in fog, bright glowing teal-gold when illuminated by lighthouses!)
      for (const rf of REEFS) {
        const lit = isLitByLighthouse(rf.x, rf.y);
        c.save();
        c.translate(rf.x, rf.y);
        c.fillStyle = lit ? 'rgba(56, 189, 248, 0.35)' : 'rgba(20, 51, 66, 0.28)';
        c.strokeStyle = lit ? PAL.goldBright : 'rgba(34, 243, 216, 0.16)';
        c.lineWidth = lit ? 2.4 : 1.2;
        c.beginPath();
        for (let i = 0; i < 7; i++) {
          const a = (i / 7) * Math.PI * 2;
          const rrRad = rf.r * (i % 2 === 0 ? 1.05 : 0.72);
          if (i === 0) c.moveTo(Math.cos(a) * rrRad, Math.sin(a) * rrRad);
          else c.lineTo(Math.cos(a) * rrRad, Math.sin(a) * rrRad);
        }
        c.closePath();
        c.fill();
        c.stroke();
        if (lit) {
          c.fillStyle = PAL.goldBright;
          c.font = '800 10px monospace';
          c.textAlign = 'center';
          c.fillText('暗礁', 0, 3);
        }
        c.restore();
      }

      // 6 Lighthouse Islands
      for (const lh of state.lighthouses) {
        c.save();
        c.translate(lh.x, lh.y);
        c.fillStyle = PAL.island;
        c.strokeStyle = PAL.gold;
        c.lineWidth = 2;
        c.beginPath();
        c.arc(0, 0, lh.r, 0, Math.PI * 2);
        c.fill();
        c.stroke();
        // Lighthouse lantern crown
        c.fillStyle = PAL.goldBright;
        c.beginPath();
        c.arc(0, 0, 8, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }

      // Golden Compasses
      for (const cp of state.compasses) {
        const p = 0.75 + Math.sin(cp.pulse) * 0.25;
        c.save();
        c.translate(cp.x, cp.y);
        c.strokeStyle = `rgba(254, 240, 138, ${0.45 * p})`;
        c.lineWidth = 2;
        c.beginPath();
        c.arc(0, 0, 22 + Math.sin(cp.pulse) * 5, 0, Math.PI * 2);
        c.stroke();

        c.fillStyle = PAL.gold;
        c.strokeStyle = PAL.goldBright;
        c.lineWidth = 2;
        c.beginPath();
        c.arc(0, 0, 14, 0, Math.PI * 2);
        c.fill();
        c.stroke();
        // 4-point compass star
        c.fillStyle = PAL.abyss;
        c.beginPath();
        c.moveTo(0, -10); c.lineTo(3, -3); c.lineTo(10, 0); c.lineTo(3, 3);
        c.lineTo(0, 10); c.lineTo(-3, 3); c.lineTo(-10, 0); c.lineTo(-3, -3);
        c.closePath();
        c.fill();
        c.restore();
      }

      // False Decoy Flares (mimic golden compasses with subtle crimson shimmer!)
      for (const fl of state.flares) {
        const fx = sm(`fl${fl.id}x`, fl.x, 16, 180);
        const fy = sm(`fl${fl.id}y`, fl.y, 16, 180);
        const lit = isLitByLighthouse(fl.x, fl.y);
        c.save();
        c.translate(fx, fy);
        c.strokeStyle = lit ? PAL.flare : 'rgba(254, 240, 138, 0.48)';
        c.lineWidth = 2;
        c.beginPath();
        c.arc(0, 0, 20 + Math.sin(state.time * 10 + fl.id) * 4, 0, Math.PI * 2);
        c.stroke();

        c.fillStyle = lit ? PAL.flare : PAL.gold;
        c.beginPath();
        c.arc(0, 0, 12, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = PAL.flare;
        c.beginPath();
        c.arc(0, 0, 4.5, 0, Math.PI * 2);
        c.fill();
        if (lit) {
          c.fillStyle = PAL.flare;
          c.font = '900 10px monospace';
          c.textAlign = 'center';
          c.fillText('假弹!', 0, -18);
        }
        c.restore();
      }

      c.restore();

      // Brass nautical chart frame
      c.strokeStyle = PAL.gold;
      c.lineWidth = 3;
      c.strokeRect(SEA.x, SEA.y, SEA.w, SEA.h);
    }

    function drawShip(ship) {
      const sx = sm(`s${ship.id}x`, ship.x, 14, 180);
      const sy = sm(`s${ship.id}y`, ship.y, 14, 180);
      const lit = isLitByLighthouse(ship.x, ship.y);

      // Glowing bioluminescent wake
      for (const wk of ship.wake) {
        c.save();
        c.globalAlpha = clamp(wk.life, 0, 0.45);
        c.fillStyle = ship.color;
        c.beginPath();
        c.arc(wk.x, wk.y, 4 * wk.life, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }

      c.save();
      c.translate(sx, sy);
      c.globalAlpha = lit ? 1.0 : 0.72;
      c.rotate(ship.ang);

      // Spectral galleon hull
      c.fillStyle = ship.stunT > 0 ? PAL.flare : ship.color;
      c.strokeStyle = PAL.white;
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(22, 0);
      c.quadraticCurveTo(6, -13, -18, -9);
      c.lineTo(-14, 0);
      c.lineTo(-18, 9);
      c.quadraticCurveTo(6, 13, 22, 0);
      c.closePath();
      c.fill();
      c.stroke();

      // Billowing translucent ghost sail
      c.fillStyle = 'rgba(240, 253, 244, 0.85)';
      c.beginPath();
      c.ellipse(2, 0, 5, 13, 0, 0, Math.PI * 2);
      c.fill();
      c.restore();

      c.fillStyle = ship.color;
      c.font = '900 12px monospace';
      c.textAlign = 'center';
      c.fillText(ship.stunT > 0 ? '失控!' : `P${ship.id}`, sx, sy - 24);
    }

    function drawHudAndOverlays() {
      rr(88, 50, 280, 38, 10);
      c.fillStyle = 'rgba(34, 243, 216, 0.16)';
      c.fill();
      c.strokeStyle = PAL.cyan;
      c.lineWidth = 2;
      c.stroke();
      c.fillStyle = PAL.white;
      c.font = '900 15px monospace';
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillText(`P1 幽灵船 · ${state.p1.score} / ${getTargetScore()}`, 106, 69);

      rr(LW - 368, 50, 280, 38, 10);
      c.fillStyle = 'rgba(167, 139, 250, 0.18)';
      c.fill();
      c.strokeStyle = PAL.violet;
      c.lineWidth = 2;
      c.stroke();
      c.fillStyle = PAL.white;
      c.textAlign = 'right';
      c.fillText(`${state.p2.score} / ${getTargetScore()} · 幽灵船 P2`, LW - 106, 69);

      rr(LW * 0.5 - 150, 48, 300, 42, 10);
      c.fillStyle = '#0c2336';
      c.fill();
      c.strokeStyle = PAL.gold;
      c.lineWidth = 2;
      c.stroke();
      c.fillStyle = PAL.goldBright;
      c.font = '900 17px "Songti SC", Georgia, serif';
      c.textAlign = 'center';
      c.fillText('幽灵船长与灯塔罗盘', LW * 0.5, 69);

      // Footer
      c.fillStyle = PAL.abyss;
      c.fillRect(0, LH - 44, LW, 44);
      c.fillStyle = PAL.gold;
      c.font = '700 13px "PingFang SC", sans-serif';
      c.textAlign = 'center';
      c.fillText('WASD / IJKL 驶船抢黄金罗盘(+1)  |  灯塔光束照亮海雾暗礁与假弹!  |  F/O 发射假罗盘信号弹，将对手卷向暗礁(+1)!', LW * 0.5, LH - 22);

      if (state.phase === 'matchover') {
        c.fillStyle = 'rgba(4, 12, 22, 0.82)';
        c.fillRect(0, 0, LW, LH);
        const mw = 520;
        const mh = 325;
        const mx = (LW - mw) * 0.5;
        const my = (LH - mh) * 0.5;
        rr(mx, my, mw, mh, 18);
        c.fillStyle = PAL.sea;
        c.fill();
        c.strokeStyle = PAL.gold;
        c.lineWidth = 3.5;
        c.stroke();
        c.fillStyle = state.winner === 1 ? PAL.cyan : PAL.violet;
        c.font = '900 32px "Songti SC", serif';
        c.fillText(`⚓ P${state.winner} 雾海幽灵船王!`, LW * 0.5, my + 70);
        c.fillStyle = PAL.goldBright;
        c.font = '900 34px monospace';
        c.fillText(`${state.p1.score}  :  ${state.p2.score}`, LW * 0.5, my + 122);
        c.fillStyle = PAL.white;
        c.font = '700 15px "PingFang SC", sans-serif';
        c.fillText(`夺取罗盘: P1 ${state.p1.compassesGot}  vs  P2 ${state.p2.compassesGot}`, LW * 0.5, my + 170);
        c.fillText(`假弹诱礁: P1 ${state.p1.reefTraps}  vs  P2 ${state.p2.reefTraps}`, LW * 0.5, my + 202);

        const bw = 240;
        const bh = 46;
        const bx = LW * 0.5 - bw * 0.5;
        const by = my + mh - 66;
        rematchRect = { x: bx, y: by, w: bw, h: bh };
        rr(bx, by, bw, bh, 23);
        c.fillStyle = PAL.gold;
        c.fill();
        c.fillStyle = PAL.abyss;
        c.font = '900 16px "PingFang SC", sans-serif';
        c.fillText('再来一局 (空格 / 回车)', LW * 0.5, by + bh * 0.5 + 1);
      }
    }

    function render() {
      if (!state) return;
      c.fillStyle = PAL.abyss;
      c.fillRect(0, 0, W, H);
      const tf = getTransform();
      c.save();
      c.translate(tf.ox, tf.oy);
      c.scale(tf.s, tf.s);
      if (state.shake > 0.2) {
        c.translate(Math.sin(state.time * 79) * state.shake, Math.cos(state.time * 93) * state.shake);
      }

      drawNauticalChart();
      drawShip(state.p1);
      drawShip(state.p2);

      for (const s of state.sparks) {
        c.save();
        c.globalAlpha = clamp(s.life / s.max, 0, 1);
        c.fillStyle = s.color;
        c.beginPath();
        c.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }
      for (const cl of state.callouts) {
        c.save();
        c.globalAlpha = clamp(cl.life / cl.max, 0, 1);
        c.font = '900 18px "PingFang SC", sans-serif';
        c.textAlign = 'center';
        c.fillStyle = cl.color;
        c.fillText(cl.text, cl.x, cl.y);
        c.restore();
      }

      drawHudAndOverlays();
      c.restore();
    }

    ctx.onKey((e) => {
      if (PREVENT.has(e.code)) e.preventDefault();
      held.add(e.code);
      if (e.repeat || !state) return;
      if (state.phase === 'matchover') {
        if ((e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'KeyF' || e.code === 'KeyO') && state.matchOverT > 0.5) {
          resetMatch();
        }
        return;
      }
      if (e.code === 'KeyF' || e.code === 'Space') fireDecoyFlare(state.p1);
      else if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'KeyO') fireDecoyFlare(state.p2);
    }, 'keydown');

    ctx.onKey((e) => {
      held.delete(e.code);
    }, 'keyup');

    const onPointerDown = (e) => {
      if (!state || state.phase !== 'matchover' || state.matchOverT < 0.4) return;
      const rect = view.canvas.getBoundingClientRect();
      const tf = getTransform();
      const lx = (e.clientX - rect.left - tf.ox) / tf.s;
      const ly = (e.clientY - rect.top - tf.oy) / tf.s;
      const r = rematchRect;
      if (lx >= r.x && lx <= r.x + r.w && ly >= r.y && ly <= r.y + r.h) resetMatch();
    };
    view.canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => view.canvas.removeEventListener('pointerdown', onPointerDown));

    ctx.onResize(() => {
      const sz = view.resize();
      W = sz.w;
      H = sz.h;
    });

    resetMatch();
    ctx.raf((dt) => {
      update(dt);
      render();
    });

    const cleanup = () => {
      held.clear();
    };
    cleanup.destroy = cleanup;
    cleanup.restart = () => resetMatch();
    return cleanup;
  },
};
