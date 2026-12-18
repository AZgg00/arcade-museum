// p001 - 双人西部正午拔枪 (2P High Noon Quick-Draw)
// Visual Style: 泛黄西部通缉海报 (Vintage Western Wanted Poster & Woodcut Print)
// Palette: ['#ead7b7', '#9a3412', '#291d14']

export default {
  id: 'p001',
  mount(container, ctx) {
    const { clamp, lerp, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w, H = view.h;

    const PAL = {
      paper: '#ead7b7',
      paperDark: '#d6ba8c',
      rust: '#9a3412',
      rustBright: '#c2410c',
      ink: '#291d14',
      inkSoft: '#57402e',
      p1: '#9a3412',     // P1 荒野警长 (Rust Crimson)
      p2: '#1e3a5f',     // P2 赏金猎手 (Deep Western Indigo)
      gold: '#b45309',
      cream: '#fbf3e0',
    };

    const WINS_NEEDED = 3; // BO5 (五局三胜)
    const heldKeys = new Set();

    let state = null;
    let particles = [];
    let bulletTrail = null;
    let flyingHat = null;
    let fakeouts = [];
    let rematchBtnRect = { x: 0, y: 0, w: 0, h: 0 };

    function resetMatch() {
      particles = [];
      bulletTrail = null;
      flyingHat = null;
      fakeouts = [];
      state = {
        phase: 'intro', // 'intro' | 'standoff' | 'draw' | 'result' | 'matchover'
        round: 1,
        p1: { name: 'P1 荒野警长', score: 0, bestRt: null, rts: [], falseStarts: 0, pose: 'ready', recoil: 0, lateMs: null },
        p2: { name: 'P2 赏金猎手', score: 0, bestRt: null, rts: [], falseStarts: 0, pose: 'ready', recoil: 0, lateMs: null },
        timer: 0.95,
        standoffTotal: 2.8,
        standoffElapsed: 0,
        drawAt: 0,
        pendingShot: null, // { player: 1|2, at: number, rt: number }
        resultTitle: '',
        resultSub: '',
        resultColor: PAL.rust,
        winner: 0, // 1 or 2 for matchover
        lastWasTie: false,
        shake: 0,
        flash: 0,
        nextFakeoutAt: 1.0,
        fakeoutsLeft: 0,
      };
      ctx.reportState('playing');
      ctx.reportScore(0);
      updateHud();
    }

    function startNextRound() {
      if (!state.lastWasTie) state.round += 1;
      state.lastWasTie = false;
      bulletTrail = null;
      flyingHat = null;
      fakeouts = [];
      state.p1.pose = 'ready';
      state.p2.pose = 'ready';
      state.p1.lateMs = null;
      state.p2.lateMs = null;
      state.pendingShot = null;
      state.phase = 'intro';
      state.timer = 0.85;
      updateHud();
    }

    function enterStandoff() {
      state.phase = 'standoff';
      const dur = 2.0 + Math.random() * 2.9;
      state.standoffTotal = dur;
      state.standoffElapsed = 0;
      state.fakeoutsLeft = dur > 2.6 ? (Math.random() < 0.7 ? 2 : 1) : (Math.random() < 0.55 ? 1 : 0);
      state.nextFakeoutAt = 0.75 + Math.random() * 0.9;
      ctx.audio.sfx('drum', 'wood');
    }

    function updateHud() {
      if (!state) return;
      ctx.setHudInfo(`P1 ${state.p1.score} : ${state.p2.score} P2 · 第${state.round}局 (五局三胜)`);
    }

    function spawnDustAndSparks(x, y, count, color, isSmoke = false) {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = isSmoke ? 30 + Math.random() * 90 : 120 + Math.random() * 340;
        particles.push({
          x, y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - (isSmoke ? 45 : 60),
          life: (isSmoke ? 0.65 : 0.35) + Math.random() * 0.35,
          maxLife: isSmoke ? 1.0 : 0.7,
          r: isSmoke ? 8 + Math.random() * 14 : 2 + Math.random() * 3,
          color,
          isSmoke,
        });
      }
    }

    function launchHat(player) {
      const hx = player === 1 ? W * 0.22 : W * 0.78;
      const hy = H * 0.56;
      flyingHat = {
        x: hx,
        y: hy,
        vx: (player === 1 ? -1 : 1) * (120 + Math.random() * 70),
        vy: -380,
        rot: 0,
        vrot: (player === 1 ? -1 : 1) * 9.5,
        color: player === 1 ? PAL.p1 : PAL.p2,
      };
    }

    function spawnFakeout() {
      const kind = Math.random() < 0.52 ? 'tumbleweed' : 'eagle';
      if (kind === 'tumbleweed') {
        const dir = Math.random() < 0.5 ? 1 : -1;
        fakeouts.push({
          kind: 'tumbleweed',
          x: dir > 0 ? -36 : W + 36,
          y: H * 0.74,
          vx: dir * (165 + Math.random() * 85),
          rot: 0,
          bounce: 0,
          label: '风滚草掠过…',
        });
        ctx.audio.sfx('click', 'paper');
      } else {
        const dir = Math.random() < 0.5 ? 1 : -1;
        fakeouts.push({
          kind: 'eagle',
          x: dir > 0 ? -50 : W + 50,
          y: H * 0.25 + Math.random() * 35,
          vx: dir * (280 + Math.random() * 90),
          flap: 0,
          label: '雄鹰掠日…',
        });
        // Hawk cry whistle (deliberately different from the church bell DRAW!)
        ctx.audio.playTone(1380, 0.26, 'sine', 0.16, 720);
      }
    }

    function triggerDrawSignal() {
      state.phase = 'draw';
      state.drawAt = performance.now();
      state.flash = 0.25;
      state.shake = 7;
      // Loud iconic High Noon church bell + whip crack
      ctx.audio.sfx('bell', 'default');
      ctx.audio.sfx('rim', 'wood');
    }

    function finalizeRound(winnerNum, title, sub, color) {
      state.phase = 'result';
      state.timer = 2.05;
      state.resultTitle = title;
      state.resultSub = sub;
      state.resultColor = color;

      if (winnerNum === 1) state.p1.score += 1;
      if (winnerNum === 2) state.p2.score += 1;
      state.lastWasTie = winnerNum === 0;

      ctx.reportScore(Math.max(state.p1.score, state.p2.score));
      updateHud();

      if (state.p1.score >= WINS_NEEDED || state.p2.score >= WINS_NEEDED) {
        state.winner = state.p1.score >= WINS_NEEDED ? 1 : 2;
        state.timer = 1.6;
      }
    }

    function triggerFalseStart(offender) {
      const victim = offender === 1 ? 2 : 1;
      const offObj = offender === 1 ? state.p1 : state.p2;
      const vicObj = victim === 1 ? state.p1 : state.p2;
      offObj.falseStarts += 1;
      offObj.pose = 'misfire';
      vicObj.pose = 'smug';
      state.shake = 16;
      ctx.audio.sfx('explosion', 'default');
      ctx.audio.sfx('error', 'wood');

      const ox = offender === 1 ? W * 0.22 : W * 0.78;
      spawnDustAndSparks(ox, H * 0.62, 22, PAL.ink, true);
      spawnDustAndSparks(ox, H * 0.62, 16, PAL.rustBright, false);
      launchHat(offender);

      finalizeRound(
        victim,
        `P${offender} 抢跑自爆!`,
        `未见信号先扣扳机 · P${victim} 自动得 1 分`,
        victim === 1 ? PAL.p1 : PAL.p2
      );
    }

    function resolvePendingShot() {
      const ps = state.pendingShot;
      if (!ps) return;
      state.pendingShot = null;
      const wNum = ps.player;
      const lNum = wNum === 1 ? 2 : 1;
      const winObj = wNum === 1 ? state.p1 : state.p2;
      const loseObj = lNum === 1 ? state.p1 : state.p2;

      winObj.rts.push(ps.rt);
      if (winObj.bestRt === null || ps.rt < winObj.bestRt) winObj.bestRt = ps.rt;
      winObj.pose = 'fired';
      winObj.recoil = 18;
      loseObj.pose = 'hit';

      const sx = wNum === 1 ? W * 0.27 : W * 0.73;
      const tx = lNum === 1 ? W * 0.22 : W * 0.78;
      const sy = H * 0.62;
      bulletTrail = { x1: sx, y1: sy, x2: tx, y2: sy - 14, life: 0.45, maxLife: 0.45, color: wNum === 1 ? PAL.p1 : PAL.p2 };

      spawnDustAndSparks(sx, sy, 14, PAL.rustBright, false);
      spawnDustAndSparks(sx, sy, 10, '#6b5b4b', true);
      spawnDustAndSparks(tx, sy - 14, 18, PAL.ink, false);
      launchHat(lNum);

      state.shake = 14;
      state.flash = 0.2;
      ctx.audio.playNoise(0.14, 0.44, 240, 3200);
      ctx.audio.playTone(170, 0.16, 'sawtooth', 0.34, 48);
      ctx.audio.sfx('score', 'wood');

      const speedTag = ps.rt <= 185 ? '闪电神枪!' : (ps.rt <= 260 ? '快枪手!' : '拔枪胜出!');
      finalizeRound(
        wNum,
        `P${wNum} ${ps.rt} ms · ${speedTag}`,
        `${winObj.name} 先发制人！`,
        wNum === 1 ? PAL.p1 : PAL.p2
      );
    }

    function handlePlayerTrigger(player) {
      if (!state) return;
      if (state.phase === 'matchover') return;

      const now = performance.now();

      if (state.phase === 'standoff') {
        // Ignore ultra-early accidental press in first 120ms after standoff starts
        if (state.standoffElapsed < 0.12) return;
        triggerFalseStart(player);
        return;
      }

      if (state.phase === 'draw') {
        const rt = Math.max(1, Math.round(now - state.drawAt));
        if (!state.pendingShot) {
          state.pendingShot = { player, at: now, rt };
        } else if (state.pendingShot.player !== player) {
          const diff = Math.abs(now - state.pendingShot.at);
          if (diff <= 18) {
            // Simultaneous Clash Draw!
            state.pendingShot = null;
            state.p1.pose = 'fired';
            state.p2.pose = 'fired';
            state.shake = 18;
            state.flash = 0.3;
            ctx.audio.sfx('bell', 'default');
            ctx.audio.sfx('explosion', 'default');
            spawnDustAndSparks(W * 0.5, H * 0.61, 36, PAL.rustBright, false);
            spawnDustAndSparks(W * 0.5, H * 0.61, 14, PAL.cream, false);
            finalizeRound(0, `双枪对轰! 弹头相撞!`, `双方相差仅 ${Math.round(diff)} ms · 本局重赛`, PAL.gold);
          } else {
            // Slower player fired just after pending window, resolve winner immediately & show delta
            const loser = player === 1 ? state.p1 : state.p2;
            loser.lateMs = Math.round(diff);
            resolvePendingShot();
          }
        }
        return;
      }

      // Record second player's late reaction time during early result display for fun bragging rights
      if (state.phase === 'result' && state.drawAt > 0) {
        const pObj = player === 1 ? state.p1 : state.p2;
        if (pObj.pose === 'hit' && pObj.lateMs === null) {
          const late = Math.round(now - state.drawAt);
          if (late < 1200) {
            pObj.lateMs = late;
            state.resultSub = `P${player} 反应 ${late} ms（惜败慢了一拍）`;
          }
        }
      }
    }

    function update(dt) {
      if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 42);
      if (state.flash > 0) state.flash = Math.max(0, state.flash - dt);
      state.p1.recoil = lerp(state.p1.recoil, 0, Math.min(1, dt * 10));
      state.p2.recoil = lerp(state.p2.recoil, 0, Math.min(1, dt * 10));

      // Particles
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (!p.isSmoke) p.vy += 420 * dt;
        else p.r += dt * 14;
        p.life -= dt;
        if (p.life <= 0) particles.splice(i, 1);
      }
      if (bulletTrail) {
        bulletTrail.life -= dt;
        if (bulletTrail.life <= 0) bulletTrail = null;
      }
      if (flyingHat) {
        flyingHat.x += flyingHat.vx * dt;
        flyingHat.y += flyingHat.vy * dt;
        flyingHat.vy += 760 * dt;
        flyingHat.rot += flyingHat.vrot * dt;
        if (flyingHat.y > H + 60) flyingHat = null;
      }

      // Fakeout props movement
      for (let i = fakeouts.length - 1; i >= 0; i--) {
        const f = fakeouts[i];
        f.x += f.vx * dt;
        if (f.kind === 'tumbleweed') {
          f.rot += (f.vx > 0 ? 1 : -1) * dt * 6.5;
          f.bounce += dt * 9;
        } else {
          f.flap += dt * 12;
        }
        if (f.x < -90 || f.x > W + 90) fakeouts.splice(i, 1);
      }

      // Phase state machine
      if (state.phase === 'intro') {
        state.timer -= dt;
        if (state.timer <= 0) enterStandoff();
      } else if (state.phase === 'standoff') {
        state.standoffElapsed += dt;
        if (state.fakeoutsLeft > 0 && state.standoffElapsed >= state.nextFakeoutAt && state.standoffTotal - state.standoffElapsed > 0.65) {
          spawnFakeout();
          state.fakeoutsLeft -= 1;
          state.nextFakeoutAt = state.standoffElapsed + 0.85 + Math.random() * 0.8;
        }
        if (state.standoffElapsed >= state.standoffTotal) {
          triggerDrawSignal();
        }
      } else if (state.phase === 'draw') {
        if (state.pendingShot && performance.now() - state.pendingShot.at >= 20) {
          resolvePendingShot();
        }
      } else if (state.phase === 'result') {
        state.timer -= dt;
        if (state.timer <= 0) {
          if (state.winner) {
            state.phase = 'matchover';
            ctx.reportState('won');
            ctx.audio.sfx('win', 'wood');
          } else {
            startNextRound();
          }
        }
      }
    }

    function drawPosterFrame() {
      ctx.styles.drawParchment(c, W, H);

      // Sunburst vintage print lines behind noon sun
      const sunX = W * 0.5;
      const sunY = H * 0.44;
      c.save();
      c.translate(sunX, sunY);
      const rayCount = 24;
      const rayCol = state.phase === 'draw' ? 'rgba(154, 52, 18, 0.18)' : 'rgba(154, 52, 18, 0.06)';
      c.fillStyle = rayCol;
      for (let i = 0; i < rayCount; i++) {
        const a0 = (i / rayCount) * Math.PI * 2;
        const a1 = a0 + Math.PI / rayCount * 0.55;
        c.beginPath();
        c.moveTo(0, 0);
        c.lineTo(Math.cos(a0) * W, Math.sin(a0) * W);
        c.lineTo(Math.cos(a1) * W, Math.sin(a1) * W);
        c.closePath();
        c.fill();
      }
      c.restore();

      // Blazing Western Noon Sun (clock dial creeping to 12:00!)
      const sunR = Math.min(W, H) * 0.13;
      c.save();
      c.fillStyle = state.phase === 'draw' ? PAL.rust : '#d97706';
      c.globalAlpha = state.phase === 'draw' ? 0.92 : 0.34;
      c.beginPath();
      c.arc(sunX, sunY, sunR, 0, Math.PI * 2);
      c.fill();
      c.globalAlpha = 1;

      // Subtle clock markings on noon sun during standoff
      if (state.phase === 'standoff' || state.phase === 'intro') {
        c.strokeStyle = 'rgba(41, 29, 20, 0.32)';
        c.lineWidth = 2;
        c.beginPath();
        c.arc(sunX, sunY, sunR * 0.88, 0, Math.PI * 2);
        c.stroke();
        const prog = state.phase === 'standoff' ? clamp(state.standoffElapsed / state.standoffTotal, 0, 0.96) : 0;
        const minAngle = -Math.PI / 2 - (1 - prog) * 1.1;
        c.strokeStyle = PAL.ink;
        c.lineWidth = 3;
        c.beginPath();
        c.moveTo(sunX, sunY);
        c.lineTo(sunX, sunY - sunR * 0.48); // hour hand at 12
        c.moveTo(sunX, sunY);
        c.lineTo(sunX + Math.cos(minAngle) * sunR * 0.72, sunY + Math.sin(minAngle) * sunR * 0.72);
        c.stroke();
      }
      c.restore();

      // Desert canyon mesas & western town silhouette
      const gy = H * 0.75;
      c.fillStyle = 'rgba(154, 52, 18, 0.22)';
      c.beginPath();
      c.moveTo(0, gy);
      c.lineTo(W * 0.08, gy - 54);
      c.lineTo(W * 0.22, gy - 54);
      c.lineTo(W * 0.28, gy - 16);
      c.lineTo(W * 0.68, gy - 16);
      c.lineTo(W * 0.75, gy - 62);
      c.lineTo(W * 0.90, gy - 62);
      c.lineTo(W, gy - 18);
      c.lineTo(W, gy);
      c.closePath();
      c.fill();

      // Saguaro cactus silhouettes
      c.fillStyle = 'rgba(41, 29, 20, 0.38)';
      const drawCactus = (cx, cy, s) => {
        c.fillRect(cx - 4 * s, cy - 42 * s, 8 * s, 42 * s);
        c.fillRect(cx - 16 * s, cy - 30 * s, 12 * s, 6 * s);
        c.fillRect(cx - 16 * s, cy - 44 * s, 6 * s, 18 * s);
        c.fillRect(cx + 4 * s, cy - 24 * s, 12 * s, 6 * s);
        c.fillRect(cx + 10 * s, cy - 38 * s, 6 * s, 18 * s);
      };
      drawCactus(W * 0.41, gy, 0.9);
      drawCactus(W * 0.59, gy, 0.75);

      // Dusty ground with horizontal woodcut hatch lines
      c.fillStyle = '#d4b483';
      c.fillRect(0, gy, W, H - gy);
      c.strokeStyle = PAL.ink;
      c.lineWidth = 2.5;
      c.beginPath();
      c.moveTo(14, gy);
      c.lineTo(W - 14, gy);
      c.stroke();

      c.strokeStyle = 'rgba(41, 29, 20, 0.14)';
      c.lineWidth = 1;
      for (let y = gy + 12; y < H - 14; y += 10) {
        c.beginPath();
        c.moveTo(20, y);
        c.lineTo(W - 20, y);
        c.stroke();
      }

      // Vintage Wanted Poster double ornamental border
      c.save();
      c.strokeStyle = PAL.ink;
      c.lineWidth = 3;
      c.strokeRect(10, 10, W - 20, H - 20);
      c.lineWidth = 1.2;
      c.strokeRect(16, 16, W - 32, H - 32);
      // Corner stars
      c.fillStyle = PAL.rust;
      c.font = 'bold 14px serif';
      c.textAlign = 'center';
      c.fillText('★', 24, 30);
      c.fillText('★', W - 24, 30);
      c.fillText('★', 24, H - 20);
      c.fillText('★', W - 24, H - 20);
      c.restore();
    }

    function drawCowboy(player, x, y, obj) {
      const dir = player === 1 ? 1 : -1;
      const accent = player === 1 ? PAL.p1 : PAL.p2;
      c.save();
      c.translate(x - dir * obj.recoil, y);
      c.scale(dir, 1);

      // Ground shadow
      c.fillStyle = 'rgba(41, 29, 20, 0.28)';
      c.beginPath();
      c.ellipse(0, 62, 34, 9, 0, 0, Math.PI * 2);
      c.fill();

      // Tilt back if hit or misfired
      if (obj.pose === 'hit' || obj.pose === 'misfire') {
        c.rotate(-0.28);
      }

      // Boots & legs
      c.fillStyle = PAL.ink;
      c.fillRect(-16, 18, 12, 42);
      c.fillRect(5, 18, 12, 42);

      // Poncho / duster coat
      c.fillStyle = accent;
      c.strokeStyle = PAL.ink;
      c.lineWidth = 2.4;
      c.beginPath();
      c.moveTo(-22, -24);
      c.lineTo(20, -24);
      c.lineTo(28, 26);
      c.lineTo(-26, 26);
      c.closePath();
      c.fill();
      c.stroke();

      // Sheriff Star (P1) or Bandolier Sash (P2)
      if (player === 1) {
        c.fillStyle = '#fde047';
        c.font = 'bold 14px serif';
        c.textAlign = 'center';
        c.fillText('★', 7, -4);
      } else {
        c.strokeStyle = '#ead7b7';
        c.lineWidth = 3.5;
        c.beginPath();
        c.moveTo(-14, -22);
        c.lineTo(14, 18);
        c.stroke();
      }

      // Head
      c.fillStyle = '#e7c79e';
      c.strokeStyle = PAL.ink;
      c.lineWidth = 2.2;
      c.beginPath();
      c.arc(0, -38, 13, 0, Math.PI * 2);
      c.fill();
      c.stroke();

      // Bandana mask
      c.fillStyle = accent;
      c.beginPath();
      c.moveTo(-10, -34);
      c.lineTo(13, -34);
      c.lineTo(4, -21);
      c.closePath();
      c.fill();

      // Cowboy Hat (unless knocked off!)
      const hatGone = obj.pose === 'hit' || obj.pose === 'misfire';
      if (!hatGone) {
        c.fillStyle = PAL.ink;
        c.beginPath();
        c.ellipse(0, -48, 28, 6, 0, 0, Math.PI * 2);
        c.fill();
        c.beginPath();
        c.roundRect(-14, -66, 28, 20, 5);
        c.fill();
        c.fillStyle = accent;
        c.fillRect(-14, -52, 28, 4);
      }

      // Arm & Revolver
      c.strokeStyle = PAL.ink;
      c.lineWidth = 5;
      c.lineCap = 'round';
      if (obj.pose === 'fired') {
        // Extended quick-draw revolver!
        c.beginPath();
        c.moveTo(10, -12);
        c.lineTo(46, -12);
        c.stroke();
        c.fillStyle = PAL.ink;
        c.fillRect(42, -18, 24, 7);
        c.fillRect(42, -12, 7, 11);
      } else if (obj.pose === 'misfire') {
        // Smoking bent barrel
        c.beginPath();
        c.moveTo(8, -10);
        c.lineTo(24, 16);
        c.stroke();
      } else {
        // Tense hand hovering right above holster
        const twitch = state.phase === 'standoff' ? Math.sin(performance.now() * 0.025 + player) * 2 : 0;
        c.beginPath();
        c.moveTo(8, -14);
        c.lineTo(18, 6 + twitch);
        c.stroke();
      }

      c.restore();
    }

    function drawFakeouts() {
      for (const f of fakeouts) {
        c.save();
        if (f.kind === 'tumbleweed') {
          const bounceY = Math.abs(Math.sin(f.bounce)) * 24;
          c.translate(f.x, f.y - bounceY);
          c.rotate(f.rot);
          c.strokeStyle = '#6b4423';
          c.lineWidth = 2.2;
          for (let i = 0; i < 6; i++) {
            c.beginPath();
            c.ellipse(0, 0, 22, 11, (i * Math.PI) / 6, 0, Math.PI * 2);
            c.stroke();
          }
        } else {
          // Swooping Western Eagle
          c.translate(f.x, f.y);
          const wingY = Math.sin(f.flap) * 18;
          c.strokeStyle = PAL.ink;
          c.lineWidth = 4;
          c.lineCap = 'round';
          c.beginPath();
          c.moveTo(-34, wingY);
          c.quadraticCurveTo(-16, -14, 0, 0);
          c.quadraticCurveTo(16, -14, 34, wingY);
          c.stroke();
        }
        c.restore();
      }
    }

    function drawScoreboardAndBadges() {
      // Top Wanted Poster Banner Title & BO5 Chambers
      const midX = W * 0.5;

      c.save();
      c.textAlign = 'center';
      c.fillStyle = PAL.ink;
      c.font = 'bold 19px "Georgia", "Songti SC", serif';
      c.fillText('— HIGH NOON · 正午拔枪 —', midX, 42);
      c.fillStyle = PAL.inkSoft;
      c.font = 'bold 12px "SF Mono", monospace';
      c.fillText(`第 ${state.round} 局 · 五局三胜`, midX, 60);

      // P1 Score Card (Left)
      const drawPlayerBoard = (x, align, obj, accent, keyLabel) => {
        c.save();
        c.textAlign = align;
        c.fillStyle = accent;
        c.font = 'bold 16px "Georgia", "Songti SC", serif';
        c.fillText(obj.name, x, 42);

        // 3 Revolver bullet chambers for BO5
        for (let i = 0; i < WINS_NEEDED; i++) {
          const bx = align === 'left' ? x + 10 + i * 24 : x - 10 - i * 24;
          const by = 60;
          c.beginPath();
          c.arc(bx, by, 8, 0, Math.PI * 2);
          if (i < obj.score) {
            c.fillStyle = accent;
            c.fill();
          } else {
            c.fillStyle = 'rgba(41, 29, 20, 0.14)';
            c.fill();
          }
          c.strokeStyle = PAL.ink;
          c.lineWidth = 1.8;
          c.stroke();
        }

        // Big score number
        const nx = align === 'left' ? x + 98 : x - 98;
        c.fillStyle = PAL.ink;
        c.font = 'bold 28px "Georgia", serif';
        c.fillText(`${obj.score}`, nx, 64);
        c.restore();

        // Bottom Keycap Badge
        const kx = align === 'left' ? Math.max(92, W * 0.22) : Math.min(W - 92, W * 0.78);
        const ky = H - 56;
        const pressed = heldKeys.has(keyLabel);
        c.save();
        c.fillStyle = pressed ? accent : PAL.cream;
        c.strokeStyle = PAL.ink;
        c.lineWidth = 2.5;
        c.beginPath();
        c.roundRect(kx - 68, ky, 136, 36, 6);
        c.fill();
        c.stroke();
        c.fillStyle = pressed ? PAL.cream : PAL.ink;
        c.font = 'bold 14px "SF Mono", system-ui, sans-serif';
        c.textAlign = 'center';
        c.fillText(`${align === 'left' ? 'P1' : 'P2'} 按 [${keyLabel}] 拔枪`, kx, ky + 23);
        c.restore();
      };

      drawPlayerBoard(34, 'left', state.p1, PAL.p1, 'A');
      drawPlayerBoard(W - 34, 'right', state.p2, PAL.p2, 'L');
      c.restore();
    }

    function drawCenterSignal() {
      const cx = W * 0.5;
      const cy = H * 0.40;
      c.save();
      c.textAlign = 'center';

      if (state.phase === 'intro') {
        c.fillStyle = PAL.ink;
        c.font = 'bold 26px "Georgia", "Songti SC", serif';
        c.fillText(`第 ${state.round} 局 · 双手放枪套`, cx, cy);
        c.fillStyle = PAL.inkSoft;
        c.font = '14px system-ui, sans-serif';
        c.fillText('见红印「拔枪!」立即按 A / L · 切勿被风滚草与雄鹰骗抢跑!', cx, cy + 28);
      } else if (state.phase === 'standoff') {
        const pulse = 0.65 + Math.sin(performance.now() * 0.008) * 0.35;
        c.globalAlpha = pulse;
        c.fillStyle = PAL.ink;
        c.font = 'bold 24px "Georgia", "Songti SC", serif';
        c.fillText('屏 息 对 峙 …', cx, cy);
        c.globalAlpha = 0.78;
        c.fillStyle = PAL.rust;
        c.font = '13px system-ui, sans-serif';
        c.fillText('别动! 抢跑即自爆', cx, cy + 26);
      } else if (state.phase === 'draw') {
        // Bold Woodblock Crimson Stamp: 拔枪! DRAW!
        c.save();
        c.translate(cx, cy);
        c.rotate(-0.04);
        c.fillStyle = PAL.rust;
        c.strokeStyle = PAL.ink;
        c.lineWidth = 4;
        c.beginPath();
        c.roundRect(-132, -46, 264, 92, 10);
        c.fill();
        c.stroke();

        c.fillStyle = PAL.cream;
        c.font = 'bold 42px "Georgia", "Songti SC", serif';
        c.fillText('拔 枪 !', 0, 6);
        c.font = 'bold 16px "Georgia", serif';
        c.fillText('★ DRAW · FIRE NOW ★', 0, 32);
        c.restore();
      } else if (state.phase === 'result') {
        c.fillStyle = 'rgba(251, 243, 224, 0.92)';
        c.strokeStyle = state.resultColor;
        c.lineWidth = 3;
        c.beginPath();
        c.roundRect(cx - 170, cy - 38, 340, 82, 8);
        c.fill();
        c.stroke();

        c.fillStyle = state.resultColor;
        c.font = 'bold 24px "SF Mono", "Songti SC", sans-serif';
        c.fillText(state.resultTitle, cx, cy - 2);
        c.fillStyle = PAL.ink;
        c.font = 'bold 14px system-ui, sans-serif';
        c.fillText(state.resultSub, cx, cy + 26);
      }
      c.restore();
    }

    function drawMatchOver() {
      c.save();
      c.fillStyle = 'rgba(41, 29, 20, 0.76)';
      c.fillRect(0, 0, W, H);

      const cw = Math.min(430, W - 36);
      const ch = 300;
      const cx = (W - cw) / 2;
      const cy = (H - ch) / 2;

      // Wanted Poster Victory Card
      c.fillStyle = PAL.paper;
      c.strokeStyle = PAL.ink;
      c.lineWidth = 4;
      c.fillRect(cx, cy, cw, ch);
      c.strokeRect(cx, cy, cw, ch);
      c.lineWidth = 1.5;
      c.strokeRect(cx + 8, cy + 8, cw - 16, ch - 16);

      const winObj = state.winner === 1 ? state.p1 : state.p2;
      const winCol = state.winner === 1 ? PAL.p1 : PAL.p2;

      c.textAlign = 'center';
      c.fillStyle = PAL.ink;
      c.font = 'bold 14px "Georgia", serif';
      c.fillText('★ WANTED · 西部决斗终局 ★', W * 0.5, cy + 36);

      c.fillStyle = winCol;
      c.font = 'bold 30px "Georgia", "Songti SC", serif';
      c.fillText(`${winObj.name} 胜出!`, W * 0.5, cy + 82);

      c.fillStyle = PAL.ink;
      c.font = 'bold 32px "Georgia", serif';
      c.fillText(`P1  ${state.p1.score}  :  ${state.p2.score}  P2`, W * 0.5, cy + 128);

      // Per-player reaction stats
      c.font = '13px "SF Mono", monospace';
      c.fillStyle = PAL.p1;
      c.fillText(`P1 最快: ${state.p1.bestRt ?? '--'} ms · 抢跑: ${state.p1.falseStarts}`, W * 0.5, cy + 168);
      c.fillStyle = PAL.p2;
      c.fillText(`P2 最快: ${state.p2.bestRt ?? '--'} ms · 抢跑: ${state.p2.falseStarts}`, W * 0.5, cy + 194);

      // Rematch button
      const bw = 200;
      const bh = 44;
      const bx = W * 0.5 - bw / 2;
      const by = cy + 224;
      rematchBtnRect = { x: bx, y: by, w: bw, h: bh };
      c.fillStyle = PAL.rust;
      c.strokeStyle = PAL.ink;
      c.lineWidth = 2.5;
      c.beginPath();
      c.roundRect(bx, by, bw, bh, 6);
      c.fill();
      c.stroke();

      c.fillStyle = PAL.cream;
      c.font = 'bold 16px system-ui, sans-serif';
      c.fillText('再来一局 (空格 / 点击)', W * 0.5, by + 28);
      c.restore();
    }

    function render() {
      c.save();
      if (state.shake > 0) {
        c.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
      }

      drawPosterFrame();
      drawFakeouts();

      // Bullet streak
      if (bulletTrail) {
        const a = clamp(bulletTrail.life / bulletTrail.maxLife, 0, 1);
        c.save();
        c.globalAlpha = a;
        c.strokeStyle = PAL.cream;
        c.lineWidth = 6 * a;
        c.beginPath();
        c.moveTo(bulletTrail.x1, bulletTrail.y1);
        c.lineTo(bulletTrail.x2, bulletTrail.y2);
        c.stroke();
        c.strokeStyle = bulletTrail.color;
        c.lineWidth = 2.5 * a;
        c.stroke();
        c.restore();
      }

      // Draw P1 & P2 Gunslingers
      drawCowboy(1, W * 0.22, H * 0.67, state.p1);
      drawCowboy(2, W * 0.78, H * 0.67, state.p2);

      // Flying knocked-off hat
      if (flyingHat) {
        c.save();
        c.translate(flyingHat.x, flyingHat.y);
        c.rotate(flyingHat.rot);
        c.fillStyle = PAL.ink;
        c.beginPath();
        c.ellipse(0, 0, 26, 6, 0, 0, Math.PI * 2);
        c.fill();
        c.fillRect(-13, -16, 26, 16);
        c.fillStyle = flyingHat.color;
        c.fillRect(-13, -4, 26, 4);
        c.restore();
      }

      // Gunsmoke & spark particles
      for (const p of particles) {
        const a = clamp(p.life / p.maxLife, 0, 1);
        c.save();
        c.globalAlpha = p.isSmoke ? a * 0.55 : a;
        c.fillStyle = p.color;
        c.beginPath();
        c.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }

      if (state.flash > 0) {
        c.fillStyle = `rgba(251, 243, 224, ${clamp(state.flash * 1.6, 0, 0.42)})`;
        c.fillRect(0, 0, W, H);
      }

      c.restore();

      drawScoreboardAndBadges();
      drawCenterSignal();
      if (state.phase === 'matchover') drawMatchOver();
    }

    // Simultaneous 2P keyboard handling (IME/CapsLock-proof via e.code + e.key)
    function mapKeyToPlayer(e) {
      const k = (e.key || '').toLowerCase();
      if (e.code === 'KeyA' || k === 'a') return { player: 1, tag: 'A' };
      if (e.code === 'KeyL' || k === 'l') return { player: 2, tag: 'L' };
      return null;
    }

    ctx.onKey((e) => {
      if (e.code === 'Space' || e.code === 'ArrowLeft' || e.code === 'ArrowRight' || e.code === 'ArrowUp' || e.code === 'ArrowDown') {
        e.preventDefault();
      }
      if (e.repeat) return;

      if (state.phase === 'matchover') {
        if (e.code === 'Space' || e.code === 'Enter') resetMatch();
        return;
      }

      const mapped = mapKeyToPlayer(e);
      if (mapped) {
        heldKeys.add(mapped.tag);
        handlePlayerTrigger(mapped.player);
      }
    }, 'keydown');

    ctx.onKey((e) => {
      const mapped = mapKeyToPlayer(e);
      if (mapped) heldKeys.delete(mapped.tag);
    }, 'keyup');

    const onPointerDown = (e) => {
      const rect = view.canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      if (state.phase === 'matchover') {
        resetMatch();
        return;
      }
      // Allow tapping left/right halves as P1/P2 touch fallback
      handlePlayerTrigger(px < rect.width * 0.5 ? 1 : 2);
    };
    view.canvas.addEventListener('pointerdown', onPointerDown);
    ctx.addCleanup(() => view.canvas.removeEventListener('pointerdown', onPointerDown));

    ctx.onResize(() => {
      const sz = view.resize();
      W = sz.w;
      H = sz.h;
    });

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
