// p091 - 传送门接力枪 (Portal Split-Shot)
// Visual Style: Minimalist Aperture-style white/orange/cyan test chamber
// Palette: ['#f4f6f9', '#06b6d4', '#f97316']
// Mechanics: Move & aim in a clean test chamber. Tap F/O to fire bouncing energy bolts;
// Hold F/O (0.24s) to fire a Portal Orb that alternates linked A/B portals on walls.
// Bolts warp through ANY portal pair with +38% speed boost & supercharged lethal trail!

export default {
  id: 'p091',
  mount(container, ctx) {
    const { clamp, lerp, createSeededRng, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;
    const TAU = Math.PI * 2;

    const PAL = {
      bg: '#e8edf3',
      tile: '#f6f8fb',
      tileAlt: '#eef2f7',
      grid: '#d6dfeb',
      wall: '#1e293b',
      wallTop: '#334155',
      wallEdge: '#0f172a',
      hazard: '#f59e0b',
      ink: '#0f172a',
      muted: '#64748b',
      p1: '#06b6d4',
      p1Alt: '#3b82f6',
      p1Glow: 'rgba(6,182,212,0.35)',
      p2: '#f97316',
      p2Alt: '#eab308',
      p2Glow: 'rgba(249,115,22,0.35)',
      white: '#ffffff',
    };
    const FONT = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei",system-ui,sans-serif';
    const MONO = 'ui-monospace,"SF Mono",Menlo,Consolas,monospace';

    const AW = 1000;
    const AH = 600;
    const PR = 17;
    const PLAYER_SPEED = 275;
    const BOLT_SPEED = 520;
    const PORTAL_ORB_SPEED = 760;
    const BOLT_MAX_SPEED = 1100;
    const PORTAL_HALF = 32;
    const CHARGE_HOLD = 0.22;
    const BOLT_CD = 0.34;
    const WARP_CD = 0.55;
    const DEFAULT_TARGET = 5;

    function getTargetScore() {
      const cfg = ctx.getCustomScoreConfig?.();
      const t = cfg && (cfg.targetScore || cfg.target);
      return t > 0 ? t : DEFAULT_TARGET;
    }

    const sm = (k, v, maxStep = 14, reset = 180) =>
      (ctx.smoothNet ? ctx.smoothNet(k, v, maxStep, reset) : v);

    // Symmetrical Aperture test chamber walls (all portal-accepting surfaces)
    const WALLS = [
      { x: 245, y: 115, w: 34, h: 135 },
      { x: 245, y: 350, w: 34, h: 135 },
      { x: 721, y: 115, w: 34, h: 135 },
      { x: 721, y: 350, w: 34, h: 135 },
      { x: 468, y: 215, w: 64, h: 170 },
    ];

    const decoRng = createSeededRng(91001);
    const tileMarks = Array.from({ length: 24 }, () => ({
      gx: Math.floor(decoRng() * 20),
      gy: Math.floor(decoRng() * 12),
      type: decoRng() > 0.5 ? 'cross' : 'dot',
    }));

    // View mapping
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

    // Audio helpers
    const A = ctx.audio || {};
    const tone = (f, d, t, v, sl) => { try { A.playTone && A.playTone(f, d, t, v, sl); } catch {} };
    const noise = (d, v, hp, lp) => { try { A.playNoise && A.playNoise(d, v, hp, lp); } catch {} };

    function sfxBolt(owner) {
      tone(owner === 1 ? 660 : 540, 0.08, 'triangle', 0.14, owner === 1 ? 290 : 240);
      noise(0.035, 0.06, 1800, 6800);
    }
    function sfxPortalShot(owner) {
      tone(owner === 1 ? 420 : 360, 0.14, 'sine', 0.14, owner === 1 ? 920 : 780);
    }
    function sfxPortalOpen(slot) {
      tone(slot === 0 ? 520 : 680, 0.16, 'sine', 0.16, slot === 0 ? 1040 : 1240);
      noise(0.06, 0.08, 1200, 5200);
    }
    function sfxWarp(boosted) {
      const base = boosted ? 780 : 480;
      tone(base, 0.15, 'sine', 0.18, base * 1.9);
      tone(base * 1.5, 0.11, 'triangle', 0.1, base * 2.2);
    }
    function sfxBounce() {
      tone(980, 0.04, 'triangle', 0.08, 620);
    }
    function sfxKill(supercharged) {
      tone(175, 0.34, 'sawtooth', 0.16, 48);
      noise(0.24, 0.24, 240, 4800);
      const notes = supercharged ? [587, 784, 1047, 1319] : [523, 659, 784];
      notes.forEach((f, i) => ctx.setTimeout(() => tone(f, 0.18, 'triangle', 0.13), i * 70));
    }
    function sfxVictory() {
      [523, 659, 784, 1047].forEach((f, i) => ctx.setTimeout(() => tone(f, 0.28, 'triangle', 0.15), i * 95));
    }

    // Input state (strict P1/P2 isolation)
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

    function isActionHeld(id) {
      return id === 1
        ? (held.has('KeyF') || held.has('Space'))
        : (held.has('Enter') || held.has('NumpadEnter') || held.has('KeyO'));
    }

    function makePlayer(id, x, y, fx) {
      return {
        id, x, y, vx: 0, vy: 0,
        fx, fy: 0,
        score: 0,
        cd: 0,
        warpCd: 0,
        holdT: 0,
        holding: false,
        firedPortalOnHold: false,
        nextSlot: 0, // alternates 0 (A) and 1 (B)
        alive: true,
        kills: 0,
        portalKills: 0,
        portalsPlaced: 0,
        recoil: 0,
      };
    }

    function resetRound() {
      const p1 = S.players[0];
      const p2 = S.players[1];
      p1.x = 115; p1.y = 300; p1.vx = 0; p1.vy = 0; p1.fx = 1; p1.fy = 0;
      p2.x = 885; p2.y = 300; p2.vx = 0; p2.vy = 0; p2.fx = -1; p2.fy = 0;
      for (const p of S.players) {
        p.alive = true;
        p.cd = 0.2;
        p.warpCd = 0;
        p.holdT = 0;
        p.holding = false;
        p.firedPortalOnHold = false;
        p.nextSlot = 0;
        p.recoil = 0;
      }
      // Starter linked portal pairs so players experience portal warps immediately!
      S.portals = [
        { owner: 1, slot: 0, x: 500, y: 0, nx: 0, ny: 1, pulse: 1 },
        { owner: 1, slot: 1, x: 500, y: AH, nx: 0, ny: -1, pulse: 1 },
        { owner: 2, slot: 0, x: 279, y: 182, nx: 1, ny: 0, pulse: 1 },
        { owner: 2, slot: 1, x: 721, y: 418, nx: -1, ny: 0, pulse: 1 },
      ];
      S.bolts = [];
      S.orbs = [];
      S.phase = 'intro';
      S.phaseT = 0.72;
      S.winnerBanner = null;
      updateHud();
    }

    function resetMatch() {
      held.clear();
      S = {
        time: 0,
        round: 1,
        phase: 'intro', // intro | play | roundEnd | matchover
        phaseT: 0.75,
        hitStop: 0,
        shake: 0,
        winner: 0,
        overGuard: 0,
        introCardT: 3.6,
        boltSlotSeq: 0,
        players: [makePlayer(1, 115, 300, 1), makePlayer(2, 885, 300, -1)],
        portals: [],
        bolts: [],
        orbs: [],
        sparks: [],
        rings: [],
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
      ctx.setHudInfo(`P1 ${p1.score} : ${p2.score} P2 · 第${S.round}回合 · 穿门加速 (先得${getTargetScore()}分)`);
    }

    function addCallout(text, x, y, color, dur = 1.0, size = 22) {
      S.callouts.push({ text, x: clamp(x, 80, AW - 80), y: clamp(y, 50, AH - 40), color, life: dur, max: dur, size });
      if (S.callouts.length > 10) S.callouts.shift();
    }

    function spawnSparks(x, y, n, color, speed = 260) {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * TAU;
        const sp = speed * (0.3 + Math.random() * 0.9);
        S.sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.22 + Math.random() * 0.25, max: 0.47, color, r: 2 + Math.random() * 3 });
      }
      if (S.sparks.length > 260) S.sparks.splice(0, S.sparks.length - 260);
    }

    function spawnRing(x, y, r0, r1, color, dur = 0.34, lw = 3) {
      S.rings.push({ x, y, r0, r1, color, life: dur, max: dur, lw });
      if (S.rings.length > 36) S.rings.shift();
    }

    function findLinkedPortal(portal) {
      for (const q of S.portals) {
        if (q.owner === portal.owner && q.slot !== portal.slot) return q;
      }
      return null;
    }

    function setPortal(owner, slot, x, y, nx, ny) {
      // Clamp away from corners so portal oval fits neatly on surface
      let px = x;
      let py = y;
      if (Math.abs(ny) > 0.5) px = clamp(px, PORTAL_HALF + 8, AW - PORTAL_HALF - 8);
      if (Math.abs(nx) > 0.5) py = clamp(py, PORTAL_HALF + 8, AH - PORTAL_HALF - 8);

      // Avoid stacking right on top of another portal
      for (let i = S.portals.length - 1; i >= 0; i--) {
        const ex = S.portals[i];
        if (ex.owner === owner && ex.slot === slot) {
          S.portals.splice(i, 1);
        } else if (Math.hypot(ex.x - px, ex.y - py) < 38) {
          // Gently displace slightly along tangent if overlapping enemy portal
          const tx = -ny;
          const ty = nx;
          px = clamp(px + tx * 44, 34, AW - 34);
          py = clamp(py + ty * 44, 34, AH - 34);
        }
      }
      S.portals.push({ owner, slot, x: px, y: py, nx, ny, pulse: 1 });
      const col = owner === 1 ? (slot === 0 ? PAL.p1 : PAL.p1Alt) : (slot === 0 ? PAL.p2 : PAL.p2Alt);
      spawnRing(px, py, 8, 52, col, 0.36, 4);
      spawnSparks(px, py, 14, col, 220);
      sfxPortalOpen(slot);
    }

    function fireBolt(p) {
      if (p.cd > 0 || !p.alive) return;
      p.cd = BOLT_CD;
      p.recoil = 1;
      const slot = S.boltSlotSeq % 20;
      S.boltSlotSeq += 1;
      const bx = p.x + p.fx * (PR + 7);
      const by = p.y + p.fy * (PR + 7);
      S.bolts.push({
        slot,
        owner: p.id,
        x: bx,
        y: by,
        vx: p.fx * BOLT_SPEED,
        vy: p.fy * BOLT_SPEED,
        bounces: 3,
        warps: 0,
        warpCd: 0,
        life: 3.8,
        trail: [{ x: bx, y: by }],
      });
      if (S.bolts.length > 18) S.bolts.shift();
      sfxBolt(p.id);
      spawnSparks(bx, by, 5, p.id === 1 ? PAL.p1 : PAL.p2, 140);
    }

    function firePortalOrb(p) {
      if (!p.alive) return;
      const slot = p.nextSlot;
      p.nextSlot = 1 - p.nextSlot;
      p.portalsPlaced += 1;
      p.recoil = 0.85;
      p.cd = 0.18;
      const ox = p.x + p.fx * (PR + 6);
      const oy = p.y + p.fy * (PR + 6);
      S.orbs.push({
        id: (S.boltSlotSeq++) % 12,
        owner: p.id,
        slot,
        x: ox,
        y: oy,
        vx: p.fx * PORTAL_ORB_SPEED,
        vy: p.fy * PORTAL_ORB_SPEED,
        life: 2.0,
      });
      sfxPortalShot(p.id);
      addCallout(slot === 0 ? '门-A!' : '门-B!', p.x, p.y - 34, p.id === 1 ? PAL.p1 : PAL.p2, 0.55, 16);
    }

    function resolveCircleWall(ent, r) {
      let hit = null;
      if (ent.x < r) { ent.x = r; hit = { x: 0, y: ent.y, nx: 1, ny: 0 }; }
      else if (ent.x > AW - r) { ent.x = AW - r; hit = { x: AW, y: ent.y, nx: -1, ny: 0 }; }
      if (ent.y < r) { ent.y = r; hit = { x: ent.x, y: 0, nx: 0, ny: 1 }; }
      else if (ent.y > AH - r) { ent.y = AH - r; hit = { x: ent.x, y: AH, nx: 0, ny: -1 }; }

      for (const w of WALLS) {
        const cx = clamp(ent.x, w.x, w.x + w.w);
        const cy = clamp(ent.y, w.y, w.y + w.h);
        const dx = ent.x - cx;
        const dy = ent.y - cy;
        const d2 = dx * dx + dy * dy;
        if (d2 < r * r) {
          let nx = 0;
          let ny = 0;
          let surfX = cx;
          let surfY = cy;
          if (d2 > 1e-6) {
            const d = Math.sqrt(d2);
            nx = dx / d;
            ny = dy / d;
            ent.x = cx + nx * r;
            ent.y = cy + ny * r;
            // Snap normal to axis for crisp wall alignment
            if (Math.abs(nx) >= Math.abs(ny)) { nx = nx > 0 ? 1 : -1; ny = 0; }
            else { ny = ny > 0 ? 1 : -1; nx = 0; }
          } else {
            const dl = Math.abs(ent.x - w.x);
            const dr = Math.abs(w.x + w.w - ent.x);
            const dt = Math.abs(ent.y - w.y);
            const db = Math.abs(w.y + w.h - ent.y);
            const m = Math.min(dl, dr, dt, db);
            if (m === dl) { nx = -1; ent.x = w.x - r; surfX = w.x; }
            else if (m === dr) { nx = 1; ent.x = w.x + w.w + r; surfX = w.x + w.w; }
            else if (m === dt) { ny = -1; ent.y = w.y - r; surfY = w.y; }
            else { ny = 1; ent.y = w.y + w.h + r; surfY = w.y + w.h; }
          }
          hit = { x: surfX, y: surfY, nx, ny };
        }
      }
      return hit;
    }

    function checkPortalTouch(x, y, rad) {
      for (const pt of S.portals) {
        // Portal lies along tangent vector (-ny, nx)
        const tx = -pt.ny;
        const ty = pt.nx;
        const rx = x - pt.x;
        const ry = y - pt.y;
        const along = Math.abs(rx * tx + ry * ty);
        const perp = rx * pt.nx + ry * pt.ny;
        if (along < PORTAL_HALF + rad * 0.4 && perp >= -14 && perp <= rad + 10) {
          return pt;
        }
      }
      return null;
    }

    function killPlayer(victim, bolt) {
      if (!victim.alive || S.phase !== 'play') return;
      victim.alive = false;
      const killer = S.players[victim.id === 1 ? 1 : 0];
      killer.score += 1;
      killer.kills += 1;
      const warped = bolt.warps > 0;
      if (warped) killer.portalKills += 1;

      const col = killer.id === 1 ? PAL.p1 : PAL.p2;
      spawnSparks(victim.x, victim.y, 34, col, 380);
      spawnSparks(victim.x, victim.y, 16, PAL.white, 260);
      spawnRing(victim.x, victim.y, 10, 125, col, 0.45, 5);
      addCallout(warped ? '传送穿杀!!' : '命中得分!', victim.x, victim.y - 38, col, 1.3, warped ? 32 : 26);

      S.hitStop = 0.1;
      S.shake = warped ? 14 : 9;
      S.phase = 'roundEnd';
      S.phaseT = 1.45;
      S.winnerBanner = {
        title: warped ? `P${killer.id} 传送穿杀!` : `P${killer.id} 击中得分!`,
        sub: warped ? `弹丸经 ${bolt.warps} 次跃迁加速命中` : `当前比分 ${S.players[0].score} : ${S.players[1].score}`,
        color: col,
      };
      sfxKill(warped);
      ctx.reportScore(Math.max(S.players[0].score, S.players[1].score));
      updateHud();
    }

    function update(dtRaw) {
      const dt = clamp(dtRaw || 1 / 60, 0.001, 0.05);
      S.time += dt;
      if (S.introCardT > 0) S.introCardT = Math.max(0, S.introCardT - dt);
      S.shake = Math.max(0, S.shake - dt * 36);

      // FX updates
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
      for (const pt of S.portals) pt.pulse = Math.max(0, pt.pulse - dt * 2.2);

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

      // Active gameplay: players
      for (const p of S.players) {
        if (!p.alive) continue;
        p.cd = Math.max(0, p.cd - dt);
        p.warpCd = Math.max(0, p.warpCd - dt);
        p.recoil = Math.max(0, p.recoil - dt * 6);

        const mv = readMove(p.id);
        if (mv.x || mv.y) {
          p.fx = mv.x;
          p.fy = mv.y;
        }
        p.vx = lerp(p.vx, mv.x * PLAYER_SPEED, clamp(dt * 14, 0, 1));
        p.vy = lerp(p.vy, mv.y * PLAYER_SPEED, clamp(dt * 14, 0, 1));
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        resolveCircleWall(p, PR);

        // Player portal walking
        if (p.warpCd <= 0) {
          const pt = checkPortalTouch(p.x, p.y, PR);
          if (pt) {
            const exit = findLinkedPortal(pt);
            if (exit) {
              p.x = exit.x + exit.nx * (PR + 10);
              p.y = exit.y + exit.ny * (PR + 10);
              p.vx = exit.nx * PLAYER_SPEED * 0.9;
              p.vy = exit.ny * PLAYER_SPEED * 0.9;
              p.fx = exit.nx;
              p.fy = exit.ny;
              p.warpCd = WARP_CD;
              pt.pulse = 1;
              exit.pulse = 1;
              sfxWarp(false);
              spawnRing(exit.x, exit.y, 10, 48, exit.owner === 1 ? PAL.p1 : PAL.p2, 0.3, 3);
              addCallout('跃迁!', exit.x, exit.y - 30, exit.owner === 1 ? PAL.p1 : PAL.p2, 0.6, 16);
            }
          }
        }

        // Hold-for-Portal / Tap-for-Bolt action handling
        const actDown = isActionHeld(p.id);
        if (actDown) {
          if (!p.holding) {
            p.holding = true;
            p.holdT = 0;
            p.firedPortalOnHold = false;
          } else {
            p.holdT += dt;
            if (!p.firedPortalOnHold && p.holdT >= CHARGE_HOLD) {
              p.firedPortalOnHold = true;
              firePortalOrb(p);
            }
          }
        } else if (p.holding) {
          if (!p.firedPortalOnHold) {
            fireBolt(p);
          }
          p.holding = false;
          p.holdT = 0;
          p.firedPortalOnHold = false;
        }
      }

      // Separate overlapping players
      const [p1, p2] = S.players;
      if (p1.alive && p2.alive) {
        const dx = p2.x - p1.x;
        const dy = p2.y - p1.y;
        const d = Math.hypot(dx, dy);
        if (d < PR * 2 && d > 1e-4) {
          const ov = (PR * 2 - d) * 0.5;
          p1.x -= (dx / d) * ov; p1.y -= (dy / d) * ov;
          p2.x += (dx / d) * ov; p2.y += (dy / d) * ov;
        }
      }

      // Portal orbs (2 substeps)
      for (const o of S.orbs) {
        o.life -= dt;
        for (let sub = 0; sub < 2 && o.life > 0; sub++) {
          o.x += o.vx * dt * 0.5;
          o.y += o.vy * dt * 0.5;
          const hit = resolveCircleWall(o, 6);
          if (hit) {
            setPortal(o.owner, o.slot, hit.x, hit.y, hit.nx, hit.ny);
            o.life = 0;
          }
        }
      }
      S.orbs = S.orbs.filter((o) => o.life > 0);

      // Energy bolts (2 substeps to prevent wall/portal tunneling)
      for (const b of S.bolts) {
        b.life -= dt;
        b.warpCd = Math.max(0, b.warpCd - dt);
        for (let sub = 0; sub < 2 && b.life > 0 && S.phase === 'play'; sub++) {
          b.x += b.vx * dt * 0.5;
          b.y += b.vy * dt * 0.5;

          // Check portal warp first
          if (b.warpCd <= 0) {
            const pt = checkPortalTouch(b.x, b.y, 8);
            if (pt) {
              const exit = findLinkedPortal(pt);
              if (exit) {
                const spd = Math.min(BOLT_MAX_SPEED, Math.hypot(b.vx, b.vy) * 1.36);
                // Preserve slight tangential deflection while ejecting along exit normal
                const inDotT = (b.vx * (-pt.ny) + b.vy * pt.nx) / (Math.hypot(b.vx, b.vy) || 1);
                const exTx = -exit.ny;
                const exTy = exit.nx;
                let dirX = exit.nx + exTx * clamp(inDotT * 0.35, -0.35, 0.35);
                let dirY = exit.ny + exTy * clamp(inDotT * 0.35, -0.35, 0.35);
                const dn = Math.hypot(dirX, dirY) || 1;
                dirX /= dn; dirY /= dn;
                b.x = exit.x + exit.nx * 14;
                b.y = exit.y + exit.ny * 14;
                b.vx = dirX * spd;
                b.vy = dirY * spd;
                b.warps += 1;
                b.bounces = Math.min(6, b.bounces + 2);
                b.warpCd = 0.14;
                b.trail = [{ x: b.x, y: b.y }];
                pt.pulse = 1;
                exit.pulse = 1;
                sfxWarp(true);
                const col = exit.owner === 1 ? PAL.p1 : PAL.p2;
                spawnRing(exit.x, exit.y, 6, 44, col, 0.28, 3);
                spawnSparks(exit.x, exit.y, 10, PAL.white, 240);
                addCallout(`加速×${b.warps}!`, exit.x, exit.y - 26, col, 0.65, 16);
                continue;
              }
            }
          }

          // Wall bounce
          const hit = resolveCircleWall(b, 6);
          if (hit) {
            if (b.bounces > 0) {
              b.bounces -= 1;
              const dot = b.vx * hit.nx + b.vy * hit.ny;
              b.vx -= 2 * dot * hit.nx;
              b.vy -= 2 * dot * hit.ny;
              sfxBounce();
              spawnSparks(b.x, b.y, 5, b.owner === 1 ? PAL.p1 : PAL.p2, 130);
            } else {
              b.life = 0;
              spawnSparks(b.x, b.y, 8, PAL.muted, 150);
              break;
            }
          }

          // Player hit check (enemy bolt hits you; own bolt doesn't self-kill so portal play stays fearless)
          for (const p of S.players) {
            if (!p.alive || p.id === b.owner) continue;
            const d = Math.hypot(p.x - b.x, p.y - b.y);
            if (d < PR + 7) {
              b.life = 0;
              killPlayer(p, b);
              break;
            }
          }
        }
        b.trail.push({ x: b.x, y: b.y });
        if (b.trail.length > (b.warps > 0 ? 11 : 6)) b.trail.shift();
      }
      S.bolts = S.bolts.filter((b) => b.life > 0);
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

    function drawChamber() {
      c.fillStyle = PAL.bg;
      c.fillRect(0, 0, W, H);

      c.save();
      c.translate(L.ox, L.oy);
      c.scale(L.s, L.s);

      // Subtle deterministic screen shake
      if (S.shake > 0.2) {
        c.translate(Math.sin(S.time * 79.3) * S.shake, Math.cos(S.time * 91.7) * S.shake * 0.7);
      }

      // Aperture tiled lab floor
      c.fillStyle = PAL.tile;
      c.fillRect(0, 0, AW, AH);
      for (let gx = 0; gx < 20; gx++) {
        for (let gy = 0; gy < 12; gy++) {
          if ((gx + gy) % 2 === 1) {
            c.fillStyle = PAL.tileAlt;
            c.fillRect(gx * 50, gy * 50, 50, 50);
          }
        }
      }
      c.strokeStyle = PAL.grid;
      c.lineWidth = 1;
      for (let x = 0; x <= AW; x += 50) {
        c.beginPath(); c.moveTo(x, 0); c.lineTo(x, AH); c.stroke();
      }
      for (let y = 0; y <= AH; y += 50) {
        c.beginPath(); c.moveTo(0, y); c.lineTo(AW, y); c.stroke();
      }
      // Subtle lab calibration crosses
      c.strokeStyle = 'rgba(100,116,139,0.22)';
      for (const tm of tileMarks) {
        const cx = tm.gx * 50 + 25;
        const cy = tm.gy * 50 + 25;
        if (tm.type === 'cross') {
          c.beginPath(); c.moveTo(cx - 4, cy); c.lineTo(cx + 4, cy); c.moveTo(cx, cy - 4); c.lineTo(cx, cy + 4); c.stroke();
        } else {
          c.fillStyle = 'rgba(100,116,139,0.18)';
          c.beginPath(); c.arc(cx, cy, 2, 0, TAU); c.fill();
        }
      }

      // Chamber test-number watermark
      c.fillStyle = 'rgba(15,23,42,0.06)';
      c.font = `900 92px ${MONO}`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('CHAMBER 091', AW * 0.5, AH * 0.5);

      // Linked portal energy filaments (faint dashed tether connecting A <-> B)
      for (const owner of [1, 2]) {
        const a = S.portals.find((pt) => pt.owner === owner && pt.slot === 0);
        const b = S.portals.find((pt) => pt.owner === owner && pt.slot === 1);
        if (a && b) {
          c.save();
          if (c.setLineDash) c.setLineDash([6, 8]);
          c.strokeStyle = owner === 1 ? 'rgba(6,182,212,0.18)' : 'rgba(249,115,22,0.18)';
          c.lineWidth = 2;
          c.beginPath();
          c.moveTo(a.x + a.nx * 8, a.y + a.ny * 8);
          c.lineTo(b.x + b.nx * 8, b.y + b.ny * 8);
          c.stroke();
          c.restore();
        }
      }

      // Walls (beveled test panels)
      for (const w of WALLS) {
        c.fillStyle = 'rgba(15,23,42,0.12)';
        c.fillRect(w.x + 5, w.y + 6, w.w, w.h);
        c.fillStyle = PAL.wall;
        rr(w.x, w.y, w.w, w.h, 4);
        c.fill();
        c.fillStyle = PAL.wallTop;
        c.fillRect(w.x + 4, w.y + 4, w.w - 8, w.h - 8);
        c.strokeStyle = PAL.wallEdge;
        c.lineWidth = 2;
        c.strokeRect(w.x, w.y, w.w, w.h);
        // White portal-receptive inner panel strip
        c.fillStyle = 'rgba(248,250,252,0.15)';
        c.fillRect(w.x + 8, w.y + 10, w.w - 16, w.h - 20);
      }

      // Outer chamber frame with Aperture caution corner notches
      c.strokeStyle = PAL.wallEdge;
      c.lineWidth = 6;
      c.strokeRect(-3, -3, AW + 6, AH + 6);

      // Portals
      for (const pt of S.portals) {
        const col = pt.owner === 1 ? (pt.slot === 0 ? PAL.p1 : PAL.p1Alt) : (pt.slot === 0 ? PAL.p2 : PAL.p2Alt);
        const angle = Math.atan2(pt.ny, pt.nx);
        const scalePulse = 1 + pt.pulse * 0.25 + Math.sin(S.time * 7 + pt.slot) * 0.04;
        c.save();
        c.translate(pt.x + pt.nx * 3, pt.y + pt.ny * 3);
        c.rotate(angle);
        // Outer glow
        c.fillStyle = col;
        c.globalAlpha = 0.24 + pt.pulse * 0.25;
        c.beginPath();
        c.ellipse(0, 0, 14 * scalePulse, (PORTAL_HALF + 8) * scalePulse, 0, 0, TAU);
        c.fill();
        // Bright aperture rim
        c.globalAlpha = 1;
        c.fillStyle = '#0b1324';
        c.beginPath();
        c.ellipse(0, 0, 6.5, PORTAL_HALF * scalePulse, 0, 0, TAU);
        c.fill();
        c.strokeStyle = col;
        c.lineWidth = 4.5;
        c.stroke();
        // Inner white specular
        c.strokeStyle = PAL.white;
        c.lineWidth = 1.5;
        c.beginPath();
        c.ellipse(1, 0, 3.5, PORTAL_HALF * 0.72 * scalePulse, 0, 0, TAU);
        c.stroke();
        // Label A/B
        c.fillStyle = col;
        c.font = `800 11px ${MONO}`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(pt.slot === 0 ? 'A' : 'B', 16, 0);
        c.restore();
      }

      // Portal Orbs in flight
      for (const o of S.orbs) {
        const ox = sm(`o${o.id}x`, o.x, 22, 220);
        const oy = sm(`o${o.id}y`, o.y, 22, 220);
        const col = o.owner === 1 ? (o.slot === 0 ? PAL.p1 : PAL.p1Alt) : (o.slot === 0 ? PAL.p2 : PAL.p2Alt);
        c.fillStyle = col;
        c.beginPath();
        c.arc(ox, oy, 8, 0, TAU);
        c.fill();
        c.strokeStyle = PAL.white;
        c.lineWidth = 2;
        c.stroke();
      }

      // Energy Bolts
      for (const b of S.bolts) {
        const bx = sm(`b${b.slot}x`, b.x, 22, 220);
        const by = sm(`b${b.slot}y`, b.y, 22, 220);
        const col = b.owner === 1 ? PAL.p1 : PAL.p2;
        const superC = b.warps > 0;
        if (b.trail.length > 1) {
          c.beginPath();
          c.moveTo(b.trail[0].x, b.trail[0].y);
          for (let i = 1; i < b.trail.length; i++) c.lineTo(b.trail[i].x, b.trail[i].y);
          c.lineTo(bx, by);
          c.strokeStyle = superC ? '#fde047' : col;
          c.lineWidth = superC ? 8 : 5;
          c.lineCap = 'round';
          c.globalAlpha = superC ? 0.65 : 0.4;
          c.stroke();
          c.globalAlpha = 1;
        }
        c.fillStyle = superC ? '#fef08a' : col;
        c.beginPath();
        c.arc(bx, by, superC ? 9 : 6.5, 0, TAU);
        c.fill();
        c.fillStyle = PAL.white;
        c.beginPath();
        c.arc(bx, by, superC ? 4.5 : 3, 0, TAU);
        c.fill();
      }

      // Players
      for (const p of S.players) {
        if (!p.alive) continue;
        const px = sm(p.id === 1 ? 'p1x' : 'p2x', p.x, 15, 160);
        const py = sm(p.id === 1 ? 'p1y' : 'p2y', p.y, 15, 160);
        const col = p.id === 1 ? PAL.p1 : PAL.p2;
        const alt = p.id === 1 ? PAL.p1Alt : PAL.p2Alt;
        const ang = Math.atan2(p.fy, p.fx);

        // Subtle laser aim sightline
        c.save();
        if (c.setLineDash) c.setLineDash([5, 7]);
        c.strokeStyle = p.id === 1 ? 'rgba(6,182,212,0.34)' : 'rgba(249,115,22,0.34)';
        c.lineWidth = 1.6;
        c.beginPath();
        c.moveTo(px + p.fx * (PR + 6), py + p.fy * (PR + 6));
        c.lineTo(px + p.fx * 115, py + p.fy * 115);
        c.stroke();
        c.restore();

        // Portal hold charge ring
        if (p.holding && !p.firedPortalOnHold) {
          const prog = clamp(p.holdT / CHARGE_HOLD, 0, 1);
          c.strokeStyle = p.nextSlot === 0 ? col : alt;
          c.lineWidth = 3.5;
          c.beginPath();
          c.arc(px, py, PR + 9, -Math.PI * 0.5, -Math.PI * 0.5 + prog * TAU);
          c.stroke();
        }

        // Drop shadow
        c.fillStyle = 'rgba(15,23,42,0.16)';
        c.beginPath();
        c.ellipse(px + 2, py + 7, PR * 0.95, PR * 0.72, 0, 0, TAU);
        c.fill();

        // Aperture android chassis
        c.save();
        c.translate(px, py);
        c.rotate(ang);
        const rec = p.recoil * 4;
        // Gun barrel
        c.fillStyle = PAL.wall;
        rr(6 - rec, -5.5, 20, 11, 3);
        c.fill();
        c.fillStyle = p.nextSlot === 0 ? col : alt;
        c.fillRect(14 - rec, -2.5, 9, 5);
        // Body circle
        c.fillStyle = PAL.white;
        c.beginPath();
        c.arc(0, 0, PR, 0, TAU);
        c.fill();
        c.strokeStyle = PAL.wall;
        c.lineWidth = 3;
        c.stroke();
        // Colored core ring
        c.strokeStyle = col;
        c.lineWidth = 4;
        c.beginPath();
        c.arc(0, 0, PR - 6, 0, TAU);
        c.stroke();
        // Eye optic
        c.fillStyle = col;
        c.beginPath();
        c.arc(6, 0, 4, 0, TAU);
        c.fill();
        c.restore();

        // Player badge
        c.fillStyle = PAL.ink;
        c.font = `800 11px ${MONO}`;
        c.textAlign = 'center';
        c.textBaseline = 'bottom';
        c.fillText(`P${p.id}`, px, py - PR - 7);
      }

      // Rings & Sparks & Callouts
      for (const r of S.rings) {
        const k = 1 - r.life / r.max;
        const rad = lerp(r.r0, r.r1, k);
        c.strokeStyle = r.color;
        c.globalAlpha = clamp(1 - k, 0, 1);
        c.lineWidth = r.lw * (1 - k * 0.6);
        c.beginPath();
        c.arc(r.x, r.y, rad, 0, TAU);
        c.stroke();
        c.globalAlpha = 1;
      }
      for (const sp of S.sparks) {
        c.globalAlpha = clamp(sp.life / sp.max, 0, 1);
        c.fillStyle = sp.color;
        c.beginPath();
        c.arc(sp.x, sp.y, sp.r, 0, TAU);
        c.fill();
      }
      c.globalAlpha = 1;
      for (const co of S.callouts) {
        const k = 1 - co.life / co.max;
        c.globalAlpha = clamp(co.life / Math.min(0.3, co.max), 0, 1);
        c.font = `900 ${co.size}px ${FONT}`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.lineWidth = 4;
        c.strokeStyle = PAL.white;
        c.strokeText(co.text, co.x, co.y - k * 24);
        c.fillStyle = co.color;
        c.fillText(co.text, co.x, co.y - k * 24);
      }
      c.globalAlpha = 1;

      c.restore();
    }

    function drawUI() {
      const u = L.ui;
      const [p1, p2] = S.players;
      const T = getTargetScore();

      // Top Aperture scoreboard bar
      const bw = Math.min(480 * u, W - 24);
      const bh = 42 * u;
      const bx = (W - bw) * 0.5;
      const by = 8;
      c.fillStyle = 'rgba(255,255,255,0.92)';
      rr(bx, by, bw, bh, 10);
      c.fill();
      c.strokeStyle = '#cbd5e1';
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
      c.fillStyle = PAL.ink;
      c.font = `800 ${Math.round(13 * u)}px ${MONO}`;
      c.fillText(`ROUND ${S.round} · TARGET ${T}`, W * 0.5, by + bh * 0.5);

      // Bottom control strip
      c.fillStyle = 'rgba(15,23,42,0.82)';
      c.fillRect(0, H - L.bottom, W, L.bottom);
      c.fillStyle = '#e2e8f0';
      c.font = `600 ${Math.round(12 * u)}px ${FONT}`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('P1: WASD移动 · 短按F/空格发射光弹 · 长按F开传送门  ｜  P2: IJKL/方向键 · 短按O/回车开火 · 长按O开传送门', W * 0.5, H - L.bottom * 0.5);

      // Intro rules card
      if (S.introCardT > 0 && S.phase !== 'matchover') {
        const a = clamp(S.introCardT, 0, 1);
        c.save();
        c.globalAlpha = a * 0.94;
        const cw = Math.min(540 * u, W - 30);
        const ch = 84 * u;
        const cx = (W - cw) * 0.5;
        const cy = L.oy + 14;
        c.fillStyle = 'rgba(15,23,42,0.92)';
        rr(cx, cy, cw, ch, 12);
        c.fill();
        c.strokeStyle = PAL.p1;
        c.lineWidth = 2;
        c.stroke();
        c.fillStyle = PAL.white;
        c.font = `900 ${Math.round(17 * u)}px ${FONT}`;
        c.textAlign = 'center';
        c.fillText('传送门接力枪 · Portal Split-Shot', W * 0.5, cy + 26 * u);
        c.fillStyle = '#cbd5e1';
        c.font = `600 ${Math.round(13 * u)}px ${FONT}`;
        c.fillText('短按发射反弹光弹 · 长按在墙面架设 A/B 传送门 · 光弹穿门大幅加速狙杀对手！', W * 0.5, cy + 56 * u);
        c.restore();
      }

      // Round winner banner
      if (S.winnerBanner && S.phase === 'roundEnd') {
        const cw = Math.min(390 * u, W - 40);
        const ch = 78 * u;
        const cx = (W - cw) * 0.5;
        const cy = (H - ch) * 0.5;
        c.fillStyle = 'rgba(15,23,42,0.92)';
        rr(cx, cy, cw, ch, 12);
        c.fill();
        c.strokeStyle = S.winnerBanner.color;
        c.lineWidth = 2.5;
        c.stroke();
        c.fillStyle = S.winnerBanner.color;
        c.font = `900 ${Math.round(24 * u)}px ${FONT}`;
        c.textAlign = 'center';
        c.fillText(S.winnerBanner.title, W * 0.5, cy + 30 * u);
        c.fillStyle = '#e2e8f0';
        c.font = `600 ${Math.round(13 * u)}px ${FONT}`;
        c.fillText(S.winnerBanner.sub, W * 0.5, cy + 57 * u);
      }

      // Matchover modal
      if (S.phase === 'matchover') {
        c.fillStyle = 'rgba(15,23,42,0.72)';
        c.fillRect(0, 0, W, H);
        const mw = Math.min(460 * u, W - 32);
        const mh = Math.min(320 * u, H - 80);
        const mx = (W - mw) * 0.5;
        const my = (H - mh) * 0.5;
        c.fillStyle = PAL.tile;
        rr(mx, my, mw, mh, 14);
        c.fill();
        const winCol = S.winner === 1 ? PAL.p1 : PAL.p2;
        c.strokeStyle = winCol;
        c.lineWidth = 3;
        c.stroke();

        c.textAlign = 'center';
        c.fillStyle = PAL.muted;
        c.font = `700 ${Math.round(12 * u)}px ${MONO}`;
        c.fillText('TEST COMPLETE · 实验结束', W * 0.5, my + 28 * u);
        c.fillStyle = winCol;
        c.font = `900 ${Math.round(30 * u)}px ${FONT}`;
        c.fillText(`P${S.winner} 获胜！`, W * 0.5, my + 68 * u);
        c.fillStyle = PAL.ink;
        c.font = `900 ${Math.round(24 * u)}px ${MONO}`;
        c.fillText(`${p1.score}  :  ${p2.score}`, W * 0.5, my + 108 * u);

        c.font = `600 ${Math.round(13 * u)}px ${FONT}`;
        c.fillStyle = PAL.muted;
        c.fillText(`穿门击杀: P1 ${p1.portalKills} 次  ｜  P2 ${p2.portalKills} 次`, W * 0.5, my + 150 * u);
        c.fillText(`架设传送门: P1 ${p1.portalsPlaced} 扇  ｜  P2 ${p2.portalsPlaced} 扇`, W * 0.5, my + 178 * u);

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

    function render() {
      drawChamber();
      drawUI();
    }

    // Input wiring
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
