// p052 - 双人弹簧床灌篮 (2P Trampoline Street Dunk)
// Visual Style: 涂鸦街球霓虹球场 (纸艺与印刷) | Palette: ['#27272a', '#f97316', '#38bdf8']

export default {
  id: 'p052',
  mount(container, ctx) {
    const { clamp, lerp, dist, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;

    const PAL = {
      bgTop: '#18181b',
      bgBot: '#27272a',
      court: '#323238',
      courtLine: 'rgba(250, 250, 249, 0.22)',
      p1: '#f97316',
      p1Light: '#fdba74',
      p1Dark: '#9a3412',
      p2: '#38bdf8',
      p2Light: '#bae6fd',
      p2Dark: '#075985',
      yellow: '#facc15',
      pink: '#f43f5e',
      cream: '#fafaf9',
      ink: '#09090b',
    };

    const MATCH_DUR = 60;
    const GRAV = 1280;
    const BALL_GRAV = 980;
    const held = new Set();

    let state = null;
    let rematchBtn = { x: 0, y: 0, w: 220, h: 48 };
    let hoverRematch = false;

    function getGeom() {
      const floorY = H - clamp(H * 0.13, 52, 78);
      const hoopInset = clamp(W * 0.088, 52, 92);
      const rimY = floorY - clamp(H * 0.43, 152, 245);
      const rimR = clamp(W * 0.032, 22, 31);
      const trampW = clamp(W * 0.115, 76, 118);
      const trampH = 16;
      return {
        floorY,
        rimY,
        rimR,
        hoops: [
          // Left hoop (defended by P1, attacked by P2)
          {
            side: 0,
            attacker: 1,
            color: PAL.p2,
            boardX: hoopInset - 14,
            rimX: hoopInset + rimR,
            rimY,
            rimLeft: hoopInset,
            rimRight: hoopInset + rimR * 2,
            boardTop: rimY - 72,
            boardBot: rimY + 18,
          },
          // Right hoop (defended by P2, attacked by P1)
          {
            side: 1,
            attacker: 0,
            color: PAL.p1,
            boardX: W - hoopInset + 14,
            rimX: W - hoopInset - rimR,
            rimY,
            rimLeft: W - hoopInset - rimR * 2,
            rimRight: W - hoopInset,
            boardTop: rimY - 72,
            boardBot: rimY + 18,
          },
        ],
        trampolines: [
          { x: W * 0.25, y: floorY, w: trampW, h: trampH, boost: 860, color: PAL.p1, label: 'AIR' },
          { x: W * 0.50, y: floorY, w: trampW * 1.12, h: trampH, boost: 950, color: PAL.yellow, label: 'MAX' },
          { x: W * 0.75, y: floorY, w: trampW, h: trampH, boost: 860, color: PAL.p2, label: 'AIR' },
        ],
      };
    }

    function addPop(x, y, text, color = PAL.yellow, size = 24, life = 1.15) {
      state.pops.push({ x, y, vy: -58, text, color, size, life, maxLife: life });
    }

    function addBurst(x, y, color, count = 18, speed = 260, grav = 420) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = speed * (0.3 + Math.random() * 0.85);
        state.parts.push({
          x, y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 40,
          r: 2.5 + Math.random() * 4.5,
          color,
          life: 0.4 + Math.random() * 0.5,
          maxLife: 0.9,
          grav,
        });
      }
    }

    function addRing(x, y, color, maxR = 85) {
      state.rings.push({ x, y, r: 10, maxR, color, life: 0.38, maxLife: 0.38 });
    }

    function shatterBackboard(hoopIdx, color) {
      const G = getGeom();
      const hp = G.hoops[hoopIdx];
      state.hoopFX[hoopIdx].shattered = true;
      state.hoopFX[hoopIdx].rimBend = 24;
      state.hoopFX[hoopIdx].netWave = 1.6;
      state.hitStop = 0.085;
      state.shake = 18;

      const dir = hoopIdx === 1 ? -1 : 1;
      for (let i = 0; i < 28; i++) {
        const sy = lerp(hp.boardTop, hp.boardBot, Math.random());
        const sp = 140 + Math.random() * 340;
        const ang = (Math.random() - 0.5) * 1.4 + (dir < 0 ? Math.PI : 0);
        state.shards.push({
          x: hp.boardX,
          y: sy,
          vx: Math.cos(ang) * sp,
          vy: Math.sin(ang) * sp - 120,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 16,
          size: 7 + Math.random() * 12,
          color: i % 4 === 0 ? color : i % 3 === 0 ? PAL.cream : '#bae6fd',
          life: 1.5 + Math.random() * 0.9,
          maxLife: 2.4,
        });
      }
      addRing(hp.rimX, hp.rimY, color, 130);
      addBurst(hp.rimX, hp.rimY, PAL.yellow, 24, 340, 380);
      ctx.audio.sfx('explosion');
      ctx.audio.playTone(180, 0.25, 'sawtooth', 0.24, 55);
      ctx.audio.playNoise(0.22, 0.34, 1400, 6200);
    }

    function makePlayer(idx) {
      const G = getGeom();
      return {
        idx,
        x: idx === 0 ? W * 0.22 : W * 0.78,
        y: G.floorY,
        vx: 0,
        vy: 0,
        r: 20,
        h: 48,
        facing: idx === 0 ? 1 : -1,
        onGround: true,
        fromTrampoline: false,
        dashT: 0,
        dashCd: 0,
        stunT: 0,
        dunkT: 0,
        dunkTarget: null,
        dunkSuper: false,
        stealImmunity: 0,
        sx: 1,
        sy: 1,
        runCycle: 0,
        trail: [],
        onFire: false,
        streak: 0,
      };
    }

    function resetPositions(tipoff = true) {
      const G = getGeom();
      const p0 = state.players[0];
      const p1 = state.players[1];
      p0.x = W * 0.24; p0.y = G.floorY; p0.vx = 0; p0.vy = 0; p0.facing = 1;
      p1.x = W * 0.76; p1.y = G.floorY; p1.vx = 0; p1.vy = 0; p1.facing = -1;
      for (const p of state.players) {
        p.onGround = true;
        p.fromTrampoline = false;
        p.dashT = 0;
        p.dunkT = 0;
        p.dunkTarget = null;
        p.stunT = 0;
        p.stealImmunity = 0;
      }
      state.hoopFX[0].shattered = false;
      state.hoopFX[1].shattered = false;
      state.ball = {
        x: W * 0.5,
        y: tipoff ? clamp(H * 0.22, 95, 160) : G.floorY - 90,
        vx: (Math.random() - 0.5) * 40,
        vy: 0,
        r: 14,
        rot: 0,
        holder: -1,
        lastTouch: -1,
        pickupCd: 0,
        shotType: 'normal', // normal | three | dunk | superdunk
        scoreCd: 0,
        trail: [],
      };
      state.roundFreeze = 0;
    }

    function initGame() {
      state = {
        phase: 'playing', // playing | over
        time: 0,
        timeLeft: MATCH_DUR,
        overtime: false,
        overLock: 0,
        winner: -1,
        scores: [0, 0],
        stats: [
          { dunks: 0, shatters: 0, steals: 0, threes: 0 },
          { dunks: 0, shatters: 0, steals: 0, threes: 0 },
        ],
        players: [makePlayer(0), makePlayer(1)],
        ball: null,
        trampDip: [0, 0, 0],
        hoopFX: [
          { shattered: false, rimBend: 0, netWave: 0 },
          { shattered: false, rimBend: 0, netWave: 0 },
        ],
        fireRing: null,
        fireSpawnT: 9.5,
        roundFreeze: 0,
        hitStop: 0,
        shake: 0,
        banner: null,
        parts: [],
        shards: [],
        rings: [],
        pops: [],
      };
      resetPositions(true);
      ctx.reportState('playing');
      ctx.setHudInfo('P1: A/D+W跳+F投/扣/断 ｜ P2: J/L+I跳+O/回车 投/扣/断');
    }

    function canDunk(p, G) {
      const targetHoop = G.hoops[p.idx === 0 ? 1 : 0];
      const d = dist(p.x, p.y - 24, targetHoop.rimX, targetHoop.rimY);
      return !p.onGround && d < 106 && p.y - 26 < targetHoop.rimY + 74;
    }

    function triggerAction(playerIdx) {
      if (state.phase !== 'playing' || state.roundFreeze > 0) return;
      const G = getGeom();
      const p = state.players[playerIdx];
      const rival = state.players[1 - playerIdx];
      const ball = state.ball;
      if (p.stunT > 0 || p.dunkT > 0) return;

      const targetHoop = G.hoops[playerIdx === 0 ? 1 : 0];

      // 1) Carrying the ball -> DUNK or JUMP SHOT
      if (ball.holder === playerIdx) {
        if (canDunk(p, G)) {
          // Lunge Slam Dunk!
          p.dunkT = 0.24;
          p.dunkTarget = targetHoop;
          p.dunkSuper = p.fromTrampoline || (p.y - 30 < targetHoop.rimY - 12);
          p.facing = targetHoop.side === 1 ? 1 : -1;
          p.sx = 0.78;
          p.sy = 1.32;
          ctx.audio.playTone(p.dunkSuper ? 320 : 260, 0.16, 'sawtooth', 0.22, 680);
          return;
        }

        // Smart parabolic Jump Shot toward target hoop
        const dx = targetHoop.rimX - p.x;
        const dy = (targetHoop.rimY - 10) - (p.y - 34);
        const absDx = Math.abs(dx);
        const flightT = clamp(0.46 + absDx / 780, 0.45, 0.92);
        const apexSweet = !p.onGround && Math.abs(p.vy) < 180;
        const contested = dist(p.x, p.y, rival.x, rival.y) < 76;
        const jitter = apexSweet ? 0 : (contested ? (Math.random() - 0.5) * 76 : (Math.random() - 0.5) * 28);

        ball.holder = -1;
        ball.lastTouch = playerIdx;
        ball.pickupCd = 0.28;
        ball.x = p.x + p.facing * 14;
        ball.y = p.y - 38;
        ball.vx = (dx + jitter) / flightT;
        ball.vy = (dy - 0.5 * BALL_GRAV * flightT * flightT) / flightT;
        ball.shotType = absDx > W * 0.44 ? 'three' : 'normal';
        p.sx = 0.85;
        p.sy = 1.22;

        if (apexSweet) {
          addPop(p.x, p.y - 60, '✨ 完美起跳!', PAL.yellow, 16, 0.75);
          addBurst(ball.x, ball.y, PAL.yellow, 8, 120, 120);
        }
        ctx.audio.playTone(460, 0.11, 'triangle', 0.25, 740);
        return;
      }

      // 2) Without the ball -> STEAL / AERIAL BLOCK DASH
      if (p.dashCd > 0) return;
      p.dashCd = 0.55;
      p.dashT = 0.19;
      const toBallX = ball.x - p.x;
      const dir = Math.abs(toBallX) > 12 ? Math.sign(toBallX) : p.facing;
      p.facing = dir;
      p.vx = dir * 560;
      if (!p.onGround && ball.y < p.y - 10) {
        p.vy = Math.min(p.vy, -220);
      }
      p.sx = 1.28;
      p.sy = 0.82;
      addRing(p.x, p.y - 24, playerIdx === 0 ? PAL.p1 : PAL.p2, 46);
      ctx.audio.sfx('slash');
    }

    function scoreBasket(hoopIdx) {
      const G = getGeom();
      const hp = G.hoops[hoopIdx];
      const scorer = hp.attacker;
      const ball = state.ball;
      const p = state.players[scorer];
      const rival = state.players[1 - scorer];
      const col = scorer === 0 ? PAL.p1 : PAL.p2;

      let pts = 2;
      let label = `🏀 进球 +2`;
      if (ball.shotType === 'superdunk') {
        pts = 3;
        label = '💥 弹簧震碎暴扣 +3!';
        state.stats[scorer].dunks += 1;
        state.stats[scorer].shatters += 1;
      } else if (ball.shotType === 'dunk') {
        pts = 2;
        label = '🔥 暴力灌篮 +2!';
        state.stats[scorer].dunks += 1;
      } else if (ball.shotType === 'three') {
        pts = 3;
        label = '🎯 霓虹三分球 +3!';
        state.stats[scorer].threes += 1;
      }

      if (p.onFire) {
        pts += 1;
        label = `🔥 火焰加成 +${pts}!`;
        p.onFire = false;
      }

      state.scores[scorer] += pts;
      p.streak += 1;
      rival.streak = 0;
      if (p.streak >= 2) {
        p.onFire = true;
      }

      state.hoopFX[hoopIdx].netWave = 1.5;
      state.hoopFX[hoopIdx].rimBend = Math.max(state.hoopFX[hoopIdx].rimBend, 12);
      ball.scoreCd = 1.4;
      state.roundFreeze = 1.2;
      state.banner = { text: label, sub: `P${scorer + 1} 得分！`, color: col, t: 1.2 };

      addBurst(hp.rimX, hp.rimY + 12, col, 26, 280, 320);
      addBurst(hp.rimX, hp.rimY + 12, PAL.yellow, 14, 240, 260);
      addPop(hp.rimX, hp.rimY - 38, `+${pts}`, PAL.yellow, 34, 1.25);

      ctx.audio.sfx('score');
      if (pts >= 3) ctx.audio.sfx('bell');
      ctx.reportScore(Math.max(state.scores[0], state.scores[1]));

      if (state.overtime) {
        finishMatch(scorer);
      }
    }

    function finishMatch(winnerIdx) {
      state.phase = 'over';
      state.winner = winnerIdx;
      state.overLock = 0.65;
      state.shake = 12;
      const col = winnerIdx === 0 ? PAL.p1 : PAL.p2;
      for (let i = 0; i < 4; i++) {
        addBurst(W * (0.2 + i * 0.2), H * 0.35, i % 2 === 0 ? col : PAL.yellow, 24, 300, 320);
      }
      ctx.audio.sfx('win');
      ctx.reportScore(Math.max(state.scores[0], state.scores[1]));
      ctx.reportState('won');
      ctx.setHudInfo(`🏆 P${winnerIdx + 1} 称霸街球场！按 空格/回车 或点击再来一局`);
    }

    function collideBallWithCircle(ball, cx, cy, cr, restitution = 0.72) {
      const dx = ball.x - cx;
      const dy = ball.y - cy;
      const d = Math.hypot(dx, dy);
      const minD = ball.r + cr;
      if (d > 0.001 && d < minD) {
        const nx = dx / d;
        const ny = dy / d;
        ball.x = cx + nx * minD;
        ball.y = cy + ny * minD;
        const vn = ball.vx * nx + ball.vy * ny;
        if (vn < 0) {
          ball.vx -= (1 + restitution) * vn * nx;
          ball.vy -= (1 + restitution) * vn * ny;
          ctx.audio.sfx('rim');
        }
        return true;
      }
      return false;
    }

    function update(dt) {
      state.time += dt;
      state.shake = Math.max(0, state.shake - dt * 36);

      if (state.hitStop > 0) {
        state.hitStop -= dt;
        return;
      }

      // Decay particles, shards, rings, pops, hoop flex
      for (let i = 0; i < 3; i++) {
        state.trampDip[i] = lerp(state.trampDip[i], 0, Math.min(1, dt * 16));
      }
      for (let i = 0; i < 2; i++) {
        state.hoopFX[i].rimBend = lerp(state.hoopFX[i].rimBend, 0, Math.min(1, dt * 12));
        state.hoopFX[i].netWave = Math.max(0, state.hoopFX[i].netWave - dt * 2.2);
      }
      if (state.banner) {
        state.banner.t -= dt;
        if (state.banner.t <= 0) state.banner = null;
      }

      for (let i = state.parts.length - 1; i >= 0; i--) {
        const pt = state.parts[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vy += pt.grav * dt;
        pt.life -= dt;
        if (pt.life <= 0) state.parts.splice(i, 1);
      }

      const G = getGeom();
      for (let i = state.shards.length - 1; i >= 0; i--) {
        const sh = state.shards[i];
        sh.x += sh.vx * dt;
        sh.y += sh.vy * dt;
        sh.vy += 820 * dt;
        sh.rot += sh.vrot * dt;
        if (sh.y > G.floorY - 4) {
          sh.y = G.floorY - 4;
          sh.vy *= -0.35;
          sh.vx *= 0.7;
          sh.vrot *= 0.6;
        }
        sh.life -= dt;
        if (sh.life <= 0) state.shards.splice(i, 1);
      }

      for (let i = state.rings.length - 1; i >= 0; i--) {
        const rg = state.rings[i];
        rg.life -= dt;
        rg.r = lerp(rg.maxR, 10, clamp(rg.life / rg.maxLife, 0, 1));
        if (rg.life <= 0) state.rings.splice(i, 1);
      }

      for (let i = state.pops.length - 1; i >= 0; i--) {
        const pop = state.pops[i];
        pop.y += pop.vy * dt;
        pop.vy *= 0.94;
        pop.life -= dt;
        if (pop.life <= 0) state.pops.splice(i, 1);
      }

      if (state.phase === 'over') {
        state.overLock = Math.max(0, state.overLock - dt);
        return;
      }

      // Match timer
      if (state.roundFreeze > 0) {
        state.roundFreeze -= dt;
        if (state.roundFreeze <= 0) {
          resetPositions(true);
        }
      } else if (!state.overtime) {
        state.timeLeft -= dt;
        if (state.timeLeft <= 0) {
          state.timeLeft = 0;
          if (state.scores[0] !== state.scores[1]) {
            finishMatch(state.scores[0] > state.scores[1] ? 0 : 1);
            return;
          }
          state.overtime = true;
          state.banner = { text: '⚡ 金球加时赛！', sub: '下一球直接绝杀！', color: PAL.yellow, t: 1.8 };
          ctx.audio.sfx('bell');
        }
      }

      // Periodic Fire Ring powerup above center trampoline
      if (!state.fireRing) {
        state.fireSpawnT -= dt;
        if (state.fireSpawnT <= 0) {
          state.fireRing = { x: W * 0.5, y: G.rimY - 36, r: 22, t: 0 };
          addRing(W * 0.5, G.rimY - 36, PAL.yellow, 62);
          ctx.audio.playTone(660, 0.14, 'triangle', 0.2, 990);
        }
      } else {
        state.fireRing.t += dt;
      }

      const ball = state.ball;
      ball.pickupCd = Math.max(0, ball.pickupCd - dt);
      ball.scoreCd = Math.max(0, ball.scoreCd - dt);

      // Update players
      const controls = [
        { left: held.has('KeyA'), right: held.has('KeyD'), jump: held.has('KeyW') },
        { left: held.has('ArrowLeft'), right: held.has('ArrowRight'), jump: held.has('ArrowUp') },
      ];

      for (let i = 0; i < 2; i++) {
        const p = state.players[i];
        const ctrl = controls[i];
        p.dashCd = Math.max(0, p.dashCd - dt);
        p.stunT = Math.max(0, p.stunT - dt);
        p.stealImmunity = Math.max(0, p.stealImmunity - dt);
        p.sx = lerp(p.sx, 1, Math.min(1, dt * 14));
        p.sy = lerp(p.sy, 1, Math.min(1, dt * 14));

        // Active Dunk Lunge animation
        if (p.dunkT > 0) {
          p.dunkT -= dt;
          const hp = p.dunkTarget;
          p.x = lerp(p.x, hp.rimX, Math.min(1, dt * 18));
          p.y = lerp(p.y, hp.rimY + 12, Math.min(1, dt * 18));
          p.vx = 0;
          p.vy = 0;
          ball.x = hp.rimX;
          ball.y = hp.rimY - 8;
          p.trail.push({ x: p.x, y: p.y - 24, life: 0.2 });

          if (p.dunkT <= 0) {
            // SLAM IT THROUGH!
            ball.holder = -1;
            ball.lastTouch = i;
            ball.pickupCd = 0.6;
            ball.x = hp.rimX;
            ball.y = hp.rimY + 10;
            ball.vx = (hp.side === 1 ? -1 : 1) * 35;
            ball.vy = 480;
            ball.shotType = p.dunkSuper ? 'superdunk' : 'dunk';
            p.vx = (hp.side === 1 ? -1 : 1) * 190;
            p.vy = -210;
            p.fromTrampoline = false;
            if (p.dunkSuper) {
              shatterBackboard(hp.side, i === 0 ? PAL.p1 : PAL.p2);
            } else {
              state.hoopFX[hp.side].rimBend = 14;
              state.shake = 10;
              ctx.audio.sfx('drum');
            }
            if (ball.scoreCd <= 0) {
              scoreBasket(hp.side);
            }
          }
          continue;
        }

        if (p.dashT > 0) {
          p.dashT -= dt;
          p.trail.push({ x: p.x, y: p.y - 24, life: 0.22 });
        } else if (p.stunT <= 0 && state.roundFreeze <= 0) {
          const accel = p.onGround ? 2400 : 1650;
          const maxSp = ball.holder === i ? 320 : 365;
          if (ctrl.left) {
            p.vx = Math.max(-maxSp, p.vx - accel * dt);
            p.facing = -1;
          } else if (ctrl.right) {
            p.vx = Math.min(maxSp, p.vx + accel * dt);
            p.facing = 1;
          } else {
            const drag = p.onGround ? 14 : 3.2;
            p.vx *= Math.exp(-drag * dt);
          }

          if (ctrl.jump && p.onGround) {
            p.vy = -575;
            p.onGround = false;
            p.fromTrampoline = false;
            p.sx = 0.82;
            p.sy = 1.24;
            ctx.audio.sfx('jump');
          }
        } else {
          p.vx *= Math.exp(-6 * dt);
        }

        // Auto-dunk if flying directly over opponent rim with ball!
        if (ball.holder === i && !p.onGround && state.roundFreeze <= 0) {
          const targetHoop = G.hoops[i === 0 ? 1 : 0];
          if (dist(p.x, p.y - 28, targetHoop.rimX, targetHoop.rimY) < 42 && p.y - 24 < targetHoop.rimY + 18) {
            triggerAction(i);
            continue;
          }
        }

        // Gravity & integrate
        p.vy += GRAV * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;

        // Running animation & trail
        if (p.onGround && Math.abs(p.vx) > 35) {
          p.runCycle += dt * Math.abs(p.vx) * 0.04;
        }
        if (p.fromTrampoline || p.onFire) {
          p.trail.push({ x: p.x, y: p.y - 24, life: 0.16 });
        }
        for (let ti = p.trail.length - 1; ti >= 0; ti--) {
          p.trail[ti].life -= dt;
          if (p.trail[ti].life <= 0) p.trail.splice(ti, 1);
        }

        // Court walls
        p.x = clamp(p.x, 34, W - 34);
        if (p.y < 52) {
          p.y = 52;
          p.vy = Math.max(0, p.vy);
        }

        // Floor & Trampoline landing
        if (p.y >= G.floorY) {
          p.y = G.floorY;
          // Check trampoline bounce!
          let bounced = false;
          if (state.roundFreeze <= 0) {
            for (let ti = 0; ti < G.trampolines.length; ti++) {
              const tr = G.trampolines[ti];
              if (Math.abs(p.x - tr.x) < tr.w * 0.52 && p.vy >= -20) {
                const superBoost = ctrl.jump ? 1.15 : 1.0;
                p.vy = -tr.boost * superBoost;
                p.onGround = false;
                p.fromTrampoline = true;
                p.sx = 0.72;
                p.sy = 1.38;
                state.trampDip[ti] = 1.0;
                addRing(tr.x, G.floorY - 6, tr.color, 64);
                addBurst(tr.x, G.floorY - 6, tr.color, 10, 170, 260);
                ctx.audio.playTone(ti === 1 ? 260 : 210, 0.19, 'sine', 0.3, ti === 1 ? 760 : 620);
                bounced = true;
                break;
              }
            }
          }
          if (!bounced) {
            if (!p.onGround && p.vy > 220) {
              p.sx = 1.24;
              p.sy = 0.78;
            }
            p.vy = 0;
            p.onGround = true;
            p.fromTrampoline = false;
          }
        }

        // Collect Fire Ring
        if (state.fireRing && dist(p.x, p.y - 24, state.fireRing.x, state.fireRing.y) < 42) {
          p.onFire = true;
          state.fireRing = null;
          state.fireSpawnT = 13.5;
          addBurst(p.x, p.y - 24, PAL.yellow, 20, 260, 180);
          addPop(p.x, p.y - 54, '🔥 火力全开 (+1加分)', PAL.yellow, 20);
          ctx.audio.sfx('bell');
        }
      }

      // Player-vs-Player collision & Aerial Steal!
      const p0 = state.players[0];
      const p1 = state.players[1];
      const pdx = p1.x - p0.x;
      const pdy = (p1.y - 24) - (p0.y - 24);
      const pd = Math.hypot(pdx, pdy);

      if (pd < 52 && state.roundFreeze <= 0) {
        // Check steal dash
        for (let i = 0; i < 2; i++) {
          const attacker = state.players[i];
          const victim = state.players[1 - i];
          if (attacker.dashT > 0 && ball.holder === victim.idx && victim.stealImmunity <= 0 && victim.dunkT <= 0) {
            ball.holder = attacker.idx;
            ball.lastTouch = attacker.idx;
            attacker.stealImmunity = 0.48;
            victim.stunT = 0.36;
            victim.vx = Math.sign(victim.x - attacker.x || 1) * 280;
            victim.vy = -180;
            state.stats[i].steals += 1;
            state.hitStop = 0.04;
            state.shake = 7;
            const air = !attacker.onGround;
            addBurst((attacker.x + victim.x) * 0.5, attacker.y - 26, i === 0 ? PAL.p1 : PAL.p2, 16, 220, 220);
            addPop(attacker.x, attacker.y - 58, air ? '⚡ 空中抢断!' : '✋ 闪电抢断!', i === 0 ? PAL.p1 : PAL.p2, 20);
            ctx.audio.sfx('hit');
            break;
          }
        }
        // Soft body separation so players don't stack
        if (pd > 0.1 && pd < 36) {
          const push = (36 - pd) * 0.45;
          const nx = pdx / pd;
          p0.x -= nx * push;
          p1.x += nx * push;
        }
      }

      // Update Basketball
      if (ball.holder !== -1) {
        const h = state.players[ball.holder];
        const dribble = h.onGround ? Math.abs(Math.sin(state.time * 13)) * 12 : 0;
        ball.x = h.x + h.facing * 18;
        ball.y = h.onGround ? h.y - 22 + dribble : h.y - 36;
        ball.vx = h.vx;
        ball.vy = h.vy;
        ball.rot += h.vx * dt * 0.04;
      } else {
        const prevY = ball.y;
        ball.vy += BALL_GRAV * dt;
        ball.x += ball.vx * dt;
        ball.y += ball.vy * dt;
        ball.rot += ball.vx * dt * 0.035;

        ball.trail.push({ x: ball.x, y: ball.y, life: 0.22 });
        for (let i = ball.trail.length - 1; i >= 0; i--) {
          ball.trail[i].life -= dt;
          if (ball.trail[i].life <= 0) ball.trail.splice(i, 1);
        }

        // Walls & Ceiling
        if (ball.x < ball.r + 6) {
          ball.x = ball.r + 6;
          ball.vx = Math.abs(ball.vx) * 0.78;
        } else if (ball.x > W - ball.r - 6) {
          ball.x = W - ball.r - 6;
          ball.vx = -Math.abs(ball.vx) * 0.78;
        }
        if (ball.y < ball.r + 16) {
          ball.y = ball.r + 16;
          ball.vy = Math.abs(ball.vy) * 0.65;
        }

        // Floor & Trampoline bounce for the ball
        if (ball.y >= G.floorY - ball.r) {
          ball.y = G.floorY - ball.r;
          let onTramp = false;
          for (let ti = 0; ti < G.trampolines.length; ti++) {
            const tr = G.trampolines[ti];
            if (Math.abs(ball.x - tr.x) < tr.w * 0.5) {
              ball.vy = -Math.max(540, Math.abs(ball.vy) * 1.08);
              ball.vy = clamp(ball.vy, -840, -540);
              state.trampDip[ti] = Math.max(state.trampDip[ti], 0.75);
              addRing(tr.x, G.floorY - 6, tr.color, 44);
              ctx.audio.playTone(300, 0.12, 'sine', 0.2, 560);
              onTramp = true;
              break;
            }
          }
          if (!onTramp) {
            if (Math.abs(ball.vy) > 100) ctx.audio.sfx('drum');
            ball.vy = -Math.abs(ball.vy) * 0.72;
            ball.vx *= 0.88;
            if (Math.abs(ball.vy) < 55) ball.vy = 0;
          }
          ball.shotType = 'normal';
        }

        // Hoop Backboard & Rim Collisions + Scoring
        for (let hi = 0; hi < 2; hi++) {
          const hp = G.hoops[hi];
          // Backboard vertical segment collision (unless shattered!)
          if (!state.hoopFX[hi].shattered && ball.y > hp.boardTop - ball.r && ball.y < hp.boardBot + ball.r) {
            if (Math.abs(ball.x - hp.boardX) < ball.r + 5) {
              const pushDir = hp.side === 0 ? 1 : -1;
              ball.x = hp.boardX + pushDir * (ball.r + 5);
              ball.vx = pushDir * Math.abs(ball.vx) * 0.72;
              ctx.audio.sfx('click', 'wood');
            }
          }
          // Rim front & back lip circles
          collideBallWithCircle(ball, hp.rimLeft, hp.rimY, 5, 0.65);
          collideBallWithCircle(ball, hp.rimRight, hp.rimY, 5, 0.65);

          // Check clean downward basket pass!
          if (
            ball.scoreCd <= 0 &&
            state.roundFreeze <= 0 &&
            ball.vy > 0 &&
            prevY <= hp.rimY + 6 &&
            ball.y >= hp.rimY + 4 &&
            ball.x > hp.rimLeft + 4 &&
            ball.x < hp.rimRight - 4
          ) {
            scoreBasket(hi);
          }
        }

        // Player pickup or Aerial Block
        if (state.roundFreeze <= 0) {
          for (let i = 0; i < 2; i++) {
            const p = state.players[i];
            if (p.stunT > 0) continue;
            const d = dist(p.x, p.y - 26, ball.x, ball.y);
            if (d < 36) {
              // Aerial block if dashing against rival's upward/flying shot
              if (p.dashT > 0 && ball.lastTouch === 1 - i && Math.hypot(ball.vx, ball.vy) > 220) {
                ball.vx = (p.facing) * 340;
                ball.vy = -260;
                ball.lastTouch = i;
                ball.shotType = 'normal';
                state.hitStop = 0.045;
                state.shake = 8;
                addBurst(ball.x, ball.y, PAL.cream, 18, 260, 220);
                addPop(ball.x, ball.y - 28, '🚫 霸气大帽!', i === 0 ? PAL.p1 : PAL.p2, 22);
                ctx.audio.sfx('hit');
                break;
              }
              if (ball.pickupCd <= 0 || ball.lastTouch !== i) {
                ball.holder = i;
                ball.lastTouch = i;
                p.stealImmunity = 0.3;
                ctx.audio.sfx('click', 'wood');
                break;
              }
            }
          }
        }
      }
    }

    function drawBackground(G) {
      // Urban dusk concrete gradient
      const bg = c.createLinearGradient(0, 0, 0, G.floorY);
      bg.addColorStop(0, '#141418');
      bg.addColorStop(0.6, PAL.bgTop);
      bg.addColorStop(1, PAL.bgBot);
      c.fillStyle = bg;
      c.fillRect(0, 0, W, H);

      // Halftone print dots along upper wall for zine/poster aesthetic
      c.save();
      c.fillStyle = 'rgba(255, 255, 255, 0.032)';
      const step = 22;
      for (let y = 18; y < G.floorY - 40; y += step) {
        const r = clamp(2.6 - (y / G.floorY) * 1.8, 0.8, 2.6);
        for (let x = (y % (step * 2) === 0 ? 12 : 22); x < W; x += step) {
          c.beginPath();
          c.arc(x, y, r, 0, Math.PI * 2);
          c.fill();
        }
      }
      c.restore();

      // Overhead neon stadium floodlight beams
      c.save();
      const lamps = [
        { x: W * 0.25, col: 'rgba(249, 115, 22, 0.07)' },
        { x: W * 0.50, col: 'rgba(250, 204, 21, 0.055)' },
        { x: W * 0.75, col: 'rgba(56, 189, 248, 0.07)' },
      ];
      for (const l of lamps) {
        const beam = c.createRadialGradient(l.x, 0, 12, l.x, G.floorY * 0.55, W * 0.28);
        beam.addColorStop(0, l.col);
        beam.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = beam;
        c.beginPath();
        c.moveTo(l.x - 40, 0);
        c.lineTo(l.x + 40, 0);
        c.lineTo(l.x + W * 0.22, G.floorY);
        c.lineTo(l.x - W * 0.22, G.floorY);
        c.closePath();
        c.fill();
      }
      c.restore();

      // Streetball chain-link fence lower wall
      const fenceTop = G.floorY - clamp(H * 0.22, 85, 130);
      c.save();
      c.strokeStyle = 'rgba(255, 255, 255, 0.055)';
      c.lineWidth = 1;
      c.beginPath();
      for (let x = -120; x < W + 120; x += 26) {
        c.moveTo(x, fenceTop);
        c.lineTo(x + 90, G.floorY);
        c.moveTo(x + 90, fenceTop);
        c.lineTo(x, G.floorY);
      }
      c.stroke();
      c.strokeStyle = 'rgba(255, 255, 255, 0.12)';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(0, fenceTop);
      c.lineTo(W, fenceTop);
      c.stroke();
      c.restore();

      // Bold Graffiti Stencil Mural on center concrete wall
      c.save();
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.translate(W * 0.5, G.floorY * 0.54);
      c.rotate(-0.045);
      c.font = `900 italic ${clamp(W * 0.095, 44, 96)}px "Arial Black", Impact, system-ui, sans-serif`;
      c.fillStyle = 'rgba(255, 255, 255, 0.035)';
      c.fillText('STREET DUNK', 0, 0);
      c.strokeStyle = 'rgba(249, 115, 22, 0.14)';
      c.lineWidth = 2;
      c.strokeText('STREET DUNK', -4, -3);
      c.strokeStyle = 'rgba(56, 189, 248, 0.14)';
      c.strokeText('STREET DUNK', 4, 3);
      c.restore();

      // Asphalt Street Court Floor
      c.fillStyle = PAL.court;
      c.fillRect(0, G.floorY, W, H - G.floorY);
      // Bold painted court top edge + colored key strips
      c.fillStyle = 'rgba(249, 115, 22, 0.25)';
      c.fillRect(0, G.floorY, W * 0.2, 6);
      c.fillStyle = 'rgba(56, 189, 248, 0.25)';
      c.fillRect(W * 0.8, G.floorY, W * 0.2, 6);
      c.fillStyle = PAL.cream;
      c.fillRect(0, G.floorY, W, 3);

      // Half-court stencil marker
      c.strokeStyle = PAL.courtLine;
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(W * 0.5, G.floorY);
      c.lineTo(W * 0.5, H);
      c.stroke();
    }

    function drawTrampolines(G) {
      for (let i = 0; i < G.trampolines.length; i++) {
        const tr = G.trampolines[i];
        const dip = state.trampDip[i] * 11;
        const left = tr.x - tr.w * 0.5;
        const topY = tr.y - tr.h + dip;

        // Metal zig-zag coils underneath
        c.save();
        c.strokeStyle = '#a1a1aa';
        c.lineWidth = 2.6;
        const coilXs = [tr.x - tr.w * 0.32, tr.x, tr.x + tr.w * 0.32];
        for (const cx of coilXs) {
          c.beginPath();
          c.moveTo(cx, tr.y + 4);
          c.lineTo(cx - 5, lerp(tr.y + 4, topY + 6, 0.33));
          c.lineTo(cx + 5, lerp(tr.y + 4, topY + 6, 0.66));
          c.lineTo(cx, topY + 5);
          c.stroke();
        }

        // Neon glow under pad
        c.shadowColor = tr.color;
        c.shadowBlur = 12 + state.trampDip[i] * 14;
        c.fillStyle = tr.color;
        c.beginPath();
        c.roundRect(left, topY, tr.w, 10, 5);
        c.fill();
        c.shadowBlur = 0;

        // Crisp paper-cutout outline & chevron arrows
        c.strokeStyle = PAL.ink;
        c.lineWidth = 2;
        c.stroke();

        c.fillStyle = PAL.cream;
        c.font = '900 10px system-ui, sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'top';
        c.fillText(`▲ ${tr.label} ▲`, tr.x, tr.y + 6);
        c.restore();
      }
    }

    function drawHoops(G) {
      for (let hi = 0; hi < 2; hi++) {
        const hp = G.hoops[hi];
        const fx = state.hoopFX[hi];
        const poleX = hi === 0 ? hp.boardX - 18 : hp.boardX + 18;
        const bend = fx.rimBend;

        c.save();
        // Heavy street steel pole & brace
        c.strokeStyle = '#52525b';
        c.lineWidth = 10;
        c.beginPath();
        c.moveTo(poleX, G.floorY);
        c.lineTo(poleX, hp.boardTop + 14);
        c.lineTo(hp.boardX, hp.boardTop + 26);
        c.stroke();

        // Target directional stencil tag above backboard
        c.font = '900 12px system-ui, sans-serif';
        c.textAlign = 'center';
        c.fillStyle = hp.color;
        c.fillText(hi === 1 ? 'P1 进攻篮筐 ▶' : '◀ P2 进攻篮筐', hp.rimX, hp.boardTop - 14);

        // Acrylic Backboard (or shattered frame!)
        c.strokeStyle = hp.color;
        c.lineWidth = 4;
        c.shadowColor = hp.color;
        c.shadowBlur = 12;
        if (!fx.shattered) {
          c.fillStyle = 'rgba(250, 250, 249, 0.16)';
          c.fillRect(hp.boardX - 5, hp.boardTop, 10, hp.boardBot - hp.boardTop);
          c.beginPath();
          c.moveTo(hp.boardX, hp.boardTop);
          c.lineTo(hp.boardX, hp.boardBot);
          c.stroke();
        } else {
          // Cracked empty frame
          c.setLineDash([6, 8]);
          c.beginPath();
          c.moveTo(hp.boardX, hp.boardTop);
          c.lineTo(hp.boardX, hp.boardBot);
          c.stroke();
          c.setLineDash([]);
        }
        c.shadowBlur = 0;

        // Swinging chain net
        const netH = 38;
        const sway = Math.sin(state.time * 18) * fx.netWave * 10;
        c.strokeStyle = 'rgba(250, 250, 249, 0.78)';
        c.lineWidth = 1.8;
        for (let k = 0; k <= 4; k++) {
          const t = k / 4;
          const topX = lerp(hp.rimLeft + 3, hp.rimRight - 3, t);
          const botX = lerp(hp.rimLeft + 11, hp.rimRight - 11, t) + sway;
          c.beginPath();
          c.moveTo(topX, hp.rimY + bend * 0.5);
          c.lineTo(botX, hp.rimY + netH + bend * 0.4);
          c.stroke();
        }
        // Horizontal net weave
        for (let row = 1; row <= 2; row++) {
          const f = row / 3;
          c.beginPath();
          c.moveTo(lerp(hp.rimLeft + 3, hp.rimLeft + 11, f) + sway * f, hp.rimY + netH * f + bend * 0.45);
          c.lineTo(lerp(hp.rimRight - 3, hp.rimRight - 11, f) + sway * f, hp.rimY + netH * f + bend * 0.45);
          c.stroke();
        }

        // Neon Steel Rim (flexes down on dunks!)
        c.strokeStyle = '#ff5a1f';
        c.lineWidth = 5.5;
        c.lineCap = 'round';
        c.beginPath();
        c.moveTo(hp.rimLeft, hp.rimY + (hi === 0 ? 0 : bend));
        c.lineTo(hp.rimRight, hp.rimY + (hi === 1 ? 0 : bend));
        c.stroke();

        // Dunk-zone pulse ring if attacking player is airborne in dunk range!
        const attacker = state.players[hp.attacker];
        if (state.ball.holder === hp.attacker && canDunk(attacker, G)) {
          const pulse = 0.55 + Math.sin(state.time * 18) * 0.35;
          c.strokeStyle = PAL.yellow;
          c.lineWidth = 3;
          c.globalAlpha = pulse;
          c.beginPath();
          c.arc(hp.rimX, hp.rimY, G.rimR + 12, 0, Math.PI * 2);
          c.stroke();
          c.globalAlpha = 1;
          c.fillStyle = PAL.yellow;
          c.font = '900 13px system-ui, sans-serif';
          c.fillText(attacker.fromTrampoline ? '🔥 按投/扣 暴扣!' : '⚡ 按投/扣 灌篮!', hp.rimX, hp.rimY - 26);
        }
        c.restore();
      }
    }

    function drawPlayer(p, G) {
      const col = p.idx === 0 ? PAL.p1 : PAL.p2;
      const light = p.idx === 0 ? PAL.p1Light : PAL.p2Light;
      const dark = p.idx === 0 ? PAL.p1Dark : PAL.p2Dark;

      // Afterimage speed / trampoline / fire trail
      for (const tr of p.trail) {
        c.save();
        c.globalAlpha = clamp(tr.life * 2.4, 0, 0.42);
        c.fillStyle = p.onFire ? PAL.yellow : col;
        c.beginPath();
        c.arc(tr.x, tr.y, 16, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }

      const keyPfx = p.idx === 0 ? 'p1' : 'p2';
      const px = ctx.smoothNet ? ctx.smoothNet(keyPfx + 'x', p.x, 7.5, 220) : p.x;
      const py = ctx.smoothNet ? ctx.smoothNet(keyPfx + 'y', p.y, 7.5, 220) : p.y;

      // Ground shadow
      const alt = clamp((G.floorY - py) / 260, 0, 1);
      c.fillStyle = `rgba(0,0,0,${0.38 * (1 - alt * 0.7)})`;
      c.beginPath();
      c.ellipse(px, G.floorY + 3, 20 * (1 - alt * 0.45), 5, 0, 0, Math.PI * 2);
      c.fill();

      c.save();
      c.translate(px, py);
      c.scale(p.sx, p.sy);

      if (p.onFire) {
        c.shadowColor = PAL.yellow;
        c.shadowBlur = 18;
      }

      // Animated Legs + High-top sneakers
      const stride = p.onGround ? Math.sin(p.runCycle) * 9 : 6;
      c.strokeStyle = PAL.ink;
      c.lineWidth = 6.5;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(-6, -16); c.lineTo(-7 - stride, -3);
      c.moveTo(6, -16); c.lineTo(7 + stride, -3);
      c.stroke();

      // Sneakers
      c.fillStyle = PAL.cream;
      c.fillRect(-13 - stride, -6, 12, 6);
      c.fillRect(1 + stride, -6, 12, 6);
      c.fillStyle = col;
      c.fillRect(-13 - stride, -3, 12, 3);
      c.fillRect(1 + stride, -3, 12, 3);

      // Streetball Jersey Torso with bold comic outline
      c.fillStyle = p.stunT > 0 ? '#71717a' : col;
      c.strokeStyle = PAL.ink;
      c.lineWidth = 2.8;
      c.beginPath();
      c.roundRect(-14, -40, 28, 26, 7);
      c.fill();
      c.stroke();

      // Jersey number
      c.fillStyle = PAL.cream;
      c.font = '900 14px system-ui, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(String(p.idx + 1), 0, -27);

      // Head
      c.fillStyle = '#fde68a';
      c.beginPath();
      c.arc(0, -52, 12, 0, Math.PI * 2);
      c.fill();
      c.stroke();

      // Headband + fluttering tails
      c.fillStyle = p.idx === 0 ? PAL.cream : PAL.yellow;
      c.fillRect(-12, -59, 24, 5);
      c.strokeStyle = p.idx === 0 ? PAL.cream : PAL.yellow;
      c.lineWidth = 3;
      const tailWave = Math.sin(state.time * 16 + p.idx) * 4;
      c.beginPath();
      c.moveTo(-p.facing * 12, -56);
      c.lineTo(-p.facing * 23, -55 + tailWave);
      c.stroke();

      // Eyes facing direction
      c.fillStyle = PAL.ink;
      c.beginPath();
      c.arc(p.facing * 5, -51, 2.2, 0, Math.PI * 2);
      c.fill();

      // Dunking / shooting arm
      c.strokeStyle = dark;
      c.lineWidth = 5;
      c.beginPath();
      if (state.ball.holder === p.idx || p.dunkT > 0) {
        c.moveTo(p.facing * 10, -34);
        c.lineTo(p.facing * 18, !p.onGround ? -52 : -28);
      } else {
        c.moveTo(p.facing * 10, -34);
        c.lineTo(p.facing * (p.dashT > 0 ? 25 : 15), -24);
      }
      c.stroke();

      // Player overhead P1/P2 tag
      c.shadowBlur = 0;
      c.fillStyle = light;
      c.font = '900 11px system-ui, sans-serif';
      c.fillText(p.onFire ? `🔥P${p.idx + 1}` : `P${p.idx + 1}`, 0, -72);
      c.restore();

      // Subtle dotted shot-arc preview when holding ball outside dunk zone
      if (state.ball.holder === p.idx && !canDunk(p, G) && state.roundFreeze <= 0) {
        const hp = G.hoops[p.idx === 0 ? 1 : 0];
        const dx = hp.rimX - px;
        const dy = (hp.rimY - 10) - (py - 34);
        const ft = clamp(0.46 + Math.abs(dx) / 780, 0.45, 0.92);
        const vx = dx / ft;
        const vy = (dy - 0.5 * BALL_GRAV * ft * ft) / ft;
        c.save();
        c.fillStyle = col;
        for (let step = 1; step <= 6; step++) {
          const t = (step / 9) * ft;
          const ax = px + p.facing * 14 + vx * t;
          const ay = py - 38 + vy * t + 0.5 * BALL_GRAV * t * t;
          c.globalAlpha = 0.55 - step * 0.07;
          c.beginPath();
          c.arc(ax, ay, 3.2 - step * 0.3, 0, Math.PI * 2);
          c.fill();
        }
        c.restore();
      }
    }

    function drawBall() {
      const b = state.ball;
      const bx = ctx.smoothNet ? ctx.smoothNet('ball_x', b.x, 13.5, 220) : b.x;
      const by = ctx.smoothNet ? ctx.smoothNet('ball_y', b.y, 13.5, 220) : b.y;
      const fire = b.holder !== -1 && state.players[b.holder].onFire;
      // Ball flight trail
      for (const tr of b.trail) {
        c.save();
        c.globalAlpha = clamp(tr.life * 2.2, 0, 0.38);
        c.fillStyle = b.shotType === 'superdunk' || fire ? PAL.yellow : PAL.p1;
        c.beginPath();
        c.arc(tr.x, tr.y, b.r * (tr.life / 0.22), 0, Math.PI * 2);
        c.fill();
        c.restore();
      }

      c.save();
      c.translate(bx, by);
      c.rotate(b.rot);
      if (fire || b.shotType === 'superdunk') {
        c.shadowColor = PAL.yellow;
        c.shadowBlur = 18;
      }
      const grad = c.createRadialGradient(-4, -4, 2, 0, 0, b.r);
      grad.addColorStop(0, '#fb923c');
      grad.addColorStop(0.7, '#ea580c');
      grad.addColorStop(1, '#9a3412');
      c.fillStyle = grad;
      c.beginPath();
      c.arc(0, 0, b.r, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = PAL.ink;
      c.lineWidth = 2.2;
      c.stroke();

      // Classic basketball seams
      c.strokeStyle = 'rgba(24, 24, 27, 0.72)';
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(-b.r, 0); c.lineTo(b.r, 0);
      c.moveTo(0, -b.r); c.lineTo(0, b.r);
      c.stroke();
      c.beginPath();
      c.arc(-b.r * 0.65, 0, b.r * 0.72, -0.9, 0.9);
      c.stroke();
      c.beginPath();
      c.arc(b.r * 0.65, 0, b.r * 0.72, Math.PI - 0.9, Math.PI + 0.9);
      c.stroke();
      c.restore();
    }

    function drawHUD() {
      // Neon Streetball Scoreboard at top center
      const sbW = clamp(W * 0.48, 280, 420);
      const sbH = 54;
      const sbX = (W - sbW) * 0.5;
      const sbY = 12;

      c.save();
      c.fillStyle = 'rgba(15, 15, 20, 0.88)';
      c.strokeStyle = 'rgba(250, 250, 249, 0.25)';
      c.lineWidth = 2;
      c.beginPath();
      c.roundRect(sbX, sbY, sbW, sbH, 12);
      c.fill();
      c.stroke();

      // P1 score block
      c.textBaseline = 'middle';
      c.textAlign = 'left';
      c.fillStyle = PAL.p1;
      c.font = '900 15px system-ui, sans-serif';
      c.fillText('P1', sbX + 16, sbY + 18);
      c.font = '900 28px "Arial Black", system-ui, sans-serif';
      c.fillText(String(state.scores[0]), sbX + 48, sbY + 29);

      // P2 score block
      c.textAlign = 'right';
      c.fillStyle = PAL.p2;
      c.font = '900 15px system-ui, sans-serif';
      c.fillText('P2', sbX + sbW - 16, sbY + 18);
      c.font = '900 28px "Arial Black", system-ui, sans-serif';
      c.fillText(String(state.scores[1]), sbX + sbW - 48, sbY + 29);

      // Center Timer
      c.textAlign = 'center';
      if (state.overtime) {
        c.fillStyle = PAL.yellow;
        c.font = '900 17px system-ui, sans-serif';
        c.fillText('⚡ 金球加时', W * 0.5, sbY + 28);
      } else {
        const secs = Math.ceil(state.timeLeft);
        c.fillStyle = secs <= 10 ? PAL.pink : PAL.cream;
        c.font = '900 24px monospace';
        c.fillText(`0:${String(secs).padStart(2, '0')}`, W * 0.5, sbY + 28);
      }

      // Controls strip along bottom asphalt
      c.fillStyle = 'rgba(250, 250, 249, 0.62)';
      c.font = '700 12px system-ui, sans-serif';
      c.textBaseline = 'bottom';
      c.fillText(
        'P1: A/D移动 · W跳 · F投/扣/断    |    踩弹簧床起飞暴扣震碎篮板(+3)    |    P2: J/L移动 · I跳 · O/回车 投/扣/断',
        W * 0.5,
        H - 8
      );
      c.restore();
    }

    function draw() {
      const G = getGeom();
      c.save();
      if (state.shake > 0.2) {
        c.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
      }

      drawBackground(G);
      drawTrampolines(G);

      // Fire Ring bonus floating above center trampoline
      if (state.fireRing) {
        const fr = state.fireRing;
        const bob = Math.sin(fr.t * 5) * 6;
        c.save();
        c.strokeStyle = PAL.yellow;
        c.lineWidth = 4;
        c.shadowColor = PAL.p1;
        c.shadowBlur = 18;
        c.beginPath();
        c.arc(fr.x, fr.y + bob, fr.r + Math.sin(fr.t * 8) * 2.5, 0, Math.PI * 2);
        c.stroke();
        c.fillStyle = PAL.yellow;
        c.font = '900 15px system-ui, sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText('🔥+1', fr.x, fr.y + bob);
        c.restore();
      }

      drawHoops(G);

      // Expanding rings
      for (const rg of state.rings) {
        c.save();
        c.globalAlpha = clamp(rg.life / rg.maxLife, 0, 1);
        c.strokeStyle = rg.color;
        c.lineWidth = 3.5;
        c.beginPath();
        c.arc(rg.x, rg.y, rg.r, 0, Math.PI * 2);
        c.stroke();
        c.restore();
      }

      // Players & Ball
      drawPlayer(state.players[0], G);
      drawPlayer(state.players[1], G);
      drawBall();

      // Shattered backboard glass shards
      for (const sh of state.shards) {
        c.save();
        c.translate(sh.x, sh.y);
        c.rotate(sh.rot);
        c.globalAlpha = clamp(sh.life / sh.maxLife, 0, 1);
        c.fillStyle = sh.color;
        c.beginPath();
        c.moveTo(0, -sh.size);
        c.lineTo(sh.size * 0.7, sh.size * 0.6);
        c.lineTo(-sh.size * 0.7, sh.size * 0.4);
        c.closePath();
        c.fill();
        c.strokeStyle = 'rgba(255,255,255,0.85)';
        c.lineWidth = 1;
        c.stroke();
        c.restore();
      }

      // Particles
      for (const pt of state.parts) {
        c.save();
        c.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
        c.fillStyle = pt.color;
        c.beginPath();
        c.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }

      // Popups
      for (const pop of state.pops) {
        c.save();
        c.globalAlpha = clamp(pop.life / pop.maxLife, 0, 1);
        c.font = `900 ${pop.size}px system-ui, sans-serif`;
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.strokeStyle = PAL.ink;
        c.lineWidth = 4;
        c.strokeText(pop.text, pop.x, pop.y);
        c.fillStyle = pop.color;
        c.fillText(pop.text, pop.x, pop.y);
        c.restore();
      }

      // Graffiti score banner
      if (state.banner) {
        c.save();
        c.globalAlpha = clamp(state.banner.t * 2, 0, 1);
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        const by = H * 0.34;
        c.font = `900 italic ${clamp(W * 0.052, 28, 48)}px "Arial Black", system-ui, sans-serif`;
        c.strokeStyle = PAL.ink;
        c.lineWidth = 7;
        c.strokeText(state.banner.text, W * 0.5, by);
        c.fillStyle = state.banner.color;
        c.fillText(state.banner.text, W * 0.5, by);
        c.font = '800 18px system-ui, sans-serif';
        c.fillStyle = PAL.cream;
        c.fillText(state.banner.sub, W * 0.5, by + 36);
        c.restore();
      }

      drawHUD();

      // Victory Screen
      if (state.phase === 'over') {
        c.save();
        c.fillStyle = 'rgba(9, 9, 11, 0.78)';
        c.fillRect(0, 0, W, H);

        const cw = clamp(W * 0.58, 310, 490);
        const ch = clamp(H * 0.54, 250, 320);
        const cx = (W - cw) * 0.5;
        const cy = (H - ch) * 0.5;
        const winCol = state.winner === 0 ? PAL.p1 : PAL.p2;

        c.fillStyle = '#18181b';
        c.strokeStyle = winCol;
        c.lineWidth = 4;
        c.beginPath();
        c.roundRect(cx, cy, cw, ch, 18);
        c.fill();
        c.stroke();

        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillStyle = winCol;
        c.font = `900 italic ${clamp(cw * 0.088, 26, 38)}px system-ui, sans-serif`;
        c.fillText(`🏆 P${state.winner + 1} 街球之王！`, W * 0.5, cy + 48);

        c.fillStyle = PAL.cream;
        c.font = '900 34px "Arial Black", system-ui, sans-serif';
        c.fillText(`${state.scores[0]}  :  ${state.scores[1]}`, W * 0.5, cy + 98);

        const s0 = state.stats[0];
        const s1 = state.stats[1];
        c.font = '700 14px system-ui, sans-serif';
        c.fillStyle = PAL.p1;
        c.fillText(`P1：灌篮 ${s0.dunks} · 碎板 ${s0.shatters} · 三分 ${s0.threes} · 抢断 ${s0.steals}`, W * 0.5, cy + 146);
        c.fillStyle = PAL.p2;
        c.fillText(`P2：灌篮 ${s1.dunks} · 碎板 ${s1.shatters} · 三分 ${s1.threes} · 抢断 ${s1.steals}`, W * 0.5, cy + 178);

        rematchBtn = { x: W * 0.5 - 112, y: cy + ch - 72, w: 224, h: 48 };
        c.fillStyle = hoverRematch ? winCol : 'rgba(255,255,255,0.1)';
        c.strokeStyle = winCol;
        c.lineWidth = 2.5;
        c.beginPath();
        c.roundRect(rematchBtn.x, rematchBtn.y, rematchBtn.w, rematchBtn.h, 12);
        c.fill();
        c.stroke();

        c.fillStyle = hoverRematch ? PAL.ink : PAL.cream;
        c.font = '900 18px system-ui, sans-serif';
        c.fillText('再来一局 (空格/回车)', W * 0.5, rematchBtn.y + rematchBtn.h * 0.5 + 1);
        c.restore();
      }

      c.restore();
    }

    function getPt(e) {
      const rect = view.canvas.getBoundingClientRect();
      return {
        x: ((e.clientX - rect.left) / rect.width) * W,
        y: ((e.clientY - rect.top) / rect.height) * H,
      };
    }

    const onMouseMove = (e) => {
      if (state.phase !== 'over') {
        hoverRematch = false;
        view.canvas.style.cursor = 'default';
        return;
      }
      const pt = getPt(e);
      hoverRematch = pt.x >= rematchBtn.x && pt.x <= rematchBtn.x + rematchBtn.w
        && pt.y >= rematchBtn.y && pt.y <= rematchBtn.y + rematchBtn.h;
      view.canvas.style.cursor = hoverRematch ? 'pointer' : 'default';
    };

    const onMouseDown = (e) => {
      if (state.phase !== 'over' || state.overLock > 0) return;
      const pt = getPt(e);
      if (pt.x >= rematchBtn.x && pt.x <= rematchBtn.x + rematchBtn.w
        && pt.y >= rematchBtn.y && pt.y <= rematchBtn.y + rematchBtn.h) {
        ctx.audio.sfx('click');
        initGame();
      }
    };

    view.canvas.addEventListener('mousemove', onMouseMove);
    view.canvas.addEventListener('mousedown', onMouseDown);
    ctx.addCleanup(() => {
      view.canvas.removeEventListener('mousemove', onMouseMove);
      view.canvas.removeEventListener('mousedown', onMouseDown);
    });

    ctx.onKey((e) => {
      if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
      held.add(e.code);
      if (e.repeat) return;

      if (state.phase === 'over') {
        if (state.overLock <= 0 && (e.code === 'Space' || e.code === 'Enter')) {
          ctx.audio.sfx('click');
          initGame();
        }
        return;
      }

      if (e.code === 'KeyF' || e.code === 'Space') {
        triggerAction(0);
      } else if (e.code === 'Enter') {
        triggerAction(1);
      }
    }, 'keydown');

    ctx.onKey((e) => {
      held.delete(e.code);
    }, 'keyup');

    ctx.onResize(() => {
      const sz = view.resize();
      W = sz.w;
      H = sz.h;
      const G = getGeom();
      if (state && state.players) {
        for (const p of state.players) {
          p.x = clamp(p.x, 34, W - 34);
          if (p.onGround || p.y > G.floorY) p.y = G.floorY;
        }
      }
    });

    initGame();
    ctx.raf((dt) => {
      update(dt);
      draw();
    });

    return {
      restart() {
        held.clear();
        initGame();
      },
      destroy() {
        held.clear();
      },
    };
  },
};
