// p099 - 杠杆跷跷板塔 (Seesaw Sky Balance)
// Visual Style: Circus carved-wood automaton above sunlit clouds
// Palette: ['#38bdf8', '#fde68a', '#dc2626', '#2563eb']
// Mechanics: Both players balance, sprint & jump atop ONE giant shared sky-seesaw!
// Running shifts lever torque; pressing F/O drops heavy wrought-iron weights onto the beam
// to violently catapult your rival sky-high off the beam while snatching golden sky rings!

export default {
  id: 'p099',
  mount(container, ctx) {
    const { clamp, lerp, createSeededRng, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;
    const TAU = Math.PI * 2;

    const PAL = {
      skyTop: '#2563eb',
      skyMid: '#38bdf8',
      skyBot: '#fef3c7',
      cloud: '#fffdf7',
      wood: '#92400e',
      woodLite: '#d97706',
      woodDark: '#451a03',
      brass: '#f59e0b',
      brassLite: '#fde68a',
      iron: '#334155',
      ironDark: '#0f172a',
      p1: '#dc2626',
      p1Lite: '#fca5a5',
      p2: '#1d4ed8',
      p2Lite: '#93c5fd',
      ring: '#facc15',
      ringGlow: '#fef08a',
      ink: '#1e1b18',
      white: '#ffffff',
    };
    const FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei",system-ui,sans-serif';
    const MONO = 'ui-monospace,"SF Mono",Menlo,Consolas,monospace';

    const AW = 1000;
    const AH = 600;
    const PIVOT_X = 500;
    const PIVOT_Y = 425;
    const BEAM_HALF = 370;
    const BEAM_THICK = 22;
    const MAX_ANGLE = 0.62;
    const PR = 18;
    const GRAVITY = 880;
    const RUN_ACC = 1280;
    const JUMP_VY = -440;
    const WEIGHT_CD = 1.55;
    const DEFAULT_TARGET = 7;

    function getTargetScore() {
      const cfg = ctx.getCustomScoreConfig?.();
      const t = cfg && (cfg.targetScore || cfg.target);
      return t > 0 ? t : DEFAULT_TARGET;
    }

    const sm = (k, v, maxStep = 16, reset = 190) =>
      (ctx.smoothNet ? ctx.smoothNet(k, v, maxStep, reset) : v);

    const decoRng = createSeededRng(99009);
    const clouds = Array.from({ length: 8 }, (_, i) => ({
      x: i * 155 + decoRng() * 60,
      y: 75 + decoRng() * 210,
      r: 32 + decoRng() * 26,
      spd: 8 + decoRng() * 14,
    }));

    const L = { s: 1, ox: 0, oy: 0, top: 56, bottom: 26, ui: 1 };
    function layout() {
      L.ui = clamp(Math.min(W / 1000, H / 680), 0.72, 1.2);
      L.top = Math.round(clamp(H * 0.085, 52, 64));
      L.bottom = Math.round(clamp(H * 0.04, 24, 30));
      const availW = Math.max(120, W - 24);
      const availH = Math.max(100, H - L.top - L.bottom - 12);
      L.s = Math.max(0.1, Math.min(availW / AW, availH / AH));
      L.ox = (W - AW * L.s) * 0.5;
      L.oy = L.top + 6 + (availH - AH * L.s) * 0.5;
    }

    const A = ctx.audio || {};
    const tone = (f, d, t, v, sl) => { try { A.playTone && A.playTone(f, d, t, v, sl); } catch {} };
    const noise = (d, v, hp, lp) => { try { A.playNoise && A.playNoise(d, v, hp, lp); } catch {} };

    function sfxJump() {
      tone(280, 0.12, 'triangle', 0.12, 560);
    }
    function sfxWeightClang() {
      tone(135, 0.24, 'sawtooth', 0.18, 52);
      noise(0.12, 0.2, 180, 2200);
      tone(440, 0.14, 'triangle', 0.1, 210);
    }
    function sfxLaunch() {
      tone(240, 0.28, 'sine', 0.15, 920);
    }
    function sfxRing(high) {
      const notes = high ? [659, 880, 1175, 1568] : [587, 784, 1047];
      notes.forEach((f, i) => ctx.setTimeout(() => tone(f, 0.16, 'triangle', 0.13), i * 55));
    }
    function sfxFallOut() {
      tone(520, 0.36, 'sine', 0.16, 120);
      ctx.setTimeout(() => noise(0.16, 0.14, 120, 1200), 220);
    }
    function sfxVictory() {
      [523, 659, 784, 1047].forEach((f, i) => ctx.setTimeout(() => tone(f, 0.3, 'triangle', 0.15), i * 95));
    }

    const held = new Set();
    let rematchRect = { x: 0, y: 0, w: 0, h: 0 };
    let S = null;

    function readCtrl(id) {
      let mx = 0;
      let jump = false;
      if (id === 1) {
        if (held.has('KeyD')) mx += 1;
        if (held.has('KeyA')) mx -= 1;
        jump = held.has('KeyW');
      } else {
        if (held.has('ArrowRight') || held.has('KeyL')) mx += 1;
        if (held.has('ArrowLeft') || held.has('KeyJ')) mx -= 1;
        jump = held.has('ArrowUp') || held.has('KeyI');
      }
      return { mx, jump };
    }

    function beamSurfaceAt(x, angle) {
      const dx = x - PIVOT_X;
      const cosA = Math.cos(angle);
      const sinA = Math.sin(angle);
      const localS = dx / Math.max(0.4, cosA);
      const y = PIVOT_Y + localS * sinA - (BEAM_THICK * 0.5) / Math.max(0.4, cosA);
      return { y, localS, onBeam: Math.abs(localS) <= BEAM_HALF + 10 };
    }

    function makePlayer(id, x) {
      return {
        id, x, y: PIVOT_Y - 60,
        vx: 0, vy: 0,
        grounded: false,
        jumpLatch: false,
        score: 0,
        weightCd: 0,
        invuln: 0,
        ringsCaught: 0,
        koCount: 0,
        weightsDropped: 0,
      };
    }

    function spawnSkyRing(slot) {
      const high = slot === 1;
      const x = high
        ? 300 + Math.random() * 400
        : (slot === 0 ? 150 + Math.random() * 240 : 610 + Math.random() * 240);
      const y = high ? 85 + Math.random() * 85 : 175 + Math.random() * 115;
      return { slot, x, y, high, bob: Math.random() * TAU };
    }

    function resetMatch() {
      held.clear();
      S = {
        time: 0,
        phase: 'play',
        angle: 0,
        omega: 0,
        shake: 0,
        winner: 0,
        overGuard: 0,
        introCardT: 3.8,
        weightSeq: 0,
        players: [makePlayer(1, PIVOT_X - 180), makePlayer(2, PIVOT_X + 180)],
        weights: [], // { slot, owner, x, y, vy, onBeam, localS, slideV, life, hitBeam }
        rings: [spawnSkyRing(0), spawnSkyRing(1), spawnSkyRing(2)],
        sparks: [],
        callouts: [],
      };
      ctx.reportState('playing');
      ctx.reportScore(0);
      updateHud();
    }

    function updateHud() {
      if (!S) return;
      const [p1, p2] = S.players;
      const deg = Math.round((S.angle * 180) / Math.PI);
      ctx.setHudInfo(`P1 ${p1.score} : ${p2.score} P2 · 倾角${deg > 0 ? '+' : ''}${deg}° (先得${getTargetScore()}分)`);
    }

    function addCallout(text, x, y, color, dur = 1.0, size = 22) {
      S.callouts.push({ text, x: clamp(x, 85, AW - 85), y: clamp(y, 50, AH - 40), color, life: dur, max: dur, size });
      if (S.callouts.length > 10) S.callouts.shift();
    }

    function spawnSparks(x, y, n, color, speed = 260) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * TAU;
        const sp = speed * (0.3 + Math.random() * 0.9);
        S.sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.25 + Math.random() * 0.3, max: 0.55, color, r: 2.5 + Math.random() * 3 });
      }
      if (S.sparks.length > 240) S.sparks.splice(0, S.sparks.length - 240);
    }

    function addScore(p, pts, label, x, y) {
      p.score += pts;
      const col = p.id === 1 ? PAL.p1 : PAL.p2;
      addCallout(label, x, y - 24, col, 1.1, 24);
      ctx.reportScore(Math.max(S.players[0].score, S.players[1].score));
      updateHud();
      if (p.score >= getTargetScore()) {
        S.phase = 'matchover';
        S.winner = p.id;
        S.overGuard = 0.65;
        ctx.reportState('won');
        updateHud();
        sfxVictory();
      }
    }

    function dropWeight(p) {
      if (S.phase !== 'play' || p.weightCd > 0) return;
      p.weightCd = WEIGHT_CD;
      p.weightsDropped += 1;
      const slot = S.weightSeq % 8;
      S.weightSeq += 1;
      // Drop heavy iron weight from 95u above player's horizontal lever arm!
      const dropX = clamp(p.x, PIVOT_X - BEAM_HALF + 32, PIVOT_X + BEAM_HALF - 32);
      const dropY = Math.min(p.y - 55, PIVOT_Y - 135);
      S.weights.push({
        slot,
        owner: p.id,
        x: dropX,
        y: dropY,
        vy: 140,
        onBeam: false,
        localS: 0,
        slideV: 0,
        life: 4.5,
        hitBeam: false,
      });
      if (S.weights.length > 6) S.weights.shift();
      tone(220, 0.12, 'triangle', 0.12, 130);
      addCallout('100T 坠锤!', dropX, dropY - 22, PAL.ink, 0.7, 17);
    }

    function stepPhysics(h) {
      let torque = 0;

      // Iron weights physics & beam torque impulse
      for (const w of S.weights) {
        w.life -= h;
        if (!w.onBeam) {
          w.vy += GRAVITY * 1.15 * h;
          w.y += w.vy * h;
          const surf = beamSurfaceAt(w.x, S.angle);
          if (surf.onBeam && w.y + 15 >= surf.y) {
            w.onBeam = true;
            w.localS = clamp(surf.localS, -BEAM_HALF + 16, BEAM_HALF - 16);
            w.y = surf.y - 15;
            if (!w.hitBeam) {
              w.hitBeam = true;
              // Massive rotational slam impulse proportional to lever arm!
              const slamImpulse = (w.localS / BEAM_HALF) * 2.55;
              S.omega += slamImpulse;
              S.shake = Math.max(S.shake, 9);
              sfxWeightClang();
              spawnSparks(w.x, surf.y, 18, PAL.brassLite, 260);
              // Immediately check if opposite-side grounded player gets catapulted sky-high!
              for (const p of S.players) {
                const pSurf = beamSurfaceAt(p.x, S.angle);
                const beamVelY = pSurf.localS * S.omega * Math.cos(S.angle);
                if (p.grounded && beamVelY < -140) {
                  p.grounded = false;
                  p.vy = Math.min(p.vy, beamVelY * 1.48 - 190);
                  p.vx += Math.sin(S.angle) * 140;
                  sfxLaunch();
                  addCallout('杠杆弹飞!!', p.x, p.y - 34, PAL.ringGlow, 0.9, 24);
                  spawnSparks(p.x, p.y + PR, 16, PAL.white, 240);
                }
              }
            }
          }
        } else {
          // Resting weight slides gradually downhill along tilted beam & applies continuous heavy torque!
          torque += (w.localS / BEAM_HALF) * 2.6;
          w.slideV += Math.sin(S.angle) * 420 * h;
          w.slideV *= Math.exp(-1.4 * h);
          w.localS += w.slideV * h;
          w.x = PIVOT_X + w.localS * Math.cos(S.angle);
          w.y = PIVOT_Y + w.localS * Math.sin(S.angle) - 26;
          if (Math.abs(w.localS) > BEAM_HALF + 8) {
            w.onBeam = false;
            w.vy = 60;
          }
        }
      }
      S.weights = S.weights.filter((w) => w.life > 0 && w.y < AH + 80);

      // Players physics
      for (const p of S.players) {
        p.weightCd = Math.max(0, p.weightCd - h);
        p.invuln = Math.max(0, p.invuln - h);
        const ctrl = readCtrl(p.id);

        if (p.grounded) {
          // Apply player lever torque onto shared seesaw!
          const surf = beamSurfaceAt(p.x, S.angle);
          torque += (surf.localS / BEAM_HALF) * 1.45;
          // Slope gravity + horizontal sprint along beam
          p.vx += (ctrl.mx * RUN_ACC + Math.sin(S.angle) * 480) * h;
          p.vx *= Math.exp(-4.2 * h);
          p.x += p.vx * h;
          const nextSurf = beamSurfaceAt(p.x, S.angle);
          if (!nextSurf.onBeam) {
            p.grounded = false;
            p.vy = nextSurf.localS * S.omega * Math.cos(S.angle);
          } else {
            const beamVy = nextSurf.localS * S.omega * Math.cos(S.angle);
            p.y = nextSurf.y - PR;
            p.vy = beamVy;
            if (ctrl.jump && !p.jumpLatch) {
              p.grounded = false;
              p.jumpLatch = true;
              p.vy = JUMP_VY + Math.min(0, beamVy * 0.75);
              sfxJump();
              spawnSparks(p.x, p.y + PR, 8, PAL.white, 140);
            }
          }
        } else {
          p.vx += ctrl.mx * RUN_ACC * 0.58 * h;
          p.vx *= Math.exp(-1.1 * h);
          p.vy += GRAVITY * h;
          const prevY = p.y;
          p.x += p.vx * h;
          p.y += p.vy * h;

          // Land on beam when descending through surface
          const surf = beamSurfaceAt(p.x, S.angle);
          if (surf.onBeam && p.vy >= 0 && prevY + PR <= surf.y + 22 && p.y + PR >= surf.y) {
            p.y = surf.y - PR;
            // Landing hard also kicks the beam slightly!
            S.omega += (surf.localS / BEAM_HALF) * clamp(p.vy / 720, 0.1, 0.85);
            p.vy = 0;
            p.grounded = true;
          }
        }
        if (!ctrl.jump) p.jumpLatch = false;

        // Soft ceiling & side safety margins (still allows falling off sides/bottom!)
        if (p.y < PR + 10) { p.y = PR + 10; p.vy = Math.abs(p.vy) * 0.35; }
        if (p.x < -30 || p.x > AW + 30 || p.y > AH + 36) {
          // Ring-out catapult into the clouds below!
          const rival = S.players[p.id === 1 ? 1 : 0];
          const fallX = clamp(p.x, 80, AW - 80);
          p.x = p.id === 1 ? PIVOT_X - 150 : PIVOT_X + 150;
          p.y = 85;
          p.vx = 0;
          p.vy = 40;
          p.grounded = false;
          if (p.invuln <= 0) {
            p.invuln = 1.6;
            rival.koCount += 1;
            sfxFallOut();
            S.shake = 10;
            addScore(rival, 1, `坠入云海! P${rival.id} +1`, fallX, AH - 40);
            if (S.phase !== 'play') return;
          }
        }

        // Catch floating Golden Sky Rings!
        for (let i = 0; i < S.rings.length; i++) {
          const rg = S.rings[i];
          if (Math.hypot(p.x - rg.x, p.y - rg.y) < PR + 22) {
            const pts = rg.high ? 2 : 1;
            const rx = rg.x;
            const ry = rg.y;
            const isHigh = rg.high;
            p.ringsCaught += 1;
            S.rings[i] = spawnSkyRing(rg.slot);
            sfxRing(isHigh);
            spawnSparks(rx, ry, 22, PAL.ringGlow, 280);
            addScore(p, pts, isHigh ? '高空金环 +2!' : '金环 +1!', rx, ry);
            if (S.phase !== 'play') return;
            break;
          }
        }
      }

      // Player-player mid-air/beam bump
      const [p1, p2] = S.players;
      const dx = p2.x - p1.x;
      const dy = p2.y - p1.y;
      const d = Math.hypot(dx, dy);
      if (d < PR * 2 && d > 1e-4) {
        const nx = dx / d;
        const ny = dy / d;
        const ov = (PR * 2 - d) * 0.5;
        p1.x -= nx * ov; p2.x += nx * ov;
        const vn = (p1.vx - p2.vx) * nx + (p1.vy - p2.vy) * ny;
        if (vn > 0) {
          p1.vx -= vn * nx * 0.7;
          p2.vx += vn * nx * 0.7;
        }
      }

      // Integrate shared seesaw rotational dynamics (gentle centering spring + damping)
      const springTorque = -S.angle * 1.15;
      S.omega += (torque + springTorque) * h;
      S.omega *= Math.exp(-1.55 * h);
      S.angle += S.omega * h;
      if (S.angle > MAX_ANGLE) { S.angle = MAX_ANGLE; S.omega = Math.min(0, -S.omega * 0.35); }
      if (S.angle < -MAX_ANGLE) { S.angle = -MAX_ANGLE; S.omega = Math.max(0, -S.omega * 0.35); }
    }

    function update(dtRaw) {
      const dt = clamp(dtRaw || 1 / 60, 0.001, 0.05);
      S.time += dt;
      if (S.introCardT > 0) S.introCardT = Math.max(0, S.introCardT - dt);
      S.shake = Math.max(0, S.shake - dt * 32);

      for (const sp of S.sparks) {
        sp.x += sp.vx * dt; sp.y += sp.vy * dt;
        sp.vx *= Math.pow(0.9, dt * 60); sp.vy *= Math.pow(0.9, dt * 60);
        sp.life -= dt;
      }
      S.sparks = S.sparks.filter((p) => p.life > 0);
      for (const co of S.callouts) co.life -= dt;
      S.callouts = S.callouts.filter((co) => co.life > 0);

      if (S.phase === 'matchover') {
        S.overGuard = Math.max(0, S.overGuard - dt);
        return;
      }

      stepPhysics(dt * 0.5);
      if (S.phase === 'play') stepPhysics(dt * 0.5);
    }

    function rr(x, y, w, h, r) {
      const rad = Math.max(0, Math.min(r, w * 0.5, h * 0.5));
      c.beginPath();
      c.moveTo(x + rad, y);
      c.arcTo(x + w, y, x + w, y + h, rad);
      c.arcTo(x + w, y + h, x, y + h, rad);
      c.arcTo(x, y + h, x, y, rad);
      c.arcTo(x, y, x + w, y, rad);
      c.closePath();
    }

    function render() {
      c.fillStyle = PAL.skyTop;
      c.fillRect(0, 0, W, H);

      c.save();
      c.translate(L.ox, L.oy);
      c.scale(L.s, L.s);
      if (S.shake > 0.2) {
        c.translate(Math.sin(S.time * 78.9) * S.shake, Math.cos(S.time * 91.3) * S.shake * 0.7);
      }

      // Golden-hour circus sky gradient
      const skyG = c.createLinearGradient(0, 0, 0, AH);
      skyG.addColorStop(0, PAL.skyTop);
      skyG.addColorStop(0.55, PAL.skyMid);
      skyG.addColorStop(1, PAL.skyBot);
      c.fillStyle = skyG;
      c.fillRect(0, 0, AW, AH);

      // Drifting storybook clouds
      c.fillStyle = PAL.cloud;
      for (const cl of clouds) {
        const cx = ((cl.x + S.time * cl.spd) % (AW + 160)) - 80;
        c.globalAlpha = 0.72;
        c.beginPath();
        c.arc(cx, cl.y, cl.r, 0, TAU);
        c.arc(cx + cl.r * 0.75, cl.y + 6, cl.r * 0.75, 0, TAU);
        c.arc(cx - cl.r * 0.75, cl.y + 8, cl.r * 0.7, 0, TAU);
        c.fill();
      }
      c.globalAlpha = 1;

      // Distant striped circus tower base beneath fulcrum
      c.fillStyle = PAL.woodDark;
      c.beginPath();
      c.moveTo(PIVOT_X - 42, AH);
      c.lineTo(PIVOT_X - 18, PIVOT_Y + 8);
      c.lineTo(PIVOT_X + 18, PIVOT_Y + 8);
      c.lineTo(PIVOT_X + 42, AH);
      c.closePath();
      c.fill();
      c.strokeStyle = PAL.brass;
      c.lineWidth = 3;
      c.stroke();

      // Golden Sky Rings
      for (const rg of S.rings) {
        const bob = Math.sin(S.time * 3.5 + rg.bob) * 5;
        c.save();
        c.translate(rg.x, rg.y + bob);
        c.strokeStyle = rg.high ? PAL.ringGlow : PAL.ring;
        c.lineWidth = rg.high ? 7 : 5;
        c.beginPath(); c.arc(0, 0, rg.high ? 22 : 18, 0, TAU); c.stroke();
        c.strokeStyle = PAL.woodDark;
        c.lineWidth = 1.6;
        c.beginPath(); c.arc(0, 0, rg.high ? 26 : 21, 0, TAU); c.stroke();
        if (rg.high) {
          c.fillStyle = PAL.woodDark;
          c.font = `900 11px ${MONO}`;
          c.textAlign = 'center';
          c.textBaseline = 'middle';
          c.fillText('+2', 0, 0);
        }
        c.restore();
      }

      // Giant Carved-Wood Sky-Seesaw Beam
      const visAng = sm('beamAng', S.angle, 0.14, 1.2);
      c.save();
      c.translate(PIVOT_X, PIVOT_Y);
      c.rotate(visAng);
      // Mahogany timber plank
      c.fillStyle = PAL.wood;
      rr(-BEAM_HALF, -BEAM_THICK * 0.5, BEAM_HALF * 2, BEAM_THICK, 8);
      c.fill();
      c.fillStyle = PAL.woodLite;
      c.fillRect(-BEAM_HALF + 8, -BEAM_THICK * 0.5 + 3, BEAM_HALF * 2 - 16, 6);
      c.strokeStyle = PAL.woodDark;
      c.lineWidth = 3;
      rr(-BEAM_HALF, -BEAM_THICK * 0.5, BEAM_HALF * 2, BEAM_THICK, 8);
      c.stroke();
      // Decorative brass distance rivets & circus stripes
      for (let x = -BEAM_HALF + 40; x <= BEAM_HALF - 40; x += 65) {
        c.fillStyle = PAL.brassLite;
        c.beginPath(); c.arc(x, 0, 3.5, 0, TAU); c.fill();
      }
      // Red/Blue end caps
      c.fillStyle = PAL.p1;
      c.fillRect(-BEAM_HALF, -BEAM_THICK * 0.5, 22, BEAM_THICK);
      c.fillStyle = PAL.p2;
      c.fillRect(BEAM_HALF - 22, -BEAM_THICK * 0.5, 22, BEAM_THICK);
      c.restore();

      // Mechanical brass fulcrum gear hub
      c.fillStyle = PAL.brass;
      c.beginPath(); c.arc(PIVOT_X, PIVOT_Y, 22, 0, TAU); c.fill();
      c.strokeStyle = PAL.woodDark;
      c.lineWidth = 3;
      c.stroke();
      c.fillStyle = PAL.brassLite;
      c.beginPath(); c.arc(PIVOT_X, PIVOT_Y, 8, 0, TAU); c.fill();

      // Wrought-iron 100T Drop Weights
      for (const w of S.weights) {
        const wx = sm(`w${w.slot}x`, w.x, 20, 220);
        const wy = sm(`w${w.slot}y`, w.y, 20, 220);
        c.save();
        c.translate(wx, wy);
        c.fillStyle = PAL.iron;
        c.beginPath();
        c.moveTo(-13, -12); c.lineTo(13, -12); c.lineTo(17, 14); c.lineTo(-17, 14);
        c.closePath();
        c.fill();
        c.strokeStyle = PAL.ironDark;
        c.lineWidth = 2.2;
        c.stroke();
        // Top iron ring handle
        c.strokeStyle = w.owner === 1 ? PAL.p1Lite : PAL.p2Lite;
        c.lineWidth = 3;
        c.beginPath(); c.arc(0, -16, 6, 0, TAU); c.stroke();
        c.fillStyle = PAL.white;
        c.font = `900 9px ${MONO}`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText('100T', 0, 2);
        c.restore();
      }

      // Players (Circus Acrobats)
      for (const p of S.players) {
        const px = sm(p.id === 1 ? 'p1x' : 'p2x', p.x, 18, 190);
        const py = sm(p.id === 1 ? 'p1y' : 'p2y', p.y, 18, 190);
        const col = p.id === 1 ? PAL.p1 : PAL.p2;
        const blink = p.invuln > 0 && Math.floor(S.time * 16) % 2 === 0;
        c.save();
        if (blink) c.globalAlpha = 0.45;
        // Weight cooldown arc
        const frac = 1 - clamp(p.weightCd / WEIGHT_CD, 0, 1);
        c.strokeStyle = p.weightCd <= 0 ? PAL.ironDark : 'rgba(255,255,255,0.4)';
        c.lineWidth = 2.5;
        c.beginPath(); c.arc(px, py, PR + 6, -Math.PI * 0.5, -Math.PI * 0.5 + frac * TAU); c.stroke();

        // Acrobat tunic circle
        c.fillStyle = col;
        c.beginPath(); c.arc(px, py, PR, 0, TAU); c.fill();
        c.strokeStyle = PAL.white;
        c.lineWidth = 2.8;
        c.stroke();
        // Circus jester/acrobat pointed hat
        c.fillStyle = p.id === 1 ? PAL.brassLite : '#7dd3fc';
        c.beginPath();
        c.moveTo(px - 11, py - PR + 4);
        c.lineTo(px, py - PR - 12);
        c.lineTo(px + 11, py - PR + 4);
        c.closePath();
        c.fill();
        c.strokeStyle = PAL.ink;
        c.lineWidth = 1.6;
        c.stroke();
        c.fillStyle = PAL.white;
        c.font = `900 11px ${MONO}`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(`P${p.id}`, px, py + 1);
        c.restore();
      }

      // Arena border frame
      c.strokeStyle = PAL.woodDark;
      c.lineWidth = 5;
      c.strokeRect(-2.5, -2.5, AW + 5, AH + 5);

      // Sparks & Callouts
      for (const sp of S.sparks) {
        c.globalAlpha = clamp(sp.life / sp.max, 0, 1);
        c.fillStyle = sp.color;
        c.beginPath(); c.arc(sp.x, sp.y, sp.r, 0, TAU); c.fill();
      }
      c.globalAlpha = 1;
      for (const co of S.callouts) {
        const k = 1 - co.life / co.max;
        c.globalAlpha = clamp(co.life / Math.min(0.35, co.max), 0, 1);
        c.font = `900 ${co.size}px ${FONT}`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.lineWidth = 4;
        c.strokeStyle = PAL.woodDark;
        c.strokeText(co.text, co.x, co.y - k * 24);
        c.fillStyle = co.color;
        c.fillText(co.text, co.x, co.y - k * 24);
      }
      c.globalAlpha = 1;
      c.restore();

      // HUD
      const u = L.ui;
      const [p1, p2] = S.players;
      const T = getTargetScore();
      const bw = Math.min(480 * u, W - 24);
      const bh = 42 * u;
      const bx = (W - bw) * 0.5;
      const by = 8;
      c.fillStyle = 'rgba(255,253,247,0.94)';
      rr(bx, by, bw, bh, 10);
      c.fill();
      c.strokeStyle = PAL.wood;
      c.lineWidth = 2;
      c.stroke();

      c.textBaseline = 'middle';
      c.font = `900 ${Math.round(16 * u)}px ${FONT}`;
      c.textAlign = 'left';
      c.fillStyle = PAL.p1;
      c.fillText(`P1  ${p1.score}`, bx + 18 * u, by + bh * 0.5);
      c.textAlign = 'right';
      c.fillStyle = PAL.p2;
      c.fillText(`${p2.score}  P2`, bx + bw - 18 * u, by + bh * 0.5);
      c.textAlign = 'center';
      c.fillStyle = PAL.woodDark;
      c.font = `800 ${Math.round(13 * u)}px ${FONT}`;
      c.fillText(`云端马戏跷跷板 · 目标 ${T}分`, W * 0.5, by + bh * 0.5);

      c.fillStyle = PAL.woodDark;
      c.fillRect(0, H - L.bottom, W, L.bottom);
      c.fillStyle = PAL.skyBot;
      c.font = `600 ${Math.round(12 * u)}px ${FONT}`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('P1: A/D跑位 · W跳跃 · F/空格空投铁锤弹飞对手  ｜  P2: J/L或←/→跑位 · I/↑跳跃 · O/回车空投铁锤！', W * 0.5, H - L.bottom * 0.5);

      if (S.introCardT > 0 && S.phase !== 'matchover') {
        c.save();
        c.globalAlpha = clamp(S.introCardT, 0, 1) * 0.94;
        const cw = Math.min(540 * u, W - 30);
        const ch = 84 * u;
        const cx = (W - cw) * 0.5;
        const cy = L.oy + 14;
        c.fillStyle = 'rgba(69,26,3,0.92)';
        rr(cx, cy, cw, ch, 12);
        c.fill();
        c.strokeStyle = PAL.ring;
        c.lineWidth = 2;
        c.stroke();
        c.fillStyle = PAL.ringGlow;
        c.font = `900 ${Math.round(17 * u)}px ${FONT}`;
        c.textAlign = 'center';
        c.fillText('杠杆跷跷板塔 · Seesaw Sky Balance', W * 0.5, cy + 26 * u);
        c.fillStyle = PAL.white;
        c.font = `600 ${Math.round(13 * u)}px ${FONT}`;
        c.fillText('同站一根高空巨型木梁！跑位控杠杆，按 F/O 砸下铁锤把对手弹飞云海或腾空夺取高空金环！', W * 0.5, cy + 56 * u);
        c.restore();
      }

      if (S.phase === 'matchover') {
        c.fillStyle = 'rgba(30,27,24,0.74)';
        c.fillRect(0, 0, W, H);
        const mw = Math.min(460 * u, W - 32);
        const mh = Math.min(320 * u, H - 80);
        const mx = (W - mw) * 0.5;
        const my = (H - mh) * 0.5;
        c.fillStyle = PAL.cloud;
        rr(mx, my, mw, mh, 14);
        c.fill();
        const winCol = S.winner === 1 ? PAL.p1 : PAL.p2;
        c.strokeStyle = PAL.wood;
        c.lineWidth = 3;
        c.stroke();

        c.textAlign = 'center';
        c.fillStyle = PAL.wood;
        c.font = `700 ${Math.round(12 * u)}px ${MONO}`;
        c.fillText('SKY CIRCUS FINALE · 云端杂技终局', W * 0.5, my + 28 * u);
        c.fillStyle = winCol;
        c.font = `900 ${Math.round(30 * u)}px ${FONT}`;
        c.fillText(`P${S.winner} 云端杂技王！`, W * 0.5, my + 68 * u);
        c.fillStyle = PAL.ink;
        c.font = `900 ${Math.round(24 * u)}px ${MONO}`;
        c.fillText(`${p1.score}  :  ${p2.score}`, W * 0.5, my + 108 * u);

        c.font = `600 ${Math.round(13 * u)}px ${FONT}`;
        c.fillStyle = '#57534e';
        c.fillText(`夺取金环: P1 ${p1.ringsCaught}  ｜  P2 ${p2.ringsCaught}`, W * 0.5, my + 148 * u);
        c.fillText(`弹飞出局: P1 ${p1.koCount}  ｜  P2 ${p2.koCount}  ·  空投铁锤: ${p1.weightsDropped}/${p2.weightsDropped}`, W * 0.5, my + 176 * u);

        const rbw = Math.min(240 * u, mw - 40);
        const rbh = 44 * u;
        const rbx = (W - rbw) * 0.5;
        const rby = my + mh - rbh - 22 * u;
        rematchRect = { x: rbx, y: rby, w: rbw, h: rbh };
        c.fillStyle = S.overGuard <= 0 ? winCol : '#94a3b8';
        rr(rbx, rby, rbw, rbh, 10);
        c.fill();
        c.fillStyle = PAL.white;
        c.font = `900 ${Math.round(15 * u)}px ${FONT}`;
        c.fillText('再来一局 (F / 空格 / 回车)', W * 0.5, rby + rbh * 0.5);
      }
    }

    const PREVENT = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Enter']);
    const TRACK = new Set([
      'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyF', 'Space',
      'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Enter', 'NumpadEnter',
      'KeyI', 'KeyJ', 'KeyK', 'KeyL', 'KeyO',
    ]);
    ctx.onKey((e) => {
      if (PREVENT.has(e.code) && e.preventDefault) e.preventDefault();
      if (TRACK.has(e.code)) held.add(e.code);
      if (e.repeat) return;
      if (S.introCardT > 0.3) S.introCardT = 0.3;
      if (S.phase === 'matchover') {
        if (S.overGuard <= 0 && (e.code === 'KeyF' || e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'KeyO')) {
          resetMatch();
        }
        return;
      }
      if (e.code === 'KeyF' || e.code === 'Space') dropWeight(S.players[0]);
      else if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'KeyO') dropWeight(S.players[1]);
    }, 'keydown');

    ctx.onKey((e) => {
      held.delete(e.code);
    }, 'keyup');

    const onPointerDown = (e) => {
      if (S.introCardT > 0.3) S.introCardT = 0.3;
      if (S.phase !== 'matchover' || S.overGuard > 0) return;
      const rect = view.canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      if (px >= rematchRect.x && px <= rematchRect.x + rematchRect.w && py >= rematchRect.y && py <= rematchRect.y + rematchRect.h) {
        resetMatch();
      }
    };
    view.canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => view.canvas.removeEventListener('pointerdown', onPointerDown));

    ctx.onResize(() => {
      const sz = view.resize() || {};
      W = sz.w || W;
      H = sz.h || H;
      layout();
    });

    layout();
    resetMatch();
    ctx.raf((dt) => {
      update(dt);
      render();
    });

    const cleanup = () => {
      held.clear();
      view.canvas.removeEventListener('pointerdown', onPointerDown);
    };
    cleanup.destroy = cleanup;
    cleanup.restart = () => resetMatch();
    return cleanup;
  },
};
