// g108 - 铁匠熔炉淬火锤 (Blacksmith Spark Timing)
// Visual Style: 炽热铁匠熔炉火星 (Molten Forge & Anvil Sparks)
// Palette: ['#1c110d', '#f97316', '#fde047']

export default {
  id: 'g108',
  mount(container, ctx) {
    const { clamp, lerp, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w, H = view.h;

    const PAL = {
      charcoal: '#1c110d',
      brick: '#2e1a13',
      iron: '#3a2b25',
      ironLight: '#5c463c',
      ember: '#ea580c',
      orange: '#f97316',
      gold: '#fde047',
      whiteHot: '#fffbeb',
      smoke: '#78716c',
    };

    const WEAPONS = [
      { name: '粗铁胚', sub: 'RAW INGOT', hitsNeeded: 5 },
      { name: '百炼短刃', sub: 'TEMPERED DAGGER', hitsNeeded: 5 },
      { name: '烈焰重剑', sub: 'FLAME GREATSWORD', hitsNeeded: 6 },
      { name: '龙纹妖刀', sub: 'DRAGON KATANA', hitsNeeded: 6 },
      { name: '传说圣剑', sub: 'MYTHIC EXCALIBUR', hitsNeeded: 7 },
    ];

    // Three-stage variable-speed ring profiles (durations in ms for 3 concentric segments)
    const PATTERNS = [
      { id: 'steady', tag: '均火稳锻', color: '#f97316', segs: [420, 380, 340], minTier: 0 },
      { id: 'accel', tag: '猛火急缩', color: '#fb923c', segs: [520, 330, 210], minTier: 0 },
      { id: 'hesitate', tag: '回火假拍', color: '#fde047', segs: [260, 560, 220], minTier: 1 },
      { id: 'snap', tag: '疾风骤锻', color: '#f59e0b', segs: [310, 260, 190], minTier: 1 },
      { id: 'pulse', tag: '三段变速', color: '#fef08a', segs: [230, 480, 175], minTier: 2 },
    ];

    const R_START = 166;
    const R_MID1 = 118;
    const R_MID2 = 72;
    const R_TARGET = 34;
    const R_MIN = 8;
    const POST_MS = 195;

    let state = null;
    let embers = [];
    let sparks = [];
    let shockwaves = [];
    let popups = [];

    function initEmbers() {
      embers = Array.from({ length: 34 }, () => ({
        x: Math.random() * W,
        y: Math.random() * H,
        vy: -(18 + Math.random() * 44),
        vx: (Math.random() - 0.5) * 22,
        r: 1.2 + Math.random() * 2.4,
        phase: Math.random() * Math.PI * 2,
      }));
    }

    function resetGame() {
      sparks = [];
      shockwaves = [];
      popups = [];
      state = {
        phase: 'playing', // 'playing' | 'gameover'
        score: 0,
        durability: 4,
        maxDurability: 4,
        combo: 0,
        maxCombo: 0,
        perfects: 0,
        totalHits: 0,
        weaponTier: 0,
        weaponProgress: 0,
        weaponsForged: 0,
        forgeHeat: 0.45, // 0..1 glow intensity
        overheat: false,
        errorsAbs: [],
        bestErr: null,
        hammerAngle: -0.78, // raised back
        hammerAnim: 0, // >0 during strike slam
        anvilBounce: 0,
        hitStop: 0,
        shake: 0,
        flash: 0,
        quenchBanner: { text: '熔炉点火 · 锻造粗铁胚', sub: '光环缩至金点瞬间 按空格 / 点击 挥锤', life: 2.3 },
        ring: null,
        cooldown: 0.55,
      };
      ctx.reportState('playing');
      ctx.reportScore(0);
      updateHud();
    }

    function getCurrentWeapon() {
      return WEAPONS[Math.min(state.weaponTier, WEAPONS.length - 1)];
    }

    function updateHud() {
      if (!state) return;
      const wp = getCurrentWeapon();
      const lives = '🔥'.repeat(state.durability) + '·'.repeat(Math.max(0, state.maxDurability - state.durability));
      const best = state.bestErr !== null ? `±${state.bestErr}ms` : '--';
      ctx.setHudInfo(`${lives} · ${wp.name} (${state.weaponProgress}/${wp.hitsNeeded}) · 连锻 x${state.combo} · 最佳 ${best}`);
    }

    function addPopup(text, sub, x, y, color = PAL.gold, scale = 1) {
      popups.push({ text, sub, x, y, color, scale, life: 1.15, maxLife: 1.15, vy: -42 });
    }

    function spawnAnvilSparks(x, y, count, intense = false) {
      for (let i = 0; i < count; i++) {
        const ang = -Math.PI * 0.08 - Math.random() * Math.PI * 0.84;
        const spd = (intense ? 190 : 110) + Math.random() * (intense ? 460 : 280);
        sparks.push({
          x: x + (Math.random() - 0.5) * 24,
          y: y + (Math.random() - 0.5) * 10,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - (intense ? 80 : 30),
          life: 0.35 + Math.random() * 0.55,
          maxLife: 0.9,
          r: intense ? 1.8 + Math.random() * 2.6 : 1.4 + Math.random() * 2.0,
          color: Math.random() > 0.35 ? PAL.gold : (Math.random() > 0.4 ? PAL.orange : PAL.whiteHot),
          bounces: 0,
        });
      }
    }

    function spawnSmoke(x, y, count) {
      for (let i = 0; i < count; i++) {
        sparks.push({
          x: x + (Math.random() - 0.5) * 40,
          y,
          vx: (Math.random() - 0.5) * 70,
          vy: -(45 + Math.random() * 70),
          life: 0.5 + Math.random() * 0.35,
          maxLife: 0.85,
          r: 6 + Math.random() * 9,
          color: PAL.smoke,
          isSmoke: true,
        });
      }
    }

    function spawnRing() {
      const avail = PATTERNS.filter((p) => p.minTier <= Math.min(2, state.weaponTier + (state.combo >= 4 ? 1 : 0)));
      const pick = avail[Math.floor(Math.random() * avail.length)];
      // Speed scales gently with forged count and overheat rush
      const speedMul = clamp(1 - state.weaponsForged * 0.055 - (state.overheat ? 0.08 : 0), 0.62, 1.0);
      const jitter = 0.92 + Math.random() * 0.16;
      const d1 = Math.round(pick.segs[0] * speedMul * jitter);
      const d2 = Math.round(pick.segs[1] * speedMul * jitter);
      const d3 = Math.round(pick.segs[2] * speedMul * jitter);
      const spawnAt = performance.now();
      state.ring = {
        pattern: pick,
        d1, d2, d3,
        spawnAt,
        idealAt: spawnAt + d1 + d2 + d3,
        phaseIdx: 0,
        lastPhaseIdx: -1,
      };
      // Subtle bellows whoosh on spawn
      ctx.audio.playNoise(0.07, 0.12, 400, 1600);
    }

    function evalRing(ring, now) {
      const elapsed = now - ring.spawnAt;
      if (elapsed <= ring.d1) {
        const t = clamp(elapsed / ring.d1, 0, 1);
        return { r: lerp(R_START, R_MID1, t), phase: 0 };
      }
      const e2 = elapsed - ring.d1;
      if (e2 <= ring.d2) {
        const t = clamp(e2 / ring.d2, 0, 1);
        return { r: lerp(R_MID1, R_MID2, t), phase: 1 };
      }
      const e3 = e2 - ring.d2;
      if (e3 <= ring.d3) {
        const t = clamp(e3 / ring.d3, 0, 1);
        return { r: lerp(R_MID2, R_TARGET, t), phase: 2 };
      }
      const e4 = e3 - ring.d3;
      const t = clamp(e4 / POST_MS, 0, 1);
      return { r: lerp(R_TARGET, R_MIN, t), phase: 3 };
    }

    function triggerMiss(reason, sub) {
      const ax = W * 0.5;
      const ay = H * 0.56;
      state.ring = null;
      state.combo = 0;
      state.overheat = false;
      state.forgeHeat = Math.max(0.18, state.forgeHeat - 0.25);
      state.durability -= 1;
      state.shake = 14;
      state.cooldown = 0.72;
      ctx.audio.playNoise(0.22, 0.34, 900, 4600); // steam hiss
      ctx.audio.sfx('error', 'wood');
      spawnSmoke(ax, ay - 10, 14);
      addPopup(reason, sub, ax, ay - 96, '#f87171', 1.05);

      if (state.durability <= 0) {
        state.phase = 'gameover';
        ctx.reportScore(state.score);
        ctx.reportState('gameover');
        ctx.audio.sfx('lose', 'default');
      }
      updateHud();
    }

    function handleHammerStrike() {
      if (!state) return;
      if (state.phase === 'gameover') {
        resetGame();
        return;
      }

      // Trigger hammer swing animation regardless
      state.hammerAnim = 0.24;
      const ax = W * 0.5;
      const ay = H * 0.56;

      if (!state.ring) {
        ctx.audio.sfx('click', 'wood');
        return;
      }

      const now = performance.now();
      const errMs = Math.round(now - state.ring.idealAt);
      const absErr = Math.abs(errMs);
      const signStr = errMs === 0 ? '0' : (errMs > 0 ? `+${errMs}` : `${errMs}`);

      if (absErr > 135) {
        const dir = errMs < 0 ? '挥锤过早' : '挥锤过晚';
        triggerMiss(`${dir} (${signStr} ms)`, '炉火降温 -1🔥');
        return;
      }

      // Successful Forge Hit!
      state.ring = null;
      state.totalHits += 1;
      state.combo += 1;
      if (state.combo > state.maxCombo) state.maxCombo = state.combo;
      state.errorsAbs.push(absErr);
      if (state.bestErr === null || absErr < state.bestErr) state.bestErr = absErr;

      state.overheat = state.combo >= 6;
      const mult = (1 + Math.min(4, Math.floor((state.combo - 1) / 3)) * 0.5) * (state.overheat ? 1.5 : 1);

      let pts = 90;
      let label = '尚可成型';
      let grade = 'B';
      let col = '#fdba74';

      if (absErr <= 38) {
        pts = 300;
        label = '神工鬼斧!';
        grade = 'S';
        col = PAL.whiteHot;
        state.perfects += 1;
        state.hitStop = 0.085;
        state.shake = 16;
        state.flash = 0.28;
        state.anvilBounce = 10;
        state.forgeHeat = Math.min(1, state.forgeHeat + 0.24);
        ctx.audio.sfx('bell', 'default');
        ctx.audio.sfx('drum', 'default');
        ctx.audio.playTone(1568, 0.32, 'triangle', 0.24, 1520);
        spawnAnvilSparks(ax, ay - 6, 44, true);
        shockwaves.push({ x: ax, y: ay - 6, r: R_TARGET, maxR: 175, life: 0.38, maxLife: 0.38, color: PAL.gold });
      } else if (absErr <= 80) {
        pts = 180;
        label = '完美火候';
        grade = 'A';
        col = PAL.gold;
        state.hitStop = 0.045;
        state.shake = 10;
        state.flash = 0.14;
        state.anvilBounce = 6;
        state.forgeHeat = Math.min(1, state.forgeHeat + 0.14);
        ctx.audio.sfx('rim', 'default');
        ctx.audio.sfx('drum', 'default');
        spawnAnvilSparks(ax, ay - 6, 26, false);
        shockwaves.push({ x: ax, y: ay - 6, r: R_TARGET, maxR: 125, life: 0.28, maxLife: 0.28, color: PAL.orange });
      } else {
        state.shake = 5;
        state.anvilBounce = 3;
        state.forgeHeat = Math.min(1, state.forgeHeat + 0.06);
        ctx.audio.sfx('hit', 'wood');
        spawnAnvilSparks(ax, ay - 6, 12, false);
      }

      const gained = Math.round(pts * mult);
      state.score += gained;
      addPopup(`${signStr} ms · ${label}`, `+${gained} (${grade})`, ax, ay - 102, col, absErr <= 38 ? 1.16 : 1.0);

      // Weapon forging progression
      state.weaponProgress += 1;
      const wp = getCurrentWeapon();
      if (state.weaponProgress >= wp.hitsNeeded) {
        state.weaponsForged += 1;
        state.weaponProgress = 0;
        state.weaponTier = Math.min(WEAPONS.length - 1, state.weaponTier + 1);
        state.score += 500;
        if (state.durability < state.maxDurability) state.durability += 1;
        const nextWp = getCurrentWeapon();
        state.quenchBanner = {
          text: `淬火成器 · ${wp.name} 完成! (+500)`,
          sub: `炉火回复 · 下一锻造：${nextWp.name}`,
          life: 2.3,
        };
        ctx.audio.sfx('win', 'default');
        spawnAnvilSparks(ax, ay - 10, 52, true);
        state.cooldown = 0.95;
      } else {
        state.cooldown = clamp(0.46 - state.weaponsForged * 0.04, 0.24, 0.48);
      }

      ctx.reportScore(state.score);
      updateHud();
    }

    function update(dt) {
      // Ambient forge embers
      for (const e of embers) {
        e.y += e.vy * dt * (0.7 + state.forgeHeat * 0.8);
        e.x += (e.vx + Math.sin(performance.now() * 0.002 + e.phase) * 18) * dt;
        if (e.y < -10) {
          e.y = H + 10;
          e.x = Math.random() * W;
        }
      }

      if (state.hitStop > 0) {
        state.hitStop = Math.max(0, state.hitStop - dt);
        return;
      }

      if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 44);
      if (state.flash > 0) state.flash = Math.max(0, state.flash - dt);
      if (state.anvilBounce > 0) state.anvilBounce = Math.max(0, state.anvilBounce - dt * 36);
      if (state.quenchBanner && state.quenchBanner.life > 0) {
        state.quenchBanner.life = Math.max(0, state.quenchBanner.life - dt);
      }

      // Hammer animation curve (slam down fast, rebound up smoothly)
      if (state.hammerAnim > 0) {
        state.hammerAnim = Math.max(0, state.hammerAnim - dt);
        const t = 1 - state.hammerAnim / 0.24;
        if (t < 0.28) {
          state.hammerAngle = lerp(-0.78, 0.14, t / 0.28);
        } else {
          state.hammerAngle = lerp(0.14, -0.78, (t - 0.28) / 0.72);
        }
      } else {
        // Gentle breathing anticipation when ring approaches
        const breath = Math.sin(performance.now() * 0.004) * 0.04;
        state.hammerAngle = lerp(state.hammerAngle, -0.78 + breath, dt * 8);
      }

      // Sparks & Smoke physics (with floor bounce!)
      const floorY = H * 0.83;
      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i];
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        if (!sp.isSmoke) {
          sp.vy += 680 * dt;
          if (sp.y > floorY && sp.vy > 0 && sp.bounces < 2) {
            sp.y = floorY;
            sp.vy *= -0.42;
            sp.vx *= 0.76;
            sp.bounces += 1;
          }
        } else {
          sp.r += dt * 16;
        }
        sp.life -= dt;
        if (sp.life <= 0) sparks.splice(i, 1);
      }

      for (let i = shockwaves.length - 1; i >= 0; i--) {
        const sw = shockwaves[i];
        sw.life -= dt;
        sw.r = lerp(sw.maxR, R_TARGET, sw.life / sw.maxLife);
        if (sw.life <= 0) shockwaves.splice(i, 1);
      }

      for (let i = popups.length - 1; i >= 0; i--) {
        const pp = popups[i];
        pp.y += pp.vy * dt * 0.65;
        pp.life -= dt;
        if (pp.life <= 0) popups.splice(i, 1);
      }

      if (state.phase !== 'playing') return;

      // Active ring lifecycle
      if (state.ring) {
        const now = performance.now();
        const ev = evalRing(state.ring, now);
        if (ev.phase !== state.ring.lastPhaseIdx) {
          state.ring.lastPhaseIdx = ev.phase;
          if (ev.phase === 1) ctx.audio.playTone(330, 0.045, 'triangle', 0.14);
          if (ev.phase === 2) ctx.audio.playTone(523, 0.055, 'triangle', 0.18);
        }
        if (now - state.ring.idealAt > 145) {
          triggerMiss('错过火候!', '光环熄灭 -1🔥');
        }
      } else {
        state.cooldown -= dt;
        if (state.cooldown <= 0) spawnRing();
      }
    }

    function drawForgeBackdrop() {
      c.fillStyle = PAL.charcoal;
      c.fillRect(0, 0, W, H);

      // Brick arch furnace glow in center-back
      const fx = W * 0.5;
      const fy = H * 0.44;
      const heatPulse = 0.88 + Math.sin(performance.now() * 0.006) * 0.12;
      const glowR = Math.min(W, H) * (0.48 + state.forgeHeat * 0.24) * heatPulse;
      const furnaceGlow = c.createRadialGradient(fx, fy, 12, fx, fy, glowR);
      furnaceGlow.addColorStop(0, state.overheat ? 'rgba(253, 224, 71, 0.45)' : 'rgba(249, 115, 22, 0.38)');
      furnaceGlow.addColorStop(0.45, 'rgba(234, 88, 12, 0.16)');
      furnaceGlow.addColorStop(1, 'rgba(28, 17, 13, 0)');
      c.fillStyle = furnaceGlow;
      c.fillRect(0, 0, W, H);

      // Stone furnace arch silhouette
      const archW = Math.min(280, W * 0.44);
      const archH = Math.min(200, H * 0.36);
      c.save();
      c.strokeStyle = '#3b2319';
      c.lineWidth = 14;
      c.beginPath();
      c.arc(fx, fy + 24, archW * 0.5, Math.PI, 0);
      c.stroke();

      // Inner roaring coal bed
      const coalGrad = c.createLinearGradient(0, fy - archH * 0.4, 0, fy + 38);
      coalGrad.addColorStop(0, 'rgba(249, 115, 22, 0.08)');
      coalGrad.addColorStop(0.6, 'rgba(234, 88, 12, 0.38)');
      coalGrad.addColorStop(1, 'rgba(253, 224, 71, 0.65)');
      c.fillStyle = coalGrad;
      c.beginPath();
      c.arc(fx, fy + 24, archW * 0.44, Math.PI, 0);
      c.closePath();
      c.fill();
      c.restore();

      // Stone workshop floor
      c.fillStyle = '#140c09';
      c.fillRect(0, H * 0.78, W, H * 0.22);
      c.strokeStyle = 'rgba(249, 115, 22, 0.22)';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(0, H * 0.78);
      c.lineTo(W, H * 0.78);
      c.stroke();

      // Floating furnace embers
      for (const e of embers) {
        c.fillStyle = e.r > 2.2 ? PAL.gold : PAL.orange;
        c.globalAlpha = 0.5 + state.forgeHeat * 0.45;
        c.beginPath();
        c.arc(e.x, e.y, e.r, 0, Math.PI * 2);
        c.fill();
      }
      c.globalAlpha = 1;
    }

    function drawAnvilAndWeapon() {
      const ax = W * 0.5;
      const ay = H * 0.56 + state.anvilBounce;

      // Wooden anvil stump
      c.fillStyle = '#2d1911';
      c.fillRect(ax - 74, ay + 58, 148, H * 0.24);
      c.strokeStyle = '#47281c';
      c.lineWidth = 3;
      c.strokeRect(ax - 74, ay + 58, 148, H * 0.24);

      // Heavy Cast-Iron Blacksmith Anvil
      c.save();
      c.fillStyle = PAL.iron;
      c.strokeStyle = PAL.ironLight;
      c.lineWidth = 2;
      c.beginPath();
      // Left horn
      c.moveTo(ax - 135, ay + 8);
      c.quadraticCurveTo(ax - 95, ay + 2, ax - 76, ay + 2);
      // Top flat face
      c.lineTo(ax + 96, ay + 2);
      c.lineTo(ax + 96, ay + 24);
      // Waist & foot
      c.lineTo(ax + 54, ay + 36);
      c.lineTo(ax + 68, ay + 64);
      c.lineTo(ax - 68, ay + 64);
      c.lineTo(ax - 54, ay + 36);
      c.quadraticCurveTo(ax - 96, ay + 26, ax - 135, ay + 8);
      c.closePath();
      c.fill();
      c.stroke();

      // Top hot metallic rim highlight
      c.fillStyle = 'rgba(253, 224, 71, 0.22)';
      c.fillRect(ax - 74, ay + 2, 168, 4);

      // Glowing Molten Weapon Billet evolving by tier!
      const tier = state.weaponTier;
      const heatCol = state.forgeHeat > 0.72 ? PAL.whiteHot : (state.forgeHeat > 0.4 ? PAL.gold : PAL.orange);
      c.shadowColor = PAL.orange;
      c.shadowBlur = 18 + state.forgeHeat * 18;
      c.fillStyle = heatCol;

      c.beginPath();
      if (tier === 0) {
        // Raw glowing ingot
        c.roundRect(ax - 56, ay - 14, 112, 16, 4);
      } else if (tier === 1) {
        // Short blade
        c.moveTo(ax - 64, ay - 2);
        c.lineTo(ax + 48, ay - 2);
        c.lineTo(ax + 78, ay - 9);
        c.lineTo(ax + 48, ay - 16);
        c.lineTo(ax - 64, ay - 16);
        c.closePath();
      } else {
        // Greatsword / Dragon Katana / Mythic blade
        const len = 82 + tier * 10;
        c.moveTo(ax - 76, ay - 1);
        c.lineTo(ax + len - 22, ay - 1);
        c.lineTo(ax + len, ay - 10);
        c.lineTo(ax + len - 26, ay - 18);
        c.lineTo(ax - 76, ay - 18);
        c.closePath();
      }
      c.fill();

      // Crossguard silhouette on higher tiers
      if (tier >= 2) {
        c.shadowBlur = 0;
        c.fillStyle = '#92400e';
        c.fillRect(ax - 62, ay - 26, 9, 34);
      }
      c.restore();

      // Pivoted Forging Hammer (right side)
      c.save();
      c.translate(ax + 148, ay + 16);
      c.rotate(state.hammerAngle);
      // Ash wood handle
      c.fillStyle = '#7c4a26';
      c.strokeStyle = '#3f2210';
      c.lineWidth = 2;
      c.beginPath();
      c.roundRect(-146, -6, 152, 12, 4);
      c.fill();
      c.stroke();
      // Heavy iron hammer head
      c.fillStyle = '#473a35';
      c.strokeStyle = '#a89288';
      c.lineWidth = 2;
      c.beginPath();
      c.roundRect(-162, -26, 36, 52, 5);
      c.fill();
      c.stroke();
      // Hot glowing strike face
      c.fillStyle = PAL.orange;
      c.fillRect(-160, 20, 32, 6);
      c.restore();
    }

    function drawTimingRing() {
      const cx = W * 0.5;
      const cy = H * 0.56 - 8;

      // Golden Sweet-Spot Target Ring (金点)
      c.save();
      c.strokeStyle = PAL.gold;
      c.lineWidth = 4;
      c.shadowColor = PAL.gold;
      c.shadowBlur = 16;
      c.beginPath();
      c.arc(cx, cy, R_TARGET, 0, Math.PI * 2);
      c.stroke();

      // Center spark bullseye dot
      c.fillStyle = PAL.whiteHot;
      c.beginPath();
      c.arc(cx, cy, 4.5, 0, Math.PI * 2);
      c.fill();
      c.restore();

      // Subtle brass stage boundary guide rings (R_MID1 & R_MID2)
      c.save();
      c.setLineDash([5, 7]);
      c.strokeStyle = 'rgba(253, 224, 71, 0.16)';
      c.lineWidth = 1.2;
      c.beginPath();
      c.arc(cx, cy, R_MID1, 0, Math.PI * 2);
      c.stroke();
      c.beginPath();
      c.arc(cx, cy, R_MID2, 0, Math.PI * 2);
      c.stroke();
      c.restore();

      if (!state.ring) return;

      const ev = evalRing(state.ring, performance.now());
      const phaseColors = ['#ea580c', '#f97316', '#fde047', '#ef4444'];
      const col = phaseColors[ev.phase] || PAL.gold;
      const nearTarget = Math.abs(ev.r - R_TARGET) < 15;

      c.save();
      // Outer heat halo
      c.strokeStyle = nearTarget ? PAL.whiteHot : col;
      c.lineWidth = nearTarget ? 6 : 4;
      c.shadowColor = col;
      c.shadowBlur = nearTarget ? 22 : 12;
      c.beginPath();
      c.arc(cx, cy, Math.max(4, ev.r), 0, Math.PI * 2);
      c.stroke();

      // 4 cardinal chevron ticks on the contracting ring
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2;
        c.beginPath();
        c.moveTo(cx + Math.cos(a) * (ev.r + 8), cy + Math.sin(a) * (ev.r + 8));
        c.lineTo(cx + Math.cos(a) * (ev.r - 4), cy + Math.sin(a) * (ev.r - 4));
        c.stroke();
      }
      c.restore();

      // Pattern speed tag above ring (clamped safely below top HUD on short viewports)
      c.save();
      c.textAlign = 'center';
      c.fillStyle = col;
      c.font = 'bold 14px system-ui, sans-serif';
      const segLabels = ['一段·引火', '二段·变速', '三段·金点!'];
      const segTxt = segLabels[Math.min(2, ev.phase)];
      c.fillText(`${state.ring.pattern.tag} · ${segTxt}`, cx, Math.max(96, cy - R_START - 12));
      c.restore();
    }

    function drawHUD() {
      const wp = getCurrentWeapon();

      // Top-left Weapon Forge Progress Card
      c.save();
      c.fillStyle = 'rgba(28, 17, 13, 0.78)';
      c.strokeStyle = 'rgba(249, 115, 22, 0.55)';
      c.lineWidth = 1.8;
      c.beginPath();
      c.roundRect(16, 14, 198, 66, 10);
      c.fill();
      c.stroke();

      c.fillStyle = PAL.gold;
      c.font = 'bold 15px system-ui, sans-serif';
      c.textAlign = 'left';
      c.fillText(`⚒ ${wp.name}`, 28, 36);
      c.fillStyle = '#fdba74';
      c.font = '11px "SF Mono", monospace';
      c.fillText(`成器 ${state.weaponsForged} · 进度 ${state.weaponProgress}/${wp.hitsNeeded}`, 28, 52);

      // Progress bar
      c.fillStyle = '#3a2b25';
      c.fillRect(28, 60, 174, 8);
      c.fillStyle = state.overheat ? PAL.whiteHot : PAL.orange;
      c.fillRect(28, 60, 174 * (state.weaponProgress / wp.hitsNeeded), 8);
      c.restore();

      // Top-right Durability & Score
      c.save();
      c.textAlign = 'right';
      c.font = '18px system-ui, sans-serif';
      let fireStr = '';
      for (let i = 0; i < state.maxDurability; i++) {
        fireStr += i < state.durability ? '🔥' : '▫️';
      }
      c.fillText(fireStr, W - 18, 36);
      c.fillStyle = PAL.whiteHot;
      c.font = 'bold 26px "SF Mono", monospace';
      c.fillText(`${state.score}`, W - 18, 66);
      if (state.combo >= 2) {
        c.fillStyle = state.overheat ? PAL.gold : '#fb923c';
        c.font = 'bold 14px system-ui, sans-serif';
        c.fillText(state.overheat ? `⚡ 炽热爆发 x${state.combo}` : `${state.combo} 连锻`, W - 18, 86);
      }
      c.restore();

      // Bottom prompt pill
      c.save();
      c.fillStyle = 'rgba(28, 17, 13, 0.8)';
      c.strokeStyle = 'rgba(253, 224, 71, 0.45)';
      c.lineWidth = 1.6;
      c.beginPath();
      c.roundRect(W * 0.5 - 122, H - 50, 244, 34, 17);
      c.fill();
      c.stroke();
      c.fillStyle = PAL.gold;
      c.font = 'bold 13px system-ui, sans-serif';
      c.textAlign = 'center';
      c.fillText('光环缩至金点 · 按 [空格] 或 点击挥锤', W * 0.5, H - 29);
      c.restore();

      // Quench Milestone Banner
      if (state.quenchBanner && state.quenchBanner.life > 0) {
        c.save();
        c.globalAlpha = clamp(state.quenchBanner.life, 0, 1);
        c.textAlign = 'center';
        c.fillStyle = PAL.gold;
        c.font = 'bold 22px system-ui, sans-serif';
        c.shadowColor = '#000';
        c.shadowBlur = 10;
        c.fillText(state.quenchBanner.text, W * 0.5, H * 0.20);
        c.fillStyle = '#fed7aa';
        c.font = '13px system-ui, sans-serif';
        c.fillText(state.quenchBanner.sub, W * 0.5, H * 0.20 + 22);
        c.restore();
      }
    }

    function computeRank() {
      const avg = state.errorsAbs.length
        ? state.errorsAbs.reduce((a, b) => a + b, 0) / state.errorsAbs.length
        : 999;
      if (state.weaponsForged >= 3 && avg <= 42) return { grade: 'S', title: '绝世铸剑宗师', color: PAL.gold };
      if (state.weaponsForged >= 2 || (state.totalHits >= 10 && avg <= 58)) return { grade: 'A', title: '皇家铁匠大师', color: '#fb923c' };
      if (state.totalHits >= 5) return { grade: 'B', title: '熟手匠人', color: '#fdba74' };
      return { grade: 'C', title: '熔炉学徒', color: '#a8a29e' };
    }

    function drawGameOver() {
      c.save();
      c.fillStyle = 'rgba(18, 10, 7, 0.84)';
      c.fillRect(0, 0, W, H);

      const cw = Math.min(400, W - 36);
      const ch = 285;
      const cx = (W - cw) / 2;
      const cy = (H - ch) / 2;

      c.fillStyle = '#24140e';
      c.strokeStyle = PAL.orange;
      c.lineWidth = 2.5;
      c.beginPath();
      c.roundRect(cx, cy, cw, ch, 12);
      c.fill();
      c.stroke();

      const rank = computeRank();
      const avg = state.errorsAbs.length
        ? Math.round(state.errorsAbs.reduce((a, b) => a + b, 0) / state.errorsAbs.length)
        : '--';

      c.textAlign = 'center';
      c.fillStyle = PAL.orange;
      c.font = 'bold 14px system-ui, sans-serif';
      c.fillText('炉 火 熄 灭 · FORGE COMPLETE', W * 0.5, cy + 32);

      c.fillStyle = rank.color;
      c.font = 'bold 52px "Georgia", serif';
      c.fillText(rank.grade, W * 0.5, cy + 92);

      c.fillStyle = PAL.whiteHot;
      c.font = 'bold 18px system-ui, sans-serif';
      c.fillText(`${rank.title} · 得分 ${state.score}`, W * 0.5, cy + 128);

      c.fillStyle = '#fed7aa';
      c.font = '14px "SF Mono", monospace';
      c.fillText(`成器: ${state.weaponsForged}   完美神锤: ${state.perfects}   最大连锻: ${state.maxCombo}`, W * 0.5, cy + 164);
      c.fillText(`最佳误差: ±${state.bestErr ?? '--'} ms   平均误差: ±${avg} ms`, W * 0.5, cy + 190);

      c.fillStyle = PAL.orange;
      c.beginPath();
      c.roundRect(W * 0.5 - 92, cy + 218, 184, 42, 8);
      c.fill();
      c.fillStyle = PAL.charcoal;
      c.font = 'bold 15px system-ui, sans-serif';
      c.fillText('按 空格 / 点击 重燃熔炉', W * 0.5, cy + 244);
      c.restore();
    }

    function render() {
      c.save();
      if (state.shake > 0) {
        c.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
      }

      drawForgeBackdrop();
      drawAnvilAndWeapon();
      drawTimingRing();

      // Shockwaves
      for (const sw of shockwaves) {
        const a = clamp(sw.life / sw.maxLife, 0, 1);
        c.save();
        c.globalAlpha = a * 0.85;
        c.strokeStyle = sw.color;
        c.lineWidth = 4 * a;
        c.beginPath();
        c.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
        c.stroke();
        c.restore();
      }

      // Sparks & Smoke
      for (const sp of sparks) {
        const a = clamp(sp.life / sp.maxLife, 0, 1);
        c.save();
        c.globalAlpha = sp.isSmoke ? a * 0.45 : a;
        if (sp.isSmoke) {
          c.fillStyle = sp.color;
          c.beginPath();
          c.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
          c.fill();
        } else {
          c.strokeStyle = sp.color;
          c.lineWidth = sp.r;
          c.lineCap = 'round';
          c.beginPath();
          c.moveTo(sp.x, sp.y);
          c.lineTo(sp.x - sp.vx * 0.032, sp.y - sp.vy * 0.032);
          c.stroke();
        }
        c.restore();
      }

      // Popups
      for (const pp of popups) {
        const a = clamp(pp.life / pp.maxLife, 0, 1);
        c.save();
        c.globalAlpha = a;
        c.textAlign = 'center';
        c.fillStyle = pp.color;
        c.font = `bold ${Math.round(21 * pp.scale)}px "SF Mono", system-ui, sans-serif`;
        c.shadowColor = '#000';
        c.shadowBlur = 8;
        c.fillText(pp.text, pp.x, pp.y);
        if (pp.sub) {
          c.fillStyle = '#fdba74';
          c.font = 'bold 13px system-ui, sans-serif';
          c.fillText(pp.sub, pp.x, pp.y + 20);
        }
        c.restore();
      }

      if (state.flash > 0) {
        c.fillStyle = `rgba(253, 224, 71, ${clamp(state.flash * 1.4, 0, 0.36)})`;
        c.fillRect(0, 0, W, H);
      }

      c.restore();

      drawHUD();
      if (state.phase === 'gameover') drawGameOver();
    }

    ctx.onKey((e) => {
      if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'ArrowDown' || e.code === 'ArrowLeft' || e.code === 'ArrowRight') {
        e.preventDefault();
      }
      if (e.repeat) return;
      if (e.code === 'Space' || e.code === 'Enter') {
        handleHammerStrike();
      }
    });

    const onPointerDown = () => handleHammerStrike();
    view.canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => view.canvas.removeEventListener('pointerdown', onPointerDown));

    ctx.onResize(() => {
      const sz = view.resize();
      W = sz.w;
      H = sz.h;
    });

    initEmbers();
    resetGame();
    ctx.raf((dt) => {
      update(dt);
      render();
    });

    return {
      destroy() {},
      restart() {
        resetGame();
      },
    };
  },
};
