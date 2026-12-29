// p031 - 双人游乐场碰碰车 (2P Carnival Bumper Cars)
// Visual Style: 复古游乐场彩灯盘 (霓虹与幻彩 / Retro Carnival Marquee Bumper Arena)
// Palette: ['#1e1b4b', '#fbbf24', '#34d399']

export default {
  id: 'p031',
  mount(container, ctx) {
    const { clamp, lerp, dist, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;

    const PAL = {
      skyDeep: '#0d0b26',
      skyMid: '#1e1b4b',
      skyGlow: '#312a6b',
      deckDark: '#1b1846',
      deckAlt: '#26215e',
      deckRim: '#433878',
      amber: '#fbbf24',
      amberBright: '#fde68a',
      amberDeep: '#d97706',
      mint: '#34d399',
      mintBright: '#a7f3d0',
      mintDeep: '#059669',
      coral: '#fb7185',
      magenta: '#e879f9',
      cream: '#fffbeb',
      ink: '#09071a',
    };

    const TARGET_WINS = 3; // BO5 (五局三胜)
    const WORLD_W = 920;
    const WORLD_H = 620;
    const CX = WORLD_W / 2;
    const CY = WORLD_H / 2 + 24;
    const R_START = 244;
    const R_MIN = 88;
    const CAR_RADIUS = 23;
    const TURBO_CD = 2.35;
    const TURBO_DUR = 0.28;

    const held = new Set();
    let rematchRect = { x: 0, y: 0, w: 0, h: 0 };
    let hoverRematch = false;

    const vp = { ox: 0, oy: 0, scale: 1 };
    function updateViewport() {
      const s = Math.min((W - 20) / WORLD_W, (H - 16) / WORLD_H);
      vp.scale = Math.max(0.35, s);
      vp.ox = (W - WORLD_W * vp.scale) / 2;
      vp.oy = (H - WORLD_H * vp.scale) / 2;
    }

    // Background carnival stars & ferris wheel ambience
    const stars = Array.from({ length: 56 }, (_, i) => ({
      x: ((i * 197.3) % 1000) / 1000,
      y: ((i * 313.7) % 1000) / 1000,
      r: 0.8 + (i % 3) * 0.65,
      tw: (i * 1.37) % (Math.PI * 2),
      sp: 1.5 + (i % 5) * 0.55,
    }));

    function createCar(id, name, x, y, angle, main, bright, deep) {
      return {
        id,
        name,
        x,
        y,
        vx: 0,
        vy: 0,
        angle,
        spinVel: 0,
        main,
        bright,
        deep,
        turboTimer: 0,
        turboCd: 0,
        oilSlip: 0,
        squash: 0,
        squashAngle: 0,
        flash: 0,
        alive: true,
        fallT: 0,
        fallScale: 1,
        fallSpin: 0,
        trail: [],
        lastHitBy: 0,
        bumperHits: 0,
      };
    }

    let state = null;

    function buildArenaProps(roundNum) {
      const bumpers = [];
      const oils = [];
      const layout = (roundNum - 1) % 3;

      if (layout === 0) {
        // Classic triangle of 3 spring posts
        for (let i = 0; i < 3; i++) {
          const a = -Math.PI / 2 + (i * Math.PI * 2) / 3;
          bumpers.push({
            x: CX + Math.cos(a) * 116,
            y: CY + Math.sin(a) * 116,
            r: 22,
            pulse: 0,
            dropped: false,
            fallT: 0,
            color: i % 2 === 0 ? PAL.coral : PAL.magenta,
          });
        }
        oils.push(
          { x: CX, y: CY - 165, rx: 46, ry: 30, rot: 0.25, dropped: false },
          { x: CX, y: CY + 165, rx: 46, ry: 30, rot: -0.25, dropped: false }
        );
      } else if (layout === 1) {
        // Center mega-spring + 2 side posts
        bumpers.push(
          { x: CX, y: CY, r: 26, pulse: 0, dropped: false, fallT: 0, color: PAL.coral },
          { x: CX, y: CY - 142, r: 19, pulse: 0, dropped: false, fallT: 0, color: PAL.magenta },
          { x: CX, y: CY + 142, r: 19, pulse: 0, dropped: false, fallT: 0, color: PAL.magenta }
        );
        oils.push(
          { x: CX - 102, y: CY - 82, rx: 42, ry: 28, rot: -0.5, dropped: false },
          { x: CX + 102, y: CY + 82, rx: 42, ry: 28, rot: -0.5, dropped: false },
          { x: CX, y: CY + 74, rx: 34, ry: 24, rot: 0.1, dropped: false }
        );
      } else {
        // Diamond 4-post carnival pinball deck
        const pts = [
          [0, -126],
          [0, 126],
          [-132, 0],
          [132, 0],
        ];
        pts.forEach(([dx, dy], i) => {
          bumpers.push({
            x: CX + dx,
            y: CY + dy,
            r: 20,
            pulse: 0,
            dropped: false,
            fallT: 0,
            color: i < 2 ? PAL.coral : PAL.magenta,
          });
        });
        oils.push(
          { x: CX, y: CY, rx: 52, ry: 38, rot: 0.15, dropped: false },
          { x: CX - 108, y: CY + 104, rx: 36, ry: 24, rot: 0.7, dropped: false },
          { x: CX + 108, y: CY - 104, rx: 36, ry: 24, rot: 0.7, dropped: false }
        );
      }
      return { bumpers, oils };
    }

    function startRound(roundNum) {
      const { bumpers, oils } = buildArenaProps(roundNum);
      state.round = roundNum;
      state.phase = 'countdown';
      state.countdown = 1.65;
      state.roundTime = 0;
      state.radius = R_START;
      state.targetRadius = R_START;
      state.shrinkWarn = 0;
      state.hitStop = 0;
      state.shake = 0;
      state.roundWinner = 0; // 1=P1, 2=P2, 3=Draw
      state.roundEndTimer = 0;
      state.bumpers = bumpers;
      state.oils = oils;
      state.particles = [];
      state.debris = [];
      state.rings = [];
      state.callouts = [];
      state.cars = [
        createCar(1, 'P1 琥珀号', CX - 134, CY, 0, PAL.amber, PAL.amberBright, PAL.amberDeep),
        createCar(2, 'P2 翡翠号', CX + 134, CY, Math.PI, PAL.mint, PAL.mintBright, PAL.mintDeep),
      ];
      state.lastCountdownBeep = 3;
      updateHud();
    }

    function resetMatch() {
      state = {
        scores: [0, 0],
        round: 1,
        phase: 'countdown',
        countdown: 1.65,
        roundTime: 0,
        radius: R_START,
        targetRadius: R_START,
        shrinkWarn: 0,
        hitStop: 0,
        shake: 0,
        roundWinner: 0,
        roundEndTimer: 0,
        matchWinner: 0,
        matchOverLock: 0,
        maxImpact: 0,
        totalCollisions: 0,
        bumpers: [],
        oils: [],
        particles: [],
        debris: [],
        rings: [],
        callouts: [],
        cars: [],
        lastCountdownBeep: 3,
      };
      ctx.reportState('playing');
      startRound(1);
    }

    function updateHud() {
      const [s1, s2] = state.scores;
      const pct = Math.round(((state.radius - R_MIN) / (R_START - R_MIN)) * 100);
      ctx.setHudInfo(`P1 ${s1} : ${s2} P2 ｜ 第${state.round}局 (五局三胜) ｜ 圆台 ${clamp(pct, 0, 100)}%`);
      ctx.reportScore(Math.max(s1, s2));
    }

    function addCallout(text, x, y, color = PAL.cream, size = 22) {
      state.callouts.push({ text, x, y, vy: -52, life: 0.95, maxLife: 0.95, color, size });
    }

    function addRing(x, y, r0, r1, color, width = 4) {
      state.rings.push({ x, y, r: r0, r0, r1, life: 0.34, maxLife: 0.34, color, width });
    }

    function spawnSparks(x, y, color, count = 14, speed = 220, size = 3.5) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = speed * (0.35 + Math.random() * 0.85);
        state.particles.push({
          x,
          y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          r: size * (0.55 + Math.random() * 0.7),
          color,
          life: 0.25 + Math.random() * 0.35,
          maxLife: 0.6,
          drag: 3.4,
        });
      }
    }

    function spawnEdgeDebris(radius) {
      const a = Math.random() * Math.PI * 2;
      const x = CX + Math.cos(a) * (radius + 6);
      const y = CY + Math.sin(a) * (radius + 6);
      state.debris.push({
        x,
        y,
        vx: Math.cos(a) * (35 + Math.random() * 45),
        vy: Math.sin(a) * (35 + Math.random() * 45) + 40,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 9,
        w: 10 + Math.random() * 12,
        h: 7 + Math.random() * 8,
        color: Math.random() < 0.5 ? PAL.deckRim : PAL.amber,
        life: 0.95,
        maxLife: 0.95,
      });
    }

    function triggerTurbo(carIndex) {
      if (!state || state.phase !== 'play') return;
      const car = state.cars[carIndex];
      if (!car || !car.alive || car.turboCd > 0) return;

      // Boost along current input direction if pressed, else facing angle
      const dir = readMoveInput(carIndex);
      let boostAngle = car.angle;
      if (dir.mx !== 0 || dir.my !== 0) {
        boostAngle = Math.atan2(dir.my, dir.mx);
        car.angle = boostAngle;
      }

      car.turboTimer = TURBO_DUR;
      car.turboCd = TURBO_CD;
      const impulse = 395;
      car.vx = car.vx * 0.35 + Math.cos(boostAngle) * impulse;
      car.vy = car.vy * 0.35 + Math.sin(boostAngle) * impulse;
      car.squash = 0.26;
      car.squashAngle = boostAngle;

      addRing(car.x, car.y, 12, 52, car.main, 3.5);
      spawnSparks(
        car.x - Math.cos(boostAngle) * 20,
        car.y - Math.sin(boostAngle) * 20,
        car.bright,
        14,
        190,
        4
      );
      ctx.audio.playTone(carIndex === 0 ? 320 : 380, 0.18, 'sawtooth', 0.22, carIndex === 0 ? 740 : 860);
      ctx.audio.playNoise(0.11, 0.2, 600, 3200);
    }

    function readMoveInput(carIndex) {
      let mx = 0;
      let my = 0;
      if (carIndex === 0) {
        if (held.has('KeyA')) mx -= 1;
        if (held.has('KeyD')) mx += 1;
        if (held.has('KeyW')) my -= 1;
        if (held.has('KeyS')) my += 1;
      } else {
        if (held.has('ArrowLeft')) mx -= 1;
        if (held.has('ArrowRight')) mx += 1;
        if (held.has('ArrowUp')) my -= 1;
        if (held.has('ArrowDown')) my += 1;
      }
      const len = Math.hypot(mx, my);
      if (len > 0) {
        mx /= len;
        my /= len;
      }
      return { mx, my };
    }

    function angleDiff(target, current) {
      let d = target - current;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      return d;
    }

    function resolveCarCollision(a, b) {
      if (!a.alive || !b.alive) return;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const minD = CAR_RADIUS * 2;
      if (d >= minD || d < 0.0001) return;

      const nx = dx / d;
      const ny = dy / d;
      const overlap = minD - d;
      a.x -= nx * (overlap * 0.52);
      a.y -= ny * (overlap * 0.52);
      b.x += nx * (overlap * 0.52);
      b.y += ny * (overlap * 0.52);

      const rvx = b.vx - a.vx;
      const rvy = b.vy - a.vy;
      const velAlongNormal = rvx * nx + rvy * ny;

      const aTurbo = a.turboTimer > 0;
      const bTurbo = b.turboTimer > 0;

      // Relative closing speed drives impact juiciness
      const closing = Math.max(0, -velAlongNormal);
      const baseImpulse = Math.max(175, closing * 1.25);

      let impToB = baseImpulse;
      let impToA = baseImpulse;
      if (aTurbo && !bTurbo) {
        impToB = Math.max(410, baseImpulse * 1.72);
        impToA = baseImpulse * 0.48;
      } else if (bTurbo && !aTurbo) {
        impToA = Math.max(410, baseImpulse * 1.72);
        impToB = baseImpulse * 0.48;
      } else if (aTurbo && bTurbo) {
        impToA = Math.max(430, baseImpulse * 1.55);
        impToB = Math.max(430, baseImpulse * 1.55);
      }

      if (velAlongNormal < 80) {
        a.vx -= nx * impToA;
        a.vy -= ny * impToA;
        b.vx += nx * impToB;
        b.vy += ny * impToB;
      }

      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;
      const hitPower = Math.max(impToA, impToB);
      state.totalCollisions++;
      state.maxImpact = Math.max(state.maxImpact, Math.round(hitPower));

      const impactAngle = Math.atan2(ny, nx);
      a.squash = clamp(hitPower / 950, 0.14, 0.34);
      a.squashAngle = impactAngle;
      b.squash = clamp(hitPower / 950, 0.14, 0.34);
      b.squashAngle = impactAngle;
      a.flash = 0.16;
      b.flash = 0.16;
      a.spinVel += (Math.random() - 0.5) * 6;
      b.spinVel += (Math.random() - 0.5) * 6;
      a.lastHitBy = b.id;
      b.lastHitBy = a.id;

      // Juice!
      const isMega = aTurbo || bTurbo || hitPower > 340;
      state.hitStop = isMega ? 0.068 : 0.032;
      state.shake = Math.max(state.shake, isMega ? 12 : 6);
      addRing(mx, my, 10, isMega ? 78 : 48, isMega ? PAL.cream : PAL.amberBright, isMega ? 5 : 3);
      spawnSparks(mx, my, PAL.amberBright, isMega ? 24 : 12, isMega ? 310 : 190, isMega ? 4.5 : 3);
      spawnSparks(mx, my, PAL.mintBright, isMega ? 16 : 8, isMega ? 260 : 170, 3.2);

      if (aTurbo && bTurbo) {
        addCallout('CLASH!!', mx, my - 18, PAL.cream, 26);
        ctx.audio.sfx('explosion', 'retro');
      } else if (aTurbo) {
        addCallout('涡轮猛撞!', mx, my - 16, PAL.amberBright, 22);
        ctx.audio.sfx('hit', 'retro');
        ctx.audio.playTone(170, 0.15, 'triangle', 0.35, 70);
      } else if (bTurbo) {
        addCallout('涡轮猛撞!', mx, my - 16, PAL.mintBright, 22);
        ctx.audio.sfx('hit', 'retro');
        ctx.audio.playTone(170, 0.15, 'triangle', 0.35, 70);
      } else {
        if (hitPower > 240) addCallout('BAM!', mx, my - 14, PAL.cream, 18);
        ctx.audio.sfx('drum', 'default');
      }
    }

    function resolveBumperCollisions(car) {
      if (!car.alive) return;
      for (const b of state.bumpers) {
        if (b.dropped) continue;
        const dx = car.x - b.x;
        const dy = car.y - b.y;
        const d = Math.hypot(dx, dy);
        const minD = CAR_RADIUS + b.r;
        if (d < minD && d > 0.0001) {
          const nx = dx / d;
          const ny = dy / d;
          car.x = b.x + nx * (minD + 1);
          car.y = b.y + ny * (minD + 1);

          const speed = Math.hypot(car.vx, car.vy);
          const bounceSpeed = clamp(Math.max(335, speed * 1.32), 335, 590);
          car.vx = nx * bounceSpeed;
          car.vy = ny * bounceSpeed;
          car.squash = 0.25;
          car.squashAngle = Math.atan2(ny, nx);
          car.bumperHits++;

          b.pulse = 1.0;
          state.shake = Math.max(state.shake, 6.5);
          addRing(b.x, b.y, b.r, b.r + 48, b.color, 4);
          spawnSparks(b.x + nx * b.r, b.y + ny * b.r, PAL.cream, 14, 240, 3.5);
          addCallout('BOING!', b.x, b.y - 22, b.color, 18);
          ctx.audio.sfx('rim', 'default');
          ctx.audio.playTone(540, 0.14, 'triangle', 0.28, 920);
        }
      }
    }

    function checkOilSlicks(car) {
      if (!car.alive) return false;
      for (const o of state.oils) {
        if (o.dropped) continue;
        const dx = car.x - o.x;
        const dy = car.y - o.y;
        const cos = Math.cos(-o.rot);
        const sin = Math.sin(-o.rot);
        const lx = dx * cos - dy * sin;
        const ly = dx * sin + dy * cos;
        const norm = (lx * lx) / (o.rx * o.rx) + (ly * ly) / (o.ry * o.ry);
        if (norm <= 1.05) {
          return true;
        }
      }
      return false;
    }

    function updatePhysics(dt) {
      // Decay screen shake & effects even during hit-stop
      state.shake = Math.max(0, state.shake - dt * 36);
      for (const p of state.particles) {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        const damp = Math.exp(-p.drag * dt);
        p.vx *= damp;
        p.vy *= damp;
        p.life -= dt;
      }
      state.particles = state.particles.filter((p) => p.life > 0);

      for (const d of state.debris) {
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.vy += 170 * dt;
        d.rot += d.vrot * dt;
        d.life -= dt;
      }
      state.debris = state.debris.filter((d) => d.life > 0);

      for (const r of state.rings) {
        r.life -= dt;
        const t = 1 - r.life / r.maxLife;
        r.r = lerp(r.r0, r.r1, 1 - Math.pow(1 - t, 3));
      }
      state.rings = state.rings.filter((r) => r.life > 0);

      for (const co of state.callouts) {
        co.y += co.vy * dt;
        co.vy *= Math.exp(-3.2 * dt);
        co.life -= dt;
      }
      state.callouts = state.callouts.filter((co) => co.life > 0);

      for (const b of state.bumpers) {
        b.pulse = Math.max(0, b.pulse - dt * 4.2);
        if (b.dropped) b.fallT += dt;
      }

      if (state.hitStop > 0) {
        state.hitStop = Math.max(0, state.hitStop - dt);
        return;
      }

      if (state.phase === 'countdown') {
        state.countdown -= dt;
        const sec = Math.ceil(state.countdown);
        if (sec < state.lastCountdownBeep && sec >= 1) {
          state.lastCountdownBeep = sec;
          ctx.audio.playTone(440 + (3 - sec) * 90, 0.09, 'triangle', 0.22);
        }
        if (state.countdown <= 0) {
          state.phase = 'play';
          addCallout('撞飞对手!', CX, CY - 12, PAL.amberBright, 28);
          ctx.audio.sfx('bell', 'default');
        }
        return;
      }

      if (state.phase === 'matchover') {
        state.matchOverLock = Math.max(0, state.matchOverLock - dt);
        // Keep falling car animating if still falling
        for (const car of state.cars) {
          if (!car.alive) {
            car.fallT += dt;
            car.x += car.vx * dt * 0.45;
            car.y += car.vy * dt * 0.45 + 140 * car.fallT * dt;
            car.angle += car.fallSpin * dt;
            car.fallScale = Math.max(0.05, 1 - car.fallT * 1.15);
          }
        }
        return;
      }

      if (state.phase === 'roundend') {
        state.roundEndTimer -= dt;
        for (const car of state.cars) {
          if (!car.alive) {
            car.fallT += dt;
            car.x += car.vx * dt * 0.45;
            car.y += car.vy * dt * 0.45 + 160 * car.fallT * dt;
            car.angle += car.fallSpin * dt;
            car.fallScale = Math.max(0.05, 1 - car.fallT * 1.25);
          } else {
            car.vx *= Math.exp(-4.5 * dt);
            car.vy *= Math.exp(-4.5 * dt);
            car.x += car.vx * dt;
            car.y += car.vy * dt;
          }
        }
        if (state.roundEndTimer <= 0) {
          if (state.scores[0] >= TARGET_WINS || state.scores[1] >= TARGET_WINS) {
            state.phase = 'matchover';
            state.matchWinner = state.scores[0] >= TARGET_WINS ? 1 : 2;
            state.matchOverLock = 0.65;
            ctx.reportState('won');
            ctx.audio.sfx('win', 'retro');
          } else {
            startRound(state.round + 1);
          }
        }
        return;
      }

      // Active gameplay ('play')
      state.roundTime += dt;

      // Shrink platform smoothly after 2.2s grace period, faster later for sudden-death tension!
      if (state.roundTime > 2.2 && state.radius > R_MIN) {
        const shrinkRate = state.roundTime > 18 ? 11.5 : 7.4;
        state.radius = Math.max(R_MIN, state.radius - shrinkRate * dt);
        state.shrinkWarn = clamp((R_START - state.radius) / (R_START - R_MIN), 0, 1);
        if (Math.random() < dt * 11) {
          spawnEdgeDebris(state.radius);
        }
        // Drop bumpers & oil slicks that fall off the shrinking edge
        for (const b of state.bumpers) {
          if (!b.dropped && dist(b.x, b.y, CX, CY) > state.radius - b.r * 0.35) {
            b.dropped = true;
            spawnSparks(b.x, b.y, b.color, 14, 160, 3.5);
          }
        }
        for (const o of state.oils) {
          if (!o.dropped && dist(o.x, o.y, CX, CY) > state.radius - 12) {
            o.dropped = true;
          }
        }
      }

      // Update cars
      for (let i = 0; i < 2; i++) {
        const car = state.cars[i];
        if (!car.alive) {
          car.fallT += dt;
          car.x += car.vx * dt * 0.45;
          car.y += car.vy * dt * 0.45 + 165 * car.fallT * dt;
          car.angle += car.fallSpin * dt;
          car.fallScale = Math.max(0.05, 1 - car.fallT * 1.25);
          continue;
        }

        car.turboCd = Math.max(0, car.turboCd - dt);
        car.turboTimer = Math.max(0, car.turboTimer - dt);
        car.squash = Math.max(0, car.squash - dt * 1.9);
        car.flash = Math.max(0, car.flash - dt);

        const onOil = checkOilSlicks(car);
        if (onOil) {
          car.oilSlip = Math.min(1, car.oilSlip + dt * 4.5);
          if (Math.hypot(car.vx, car.vy) > 65 && Math.random() < dt * 26) {
            state.particles.push({
              x: car.x + (Math.random() - 0.5) * 18,
              y: car.y + (Math.random() - 0.5) * 18,
              vx: -car.vx * 0.25 + (Math.random() - 0.5) * 60,
              vy: -car.vy * 0.25 + (Math.random() - 0.5) * 60,
              r: 3 + Math.random() * 2.5,
              color: Math.random() < 0.5 ? '#c084fc' : '#38bdf8',
              life: 0.35,
              maxLife: 0.35,
              drag: 2.5,
            });
          }
        } else {
          car.oilSlip = Math.max(0, car.oilSlip - dt * 2.8);
        }

        const { mx, my } = readMoveInput(i);
        const accel = onOil ? 440 : 790;
        if (mx !== 0 || my !== 0) {
          car.vx += mx * accel * dt;
          car.vy += my * accel * dt;
          const targetAngle = Math.atan2(my, mx);
          const turnRate = onOil ? 5.2 : 12.5;
          car.angle += angleDiff(targetAngle, car.angle) * clamp(turnRate * dt, 0, 1);
          if (onOil) {
            car.spinVel += (Math.random() - 0.5) * 14 * dt;
          }
        }

        // Apply oil spin wobble & friction
        car.angle += car.spinVel * dt;
        car.spinVel *= Math.exp(-5.5 * dt);

        const drag = car.turboTimer > 0 ? 1.15 : onOil ? 0.58 : 2.95;
        const damp = Math.exp(-drag * dt);
        car.vx *= damp;
        car.vy *= damp;

        // Soft speed cap unless turbo/bumper launched
        const maxSpd = car.turboTimer > 0 ? 590 : 325;
        const spd = Math.hypot(car.vx, car.vy);
        if (spd > maxSpd && car.turboTimer <= 0) {
          const blend = lerp(spd, maxSpd, clamp(dt * 4.5, 0, 1));
          car.vx = (car.vx / spd) * blend;
          car.vy = (car.vy / spd) * blend;
        }

        car.x += car.vx * dt;
        car.y += car.vy * dt;

        // Trail for turbo / high speed
        if (car.turboTimer > 0 || spd > 280) {
          car.trail.push({ x: car.x, y: car.y, angle: car.angle, life: 0.22 });
          if (car.trail.length > 9) car.trail.shift();
        }
        for (const tr of car.trail) tr.life -= dt;
        car.trail = car.trail.filter((tr) => tr.life > 0);

        // Occasional electric ceiling spark on car antenna
        if (Math.random() < dt * (car.turboTimer > 0 ? 28 : 4.5)) {
          state.particles.push({
            x: car.x - Math.cos(car.angle) * 13,
            y: car.y - Math.sin(car.angle) * 13,
            vx: (Math.random() - 0.5) * 90,
            vy: (Math.random() - 0.5) * 90 - 20,
            r: 2.2,
            color: car.bright,
            life: 0.18,
            maxLife: 0.18,
            drag: 4,
          });
        }
      }

      // Resolve car-to-car & bumper collisions
      resolveCarCollision(state.cars[0], state.cars[1]);
      resolveBumperCollisions(state.cars[0]);
      resolveBumperCollisions(state.cars[1]);

      // Check cliff fall-off!
      let fallenThisFrame = [];
      for (const car of state.cars) {
        if (!car.alive) continue;
        const dCenter = dist(car.x, car.y, CX, CY);
        if (dCenter > state.radius + 5) {
          car.alive = false;
          car.fallT = 0;
          car.fallScale = 1;
          car.fallSpin = (Math.random() < 0.5 ? -1 : 1) * (8 + Math.random() * 5);
          // Push slightly outward over cliff
          const ox = (car.x - CX) / (dCenter || 1);
          const oy = (car.y - CY) / (dCenter || 1);
          car.vx += ox * 90;
          car.vy += oy * 90;
          fallenThisFrame.push(car.id);
          spawnSparks(car.x, car.y, car.main, 22, 230, 4);
          addCallout('坠崖出局!', car.x, car.y - 18, PAL.coral, 23);
          ctx.audio.playTone(620, 0.45, 'sine', 0.28, 120);
          ctx.audio.sfx('explosion', 'retro');
          state.shake = Math.max(state.shake, 13);
        }
      }

      const p1Alive = state.cars[0].alive;
      const p2Alive = state.cars[1].alive;
      if (!p1Alive || !p2Alive) {
        state.phase = 'roundend';
        state.roundEndTimer = 1.65;
        if (!p1Alive && !p2Alive) {
          state.roundWinner = 3; // Double KO!
          addCallout('同归于尽! 本局平局', CX, CY - 24, PAL.cream, 26);
        } else if (p1Alive) {
          state.roundWinner = 1;
          state.scores[0]++;
          addCallout('P1 琥珀号胜出!', CX, CY - 24, PAL.amberBright, 28);
          ctx.audio.sfx('score', 'retro');
        } else {
          state.roundWinner = 2;
          state.scores[1]++;
          addCallout('P2 翡翠号胜出!', CX, CY - 24, PAL.mintBright, 28);
          ctx.audio.sfx('score', 'retro');
        }
        updateHud();
      } else {
        updateHud();
      }
    }

    // ==================== RENDERING ====================

    function drawBackground(t) {
      // Twilight carnival night sky gradient
      const bg = c.createRadialGradient(W * 0.5, H * 0.45, 40, W * 0.5, H * 0.5, Math.max(W, H) * 0.78);
      bg.addColorStop(0, PAL.skyGlow);
      bg.addColorStop(0.48, PAL.skyMid);
      bg.addColorStop(1, PAL.skyDeep);
      c.fillStyle = bg;
      c.fillRect(0, 0, W, H);

      // Rotating subtle searchlight beams in the carnival sky
      c.save();
      for (let i = 0; i < 3; i++) {
        const bx = W * (0.2 + i * 0.3);
        const by = H + 20;
        const sway = Math.sin(t * (0.45 + i * 0.17) + i * 2.1) * 0.36;
        c.save();
        c.translate(bx, by);
        c.rotate(sway);
        const beam = c.createLinearGradient(0, 0, 0, -H * 1.15);
        beam.addColorStop(0, i === 1 ? 'rgba(52, 211, 153, 0.08)' : 'rgba(251, 191, 36, 0.075)');
        beam.addColorStop(1, 'rgba(251, 191, 36, 0)');
        c.fillStyle = beam;
        c.beginPath();
        c.moveTo(-14, 0);
        c.lineTo(-95, -H * 1.15);
        c.lineTo(95, -H * 1.15);
        c.lineTo(14, 0);
        c.closePath();
        c.fill();
        c.restore();
      }
      c.restore();

      // Twinkling night stars
      for (const s of stars) {
        const alpha = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(t * s.sp + s.tw));
        c.fillStyle = `rgba(254, 243, 199, ${alpha.toFixed(3)})`;
        c.beginPath();
        c.arc(s.x * W, s.y * H, s.r, 0, Math.PI * 2);
        c.fill();
      }

      // Distant glowing Ferris wheel silhouette (left & right background atmosphere)
      drawFerrisSilhouette(W * 0.1, H * 0.78, Math.min(W, H) * 0.22, t * 0.16, 'rgba(251, 191, 36, 0.13)');
      drawFerrisSilhouette(W * 0.9, H * 0.82, Math.min(W, H) * 0.17, -t * 0.2, 'rgba(52, 211, 153, 0.12)');
    }

    function drawFerrisSilhouette(x, y, r, angle, color) {
      c.save();
      c.translate(x, y);
      c.strokeStyle = color;
      c.lineWidth = 2;
      c.beginPath();
      c.arc(0, 0, r, 0, Math.PI * 2);
      c.stroke();
      c.beginPath();
      c.arc(0, 0, r * 0.72, 0, Math.PI * 2);
      c.stroke();
      for (let i = 0; i < 12; i++) {
        const a = angle + (i * Math.PI * 2) / 12;
        c.beginPath();
        c.moveTo(0, 0);
        c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        c.stroke();
        c.fillStyle = color;
        c.beginPath();
        c.arc(Math.cos(a) * r, Math.sin(a) * r, 3.2, 0, Math.PI * 2);
        c.fill();
      }
      c.restore();
    }

    function drawArena(t) {
      const r = state.radius;

      // Ghost outline of original arena perimeter so players see how much shrank!
      c.save();
      c.strokeStyle = 'rgba(251, 191, 36, 0.13)';
      c.lineWidth = 2;
      c.setLineDash([8, 10]);
      c.beginPath();
      c.arc(CX, CY, R_START, 0, Math.PI * 2);
      c.stroke();
      c.setLineDash([]);
      c.restore();

      // High-altitude shadow & 3D pedestal base below disk
      c.save();
      c.fillStyle = 'rgba(5, 3, 18, 0.65)';
      c.beginPath();
      c.ellipse(CX, CY + 26, r + 10, r * 0.97 + 10, 0, 0, Math.PI * 2);
      c.fill();

      // Thick 3D marquee side skirt
      const skirtGrad = c.createLinearGradient(CX - r, CY, CX + r, CY);
      skirtGrad.addColorStop(0, '#2e1065');
      skirtGrad.addColorStop(0.5, '#581c87');
      skirtGrad.addColorStop(1, '#1e1b4b');
      c.fillStyle = skirtGrad;
      c.beginPath();
      c.arc(CX, CY + 14, r + 5, 0, Math.PI * 2);
      c.fill();

      // Main circular turntable deck clipped
      c.save();
      c.beginPath();
      c.arc(CX, CY, r, 0, Math.PI * 2);
      c.clip();

      // Radial vintage carnival wedges
      const wedges = 16;
      const spinOffset = t * 0.06;
      for (let i = 0; i < wedges; i++) {
        const a0 = spinOffset + (i * Math.PI * 2) / wedges;
        const a1 = spinOffset + ((i + 1) * Math.PI * 2) / wedges;
        c.fillStyle = i % 2 === 0 ? PAL.deckDark : PAL.deckAlt;
        c.beginPath();
        c.moveTo(CX, CY);
        c.arc(CX, CY, R_START + 20, a0, a1);
        c.closePath();
        c.fill();
      }

      // Subtle radial lighting glow from center
      const sheen = c.createRadialGradient(CX, CY, 14, CX, CY, r);
      sheen.addColorStop(0, 'rgba(251, 191, 36, 0.14)');
      sheen.addColorStop(0.55, 'rgba(52, 211, 153, 0.04)');
      sheen.addColorStop(1, 'rgba(9, 7, 26, 0.45)');
      c.fillStyle = sheen;
      c.fillRect(CX - r, CY - r, r * 2, r * 2);

      // Conductive bumper-car metal floor rings
      c.strokeStyle = 'rgba(254, 243, 199, 0.12)';
      c.lineWidth = 1.5;
      for (const ringR of [56, 118, 180]) {
        if (ringR < r - 12) {
          c.beginPath();
          c.arc(CX, CY, ringR, 0, Math.PI * 2);
          c.stroke();
        }
      }

      // Danger outer red/gold hazard zone near cliff edge
      const dangerPulse = 0.5 + 0.5 * Math.sin(t * (5 + state.shrinkWarn * 9));
      c.strokeStyle = `rgba(251, 113, 133, ${(0.22 + dangerPulse * 0.25).toFixed(3)})`;
      c.lineWidth = 16;
      c.beginPath();
      c.arc(CX, CY, Math.max(10, r - 8), 0, Math.PI * 2);
      c.stroke();

      // Center vintage medallion emblem
      c.fillStyle = 'rgba(251, 191, 36, 0.16)';
      c.beginPath();
      c.arc(CX, CY, 34, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = 'rgba(251, 191, 36, 0.42)';
      c.lineWidth = 2;
      c.beginPath();
      c.arc(CX, CY, 34, 0, Math.PI * 2);
      c.stroke();

      // Draw oil slicks on the deck
      for (const o of state.oils) {
        if (o.dropped) continue;
        drawOilSlick(o, t);
      }

      c.restore(); // end clip

      // Brass/Neon outer marquee bezel
      c.strokeStyle = PAL.amber;
      c.lineWidth = 5;
      c.beginPath();
      c.arc(CX, CY, r + 1.5, 0, Math.PI * 2);
      c.stroke();

      // Chasing Carnival Marquee Light Bulbs around the edge!
      const bulbCount = Math.max(16, Math.floor((r * 2 * Math.PI) / 28));
      const chaseSpeed = 5 + state.shrinkWarn * 10;
      for (let i = 0; i < bulbCount; i++) {
        const a = (i * Math.PI * 2) / bulbCount;
        const bx = CX + Math.cos(a) * (r + 2);
        const by = CY + Math.sin(a) * (r + 2);
        const phase = (i + Math.floor(t * chaseSpeed)) % 3;
        const isDanger = state.radius < 135 && phase === 0;
        const bulbCol = isDanger
          ? PAL.coral
          : phase === 0
          ? PAL.amberBright
          : phase === 1
          ? PAL.mint
          : '#6366f1';
        const lit = phase !== 2;

        if (lit) {
          c.fillStyle = isDanger
            ? 'rgba(251, 113, 133, 0.35)'
            : phase === 0
            ? 'rgba(251, 191, 36, 0.35)'
            : 'rgba(52, 211, 153, 0.3)';
          c.beginPath();
          c.arc(bx, by, 7.5, 0, Math.PI * 2);
          c.fill();
        }
        c.fillStyle = bulbCol;
        c.beginPath();
        c.arc(bx, by, lit ? 3.8 : 2.6, 0, Math.PI * 2);
        c.fill();
      }

      // Draw spring bumpers
      for (const b of state.bumpers) {
        drawSpringBumper(b, t);
      }
      c.restore();
    }

    function drawOilSlick(o, t) {
      c.save();
      c.translate(o.x, o.y);
      c.rotate(o.rot);

      // Glossy dark puddle silhouette
      const grad = c.createRadialGradient(-o.rx * 0.2, -o.ry * 0.2, 4, 0, 0, o.rx);
      grad.addColorStop(0, 'rgba(88, 28, 135, 0.88)');
      grad.addColorStop(0.45, 'rgba(15, 23, 42, 0.9)');
      grad.addColorStop(0.75, 'rgba(30, 58, 138, 0.82)');
      grad.addColorStop(1, 'rgba(17, 24, 39, 0.65)');
      c.fillStyle = grad;
      c.beginPath();
      c.ellipse(0, 0, o.rx, o.ry, 0, 0, Math.PI * 2);
      c.fill();

      // Iridescent oily rainbow sheen ripple
      const shimmer = Math.sin(t * 2.6 + o.x * 0.03) * 0.5 + 0.5;
      c.strokeStyle = `rgba(192, 132, 252, ${(0.35 + shimmer * 0.3).toFixed(3)})`;
      c.lineWidth = 2;
      c.beginPath();
      c.ellipse(-o.rx * 0.14, -o.ry * 0.12, o.rx * 0.68, o.ry * 0.56, 0.15, 0, Math.PI * 2);
      c.stroke();

      c.strokeStyle = 'rgba(56, 189, 248, 0.4)';
      c.lineWidth = 1.5;
      c.beginPath();
      c.ellipse(o.rx * 0.16, o.ry * 0.1, o.rx * 0.38, o.ry * 0.32, -0.2, 0, Math.PI * 2);
      c.stroke();

      // Tiny oil label cue
      c.fillStyle = 'rgba(226, 232, 240, 0.45)';
      c.font = 'bold 10px system-ui, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('OIL', 0, 0);
      c.restore();
    }

    function drawSpringBumper(b, t) {
      c.save();
      let scale = 1 + b.pulse * 0.32;
      let alpha = 1;
      let dy = 0;
      if (b.dropped) {
        scale = Math.max(0.05, 1 - b.fallT * 1.4);
        alpha = Math.max(0, 1 - b.fallT * 1.3);
        dy = b.fallT * b.fallT * 220;
        if (alpha <= 0) {
          c.restore();
          return;
        }
      }
      c.globalAlpha = alpha;
      c.translate(b.x, b.y + dy);
      c.scale(scale, scale);

      // Base shadow
      c.fillStyle = 'rgba(0,0,0,0.45)';
      c.beginPath();
      c.arc(0, 5, b.r + 2, 0, Math.PI * 2);
      c.fill();

      // Outer glowing neon spring cushion
      const glow = 0.7 + 0.3 * Math.sin(t * 6 + b.x);
      c.fillStyle = b.color;
      c.beginPath();
      c.arc(0, 0, b.r, 0, Math.PI * 2);
      c.fill();

      // Inner chrome cap
      c.fillStyle = PAL.cream;
      c.beginPath();
      c.arc(0, 0, b.r * 0.64, 0, Math.PI * 2);
      c.fill();

      // Starburst pinball cap
      c.fillStyle = PAL.skyMid;
      c.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = t * 1.6 + (i * Math.PI) / 4;
        const rad = i % 2 === 0 ? b.r * 0.46 : b.r * 0.2;
        if (i === 0) c.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else c.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      c.closePath();
      c.fill();

      c.strokeStyle = `rgba(255, 251, 235, ${(0.55 + glow * 0.4).toFixed(3)})`;
      c.lineWidth = 2.5;
      c.beginPath();
      c.arc(0, 0, b.r - 1.5, 0, Math.PI * 2);
      c.stroke();
      c.restore();
    }

    function drawCar(car, t) {
      // Draw turbo afterimages
      for (const tr of car.trail) {
        c.save();
        c.globalAlpha = (tr.life / 0.22) * 0.35;
        c.translate(tr.x, tr.y);
        c.rotate(tr.angle);
        c.fillStyle = car.main;
        c.beginPath();
        c.ellipse(0, 0, CAR_RADIUS + 2, CAR_RADIUS - 2, 0, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }

      const keyPfx = car.id === 1 ? 'p1' : 'p2';
      const vx = ctx.smoothNet ? ctx.smoothNet(keyPfx + 'x', car.x, 7.5, 200) : car.x;
      const vy = ctx.smoothNet ? ctx.smoothNet(keyPfx + 'y', car.y, 7.5, 200) : car.y;

      c.save();
      c.translate(vx, vy);
      if (!car.alive) {
        c.scale(car.fallScale, car.fallScale);
        c.globalAlpha = clamp(car.fallScale * 1.3, 0, 1);
      }

      // Turbo readiness ring beneath car when alive
      if (car.alive) {
        const ready = car.turboCd <= 0;
        const ratio = ready ? 1 : 1 - car.turboCd / TURBO_CD;
        c.save();
        c.strokeStyle = ready
          ? car.id === 1
            ? 'rgba(251, 191, 36, 0.55)'
            : 'rgba(52, 211, 153, 0.55)'
          : 'rgba(255, 255, 255, 0.2)';
        c.lineWidth = ready ? 3 : 2;
        c.beginPath();
        c.arc(0, 0, CAR_RADIUS + 8, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
        c.stroke();
        c.restore();
      }

      // Impact squash/stretch transform
      if (car.squash > 0.001) {
        c.rotate(car.squashAngle);
        c.scale(1 - car.squash, 1 + car.squash * 0.85);
        c.rotate(-car.squashAngle);
      }

      c.rotate(car.angle);

      // Drop shadow
      c.fillStyle = 'rgba(5, 3, 18, 0.55)';
      c.beginPath();
      c.ellipse(-2, 6, CAR_RADIUS + 2, CAR_RADIUS - 1, 0, 0, Math.PI * 2);
      c.fill();

      // Turbo flame jet behind car
      if (car.turboTimer > 0 && car.alive) {
        const flameLen = 22 + Math.sin(t * 70) * 7;
        const fg = c.createLinearGradient(-CAR_RADIUS, 0, -CAR_RADIUS - flameLen, 0);
        fg.addColorStop(0, PAL.cream);
        fg.addColorStop(0.45, car.main);
        fg.addColorStop(1, 'rgba(251, 113, 133, 0)');
        c.fillStyle = fg;
        c.beginPath();
        c.moveTo(-CAR_RADIUS + 3, -9);
        c.lineTo(-CAR_RADIUS - flameLen, 0);
        c.lineTo(-CAR_RADIUS + 3, 9);
        c.closePath();
        c.fill();
      }

      // Headlight cones
      if (car.alive) {
        const hl = c.createLinearGradient(CAR_RADIUS - 4, 0, CAR_RADIUS + 42, 0);
        hl.addColorStop(0, 'rgba(255, 251, 235, 0.32)');
        hl.addColorStop(1, 'rgba(255, 251, 235, 0)');
        c.fillStyle = hl;
        c.beginPath();
        c.moveTo(CAR_RADIUS - 4, -9);
        c.lineTo(CAR_RADIUS + 42, -22);
        c.lineTo(CAR_RADIUS + 42, 22);
        c.lineTo(CAR_RADIUS - 4, 9);
        c.closePath();
        c.fill();
      }

      // Thick vintage inflatable rubber bumper ring
      c.fillStyle = car.flash > 0 ? PAL.cream : '#1e293b';
      c.beginPath();
      c.ellipse(0, 0, CAR_RADIUS + 1.5, CAR_RADIUS - 1.5, 0, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = car.turboTimer > 0 ? PAL.cream : '#475569';
      c.lineWidth = 2.2;
      c.stroke();

      // Painted glossy fiberglass body
      const bodyGrad = c.createLinearGradient(-14, -14, 16, 14);
      bodyGrad.addColorStop(0, car.bright);
      bodyGrad.addColorStop(0.45, car.main);
      bodyGrad.addColorStop(1, car.deep);
      c.fillStyle = bodyGrad;
      c.beginPath();
      c.ellipse(0, 0, CAR_RADIUS - 5.5, CAR_RADIUS - 7.5, 0, 0, Math.PI * 2);
      c.fill();

      // Racing center stripe
      c.fillStyle = 'rgba(255, 251, 235, 0.85)';
      c.fillRect(-13, -2.6, 28, 5.2);

      // Front chrome grille & twin headlights
      c.fillStyle = PAL.cream;
      c.beginPath();
      c.arc(14, -7.5, 3, 0, Math.PI * 2);
      c.arc(14, 7.5, 3, 0, Math.PI * 2);
      c.fill();

      // Cockpit recess + steering wheel + driver helmet
      c.fillStyle = '#0f172a';
      c.beginPath();
      c.ellipse(-2, 0, 9.5, 8.2, 0, 0, Math.PI * 2);
      c.fill();

      // Driver helmet
      c.fillStyle = PAL.cream;
      c.beginPath();
      c.arc(-3, 0, 6.2, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = car.deep;
      c.beginPath();
      c.arc(0, 0, 4.2, -0.85, 0.85);
      c.fill();

      // Rear electric bumper-car antenna pole
      c.strokeStyle = '#e2e8f0';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(-14, 0);
      c.lineTo(-19, -5);
      c.stroke();
      c.fillStyle = car.bright;
      c.beginPath();
      c.arc(-19, -5, 2.6, 0, Math.PI * 2);
      c.fill();

      c.restore();

      // Floating P1 / P2 badge above car
      if (car.alive) {
        c.save();
        c.fillStyle = car.main;
        c.font = '800 12px system-ui, sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'bottom';
        c.fillText(car.id === 1 ? 'P1' : 'P2', vx, vy - CAR_RADIUS - 11);
        c.restore();
      }
    }

    function drawHUD(t) {
      // Top carnival marquee scoreboard bar
      const barW = Math.min(W - 28, 690);
      const barH = 56;
      const bx = (W - barW) / 2;
      const by = 10;

      c.save();
      // Marquee panel backdrop
      roundRectPath(bx, by, barW, barH, 16);
      c.fillStyle = 'rgba(13, 11, 38, 0.84)';
      c.fill();
      c.strokeStyle = 'rgba(251, 191, 36, 0.65)';
      c.lineWidth = 2;
      c.stroke();

      // P1 side (left)
      const p1 = state.cars[0];
      const p2 = state.cars[1];
      drawPlayerHudBlock(bx + 16, by + 9, barW * 0.36, 38, 'P1 琥珀号', PAL.amber, PAL.amberBright, state.scores[0], p1, 'left');
      drawPlayerHudBlock(bx + barW - 16 - barW * 0.36, by + 9, barW * 0.36, 38, 'P2 翡翠号', PAL.mint, PAL.mintBright, state.scores[1], p2, 'right');

      // Center Round & Shrink badge
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = PAL.amberBright;
      c.font = '800 13px system-ui, sans-serif';
      c.fillText(`第 ${state.round} 局`, W / 2, by + 20);
      c.fillStyle = state.radius < 140 ? PAL.coral : 'rgba(255,251,235,0.72)';
      c.font = '700 11px system-ui, sans-serif';
      const pct = Math.round(((state.radius - R_MIN) / (R_START - R_MIN)) * 100);
      c.fillText(`圆台 ${clamp(pct, 0, 100)}%`, W / 2, by + 39);

      // Bottom keycap controls strip
      const pillY = H - 22;
      c.font = '600 12px system-ui, sans-serif';
      c.textBaseline = 'middle';
      c.textAlign = 'left';
      c.fillStyle = 'rgba(251, 191, 36, 0.9)';
      c.fillText('P1: [W A S D] 驾驶  [Space] 涡轮撞击', 16, pillY);
      c.textAlign = 'right';
      c.fillStyle = 'rgba(52, 211, 153, 0.9)';
      c.fillText('P2: [I K J L] 驾驶  [Enter] 涡轮撞击', W - 16, pillY);

      // Countdown banner
      if (state.phase === 'countdown') {
        const num = Math.max(1, Math.ceil(state.countdown));
        const pulse = 1 + (state.countdown % 1) * 0.3;
        c.save();
        c.translate(W / 2, H / 2);
        c.scale(pulse, pulse);
        c.fillStyle = 'rgba(13, 11, 38, 0.78)';
        roundRectPath(-115, -48, 230, 96, 20);
        c.fill();
        c.strokeStyle = PAL.amber;
        c.lineWidth = 3;
        c.stroke();
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillStyle = PAL.amberBright;
        c.font = '900 16px system-ui, sans-serif';
        c.fillText(`ROUND ${state.round} · 准备开撞`, 0, -20);
        c.fillStyle = PAL.cream;
        c.font = '900 42px system-ui, sans-serif';
        c.fillText(`${num}`, 0, 18);
        c.restore();
      }

      // Match Over celebration card
      if (state.phase === 'matchover') {
        drawMatchOverOverlay(t);
      }

      c.restore();
    }

    function drawPlayerHudBlock(x, y, w, h, label, color, bright, score, car, align) {
      c.save();
      const isLeft = align === 'left';
      c.textAlign = isLeft ? 'left' : 'right';
      c.textBaseline = 'top';
      c.fillStyle = bright;
      c.font = '800 13px system-ui, sans-serif';
      c.fillText(label, isLeft ? x : x + w, y);

      // BO5 win pips (3 stars/bulbs)
      for (let i = 0; i < TARGET_WINS; i++) {
        const px = isLeft ? x + w - 12 - i * 18 : x + 12 + i * 18;
        const py = y + 8;
        const won = i < score;
        c.fillStyle = won ? color : 'rgba(255,255,255,0.14)';
        c.beginPath();
        c.arc(px, py, 6.2, 0, Math.PI * 2);
        c.fill();
        c.strokeStyle = won ? bright : 'rgba(255,255,255,0.28)';
        c.lineWidth = 1.5;
        c.stroke();
      }

      // Turbo gauge bar
      const barY = y + 23;
      const barW = w;
      const barH = 10;
      roundRectPath(x, barY, barW, barH, 5);
      c.fillStyle = 'rgba(255,255,255,0.12)';
      c.fill();

      const ratio = car ? clamp(1 - car.turboCd / TURBO_CD, 0, 1) : 1;
      const fillW = Math.max(4, barW * ratio);
      roundRectPath(isLeft ? x : x + barW - fillW, barY, fillW, barH, 5);
      c.fillStyle = ratio >= 0.999 ? color : 'rgba(255,255,255,0.45)';
      c.fill();

      c.font = '700 9px system-ui, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = ratio >= 0.999 ? PAL.ink : PAL.cream;
      c.fillText(ratio >= 0.999 ? '⚡ TURBO READY' : '充能中...', x + barW / 2, barY + barH / 2 + 0.5);
      c.restore();
    }

    function drawMatchOverOverlay(t) {
      c.save();
      c.fillStyle = 'rgba(9, 7, 26, 0.72)';
      c.fillRect(0, 0, W, H);

      const cw = Math.min(430, W - 36);
      const ch = 264;
      const cx = (W - cw) / 2;
      const cy = (H - ch) / 2;

      const winCol = state.matchWinner === 1 ? PAL.amber : PAL.mint;
      const winBright = state.matchWinner === 1 ? PAL.amberBright : PAL.mintBright;
      const winName = state.matchWinner === 1 ? 'P1 琥珀号夺冠!' : 'P2 翡翠号夺冠!';

      roundRectPath(cx, cy, cw, ch, 22);
      c.fillStyle = '#17143b';
      c.fill();
      c.strokeStyle = winCol;
      c.lineWidth = 3.5;
      c.stroke();

      // Marquee bulbs on top edge of victory card
      for (let i = 0; i < 11; i++) {
        const bx = cx + 28 + ((cw - 56) * i) / 10;
        const on = (i + Math.floor(t * 6)) % 2 === 0;
        c.fillStyle = on ? winBright : 'rgba(255,255,255,0.22)';
        c.beginPath();
        c.arc(bx, cy + 12, 3.6, 0, Math.PI * 2);
        c.fill();
      }

      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = winBright;
      c.font = '900 30px system-ui, sans-serif';
      c.fillText(`🏆 ${winName}`, W / 2, cy + 62);

      c.fillStyle = PAL.cream;
      c.font = '800 26px system-ui, sans-serif';
      c.fillText(`${state.scores[0]}  :  ${state.scores[1]}`, W / 2, cy + 110);

      c.fillStyle = 'rgba(255, 251, 235, 0.74)';
      c.font = '600 13px system-ui, sans-serif';
      c.fillText(
        `总碰撞 ${state.totalCollisions} 次  ·  最强撞击冲量 ${state.maxImpact}`,
        W / 2,
        cy + 148
      );

      // Instant Rematch button
      const bw = 200;
      const bh = 46;
      const bx = (W - bw) / 2;
      const by = cy + 184;
      rematchRect = { x: bx, y: by, w: bw, h: bh };

      roundRectPath(bx, by, bw, bh, 14);
      c.fillStyle = hoverRematch ? winBright : winCol;
      c.fill();
      c.fillStyle = PAL.ink;
      c.font = '900 16px system-ui, sans-serif';
      c.fillText('再来一局 (Space/Enter)', W / 2, by + bh / 2 + 1);
      c.restore();
    }

    function roundRectPath(x, y, w, h, r) {
      c.beginPath();
      c.moveTo(x + r, y);
      c.arcTo(x + w, y, x + w, y + h, r);
      c.arcTo(x + w, y + h, x, y + h, r);
      c.arcTo(x, y + h, x, y, r);
      c.arcTo(x, y, x + w, y, r);
      c.closePath();
    }

    function render(t) {
      drawBackground(t);

      // Transform into logical arena world with screen-shake
      c.save();
      const sx = state.shake > 0 ? (Math.random() - 0.5) * state.shake * 1.4 : 0;
      const sy = state.shake > 0 ? (Math.random() - 0.5) * state.shake * 1.4 : 0;
      c.translate(vp.ox + sx, vp.oy + sy);
      c.scale(vp.scale, vp.scale);

      // Draw falling cars behind the deck if they already dropped well below
      for (const car of state.cars) {
        if (!car.alive && car.fallT > 0.14) drawCar(car, t);
      }

      // Draw falling debris behind/around edge
      for (const d of state.debris) {
        c.save();
        c.globalAlpha = clamp(d.life / d.maxLife, 0, 1);
        c.translate(d.x, d.y);
        c.rotate(d.rot);
        c.fillStyle = d.color;
        c.fillRect(-d.w / 2, -d.h / 2, d.w, d.h);
        c.restore();
      }

      drawArena(t);

      // Impact shockwave rings
      for (const r of state.rings) {
        c.save();
        c.globalAlpha = clamp(r.life / r.maxLife, 0, 1);
        c.strokeStyle = r.color;
        c.lineWidth = r.width * (r.life / r.maxLife);
        c.beginPath();
        c.arc(r.x, r.y, r.r, 0, Math.PI * 2);
        c.stroke();
        c.restore();
      }

      // Draw alive cars (and just-tipping cars) on top of deck
      for (const car of state.cars) {
        if (car.alive || car.fallT <= 0.14) drawCar(car, t);
      }

      // Sparks & particles
      for (const p of state.particles) {
        c.save();
        c.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        c.fillStyle = p.color;
        c.beginPath();
        c.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }

      // Floating callouts
      for (const co of state.callouts) {
        c.save();
        c.globalAlpha = clamp((co.life / co.maxLife) * 1.3, 0, 1);
        c.font = `900 ${co.size}px system-ui, sans-serif`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.lineWidth = 4;
        c.strokeStyle = PAL.ink;
        c.strokeText(co.text, co.x, co.y);
        c.fillStyle = co.color;
        c.fillText(co.text, co.x, co.y);
        c.restore();
      }

      c.restore();

      drawHUD(t);
    }

    // ==================== INPUT & LIFECYCLE ====================

    const preventCodes = new Set([
      'Space',
      'ArrowUp',
      'ArrowDown',
      'ArrowLeft',
      'ArrowRight',
    ]);

    ctx.onKey((e) => {
      if (preventCodes.has(e.code)) e.preventDefault();
      held.add(e.code);

      if (e.repeat) return;

      if (state.phase === 'matchover' && state.matchOverLock <= 0) {
        if (e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter') {
          ctx.audio.sfx('click', 'retro');
          resetMatch();
          return;
        }
      }

      if (e.code === 'Space') {
        triggerTurbo(0);
      } else if (e.code === 'Enter' || e.code === 'NumpadEnter') {
        triggerTurbo(1);
      }
    }, 'keydown');

    ctx.onKey((e) => {
      held.delete(e.code);
    }, 'keyup');

    const onBlur = () => held.clear();
    window.addEventListener('blur', onBlur);
    ctx.addCleanup(() => window.removeEventListener('blur', onBlur));

    const getCanvasPos = (e) => {
      const rect = view.canvas.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    };

    const onPointerMove = (e) => {
      if (state.phase !== 'matchover') {
        hoverRematch = false;
        view.canvas.style.cursor = 'default';
        return;
      }
      const p = getCanvasPos(e);
      hoverRematch =
        p.x >= rematchRect.x &&
        p.x <= rematchRect.x + rematchRect.w &&
        p.y >= rematchRect.y &&
        p.y <= rematchRect.y + rematchRect.h;
      view.canvas.style.cursor = hoverRematch ? 'pointer' : 'default';
    };

    const onPointerDown = (e) => {
      if (state.phase !== 'matchover' || state.matchOverLock > 0) return;
      const p = getCanvasPos(e);
      if (
        p.x >= rematchRect.x &&
        p.x <= rematchRect.x + rematchRect.w &&
        p.y >= rematchRect.y &&
        p.y <= rematchRect.y + rematchRect.h
      ) {
        ctx.audio.sfx('click', 'retro');
        resetMatch();
      }
    };

    view.canvas.addEventListener('pointermove', onPointerMove);
    view.canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => {
      view.canvas.removeEventListener('pointermove', onPointerMove);
      view.canvas.removeEventListener('pointerdown', onPointerDown);
    });

    ctx.onResize(() => {
      const s = view.resize();
      W = s.w;
      H = s.h;
      updateViewport();
    });

    updateViewport();
    resetMatch();

    ctx.raf((dt, t) => {
      updatePhysics(dt);
      render(t);
    });

    return {
      destroy() {},
      restart() {
        resetMatch();
      },
    };
  },
};
