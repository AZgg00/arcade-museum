// p100 - 万花筒镜像迷阵 (Kaleidoscope Mirror Clash)
// Visual Style: Gothic stained-glass cathedral rose-window kaleidoscope
// Palette: ['#090814', '#f43f5e', '#38bdf8', '#fbbf24', '#a855f7']
// Mechanics: Arena renders live 4-fold mirror symmetry across 2 rotating stained-glass mirror axes!
// Each player projects 3 symmetric mirror reflections. Tap F/O to fire prism shards (hitting a fake
// reflection shatters it and pings the true rival's beacon!); Hold F/O (0.22s) to ROTATE the
// kaleidoscope mirror axes 45° and swap quadrants to baffle your opponent!

export default {
  id: 'p100',
  mount(container, ctx) {
    const { clamp, lerp, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;
    const TAU = Math.PI * 2;

    const PAL = {
      nave: '#090814',
      lead: '#0e0c1d',
      glassA: '#1e1b4b',
      glassB: '#31103f',
      glassC: '#0c2d48',
      gold: '#fbbf24',
      goldBright: '#fef08a',
      p1: '#f43f5e',
      p1Lite: '#fda4af',
      p2: '#38bdf8',
      p2Lite: '#bae6fd',
      amethyst: '#c084fc',
      white: '#f8fafc',
    };
    const FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei",system-ui,sans-serif';
    const MONO = 'ui-monospace,"SF Mono",Menlo,Consolas,monospace';
    const SERIF = 'Georgia,"Songti SC",serif';

    const AW = 1000;
    const AH = 600;
    const CX = 500;
    const CY = 300;
    const ARENA_R = 266;
    const PR = 16;
    const MOVE_SPEED = 255;
    const SHARD_SPEED = 510;
    const SHARD_CD = 0.42;
    const SHIFT_HOLD = 0.22;
    const SHIFT_CD = 2.0;
    const DEFAULT_TARGET = 5;

    function getTargetScore() {
      const cfg = ctx.getCustomScoreConfig?.();
      const t = cfg && (cfg.targetScore || cfg.target);
      return t > 0 ? t : DEFAULT_TARGET;
    }

    const sm = (k, v, maxStep = 15, reset = 180) =>
      (ctx.smoothNet ? ctx.smoothNet(k, v, maxStep, reset) : v);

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

    function sfxPrismShot(owner) {
      const f = owner === 1 ? 880 : 740;
      tone(f, 0.1, 'triangle', 0.13, f * 1.45);
      tone(f * 1.5, 0.07, 'sine', 0.07);
    }
    function sfxDecoyShatter() {
      tone(1480, 0.14, 'sine', 0.14, 2240);
      noise(0.08, 0.14, 2200, 8800);
    }
    function sfxAxisShift() {
      [440, 554, 659, 880].forEach((f, i) => ctx.setTimeout(() => tone(f, 0.18, 'sine', 0.1), i * 40));
      noise(0.14, 0.08, 1200, 5600);
    }
    function sfxTrueShatter() {
      tone(220, 0.36, 'sawtooth', 0.16, 65);
      noise(0.24, 0.24, 800, 7200);
      [523, 659, 784, 1047].forEach((f, i) => ctx.setTimeout(() => tone(f, 0.22, 'triangle', 0.14), i * 65));
    }
    function sfxVictory() {
      [523, 659, 784, 1047, 1319].forEach((f, i) => ctx.setTimeout(() => tone(f, 0.32, 'triangle', 0.15), i * 95));
    }

    const held = new Set();
    let rematchRect = { x: 0, y: 0, w: 0, h: 0 };
    let S = null;

    function readMove(id) {
      let x = 0;
      let y = 0;
      if (id === 1) {
        if (held.has('KeyD')) x += 1;
        if (held.has('KeyA')) x -= 1;
        if (held.has('KeyS')) y += 1;
        if (held.has('KeyW')) y -= 1;
      } else {
        if (held.has('ArrowRight') || held.has('KeyL')) x += 1;
        if (held.has('ArrowLeft') || held.has('KeyJ')) x -= 1;
        if (held.has('ArrowDown') || held.has('KeyK')) y += 1;
        if (held.has('ArrowUp') || held.has('KeyI')) y -= 1;
      }
      if (x && y) { x *= Math.SQRT1_2; y *= Math.SQRT1_2; }
      return { x, y };
    }

    function isActHeld(id) {
      return id === 1
        ? (held.has('KeyF') || held.has('Space'))
        : (held.has('Enter') || held.has('NumpadEnter') || held.has('KeyO'));
    }

    // 4-fold kaleidoscope reflection transforms relative to center (CX, CY) & mirror axis angle `ax`
    function mirrorImages(x, y, fx, fy, ax) {
      const dx = x - CX;
      const dy = y - CY;
      const ca = Math.cos(ax);
      const sa = Math.sin(ax);
      // Local coordinates along mirror axes
      const lx = dx * ca + dy * sa;
      const ly = -dx * sa + dy * ca;
      const lfx = fx * ca + fy * sa;
      const lfy = -fx * sa + fy * ca;
      const signs = [
        [1, 1, true],
        [-1, 1, false],
        [1, -1, false],
        [-1, -1, false],
      ];
      return signs.map(([sx, sy, isReal], idx) => {
        const rx = lx * sx;
        const ry = ly * sy;
        const rfx = lfx * sx;
        const rfy = lfy * sy;
        return {
          idx,
          isReal,
          x: CX + rx * ca - ry * sa,
          y: CY + rx * sa + ry * ca,
          fx: rfx * ca - rfy * sa,
          fy: rfx * sa + rfy * ca,
        };
      });
    }

    function makePlayer(id, x, y, fx) {
      return {
        id, x, y, vx: 0, vy: 0, fx, fy: 0,
        score: 0,
        cd: 0,
        shiftCd: 0,
        holdT: 0,
        holding: false,
        shiftedOnHold: false,
        alive: true,
        revealT: 0, // spikes when rival shatters one of your decoys
        decoyDown: [0, 0, 0, 0], // temporary break timer on decoy index 1..3
        trueKills: 0,
        decoysShattered: 0,
        shifts: 0,
        trail: [],
      };
    }

    function resetRound() {
      const [p1, p2] = S.players;
      p1.x = CX - 145; p1.y = CY - 95; p1.vx = 0; p1.vy = 0; p1.fx = 1; p1.fy = 0;
      p2.x = CX + 145; p2.y = CY + 95; p2.vx = 0; p2.vy = 0; p2.fx = -1; p2.fy = 0;
      for (const p of S.players) {
        p.alive = true;
        p.cd = 0.25;
        p.shiftCd = 0;
        p.holdT = 0;
        p.holding = false;
        p.shiftedOnHold = false;
        p.revealT = 0.8;
        p.decoyDown = [0, 0, 0, 0];
        p.trail = [];
      }
      S.shards = [];
      S.axisTarget = 0;
      S.axisAngle = 0;
      S.phase = 'intro';
      S.phaseT = 0.65;
      S.winnerBanner = null;
      updateHud();
    }

    function resetMatch() {
      held.clear();
      S = {
        time: 0,
        round: 1,
        phase: 'intro',
        phaseT: 0.7,
        axisAngle: 0,
        axisTarget: 0,
        shiftFlash: 0,
        hitStop: 0,
        shake: 0,
        winner: 0,
        overGuard: 0,
        introCardT: 3.8,
        shardSeq: 0,
        players: [makePlayer(1, CX - 145, CY - 95, 1), makePlayer(2, CX + 145, CY + 95, -1)],
        shards: [],
        rings: [],
        sparks: [],
        callouts: [],
        winnerBanner: null,
      };
      resetRound();
      ctx.reportState('playing');
      ctx.reportScore(0);
      updateHud();
    }

    function updateHud() {
      if (!S) return;
      const [p1, p2] = S.players;
      ctx.setHudInfo(`P1 ${p1.score} : ${p2.score} P2 · 第${S.round}轮 · 识破真身 (先得${getTargetScore()}分)`);
    }

    function addCallout(text, x, y, color, dur = 1.0, size = 22) {
      S.callouts.push({ text, x: clamp(x, 120, AW - 120), y: clamp(y, 50, AH - 40), color, life: dur, max: dur, size });
      if (S.callouts.length > 10) S.callouts.shift();
    }

    function spawnSparks(x, y, n, color, speed = 260) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * TAU;
        const sp = speed * (0.3 + Math.random() * 0.9);
        S.sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.24 + Math.random() * 0.3, max: 0.54, color, r: 2.5 + Math.random() * 3.5 });
      }
      if (S.sparks.length > 260) S.sparks.splice(0, S.sparks.length - 260);
    }

    function spawnRing(x, y, r0, r1, color, dur = 0.4, lw = 3.5) {
      S.rings.push({ x, y, r0, r1, color, life: dur, max: dur, lw });
      if (S.rings.length > 36) S.rings.shift();
    }

    function firePrismShard(p) {
      if (p.cd > 0 || !p.alive) return;
      p.cd = SHARD_CD;
      p.revealT = Math.max(p.revealT, 0.25); // firing gives a brief optical shimmer tell
      const slot = S.shardSeq % 20;
      S.shardSeq += 1;
      const sx = p.x + p.fx * (PR + 8);
      const sy = p.y + p.fy * (PR + 8);
      S.shards.push({
        slot,
        owner: p.id,
        x: sx,
        y: sy,
        vx: p.fx * SHARD_SPEED,
        vy: p.fy * SHARD_SPEED,
        bounces: 2,
        life: 3.2,
      });
      if (S.shards.length > 18) S.shards.shift();
      sfxPrismShot(p.id);
      spawnSparks(sx, sy, 6, p.id === 1 ? PAL.p1 : PAL.p2, 160);
    }

    function triggerKaleidoscopeShift(p) {
      if (!p.alive || p.shiftCd > 0) return;
      p.shiftCd = SHIFT_CD;
      p.shifts += 1;
      S.axisTarget += Math.PI * 0.25; // 45-degree kaleidoscope twist!
      S.shiftFlash = 1.0;

      // Seamlessly swap player's true body into one of their mirror reflection positions!
      const imgs = mirrorImages(p.x, p.y, p.fx, p.fy, S.axisAngle);
      const pick = imgs[1 + Math.floor(Math.random() * 3)];
      p.x = pick.x;
      p.y = pick.y;
      p.fx = pick.fx;
      p.fy = pick.fy;
      p.decoyDown = [0, 0, 0, 0]; // restore all mirror reflections!
      p.trail = [];

      const col = p.id === 1 ? PAL.p1 : PAL.p2;
      sfxAxisShift();
      S.shake = 7;
      spawnRing(CX, CY, 24, ARENA_R, col, 0.45, 4);
      addCallout(`P${p.id} 万花筒转镜!`, CX, CY - 45, PAL.goldBright, 0.9, 24);
    }

    function shatterTruePlayer(victim, attacker) {
      if (!victim.alive || S.phase !== 'play') return;
      victim.alive = false;
      attacker.score += 1;
      attacker.trueKills += 1;
      const col = attacker.id === 1 ? PAL.p1 : PAL.p2;
      sfxTrueShatter();
      S.hitStop = 0.11;
      S.shake = 14;
      spawnSparks(victim.x, victim.y, 38, col, 380);
      spawnSparks(victim.x, victim.y, 20, PAL.goldBright, 300);
      spawnRing(victim.x, victim.y, 10, 145, PAL.goldBright, 0.5, 5);
      addCallout('识破真身!!', victim.x, victim.y - 36, PAL.goldBright, 1.3, 30);

      S.phase = 'roundEnd';
      S.phaseT = 1.45;
      S.winnerBanner = {
        title: `P${attacker.id} 击碎真身！`,
        sub: `当前比分 ${S.players[0].score} : ${S.players[1].score}`,
        color: col,
      };
      ctx.reportScore(Math.max(S.players[0].score, S.players[1].score));
      updateHud();
    }

    function update(dtRaw) {
      const dt = clamp(dtRaw || 1 / 60, 0.001, 0.05);
      S.time += dt;
      if (S.introCardT > 0) S.introCardT = Math.max(0, S.introCardT - dt);
      S.shake = Math.max(0, S.shake - dt * 34);
      S.shiftFlash = Math.max(0, S.shiftFlash - dt * 2.4);
      S.axisAngle = lerp(S.axisAngle, S.axisTarget, clamp(dt * 9, 0, 1));

      for (const sp of S.sparks) {
        sp.x += sp.vx * dt; sp.y += sp.vy * dt;
        sp.vx *= Math.pow(0.9, dt * 60); sp.vy *= Math.pow(0.9, dt * 60);
        sp.life -= dt;
      }
      S.sparks = S.sparks.filter((p) => p.life > 0);
      for (const r of S.rings) r.life -= dt;
      S.rings = S.rings.filter((r) => r.life > 0);
      for (const co of S.callouts) co.life -= dt;
      S.callouts = S.callouts.filter((co) => co.life > 0);

      if (S.hitStop > 0) {
        S.hitStop -= dt;
        return;
      }
      if (S.phase === 'matchover') {
        S.overGuard = Math.max(0, S.overGuard - dt);
        return;
      }
      if (S.phase === 'intro') {
        S.phaseT -= dt;
        if (S.phaseT <= 0) {
          S.phase = 'play';
          tone(880, 0.12, 'triangle', 0.12, 1320);
        }
        return;
      }
      if (S.phase === 'roundEnd') {
        S.phaseT -= dt;
        if (S.phaseT <= 0) {
          const T = getTargetScore();
          if (S.players[0].score >= T || S.players[1].score >= T) {
            S.phase = 'matchover';
            S.winner = S.players[0].score >= S.players[1].score ? 1 : 2;
            S.overGuard = 0.65;
            ctx.reportState('won');
            updateHud();
            sfxVictory();
          } else {
            S.round += 1;
            resetRound();
          }
        }
        return;
      }

      // Players
      for (const p of S.players) {
        if (!p.alive) continue;
        p.cd = Math.max(0, p.cd - dt);
        p.shiftCd = Math.max(0, p.shiftCd - dt);
        p.revealT = Math.max(0, p.revealT - dt);
        for (let k = 1; k < 4; k++) p.decoyDown[k] = Math.max(0, p.decoyDown[k] - dt);

        const mv = readMove(p.id);
        if (mv.x || mv.y) {
          p.fx = mv.x;
          p.fy = mv.y;
        }
        p.vx = lerp(p.vx, mv.x * MOVE_SPEED, clamp(dt * 13, 0, 1));
        p.vy = lerp(p.vy, mv.y * MOVE_SPEED, clamp(dt * 13, 0, 1));
        p.x += p.vx * dt;
        p.y += p.vy * dt;

        // Keep inside circular stained-glass rose window & slightly outside center hub
        const dx = p.x - CX;
        const dy = p.y - CY;
        const d = Math.hypot(dx, dy);
        const maxD = ARENA_R - PR - 4;
        if (d > maxD && d > 1e-4) {
          p.x = CX + (dx / d) * maxD;
          p.y = CY + (dy / d) * maxD;
        } else if (d < 34 && d > 1e-4) {
          p.x = CX + (dx / d) * 34;
          p.y = CY + (dy / d) * 34;
        }

        // Subtle optical chromatic trail ONLY on the true body when moving briskly
        if (Math.hypot(p.vx, p.vy) > 130) {
          p.trail.push({ x: p.x, y: p.y });
          if (p.trail.length > 7) p.trail.shift();
        } else if (p.trail.length > 0) {
          p.trail.shift();
        }

        // Tap = Fire Prism Shard, Hold 0.22s = Kaleidoscope Shift!
        const actDown = isActHeld(p.id);
        if (actDown) {
          if (!p.holding) {
            p.holding = true;
            p.holdT = 0;
            p.shiftedOnHold = false;
          } else {
            p.holdT += dt;
            if (!p.shiftedOnHold && p.holdT >= SHIFT_HOLD) {
              p.shiftedOnHold = true;
              if (p.shiftCd <= 0) triggerKaleidoscopeShift(p);
              else firePrismShard(p);
            }
          }
        } else if (p.holding) {
          if (!p.shiftedOnHold) firePrismShard(p);
          p.holding = false;
          p.holdT = 0;
          p.shiftedOnHold = false;
        }
      }

      // Prism shards
      for (const sh of S.shards) {
        sh.life -= dt;
        const attacker = S.players[sh.owner - 1];
        const enemy = S.players[sh.owner === 1 ? 1 : 0];
        const enemyImgs = mirrorImages(enemy.x, enemy.y, enemy.fx, enemy.fy, S.axisAngle);

        for (let sub = 0; sub < 2 && sh.life > 0 && S.phase === 'play'; sub++) {
          sh.x += sh.vx * dt * 0.5;
          sh.y += sh.vy * dt * 0.5;

          // Reflect off outer rose-window rim
          const dx = sh.x - CX;
          const dy = sh.y - CY;
          const d = Math.hypot(dx, dy);
          if (d > ARENA_R - 7 && d > 1e-4) {
            if (sh.bounces > 0) {
              sh.bounces -= 1;
              const nx = dx / d;
              const ny = dy / d;
              sh.x = CX + nx * (ARENA_R - 8);
              sh.y = CY + ny * (ARENA_R - 8);
              const vn = sh.vx * nx + sh.vy * ny;
              sh.vx -= 2 * vn * nx;
              sh.vy -= 2 * vn * ny;
              tone(1240, 0.04, 'sine', 0.07, 900);
              spawnSparks(sh.x, sh.y, 6, PAL.goldBright, 150);
            } else {
              sh.life = 0;
              break;
            }
          }

          // Check hit against enemy's TRUE body first, then enemy's 3 mirror reflections!
          if (enemy.alive) {
            if (Math.hypot(sh.x - enemy.x, sh.y - enemy.y) < PR + 8) {
              sh.life = 0;
              shatterTruePlayer(enemy, attacker);
              break;
            }
            for (let k = 1; k < 4; k++) {
              if (enemy.decoyDown[k] > 0) continue;
              const im = enemyImgs[k];
              if (Math.hypot(sh.x - im.x, sh.y - im.y) < PR + 7) {
                sh.life = 0;
                enemy.decoyDown[k] = 2.1;
                enemy.revealT = Math.max(enemy.revealT, 0.95);
                attacker.decoysShattered += 1;
                sfxDecoyShatter();
                spawnSparks(im.x, im.y, 18, enemy.id === 1 ? PAL.p1Lite : PAL.p2Lite, 240);
                spawnRing(enemy.x, enemy.y, 8, 52, PAL.goldBright, 0.45, 3);
                addCallout('幻影碎裂!', im.x, im.y - 24, PAL.amethyst, 0.75, 17);
                break;
              }
            }
          }
        }
      }
      S.shards = S.shards.filter((sh) => sh.life > 0);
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

    function drawPrismFigure(x, y, fx, fy, col, lite, isReal, revealGlow) {
      const ang = Math.atan2(fy, fx);
      c.save();
      c.translate(x, y);
      if (isReal && revealGlow > 0.05) {
        c.strokeStyle = PAL.goldBright;
        c.globalAlpha = clamp(revealGlow, 0, 1);
        c.lineWidth = 3;
        c.beginPath(); c.arc(0, 0, PR + 8, 0, TAU); c.stroke();
        c.globalAlpha = 1;
      }
      c.rotate(ang);
      // Faceted stained-glass diamond body
      c.fillStyle = col;
      c.beginPath();
      c.moveTo(PR + 4, 0);
      c.lineTo(0, -PR + 2);
      c.lineTo(-PR, 0);
      c.lineTo(0, PR - 2);
      c.closePath();
      c.fill();
      c.strokeStyle = PAL.lead;
      c.lineWidth = 2.6;
      c.stroke();
      // Inner stained-glass facet shine
      c.fillStyle = lite;
      c.beginPath();
      c.moveTo(PR + 2, 0);
      c.lineTo(0, -PR * 0.45);
      c.lineTo(-PR * 0.4, 0);
      c.closePath();
      c.fill();
      // Subtle true-body core jewel glint
      if (isReal) {
        c.fillStyle = PAL.goldBright;
        c.beginPath(); c.arc(0, 0, 3.6, 0, TAU); c.fill();
      }
      c.restore();
    }

    function render() {
      c.fillStyle = PAL.nave;
      c.fillRect(0, 0, W, H);

      c.save();
      c.translate(L.ox, L.oy);
      c.scale(L.s, L.s);
      if (S.shake > 0.2) {
        c.translate(Math.sin(S.time * 80.1) * S.shake, Math.cos(S.time * 92.7) * S.shake * 0.7);
      }

      const visAxis = sm('axis', S.axisAngle, 0.25, 2.0);

      // Gothic stained-glass rose window sectors (16 faceted jewel panes!)
      const panes = 16;
      const paneCols = [PAL.glassA, PAL.glassB, PAL.glassC, '#26143a'];
      for (let i = 0; i < panes; i++) {
        const a0 = visAxis + (i / panes) * TAU;
        const a1 = visAxis + ((i + 1) / panes) * TAU;
        c.fillStyle = paneCols[i % paneCols.length];
        c.beginPath();
        c.moveTo(CX, CY);
        c.arc(CX, CY, ARENA_R, a0, a1);
        c.closePath();
        c.fill();
        c.strokeStyle = PAL.lead;
        c.lineWidth = 3;
        c.stroke();
      }

      // Concentric cathedral lead-came tracery rings
      c.strokeStyle = PAL.lead;
      c.lineWidth = 4;
      for (const r of [ARENA_R, ARENA_R * 0.68, ARENA_R * 0.36, 30]) {
        c.beginPath(); c.arc(CX, CY, r, 0, TAU); c.stroke();
      }
      // Radiant golden outer rose-window bezel
      c.strokeStyle = PAL.gold;
      c.lineWidth = 4;
      c.beginPath(); c.arc(CX, CY, ARENA_R + 4, 0, TAU); c.stroke();

      // 2 Perpendicular Glowing Kaleidoscope Mirror Axes
      for (let k = 0; k < 2; k++) {
        const a = visAxis + k * Math.PI * 0.5;
        const mx = Math.cos(a) * ARENA_R;
        const my = Math.sin(a) * ARENA_R;
        c.strokeStyle = S.shiftFlash > 0.1 ? PAL.goldBright : 'rgba(251,191,36,0.52)';
        c.lineWidth = 3 + S.shiftFlash * 3;
        c.beginPath();
        c.moveTo(CX - mx, CY - my);
        c.lineTo(CX + mx, CY + my);
        c.stroke();
      }

      // Center stained-glass medallion
      c.fillStyle = PAL.gold;
      c.beginPath(); c.arc(CX, CY, 18, 0, TAU); c.fill();
      c.strokeStyle = PAL.lead;
      c.lineWidth = 3;
      c.stroke();

      // Render Prism Shards + their 3 symmetrical kaleidoscope reflections!
      for (const sh of S.shards) {
        const sx = sm(`sh${sh.slot}x`, sh.x, 22, 220);
        const sy = sm(`sh${sh.slot}y`, sh.y, 22, 220);
        const col = sh.owner === 1 ? PAL.p1 : PAL.p2;
        const imgs = mirrorImages(sx, sy, sh.vx, sh.vy, visAxis);
        for (const im of imgs) {
          c.save();
          c.translate(im.x, im.y);
          c.rotate(Math.atan2(im.fy, im.fx));
          c.globalAlpha = im.isReal ? 1 : 0.62;
          c.fillStyle = im.isReal ? PAL.goldBright : col;
          c.beginPath();
          c.moveTo(11, 0); c.lineTo(-4, -5); c.lineTo(-9, 0); c.lineTo(-4, 5);
          c.closePath();
          c.fill();
          c.strokeStyle = col;
          c.lineWidth = 2;
          c.stroke();
          c.restore();
        }
      }

      // Render Players + their 3 live mirror reflections!
      for (const p of S.players) {
        if (!p.alive) continue;
        const px = sm(p.id === 1 ? 'p1x' : 'p2x', p.x, 16, 170);
        const py = sm(p.id === 1 ? 'p1y' : 'p2y', p.y, 16, 170);
        const col = p.id === 1 ? PAL.p1 : PAL.p2;
        const lite = p.id === 1 ? PAL.p1Lite : PAL.p2Lite;

        // Subtle true-body optical trail tell
        if (p.trail.length > 1) {
          c.save();
          c.strokeStyle = col;
          c.globalAlpha = 0.28;
          c.lineWidth = 4;
          c.lineCap = 'round';
          c.beginPath();
          c.moveTo(p.trail[0].x, p.trail[0].y);
          for (let i = 1; i < p.trail.length; i++) c.lineTo(p.trail[i].x, p.trail[i].y);
          c.lineTo(px, py);
          c.stroke();
          c.restore();
        }

        const imgs = mirrorImages(px, py, p.fx, p.fy, visAxis);
        for (const im of imgs) {
          if (!im.isReal && p.decoyDown[im.idx] > 0) continue;
          drawPrismFigure(im.x, im.y, im.fx, im.fy, col, lite, im.isReal, p.revealT);
          // Hold-shift charging ring on true body
          if (im.isReal && p.holding && !p.shiftedOnHold) {
            const prog = clamp(p.holdT / SHIFT_HOLD, 0, 1);
            c.strokeStyle = PAL.goldBright;
            c.lineWidth = 3;
            c.beginPath();
            c.arc(im.x, im.y, PR + 8, -Math.PI * 0.5, -Math.PI * 0.5 + prog * TAU);
            c.stroke();
          }
          // Subtle label P1 / P2 on every image (true body gets subtle star tint)
          c.fillStyle = im.isReal ? PAL.goldBright : lite;
          c.font = `800 10px ${MONO}`;
          c.textAlign = 'center';
          c.textBaseline = 'bottom';
          c.fillText(im.isReal ? `P${p.id}✦` : `P${p.id}`, im.x, im.y - PR - 5);
        }
      }

      // Rings, Sparks, Callouts
      for (const r of S.rings) {
        const k = 1 - r.life / r.max;
        c.strokeStyle = r.color;
        c.globalAlpha = clamp(1 - k, 0, 1);
        c.lineWidth = r.lw;
        c.beginPath(); c.arc(r.x, r.y, lerp(r.r0, r.r1, k), 0, TAU); c.stroke();
      }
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
        c.strokeStyle = PAL.nave;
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
      c.fillStyle = 'rgba(14,12,29,0.92)';
      rr(bx, by, bw, bh, 10);
      c.fill();
      c.strokeStyle = PAL.gold;
      c.lineWidth = 1.8;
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
      c.fillStyle = PAL.goldBright;
      c.font = `800 ${Math.round(13 * u)}px ${SERIF}`;
      c.fillText(`彩窗万花筒 · 第${S.round}轮 · 目标 ${T}分`, W * 0.5, by + bh * 0.5);

      c.fillStyle = '#05040a';
      c.fillRect(0, H - L.bottom, W, L.bottom);
      c.fillStyle = '#cbd5e1';
      c.font = `600 ${Math.round(12 * u)}px ${FONT}`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('P1: WASD移动 · 短按F/空格发射棱镜 · 长按F转镜换位  ｜  P2: IJKL/方向键 · 短按O/回车射棱镜 · 长按O转镜换位！', W * 0.5, H - L.bottom * 0.5);

      if (S.introCardT > 0 && S.phase !== 'matchover') {
        c.save();
        c.globalAlpha = clamp(S.introCardT, 0, 1) * 0.94;
        const cw = Math.min(540 * u, W - 30);
        const ch = 84 * u;
        const cx = (W - cw) * 0.5;
        const cy = L.oy + 14;
        c.fillStyle = 'rgba(14,12,29,0.95)';
        rr(cx, cy, cw, ch, 12);
        c.fill();
        c.strokeStyle = PAL.gold;
        c.lineWidth = 2;
        c.stroke();
        c.fillStyle = PAL.goldBright;
        c.font = `900 ${Math.round(17 * u)}px ${FONT}`;
        c.textAlign = 'center';
        c.fillText('万花筒镜像迷阵 · Kaleidoscope Mirror Clash', W * 0.5, cy + 26 * u);
        c.fillStyle = '#e2e8f0';
        c.font = `600 ${Math.round(13 * u)}px ${FONT}`;
        c.fillText('四重镜像对称彩窗！短按发射棱镜击碎幻影探真身，长按旋转镜轴换位迷惑对手！', W * 0.5, cy + 56 * u);
        c.restore();
      }

      if (S.winnerBanner && S.phase === 'roundEnd') {
        const cw = Math.min(390 * u, W - 40);
        const ch = 78 * u;
        const cx = (W - cw) * 0.5;
        const cy = (H - ch) * 0.5;
        c.fillStyle = 'rgba(9,8,20,0.94)';
        rr(cx, cy, cw, ch, 12);
        c.fill();
        c.strokeStyle = S.winnerBanner.color;
        c.lineWidth = 2.5;
        c.stroke();
        c.fillStyle = S.winnerBanner.color;
        c.font = `900 ${Math.round(24 * u)}px ${FONT}`;
        c.textAlign = 'center';
        c.fillText(S.winnerBanner.title, W * 0.5, cy + 30 * u);
        c.fillStyle = PAL.white;
        c.font = `600 ${Math.round(13 * u)}px ${FONT}`;
        c.fillText(S.winnerBanner.sub, W * 0.5, cy + 57 * u);
      }

      if (S.phase === 'matchover') {
        c.fillStyle = 'rgba(5,4,12,0.8)';
        c.fillRect(0, 0, W, H);
        const mw = Math.min(460 * u, W - 32);
        const mh = Math.min(320 * u, H - 80);
        const mx = (W - mw) * 0.5;
        const my = (H - mh) * 0.5;
        c.fillStyle = '#15122b';
        rr(mx, my, mw, mh, 14);
        c.fill();
        const winCol = S.winner === 1 ? PAL.p1 : PAL.p2;
        c.strokeStyle = PAL.gold;
        c.lineWidth = 3;
        c.stroke();

        c.textAlign = 'center';
        c.fillStyle = PAL.goldBright;
        c.font = `700 ${Math.round(12 * u)}px ${SERIF}`;
        c.fillText('ROSE WINDOW FINALE · 彩窗迷阵终局', W * 0.5, my + 28 * u);
        c.fillStyle = winCol;
        c.font = `900 ${Math.round(30 * u)}px ${FONT}`;
        c.fillText(`P${S.winner} 破镜真眼！`, W * 0.5, my + 68 * u);
        c.fillStyle = PAL.white;
        c.font = `900 ${Math.round(24 * u)}px ${MONO}`;
        c.fillText(`${p1.score}  :  ${p2.score}`, W * 0.5, my + 108 * u);

        c.font = `600 ${Math.round(13 * u)}px ${FONT}`;
        c.fillStyle = '#cbd5e1';
        c.fillText(`击碎幻影: P1 ${p1.decoysShattered}  ｜  P2 ${p2.decoysShattered}`, W * 0.5, my + 148 * u);
        c.fillText(`转镜换位: P1 ${p1.shifts} 次  ｜  P2 ${p2.shifts} 次`, W * 0.5, my + 176 * u);

        const rbw = Math.min(240 * u, mw - 40);
        const rbh = 44 * u;
        const rbx = (W - rbw) * 0.5;
        const rby = my + mh - rbh - 22 * u;
        rematchRect = { x: rbx, y: rby, w: rbw, h: rbh };
        c.fillStyle = S.overGuard <= 0 ? winCol : '#64748b';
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
      if (S.phase === 'matchover' && S.overGuard <= 0) {
        if (e.code === 'KeyF' || e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'KeyO') {
          resetMatch();
        }
      }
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
