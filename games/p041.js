// p041 - 双人沙滩排球 (2P Beach Volleyball)
// Visual Style: 夏日热带明信片水彩 (自然与水彩) | Palette: ['#fef3c7', '#0284c7', '#ea580c']

export default {
  id: 'p041',
  mount(container, ctx) {
    const { clamp, lerp, dist, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;

    const PAL = {
      sand: '#fef3c7',
      sandWarm: '#fde68a',
      sandDeep: '#d97706',
      skyTop: '#0284c7',
      skyMid: '#38bdf8',
      skyLow: '#bae6fd',
      sea: '#0369a1',
      seaLight: '#0ea5e9',
      p1: '#ea580c',
      p1Light: '#fb923c',
      p2: '#0284c7',
      p2Light: '#38bdf8',
      palm: '#15803d',
      ink: '#1e3a5f',
      cream: '#fffbeb',
      coral: '#f43f5e',
    };

    // Logical court space (always proportional regardless of screen ratio)
    const VW = 1000;
    const VH = 600;
    const FLOOR_Y = 515;
    const NET_X = 500;
    const NET_TOP = 328;
    const NET_HALF_W = 8;
    const BALL_R = 23;
    const PLAYER_R = 30;
    const WIN_SCORE = 11;

    const keys = new Set();
    let paperPat = null;
    let rematchBox = { x: 0, y: 0, w: 0, h: 0 };

    const S = {
      phase: 'serve', // serve | play | point | matchEnd
      scores: [0, 0],
      server: 0,
      winner: -1,
      pointTimer: 0,
      serveAutoTimer: 0,
      matchLock: 0,
      hitstop: 0,
      shake: 0,
      rally: 0,
      maxRally: 0,
      wind: 22,
      windTarget: 22,
      windTimer: 4,
      netWobble: 0,
      netWobbleVel: 0,
      touches: [0, 0],
      lastSide: -1,
      banner: '',
      bannerSub: '',
      bannerTimer: 0,
      t: 0,
      particles: [],
      popups: [],
      trail: [],
      clouds: [
        { x: 140, y: 92, s: 1.0 },
        { x: 460, y: 68, s: 0.85 },
        { x: 780, y: 108, s: 1.1 },
      ],
      players: [],
      ball: null,
    };

    function buildPaperPattern() {
      const oc = document.createElement('canvas');
      oc.width = 96;
      oc.height = 96;
      const g = oc.getContext('2d');
      for (let i = 0; i < 650; i++) {
        g.fillStyle = i % 2 ? 'rgba(180, 120, 40, 0.045)' : 'rgba(255, 255, 255, 0.05)';
        g.fillRect(Math.random() * 96, Math.random() * 96, 2, 2);
      }
      paperPat = c.createPattern(oc, 'repeat');
    }

    function makePlayer(idx) {
      return {
        idx,
        x: idx === 0 ? 235 : 765,
        y: FLOOR_Y,
        vx: 0,
        vy: 0,
        grounded: true,
        facing: idx === 0 ? 1 : -1,
        jumpBuf: 0,
        coyote: 0,
        actionCd: 0,
        spikeTimer: 0,
        diveTimer: 0,
        diveDir: 0,
        bumpTimer: 0,
        squash: 1,
        stride: 0,
        color: idx === 0 ? PAL.p1 : PAL.p2,
        light: idx === 0 ? PAL.p1Light : PAL.p2Light,
      };
    }

    function resetPoint(serverIdx) {
      S.server = serverIdx;
      S.phase = 'serve';
      S.serveAutoTimer = 3.2;
      S.rally = 0;
      S.touches = [0, 0];
      S.lastSide = -1;
      S.trail = [];
      S.players = [makePlayer(0), makePlayer(1)];
      const sx = serverIdx === 0 ? 235 : 765;
      S.ball = {
        x: sx + (serverIdx === 0 ? 12 : -12),
        y: FLOOR_Y - 125,
        vx: 0,
        vy: 0,
        rot: 0,
        vrot: 0,
        spiked: false,
        lastHitBy: serverIdx,
        hitLock: 0,
        hitLockBy: -1,
      };
      // Shift tropical breeze gently each point
      S.windTarget = (Math.random() * 2 - 1) * 78;
      updateHud();
    }

    function resetMatch() {
      S.scores = [0, 0];
      S.winner = -1;
      S.maxRally = 0;
      S.particles = [];
      S.popups = [];
      S.shake = 0;
      S.hitstop = 0;
      S.matchLock = 0;
      S.wind = 25;
      S.banner = '夏日开赛!';
      S.bannerSub = '先拿 11 分夺冠';
      S.bannerTimer = 1.6;
      ctx.reportState('playing');
      resetPoint(0);
    }

    function updateHud() {
      const dir = Math.abs(S.wind) < 10 ? '微风' : S.wind > 0 ? `海风 → ${(S.wind / 18).toFixed(1)}` : `海风 ← ${(-S.wind / 18).toFixed(1)}`;
      ctx.setHudInfo(`P1 ${S.scores[0]} : ${S.scores[1]} P2 (先拿${WIN_SCORE}分) | ${dir} | 回合 ${S.rally}`);
    }

    function spawnParticles(x, y, color, count = 12, speed = 220, up = 90) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 40 + Math.random() * speed;
        S.particles.push({
          x, y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - up,
          r: 2.5 + Math.random() * 4.5,
          life: 0.32 + Math.random() * 0.42,
          maxLife: 0.74,
          color,
        });
      }
    }

    function addPopup(x, y, text, color = PAL.cream, scale = 1) {
      S.popups.push({ x, y, text, color, scale, life: 1.0, maxLife: 1.0 });
    }

    function playHitSound(power) {
      if (power === 'spike') {
        ctx.audio.playNoise(0.11, 0.36, 500, 3800);
        ctx.audio.playTone(170, 0.14, 'triangle', 0.42, 62);
        ctx.audio.playTone(540, 0.08, 'sine', 0.22, 220);
      } else if (power === 'dive') {
        ctx.audio.playNoise(0.12, 0.24, 900, 4200);
        ctx.audio.playTone(320, 0.1, 'sine', 0.28, 490);
      } else if (power === 'net') {
        ctx.audio.playTone(210, 0.09, 'triangle', 0.2, 130);
      } else {
        ctx.audio.playTone(280, 0.09, 'sine', 0.34, 175);
        ctx.audio.playNoise(0.04, 0.14, 700, 2600);
      }
    }

    function launchServe(p, spiked = false) {
      const dir = p.idx === 0 ? 1 : -1;
      S.phase = 'play';
      S.touches = [0, 0];
      S.lastSide = p.idx;
      S.rally = 1;
      S.ball.vx = dir * (spiked ? 540 : 340) + p.vx * 0.35;
      S.ball.vy = spiked ? -520 : -650;
      S.ball.vrot = dir * (spiked ? 14 : 7);
      S.ball.spiked = spiked;
      S.ball.lastHitBy = p.idx;
      S.ball.hitLock = 0.16;
      S.ball.hitLockBy = p.idx;
      playHitSound(spiked ? 'spike' : 'bump');
      spawnParticles(S.ball.x, S.ball.y, spiked ? PAL.p1 : PAL.cream, spiked ? 16 : 9, 200, 50);
      addPopup(p.x, p.y - 78, spiked ? '跳发暴扣!' : '发球!', p.light, spiked ? 1.15 : 0.95);
      updateHud();
    }

    function triggerAction(p) {
      if (S.phase === 'matchEnd' || S.phase === 'point') return;
      if (p.actionCd > 0) return;

      if (S.phase === 'serve' && S.server === p.idx) {
        p.actionCd = 0.25;
        p.spikeTimer = 0.22;
        launchServe(p, !p.grounded);
        return;
      }

      const b = S.ball;
      const moveDir = (p.idx === 0
        ? (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0)
        : (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0));
      const holdDown = p.idx === 0 ? keys.has('KeyS') : keys.has('ArrowDown');

      // Airborne -> Jump Spike!
      if (!p.grounded) {
        p.spikeTimer = 0.24;
        p.actionCd = 0.3;
        const d = dist(p.x, p.y - 30, b.x, b.y);
        if (S.phase === 'play' && d < PLAYER_R + BALL_R + 46) {
          registerTouch(p.idx);
          if (S.phase !== 'play') return;
          const dir = p.idx === 0 ? 1 : -1;
          const netProx = clamp(1 - Math.abs(p.x - NET_X) / 360, 0, 1);
          const aimX = dir * (580 + netProx * 170 + (moveDir === dir ? 90 : moveDir === -dir ? -150 : 0));
          const aimY = holdDown ? 260 : (p.y < FLOOR_Y - 70 ? 185 - (1 - netProx) * 260 : -240);
          b.vx = aimX;
          b.vy = aimY;
          b.vrot = dir * 18;
          b.spiked = true;
          b.lastHitBy = p.idx;
          b.hitLock = 0.16;
          b.hitLockBy = p.idx;
          S.hitstop = 0.048;
          S.shake = 11;
          S.rally++;
          S.maxRally = Math.max(S.maxRally, S.rally);
          playHitSound('spike');
          spawnParticles(b.x, b.y, p.color, 22, 340, 80);
          spawnParticles(b.x, b.y, '#fef08a', 12, 240, 40);
          addPopup(b.x, b.y - 34, '大力扣杀!', '#fde047', 1.25);
          updateHud();
        } else {
          ctx.audio.playNoise(0.06, 0.12, 1200, 4500);
        }
        return;
      }

      // Grounded + moving -> Diving Sand Save!
      if (moveDir !== 0) {
        p.diveTimer = 0.28;
        p.diveDir = moveDir;
        p.vx = moveDir * 560;
        p.vy = -175;
        p.grounded = false;
        p.actionCd = 0.48;
        p.squash = 0.72;
        spawnParticles(p.x, FLOOR_Y - 4, PAL.sandWarm, 14, 190, 110);
        playHitSound('dive');
        // Immediate save check if ball is very close
        if (S.phase === 'play' && dist(p.x + moveDir * 18, p.y - 24, b.x, b.y) < PLAYER_R + BALL_R + 40) {
          applySaveHit(p, b, true);
        }
      } else {
        // Standing still -> Controlled High Set / Bump!
        p.bumpTimer = 0.22;
        p.actionCd = 0.26;
        p.squash = 1.22;
        if (S.phase === 'play' && dist(p.x, p.y - 32, b.x, b.y) < PLAYER_R + BALL_R + 44) {
          applySaveHit(p, b, false);
        }
      }
    }

    function applySaveHit(p, b, isDive) {
      registerTouch(p.idx);
      if (S.phase !== 'play') return;
      const dir = p.idx === 0 ? 1 : -1;
      if (isDive) {
        // High rescue lob toward own side or across net
        const toNet = (NET_X - dir * 75 - b.x) * 1.1;
        b.vx = clamp(toNet, -340, 340);
        b.vy = -730;
        b.spiked = false;
        b.vrot = dir * 6;
        b.lastHitBy = p.idx;
        S.shake = 5;
        spawnParticles(b.x, b.y, PAL.cream, 15, 210, 90);
        addPopup(b.x, b.y - 32, '鱼跃救球!', '#38bdf8', 1.15);
      } else {
        // Crisp high set for self-spike or safe pass
        const thirdTouch = S.touches[p.idx] >= 3;
        b.vx = thirdTouch ? dir * 390 : dir * 95 + (b.x - p.x) * 3.2;
        b.vy = thirdTouch ? -640 : -720;
        b.spiked = false;
        b.vrot = dir * 5;
        b.lastHitBy = p.idx;
        spawnParticles(b.x, b.y, PAL.sandWarm, 10, 150, 60);
        addPopup(b.x, b.y - 30, thirdTouch ? '过网!' : '托球起跳!', PAL.cream, 0.95);
      }
      b.hitLock = 0.16;
      b.hitLockBy = p.idx;
      playHitSound('bump');
      updateHud();
    }

    function registerTouch(idx) {
      if (S.lastSide !== idx) {
        S.touches[idx] = 1;
        S.touches[1 - idx] = 0;
        S.lastSide = idx;
      } else {
        S.touches[idx]++;
      }
      if (S.touches[idx] > 3) {
        awardPoint(1 - idx, '四次触球违例!');
      }
    }

    function awardPoint(scorerIdx, reason) {
      if (S.phase === 'point' || S.phase === 'matchEnd') return;
      S.scores[scorerIdx]++;
      S.phase = 'point';
      S.pointTimer = 1.45;
      S.shake = 9;
      ctx.audio.sfx('score');
      const winName = scorerIdx === 0 ? 'P1 珊瑚橙' : 'P2 海浪蓝';
      const isMatchPoint = S.scores[scorerIdx] === WIN_SCORE - 1 && S.scores[1 - scorerIdx] < WIN_SCORE;
      S.banner = `${winName} 得分!`;
      S.bannerSub = isMatchPoint ? `${reason} · 赛点!` : reason;
      S.bannerTimer = 1.45;
      spawnParticles(S.ball.x, FLOOR_Y - 6, PAL.sandWarm, 24, 260, 140);
      ctx.reportScore(Math.max(S.scores[0], S.scores[1]));
      updateHud();

      if (S.scores[scorerIdx] >= WIN_SCORE) {
        S.phase = 'matchEnd';
        S.winner = scorerIdx;
        S.matchLock = 0.7;
        ctx.audio.sfx('win');
        ctx.reportState('won');
        for (let i = 0; i < 4; i++) {
          spawnParticles(220 + i * 190, 220, [PAL.p1, PAL.p2, '#facc15', PAL.coral][i], 22, 320, 140);
        }
      } else {
        S.server = scorerIdx;
      }
    }

    function handleKeyDown(e) {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if (S.phase === 'matchEnd') {
        if (S.matchLock <= 0 && (e.code === 'Space' || e.code === 'Enter' || e.code === 'KeyF' || e.code === 'KeyR')) {
          resetMatch();
        }
        return;
      }
      if (!keys.has(e.code)) {
        keys.add(e.code);
        if (e.code === 'KeyW') S.players[0].jumpBuf = 0.14;
        if (e.code === 'ArrowUp') S.players[1].jumpBuf = 0.14;
        if (e.code === 'KeyF' || e.code === 'Space') triggerAction(S.players[0]);
        if (e.code === 'Enter') triggerAction(S.players[1]);
      }
    }

    function handleKeyUp(e) {
      keys.delete(e.code);
    }

    ctx.onKey(handleKeyDown, 'keydown');
    ctx.onKey(handleKeyUp, 'keyup');

    function handlePointer(e) {
      if (S.phase !== 'matchEnd' || S.matchLock > 0) return;
      const rect = view.canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      if (px >= rematchBox.x && px <= rematchBox.x + rematchBox.w && py >= rematchBox.y && py <= rematchBox.y + rematchBox.h) {
        resetMatch();
      }
    }
    view.canvas.addEventListener('pointerdown', handlePointer);
    ctx.addCleanup(() => view.canvas.removeEventListener('pointerdown', handlePointer));

    ctx.onResize(() => {
      const sz = view.resize();
      W = sz.w;
      H = sz.h;
    });

    function stepPlayer(p, dt) {
      const left = p.idx === 0 ? keys.has('KeyA') : keys.has('ArrowLeft');
      const right = p.idx === 0 ? keys.has('KeyD') : keys.has('ArrowRight');
      const dir = (right ? 1 : 0) - (left ? 1 : 0);

      p.actionCd = Math.max(0, p.actionCd - dt);
      p.spikeTimer = Math.max(0, p.spikeTimer - dt);
      p.bumpTimer = Math.max(0, p.bumpTimer - dt);
      p.jumpBuf = Math.max(0, p.jumpBuf - dt);
      p.squash = lerp(p.squash, 1, clamp(dt * 14, 0, 1));

      if (p.diveTimer > 0) {
        p.diveTimer = Math.max(0, p.diveTimer - dt);
        p.vx *= Math.pow(0.25, dt);
      } else {
        const maxSpd = 385;
        const accel = p.grounded ? 2600 : 1750;
        const targetVx = dir * maxSpd;
        const diff = targetVx - p.vx;
        p.vx += clamp(diff, -accel * dt, accel * dt);
      }

      if (dir !== 0 && p.diveTimer <= 0) {
        p.facing = dir;
        if (p.grounded) {
          p.stride += dt * 15;
          if (Math.random() < dt * 11) {
            S.particles.push({
              x: p.x - dir * 10, y: FLOOR_Y - 2,
              vx: -dir * (30 + Math.random() * 40), vy: -35 - Math.random() * 35,
              r: 2 + Math.random() * 2.5, life: 0.25, maxLife: 0.25, color: PAL.sandWarm,
            });
          }
        }
      }

      if (p.grounded) p.coyote = 0.09;
      else p.coyote = Math.max(0, p.coyote - dt);

      if (p.jumpBuf > 0 && p.coyote > 0 && p.diveTimer <= 0) {
        p.vy = -665;
        p.grounded = false;
        p.coyote = 0;
        p.jumpBuf = 0;
        p.squash = 1.24;
        ctx.audio.sfx('jump');
        spawnParticles(p.x, FLOOR_Y - 2, PAL.sandWarm, 7, 110, 60);
      }

      p.vy += 1720 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      if (p.y >= FLOOR_Y) {
        if (!p.grounded && p.vy > 200) {
          p.squash = 0.78;
          spawnParticles(p.x, FLOOR_Y - 2, PAL.sandWarm, 6, 100, 45);
        }
        p.y = FLOOR_Y;
        p.vy = 0;
        p.grounded = true;
      }

      const minX = p.idx === 0 ? PLAYER_R + 16 : NET_X + NET_HALF_W + PLAYER_R + 6;
      const maxX = p.idx === 0 ? NET_X - NET_HALF_W - PLAYER_R - 6 : VW - PLAYER_R - 16;
      p.x = clamp(p.x, minX, maxX);
    }

    function stepBall(dt) {
      const b = S.ball;
      if (S.phase === 'serve') {
        const sp = S.players[S.server];
        b.x = sp.x + (S.server === 0 ? 18 : -18);
        b.y = FLOOR_Y - 120 + Math.sin(S.t * 4.5) * 9;
        b.rot += dt * 1.4;
        S.serveAutoTimer -= dt;
        // Player can also jump into ball to serve automatically
        if (dist(sp.x, sp.y - 36, b.x, b.y) < PLAYER_R + BALL_R + 6 || S.serveAutoTimer <= 0) {
          launchServe(sp, !sp.grounded);
        }
        return;
      }

      if (S.phase !== 'play') return;
      b.hitLock = Math.max(0, b.hitLock - dt);

      // Height-scaled sea breeze + gravity + gentle air drag
      const heightFactor = clamp((FLOOR_Y - b.y) / 420, 0.15, 1.15);
      b.vx += S.wind * heightFactor * dt;
      b.vy += 980 * dt;
      b.vx *= Math.pow(0.96, dt);
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.rot += b.vrot * dt;

      S.trail.push({ x: b.x, y: b.y, spiked: b.spiked, life: 0.24 });
      if (S.trail.length > 18) S.trail.shift();

      // Side boundaries & ceiling
      if (b.x < BALL_R + 10) {
        b.x = BALL_R + 10;
        b.vx = Math.abs(b.vx) * 0.78;
        playHitSound('net');
      } else if (b.x > VW - BALL_R - 10) {
        b.x = VW - BALL_R - 10;
        b.vx = -Math.abs(b.vx) * 0.78;
        playHitSound('net');
      }
      if (b.y < BALL_R + 14) {
        b.y = BALL_R + 14;
        b.vy = Math.abs(b.vy) * 0.65;
      }

      // Crossing net resets touch counter for receiving side
      const curSide = b.x < NET_X ? 0 : 1;
      if (S.lastSide !== -1 && curSide !== S.lastSide && b.y < NET_TOP + 10) {
        S.touches[1 - curSide] = 0;
      }

      // Net post & top cord collision
      const nx = clamp(b.x, NET_X - NET_HALF_W, NET_X + NET_HALF_W);
      const ny = clamp(b.y, NET_TOP, FLOOR_Y);
      const ndx = b.x - nx;
      const ndy = b.y - ny;
      const nd = Math.hypot(ndx, ndy);
      if (nd < BALL_R && nd > 0.001) {
        const ux = ndx / nd;
        const uy = ndy / nd;
        b.x = nx + ux * BALL_R;
        b.y = ny + uy * BALL_R;
        const dot = b.vx * ux + b.vy * uy;
        if (dot < 0) {
          b.vx -= 1.65 * dot * ux;
          b.vy -= 1.65 * dot * uy;
          b.spiked = false;
          S.netWobbleVel += (b.vx >= 0 ? 1 : -1) * 24;
          playHitSound('net');
          if (ny <= NET_TOP + 12) addPopup(NET_X, NET_TOP - 22, '擦网!', PAL.cream, 0.9);
        }
      }

      // Player body collisions (smooth arcade volleyball bump)
      for (const p of S.players) {
        if (b.hitLock > 0 && b.hitLockBy === p.idx) continue;
        const cx = p.x + (p.diveTimer > 0 ? p.diveDir * 14 : 0);
        const cy = p.y - (p.diveTimer > 0 ? 18 : 30);
        const dx = b.x - cx;
        const dy = b.y - cy;
        const d = Math.hypot(dx, dy);
        const minD = PLAYER_R + BALL_R;
        if (d < minD && d > 0.001) {
          const ux = dx / d;
          const uy = dy / d;
          b.x = cx + ux * (minD + 1);
          b.y = cy + uy * (minD + 1);
          registerTouch(p.idx);
          if (S.phase !== 'play') return;

          if (p.diveTimer > 0) {
            applySaveHit(p, b, true);
          } else {
            const speed = clamp(Math.hypot(b.vx, b.vy) * 0.68, 420, 680);
            b.vx = ux * speed + p.vx * 0.55;
            b.vy = Math.min(-420, uy * speed + p.vy * 0.35 - 120);
            b.vrot = b.vx * 0.02;
            b.spiked = false;
            b.lastHitBy = p.idx;
            b.hitLock = 0.14;
            b.hitLockBy = p.idx;
            p.squash = 0.86;
            S.rally++;
            S.maxRally = Math.max(S.maxRally, S.rally);
            playHitSound('bump');
            spawnParticles(b.x, b.y, PAL.cream, 8, 140, 40);
            if (S.rally > 0 && S.rally % 5 === 0) {
              addPopup(NET_X, 170, `${S.rally} 连回合!`, '#fde047', 1.15);
            }
            updateHud();
          }
        }
      }

      // Sand floor touchdown -> score!
      if (b.y >= FLOOR_Y - BALL_R) {
        b.y = FLOOR_Y - BALL_R;
        b.vy = -Math.abs(b.vy) * 0.45;
        b.vx *= 0.65;
        const landedLeft = b.x < NET_X;
        const scorer = landedLeft ? 1 : 0;
        const reason = b.spiked ? '扣杀落地得分!' : '沙滩落地得分!';
        awardPoint(scorer, reason);
      }
    }

    function update(dt) {
      S.t += dt;
      S.shake = Math.max(0, S.shake - dt * 28);
      S.bannerTimer = Math.max(0, S.bannerTimer - dt);
      S.matchLock = Math.max(0, S.matchLock - dt);

      // Wind drift & net spring
      S.windTimer -= dt;
      if (S.windTimer <= 0) {
        S.windTimer = 5.5 + Math.random() * 4;
        S.windTarget = (Math.random() * 2 - 1) * 82;
      }
      S.wind = lerp(S.wind, S.windTarget, dt * 0.6);

      S.netWobbleVel += (-180 * S.netWobble - 12 * S.netWobbleVel) * dt;
      S.netWobble += S.netWobbleVel * dt;

      for (const cl of S.clouds) {
        cl.x += (10 + S.wind * 0.35) * dt;
        if (cl.x > VW + 120) cl.x = -120;
        if (cl.x < -120) cl.x = VW + 120;
      }

      for (let i = S.particles.length - 1; i >= 0; i--) {
        const pt = S.particles[i];
        pt.life -= dt;
        pt.vy += 520 * dt;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        if (pt.life <= 0) S.particles.splice(i, 1);
      }
      for (let i = S.popups.length - 1; i >= 0; i--) {
        const pop = S.popups[i];
        pop.life -= dt;
        pop.y -= 42 * dt;
        if (pop.life <= 0) S.popups.splice(i, 1);
      }
      for (let i = S.trail.length - 1; i >= 0; i--) {
        S.trail[i].life -= dt;
        if (S.trail[i].life <= 0) S.trail.splice(i, 1);
      }

      if (S.hitstop > 0) {
        S.hitstop -= dt;
        return;
      }

      if (S.phase === 'point') {
        S.pointTimer -= dt;
        for (const p of S.players) stepPlayer(p, dt);
        if (S.pointTimer <= 0) resetPoint(S.server);
        return;
      }

      if (S.phase === 'matchEnd') return;

      for (const p of S.players) stepPlayer(p, dt);
      stepBall(dt);
    }

    function drawPalmTree(x, baseY, flip, sway) {
      c.save();
      c.translate(x, baseY);
      c.scale(flip, 1);
      // Trunk
      c.strokeStyle = '#92400e';
      c.lineWidth = 16;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(0, 0);
      c.quadraticCurveTo(22 + sway * 0.4, -100, 44 + sway, -195);
      c.stroke();
      // Trunk watercolor highlight
      c.strokeStyle = '#d97706';
      c.lineWidth = 5;
      c.beginPath();
      c.moveTo(-3, -6);
      c.quadraticCurveTo(18 + sway * 0.4, -100, 40 + sway, -192);
      c.stroke();
      // Fronds
      c.translate(44 + sway, -195);
      const angles = [-2.5, -1.7, -0.8, 0.05, 0.75];
      for (let i = 0; i < angles.length; i++) {
        c.save();
        c.rotate(angles[i] + sway * 0.014);
        c.fillStyle = i % 2 === 0 ? 'rgba(21, 128, 61, 0.85)' : 'rgba(22, 163, 74, 0.78)';
        c.beginPath();
        c.moveTo(0, 0);
        c.quadraticCurveTo(46, -24, 96, 10);
        c.quadraticCurveTo(46, 2, 0, 0);
        c.fill();
        c.restore();
      }
      c.restore();
    }

    function drawBackground() {
      // Watercolor sky gradient
      const sky = c.createLinearGradient(0, 0, 0, 395);
      sky.addColorStop(0, PAL.skyTop);
      sky.addColorStop(0.55, PAL.skyMid);
      sky.addColorStop(1, PAL.sand);
      c.fillStyle = sky;
      c.fillRect(0, 0, VW, 410);

      // Warm watercolor sun + soft halo
      const sunX = 835, sunY = 98;
      const halo = c.createRadialGradient(sunX, sunY, 16, sunX, sunY, 130);
      halo.addColorStop(0, 'rgba(254, 243, 199, 0.95)');
      halo.addColorStop(0.45, 'rgba(253, 224, 71, 0.35)');
      halo.addColorStop(1, 'rgba(253, 224, 71, 0)');
      c.fillStyle = halo;
      c.beginPath();
      c.arc(sunX, sunY, 130, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#fef08a';
      c.beginPath();
      c.arc(sunX, sunY, 36, 0, Math.PI * 2);
      c.fill();

      // Fluffy postcard clouds
      c.fillStyle = 'rgba(255, 251, 235, 0.78)';
      for (const cl of S.clouds) {
        c.save();
        c.translate(cl.x, cl.y);
        c.scale(cl.s, cl.s);
        c.beginPath();
        c.arc(0, 0, 22, 0, Math.PI * 2);
        c.arc(24, -6, 26, 0, Math.PI * 2);
        c.arc(50, 2, 20, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }

      // Distant tropical island silhouette
      c.fillStyle = 'rgba(3, 105, 161, 0.35)';
      c.beginPath();
      c.moveTo(60, 378);
      c.quadraticCurveTo(185, 315, 320, 378);
      c.moveTo(670, 378);
      c.quadraticCurveTo(790, 330, 915, 378);
      c.fill();

      // Shimmering ocean band
      const sea = c.createLinearGradient(0, 372, 0, 446);
      sea.addColorStop(0, PAL.sea);
      sea.addColorStop(0.65, PAL.seaLight);
      sea.addColorStop(1, '#7dd3fc');
      c.fillStyle = sea;
      c.fillRect(0, 372, VW, 74);

      // Animated white seafoam wave
      c.strokeStyle = 'rgba(255, 251, 235, 0.75)';
      c.lineWidth = 3.5;
      c.beginPath();
      for (let x = 0; x <= VW; x += 25) {
        const wy = 438 + Math.sin(x * 0.025 + S.t * 2.4) * 4;
        if (x === 0) c.moveTo(x, wy);
        else c.lineTo(x, wy);
      }
      c.stroke();

      // Warm golden watercolor beach sand
      const sand = c.createLinearGradient(0, 438, 0, VH);
      sand.addColorStop(0, PAL.sand);
      sand.addColorStop(0.6, PAL.sandWarm);
      sand.addColorStop(1, '#f59e0b');
      c.fillStyle = sand;
      c.fillRect(0, 438, VW, VH - 438);

      // Swaying palm trees on left/right postcard edges
      const sway = S.wind * 0.28 + Math.sin(S.t * 2.2) * 5;
      drawPalmTree(-6, 468, 1, sway);
      drawPalmTree(VW + 6, 468, -1, -sway);

      // Court sand boundary line
      c.strokeStyle = 'rgba(234, 88, 12, 0.55)';
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(22, FLOOR_Y + 4);
      c.lineTo(VW - 22, FLOOR_Y + 4);
      c.stroke();

      // Subtle wind ribbons in the sky
      if (Math.abs(S.wind) > 12) {
        c.save();
        c.strokeStyle = 'rgba(255, 255, 255, 0.34)';
        c.lineWidth = 2;
        const dir = S.wind > 0 ? 1 : -1;
        for (let i = 0; i < 4; i++) {
          const rx = ((S.t * S.wind * 2.4 + i * 260) % (VW + 160) + (VW + 160)) % (VW + 160) - 80;
          const ry = 145 + i * 48;
          c.beginPath();
          c.moveTo(rx, ry);
          c.quadraticCurveTo(rx + dir * 28, ry - 7, rx + dir * 56, ry);
          c.stroke();
        }
        c.restore();
      }
    }

    function drawNet() {
      const wb = S.netWobble;
      // Pole shadow
      c.fillStyle = 'rgba(120, 53, 15, 0.22)';
      c.beginPath();
      c.ellipse(NET_X, FLOOR_Y + 4, 22, 6, 0, 0, Math.PI * 2);
      c.fill();

      // Bamboo/wood net post
      c.fillStyle = '#92400e';
      c.fillRect(NET_X - 5, NET_TOP, 10, FLOOR_Y - NET_TOP + 6);
      // Mesh net
      c.strokeStyle = 'rgba(255, 251, 235, 0.85)';
      c.lineWidth = 1.6;
      for (let y = NET_TOP + 12; y < FLOOR_Y - 12; y += 16) {
        const bend = wb * Math.sin(((y - NET_TOP) / (FLOOR_Y - NET_TOP)) * Math.PI);
        c.beginPath();
        c.moveTo(NET_X - 8 + bend * 0.4, y);
        c.lineTo(NET_X + 8 + bend * 0.4, y);
        c.stroke();
      }
      // Top coral/cream tape
      c.fillStyle = PAL.cream;
      c.strokeStyle = PAL.ink;
      c.lineWidth = 2;
      c.beginPath();
      c.roundRect(NET_X - 9 + wb * 0.25, NET_TOP - 4, 18, 12, 4);
      c.fill();
      c.stroke();

      // Wind pennant flag on top of net pole
      const flagLen = clamp(S.wind * 0.55, -36, 36);
      c.fillStyle = PAL.coral;
      c.beginPath();
      c.moveTo(NET_X, NET_TOP - 4);
      c.lineTo(NET_X + flagLen + (flagLen >= 0 ? 10 : -10), NET_TOP - 11 + Math.sin(S.t * 9) * 3);
      c.lineTo(NET_X, NET_TOP - 18);
      c.closePath();
      c.fill();
    }

    function drawPlayer(p) {
      const keyPfx = p.idx === 0 ? 'p1' : 'p2';
      const vx = ctx.smoothNet ? ctx.smoothNet(keyPfx + 'x', p.x, 7.5, 200) : p.x;
      const vy = ctx.smoothNet ? ctx.smoothNet(keyPfx + 'y', p.y, 7.5, 200) : p.y;
      // Ground shadow
      const hFrac = clamp(1 - (FLOOR_Y - vy) / 260, 0.3, 1);
      c.fillStyle = `rgba(120, 53, 15, ${0.24 * hFrac})`;
      c.beginPath();
      c.ellipse(vx, FLOOR_Y + 4, 28 * hFrac, 7 * hFrac, 0, 0, Math.PI * 2);
      c.fill();

      c.save();
      c.translate(vx, vy);
      if (p.diveTimer > 0) {
        c.translate(p.diveDir * 10, -14);
        c.rotate(p.diveDir * 0.95);
      } else {
        c.scale(1 / p.squash, p.squash);
      }

      // Legs (running stride)
      const legSwing = p.grounded && Math.abs(p.vx) > 20 ? Math.sin(p.stride) * 10 : 0;
      c.strokeStyle = PAL.ink;
      c.lineWidth = 5;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(-8, -14);
      c.lineTo(-10 - legSwing, -2);
      c.moveTo(8, -14);
      c.lineTo(10 + legSwing, -2);
      c.stroke();

      // Stylized beach athlete torso/body (rounded watercolor bean)
      c.fillStyle = p.color;
      c.strokeStyle = PAL.ink;
      c.lineWidth = 2.6;
      c.beginPath();
      c.arc(0, -30, PLAYER_R - 2, Math.PI, 0);
      c.lineTo(PLAYER_R - 2, -13);
      c.quadraticCurveTo(0, -6, -(PLAYER_R - 2), -13);
      c.closePath();
      c.fill();
      c.stroke();

      // Headband / tropical stripe
      c.fillStyle = PAL.cream;
      c.fillRect(-PLAYER_R + 4, -40, (PLAYER_R - 4) * 2, 7);

      // Eyes tracking the volleyball
      const b = S.ball;
      const ang = Math.atan2(b.y - (vy - 34), b.x - vx);
      const ex = p.idx === 0 ? 10 : -10;
      c.fillStyle = '#ffffff';
      c.beginPath();
      c.arc(ex, -30, 7, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = PAL.ink;
      c.lineWidth = 1.8;
      c.stroke();
      c.fillStyle = PAL.ink;
      c.beginPath();
      c.arc(ex + Math.cos(ang) * 2.8, -30 + Math.sin(ang) * 2.8, 3.2, 0, Math.PI * 2);
      c.fill();

      // Spike / Bump arm swing visual arc
      if (p.spikeTimer > 0) {
        c.strokeStyle = '#fde047';
        c.lineWidth = 5;
        c.beginPath();
        const dir = p.idx === 0 ? 1 : -1;
        c.arc(dir * 12, -36, 36, dir > 0 ? -1.4 : Math.PI + 0.1, dir > 0 ? 0.3 : Math.PI + 1.5);
        c.stroke();
      } else if (p.bumpTimer > 0) {
        c.strokeStyle = PAL.cream;
        c.lineWidth = 4;
        c.beginPath();
        c.arc(0, -34, 34, Math.PI * 1.15, Math.PI * 1.85);
        c.stroke();
      }
      c.restore();

      // Touch counter pips above active player's side
      const tCount = S.touches[p.idx];
      if (S.phase === 'play' && tCount > 0) {
        for (let i = 0; i < 3; i++) {
          c.fillStyle = i < tCount ? (tCount === 3 ? PAL.coral : '#fde047') : 'rgba(255,255,255,0.4)';
          c.beginPath();
          c.arc(vx - 14 + i * 14, vy - 74, 4.5, 0, Math.PI * 2);
          c.fill();
        }
      }
    }

    function drawBall() {
      const b = S.ball;
      const bx = ctx.smoothNet ? ctx.smoothNet('ball_x', b.x, 13.5, 220) : b.x;
      const by = ctx.smoothNet ? ctx.smoothNet('ball_y', b.y, 13.5, 220) : b.y;
      // Ball shadow on sand
      const hFrac = clamp(1 - (FLOOR_Y - by) / 460, 0.2, 1);
      c.fillStyle = `rgba(120, 53, 15, ${0.26 * hFrac})`;
      c.beginPath();
      c.ellipse(bx, FLOOR_Y + 4, BALL_R * hFrac, 6 * hFrac, 0, 0, Math.PI * 2);
      c.fill();

      // Motion trail
      for (const tr of S.trail) {
        const a = (tr.life / 0.24) * (tr.spiked ? 0.55 : 0.22);
        c.fillStyle = tr.spiked ? `rgba(234, 88, 12, ${a})` : `rgba(255, 251, 235, ${a})`;
        c.beginPath();
        c.arc(tr.x, tr.y, BALL_R * (tr.life / 0.24) * 0.85, 0, Math.PI * 2);
        c.fill();
      }

      c.save();
      c.translate(bx, by);
      c.rotate(b.rot);

      // Classic 3-color beach volleyball panels
      c.fillStyle = PAL.cream;
      c.beginPath();
      c.arc(0, 0, BALL_R, 0, Math.PI * 2);
      c.fill();

      c.save();
      c.beginPath();
      c.arc(0, 0, BALL_R, 0, Math.PI * 2);
      c.clip();
      c.fillStyle = PAL.p1;
      c.beginPath();
      c.arc(-BALL_R * 0.65, -BALL_R * 0.4, BALL_R * 0.95, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = PAL.p2;
      c.beginPath();
      c.arc(BALL_R * 0.72, BALL_R * 0.45, BALL_R * 0.92, 0, Math.PI * 2);
      c.fill();
      // Seam arcs
      c.strokeStyle = PAL.ink;
      c.lineWidth = 1.8;
      c.beginPath();
      c.arc(-BALL_R * 0.5, 0, BALL_R, -1.1, 1.1);
      c.stroke();
      c.beginPath();
      c.arc(BALL_R * 0.5, 0, BALL_R, Math.PI - 1.1, Math.PI + 1.1);
      c.stroke();
      c.restore();

      c.strokeStyle = PAL.ink;
      c.lineWidth = 2.4;
      c.beginPath();
      c.arc(0, 0, BALL_R, 0, Math.PI * 2);
      c.stroke();
      c.restore();
    }

    function drawScoreboardAndUI() {
      // Wooden beach scoreboard at top center
      c.save();
      c.fillStyle = 'rgba(255, 251, 235, 0.92)';
      c.strokeStyle = PAL.ink;
      c.lineWidth = 2.5;
      c.beginPath();
      c.roundRect(VW / 2 - 142, 16, 284, 54, 14);
      c.fill();
      c.stroke();

      c.font = '900 26px system-ui, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = PAL.p1;
      c.fillText(`P1  ${S.scores[0]}`, VW / 2 - 74, 43);
      c.fillStyle = PAL.ink;
      c.font = '800 18px system-ui, sans-serif';
      c.fillText('VS', VW / 2, 43);
      c.fillStyle = PAL.p2;
      c.font = '900 26px system-ui, sans-serif';
      c.fillText(`${S.scores[1]}  P2`, VW / 2 + 74, 43);

      // Wind pill below scoreboard
      const wStr = Math.abs(S.wind) < 10 ? '海风: 温和' : S.wind > 0 ? `海风 → ${(S.wind / 18).toFixed(1)}` : `海风 ← ${(-S.wind / 18).toFixed(1)}`;
      c.fillStyle = 'rgba(2, 132, 199, 0.84)';
      c.beginPath();
      c.roundRect(VW / 2 - 64, 76, 128, 22, 11);
      c.fill();
      c.fillStyle = PAL.cream;
      c.font = '700 12px system-ui, sans-serif';
      c.fillText(wStr, VW / 2, 87);

      // Bottom control legend
      c.fillStyle = 'rgba(30, 58, 95, 0.72)';
      c.font = '700 13px system-ui, sans-serif';
      c.textAlign = 'left';
      c.fillText('P1: A/D 走 · W 跳 · F 扣杀/救球', 24, VH - 18);
      c.textAlign = 'right';
      c.fillText('P2: J/L 走 · I 跳 · O/回车 扣杀/救球', VW - 24, VH - 18);

      // Serve prompt
      if (S.phase === 'serve') {
        const sp = S.players[S.server];
        c.textAlign = 'center';
        c.fillStyle = PAL.ink;
        c.font = '800 16px system-ui, sans-serif';
        c.fillText(S.server === 0 ? '按 F / W 发球!' : '按 O/回车 / I 发球!', sp.x, sp.y - 165);
      }

      // Banner
      if (S.bannerTimer > 0 && S.phase !== 'matchEnd') {
        const a = clamp(S.bannerTimer * 1.4, 0, 1);
        c.globalAlpha = a;
        c.fillStyle = 'rgba(30, 58, 95, 0.85)';
        c.beginPath();
        c.roundRect(VW / 2 - 170, 138, 340, 68, 16);
        c.fill();
        c.textAlign = 'center';
        c.fillStyle = '#fde047';
        c.font = '900 28px system-ui, sans-serif';
        c.fillText(S.banner, VW / 2, 164);
        c.fillStyle = PAL.cream;
        c.font = '700 14px system-ui, sans-serif';
        c.fillText(S.bannerSub, VW / 2, 190);
      }
      c.restore();
    }

    function drawMatchEnd(scale, offX, offY) {
      c.save();
      c.fillStyle = 'rgba(15, 23, 42, 0.56)';
      c.fillRect(0, 0, W, H);
      const cw = Math.min(430, W * 0.86);
      const ch = 250;
      const cx = (W - cw) / 2;
      const cy = (H - ch) / 2;

      c.fillStyle = PAL.cream;
      c.strokeStyle = PAL.ink;
      c.lineWidth = 4;
      c.beginPath();
      c.roundRect(cx, cy, cw, ch, 20);
      c.fill();
      c.stroke();

      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = S.winner === 0 ? PAL.p1 : PAL.p2;
      c.font = '900 32px system-ui, sans-serif';
      c.fillText(S.winner === 0 ? 'P1 珊瑚橙 夺冠!' : 'P2 海浪蓝 夺冠!', W / 2, cy + 56);

      c.fillStyle = PAL.ink;
      c.font = '800 24px system-ui, sans-serif';
      c.fillText(`${S.scores[0]}  :  ${S.scores[1]}`, W / 2, cy + 104);
      c.font = '600 14px system-ui, sans-serif';
      c.fillText(`最长连击回合: ${S.maxRally} 拍`, W / 2, cy + 136);

      const bw = 200, bh = 46;
      const bx = W / 2 - bw / 2, by = cy + 168;
      rematchBox = { x: bx, y: by, w: bw, h: bh };
      c.fillStyle = PAL.p1;
      c.beginPath();
      c.roundRect(bx, by, bw, bh, 12);
      c.fill();
      c.fillStyle = '#ffffff';
      c.font = '800 18px system-ui, sans-serif';
      c.fillText('再来一局 (空格/O)', W / 2, by + bh / 2);
      c.restore();
    }

    function render() {
      c.save();
      c.fillStyle = PAL.skyTop;
      c.fillRect(0, 0, W, H);

      const scale = Math.min(W / VW, H / VH);
      const offX = (W - VW * scale) / 2;
      const offY = (H - VH * scale) / 2;
      const sx = S.shake > 0 ? (Math.random() - 0.5) * S.shake : 0;
      const sy = S.shake > 0 ? (Math.random() - 0.5) * S.shake : 0;

      // Extend top/bottom backdrop so letterbox edges match postcard vibe
      const bgFill = c.createLinearGradient(0, 0, 0, H);
      bgFill.addColorStop(0, PAL.skyTop);
      bgFill.addColorStop(0.7, PAL.sand);
      bgFill.addColorStop(1, '#f59e0b');
      c.fillStyle = bgFill;
      c.fillRect(0, 0, W, H);

      c.save();
      c.translate(offX + sx, offY + sy);
      c.scale(scale, scale);

      drawBackground();
      drawNet();
      for (const p of S.players) drawPlayer(p);
      drawBall();

      // Particles
      for (const pt of S.particles) {
        c.globalAlpha = clamp(pt.life / pt.maxLife, 0, 1);
        c.fillStyle = pt.color;
        c.beginPath();
        c.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
        c.fill();
      }
      c.globalAlpha = 1;

      // Floating callouts
      for (const pop of S.popups) {
        c.save();
        c.globalAlpha = clamp(pop.life / pop.maxLife, 0, 1);
        c.font = `900 ${Math.round(20 * pop.scale)}px system-ui, sans-serif`;
        c.textAlign = 'center';
        c.lineWidth = 4;
        c.strokeStyle = PAL.ink;
        c.strokeText(pop.text, pop.x, pop.y);
        c.fillStyle = pop.color;
        c.fillText(pop.text, pop.x, pop.y);
        c.restore();
      }

      drawScoreboardAndUI();

      // Watercolor paper grain & vintage postcard inner frame
      if (paperPat) {
        c.fillStyle = paperPat;
        c.fillRect(0, 0, VW, VH);
      }
      c.strokeStyle = 'rgba(255, 251, 235, 0.72)';
      c.lineWidth = 8;
      c.strokeRect(4, 4, VW - 8, VH - 8);
      c.restore();

      if (S.phase === 'matchEnd') drawMatchEnd(scale, offX, offY);
      c.restore();
    }

    buildPaperPattern();
    resetMatch();
    ctx.raf((dt) => {
      update(dt);
      render();
    });

    return {
      destroy() {
        keys.clear();
      },
      restart() {
        keys.clear();
        resetMatch();
      },
    };
  },
};
