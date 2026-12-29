// p097 - 时间暂停·三秒博弈 (Chrono Freeze Tag)
// Visual Style: Brass pocket-watch gears & aged enamel cream dial
// Palette: ['#f6f0df', '#b4833e', '#be123c', '#1d4ed8']
// Mechanics: Fight atop an antique pocket-watch dial with a SHARED Chrono-Gauge (charges every 3s).
// Tap F/O to fire bouncing brass bolts; when the shared Chrono-Gauge hits 100%, the first player
// to press F/O FREEZES time for 1.6s — moving freely to fire hovering trap bolts and walk through
// ANY frozen bullet to curve & redirect its trajectory before time dramatically resumes!

export default {
  id: 'p097',
  mount(container, ctx) {
    const { clamp, lerp, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;
    const TAU = Math.PI * 2;

    const PAL = {
      caseOuter: '#291c0e',
      brass: '#c59042',
      brassLite: '#f3d285',
      brassDark: '#6e4a1a',
      dial: '#f6f0df',
      dialShade: '#e8dec5',
      dialFrozen: '#1c2842',
      ink: '#1f1913',
      p1: '#be123c',
      p1Lite: '#fda4af',
      p2: '#1d4ed8',
      p2Lite: '#93c5fd',
      gold: '#f59e0b',
      goldBright: '#fef08a',
      white: '#ffffff',
    };
    const FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei",system-ui,sans-serif';
    const MONO = 'ui-monospace,"SF Mono",Menlo,Consolas,monospace';
    const SERIF = 'Georgia,"Songti SC",serif';

    const AW = 1000;
    const AH = 600;
    const CX = 500;
    const CY = 300;
    const DIAL_R = 266;
    const PR = 17;
    const MOVE_SPEED = 265;
    const BOLT_SPEED = 450;
    const BOLT_CD = 0.42;
    const CHARGE_TIME = 3.0;
    const FREEZE_DUR = 1.65;
    const DEFAULT_TARGET = 5;

    function getTargetScore() {
      const cfg = ctx.getCustomScoreConfig?.();
      const t = cfg && (cfg.targetScore || cfg.target);
      return t > 0 ? t : DEFAULT_TARGET;
    }

    const sm = (k, v, maxStep = 15, reset = 180) =>
      (ctx.smoothNet ? ctx.smoothNet(k, v, maxStep, reset) : v);

    // 4 decorative + physical brass gear bumpers inside watch face
    const GEARS = [
      { x: 375, y: 205, r: 26, teeth: 10, dir: 1 },
      { x: 625, y: 205, r: 26, teeth: 10, dir: -1 },
      { x: 375, y: 395, r: 26, teeth: 10, dir: -1 },
      { x: 625, y: 395, r: 26, teeth: 10, dir: 1 },
    ];
    const ROMAN = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];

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

    function sfxTick(accent) {
      tone(accent ? 1680 : 1240, 0.025, 'triangle', accent ? 0.07 : 0.04, 900);
    }
    function sfxShot(owner) {
      tone(owner === 1 ? 620 : 510, 0.08, 'triangle', 0.13, owner === 1 ? 300 : 250);
      noise(0.03, 0.06, 1600, 6200);
    }
    function sfxFreezeStart() {
      tone(520, 0.42, 'sawtooth', 0.15, 72);
      tone(260, 0.46, 'sine', 0.24, 52);
      noise(0.18, 0.14, 200, 1800);
    }
    function sfxFreezeEnd() {
      tone(110, 0.28, 'sine', 0.24, 620);
      tone(880, 0.22, 'triangle', 0.14, 1320);
      noise(0.1, 0.14, 900, 5200);
    }
    function sfxRedirect() {
      tone(980, 0.09, 'sine', 0.14, 1560);
    }
    function sfxHit() {
      tone(160, 0.3, 'sawtooth', 0.18, 46);
      noise(0.22, 0.24, 260, 4400);
      [523, 659, 784].forEach((f, i) => ctx.setTimeout(() => tone(f, 0.18, 'triangle', 0.13), i * 70));
    }
    function sfxVictory() {
      [440, 554, 659, 880].forEach((f, i) => ctx.setTimeout(() => tone(f, 0.3, 'triangle', 0.15), i * 95));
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

    function makePlayer(id, x, y, fx) {
      return {
        id, x, y, vx: 0, vy: 0, fx, fy: 0,
        score: 0,
        cd: 0,
        alive: true,
        freezes: 0,
        redirects: 0,
        freezeShots: 0,
      };
    }

    function resetRound() {
      const [p1, p2] = S.players;
      p1.x = CX - 180; p1.y = CY; p1.vx = 0; p1.vy = 0; p1.fx = 1; p1.fy = 0; p1.alive = true; p1.cd = 0.25; p1.freezeShots = 0;
      p2.x = CX + 180; p2.y = CY; p2.vx = 0; p2.vy = 0; p2.fx = -1; p2.fy = 0; p2.alive = true; p2.cd = 0.25; p2.freezeShots = 0;
      S.bullets = [];
      S.freezeOwner = 0;
      S.freezeT = 0;
      S.chronoGauge = 0.55; // starts half-charged so first freeze happens fast!
      S.phase = 'intro';
      S.phaseT = 0.65;
      S.winnerBanner = null;
      updateHud();
    }

    function resetMatch() {
      held.clear();
      S = {
        time: 0,
        clockTime: 0,
        tickAcc: 0,
        tickCount: 0,
        round: 1,
        phase: 'intro',
        phaseT: 0.7,
        chronoGauge: 0.55,
        freezeOwner: 0,
        freezeT: 0,
        freezeVis: 0,
        hitStop: 0,
        shake: 0,
        winner: 0,
        overGuard: 0,
        introCardT: 3.8,
        boltSeq: 0,
        players: [makePlayer(1, CX - 180, CY, 1), makePlayer(2, CX + 180, CY, -1)],
        bullets: [],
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
      const gPct = Math.round(S.chronoGauge * 100);
      const tag = S.freezeOwner > 0 ? `P${S.freezeOwner} 时停中!` : (gPct >= 100 ? '时停就绪!' : `怀表蓄能${gPct}%`);
      ctx.setHudInfo(`P1 ${p1.score} : ${p2.score} P2 · ${tag} (先得${getTargetScore()}分)`);
    }

    function addCallout(text, x, y, color, dur = 1.0, size = 22) {
      S.callouts.push({ text, x: clamp(x, 120, AW - 120), y: clamp(y, 50, AH - 40), color, life: dur, max: dur, size });
      if (S.callouts.length > 10) S.callouts.shift();
    }

    function spawnSparks(x, y, n, color, speed = 240) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * TAU;
        const sp = speed * (0.3 + Math.random() * 0.9);
        S.sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.22 + Math.random() * 0.28, max: 0.5, color, r: 2 + Math.random() * 3 });
      }
      if (S.sparks.length > 240) S.sparks.splice(0, S.sparks.length - 240);
    }

    function spawnRing(x, y, r0, r1, color, dur = 0.42, lw = 3.5) {
      S.rings.push({ x, y, r0, r1, color, life: dur, max: dur, lw });
      if (S.rings.length > 36) S.rings.shift();
    }

    function spawnBolt(p, frozenTrap) {
      const slot = S.boltSeq % 22;
      S.boltSeq += 1;
      const spd = frozenTrap ? BOLT_SPEED * 1.15 : BOLT_SPEED;
      const bx = p.x + p.fx * (PR + 10);
      const by = p.y + p.fy * (PR + 10);
      S.bullets.push({
        slot,
        owner: p.id,
        x: bx,
        y: by,
        vx: p.fx * spd,
        vy: p.fy * spd,
        bounces: 3,
        redirected: frozenTrap,
        redirCd: 0.28,
        life: 5.5,
      });
      if (S.bullets.length > 20) S.bullets.shift();
      sfxShot(p.id);
      spawnSparks(bx, by, 6, p.id === 1 ? PAL.p1 : PAL.p2, 140);
    }

    function handleAction(p) {
      if (S.phase !== 'play' || !p.alive) return;
      // If time is currently frozen by opponent, you cannot act!
      if (S.freezeOwner > 0 && S.freezeOwner !== p.id) return;

      // If shared chrono gauge is 100% ready & time isn't frozen -> STEAL TIME FREEZE!
      if (S.freezeOwner === 0 && S.chronoGauge >= 0.999) {
        S.freezeOwner = p.id;
        S.freezeT = FREEZE_DUR;
        S.chronoGauge = 0;
        p.freezes += 1;
        p.freezeShots = 2;
        const col = p.id === 1 ? PAL.p1 : PAL.p2;
        sfxFreezeStart();
        S.shake = 10;
        spawnRing(CX, CY, 16, DIAL_R + 20, PAL.goldBright, 0.55, 5);
        addCallout(`P${p.id} 时间暂停!!`, CX, CY - 55, PAL.goldBright, 1.1, 30);
        updateHud();
        return;
      }

      // During YOUR own freeze: place up to 2 hovering frozen trap bolts
      if (S.freezeOwner === p.id) {
        if (p.freezeShots > 0 && p.cd <= 0) {
          p.freezeShots -= 1;
          p.cd = 0.25;
          spawnBolt(p, true);
          addCallout('悬停陷阱弹!', p.x, p.y - 30, PAL.goldBright, 0.65, 16);
        }
        return;
      }

      // Normal time: fire brass clockwork bolt
      if (p.cd <= 0) {
        p.cd = BOLT_CD;
        spawnBolt(p, false);
      }
    }

    function killPlayer(victim, bolt) {
      if (!victim.alive || S.phase !== 'play') return;
      victim.alive = false;
      const killer = S.players[victim.id === 1 ? 1 : 0];
      killer.score += 1;
      const col = killer.id === 1 ? PAL.p1 : PAL.p2;
      sfxHit();
      S.hitStop = 0.1;
      S.shake = 13;
      spawnSparks(victim.x, victim.y, 34, col, 360);
      spawnRing(victim.x, victim.y, 10, 120, PAL.goldBright, 0.45, 5);
      addCallout(bolt.redirected ? '时停改道绝杀!' : '发条击破!', victim.x, victim.y - 34, col, 1.25, 28);

      S.phase = 'roundEnd';
      S.phaseT = 1.4;
      S.winnerBanner = {
        title: bolt.redirected ? `P${killer.id} 时停改道绝杀!` : `P${killer.id} 得分!`,
        sub: `当前比分 ${S.players[0].score} : ${S.players[1].score}`,
        color: col,
      };
      ctx.reportScore(Math.max(S.players[0].score, S.players[1].score));
      updateHud();
    }

    function keepInsideDial(ent, r, bounce = false) {
      const dx = ent.x - CX;
      const dy = ent.y - CY;
      const d = Math.hypot(dx, dy);
      const maxD = DIAL_R - r;
      let hit = false;
      if (d > maxD && d > 1e-4) {
        const nx = dx / d;
        const ny = dy / d;
        ent.x = CX + nx * maxD;
        ent.y = CY + ny * maxD;
        if (bounce) {
          const vn = ent.vx * nx + ent.vy * ny;
          if (vn > 0) {
            ent.vx -= 2 * vn * nx;
            ent.vy -= 2 * vn * ny;
            hit = true;
          }
        }
      }
      for (const g of GEARS) {
        const gdx = ent.x - g.x;
        const gdy = ent.y - g.y;
        const gd = Math.hypot(gdx, gdy);
        const minD = g.r + r;
        if (gd < minD && gd > 1e-4) {
          const nx = gdx / gd;
          const ny = gdy / gd;
          ent.x = g.x + nx * minD;
          ent.y = g.y + ny * minD;
          if (bounce) {
            const vn = ent.vx * nx + ent.vy * ny;
            if (vn < 0) {
              ent.vx -= 2 * vn * nx;
              ent.vy -= 2 * vn * ny;
              hit = true;
            }
          }
        }
      }
      return hit;
    }

    function update(dtRaw) {
      const dt = clamp(dtRaw || 1 / 60, 0.001, 0.05);
      S.time += dt;
      if (S.introCardT > 0) S.introCardT = Math.max(0, S.introCardT - dt);
      S.shake = Math.max(0, S.shake - dt * 34);
      S.freezeVis = lerp(S.freezeVis, S.freezeOwner > 0 ? 1 : 0, clamp(dt * 12, 0, 1));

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
          tone(880, 0.12, 'triangle', 0.12, 1180);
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

      // Chrono freeze countdown OR gauge refill
      if (S.freezeOwner > 0) {
        S.freezeT -= dt;
        S.tickAcc += dt;
        if (S.tickAcc >= 0.25) {
          S.tickAcc = 0;
          sfxTick(true);
        }
        if (S.freezeT <= 0) {
          S.freezeOwner = 0;
          S.freezeT = 0;
          sfxFreezeEnd();
          S.shake = 7;
          spawnRing(CX, CY, DIAL_R, 20, PAL.goldBright, 0.35, 4);
          addCallout('时间恢复流动!', CX, CY - 55, PAL.brassLite, 0.85, 24);
          updateHud();
        }
      } else {
        S.clockTime += dt;
        const prevReady = S.chronoGauge >= 1;
        S.chronoGauge = Math.min(1, S.chronoGauge + dt / CHARGE_TIME);
        if (!prevReady && S.chronoGauge >= 1) {
          tone(1047, 0.14, 'sine', 0.14, 1568);
          spawnRing(CX, CY, 14, 86, PAL.gold, 0.4, 3);
          addCallout('时停满格! 抢按 F/O!', CX, CY - 62, PAL.gold, 0.9, 20);
          updateHud();
        }
        S.tickAcc += dt;
        if (S.tickAcc >= 0.5) {
          S.tickAcc = 0;
          S.tickCount += 1;
          sfxTick(S.tickCount % 2 === 0);
        }
      }

      // Players
      for (const p of S.players) {
        if (!p.alive) continue;
        p.cd = Math.max(0, p.cd - dt);
        const isFrozen = S.freezeOwner > 0 && S.freezeOwner !== p.id;
        if (isFrozen) continue;

        const mv = readMove(p.id);
        if (mv.x || mv.y) {
          p.fx = mv.x;
          p.fy = mv.y;
        }
        const spd = S.freezeOwner === p.id ? MOVE_SPEED * 1.18 : MOVE_SPEED;
        p.vx = lerp(p.vx, mv.x * spd, clamp(dt * 14, 0, 1));
        p.vy = lerp(p.vy, mv.y * spd, clamp(dt * 14, 0, 1));
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        keepInsideDial(p, PR, false);

        // During YOUR time freeze, walking near ANY frozen bullet curves & redirects it!
        if (S.freezeOwner === p.id) {
          for (const b of S.bullets) {
            b.redirCd = Math.max(0, b.redirCd - dt);
            if (b.redirCd > 0) continue;
            if (Math.hypot(b.x - p.x, b.y - p.y) < PR + 22) {
              const spdB = Math.min(720, Math.max(BOLT_SPEED * 1.32, Math.hypot(b.vx, b.vy) * 1.18));
              b.vx = p.fx * spdB;
              b.vy = p.fy * spdB;
              b.owner = p.id;
              b.redirected = true;
              b.redirCd = 0.45;
              b.bounces = Math.min(5, b.bounces + 1);
              p.redirects += 1;
              sfxRedirect();
              spawnSparks(b.x, b.y, 12, PAL.goldBright, 180);
              addCallout('改道!', b.x, b.y - 24, PAL.goldBright, 0.55, 16);
            }
          }
        }
      }

      // Bullets advance ONLY when time is flowing!
      if (S.freezeOwner === 0) {
        for (const b of S.bullets) {
          b.life -= dt;
          for (let sub = 0; sub < 2 && b.life > 0 && S.phase === 'play'; sub++) {
            b.x += b.vx * dt * 0.5;
            b.y += b.vy * dt * 0.5;
            if (keepInsideDial(b, 7, true)) {
              if (b.bounces > 0) {
                b.bounces -= 1;
                tone(1120, 0.04, 'triangle', 0.08, 760);
                spawnSparks(b.x, b.y, 6, PAL.brassLite, 140);
              } else {
                b.life = 0;
                break;
              }
            }
            for (const p of S.players) {
              if (!p.alive || p.id === b.owner) continue;
              if (Math.hypot(p.x - b.x, p.y - b.y) < PR + 7) {
                b.life = 0;
                killPlayer(p, b);
                break;
              }
            }
          }
        }
        S.bullets = S.bullets.filter((b) => b.life > 0);
      }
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

    function drawGear(x, y, r, teeth, angle, fill, stroke) {
      c.save();
      c.translate(x, y);
      c.rotate(angle);
      c.fillStyle = fill;
      c.beginPath();
      for (let i = 0; i < teeth * 2; i++) {
        const a = (i / (teeth * 2)) * TAU;
        const rad = i % 2 === 0 ? r + 5 : r - 2;
        if (i === 0) c.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else c.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      c.closePath();
      c.fill();
      c.strokeStyle = stroke;
      c.lineWidth = 2;
      c.stroke();
      c.fillStyle = PAL.caseOuter;
      c.beginPath(); c.arc(0, 0, r * 0.34, 0, TAU); c.fill();
      c.restore();
    }

    function render() {
      c.fillStyle = S.freezeVis > 0.3 ? '#0e172a' : PAL.caseOuter;
      c.fillRect(0, 0, W, H);

      c.save();
      c.translate(L.ox, L.oy);
      c.scale(L.s, L.s);
      if (S.shake > 0.2) {
        c.translate(Math.sin(S.time * 79.7) * S.shake, Math.cos(S.time * 88.9) * S.shake * 0.7);
      }

      // Decorative watch crown knob at top
      c.fillStyle = PAL.brass;
      rr(CX - 22, CY - DIAL_R - 26, 44, 24, 6);
      c.fill();
      c.strokeStyle = PAL.brassDark;
      c.lineWidth = 2;
      c.stroke();

      // Heavy brass pocket-watch bezel
      c.fillStyle = PAL.brassDark;
      c.beginPath(); c.arc(CX, CY, DIAL_R + 18, 0, TAU); c.fill();
      c.strokeStyle = PAL.brassLite;
      c.lineWidth = 5;
      c.beginPath(); c.arc(CX, CY, DIAL_R + 11, 0, TAU); c.stroke();

      // Enamel dial face (inverts to midnight sapphire-sepia during time freeze!)
      c.fillStyle = S.freezeOwner > 0 ? PAL.dialFrozen : PAL.dial;
      c.beginPath(); c.arc(CX, CY, DIAL_R, 0, TAU); c.fill();

      // Subtle background skeleton gears under glass
      c.save();
      c.globalAlpha = S.freezeOwner > 0 ? 0.26 : 0.16;
      drawGear(CX, CY, 115, 24, S.clockTime * 0.25, PAL.brass, PAL.brassDark);
      drawGear(CX - 95, CY + 60, 62, 14, -S.clockTime * 0.45, PAL.brassDark, PAL.ink);
      drawGear(CX + 95, CY - 60, 62, 14, -S.clockTime * 0.45, PAL.brassDark, PAL.ink);
      c.restore();

      // Minute tick marks & Roman numerals
      const numCol = S.freezeOwner > 0 ? '#e2e8f0' : PAL.ink;
      for (let i = 0; i < 60; i++) {
        const a = (i / 60) * TAU - Math.PI * 0.5;
        const r1 = DIAL_R - 6;
        const r2 = i % 5 === 0 ? DIAL_R - 17 : DIAL_R - 11;
        c.strokeStyle = numCol;
        c.globalAlpha = i % 5 === 0 ? 0.7 : 0.3;
        c.lineWidth = i % 5 === 0 ? 2.2 : 1;
        c.beginPath();
        c.moveTo(CX + Math.cos(a) * r1, CY + Math.sin(a) * r1);
        c.lineTo(CX + Math.cos(a) * r2, CY + Math.sin(a) * r2);
        c.stroke();
      }
      c.globalAlpha = 1;
      c.fillStyle = numCol;
      c.font = `700 17px ${SERIF}`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU - Math.PI * 0.5;
        c.fillText(ROMAN[i], CX + Math.cos(a) * (DIAL_R - 34), CY + Math.sin(a) * (DIAL_R - 34));
      }

      // Sweeping decorative watch hand
      const handAng = S.clockTime * 0.85 - Math.PI * 0.5;
      c.strokeStyle = S.freezeOwner > 0 ? PAL.goldBright : 'rgba(31,25,19,0.22)';
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(CX, CY);
      c.lineTo(CX + Math.cos(handAng) * (DIAL_R - 58), CY + Math.sin(handAng) * (DIAL_R - 58));
      c.stroke();

      // Center Shared Chrono-Gauge Sub-Dial!
      c.fillStyle = S.freezeOwner > 0 ? '#0f172a' : PAL.dialShade;
      c.beginPath(); c.arc(CX, CY, 46, 0, TAU); c.fill();
      c.strokeStyle = PAL.brass;
      c.lineWidth = 3;
      c.stroke();

      const gaugeFrac = S.freezeOwner > 0 ? clamp(S.freezeT / FREEZE_DUR, 0, 1) : S.chronoGauge;
      const gaugeCol = S.freezeOwner > 0
        ? (S.freezeOwner === 1 ? PAL.p1Lite : PAL.p2Lite)
        : (S.chronoGauge >= 1 ? PAL.gold : PAL.brass);
      c.strokeStyle = gaugeCol;
      c.lineWidth = 7;
      c.beginPath();
      c.arc(CX, CY, 38, -Math.PI * 0.5, -Math.PI * 0.5 + gaugeFrac * TAU);
      c.stroke();
      c.fillStyle = S.freezeOwner > 0 ? PAL.goldBright : (S.chronoGauge >= 1 ? PAL.p1 : PAL.ink);
      c.font = `900 13px ${FONT}`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(S.freezeOwner > 0 ? `${S.freezeT.toFixed(1)}s` : (S.chronoGauge >= 1 ? '时停!' : `${Math.round(S.chronoGauge * 100)}%`), CX, CY);

      // 4 physical brass gear bumpers
      for (const g of GEARS) {
        drawGear(g.x, g.y, g.r, g.teeth, S.clockTime * 1.1 * g.dir, PAL.brass, PAL.brassDark);
      }

      // Clockwork bolts (with crisp vector arrows when frozen!)
      for (const b of S.bullets) {
        const bx = sm(`cb${b.slot}x`, b.x, 20, 200);
        const by = sm(`cb${b.slot}y`, b.y, 20, 200);
        const col = b.owner === 1 ? PAL.p1 : PAL.p2;
        const ang = Math.atan2(b.vy, b.vx);

        if (S.freezeOwner > 0) {
          // Glowing vector arrow showing exact launch direction when time resumes!
          c.save();
          c.translate(bx, by);
          c.rotate(ang);
          c.strokeStyle = b.redirected ? PAL.goldBright : '#94a3b8';
          c.lineWidth = 3;
          c.beginPath();
          c.moveTo(0, 0); c.lineTo(36, 0);
          c.lineTo(27, -7); c.moveTo(36, 0); c.lineTo(27, 7);
          c.stroke();
          c.restore();
        }
        c.fillStyle = b.redirected ? PAL.goldBright : col;
        c.beginPath(); c.arc(bx, by, b.redirected ? 8.5 : 7, 0, TAU); c.fill();
        c.strokeStyle = PAL.white;
        c.lineWidth = 2;
        c.stroke();
      }

      // Players
      for (const p of S.players) {
        if (!p.alive) continue;
        const px = sm(p.id === 1 ? 'p1x' : 'p2x', p.x, 15, 160);
        const py = sm(p.id === 1 ? 'p1y' : 'p2y', p.y, 15, 160);
        const col = p.id === 1 ? PAL.p1 : PAL.p2;
        const frozen = S.freezeOwner > 0 && S.freezeOwner !== p.id;
        const ang = Math.atan2(p.fy, p.fx);

        // Aim arrow
        c.save();
        c.translate(px, py);
        c.rotate(ang);
        c.fillStyle = frozen ? '#94a3b8' : col;
        c.beginPath(); c.arc(0, 0, PR, 0, TAU); c.fill();
        c.strokeStyle = S.freezeOwner === p.id ? PAL.goldBright : PAL.white;
        c.lineWidth = 3;
        c.stroke();
        // Watch-hand pointer nose
        c.fillStyle = PAL.brassLite;
        c.beginPath();
        c.moveTo(PR + 9, 0); c.lineTo(PR - 4, -6); c.lineTo(PR - 4, 6);
        c.closePath();
        c.fill();
        c.restore();

        c.fillStyle = frozen ? '#cbd5e1' : (S.freezeOwner > 0 ? PAL.white : PAL.ink);
        c.font = `900 11px ${MONO}`;
        c.textAlign = 'center';
        c.textBaseline = 'bottom';
        c.fillText(frozen ? '冻结!' : `P${p.id}`, px, py - PR - 7);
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
        c.strokeStyle = PAL.caseOuter;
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
      c.fillStyle = PAL.dial;
      rr(bx, by, bw, bh, 10);
      c.fill();
      c.strokeStyle = PAL.brass;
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
      c.fillStyle = PAL.ink;
      c.font = `800 ${Math.round(13 * u)}px ${SERIF}`;
      c.fillText(`第${S.round}轮 · 目标 ${T}分`, W * 0.5, by + bh * 0.5);

      c.fillStyle = '#1b1208';
      c.fillRect(0, H - L.bottom, W, L.bottom);
      c.fillStyle = PAL.dial;
      c.font = `600 ${Math.round(12 * u)}px ${FONT}`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('P1: WASD移动 + F/空格射击/满能抢时停  ｜  P2: IJKL/方向键 + O/回车射击/满能抢时停  ｜  时停中碰触子弹即可改道！', W * 0.5, H - L.bottom * 0.5);

      if (S.introCardT > 0 && S.phase !== 'matchover') {
        c.save();
        c.globalAlpha = clamp(S.introCardT, 0, 1) * 0.94;
        const cw = Math.min(540 * u, W - 30);
        const ch = 84 * u;
        const cx = (W - cw) * 0.5;
        const cy = L.oy + 14;
        c.fillStyle = 'rgba(41,28,14,0.95)';
        rr(cx, cy, cw, ch, 12);
        c.fill();
        c.strokeStyle = PAL.brassLite;
        c.lineWidth = 2;
        c.stroke();
        c.fillStyle = PAL.brassLite;
        c.font = `900 ${Math.round(17 * u)}px ${FONT}`;
        c.textAlign = 'center';
        c.fillText('时间暂停·三秒博弈 · Chrono Freeze Tag', W * 0.5, cy + 26 * u);
        c.fillStyle = PAL.dial;
        c.font = `600 ${Math.round(13 * u)}px ${FONT}`;
        c.fillText('共享怀表3秒蓄满！抢先按 F/O 冻结时间1.6秒，走位布弹并触碰改道敌方悬停子弹！', W * 0.5, cy + 56 * u);
        c.restore();
      }

      if (S.winnerBanner && S.phase === 'roundEnd') {
        const cw = Math.min(390 * u, W - 40);
        const ch = 78 * u;
        const cx = (W - cw) * 0.5;
        const cy = (H - ch) * 0.5;
        c.fillStyle = 'rgba(27,18,8,0.92)';
        rr(cx, cy, cw, ch, 12);
        c.fill();
        c.strokeStyle = S.winnerBanner.color;
        c.lineWidth = 2.5;
        c.stroke();
        c.fillStyle = S.winnerBanner.color;
        c.font = `900 ${Math.round(24 * u)}px ${FONT}`;
        c.textAlign = 'center';
        c.fillText(S.winnerBanner.title, W * 0.5, cy + 30 * u);
        c.fillStyle = PAL.dial;
        c.font = `600 ${Math.round(13 * u)}px ${FONT}`;
        c.fillText(S.winnerBanner.sub, W * 0.5, cy + 57 * u);
      }

      if (S.phase === 'matchover') {
        c.fillStyle = 'rgba(20,14,6,0.78)';
        c.fillRect(0, 0, W, H);
        const mw = Math.min(460 * u, W - 32);
        const mh = Math.min(320 * u, H - 80);
        const mx = (W - mw) * 0.5;
        const my = (H - mh) * 0.5;
        c.fillStyle = PAL.dial;
        rr(mx, my, mw, mh, 14);
        c.fill();
        const winCol = S.winner === 1 ? PAL.p1 : PAL.p2;
        c.strokeStyle = PAL.brass;
        c.lineWidth = 3;
        c.stroke();

        c.textAlign = 'center';
        c.fillStyle = PAL.brassDark;
        c.font = `700 ${Math.round(12 * u)}px ${SERIF}`;
        c.fillText('CHRONOGRAPH FINALE · 时停终局', W * 0.5, my + 28 * u);
        c.fillStyle = winCol;
        c.font = `900 ${Math.round(30 * u)}px ${FONT}`;
        c.fillText(`P${S.winner} 时光主宰！`, W * 0.5, my + 68 * u);
        c.fillStyle = PAL.ink;
        c.font = `900 ${Math.round(24 * u)}px ${MONO}`;
        c.fillText(`${p1.score}  :  ${p2.score}`, W * 0.5, my + 108 * u);

        c.font = `600 ${Math.round(13 * u)}px ${FONT}`;
        c.fillStyle = '#57534e';
        c.fillText(`发动时停: P1 ${p1.freezes} 次  ｜  P2 ${p2.freezes} 次`, W * 0.5, my + 148 * u);
        c.fillText(`子弹改道: P1 ${p1.redirects} 发  ｜  P2 ${p2.redirects} 发`, W * 0.5, my + 176 * u);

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
      if (e.code === 'KeyF' || e.code === 'Space') handleAction(S.players[0]);
      else if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'KeyO') handleAction(S.players[1]);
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
