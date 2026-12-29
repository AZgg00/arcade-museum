// g031: 涂鸦投石机 (Notebook Siege Catapult) — 活页笔记本涂鸦
export default {
  id: 'g031',
  mount(container, ctx) {
    const { clamp, lerp, dist, createSeededRng, createHiDPICanvas } = ctx.utils;
    const VW = 1000;
    const VH = 560;
    const GROUND_Y = 486;
    const SLING = { x: 185, y: 398, maxPull: 112, power: 7.7 };
    const GRAV = 740;

    const AMMO_META = {
      stone: { name: '石弹', key: '1', r: 14, mass: 2.5, color: '#334155', hint: '重击破石' },
      split: { name: '分裂弹', key: '2', r: 12, mass: 1.4, color: '#2563eb', hint: '空中点击/空格一分三' },
      bomb: { name: '炸弹', key: '3', r: 14, mass: 2.0, color: '#ef4444', hint: '撞击或空格引爆' },
    };

    const MAT_META = {
      wood: { hp: 50, density: 1.0, stroke: '#1e3a8a', fill: 'rgba(217, 179, 130, 0.42)' },
      stone: { hp: 120, density: 2.1, stroke: '#334155', fill: 'rgba(148, 163, 184, 0.45)' },
      glass: { hp: 20, density: 0.65, stroke: '#0284c7', fill: 'rgba(186, 230, 253, 0.48)' },
      tnt: { hp: 16, density: 0.9, stroke: '#dc2626', fill: 'rgba(254, 202, 202, 0.72)' },
    };

    // 8 hand-crafted notebook fortress levels (all resting cleanly on GROUND_Y = 486)
    // Block format: [cx, bottomY, w, h, mat] — bottomY is offset above GROUND_Y (0 = on ground)
    // Enemy format: [cx, bottomY, r]
    const LEVELS = [
      {
        name: '纸屋哨塔',
        ammo: { stone: 2, split: 1, bomb: 1 },
        blocks: [
          [660, 0, 22, 86, 'wood'], [750, 0, 22, 86, 'wood'],
          [705, 86, 128, 20, 'wood'],
          [680, 106, 20, 62, 'glass'], [730, 106, 20, 62, 'glass'],
          [705, 168, 92, 18, 'wood'],
        ],
        enemies: [[705, 0, 17], [705, 106, 15]],
      },
      {
        name: '玻璃温室',
        ammo: { stone: 1, split: 3, bomb: 0 },
        blocks: [
          [620, 0, 20, 74, 'glass'], [690, 0, 20, 74, 'glass'], [760, 0, 20, 74, 'glass'], [830, 0, 20, 74, 'glass'],
          [655, 74, 96, 18, 'glass'], [795, 74, 96, 18, 'glass'],
          [655, 92, 20, 60, 'wood'], [795, 92, 20, 60, 'wood'],
          [725, 152, 168, 18, 'glass'],
        ],
        enemies: [[655, 0, 16], [795, 0, 16], [725, 0, 16]],
      },
      {
        name: '火药储藏室',
        ammo: { stone: 2, split: 1, bomb: 1 },
        blocks: [
          [640, 0, 26, 92, 'stone'], [770, 0, 26, 92, 'stone'],
          [705, 0, 36, 36, 'tnt'],
          [705, 92, 164, 22, 'wood'],
          [665, 114, 22, 66, 'wood'], [745, 114, 22, 66, 'wood'],
          [705, 180, 114, 18, 'stone'],
        ],
        enemies: [[670, 0, 15], [740, 0, 15], [705, 114, 16]],
      },
      {
        name: '双塔连桥',
        ammo: { stone: 2, split: 2, bomb: 1 },
        blocks: [
          [595, 0, 22, 92, 'wood'], [665, 0, 22, 92, 'wood'], [630, 92, 96, 18, 'wood'],
          [775, 0, 22, 92, 'wood'], [845, 0, 22, 92, 'wood'], [810, 92, 96, 18, 'wood'],
          [720, 110, 178, 18, 'glass'],
          [630, 110, 24, 58, 'stone'], [810, 110, 24, 58, 'stone'],
        ],
        enemies: [[630, 0, 16], [810, 0, 16], [720, 128, 16]],
      },
      {
        name: '花岗岩地堡',
        ammo: { stone: 2, split: 1, bomb: 2 },
        blocks: [
          [630, 0, 30, 96, 'stone'], [780, 0, 30, 96, 'stone'],
          [705, 96, 188, 24, 'stone'],
          [665, 120, 22, 64, 'wood'], [745, 120, 22, 64, 'wood'],
          [705, 120, 34, 34, 'tnt'],
          [705, 184, 118, 20, 'wood'],
        ],
        enemies: [[680, 0, 16], [735, 0, 16], [705, 204, 16]],
      },
      {
        name: '金字塔涂鸦阵',
        ammo: { stone: 1, split: 2, bomb: 2 },
        blocks: [
          [590, 0, 24, 72, 'wood'], [670, 0, 24, 72, 'wood'], [750, 0, 24, 72, 'wood'], [830, 0, 24, 72, 'wood'],
          [630, 72, 106, 18, 'wood'], [790, 72, 106, 18, 'wood'],
          [660, 90, 22, 66, 'glass'], [760, 90, 22, 66, 'glass'],
          [710, 90, 34, 34, 'tnt'],
          [710, 156, 134, 18, 'wood'],
        ],
        enemies: [[630, 0, 15], [710, 0, 16], [790, 0, 15], [710, 174, 16]],
      },
      {
        name: '悬空吊楼',
        ammo: { stone: 2, split: 2, bomb: 2 },
        blocks: [
          [625, 0, 26, 110, 'stone'], [705, 0, 22, 110, 'glass'], [785, 0, 26, 110, 'stone'],
          [705, 110, 198, 20, 'wood'],
          [655, 130, 20, 68, 'wood'], [755, 130, 20, 68, 'wood'],
          [705, 198, 132, 18, 'stone'],
          [855, 0, 36, 36, 'tnt'],
          [855, 36, 22, 74, 'wood'],
        ],
        enemies: [[665, 0, 15], [745, 0, 15], [705, 130, 16], [855, 110, 16]],
      },
      {
        name: '终极纸城',
        ammo: { stone: 2, split: 2, bomb: 3 },
        blocks: [
          [580, 0, 26, 94, 'stone'], [660, 0, 22, 94, 'wood'], [740, 0, 22, 94, 'wood'], [820, 0, 26, 94, 'stone'],
          [620, 94, 110, 20, 'wood'], [780, 94, 110, 20, 'wood'],
          [700, 0, 34, 34, 'tnt'],
          [635, 114, 22, 74, 'stone'], [765, 114, 22, 74, 'stone'],
          [700, 114, 22, 74, 'glass'],
          [700, 188, 168, 20, 'wood'],
          [670, 208, 20, 56, 'wood'], [730, 208, 20, 56, 'wood'],
          [700, 264, 92, 18, 'stone'],
        ],
        enemies: [[620, 0, 15], [780, 0, 15], [668, 114, 15], [732, 114, 15], [700, 208, 16]],
      },
    ];

    container.style.position = 'relative';
    container.style.userSelect = 'none';
    container.style.overflow = 'hidden';

    const surface = createHiDPICanvas(container);
    const { canvas, ctx: g } = surface;
    let W = surface.w;
    let H = surface.h;
    let scale = 1, offX = 0, offY = 0;

    function computeTransform() {
      scale = Math.min((W - 44) / VW, (H - 52) / VH);
      offX = 32 + (W - 44 - VW * scale) / 2;
      offY = 44 + (H - 52 - VH * scale) / 2;
    }

    const toWorld = (px, py) => ({ x: (px - offX) / scale, y: (py - offY) / scale });

    // Notebook doodle toolbar
    const bar = document.createElement('div');
    bar.style.cssText =
      'position:absolute;top:8px;left:54px;right:12px;display:flex;gap:8px;align-items:center;' +
      'justify-content:space-between;z-index:5;pointer-events:none;font-family:"Comic Sans MS","PingFang SC",cursive,sans-serif;';
    const leftGrp = document.createElement('div');
    leftGrp.style.cssText = 'display:flex;gap:6px;align-items:center;pointer-events:auto;flex-wrap:wrap;';
    const rightGrp = document.createElement('div');
    rightGrp.style.cssText = 'display:flex;gap:6px;align-items:center;pointer-events:auto;';

    const pillCss =
      'border:2px solid #2563eb;background:#fcfbf7;color:#1e293b;padding:3px 9px;border-radius:6px;' +
      'font-size:12px;font-weight:700;cursor:pointer;font-family:inherit;box-shadow:2px 2px 0 rgba(37,99,235,0.22);';

    const ammoBtns = {};
    for (const type of ['stone', 'split', 'bomb']) {
      const b = document.createElement('button');
      b.style.cssText = pillCss;
      b.addEventListener('click', (e) => {
        e.stopPropagation();
        selectAmmo(type);
      });
      ammoBtns[type] = b;
      leftGrp.appendChild(b);
    }

    const retryBtn = document.createElement('button');
    retryBtn.textContent = '重来 (R)';
    retryBtn.style.cssText = pillCss;
    retryBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      ctx.audio.sfx('click', 'paper');
      loadLevel(levelIdx);
    });

    const nextBtn = document.createElement('button');
    nextBtn.textContent = '跳关 →';
    nextBtn.style.cssText = pillCss;
    nextBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      ctx.audio.sfx('click', 'paper');
      loadLevel((levelIdx + 1) % LEVELS.length);
    });

    rightGrp.append(retryBtn, nextBtn);
    bar.append(leftGrp, rightGrp);
    container.appendChild(bar);

    // State
    let levelIdx = 0;
    let totalScore = 0;
    let levelScore = 0;
    let ammoLeft = { stone: 0, split: 0, bomb: 0 };
    let selectedAmmo = 'stone';
    let blocks = [];
    let enemies = [];
    let projectiles = [];
    let particles = [];
    let popups = [];
    let lastTrail = [];
    let currentTrail = [];
    let dragging = false;
    let dragPos = { x: SLING.x, y: SLING.y };
    let settleTimer = 0;
    let phase = 'aim'; // 'aim' | 'flying' | 'cleared' | 'failed'
    let shake = 0;
    let endTimer = 0;
    let rng = createSeededRng(31001);

    function totalAmmoCount() {
      return ammoLeft.stone + ammoLeft.split + ammoLeft.bomb;
    }

    function pickFirstAvailableAmmo() {
      if (ammoLeft[selectedAmmo] > 0) return;
      for (const k of ['stone', 'split', 'bomb']) {
        if (ammoLeft[k] > 0) {
          selectedAmmo = k;
          return;
        }
      }
    }

    function selectAmmo(type) {
      if (phase !== 'aim' || ammoLeft[type] <= 0) {
        ctx.audio.sfx('error', 'paper');
        return;
      }
      selectedAmmo = type;
      ctx.audio.sfx('click', 'paper');
      syncAmmoUI();
    }

    function syncAmmoUI() {
      for (const type of ['stone', 'split', 'bomb']) {
        const b = ammoBtns[type];
        const m = AMMO_META[type];
        const cnt = ammoLeft[type];
        b.textContent = `[${m.key}] ${m.name} ×${cnt}`;
        const active = selectedAmmo === type && cnt > 0;
        b.style.borderColor = active ? '#ef4444' : cnt > 0 ? '#2563eb' : '#94a3b8';
        b.style.background = active ? '#fef08a' : '#fcfbf7';
        b.style.opacity = cnt > 0 ? '1' : '0.45';
      }
      const lv = LEVELS[levelIdx];
      ctx.setHudInfo(`第 ${levelIdx + 1}/${LEVELS.length} 关「${lv.name}」| 目标 ${enemies.length} | 得分 ${totalScore + levelScore}`);
    }

    function loadLevel(idx) {
      levelIdx = idx;
      const lv = LEVELS[idx];
      ammoLeft = { ...lv.ammo };
      selectedAmmo = 'stone';
      pickFirstAvailableAmmo();
      blocks = lv.blocks.map(([cx, bot, w, h, mat], i) => {
        const meta = MAT_META[mat];
        return {
          id: i,
          x: cx - w / 2,
          y: GROUND_Y - bot - h,
          w, h,
          vx: 0, vy: 0,
          mat,
          hp: meta.hp,
          maxHp: meta.hp,
          mass: (w * h) / 1400 * meta.density,
          awake: false,
          seed: i * 17 + idx * 31,
        };
      });
      enemies = lv.enemies.map(([cx, bot, r], i) => ({
        id: i,
        x: cx,
        y: GROUND_Y - bot - r,
        r,
        vx: 0, vy: 0,
        hp: 26,
        blink: Math.random() * 4,
      }));
      projectiles = [];
      particles = [];
      popups = [];
      currentTrail = [];
      lastTrail = [];
      dragging = false;
      dragPos = { x: SLING.x, y: SLING.y };
      phase = 'aim';
      settleTimer = 0;
      endTimer = 0;
      levelScore = 0;
      ctx.reportState('playing');
      syncAmmoUI();
    }

    function spawnPopup(x, y, text, color = '#ef4444') {
      popups.push({ x, y, text, color, life: 0.9, maxLife: 0.9 });
    }

    function spawnDebris(x, y, color, count = 10, speed = 170) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 35 + Math.random() * speed;
        particles.push({
          x, y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 60,
          size: 3 + Math.random() * 5,
          rot: Math.random() * Math.PI,
          vr: (Math.random() - 0.5) * 9,
          life: 0.5 + Math.random() * 0.45,
          maxLife: 0.95,
          color,
        });
      }
    }

    function explode(cx, cy, radius = 128, force = 420) {
      shake = Math.max(shake, 11);
      ctx.audio.sfx('explosion', 'retro');
      spawnDebris(cx, cy, '#ef4444', 20, 260);
      spawnDebris(cx, cy, '#f59e0b', 12, 200);
      spawnPopup(cx, cy - 16, '轰!!', '#ef4444');
      particles.push({ ring: true, x: cx, y: cy, r: 10, maxR: radius, life: 0.28, maxLife: 0.28, color: '#ef4444' });

      const chainTnt = [];
      for (let i = blocks.length - 1; i >= 0; i--) {
        const b = blocks[i];
        const bx = b.x + b.w / 2, by = b.y + b.h / 2;
        const d = dist(cx, cy, bx, by);
        if (d < radius + Math.max(b.w, b.h) * 0.4) {
          const k = 1 - clamp(d / (radius + 35), 0, 1);
          const ang = Math.atan2(by - cy, bx - cx);
          b.awake = true;
          b.vx += (Math.cos(ang) * force * k) / Math.max(0.7, b.mass);
          b.vy += (Math.sin(ang) * force * k - 120 * k) / Math.max(0.7, b.mass);
          b.hp -= 145 * k;
          if (b.hp <= 0) {
            if (b.mat === 'tnt') chainTnt.push([bx, by]);
            destroyBlock(i);
          }
        }
      }
      for (let i = enemies.length - 1; i >= 0; i--) {
        const e = enemies[i];
        const d = dist(cx, cy, e.x, e.y);
        if (d < radius + e.r) {
          const k = 1 - clamp(d / (radius + 20), 0, 1);
          e.hp -= 120 * k;
          const ang = Math.atan2(e.y - cy, e.x - cx);
          e.vx += Math.cos(ang) * force * 0.7 * k;
          e.vy += Math.sin(ang) * force * 0.7 * k - 90 * k;
          if (e.hp <= 0) killEnemy(i);
        }
      }
      for (const [tx, ty] of chainTnt) explode(tx, ty, 130, 440);
    }

    function destroyBlock(i) {
      const b = blocks[i];
      const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
      spawnDebris(cx, cy, MAT_META[b.mat].stroke, 8, 150);
      levelScore += b.mat === 'stone' ? 90 : b.mat === 'tnt' ? 120 : 50;
      ctx.audio.sfx('hit', 'wood');
      blocks.splice(i, 1);
    }

    function killEnemy(i) {
      const e = enemies[i];
      spawnDebris(e.x, e.y, '#2563eb', 14, 180);
      spawnPopup(e.x, e.y - 12, '砰!', '#2563eb');
      levelScore += 300;
      ctx.audio.sfx('score', 'retro');
      enemies.splice(i, 1);
      syncAmmoUI();
    }

    function triggerMidAirAbility() {
      let triggered = false;
      for (let i = projectiles.length - 1; i >= 0; i--) {
        const p = projectiles[i];
        if (p.usedAbility || p.hit) continue;
        if (p.type === 'split') {
          p.usedAbility = true;
          triggered = true;
          const baseAng = Math.atan2(p.vy, p.vx);
          const spd = Math.hypot(p.vx, p.vy) * 1.12;
          for (const da of [-0.24, 0.24]) {
            projectiles.push({
              x: p.x, y: p.y,
              vx: Math.cos(baseAng + da) * spd,
              vy: Math.sin(baseAng + da) * spd,
              r: 9.5, mass: 1.15, type: 'split',
              usedAbility: true, hit: false, life: 0,
            });
          }
          p.r = 9.5;
          p.vx = Math.cos(baseAng) * spd;
          p.vy = Math.sin(baseAng) * spd;
          spawnDebris(p.x, p.y, '#2563eb', 10, 130);
          spawnPopup(p.x, p.y - 14, '裂!', '#2563eb');
          ctx.audio.sfx('slash', 'paper');
        } else if (p.type === 'bomb') {
          p.usedAbility = true;
          triggered = true;
          explode(p.x, p.y, 136, 460);
          projectiles.splice(i, 1);
        }
      }
      return triggered;
    }

    function fireFromSling() {
      const dx = SLING.x - dragPos.x;
      const dy = SLING.y - dragPos.y;
      if (Math.hypot(dx, dy) < 14) return;
      const meta = AMMO_META[selectedAmmo];
      ammoLeft[selectedAmmo]--;
      currentTrail = [];
      projectiles.push({
        x: dragPos.x,
        y: dragPos.y,
        vx: dx * SLING.power,
        vy: dy * SLING.power,
        r: meta.r,
        mass: meta.mass,
        type: selectedAmmo,
        usedAbility: false,
        hit: false,
        fuse: 0,
        life: 0,
      });
      phase = 'flying';
      settleTimer = 0;
      ctx.audio.sfx('jump', 'wood');
      syncAmmoUI();
    }

    function wakeNearby(x, y, rad) {
      for (const b of blocks) {
        const bx = b.x + b.w / 2, by = b.y + b.h / 2;
        if (dist(x, y, bx, by) < rad + Math.max(b.w, b.h)) b.awake = true;
      }
    }

    function stepPhysics(dt) {
      if (shake > 0) shake = Math.max(0, shake - dt * 28);

      // Update projectiles
      for (let i = projectiles.length - 1; i >= 0; i--) {
        const p = projectiles[i];
        p.life += dt;
        p.vy += GRAV * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (i === 0 && currentTrail.length < 70 && Math.floor(p.life * 26) > currentTrail.length) {
          currentTrail.push({ x: p.x, y: p.y });
        }

        // Ground bounce
        if (p.y + p.r > GROUND_Y) {
          p.y = GROUND_Y - p.r;
          p.vy = -p.vy * 0.44;
          p.vx *= 0.78;
          if (!p.hit) {
            p.hit = true;
            ctx.audio.sfx('hit', 'paper');
          }
          if (p.type === 'bomb' && !p.usedAbility) {
            p.usedAbility = true;
            explode(p.x, p.y, 132, 440);
            projectiles.splice(i, 1);
            continue;
          }
        }

        // Projectile vs Blocks
        let explodedSelf = false;
        for (let bi = blocks.length - 1; bi >= 0; bi--) {
          const b = blocks[bi];
          const nx = clamp(p.x, b.x, b.x + b.w);
          const ny = clamp(p.y, b.y, b.y + b.h);
          const dx = p.x - nx, dy = p.y - ny;
          const d2 = dx * dx + dy * dy;
          if (d2 < p.r * p.r) {
            const d = Math.sqrt(d2) || 0.001;
            const ux = dx / d, uy = dy / d;
            const pen = p.r - d;
            p.x += ux * pen * 0.7;
            p.y += uy * pen * 0.7;

            const rvx = p.vx - b.vx, rvy = p.vy - b.vy;
            const relNorm = rvx * ux + rvy * uy;
            const impactSpeed = Math.hypot(rvx, rvy);
            p.hit = true;
            b.awake = true;
            wakeNearby(b.x + b.w / 2, b.y + b.h / 2, 110);

            if (p.type === 'bomb' && !p.usedAbility) {
              p.usedAbility = true;
              explode(p.x, p.y, 134, 460);
              projectiles.splice(i, 1);
              explodedSelf = true;
              break;
            }

            const dmg = impactSpeed * p.mass * (b.mat === 'glass' ? 0.24 : b.mat === 'stone' ? 0.1 : 0.14);
            b.hp -= dmg;
            if (relNorm < 0) {
              const imp = (-(1.25) * relNorm) / (1 / p.mass + 1 / Math.max(0.5, b.mass));
              p.vx += (imp / p.mass) * ux;
              p.vy += (imp / p.mass) * uy;
              b.vx -= (imp / Math.max(0.5, b.mass)) * ux;
              b.vy -= (imp / Math.max(0.5, b.mass)) * uy;
            }
            if (impactSpeed > 90) {
              shake = Math.max(shake, clamp(impactSpeed / 120, 2, 6));
              ctx.audio.sfx('hit', 'wood');
            }
            if (b.hp <= 0) {
              const bx = b.x + b.w / 2, by = b.y + b.h / 2;
              const isTnt = b.mat === 'tnt';
              destroyBlock(bi);
              if (isTnt) explode(bx, by, 130, 440);
            }
          }
        }
        if (explodedSelf) continue;

        // Projectile vs Enemies
        for (let ei = enemies.length - 1; ei >= 0; ei--) {
          const e = enemies[ei];
          const d = dist(p.x, p.y, e.x, e.y);
          if (d < p.r + e.r) {
            const spd = Math.hypot(p.vx - e.vx, p.vy - e.vy);
            e.hp -= spd * 0.25 + 22;
            const ang = Math.atan2(e.y - p.y, e.x - p.x);
            e.vx += Math.cos(ang) * spd * 0.45;
            e.vy += Math.sin(ang) * spd * 0.45 - 60;
            p.vx *= 0.65;
            p.vy *= 0.65;
            p.hit = true;
            if (e.hp <= 0) killEnemy(ei);
          }
        }

        if (p.x > VW + 80 || p.x < -80 || p.life > 7.5 || (p.hit && Math.hypot(p.vx, p.vy) < 16 && p.y + p.r >= GROUND_Y - 2)) {
          projectiles.splice(i, 1);
        }
      }

      // Blocks gravity & movement
      for (const b of blocks) {
        if (!b.awake) continue;
        b.vy += GRAV * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.vx *= 0.992;
        if (b.y + b.h > GROUND_Y) {
          const impact = Math.abs(b.vy);
          b.y = GROUND_Y - b.h;
          if (impact > 210) b.hp -= (impact - 190) * 0.14;
          b.vy = impact > 85 ? -b.vy * 0.18 : 0;
          b.vx *= 0.78;
        }
      }

      // Block-block AABB stacking solver (3 passes for rock-solid towers)
      for (let pass = 0; pass < 3; pass++) {
        for (let i = 0; i < blocks.length; i++) {
          for (let j = i + 1; j < blocks.length; j++) {
            const a = blocks[i], b = blocks[j];
            if (!a.awake && !b.awake) continue;
            const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
            const oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
            if (ox > 0 && oy > 0) {
              a.awake = true;
              b.awake = true;
              if (oy < ox) {
                const top = a.y < b.y ? a : b;
                const bot = top === a ? b : a;
                const relVy = top.vy - bot.vy;
                if (bot.y + bot.h >= GROUND_Y - 1) {
                  top.y -= oy;
                } else {
                  top.y -= oy * 0.6;
                  bot.y += oy * 0.4;
                }
                if (relVy > 0) {
                  const avg = (top.vy * top.mass + bot.vy * bot.mass) / (top.mass + bot.mass);
                  if (relVy > 220) {
                    top.hp -= (relVy - 200) * 0.1;
                    bot.hp -= (relVy - 200) * 0.12;
                  }
                  top.vy = avg * 0.3;
                  bot.vy = avg * 0.3;
                  top.vx *= 0.9;
                }
              } else {
                const left = a.x < b.x ? a : b;
                const right = left === a ? b : a;
                left.x -= ox * 0.5;
                right.x += ox * 0.5;
                const relVx = left.vx - right.vx;
                if (relVx > 0) {
                  const imp = (relVx * 0.7) / (1 / left.mass + 1 / right.mass);
                  left.vx -= imp / left.mass;
                  right.vx += imp / right.mass;
                }
              }
            }
          }
        }
      }

      // Check block breaks & wake unsupported blocks
      for (let i = blocks.length - 1; i >= 0; i--) {
        const b = blocks[i];
        if (b.hp <= 0 || b.x > VW + 160 || b.x + b.w < -160) {
          const bx = b.x + b.w / 2, by = b.y + b.h / 2;
          const isTnt = b.mat === 'tnt';
          destroyBlock(i);
          if (isTnt) explode(bx, by, 130, 440);
          continue;
        }
        if (!b.awake && b.y + b.h < GROUND_Y - 1) {
          const supported = blocks.some(
            (o) => o !== b && Math.abs(o.y - (b.y + b.h)) < 4 && o.x + o.w > b.x + 2 && o.x < b.x + b.w - 2
          );
          if (!supported) b.awake = true;
        }
      }

      // Enemies gravity & crushing collisions
      for (let i = enemies.length - 1; i >= 0; i--) {
        const e = enemies[i];
        e.blink += dt;
        e.vy += GRAV * dt;
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        e.vx *= 0.97;
        if (e.y + e.r > GROUND_Y) {
          const imp = Math.abs(e.vy);
          e.y = GROUND_Y - e.r;
          if (imp > 195) e.hp -= (imp - 170) * 0.16;
          e.vy = 0;
          e.vx *= 0.76;
        }
        for (const b of blocks) {
          const nx = clamp(e.x, b.x, b.x + b.w);
          const ny = clamp(e.y, b.y, b.y + b.h);
          const dx = e.x - nx, dy = e.y - ny;
          const d2 = dx * dx + dy * dy;
          if (d2 < e.r * e.r) {
            const d = Math.sqrt(d2) || 0.001;
            const ux = dx / d, uy = dy / d;
            e.x += ux * (e.r - d);
            e.y += uy * (e.r - d);
            const relSpd = Math.hypot(e.vx - b.vx, e.vy - b.vy);
            if (relSpd > 75 && b.awake) e.hp -= relSpd * 0.22;
            e.vx = lerp(e.vx, b.vx, 0.4);
            e.vy = lerp(e.vy, b.vy, 0.4);
          }
        }
        if (e.hp <= 0 || e.x > VW + 60 || e.x < -60) killEnemy(i);
      }

      // Update particles & comic popups
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life -= dt;
        if (p.life <= 0) {
          particles.splice(i, 1);
          continue;
        }
        if (p.ring) {
          p.r = lerp(p.maxR, 12, p.life / p.maxLife);
        } else {
          p.vy += GRAV * 0.65 * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.rot += p.vr * dt;
        }
      }
      for (let i = popups.length - 1; i >= 0; i--) {
        const p = popups[i];
        p.life -= dt;
        p.y -= 36 * dt;
        if (p.life <= 0) popups.splice(i, 1);
      }

      // Turn & win/loss progression
      if (phase === 'flying') {
        const movingBlocks = blocks.some((b) => b.awake && Math.hypot(b.vx, b.vy) > 22);
        const movingEnemies = enemies.some((e) => Math.hypot(e.vx, e.vy) > 20);
        if (projectiles.length === 0 && !movingBlocks && !movingEnemies) {
          settleTimer += dt;
        } else {
          settleTimer = 0;
        }
        if (enemies.length === 0 && settleTimer > 0.35) {
          phase = 'cleared';
          const bonus = totalAmmoCount() * 500;
          levelScore += bonus;
          totalScore += levelScore;
          ctx.reportScore(totalScore);
          ctx.audio.sfx('win', 'retro');
          spawnPopup(VW * 0.52, 220, bonus > 0 ? `过关! 余弹+${bonus}` : '过关!!', '#2563eb');
          if (levelIdx === LEVELS.length - 1) ctx.reportState('won');
          syncAmmoUI();
          endTimer = 1.9;
        } else if (settleTimer > 0.55) {
          lastTrail = currentTrail.slice();
          if (totalAmmoCount() > 0) {
            pickFirstAvailableAmmo();
            phase = 'aim';
            syncAmmoUI();
          } else {
            phase = 'failed';
            ctx.audio.sfx('lose', 'paper');
            ctx.reportState('gameover');
            syncAmmoUI();
          }
        }
      } else if (phase === 'cleared') {
        endTimer -= dt;
        if (endTimer <= 0) {
          loadLevel((levelIdx + 1) % LEVELS.length);
        }
      }
    }

    // Input handlers
    const getEventWorld = (e) => {
      const r = canvas.getBoundingClientRect();
      return toWorld(e.clientX - r.left, e.clientY - r.top);
    };

    const onPointerDown = (e) => {
      if (e.button !== 0) return;
      if (phase === 'failed') {
        loadLevel(levelIdx);
        return;
      }
      if (phase === 'cleared') {
        loadLevel((levelIdx + 1) % LEVELS.length);
        return;
      }
      if (phase === 'flying') {
        triggerMidAirAbility();
        return;
      }
      const pt = getEventWorld(e);
      if (dist(pt.x, pt.y, SLING.x, SLING.y) < 120) {
        dragging = true;
        updateDrag(pt);
        canvas.setPointerCapture?.(e.pointerId);
      }
    };

    function updateDrag(pt) {
      let dx = pt.x - SLING.x;
      let dy = pt.y - SLING.y;
      const d = Math.hypot(dx, dy);
      if (d > SLING.maxPull) {
        dx = (dx / d) * SLING.maxPull;
        dy = (dy / d) * SLING.maxPull;
      }
      dragPos.x = SLING.x + dx;
      dragPos.y = SLING.y + dy;
    }

    const onPointerMove = (e) => {
      if (!dragging) return;
      updateDrag(getEventWorld(e));
    };

    const onPointerUp = () => {
      if (!dragging) return;
      dragging = false;
      fireFromSling();
      dragPos = { x: SLING.x, y: SLING.y };
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    ctx.addCleanup(() => {
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    });

    ctx.onKey((e) => {
      if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) e.preventDefault();
      if (e.key === '1') selectAmmo('stone');
      else if (e.key === '2') selectAmmo('split');
      else if (e.key === '3') selectAmmo('bomb');
      else if (e.key === 'r' || e.key === 'R') loadLevel(levelIdx);
      else if (e.key === ' ') {
        if (phase === 'flying') triggerMidAirAbility();
        else if (phase === 'failed') loadLevel(levelIdx);
        else if (phase === 'cleared') loadLevel((levelIdx + 1) % LEVELS.length);
      }
    });

    // Hand-drawn notebook sketch helpers
    function sketchRect(x, y, w, h, stroke, fill, seed = 1) {
      const s = Math.sin(seed * 12.9898) * 1.4;
      g.save();
      g.fillStyle = fill;
      g.fillRect(x, y, w, h);
      g.strokeStyle = stroke;
      g.lineWidth = 2.2;
      g.lineJoin = 'round';
      g.beginPath();
      g.moveTo(x - s * 0.5, y + s * 0.4);
      g.lineTo(x + w + s * 0.4, y - s * 0.3);
      g.lineTo(x + w - s * 0.4, y + h + s * 0.5);
      g.lineTo(x + s * 0.5, y + h - s * 0.4);
      g.closePath();
      g.stroke();
      g.restore();
    }

    function drawNotebookBackdrop() {
      ctx.styles.drawGraphPaper(g, W, H, '#fcfbf7', 'rgba(37, 99, 235, 0.13)');
      // Spiral notebook wire rings on left edge
      g.save();
      const step = 28;
      for (let y = 18; y < H - 10; y += step) {
        g.fillStyle = '#e2e8f0';
        g.beginPath();
        g.arc(24, y, 6.5, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = '#64748b';
        g.lineWidth = 1.6;
        g.stroke();

        g.strokeStyle = '#334155';
        g.lineWidth = 2.6;
        g.beginPath();
        g.arc(12, y, 11, -0.75, 0.75);
        g.stroke();
      }
      g.restore();
    }

    function drawBlock(b) {
      const m = MAT_META[b.mat];
      sketchRect(b.x, b.y, b.w, b.h, m.stroke, m.fill, b.seed);
      g.save();
      g.strokeStyle = m.stroke;
      g.globalAlpha = 0.35;
      g.lineWidth = 1.2;
      if (b.mat === 'wood') {
        const horiz = b.w >= b.h;
        for (let k = 1; k <= 2; k++) {
          g.beginPath();
          if (horiz) {
            g.moveTo(b.x + 4, b.y + (b.h * k) / 3);
            g.lineTo(b.x + b.w - 4, b.y + (b.h * k) / 3);
          } else {
            g.moveTo(b.x + (b.w * k) / 3, b.y + 4);
            g.lineTo(b.x + (b.w * k) / 3, b.y + b.h - 4);
          }
          g.stroke();
        }
      } else if (b.mat === 'stone') {
        for (let d = 8; d < b.w + b.h; d += 12) {
          g.beginPath();
          g.moveTo(b.x + Math.max(0, d - b.h), b.y + Math.min(b.h, d));
          g.lineTo(b.x + Math.min(b.w, d), b.y + Math.max(0, d - b.w));
          g.stroke();
        }
      } else if (b.mat === 'glass') {
        g.beginPath();
        g.moveTo(b.x + 4, b.y + b.h - 4);
        g.lineTo(b.x + Math.min(b.w - 4, 18), b.y + 4);
        g.stroke();
      } else if (b.mat === 'tnt') {
        g.globalAlpha = 1;
        g.fillStyle = '#dc2626';
        g.font = '900 12px "Comic Sans MS",sans-serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText('TNT', b.x + b.w / 2, b.y + b.h / 2 + 1);
      }

      // Cracks if damaged
      if (b.hp < b.maxHp * 0.62) {
        g.globalAlpha = 0.8;
        g.strokeStyle = '#ef4444';
        g.lineWidth = 1.6;
        const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
        g.beginPath();
        g.moveTo(cx - b.w * 0.3, cy - b.h * 0.25);
        g.lineTo(cx, cy);
        g.lineTo(cx + b.w * 0.28, cy + b.h * 0.2);
        g.moveTo(cx, cy);
        g.lineTo(cx - b.w * 0.15, cy + b.h * 0.32);
        g.stroke();
      }
      g.restore();
    }

    function drawAmmoBall(x, y, r, type, t) {
      const m = AMMO_META[type];
      g.save();
      g.fillStyle = type === 'stone' ? '#cbd5e1' : type === 'split' ? '#bfdbfe' : '#fecaca';
      g.strokeStyle = m.color;
      g.lineWidth = 2.6;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
      g.stroke();

      if (type === 'stone') {
        g.strokeStyle = '#475569';
        g.lineWidth = 1.5;
        g.beginPath();
        g.moveTo(x - r * 0.45, y - r * 0.15);
        g.lineTo(x + r * 0.2, y - r * 0.45);
        g.moveTo(x - r * 0.2, y + r * 0.35);
        g.lineTo(x + r * 0.45, y + r * 0.1);
        g.stroke();
      } else if (type === 'split') {
        g.fillStyle = '#2563eb';
        for (const [ox, oy] of [[-4, -3], [4, -3], [0, 4]]) {
          g.beginPath();
          g.arc(x + ox, y + oy, 2.3, 0, Math.PI * 2);
          g.fill();
        }
      } else {
        // Sizzling red bomb fuse
        g.strokeStyle = '#7f1d1d';
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(x + r * 0.5, y - r * 0.6);
        g.quadraticCurveTo(x + r * 0.9, y - r * 1.2, x + r * 1.15, y - r * 0.9);
        g.stroke();
        g.fillStyle = Math.sin(t * 24) > 0 ? '#f59e0b' : '#ef4444';
        g.beginPath();
        g.arc(x + r * 1.15, y - r * 0.9, 3.8, 0, Math.PI * 2);
        g.fill();
      }
      g.restore();
    }

    function drawEnemy(e, t) {
      const scared = projectiles.some((p) => dist(p.x, p.y, e.x, e.y) < 160);
      g.save();
      g.translate(e.x, e.y);
      // Doodle paper monster body
      g.fillStyle = '#fef08a';
      g.strokeStyle = '#ef4444';
      g.lineWidth = 2.4;
      g.beginPath();
      g.arc(0, 0, e.r, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      // Little paper crown/horns
      g.beginPath();
      g.moveTo(-9, -e.r + 2);
      g.lineTo(-12, -e.r - 7);
      g.lineTo(-3, -e.r);
      g.lineTo(3, -e.r);
      g.lineTo(12, -e.r - 7);
      g.lineTo(9, -e.r + 2);
      g.stroke();
      // Eyes
      const blinking = !scared && Math.sin(e.blink * 1.6) > 0.96;
      g.fillStyle = '#1e293b';
      if (blinking) {
        g.fillRect(-7, -3, 5, 1.8);
        g.fillRect(2, -3, 5, 1.8);
      } else {
        const er = scared ? 3.5 : 2.5;
        g.beginPath();
        g.arc(-5, -3, er, 0, Math.PI * 2);
        g.arc(5, -3, er, 0, Math.PI * 2);
        g.fill();
      }
      // Mouth
      g.strokeStyle = '#1e293b';
      g.lineWidth = 1.8;
      g.beginPath();
      if (scared) {
        g.arc(0, 6, 4, 0, Math.PI * 2);
      } else {
        g.moveTo(-5, 5);
        g.quadraticCurveTo(0, 9, 5, 5);
      }
      g.stroke();
      g.restore();
    }

    function render(dt, t) {
      stepPhysics(dt);
      drawNotebookBackdrop();

      g.save();
      const sx = shake > 0 ? (Math.random() - 0.5) * shake : 0;
      const sy = shake > 0 ? (Math.random() - 0.5) * shake : 0;
      g.translate(offX + sx, offY + sy);
      g.scale(scale, scale);

      // Hand-sketched ground line & grass hatch
      g.strokeStyle = '#2563eb';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(20, GROUND_Y);
      g.lineTo(VW - 12, GROUND_Y);
      g.stroke();
      g.strokeStyle = 'rgba(37, 99, 235, 0.32)';
      g.lineWidth = 1.4;
      for (let x = 28; x < VW - 20; x += 16) {
        g.beginPath();
        g.moveTo(x, GROUND_Y);
        g.lineTo(x - 7, GROUND_Y + 12);
        g.stroke();
      }

      // Faint previous shot ghost trail
      if (lastTrail.length > 1) {
        g.fillStyle = 'rgba(100, 116, 139, 0.25)';
        for (const pt of lastTrail) {
          g.beginPath();
          g.arc(pt.x, pt.y, 2.3, 0, Math.PI * 2);
          g.fill();
        }
      }

      // Trajectory preview while dragging
      if (dragging) {
        const vx = (SLING.x - dragPos.x) * SLING.power;
        const vy = (SLING.y - dragPos.y) * SLING.power;
        for (let k = 1; k <= 18; k++) {
          const simT = k * 0.055;
          const px = dragPos.x + vx * simT;
          const py = dragPos.y + vy * simT + 0.5 * GRAV * simT * simT;
          if (py > GROUND_Y) break;
          g.fillStyle = `rgba(239, 68, 68, ${clamp(1 - k / 20, 0.15, 0.85)})`;
          g.beginPath();
          g.arc(px, py, Math.max(2, 4.6 - k * 0.16), 0, Math.PI * 2);
          g.fill();
        }
      }

      // Slingshot back rubber band & wooden Y-fork
      const pouch = dragging ? dragPos : { x: SLING.x, y: SLING.y };
      const showAmmoInSling = phase === 'aim' && totalAmmoCount() > 0;
      if (showAmmoInSling) {
        g.strokeStyle = '#ef4444';
        g.lineWidth = 4;
        g.beginPath();
        g.moveTo(SLING.x + 12, SLING.y - 6);
        g.lineTo(pouch.x, pouch.y);
        g.stroke();
      }

      // Y-fork
      g.strokeStyle = '#1e3a8a';
      g.lineWidth = 6;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(SLING.x, GROUND_Y);
      g.lineTo(SLING.x, SLING.y + 34);
      g.lineTo(SLING.x - 16, SLING.y - 8);
      g.moveTo(SLING.x, SLING.y + 34);
      g.lineTo(SLING.x + 15, SLING.y - 8);
      g.stroke();

      if (showAmmoInSling) {
        drawAmmoBall(pouch.x, pouch.y, AMMO_META[selectedAmmo].r, selectedAmmo, t);
        g.strokeStyle = '#ef4444';
        g.lineWidth = 4;
        g.beginPath();
        g.moveTo(SLING.x - 13, SLING.y - 6);
        g.lineTo(pouch.x, pouch.y);
        g.stroke();
      }

      // Blocks & Enemies
      for (const b of blocks) drawBlock(b);
      for (const e of enemies) drawEnemy(e, t);

      // Active trail & projectiles
      g.fillStyle = 'rgba(37, 99, 235, 0.45)';
      for (const pt of currentTrail) {
        g.beginPath();
        g.arc(pt.x, pt.y, 2.5, 0, Math.PI * 2);
        g.fill();
      }
      for (const p of projectiles) drawAmmoBall(p.x, p.y, p.r, p.type, t);

      // Particles & shockwaves
      for (const p of particles) {
        g.save();
        g.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        if (p.ring) {
          g.strokeStyle = p.color;
          g.lineWidth = 4;
          g.beginPath();
          g.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          g.stroke();
        } else {
          g.translate(p.x, p.y);
          g.rotate(p.rot);
          g.fillStyle = p.color;
          g.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.7);
        }
        g.restore();
      }

      // Comic onomatopoeia popups
      for (const p of popups) {
        g.save();
        g.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        g.fillStyle = p.color;
        g.font = '900 22px "Comic Sans MS","PingFang SC",sans-serif';
        g.textAlign = 'center';
        g.fillText(p.text, p.x, p.y);
        g.restore();
      }

      // Bottom margin tip
      g.fillStyle = '#475569';
      g.font = '700 14px "Comic Sans MS","PingFang SC",sans-serif';
      g.textAlign = 'left';
      const tip =
        phase === 'failed'
          ? '弹药耗尽！点击画布或按空格/R 重试本关'
          : phase === 'cleared'
          ? '漂亮！即将进入下一涂鸦堡垒...'
          : phase === 'flying'
          ? '飞行中：点击画布或按空格触发分裂弹 / 引爆炸弹！'
          : `拖拽弹弓拉弦发射 · 当前「${AMMO_META[selectedAmmo].name}」(${AMMO_META[selectedAmmo].hint})`;
      g.fillText(tip, 28, GROUND_Y + 38);

      g.restore();
    }

    ctx.onResize(() => {
      const sz = surface.resize();
      W = sz.w;
      H = sz.h;
      computeTransform();
    });

    computeTransform();
    loadLevel(0);
    ctx.raf((dt, t) => render(dt, t));

    return {
      restart() {
        totalScore = 0;
        loadLevel(0);
      },
      destroy() {
        bar.remove();
        canvas.remove();
      },
    };
  },
};
