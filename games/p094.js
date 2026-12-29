// p094 - 声波回声猎杀 (Echolocation Cave)
// Visual Style: Bioluminescent dark abyssal cavern
// Palette: ['#04070d', '#22d3ee', '#c084fc', '#fbbf24']
// Mechanics: Pitch-black cavern where movement is silent and hidden. Press F/O to emit an
// expanding sonar ring that illuminates stalagmite walls, resonance crystals, and your rival's
// silhouette — while also revealing your ping origin! Collect crystals or sonic-surge tag rival!

export default {
  id: 'p094',
  mount(container, ctx) {
    const { clamp, lerp, createSeededRng, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;
    const TAU = Math.PI * 2;

    const PAL = {
      void: '#04070d',
      caveBg: '#060b14',
      wallFill: '#0b1526',
      wallLit: '#22d3ee',
      p1: '#22d3ee',
      p1Soft: '#a5f3fc',
      p2: '#e879f9',
      p2Soft: '#f5d0fe',
      crystal: '#fbbf24',
      crystalCore: '#fef9c3',
      white: '#f8fafc',
    };
    const FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei",system-ui,sans-serif';
    const MONO = 'ui-monospace,"SF Mono",Menlo,Consolas,monospace';

    const AW = 1000;
    const AH = 600;
    const PR = 16;
    const BASE_SPEED = 245;
    const SURGE_SPEED = 395;
    const SURGE_DUR = 0.34;
    const SONAR_CD = 0.95;
    const SONAR_SPEED = 540;
    const SONAR_MAX_R = 620;
    const SONAR_STUN_R = 135;
    const DEFAULT_TARGET = 7;

    function getTargetScore() {
      const cfg = ctx.getCustomScoreConfig?.();
      const t = cfg && (cfg.targetScore || cfg.target);
      return t > 0 ? t : DEFAULT_TARGET;
    }

    const sm = (k, v, maxStep = 14, reset = 180) =>
      (ctx.smoothNet ? ctx.smoothNet(k, v, maxStep, reset) : v);

    // Deterministic stalagmite rock pillars with jagged crystal polygons
    const rockRng = createSeededRng(94004);
    const ROCK_BASES = [
      { x: 215, y: 155, r: 44 },
      { x: 215, y: 445, r: 44 },
      { x: 785, y: 155, r: 44 },
      { x: 785, y: 445, r: 44 },
      { x: 405, y: 215, r: 36 },
      { x: 595, y: 385, r: 36 },
      { x: 595, y: 215, r: 36 },
      { x: 405, y: 385, r: 36 },
      { x: 500, y: 300, r: 42 },
    ];
    const ROCKS = ROCK_BASES.map((b) => {
      const sides = 8;
      const pts = [];
      for (let i = 0; i < sides; i++) {
        const a = (i / sides) * TAU;
        const rad = b.r * (0.82 + rockRng() * 0.28);
        pts.push({ x: b.x + Math.cos(a) * rad, y: b.y + Math.sin(a) * rad });
      }
      return { ...b, pts, lit: 0, litColor: PAL.wallLit };
    });

    const CRYSTAL_SPOTS = [
      { x: 500, y: 95 },
      { x: 500, y: 505 },
      { x: 310, y: 300 },
      { x: 690, y: 300 },
      { x: 110, y: 100 },
      { x: 890, y: 500 },
      { x: 110, y: 500 },
      { x: 890, y: 100 },
    ];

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

    function sfxSonar(owner) {
      const f = owner === 1 ? 1180 : 940;
      tone(f, 0.22, 'sine', 0.16, f * 0.96);
      ctx.setTimeout(() => tone(f * 1.02, 0.18, 'sine', 0.08, f * 0.98), 160);
      ctx.setTimeout(() => tone(f * 0.99, 0.14, 'sine', 0.04), 310);
    }
    function sfxEchoHit() {
      tone(1760, 0.12, 'sine', 0.1, 2040);
    }
    function sfxCrystal() {
      [784, 1047, 1319].forEach((f, i) => ctx.setTimeout(() => tone(f, 0.16, 'triangle', 0.12), i * 55));
    }
    function sfxStunTag() {
      tone(220, 0.28, 'sawtooth', 0.16, 68);
      noise(0.18, 0.2, 320, 4200);
      tone(1320, 0.16, 'sine', 0.14, 1980);
    }
    function sfxVictory() {
      [523, 659, 784, 1047].forEach((f, i) => ctx.setTimeout(() => tone(f, 0.3, 'sine', 0.15), i * 100));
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
        id, x, y, homeX: x, homeY: y,
        vx: 0, vy: 0, fx, fy: 0,
        score: 0,
        sonarCd: 0,
        surgeT: 0,
        stun: 0,
        invuln: 0,
        revealed: 1.0, // brief start glow so players spot spawns
        ghostX: x,
        ghostY: y,
        ghostLit: 0,
        crystals: 0,
        tags: 0,
        pings: 0,
      };
    }

    function spawnOneCrystal(slot) {
      const used = new Set(S.crystals.map((cr) => cr.spotIdx));
      const free = [];
      for (let i = 0; i < CRYSTAL_SPOTS.length; i++) if (!used.has(i)) free.push(i);
      const idx = free.length ? free[Math.floor(Math.random() * free.length)] : Math.floor(Math.random() * CRYSTAL_SPOTS.length);
      const sp = CRYSTAL_SPOTS[idx];
      S.crystals.push({
        slot,
        spotIdx: idx,
        x: sp.x,
        y: sp.y,
        lit: 0.9,
        pulseT: 1.2 + Math.random() * 1.6,
      });
    }

    function resetMatch() {
      held.clear();
      for (const rk of ROCKS) rk.lit = 0.7;
      S = {
        time: 0,
        phase: 'play',
        shake: 0,
        hitStop: 0,
        winner: 0,
        overGuard: 0,
        introCardT: 3.8,
        players: [makePlayer(1, 105, 300, 1), makePlayer(2, 895, 300, -1)],
        crystals: [],
        waves: [], // { owner, x, y, r, prevR, maxR, color, hitSet }
        sparks: [],
        callouts: [],
        wallFlash: 0.7,
      };
      for (let i = 0; i < 3; i++) spawnOneCrystal(i);
      ctx.reportState('playing');
      ctx.reportScore(0);
      updateHud();
    }

    function updateHud() {
      if (!S) return;
      const [p1, p2] = S.players;
      ctx.setHudInfo(`P1 ${p1.score} : ${p2.score} P2 · 声波探测 · 水晶/猎杀 (先得${getTargetScore()}分)`);
    }

    function addCallout(text, x, y, color, dur = 1.0, size = 21) {
      S.callouts.push({ text, x: clamp(x, 80, AW - 80), y: clamp(y, 50, AH - 40), color, life: dur, max: dur, size });
      if (S.callouts.length > 10) S.callouts.shift();
    }

    function spawnSparks(x, y, n, color, speed = 220) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * TAU;
        const sp = speed * (0.3 + Math.random() * 0.9);
        S.sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.25 + Math.random() * 0.28, max: 0.53, color, r: 2 + Math.random() * 2.6 });
      }
      if (S.sparks.length > 220) S.sparks.splice(0, S.sparks.length - 220);
    }

    function scorePoint(p, reason, x, y) {
      p.score += 1;
      const col = p.id === 1 ? PAL.p1 : PAL.p2;
      addCallout(reason, x, y - 28, col, 1.1, 24);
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

    function emitSonar(p) {
      if (S.phase !== 'play' || p.stun > 0 || p.sonarCd > 0) return;
      p.sonarCd = SONAR_CD;
      p.surgeT = SURGE_DUR;
      p.pings += 1;
      // Emitting sonar also reveals your own ping spot to your rival!
      p.revealed = Math.max(p.revealed, 0.95);
      p.ghostX = p.x;
      p.ghostY = p.y;
      p.ghostLit = 1.0;

      const col = p.id === 1 ? PAL.p1 : PAL.p2;
      S.waves.push({
        owner: p.id,
        x: p.x,
        y: p.y,
        r: 12,
        prevR: 0,
        maxR: SONAR_MAX_R,
        color: col,
        hitEnemy: false,
      });
      sfxSonar(p.id);
      spawnSparks(p.x, p.y, 10, col, 160);
    }

    function tagEnemy(attacker, victim) {
      if (victim.invuln > 0 || S.phase !== 'play') return;
      attacker.tags += 1;
      const col = attacker.id === 1 ? PAL.p1 : PAL.p2;
      sfxStunTag();
      S.shake = 11;
      S.hitStop = 0.08;
      spawnSparks(victim.x, victim.y, 30, col, 320);
      S.waves.push({ owner: attacker.id, x: victim.x, y: victim.y, r: 10, prevR: 0, maxR: 260, color: col, hitEnemy: true });
      const tx = victim.x;
      const ty = victim.y;
      victim.x = victim.homeX;
      victim.y = victim.homeY;
      victim.vx = 0;
      victim.vy = 0;
      victim.stun = 0.6;
      victim.invuln = 1.8;
      victim.revealed = 1.0;
      scorePoint(attacker, `回声猎杀! P${attacker.id} +1`, tx, ty);
    }

    function update(dtRaw) {
      const dt = clamp(dtRaw || 1 / 60, 0.001, 0.05);
      S.time += dt;
      if (S.introCardT > 0) S.introCardT = Math.max(0, S.introCardT - dt);
      S.shake = Math.max(0, S.shake - dt * 32);
      S.wallFlash = Math.max(0, S.wallFlash - dt * 0.42);

      for (const rk of ROCKS) rk.lit = Math.max(0, rk.lit - dt * 0.44);
      for (const sp of S.sparks) {
        sp.x += sp.vx * dt; sp.y += sp.vy * dt;
        sp.vx *= Math.pow(0.9, dt * 60); sp.vy *= Math.pow(0.9, dt * 60);
        sp.life -= dt;
      }
      S.sparks = S.sparks.filter((p) => p.life > 0);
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

      // Update sonar waves & bioluminescent illumination
      for (const w of S.waves) {
        w.prevR = w.r;
        w.r += SONAR_SPEED * dt;
        if (w.r > 280) S.wallFlash = Math.max(S.wallFlash, 0.45);

        for (const rk of ROCKS) {
          const d = Math.hypot(rk.x - w.x, rk.y - w.y);
          if (d >= w.prevR - rk.r && d <= w.r + rk.r) {
            rk.lit = 1.0;
            rk.litColor = w.color;
          }
        }
        for (const cr of S.crystals) {
          const d = Math.hypot(cr.x - w.x, cr.y - w.y);
          if (d >= w.prevR - 14 && d <= w.r + 14) {
            cr.lit = 1.0;
          }
        }
        if (w.owner > 0 && !w.hitEnemy) {
          const enemy = S.players[w.owner === 1 ? 1 : 0];
          const d = Math.hypot(enemy.x - w.x, enemy.y - w.y);
          if (d >= w.prevR - PR && d <= w.r + PR) {
            w.hitEnemy = true;
            enemy.revealed = 1.0;
            enemy.ghostX = enemy.x;
            enemy.ghostY = enemy.y;
            enemy.ghostLit = 1.0;
            sfxEchoHit();
            spawnSparks(enemy.x, enemy.y, 12, w.color, 180);
            // Close-range sonar blast stuns & pushes rival!
            if (d < SONAR_STUN_R && enemy.invuln <= 0) {
              enemy.stun = Math.max(enemy.stun, 0.72);
              const nx = (enemy.x - w.x) / (d || 1);
              const ny = (enemy.y - w.y) / (d || 1);
              enemy.vx += nx * 240;
              enemy.vy += ny * 240;
              addCallout('声波震晕!', enemy.x, enemy.y - 30, w.color, 0.85, 20);
            }
          }
        }
      }
      S.waves = S.waves.filter((w) => w.r < w.maxR);

      // Ambient crystal harmonic pulses so players can triangulate silently
      for (const cr of S.crystals) {
        cr.lit = Math.max(0.08, cr.lit - dt * 0.36);
        cr.pulseT -= dt;
        if (cr.pulseT <= 0) {
          cr.pulseT = 2.8 + Math.random() * 1.1;
          cr.lit = Math.max(cr.lit, 0.65);
          S.waves.push({ owner: 0, x: cr.x, y: cr.y, r: 6, prevR: 0, maxR: 135, color: PAL.crystal, hitEnemy: true });
        }
      }

      // Players
      for (const p of S.players) {
        p.sonarCd = Math.max(0, p.sonarCd - dt);
        p.surgeT = Math.max(0, p.surgeT - dt);
        p.stun = Math.max(0, p.stun - dt);
        p.invuln = Math.max(0, p.invuln - dt);
        p.revealed = Math.max(0, p.revealed - dt * 0.48);
        p.ghostLit = Math.max(0, p.ghostLit - dt * 0.42);

        const mv = p.stun > 0 ? { x: 0, y: 0 } : readMove(p.id);
        if (mv.x || mv.y) {
          p.fx = mv.x;
          p.fy = mv.y;
        }
        const spd = p.surgeT > 0 ? SURGE_SPEED : BASE_SPEED;
        p.vx = lerp(p.vx, mv.x * spd, clamp(dt * 12, 0, 1));
        p.vy = lerp(p.vy, mv.y * spd, clamp(dt * 12, 0, 1));
        p.x = clamp(p.x + p.vx * dt, PR + 6, AW - PR - 6);
        p.y = clamp(p.y + p.vy * dt, PR + 6, AH - PR - 6);

        for (const rk of ROCKS) {
          const dx = p.x - rk.x;
          const dy = p.y - rk.y;
          const d = Math.hypot(dx, dy);
          if (d < PR + rk.r - 4 && d > 1e-4) {
            p.x = rk.x + (dx / d) * (PR + rk.r - 4);
            p.y = rk.y + (dy / d) * (PR + rk.r - 4);
            rk.lit = Math.max(rk.lit, 0.35);
          }
        }

        // Collect crystals
        for (let i = 0; i < S.crystals.length; i++) {
          const cr = S.crystals[i];
          if (Math.hypot(p.x - cr.x, p.y - cr.y) < PR + 14) {
            p.crystals += 1;
            p.revealed = 1.0;
            const cx = cr.x;
            const cy = cr.y;
            S.crystals.splice(i, 1);
            spawnOneCrystal(cr.slot);
            sfxCrystal();
            spawnSparks(cx, cy, 20, PAL.crystal, 240);
            S.waves.push({ owner: 0, x: cx, y: cy, r: 8, prevR: 0, maxR: 220, color: PAL.crystal, hitEnemy: true });
            scorePoint(p, `水晶共振 +1!`, cx, cy);
            if (S.phase !== 'play') return;
            break;
          }
        }
      }

      // Close-contact stun-tag check
      const [p1, p2] = S.players;
      const dp = Math.hypot(p2.x - p1.x, p2.y - p1.y);
      if (dp < PR * 2 + 4) {
        if ((p1.surgeT > 0 || p2.stun > 0) && p2.invuln <= 0 && p1.stun <= 0) {
          tagEnemy(p1, p2);
        } else if ((p2.surgeT > 0 || p1.stun > 0) && p1.invuln <= 0 && p2.stun <= 0) {
          tagEnemy(p2, p1);
        } else if (dp > 1e-4) {
          const nx = (p2.x - p1.x) / dp;
          const ny = (p2.y - p1.y) / dp;
          const ov = (PR * 2 + 4 - dp) * 0.5;
          p1.x -= nx * ov; p1.y -= ny * ov;
          p2.x += nx * ov; p2.y += ny * ov;
          p1.revealed = Math.max(p1.revealed, 0.7);
          p2.revealed = Math.max(p2.revealed, 0.7);
        }
      }
    }

    // ---- Drawing ----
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
      c.fillStyle = PAL.void;
      c.fillRect(0, 0, W, H);

      c.save();
      c.translate(L.ox, L.oy);
      c.scale(L.s, L.s);
      if (S.shake > 0.2) {
        c.translate(Math.sin(S.time * 77.3) * S.shake, Math.cos(S.time * 91.1) * S.shake * 0.7);
      }

      // Pitch-black cavern interior
      c.fillStyle = PAL.caveBg;
      c.fillRect(0, 0, AW, AH);

      // Subtle bioluminescent boundary outline lit by sonar
      c.strokeStyle = `rgba(34,211,238,${0.18 + S.wallFlash * 0.65})`;
      c.lineWidth = 3.5;
      c.strokeRect(0, 0, AW, AH);

      // Expanding sonar rings
      for (const w of S.waves) {
        const k = w.r / w.maxR;
        c.save();
        c.globalAlpha = clamp((1 - k) * 0.85, 0, 1);
        c.strokeStyle = w.color;
        c.lineWidth = w.owner > 0 ? 3.2 : 2;
        c.beginPath();
        c.arc(w.x, w.y, w.r, 0, TAU);
        c.stroke();
        // Faint echo ring behind wave front
        if (w.r > 24) {
          c.globalAlpha *= 0.35;
          c.lineWidth = 1.5;
          c.beginPath();
          c.arc(w.x, w.y, w.r - 18, 0, TAU);
          c.stroke();
        }
        c.restore();
      }

      // Stalagmite rocks (hidden dark fill; electric contour only when lit by sonar!)
      for (const rk of ROCKS) {
        c.save();
        c.beginPath();
        c.moveTo(rk.pts[0].x, rk.pts[0].y);
        for (let i = 1; i < rk.pts.length; i++) c.lineTo(rk.pts[i].x, rk.pts[i].y);
        c.closePath();
        c.fillStyle = PAL.wallFill;
        c.fill();
        const a = 0.06 + rk.lit * 0.88;
        c.strokeStyle = rk.lit > 0.1 ? rk.litColor : PAL.wallLit;
        c.globalAlpha = a;
        c.lineWidth = 1.5 + rk.lit * 2.5;
        c.stroke();
        if (rk.lit > 0.25) {
          c.globalAlpha = rk.lit * 0.18;
          c.fillStyle = rk.litColor;
          c.fill();
        }
        c.restore();
      }

      // Resonance crystals
      for (const cr of S.crystals) {
        c.save();
        c.globalAlpha = clamp(cr.lit, 0.08, 1);
        c.translate(cr.x, cr.y);
        c.rotate(Math.sin(S.time * 2.2 + cr.slot) * 0.15);
        c.fillStyle = PAL.crystal;
        c.beginPath();
        c.moveTo(0, -14); c.lineTo(9, -3); c.lineTo(6, 13); c.lineTo(-6, 13); c.lineTo(-9, -3);
        c.closePath();
        c.fill();
        c.strokeStyle = PAL.crystalCore;
        c.lineWidth = 2;
        c.stroke();
        c.restore();
      }

      // Lingering sonar echo silhouettes (where enemy/ping was last detected!)
      for (const p of S.players) {
        if (p.ghostLit > 0.04) {
          const col = p.id === 1 ? PAL.p1 : PAL.p2;
          c.save();
          c.globalAlpha = p.ghostLit * 0.55;
          c.strokeStyle = col;
          c.lineWidth = 2;
          if (c.setLineDash) c.setLineDash([4, 4]);
          c.beginPath();
          c.arc(p.ghostX, p.ghostY, PR + 3, 0, TAU);
          c.stroke();
          c.restore();
        }
      }

      // Players (subtle bioluminescent foot ring when silent; bright glowing silhouette when pinged or surging!)
      for (const p of S.players) {
        const px = sm(p.id === 1 ? 'p1x' : 'p2x', p.x, 15, 160);
        const py = sm(p.id === 1 ? 'p1y' : 'p2y', p.y, 15, 160);
        const col = p.id === 1 ? PAL.p1 : PAL.p2;
        const vis = clamp(0.22 + p.revealed * 0.78 + (p.surgeT > 0 ? 0.6 : 0), 0.22, 1);

        c.save();
        // Faint self-navigation ring (always softly visible so neither player gets lost on shared screen)
        c.strokeStyle = col;
        c.globalAlpha = vis;
        c.lineWidth = p.surgeT > 0 ? 3.5 : 2;
        c.beginPath();
        c.arc(px, py, PR, 0, TAU);
        c.stroke();

        // Inner glow when revealed / surging / stunned
        c.globalAlpha = clamp(p.revealed * 0.65 + (p.surgeT > 0 ? 0.5 : 0.14), 0.12, 0.95);
        c.fillStyle = p.stun > 0 ? '#f87171' : col;
        c.beginPath();
        c.arc(px, py, PR - 4, 0, TAU);
        c.fill();

        // Directional sonar emitter chevron
        const ang = Math.atan2(p.fy, p.fx);
        c.translate(px, py);
        c.rotate(ang);
        c.globalAlpha = vis;
        c.fillStyle = PAL.white;
        c.beginPath();
        c.moveTo(PR + 5, 0); c.lineTo(PR - 4, -5); c.lineTo(PR - 4, 5);
        c.closePath();
        c.fill();
        c.restore();

        // Sonar cooldown arc
        const ready = p.sonarCd <= 0;
        const frac = 1 - clamp(p.sonarCd / SONAR_CD, 0, 1);
        c.strokeStyle = ready ? PAL.crystal : 'rgba(148,163,184,0.3)';
        c.lineWidth = 2;
        c.beginPath();
        c.arc(px, py, PR + 6, -Math.PI * 0.5, -Math.PI * 0.5 + frac * TAU);
        c.stroke();

        c.globalAlpha = vis;
        c.fillStyle = p.id === 1 ? PAL.p1Soft : PAL.p2Soft;
        c.font = `800 11px ${MONO}`;
        c.textAlign = 'center';
        c.textBaseline = 'bottom';
        c.fillText(p.stun > 0 ? '晕眩!' : `P${p.id}`, px, py - PR - 8);
        c.globalAlpha = 1;
      }

      // Sparks & callouts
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
        c.strokeStyle = PAL.void;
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
      c.fillStyle = 'rgba(6,11,20,0.92)';
      rr(bx, by, bw, bh, 10);
      c.fill();
      c.strokeStyle = 'rgba(34,211,238,0.45)';
      c.lineWidth = 1.5;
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
      c.fillStyle = PAL.crystal;
      c.font = `800 ${Math.round(13 * u)}px ${FONT}`;
      c.fillText(`回声深窟 · 目标 ${T}分`, W * 0.5, by + bh * 0.5);

      c.fillStyle = '#020408';
      c.fillRect(0, H - L.bottom, W, L.bottom);
      c.fillStyle = '#94a3b8';
      c.font = `600 ${Math.round(12 * u)}px ${FONT}`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('P1: WASD静默移动 + F/空格发声波脉冲&突刺  ｜  P2: IJKL/方向键 + O/回车发声波脉冲&突刺  ｜  抢水晶或震晕猎杀！', W * 0.5, H - L.bottom * 0.5);

      if (S.introCardT > 0 && S.phase !== 'matchover') {
        c.save();
        c.globalAlpha = clamp(S.introCardT, 0, 1) * 0.94;
        const cw = Math.min(540 * u, W - 30);
        const ch = 84 * u;
        const cx = (W - cw) * 0.5;
        const cy = L.oy + 14;
        c.fillStyle = 'rgba(4,7,13,0.95)';
        rr(cx, cy, cw, ch, 12);
        c.fill();
        c.strokeStyle = PAL.p1;
        c.lineWidth = 2;
        c.stroke();
        c.fillStyle = PAL.p1Soft;
        c.font = `900 ${Math.round(17 * u)}px ${FONT}`;
        c.textAlign = 'center';
        c.fillText('声波回声猎杀 · Echolocation Cave', W * 0.5, cy + 26 * u);
        c.fillStyle = '#cbd5e1';
        c.font = `600 ${Math.round(13 * u)}px ${FONT}`;
        c.fillText('黑暗洞窟里静步隐身！按 F/O 发出回声探明岩壁、水晶与对手，并触发声波突刺击晕猎杀！', W * 0.5, cy + 56 * u);
        c.restore();
      }

      if (S.phase === 'matchover') {
        c.fillStyle = 'rgba(2,4,8,0.8)';
        c.fillRect(0, 0, W, H);
        const mw = Math.min(460 * u, W - 32);
        const mh = Math.min(320 * u, H - 80);
        const mx = (W - mw) * 0.5;
        const my = (H - mh) * 0.5;
        c.fillStyle = '#0b1526';
        rr(mx, my, mw, mh, 14);
        c.fill();
        const winCol = S.winner === 1 ? PAL.p1 : PAL.p2;
        c.strokeStyle = winCol;
        c.lineWidth = 3;
        c.stroke();

        c.textAlign = 'center';
        c.fillStyle = PAL.crystal;
        c.font = `700 ${Math.round(12 * u)}px ${MONO}`;
        c.fillText('SONAR HUNT COMPLETE · 洞窟狩猎终局', W * 0.5, my + 28 * u);
        c.fillStyle = winCol;
        c.font = `900 ${Math.round(30 * u)}px ${FONT}`;
        c.fillText(`P${S.winner} 称霸暗窟！`, W * 0.5, my + 68 * u);
        c.fillStyle = PAL.white;
        c.font = `900 ${Math.round(24 * u)}px ${MONO}`;
        c.fillText(`${p1.score}  :  ${p2.score}`, W * 0.5, my + 108 * u);

        c.font = `600 ${Math.round(13 * u)}px ${FONT}`;
        c.fillStyle = '#cbd5e1';
        c.fillText(`收集水晶: P1 ${p1.crystals}  ｜  P2 ${p2.crystals}`, W * 0.5, my + 148 * u);
        c.fillText(`回声猎杀: P1 ${p1.tags}  ｜  P2 ${p2.tags}  ·  声波脉冲: ${p1.pings}/${p2.pings}`, W * 0.5, my + 176 * u);

        const rbw = Math.min(240 * u, mw - 40);
        const rbh = 44 * u;
        const rbx = (W - rbw) * 0.5;
        const rby = my + mh - rbh - 22 * u;
        rematchRect = { x: rbx, y: rby, w: rbw, h: rbh };
        c.fillStyle = S.overGuard <= 0 ? winCol : '#475569';
        rr(rbx, rby, rbw, rbh, 10);
        c.fill();
        c.fillStyle = '#04070d';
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
      if (e.code === 'KeyF' || e.code === 'Space') emitSonar(S.players[0]);
      else if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'KeyO') emitSonar(S.players[1]);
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
