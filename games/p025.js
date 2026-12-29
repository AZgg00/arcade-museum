// p025 - 双人复古双翼空战 (2P Biplane Dogfight)
// Visual Style: 泛黄航空蓝图手稿 (纸艺与印刷 / Vintage Yellowed Aviation Blueprint Manuscript)
// Palette: ['#efe4cb', '#b91c1c', '#1e3a8a']

export default {
  id: 'p025',
  mount(container, ctx) {
    const { clamp, lerp, dist, createHiDPICanvas, createSeededRng } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;

    const PAL = {
      paper: '#efe4cb',
      paperLight: '#f7f0de',
      paperDark: '#decba3',
      paperEdge: '#c8b083',
      red: '#b91c1c',
      redBright: '#dc2626',
      redDark: '#7f1d1d',
      redSoft: 'rgba(185, 28, 28, 0.16)',
      blue: '#1e3a8a',
      blueBright: '#2563eb',
      blueDark: '#172554',
      blueSoft: 'rgba(30, 58, 138, 0.16)',
      ink: '#292018',
      inkMid: '#5c4b37',
      inkFaint: 'rgba(41, 32, 24, 0.16)',
      gridFine: 'rgba(30, 58, 138, 0.085)',
      gridMajor: 'rgba(30, 58, 138, 0.17)',
      brass: '#b45309',
      gold: '#d97706',
      smoke: '#4b4237',
      cloudFill: '#faf4e6',
      cloudShade: '#e3d5b7',
    };

    const TARGET_KILLS = 5;
    const MAX_HP = 3;
    const GROUND_RATIO = 0.875;
    const CEIL_Y = 74;

    const heldKeys = new Set();
    let paperPattern = null;
    let rematchRect = { x: 0, y: 0, w: 0, h: 0 };

    function buildPaperGrain() {
      const oc = document.createElement('canvas');
      oc.width = 96;
      oc.height = 96;
      const g = oc.getContext('2d');
      const rng = createSeededRng(191704);
      g.fillStyle = PAL.paper;
      g.fillRect(0, 0, 96, 96);
      for (let i = 0; i < 650; i++) {
        const x = rng() * 96;
        const y = rng() * 96;
        g.fillStyle = rng() > 0.5 ? 'rgba(92, 75, 55, 0.055)' : 'rgba(255, 250, 238, 0.09)';
        g.fillRect(x, y, 1 + (rng() > 0.7 ? 1 : 0), 1);
      }
      // Subtle paper fiber strokes
      g.strokeStyle = 'rgba(139, 108, 66, 0.05)';
      g.lineWidth = 0.7;
      for (let i = 0; i < 14; i++) {
        const x = rng() * 96;
        const y = rng() * 96;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + (rng() - 0.5) * 14, y + (rng() - 0.5) * 6);
        g.stroke();
      }
      paperPattern = c.createPattern(oc, 'repeat');
    }

    function groundYAt(x) {
      const base = H * GROUND_RATIO;
      const n = x / Math.max(W, 600);
      return base - Math.sin(n * Math.PI * 2 + 0.6) * 14 - Math.cos(n * Math.PI * 5) * 6;
    }

    function wrapAngle(a) {
      while (a > Math.PI) a -= Math.PI * 2;
      while (a < -Math.PI) a += Math.PI * 2;
      return a;
    }

    function createClouds() {
      const rng = createSeededRng(1337);
      const list = [];
      const count = 5;
      for (let i = 0; i < count; i++) {
        const cx = (W / count) * (i + 0.5) + (rng() - 0.5) * 60;
        const cy = H * (0.24 + (i % 3) * 0.16) + (rng() - 0.5) * 28;
        const r = clamp(Math.min(W, H) * (0.075 + rng() * 0.032), 42, 74);
        const puffs = [];
        for (let k = 0; k < 5; k++) {
          const ang = (k / 5) * Math.PI * 2 + rng() * 0.4;
          puffs.push({
            ox: Math.cos(ang) * r * (0.42 + rng() * 0.28),
            oy: Math.sin(ang) * r * (0.22 + rng() * 0.16) - (k === 1 ? r * 0.18 : 0),
            pr: r * (0.46 + rng() * 0.25),
          });
        }
        list.push({
          x: cx,
          y: cy,
          r,
          vx: (i % 2 === 0 ? 1 : -1) * (8 + rng() * 8),
          puffs,
        });
      }
      return list;
    }

    function makePlane(id, startX, startY, startAngle, name, color, bright, dark) {
      return {
        id,
        name,
        color,
        bright,
        dark,
        x: startX,
        y: startY,
        vx: Math.cos(startAngle) * 190,
        vy: Math.sin(startAngle) * 190,
        angle: startAngle,
        speed: 195,
        hp: MAX_HP,
        kills: 0,
        tailCrits: 0,
        shotsFired: 0,
        shotsHit: 0,
        alive: true,
        stalled: false,
        boostFuel: 100,
        boosting: false,
        gunHeat: 0,
        overheated: false,
        fireCd: 0,
        invuln: 0,
        inCloud: 0, // 0..1 shroud amount
        hitFlash: 0,
        propPhase: 0,
        scarfPhase: 0,
        trail: [],
      };
    }

    let state = null;

    function spawnSortiePositions() {
      const p1 = state.p1;
      const p2 = state.p2;
      const yMid = clamp(H * 0.44, CEIL_Y + 70, H * GROUND_RATIO - 110);
      const resetOne = (p, x, ang) => {
        p.x = x;
        p.y = yMid;
        p.angle = ang;
        p.speed = 205;
        p.vx = Math.cos(ang) * p.speed;
        p.vy = Math.sin(ang) * p.speed;
        p.hp = MAX_HP;
        p.alive = true;
        p.stalled = false;
        p.boostFuel = 100;
        p.boosting = false;
        p.gunHeat = 0;
        p.overheated = false;
        p.fireCd = 0;
        p.invuln = 1.25;
        p.inCloud = 0;
        p.hitFlash = 0;
        p.trail = [];
      };
      resetOne(p1, W * 0.18, -0.06);
      resetOne(p2, W * 0.82, Math.PI + 0.06);
    }

    function resetMatch() {
      const yMid = clamp(H * 0.44, 150, H * 0.65);
      state = {
        phase: 'intro', // 'intro' | 'fight' | 'roundend' | 'matchover'
        round: 1,
        time: 0,
        phaseTimer: 1.05,
        hitStop: 0,
        shake: 0,
        banner: '准备起飞 · SCRAMBLE!',
        bannerSub: '先击落对手 5 次成为王牌飞行员',
        winner: null,
        p1: makePlane(1, W * 0.18, yMid, -0.06, 'P1 红男爵', PAL.red, PAL.redBright, PAL.redDark),
        p2: makePlane(2, W * 0.82, yMid, Math.PI + 0.06, 'P2 蓝王牌', PAL.blue, PAL.blueBright, PAL.blueDark),
        bullets: [],
        particles: [],
        debris: [],
        chutes: [],
        callouts: [],
        clouds: createClouds(),
        balloon: null,
        balloonTimer: 7.5,
      };
      spawnSortiePositions();
      ctx.reportState('playing');
      syncHud();
    }

    function syncHud() {
      if (!state) return;
      const { p1, p2 } = state;
      ctx.reportScore(Math.max(p1.kills, p2.kills));
      ctx.setHudInfo(`P1 红男爵 ${p1.kills} : ${p2.kills} P2 蓝王牌 · 先胜 ${TARGET_KILLS} 击落`);
    }

    // ---- Audio Helpers ----
    function playGunSfx(isP1) {
      ctx.audio.playNoise(0.045, 0.22, 1100, 4800);
      ctx.audio.playTone(isP1 ? 185 : 210, 0.055, 'sawtooth', 0.18, 72);
    }

    function playHitSfx(isTailCrit) {
      if (isTailCrit) {
        ctx.audio.playNoise(0.11, 0.34, 600, 5200);
        ctx.audio.playTone(540, 0.12, 'triangle', 0.28, 220);
        ctx.audio.playTone(880, 0.08, 'sine', 0.18, 1240);
      } else {
        ctx.audio.playNoise(0.08, 0.28, 500, 3800);
        ctx.audio.playTone(290, 0.08, 'square', 0.16, 115);
      }
    }

    function playCrashSfx() {
      ctx.audio.sfx('explosion');
      ctx.audio.playTone(95, 0.35, 'sawtooth', 0.25, 36);
    }

    function playRepairSfx() {
      ctx.audio.sfx('score', 'wood');
    }

    // ---- Effects ----
    function addCallout(x, y, text, color, scale = 1) {
      state.callouts.push({ x, y, text, color, scale, life: 1.05, maxLife: 1.05, vy: -34 });
    }

    function spawnSparks(x, y, color, count = 12, speed = 160) {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = speed * (0.35 + Math.random() * 0.85);
        state.particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          r: 1.8 + Math.random() * 2.8,
          color,
          life: 0.25 + Math.random() * 0.32,
          maxLife: 0.57,
          kind: 'spark',
        });
      }
    }

    function spawnSmoke(x, y, dark = false, r = 5) {
      state.particles.push({
        x: x + (Math.random() - 0.5) * 5,
        y: y + (Math.random() - 0.5) * 5,
        vx: (Math.random() - 0.5) * 18,
        vy: -12 - Math.random() * 14,
        r,
        color: dark ? '#3b332b' : 'rgba(247, 240, 222, 0.85)',
        life: dark ? 0.65 : 0.48,
        maxLife: dark ? 0.65 : 0.48,
        kind: dark ? 'darksmoke' : 'smoke',
      });
    }

    function explodePlane(plane) {
      playCrashSfx();
      state.shake = Math.max(state.shake, 14);
      state.hitStop = 0.085;
      spawnSparks(plane.x, plane.y, plane.bright, 26, 240);
      spawnSparks(plane.x, plane.y, PAL.gold, 18, 190);
      spawnSparks(plane.x, plane.y, PAL.ink, 12, 130);
      for (let i = 0; i < 12; i++) {
        spawnSmoke(plane.x + (Math.random() - 0.5) * 18, plane.y + (Math.random() - 0.5) * 18, true, 7 + Math.random() * 7);
      }
      // Blueprint wood/wing debris
      for (let i = 0; i < 8; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 70 + Math.random() * 150;
        state.debris.push({
          x: plane.x,
          y: plane.y,
          vx: Math.cos(ang) * spd + plane.vx * 0.25,
          vy: Math.sin(ang) * spd - 45,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 11,
          w: 7 + Math.random() * 10,
          h: 2.5 + Math.random() * 3,
          color: i % 2 === 0 ? plane.color : PAL.paperDark,
          life: 1.6,
        });
      }
      // Ejected pilot parachute!
      state.chutes.push({
        x: plane.x,
        y: Math.min(plane.y - 8, groundYAt(plane.x) - 36),
        vx: plane.vx * 0.14,
        vy: -55,
        color: plane.color,
        phase: Math.random() * Math.PI * 2,
        life: 3.4,
      });
    }

    function fireGun(plane) {
      if (!plane.alive || plane.overheated || plane.fireCd > 0) return;
      plane.fireCd = 0.135;
      plane.gunHeat = Math.min(100, plane.gunHeat + 14.5);
      if (plane.gunHeat >= 100) {
        plane.overheated = true;
        addCallout(plane.x, plane.y - 24, '机枪过热!', PAL.brass, 0.85);
        ctx.audio.playTone(220, 0.16, 'sawtooth', 0.14, 120);
      }
      plane.shotsFired++;
      const noseX = plane.x + Math.cos(plane.angle) * 20;
      const noseY = plane.y + Math.sin(plane.angle) * 20;
      const bSpeed = Math.max(460, plane.speed + 320);
      state.bullets.push({
        owner: plane.id,
        x: noseX,
        y: noseY,
        px: noseX,
        py: noseY,
        vx: Math.cos(plane.angle) * bSpeed,
        vy: Math.sin(plane.angle) * bSpeed,
        color: plane.color,
        life: 1.25,
      });
      // Slight recoil + muzzle spark + brass shell casing
      plane.speed = Math.max(70, plane.speed - 6);
      spawnSparks(noseX, noseY, PAL.gold, 4, 95);
      playGunSfx(plane.id === 1);
    }

    function awardKill(killer, victim, reason) {
      if (!victim.alive) return;
      victim.alive = false;
      explodePlane(victim);
      killer.kills++;
      syncHud();

      if (killer.kills >= TARGET_KILLS) {
        state.phase = 'matchover';
        state.winner = killer;
        state.banner = `${killer.name} 荣膺天空王牌!`;
        state.bannerSub = `最终战绩 ${state.p1.kills} : ${state.p2.kills}`;
        ctx.reportState('won');
        ctx.audio.sfx('win', 'wood');
      } else {
        state.phase = 'roundend';
        state.phaseTimer = 1.65;
        state.banner = reason || `${killer.name} 击落得分!`;
        state.bannerSub = `当前比分  ${state.p1.kills} : ${state.p2.kills}  ·  下一架次即将起飞`;
        ctx.audio.sfx('bell');
      }
    }

    function updatePlane(plane, enemy, dt, ctrl) {
      if (!plane.alive) return;

      plane.propPhase += dt * (plane.stalled ? 14 : plane.boosting ? 56 : 36);
      plane.scarfPhase += dt * (10 + plane.speed * 0.04);
      if (plane.invuln > 0) plane.invuln = Math.max(0, plane.invuln - dt);
      if (plane.hitFlash > 0) plane.hitFlash = Math.max(0, plane.hitFlash - dt * 4);
      if (plane.fireCd > 0) plane.fireCd = Math.max(0, plane.fireCd - dt);

      // Check cloud cover (clouds cool guns faster and shroud plane!)
      let insideCloud = false;
      for (const cl of state.clouds) {
        if (dist(plane.x, plane.y, cl.x, cl.y) < cl.r * 0.92) {
          insideCloud = true;
          break;
        }
      }
      plane.inCloud = lerp(plane.inCloud, insideCloud ? 1 : 0, clamp(dt * 7, 0, 1));

      // Gun cooling
      const coolRate = (plane.overheated ? 26 : 36) * (insideCloud ? 1.55 : 1);
      plane.gunHeat = Math.max(0, plane.gunHeat - coolRate * dt);
      if (plane.overheated && plane.gunHeat <= 22) plane.overheated = false;

      // Steering
      const turnInput = (ctrl.right ? 1 : 0) - (ctrl.left ? 1 : 0);
      const turnRate = plane.stalled ? 2.65 : clamp(3.85 - (plane.speed - 170) * 0.0045, 2.75, 4.1);
      plane.angle = wrapAngle(plane.angle + turnInput * turnRate * dt);

      // Boost / throttle
      const wantsBoost = ctrl.boost && plane.boostFuel > 4;
      plane.boosting = wantsBoost;
      if (wantsBoost) {
        plane.boostFuel = Math.max(0, plane.boostFuel - 34 * dt);
      } else {
        // Diving recharges boost faster!
        const diveBonus = Math.max(0, Math.sin(plane.angle)) * 18;
        plane.boostFuel = Math.min(100, plane.boostFuel + (20 + diveBonus) * dt);
      }

      // Gravity & dive/climb airspeed physics
      const sinA = Math.sin(plane.angle); // +1 straight down, -1 straight up
      const thrust = wantsBoost ? 245 : 122;
      const drag = plane.speed * 0.62;
      const gravityAccel = sinA * 215; // dive speeds up, climb slows down!
      plane.speed += (thrust + gravityAccel - drag) * dt;
      plane.speed = clamp(plane.speed, 62, wantsBoost ? 345 : 295);

      // Stall threshold (high climb or ceiling thin air)
      const nearCeiling = plane.y < CEIL_Y + 26 && sinA < -0.15;
      if (plane.speed < 105 || nearCeiling) {
        plane.stalled = true;
      } else if (plane.speed > 132 && plane.y > CEIL_Y + 34) {
        plane.stalled = false;
      }

      if (plane.stalled) {
        // Gravity naturally pulls nose downward into a sleek stall-turn recovery!
        const downDiff = wrapAngle(Math.PI * 0.5 - plane.angle);
        plane.angle = wrapAngle(plane.angle + clamp(downDiff, -1, 1) * 2.15 * dt);
      }

      const gravitySink = plane.stalled ? 92 : 24;
      plane.vx = Math.cos(plane.angle) * plane.speed;
      plane.vy = Math.sin(plane.angle) * plane.speed + gravitySink;

      plane.x += plane.vx * dt;
      plane.y += plane.vy * dt;

      // Seamless horizontal screen wrap
      if (plane.x < -18) {
        plane.x = W + 18;
        plane.trail = [];
      } else if (plane.x > W + 18) {
        plane.x = -18;
        plane.trail = [];
      }

      // Soft upper ceiling
      if (plane.y < CEIL_Y) {
        plane.y = CEIL_Y;
        plane.speed = Math.min(plane.speed, 102);
        plane.stalled = true;
      }

      // Wingtip / contrail history
      plane.trail.push({ x: plane.x, y: plane.y, boost: plane.boosting, stall: plane.stalled });
      if (plane.trail.length > 26) plane.trail.shift();

      // Progressive damage & boost smoke
      if (plane.hp === 1 && Math.random() < dt * 22) {
        spawnSmoke(plane.x - Math.cos(plane.angle) * 10, plane.y - Math.sin(plane.angle) * 10, true, 5.5);
      } else if (plane.hp === 2 && Math.random() < dt * 10) {
        spawnSmoke(plane.x - Math.cos(plane.angle) * 10, plane.y - Math.sin(plane.angle) * 10, false, 4);
      } else if (plane.boosting && Math.random() < dt * 20) {
        spawnSmoke(plane.x - Math.cos(plane.angle) * 16, plane.y - Math.sin(plane.angle) * 16, false, 3.2);
      }

      // Ground crash check
      const gy = groundYAt(plane.x);
      if (plane.y >= gy - 9) {
        plane.y = gy - 9;
        addCallout(plane.x, plane.y - 28, '坠机!', plane.color, 1.15);
        awardKill(enemy, plane, `${plane.name} 坠地失事 · ${enemy.name} 得分!`);
        return;
      }

      // Machine gun firing (tap or hold)
      if (ctrl.fire) {
        fireGun(plane);
      }
    }

    function update(dt) {
      state.time += dt;
      if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 36);

      // Drift clouds continuously
      for (const cl of state.clouds) {
        cl.x += cl.vx * dt;
        if (cl.x < -cl.r * 1.5) cl.x = W + cl.r * 1.5;
        if (cl.x > W + cl.r * 1.5) cl.x = -cl.r * 1.5;
      }

      if (state.hitStop > 0) {
        state.hitStop -= dt;
        return;
      }

      // Update particles, debris, parachutes, callouts
      for (let i = state.particles.length - 1; i >= 0; i--) {
        const p = state.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.kind === 'spark') p.vy += 120 * dt;
        else p.r += 10 * dt;
        p.life -= dt;
        if (p.life <= 0) state.particles.splice(i, 1);
      }
      for (let i = state.debris.length - 1; i >= 0; i--) {
        const d = state.debris[i];
        d.vy += 260 * dt;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.rot += d.vrot * dt;
        d.life -= dt;
        if (d.life <= 0 || d.y > groundYAt(d.x)) state.debris.splice(i, 1);
      }
      for (let i = state.chutes.length - 1; i >= 0; i--) {
        const ch = state.chutes[i];
        ch.phase += dt * 3.2;
        ch.vy = lerp(ch.vy, 38, clamp(dt * 3.5, 0, 1));
        ch.x += (ch.vx + Math.sin(ch.phase) * 18) * dt;
        ch.y += ch.vy * dt;
        ch.life -= dt;
        if (ch.life <= 0 || ch.y >= groundYAt(ch.x) - 6) state.chutes.splice(i, 1);
      }
      for (let i = state.callouts.length - 1; i >= 0; i--) {
        const co = state.callouts[i];
        co.y += co.vy * dt;
        co.vy *= 0.94;
        co.life -= dt;
        if (co.life <= 0) state.callouts.splice(i, 1);
      }

      if (state.phase === 'intro') {
        state.phaseTimer -= dt;
        if (state.phaseTimer <= 0) {
          state.phase = 'fight';
          state.banner = '';
          ctx.audio.sfx('bell');
        }
        return;
      }

      if (state.phase === 'roundend') {
        state.phaseTimer -= dt;
        if (state.phaseTimer <= 0) {
          state.round++;
          state.phase = 'intro';
          state.phaseTimer = 0.85;
          state.bullets = [];
          state.banner = `第 ${state.round} 架次 · SORTIE ${state.round}`;
          state.bannerSub = '俯冲提速 · 云层隐蔽 · 绕后咬尾暴击';
          spawnSortiePositions();
        }
        return;
      }

      if (state.phase === 'matchover') return;

      // Observation repair balloon spawning
      if (!state.balloon) {
        state.balloonTimer -= dt;
        if (state.balloonTimer <= 0) {
          const fromLeft = Math.random() > 0.5;
          state.balloon = {
            x: fromLeft ? -26 : W + 26,
            y: clamp(H * (0.34 + Math.random() * 0.25), CEIL_Y + 60, H * GROUND_RATIO - 120),
            vx: fromLeft ? 28 : -28,
            bob: Math.random() * Math.PI * 2,
            r: 19,
          };
        }
      } else {
        const b = state.balloon;
        b.bob += dt * 2.2;
        b.x += b.vx * dt;
        b.y += Math.sin(b.bob) * 9 * dt;
        if (b.x < -50 || b.x > W + 50) {
          state.balloon = null;
          state.balloonTimer = 9 + Math.random() * 5;
        }
      }

      // Update planes simultaneously
      const p1 = state.p1;
      const p2 = state.p2;
      updatePlane(p1, p2, dt, {
        left: heldKeys.has('KeyA'),
        right: heldKeys.has('KeyD'),
        boost: heldKeys.has('KeyW'),
        fire: heldKeys.has('KeyF'),
      });
      if (state.phase !== 'fight') return;

      updatePlane(p2, p1, dt, {
        left: heldKeys.has('ArrowLeft'),
        right: heldKeys.has('ArrowRight'),
        boost: heldKeys.has('ArrowUp'),
        fire: heldKeys.has('Enter') || heldKeys.has('NumpadEnter'),
      });
      if (state.phase !== 'fight') return;

      // Mid-air plane-to-plane collision (high-speed ram/glancing bounce)
      if (p1.alive && p2.alive && p1.invuln <= 0 && p2.invuln <= 0) {
        const d = dist(p1.x, p1.y, p2.x, p2.y);
        if (d < 26) {
          // Bounce apart & spark
          const nx = (p1.x - p2.x) / (d || 1);
          const ny = (p1.y - p2.y) / (d || 1);
          p1.x += nx * 14;
          p1.y += ny * 14;
          p2.x -= nx * 14;
          p2.y -= ny * 14;
          p1.invuln = 0.45;
          p2.invuln = 0.45;
          state.shake = Math.max(state.shake, 9);
          spawnSparks((p1.x + p2.x) * 0.5, (p1.y + p2.y) * 0.5, PAL.gold, 16, 170);
          addCallout((p1.x + p2.x) * 0.5, (p1.y + p2.y) * 0.5 - 18, '擦翼碰撞!', PAL.ink, 0.95);
          ctx.audio.sfx('hit', 'wood');
        }
      }

      // Update bullets & hit detection
      for (let i = state.bullets.length - 1; i >= 0; i--) {
        const b = state.bullets[i];
        b.px = b.x;
        b.py = b.y;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.life -= dt;

        // Horizontal wrap for bullets too
        if (b.x < -10) { b.x = W + 10; b.px = b.x; }
        else if (b.x > W + 10) { b.x = -10; b.px = b.x; }

        if (b.life <= 0 || b.y < CEIL_Y - 20 || b.y >= groundYAt(b.x)) {
          if (b.y >= groundYAt(b.x)) spawnSparks(b.x, groundYAt(b.x), PAL.inkMid, 4, 65);
          state.bullets.splice(i, 1);
          continue;
        }

        // Balloon bonus check
        if (state.balloon && dist(b.x, b.y, state.balloon.x, state.balloon.y) < state.balloon.r + 5) {
          const shooter = b.owner === 1 ? p1 : p2;
          const bx = state.balloon.x;
          const by = state.balloon.y;
          state.balloon = null;
          state.balloonTimer = 11 + Math.random() * 5;
          spawnSparks(bx, by, PAL.gold, 18, 150);
          spawnSparks(bx, by, shooter.bright, 10, 120);
          playRepairSfx();
          if (shooter.hp < MAX_HP) {
            shooter.hp = Math.min(MAX_HP, shooter.hp + 1);
            addCallout(bx, by - 14, '补给修复 +1 HP!', shooter.color, 1.05);
          } else {
            shooter.boostFuel = 100;
            shooter.gunHeat = 0;
            shooter.overheated = false;
            addCallout(bx, by - 14, '满油冷却!', shooter.color, 1.0);
          }
          state.bullets.splice(i, 1);
          continue;
        }

        // Enemy hit check
        const shooter = b.owner === 1 ? p1 : p2;
        const target = b.owner === 1 ? p2 : p1;
        if (target.alive && target.invuln <= 0 && dist(b.x, b.y, target.x, target.y) < 19) {
          shooter.shotsHit++;
          state.bullets.splice(i, 1);

          // Check tail-shot angle (bullet velocity aligned with target heading = hitting from behind!)
          const bAng = Math.atan2(b.vy, b.vx);
          const alignDiff = Math.abs(wrapAngle(bAng - target.angle));
          const isTailCrit = alignDiff < 0.92; // ~53 deg rear cone
          const dmg = isTailCrit && target.hp > 1 ? 2 : 1;

          target.hp = Math.max(0, target.hp - dmg);
          target.hitFlash = 1;
          state.shake = Math.max(state.shake, isTailCrit ? 9.5 : 5.5);
          state.hitStop = isTailCrit ? 0.055 : 0.028;
          playHitSfx(isTailCrit);
          spawnSparks(b.x, b.y, shooter.bright, isTailCrit ? 18 : 10, isTailCrit ? 195 : 135);

          if (isTailCrit) {
            shooter.tailCrits++;
            addCallout(target.x, target.y - 24, '咬尾暴击! ×2', shooter.color, 1.15);
          } else {
            addCallout(target.x, target.y - 20, '命中!', shooter.color, 0.9);
          }

          if (target.hp <= 0) {
            awardKill(shooter, target, isTailCrit ? `${shooter.name} 完美咬尾击落!` : `${shooter.name} 击落对手!`);
            return;
          }
        }
      }
    }

    // ---- Rendering (Vintage Yellowed Aviation Blueprint Manuscript) ----
    function drawRoundRect(x, y, w, h, r) {
      c.beginPath();
      c.roundRect(x, y, w, h, r);
    }

    function drawAviationBlueprintBackdrop() {
      // Aged vellum base
      if (paperPattern) {
        c.fillStyle = paperPattern;
        c.fillRect(0, 0, W, H);
      } else {
        c.fillStyle = PAL.paper;
        c.fillRect(0, 0, W, H);
      }

      // Warm parchment edge vignette
      const vig = c.createRadialGradient(W * 0.5, H * 0.48, Math.min(W, H) * 0.25, W * 0.5, H * 0.5, Math.max(W, H) * 0.72);
      vig.addColorStop(0, 'rgba(255, 251, 240, 0.22)');
      vig.addColorStop(0.7, 'rgba(222, 203, 163, 0.08)');
      vig.addColorStop(1, 'rgba(138, 108, 64, 0.26)');
      c.fillStyle = vig;
      c.fillRect(0, 0, W, H);

      // Drafting blueprint grid (Prussian blue ink on yellowed vellum)
      const step = 28;
      c.strokeStyle = PAL.gridFine;
      c.lineWidth = 1;
      c.beginPath();
      for (let x = 0; x <= W; x += step) { c.moveTo(x, 0); c.lineTo(x, H); }
      for (let y = 0; y <= H; y += step) { c.moveTo(0, y); c.lineTo(W, y); }
      c.stroke();

      c.strokeStyle = PAL.gridMajor;
      c.beginPath();
      for (let x = 0; x <= W; x += step * 4) { c.moveTo(x, 0); c.lineTo(x, H); }
      for (let y = 0; y <= H; y += step * 4) { c.moveTo(0, y); c.lineTo(W, y); }
      c.stroke();

      // Subtle architectural fold crease down center
      c.strokeStyle = 'rgba(92, 75, 55, 0.12)';
      c.lineWidth = 1.2;
      c.setLineDash([8, 6]);
      c.beginPath();
      c.moveTo(W * 0.5, 62);
      c.lineTo(W * 0.5, H * GROUND_RATIO);
      c.stroke();
      c.setLineDash([]);

      // Drafting compass rose & protractor arc watermark in sky center
      const cx = W * 0.5;
      const cy = H * 0.45;
      const rad = Math.min(W, H) * 0.24;
      c.save();
      c.strokeStyle = 'rgba(30, 58, 138, 0.12)';
      c.lineWidth = 1.1;
      c.beginPath();
      c.arc(cx, cy, rad, 0, Math.PI * 2);
      c.stroke();
      c.beginPath();
      c.arc(cx, cy, rad * 0.88, 0, Math.PI * 2);
      c.stroke();
      // Degree ticks
      for (let deg = 0; deg < 360; deg += 15) {
        const a = (deg * Math.PI) / 180;
        const inner = deg % 45 === 0 ? rad * 0.82 : rad * 0.91;
        c.beginPath();
        c.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
        c.lineTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
        c.stroke();
      }
      // Faint aviation spec watermark
      c.fillStyle = 'rgba(30, 58, 138, 0.14)';
      c.font = '600 10px "Courier New", monospace';
      c.textAlign = 'center';
      c.fillText('FIG. 133 — AERO DOGFIGHT ELEVATION · SCALE 1:240', cx, cy - rad - 8);
      c.restore();

      // Ceiling thin-air dashed blueprint line
      c.save();
      c.strokeStyle = 'rgba(185, 28, 28, 0.26)';
      c.lineWidth = 1.2;
      c.setLineDash([6, 6]);
      c.beginPath();
      c.moveTo(22, CEIL_Y);
      c.lineTo(W - 22, CEIL_Y);
      c.stroke();
      c.setLineDash([]);
      c.fillStyle = 'rgba(185, 28, 28, 0.45)';
      c.font = '600 10px "Courier New", monospace';
      c.textAlign = 'left';
      c.fillText('ALT MAX 3200M · STALL ZONE', 28, CEIL_Y + 12);
      c.restore();

      // Left & right margin altitude ruler ticks
      c.save();
      c.strokeStyle = 'rgba(41, 32, 24, 0.25)';
      c.fillStyle = 'rgba(41, 32, 24, 0.35)';
      c.font = '9px "Courier New", monospace';
      for (let y = CEIL_Y + 30; y < H * GROUND_RATIO - 20; y += 56) {
        c.beginPath();
        c.moveTo(8, y);
        c.lineTo(18, y);
        c.moveTo(W - 18, y);
        c.lineTo(W - 8, y);
        c.stroke();
        const alt = Math.round(((H * GROUND_RATIO - y) / (H * GROUND_RATIO - CEIL_Y)) * 3000);
        c.textAlign = 'left';
        c.fillText(`${alt}m`, 21, y + 3);
      }
      c.restore();

      // Outer drafting border frame
      c.strokeStyle = 'rgba(41, 32, 24, 0.32)';
      c.lineWidth = 1.5;
      c.strokeRect(8, 8, W - 16, H - 16);
    }

    function drawTerrain() {
      // Distant sketched mountain ridge
      c.save();
      c.fillStyle = 'rgba(166, 141, 99, 0.22)';
      c.beginPath();
      c.moveTo(0, H);
      for (let x = 0; x <= W; x += 24) {
        const y = H * GROUND_RATIO - 22 - Math.sin(x * 0.008 + 1.2) * 26 - Math.cos(x * 0.019) * 11;
        c.lineTo(x, y);
      }
      c.lineTo(W, H);
      c.closePath();
      c.fill();

      // Main airfield rolling terrain with cross-hatch pen shading
      c.beginPath();
      c.moveTo(0, H);
      for (let x = 0; x <= W; x += 14) {
        c.lineTo(x, groundYAt(x));
      }
      c.lineTo(W, H);
      c.closePath();
      c.fillStyle = PAL.paperDark;
      c.fill();
      c.strokeStyle = PAL.ink;
      c.lineWidth = 2;
      c.stroke();

      // Hand-inked hatch lines inside ground
      c.save();
      c.clip();
      c.strokeStyle = 'rgba(41, 32, 24, 0.14)';
      c.lineWidth = 1;
      for (let x = -H; x < W + H; x += 14) {
        c.beginPath();
        c.moveTo(x, H * GROUND_RATIO - 26);
        c.lineTo(x + 90, H);
        c.stroke();
      }
      c.restore();

      // Miniature vintage hangars & windsock on airfield
      const drawHangar = (hx, flagColor) => {
        const hy = groundYAt(hx);
        c.save();
        c.translate(hx, hy);
        c.fillStyle = PAL.paperLight;
        c.strokeStyle = PAL.ink;
        c.lineWidth = 1.4;
        c.beginPath();
        c.arc(0, 0, 18, Math.PI, 0);
        c.lineTo(18, 4);
        c.lineTo(-18, 4);
        c.closePath();
        c.fill();
        c.stroke();
        // Hangar dark doorway
        c.fillStyle = PAL.ink;
        c.fillRect(-7, -8, 14, 12);
        // Flagpole & fluttering pennant
        c.beginPath();
        c.moveTo(22, 2);
        c.lineTo(22, -22);
        c.stroke();
        c.fillStyle = flagColor;
        const flutter = Math.sin(state.time * 7 + hx) * 2.5;
        c.beginPath();
        c.moveTo(22, -22);
        c.lineTo(35, -18 + flutter);
        c.lineTo(22, -14);
        c.closePath();
        c.fill();
        c.restore();
      };
      drawHangar(W * 0.16, PAL.red);
      drawHangar(W * 0.84, PAL.blue);

      // Center windmill silhouette
      const wx = W * 0.5;
      const wy = groundYAt(wx);
      c.save();
      c.translate(wx, wy);
      c.fillStyle = PAL.paperLight;
      c.strokeStyle = PAL.ink;
      c.lineWidth = 1.4;
      c.beginPath();
      c.moveTo(-7, 2);
      c.lineTo(-4, -22);
      c.lineTo(4, -22);
      c.lineTo(7, 2);
      c.closePath();
      c.fill();
      c.stroke();
      c.translate(0, -19);
      c.rotate(state.time * 0.9);
      for (let k = 0; k < 4; k++) {
        c.rotate(Math.PI * 0.5);
        c.beginPath();
        c.moveTo(0, 0);
        c.lineTo(0, -14);
        c.stroke();
        c.strokeRect(0, -13, 4, 9);
      }
      c.restore();
      c.restore();
    }

    function drawBalloon() {
      if (!state.balloon) return;
      const b = state.balloon;
      c.save();
      c.translate(b.x, b.y);
      // Basket ropes
      c.strokeStyle = PAL.ink;
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(-6, 13); c.lineTo(-4, 24);
      c.moveTo(6, 13); c.lineTo(4, 24);
      c.stroke();
      // Basket
      c.fillStyle = PAL.brass;
      c.fillRect(-5, 24, 10, 7);
      c.strokeRect(-5, 24, 10, 7);
      // Envelope
      c.fillStyle = PAL.paperLight;
      c.beginPath();
      c.arc(0, -2, b.r, 0, Math.PI * 2);
      c.fill();
      // Red/Gold vertical stripe
      c.fillStyle = PAL.gold;
      c.beginPath();
      c.ellipse(0, -2, b.r * 0.42, b.r, 0, 0, Math.PI * 2);
      c.fill();
      // Cross repair emblem
      c.fillStyle = PAL.red;
      c.fillRect(-2.5, -9, 5, 14);
      c.fillRect(-7, -4.5, 14, 5);
      c.strokeStyle = PAL.ink;
      c.lineWidth = 1.6;
      c.beginPath();
      c.arc(0, -2, b.r, 0, Math.PI * 2);
      c.stroke();
      c.restore();
    }

    function drawBiplane(plane) {
      const keyPfx = plane.id === 1 ? 'p1' : 'p2';
      const vx = ctx.smoothNet ? ctx.smoothNet(keyPfx + 'x', plane.x, 7.2, 200) : plane.x;
      const vy = ctx.smoothNet ? ctx.smoothNet(keyPfx + 'y', plane.y, 7.2, 200) : plane.y;
      if (!plane.alive) return;
      // Draw contrail
      if (plane.trail.length > 2) {
        c.save();
        for (let i = 1; i < plane.trail.length; i++) {
          const a = plane.trail[i - 1];
          const b = plane.trail[i];
          if (Math.abs(a.x - b.x) > 80) continue; // skip wrap jump
          const t = i / plane.trail.length;
          c.strokeStyle = b.boost
            ? (plane.id === 1 ? `rgba(185,28,28,${t * 0.45})` : `rgba(30,58,138,${t * 0.45})`)
            : `rgba(92,75,55,${t * 0.25 * (1 - plane.inCloud * 0.7)})`;
          c.lineWidth = b.boost ? 2.6 * t + 0.8 : 1.5 * t + 0.5;
          c.beginPath();
          c.moveTo(a.x, a.y);
          c.lineTo(b.x, b.y);
          c.stroke();
        }
        c.restore();
      }

      const drawAt = (ox) => {
        c.save();
        c.translate(vx + ox, vy);

        // Cloud stealth fade (still subtly visible as drafting dashed outline)
        const baseAlpha = plane.invuln > 0 && Math.floor(state.time * 16) % 2 === 0 ? 0.55 : 1;
        c.globalAlpha = baseAlpha * (1 - plane.inCloud * 0.78);

        // Pilot Scarf fluttering behind cockpit
        const tailX = -Math.cos(plane.angle) * 6;
        const tailY = -Math.sin(plane.angle) * 6;
        c.strokeStyle = plane.bright;
        c.lineWidth = 2.4;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(tailX, tailY);
        const scarfAng = plane.angle + Math.PI;
        for (let s = 1; s <= 3; s++) {
          const wave = Math.sin(plane.scarfPhase - s * 1.4) * (2.5 * s);
          const px = tailX + Math.cos(scarfAng) * (s * 6) - Math.sin(scarfAng) * wave;
          const py = tailY + Math.sin(scarfAng) * (s * 6) + Math.cos(scarfAng) * wave;
          c.lineTo(px, py);
        }
        c.stroke();

        // Rotate into plane local frame; flip vertically when flying left so cockpit stays upright!
        c.rotate(plane.angle);
        const upsideDown = Math.cos(plane.angle) < 0;
        if (upsideDown) c.scale(1, -1);

        // Boost exhaust flame
        if (plane.boosting) {
          const fLen = 11 + Math.sin(state.time * 45) * 4;
          c.fillStyle = PAL.gold;
          c.beginPath();
          c.moveTo(-15, -2.5);
          c.lineTo(-15 - fLen, 0);
          c.lineTo(-15, 2.5);
          c.closePath();
          c.fill();
        }

        // Landing gear struts & wheel
        c.strokeStyle = PAL.ink;
        c.lineWidth = 1.4;
        c.beginPath();
        c.moveTo(4, 4); c.lineTo(7, 11);
        c.moveTo(10, 4); c.lineTo(7, 11);
        c.stroke();
        c.fillStyle = PAL.ink;
        c.beginPath();
        c.arc(7, 11.5, 3, 0, Math.PI * 2);
        c.fill();

        // Tail fin & horizontal stabilizer
        c.fillStyle = plane.hitFlash > 0.2 ? '#ffffff' : plane.color;
        c.strokeStyle = PAL.ink;
        c.lineWidth = 1.5;
        c.beginPath();
        c.moveTo(-17, -1);
        c.lineTo(-21, -8);
        c.lineTo(-13, -7);
        c.lineTo(-10, -1);
        c.closePath();
        c.fill();
        c.stroke();

        // Fuselage body
        c.beginPath();
        c.moveTo(-18, -1.5);
        c.lineTo(15, -4.5);
        c.quadraticCurveTo(19, 0, 15, 4.5);
        c.lineTo(-18, 2);
        c.closePath();
        c.fillStyle = plane.hitFlash > 0.2 ? '#ffffff' : plane.color;
        c.fill();
        c.stroke();

        // Vintage cream roundel stripe on fuselage
        c.fillStyle = PAL.paperLight;
        c.fillRect(-10, -2.6, 5, 5.2);

        // Cockpit & pilot goggles
        c.fillStyle = PAL.ink;
        c.beginPath();
        c.arc(-1, -4.5, 3.2, Math.PI, 0);
        c.fill();
        c.fillStyle = PAL.paperLight;
        c.fillRect(0.2, -6.5, 2.2, 1.8);

        // Lower wing
        c.fillStyle = PAL.paperLight;
        c.beginPath();
        c.roundRect(-2, 1.5, 13, 3.5, 1.5);
        c.fill();
        c.stroke();

        // Interplane struts (classic biplane silhouette!)
        c.strokeStyle = PAL.ink;
        c.lineWidth = 1.3;
        c.beginPath();
        c.moveTo(1, -9); c.lineTo(1, 2);
        c.moveTo(8, -9); c.lineTo(8, 2);
        c.stroke();

        // Upper wing
        c.fillStyle = plane.hitFlash > 0.2 ? '#ffffff' : plane.bright;
        c.beginPath();
        c.roundRect(-3, -10.5, 16, 3.8, 1.8);
        c.fill();
        c.stroke();

        // Brass engine cowling & spinning propeller blur
        c.fillStyle = PAL.brass;
        c.fillRect(14, -4, 3.5, 8);
        const propH = 7 + Math.abs(Math.sin(plane.propPhase)) * 5;
        c.strokeStyle = PAL.ink;
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(18.5, -propH);
        c.lineTo(18.5, propH);
        c.stroke();

        c.restore();

        // Crisp tactical miniature pips above plane (only when not fully hidden in cloud)
        if (plane.inCloud < 0.72) {
          c.save();
          c.globalAlpha = 1 - plane.inCloud;
          const px = vx + ox;
          const py = vy - 23;
          // HP rivets
          for (let h = 0; h < MAX_HP; h++) {
            c.fillStyle = h < plane.hp ? plane.color : 'rgba(41,32,24,0.18)';
            c.strokeStyle = PAL.ink;
            c.lineWidth = 1;
            c.beginPath();
            c.arc(px + (h - 1) * 8, py, 2.8, 0, Math.PI * 2);
            c.fill();
            c.stroke();
          }
          // Stall / overheat badge
          if (plane.stalled) {
            c.fillStyle = PAL.red;
            c.font = '800 9px "Courier New", monospace';
            c.textAlign = 'center';
            c.fillText('STALL', px, py - 7);
          } else if (plane.overheated) {
            c.fillStyle = PAL.brass;
            c.font = '800 9px "Courier New", monospace';
            c.textAlign = 'center';
            c.fillText('JAM', px, py - 7);
          }
          c.restore();
        }
      };

      drawAt(0);
      // Seamless ghost copy across screen wrap boundary
      if (vx < 40) drawAt(W);
      else if (vx > W - 40) drawAt(-W);
    }

    function drawClouds() {
      for (const cl of state.clouds) {
        c.save();
        c.translate(cl.x, cl.y);

        // Soft shaded underside
        c.fillStyle = 'rgba(227, 213, 183, 0.88)';
        c.beginPath();
        for (const p of cl.puffs) {
          c.moveTo(p.ox + p.pr, p.oy + 5);
          c.arc(p.ox, p.oy + 5, p.pr, 0, Math.PI * 2);
        }
        c.fill();

        // Etched paper cloud fill
        c.fillStyle = 'rgba(250, 244, 230, 0.90)';
        c.beginPath();
        for (const p of cl.puffs) {
          c.moveTo(p.ox + p.pr, p.oy);
          c.arc(p.ox, p.oy, p.pr, 0, Math.PI * 2);
        }
        c.fill();

        // Woodcut drafting outline + subtle crosshatch along bottom
        c.strokeStyle = 'rgba(41, 32, 24, 0.42)';
        c.lineWidth = 1.5;
        for (const p of cl.puffs) {
          c.beginPath();
          c.arc(p.ox, p.oy, p.pr, 0, Math.PI * 2);
          c.stroke();
        }
        // Re-fill interior cleanly to merge overlapping strokes into crisp cloud silhouette
        c.fillStyle = 'rgba(250, 244, 230, 0.92)';
        c.beginPath();
        for (const p of cl.puffs) {
          c.moveTo(p.ox + p.pr - 1.4, p.oy);
          c.arc(p.ox, p.oy, p.pr - 1.4, 0, Math.PI * 2);
        }
        c.fill();

        // Vintage engraving hatch lines on lower belly
        c.strokeStyle = 'rgba(92, 75, 55, 0.22)';
        c.lineWidth = 1;
        for (let hx = -cl.r * 0.7; hx <= cl.r * 0.7; hx += 9) {
          c.beginPath();
          c.moveTo(hx, cl.r * 0.12);
          c.lineTo(hx - 6, cl.r * 0.34);
          c.stroke();
        }
        c.restore();
      }
    }

    function drawBulletsAndFX() {
      // Tracer rounds
      for (const b of state.bullets) {
        c.save();
        c.strokeStyle = b.color;
        c.lineWidth = 3;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(b.px, b.py);
        c.lineTo(b.x, b.y);
        c.stroke();
        c.fillStyle = PAL.gold;
        c.beginPath();
        c.arc(b.x, b.y, 2.3, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }

      // Particles
      for (const p of state.particles) {
        const a = clamp(p.life / p.maxLife, 0, 1);
        c.save();
        c.globalAlpha = p.kind === 'spark' ? a : a * 0.55;
        c.fillStyle = p.color;
        c.beginPath();
        c.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }

      // Tumbling wood debris
      for (const d of state.debris) {
        c.save();
        c.translate(d.x, d.y);
        c.rotate(d.rot);
        c.fillStyle = d.color;
        c.strokeStyle = PAL.ink;
        c.lineWidth = 1;
        c.fillRect(-d.w * 0.5, -d.h * 0.5, d.w, d.h);
        c.strokeRect(-d.w * 0.5, -d.h * 0.5, d.w, d.h);
        c.restore();
      }

      // Ejected parachutes
      for (const ch of state.chutes) {
        c.save();
        c.translate(ch.x, ch.y);
        c.rotate(Math.sin(ch.phase) * 0.2);
        c.strokeStyle = PAL.ink;
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(-10, -10); c.lineTo(0, 2);
        c.moveTo(10, -10); c.lineTo(0, 2);
        c.moveTo(0, -13); c.lineTo(0, 2);
        c.stroke();
        c.fillStyle = PAL.paperLight;
        c.beginPath();
        c.arc(0, -10, 11, Math.PI, 0);
        c.closePath();
        c.fill();
        c.stroke();
        // Little pilot figure
        c.fillStyle = ch.color;
        c.beginPath();
        c.arc(0, 4, 3, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }

      // Floating callouts
      for (const co of state.callouts) {
        const a = clamp(co.life / co.maxLife, 0, 1);
        c.save();
        c.globalAlpha = a;
        c.font = `900 ${Math.round(14 * co.scale)}px "PingFang SC", Georgia, serif`;
        c.textAlign = 'center';
        c.fillStyle = PAL.paperLight;
        c.fillText(co.text, co.x + 1, co.y + 1);
        c.fillStyle = co.color;
        c.fillText(co.text, co.x, co.y);
        c.restore();
      }
    }

    function drawInstrumentHUD() {
      const p1 = state.p1;
      const p2 = state.p2;
      const topY = 14;
      const barW = clamp(W * 0.28, 170, 250);
      const barH = 44;

      const drawSideCard = (x, p, alignRight) => {
        c.save();
        drawRoundRect(x, topY, barW, barH, 6);
        c.fillStyle = 'rgba(247, 240, 222, 0.92)';
        c.fill();
        c.strokeStyle = p.color;
        c.lineWidth = 2;
        c.stroke();

        // Name & kills
        c.fillStyle = p.color;
        c.font = '900 13px "PingFang SC", Georgia, serif';
        c.textAlign = alignRight ? 'right' : 'left';
        c.fillText(p.name, alignRight ? x + barW - 10 : x + 10, topY + 17);

        // Kill tally stars
        for (let k = 0; k < TARGET_KILLS; k++) {
          const sx = alignRight ? x + 16 + k * 14 : x + barW - 16 - (TARGET_KILLS - 1 - k) * 14;
          c.fillStyle = k < p.kills ? p.color : 'rgba(41, 32, 24, 0.14)';
          c.strokeStyle = PAL.ink;
          c.lineWidth = 1;
          c.beginPath();
          c.arc(sx, topY + 13, 4.5, 0, Math.PI * 2);
          c.fill();
          c.stroke();
        }

        // Fuel (Boost) & Gun Heat micro-gauges
        const gx = x + 10;
        const gw = (barW - 28) * 0.5;
        const gy = topY + 28;
        // Boost meter
        c.fillStyle = 'rgba(41,32,24,0.14)';
        c.fillRect(gx, gy, gw, 7);
        c.fillStyle = p.color;
        c.fillRect(gx, gy, gw * (p.boostFuel / 100), 7);
        c.strokeStyle = PAL.ink;
        c.lineWidth = 0.8;
        c.strokeRect(gx, gy, gw, 7);

        // Gun heat meter
        const hx = gx + gw + 8;
        c.fillStyle = 'rgba(41,32,24,0.14)';
        c.fillRect(hx, gy, gw, 7);
        c.fillStyle = p.overheated ? PAL.redBright : PAL.gold;
        c.fillRect(hx, gy, gw * (p.gunHeat / 100), 7);
        c.strokeRect(hx, gy, gw, 7);

        c.fillStyle = PAL.inkMid;
        c.font = '700 8px "Courier New", monospace';
        c.textAlign = 'left';
        c.fillText('FUEL', gx, gy + 14);
        c.fillText(p.overheated ? 'HEAT!' : 'GUN', hx, gy + 14);
        c.restore();
      };

      drawSideCard(18, p1, false);
      drawSideCard(W - 18 - barW, p2, true);

      // Center vintage aviation brass scoreboard plaque
      const cw = 112;
      const ch = 44;
      const cx = W * 0.5 - cw * 0.5;
      c.save();
      drawRoundRect(cx, topY, cw, ch, 6);
      c.fillStyle = PAL.ink;
      c.fill();
      c.strokeStyle = PAL.gold;
      c.lineWidth = 1.8;
      c.stroke();

      c.textAlign = 'center';
      c.fillStyle = PAL.paperLight;
      c.font = '900 20px "Courier New", monospace';
      c.fillText(`${p1.kills} : ${p2.kills}`, W * 0.5, topY + 25);
      c.fillStyle = PAL.paperDark;
      c.font = '700 9px "Courier New", monospace';
      c.fillText(`SORTIE ${state.round} · FIRST TO ${TARGET_KILLS}`, W * 0.5, topY + 38);
      c.restore();
    }

    function drawControlsFooter() {
      const y = H - 22;
      c.save();
      c.fillStyle = 'rgba(247, 240, 222, 0.88)';
      c.strokeStyle = 'rgba(41, 32, 24, 0.25)';
      c.lineWidth = 1;
      drawRoundRect(18, y - 14, W - 36, 24, 5);
      c.fill();
      c.stroke();

      c.font = '700 11px "PingFang SC", "Courier New", monospace';
      c.textBaseline = 'middle';
      c.textAlign = 'left';
      c.fillStyle = PAL.red;
      c.fillText('P1: [A/D] 翻滚转向  [W] 涡轮加速  [F] 机枪射击', 28, y - 2);
      c.textAlign = 'right';
      c.fillStyle = PAL.blue;
      c.fillText('P2: [J/L] 翻滚转向  [I] 涡轮加速  [回车] 机枪射击', W - 28, y - 2);
      c.restore();
    }

    function drawCenterBanner() {
      if (!state.banner || state.phase === 'matchover') return;
      c.save();
      const bw = Math.min(420, W - 64);
      const bh = 68;
      const bx = W * 0.5 - bw * 0.5;
      const by = H * 0.26;
      drawRoundRect(bx, by, bw, bh, 8);
      c.fillStyle = 'rgba(247, 240, 222, 0.94)';
      c.fill();
      c.strokeStyle = PAL.ink;
      c.lineWidth = 2.4;
      c.stroke();
      c.strokeStyle = PAL.red;
      c.lineWidth = 1;
      c.strokeRect(bx + 4, by + 4, bw - 8, bh - 8);

      c.textAlign = 'center';
      c.fillStyle = PAL.ink;
      c.font = '900 20px "PingFang SC", Georgia, serif';
      c.fillText(state.banner, W * 0.5, by + 30);
      c.fillStyle = PAL.inkMid;
      c.font = '600 12px "PingFang SC", Georgia, serif';
      c.fillText(state.bannerSub, W * 0.5, by + 51);
      c.restore();
    }

    function drawMatchOverOverlay() {
      if (state.phase !== 'matchover' || !state.winner) return;
      const win = state.winner;
      c.save();
      c.fillStyle = 'rgba(41, 32, 24, 0.52)';
      c.fillRect(0, 0, W, H);

      const pw = Math.min(430, W - 40);
      const ph = 264;
      const px = W * 0.5 - pw * 0.5;
      const py = H * 0.5 - ph * 0.5;

      drawRoundRect(px, py, pw, ph, 10);
      c.fillStyle = PAL.paperLight;
      c.fill();
      c.strokeStyle = win.color;
      c.lineWidth = 3.5;
      c.stroke();
      c.strokeStyle = PAL.ink;
      c.lineWidth = 1;
      c.strokeRect(px + 7, py + 7, pw - 14, ph - 14);

      c.textAlign = 'center';
      c.fillStyle = win.color;
      c.font = '800 12px "Courier New", monospace';
      c.fillText('★ AVIATION DISPATCH · ACE VICTORY ★', W * 0.5, py + 32);

      c.fillStyle = PAL.ink;
      c.font = '900 27px "PingFang SC", Georgia, serif';
      c.fillText(`${win.name} 称霸长空!`, W * 0.5, py + 68);

      c.fillStyle = win.color;
      c.font = '900 32px "Courier New", monospace';
      c.fillText(`${state.p1.kills}  :  ${state.p2.kills}`, W * 0.5, py + 112);

      // Detailed flight log stats
      const acc1 = state.p1.shotsFired ? Math.round((state.p1.shotsHit / state.p1.shotsFired) * 100) : 0;
      const acc2 = state.p2.shotsFired ? Math.round((state.p2.shotsHit / state.p2.shotsFired) * 100) : 0;
      c.fillStyle = PAL.inkMid;
      c.font = '600 12px "PingFang SC", "Courier New", monospace';
      c.fillText(`P1 红男爵  咬尾暴击 ${state.p1.tailCrits}  ·  命中率 ${acc1}%`, W * 0.5, py + 148);
      c.fillText(`P2 蓝王牌  咬尾暴击 ${state.p2.tailCrits}  ·  命中率 ${acc2}%`, W * 0.5, py + 170);

      // Rematch button
      const bw = 216;
      const bh = 42;
      const bx = W * 0.5 - bw * 0.5;
      const by = py + ph - 62;
      rematchRect = { x: bx, y: by, w: bw, h: bh };

      drawRoundRect(bx, by, bw, bh, 7);
      c.fillStyle = win.color;
      c.fill();
      c.strokeStyle = PAL.ink;
      c.lineWidth = 1.6;
      c.stroke();

      c.fillStyle = '#ffffff';
      c.font = '900 15px "PingFang SC", Georgia, serif';
      c.textBaseline = 'middle';
      c.fillText('再次升空决战 (空格 / 回车)', W * 0.5, by + bh * 0.5);
      c.restore();
    }

    function render() {
      c.save();
      if (state.shake > 0.1) {
        c.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
      }
      drawAviationBlueprintBackdrop();
      drawTerrain();
      drawBalloon();
      drawBiplane(state.p1);
      drawBiplane(state.p2);
      // Clouds render over planes so flying inside genuinely conceals them!
      drawClouds();
      drawBulletsAndFX();
      drawInstrumentHUD();
      drawCenterBanner();
      drawControlsFooter();
      drawMatchOverOverlay();
      c.restore();
    }

    // ---- Input (e.code, IME-safe, true simultaneous 2P) ----
    const PREVENT_CODES = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

    ctx.onKey((e) => {
      if (PREVENT_CODES.has(e.code)) e.preventDefault();
      heldKeys.add(e.code);
      if (e.repeat) return;

      if (state.phase === 'matchover') {
        if (e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter') {
          resetMatch();
        }
        return;
      }

      if (state.phase === 'fight') {
        if (e.code === 'KeyF') fireGun(state.p1);
        if (e.code === 'Enter' || e.code === 'NumpadEnter') fireGun(state.p2);
      }
    }, 'keydown');

    ctx.onKey((e) => {
      heldKeys.delete(e.code);
    }, 'keyup');

    const onBlur = () => heldKeys.clear();
    window.addEventListener('blur', onBlur);
    ctx.addCleanup(() => window.removeEventListener('blur', onBlur));

    const onPointerDown = (e) => {
      if (state.phase !== 'matchover') return;
      const rect = view.canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      const r = rematchRect;
      if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) {
        resetMatch();
      }
    };
    view.canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => view.canvas.removeEventListener('pointerdown', onPointerDown));

    ctx.onResize(() => {
      const sz = view.resize();
      W = sz.w;
      H = sz.h;
    });

    buildPaperGrain();
    resetMatch();

    ctx.raf((dt) => {
      update(dt);
      render();
    });

    return {
      destroy() {},
      restart() {
        resetMatch();
      },
    };
  },
};
