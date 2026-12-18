// p014 - 双人山谷炮台对轰 (2P Valley Artillery Duel)
// Visual Style: 手绘军事等高线图 (Hand-drawn Military Topographic Contour Map)
// Palette: ['#f3ebd8', '#991b1b', '#1e3a5f']

export default {
  id: 'p014',
  mount(container, ctx) {
    const { clamp, lerp, dist, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;

    const PAL = {
      paper: '#f3ebd8',
      paperDark: '#e4d5b7',
      paperEdge: '#d4c09b',
      p1: '#991b1b',
      p1Light: '#dc2626',
      p1Tint: 'rgba(153, 27, 27, 0.14)',
      p2: '#1e3a5f',
      p2Light: '#2563eb',
      p2Tint: 'rgba(30, 58, 95, 0.14)',
      ink: '#2d241c',
      inkSoft: '#635341',
      grid: 'rgba(74, 59, 44, 0.11)',
      contour: 'rgba(74, 59, 44, 0.24)',
      terrainTop: '#c9b48a',
      terrainMid: '#b59d70',
      terrainDeep: '#9a8156',
      gold: '#b45309',
      fire: '#ea580c',
      cream: '#faf4e6',
    };

    const WINS_NEEDED = 3; // BO5 (五局三胜)
    const SAMPLES = 360;
    const GRAVITY = 420;
    const WIND_ACCEL = 38;

    const AMMO_TYPES = [
      { id: 'std', name: '标准炮弹', short: '1·标准', radius: 34, maxDmg: 44, speedMul: 1.0, infinite: true },
      { id: 'heavy', name: '攻城重炮', short: '2·重炮', radius: 56, maxDmg: 54, speedMul: 0.9, maxCount: 2 },
      { id: 'cluster', name: '子母散弹', short: '3·散弹', radius: 24, maxDmg: 26, speedMul: 1.02, maxCount: 1 },
    ];

    const heldKeys = new Set();
    let terrain = new Float32Array(SAMPLES); // Normalized height from bottom (0..1)
    let terrainDirty = true;
    let paperPattern = null;

    let state = null;
    let particles = [];
    let floaters = [];
    let windStreaks = [];
    let projectiles = [];
    let lastTrails = [null, null]; // Previous shot ink trail for P1 and P2
    let rematchRect = { x: 0, y: 0, w: 0, h: 0 };
    let ammoBtnRects = [];
    let fireBtnRect = { x: 0, y: 0, w: 0, h: 0 };

    function buildPaperNoise() {
      const nc = document.createElement('canvas');
      nc.width = 96;
      nc.height = 96;
      const ng = nc.getContext('2d');
      ng.fillStyle = 'rgba(0,0,0,0)';
      ng.fillRect(0, 0, 96, 96);
      ng.fillStyle = '#5c462e';
      ng.globalAlpha = 0.055;
      for (let i = 0; i < 650; i++) {
        ng.fillRect(Math.floor(Math.random() * 96), Math.floor(Math.random() * 96), 1, 1);
      }
      paperPattern = c.createPattern(nc, 'repeat');
    }

    function initWindStreaks() {
      windStreaks = [];
      for (let i = 0; i < 18; i++) {
        windStreaks.push({
          x: Math.random() * W,
          y: 70 + Math.random() * (H * 0.45),
          len: 28 + Math.random() * 44,
          phase: Math.random() * Math.PI * 2,
        });
      }
    }

    function terrainYAtX(x) {
      const idx = clamp((x / W) * (SAMPLES - 1), 0, SAMPLES - 1);
      const i0 = Math.floor(idx);
      const i1 = Math.min(SAMPLES - 1, i0 + 1);
      const f = idx - i0;
      const normH = lerp(terrain[i0], terrain[i1], f);
      return H - normH * H;
    }

    function generateTerrain(seedOffset = 0) {
      const p1 = 0.7 + Math.random() * 1.4 + seedOffset;
      const p2 = Math.random() * Math.PI * 2;
      const peakPos = 0.42 + Math.random() * 0.16;
      const peakHeight = 0.30 + Math.random() * 0.17;
      const peakWidth = 0.13 + Math.random() * 0.06;
      const subPeakPos = peakPos < 0.5 ? 0.68 : 0.32;
      const subPeakH = 0.10 + Math.random() * 0.09;

      for (let i = 0; i < SAMPLES; i++) {
        const u = i / (SAMPLES - 1);
        let h = 0.17;
        // Central mountain ridge
        const dMain = (u - peakPos) / peakWidth;
        h += peakHeight * Math.exp(-dMain * dMain);
        // Secondary foothill
        const dSub = (u - subPeakPos) / 0.14;
        h += subPeakH * Math.exp(-dSub * dSub);
        // Natural topographic undulation
        h += Math.sin(u * Math.PI * 4.5 + p1) * 0.032;
        h += Math.cos(u * Math.PI * 11 + p2) * 0.014;
        h += Math.sin(u * Math.PI * 23 + p1 * 1.7) * 0.005;
        terrain[i] = clamp(h, 0.08, 0.68);
      }

      // Flatten fortress shelves slightly at x = 0.13 and x = 0.87
      const flattenAt = (centerU, halfU) => {
        const ci = Math.round(centerU * (SAMPLES - 1));
        const targetH = clamp(terrain[ci], 0.16, 0.36);
        const span = Math.round(halfU * SAMPLES);
        for (let i = Math.max(0, ci - span); i <= Math.min(SAMPLES - 1, ci + span); i++) {
          const t = Math.abs(i - ci) / Math.max(1, span);
          const blend = t < 0.55 ? 1 : (1 - (t - 0.55) / 0.45);
          terrain[i] = lerp(terrain[i], targetH, blend * 0.88);
        }
      };
      flattenAt(0.13, 0.065);
      flattenAt(0.87, 0.065);
      terrainDirty = true;
    }

    function carveCrater(cx, cy, radiusPx) {
      const rNormX = radiusPx / W;
      const minI = Math.max(0, Math.floor((cx / W - rNormX) * (SAMPLES - 1)));
      const maxI = Math.min(SAMPLES - 1, Math.ceil((cx / W + rNormX) * (SAMPLES - 1)));
      for (let i = minI; i <= maxI; i++) {
        const sx = (i / (SAMPLES - 1)) * W;
        const dx = sx - cx;
        if (Math.abs(dx) >= radiusPx) continue;
        const dy = Math.sqrt(Math.max(0, radiusPx * radiusPx - dx * dx));
        const craterBottomY = cy + dy;
        const curY = H - terrain[i] * H;
        if (craterBottomY > curY) {
          const newY = Math.min(H - 22, craterBottomY);
          terrain[i] = clamp((H - newY) / H, 0.04, 0.72);
        }
      }
      terrainDirty = true;
    }

    function rollWind() {
      // Wind between -6.0 and +6.0 m/s
      const val = (Math.random() * 12 - 6);
      return Math.round(val * 10) / 10;
    }

    function makePlayer(idx) {
      return {
        idx,
        name: idx === 0 ? 'P1 红崖要塞' : 'P2 蓝湾堡垒',
        short: idx === 0 ? 'P1 红方' : 'P2 蓝方',
        color: idx === 0 ? PAL.p1 : PAL.p2,
        light: idx === 0 ? PAL.p1Light : PAL.p2Light,
        xNorm: idx === 0 ? 0.13 : 0.87,
        y: 0,
        hp: 100,
        maxHp: 100,
        angle: 48, // Elevation above horizontal (5..85)
        power: 62, // 20..100
        prevAngle: null,
        prevPower: null,
        ammoIdx: 0,
        ammoStock: [Infinity, 2, 1],
        recoil: 0,
        hitFlash: 0,
        wins: 0,
        hits: 0,
        shots: 0,
        totalDmg: 0,
      };
    }

    function resetRound(keepMatch = true) {
      particles = [];
      floaters = [];
      projectiles = [];
      lastTrails = [null, null];
      generateTerrain(Math.random() * 10);

      if (!keepMatch || !state) {
        state = {
          phase: 'aim', // 'aim' | 'firing' | 'roundover' | 'matchover'
          round: 1,
          turn: 0, // 0 = P1, 1 = P2
          wind: rollWind(),
          players: [makePlayer(0), makePlayer(1)],
          roundWinner: -1,
          matchWinner: -1,
          roundTimer: 0,
          shake: 0,
          hitStop: 0,
          turnCount: 1,
          bannerText: '',
          bannerSub: '',
        };
      } else {
        state.round += 1;
        state.phase = 'aim';
        state.turn = (state.round - 1) % 2; // Alternate who opens each round
        state.wind = rollWind();
        state.roundWinner = -1;
        state.roundTimer = 0;
        state.turnCount = 1;
        for (const p of state.players) {
          p.hp = p.maxHp;
          p.angle = 48;
          p.power = 62;
          p.prevAngle = null;
          p.prevPower = null;
          p.ammoIdx = 0;
          p.ammoStock = [Infinity, 2, 1];
          p.recoil = 0;
          p.hitFlash = 0;
        }
      }

      for (const p of state.players) {
        p.y = terrainYAtX(p.xNorm * W);
      }

      ctx.reportState('playing');
      updateHud();
    }

    function updateHud() {
      if (!state) return;
      const p1 = state.players[0];
      const p2 = state.players[1];
      const active = state.players[state.turn];
      const windDir = state.wind > 0.2 ? '→' : state.wind < -0.2 ? '←' : '·';
      ctx.setHudInfo(
        `P1 ${p1.wins} : ${p2.wins} P2 · 第${state.round}局 · ${active.short}回合 · 风速 ${windDir}${Math.abs(state.wind).toFixed(1)}`
      );
      ctx.reportScore(Math.max(p1.wins, p2.wins));
    }

    function getBarrelTip(p) {
      const px = p.xNorm * W;
      const py = p.y - 18;
      const rad = (p.angle * Math.PI) / 180;
      const dir = p.idx === 0 ? 1 : -1;
      const len = 26 - p.recoil * 6;
      return {
        bx: px,
        by: py,
        tx: px + Math.cos(rad) * len * dir,
        ty: py - Math.sin(rad) * len,
        vxDir: Math.cos(rad) * dir,
        vyDir: -Math.sin(rad),
      };
    }

    function addFloater(x, y, text, color, size = 15) {
      floaters.push({ x, y, text, color, size, life: 1.5, maxLife: 1.5, vy: -34 });
    }

    function spawnExplosion(x, y, radius, color) {
      // Ink & ember particles
      const count = Math.floor(radius * 0.85);
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 45 + Math.random() * (radius * 5.2);
        const isSmoke = i % 3 === 0;
        particles.push({
          x: x + (Math.random() - 0.5) * 8,
          y: y + (Math.random() - 0.5) * 8,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - (isSmoke ? 40 : 80),
          r: isSmoke ? 7 + Math.random() * 12 : 2 + Math.random() * 4,
          life: isSmoke ? 0.75 + Math.random() * 0.45 : 0.35 + Math.random() * 0.35,
          maxLife: isSmoke ? 1.2 : 0.7,
          color: isSmoke ? 'rgba(62, 50, 38, 0.55)' : (i % 2 === 0 ? color : PAL.fire),
          isSmoke,
          ring: false,
        });
      }
      // Expanding cartographic shockwave ring
      particles.push({
        x, y, vx: 0, vy: 0, r: 6, maxR: radius * 1.35,
        life: 0.38, maxLife: 0.38, color, isSmoke: false, ring: true,
      });
    }

    function fireActiveCannon() {
      if (!state || state.phase !== 'aim') return;
      const p = state.players[state.turn];
      let ammo = AMMO_TYPES[p.ammoIdx];
      if (!ammo.infinite && p.ammoStock[p.ammoIdx] <= 0) {
        p.ammoIdx = 0;
        ammo = AMMO_TYPES[0];
      }
      if (!ammo.infinite) p.ammoStock[p.ammoIdx] -= 1;

      const tip = getBarrelTip(p);
      const baseSpeed = lerp(220, 790, (p.power - 20) / 80) * ammo.speedMul;
      const speedScale = clamp(W / 900, 0.72, 1.18);
      const speed = baseSpeed * speedScale;

      p.prevAngle = p.angle;
      p.prevPower = p.power;
      p.recoil = 1;
      p.shots += 1;

      const trail = [{ x: tip.tx, y: tip.ty }];
      lastTrails[p.idx] = { pts: trail, color: p.color };

      projectiles = [{
        owner: p.idx,
        x: tip.tx,
        y: tip.ty,
        vx: tip.vxDir * speed,
        vy: tip.vyDir * speed,
        ammo,
        isClusterParent: ammo.id === 'cluster',
        splitDone: false,
        age: 0,
        trail,
      }];

      // Muzzle blast puff
      for (let i = 0; i < 12; i++) {
        const spread = (Math.random() - 0.5) * 0.7;
        const baseAng = Math.atan2(tip.vyDir, tip.vxDir) + spread;
        const spd = 60 + Math.random() * 140;
        particles.push({
          x: tip.tx, y: tip.ty,
          vx: Math.cos(baseAng) * spd, vy: Math.sin(baseAng) * spd,
          r: 3 + Math.random() * 6, life: 0.35 + Math.random() * 0.2, maxLife: 0.55,
          color: i % 2 === 0 ? PAL.fire : 'rgba(80,68,52,0.55)',
          isSmoke: i % 2 === 1, ring: false,
        });
      }

      state.phase = 'firing';
      state.shake = Math.max(state.shake, 5);
      ctx.audio.sfx('drum', 'wood');
      ctx.audio.playNoise(0.14, 0.3, 180, 1400);

      // Reset to standard ammo if special ran out
      if (!ammo.infinite && p.ammoStock[p.ammoIdx] <= 0) {
        p.ammoIdx = 0;
      }
    }

    function detonate(proj, ix, iy) {
      const ammo = proj.ammo;
      const craterR = ammo.radius * clamp(W / 920, 0.75, 1.15);
      carveCrater(ix, iy, craterR);
      spawnExplosion(ix, iy, craterR, state.players[proj.owner].color);
      state.shake = Math.max(state.shake, ammo.id === 'heavy' ? 14 : 9);
      ctx.audio.sfx('explosion');

      const shooter = state.players[proj.owner];
      let anyDirectHit = false;

      for (const target of state.players) {
        const tx = target.xNorm * W;
        const ty = target.y - 16;
        const d = dist(ix, iy, tx, ty);
        const splashRange = craterR + 28;
        if (d < splashRange) {
          const ratio = clamp(1 - d / splashRange, 0.15, 1);
          const dmg = Math.round(ammo.maxDmg * (0.28 + 0.72 * ratio));
          target.hp = Math.max(0, target.hp - dmg);
          target.hitFlash = 1;
          if (target.idx !== shooter.idx) {
            shooter.hits += 1;
            shooter.totalDmg += dmg;
          }
          const isDirect = d < 24;
          if (isDirect) anyDirectHit = true;
          const label = isDirect ? `-${dmg} 精准命中!` : `-${dmg}`;
          addFloater(tx, ty - 28, label, target.idx === shooter.idx ? PAL.gold : shooter.color, isDirect ? 17 : 14);
        }

        // Settle fortress onto newly carved terrain
        const newGroundY = terrainYAtX(tx);
        if (newGroundY > target.y + 4) {
          const drop = newGroundY - target.y;
          target.y = newGroundY;
          if (drop > 22 && target.hp > 0) {
            const fallDmg = Math.min(14, Math.round(drop * 0.25));
            target.hp = Math.max(0, target.hp - fallDmg);
            addFloater(tx, target.y - 46, `-${fallDmg} 塌方`, PAL.inkSoft, 12);
          }
        }
      }

      if (anyDirectHit) {
        state.hitStop = 0.055;
        ctx.audio.sfx('hit');
      }
    }

    function finishTurn() {
      const p1 = state.players[0];
      const p2 = state.players[1];

      if (p1.hp <= 0 || p2.hp <= 0) {
        // Determine round winner
        let winnerIdx = -1;
        if (p1.hp <= 0 && p2.hp <= 0) {
          winnerIdx = state.turn; // Mutual destruction credits active attacker
        } else {
          winnerIdx = p1.hp > 0 ? 0 : 1;
        }
        const winner = state.players[winnerIdx];
        winner.wins += 1;
        state.roundWinner = winnerIdx;
        updateHud();

        if (winner.wins >= WINS_NEEDED) {
          state.phase = 'matchover';
          state.matchWinner = winnerIdx;
          state.bannerText = `${winner.name} 制霸山谷!`;
          state.bannerSub = `总比分 ${p1.wins} : ${p2.wins} · 五局三胜决出胜负`;
          ctx.reportState('won');
          ctx.audio.sfx('win');
        } else {
          state.phase = 'roundover';
          state.roundTimer = 2.4;
          state.bannerText = `第 ${state.round} 局 · ${winner.short} 击毁对手堡垒!`;
          state.bannerSub = `当前比分 P1 ${p1.wins} : ${p2.wins} P2 · 即将展开新地形`;
          ctx.audio.sfx('score', 'wood');
        }
        return;
      }

      // Advance turn & shift wind
      heldKeys.clear();
      state.turn = 1 - state.turn;
      state.turnCount += 1;
      const windDelta = (Math.random() - 0.5) * 5.4;
      state.wind = Math.round(clamp(state.wind + windDelta, -6.5, 6.5) * 10) / 10;
      state.phase = 'aim';
      ctx.audio.sfx('click', 'paper');
      updateHud();
    }

    function update(dt) {
      if (!state) return;

      if (state.hitStop > 0) {
        state.hitStop = Math.max(0, state.hitStop - dt);
        return;
      }

      state.shake = Math.max(0, state.shake - dt * 28);

      for (const p of state.players) {
        p.recoil = Math.max(0, p.recoil - dt * 4.5);
        p.hitFlash = Math.max(0, p.hitFlash - dt * 3.2);
      }

      // Wind streaks drift across valley
      const windPx = state.wind * 26;
      for (const s of windStreaks) {
        s.x += (windPx === 0 ? 8 : windPx) * dt;
        if (s.x > W + 60) s.x = -60;
        if (s.x < -60) s.x = W + 60;
      }

      // Aiming continuous input
      if (state.phase === 'aim') {
        const p = state.players[state.turn];
        const angRate = 46;
        const pwrRate = 48;
        if (heldKeys.has('up')) p.angle = clamp(p.angle + angRate * dt, 5, 85);
        if (heldKeys.has('down')) p.angle = clamp(p.angle - angRate * dt, 5, 85);
        if (heldKeys.has('right')) p.power = clamp(p.power + pwrRate * dt, 20, 100);
        if (heldKeys.has('left')) p.power = clamp(p.power - pwrRate * dt, 20, 100);
      }

      // Sub-stepped projectile simulation
      if (state.phase === 'firing') {
        const subSteps = 6;
        const subDt = dt / subSteps;
        const nextProjectiles = [];

        for (const proj of projectiles) {
          let alive = true;
          for (let s = 0; s < subSteps && alive; s++) {
            proj.age += subDt;
            proj.vx += state.wind * WIND_ACCEL * subDt;
            proj.vy += GRAVITY * subDt;
            proj.x += proj.vx * subDt;
            proj.y += proj.vy * subDt;

            // Cluster split near apex (when vy turns positive after rising)
            if (proj.isClusterParent && !proj.splitDone && proj.age > 0.35 && proj.vy > -15) {
              proj.splitDone = true;
              ctx.audio.sfx('rim');
              addFloater(proj.x, proj.y - 16, '子母分裂!', state.players[proj.owner].color, 13);
              for (const dvx of [-68, 68]) {
                nextProjectiles.push({
                  owner: proj.owner,
                  x: proj.x,
                  y: proj.y,
                  vx: proj.vx + dvx,
                  vy: proj.vy - 25,
                  ammo: proj.ammo,
                  isClusterParent: false,
                  splitDone: true,
                  age: proj.age,
                  trail: [{ x: proj.x, y: proj.y }],
                });
              }
            }

            // Record trail every few pixels
            const lastPt = proj.trail[proj.trail.length - 1];
            if (!lastPt || dist(lastPt.x, lastPt.y, proj.x, proj.y) > 7) {
              proj.trail.push({ x: proj.x, y: proj.y });
              if (proj.trail.length > 260) proj.trail.shift();
            }

            // Out of bounds horizontally or deep below
            if (proj.x < -30 || proj.x > W + 30 || proj.y > H + 40) {
              alive = false;
              break;
            }

            // Check direct fortress hit (ignore shooter for first 0.14s)
            for (const target of state.players) {
              if (target.idx === proj.owner && proj.age < 0.16) continue;
              const tx = target.xNorm * W;
              const ty = target.y - 14;
              if (Math.abs(proj.x - tx) < 22 && Math.abs(proj.y - ty) < 20) {
                detonate(proj, proj.x, proj.y);
                alive = false;
                break;
              }
            }
            if (!alive) break;

            // Check terrain collision
            if (proj.x >= 0 && proj.x <= W) {
              const gy = terrainYAtX(proj.x);
              if (proj.y >= gy) {
                detonate(proj, proj.x, gy);
                alive = false;
                break;
              }
            }
          }
          if (alive) nextProjectiles.push(proj);
        }

        projectiles = nextProjectiles;
        if (projectiles.length === 0) {
          finishTurn();
        }
      }

      if (state.phase === 'roundover') {
        state.roundTimer -= dt;
        if (state.roundTimer <= 0) {
          resetRound(true);
        }
      }

      // Particles
      for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.life -= dt;
        if (pt.life <= 0) {
          particles.splice(i, 1);
          continue;
        }
        if (pt.ring) {
          pt.r = lerp(6, pt.maxR, 1 - pt.life / pt.maxLife);
        } else {
          pt.x += pt.vx * dt;
          pt.y += pt.vy * dt;
          pt.vy += (pt.isSmoke ? -25 : 260) * dt;
          pt.vx *= 0.985;
        }
      }

      // Floaters
      for (let i = floaters.length - 1; i >= 0; i--) {
        const fl = floaters[i];
        fl.life -= dt;
        fl.y += fl.vy * dt;
        if (fl.life <= 0) floaters.splice(i, 1);
      }
    }

    function drawBackground() {
      // Aged vellum cartography gradient
      const bg = c.createRadialGradient(W * 0.5, H * 0.42, 40, W * 0.5, H * 0.5, Math.max(W, H) * 0.78);
      bg.addColorStop(0, '#f7f0e0');
      bg.addColorStop(0.7, PAL.paper);
      bg.addColorStop(1, PAL.paperEdge);
      c.fillStyle = bg;
      c.fillRect(0, 0, W, H);

      if (paperPattern) {
        c.fillStyle = paperPattern;
        c.fillRect(0, 0, W, H);
      }

      // Military map coordinate grid
      const step = Math.max(48, Math.round(W / 14));
      c.strokeStyle = PAL.grid;
      c.lineWidth = 1;
      c.beginPath();
      for (let x = step; x < W; x += step) {
        c.moveTo(x, 0);
        c.lineTo(x, H);
      }
      for (let y = step; y < H; y += step) {
        c.moveTo(0, y);
        c.lineTo(W, y);
      }
      c.stroke();

      // Subtle coordinate labels along margins
      c.fillStyle = 'rgba(74, 59, 44, 0.38)';
      c.font = '600 10px ui-monospace, Menlo, monospace';
      c.textAlign = 'center';
      let colIdx = 0;
      for (let x = step; x < W - 20; x += step) {
        c.fillText(String.fromCharCode(65 + (colIdx % 26)), x - step * 0.5, H - 6);
        colIdx++;
      }

      // Vintage compass rose watermark in upper center sky
      const rx = W * 0.5;
      const ry = Math.min(H * 0.28, 175);
      const rr = Math.min(W, H) * 0.085;
      c.save();
      c.translate(rx, ry);
      c.strokeStyle = 'rgba(74, 59, 44, 0.13)';
      c.lineWidth = 1.2;
      c.beginPath();
      c.arc(0, 0, rr, 0, Math.PI * 2);
      c.arc(0, 0, rr * 0.72, 0, Math.PI * 2);
      c.stroke();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        const rIn = i % 2 === 0 ? rr * 0.2 : rr * 0.35;
        const rOut = i % 2 === 0 ? rr * 1.15 : rr * 0.85;
        c.beginPath();
        c.moveTo(Math.cos(a) * rIn, Math.sin(a) * rIn);
        c.lineTo(Math.cos(a) * rOut, Math.sin(a) * rOut);
        c.stroke();
      }
      c.fillStyle = 'rgba(74, 59, 44, 0.22)';
      c.font = '700 10px Georgia, serif';
      c.textAlign = 'center';
      c.fillText('N', 0, -rr * 1.22);
      c.restore();

      // Animated ink wind streaks
      const absW = Math.abs(state.wind);
      if (absW > 0.25) {
        c.save();
        c.strokeStyle = 'rgba(74, 59, 44, 0.22)';
        c.lineWidth = 1.1;
        c.setLineDash([8, 6]);
        const dir = state.wind > 0 ? 1 : -1;
        for (const s of windStreaks) {
          const len = s.len * (0.4 + absW * 0.14);
          c.beginPath();
          c.moveTo(s.x, s.y);
          c.quadraticCurveTo(s.x + dir * len * 0.5, s.y - 3, s.x + dir * len, s.y);
          c.stroke();
        }
        c.restore();
      }
    }

    function drawTerrain() {
      // Main mountain silhouette
      c.save();
      c.beginPath();
      c.moveTo(0, H);
      for (let i = 0; i < SAMPLES; i++) {
        const x = (i / (SAMPLES - 1)) * W;
        const y = H - terrain[i] * H;
        c.lineTo(x, y);
      }
      c.lineTo(W, H);
      c.closePath();

      const tGrad = c.createLinearGradient(0, H * 0.35, 0, H);
      tGrad.addColorStop(0, '#d8c59e');
      tGrad.addColorStop(0.55, PAL.terrainMid);
      tGrad.addColorStop(1, PAL.terrainDeep);
      c.fillStyle = tGrad;
      c.fill();

      // Clip interior to draw topographic elevation contour bands & hachure strokes!
      c.clip();

      const levels = [0.12, 0.19, 0.26, 0.33, 0.40, 0.47, 0.54];
      for (let li = 0; li < levels.length; li++) {
        const offsetPx = li * 26 + 14;
        // Contour shadow band
        c.strokeStyle = li % 2 === 0 ? 'rgba(68, 52, 34, 0.26)' : 'rgba(68, 52, 34, 0.14)';
        c.lineWidth = li % 2 === 0 ? 1.5 : 1;
        c.setLineDash(li % 2 === 0 ? [] : [6, 5]);
        c.beginPath();
        for (let i = 0; i < SAMPLES; i += 2) {
          const x = (i / (SAMPLES - 1)) * W;
          const y = H - terrain[i] * H + offsetPx + Math.sin(i * 0.12 + li) * 2.5;
          if (i === 0) c.moveTo(x, y);
          else c.lineTo(x, y);
        }
        c.stroke();
      }
      c.setLineDash([]);

      // Hand-drawn slope hachures along steep hillsides
      c.strokeStyle = 'rgba(54, 41, 27, 0.22)';
      c.lineWidth = 1;
      c.beginPath();
      for (let i = 4; i < SAMPLES - 4; i += 5) {
        const slope = Math.abs(terrain[i + 2] - terrain[i - 2]);
        if (slope > 0.008) {
          const x = (i / (SAMPLES - 1)) * W;
          const y = H - terrain[i] * H;
          const hLen = clamp(slope * 900, 6, 22);
          c.moveTo(x, y + 2);
          c.lineTo(x, y + hLen);
        }
      }
      c.stroke();
      c.restore();

      // Crisp dark ink ridge outline
      c.strokeStyle = PAL.ink;
      c.lineWidth = 2.4;
      c.beginPath();
      for (let i = 0; i < SAMPLES; i++) {
        const x = (i / (SAMPLES - 1)) * W;
        const y = H - terrain[i] * H;
        if (i === 0) c.moveTo(x, y);
        else c.lineTo(x, y);
      }
      c.stroke();
    }

    function drawFortress(p, t) {
      const px = p.xNorm * W;
      const py = p.y;
      const isTurn = state.phase === 'aim' && state.turn === p.idx;
      const dir = p.idx === 0 ? 1 : -1;

      c.save();

      // Active turn cartographic protractor arc
      if (isTurn) {
        const tip = getBarrelTip(p);
        c.save();
        c.translate(tip.bx, tip.by);
        c.strokeStyle = p.idx === 0 ? 'rgba(153, 27, 27, 0.35)' : 'rgba(30, 58, 95, 0.35)';
        c.lineWidth = 1.4;
        c.setLineDash([4, 4]);
        c.beginPath();
        if (dir === 1) {
          c.arc(0, 0, 52, -Math.PI * 0.5, 0);
        } else {
          c.arc(0, 0, 52, -Math.PI, -Math.PI * 0.5);
        }
        c.stroke();
        c.setLineDash([]);

        // Previous shot angle notch for bracketing
        if (p.prevAngle !== null) {
          const prad = (p.prevAngle * Math.PI) / 180;
          c.strokeStyle = 'rgba(74, 59, 44, 0.55)';
          c.lineWidth = 2;
          c.beginPath();
          c.moveTo(Math.cos(prad) * 44 * dir, -Math.sin(prad) * 44);
          c.lineTo(Math.cos(prad) * 58 * dir, -Math.sin(prad) * 58);
          c.stroke();
        }

        // Short ballistic preview dots (only initial 16% so wind still requires skill)
        const ammo = AMMO_TYPES[p.ammoIdx];
        const baseSpeed = lerp(220, 790, (p.power - 20) / 80) * ammo.speedMul * clamp(W / 900, 0.72, 1.18);
        let sx = tip.tx;
        let sy = tip.ty;
        let svx = tip.vxDir * baseSpeed;
        let svy = tip.vyDir * baseSpeed;
        c.restore();

        c.fillStyle = p.color;
        for (let step = 1; step <= 8; step++) {
          const dtStep = 0.042;
          svx += state.wind * WIND_ACCEL * dtStep;
          svy += GRAVITY * dtStep;
          sx += svx * dtStep;
          sy += svy * dtStep;
          c.globalAlpha = 1 - step / 9.5;
          c.beginPath();
          c.arc(sx, sy, 2.5 - step * 0.16, 0, Math.PI * 2);
          c.fill();
        }
        c.globalAlpha = 1;
      }

      // Cannon barrel
      const tip = getBarrelTip(p);
      c.strokeStyle = PAL.ink;
      c.lineWidth = 7;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(tip.bx, tip.by);
      c.lineTo(tip.tx, tip.ty);
      c.stroke();

      c.strokeStyle = p.color;
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(tip.bx, tip.by);
      c.lineTo(tip.tx, tip.ty);
      c.stroke();

      // Fortress stone base + battlements
      c.fillStyle = p.hitFlash > 0 ? '#ffffff' : p.color;
      c.strokeStyle = PAL.ink;
      c.lineWidth = 2;

      // Base bastion trapezoid
      c.beginPath();
      c.moveTo(px - 22, py + 2);
      c.lineTo(px - 17, py - 16);
      c.lineTo(px + 17, py - 16);
      c.lineTo(px + 22, py + 2);
      c.closePath();
      c.fill();
      c.stroke();

      // Turret dome
      c.beginPath();
      c.arc(px, py - 16, 10, Math.PI, 0);
      c.closePath();
      c.fill();
      c.stroke();

      // Battlement merlons
      c.fillStyle = PAL.paper;
      for (const ox of [-11, 0, 11]) {
        c.fillRect(px + ox - 2.5, py - 11, 5, 5);
      }

      // Wind-reactive pennant flag
      const fx = px - dir * 13;
      const fy = py - 16;
      c.strokeStyle = PAL.ink;
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(fx, fy);
      c.lineTo(fx, fy - 24);
      c.stroke();

      const flagBend = clamp(state.wind * 3.2, -18, 18) + Math.sin(t * 7 + p.idx) * 2.5;
      c.fillStyle = p.color;
      c.beginPath();
      c.moveTo(fx, fy - 24);
      c.lineTo(fx + (Math.abs(flagBend) < 3 ? dir * 12 : flagBend), fy - 20);
      c.lineTo(fx, fy - 15);
      c.closePath();
      c.fill();

      // HP bar under fortress
      const bw = 48;
      const bh = 6;
      const bx = px - bw * 0.5;
      const by = py + 9;
      c.fillStyle = 'rgba(45, 36, 28, 0.25)';
      c.fillRect(bx, by, bw, bh);
      c.fillStyle = p.hp > 35 ? p.color : PAL.fire;
      c.fillRect(bx, by, bw * (p.hp / p.maxHp), bh);
      c.strokeStyle = PAL.ink;
      c.lineWidth = 1;
      c.strokeRect(bx, by, bw, bh);

      c.fillStyle = PAL.ink;
      c.font = '700 10px ui-monospace, Menlo, monospace';
      c.textAlign = 'center';
      c.fillText(`${p.hp} HP`, px, by + 16);

      // Active turn indicator chevron above fortress
      if (isTurn) {
        const bob = Math.sin(t * 6) * 4;
        c.fillStyle = p.color;
        c.beginPath();
        c.moveTo(px, py - 46 + bob);
        c.lineTo(px - 7, py - 56 + bob);
        c.lineTo(px + 7, py - 56 + bob);
        c.closePath();
        c.fill();
      }

      c.restore();
    }

    function drawTrailsAndProjectiles() {
      // Previous ink trails (dashed faded cartographic arcs)
      for (const tr of lastTrails) {
        if (!tr || tr.pts.length < 2) continue;
        c.save();
        c.strokeStyle = tr.color;
        c.globalAlpha = 0.26;
        c.lineWidth = 1.6;
        c.setLineDash([5, 5]);
        c.beginPath();
        c.moveTo(tr.pts[0].x, tr.pts[0].y);
        for (let i = 1; i < tr.pts.length; i++) {
          c.lineTo(tr.pts[i].x, tr.pts[i].y);
        }
        c.stroke();
        c.restore();
      }

      // Active shells
      for (const proj of projectiles) {
        c.save();
        if (proj.trail.length > 1) {
          c.strokeStyle = state.players[proj.owner].color;
          c.globalAlpha = 0.7;
          c.lineWidth = 2.2;
          c.beginPath();
          c.moveTo(proj.trail[0].x, proj.trail[0].y);
          for (let i = 1; i < proj.trail.length; i++) {
            c.lineTo(proj.trail[i].x, proj.trail[i].y);
          }
          c.stroke();
        }
        c.globalAlpha = 1;
        c.fillStyle = PAL.ink;
        c.beginPath();
        c.arc(proj.x, proj.y, proj.ammo.id === 'heavy' ? 5.8 : 4.2, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = PAL.fire;
        c.beginPath();
        c.arc(proj.x - proj.vx * 0.008, proj.y - proj.vy * 0.008, 2.8, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }
    }

    function drawHUD() {
      const p1 = state.players[0];
      const p2 = state.players[1];
      const active = state.players[state.turn];
      const pad = 14;

      // Top cartographic header bar
      // P1 Score plaque (left)
      const plaqueW = Math.min(205, W * 0.29);
      const plaqueH = 54;
      const drawPlaque = (p, x, alignRight) => {
        const isAct = state.turn === p.idx && state.phase === 'aim';
        c.save();
        c.fillStyle = isAct ? PAL.cream : 'rgba(243, 235, 216, 0.86)';
        c.strokeStyle = isAct ? p.color : PAL.inkSoft;
        c.lineWidth = isAct ? 2.5 : 1.2;
        c.fillRect(x, pad, plaqueW, plaqueH);
        c.strokeRect(x, pad, plaqueW, plaqueH);

        // Color ribbon
        c.fillStyle = p.color;
        c.fillRect(alignRight ? x + plaqueW - 6 : x, pad, 6, plaqueH);

        const tx = alignRight ? x + plaqueW - 14 : x + 14;
        c.textAlign = alignRight ? 'right' : 'left';
        c.fillStyle = p.color;
        c.font = '800 13px "PingFang SC", system-ui, sans-serif';
        c.fillText(p.name, tx, pad + 20);

        // Round win pips (BO5: 3 pips)
        for (let i = 0; i < WINS_NEEDED; i++) {
          const px = alignRight ? tx - i * 16 - 5 : tx + i * 16 + 5;
          const py = pad + 38;
          c.beginPath();
          c.arc(px, py, 5, 0, Math.PI * 2);
          if (i < p.wins) {
            c.fillStyle = p.color;
            c.fill();
          } else {
            c.strokeStyle = PAL.inkSoft;
            c.lineWidth = 1.4;
            c.stroke();
          }
        }

        // Big score number on inner corner
        c.textAlign = alignRight ? 'left' : 'right';
        c.fillStyle = PAL.ink;
        c.font = '900 26px Georgia, serif';
        c.fillText(String(p.wins), alignRight ? x + 12 : x + plaqueW - 12, pad + 37);
        c.restore();
      };

      drawPlaque(p1, pad, false);
      drawPlaque(p2, W - pad - plaqueW, true);

      // Center Wind & Turn Instrument
      const cw = Math.min(210, W * 0.30);
      const cx = W * 0.5 - cw * 0.5;
      c.save();
      c.fillStyle = 'rgba(250, 244, 230, 0.92)';
      c.strokeStyle = PAL.ink;
      c.lineWidth = 1.5;
      c.fillRect(cx, pad, cw, plaqueH);
      c.strokeRect(cx, pad, cw, plaqueH);

      c.fillStyle = PAL.inkSoft;
      c.font = '700 11px "PingFang SC", system-ui, sans-serif';
      c.textAlign = 'center';
      c.fillText(`第 ${state.round} 局 (五局三胜) · 山谷风向`, W * 0.5, pad + 17);

      // Wind arrow gauge
      const windNorm = clamp(state.wind / 6.5, -1, 1);
      const barW = cw * 0.54;
      const bx = W * 0.5 - barW * 0.5;
      const by = pad + 31;
      c.fillStyle = 'rgba(74, 59, 44, 0.14)';
      c.fillRect(bx, by - 4, barW, 8);
      c.strokeStyle = PAL.inkSoft;
      c.beginPath();
      c.moveTo(W * 0.5, by - 7);
      c.lineTo(W * 0.5, by + 7);
      c.stroke();

      c.fillStyle = Math.abs(state.wind) > 3.5 ? PAL.p1 : PAL.p2;
      c.fillRect(W * 0.5, by - 4, windNorm * (barW * 0.5), 8);

      const wLabel = Math.abs(state.wind) < 0.2 ? '无风 0.0' : `${state.wind > 0 ? '东风 →' : '← 西风'} ${Math.abs(state.wind).toFixed(1)}`;
      c.fillStyle = PAL.ink;
      c.font = '700 11px ui-monospace, Menlo, monospace';
      c.fillText(wLabel, W * 0.5, pad + 49);
      c.restore();

      // Active Turn Artillery Console (bottom-center floating card)
      if (state.phase === 'aim') {
        const panelW = Math.min(540, W - 28);
        const panelH = 54;
        const px = W * 0.5 - panelW * 0.5;
        const py = H - panelH - 12;

        c.save();
        c.fillStyle = 'rgba(250, 244, 230, 0.94)';
        c.strokeStyle = active.color;
        c.lineWidth = 2;
        c.fillRect(px, py, panelW, panelH);
        c.strokeRect(px, py, panelW, panelH);

        // Active player badge + Angle / Power readout
        c.fillStyle = active.color;
        c.font = '800 13px "PingFang SC", system-ui, sans-serif';
        c.textAlign = 'left';
        c.fillText(`${active.short}瞄准`, px + 12, py + 21);

        c.fillStyle = PAL.ink;
        c.font = '700 12px ui-monospace, Menlo, monospace';
        c.fillText(`仰角 ${Math.round(active.angle)}°   力度 ${Math.round(active.power)}%`, px + 12, py + 41);

        // Ammo buttons
        ammoBtnRects = [];
        const btnW = Math.min(72, panelW * 0.145);
        const startX = px + panelW * 0.42;
        for (let i = 0; i < AMMO_TYPES.length; i++) {
          const a = AMMO_TYPES[i];
          const stock = active.ammoStock[i];
          const rx = startX + i * (btnW + 6);
          const ry = py + 10;
          const rh = 34;
          ammoBtnRects.push({ x: rx, y: ry, w: btnW, h: rh, idx: i });

          const selected = active.ammoIdx === i;
          const empty = !a.infinite && stock <= 0;
          c.fillStyle = selected ? active.color : (empty ? 'rgba(74,59,44,0.08)' : PAL.paper);
          c.strokeStyle = selected ? PAL.ink : PAL.inkSoft;
          c.lineWidth = selected ? 1.8 : 1;
          c.fillRect(rx, ry, btnW, rh);
          c.strokeRect(rx, ry, btnW, rh);

          c.fillStyle = selected ? '#fff' : (empty ? 'rgba(74,59,44,0.38)' : PAL.ink);
          c.font = '700 11px "PingFang SC", system-ui, sans-serif';
          c.textAlign = 'center';
          c.fillText(a.short, rx + btnW * 0.5, ry + 15);
          c.font = '600 10px ui-monospace, Menlo, monospace';
          c.fillText(a.infinite ? '∞' : `×${stock}`, rx + btnW * 0.5, ry + 29);
        }

        // Fire button
        const fbw = Math.min(82, panelW * 0.16);
        const fbx = px + panelW - fbw - 10;
        const fby = py + 10;
        fireBtnRect = { x: fbx, y: fby, w: fbw, h: 34 };
        c.fillStyle = active.color;
        c.fillRect(fbx, fby, fbw, 34);
        c.strokeStyle = PAL.ink;
        c.lineWidth = 1.5;
        c.strokeRect(fbx, fby, fbw, 34);
        c.fillStyle = '#fff';
        c.font = '800 12px "PingFang SC", system-ui, sans-serif';
        c.textAlign = 'center';
        c.fillText('开炮 [空格]', fbx + fbw * 0.5, fby + 21);

        // Keycap hint above panel
        c.fillStyle = 'rgba(45, 36, 28, 0.72)';
        c.font = '600 11px "PingFang SC", system-ui, sans-serif';
        c.textAlign = 'center';
        c.fillText('↑↓ / WS 调仰角  ·  ←→ / AD 调力度  ·  1/2/3 切弹药  ·  空格/回车 开炮', W * 0.5, py - 7);
        c.restore();
      }
    }

    function drawOverlays() {
      if (state.phase === 'roundover') {
        const bw = Math.min(440, W - 40);
        const bh = 96;
        const bx = W * 0.5 - bw * 0.5;
        const by = H * 0.34 - bh * 0.5;
        const winColor = state.players[state.roundWinner].color;
        c.save();
        c.fillStyle = 'rgba(250, 244, 230, 0.95)';
        c.strokeStyle = winColor;
        c.lineWidth = 3;
        c.fillRect(bx, by, bw, bh);
        c.strokeRect(bx, by, bw, bh);
        c.fillStyle = winColor;
        c.font = '900 20px "PingFang SC", Georgia, serif';
        c.textAlign = 'center';
        c.fillText(state.bannerText, W * 0.5, by + 40);
        c.fillStyle = PAL.inkSoft;
        c.font = '600 13px "PingFang SC", system-ui, sans-serif';
        c.fillText(state.bannerSub, W * 0.5, by + 68);
        c.restore();
      } else if (state.phase === 'matchover') {
        c.save();
        c.fillStyle = 'rgba(45, 36, 28, 0.58)';
        c.fillRect(0, 0, W, H);

        const cw = Math.min(460, W - 36);
        const ch = 250;
        const cx = W * 0.5 - cw * 0.5;
        const cy = H * 0.5 - ch * 0.5;
        const winner = state.players[state.matchWinner];
        const p1 = state.players[0];
        const p2 = state.players[1];

        c.fillStyle = PAL.cream;
        c.strokeStyle = winner.color;
        c.lineWidth = 4;
        c.fillRect(cx, cy, cw, ch);
        c.strokeRect(cx + 6, cy + 6, cw - 12, ch - 12);

        c.fillStyle = winner.color;
        c.font = '900 26px "PingFang SC", Georgia, serif';
        c.textAlign = 'center';
        c.fillText(state.bannerText, W * 0.5, cy + 52);

        c.fillStyle = PAL.ink;
        c.font = '800 32px Georgia, serif';
        c.fillText(`P1  ${p1.wins}  :  ${p2.wins}  P2`, W * 0.5, cy + 98);

        c.fillStyle = PAL.inkSoft;
        c.font = '600 13px "PingFang SC", system-ui, sans-serif';
        const acc1 = p1.shots ? Math.round((p1.hits / p1.shots) * 100) : 0;
        const acc2 = p2.shots ? Math.round((p2.hits / p2.shots) * 100) : 0;
        c.fillText(`红方命中率 ${acc1}% (总伤 ${p1.totalDmg})   |   蓝方命中率 ${acc2}% (总伤 ${p2.totalDmg})`, W * 0.5, cy + 136);

        // Instant Rematch button
        const bw = 188;
        const bh = 44;
        const bx = W * 0.5 - bw * 0.5;
        const by = cy + ch - 68;
        rematchRect = { x: bx, y: by, w: bw, h: bh };

        c.fillStyle = winner.color;
        c.fillRect(bx, by, bw, bh);
        c.strokeStyle = PAL.ink;
        c.lineWidth = 2;
        c.strokeRect(bx, by, bw, bh);

        c.fillStyle = '#fff';
        c.font = '800 15px "PingFang SC", system-ui, sans-serif';
        c.fillText('再来一战 [空格 / R]', W * 0.5, by + 27);
        c.restore();
      }
    }

    function render(t) {
      c.save();
      if (state.shake > 0.2) {
        c.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
      }

      drawBackground();
      drawTerrain();
      drawTrailsAndProjectiles();
      for (const p of state.players) drawFortress(p, t);

      // Particles
      for (const pt of particles) {
        c.save();
        c.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
        if (pt.ring) {
          c.strokeStyle = pt.color;
          c.lineWidth = 2.5;
          c.beginPath();
          c.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
          c.stroke();
        } else {
          c.fillStyle = pt.color;
          c.beginPath();
          c.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
          c.fill();
        }
        c.restore();
      }

      // Floating combat callouts
      for (const fl of floaters) {
        c.save();
        c.globalAlpha = clamp(fl.life / (fl.maxLife * 0.45), 0, 1);
        c.font = `800 ${fl.size}px "PingFang SC", system-ui, sans-serif`;
        c.textAlign = 'center';
        c.lineWidth = 3;
        c.strokeStyle = PAL.cream;
        c.strokeText(fl.text, fl.x, fl.y);
        c.fillStyle = fl.color;
        c.fillText(fl.text, fl.x, fl.y);
        c.restore();
      }

      c.restore();

      drawHUD();
      drawOverlays();
    }

    function mapDirKey(e) {
      const code = e.code || '';
      const key = (e.key || '').toLowerCase();
      if (code === 'ArrowUp' || code === 'KeyW' || key === 'w') return 'up';
      if (code === 'ArrowDown' || code === 'KeyS' || key === 's') return 'down';
      if (code === 'ArrowLeft' || code === 'KeyA' || key === 'a') return 'left';
      if (code === 'ArrowRight' || code === 'KeyD' || key === 'd') return 'right';
      return null;
    }

    ctx.onKey((e) => {
      const code = e.code || '';
      const key = (e.key || '').toLowerCase();
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code) || key === ' ') {
        e.preventDefault();
      }

      if (state.phase === 'matchover') {
        if (!e.repeat && (code === 'Space' || code === 'Enter' || code === 'KeyR' || key === 'r')) {
          ctx.audio.sfx('click', 'paper');
          resetRound(false);
        }
        return;
      }

      if (e.__arcadeSide && ((e.__arcadeSide === 'P1' && state.turn !== 0) || (e.__arcadeSide === 'P2' && state.turn !== 1))) {
        return;
      }

      const dir = mapDirKey(e);
      if (dir) {
        heldKeys.add(dir);
        return;
      }

      if (!e.repeat && state.phase === 'aim') {
        const p = state.players[state.turn];
        if (code === 'Space' || code === 'Enter' || key === ' ') {
          fireActiveCannon();
        } else if (code === 'Digit1' || key === '1') {
          p.ammoIdx = 0;
          ctx.audio.sfx('click', 'paper');
        } else if ((code === 'Digit2' || key === '2') && p.ammoStock[1] > 0) {
          p.ammoIdx = 1;
          ctx.audio.sfx('click', 'paper');
        } else if ((code === 'Digit3' || key === '3') && p.ammoStock[2] > 0) {
          p.ammoIdx = 2;
          ctx.audio.sfx('click', 'paper');
        } else if (code === 'Tab') {
          e.preventDefault();
          for (let k = 1; k <= 3; k++) {
            const ni = (p.ammoIdx + k) % 3;
            if (AMMO_TYPES[ni].infinite || p.ammoStock[ni] > 0) {
              p.ammoIdx = ni;
              ctx.audio.sfx('click', 'paper');
              break;
            }
          }
        }
      }
    }, 'keydown');

    ctx.onKey((e) => {
      const dir = mapDirKey(e);
      if (dir) heldKeys.delete(dir);
    }, 'keyup');

    function handlePointerDown(e) {
      const rect = view.canvas.getBoundingClientRect();
      const x = (e.clientX - rect.left) * (W / (rect.width || W));
      const y = (e.clientY - rect.top) * (H / (rect.height || H));

      if (state.phase === 'matchover') {
        if (x >= rematchRect.x && x <= rematchRect.x + rematchRect.w &&
            y >= rematchRect.y && y <= rematchRect.y + rematchRect.h) {
          ctx.audio.sfx('click', 'paper');
          resetRound(false);
        }
        return;
      }

      if (e.__arcadeSide && ((e.__arcadeSide === 'P1' && state.turn !== 0) || (e.__arcadeSide === 'P2' && state.turn !== 1))) {
        return;
      }

      if (state.phase === 'aim') {
        const p = state.players[state.turn];
        for (const b of ammoBtnRects) {
          if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
            if (AMMO_TYPES[b.idx].infinite || p.ammoStock[b.idx] > 0) {
              p.ammoIdx = b.idx;
              ctx.audio.sfx('click', 'paper');
            }
            return;
          }
        }
        if (x >= fireBtnRect.x && x <= fireBtnRect.x + fireBtnRect.w &&
            y >= fireBtnRect.y && y <= fireBtnRect.y + fireBtnRect.h) {
          fireActiveCannon();
        }
      }
    }

    view.canvas.addEventListener('pointerdown', handlePointerDown);
    ctx.addCleanup(() => view.canvas.removeEventListener('pointerdown', handlePointerDown));

    ctx.onResize(() => {
      const sz = view.resize();
      W = sz.w;
      H = sz.h;
      if (state) {
        for (const p of state.players) {
          p.y = terrainYAtX(p.xNorm * W);
        }
      }
      initWindStreaks();
    });

    buildPaperNoise();
    initWindStreaks();
    resetRound(false);

    ctx.raf((dt, t) => {
      update(dt);
      render(t);
    });

    return {
      destroy() {},
      restart() {
        heldKeys.clear();
        resetRound(false);
      },
    };
  },
};
