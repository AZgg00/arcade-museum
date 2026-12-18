// g055 - 深渊荧光潜水 (Abyssal Biolum Diver)
// Style: 深海生物荧光插画 (Deep-Sea Bioluminescent Watercolor Illustration)
// Palette: ['#030d1e', '#22d3ee', '#f472b6']

const ABYSS = '#030d1e';
const CYAN = '#22d3ee';
const PINK = '#f472b6';
const VIOLET = '#a78bfa';
const GOLD = '#fde047';

const WORLD_W = 920;
const SURFACE_Y = 90;
const MAX_DEPTH = 2480;
const WIN_SCORE = 2400;

const RELIC_TYPES = [
  { name: '沉船金币', val: 120, color: GOLD, glow: 'rgba(253,224,71,0.55)', r: 10 },
  { name: '珊瑚圣杯', val: 180, color: PINK, glow: 'rgba(244,114,182,0.55)', r: 11 },
  { name: '星盘罗盘', val: 280, color: CYAN, glow: 'rgba(34,211,238,0.6)', r: 12 },
  { name: '蓝晶宝匣', val: 380, color: VIOLET, glow: 'rgba(167,139,250,0.65)', r: 13 },
  { name: '深渊王冠', val: 560, color: GOLD, glow: 'rgba(253,224,71,0.75)', r: 15 },
];

export default {
  id: 'g055',
  mount(container, ctx) {
    const { clamp, lerp, dist, createSeededRng } = ctx.utils;
    const view = ctx.utils.createHiDPICanvas(container);
    const { canvas } = view;
    const g = view.ctx;
    let W = view.w;
    let H = view.h;

    const keys = new Set();
    let state = null;

    // Smooth canyon wall width profile at any y
    function getWallBounds(y) {
      if (y < SURFACE_Y + 60) return { left: 40, right: WORLD_W - 40 };
      const t = clamp((y - SURFACE_Y) / MAX_DEPTH, 0, 1);
      const narrow = lerp(55, 195, Math.pow(t, 0.85));
      const swayL = Math.sin(y * 0.0045) * 58 + Math.cos(y * 0.011) * 28;
      const swayR = Math.cos(y * 0.0041 + 1.2) * 58 + Math.sin(y * 0.0095) * 26;
      const left = clamp(narrow + swayL, 42, WORLD_W * 0.42);
      const right = clamp(WORLD_W - narrow + swayR, WORLD_W * 0.58, WORLD_W - 42);
      return { left, right };
    }

    function buildWorld(seed) {
      const rng = createSeededRng(seed);
      const relics = [];
      const vents = [];
      const jellies = [];
      const anglers = [];
      const wrecks = [];
      const plankton = [];

      // Sunken shipwrecks as visual landmarks
      const wreckDepths = [520, 1180, 1840, 2320];
      wreckDepths.forEach((wy, idx) => {
        const b = getWallBounds(wy);
        const side = idx % 2 === 0 ? 1 : -1;
        const wx = side > 0 ? b.left + 95 : b.right - 95;
        wrecks.push({ x: wx, y: wy, tilt: side * 0.22, size: 58 + idx * 8 });
      });

      // 16 relics distributed across 3 depth zones
      for (let i = 0; i < 16; i++) {
        const frac = (i + 0.6) / 16.4;
        const y = SURFACE_Y + 190 + frac * (MAX_DEPTH - 240);
        const b = getWallBounds(y);
        const x = lerp(b.left + 44, b.right - 44, rng());
        const tier = y > 1850 ? 4 : y > 1350 ? 3 : y > 880 ? 2 : y > 480 ? 1 : 0;
        const def = RELIC_TYPES[tier];
        relics.push({ x, y, ...def, bob: rng() * 6.28, taken: false });
      }

      // 7 hydrothermal oxygen vents along trench walls
      for (let i = 0; i < 7; i++) {
        const y = SURFACE_Y + 340 + i * 310;
        const b = getWallBounds(y);
        const onLeft = i % 2 === 0;
        vents.push({
          x: onLeft ? b.left + 32 : b.right - 32,
          y,
          pulse: rng() * 6.28,
        });
      }

      // 15 bioluminescent jellyfish
      for (let i = 0; i < 15; i++) {
        const y = SURFACE_Y + 230 + (i / 15) * (MAX_DEPTH - 340);
        const b = getWallBounds(y);
        const cx = lerp(b.left + 55, b.right - 55, rng());
        jellies.push({
          x: cx, y, baseX: cx, baseY: y,
          ampX: 36 + rng() * 55, ampY: 16 + rng() * 24,
          spd: 0.7 + rng() * 0.7, phase: rng() * 6.28,
          r: 17 + rng() * 7, pink: rng() > 0.35,
        });
      }

      // 8 abyssal anglerfish in twilight & abyss zones
      for (let i = 0; i < 8; i++) {
        const y = 780 + i * 215;
        const b = getWallBounds(y);
        const x = lerp(b.left + 70, b.right - 70, rng());
        anglers.push({
          x, y, vx: (rng() > 0.5 ? 1 : -1) * 44, vy: 0,
          homeY: y, dir: rng() > 0.5 ? 1 : -1,
          lungeCd: 0, aggro: 0, phase: rng() * 6.28, r: 20,
        });
      }

      // Ambient drifting bioluminescent plankton
      for (let i = 0; i < 130; i++) {
        plankton.push({
          x: rng() * WORLD_W,
          y: SURFACE_Y + rng() * MAX_DEPTH,
          r: 1 + rng() * 2.2,
          phase: rng() * 6.28,
          color: rng() > 0.5 ? CYAN : rng() > 0.4 ? PINK : VIOLET,
        });
      }

      return { relics, vents, jellies, anglers, wrecks, plankton };
    }

    function initState() {
      const world = buildWorld(Math.floor(Math.random() * 99999) + 1);
      state = {
        phase: 'playing', // playing | won | gameover
        time: 0,
        score: 0,
        bankedCount: 0,
        maxDepthHit: 0,
        shake: 0,
        camX: WORLD_W / 2,
        camY: SURFACE_Y + 90,
        diver: {
          x: WORLD_W / 2,
          y: SURFACE_Y + 26,
          vx: 0,
          vy: 0,
          angle: Math.PI / 2,
          o2: 100,
          maxO2: 100,
          carry: [],
          maxCarry: 5,
          invuln: 0,
          dashCd: 0,
          dashTimer: 0,
          finPhase: 0,
          gearLv: 1,
        },
        ...world,
        bubbles: [],
        popups: [],
      };
      ctx.reportState('playing');
      ctx.reportScore(0);
      updateHud();
    }

    function updateHud() {
      if (!state) return;
      const d = state.diver;
      const depthM = Math.max(0, Math.round((d.y - SURFACE_Y) * 0.4));
      const carryVal = d.carry.reduce((s, r) => s + r.val, 0);
      ctx.setHudInfo(
        `深度 ${depthM}m | 氧气 ${Math.ceil(d.o2)}/${d.maxO2} | 携带 ${d.carry.length}/${d.maxCarry}(+${carryVal}) | 已入库 ${state.score}/${WIN_SCORE}`
      );
    }

    function addPopup(x, y, text, color = CYAN) {
      state.popups.push({ x, y, text, color, life: 1.15, maxLife: 1.15 });
    }

    function spawnBubble(x, y, r = 3, vy = -45) {
      if (state.bubbles.length > 140) state.bubbles.shift();
      state.bubbles.push({
        x: x + (Math.random() - 0.5) * 8,
        y,
        r,
        vx: (Math.random() - 0.5) * 16,
        vy: vy - Math.random() * 25,
        life: 1.2 + Math.random() * 1.1,
        maxLife: 2.3,
      });
    }

    function triggerDash() {
      const d = state.diver;
      if (state.phase !== 'playing' || d.dashCd > 0 || d.o2 < 8) return;
      let ix = 0, iy = 0;
      if (keys.has('ArrowLeft') || keys.has('KeyA')) ix -= 1;
      if (keys.has('ArrowRight') || keys.has('KeyD')) ix += 1;
      if (keys.has('ArrowUp') || keys.has('KeyW')) iy -= 1;
      if (keys.has('ArrowDown') || keys.has('KeyS')) iy += 1;
      const ang = ix || iy ? Math.atan2(iy, ix) : d.angle;
      d.vx = Math.cos(ang) * 320;
      d.vy = Math.sin(ang) * 320;
      d.o2 = Math.max(1, d.o2 - 5);
      d.dashCd = 0.75;
      d.dashTimer = 0.2;
      for (let i = 0; i < 8; i++) spawnBubble(d.x, d.y, 2 + Math.random() * 3.5, -20);
      ctx.audio.sfx('jump', 'ink');
    }

    function update(dt) {
      if (!state || state.phase !== 'playing') return;
      const d = state.diver;
      state.time += dt;
      state.shake = Math.max(0, state.shake - dt * 20);
      d.invuln = Math.max(0, d.invuln - dt);
      d.dashCd = Math.max(0, d.dashCd - dt);
      d.dashTimer = Math.max(0, d.dashTimer - dt);

      // Input & underwater swim physics
      let ix = 0, iy = 0;
      if (keys.has('ArrowLeft') || keys.has('KeyA')) ix -= 1;
      if (keys.has('ArrowRight') || keys.has('KeyD')) ix += 1;
      if (keys.has('ArrowUp') || keys.has('KeyW')) iy -= 1;
      if (keys.has('ArrowDown') || keys.has('KeyS')) iy += 1;
      const carryDrag = 1 - d.carry.length * 0.045;
      const gearBoost = 1 + (d.gearLv - 1) * 0.14;
      const accel = 460 * carryDrag * gearBoost;
      if (ix || iy) {
        const len = Math.hypot(ix, iy);
        ix /= len;
        iy /= len;
        d.vx += ix * accel * dt;
        d.vy += iy * accel * dt;
        const targetAng = Math.atan2(iy, ix);
        let diff = targetAng - d.angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        d.angle += diff * Math.min(1, dt * 9);
        d.finPhase += dt * 13;
        if (Math.random() < dt * 7) spawnBubble(d.x - Math.cos(d.angle) * 14, d.y - Math.sin(d.angle) * 14, 2.2);
      } else {
        d.finPhase += dt * 3;
      }

      // Subtle buoyancy near surface & smooth water drag
      const drag = Math.pow(d.dashTimer > 0 ? 0.25 : 0.045, dt);
      d.vx *= drag;
      d.vy *= drag;
      d.x += d.vx * dt;
      d.y += d.vy * dt;

      // Clamp to canyon walls & ocean floor/surface
      d.y = clamp(d.y, SURFACE_Y - 10, MAX_DEPTH + SURFACE_Y - 40);
      const b = getWallBounds(d.y);
      if (d.x < b.left + 16) { d.x = b.left + 16; d.vx = Math.max(0, d.vx); }
      if (d.x > b.right - 16) { d.x = b.right - 16; d.vx = Math.min(0, d.vx); }

      const depthRatio = clamp((d.y - SURFACE_Y) / MAX_DEPTH, 0, 1);
      state.maxDepthHit = Math.max(state.maxDepthHit, Math.round((d.y - SURFACE_Y) * 0.4));

      // Surface extraction & oxygen refill
      if (d.y <= SURFACE_Y + 26) {
        d.o2 = Math.min(d.maxO2, d.o2 + 48 * dt);
        if (d.carry.length > 0) {
          const gain = d.carry.reduce((s, r) => s + r.val, 0);
          const cnt = d.carry.length;
          d.carry = [];
          state.score += gain;
          state.bankedCount += cnt;
          ctx.reportScore(state.score);
          ctx.audio.sfx('score', 'guzheng');
          addPopup(d.x, d.y - 26, `打捞入库 +${gain}！`, GOLD);
          // Auto gear upgrade milestones
          const newLv = state.score >= 1400 ? 3 : state.score >= 600 ? 2 : 1;
          if (newLv > d.gearLv) {
            d.gearLv = newLv;
            d.maxO2 = 100 + (newLv - 1) * 35;
            d.o2 = d.maxO2;
            d.maxCarry = 5 + (newLv - 1);
            addPopup(d.x, d.y - 50, `潜具升级 Mk.${newLv}！氧气/脚蹼强化`, CYAN);
            ctx.audio.sfx('bell', 'ink');
          }
          if (state.score >= WIN_SCORE || state.relics.every((r) => r.taken)) {
            state.phase = 'won';
            ctx.audio.sfx('win', 'guzheng');
            ctx.reportState('won');
            updateHud();
            return;
          }
        }
      } else {
        // Oxygen drain scales with depth pressure
        const drain = (3.4 + depthRatio * 4.4) / (1 + (d.gearLv - 1) * 0.12);
        d.o2 -= drain * dt;
        if (Math.random() < dt * 2.5) spawnBubble(d.x, d.y - 10, 2.5);
        if (d.o2 <= 0) {
          d.o2 = 0;
          state.phase = 'gameover';
          ctx.audio.sfx('lose', 'ink');
          ctx.reportState('gameover');
          updateHud();
          return;
        }
      }

      // Hydrothermal oxygen vents
      for (const v of state.vents) {
        v.pulse += dt * 3;
        if (Math.random() < dt * 4.5 && Math.abs(v.y - d.y) < H) {
          spawnBubble(v.x, v.y - 6, 2.5 + Math.random() * 3, -65);
        }
        if (Math.abs(d.x - v.x) < 34 && d.y < v.y + 12 && d.y > v.y - 110) {
          d.o2 = Math.min(d.maxO2, d.o2 + 24 * dt);
        }
      }

      // Collect relics
      for (const r of state.relics) {
        if (r.taken) continue;
        r.bob += dt * 2.6;
        if (dist(d.x, d.y, r.x, r.y) < r.r + 20) {
          if (d.carry.length < d.maxCarry) {
            r.taken = true;
            d.carry.push(r);
            ctx.audio.sfx('coin', 'guzheng');
            addPopup(r.x, r.y - 14, `${r.name} +${r.val}`, r.color);
          } else if (state.popups.length < 3) {
            addPopup(d.x, d.y - 24, '背囊已满！速浮出水面', PINK);
          }
        }
      }

      // Jellyfish patrol & sting
      for (const j of state.jellies) {
        j.phase += dt * j.spd;
        j.x = j.baseX + Math.sin(j.phase) * j.ampX;
        j.y = j.baseY + Math.cos(j.phase * 1.4) * j.ampY;
        const jb = getWallBounds(j.y);
        j.x = clamp(j.x, jb.left + 26, jb.right - 26);
        if (d.invuln <= 0 && dist(d.x, d.y, j.x, j.y) < j.r + 12) {
          hitDiver(j.x, j.y, 16, '水母电击！-16 O₂');
        }
      }

      // Anglerfish patrol & lunge AI
      for (const a of state.anglers) {
        a.phase += dt * 4;
        a.lungeCd = Math.max(0, a.lungeCd - dt);
        const dd = dist(d.x, d.y, a.x, a.y);
        if (dd < 210 && d.y > SURFACE_Y + 90) {
          a.aggro = Math.min(1, a.aggro + dt * 2.2);
          const ang = Math.atan2(d.y - a.y, d.x - a.x);
          const spd = a.lungeCd <= 0 && dd < 145 ? 165 : 92;
          if (a.lungeCd <= 0 && dd < 145) {
            a.lungeCd = 1.7;
            ctx.audio.sfx('hit', 'wood');
          }
          a.vx = lerp(a.vx, Math.cos(ang) * spd, dt * 3.5);
          a.vy = lerp(a.vy, Math.sin(ang) * spd, dt * 3.5);
          a.dir = a.vx >= 0 ? 1 : -1;
        } else {
          a.aggro = Math.max(0, a.aggro - dt);
          const ab = getWallBounds(a.y);
          if (a.x < ab.left + 48) a.dir = 1;
          if (a.x > ab.right - 48) a.dir = -1;
          a.vx = lerp(a.vx, a.dir * 52, dt * 2);
          a.vy = lerp(a.vy, (a.homeY - a.y) * 0.8 + Math.sin(a.phase) * 14, dt * 2);
        }
        a.x += a.vx * dt;
        a.y += a.vy * dt;
        const ab = getWallBounds(a.y);
        a.x = clamp(a.x, ab.left + 26, ab.right - 26);
        if (d.invuln <= 0 && dist(d.x, d.y, a.x, a.y) < a.r + 12) {
          hitDiver(a.x, a.y, 24, '灯笼鱼啃咬！-24 O₂');
        }
      }

      // Bubbles & popups
      for (let i = state.bubbles.length - 1; i >= 0; i--) {
        const bb = state.bubbles[i];
        bb.x += (bb.vx + Math.sin(state.time * 5 + i) * 12) * dt;
        bb.y += bb.vy * dt;
        bb.life -= dt;
        if (bb.life <= 0 || bb.y < SURFACE_Y) state.bubbles.splice(i, 1);
      }
      for (let i = state.popups.length - 1; i >= 0; i--) {
        const pp = state.popups[i];
        pp.y -= 28 * dt;
        pp.life -= dt;
        if (pp.life <= 0) state.popups.splice(i, 1);
      }

      // Smooth camera tracking
      const targetCamX = clamp(d.x, Math.min(WORLD_W / 2, W / 2), Math.max(WORLD_W / 2, WORLD_W - W / 2));
      const targetCamY = clamp(d.y + 35, H * 0.42, MAX_DEPTH + SURFACE_Y - H * 0.45);
      state.camX = lerp(state.camX, WORLD_W <= W ? WORLD_W / 2 : targetCamX, Math.min(1, dt * 6));
      state.camY = lerp(state.camY, targetCamY, Math.min(1, dt * 6));
      updateHud();
    }

    function hitDiver(hx, hy, o2Loss, msg) {
      const d = state.diver;
      d.o2 = Math.max(0, d.o2 - o2Loss);
      d.invuln = 1.1;
      state.shake = 9;
      const ang = Math.atan2(d.y - hy, d.x - hx);
      d.vx = Math.cos(ang) * 230;
      d.vy = Math.sin(ang) * 230;
      for (let i = 0; i < 12; i++) spawnBubble(d.x, d.y, 2.5 + Math.random() * 3, -55);
      addPopup(d.x, d.y - 24, msg, PINK);
      ctx.audio.sfx('explosion', 'ink');
    }

    function drawBackground(camTop) {
      const depthFrac = clamp((state.camY - SURFACE_Y) / MAX_DEPTH, 0, 1);
      const grad = g.createLinearGradient(0, 0, 0, H);
      if (depthFrac < 0.35) {
        grad.addColorStop(0, '#0c4a6e');
        grad.addColorStop(0.5, '#082647');
        grad.addColorStop(1, '#04142b');
      } else {
        grad.addColorStop(0, '#051933');
        grad.addColorStop(0.55, ABYSS);
        grad.addColorStop(1, '#01050d');
      }
      g.fillStyle = grad;
      g.fillRect(0, 0, W, H);

      // Sunlit sky & surface wave band
      const surfScreenY = SURFACE_Y - camTop;
      if (surfScreenY > -40) {
        const sky = g.createLinearGradient(0, 0, 0, Math.max(10, surfScreenY));
        sky.addColorStop(0, '#071b36');
        sky.addColorStop(1, '#164e63');
        g.fillStyle = sky;
        g.fillRect(0, 0, W, Math.max(0, surfScreenY));

        // Volumetric sunbeams underwater
        g.save();
        for (let i = 0; i < 5; i++) {
          const bx = W * (0.14 + i * 0.19) + Math.sin(state.time * 0.5 + i) * 28;
          const beam = g.createLinearGradient(bx, surfScreenY, bx + 40, surfScreenY + 380);
          beam.addColorStop(0, 'rgba(34,211,238,0.16)');
          beam.addColorStop(1, 'rgba(34,211,238,0)');
          g.fillStyle = beam;
          g.beginPath();
          g.moveTo(bx - 16, surfScreenY);
          g.lineTo(bx + 22, surfScreenY);
          g.lineTo(bx + 90, surfScreenY + 380);
          g.lineTo(bx - 48, surfScreenY + 380);
          g.closePath();
          g.fill();
        }
        g.restore();
      }
    }

    function drawCanyonWalls(camTop) {
      const step = 36;
      const yStart = Math.max(SURFACE_Y, Math.floor(camTop / step) * step - step);
      const yEnd = Math.min(MAX_DEPTH + SURFACE_Y + 80, camTop + H + step * 2);

      // Left rock wall
      g.fillStyle = '#071629';
      g.beginPath();
      g.moveTo(-200, yStart);
      for (let y = yStart; y <= yEnd; y += step) {
        g.lineTo(getWallBounds(y).left, y);
      }
      g.lineTo(-200, yEnd);
      g.closePath();
      g.fill();
      g.strokeStyle = 'rgba(34,211,238,0.28)';
      g.lineWidth = 2;
      g.beginPath();
      for (let y = yStart; y <= yEnd; y += step) {
        const x = getWallBounds(y).left;
        if (y === yStart) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.stroke();

      // Right rock wall
      g.fillStyle = '#071629';
      g.beginPath();
      g.moveTo(WORLD_W + 200, yStart);
      for (let y = yStart; y <= yEnd; y += step) {
        g.lineTo(getWallBounds(y).right, y);
      }
      g.lineTo(WORLD_W + 200, yEnd);
      g.closePath();
      g.fill();
      g.strokeStyle = 'rgba(244,114,182,0.24)';
      g.beginPath();
      for (let y = yStart; y <= yEnd; y += step) {
        const x = getWallBounds(y).right;
        if (y === yStart) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.stroke();

      // Ocean floor
      const floorY = MAX_DEPTH + SURFACE_Y - 18;
      if (floorY < yEnd + 80) {
        g.fillStyle = '#051020';
        g.fillRect(-100, floorY, WORLD_W + 200, 140);
        g.strokeStyle = 'rgba(34,211,238,0.35)';
        g.beginPath();
        g.moveTo(0, floorY);
        g.lineTo(WORLD_W, floorY);
        g.stroke();
      }
    }

    function drawBiolumEntities(camTop) {
      const d = state.diver;

      // Relics (glow brightly!)
      for (const r of state.relics) {
        if (r.taken || Math.abs(r.y - state.camY) > H * 0.72) continue;
        const ry = r.y + Math.sin(r.bob) * 4;
        const halo = g.createRadialGradient(r.x, ry, 2, r.x, ry, r.r * 3.1);
        halo.addColorStop(0, r.glow);
        halo.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = halo;
        g.beginPath();
        g.arc(r.x, ry, r.r * 3.1, 0, Math.PI * 2);
        g.fill();

        g.fillStyle = r.color;
        g.beginPath();
        g.moveTo(r.x, ry - r.r);
        g.lineTo(r.x + r.r * 0.85, ry);
        g.lineTo(r.x, ry + r.r);
        g.lineTo(r.x - r.r * 0.85, ry);
        g.closePath();
        g.fill();
        g.strokeStyle = '#ffffff';
        g.lineWidth = 1.5;
        g.stroke();
      }

      // Jellyfish
      for (const j of state.jellies) {
        if (Math.abs(j.y - state.camY) > H * 0.72) continue;
        const col = j.pink ? PINK : VIOLET;
        const pulse = Math.sin(j.phase * 2.5) * 0.14 + 1;
        g.save();
        g.translate(j.x, j.y);
        const glow = g.createRadialGradient(0, 0, 2, 0, 0, j.r * 2.6);
        glow.addColorStop(0, j.pink ? 'rgba(244,114,182,0.52)' : 'rgba(167,139,250,0.48)');
        glow.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = glow;
        g.beginPath();
        g.arc(0, 0, j.r * 2.6, 0, Math.PI * 2);
        g.fill();

        // Trailing tentacles
        g.strokeStyle = col;
        g.lineWidth = 1.8;
        for (let k = -2; k <= 2; k++) {
          g.beginPath();
          g.moveTo(k * 4.5, 4);
          g.quadraticCurveTo(k * 6 + Math.sin(j.phase * 3 + k) * 6, 16, k * 4 - Math.sin(j.phase * 3 + k) * 5, 28);
          g.stroke();
        }
        // Bell dome
        g.fillStyle = col;
        g.globalAlpha = 0.85;
        g.beginPath();
        g.ellipse(0, 0, j.r * pulse, j.r * 0.72 / pulse, 0, Math.PI, 0);
        g.closePath();
        g.fill();
        g.fillStyle = '#ffffff';
        g.globalAlpha = 0.65;
        g.beginPath();
        g.ellipse(-j.r * 0.28, -j.r * 0.25, j.r * 0.25, j.r * 0.14, -0.3, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }

      // Anglerfish
      for (const a of state.anglers) {
        if (Math.abs(a.y - state.camY) > H * 0.72) continue;
        g.save();
        g.translate(a.x, a.y);
        g.scale(a.dir, 1);

        // Glowing cyan lure bulb
        const lx = 28;
        const ly = -14 + Math.sin(a.phase * 1.5) * 4;
        const lureGlow = g.createRadialGradient(lx, ly, 2, lx, ly, 36);
        lureGlow.addColorStop(0, 'rgba(34,211,238,0.85)');
        lureGlow.addColorStop(1, 'rgba(34,211,238,0)');
        g.fillStyle = lureGlow;
        g.beginPath();
        g.arc(lx, ly, 36, 0, Math.PI * 2);
        g.fill();

        // Body silhouette
        g.fillStyle = '#111b33';
        g.strokeStyle = a.aggro > 0.3 ? PINK : 'rgba(34,211,238,0.5)';
        g.lineWidth = 1.6;
        g.beginPath();
        g.ellipse(0, 0, 22, 16, 0, 0, Math.PI * 2);
        g.fill();
        g.stroke();
        // Tail
        g.beginPath();
        g.moveTo(-20, 0);
        g.lineTo(-32, -10);
        g.lineTo(-32, 10);
        g.closePath();
        g.fill();
        // Stalk + bulb
        g.strokeStyle = CYAN;
        g.beginPath();
        g.moveTo(8, -12);
        g.quadraticCurveTo(22, -24, lx, ly);
        g.stroke();
        g.fillStyle = '#ffffff';
        g.beginPath();
        g.arc(lx, ly, 3.8, 0, Math.PI * 2);
        g.fill();
        // Glowing fierce eye & teeth
        g.fillStyle = PINK;
        g.beginPath();
        g.arc(9, -4, 3.2, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#e2e8f0';
        for (let t = 0; t < 4; t++) {
          g.fillRect(10 + t * 3, 5, 2, 4);
        }
        g.restore();
      }

      // Diver
      g.save();
      g.translate(d.x, d.y);
      g.rotate(d.angle);
      const blink = d.invuln > 0 && Math.floor(state.time * 20) % 2 === 0;
      const fin = Math.sin(d.finPhase) * 6;
      // Flippers
      g.fillStyle = PINK;
      g.beginPath();
      g.moveTo(-14, -4); g.lineTo(-24, -8 + fin); g.lineTo(-22, -1);
      g.moveTo(-14, 4); g.lineTo(-24, 8 - fin); g.lineTo(-22, 1);
      g.fill();
      // Suit body
      g.fillStyle = blink ? PINK : '#1e3a5f';
      g.strokeStyle = CYAN;
      g.lineWidth = 1.5;
      g.beginPath();
      g.roundRect(-14, -7, 22, 14, 6);
      g.fill();
      g.stroke();
      // O2 tank
      g.fillStyle = GOLD;
      g.fillRect(-10, -10, 12, 4);
      // Bathysphere helmet
      g.fillStyle = '#0f2942';
      g.beginPath();
      g.arc(10, 0, 8.5, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = CYAN;
      g.stroke();
      g.fillStyle = '#67e8f9';
      g.beginPath();
      g.arc(13, -1, 4.2, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }

    function render() {
      const d = state.diver;
      const sx = (Math.random() - 0.5) * state.shake;
      const sy = (Math.random() - 0.5) * state.shake;
      const camLeft = state.camX - W / 2;
      const camTop = state.camY - H / 2;

      drawBackground(camTop);

      g.save();
      g.translate(-camLeft + sx, -camTop + sy);

      // Sunken wrecks
      for (const wr of state.wrecks) {
        if (Math.abs(wr.y - state.camY) > H * 0.75) continue;
        g.save();
        g.translate(wr.x, wr.y);
        g.rotate(wr.tilt);
        g.fillStyle = '#0b1e36';
        g.strokeStyle = 'rgba(34,211,238,0.22)';
        g.lineWidth = 1.5;
        g.beginPath();
        g.moveTo(-wr.size, -8);
        g.lineTo(wr.size, -12);
        g.lineTo(wr.size * 0.72, 18);
        g.lineTo(-wr.size * 0.76, 18);
        g.closePath();
        g.fill();
        g.stroke();
        // Broken mast
        g.beginPath();
        g.moveTo(-6, -10); g.lineTo(-2, -48);
        g.moveTo(-22, -30); g.lineTo(18, -34);
        g.stroke();
        g.restore();
      }

      drawCanyonWalls(camTop);

      // Surface salvage boat + waves
      g.save();
      const bx = WORLD_W / 2;
      g.fillStyle = '#1e293b';
      g.strokeStyle = CYAN;
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(bx - 56, SURFACE_Y - 12);
      g.lineTo(bx + 56, SURFACE_Y - 12);
      g.lineTo(bx + 42, SURFACE_Y + 8);
      g.lineTo(bx - 42, SURFACE_Y + 8);
      g.closePath();
      g.fill();
      g.stroke();
      g.fillStyle = GOLD;
      g.fillRect(bx - 16, SURFACE_Y - 30, 32, 18);
      g.fillStyle = '#e0f2fe';
      g.font = 'bold 12px system-ui, sans-serif';
      g.textAlign = 'center';
      g.fillText('打捞母船（浮出补氧入库）', bx, SURFACE_Y - 38);
      // Surface shimmering wave
      g.strokeStyle = CYAN;
      g.lineWidth = 2.5;
      g.beginPath();
      for (let x = 0; x <= WORLD_W; x += 24) {
        const wy = SURFACE_Y + Math.sin(x * 0.03 + state.time * 2.5) * 4;
        if (x === 0) g.moveTo(x, wy);
        else g.lineTo(x, wy);
      }
      g.stroke();
      g.restore();

      // Hydrothermal oxygen vents
      for (const v of state.vents) {
        if (Math.abs(v.y - state.camY) > H * 0.75) continue;
        const glow = g.createRadialGradient(v.x, v.y, 4, v.x, v.y - 36, 65);
        glow.addColorStop(0, 'rgba(34,211,238,0.45)');
        glow.addColorStop(1, 'rgba(34,211,238,0)');
        g.fillStyle = glow;
        g.beginPath();
        g.arc(v.x, v.y - 24, 65, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = '#134e4a';
        g.beginPath();
        g.moveTo(v.x - 16, v.y + 12);
        g.lineTo(v.x - 8, v.y - 6);
        g.lineTo(v.x + 8, v.y - 6);
        g.lineTo(v.x + 16, v.y + 12);
        g.closePath();
        g.fill();
      }

      // Drifting bioluminescent plankton
      for (const pt of state.plankton) {
        if (Math.abs(pt.y - state.camY) > H * 0.65) continue;
        const a = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(state.time * 2 + pt.phase));
        g.globalAlpha = a;
        g.fillStyle = pt.color;
        g.beginPath();
        g.arc(pt.x + Math.sin(state.time + pt.phase) * 8, pt.y, pt.r, 0, Math.PI * 2);
        g.fill();
      }
      g.globalAlpha = 1;

      // Abyssal darkness veil (deep trenches become pitch dark outside headlamp!)
      const depthDark = clamp((d.y - SURFACE_Y - 260) / 1400, 0, 0.86);
      if (depthDark > 0.04) {
        const lampR = 195 + (d.gearLv - 1) * 42;
        const lx = d.x + Math.cos(d.angle) * 58;
        const ly = d.y + Math.sin(d.angle) * 58;
        const mask = g.createRadialGradient(lx, ly, 24, lx, ly, lampR);
        mask.addColorStop(0, 'rgba(2,7,18,0)');
        mask.addColorStop(0.55, `rgba(2,7,18,${depthDark * 0.45})`);
        mask.addColorStop(1, `rgba(2,7,18,${depthDark})`);
        g.fillStyle = mask;
        g.fillRect(camLeft - 30, camTop - 30, W + 60, H + 60);
      }

      // Headlamp soft watercolor cone
      g.save();
      g.translate(d.x, d.y);
      g.rotate(d.angle);
      const coneLen = 180 + (d.gearLv - 1) * 35;
      const cone = g.createLinearGradient(12, 0, coneLen, 0);
      cone.addColorStop(0, 'rgba(34,211,238,0.28)');
      cone.addColorStop(1, 'rgba(34,211,238,0)');
      g.fillStyle = cone;
      g.beginPath();
      g.moveTo(12, -4);
      g.lineTo(coneLen, -72);
      g.lineTo(coneLen, 72);
      g.lineTo(12, 4);
      g.closePath();
      g.fill();
      g.restore();

      // Glowing bioluminescent creatures & relics shine THROUGH abyssal darkness!
      drawBiolumEntities(camTop);

      // Bubbles
      g.strokeStyle = 'rgba(165,243,252,0.72)';
      g.lineWidth = 1.2;
      for (const bb of state.bubbles) {
        g.globalAlpha = clamp(bb.life / bb.maxLife, 0, 1);
        g.beginPath();
        g.arc(bb.x, bb.y, bb.r, 0, Math.PI * 2);
        g.stroke();
      }
      g.globalAlpha = 1;

      // Floating popups
      g.font = 'bold 13px system-ui, sans-serif';
      g.textAlign = 'center';
      for (const pp of state.popups) {
        g.globalAlpha = clamp(pp.life / pp.maxLife, 0, 1);
        g.fillStyle = pp.color;
        g.fillText(pp.text, pp.x, pp.y);
      }
      g.globalAlpha = 1;
      g.restore();

      // Screen-space HUD: Oxygen gauge, depth ruler, carry orbs
      const o2Ratio = clamp(d.o2 / d.maxO2, 0, 1);
      const barW = Math.min(220, W * 0.36);
      g.fillStyle = 'rgba(3,13,30,0.72)';
      g.beginPath();
      g.roundRect(16, 16, barW + 24, 52, 10);
      g.fill();
      g.strokeStyle = o2Ratio < 0.25 ? PINK : 'rgba(34,211,238,0.45)';
      g.lineWidth = 1.5;
      g.stroke();

      g.fillStyle = o2Ratio < 0.25 ? PINK : CYAN;
      g.font = 'bold 12px system-ui, sans-serif';
      g.textAlign = 'left';
      g.fillText(`O₂ 氧气 ${Math.ceil(d.o2)}/${d.maxO2}   [Space 冲刺]`, 28, 34);
      g.fillStyle = 'rgba(255,255,255,0.12)';
      g.fillRect(28, 44, barW, 12);
      g.fillStyle = o2Ratio < 0.25 ? PINK : CYAN;
      g.fillRect(28, 44, barW * o2Ratio, 12);

      // Right-side depth sonar ruler
      const rx = W - 26;
      const ry0 = 54;
      const rh = H - 108;
      g.strokeStyle = 'rgba(34,211,238,0.3)';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(rx, ry0);
      g.lineTo(rx, ry0 + rh);
      g.stroke();
      const markerY = ry0 + clamp((d.y - SURFACE_Y) / MAX_DEPTH, 0, 1) * rh;
      g.fillStyle = PINK;
      g.beginPath();
      g.arc(rx, markerY, 5, 0, Math.PI * 2);
      g.fill();
      // Remaining relic blips on depth bar
      for (const r of state.relics) {
        if (r.taken) continue;
        const my = ry0 + clamp((r.y - SURFACE_Y) / MAX_DEPTH, 0, 1) * rh;
        g.fillStyle = r.color;
        g.fillRect(rx - 9, my - 1.5, 5, 3);
      }

      // Low-oxygen warning pulse
      if (o2Ratio < 0.24 && state.phase === 'playing') {
        const pulse = 0.14 + 0.12 * Math.sin(state.time * 9);
        g.fillStyle = `rgba(244,114,182,${pulse})`;
        g.fillRect(0, 0, W, H);
      }

      // End overlay
      if (state.phase === 'won' || state.phase === 'gameover') {
        g.fillStyle = 'rgba(3,13,30,0.8)';
        g.fillRect(0, 0, W, H);
        const bw = Math.min(370, W - 44);
        const bh = 200;
        const bx2 = (W - bw) / 2;
        const by2 = (H - bh) / 2;
        g.fillStyle = '#071b36';
        g.beginPath();
        g.roundRect(bx2, by2, bw, bh, 14);
        g.fill();
        g.strokeStyle = state.phase === 'won' ? CYAN : PINK;
        g.lineWidth = 2;
        g.stroke();

        g.textAlign = 'center';
        g.fillStyle = state.phase === 'won' ? CYAN : PINK;
        g.font = 'bold 24px system-ui, sans-serif';
        g.fillText(state.phase === 'won' ? '深渊打捞达成！' : '氧气耗尽 · 沉没深渊', W / 2, by2 + 52);

        g.fillStyle = '#e0f2fe';
        g.font = '15px system-ui, sans-serif';
        g.fillText(`入库积分 ${state.score}  ·  遗珍 ${state.bankedCount} 件  ·  最深 ${state.maxDepthHit}m`, W / 2, by2 + 98);
        g.fillText(`最高纪录 ${ctx.getBestScore() ?? state.score}`, W / 2, by2 + 126);

        g.fillStyle = GOLD;
        g.font = 'bold 14px system-ui, sans-serif';
        g.fillText('按 Enter / R 或点击画面再次下潜', W / 2, by2 + 166);
      }
    }

    ctx.onKey((e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if (!keys.has(e.code) && (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight')) {
        triggerDash();
      }
      keys.add(e.code);
      if ((state.phase === 'gameover' || state.phase === 'won') && (e.code === 'Enter' || e.code === 'KeyR' || e.code === 'Space')) {
        initState();
      }
    }, 'keydown');

    ctx.onKey((e) => {
      keys.delete(e.code);
    }, 'keyup');

    const onClick = () => {
      if (state.phase === 'gameover' || state.phase === 'won') initState();
    };
    canvas.addEventListener('click', onClick);
    ctx.addCleanup(() => canvas.removeEventListener('click', onClick));

    ctx.onResize(() => {
      const s = view.resize();
      W = s.w;
      H = s.h;
    });

    initState();
    ctx.raf((dt) => {
      update(dt);
      render();
    });

    return {
      restart() {
        keys.clear();
        initState();
      },
      destroy() {
        canvas.remove();
      },
    };
  },
};
