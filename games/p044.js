// p044 (#152) 双人城堡弓箭对射 (2P Castle Archer Duel)
// Visual Style: 中世纪羊皮手绘插画 (纸艺与印刷) | Palette: ['#f3e5c8', '#991b1b', '#1e3a5f']

export default {
  id: 'p044',
  mount(container, ctx) {
    const { clamp, lerp, dist } = ctx.utils;
    const screen = ctx.utils.createHiDPICanvas(container);
    const { canvas, ctx: g } = screen;
    let W = screen.w;
    let H = screen.h;

    const GRAVITY = 520;
    const MAX_HP = 80;
    const WIN_ROUNDS = 2;
    const keys = new Set();

    let state = 'title'; // 'title' | 'playing' | 'roundOver' | 'matchOver'
    let roundNum = 1;
    let roundWins = [0, 0];
    let roundTimer = 0;
    let roundBanner = { text: '', sub: '', color: '#991b1b' };
    let matchWinner = -1;
    let hitstop = 0;
    let shake = 0;
    let time = 0;

    // Wind & atmosphere
    let wind = 0;
    let targetWind = 45;
    let windTimer = 6;
    let windStreaks = [];
    let clouds = [];
    let brazier = { x: 0, y: 0, baseY: 0, r: 22, swing: 0 };

    // World objects
    let archers = [];
    let arrows = [];
    let stuckArrows = [];
    let debris = [];
    let particles = [];
    let popups = [];
    let stats = { headshots: [0, 0], clashes: 0, parries: [0, 0] };

    function groundY() {
      return H - clamp(H * 0.12, 46, 74);
    }

    function initScenery() {
      clouds = [];
      for (let i = 0; i < 6; i++) {
        clouds.push({
          x: (i / 6) * W + Math.random() * 80,
          y: 78 + (i % 3) * 38 + Math.random() * 18,
          s: 0.75 + Math.random() * 0.65,
        });
      }
      windStreaks = [];
      for (let i = 0; i < 16; i++) {
        windStreaks.push({
          x: Math.random() * W,
          y: 76 + Math.random() * Math.max(80, groundY() - 120),
          len: 18 + Math.random() * 28,
          spd: 0.7 + Math.random() * 0.6,
        });
      }
    }

    function layoutTowers(roundIdx = 1) {
      const gy = groundY();
      const tw = clamp(W * 0.115, 66, 98);
      const baseH = clamp(H * 0.34, 130, 215);
      // Slight elevation shift each round for fresh ballistic trajectories
      const delta = roundIdx === 1 ? 0 : (roundIdx % 2 === 0 ? 22 : -22);
      const h1 = clamp(baseH + delta, 115, H * 0.44);
      const h2 = clamp(baseH - delta, 115, H * 0.44);
      const margin = clamp(W * 0.055, 22, 56);

      const t1 = { x: margin, y: gy - h1, w: tw, h: h1 };
      const t2 = { x: W - margin - tw, y: gy - h2, w: tw, h: h2 };

      brazier.x = W * 0.5;
      brazier.baseY = gy - baseH * 0.78;
      brazier.y = brazier.baseY;
      brazier.r = clamp(Math.min(W, H) * 0.032, 17, 24);

      if (archers.length === 2) {
        archers[0].tower = t1;
        archers[0].x = t1.x + t1.w * 0.56;
        archers[0].y = t1.y;
        archers[1].tower = t2;
        archers[1].x = t2.x + t2.w * 0.44;
        archers[1].y = t2.y;
      }
      return [t1, t2];
    }

    function createArchers() {
      const [t1, t2] = layoutTowers(roundNum);
      archers = [
        {
          id: 0, name: 'P1 红狮骑士', short: 'P1', color: '#991b1b', accent: '#dc2626',
          dir: 1, tower: t1, x: t1.x + t1.w * 0.56, y: t1.y,
          hp: MAX_HP, aimDeg: 34, drawing: false, draw: 0, fireBuff: false,
          shielding: false, shieldTime: 0, stamina: 100, guardBroken: 0,
          hitFlash: 0, recoil: 0, cooldown: 0,
        },
        {
          id: 1, name: 'P2 蓝鹰射手', short: 'P2', color: '#1e3a5f', accent: '#2563eb',
          dir: -1, tower: t2, x: t2.x + t2.w * 0.44, y: t2.y,
          hp: MAX_HP, aimDeg: 34, drawing: false, draw: 0, fireBuff: false,
          shielding: false, shieldTime: 0, stamina: 100, guardBroken: 0,
          hitFlash: 0, recoil: 0, cooldown: 0,
        },
      ];
    }

    function rollWind() {
      const mag = 18 + Math.random() * 115;
      targetWind = (Math.random() < 0.5 ? -1 : 1) * mag;
      windTimer = 6.5 + Math.random() * 3.5;
    }

    function startRound(resetMatch = false) {
      if (resetMatch) {
        roundNum = 1;
        roundWins = [0, 0];
        matchWinner = -1;
        stats = { headshots: [0, 0], clashes: 0, parries: [0, 0] };
      }
      arrows = [];
      stuckArrows = [];
      debris = [];
      particles = [];
      popups = [];
      createArchers();
      rollWind();
      wind = targetWind;
      state = 'playing';
      hitstop = 0;
      ctx.reportState('playing');
      updateHud();
    }

    function updateHud() {
      const wDir = Math.abs(wind) < 14 ? '微风' : (wind > 0 ? `东风→ ${Math.round(Math.abs(wind) / 25)}级` : `←西风 ${Math.round(Math.abs(wind) / 25)}级`);
      const hp1 = archers[0] ? Math.max(0, Math.ceil(archers[0].hp)) : MAX_HP;
      const hp2 = archers[1] ? Math.max(0, Math.ceil(archers[1].hp)) : MAX_HP;
      ctx.setHudInfo(`P1 血量:${hp1} (胜${roundWins[0]})  |  第${roundNum}局 · ${wDir}  |  P2 血量:${hp2} (胜${roundWins[1]})`);
      ctx.reportScore(roundWins[0] + roundWins[1]);
    }

    function addPopup(x, y, text, color = '#991b1b', big = false) {
      popups.push({ x, y, text, color, big, life: big ? 1.35 : 0.95, maxLife: big ? 1.35 : 0.95 });
    }

    function spawnSparks(x, y, color, count = 12, spd = 160) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = spd * (0.3 + Math.random() * 0.85);
        particles.push({
          x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 45,
          life: 0.3 + Math.random() * 0.4, maxLife: 0.7,
          r: 1.8 + Math.random() * 2.5, color, grav: 240,
        });
      }
    }

    function sfxBowTwang(power) {
      ctx.audio.playTone(170 + power * 110, 0.14, 'triangle', 0.34, 95);
      ctx.audio.playNoise(0.06, 0.16, 1200, 4200);
    }

    function sfxClang(parry) {
      ctx.audio.playTone(parry ? 1180 : 680, parry ? 0.28 : 0.14, 'triangle', parry ? 0.42 : 0.3, parry ? 860 : 420);
      ctx.audio.playTone(parry ? 1720 : 980, 0.18, 'sine', 0.24, parry ? 1480 : 640);
      ctx.audio.playNoise(0.05, 0.24, 2400, 7000);
    }

    function sfxClash() {
      ctx.audio.playTone(940, 0.12, 'sawtooth', 0.26, 480);
      ctx.audio.playNoise(0.07, 0.32, 1600, 6200);
    }

    function sfxHeadshot() {
      ctx.audio.playTone(587, 0.14, 'sawtooth', 0.3, 880);
      ctx.audio.playTone(220, 0.18, 'triangle', 0.35, 110);
      ctx.audio.playNoise(0.11, 0.34, 400, 2800);
    }

    function bowOrigin(a) {
      return { x: a.x + a.dir * 8, y: a.y - 31 };
    }

    function shootArrow(a) {
      if (state !== 'playing' || !a.drawing) return;
      const p = clamp(a.draw, 0.18, 1);
      a.drawing = false;
      a.draw = 0;
      a.cooldown = 0.26;
      a.recoil = 0.22;

      const rad = (a.aimDeg * Math.PI) / 180;
      const maxSpd = clamp(W * 0.92, 620, 880);
      const spd = maxSpd * (0.34 + 0.66 * p);
      const orig = bowOrigin(a);
      const vx = Math.cos(rad) * spd * a.dir;
      const vy = -Math.sin(rad) * spd;

      arrows.push({
        owner: a.id,
        x: orig.x + Math.cos(rad) * 14 * a.dir,
        y: orig.y - Math.sin(rad) * 14,
        px: orig.x,
        py: orig.y,
        vx, vy,
        fire: a.fireBuff || p >= 0.96,
        color: a.color,
        alive: true,
        age: 0,
      });
      if (a.fireBuff) a.fireBuff = false;
      sfxBowTwang(p);
    }

    function damageArcher(target, dmg, isHead, isFire, hitX, hitY) {
      target.hp = Math.max(0, target.hp - dmg);
      target.hitFlash = 0.34;
      const attacker = archers[1 - target.id];
      if (isHead) {
        stats.headshots[attacker.id] += 1;
        hitstop = 0.085;
        shake = 12;
        sfxHeadshot();
        spawnSparks(hitX, hitY, '#991b1b', 22, 230);
        spawnSparks(hitX, hitY, '#f59e0b', 12, 180);
        addPopup(target.x, target.y - 64, `爆头暴击 -${dmg}!`, '#991b1b', true);
      } else {
        hitstop = 0.035;
        shake = Math.max(shake, isFire ? 7 : 5);
        ctx.audio.sfx('hit');
        spawnSparks(hitX, hitY, isFire ? '#ea580c' : target.color, 13, 150);
        addPopup(target.x, target.y - 54, isFire ? `烈火命中 -${dmg}!` : `命中 -${dmg}`, isFire ? '#c2410c' : '#78350f', false);
      }
      updateHud();

      if (target.hp <= 0) {
        finishRound(attacker.id);
      }
    }

    function finishRound(winId) {
      roundWins[winId] += 1;
      arrows = [];
      const wArcher = archers[winId];
      ctx.audio.sfx('win');
      shake = 9;
      spawnSparks(wArcher.x, wArcher.y - 40, wArcher.color, 26, 200);
      spawnSparks(wArcher.x, wArcher.y - 40, '#d97706', 18, 170);

      if (roundWins[winId] >= WIN_ROUNDS) {
        matchWinner = winId;
        state = 'matchOver';
        ctx.reportState('won');
      } else {
        state = 'roundOver';
        roundTimer = 2.2;
        roundBanner = {
          text: `${wArcher.name} 拿下第 ${roundNum} 局！`,
          sub: `当前比分 ${roundWins[0]} : ${roundWins[1]} · 准备进入下一局`,
          color: wArcher.color,
        };
      }
      updateHud();
    }

    function breakArrowInAir(ar1, ar2) {
      const mx = (ar1.x + ar2.x) * 0.5;
      const my = (ar1.y + ar2.y) * 0.5;
      ar1.alive = false;
      ar2.alive = false;
      stats.clashes += 1;
      hitstop = 0.065;
      shake = Math.max(shake, 8);
      sfxClash();
      spawnSparks(mx, my, '#f59e0b', 18, 210);
      spawnSparks(mx, my, '#fef3c7', 10, 160);
      // Four spinning broken arrow shaft halves
      for (let i = 0; i < 4; i++) {
        debris.push({
          x: mx, y: my,
          vx: (Math.random() - 0.5) * 260,
          vy: -90 - Math.random() * 140,
          ang: Math.random() * Math.PI * 2,
          vAng: (Math.random() - 0.5) * 16,
          len: 14 + Math.random() * 7,
          life: 1.1,
        });
      }
      addPopup(mx, my - 18, '⚔ 凌空折箭!', '#b45309', true);
    }

    // Distance from point (px, py) to segment (x1,y1)-(x2,y2)
    function segPointDist(px, py, x1, y1, x2, y2) {
      const dx = x2 - x1;
      const dy = y2 - y1;
      const len2 = dx * dx + dy * dy;
      if (len2 < 1e-6) return dist(px, py, x1, y1);
      const t = clamp(((px - x1) * dx + (py - y1) * dy) / len2, 0, 1);
      return dist(px, py, x1 + t * dx, y1 + t * dy);
    }

    // Keyboard input (ctx.onKey auto-maps P2 IJKL/O -> ArrowKeys/Enter!)
    ctx.onKey((e) => {
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        e.preventDefault();
      }
      keys.add(e.code);

      if (state === 'title' && (e.code === 'Space' || e.code === 'KeyF' || e.code === 'Enter')) {
        ctx.audio.sfx('click', 'paper');
        startRound(true);
        return;
      }
      if (state === 'matchOver' && (e.code === 'Space' || e.code === 'KeyF' || e.code === 'Enter')) {
        ctx.audio.sfx('click', 'paper');
        startRound(true);
        return;
      }
      if (state === 'playing' && !e.repeat) {
        if (e.code === 'KeyF') {
          const a = archers[0];
          if (a && a.cooldown <= 0 && !a.shielding) { a.drawing = true; a.draw = 0.08; }
        }
        if (e.code === 'Enter') {
          const a = archers[1];
          if (a && a.cooldown <= 0 && !a.shielding) { a.drawing = true; a.draw = 0.08; }
        }
      }
    }, 'keydown');

    ctx.onKey((e) => {
      keys.delete(e.code);
      if (state === 'playing') {
        if (e.code === 'KeyF' && archers[0]?.drawing) shootArrow(archers[0]);
        if (e.code === 'Enter' && archers[1]?.drawing) shootArrow(archers[1]);
      }
    }, 'keyup');

    // Click/tap canvas to start or rematch cleanly on iPad/desktop
    const onCanvasDown = () => {
      if (state === 'title' || state === 'matchOver') {
        ctx.audio.sfx('click', 'paper');
        startRound(true);
      }
    };
    canvas.addEventListener('mousedown', onCanvasDown);
    ctx.addCleanup(() => canvas.removeEventListener('mousedown', onCanvasDown));

    ctx.onResize(() => {
      const sz = screen.resize();
      W = sz.w;
      H = sz.h;
      layoutTowers(roundNum);
    });

    function update(dt) {
      time += dt;
      if (shake > 0) shake = Math.max(0, shake - dt * 28);
      if (hitstop > 0) {
        hitstop = Math.max(0, hitstop - dt);
        return;
      }

      // Wind smoothly shifts
      windTimer -= dt;
      if (windTimer <= 0 && state === 'playing') {
        rollWind();
        updateHud();
      }
      wind = lerp(wind, targetWind, clamp(dt * 1.4, 0, 1));

      // Brazier gentle sway driven by wind
      brazier.swing = Math.sin(time * 2.1) * 14 + wind * 0.18;
      brazier.x = W * 0.5 + brazier.swing;
      brazier.y = brazier.baseY + Math.cos(time * 2.1) * 4;

      // Clouds & wind streaks
      for (const c of clouds) {
        c.x += (12 + wind * 0.24) * c.s * dt;
        if (c.x > W + 90) c.x = -90;
        if (c.x < -90) c.x = W + 90;
      }
      for (const ws of windStreaks) {
        ws.x += (wind * 2.1 + (wind >= 0 ? 22 : -22)) * ws.spd * dt;
        ws.y += Math.sin(time * 2 + ws.x * 0.02) * 10 * dt;
        if (ws.x > W + 40) ws.x = -40;
        if (ws.x < -40) ws.x = W + 40;
      }

      // Particles, debris, popups
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += (p.grav || 0) * dt;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }
      for (let i = debris.length - 1; i >= 0; i--) {
        const d = debris[i];
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.vy += GRAVITY * 0.85 * dt;
        d.ang += d.vAng * dt;
        d.life -= dt;
        if (d.life <= 0) debris.splice(i, 1);
      }
      for (let i = popups.length - 1; i >= 0; i--) {
        popups[i].y -= 28 * dt;
        popups[i].life -= dt;
        if (popups[i].life <= 0) popups.splice(i, 1);
      }

      if (state === 'roundOver') {
        roundTimer -= dt;
        if (roundTimer <= 0) {
          roundNum += 1;
          startRound(false);
        }
        return;
      }
      if (state !== 'playing') return;

      // Update Archers
      const ctrl = [
        { up: keys.has('KeyW'), down: keys.has('KeyS'), fire: keys.has('KeyF'), shield: keys.has('KeyA') },
        { up: keys.has('ArrowUp'), down: keys.has('ArrowDown'), fire: keys.has('Enter'), shield: keys.has('ArrowRight') },
      ];

      for (let i = 0; i < 2; i++) {
        const a = archers[i];
        const c = ctrl[i];
        if (a.cooldown > 0) a.cooldown = Math.max(0, a.cooldown - dt);
        if (a.hitFlash > 0) a.hitFlash = Math.max(0, a.hitFlash - dt);
        if (a.recoil > 0) a.recoil = Math.max(0, a.recoil - dt);
        if (a.guardBroken > 0) a.guardBroken = Math.max(0, a.guardBroken - dt);

        // Aim angle adjustment
        const aimSpd = 68;
        if (c.up) a.aimDeg = clamp(a.aimDeg + aimSpd * dt, -14, 78);
        if (c.down) a.aimDeg = clamp(a.aimDeg - aimSpd * dt, -14, 78);

        // Shielding
        if (c.shield && a.guardBroken <= 0 && a.stamina > 2) {
          if (!a.shielding) {
            a.shielding = true;
            a.shieldTime = 0;
            a.drawing = false;
            a.draw = 0;
            ctx.audio.playTone(320, 0.05, 'triangle', 0.16, 460);
          }
          a.shieldTime += dt;
          a.stamina = Math.max(0, a.stamina - 24 * dt);
          if (a.stamina <= 0) {
            a.shielding = false;
            a.guardBroken = 1.25;
            addPopup(a.x, a.y - 62, '护盾耗尽!', '#78350f');
          }
        } else {
          a.shielding = false;
          a.shieldTime = 0;
          a.stamina = Math.min(100, a.stamina + 34 * dt);
        }

        // Drawing bow
        if (c.fire && !a.shielding && a.cooldown <= 0) {
          if (!a.drawing) { a.drawing = true; a.draw = 0.08; }
          a.draw = clamp(a.draw + dt * 0.92, 0.08, 1);
        } else if (a.drawing && !c.fire) {
          shootArrow(a);
        }
      }

      // Update Arrows
      const gy = groundY();
      for (const ar of arrows) {
        if (!ar.alive) continue;
        ar.px = ar.x;
        ar.py = ar.y;
        ar.age += dt;
        ar.vx += wind * 1.15 * dt;
        ar.vy += GRAVITY * dt;
        ar.x += ar.vx * dt;
        ar.y += ar.vy * dt;

        // Fire arrow ember trail
        if (ar.fire && Math.random() < 0.72) {
          particles.push({
            x: ar.x, y: ar.y,
            vx: -ar.vx * 0.08 + (Math.random() - 0.5) * 30,
            vy: -25 - Math.random() * 25,
            life: 0.25, maxLife: 0.25, r: 2.2 + Math.random() * 2, color: Math.random() < 0.5 ? '#f97316' : '#facc15', grav: -20,
          });
        }

        // Ignite through hanging brazier!
        if (!ar.fire && segPointDist(brazier.x, brazier.y, ar.px, ar.py, ar.x, ar.y) < brazier.r + 6) {
          ar.fire = true;
          spawnSparks(brazier.x, brazier.y, '#f97316', 14, 150);
          ctx.audio.playTone(620, 0.14, 'sawtooth', 0.2, 920);
          addPopup(brazier.x, brazier.y - 24, '🔥 烈火箭点燃!', '#c2410c');
        }

        // Check enemy archer collision
        const foe = archers[1 - ar.owner];
        if (foe && ar.alive) {
          // 1. Shield block check
          if (foe.shielding) {
            const sx = foe.x + foe.dir * 16;
            const sy = foe.y - 29;
            if (segPointDist(sx, sy, ar.px, ar.py, ar.x, ar.y) < 22) {
              const isParry = foe.shieldTime <= 0.26;
              ar.alive = false;
              if (isParry) {
                stats.parries[foe.id] += 1;
                foe.fireBuff = true;
                foe.stamina = Math.min(100, foe.stamina + 25);
                hitstop = 0.06;
                shake = Math.max(shake, 7);
                sfxClang(true);
                spawnSparks(sx, sy, '#fde047', 18, 210);
                addPopup(foe.x, foe.y - 66, '🛡 铁壁弹反! 获烈火箭', '#b45309', true);
              } else {
                foe.stamina = Math.max(0, foe.stamina - 22);
                if (foe.stamina <= 0) { foe.shielding = false; foe.guardBroken = 1.2; }
                shake = Math.max(shake, 3.5);
                sfxClang(false);
                spawnSparks(sx, sy, '#fef3c7', 10, 140);
                addPopup(foe.x, foe.y - 58, '格挡!', '#334155');
              }
              debris.push({
                x: sx, y: sy, vx: -ar.vx * 0.3, vy: -140,
                ang: Math.atan2(ar.vy, ar.vx), vAng: 11 * foe.dir, len: 24, life: 0.9,
              });
              continue;
            }
          }

          // 2. Headshot hitbox (helmeted head)
          const hx = foe.x;
          const hy = foe.y - 43;
          if (segPointDist(hx, hy, ar.px, ar.py, ar.x, ar.y) < 12.5) {
            ar.alive = false;
            const dmg = 40 + (ar.fire ? 10 : 0);
            damageArcher(foe, dmg, true, ar.fire, hx, hy);
            continue;
          }

          // 3. Body hitbox
          const bx = foe.x;
          const by = foe.y - 21;
          if (segPointDist(bx, by, ar.px, ar.py, ar.x, ar.y) < 16) {
            ar.alive = false;
            const dmg = 20 + (ar.fire ? 10 : 0);
            damageArcher(foe, dmg, false, ar.fire, ar.x, ar.y);
            continue;
          }
        }

        // Check castle towers & ground stick
        let hitWall = false;
        for (const a of archers) {
          const t = a.tower;
          if (ar.x >= t.x && ar.x <= t.x + t.w && ar.y >= t.y + 4 && ar.y <= gy) {
            hitWall = true;
            break;
          }
        }
        if (hitWall || ar.y >= gy) {
          ar.alive = false;
          stuckArrows.push({
            x: ar.x, y: Math.min(ar.y, gy), ang: Math.atan2(ar.vy, ar.vx), color: ar.color,
          });
          if (stuckArrows.length > 28) stuckArrows.shift();
          ctx.audio.playTone(130, 0.05, 'triangle', 0.16, 70);
          spawnSparks(ar.x, Math.min(ar.y, gy), '#785a3a', 5, 75);
        } else if (ar.x < -80 || ar.x > W + 80 || ar.y > H + 80) {
          ar.alive = false;
        }
      }

      // Mid-air Arrow vs Arrow clash (凌空折箭!)
      for (let i = 0; i < arrows.length; i++) {
        const a1 = arrows[i];
        if (!a1.alive) continue;
        for (let j = i + 1; j < arrows.length; j++) {
          const a2 = arrows[j];
          if (!a2.alive || a1.owner === a2.owner) continue;
          const d = Math.min(
            dist(a1.x, a1.y, a2.x, a2.y),
            segPointDist(a2.x, a2.y, a1.px, a1.py, a1.x, a1.y),
            segPointDist(a1.x, a1.y, a2.px, a2.py, a2.x, a2.y),
          );
          if (d < 16) {
            breakArrowInAir(a1, a2);
            break;
          }
        }
      }

      arrows = arrows.filter((a) => a.alive);
    }

    function drawParchmentScene() {
      ctx.styles.drawParchment(g, W, H);
      const gy = groundY();

      // Woodcut cross-hatched clouds
      g.save();
      g.strokeStyle = 'rgba(71, 51, 31, 0.25)';
      g.fillStyle = 'rgba(249, 240, 220, 0.55)';
      g.lineWidth = 1.4;
      for (const c of clouds) {
        g.beginPath();
        g.arc(c.x, c.y, 18 * c.s, Math.PI * 0.5, Math.PI * 1.5);
        g.arc(c.x + 18 * c.s, c.y - 8 * c.s, 20 * c.s, Math.PI, Math.PI * 2);
        g.arc(c.x + 38 * c.s, c.y, 16 * c.s, Math.PI * 1.5, Math.PI * 0.5);
        g.closePath();
        g.fill();
        g.stroke();
      }

      // Faint ink wind streaks
      g.strokeStyle = 'rgba(92, 64, 38, 0.24)';
      g.lineWidth = 1.2;
      const dirSign = wind >= 0 ? 1 : -1;
      for (const ws of windStreaks) {
        g.beginPath();
        g.moveTo(ws.x, ws.y);
        g.quadraticCurveTo(ws.x + ws.len * 0.5 * dirSign, ws.y - 4, ws.x + ws.len * dirSign, ws.y);
        g.stroke();
      }

      // Distant medieval ink hills
      g.fillStyle = 'rgba(139, 108, 69, 0.18)';
      g.beginPath();
      g.moveTo(0, gy);
      for (let x = 0; x <= W; x += 28) {
        const y = gy - 26 - Math.sin(x * 0.008 + 1) * 28 - Math.cos(x * 0.019) * 14;
        g.lineTo(x, y);
      }
      g.lineTo(W, gy);
      g.closePath();
      g.fill();

      // Valley ground with woodcut ink hatching
      g.fillStyle = '#c8ae7d';
      g.fillRect(0, gy, W, H - gy);
      g.strokeStyle = '#3b2818';
      g.lineWidth = 2.4;
      g.beginPath();
      g.moveTo(0, gy);
      g.lineTo(W, gy);
      g.stroke();

      g.strokeStyle = 'rgba(59, 40, 24, 0.25)';
      g.lineWidth = 1;
      for (let x = 8; x < W; x += 18) {
        g.beginPath();
        g.moveTo(x, gy);
        g.lineTo(x - 10, gy + 14);
        g.stroke();
      }
      g.restore();
    }

    function drawBrazier() {
      const { x, y, r } = brazier;
      g.save();
      // Hanging iron chain from top arch
      g.strokeStyle = 'rgba(59, 40, 24, 0.52)';
      g.lineWidth = 2;
      g.setLineDash([4, 3]);
      g.beginPath();
      g.moveTo(W * 0.5, 58);
      g.lineTo(x, y - r * 0.6);
      g.stroke();
      g.setLineDash([]);

      // Animated medieval fire flames
      const flick = Math.sin(time * 16) * 4;
      const windLean = clamp(wind * 0.14, -14, 14);
      g.fillStyle = 'rgba(234, 88, 12, 0.82)';
      g.beginPath();
      g.moveTo(x - r * 0.65, y);
      g.quadraticCurveTo(x - r * 0.4, y - r * 1.2, x + windLean, y - r * 1.55 - flick);
      g.quadraticCurveTo(x + r * 0.5, y - r * 1.1, x + r * 0.65, y);
      g.closePath();
      g.fill();

      g.fillStyle = '#fde047';
      g.beginPath();
      g.moveTo(x - r * 0.35, y);
      g.quadraticCurveTo(x, y - r * 0.75, x + windLean * 0.6, y - r * 1.0 - flick * 0.6);
      g.quadraticCurveTo(x + r * 0.3, y - r * 0.6, x + r * 0.35, y);
      g.closePath();
      g.fill();

      // Iron bowl
      g.fillStyle = '#3b2818';
      g.strokeStyle = '#1c120a';
      g.lineWidth = 2;
      g.beginPath();
      g.arc(x, y, r * 0.72, 0, Math.PI);
      g.closePath();
      g.fill();
      g.stroke();

      g.fillStyle = 'rgba(92, 45, 20, 0.8)';
      g.font = '700 10px serif';
      g.textAlign = 'center';
      g.fillText('穿火增伤', x, y + r + 10);
      g.restore();
    }

    function drawTower(a) {
      const t = a.tower;
      g.save();
      // Stone body
      g.fillStyle = '#dfd0b0';
      g.strokeStyle = '#3b2818';
      g.lineWidth = 2.4;
      g.fillRect(t.x, t.y, t.w, t.h);
      g.strokeRect(t.x, t.y, t.w, t.h);

      // Stone masonry courses & cross-hatching shadow
      g.strokeStyle = 'rgba(59, 40, 24, 0.32)';
      g.lineWidth = 1.1;
      const rowH = 18;
      for (let y = t.y + rowH; y < t.y + t.h; y += rowH) {
        g.beginPath();
        g.moveTo(t.x, y);
        g.lineTo(t.x + t.w, y);
        g.stroke();
        const offset = Math.floor((y - t.y) / rowH) % 2 === 0 ? 12 : 24;
        for (let x = t.x + offset; x < t.x + t.w - 6; x += 26) {
          g.beginPath();
          g.moveTo(x, y - rowH);
          g.lineTo(x, y);
          g.stroke();
        }
      }

      // Battlement merlons
      const merlonW = t.w / 5;
      g.fillStyle = '#d3bf97';
      g.strokeStyle = '#3b2818';
      g.lineWidth = 2;
      for (let i = 0; i < 5; i += 2) {
        g.fillRect(t.x + i * merlonW, t.y - 10, merlonW, 11);
        g.strokeRect(t.x + i * merlonW, t.y - 10, merlonW, 11);
      }

      // Arched arrow-slit window
      const wx = t.x + t.w * 0.5;
      const wy = t.y + 42;
      g.fillStyle = '#291c12';
      g.beginPath();
      g.arc(wx, wy, 5, Math.PI, 0);
      g.lineTo(wx + 5, wy + 22);
      g.lineTo(wx - 5, wy + 22);
      g.closePath();
      g.fill();

      // Fluttering heraldic wind banner pole on outer tower corner
      const poleX = a.dir === 1 ? t.x + 8 : t.x + t.w - 8;
      const poleTop = t.y - 46;
      g.strokeStyle = '#3b2818';
      g.lineWidth = 2.4;
      g.beginPath();
      g.moveTo(poleX, t.y - 8);
      g.lineTo(poleX, poleTop);
      g.stroke();

      const flagLen = 36;
      const wDir = Math.abs(wind) < 10 ? a.dir : (wind > 0 ? 1 : -1);
      const wave = Math.sin(time * (5 + Math.abs(wind) * 0.06) + a.id) * 6;
      g.fillStyle = a.color;
      g.beginPath();
      g.moveTo(poleX, poleTop + 2);
      g.quadraticCurveTo(poleX + wDir * flagLen * 0.5, poleTop + 4 + wave, poleX + wDir * flagLen, poleTop + 8 - wave * 0.5);
      g.lineTo(poleX + wDir * flagLen * 0.78, poleTop + 14);
      g.lineTo(poleX + wDir * flagLen, poleTop + 20 + wave * 0.4);
      g.quadraticCurveTo(poleX + wDir * flagLen * 0.5, poleTop + 18 + wave, poleX, poleTop + 19);
      g.closePath();
      g.fill();
      g.stroke();
      g.restore();
    }

    function drawArcher(a) {
      const { x, y, dir } = a;
      const rad = (a.aimDeg * Math.PI) / 180;
      const recoilOff = a.recoil * 16 * -dir;

      g.save();
      g.translate(x + recoilOff, y);

      // Hit flash tint
      const ink = a.hitFlash > 0 ? '#dc2626' : '#26180d';

      // Flowing medieval cloak
      const cloakWave = Math.sin(time * 6 + a.id) * 3 + clamp(wind * 0.07, -8, 8);
      g.fillStyle = a.color;
      g.strokeStyle = ink;
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(-dir * 4, -34);
      g.quadraticCurveTo(-dir * 16 + cloakWave, -18, -dir * 18 + cloakWave, -2);
      g.lineTo(-dir * 4, -4);
      g.closePath();
      g.fill();
      g.stroke();

      // Legs & Tunic torso
      g.strokeStyle = ink;
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(-5, -14); g.lineTo(-7, 0);
      g.moveTo(5, -14); g.lineTo(7, 0);
      g.stroke();

      g.fillStyle = a.color;
      g.strokeStyle = ink;
      g.lineWidth = 2;
      g.beginPath();
      g.roundRect(-8, -35, 16, 22, 4);
      g.fill();
      g.stroke();

      // Plumed Kettle Helmet (Headshot zone)
      g.fillStyle = '#e7d8be';
      g.beginPath();
      g.arc(0, -43, 8.5, 0, Math.PI * 2);
      g.fill();
      g.stroke();
      // Steel helmet dome + brim
      g.fillStyle = '#64748b';
      g.beginPath();
      g.arc(0, -45, 9.5, Math.PI, 0);
      g.closePath();
      g.fill();
      g.stroke();
      g.beginPath();
      g.moveTo(-12, -45); g.lineTo(12, -45);
      g.stroke();
      // Crest plume
      g.fillStyle = a.color;
      g.beginPath();
      g.ellipse(-dir * 5, -54, 7, 3.5, dir * -0.4, 0, Math.PI * 2);
      g.fill();

      // Bow & Arm OR Raised Heraldic Shield
      if (a.shielding) {
        const isParryWin = a.shieldTime <= 0.26;
        g.save();
        g.translate(dir * 15, -28);
        if (isParryWin) {
          g.shadowColor = '#f59e0b';
          g.shadowBlur = 12;
        }
        g.fillStyle = a.color;
        g.strokeStyle = isParryWin ? '#facc15' : '#26180d';
        g.lineWidth = isParryWin ? 3 : 2.2;
        // Medieval heater shield
        g.beginPath();
        g.moveTo(-8, -16);
        g.lineTo(8, -16);
        g.lineTo(8, 2);
        g.quadraticCurveTo(8, 14, 0, 19);
        g.quadraticCurveTo(-8, 14, -8, 2);
        g.closePath();
        g.fill();
        g.stroke();
        // Gold heraldic cross
        g.strokeStyle = '#f3e5c8';
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(0, -11); g.lineTo(0, 13);
        g.moveTo(-5, -3); g.lineTo(5, -3);
        g.stroke();
        g.restore();
      } else {
        // Articulated Longbow
        g.save();
        g.translate(dir * 6, -31);
        g.scale(dir, 1);
        g.rotate(-rad);

        const pull = a.drawing ? a.draw * 13 : 0;
        // Bow stave (yew wood curve)
        g.strokeStyle = '#5c3317';
        g.lineWidth = 3.2;
        g.beginPath();
        g.moveTo(6 - pull * 0.15, -18);
        g.quadraticCurveTo(16, 0, 6 - pull * 0.15, 18);
        g.stroke();

        // Bowstring flexing back
        g.strokeStyle = '#26180d';
        g.lineWidth = 1.2;
        g.beginPath();
        g.moveTo(6 - pull * 0.15, -18);
        g.lineTo(4 - pull, 0);
        g.lineTo(6 - pull * 0.15, 18);
        g.stroke();

        // Nocked arrow when drawing or fire-buffed
        if (a.drawing || a.fireBuff) {
          g.strokeStyle = '#3b2818';
          g.lineWidth = 2;
          g.beginPath();
          g.moveTo(4 - pull, 0);
          g.lineTo(24 - pull * 0.4, 0);
          g.stroke();
          // Arrowhead
          const tipX = 24 - pull * 0.4;
          g.fillStyle = (a.fireBuff || a.draw >= 0.96) ? '#ea580c' : '#334155';
          g.beginPath();
          g.moveTo(tipX + 6, 0);
          g.lineTo(tipX - 1, -3.5);
          g.lineTo(tipX - 1, 3.5);
          g.closePath();
          g.fill();
        }
        g.restore();
      }

      // Shield stamina bar under tower top & power meter when drawing
      const barW = 46;
      const barY = 10;
      g.fillStyle = 'rgba(38, 24, 13, 0.25)';
      g.fillRect(-barW * 0.5, barY, barW, 5);
      g.fillStyle = a.guardBroken > 0 ? '#ef4444' : '#3b82f6';
      g.fillRect(-barW * 0.5, barY, barW * (a.stamina / 100), 5);

      if (a.drawing) {
        const pCol = a.draw >= 0.96 ? '#ea580c' : '#991b1b';
        g.fillStyle = 'rgba(38, 24, 13, 0.28)';
        g.fillRect(-barW * 0.5, -66, barW, 6);
        g.fillStyle = pCol;
        g.fillRect(-barW * 0.5, -66, barW * a.draw, 6);
      }

      if (a.fireBuff) {
        g.fillStyle = '#c2410c';
        g.font = '700 11px serif';
        g.textAlign = 'center';
        g.fillText('🔥 烈火箭就绪', 0, -72);
      }

      // Angle readout subtle tag
      g.fillStyle = '#3b2818';
      g.font = '700 11px Georgia, serif';
      g.textAlign = 'center';
      g.fillText(`${Math.round(a.aimDeg)}°`, 0, 28);
      g.restore();

      // Short dotted ballistic preview arc while drawing
      if (a.drawing && state === 'playing') {
        const orig = bowOrigin(a);
        const maxSpd = clamp(W * 0.92, 620, 880);
        const spd = maxSpd * (0.34 + 0.66 * a.draw);
        const vx = Math.cos(rad) * spd * dir;
        const vy = -Math.sin(rad) * spd;
        g.save();
        g.fillStyle = a.draw >= 0.96 ? '#ea580c' : a.color;
        for (let k = 1; k <= 8; k++) {
          const t = k * 0.045;
          const px = orig.x + vx * t + 0.5 * wind * 1.15 * t * t;
          const py = orig.y + vy * t + 0.5 * GRAVITY * t * t;
          g.globalAlpha = 0.72 * (1 - k / 10);
          g.beginPath();
          g.arc(px, py, 2.6, 0, Math.PI * 2);
          g.fill();
        }
        g.restore();
      }
    }

    function drawArrowObj(x, y, ang, color, fire = false) {
      g.save();
      g.translate(x, y);
      g.rotate(ang);
      // Wooden shaft
      g.strokeStyle = '#3b2818';
      g.lineWidth = 2.2;
      g.beginPath();
      g.moveTo(-18, 0);
      g.lineTo(8, 0);
      g.stroke();
      // Fletching feathers
      g.fillStyle = color;
      g.beginPath();
      g.moveTo(-18, 0); g.lineTo(-12, -4); g.lineTo(-9, 0); g.lineTo(-12, 4);
      g.closePath();
      g.fill();
      // Broadhead tip
      g.fillStyle = fire ? '#f97316' : '#334155';
      g.beginPath();
      g.moveTo(13, 0); g.lineTo(6, -3.5); g.lineTo(6, 3.5);
      g.closePath();
      g.fill();
      if (fire) {
        g.fillStyle = '#fde047';
        g.beginPath();
        g.arc(9, 0, 3.5, 0, Math.PI * 2);
        g.fill();
      }
      g.restore();
    }

    function drawManuscriptHud() {
      // Illuminated manuscript double border
      g.save();
      g.strokeStyle = 'rgba(59, 40, 24, 0.45)';
      g.lineWidth = 2;
      g.strokeRect(8, 8, W - 16, H - 16);
      g.lineWidth = 1;
      g.strokeRect(12, 12, W - 24, H - 24);

      // Player HP Scrolls
      const drawHpScroll = (a, alignRight) => {
        const bw = clamp(W * 0.28, 160, 240);
        const bx = alignRight ? W - 24 - bw : 24;
        const by = 18;

        g.fillStyle = 'rgba(243, 229, 200, 0.9)';
        g.strokeStyle = a.color;
        g.lineWidth = 2;
        g.beginPath();
        g.roundRect(bx, by, bw, 42, 6);
        g.fill();
        g.stroke();

        g.fillStyle = a.color;
        g.font = '800 13px Georgia, serif';
        g.textAlign = 'left';
        g.fillText(a.name, bx + 10, by + 16);

        // Round win wax-seal pips
        for (let k = 0; k < WIN_ROUNDS; k++) {
          const px = bx + bw - 16 - k * 18;
          const py = by + 13;
          g.beginPath();
          g.arc(px, py, 6, 0, Math.PI * 2);
          g.fillStyle = k < roundWins[a.id] ? a.color : 'rgba(59, 40, 24, 0.16)';
          g.fill();
          g.strokeStyle = '#3b2818';
          g.lineWidth = 1.2;
          g.stroke();
        }

        // HP bar
        const hpRatio = clamp(a.hp / MAX_HP, 0, 1);
        g.fillStyle = 'rgba(59, 40, 24, 0.18)';
        g.fillRect(bx + 10, by + 24, bw - 20, 11);
        g.fillStyle = a.color;
        g.fillRect(bx + 10, by + 24, (bw - 20) * hpRatio, 11);
        g.strokeStyle = '#3b2818';
        g.lineWidth = 1;
        g.strokeRect(bx + 10, by + 24, bw - 20, 11);

        g.fillStyle = '#fef3c7';
        g.font = '700 10px system-ui, sans-serif';
        g.textAlign = 'center';
        g.fillText(`${Math.ceil(a.hp)} / ${MAX_HP}`, bx + bw * 0.5, by + 33);
      };

      if (archers.length === 2) {
        drawHpScroll(archers[0], false);
        drawHpScroll(archers[1], true);
      }

      // Center Heraldic Wind Vane Badge
      const vw = 148;
      const vx = (W - vw) * 0.5;
      g.fillStyle = 'rgba(243, 229, 200, 0.92)';
      g.strokeStyle = '#3b2818';
      g.lineWidth = 2;
      g.beginPath();
      g.roundRect(vx, 18, vw, 42, 8);
      g.fill();
      g.stroke();

      g.textAlign = 'center';
      g.fillStyle = '#3b2818';
      g.font = '700 11px Georgia, serif';
      g.fillText(`第 ${roundNum} 回合 · 风向风力`, W * 0.5, 32);

      const wLevel = Math.min(4, Math.ceil(Math.abs(wind) / 30));
      const arrowTxt = Math.abs(wind) < 12
        ? '— 无风 —'
        : (wind > 0 ? `${'▸'.repeat(wLevel)} 顺右风 ${wLevel}级` : `顺左风 ${wLevel}级 ${'◂'.repeat(wLevel)}`);
      g.fillStyle = Math.abs(wind) > 85 ? '#991b1b' : '#1e3a5f';
      g.font = '800 12px system-ui, sans-serif';
      g.fillText(arrowTxt, W * 0.5, 50);

      // Bottom control legend
      g.fillStyle = '#3b2818';
      g.font = '700 12px system-ui, sans-serif';
      g.fillText(
        'P1: W/S调角 + 按住F拉弓松手射 + A举盾   ｜   P2: I/K调角 + 按住O/回车拉弓 + L举盾',
        W * 0.5,
        H - 18,
      );
      g.restore();
    }

    function drawOverlays() {
      if (state === 'roundOver') {
        g.save();
        const bw = Math.min(400, W * 0.82);
        const bx = (W - bw) * 0.5;
        const by = H * 0.34;
        g.fillStyle = 'rgba(243, 229, 200, 0.95)';
        g.strokeStyle = roundBanner.color;
        g.lineWidth = 3;
        g.beginPath();
        g.roundRect(bx, by, bw, 88, 12);
        g.fill();
        g.stroke();
        g.textAlign = 'center';
        g.fillStyle = roundBanner.color;
        g.font = '800 22px Georgia, serif';
        g.fillText(roundBanner.text, W * 0.5, by + 36);
        g.fillStyle = '#3b2818';
        g.font = '600 13px system-ui, sans-serif';
        g.fillText(roundBanner.sub, W * 0.5, by + 64);
        g.restore();
      }

      if (state === 'title' || state === 'matchOver') {
        g.save();
        g.fillStyle = 'rgba(38, 24, 13, 0.58)';
        g.fillRect(0, 0, W, H);
        const cw = Math.min(450, W * 0.86);
        const ch = 248;
        const cx = (W - cw) * 0.5;
        const cy = (H - ch) * 0.5;

        g.fillStyle = '#f3e5c8';
        g.strokeStyle = '#3b2818';
        g.lineWidth = 3.5;
        g.beginPath();
        g.roundRect(cx, cy, cw, ch, 14);
        g.fill();
        g.stroke();
        g.strokeStyle = '#991b1b';
        g.lineWidth = 1.2;
        g.strokeRect(cx + 8, cy + 8, cw - 16, ch - 16);

        g.textAlign = 'center';
        const winCol = matchWinner === 1 ? '#1e3a5f' : '#991b1b';
        g.fillStyle = state === 'title' ? '#991b1b' : winCol;
        g.font = '800 26px Georgia, serif';
        g.fillText(
          state === 'title' ? '中世纪城堡弓箭对射' : `${archers[matchWinner]?.name || ''} 凯旋夺冠！`,
          W * 0.5,
          cy + 52,
        );

        g.fillStyle = '#3b2818';
        g.font = '600 13px system-ui, sans-serif';
        if (state === 'title') {
          g.fillText('实时双塔对射 · 三局两胜 · 顺逆风弹道博弈', W * 0.5, cy + 88);
          g.fillText('爆头双倍暴击 ｜ 精准举盾弹反 ｜ 穿火盆点燃烈箭 ｜ 凌空折箭！', W * 0.5, cy + 114);
          g.fillStyle = '#1e3a5f';
          g.fillText('P1: W/S调角 + F拉弓 + A举盾  ｜  P2: I/K调角 + O/回车拉弓 + L举盾', W * 0.5, cy + 144);
        } else {
          g.fillText(`最终回合比分：P1  ${roundWins[0]}  :  ${roundWins[1]}  P2`, W * 0.5, cy + 94);
          g.fillText(
            `爆头: P1(${stats.headshots[0]}) vs P2(${stats.headshots[1]})  ·  弹反: ${stats.parries[0]}/${stats.parries[1]}  ·  凌空折箭: ${stats.clashes}`,
            W * 0.5,
            cy + 128,
          );
        }

        const bw = 210;
        const bh = 44;
        const bx = (W - bw) * 0.5;
        const by = cy + 174;
        g.fillStyle = state === 'title' ? '#991b1b' : winCol;
        g.beginPath();
        g.roundRect(bx, by, bw, bh, 22);
        g.fill();
        g.fillStyle = '#f3e5c8';
        g.font = '800 16px Georgia, serif';
        g.fillText(state === 'title' ? '鸣号开战 (点击/F/O)' : '再战三回合 (点击/F/O)', W * 0.5, by + 27);
        g.restore();
      }
    }

    function render() {
      g.save();
      if (shake > 0.2) {
        g.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
      }

      drawParchmentScene();
      drawBrazier();

      for (const a of archers) drawTower(a);
      for (const sa of stuckArrows) drawArrowObj(sa.x, sa.y, sa.ang, sa.color, false);
      for (const a of archers) drawArcher(a);
      for (const ar of arrows) drawArrowObj(ar.x, ar.y, Math.atan2(ar.vy, ar.vx), ar.color, ar.fire);

      // Broken spinning arrow debris
      g.strokeStyle = '#3b2818';
      g.lineWidth = 2;
      for (const d of debris) {
        g.save();
        g.globalAlpha = clamp(d.life, 0, 1);
        g.translate(d.x, d.y);
        g.rotate(d.ang);
        g.beginPath();
        g.moveTo(-d.len * 0.5, 0);
        g.lineTo(d.len * 0.5, 0);
        g.stroke();
        g.restore();
      }

      // Particles
      for (const p of particles) {
        g.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
        g.fillStyle = p.color;
        g.beginPath();
        g.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        g.fill();
      }
      g.globalAlpha = 1;

      // Floating callout popups
      for (const pop of popups) {
        g.save();
        g.globalAlpha = clamp(pop.life / pop.maxLife, 0, 1);
        g.fillStyle = pop.color;
        g.font = pop.big ? '800 18px Georgia, serif' : '700 13px system-ui, sans-serif';
        g.textAlign = 'center';
        g.fillText(pop.text, pop.x, pop.y);
        g.restore();
      }

      g.restore();
      drawManuscriptHud();
      drawOverlays();
    }

    initScenery();
    createArchers();
    updateHud();

    ctx.raf((dt) => {
      update(dt);
      render();
    });

    return {
      restart() {
        startRound(true);
      },
      destroy() {},
    };
  },
};
