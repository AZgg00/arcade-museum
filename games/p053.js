// p053 (#161) 双人合作雷达守城 (2P Co-op Radar Defense)
// Visual Style: 战术绿磷雷达指挥屏 (工业与科技) | Palette: ['#061611', '#4ade80', '#f59e0b']

export default {
  id: 'p053',
  mount(container, ctx) {
    const { clamp, lerp, dist, createHiDPICanvas } = ctx.utils;
    const screen = createHiDPICanvas(container);
    const { canvas, ctx: g } = screen;
    canvas.style.touchAction = 'none';
    let W = screen.w;
    let H = screen.h;

    const PAL = {
      bg: '#061611',
      bgDeep: '#020906',
      green: '#4ade80',
      greenBright: '#bbf7d0',
      greenDim: 'rgba(74, 222, 128, 0.22)',
      amber: '#f59e0b',
      amberBright: '#fde68a',
      cyan: '#38bdf8',
      red: '#ef4444',
      purple: '#c084fc',
    };

    const TOTAL_WAVES = 10;
    const keys = new Set();
    let cx = W * 0.5;
    let cy = H * 0.52;
    let radarR = Math.min(W * 0.44, H * 0.41);
    let rematchBtn = { x: 0, y: 0, w: 220, h: 46 };
    let st = {};

    function computeLayout() {
      cx = W * 0.5;
      cy = H * 0.53;
      radarR = clamp(Math.min(W * 0.45, (H - 84) * 0.47), 125, 330);
      rematchBtn = { x: cx - 110, y: cy + 88, w: 220, h: 46 };
    }

    function makePlayer(idx) {
      const side = idx === 0 ? -1 : 1;
      return {
        idx,
        name: idx === 0 ? 'P1 绿磷' : 'P2 琥珀',
        color: idx === 0 ? PAL.green : PAL.amber,
        bright: idx === 0 ? PAL.greenBright : PAL.amberBright,
        x: cx + side * radarR * 0.34,
        y: cy,
        vx: 0,
        vy: 0,
        angle: idx === 0 ? Math.PI : 0,
        hp: 4,
        maxHp: 4,
        downed: false,
        reviveProg: 0,
        invuln: 0,
        fireCd: 0,
        weapon: 'pulse', // pulse | spread | laser
        weaponT: 0,
        kills: 0,
        revives: 0,
        muzzle: 0,
        lockId: null,
      };
    }

    function resetGame(autoStart = false) {
      computeLayout();
      st = {
        phase: autoStart ? 'playing' : 'title', // title | playing | won | gameover
        t: 0,
        sweep: -Math.PI * 0.5,
        shake: 0,
        coreHp: 100,
        coreMaxHp: 100,
        coreHit: 0,
        wave: 0,
        waveDelay: 0.9,
        spawnQueue: [],
        spawnTimer: 0,
        score: 0,
        nextId: 1,
        players: [makePlayer(0), makePlayer(1)],
        enemies: [],
        bullets: [],
        ebullets: [],
        beams: [],
        pickups: [],
        particles: [],
        rings: [],
        popups: [],
        banner: '',
        bannerT: 0,
        endReason: '',
        endLock: 0,
      };
      if (autoStart) {
        ctx.reportState('playing');
        startNextWave();
      }
      updateHud();
    }

    function updateHud() {
      const p1 = st.players[0];
      const p2 = st.players[1];
      const s1 = p1.downed ? '待救援!' : `HP${p1.hp}`;
      const s2 = p2.downed ? '待救援!' : `HP${p2.hp}`;
      ctx.setHudInfo(`波次 ${Math.max(1, st.wave)}/${TOTAL_WAVES} ｜ 核心 ${Math.ceil(st.coreHp)}% ｜ P1 ${s1} · P2 ${s2} ｜ 积分 ${st.score}`);
    }

    function addRing(x, y, maxR, color, dur = 0.45, lw = 2.5) {
      st.rings.push({ x, y, r: 4, maxR, color, t: dur, maxT: dur, lw });
    }

    function addPop(x, y, text, color = PAL.greenBright, size = 14) {
      st.popups.push({ x, y, vy: -36, text, color, size, t: 0.95, maxT: 0.95 });
    }

    function addBurst(x, y, color, count = 12, speed = 150) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = speed * (0.3 + Math.random() * 0.85);
        st.particles.push({
          x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
          r: 1.8 + Math.random() * 3, color, life: 0.25 + Math.random() * 0.35, maxLife: 0.6,
        });
      }
    }

    function startNextWave() {
      st.wave++;
      const w = st.wave;
      const q = [];
      const scouts = 5 + w * 2;
      const hunters = w >= 2 ? Math.floor(w * 0.9) : 0;
      const tanks = w >= 3 ? Math.floor((w - 1) * 0.7) : 0;
      const splitters = w >= 4 ? Math.floor((w - 2) * 0.75) : 0;
      for (let i = 0; i < scouts; i++) q.push('scout');
      for (let i = 0; i < hunters; i++) q.push('hunter');
      for (let i = 0; i < tanks; i++) q.push('tank');
      for (let i = 0; i < splitters; i++) q.push('splitter');
      for (let i = q.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [q[i], q[j]] = [q[j], q[i]];
      }
      if (w === 5 || w === 10) q.push('boss');
      st.spawnQueue = q;
      st.spawnTimer = 0.35;
      st.banner = (w === 5 || w === 10) ? `⚠ 第 ${w} 波 · 母舰首领逼近!` : `第 ${w} / ${TOTAL_WAVES} 波 · 虫群来袭`;
      st.bannerT = 2.0;
      addRing(cx, cy, radarR, PAL.green, 0.7, 2);
      ctx.audio.playTone(w === 10 ? 220 : 660, 0.18, 'triangle', 0.24, w === 10 ? 110 : 990);
      updateHud();
    }

    function spawnEnemy(kind, sx = null, sy = null) {
      const ang = Math.random() * Math.PI * 2;
      const distOut = radarR + 18;
      const x = sx ?? (cx + Math.cos(ang) * distOut);
      const y = sy ?? (cy + Math.sin(ang) * distOut);
      const scale = 1 + (st.wave - 1) * 0.11;
      const defs = {
        scout: { r: 10, hp: 2 * scale, speed: 62 + st.wave * 3.2, dmg: 7, pts: 30, col: '#4ade80' },
        mini: { r: 7, hp: 1.2 * scale, speed: 92 + st.wave * 2.5, dmg: 5, pts: 15, col: '#a3e635' },
        hunter: { r: 11, hp: 2.8 * scale, speed: 78 + st.wave * 2.8, dmg: 1, pts: 45, col: '#fb7185' },
        splitter: { r: 13, hp: 4.5 * scale, speed: 50 + st.wave * 2.0, dmg: 11, pts: 65, col: '#c084fc' },
        tank: { r: 17, hp: 9.5 * scale, speed: 34 + st.wave * 1.3, dmg: 18, pts: 110, col: '#f59e0b' },
        boss: { r: 28, hp: (st.wave === 10 ? 78 : 44), speed: 24, dmg: 35, pts: 600, col: '#ef4444' },
      };
      const d = defs[kind];
      st.enemies.push({
        id: st.nextId++,
        kind, x, y, vx: 0, vy: 0, angle: Math.atan2(cy - y, cx - x),
        r: d.r, hp: d.hp, maxHp: d.hp, speed: d.speed, dmg: d.dmg, pts: d.pts, col: d.col,
        hitT: 0, pingGlow: 1.0, shootCd: 1.8, slowT: 0,
      });
    }

    function maybeDropPickup(x, y, force = false) {
      if (!force && Math.random() > 0.21) return;
      const roll = Math.random();
      const type = roll < 0.34 ? 'spread' : roll < 0.64 ? 'laser' : roll < 0.85 ? 'repair' : 'emp';
      const meta = {
        spread: { label: '散弹', col: PAL.amber },
        laser: { label: '激光', col: PAL.cyan },
        repair: { label: '修复', col: PAL.green },
        emp: { label: '脉冲', col: PAL.purple },
      }[type];
      st.pickups.push({ x, y, type, label: meta.label, col: meta.col, life: 13, maxLife: 13 });
    }

    function findAimAngle(p) {
      let best = null;
      let bestScore = Infinity;
      for (const e of st.enemies) {
        const d = dist(p.x, p.y, e.x, e.y);
        if (d > radarR * 1.45) continue;
        const ang = Math.atan2(e.y - p.y, e.x - p.x);
        const diff = Math.abs(Math.atan2(Math.sin(ang - p.angle), Math.cos(ang - p.angle)));
        const score = d * (diff < 0.72 ? 0.55 : 1.35);
        if (score < bestScore) { bestScore = score; best = e; }
      }
      p.lockId = best ? best.id : null;
      if (!best) return p.angle;
      const ang = Math.atan2(best.y - p.y, best.x - p.x);
      const diff = Math.atan2(Math.sin(ang - p.angle), Math.cos(ang - p.angle));
      return Math.abs(diff) < 0.85 ? ang : (Math.hypot(p.vx, p.vy) < 12 ? ang : p.angle);
    }

    function damageEnemy(e, dmg, ownerIdx) {
      e.hp -= dmg;
      e.hitT = 0.11;
      e.pingGlow = 1;
      if (e.hp > 0) return false;
      const p = st.players[ownerIdx];
      if (p) p.kills++;
      st.score += e.pts;
      ctx.reportScore(st.score);
      addBurst(e.x, e.y, e.col, e.kind === 'boss' ? 36 : 12, e.kind === 'boss' ? 250 : 150);
      addRing(e.x, e.y, e.r * 2.7, e.col, 0.35, e.kind === 'boss' ? 3 : 2);
      if (e.kind === 'boss') {
        st.shake = Math.max(st.shake, 14);
        ctx.audio.sfx('explosion');
        addPop(e.x, e.y - 12, '+600 首领击毁!', PAL.amberBright, 18);
        maybeDropPickup(e.x - 18, e.y, true);
        maybeDropPickup(e.x + 18, e.y, true);
      } else {
        if (e.kind === 'tank') {
          st.shake = Math.max(st.shake, 5);
          maybeDropPickup(e.x, e.y, Math.random() < 0.55);
        } else {
          maybeDropPickup(e.x, e.y, false);
        }
        if (e.kind === 'splitter') {
          for (let k = -1; k <= 1; k += 2) {
            spawnEnemy('mini', e.x + k * 10, e.y - k * 8);
          }
        }
        ctx.audio.playTone(260 + Math.random() * 140, 0.08, 'triangle', 0.16, 95);
      }
      updateHud();
      return true;
    }

    function fireWeapon(p) {
      const ang = findAimAngle(p);
      p.angle = ang;
      p.muzzle = 0.08;
      const sx = p.x + Math.cos(ang) * 14;
      const sy = p.y + Math.sin(ang) * 14;

      if (p.weapon === 'laser') {
        p.fireCd = 0.24;
        const len = radarR * 1.9;
        const ex = sx + Math.cos(ang) * len;
        const ey = sy + Math.sin(ang) * len;
        st.beams.push({ x1: sx, y1: sy, x2: ex, y2: ey, col: PAL.cyan, t: 0.16, maxT: 0.16 });
        ctx.audio.playTone(980, 0.12, 'sawtooth', 0.18, 340);
        st.shake = Math.max(st.shake, 3);
        const dx = ex - sx, dy = ey - sy;
        const l2 = dx * dx + dy * dy || 1;
        for (let i = st.enemies.length - 1; i >= 0; i--) {
          const e = st.enemies[i];
          const proj = clamp(((e.x - sx) * dx + (e.y - sy) * dy) / l2, 0, 1);
          const d = dist(e.x, e.y, sx + dx * proj, sy + dy * proj);
          if (d <= e.r + 9) {
            addBurst(e.x, e.y, PAL.cyan, 6, 110);
            if (damageEnemy(e, 3.4, p.idx)) st.enemies.splice(i, 1);
          }
        }
        return;
      }

      if (p.weapon === 'spread') {
        p.fireCd = 0.26;
        for (let k = -2; k <= 2; k++) {
          const a = ang + k * 0.14;
          st.bullets.push({
            x: sx, y: sy, vx: Math.cos(a) * 430, vy: Math.sin(a) * 430,
            dmg: 1.5, r: 3.4, col: PAL.amberBright, owner: p.idx, life: 0.95,
          });
        }
        ctx.audio.playTone(520, 0.08, 'square', 0.16, 190);
        return;
      }

      p.fireCd = 0.16;
      st.bullets.push({
        x: sx, y: sy, vx: Math.cos(ang) * 470, vy: Math.sin(ang) * 470,
        dmg: 1.55, r: 3.4, col: p.bright, owner: p.idx, life: 1.15,
      });
      ctx.audio.playTone(p.idx === 0 ? 740 : 620, 0.055, 'triangle', 0.13, 320);
    }

    function hitPlayer(p) {
      if (p.downed || p.invuln > 0) return;
      p.hp = Math.max(0, p.hp - 1);
      p.invuln = 1.1;
      st.shake = Math.max(st.shake, 7);
      addBurst(p.x, p.y, p.color, 14, 150);
      ctx.audio.sfx('hit');
      if (p.hp <= 0) {
        p.downed = true;
        p.reviveProg = 0;
        addRing(p.x, p.y, 64, PAL.red, 0.55, 3);
        addPop(p.x, p.y - 16, `${p.name} 倒地! 快救援!`, PAL.red, 15);
        ctx.audio.playTone(280, 0.26, 'sawtooth', 0.22, 95);
        if (st.players.every((pl) => pl.downed)) {
          endMission('gameover', '双机失联 · 雷达防线崩溃');
        }
      }
      updateHud();
    }

    function endMission(stateName, reason) {
      st.phase = stateName;
      st.endReason = reason;
      st.endLock = 0.55;
      ctx.reportScore(st.score);
      ctx.reportState(stateName);
      ctx.audio.sfx(stateName === 'won' ? 'win' : 'lose');
    }

    function update(dt) {
      st.t += dt;
      st.sweep = (st.sweep + dt * 1.75) % (Math.PI * 2);
      st.shake = Math.max(0, st.shake - dt * 28);
      st.coreHit = Math.max(0, st.coreHit - dt * 3);
      if (st.endLock > 0) st.endLock = Math.max(0, st.endLock - dt);
      if (st.bannerT > 0) st.bannerT = Math.max(0, st.bannerT - dt);

      // Update ambient particles & rings even on end screen
      for (let i = st.particles.length - 1; i >= 0; i--) {
        const pt = st.particles[i];
        pt.x += pt.vx * dt; pt.y += pt.vy * dt;
        pt.vx *= 0.94; pt.vy *= 0.94;
        pt.life -= dt;
        if (pt.life <= 0) st.particles.splice(i, 1);
      }
      for (let i = st.rings.length - 1; i >= 0; i--) {
        const rg = st.rings[i];
        rg.t -= dt;
        rg.r = lerp(rg.maxR, 6, Math.max(0, rg.t / rg.maxT));
        if (rg.t <= 0) st.rings.splice(i, 1);
      }
      for (let i = st.popups.length - 1; i >= 0; i--) {
        const pp = st.popups[i];
        pp.y += pp.vy * dt; pp.t -= dt;
        if (pp.t <= 0) st.popups.splice(i, 1);
      }
      for (let i = st.beams.length - 1; i >= 0; i--) {
        st.beams[i].t -= dt;
        if (st.beams[i].t <= 0) st.beams.splice(i, 1);
      }

      if (st.phase !== 'playing') return;

      // Wave spawning
      if (st.spawnQueue.length > 0) {
        st.spawnTimer -= dt;
        if (st.spawnTimer <= 0) {
          spawnEnemy(st.spawnQueue.shift());
          st.spawnTimer = clamp(0.92 - st.wave * 0.055, 0.34, 0.92);
        }
      } else if (st.enemies.length === 0) {
        if (st.wave >= TOTAL_WAVES) {
          st.score += Math.round(st.coreHp * 10);
          addBurst(cx, cy, PAL.green, 40, 260);
          addBurst(cx, cy, PAL.amber, 40, 240);
          endMission('won', '10波虫群全歼 · 核心完好守住!');
          return;
        }
        st.waveDelay -= dt;
        if (st.waveDelay <= 0) {
          st.coreHp = Math.min(st.coreMaxHp, st.coreHp + 8);
          st.waveDelay = 1.65;
          startNextWave();
        }
      }

      // Players movement, fire, and co-op revival
      const controls = [
        { u: 'KeyW', d: 'KeyS', l: 'KeyA', r: 'KeyD', f: ['KeyF', 'Space'] },
        { u: 'ArrowUp', d: 'ArrowDown', l: 'ArrowLeft', r: 'ArrowRight', f: ['Enter'] },
      ];
      for (let i = 0; i < 2; i++) {
        const p = st.players[i];
        const c = controls[i];
        p.invuln = Math.max(0, p.invuln - dt);
        p.fireCd = Math.max(0, p.fireCd - dt);
        p.muzzle = Math.max(0, p.muzzle - dt);
        if (p.weaponT > 0) {
          p.weaponT -= dt;
          if (p.weaponT <= 0) p.weapon = 'pulse';
        }
        if (p.downed) {
          const mate = st.players[1 - i];
          if (!mate.downed && dist(p.x, p.y, mate.x, mate.y) < 58) {
            p.reviveProg += dt / 1.5;
            if (Math.random() < 0.25) ctx.audio.playTone(420 + p.reviveProg * 520, 0.05, 'sine', 0.12);
            if (p.reviveProg >= 1) {
              p.downed = false;
              p.hp = 3;
              p.invuln = 2.0;
              p.reviveProg = 0;
              mate.revives++;
              st.score += 150;
              addRing(p.x, p.y, 95, PAL.greenBright, 0.5, 3);
              addPop(p.x, p.y - 16, '救援成功! +150', PAL.greenBright, 15);
              ctx.audio.sfx('score');
              for (const e of st.enemies) {
                const d = dist(p.x, p.y, e.x, e.y);
                if (d < 110 && d > 1) {
                  e.x += ((e.x - p.x) / d) * 48;
                  e.y += ((e.y - p.y) / d) * 48;
                }
              }
              updateHud();
            }
          } else {
            p.reviveProg = Math.max(0, p.reviveProg - dt * 0.35);
          }
          continue;
        }

        let mx = (keys.has(c.r) ? 1 : 0) - (keys.has(c.l) ? 1 : 0);
        let my = (keys.has(c.d) ? 1 : 0) - (keys.has(c.u) ? 1 : 0);
        const mag = Math.hypot(mx, my);
        if (mag > 0) {
          mx /= mag; my /= mag;
          p.vx = lerp(p.vx, mx * 215, clamp(dt * 14, 0, 1));
          p.vy = lerp(p.vy, my * 215, clamp(dt * 14, 0, 1));
          const targetA = Math.atan2(my, mx);
          const diff = Math.atan2(Math.sin(targetA - p.angle), Math.cos(targetA - p.angle));
          p.angle += diff * clamp(dt * 16, 0, 1);
        } else {
          p.vx *= Math.pow(0.001, dt);
          p.vy *= Math.pow(0.001, dt);
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;

        // Clamp inside radar ring and outside core hub
        const dc = dist(p.x, p.y, cx, cy);
        const maxDist = radarR - 15;
        const minDist = 34;
        if (dc > maxDist) {
          p.x = cx + ((p.x - cx) / dc) * maxDist;
          p.y = cy + ((p.y - cy) / dc) * maxDist;
        } else if (dc < minDist && dc > 0.01) {
          p.x = cx + ((p.x - cx) / dc) * minDist;
          p.y = cy + ((p.y - cy) / dc) * minDist;
        }

        findAimAngle(p);
        if (c.f.some((k) => keys.has(k)) && p.fireCd <= 0) {
          fireWeapon(p);
        }
      }

      // Pickups
      for (let i = st.pickups.length - 1; i >= 0; i--) {
        const pk = st.pickups[i];
        pk.life -= dt;
        if (pk.life <= 0) { st.pickups.splice(i, 1); continue; }
        for (const p of st.players) {
          if (p.downed || dist(p.x, p.y, pk.x, pk.y) > 26) continue;
          ctx.audio.sfx('coin');
          addRing(pk.x, pk.y, 48, pk.col, 0.35, 2.5);
          if (pk.type === 'spread' || pk.type === 'laser') {
            p.weapon = pk.type;
            p.weaponT = pk.type === 'laser' ? 8.5 : 10.5;
            addPop(pk.x, pk.y - 10, `${p.name} 获得${pk.label}!`, pk.col, 15);
          } else if (pk.type === 'repair') {
            st.coreHp = Math.min(st.coreMaxHp, st.coreHp + 22);
            st.players.forEach((pl) => { if (!pl.downed) pl.hp = Math.min(pl.maxHp, pl.hp + 2); });
            addPop(pk.x, pk.y - 10, '核心 +22% · 全体修复', PAL.greenBright, 15);
          } else if (pk.type === 'emp') {
            addRing(cx, cy, radarR, PAL.purple, 0.65, 4);
            st.shake = Math.max(st.shake, 9);
            ctx.audio.playTone(180, 0.35, 'sawtooth', 0.25, 55);
            addPop(pk.x, pk.y - 10, '电磁脉冲! 全屏减速重创', PAL.purple, 15);
            for (let j = st.enemies.length - 1; j >= 0; j--) {
              st.enemies[j].slowT = 4.0;
              if (damageEnemy(st.enemies[j], 3.5, p.idx)) st.enemies.splice(j, 1);
            }
          }
          st.pickups.splice(i, 1);
          updateHud();
          break;
        }
      }

      // Player bullets
      for (let i = st.bullets.length - 1; i >= 0; i--) {
        const b = st.bullets[i];
        b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
        if (b.life <= 0 || dist(b.x, b.y, cx, cy) > radarR + 30) {
          st.bullets.splice(i, 1);
          continue;
        }
        let hit = false;
        for (let j = st.enemies.length - 1; j >= 0; j--) {
          const e = st.enemies[j];
          if (dist(b.x, b.y, e.x, e.y) <= e.r + b.r) {
            addBurst(b.x, b.y, b.col, 4, 80);
            if (damageEnemy(e, b.dmg, b.owner)) st.enemies.splice(j, 1);
            hit = true;
            break;
          }
        }
        if (hit) st.bullets.splice(i, 1);
      }

      // Enemy bullets (from boss)
      for (let i = st.ebullets.length - 1; i >= 0; i--) {
        const eb = st.ebullets[i];
        eb.x += eb.vx * dt; eb.y += eb.vy * dt; eb.life -= dt;
        if (eb.life <= 0 || dist(eb.x, eb.y, cx, cy) > radarR + 24) {
          st.ebullets.splice(i, 1); continue;
        }
        let removed = false;
        for (const p of st.players) {
          if (!p.downed && dist(eb.x, eb.y, p.x, p.y) < 16) {
            hitPlayer(p);
            st.ebullets.splice(i, 1);
            removed = true;
            break;
          }
        }
        if (!removed && dist(eb.x, eb.y, cx, cy) < 26) {
          st.coreHp = Math.max(0, st.coreHp - 8);
          st.coreHit = 1;
          st.shake = Math.max(st.shake, 7);
          ctx.audio.sfx('hit');
          st.ebullets.splice(i, 1);
          if (st.coreHp <= 0) { endMission('gameover', '中央反应堆过载摧毁'); return; }
          updateHud();
        }
      }

      // Enemies AI
      for (let i = st.enemies.length - 1; i >= 0; i--) {
        const e = st.enemies[i];
        e.hitT = Math.max(0, e.hitT - dt);
        e.slowT = Math.max(0, e.slowT - dt);
        const eAng = Math.atan2(e.y - cy, e.x - cx);
        const sDiff = Math.abs(Math.atan2(Math.sin(eAng - st.sweep), Math.cos(eAng - st.sweep)));
        if (sDiff < 0.22) e.pingGlow = 1;
        else e.pingGlow = Math.max(0.42, e.pingGlow - dt * 0.45);

        let tx = cx, ty = cy;
        if (e.kind === 'hunter') {
          let bestD = Infinity;
          for (const p of st.players) {
            if (p.downed) continue;
            const d = dist(e.x, e.y, p.x, p.y);
            if (d < bestD) { bestD = d; tx = p.x; ty = p.y; }
          }
        }
        const ang = Math.atan2(ty - e.y, tx - e.x);
        e.angle = ang;
        const sp = e.speed * (e.slowT > 0 ? 0.45 : 1);
        e.x += Math.cos(ang) * sp * dt;
        e.y += Math.sin(ang) * sp * dt;

        if (e.kind === 'boss') {
          e.shootCd -= dt;
          if (e.shootCd <= 0) {
            e.shootCd = 2.0;
            const count = st.wave === 10 ? 8 : 6;
            for (let k = 0; k < count; k++) {
              const a = st.t + (k * Math.PI * 2) / count;
              st.ebullets.push({ x: e.x, y: e.y, vx: Math.cos(a) * 140, vy: Math.sin(a) * 140, life: 4.5 });
            }
            ctx.audio.playTone(300, 0.14, 'sawtooth', 0.16, 120);
          }
        }

        // Player collision
        for (const p of st.players) {
          if (!p.downed && dist(e.x, e.y, p.x, p.y) < e.r + 12) {
            hitPlayer(p);
            if (e.kind !== 'boss') {
              addBurst(e.x, e.y, e.col, 8, 120);
              st.enemies.splice(i, 1);
              break;
            }
          }
        }
        if (!st.enemies[i]) continue;

        // Core collision
        if (dist(e.x, e.y, cx, cy) < e.r + 24) {
          st.coreHp = Math.max(0, st.coreHp - e.dmg);
          st.coreHit = 1;
          st.shake = Math.max(st.shake, 11);
          addBurst(e.x, e.y, PAL.red, 18, 170);
          addRing(cx, cy, 78, PAL.red, 0.45, 3);
          ctx.audio.sfx('explosion');
          if (e.kind === 'boss') {
            e.x = cx + Math.cos(ang + Math.PI) * (radarR * 0.72);
            e.y = cy + Math.sin(ang + Math.PI) * (radarR * 0.72);
          } else {
            st.enemies.splice(i, 1);
          }
          updateHud();
          if (st.coreHp <= 0) { endMission('gameover', '中央反应堆遭虫群突破'); return; }
        }
      }
    }

    function drawRadarBackdrop() {
      ctx.styles.drawCRT(g, W, H, PAL.bg, 'rgba(74, 222, 128, 0.04)');

      // Radar bezel disc
      g.save();
      const grad = g.createRadialGradient(cx, cy, 10, cx, cy, radarR);
      grad.addColorStop(0, 'rgba(20, 83, 45, 0.38)');
      grad.addColorStop(0.75, 'rgba(6, 28, 20, 0.55)');
      grad.addColorStop(1, 'rgba(2, 12, 8, 0.85)');
      g.fillStyle = grad;
      g.beginPath();
      g.arc(cx, cy, radarR, 0, Math.PI * 2);
      g.fill();

      // Sweep phosphor wedge
      g.save();
      g.beginPath();
      g.arc(cx, cy, radarR, 0, Math.PI * 2);
      g.clip();
      for (let i = 0; i < 12; i++) {
        const a0 = st.sweep - (i + 1) * 0.055;
        const a1 = st.sweep - i * 0.055;
        g.fillStyle = `rgba(74, 222, 128, ${(1 - i / 12) * 0.13})`;
        g.beginPath();
        g.moveTo(cx, cy);
        g.arc(cx, cy, radarR, a0, a1);
        g.closePath();
        g.fill();
      }
      g.restore();

      // Concentric range rings & crosshairs
      g.strokeStyle = PAL.greenDim;
      g.lineWidth = 1;
      for (let k = 1; k <= 4; k++) {
        g.beginPath();
        g.arc(cx, cy, (radarR * k) / 4, 0, Math.PI * 2);
        g.stroke();
      }
      g.beginPath();
      g.moveTo(cx - radarR, cy); g.lineTo(cx + radarR, cy);
      g.moveTo(cx, cy - radarR); g.lineTo(cx, cy + radarR);
      g.stroke();

      // Sweep leading needle
      g.strokeStyle = 'rgba(187, 247, 208, 0.65)';
      g.lineWidth = 2;
      g.beginPath();
      g.moveTo(cx, cy);
      g.lineTo(cx + Math.cos(st.sweep) * radarR, cy + Math.sin(st.sweep) * radarR);
      g.stroke();

      // Outer bezel & degree ticks
      g.strokeStyle = st.coreHp < 35 && Math.sin(st.t * 10) > 0 ? PAL.red : PAL.green;
      g.lineWidth = 2.5;
      g.beginPath();
      g.arc(cx, cy, radarR, 0, Math.PI * 2);
      g.stroke();

      g.font = '10px ui-monospace, monospace';
      g.fillStyle = 'rgba(74, 222, 128, 0.55)';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      for (let deg = 0; deg < 360; deg += 15) {
        const a = (deg - 90) * (Math.PI / 180);
        const major = deg % 90 === 0;
        const r1 = radarR - (major ? 10 : 5);
        g.strokeStyle = major ? 'rgba(74, 222, 128, 0.7)' : 'rgba(74, 222, 128, 0.3)';
        g.lineWidth = major ? 1.8 : 1;
        g.beginPath();
        g.moveTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
        g.lineTo(cx + Math.cos(a) * radarR, cy + Math.sin(a) * radarR);
        g.stroke();
        if (major) {
          g.fillText(`${String(deg).padStart(3, '0')}°`, cx + Math.cos(a) * (radarR + 14), cy + Math.sin(a) * (radarR + 14));
        }
      }
      g.restore();
    }

    function drawCore() {
      const ratio = clamp(st.coreHp / st.coreMaxHp, 0, 1);
      const col = st.coreHit > 0.1 ? PAL.red : ratio > 0.35 ? PAL.green : PAL.amber;
      g.save();
      g.translate(cx, cy);

      // Core HP arc
      g.strokeStyle = 'rgba(74, 222, 128, 0.16)';
      g.lineWidth = 5;
      g.beginPath();
      g.arc(0, 0, 30, 0, Math.PI * 2);
      g.stroke();
      g.strokeStyle = col;
      g.beginPath();
      g.arc(0, 0, 30, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
      g.stroke();

      // Rotating octagon reactor
      g.rotate(st.t * 0.65);
      g.fillStyle = st.coreHit > 0.1 ? 'rgba(239, 68, 68, 0.35)' : 'rgba(74, 222, 128, 0.18)';
      g.strokeStyle = col;
      g.lineWidth = 2;
      g.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        const r = i % 2 === 0 ? 22 : 18;
        if (i === 0) g.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      g.closePath();
      g.fill();
      g.stroke();

      g.fillStyle = col;
      g.beginPath();
      g.arc(0, 0, 7 + Math.sin(st.t * 5) * 1.5, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }

    function drawEnemy(e) {
      g.save();
      g.translate(e.x, e.y);
      g.rotate(e.angle);
      const col = e.hitT > 0 ? '#ffffff' : e.slowT > 0 ? PAL.purple : e.col;
      g.globalAlpha = clamp(e.pingGlow, 0.45, 1);
      g.strokeStyle = col;
      g.fillStyle = e.hitT > 0 ? 'rgba(255,255,255,0.6)' : `${col}33`;
      g.lineWidth = e.kind === 'boss' ? 3 : 2;

      g.beginPath();
      if (e.kind === 'scout' || e.kind === 'mini') {
        g.moveTo(e.r, 0);
        g.lineTo(-e.r * 0.85, -e.r * 0.72);
        g.lineTo(-e.r * 0.45, 0);
        g.lineTo(-e.r * 0.85, e.r * 0.72);
      } else if (e.kind === 'hunter') {
        g.moveTo(e.r * 1.15, 0);
        g.lineTo(-e.r * 0.7, -e.r * 0.9);
        g.lineTo(-e.r * 0.2, 0);
        g.lineTo(-e.r * 0.7, e.r * 0.9);
      } else if (e.kind === 'splitter') {
        g.moveTo(e.r, 0); g.lineTo(0, e.r * 0.85); g.lineTo(-e.r, 0); g.lineTo(0, -e.r * 0.85);
      } else {
        const sides = e.kind === 'boss' ? 8 : 6;
        for (let i = 0; i < sides; i++) {
          const a = (i * Math.PI * 2) / sides;
          const r = e.kind === 'boss' && i % 2 === 1 ? e.r * 0.78 : e.r;
          if (i === 0) g.moveTo(Math.cos(a) * r, Math.sin(a) * r);
          else g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
      }
      g.closePath();
      g.fill();
      g.stroke();
      g.restore();

      // HP bar for tank/boss/splitter
      if (e.hp < e.maxHp && (e.kind === 'tank' || e.kind === 'boss' || e.kind === 'splitter')) {
        const bw = e.r * 2.1;
        g.fillStyle = 'rgba(0,0,0,0.65)';
        g.fillRect(e.x - bw / 2, e.y - e.r - 9, bw, 4);
        g.fillStyle = e.col;
        g.fillRect(e.x - bw / 2, e.y - e.r - 9, bw * clamp(e.hp / e.maxHp, 0, 1), 4);
      }
    }

    function drawPlayer(p) {
      // Lock-on reticle
      if (!p.downed && p.lockId) {
        const target = st.enemies.find((e) => e.id === p.lockId);
        if (target) {
          g.save();
          g.strokeStyle = `${p.color}88`;
          g.lineWidth = 1.2;
          g.setLineDash([4, 4]);
          g.beginPath();
          g.arc(target.x, target.y, target.r + 6, 0, Math.PI * 2);
          g.stroke();
          g.restore();
        }
      }

      if (p.downed) {
        const pulse = 0.55 + 0.45 * Math.sin(st.t * 8);
        g.save();
        g.strokeStyle = `rgba(239, 68, 68, ${pulse})`;
        g.lineWidth = 2;
        g.setLineDash([6, 4]);
        g.beginPath();
        g.arc(p.x, p.y, 44, 0, Math.PI * 2);
        g.stroke();
        g.setLineDash([]);
        if (p.reviveProg > 0) {
          g.strokeStyle = PAL.greenBright;
          g.lineWidth = 4;
          g.beginPath();
          g.arc(p.x, p.y, 44, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p.reviveProg);
          g.stroke();
        }
        g.fillStyle = PAL.red;
        g.font = 'bold 12px system-ui, sans-serif';
        g.textAlign = 'center';
        g.fillText('SOS 靠近救援', p.x, p.y - 20);
        g.fillText('✕', p.x, p.y + 4);
        g.restore();
        return;
      }

      if (p.invuln > 0 && Math.floor(st.t * 18) % 2 === 0) return;

      g.save();
      g.translate(p.x, p.y);
      g.rotate(p.angle);
      g.fillStyle = `${p.color}44`;
      g.strokeStyle = p.bright;
      g.lineWidth = 2.2;
      g.beginPath();
      g.moveTo(15, 0);
      g.lineTo(-10, -10);
      g.lineTo(-5, 0);
      g.lineTo(-10, 10);
      g.closePath();
      g.fill();
      g.stroke();

      // Core cockpit dot
      g.fillStyle = p.color;
      g.beginPath();
      g.arc(2, 0, 3.5, 0, Math.PI * 2);
      g.fill();

      if (p.muzzle > 0) {
        g.fillStyle = p.weapon === 'laser' ? PAL.cyan : p.bright;
        g.beginPath();
        g.arc(17, 0, 5, 0, Math.PI * 2);
        g.fill();
      }
      g.restore();

      // Player tag + mini HP pips
      g.font = 'bold 10px ui-monospace, monospace';
      g.fillStyle = p.bright;
      g.textAlign = 'center';
      g.fillText(p.idx === 0 ? 'P1' : 'P2', p.x, p.y - 16);
      for (let h = 0; h < p.maxHp; h++) {
        g.fillStyle = h < p.hp ? p.color : 'rgba(255,255,255,0.18)';
        g.fillRect(p.x - 13 + h * 7, p.y + 15, 5, 3);
      }
    }

    function drawHUD() {
      // Top command bar
      g.fillStyle = 'rgba(2, 12, 8, 0.82)';
      g.fillRect(0, 0, W, 44);
      g.strokeStyle = 'rgba(74, 222, 128, 0.35)';
      g.lineWidth = 1;
      g.beginPath(); g.moveTo(0, 44); g.lineTo(W, 44); g.stroke();

      // P1 panel (left)
      const p1 = st.players[0];
      const p2 = st.players[1];
      g.font = 'bold 13px ui-monospace, system-ui, sans-serif';
      g.textAlign = 'left';
      g.fillStyle = PAL.green;
      const w1 = p1.weapon === 'spread' ? `散弹 ${p1.weaponT.toFixed(0)}s` : p1.weapon === 'laser' ? `激光 ${p1.weaponT.toFixed(0)}s` : '标准炮';
      g.fillText(`P1 绿磷  ${p1.downed ? '⚠倒地' : '♥'.repeat(p1.hp)}  [${w1}]`, 14, 26);

      // Center wave & core bar
      g.textAlign = 'center';
      g.fillStyle = PAL.greenBright;
      g.fillText(`WAVE ${Math.max(1, st.wave)}/${TOTAL_WAVES}  ·  积分 ${st.score}`, cx, 18);
      const bw = 136;
      g.fillStyle = 'rgba(255,255,255,0.12)';
      g.fillRect(cx - bw / 2, 26, bw, 8);
      g.fillStyle = st.coreHp > 35 ? PAL.green : PAL.red;
      g.fillRect(cx - bw / 2, 26, bw * clamp(st.coreHp / st.coreMaxHp, 0, 1), 8);

      // P2 panel (right)
      g.textAlign = 'right';
      g.fillStyle = PAL.amber;
      const w2 = p2.weapon === 'spread' ? `散弹 ${p2.weaponT.toFixed(0)}s` : p2.weapon === 'laser' ? `激光 ${p2.weaponT.toFixed(0)}s` : '标准炮';
      g.fillText(`[${w2}]  ${p2.downed ? '⚠倒地' : '♥'.repeat(p2.hp)}  P2 琥珀`, W - 14, 26);

      // Boss HP bar
      const boss = st.enemies.find((e) => e.kind === 'boss');
      if (boss) {
        const mw = Math.min(300, W * 0.55);
        g.fillStyle = 'rgba(0,0,0,0.7)';
        g.fillRect(cx - mw / 2, 52, mw, 10);
        g.fillStyle = PAL.red;
        g.fillRect(cx - mw / 2, 52, mw * clamp(boss.hp / boss.maxHp, 0, 1), 10);
        g.strokeStyle = '#fca5a5';
        g.strokeRect(cx - mw / 2, 52, mw, 10);
      }

      // Wave banner
      if (st.bannerT > 0 && st.phase === 'playing') {
        g.save();
        g.globalAlpha = clamp(st.bannerT, 0, 1);
        g.fillStyle = 'rgba(6, 22, 17, 0.85)';
        g.fillRect(cx - 170, cy - radarR * 0.52 - 18, 340, 34);
        g.strokeStyle = PAL.green;
        g.strokeRect(cx - 170, cy - radarR * 0.52 - 18, 340, 34);
        g.fillStyle = PAL.amberBright;
        g.font = 'bold 15px system-ui, sans-serif';
        g.textAlign = 'center';
        g.fillText(st.banner, cx, cy - radarR * 0.52 + 4);
        g.restore();
      }

      // Bottom control hint
      g.font = '12px system-ui, sans-serif';
      g.fillStyle = 'rgba(187, 247, 208, 0.7)';
      g.textAlign = 'center';
      g.fillText('P1: WASD 移动 + F 射击 ｜ P2: IJKL 移动 + O/回车 射击 ｜ 拾取散弹/激光并靠近倒地队友救援', cx, H - 12);
    }

    function drawOverlay() {
      if (st.phase === 'playing') return;
      g.fillStyle = 'rgba(2, 10, 7, 0.78)';
      g.fillRect(0, 0, W, H);

      const boxW = Math.min(460, W - 32);
      const boxH = 260;
      g.fillStyle = '#061611';
      g.strokeStyle = st.phase === 'gameover' ? PAL.red : PAL.green;
      g.lineWidth = 2.5;
      g.fillRect(cx - boxW / 2, cy - boxH / 2, boxW, boxH);
      g.strokeRect(cx - boxW / 2, cy - boxH / 2, boxW, boxH);

      g.textAlign = 'center';
      if (st.phase === 'title') {
        g.fillStyle = PAL.greenBright;
        g.font = 'bold 28px system-ui, sans-serif';
        g.fillText('双人合作雷达守城', cx, cy - 72);
        g.fillStyle = PAL.amber;
        g.font = '14px system-ui, sans-serif';
        g.fillText('2P CO-OP RADAR DEFENSE · 10波外星虫群防守战', cx, cy - 42);
        g.fillStyle = '#d1fae5';
        g.font = '13px system-ui, sans-serif';
        g.fillText('P1 绿磷战机：W A S D 移动 + F 射击', cx, cy - 6);
        g.fillText('P2 琥珀战机：I J K L 移动 + O / 回车 射击', cx, cy + 18);
        g.fillStyle = PAL.green;
        g.fillText('联手守卫中央反应堆 · 拾取散弹/激光/脉冲 · 靠近SOS队友救援', cx, cy + 48);
      } else {
        const won = st.phase === 'won';
        g.fillStyle = won ? PAL.greenBright : PAL.red;
        g.font = 'bold 28px system-ui, sans-serif';
        g.fillText(won ? '守城成功 · 虫群全歼!' : '雷达防线失守', cx, cy - 74);
        g.fillStyle = PAL.amberBright;
        g.font = '14px system-ui, sans-serif';
        g.fillText(st.endReason, cx, cy - 44);
        g.fillStyle = '#ecfdf5';
        g.font = 'bold 18px ui-monospace, monospace';
        g.fillText(`最终团队积分：${st.score}  （抵达第 ${st.wave}/${TOTAL_WAVES} 波）`, cx, cy - 8);
        g.font = '13px system-ui, sans-serif';
        const p1 = st.players[0], p2 = st.players[1];
        g.fillStyle = PAL.green;
        g.fillText(`P1 击杀 ${p1.kills} · 救援 ${p1.revives}    ｜    P2 击杀 ${p2.kills} · 救援 ${p2.revives}`, cx, cy + 26);
      }

      // Action button
      g.fillStyle = PAL.green;
      g.fillRect(rematchBtn.x, rematchBtn.y, rematchBtn.w, rematchBtn.h);
      g.fillStyle = '#03150d';
      g.font = 'bold 16px system-ui, sans-serif';
      g.fillText(st.phase === 'title' ? '按 F / O / 点击 开始守城' : '按 F / O / 点击 再来一局', cx, rematchBtn.y + 29);
    }

    function render() {
      g.save();
      if (st.shake > 0.2) {
        g.translate((Math.random() - 0.5) * st.shake, (Math.random() - 0.5) * st.shake);
      }
      drawRadarBackdrop();
      drawCore();

      // Pickups
      for (const pk of st.pickups) {
        const pulse = 1 + Math.sin(st.t * 8) * 0.14;
        g.save();
        g.translate(pk.x, pk.y);
        g.strokeStyle = pk.col;
        g.fillStyle = `${pk.col}33`;
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(0, -12 * pulse); g.lineTo(12 * pulse, 0); g.lineTo(0, 12 * pulse); g.lineTo(-12 * pulse, 0);
        g.closePath();
        g.fill();
        g.stroke();
        g.fillStyle = '#fff';
        g.font = 'bold 10px system-ui, sans-serif';
        g.textAlign = 'center';
        g.fillText(pk.label, 0, -15);
        g.restore();
      }

      // Rings & lasers
      for (const rg of st.rings) {
        g.save();
        g.globalAlpha = clamp(rg.t / rg.maxT, 0, 1);
        g.strokeStyle = rg.color;
        g.lineWidth = rg.lw;
        g.beginPath();
        g.arc(rg.x, rg.y, rg.r, 0, Math.PI * 2);
        g.stroke();
        g.restore();
      }
      for (const bm of st.beams) {
        g.save();
        g.globalAlpha = clamp(bm.t / bm.maxT, 0, 1);
        g.strokeStyle = bm.col;
        g.lineWidth = 7 * (bm.t / bm.maxT);
        g.beginPath(); g.moveTo(bm.x1, bm.y1); g.lineTo(bm.x2, bm.y2); g.stroke();
        g.strokeStyle = '#ffffff';
        g.lineWidth = 2;
        g.beginPath(); g.moveTo(bm.x1, bm.y1); g.lineTo(bm.x2, bm.y2); g.stroke();
        g.restore();
      }

      // Bullets
      for (const b of st.bullets) {
        g.fillStyle = b.col;
        g.beginPath(); g.arc(b.x, b.y, b.r, 0, Math.PI * 2); g.fill();
      }
      for (const eb of st.ebullets) {
        g.fillStyle = PAL.red;
        g.beginPath(); g.arc(eb.x, eb.y, 4.5, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#fef2f2';
        g.beginPath(); g.arc(eb.x, eb.y, 2, 0, Math.PI * 2); g.fill();
      }

      for (const e of st.enemies) drawEnemy(e);
      for (const p of st.players) drawPlayer(p);

      for (const pt of st.particles) {
        g.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
        g.fillStyle = pt.color;
        g.fillRect(pt.x - pt.r * 0.5, pt.y - pt.r * 0.5, pt.r, pt.r);
      }
      g.globalAlpha = 1;

      for (const pp of st.popups) {
        g.save();
        g.globalAlpha = clamp(pp.t / pp.maxT, 0, 1);
        g.fillStyle = pp.color;
        g.font = `bold ${pp.size}px system-ui, sans-serif`;
        g.textAlign = 'center';
        g.fillText(pp.text, pp.x, pp.y);
        g.restore();
      }

      g.restore();
      drawHUD();
      drawOverlay();
    }

    // Input handlers
    ctx.onKey((e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      keys.add(e.code);
      if (!e.repeat && st.phase !== 'playing' && st.endLock <= 0 && ['KeyF', 'Space', 'Enter'].includes(e.code)) {
        resetGame(true);
      }
    }, 'keydown');

    ctx.onKey((e) => {
      keys.delete(e.code);
    }, 'keyup');

    const onPointerDown = () => {
      if (st.phase !== 'playing' && st.endLock <= 0) resetGame(true);
    };
    canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => canvas.removeEventListener('pointerdown', onPointerDown));

    ctx.onResize(() => {
      const s = screen.resize();
      W = s.w; H = s.h;
      computeLayout();
    });

    resetGame(false);
    ctx.raf((dt) => {
      update(dt);
      render();
    });

    return {
      restart() {
        keys.clear();
        resetGame(true);
      },
      destroy() {},
    };
  },
};
