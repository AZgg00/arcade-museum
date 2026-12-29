// p121 - 双人合划激流独木舟 (Twin-Paddle Rapids)
// Visual Style: Ukiyo-e mountain river gorge (浮世绘木刻溪谷)
// Palette: ['#f2e7d0', '#1d4e78', '#c93b2b', '#a86434']
// Core mechanic: Both players share ONE cedar canoe. P1 paddles LEFT (W/S/F), P2 paddles RIGHT (I/K/O or Up/Down/Enter).
// Sync strokes to surge straight with golden wave combo; alternate or back-paddle to carve past boulders & whirlpools.

export default {
  id: 'p121',
  mount(container, ctx) {
    const { clamp, lerp } = ctx.utils;
    const view = ctx.utils.createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;
    const LW = 1280;
    const LH = 720;
    const TAU = Math.PI * 2;
    const FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans SC",sans-serif';
    const font = (px, w = 800) => `${w} ${Math.max(10, Math.round(px))}px ${FONT}`;

    const PAL = {
      paper: '#f2e7d0',
      paperDark: '#e2d1b0',
      ink: '#1a232c',
      riverDeep: '#184266',
      riverMid: '#245d8c',
      riverLight: '#3c7fb0',
      foam: '#fbf5e6',
      vermilion: '#c93b2b',
      gold: '#e0a43b',
      cedar: '#a86434',
      cedarDark: '#6b3a18',
      moss: '#3f6a4b',
      rock: '#4b5560',
      rockLight: '#7b8792',
      p1: '#d94832',
      p2: '#2d82b7',
    };

    const sm = (k, v, ms = 14, rst = 200) => (ctx.smoothNet ? ctx.smoothNet(k, v, ms, rst) : v);

    function getTargetDist() {
      const cfg = ctx.getCustomScoreConfig?.();
      if (cfg && cfg.targetScore > 0) return Math.max(400, Math.round(cfg.targetScore * 10));
      return 1200;
    }

    function rr(g, x, y, w, h, r) {
      const k = Math.min(r, w * 0.5, h * 0.5);
      g.beginPath();
      g.moveTo(x + k, y);
      g.lineTo(x + w - k, y);
      g.quadraticCurveTo(x + w, y, x + w, y + k);
      g.lineTo(x + w, y + h - k);
      g.quadraticCurveTo(x + w, y + h, x + w - k, y + h);
      g.lineTo(x + k, y + h);
      g.quadraticCurveTo(x, y + h, x, y + h - k);
      g.lineTo(x, y + k);
      g.quadraticCurveTo(x, y, x + k, y);
      g.closePath();
    }

    // Deterministic decorative mountain ridges & pines (never uses Math.random)
    const ridges = [];
    for (let i = 0; i < 16; i++) {
      ridges.push({
        side: i % 2 === 0 ? -1 : 1,
        y: i * 160,
        w: 110 + ((i * 37) % 65),
        h: 130 + ((i * 53) % 70),
        treeCount: 2 + (i % 3),
      });
    }

    const held = new Set();
    let rematchRect = { x: 0, y: 0, w: 0, h: 0 };
    let S = null;

    function playSplash(power = 1) {
      ctx.audio.playNoise(0.09 * power, 0.14 * power, 500, 3200);
      ctx.audio.playTone(190 + power * 45, 0.08, 'triangle', 0.12, 110);
    }
    function playSyncChime(combo) {
      const notes = [392, 440, 523.25, 587.33, 659.25, 783.99, 880];
      const f = notes[Math.min(notes.length - 1, Math.max(0, combo - 1))];
      ctx.audio.playTone(f, 0.22, 'triangle', 0.2, f * 1.01);
      ctx.audio.playTone(f * 1.5, 0.18, 'sine', 0.1);
    }
    function playHit() {
      ctx.audio.playNoise(0.2, 0.34, 90, 1200);
      ctx.audio.playTone(125, 0.22, 'sawtooth', 0.22, 52);
    }
    function playLantern() {
      ctx.audio.playTone(659.25, 0.14, 'triangle', 0.2, 987.77);
      ctx.audio.playTone(1046.5, 0.16, 'sine', 0.12);
    }
    function playVictory() {
      [392, 523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        ctx.setTimeout(() => ctx.audio.playTone(f, 0.26, 'triangle', 0.18), i * 95);
      });
    }

    function riverCenterAt(worldDist) {
      return LW * 0.5 + Math.sin(worldDist * 0.0055) * 140 + Math.sin(worldDist * 0.013) * 55;
    }
    function riverHalfWidthAt(worldDist) {
      return 275 + Math.cos(worldDist * 0.009) * 38;
    }

    function addCallout(text, x, y, color, size = 26) {
      S.callouts.push({ text, x, y, color, size, life: 1.05, max: 1.05 });
      if (S.callouts.length > 8) S.callouts.shift();
    }
    function addFoam(x, y, vx, vy, r, life = 0.55) {
      S.particles.push({ kind: 'foam', x, y, vx, vy, r, life, max: life });
      if (S.particles.length > 180) S.particles.shift();
    }
    function addSplinter(x, y, n) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * TAU;
        const spd = 80 + Math.random() * 160;
        S.particles.push({
          kind: 'wood', x, y, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd,
          r: 4 + Math.random() * 5, rot: a, vr: (Math.random() - 0.5) * 10,
          life: 0.45 + Math.random() * 0.35, max: 0.8,
        });
      }
    }

    function populateCourse(targetDist) {
      const obs = [];
      let d = 180;
      let idx = 0;
      while (d < targetDist - 90) {
        const rc = riverCenterAt(d);
        const rw = riverHalfWidthAt(d);
        const roll = Math.random();
        if (roll < 0.54) {
          // River boulder (sometimes a twin gate)
          const off = (Math.random() * 2 - 1) * (rw - 85);
          const rad = 26 + Math.random() * 20;
          obs.push({ kind: 'rock', id: idx++, dist: d, x: rc + off, r: rad, seed: Math.random() * 10 });
          if (Math.random() < 0.32 && d > 320) {
            const side = off > 0 ? -1 : 1;
            const off2 = side * (75 + Math.random() * (rw - 145));
            obs.push({ kind: 'rock', id: idx++, dist: d + 18, x: rc + off2, r: 24 + Math.random() * 14, seed: Math.random() * 10 });
          }
        } else if (roll < 0.78) {
          // Swirling whirlpool
          const off = (Math.random() * 2 - 1) * (rw - 110);
          obs.push({
            kind: 'whirl', id: idx++, dist: d, x: rc + off,
            r: 56 + Math.random() * 16, spinDir: Math.random() < 0.5 ? 1 : -1, phase: Math.random() * TAU,
          });
        } else {
          // Rapid current boost chute
          const off = (Math.random() * 2 - 1) * (rw - 110);
          obs.push({ kind: 'rapid', id: idx++, dist: d, x: rc + off, w: 72, len: 110 });
        }
        // Floating origami river lantern
        if (Math.random() < 0.65) {
          const loff = (Math.random() * 2 - 1) * (rw - 95);
          obs.push({ kind: 'lantern', id: idx++, dist: d + 48, x: rc + loff, r: 18, taken: false, bob: Math.random() * TAU });
        }
        d += 82 + Math.random() * 44;
      }
      return obs;
    }

    function resetMatch() {
      const targetDist = getTargetDist();
      held.clear();
      S = {
        phase: 'play', // 'play' | 'over'
        won: false,
        time: 0,
        timeLeft: 90,
        overT: 0,
        targetDist,
        dist: 0,
        hull: 5,
        maxHull: 5,
        invuln: 0,
        shake: 0,
        score: 0,
        syncCombo: 0,
        maxSync: 0,
        lanterns: 0,
        syncCount: 0,
        canoe: {
          x: riverCenterAt(0),
          y: 500,
          vx: 0,
          speed: 75,
          ang: 0,
          angVel: 0,
          p1Stroke: 0,
          p2Stroke: 0,
          p1Dir: 1,
          p2Dir: 1,
          p1Cd: 0,
          p2Cd: 0,
          p1LastTap: -9,
          p2LastTap: -9,
          surgeT: 0,
          whirlPull: 0,
        },
        obstacles: populateCourse(targetDist),
        particles: [],
        callouts: [],
        bannerT: 2.3,
      };
      ctx.reportState('playing');
      ctx.reportScore(0);
      updateHud();
    }

    function updateHud() {
      if (!S) return;
      const pct = Math.min(100, Math.round((S.dist / S.targetDist) * 100));
      ctx.setHudInfo(`合作 · 航程 ${Math.round(S.dist)}m/${S.targetDist}m (${pct}%) · 船体 ${S.hull}/${S.maxHull} · 连击×${S.syncCombo}`);
    }

    function triggerSyncCheck(who) {
      const b = S.canoe;
      const now = S.time;
      if (who === 1) b.p1LastTap = now;
      else b.p2LastTap = now;
      if (Math.abs(b.p1LastTap - b.p2LastTap) <= 0.24 && b.p1Dir > 0 && b.p2Dir > 0) {
        b.p1LastTap = -9;
        b.p2LastTap = -9;
        S.syncCombo += 1;
        S.syncCount += 1;
        if (S.syncCombo > S.maxSync) S.maxSync = S.syncCombo;
        b.surgeT = 0.85;
        b.speed = Math.min(340, b.speed + 48 + Math.min(40, S.syncCombo * 6));
        b.angVel *= 0.35;
        S.score += 35 + S.syncCombo * 12;
        playSyncChime(S.syncCombo);
        addCallout(S.syncCombo >= 3 ? `合拍疾驰 ×${S.syncCombo}!` : '合拍急进!', b.x, b.y - 65, PAL.gold, 28);
        for (let i = 0; i < 10; i++) {
          addFoam(b.x + (Math.random() - 0.5) * 44, b.y + 38, (Math.random() - 0.5) * 70, 90 + Math.random() * 90, 5 + Math.random() * 5, 0.5);
        }
      }
    }

    function doPowerStroke(who) {
      const b = S.canoe;
      if (who === 1) {
        if (b.p1Cd > 0) return;
        b.p1Cd = 1.3;
        b.p1Stroke = 1;
        b.p1Dir = 1;
        b.speed = Math.min(340, b.speed + 55);
        b.angVel += 1.45;
        playSplash(1.4);
        for (let i = 0; i < 8; i++) addFoam(b.x - 32, b.y + 10, -40 - Math.random() * 50, 80 + Math.random() * 80, 6, 0.55);
        triggerSyncCheck(1);
      } else {
        if (b.p2Cd > 0) return;
        b.p2Cd = 1.3;
        b.p2Stroke = 1;
        b.p2Dir = 1;
        b.speed = Math.min(340, b.speed + 55);
        b.angVel -= 1.45;
        playSplash(1.4);
        for (let i = 0; i < 8; i++) addFoam(b.x + 32, b.y + 10, 40 + Math.random() * 50, 80 + Math.random() * 80, 6, 0.55);
        triggerSyncCheck(2);
      }
    }

    function damageCanoe(reason, px, py) {
      if (S.invuln > 0 || S.phase !== 'play') return;
      S.hull -= 1;
      S.invuln = 1.25;
      S.shake = 12;
      S.syncCombo = 0;
      S.canoe.speed = Math.max(45, S.canoe.speed * 0.45);
      addSplinter(px, py, 14);
      addCallout(reason, px, py - 42, PAL.vermilion, 28);
      playHit();
      if (S.hull <= 0) {
        S.hull = 0;
        finishMatch(false);
      }
      updateHud();
    }

    function finishMatch(won) {
      S.phase = 'over';
      S.won = won;
      S.overT = 0;
      if (won) {
        S.score += Math.round(S.timeLeft * 15) + S.hull * 120;
        playVictory();
        ctx.reportState('won');
      } else {
        ctx.audio.sfx('lose');
        ctx.reportState('gameover');
      }
      ctx.reportScore(Math.round(S.score));
      updateHud();
    }

    function step(h) {
      S.time += h;
      if (S.bannerT > 0) S.bannerT = Math.max(0, S.bannerT - h);
      if (S.shake > 0) S.shake = Math.max(0, S.shake - 28 * h);

      // Update particles & callouts even after game over
      for (let i = S.particles.length - 1; i >= 0; i--) {
        const p = S.particles[i];
        p.life -= h;
        p.x += p.vx * h;
        p.y += p.vy * h;
        if (p.kind === 'wood') p.rot += p.vr * h;
        if (p.life <= 0) S.particles.splice(i, 1);
      }
      for (let i = S.callouts.length - 1; i >= 0; i--) {
        const co = S.callouts[i];
        co.life -= h;
        co.y -= 34 * h;
        if (co.life <= 0) S.callouts.splice(i, 1);
      }

      if (S.phase === 'over') {
        S.overT += h;
        return;
      }

      S.timeLeft -= h;
      if (S.timeLeft <= 0) {
        S.timeLeft = 0;
        finishMatch(false);
        return;
      }
      if (S.invuln > 0) S.invuln = Math.max(0, S.invuln - h);

      const b = S.canoe;
      if (b.p1Cd > 0) b.p1Cd = Math.max(0, b.p1Cd - h);
      if (b.p2Cd > 0) b.p2Cd = Math.max(0, b.p2Cd - h);
      if (b.p1Stroke > 0) b.p1Stroke = Math.max(0, b.p1Stroke - 3.6 * h);
      if (b.p2Stroke > 0) b.p2Stroke = Math.max(0, b.p2Stroke - 3.6 * h);
      if (b.surgeT > 0) b.surgeT = Math.max(0, b.surgeT - h);

      // Read continuous paddling inputs
      const p1Fwd = held.has('KeyW');
      const p1Back = held.has('KeyS');
      const p2Fwd = held.has('ArrowUp') || held.has('KeyI');
      const p2Back = held.has('ArrowDown') || held.has('KeyK');
      const p1Lean = (held.has('KeyD') ? 1 : 0) - (held.has('KeyA') ? 1 : 0);
      const p2Lean = (held.has('ArrowRight') || held.has('KeyL') ? 1 : 0) - (held.has('ArrowLeft') || held.has('KeyJ') ? 1 : 0);

      const fL = (p1Fwd ? 1 : 0) - (p1Back ? 0.75 : 0);
      const fR = (p2Fwd ? 1 : 0) - (p2Back ? 0.75 : 0);

      if (fL !== 0) {
        b.p1Dir = fL > 0 ? 1 : -1;
        b.p1Stroke = Math.max(b.p1Stroke, 0.45 + 0.35 * Math.sin(S.time * 14));
      }
      if (fR !== 0) {
        b.p2Dir = fR > 0 ? 1 : -1;
        b.p2Stroke = Math.max(b.p2Stroke, 0.45 + 0.35 * Math.sin(S.time * 14 + 0.6));
      }

      // Forward thrust + river base current
      const syncBonus = (fL > 0 && fR > 0) ? 1.28 : 1.0;
      const targetSpd = clamp(88 + (fL + fR) * 86 * syncBonus + (b.surgeT > 0 ? 70 : 0), 42, 345);
      b.speed = lerp(b.speed, targetSpd, 3.6 * h);

      // Torque: left paddle turns bow RIGHT (+), right paddle turns bow LEFT (-)
      const torque = (fL - fR) * 3.8 + (p1Lean + p2Lean) * 0.9;
      b.angVel += torque * h;
      b.angVel *= Math.pow(0.14, h);
      b.ang = clamp(b.ang + b.angVel * h, -0.95, 0.95);
      // Gentle water-keel self-righting
      b.ang *= Math.pow(0.65, h);

      // Move horizontally according to heading + slight lean drift
      const lateralSpd = Math.sin(b.ang) * b.speed * 1.45 + (p1Lean + p2Lean) * 34;
      b.vx = lerp(b.vx, lateralSpd, 7 * h);
      b.x += b.vx * h;

      // Advance downstream (distance units: ~0.48m per px scrolled)
      const fwdSpd = Math.cos(b.ang) * b.speed;
      const deltaDist = fwdSpd * h * 0.46;
      S.dist += deltaDist;
      S.score += deltaDist * 0.5;

      // Wake trail foam
      if (Math.random() < 0.45) {
        addFoam(
          b.x - Math.sin(b.ang) * 40 + (Math.random() - 0.5) * 16,
          b.y + Math.cos(b.ang) * 40,
          -b.vx * 0.25 + (Math.random() - 0.5) * 30,
          fwdSpd * 0.85,
          3.5 + Math.random() * 4.5,
          0.48
        );
      }

      // Riverbank collision
      const rc = riverCenterAt(S.dist);
      const rw = riverHalfWidthAt(S.dist);
      const leftBank = rc - rw + 30;
      const rightBank = rc + rw - 30;
      if (b.x < leftBank) {
        b.x = leftBank;
        b.vx = Math.abs(b.vx) * 0.4 + 45;
        b.ang = Math.max(0.15, b.ang);
        damageCanoe('触岸磕碰!', b.x - 16, b.y);
      } else if (b.x > rightBank) {
        b.x = rightBank;
        b.vx = -Math.abs(b.vx) * 0.4 - 45;
        b.ang = Math.min(-0.15, b.ang);
        damageCanoe('触岸磕碰!', b.x + 16, b.y);
      }

      // Obstacles & collectibles (world dist -> screen y: b.y - (obs.dist - S.dist) * 3.1)
      const PIX_PER_M = 3.1;
      b.whirlPull = 0;
      for (let i = 0; i < S.obstacles.length; i++) {
        const o = S.obstacles[i];
        const oy = b.y - (o.dist - S.dist) * PIX_PER_M;
        if (oy < -160 || oy > LH + 160) continue;
        const dx = b.x - o.x;
        const dy = b.y - oy;
        const dd = Math.hypot(dx, dy);

        if (o.kind === 'rock') {
          if (dd < o.r + 24) {
            const nx = dd > 0.01 ? dx / dd : 1;
            b.x += nx * (o.r + 26 - dd);
            b.vx += nx * 160;
            damageCanoe('撞上礁石!', o.x, oy);
          }
        } else if (o.kind === 'whirl') {
          if (dd < o.r + 52) {
            const pull = (1 - dd / (o.r + 52)) * 220;
            const nx = dd > 0.01 ? -dx / dd : 0;
            b.x += nx * pull * h;
            b.angVel += o.spinDir * (pull / 45) * h;
            b.speed = Math.max(46, b.speed - pull * 0.45 * h);
            b.whirlPull = Math.max(b.whirlPull, pull / 220);
          }
        } else if (o.kind === 'rapid') {
          if (Math.abs(dx) < o.w * 0.55 && Math.abs(dy) < o.len * 0.55) {
            b.speed = Math.min(360, b.speed + 220 * h);
            if (Math.random() < 0.35) addFoam(b.x + (Math.random() - 0.5) * 30, b.y + 30, 0, 180, 5, 0.3);
          }
        } else if (o.kind === 'lantern' && !o.taken) {
          if (dd < o.r + 30) {
            o.taken = true;
            S.lanterns += 1;
            S.score += 100 + S.syncCombo * 15;
            if (S.lanterns % 5 === 0 && S.hull < S.maxHull) {
              S.hull += 1;
              addCallout('河灯赐福 · 船体+1!', o.x, oy - 20, PAL.gold, 26);
            } else {
              addCallout('收得河灯 +100', o.x, oy - 20, PAL.gold, 24);
            }
            playLantern();
            for (let k = 0; k < 8; k++) addFoam(o.x, oy, (Math.random() - 0.5) * 140, (Math.random() - 0.5) * 140, 4, 0.45);
          }
        }
      }

      if (S.dist >= S.targetDist) {
        S.dist = S.targetDist;
        finishMatch(true);
        return;
      }

      ctx.reportScore(Math.round(S.score));
      updateHud();
    }

    // ---- Rendering (Ukiyo-e woodblock river gorge) ----
    function drawWaveCurl(x, y, s, alpha) {
      c.save();
      c.translate(x, y);
      c.scale(s, s);
      c.globalAlpha = alpha;
      c.strokeStyle = PAL.foam;
      c.lineWidth = 2.4;
      c.lineCap = 'round';
      c.beginPath();
      c.arc(0, 0, 12, Math.PI * 0.1, Math.PI * 1.35);
      c.stroke();
      c.beginPath();
      c.arc(-8, 6, 7, Math.PI * 0.85, Math.PI * 1.9);
      c.stroke();
      c.restore();
    }

    function drawPine(x, y, s) {
      c.save();
      c.translate(x, y);
      c.scale(s, s);
      c.fillStyle = '#3b2b1d';
      c.fillRect(-3, 0, 6, 18);
      c.fillStyle = '#264637';
      for (let k = 0; k < 3; k++) {
        c.beginPath();
        c.moveTo(0, -26 + k * 9);
        c.lineTo(-18 - k * 3, -6 + k * 9);
        c.lineTo(18 + k * 3, -6 + k * 9);
        c.closePath();
        c.fill();
      }
      c.restore();
    }

    function drawToriiGate(y, rc, rw) {
      const span = rw * 1.75;
      const xL = rc - span * 0.5;
      const xR = rc + span * 0.5;
      c.save();
      // Finish rope & celebratory pennants across water
      c.strokeStyle = PAL.gold;
      c.lineWidth = 4;
      c.setLineDash([12, 8]);
      c.beginPath();
      c.moveTo(xL, y);
      c.lineTo(xR, y);
      c.stroke();
      c.setLineDash([]);
      // Pillars
      c.fillStyle = PAL.vermilion;
      c.fillRect(xL - 10, y - 75, 20, 88);
      c.fillRect(xR - 10, y - 75, 20, 88);
      // Curved lintel
      c.fillStyle = PAL.ink;
      c.fillRect(xL - 28, y - 82, span + 56, 12);
      c.fillStyle = PAL.vermilion;
      c.fillRect(xL - 22, y - 72, span + 44, 14);
      c.fillRect(xL - 10, y - 48, span + 20, 9);
      // Center plaque
      c.fillStyle = PAL.ink;
      c.fillRect(rc - 28, y - 70, 56, 30);
      c.strokeStyle = PAL.gold;
      c.lineWidth = 2;
      c.strokeRect(rc - 26, y - 68, 52, 26);
      c.fillStyle = PAL.gold;
      c.font = font(18, 900);
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('终点', rc, y - 55);
      c.restore();
    }

    function render() {
      const scale = Math.min(W / LW, H / LH);
      const ox = (W - LW * scale) * 0.5;
      const oy = (H - LH * scale) * 0.5;

      c.save();
      c.fillStyle = PAL.paperDark;
      c.fillRect(0, 0, W, H);
      c.translate(ox, oy);
      c.scale(scale, scale);

      // Deterministic shake
      if (S.shake > 0.1) {
        c.translate(Math.sin(S.time * 79) * S.shake, Math.cos(S.time * 97) * S.shake);
      }

      // 1. Rice-paper riverbank base
      c.fillStyle = PAL.paper;
      c.fillRect(0, 0, LW, LH);

      // 2. Flowing Ukiyo-e River Strip
      const PIX_PER_M = 3.1;
      const visDist = sm('dist', S.dist, 16, 180);
      const stepY = 24;
      const leftPts = [];
      const rightPts = [];
      for (let sy = -stepY; sy <= LH + stepY; sy += stepY) {
        const dAtY = visDist + (S.canoe.y - sy) / PIX_PER_M;
        const rc = riverCenterAt(dAtY);
        const rw = riverHalfWidthAt(dAtY);
        leftPts.push({ x: rc - rw, y: sy });
        rightPts.push({ x: rc + rw, y: sy });
      }

      // River fill
      c.beginPath();
      leftPts.forEach((p, i) => (i === 0 ? c.moveTo(p.x, p.y) : c.lineTo(p.x, p.y)));
      for (let i = rightPts.length - 1; i >= 0; i--) c.lineTo(rightPts[i].x, rightPts[i].y);
      c.closePath();
      const rg = c.createLinearGradient(0, 0, LW, 0);
      rg.addColorStop(0, PAL.riverDeep);
      rg.addColorStop(0.5, PAL.riverMid);
      rg.addColorStop(1, PAL.riverDeep);
      c.fillStyle = rg;
      c.fill();

      // Bank outlines (woodblock ink + mossy cliff edge)
      c.lineWidth = 10;
      c.strokeStyle = PAL.moss;
      c.beginPath();
      leftPts.forEach((p, i) => (i === 0 ? c.moveTo(p.x, p.y) : c.lineTo(p.x, p.y)));
      c.stroke();
      c.beginPath();
      rightPts.forEach((p, i) => (i === 0 ? c.moveTo(p.x, p.y) : c.lineTo(p.x, p.y)));
      c.stroke();
      c.lineWidth = 3;
      c.strokeStyle = PAL.ink;
      c.stroke();

      // Scrolling mountain silhouettes & pines on banks
      const scrollPx = visDist * PIX_PER_M;
      for (const r of ridges) {
        const sy = ((r.y + scrollPx) % (LH + 260)) - 130;
        const dAtY = visDist + (S.canoe.y - sy) / PIX_PER_M;
        const rc = riverCenterAt(dAtY);
        const rw = riverHalfWidthAt(dAtY);
        const bx = r.side < 0 ? rc - rw - 42 : rc + rw + 42;
        c.fillStyle = r.side < 0 ? 'rgba(58,91,109,0.22)' : 'rgba(63,106,75,0.22)';
        c.beginPath();
        c.moveTo(bx - r.side * 10, sy + r.h * 0.5);
        c.quadraticCurveTo(bx + r.side * r.w * 0.65, sy - r.h * 0.35, bx + r.side * r.w * 1.4, sy + r.h * 0.5);
        c.closePath();
        c.fill();
        for (let t = 0; t < r.treeCount; t++) {
          drawPine(bx + r.side * (16 + t * 34), sy - 10 + t * 24, 0.8 + (t % 2) * 0.25);
        }
      }

      // Stylized Ukiyo-e flowing current lines inside river
      c.save();
      c.strokeStyle = 'rgba(251,245,230,0.24)';
      c.lineWidth = 2;
      for (let lane = -2; lane <= 2; lane++) {
        c.beginPath();
        for (let sy = 0; sy <= LH; sy += 26) {
          const dAtY = visDist + (S.canoe.y - sy) / PIX_PER_M;
          const x = riverCenterAt(dAtY) + lane * 82 + Math.sin((sy - scrollPx) * 0.03 + lane) * 14;
          if (sy === 0) c.moveTo(x, sy);
          else c.lineTo(x, sy);
        }
        c.stroke();
      }
      for (let i = 0; i < 8; i++) {
        const wy = ((i * 115 + scrollPx * 1.15) % (LH + 80)) - 40;
        const dAtY = visDist + (S.canoe.y - wy) / PIX_PER_M;
        const wx = riverCenterAt(dAtY) + Math.sin(i * 2.7) * 180;
        drawWaveCurl(wx, wy, 0.9, 0.28);
      }
      c.restore();

      // 3. Draw Obstacles & Collectibles
      for (let i = 0; i < S.obstacles.length; i++) {
        const o = S.obstacles[i];
        const oy = S.canoe.y - (o.dist - visDist) * PIX_PER_M;
        if (oy < -140 || oy > LH + 140) continue;

        if (o.kind === 'rapid') {
          c.save();
          c.translate(o.x, oy);
          c.fillStyle = 'rgba(125,211,252,0.22)';
          rr(c, -o.w * 0.5, -o.len * 0.5, o.w, o.len, 18);
          c.fill();
          c.strokeStyle = PAL.foam;
          c.lineWidth = 3;
          for (let k = -1; k <= 1; k++) {
            const cy = ((S.time * 180 + k * 34) % o.len) - o.len * 0.5;
            c.beginPath();
            c.moveTo(-16, cy + 12);
            c.lineTo(0, cy - 6);
            c.lineTo(16, cy + 12);
            c.stroke();
          }
          c.restore();
        } else if (o.kind === 'whirl') {
          c.save();
          c.translate(o.x, oy);
          c.rotate(S.time * 2.6 * o.spinDir + o.phase);
          for (let ring = 0; ring < 3; ring++) {
            const rad = o.r * (0.35 + ring * 0.3);
            c.strokeStyle = ring === 0 ? '#0d263b' : PAL.foam;
            c.globalAlpha = 0.72 - ring * 0.16;
            c.lineWidth = 4 - ring;
            c.beginPath();
            c.arc(0, 0, rad, 0.2 + ring, Math.PI * 1.55 + ring);
            c.stroke();
          }
          c.restore();
        } else if (o.kind === 'rock') {
          c.save();
          c.translate(o.x, oy);
          // Foam collar around boulder
          c.strokeStyle = PAL.foam;
          c.lineWidth = 3.5;
          c.beginPath();
          c.ellipse(0, 4, o.r + 7, o.r * 0.8 + 5, 0, 0, TAU);
          c.stroke();
          // Angular woodblock boulder
          c.fillStyle = PAL.rock;
          c.beginPath();
          for (let k = 0; k < 7; k++) {
            const a = (k / 7) * TAU;
            const rr2 = o.r * (0.82 + 0.22 * Math.sin(k * 2.3 + o.seed));
            const px = Math.cos(a) * rr2;
            const py = Math.sin(a) * rr2 * 0.85;
            if (k === 0) c.moveTo(px, py);
            else c.lineTo(px, py);
          }
          c.closePath();
          c.fill();
          c.strokeStyle = PAL.ink;
          c.lineWidth = 2.5;
          c.stroke();
          // Highlight facet + moss cap
          c.fillStyle = PAL.rockLight;
          c.beginPath();
          c.arc(-o.r * 0.25, -o.r * 0.25, o.r * 0.35, 0, TAU);
          c.fill();
          c.fillStyle = PAL.moss;
          c.beginPath();
          c.arc(o.r * 0.2, -o.r * 0.1, o.r * 0.26, 0, TAU);
          c.fill();
          c.restore();
        } else if (o.kind === 'lantern' && !o.taken) {
          const bob = Math.sin(S.time * 4.2 + o.bob) * 4;
          c.save();
          c.translate(o.x, oy + bob);
          c.fillStyle = 'rgba(255,210,95,0.28)';
          c.beginPath();
          c.arc(0, 0, 26, 0, TAU);
          c.fill();
          c.fillStyle = '#fff3c4';
          c.strokeStyle = PAL.vermilion;
          c.lineWidth = 2.5;
          c.beginPath();
          c.moveTo(0, -16);
          c.lineTo(15, 0);
          c.lineTo(0, 14);
          c.lineTo(-15, 0);
          c.closePath();
          c.fill();
          c.stroke();
          c.fillStyle = PAL.gold;
          c.beginPath();
          c.arc(0, -1, 5, 0, TAU);
          c.fill();
          c.restore();
        }
      }

      // Finish Torii gate when within sight
      const goalY = S.canoe.y - (S.targetDist - visDist) * PIX_PER_M;
      if (goalY > -150 && goalY < LH + 150) {
        drawToriiGate(goalY, riverCenterAt(S.targetDist), riverHalfWidthAt(S.targetDist));
      }

      // 4. Particles
      for (const p of S.particles) {
        const a = clamp(p.life / p.max, 0, 1);
        c.save();
        c.globalAlpha = a;
        if (p.kind === 'foam') {
          c.fillStyle = PAL.foam;
          c.beginPath();
          c.arc(p.x, p.y, p.r * (0.4 + 0.6 * a), 0, TAU);
          c.fill();
        } else {
          c.translate(p.x, p.y);
          c.rotate(p.rot);
          c.fillStyle = PAL.cedar;
          c.fillRect(-p.r, -2, p.r * 2, 4);
        }
        c.restore();
      }

      // 5. Shared Cedar Canoe & Both Paddlers (smoothed for rollback netplay!)
      const b = S.canoe;
      const cx = sm('canoe_x', b.x, 18, 220);
      const ca = sm('canoe_ang', b.ang, 0.25, 1.5);
      c.save();
      c.translate(cx, b.y);
      c.rotate(ca);

      // Sync surge golden aura
      if (b.surgeT > 0) {
        c.strokeStyle = PAL.gold;
        c.lineWidth = 4;
        c.globalAlpha = clamp(b.surgeT, 0, 1);
        c.beginPath();
        c.moveTo(-26, 20);
        c.quadraticCurveTo(0, -76, 26, 20);
        c.stroke();
        c.globalAlpha = 1;
      }

      // Invuln blink
      if (S.invuln > 0 && Math.floor(S.time * 16) % 2 === 0) c.globalAlpha = 0.55;

      // Water shadow
      c.fillStyle = 'rgba(10,25,40,0.36)';
      c.beginPath();
      c.ellipse(5, 8, 20, 56, 0, 0, TAU);
      c.fill();

      // P1 Left Paddle (draws outside left gunwale)
      const p1Sweep = b.p1Stroke * b.p1Dir * 22;
      c.save();
      c.strokeStyle = '#5c3317';
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(-8, -14);
      c.lineTo(-42, -8 + p1Sweep);
      c.stroke();
      c.fillStyle = PAL.p1;
      c.beginPath();
      c.ellipse(-45, -6 + p1Sweep, 11, 5, 0.3, 0, TAU);
      c.fill();
      c.restore();

      // P2 Right Paddle
      const p2Sweep = b.p2Stroke * b.p2Dir * 22;
      c.save();
      c.strokeStyle = '#5c3317';
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(8, 12);
      c.lineTo(42, 18 + p2Sweep);
      c.stroke();
      c.fillStyle = PAL.p2;
      c.beginPath();
      c.ellipse(45, 20 + p2Sweep, 11, 5, -0.3, 0, TAU);
      c.fill();
      c.restore();

      // Canoe hull
      c.fillStyle = PAL.cedar;
      c.strokeStyle = PAL.ink;
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(0, -56);
      c.quadraticCurveTo(22, -24, 19, 10);
      c.quadraticCurveTo(16, 42, 0, 56);
      c.quadraticCurveTo(-16, 42, -19, 10);
      c.quadraticCurveTo(-22, -24, 0, -56);
      c.closePath();
      c.fill();
      c.stroke();

      // Inner cockpit & wood ribs
      c.fillStyle = PAL.cedarDark;
      c.beginPath();
      c.ellipse(0, 0, 12, 38, 0, 0, TAU);
      c.fill();
      c.strokeStyle = PAL.cedar;
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(-13, -6); c.lineTo(13, -6);
      c.moveTo(-13, 18); c.lineTo(13, 18);
      c.stroke();

      // P1 (front-left, vermilion sedge hat)
      c.fillStyle = PAL.p1;
      c.beginPath();
      c.arc(-4, -16, 11, 0, TAU);
      c.fill();
      c.strokeStyle = PAL.paper;
      c.lineWidth = 2;
      c.stroke();
      c.fillStyle = PAL.paper;
      c.font = font(11, 900);
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('1', -4, -15);

      // P2 (rear-right, indigo sedge hat)
      c.fillStyle = PAL.p2;
      c.beginPath();
      c.arc(4, 14, 11, 0, TAU);
      c.fill();
      c.strokeStyle = PAL.paper;
      c.lineWidth = 2;
      c.stroke();
      c.fillStyle = PAL.paper;
      c.fillText('2', 4, 15);

      c.restore();

      // 6. Floating Callouts
      for (const co of S.callouts) {
        const a = clamp(co.life / co.max, 0, 1);
        c.save();
        c.globalAlpha = a;
        c.font = font(co.size, 900);
        c.textAlign = 'center';
        c.lineWidth = 5;
        c.strokeStyle = PAL.paper;
        c.strokeText(co.text, co.x, co.y);
        c.fillStyle = co.color;
        c.fillText(co.text, co.x, co.y);
        c.restore();
      }

      // 7. Woodblock HUD Frame (Top bar & Progress vertical scroll)
      drawHud();

      // Opening banner
      if (S.bannerT > 0) {
        const a = clamp(S.bannerT, 0, 1);
        c.save();
        c.globalAlpha = a;
        c.fillStyle = 'rgba(26,35,44,0.88)';
        rr(c, LW * 0.5 - 310, 118, 620, 92, 12);
        c.fill();
        c.strokeStyle = PAL.gold;
        c.lineWidth = 3;
        c.stroke();
        c.fillStyle = PAL.foam;
        c.font = font(30, 900);
        c.textAlign = 'center';
        c.fillText('双人合划激流独木舟 · 同舟共济', LW * 0.5, 154);
        c.fillStyle = PAL.gold;
        c.font = font(16, 700);
        c.fillText('P1划左桨(W/S+F爆发) · P2划右桨(I/K+O爆发) · 同步划桨触发急进!', LW * 0.5, 188);
        c.restore();
      }

      // Game Over / Victory Scroll Card
      if (S.phase === 'over') drawOverCard();

      c.restore();
    }

    function drawHud() {
      // Top paper scroll strip
      c.fillStyle = 'rgba(242,231,208,0.92)';
      c.fillRect(0, 0, LW, 56);
      c.fillStyle = PAL.ink;
      c.fillRect(0, 54, LW, 3);

      // Hull integrity icons (left)
      c.textAlign = 'left';
      c.textBaseline = 'middle';
      c.fillStyle = PAL.ink;
      c.font = font(17, 900);
      c.fillText('船体:', 20, 28);
      for (let i = 0; i < S.maxHull; i++) {
        c.fillStyle = i < S.hull ? PAL.vermilion : 'rgba(26,35,44,0.18)';
        rr(c, 74 + i * 28, 17, 22, 22, 5);
        c.fill();
      }

      // Center progress bar
      const barW = 360;
      const bx = LW * 0.5 - barW * 0.5;
      const pct = clamp(S.dist / S.targetDist, 0, 1);
      c.fillStyle = 'rgba(26,35,44,0.16)';
      rr(c, bx, 20, barW, 18, 9);
      c.fill();
      c.fillStyle = PAL.riverMid;
      rr(c, bx, 20, Math.max(18, barW * pct), 18, 9);
      c.fill();
      c.strokeStyle = PAL.ink;
      c.lineWidth = 2;
      rr(c, bx, 20, barW, 18, 9);
      c.stroke();
      c.fillStyle = PAL.ink;
      c.font = font(14, 900);
      c.textAlign = 'center';
      c.fillText(`${Math.round(S.dist)}m / ${S.targetDist}m`, LW * 0.5, 11);

      // Right: Time + Sync Combo + Score
      c.textAlign = 'right';
      c.font = font(18, 900);
      c.fillStyle = S.timeLeft < 15 ? PAL.vermilion : PAL.ink;
      c.fillText(`余时 ${Math.ceil(S.timeLeft)}s`, LW - 26, 28);
      c.fillStyle = PAL.gold;
      c.fillText(`合拍 ×${S.syncCombo}`, LW - 148, 28);
      c.fillStyle = PAL.riverDeep;
      c.fillText(`得分 ${Math.round(S.score)}`, LW - 260, 28);

      // Bottom control legend + power-stroke gauges
      c.fillStyle = 'rgba(26,35,44,0.84)';
      c.fillRect(0, LH - 38, LW, 38);
      c.font = font(14, 700);
      c.textAlign = 'left';
      c.fillStyle = '#fca5a5';
      const p1Ready = S.canoe.p1Cd <= 0 ? '就绪!' : `${S.canoe.p1Cd.toFixed(1)}s`;
      c.fillText(`P1 左桨: W进 / S退 / F爆发[${p1Ready}]`, 24, LH - 19);
      c.textAlign = 'right';
      c.fillStyle = '#93c5fd';
      const p2Ready = S.canoe.p2Cd <= 0 ? '就绪!' : `${S.canoe.p2Cd.toFixed(1)}s`;
      c.fillText(`P2 右桨: I(↑)进 / K(↓)退 / O(回车)爆发[${p2Ready}]`, LW - 24, LH - 19);
      c.textAlign = 'center';
      c.fillStyle = PAL.paper;
      c.fillText('左推右转 · 右推左转 · 同划直冲', LW * 0.5, LH - 19);
    }

    function drawOverCard() {
      c.save();
      c.fillStyle = 'rgba(18,26,34,0.68)';
      c.fillRect(0, 0, LW, LH);
      const cw = 540;
      const ch = 360;
      const cx = (LW - cw) * 0.5;
      const cy = (LH - ch) * 0.5;
      c.fillStyle = PAL.paper;
      rr(c, cx, cy, cw, ch, 14);
      c.fill();
      c.strokeStyle = S.won ? PAL.gold : PAL.vermilion;
      c.lineWidth = 6;
      c.stroke();

      c.textAlign = 'center';
      c.fillStyle = S.won ? PAL.riverDeep : PAL.vermilion;
      c.font = font(38, 900);
      c.fillText(S.won ? '破浪抵达鸟居!' : '独木舟倾覆!', LW * 0.5, cy + 68);
      c.fillStyle = PAL.ink;
      c.font = font(18, 700);
      c.fillText(`最终得分: ${Math.round(S.score)}  ·  航程: ${Math.round(S.dist)}/${S.targetDist}m`, LW * 0.5, cy + 126);
      c.fillText(`合拍急进: ${S.syncCount}次 (最高连击 ×${S.maxSync})  ·  收集河灯: ${S.lanterns}盏`, LW * 0.5, cy + 166);
      c.fillText(`剩余船体: ${S.hull}/${S.maxHull}  ·  剩余时间: ${Math.ceil(S.timeLeft)}s`, LW * 0.5, cy + 206);

      const bw = 240;
      const bh = 48;
      const bx = LW * 0.5 - bw * 0.5;
      const by = cy + ch - 82;
      rematchRect = { x: bx, y: by, w: bw, h: bh };
      c.fillStyle = S.overT > 0.5 ? PAL.vermilion : '#9ca3af';
      rr(c, bx, by, bw, bh, 10);
      c.fill();
      c.fillStyle = PAL.foam;
      c.font = font(20, 900);
      c.fillText('再划一局 (F / O)', LW * 0.5, by + bh * 0.5 + 1);
      c.restore();
    }

    // ---- Input ----
    const PREVENT = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Enter']);
    ctx.onKey((e) => {
      if (PREVENT.has(e.code)) e.preventDefault?.();
      held.add(e.code);
      if (e.repeat || !S) return;
      if (S.phase === 'over') {
        if (S.overT > 0.5 && (e.code === 'Space' || e.code === 'KeyF' || e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'KeyO')) {
          resetMatch();
        }
        return;
      }
      if (e.code === 'KeyW') {
        S.canoe.p1Dir = 1;
        S.canoe.p1Stroke = 0.85;
        playSplash(0.8);
        triggerSyncCheck(1);
      } else if (e.code === 'ArrowUp' || e.code === 'KeyI') {
        S.canoe.p2Dir = 1;
        S.canoe.p2Stroke = 0.85;
        playSplash(0.8);
        triggerSyncCheck(2);
      } else if (e.code === 'KeyF' || e.code === 'Space') {
        doPowerStroke(1);
      } else if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'KeyO') {
        doPowerStroke(2);
      }
    }, 'keydown');

    ctx.onKey((e) => {
      held.delete(e.code);
    }, 'keyup');

    const onPointerDown = (e) => {
      if (!S || S.phase !== 'over' || S.overT <= 0.5) return;
      const rect = view.canvas.getBoundingClientRect();
      const scale = Math.min(W / LW, H / LH);
      const ox = (W - LW * scale) * 0.5;
      const oy = (H - LH * scale) * 0.5;
      const px = (e.clientX - rect.left - ox) / scale;
      const py = (e.clientY - rect.top - oy) / scale;
      const r = rematchRect;
      if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) resetMatch();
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
      const clamped = Math.min(0.05, Math.max(0.001, dt));
      const n = clamped > 0.018 ? Math.ceil(clamped / (1 / 60)) : 1;
      const h = clamped / n;
      for (let i = 0; i < n; i++) step(h);
      render();
    });

    const cleanup = () => {
      held.clear();
      S = null;
    };
    cleanup.destroy = cleanup;
    cleanup.restart = () => resetMatch();
    return cleanup;
  },
};
