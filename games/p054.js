// p054 (#162) 双人深海潜艇声纳战 (2P Sonar Submarine Duel)
// Visual Style: 深海声纳蓝绿仪表 (工业与科技) | Palette: ['#03111c', '#2dd4bf', '#fb7185']

export default {
  id: 'p054',
  mount(container, ctx) {
    const { clamp, lerp, dist, createHiDPICanvas } = ctx.utils;
    const screen = createHiDPICanvas(container);
    const { canvas, ctx: g } = screen;
    canvas.style.touchAction = 'none';
    let W = screen.w;
    let H = screen.h;

    const PAL = {
      bg: '#03111c',
      bgDeep: '#01070d',
      p1: '#2dd4bf',
      p1Bright: '#99f6e4',
      p2: '#fb7185',
      p2Bright: '#fecdd3',
      sonar: '#38bdf8',
      amber: '#fde047',
      reef: '#0c273b',
      grid: 'rgba(45, 212, 191, 0.09)',
    };

    const WIN_ROUNDS = 3;
    const keys = new Set();
    let arena = { x: 86, y: 54, w: 600, h: 360 };
    let uiBtns = []; // clickable canvas buttons for iPad / mouse
    let rematchBtn = { x: 0, y: 0, w: 220, h: 46 };
    let st = {};

    function computeLayout() {
      const side = clamp(W * 0.11, 68, 102);
      const top = 52;
      const bot = 34;
      arena = {
        x: side,
        y: top,
        w: Math.max(240, W - side * 2),
        h: Math.max(180, H - top - bot),
      };
      rematchBtn = { x: W * 0.5 - 110, y: H * 0.5 + 88, w: 220, h: 46 };
      const bw = side - 14;
      const bh = 38;
      uiBtns = [
        { p: 0, act: 'sonar', label: '声纳 F', x: 7, y: top + 128, w: bw, h: bh, col: PAL.p1 },
        { p: 0, act: 'torp', label: '鱼雷 ␣', x: 7, y: top + 174, w: bw, h: bh, col: PAL.amber },
        { p: 1, act: 'sonar', label: '声纳 O', x: W - side + 7, y: top + 128, w: bw, h: bh, col: PAL.p2 },
        { p: 1, act: 'torp', label: '鱼雷 ↵', x: W - side + 7, y: top + 174, w: bw, h: bh, col: PAL.amber },
      ];
    }

    function buildReefs() {
      const cx = arena.x + arena.w * 0.5;
      const cy = arena.y + arena.h * 0.5;
      const dx = arena.w * 0.24;
      const dy = arena.h * 0.27;
      const baseR = clamp(Math.min(arena.w, arena.h) * 0.085, 22, 36);
      const spots = [
        { x: cx - dx, y: cy - dy, r: baseR },
        { x: cx + dx, y: cy + dy, r: baseR },
        { x: cx - dx * 0.85, y: cy + dy * 0.92, r: baseR * 0.84 },
        { x: cx + dx * 0.85, y: cy - dy * 0.92, r: baseR * 0.84 },
      ];
      return spots.map((s, idx) => {
        const pts = [];
        const n = 9;
        for (let i = 0; i < n; i++) {
          const a = (i * Math.PI * 2) / n;
          const jitter = 0.78 + ((Math.sin(i * 3.7 + idx * 2.1) + 1) * 0.2);
          pts.push({ a, r: s.r * jitter });
        }
        return { x: s.x, y: s.y, r: s.r * 0.92, pts, glow: 0.35 };
      });
    }

    function makeSub(idx) {
      const left = idx === 0;
      return {
        idx,
        name: left ? 'P1 青鲨艇' : 'P2 绯红艇',
        col: left ? PAL.p1 : PAL.p2,
        bright: left ? PAL.p1Bright : PAL.p2Bright,
        x: arena.x + arena.w * (left ? 0.12 : 0.88),
        y: arena.y + arena.h * (left ? 0.35 + Math.random() * 0.3 : 0.35 + Math.random() * 0.3),
        vx: 0,
        vy: 0,
        angle: left ? 0 : Math.PI,
        alive: true,
        reveal: 1.5, // starts visible during dive, then cloaks
        sonarCd: 0.4,
        torpCd: 0.6,
        wakeTimer: 0,
        holdAct: null, // for iPad single-button tap/hold
      };
    }

    function makePlankton() {
      const list = [];
      for (let i = 0; i < 36; i++) {
        list.push({
          x: Math.random(),
          y: Math.random(),
          r: 0.8 + Math.random() * 1.4,
          sp: 0.008 + Math.random() * 0.015,
          ph: Math.random() * 6.28,
        });
      }
      return list;
    }

    function startRound() {
      st.phase = 'playing';
      st.round++;
      st.roundT = 0;
      st.passiveT = 6.2;
      st.hitStop = 0;
      st.roundWinner = -1;
      st.roundDelay = 0;
      st.reefs = buildReefs();
      st.buoy = {
        x: arena.x + arena.w * 0.5,
        y: arena.y + arena.h * 0.5,
        r: 12,
        cd: 0,
        glow: 0.5,
      };
      st.subs = [makeSub(0), makeSub(1)];
      st.waves = [];
      st.ghosts = [];
      st.torps = [];
      st.bubbles = [];
      st.particles = [];
      st.popups = [];
      st.banner = `第 ${st.round} 局 · 下潜隐蔽!`;
      st.bannerT = 1.6;
      ctx.audio.playTone(180, 0.25, 'sine', 0.2, 95);
      updateHud();
    }

    function resetMatch(autoStart = false) {
      computeLayout();
      st = {
        phase: autoStart ? 'playing' : 'title', // title | playing | roundEnd | over
        t: 0,
        sweep: 0,
        shake: 0,
        scores: [0, 0],
        round: 0,
        roundT: 0,
        passiveT: 6.2,
        hitStop: 0,
        roundWinner: -1,
        roundDelay: 0,
        winner: -1,
        endLock: 0,
        banner: '',
        bannerT: 0,
        reefs: buildReefs(),
        buoy: { x: arena.x + arena.w * 0.5, y: arena.y + arena.h * 0.5, r: 12, cd: 0, glow: 0.5 },
        subs: [makeSub(0), makeSub(1)],
        waves: [],
        ghosts: [],
        torps: [],
        bubbles: [],
        particles: [],
        popups: [],
        plankton: makePlankton(),
      };
      if (autoStart) {
        ctx.reportState('playing');
        startRound();
      } else {
        updateHud();
      }
    }

    function updateHud() {
      ctx.setHudInfo(`P1 青鲨 ${st.scores[0]} : ${st.scores[1]} P2 绯红 ｜ 五局三胜 ｜ F/O声纳 · 空格/回车鱼雷`);
    }

    function addPop(x, y, text, col = '#fff', size = 14) {
      st.popups.push({ x, y, vy: -30, text, col, size, t: 1.15, maxT: 1.15 });
    }

    function addBurst(x, y, col, count = 18, speed = 170) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = speed * (0.25 + Math.random() * 0.85);
        st.particles.push({
          x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
          r: 2 + Math.random() * 4, col, life: 0.35 + Math.random() * 0.5, maxLife: 0.85,
        });
      }
    }

    function playSonarSound(isEcho = false) {
      if (isEcho) {
        ctx.audio.playTone(1760, 0.22, 'sine', 0.24, 1680);
      } else {
        ctx.audio.playTone(1240, 0.38, 'sine', 0.28, 1210);
        ctx.setTimeout(() => ctx.audio.playTone(1240, 0.28, 'sine', 0.11), 160);
      }
    }

    function emitSonar(pIdx, originX = null, originY = null, neutral = false) {
      if (st.phase !== 'playing') return;
      const sub = pIdx >= 0 ? st.subs[pIdx] : null;
      if (sub) {
        if (!sub.alive || sub.sonarCd > 0) return;
        sub.sonarCd = 2.35;
        sub.reveal = Math.max(sub.reveal, 2.0);
        st.ghosts.push({ x: sub.x, y: sub.y, angle: sub.angle, col: sub.col, t: 2.1, maxT: 2.1, tag: '声纳暴露' });
      }
      st.passiveT = 6.5;
      const ox = originX ?? sub.x;
      const oy = originY ?? sub.y;
      const maxR = Math.hypot(arena.w, arena.h);
      st.waves.push({
        x: ox, y: oy, r: 8, maxR, speed: 450,
        owner: neutral ? -1 : pIdx,
        col: neutral ? PAL.amber : sub.col,
        hitSubs: new Set(sub ? [sub.idx] : []),
        hitReefs: new Set(),
        lw: neutral ? 2.4 : 3,
      });
      playSonarSound(false);
    }

    function fireTorpedo(pIdx) {
      if (st.phase !== 'playing') return;
      const sub = st.subs[pIdx];
      if (!sub || !sub.alive || sub.torpCd > 0) return;
      const active = st.torps.filter((tp) => tp.owner === pIdx).length;
      if (active >= 2) return;
      sub.torpCd = 1.45;
      sub.reveal = Math.max(sub.reveal, 0.85);
      st.ghosts.push({ x: sub.x, y: sub.y, angle: sub.angle, col: sub.col, t: 1.0, maxT: 1.0, tag: '发射尾迹' });
      const nx = sub.x + Math.cos(sub.angle) * 20;
      const ny = sub.y + Math.sin(sub.angle) * 20;
      st.torps.push({
        owner: pIdx,
        col: sub.col,
        bright: sub.bright,
        x: nx,
        y: ny,
        vx: Math.cos(sub.angle) * 370,
        vy: Math.sin(sub.angle) * 370,
        angle: sub.angle,
        life: 3.4,
        trail: [],
      });
      st.waves.push({
        x: nx, y: ny, r: 4, maxR: 72, speed: 190,
        owner: -2, col: sub.col, hitSubs: new Set([0, 1]), hitReefs: new Set(), lw: 1.5,
      });
      ctx.audio.playNoise(0.11, 0.24, 140, 1200);
      ctx.audio.playTone(230, 0.14, 'triangle', 0.22, 85);
    }

    function triggerKill(killerIdx, victim) {
      victim.alive = false;
      victim.reveal = 4;
      st.subs[killerIdx].reveal = 4;
      st.scores[killerIdx]++;
      st.hitStop = 0.18;
      st.shake = 18;
      addBurst(victim.x, victim.y, PAL.amber, 34, 240);
      addBurst(victim.x, victim.y, victim.col, 24, 180);
      st.waves.push({
        x: victim.x, y: victim.y, r: 10, maxR: 220, speed: 340,
        owner: -2, col: PAL.amber, hitSubs: new Set([0, 1]), hitReefs: new Set(), lw: 4,
      });
      addPop(victim.x, victim.y - 18, '一发入魂 · 击沉!', PAL.amber, 19);
      ctx.audio.sfx('explosion');
      ctx.audio.playTone(95, 0.42, 'sawtooth', 0.3, 32);
      ctx.reportScore(Math.max(st.scores[0], st.scores[1]));
      updateHud();

      st.roundWinner = killerIdx;
      if (st.scores[killerIdx] >= WIN_ROUNDS) {
        st.phase = 'over';
        st.winner = killerIdx;
        st.endLock = 0.65;
        ctx.reportState('won');
        ctx.setTimeout(() => ctx.audio.sfx('win'), 260);
      } else {
        st.phase = 'roundEnd';
        st.roundDelay = 2.1;
      }
    }

    function update(dt) {
      st.t += dt;
      st.sweep = (st.sweep + dt * 0.85) % (Math.PI * 2);
      st.shake = Math.max(0, st.shake - dt * 32);
      if (st.endLock > 0) st.endLock = Math.max(0, st.endLock - dt);
      if (st.bannerT > 0) st.bannerT = Math.max(0, st.bannerT - dt);

      for (const pl of st.plankton) {
        pl.x = (pl.x + pl.sp * dt) % 1;
        pl.y = (pl.y + Math.sin(st.t + pl.ph) * 0.004 * dt + 1) % 1;
      }
      for (let i = st.particles.length - 1; i >= 0; i--) {
        const pt = st.particles[i];
        pt.x += pt.vx * dt; pt.y += pt.vy * dt;
        pt.vx *= 0.94; pt.vy *= 0.94; pt.life -= dt;
        if (pt.life <= 0) st.particles.splice(i, 1);
      }
      for (let i = st.bubbles.length - 1; i >= 0; i--) {
        const bb = st.bubbles[i];
        bb.y -= bb.vy * dt; bb.x += Math.sin(st.t * 4 + bb.ph) * 6 * dt;
        bb.life -= dt;
        if (bb.life <= 0) st.bubbles.splice(i, 1);
      }
      for (let i = st.popups.length - 1; i >= 0; i--) {
        const pp = st.popups[i];
        pp.y += pp.vy * dt; pp.t -= dt;
        if (pp.t <= 0) st.popups.splice(i, 1);
      }
      for (let i = st.ghosts.length - 1; i >= 0; i--) {
        st.ghosts[i].t -= dt;
        if (st.ghosts[i].t <= 0) st.ghosts.splice(i, 1);
      }
      for (let i = st.waves.length - 1; i >= 0; i--) {
        const w = st.waves[i];
        w.r += w.speed * dt;
        if (w.owner >= -1) {
          for (const rf of st.reefs) {
            if (!w.hitReefs.has(rf) && Math.abs(dist(w.x, w.y, rf.x, rf.y) - w.r) < rf.r + 14) {
              w.hitReefs.add(rf);
              rf.glow = 1;
            }
          }
          for (const sub of st.subs) {
            if (!sub.alive || w.hitSubs.has(sub.idx)) continue;
            if (dist(w.x, w.y, sub.x, sub.y) <= w.r) {
              w.hitSubs.add(sub.idx);
              sub.reveal = Math.max(sub.reveal, 0.72);
              st.ghosts.push({
                x: sub.x, y: sub.y, angle: sub.angle, col: sub.col,
                t: 2.35, maxT: 2.35, tag: '发现目标!',
              });
              st.waves.push({
                x: sub.x, y: sub.y, r: 6, maxR: 62, speed: 170,
                owner: -2, col: sub.bright, hitSubs: new Set([0, 1]), hitReefs: new Set(), lw: 2.2,
              });
              playSonarSound(true);
            }
          }
        }
        if (w.r >= w.maxR) st.waves.splice(i, 1);
      }

      if (st.hitStop > 0) {
        st.hitStop = Math.max(0, st.hitStop - dt);
        return;
      }

      if (st.phase === 'roundEnd') {
        st.roundDelay -= dt;
        if (st.roundDelay <= 0) startRound();
        return;
      }
      if (st.phase !== 'playing') return;

      st.roundT += dt;
      st.buoy.cd = Math.max(0, st.buoy.cd - dt);
      st.buoy.glow = Math.max(0.35, st.buoy.glow - dt * 0.5);
      for (const rf of st.reefs) rf.glow = Math.max(0.14, rf.glow - dt * 0.32);

      // Passive abyssal pulse prevents permanent stalemate or losing track
      st.passiveT -= dt;
      if (st.passiveT <= 0) {
        st.passiveT = 6.5;
        st.subs.forEach((s) => { if (s.alive) s.reveal = Math.max(s.reveal, 0.55); });
        addPop(arena.x + arena.w * 0.5, arena.y + 24, '被动潮汐回波扫描', PAL.sonar, 12);
        ctx.audio.playTone(540, 0.2, 'sine', 0.1, 480);
      }

      // Submarine controls & physics
      const ctrls = [
        { u: 'KeyW', d: 'KeyS', l: 'KeyA', r: 'KeyD' },
        { u: 'ArrowUp', d: 'ArrowDown', l: 'ArrowLeft', r: 'ArrowRight' },
      ];
      for (let i = 0; i < 2; i++) {
        const sub = st.subs[i];
        const c = ctrls[i];
        sub.sonarCd = Math.max(0, sub.sonarCd - dt);
        sub.torpCd = Math.max(0, sub.torpCd - dt);
        sub.reveal = Math.max(0, sub.reveal - dt);

        // Touch single-button hold-to-sonar support
        if (sub.holdAct && !sub.holdAct.fired) {
          sub.holdAct.t += dt;
          if (sub.holdAct.t >= 0.22) {
            sub.holdAct.fired = true;
            emitSonar(i);
          }
        }
        if (!sub.alive) continue;

        let mx = (keys.has(c.r) ? 1 : 0) - (keys.has(c.l) ? 1 : 0);
        let my = (keys.has(c.d) ? 1 : 0) - (keys.has(c.u) ? 1 : 0);
        const mag = Math.hypot(mx, my);
        if (mag > 0) {
          mx /= mag; my /= mag;
          const targetA = Math.atan2(my, mx);
          const diff = Math.atan2(Math.sin(targetA - sub.angle), Math.cos(targetA - sub.angle));
          sub.angle += diff * clamp(dt * 9.5, 0, 1);
          sub.vx = lerp(sub.vx, mx * 165, clamp(dt * 5.2, 0, 1));
          sub.vy = lerp(sub.vy, my * 165, clamp(dt * 5.2, 0, 1));
          sub.wakeTimer += dt;
          if (sub.wakeTimer > 0.14) {
            sub.wakeTimer = 0;
            st.bubbles.push({
              x: sub.x - Math.cos(sub.angle) * 15,
              y: sub.y - Math.sin(sub.angle) * 15,
              r: 1.4 + Math.random() * 1.4,
              vy: 14 + Math.random() * 10,
              ph: Math.random() * 6,
              life: 0.36,
              maxLife: 0.36,
              col: 'rgba(148, 224, 240, 0.28)',
            });
          }
        } else {
          sub.vx *= Math.pow(0.06, dt);
          sub.vy *= Math.pow(0.06, dt);
        }

        sub.x = clamp(sub.x + sub.vx * dt, arena.x + 18, arena.x + arena.w - 18);
        sub.y = clamp(sub.y + sub.vy * dt, arena.y + 18, arena.y + arena.h - 18);

        // Reef collisions (acoustic scrape!)
        for (const rf of st.reefs) {
          const d = dist(sub.x, sub.y, rf.x, rf.y);
          const minD = rf.r + 14;
          if (d < minD && d > 0.01) {
            sub.x = rf.x + ((sub.x - rf.x) / d) * minD;
            sub.y = rf.y + ((sub.y - rf.y) / d) * minD;
            if (rf.glow < 0.5) {
              rf.glow = 0.85;
              st.waves.push({
                x: sub.x, y: sub.y, r: 4, maxR: 48, speed: 120,
                owner: -2, col: PAL.sonar, hitSubs: new Set([0, 1]), hitReefs: new Set(), lw: 1.2,
              });
              ctx.audio.playTone(140, 0.07, 'sine', 0.1, 80);
            }
          }
        }

        // Center hydrophone buoy trigger
        if (st.buoy.cd <= 0 && dist(sub.x, sub.y, st.buoy.x, st.buoy.y) < st.buoy.r + 16) {
          st.buoy.cd = 4.5;
          st.buoy.glow = 1;
          addPop(st.buoy.x, st.buoy.y - 16, '触发声纳浮标! 双方曝光', PAL.amber, 13);
          emitSonar(-1, st.buoy.x, st.buoy.y, true);
        }
      }

      // Torpedoes
      for (let i = st.torps.length - 1; i >= 0; i--) {
        const tp = st.torps[i];
        tp.x += tp.vx * dt;
        tp.y += tp.vy * dt;
        tp.life -= dt;
        tp.trail.push({ x: tp.x, y: tp.y });
        if (tp.trail.length > 14) tp.trail.shift();

        if (Math.random() < 0.45) {
          st.bubbles.push({
            x: tp.x, y: tp.y, r: 1.6, vy: 18, ph: Math.random() * 6,
            life: 0.4, maxLife: 0.4, col: `${tp.col}66`,
          });
        }

        // Arena wall detonation
        if (tp.life <= 0 || tp.x < arena.x || tp.x > arena.x + arena.w || tp.y < arena.y || tp.y > arena.y + arena.h) {
          addBurst(clamp(tp.x, arena.x, arena.x + arena.w), clamp(tp.y, arena.y, arena.y + arena.h), tp.col, 8, 90);
          st.torps.splice(i, 1);
          continue;
        }

        // Buoy hit triggers neutral ping
        if (st.buoy.cd <= 0 && dist(tp.x, tp.y, st.buoy.x, st.buoy.y) < st.buoy.r + 6) {
          st.buoy.cd = 4.5;
          st.buoy.glow = 1;
          emitSonar(-1, st.buoy.x, st.buoy.y, true);
          st.torps.splice(i, 1);
          continue;
        }

        // Reef impact
        let hitReef = false;
        for (const rf of st.reefs) {
          if (dist(tp.x, tp.y, rf.x, rf.y) < rf.r + 4) {
            rf.glow = 1;
            addBurst(tp.x, tp.y, PAL.sonar, 12, 130);
            st.waves.push({
              x: tp.x, y: tp.y, r: 4, maxR: 64, speed: 180,
              owner: -2, col: PAL.sonar, hitSubs: new Set([0, 1]), hitReefs: new Set(), lw: 1.8,
            });
            ctx.audio.playNoise(0.12, 0.22, 80, 750);
            st.shake = Math.max(st.shake, 4);
            hitReef = true;
            break;
          }
        }
        if (hitReef) { st.torps.splice(i, 1); continue; }

        // Enemy submarine direct hit!
        const enemy = st.subs[1 - tp.owner];
        if (enemy.alive && dist(tp.x, tp.y, enemy.x, enemy.y) < 19) {
          st.torps.splice(i, 1);
          triggerKill(tp.owner, enemy);
          return;
        }
      }
    }

    function drawSubSilhouette(x, y, angle, col, bright, alpha, ghost = false) {
      g.save();
      g.globalAlpha = alpha;
      g.translate(x, y);
      g.rotate(angle);
      g.fillStyle = ghost ? `${col}22` : `${col}55`;
      g.strokeStyle = bright;
      g.lineWidth = ghost ? 1.8 : 2.2;
      if (ghost) g.setLineDash([4, 3]);
      g.beginPath();
      g.moveTo(18, 0);
      g.quadraticCurveTo(12, -8, -12, -6);
      g.lineTo(-17, -9);
      g.lineTo(-15, 0);
      g.lineTo(-17, 9);
      g.lineTo(-12, 6);
      g.quadraticCurveTo(12, 8, 18, 0);
      g.closePath();
      g.fill();
      g.stroke();
      g.setLineDash([]);
      // Conning tower
      g.fillStyle = bright;
      g.fillRect(-3, -3, 8, 6);
      g.restore();
    }

    function drawSideConsoles() {
      const side = arena.x;
      // Left P1 & Right P2 console backgrounds
      g.fillStyle = '#041624';
      g.fillRect(0, arena.y, side - 2, arena.h);
      g.fillRect(arena.x + arena.w + 2, arena.y, W - (arena.x + arena.w + 2), arena.h);
      g.strokeStyle = 'rgba(45, 212, 191, 0.25)';
      g.lineWidth = 1.5;
      g.strokeRect(arena.x, arena.y, arena.w, arena.h);

      for (let i = 0; i < 2; i++) {
        const sub = st.subs[i];
        const px = i === 0 ? side * 0.5 : arena.x + arena.w + (W - arena.x - arena.w) * 0.5;
        const py = arena.y + 62;
        const r = clamp(side * 0.34, 20, 28);

        // Heading compass dial so players always know facing angle in darkness!
        g.save();
        g.translate(px, py);
        g.fillStyle = '#020c14';
        g.strokeStyle = sub.col;
        g.lineWidth = 1.8;
        g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill(); g.stroke();
        g.strokeStyle = 'rgba(255,255,255,0.12)';
        g.lineWidth = 1;
        g.beginPath(); g.moveTo(-r, 0); g.lineTo(r, 0); g.moveTo(0, -r); g.lineTo(0, r); g.stroke();
        g.rotate(sub.angle);
        g.fillStyle = sub.bright;
        g.beginPath(); g.moveTo(r - 4, 0); g.lineTo(-6, -5); g.lineTo(-3, 0); g.lineTo(-6, 5); g.closePath(); g.fill();
        g.restore();

        g.font = 'bold 11px ui-monospace, system-ui, sans-serif';
        g.textAlign = 'center';
        g.fillStyle = sub.bright;
        g.fillText(i === 0 ? 'P1 航向' : 'P2 航向', px, arena.y + 22);

        // Cooldown bars
        const sReady = sub.sonarCd <= 0;
        const tReady = sub.torpCd <= 0;
        g.font = '10px ui-monospace, sans-serif';
        g.fillStyle = sReady ? sub.bright : 'rgba(255,255,255,0.4)';
        g.fillText(sReady ? '声纳就绪' : `声纳 ${sub.sonarCd.toFixed(1)}s`, px, arena.y + 114);
        g.fillStyle = tReady ? PAL.amber : 'rgba(255,255,255,0.4)';
        g.fillText(tReady ? '鱼雷就绪' : `装填 ${sub.torpCd.toFixed(1)}s`, px, arena.y + 230);
      }

      // Clickable / iPad-tappable Sonar & Torpedo console buttons
      for (const b of uiBtns) {
        const sub = st.subs[b.p];
        const ready = b.act === 'sonar' ? sub.sonarCd <= 0 : sub.torpCd <= 0;
        g.fillStyle = ready ? `${b.col}2a` : 'rgba(255,255,255,0.04)';
        g.strokeStyle = ready ? b.col : 'rgba(255,255,255,0.15)';
        g.lineWidth = 1.5;
        g.fillRect(b.x, b.y, b.w, b.h);
        g.strokeRect(b.x, b.y, b.w, b.h);
        g.fillStyle = ready ? '#f0fdfa' : 'rgba(255,255,255,0.35)';
        g.font = 'bold 11px system-ui, sans-serif';
        g.textAlign = 'center';
        g.fillText(b.label, b.x + b.w * 0.5, b.y + 23);
      }
    }

    function drawHUD() {
      g.fillStyle = '#020b12';
      g.fillRect(0, 0, W, arena.y);
      g.fillRect(0, arena.y + arena.h, W, H - (arena.y + arena.h));

      // Top scoreboard
      const cx = W * 0.5;
      g.font = 'bold 15px ui-monospace, system-ui, sans-serif';
      g.textAlign = 'left';
      g.fillStyle = PAL.p1;
      g.fillText(`P1 青鲨潜艇  ${'●'.repeat(st.scores[0])}${'○'.repeat(WIN_ROUNDS - st.scores[0])}`, 16, 32);

      g.textAlign = 'center';
      g.fillStyle = '#94a3b8';
      g.font = 'bold 13px ui-monospace, monospace';
      g.fillText(`DEPTH -2840M  ·  ROUND ${Math.max(1, st.round)}`, cx, 32);

      g.textAlign = 'right';
      g.fillStyle = PAL.p2;
      g.font = 'bold 15px ui-monospace, system-ui, sans-serif';
      g.fillText(`${'○'.repeat(WIN_ROUNDS - st.scores[1])}${'●'.repeat(st.scores[1])}  P2 绯红潜艇`, W - 16, 32);

      // Banner
      if (st.bannerT > 0 && st.phase === 'playing') {
        g.save();
        g.globalAlpha = clamp(st.bannerT, 0, 1);
        g.fillStyle = 'rgba(3, 17, 28, 0.85)';
        g.fillRect(cx - 140, arena.y + 14, 280, 30);
        g.strokeStyle = PAL.p1;
        g.strokeRect(cx - 140, arena.y + 14, 280, 30);
        g.fillStyle = PAL.p1Bright;
        g.font = 'bold 14px system-ui, sans-serif';
        g.textAlign = 'center';
        g.fillText(st.banner, cx, arena.y + 34);
        g.restore();
      }

      // Bottom controls
      g.font = '12px system-ui, sans-serif';
      g.fillStyle = 'rgba(153, 246, 228, 0.72)';
      g.textAlign = 'center';
      g.fillText('P1: WASD移动 + F声纳 + 空格鱼雷 ｜ P2: IJKL移动 + O声纳 + 回车鱼雷（iPad可点两侧仪表按钮）', cx, H - 11);
    }

    function drawOverlay() {
      if (st.phase === 'playing' || st.phase === 'roundEnd') return;
      const cx = W * 0.5, cy = H * 0.5;
      g.fillStyle = 'rgba(1, 8, 15, 0.82)';
      g.fillRect(0, 0, W, H);

      const boxW = Math.min(470, W - 32);
      const boxH = 262;
      const borderCol = st.phase === 'over' ? (st.winner === 0 ? PAL.p1 : PAL.p2) : PAL.p1;
      g.fillStyle = '#03111c';
      g.strokeStyle = borderCol;
      g.lineWidth = 2.5;
      g.fillRect(cx - boxW / 2, cy - boxH / 2, boxW, boxH);
      g.strokeRect(cx - boxW / 2, cy - boxH / 2, boxW, boxH);

      g.textAlign = 'center';
      if (st.phase === 'title') {
        g.fillStyle = PAL.p1Bright;
        g.font = 'bold 27px system-ui, sans-serif';
        g.fillText('双人深海潜艇声纳战', cx, cy - 72);
        g.fillStyle = PAL.p2;
        g.font = '14px system-ui, sans-serif';
        g.fillText('2P SONAR SUBMARINE DUEL · 深海心理潜行五局三胜', cx, cy - 42);
        g.fillStyle = '#ccfbf1';
        g.font = '13px system-ui, sans-serif';
        g.fillText('P1 青鲨：W A S D 航行 · F 声纳探测 · 空格 发射鱼雷', cx, cy - 6);
        g.fillText('P2 绯红：I J K L 航行 · O 声纳探测 · 回车 发射鱼雷', cx, cy + 18);
        g.fillStyle = PAL.amber;
        g.fillText('发声纳探测敌艇会同时暴露自己！盲射鱼雷一发入魂！', cx, cy + 48);
      } else {
        const wSub = st.subs[st.winner];
        g.fillStyle = wSub.bright;
        g.font = 'bold 28px system-ui, sans-serif';
        g.fillText(`${wSub.name} 称霸深海!`, cx, cy - 66);
        g.fillStyle = '#e2e8f0';
        g.font = 'bold 22px ui-monospace, monospace';
        g.fillText(`最终比分  P1 ${st.scores[0]}  :  ${st.scores[1]} P2`, cx, cy - 22);
        g.fillStyle = PAL.amber;
        g.font = '14px system-ui, sans-serif';
        g.fillText('深海暗影中的完美声纳猎杀！', cx, cy + 18);
      }

      g.fillStyle = borderCol;
      g.fillRect(rematchBtn.x, rematchBtn.y, rematchBtn.w, rematchBtn.h);
      g.fillStyle = '#020b12';
      g.font = 'bold 16px system-ui, sans-serif';
      g.fillText(st.phase === 'title' ? '按 空格 / 回车 / 点击 下潜开战' : '按 空格 / 回车 / 点击 再来一局', cx, rematchBtn.y + 29);
    }

    function render() {
      g.save();
      if (st.shake > 0.2) {
        g.translate((Math.random() - 0.5) * st.shake, (Math.random() - 0.5) * st.shake);
      }

      // Deep ocean backdrop
      const grad = g.createRadialGradient(
        arena.x + arena.w * 0.5, arena.y + arena.h * 0.5, 20,
        arena.x + arena.w * 0.5, arena.y + arena.h * 0.5, Math.max(arena.w, arena.h) * 0.72,
      );
      grad.addColorStop(0, '#051a2b');
      grad.addColorStop(1, PAL.bgDeep);
      g.fillStyle = grad;
      g.fillRect(0, 0, W, H);

      // Clip interior ocean viewport
      g.save();
      g.beginPath();
      g.rect(arena.x, arena.y, arena.w, arena.h);
      g.clip();

      // Subtle bathymetric sonar grid
      g.strokeStyle = PAL.grid;
      g.lineWidth = 1;
      const step = 42;
      g.beginPath();
      for (let x = arena.x; x <= arena.x + arena.w; x += step) { g.moveTo(x, arena.y); g.lineTo(x, arena.y + arena.h); }
      for (let y = arena.y; y <= arena.y + arena.h; y += step) { g.moveTo(arena.x, y); g.lineTo(arena.x + arena.w, y); }
      g.stroke();

      // Faint ambient center sonar arcs
      const acx = arena.x + arena.w * 0.5;
      const acy = arena.y + arena.h * 0.5;
      g.strokeStyle = 'rgba(45, 212, 191, 0.06)';
      for (let r = 70; r < arena.w * 0.6; r += 75) {
        g.beginPath(); g.arc(acx, acy, r, 0, Math.PI * 2); g.stroke();
      }

      // Drifting abyssal plankton
      g.fillStyle = 'rgba(153, 246, 228, 0.16)';
      for (const pl of st.plankton) {
        g.beginPath();
        g.arc(arena.x + pl.x * arena.w, arena.y + pl.y * arena.h, pl.r, 0, Math.PI * 2);
        g.fill();
      }

      // Seafloor reefs (light up brightly on sonar ping)
      for (const rf of st.reefs) {
        g.save();
        g.translate(rf.x, rf.y);
        g.fillStyle = PAL.reef;
        g.strokeStyle = `rgba(56, 189, 248, ${clamp(rf.glow, 0.15, 0.95)})`;
        g.lineWidth = 1.8;
        g.beginPath();
        rf.pts.forEach((pt, idx) => {
          const px = Math.cos(pt.a) * pt.r;
          const py = Math.sin(pt.a) * pt.r;
          if (idx === 0) g.moveTo(px, py); else g.lineTo(px, py);
        });
        g.closePath();
        g.fill();
        g.stroke();
        // Inner contour line
        g.scale(0.55, 0.55);
        g.strokeStyle = `rgba(45, 212, 191, ${rf.glow * 0.55})`;
        g.stroke();
        g.restore();
      }

      // Center hydrophone buoy
      const bPulse = 0.6 + 0.4 * Math.sin(st.t * 4);
      g.save();
      g.strokeStyle = st.buoy.cd > 0 ? 'rgba(255,255,255,0.22)' : `rgba(253, 224, 71, ${bPulse})`;
      g.fillStyle = 'rgba(253, 224, 71, 0.15)';
      g.lineWidth = 2;
      g.beginPath(); g.arc(st.buoy.x, st.buoy.y, st.buoy.r, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = st.buoy.cd > 0 ? '#64748b' : PAL.amber;
      g.beginPath(); g.arc(st.buoy.x, st.buoy.y, 3.5, 0, Math.PI * 2); g.fill();
      g.restore();

      // Bubbles
      for (const bb of st.bubbles) {
        g.globalAlpha = clamp(bb.life / bb.maxLife, 0, 1);
        g.strokeStyle = bb.col;
        g.lineWidth = 1;
        g.beginPath(); g.arc(bb.x, bb.y, bb.r, 0, Math.PI * 2); g.stroke();
      }
      g.globalAlpha = 1;

      // Sonar waves
      for (const w of st.waves) {
        const a = clamp(1 - w.r / w.maxR, 0, 1);
        g.save();
        g.globalAlpha = a * 0.85;
        g.strokeStyle = w.col;
        g.lineWidth = w.lw;
        g.beginPath(); g.arc(w.x, w.y, w.r, 0, Math.PI * 2); g.stroke();
        g.restore();
      }

      // Echo ghosts (fading snapshots)
      for (const gh of st.ghosts) {
        const a = clamp(gh.t / gh.maxT, 0, 1);
        drawSubSilhouette(gh.x, gh.y, gh.angle, gh.col, gh.col, a * 0.72, true);
        if (a > 0.45) {
          g.save();
          g.globalAlpha = a;
          g.fillStyle = gh.col;
          g.font = 'bold 10px system-ui, sans-serif';
          g.textAlign = 'center';
          g.fillText(gh.tag, gh.x, gh.y - 16);
          g.restore();
        }
      }

      // Live submarines (ONLY visible when reveal > 0!)
      for (const sub of st.subs) {
        if (sub.reveal > 0.02) {
          const alpha = clamp(sub.reveal / 0.9, 0, 1);
          drawSubSilhouette(sub.x, sub.y, sub.angle, sub.col, sub.bright, alpha, false);
        }
      }

      // Torpedoes
      for (const tp of st.torps) {
        for (let k = 0; k < tp.trail.length; k++) {
          const tr = tp.trail[k];
          g.fillStyle = tp.col;
          g.globalAlpha = (k / tp.trail.length) * 0.55;
          g.beginPath(); g.arc(tr.x, tr.y, 1.5 + (k / tp.trail.length) * 2, 0, Math.PI * 2); g.fill();
        }
        g.globalAlpha = 1;
        g.save();
        g.translate(tp.x, tp.y);
        g.rotate(tp.angle);
        g.fillStyle = PAL.amber;
        g.beginPath(); g.moveTo(9, 0); g.lineTo(-6, -3); g.lineTo(-6, 3); g.closePath(); g.fill();
        g.restore();
      }

      // Explosion particles
      for (const pt of st.particles) {
        g.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
        g.fillStyle = pt.col;
        g.beginPath(); g.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2); g.fill();
      }
      g.globalAlpha = 1;

      // Popups
      for (const pp of st.popups) {
        g.save();
        g.globalAlpha = clamp(pp.t / pp.maxT, 0, 1);
        g.fillStyle = pp.col;
        g.font = `bold ${pp.size}px system-ui, sans-serif`;
        g.textAlign = 'center';
        g.fillText(pp.text, pp.x, pp.y);
        g.restore();
      }

      g.restore(); // end ocean clip
      drawSideConsoles();
      g.restore(); // end shake
      drawHUD();
      drawOverlay();
    }

    function isVirtualPadEvent(e) {
      return !e.isTrusted && e.keyCode === 0 && !!document.querySelector('.touch-overlay:not(.hidden)');
    }

    ctx.onKey((e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      keys.add(e.code);
      if (e.repeat) return;

      if (st.phase === 'title' || st.phase === 'over') {
        if (st.endLock <= 0 && ['Space', 'Enter', 'KeyF'].includes(e.code)) resetMatch(true);
        return;
      }
      if (st.phase !== 'playing') return;

      const vpad = isVirtualPadEvent(e);
      if (e.code === 'Space') {
        fireTorpedo(0);
      } else if (e.code === 'KeyF') {
        if (vpad) st.subs[0].holdAct = { t: 0, fired: false };
        else emitSonar(0);
      } else if (e.code === 'KeyU') {
        emitSonar(1);
      } else if (e.code === 'ShiftRight') {
        fireTorpedo(1);
      } else if (e.code === 'Enter') {
        if (e.keyCode === 79 || e.which === 79) emitSonar(1);
        else if (vpad) st.subs[1].holdAct = { t: 0, fired: false };
        else fireTorpedo(1);
      }
    }, 'keydown');

    ctx.onKey((e) => {
      keys.delete(e.code);
      if (st.phase !== 'playing') return;
      if (e.code === 'KeyF' && st.subs[0].holdAct) {
        const h = st.subs[0].holdAct;
        st.subs[0].holdAct = null;
        if (!h.fired) fireTorpedo(0);
      }
      if (e.code === 'Enter' && st.subs[1].holdAct) {
        const h = st.subs[1].holdAct;
        st.subs[1].holdAct = null;
        if (!h.fired) fireTorpedo(1);
      }
    }, 'keyup');

    const onPointerDown = (e) => {
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      if (st.phase === 'title' || st.phase === 'over') {
        if (st.endLock <= 0) resetMatch(true);
        return;
      }
      for (const b of uiBtns) {
        if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
          if (b.act === 'sonar') emitSonar(b.p);
          else fireTorpedo(b.p);
          break;
        }
      }
    };
    canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => canvas.removeEventListener('pointerdown', onPointerDown));

    ctx.onResize(() => {
      const s = screen.resize();
      W = s.w; H = s.h;
      computeLayout();
      if (st.phase === 'title') st.reefs = buildReefs();
    });

    resetMatch(false);
    ctx.raf((dt) => {
      update(dt);
      render();
    });

    return {
      restart() {
        keys.clear();
        resetMatch(true);
      },
      destroy() {},
    };
  },
};
