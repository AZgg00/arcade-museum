// p017 - 双人黑洞引力争夺 (2P Gravity Orbit Clash)
// Visual Style: 深空星盘全息轨 (工业与科技 / Deep-Space Astrolabe Holographic Orbital Console)
// Palette: ['#070b1a', '#38bdf8', '#f43f5e']

export default {
  id: 'p017',
  mount(container, ctx) {
    const { clamp, lerp, dist, createHiDPICanvas, createSeededRng } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w, H = view.h;

    const PAL = {
      bg: '#070b1a',
      bgDeep: '#040712',
      grid: 'rgba(56, 189, 248, 0.14)',
      gridBright: 'rgba(56, 189, 248, 0.34)',
      p1: '#38bdf8',
      p1Glow: '#7dd3fc',
      p2: '#f43f5e',
      p2Glow: '#fda4af',
      core: '#fbbf24',
      coreBright: '#fef08a',
      horizon: '#a855f7',
      danger: '#ef4444',
      text: '#e2e8f0',
      muted: '#94a3b8',
    };

    const TARGET_WINS = 5;
    const MAX_SHIELDS = 3;
    const CORES_FOR_SUPERNOVA = 5;
    const held = new Set();

    // Persistent deterministic starfield & astrolabe dust
    const rng = createSeededRng(1252026);
    const stars = Array.from({ length: 130 }, () => ({
      x: rng(),
      y: rng(),
      r: 0.6 + rng() * 1.6,
      a: 0.2 + rng() * 0.75,
      tw: rng() * Math.PI * 2,
      sp: 0.8 + rng() * 2.2,
      tint: rng() < 0.2 ? '#38bdf8' : rng() < 0.35 ? '#fda4af' : '#e2e8f0',
    }));

    let rematchRect = { x: 0, y: 0, w: 0, h: 0 };
    let state = null;

    function getArena() {
      const topPad = 68;
      const botPad = 48;
      const cx = W * 0.5;
      const cy = topPad + (H - topPad - botPad) * 0.5;
      const arenaR = Math.max(115, Math.min(W * 0.44, (H - topPad - botPad) * 0.46));
      return { cx, cy, arenaR };
    }

    function makeShip(id, name, color, glow, anglePos) {
      const { cx, cy, arenaR } = getArena();
      const orbitR = arenaR * 0.62;
      const x = cx + Math.cos(anglePos) * orbitR;
      const y = cy + Math.sin(anglePos) * orbitR;
      // Tangential counter-clockwise orbital velocity for immediate graceful orbit
      const tangAngle = anglePos + Math.PI * 0.5;
      const v0 = Math.sqrt(36000 / Math.max(80, orbitR)) * 0.92;
      return {
        id,
        name,
        color,
        glow,
        x,
        y,
        vx: Math.cos(tangAngle) * v0,
        vy: Math.sin(tangAngle) * v0,
        angle: tangAngle,
        radius: 14,
        shields: MAX_SHIELDS,
        overdrive: 0,
        invuln: 0.5,
        thrusting: false,
        pulseCd: 0,
        roundCores: 0,
        alive: true,
        trail: [],
        shieldSpin: 0,
        hitFlash: 0,
      };
    }

    function spawnCore(existing) {
      const { cx, cy, arenaR } = getArena();
      let bestAngle = Math.random() * Math.PI * 2;
      let bestR = arenaR * (0.44 + Math.random() * 0.38);
      for (let tries = 0; tries < 8; tries++) {
        const a = Math.random() * Math.PI * 2;
        const r = arenaR * (0.42 + Math.random() * 0.4);
        const px = cx + Math.cos(a) * r;
        const py = cy + Math.sin(a) * r;
        let ok = true;
        for (const cItem of existing) {
          if (dist(px, py, cItem.x, cItem.y) < 70) { ok = false; break; }
        }
        if (ok) { bestAngle = a; bestR = r; break; }
      }
      const dir = Math.random() < 0.5 ? 1 : -1;
      return {
        orbitR: bestR,
        angle: bestAngle,
        angVel: dir * (0.38 + Math.random() * 0.35),
        x: cx + Math.cos(bestAngle) * bestR,
        y: cy + Math.sin(bestAngle) * bestR,
        pulse: Math.random() * Math.PI * 2,
        born: 0,
      };
    }

    function addParticles(x, y, color, count, speedMin = 60, speedMax = 240, life = 0.55) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = speedMin + Math.random() * (speedMax - speedMin);
        state.particles.push({
          x,
          y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          r: 1.5 + Math.random() * 3,
          color,
          life: life * (0.65 + Math.random() * 0.55),
          maxLife: life,
        });
      }
    }

    function addRing(x, y, color, maxR, width = 3) {
      state.rings.push({ x, y, r: 8, maxR, color, width, life: 0.45, maxLife: 0.45 });
    }

    function addFloat(x, y, text, color) {
      state.floats.push({ x, y, text, color, life: 1.05, maxLife: 1.05 });
    }

    function startRound() {
      const { arenaR } = getArena();
      state.round += 1;
      state.phase = 'countdown';
      state.phaseTimer = 1.15;
      state.roundTime = 0;
      state.horizonR = Math.max(28, arenaR * 0.14);
      state.hitStop = 0;
      state.bannerText = `ROUND ${state.round}`;
      state.bannerSub = '抢夺星核充能 · 撞破对手护盾 · 远离坍缩视界';
      state.bannerColor = PAL.text;
      state.p1 = makeShip(1, 'P1 苍穹号', PAL.p1, PAL.p1Glow, Math.PI);
      state.p2 = makeShip(2, 'P2 绯红号', PAL.p2, PAL.p2Glow, 0);
      state.cores = [];
      for (let i = 0; i < 3; i++) state.cores.push(spawnCore(state.cores));
      state.coreSpawnTimer = 2.6;
      state.particles = [];
      state.rings = [];
      state.floats = [];
      updateHud();
      ctx.audio.sfx('bell', 'retro');
    }

    function resetMatch() {
      state = {
        phase: 'countdown',
        phaseTimer: 1.15,
        round: 0,
        roundTime: 0,
        p1Wins: 0,
        p2Wins: 0,
        p1TotalCores: 0,
        p2TotalCores: 0,
        p1Breaks: 0,
        p2Breaks: 0,
        winner: 0,
        horizonR: 32,
        shake: 0,
        hitStop: 0,
        astrolabeSpin: 0,
        bannerText: '',
        bannerSub: '',
        bannerColor: PAL.text,
        p1: null,
        p2: null,
        cores: [],
        coreSpawnTimer: 2.5,
        particles: [],
        rings: [],
        floats: [],
      };
      ctx.reportState('playing');
      ctx.reportScore(0);
      startRound();
    }

    function updateHud() {
      if (!state) return;
      ctx.setHudInfo(`P1 ${state.p1Wins} : ${state.p2Wins} P2 · 先胜 ${TARGET_WINS} 局 · 第 ${state.round} 局`);
    }

    function endRound(winnerId, reason) {
      if (state.phase !== 'playing') return;
      if (winnerId === 1) state.p1Wins += 1;
      else if (winnerId === 2) state.p2Wins += 1;

      const best = Math.max(state.p1Wins, state.p2Wins) * 100 + Math.max(state.p1TotalCores, state.p2TotalCores) * 15;
      ctx.reportScore(best);
      updateHud();

      if (state.p1Wins >= TARGET_WINS || state.p2Wins >= TARGET_WINS) {
        state.phase = 'matchover';
        state.winner = state.p1Wins >= TARGET_WINS ? 1 : 2;
        state.bannerText = state.winner === 1 ? 'P1 苍穹号夺冠！' : 'P2 绯红号夺冠！';
        state.bannerSub = reason;
        state.bannerColor = state.winner === 1 ? PAL.p1 : PAL.p2;
        ctx.reportState('won');
        ctx.audio.sfx('win', 'retro');
      } else {
        state.phase = 'roundover';
        state.phaseTimer = 1.85;
        state.bannerText = winnerId === 0 ? '双双湮灭 · 平局' : (winnerId === 1 ? 'P1 赢得本局！' : 'P2 赢得本局！');
        state.bannerSub = reason;
        state.bannerColor = winnerId === 1 ? PAL.p1 : winnerId === 2 ? PAL.p2 : PAL.core;
        ctx.audio.sfx(winnerId === 0 ? 'explosion' : 'score', 'retro');
      }
    }

    function destroyShip(ship, reason) {
      if (!ship.alive) return;
      ship.alive = false;
      state.shake = Math.max(state.shake, 16);
      state.hitStop = 0.09;
      addParticles(ship.x, ship.y, ship.color, 36, 80, 320, 0.85);
      addParticles(ship.x, ship.y, '#ffffff', 14, 40, 180, 0.5);
      addRing(ship.x, ship.y, ship.color, 92, 4);
      addRing(ship.x, ship.y, PAL.horizon, 64, 2.5);
      ctx.audio.sfx('explosion', 'retro');

      const other = ship.id === 1 ? state.p2 : state.p1;
      if (!other.alive) {
        endRound(0, '双舰同时坠毁');
      } else {
        endRound(other.id, reason);
      }
    }

    function triggerPulse(ship) {
      if (!ship || !ship.alive || ship.pulseCd > 0 || state.phase !== 'playing') return;
      ship.pulseCd = 2.4;
      // Short radial outward impulse + damp excessive inward plunge
      const { cx, cy } = getArena();
      const dx = ship.x - cx;
      const dy = ship.y - cy;
      const d = Math.hypot(dx, dy) || 1;
      ship.vx = ship.vx * 0.72 + (dx / d) * 145 + Math.cos(ship.angle) * 75;
      ship.vy = ship.vy * 0.72 + (dy / d) * 145 + Math.sin(ship.angle) * 75;
      addRing(ship.x, ship.y, ship.glow, 48, 2.5);
      addParticles(ship.x, ship.y, ship.glow, 12, 50, 170, 0.4);
      ctx.audio.playTone(ship.id === 1 ? 520 : 440, 0.11, 'triangle', 0.22, 860);
    }

    function updateShip(ship, dt, leftCode, rightCode, thrustCode) {
      if (!ship.alive) return;
      const { cx, cy, arenaR } = getArena();

      const turnSpeed = 4.35;
      if (held.has(leftCode)) ship.angle -= turnSpeed * dt;
      if (held.has(rightCode)) ship.angle += turnSpeed * dt;

      ship.thrusting = held.has(thrustCode);
      ship.invuln = Math.max(0, ship.invuln - dt);
      ship.overdrive = Math.max(0, ship.overdrive - dt);
      ship.pulseCd = Math.max(0, ship.pulseCd - dt);
      ship.hitFlash = Math.max(0, ship.hitFlash - dt);
      ship.shieldSpin += dt * (1.8 + (ship.overdrive > 0 ? 2.5 : 0));

      if (ship.thrusting) {
        const accel = ship.overdrive > 0 ? 410 : 305;
        ship.vx += Math.cos(ship.angle) * accel * dt;
        ship.vy += Math.sin(ship.angle) * accel * dt;
        if (Math.random() < 0.75) {
          const bx = ship.x - Math.cos(ship.angle) * 14;
          const by = ship.y - Math.sin(ship.angle) * 14;
          const spread = (Math.random() - 0.5) * 0.55;
          const spd = 70 + Math.random() * 90;
          state.particles.push({
            x: bx,
            y: by,
            vx: -Math.cos(ship.angle + spread) * spd,
            vy: -Math.sin(ship.angle + spread) * spd,
            r: ship.overdrive > 0 ? 3.0 : 2.1,
            color: ship.overdrive > 0 ? PAL.coreBright : ship.glow,
            life: 0.24,
            maxLife: 0.24,
          });
        }
      }

      // Black hole gravitational pull (smooth orbital gravity that scales slightly with collapse)
      const dx = cx - ship.x;
      const dy = cy - ship.y;
      const d = Math.hypot(dx, dy) || 1;
      const collapseBoost = 1 + (state.horizonR / arenaR) * 0.65;
      const grav = (36500 * collapseBoost) / Math.pow(Math.max(54, d), 1.48);
      ship.vx += (dx / d) * grav * dt;
      ship.vy += (dy / d) * grav * dt;

      // Subtle space drag + max speed cap for controllable high-speed dogfights
      const drag = Math.pow(0.992, dt * 60);
      ship.vx *= drag;
      ship.vy *= drag;
      const maxSpd = ship.overdrive > 0 ? 420 : 335;
      const spd = Math.hypot(ship.vx, ship.vy);
      if (spd > maxSpd) {
        ship.vx = (ship.vx / spd) * maxSpd;
        ship.vy = (ship.vy / spd) * maxSpd;
      }

      ship.x += ship.vx * dt;
      ship.y += ship.vy * dt;

      // Trail ribbon
      ship.trail.push({ x: ship.x, y: ship.y, od: ship.overdrive > 0 });
      if (ship.trail.length > 22) ship.trail.shift();

      // Outer containment field bounce
      const ndx = ship.x - cx;
      const ndy = ship.y - cy;
      const nd = Math.hypot(ndx, ndy) || 1;
      const maxR = arenaR - ship.radius;
      if (nd > maxR) {
        const nx = ndx / nd;
        const ny = ndy / nd;
        ship.x = cx + nx * maxR;
        ship.y = cy + ny * maxR;
        const vn = ship.vx * nx + ship.vy * ny;
        if (vn > 0) {
          ship.vx -= 1.72 * vn * nx;
          ship.vy -= 1.72 * vn * ny;
          addParticles(ship.x + nx * 8, ship.y + ny * 8, ship.glow, 6, 40, 120, 0.25);
          ctx.audio.playTone(320, 0.05, 'sine', 0.12, 220);
        }
      }

      // Event horizon consumption check
      if (nd < state.horizonR + ship.radius * 0.55) {
        addFloat(ship.x, ship.y - 16, '事件视界吞噬!', PAL.danger);
        destroyShip(ship, `${ship.name} 坠入黑洞事件视界`);
      }
    }

    function resolveShipClash() {
      const a = state.p1;
      const b = state.p2;
      if (!a.alive || !b.alive) return;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const minD = a.radius + b.radius + 6;
      if (d >= minD || d < 0.001) return;

      const nx = dx / d;
      const ny = dy / d;
      const overlap = minD - d;
      a.x -= nx * overlap * 0.52;
      a.y -= ny * overlap * 0.52;
      b.x += nx * overlap * 0.52;
      b.y += ny * overlap * 0.52;

      // Compute ramming dominance: velocity toward target + nose alignment + Overdrive multiplier
      const aApproach = a.vx * nx + a.vy * ny;
      const bApproach = -(b.vx * nx + b.vy * ny);
      const aNose = Math.max(0, Math.cos(a.angle) * nx + Math.sin(a.angle) * ny);
      const bNose = Math.max(0, -(Math.cos(b.angle) * nx + Math.sin(b.angle) * ny));
      const aPower = Math.max(0, aApproach) * (0.75 + aNose * 0.65) + (a.overdrive > 0 ? 185 : 0);
      const bPower = Math.max(0, bApproach) * (0.75 + bNose * 0.65) + (b.overdrive > 0 ? 185 : 0);

      // Elastic momentum exchange + juicy knockback
      const relN = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      const mx = (a.x + b.x) * 0.5;
      const my = (a.y + b.y) * 0.5;
      if (relN < 0) {
        const j = -1.35 * relN;
        a.vx -= j * 0.55 * nx;
        a.vy -= j * 0.55 * ny;
        b.vx += j * 0.55 * nx;
        b.vy += j * 0.55 * ny;
      }

      const clashStrength = Math.abs(relN) + (a.overdrive > 0 || b.overdrive > 0 ? 120 : 0);
      addRing(mx, my, '#ffffff', 52, 3);
      addParticles(mx, my, PAL.coreBright, 16, 70, 240, 0.45);
      state.shake = Math.max(state.shake, 9);
      state.hitStop = 0.055;

      const margin = 42;
      if (aPower > bPower + margin && b.invuln <= 0 && clashStrength > 65) {
        const dmg = a.overdrive > 0 ? 2 : 1;
        b.shields -= dmg;
        b.invuln = 0.55;
        b.hitFlash = 0.35;
        a.overdrive = Math.max(0, a.overdrive - 1.5);
        b.vx += nx * (175 + dmg * 55);
        b.vy += ny * (175 + dmg * 55);
        state.p1Breaks += dmg;
        ctx.audio.sfx('hit', 'retro');
        addFloat(b.x, b.y - 20, dmg > 1 ? '过载破盾 -2!' : '护盾击碎!', PAL.p1);
        addParticles(b.x, b.y, PAL.p2, 20, 80, 260, 0.55);
        if (b.shields <= 0) {
          destroyShip(b, 'P1 苍穹号撞碎了对手引力护盾！');
        }
      } else if (bPower > aPower + margin && a.invuln <= 0 && clashStrength > 65) {
        const dmg = b.overdrive > 0 ? 2 : 1;
        a.shields -= dmg;
        a.invuln = 0.55;
        a.hitFlash = 0.35;
        b.overdrive = Math.max(0, b.overdrive - 1.5);
        a.vx -= nx * (175 + dmg * 55);
        a.vy -= ny * (175 + dmg * 55);
        state.p2Breaks += dmg;
        ctx.audio.sfx('hit', 'retro');
        addFloat(a.x, a.y - 20, dmg > 1 ? '过载破盾 -2!' : '护盾击碎!', PAL.p2);
        addParticles(a.x, a.y, PAL.p1, 20, 80, 260, 0.55);
        if (a.shields <= 0) {
          destroyShip(a, 'P2 绯红号撞碎了对手引力护盾！');
        }
      } else {
        // Equal head-on clash -> massive symmetrical repel
        a.vx -= nx * 125;
        a.vy -= ny * 125;
        b.vx += nx * 125;
        b.vy += ny * 125;
        ctx.audio.sfx('rim', 'retro');
        addFloat(mx, my - 18, '引力对撞!', PAL.coreBright);
      }
    }

    function updateCores(dt) {
      const { cx, cy, arenaR } = getArena();
      state.coreSpawnTimer -= dt;
      if (state.coreSpawnTimer <= 0 && state.cores.length < 4) {
        state.cores.push(spawnCore(state.cores));
        state.coreSpawnTimer = 2.7;
      }

      for (let i = state.cores.length - 1; i >= 0; i--) {
        const core = state.cores[i];
        core.born += dt;
        core.pulse += dt * 4.2;
        core.angle += core.angVel * dt;
        // Slowly spiral inward toward the collapsing black hole!
        core.orbitR -= dt * 4.5;
        core.x = cx + Math.cos(core.angle) * core.orbitR;
        core.y = cy + Math.sin(core.angle) * core.orbitR;

        if (core.orbitR < state.horizonR + 10) {
          addParticles(core.x, core.y, PAL.horizon, 12, 30, 120, 0.4);
          state.cores.splice(i, 1);
          continue;
        }

        // Check pickup by P1 or P2
        const ships = [state.p1, state.p2];
        let picked = false;
        for (const s of ships) {
          if (!s.alive) continue;
          if (dist(s.x, s.y, core.x, core.y) < s.radius + 15) {
            s.roundCores += 1;
            if (s.id === 1) state.p1TotalCores += 1;
            else state.p2TotalCores += 1;
            s.overdrive = 3.8;
            if (s.shields < MAX_SHIELDS) s.shields += 1;
            // Forward momentum surge on capture
            s.vx += Math.cos(s.angle) * 85;
            s.vy += Math.sin(s.angle) * 85;
            addParticles(core.x, core.y, PAL.coreBright, 18, 60, 220, 0.5);
            addRing(core.x, core.y, PAL.core, 54, 2.5);
            addFloat(core.x, core.y - 16, `星核 ${s.roundCores}/${CORES_FOR_SUPERNOVA} · 过载!`, s.color);
            ctx.audio.sfx('coin', 'retro');
            state.cores.splice(i, 1);
            picked = true;

            if (s.roundCores >= CORES_FOR_SUPERNOVA) {
              addRing(s.x, s.y, PAL.coreBright, arenaR * 0.75, 5);
              state.shake = 14;
              endRound(s.id, `${s.name} 集齐 ${CORES_FOR_SUPERNOVA} 颗星核引发超新星制胜！`);
            }
            break;
          }
        }
        if (picked) continue;
      }
    }

    function update(dt) {
      state.astrolabeSpin += dt * 0.18;
      state.shake = Math.max(0, state.shake - dt * 28);

      // Update particles / rings / floats even during hit-stop or transitions
      for (let i = state.particles.length - 1; i >= 0; i--) {
        const p = state.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.96;
        p.vy *= 0.96;
        p.life -= dt;
        if (p.life <= 0) state.particles.splice(i, 1);
      }
      for (let i = state.rings.length - 1; i >= 0; i--) {
        const r = state.rings[i];
        r.life -= dt;
        r.r = lerp(r.maxR, 8, Math.max(0, r.life / r.maxLife));
        if (r.life <= 0) state.rings.splice(i, 1);
      }
      for (let i = state.floats.length - 1; i >= 0; i--) {
        const f = state.floats[i];
        f.y -= dt * 36;
        f.life -= dt;
        if (f.life <= 0) state.floats.splice(i, 1);
      }

      if (state.hitStop > 0) {
        state.hitStop -= dt;
        return;
      }

      if (state.phase === 'countdown') {
        state.phaseTimer -= dt;
        if (state.phaseTimer <= 0) {
          state.phase = 'playing';
          ctx.audio.playTone(740, 0.14, 'triangle', 0.25, 1100);
        }
        return;
      }

      if (state.phase === 'roundover') {
        state.phaseTimer -= dt;
        if (state.phaseTimer <= 0) startRound();
        return;
      }

      if (state.phase !== 'playing') return;

      state.roundTime += dt;
      const { arenaR } = getArena();
      // Event horizon relentlessly expands toward outer rings!
      const maxHorizon = arenaR * 0.56;
      const expandRate = arenaR * (0.0115 + state.roundTime * 0.00038);
      state.horizonR = Math.min(maxHorizon, state.horizonR + expandRate * dt);

      updateShip(state.p1, dt, 'KeyA', 'KeyD', 'KeyW');
      updateShip(state.p2, dt, 'ArrowLeft', 'ArrowRight', 'ArrowUp');
      resolveShipClash();
      if (state.phase === 'playing') updateCores(dt);
    }

    function drawAstrolabeBackdrop(t, cx, cy, arenaR) {
      const grad = c.createRadialGradient(cx, cy, 10, cx, cy, Math.max(W, H) * 0.78);
      grad.addColorStop(0, '#0e1733');
      grad.addColorStop(0.55, PAL.bg);
      grad.addColorStop(1, PAL.bgDeep);
      c.fillStyle = grad;
      c.fillRect(0, 0, W, H);

      // Twinkling deep-space stars
      for (const s of stars) {
        const a = s.a * (0.65 + 0.35 * Math.sin(t * s.sp + s.tw));
        c.globalAlpha = a;
        c.fillStyle = s.tint;
        c.beginPath();
        c.arc(s.x * W, s.y * H, s.r, 0, Math.PI * 2);
        c.fill();
      }
      c.globalAlpha = 1;

      // Subtle cartesian telemetry grid
      c.strokeStyle = 'rgba(56, 189, 248, 0.045)';
      c.lineWidth = 1;
      const step = 48;
      c.beginPath();
      for (let x = cx % step; x < W; x += step) { c.moveTo(x, 0); c.lineTo(x, H); }
      for (let y = cy % step; y < H; y += step) { c.moveTo(0, y); c.lineTo(W, y); }
      c.stroke();

      // Concentric holographic astrolabe rings
      const ratios = [0.35, 0.62, 0.84, 1.0];
      for (let i = 0; i < ratios.length; i++) {
        const r = arenaR * ratios[i];
        c.save();
        c.beginPath();
        c.strokeStyle = i === 3 ? 'rgba(56, 189, 248, 0.45)' : PAL.grid;
        c.lineWidth = i === 3 ? 2 : 1;
        if (i === 1) c.setLineDash([6, 8]);
        if (i === 2) c.setLineDash([2, 6]);
        c.arc(cx, cy, r, 0, Math.PI * 2);
        c.stroke();
        c.restore();
      }

      // Rotating astrolabe vernier arcs & degree ticks on outer rim
      c.save();
      c.translate(cx, cy);
      c.strokeStyle = 'rgba(56, 189, 248, 0.28)';
      c.lineWidth = 1;
      for (let deg = 0; deg < 360; deg += 15) {
        const rad = (deg * Math.PI) / 180;
        const inner = deg % 45 === 0 ? arenaR - 9 : arenaR - 4;
        c.beginPath();
        c.moveTo(Math.cos(rad) * inner, Math.sin(rad) * inner);
        c.lineTo(Math.cos(rad) * (arenaR + 3), Math.sin(rad) * (arenaR + 3));
        c.stroke();
      }
      // Rotating telemetry brackets
      c.rotate(state.astrolabeSpin);
      c.strokeStyle = 'rgba(56, 189, 248, 0.42)';
      c.lineWidth = 2;
      for (let k = 0; k < 4; k++) {
        const a0 = k * (Math.PI / 2) - 0.18;
        c.beginPath();
        c.arc(0, 0, arenaR + 9, a0, a0 + 0.36);
        c.stroke();
      }
      c.rotate(-state.astrolabeSpin * 2.1);
      c.strokeStyle = 'rgba(244, 63, 94, 0.28)';
      c.lineWidth = 1.5;
      for (let k = 0; k < 2; k++) {
        const a0 = k * Math.PI + 0.3;
        c.beginPath();
        c.arc(0, 0, arenaR * 0.62, a0, a0 + 0.55);
        c.stroke();
      }
      c.restore();
    }

    function drawBlackHole(t, cx, cy, arenaR) {
      const hr = state.horizonR;
      const dangerRatio = clamp((hr / arenaR - 0.14) / 0.4, 0, 1);

      // Outer gravitational lensing halo
      const halo = c.createRadialGradient(cx, cy, hr * 0.85, cx, cy, hr * 2.45);
      halo.addColorStop(0, `rgba(168, 85, 247, ${0.42 + dangerRatio * 0.25})`);
      halo.addColorStop(0.35, `rgba(244, 63, 94, ${0.18 + dangerRatio * 0.25})`);
      halo.addColorStop(0.7, 'rgba(56, 189, 248, 0.06)');
      halo.addColorStop(1, 'rgba(7, 11, 26, 0)');
      c.fillStyle = halo;
      c.beginPath();
      c.arc(cx, cy, hr * 2.45, 0, Math.PI * 2);
      c.fill();

      // Swirling plasma accretion arcs
      c.save();
      c.translate(cx, cy);
      for (let i = 0; i < 6; i++) {
        const rot = t * (1.2 + i * 0.24) + i * 1.1;
        const arcR = hr + 6 + (i % 3) * 7;
        c.strokeStyle = i % 2 === 0 ? 'rgba(56, 189, 248, 0.55)' : 'rgba(244, 63, 94, 0.65)';
        c.lineWidth = 2.2;
        c.beginPath();
        c.arc(0, 0, arcR, rot, rot + 1.05);
        c.stroke();
      }

      // Pulsing event horizon warning boundary
      const pulse = 0.5 + 0.5 * Math.sin(t * (5 + dangerRatio * 8));
      c.strokeStyle = dangerRatio > 0.45 ? `rgba(239, 68, 68, ${0.55 + pulse * 0.45})` : `rgba(168, 85, 247, ${0.5 + pulse * 0.35})`;
      c.lineWidth = 2.5;
      c.setLineDash([7, 5]);
      c.beginPath();
      c.arc(0, 0, hr + 3, 0, Math.PI * 2);
      c.stroke();
      c.setLineDash([]);

      // Singularity core + razor photon ring
      c.fillStyle = '#02030a';
      c.beginPath();
      c.arc(0, 0, hr, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = '#fef08a';
      c.lineWidth = 2;
      c.beginPath();
      c.arc(0, 0, hr, 0, Math.PI * 2);
      c.stroke();

      // Center holographic readout
      c.fillStyle = 'rgba(226, 232, 240, 0.55)';
      c.font = '600 10px ui-monospace, SFMono-Regular, Menlo, monospace';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(`EH ${Math.round(hr)}m`, 0, 0);
      c.restore();
    }

    function drawCore(core, cx, cy) {
      // Faint orbital path line
      c.save();
      c.strokeStyle = 'rgba(251, 191, 36, 0.14)';
      c.lineWidth = 1;
      c.setLineDash([3, 6]);
      c.beginPath();
      c.arc(cx, cy, core.orbitR, core.angle - 0.45, core.angle + 0.45);
      c.stroke();
      c.setLineDash([]);

      const scale = Math.min(1, core.born * 3.5) * (0.9 + 0.14 * Math.sin(core.pulse));
      c.translate(core.x, core.y);
      c.scale(scale, scale);

      const g = c.createRadialGradient(0, 0, 2, 0, 0, 22);
      g.addColorStop(0, 'rgba(254, 240, 138, 0.95)');
      g.addColorStop(0.45, 'rgba(251, 191, 36, 0.45)');
      g.addColorStop(1, 'rgba(251, 191, 36, 0)');
      c.fillStyle = g;
      c.beginPath();
      c.arc(0, 0, 22, 0, Math.PI * 2);
      c.fill();

      // Rotating crystalline diamond star core
      c.rotate(core.pulse * 0.55);
      c.fillStyle = PAL.coreBright;
      c.strokeStyle = PAL.core;
      c.lineWidth = 2;
      c.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        const rr = i % 2 === 0 ? 11 : 4.5;
        if (i === 0) c.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
        else c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      c.closePath();
      c.fill();
      c.stroke();
      c.restore();
    }

    function drawShip(ship) {
      if (!ship.alive) return;

      // Plasma ribbon trail
      if (ship.trail.length > 1) {
        for (let i = 1; i < ship.trail.length; i++) {
          const p0 = ship.trail[i - 1];
          const p1 = ship.trail[i];
          const frac = i / ship.trail.length;
          c.strokeStyle = p1.od ? PAL.core : ship.color;
          c.globalAlpha = frac * 0.55;
          c.lineWidth = frac * (p1.od ? 6.5 : 4);
          c.beginPath();
          c.moveTo(p0.x, p0.y);
          c.lineTo(p1.x, p1.y);
          c.stroke();
        }
        c.globalAlpha = 1;
      }

      const kPre = ship.id === 1 ? 'p1' : 'p2';
      const vx = ctx.smoothNet ? ctx.smoothNet(kPre + 'x', ship.x, 7.5, 200) : ship.x;
      const vy = ctx.smoothNet ? ctx.smoothNet(kPre + 'y', ship.y, 7.5, 200) : ship.y;

      c.save();
      c.translate(vx, vy);

      // Overdrive golden spear aura
      if (ship.overdrive > 0) {
        const odAlpha = Math.min(1, ship.overdrive) * 0.85;
        const g = c.createRadialGradient(0, 0, 8, 0, 0, 32);
        g.addColorStop(0, `rgba(254, 240, 138, ${odAlpha * 0.55})`);
        g.addColorStop(1, 'rgba(251, 191, 36, 0)');
        c.fillStyle = g;
        c.beginPath();
        c.arc(0, 0, 32, 0, Math.PI * 2);
        c.fill();
      }

      // Segmented holographic Gravity Shield arcs (1..3)
      const shieldR = ship.radius + 9;
      for (let i = 0; i < MAX_SHIELDS; i++) {
        const startA = ship.shieldSpin + i * ((Math.PI * 2) / MAX_SHIELDS) + 0.16;
        const endA = startA + (Math.PI * 2) / MAX_SHIELDS - 0.32;
        c.beginPath();
        c.lineWidth = i < ship.shields ? 3.2 : 1;
        c.strokeStyle = i < ship.shields
          ? (ship.overdrive > 0 ? PAL.coreBright : ship.glow)
          : 'rgba(148, 163, 184, 0.16)';
        c.arc(0, 0, shieldR, startA, endA);
        c.stroke();
      }

      // Ship hull rotated to heading
      c.rotate(ship.angle);
      if (ship.thrusting) {
        const flameLen = 14 + Math.random() * 10 + (ship.overdrive > 0 ? 8 : 0);
        c.fillStyle = ship.overdrive > 0 ? PAL.coreBright : ship.glow;
        c.beginPath();
        c.moveTo(-12, -5);
        c.lineTo(-12 - flameLen, 0);
        c.lineTo(-12, 5);
        c.closePath();
        c.fill();
      }

      // Distinct silhouette for P1 (Delta Interceptor) vs P2 (Crescent Wing)
      c.fillStyle = ship.hitFlash > 0 ? '#ffffff' : ship.color;
      c.strokeStyle = '#f8fafc';
      c.lineWidth = 1.6;
      c.beginPath();
      if (ship.id === 1) {
        c.moveTo(17, 0);
        c.lineTo(-12, -11);
        c.lineTo(-7, 0);
        c.lineTo(-12, 11);
      } else {
        c.moveTo(17, 0);
        c.lineTo(-6, -12);
        c.lineTo(-13, -7);
        c.lineTo(-8, 0);
        c.lineTo(-13, 7);
        c.lineTo(-6, 12);
      }
      c.closePath();
      c.fill();
      c.stroke();

      // Cockpit core dot
      c.fillStyle = ship.overdrive > 0 ? PAL.coreBright : '#070b1a';
      c.beginPath();
      c.arc(3, 0, 3.2, 0, Math.PI * 2);
      c.fill();
      c.restore();

      // Crisp floating player tag
      c.fillStyle = ship.glow;
      c.font = '700 10px ui-monospace, SFMono-Regular, Menlo, monospace';
      c.textAlign = 'center';
      c.fillText(ship.id === 1 ? 'P1' : 'P2', vx, vy - ship.radius - 14);
    }

    function drawHUD(arenaR) {
      // Top holographic telemetry bar
      const barH = 56;
      c.fillStyle = 'rgba(7, 11, 26, 0.82)';
      c.fillRect(0, 0, W, barH);
      c.strokeStyle = 'rgba(56, 189, 248, 0.35)';
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(0, barH);
      c.lineTo(W, barH);
      c.stroke();

      // P1 Left Panel
      drawPlayerHud(16, 10, state.p1, state.p1Wins, PAL.p1, 'left');
      // P2 Right Panel
      drawPlayerHud(W - 16, 10, state.p2, state.p2Wins, PAL.p2, 'right');

      // Center Round & Event Horizon Gauge
      c.textAlign = 'center';
      c.fillStyle = PAL.text;
      c.font = '700 13px ui-monospace, SFMono-Regular, Menlo, monospace';
      c.fillText(`ROUND ${state.round}  ·  FIRST TO ${TARGET_WINS}`, W * 0.5, 22);

      const collapsePct = Math.round(clamp((state.horizonR / arenaR - 0.14) / 0.42, 0, 1) * 100);
      c.fillStyle = collapsePct > 55 ? PAL.danger : PAL.muted;
      c.font = '600 11px ui-monospace, SFMono-Regular, Menlo, monospace';
      c.fillText(`事件视界坍缩度 ${collapsePct}%`, W * 0.5, 41);

      // Bottom keycap control strip
      const fy = H - 36;
      c.fillStyle = 'rgba(7, 11, 26, 0.78)';
      c.fillRect(0, fy, W, 36);
      c.strokeStyle = 'rgba(56, 189, 248, 0.24)';
      c.beginPath();
      c.moveTo(0, fy);
      c.lineTo(W, fy);
      c.stroke();

      drawKeyHint(18, fy + 18, PAL.p1, 'P1', ['A', 'D'], '转向', ['W'], '推进', ['S'], '脉冲', 'left');
      drawKeyHint(W - 18, fy + 18, PAL.p2, 'P2', ['←', '→'], '转向', ['↑'], '推进', ['↓'], '脉冲', 'right');
    }

    function drawPlayerHud(x, y, ship, wins, color, align) {
      const dir = align === 'left' ? 1 : -1;
      c.textAlign = align;
      c.fillStyle = color;
      c.font = '700 14px system-ui, -apple-system, sans-serif';
      const label = ship.id === 1 ? 'P1 苍穹号' : 'P2 绯红号';
      c.fillText(`${label}  ★${ship.roundCores}/${CORES_FOR_SUPERNOVA}`, x, y + 13);

      // Win pips (5)
      for (let i = 0; i < TARGET_WINS; i++) {
        const px = x + dir * (7 + i * 18);
        const py = y + 30;
        c.fillStyle = i < wins ? color : 'rgba(148, 163, 184, 0.22)';
        c.strokeStyle = color;
        c.lineWidth = 1.2;
        c.beginPath();
        c.rect(px - 6, py - 4, 12, 8);
        c.fill();
        c.stroke();
      }

      // Shield status text next to pips
      const shieldX = x + dir * (TARGET_WINS * 18 + 14);
      c.fillStyle = ship.overdrive > 0 ? PAL.coreBright : PAL.muted;
      c.font = '600 11px ui-monospace, SFMono-Regular, Menlo, monospace';
      c.fillText(ship.overdrive > 0 ? `过载 ${ship.overdrive.toFixed(1)}s` : `护盾 ${ship.shields}/${MAX_SHIELDS}`, shieldX, y + 34);
    }

    function drawKeyHint(x, y, color, tag, k1, l1, k2, l2, k3, l3, align) {
      c.save();
      c.font = '600 11px ui-monospace, SFMono-Regular, Menlo, monospace';
      c.textBaseline = 'middle';
      const txt = `${tag}: [${k1.join('/')}]${l1}  [${k2[0]}]${l2}  [${k3[0]}]${l3}`;
      c.textAlign = align;
      c.fillStyle = color;
      c.fillText(txt, x, y);
      c.restore();
    }

    function drawOverlay() {
      if (state.phase === 'countdown' || state.phase === 'roundover') {
        const bw = Math.min(420, W - 40);
        const bh = 96;
        const bx = (W - bw) * 0.5;
        const by = H * 0.5 - bh * 0.5;
        c.fillStyle = 'rgba(7, 11, 26, 0.88)';
        c.strokeStyle = state.bannerColor;
        c.lineWidth = 2;
        c.beginPath();
        c.roundRect(bx, by, bw, bh, 10);
        c.fill();
        c.stroke();

        c.textAlign = 'center';
        c.fillStyle = state.bannerColor;
        c.font = '800 24px system-ui, -apple-system, sans-serif';
        c.fillText(state.bannerText, W * 0.5, by + 40);
        c.fillStyle = PAL.text;
        c.font = '500 13px system-ui, -apple-system, sans-serif';
        c.fillText(state.bannerSub, W * 0.5, by + 68);
      } else if (state.phase === 'matchover') {
        c.fillStyle = 'rgba(4, 7, 18, 0.78)';
        c.fillRect(0, 0, W, H);
        const cw = Math.min(440, W - 36);
        const ch = 260;
        const cx = (W - cw) * 0.5;
        const cy = (H - ch) * 0.5;

        c.fillStyle = '#0b1229';
        c.strokeStyle = state.bannerColor;
        c.lineWidth = 2.5;
        c.beginPath();
        c.roundRect(cx, cy, cw, ch, 14);
        c.fill();
        c.stroke();

        c.textAlign = 'center';
        c.fillStyle = state.bannerColor;
        c.font = '800 28px system-ui, -apple-system, sans-serif';
        c.fillText(state.bannerText, W * 0.5, cy + 52);

        c.fillStyle = PAL.text;
        c.font = '700 20px ui-monospace, SFMono-Regular, Menlo, monospace';
        c.fillText(`P1  ${state.p1Wins}  :  ${state.p2Wins}  P2`, W * 0.5, cy + 94);

        c.fillStyle = PAL.muted;
        c.font = '500 13px system-ui, -apple-system, sans-serif';
        c.fillText(`星核夺取: P1 ${state.p1TotalCores} vs P2 ${state.p2TotalCores}  ·  破盾次数: P1 ${state.p1Breaks} vs P2 ${state.p2Breaks}`, W * 0.5, cy + 128);
        c.fillText(state.bannerSub, W * 0.5, cy + 154);

        // Clickable Rematch button
        const bw = 210, bh = 44;
        const bx = W * 0.5 - bw * 0.5;
        const by = cy + 188;
        rematchRect = { x: bx, y: by, w: bw, h: bh };
        c.fillStyle = state.bannerColor;
        c.beginPath();
        c.roundRect(bx, by, bw, bh, 8);
        c.fill();
        c.fillStyle = '#070b1a';
        c.font = '800 15px system-ui, -apple-system, sans-serif';
        c.fillText('再来一局  [Space / Enter]', W * 0.5, by + 27);
      }
    }

    function render(t) {
      const { cx, cy, arenaR } = getArena();
      c.save();
      if (state.shake > 0.2) {
        c.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
      }
      drawAstrolabeBackdrop(t, cx, cy, arenaR);
      drawBlackHole(t, cx, cy, arenaR);

      for (const core of state.cores) drawCore(core, cx, cy);

      for (const r of state.rings) {
        c.save();
        c.globalAlpha = clamp(r.life / r.maxLife, 0, 1);
        c.strokeStyle = r.color;
        c.lineWidth = r.width;
        c.beginPath();
        c.arc(r.x, r.y, r.r, 0, Math.PI * 2);
        c.stroke();
        c.restore();
      }

      drawShip(state.p1);
      drawShip(state.p2);

      for (const p of state.particles) {
        c.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        c.fillStyle = p.color;
        c.beginPath();
        c.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        c.fill();
      }
      c.globalAlpha = 1;

      for (const f of state.floats) {
        c.globalAlpha = clamp(f.life / f.maxLife, 0, 1);
        c.font = '700 13px system-ui, -apple-system, sans-serif';
        c.textAlign = 'center';
        c.fillStyle = f.color;
        c.fillText(f.text, f.x, f.y);
      }
      c.globalAlpha = 1;
      c.restore();

      drawHUD(arenaR);
      drawOverlay();
    }

    ctx.onKey((e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      held.add(e.code);
      if (e.repeat) return;

      if (state.phase === 'matchover' && (e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter')) {
        resetMatch();
        return;
      }
      if (e.code === 'KeyS') triggerPulse(state.p1);
      if (e.code === 'ArrowDown') triggerPulse(state.p2);
    }, 'keydown');

    ctx.onKey((e) => {
      held.delete(e.code);
    }, 'keyup');

    const onClick = (e) => {
      if (state.phase !== 'matchover') return;
      const rect = view.canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      if (mx >= rematchRect.x && mx <= rematchRect.x + rematchRect.w &&
          my >= rematchRect.y && my <= rematchRect.y + rematchRect.h) {
        resetMatch();
      }
    };
    const onBlur = () => held.clear();
    window.addEventListener('blur', onBlur);
    ctx.addCleanup(() => window.removeEventListener('blur', onBlur));

    view.canvas.addEventListener('click', onClick);
    ctx.addCleanup(() => view.canvas.removeEventListener('click', onClick));

    ctx.onResize(() => {
      const sz = view.resize();
      W = sz.w;
      H = sz.h;
    });

    resetMatch();
    ctx.raf((dt, t) => {
      update(dt);
      render(t);
    });

    return {
      destroy() {},
      restart() {
        held.clear();
        resetMatch();
      },
    };
  },
};
