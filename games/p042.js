// p042 - 双人羽毛球吊杀 (2P Badminton Smash)
// Visual Style: 复古木地板羽毛球馆 (自然与水彩) | Palette: ['#166534', '#facc15', '#f8fafc']

export default {
  id: 'p042',
  mount(container, ctx) {
    const { clamp, lerp, dist, createHiDPICanvas } = ctx.utils;
    const view = createHiDPICanvas(container);
    const c = view.ctx;
    let W = view.w;
    let H = view.h;

    const PAL = {
      green: '#166534',
      greenDeep: '#0f3f21',
      greenLight: '#22c55e',
      gold: '#facc15',
      goldDeep: '#ca8a04',
      white: '#f8fafc',
      wood: '#c8955c',
      woodDark: '#8c5a2b',
      woodLight: '#e3ba85',
      ink: '#17251c',
      p1: '#facc15',
      p1Trim: '#b45309',
      p2: '#f8fafc',
      p2Trim: '#15803d',
      danger: '#ef4444',
    };

    const VW = 1000;
    const VH = 600;
    const FLOOR_Y = 514;
    const COURT_L = 48;
    const COURT_R = 952;
    const NET_X = 500;
    const NET_TOP = 356;
    const WIN_SCORE = 11;

    // Aerodynamic shuttlecock constants (authentic quadratic drag!)
    const SHUTTLE_G = 660;
    const DRAG_QUAD = 0.0019;
    const DRAG_LIN = 0.4;

    const keys = new Set();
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
      smashCount: 0,
      netWobble: 0,
      netWobbleVel: 0,
      banner: '',
      bannerSub: '',
      bannerTimer: 0,
      t: 0,
      feathers: [],
      sparks: [],
      popups: [],
      trail: [],
      dust: Array.from({ length: 24 }, (_, i) => ({
        x: (i * 97) % VW,
        y: 60 + ((i * 53) % 360),
        r: 1.2 + (i % 3) * 0.8,
        sp: 8 + (i % 5) * 4,
      })),
      players: [],
      shuttle: null,
    };

    function makePlayer(idx) {
      return {
        idx,
        x: idx === 0 ? 240 : 760,
        y: FLOOR_Y,
        vx: 0,
        vy: 0,
        grounded: true,
        facing: idx === 0 ? 1 : -1,
        jumpBuf: 0,
        coyote: 0,
        swingTimer: 0, // >0 active swing window
        swingDur: 0.2,
        swingCd: 0,
        swingType: 'drive', // clear | drop | drive | smash
        swingHit: false,
        stride: 0,
        squash: 1,
        body: idx === 0 ? PAL.p1 : PAL.p2,
        trim: idx === 0 ? PAL.p1Trim : PAL.p2Trim,
      };
    }

    function resetPoint(serverIdx) {
      S.server = serverIdx;
      S.phase = 'serve';
      S.serveAutoTimer = 4.2;
      S.rally = 0;
      S.trail = [];
      S.players = [makePlayer(0), makePlayer(1)];
      const dir = serverIdx === 0 ? 1 : -1;
      const sx = S.players[serverIdx].x + dir * 32;
      S.shuttle = {
        x: sx,
        y: FLOOR_Y - 58,
        vx: 0,
        vy: 0,
        angle: dir > 0 ? -0.45 : Math.PI + 0.45,
        smashed: false,
        shotKind: 'serve',
        lastHitBy: serverIdx,
        hitLock: 0,
        hitLockBy: -1,
      };
      updateHud();
    }

    function resetMatch() {
      S.scores = [0, 0];
      S.winner = -1;
      S.maxRally = 0;
      S.smashCount = 0;
      S.feathers = [];
      S.sparks = [];
      S.popups = [];
      S.shake = 0;
      S.hitstop = 0;
      S.matchLock = 0;
      S.banner = '羽球馆开战!';
      S.bannerSub = '高远 · 放小球 · 起跳重杀 · 先拿11分';
      S.bannerTimer = 1.8;
      ctx.reportState('playing');
      resetPoint(0);
    }

    function updateHud() {
      ctx.setHudInfo(`P1 ${S.scores[0]} : ${S.scores[1]} P2 (先拿${WIN_SCORE}分) | 回合 ${S.rally} | 最高 ${S.maxRally}`);
    }

    function playRacketSfx(kind) {
      if (kind === 'smash') {
        ctx.audio.playNoise(0.085, 0.42, 1100, 7200);
        ctx.audio.playTone(420, 0.11, 'triangle', 0.38, 130);
        ctx.audio.playTone(1080, 0.06, 'sine', 0.25, 520);
      } else if (kind === 'drop') {
        ctx.audio.playNoise(0.035, 0.16, 1600, 5600);
        ctx.audio.playTone(680, 0.05, 'sine', 0.18, 490);
      } else if (kind === 'net') {
        ctx.audio.playTone(195, 0.08, 'triangle', 0.2, 115);
      } else {
        // Crisp badminton string POP!
        ctx.audio.playNoise(0.05, 0.28, 1300, 6500);
        ctx.audio.playTone(540, 0.075, 'triangle', 0.3, 290);
      }
    }

    function spawnFeathers(x, y, count = 6, color = PAL.white) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 50 + Math.random() * 160;
        S.feathers.push({
          x, y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 40,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 9,
          life: 0.75 + Math.random() * 0.6,
          maxLife: 1.35,
          color,
        });
      }
    }

    function spawnSparks(x, y, color, count = 12, speed = 260) {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 60 + Math.random() * speed;
        S.sparks.push({
          x, y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          r: 2 + Math.random() * 3.5,
          life: 0.22 + Math.random() * 0.28,
          maxLife: 0.5,
          color,
        });
      }
    }

    function addPopup(x, y, text, color = PAL.gold, scale = 1) {
      S.popups.push({ x, y, text, color, scale, life: 0.95, maxLife: 0.95 });
    }

    function executeServe(p) {
      const dir = p.idx === 0 ? 1 : -1;
      const holdDown = p.idx === 0 ? keys.has('KeyS') : keys.has('ArrowDown');
      S.phase = 'play';
      S.rally = 1;
      const s = S.shuttle;
      p.swingTimer = p.swingDur;
      p.swingCd = 0.25;
      p.swingHit = true;
      p.swingType = holdDown ? 'drop' : 'clear';

      if (holdDown) {
        // Low sneaky short serve just over the net
        s.vx = dir * 620;
        s.vy = -580;
        s.shotKind = 'drop';
        addPopup(p.x, p.y - 82, '发网前小球!', PAL.white, 0.95);
        playRacketSfx('drop');
      } else {
        // Classic soaring high deep serve
        s.vx = dir * 980;
        s.vy = -1020;
        s.shotKind = 'clear';
        addPopup(p.x, p.y - 82, '发高远球!', PAL.gold, 0.95);
        playRacketSfx('clear');
      }
      s.smashed = false;
      s.lastHitBy = p.idx;
      s.hitLock = 0.18;
      s.hitLockBy = p.idx;
      spawnSparks(s.x, s.y, PAL.gold, 8, 150);
      updateHud();
    }

    function startSwing(p) {
      if (S.phase === 'matchEnd' || S.phase === 'point') return;
      if (S.phase === 'serve') {
        if (S.server === p.idx) executeServe(p);
        return;
      }
      if (p.swingCd > 0) return;

      const holdDown = p.idx === 0 ? keys.has('KeyS') : keys.has('ArrowDown');
      const holdBack = p.idx === 0 ? keys.has('KeyA') : keys.has('ArrowRight');
      p.swingTimer = p.swingDur;
      p.swingCd = 0.26;
      p.swingHit = false;
      p.swingType = !p.grounded
        ? (holdDown ? 'drop' : 'smash')
        : (holdDown ? 'drop' : (holdBack ? 'clear' : 'drive'));
      ctx.audio.playNoise(0.045, 0.1, 1400, 4800);
    }

    function strikeShuttle(p) {
      const s = S.shuttle;
      const dir = p.idx === 0 ? 1 : -1;
      const distToNet = Math.abs(NET_X - s.x);
      const holdDown = p.idx === 0 ? keys.has('KeyS') : keys.has('ArrowDown');
      const holdBack = p.idx === 0 ? keys.has('KeyA') : keys.has('ArrowRight');
      const holdFwd = p.idx === 0 ? keys.has('KeyD') : keys.has('ArrowLeft');

      const nearNet = distToNet < 165;
      const isHigh = s.y < FLOOR_Y - 120;
      const isLow = s.y > FLOOR_Y - 95;

      let kind = 'drive';
      if (!p.grounded) {
        kind = holdDown ? 'drop' : 'smash';
      } else if (holdDown) {
        kind = 'drop';
      } else if (holdBack) {
        kind = 'clear';
      } else if (isLow) {
        kind = holdFwd && nearNet ? 'drop' : 'clear';
      } else {
        kind = isHigh && holdFwd ? 'smash' : 'drive';
      }

      // Compute aerodynamic launch velocity scaled to distance from net
      const netScale = clamp(distToNet / 240, 0.3, 1.6);
      if (kind === 'smash') {
        const vxMag = 1180 + netScale * 220;
        const targetNetY = NET_TOP - 28;
        const approxT = clamp(distToNet / (vxMag * 0.72), 0.1, 0.45);
        s.vx = dir * vxMag;
        s.vy = clamp((targetNetY - s.y) / approxT - 120, -320, 440);
        s.smashed = true;
        S.hitstop = 0.046;
        S.shake = 10;
        S.smashCount++;
        spawnFeathers(s.x, s.y, 7, PAL.white);
        spawnSparks(s.x, s.y, PAL.gold, 20, 340);
        addPopup(s.x, s.y - 30, !p.grounded ? '起跳重杀!' : '重杀!', PAL.gold, 1.28);
        playRacketSfx('smash');
      } else if (kind === 'drop') {
        // Soft hairpin net drop that tumbles sharply just over the tape!
        const overNetVx = clamp(distToNet * 1.4 + 170, 250, 580);
        const lift = clamp((s.y - NET_TOP) * 2.5 + 360, 340, 660);
        s.vx = dir * overNetVx;
        s.vy = -lift;
        s.smashed = false;
        spawnSparks(s.x, s.y, PAL.white, 8, 130);
        addPopup(s.x, s.y - 26, !p.grounded ? '假杀轻吊!' : '网前放小球!', '#bbf7d0', 1.05);
        playRacketSfx('drop');
      } else if (kind === 'clear') {
        // Classic soaring high clear that stalls at the opponent's backcourt!
        const clearVx = clamp(720 + distToNet * 1.38, 760, 1280);
        s.vx = dir * clearVx;
        s.vy = -1020 - clamp((s.y - 340) * 1.1, 0, 220);
        s.smashed = false;
        spawnSparks(s.x, s.y, PAL.white, 10, 170);
        addPopup(s.x, s.y - 26, isLow ? '底线挑高球!' : '高远滞空球!', PAL.white, 0.98);
        playRacketSfx('clear');
      } else {
        // Fast flat drive across the net!
        s.vx = dir * clamp(920 + distToNet * 0.9, 940, 1240);
        s.vy = -clamp((s.y - NET_TOP) * 2.2 + 260, 240, 560);
        s.smashed = false;
        spawnSparks(s.x, s.y, '#fef08a', 12, 220);
        addPopup(s.x, s.y - 26, '平抽快球!', '#fef08a', 1.02);
        playRacketSfx('drive');
      }

      s.shotKind = kind;
      s.lastHitBy = p.idx;
      s.hitLock = 0.18;
      s.hitLockBy = p.idx;
      p.swingHit = true;
      p.squash = 1.18;
      S.rally++;
      S.maxRally = Math.max(S.maxRally, S.rally);
      if (S.rally > 0 && S.rally % 6 === 0) {
        addPopup(NET_X, 165, `${S.rally} 拍多拍拉锯!`, PAL.gold, 1.18);
      }
      updateHud();
    }

    function awardPoint(scorerIdx, reason) {
      if (S.phase === 'point' || S.phase === 'matchEnd') return;
      S.scores[scorerIdx]++;
      S.phase = 'point';
      S.pointTimer = 1.4;
      S.shake = 7;
      ctx.audio.sfx('score');
      const winName = scorerIdx === 0 ? 'P1 金羽' : 'P2 翠羽';
      const isMatchPoint = S.scores[scorerIdx] === WIN_SCORE - 1 && S.scores[1 - scorerIdx] < WIN_SCORE;
      S.banner = `${winName} 得分!`;
      S.bannerSub = isMatchPoint ? `${reason} · 赛点!` : reason;
      S.bannerTimer = 1.4;
      spawnFeathers(S.shuttle.x, Math.min(S.shuttle.y, FLOOR_Y - 12), 8, PAL.white);
      ctx.reportScore(Math.max(S.scores[0], S.scores[1]));
      updateHud();

      if (S.scores[scorerIdx] >= WIN_SCORE) {
        S.phase = 'matchEnd';
        S.winner = scorerIdx;
        S.matchLock = 0.7;
        ctx.audio.sfx('win');
        ctx.reportState('won');
        for (let i = 0; i < 4; i++) {
          spawnSparks(220 + i * 190, 210, i % 2 ? PAL.gold : PAL.greenLight, 20, 320);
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
        if (S.matchLock <= 0 && ['Space', 'Enter', 'KeyF', 'KeyR'].includes(e.code)) {
          resetMatch();
        }
        return;
      }
      if (!keys.has(e.code)) {
        keys.add(e.code);
        if (e.code === 'KeyW') S.players[0].jumpBuf = 0.14;
        if (e.code === 'ArrowUp') S.players[1].jumpBuf = 0.14;
        if (e.code === 'KeyF' || e.code === 'Space') startSwing(S.players[0]);
        if (e.code === 'Enter') startSwing(S.players[1]);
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

      p.swingTimer = Math.max(0, p.swingTimer - dt);
      p.swingCd = Math.max(0, p.swingCd - dt);
      p.jumpBuf = Math.max(0, p.jumpBuf - dt);
      p.squash = lerp(p.squash, 1, clamp(dt * 14, 0, 1));

      const maxSpd = 435;
      const accel = p.grounded ? 3100 : 2000;
      const diff = dir * maxSpd - p.vx;
      p.vx += clamp(diff, -accel * dt, accel * dt);

      if (dir !== 0 && p.grounded) p.stride += dt * 18;

      if (p.grounded) p.coyote = 0.09;
      else p.coyote = Math.max(0, p.coyote - dt);

      if (p.jumpBuf > 0 && p.coyote > 0) {
        p.vy = -660;
        p.grounded = false;
        p.coyote = 0;
        p.jumpBuf = 0;
        p.squash = 1.24;
        ctx.audio.sfx('jump');
      }

      p.vy += 1760 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      if (p.y >= FLOOR_Y) {
        if (!p.grounded && p.vy > 220) p.squash = 0.8;
        p.y = FLOOR_Y;
        p.vy = 0;
        p.grounded = true;
      }

      const minX = p.idx === 0 ? COURT_L + 16 : NET_X + 26;
      const maxX = p.idx === 0 ? NET_X - 26 : COURT_R - 16;
      p.x = clamp(p.x, minX, maxX);

      // Active racket contact window
      if (S.phase === 'play' && p.swingTimer > 0 && !p.swingHit) {
        const s = S.shuttle;
        if (!(s.hitLock > 0 && s.hitLockBy === p.idx)) {
          const rx = p.x + p.facing * 26;
          const ry = p.y - 48;
          const reach = !p.grounded ? 84 : 78;
          if (dist(rx, ry, s.x, s.y) <= reach || dist(p.x, p.y - 36, s.x, s.y) <= 58) {
            strikeShuttle(p);
          }
        }
      }
    }

    function stepShuttle(dt) {
      const s = S.shuttle;
      if (S.phase === 'serve') {
        const sp = S.players[S.server];
        const dir = S.server === 0 ? 1 : -1;
        s.x = sp.x + dir * 32;
        s.y = sp.y - 54 + Math.sin(S.t * 5) * 4;
        s.angle = dir > 0 ? -0.55 : Math.PI + 0.55;
        S.serveAutoTimer -= dt;
        if (S.serveAutoTimer <= 0) executeServe(sp);
        return;
      }
      if (S.phase !== 'play') return;

      s.hitLock = Math.max(0, s.hitLock - dt);

      // Authentic quadratic aerodynamic drag + gravity!
      const spd = Math.hypot(s.vx, s.vy);
      const drag = DRAG_QUAD * spd + DRAG_LIN;
      s.vx -= s.vx * drag * dt;
      s.vy += (SHUTTLE_G - s.vy * drag) * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;

      if (spd > 25) {
        const targetAng = Math.atan2(s.vy, s.vx);
        let da = targetAng - s.angle;
        while (da > Math.PI) da -= Math.PI * 2;
        while (da < -Math.PI) da += Math.PI * 2;
        s.angle += da * clamp(dt * 18, 0, 1);
      }

      S.trail.push({ x: s.x, y: s.y, smashed: s.smashed, life: 0.24 });
      if (S.trail.length > 20) S.trail.shift();

      // Gym walls & high rafters
      if (s.x < COURT_L) {
        s.x = COURT_L;
        s.vx = Math.abs(s.vx) * 0.4;
      } else if (s.x > COURT_R) {
        s.x = COURT_R;
        s.vx = -Math.abs(s.vx) * 0.4;
      }
      if (s.y < 24) {
        s.y = 24;
        s.vy = Math.abs(s.vy) * 0.35;
      }

      // Center net collision
      if (Math.abs(s.x - NET_X) < 12 && s.y > NET_TOP - 6) {
        S.netWobbleVel += (s.vx >= 0 ? 1 : -1) * 26;
        playRacketSfx('net');
        if (s.y < NET_TOP + 12 && Math.abs(s.vx) > 90) {
          // Lucky net-cord tumble!
          s.y = NET_TOP - 8;
          s.vx *= 0.42;
          s.vy = -120;
          s.smashed = false;
          addPopup(NET_X, NET_TOP - 22, '滚网球!', PAL.gold, 1.0);
        } else {
          // Hit into the net -> drops straight down on hitting side
          s.x = s.x < NET_X ? NET_X - 13 : NET_X + 13;
          s.vx *= -0.22;
          s.vy = Math.max(s.vy * 0.3, 60);
          s.smashed = false;
        }
      }

      // Floor touchdown -> Point!
      if (s.y >= FLOOR_Y - 8) {
        s.y = FLOOR_Y - 8;
        s.vx *= 0.25;
        s.vy = 0;
        const landedLeft = s.x < NET_X;
        const scorer = landedLeft ? 1 : 0;
        const reason = s.smashed ? '重杀钉地板!' : (s.shotKind === 'drop' ? '网前放小球得分!' : '落地得分!');
        awardPoint(scorer, reason);
      }
    }

    function update(dt) {
      S.t += dt;
      S.shake = Math.max(0, S.shake - dt * 30);
      S.bannerTimer = Math.max(0, S.bannerTimer - dt);
      S.matchLock = Math.max(0, S.matchLock - dt);

      S.netWobbleVel += (-190 * S.netWobble - 13 * S.netWobbleVel) * dt;
      S.netWobble += S.netWobbleVel * dt;

      for (const d of S.dust) {
        d.x += d.sp * dt;
        d.y += Math.sin(S.t + d.x * 0.02) * 4 * dt;
        if (d.x > VW) d.x = 0;
      }

      for (let i = S.feathers.length - 1; i >= 0; i--) {
        const f = S.feathers[i];
        f.life -= dt;
        f.vy += 120 * dt;
        f.vx *= Math.pow(0.25, dt);
        f.x += f.vx * dt + Math.sin(S.t * 6 + i) * 18 * dt;
        f.y += f.vy * dt;
        f.rot += f.vrot * dt;
        if (f.life <= 0) S.feathers.splice(i, 1);
      }
      for (let i = S.sparks.length - 1; i >= 0; i--) {
        const sp = S.sparks[i];
        sp.life -= dt;
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.vx *= Math.pow(0.15, dt);
        sp.vy *= Math.pow(0.15, dt);
        if (sp.life <= 0) S.sparks.splice(i, 1);
      }
      for (let i = S.popups.length - 1; i >= 0; i--) {
        const pop = S.popups[i];
        pop.life -= dt;
        pop.y -= 38 * dt;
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
      stepShuttle(dt);
    }

    function drawGymBackground() {
      // Deep heritage emerald gym upper wall
      const wall = c.createLinearGradient(0, 0, 0, 415);
      wall.addColorStop(0, PAL.greenDeep);
      wall.addColorStop(0.75, PAL.green);
      wall.addColorStop(1, '#14532d');
      c.fillStyle = wall;
      c.fillRect(0, 0, VW, 420);

      // Wooden wall paneling / wainscoting
      c.fillStyle = '#7c4a21';
      c.fillRect(0, 358, VW, 86);
      c.fillStyle = '#a1622e';
      c.fillRect(0, 356, VW, 6);
      c.strokeStyle = 'rgba(40, 20, 5, 0.25)';
      c.lineWidth = 1.5;
      for (let x = 0; x < VW; x += 50) {
        c.beginPath();
        c.moveTo(x, 362);
        c.lineTo(x, 444);
        c.stroke();
      }

      // Clerestory gym windows + warm diagonal golden sunbeams
      for (let i = 0; i < 4; i++) {
        const wx = 95 + i * 225;
        c.fillStyle = 'rgba(254, 249, 195, 0.28)';
        c.fillRect(wx, 34, 125, 62);
        c.strokeStyle = '#d97706';
        c.lineWidth = 3;
        c.strokeRect(wx, 34, 125, 62);
        c.beginPath();
        c.moveTo(wx + 62, 34);
        c.lineTo(wx + 62, 96);
        c.stroke();

        // Sunbeam cone
        const beam = c.createLinearGradient(wx, 96, wx + 130, FLOOR_Y);
        beam.addColorStop(0, 'rgba(250, 204, 21, 0.11)');
        beam.addColorStop(1, 'rgba(250, 204, 21, 0)');
        c.fillStyle = beam;
        c.beginPath();
        c.moveTo(wx, 96);
        c.lineTo(wx + 125, 96);
        c.lineTo(wx + 240, FLOOR_Y);
        c.lineTo(wx + 60, FLOOR_Y);
        c.closePath();
        c.fill();
      }

      // Vintage triangular pennants hanging near rafters
      const penColors = [PAL.gold, PAL.white, PAL.greenLight];
      for (let i = 0; i < 6; i++) {
        const px = 42 + i * 172;
        if (px > 330 && px < 640) continue;
        c.fillStyle = penColors[i % 3];
        c.globalAlpha = 0.85;
        c.beginPath();
        c.moveTo(px, 118);
        c.lineTo(px + 54, 130);
        c.lineTo(px, 142);
        c.closePath();
        c.fill();
      }
      c.globalAlpha = 1;

      // Floating warm dust motes in sunbeams
      c.fillStyle = 'rgba(254, 240, 138, 0.45)';
      for (const d of S.dust) {
        c.beginPath();
        c.arc(d.x, d.y, d.r, 0, Math.PI * 2);
        c.fill();
      }

      // Vintage polished maple hardwood floor
      const fl = c.createLinearGradient(0, 444, 0, VH);
      fl.addColorStop(0, PAL.woodLight);
      fl.addColorStop(0.55, PAL.wood);
      fl.addColorStop(1, PAL.woodDark);
      c.fillStyle = fl;
      c.fillRect(0, 444, VW, VH - 444);

      // Hardwood floorboard plank lines & subtle varnish highlight
      c.strokeStyle = 'rgba(92, 52, 20, 0.22)';
      c.lineWidth = 1.5;
      for (let y = 456; y < VH; y += 16) {
        c.beginPath();
        c.moveTo(0, y);
        c.lineTo(VW, y);
        c.stroke();
      }
      for (let i = 0; i < 11; i++) {
        const bx = i * 100;
        c.beginPath();
        c.moveTo(bx, 444);
        c.lineTo(bx + (bx - VW / 2) * 0.22, VH);
        c.stroke();
      }

      // Heritage emerald badminton court mat strip + crisp white court lines
      c.fillStyle = 'rgba(22, 101, 52, 0.88)';
      c.beginPath();
      c.moveTo(COURT_L + 16, 488);
      c.lineTo(COURT_R - 16, 488);
      c.lineTo(COURT_R + 12, 548);
      c.lineTo(COURT_L - 12, 548);
      c.closePath();
      c.fill();

      c.strokeStyle = PAL.white;
      c.lineWidth = 3;
      c.stroke();
      // Service lines
      c.lineWidth = 2;
      for (const sx of [NET_X - 135, NET_X + 135, NET_X]) {
        c.beginPath();
        c.moveTo(sx, 488);
        c.lineTo(sx + (sx - NET_X) * 0.06, 548);
        c.stroke();
      }
    }

    function drawNet() {
      const wb = S.netWobble;
      // Steel gym net post
      c.fillStyle = '#334155';
      c.fillRect(NET_X - 4, NET_TOP, 8, FLOOR_Y - NET_TOP + 6);
      c.fillStyle = PAL.gold;
      c.fillRect(NET_X - 6, FLOOR_Y - 2, 12, 8);

      // Fine white mesh grid
      c.strokeStyle = 'rgba(248, 250, 252, 0.82)';
      c.lineWidth = 1.3;
      for (let y = NET_TOP + 10; y < FLOOR_Y - 18; y += 13) {
        const bend = wb * Math.sin(((y - NET_TOP) / (FLOOR_Y - NET_TOP)) * Math.PI);
        c.beginPath();
        c.moveTo(NET_X - 7 + bend * 0.35, y);
        c.lineTo(NET_X + 7 + bend * 0.35, y);
        c.stroke();
      }
      // Crisp white top tape with golden trim
      c.fillStyle = PAL.white;
      c.strokeStyle = PAL.ink;
      c.lineWidth = 1.8;
      c.beginPath();
      c.roundRect(NET_X - 8 + wb * 0.22, NET_TOP - 4, 16, 11, 3);
      c.fill();
      c.stroke();
      c.fillStyle = PAL.gold;
      c.fillRect(NET_X - 6 + wb * 0.22, NET_TOP + 1, 12, 2.5);
    }

    function drawPlayer(p) {
      const keyPfx = p.idx === 0 ? 'p1' : 'p2';
      const vx = ctx.smoothNet ? ctx.smoothNet(keyPfx + 'x', p.x, 7.5, 200) : p.x;
      const vy = ctx.smoothNet ? ctx.smoothNet(keyPfx + 'y', p.y, 7.5, 200) : p.y;
      const hFrac = clamp(1 - (FLOOR_Y - vy) / 250, 0.28, 1);
      // Floor shadow & subtle hardwood reflection
      c.fillStyle = `rgba(15, 23, 18, ${0.28 * hFrac})`;
      c.beginPath();
      c.ellipse(vx, FLOOR_Y + 5, 26 * hFrac, 6.5 * hFrac, 0, 0, Math.PI * 2);
      c.fill();

      c.save();
      c.translate(vx, vy);
      c.scale(1 / p.squash, p.squash);

      // Athletic stride legs
      const leg = p.grounded && Math.abs(p.vx) > 20 ? Math.sin(p.stride) * 11 : (p.grounded ? 0 : 7);
      c.strokeStyle = PAL.ink;
      c.lineWidth = 5;
      c.lineCap = 'round';
      c.beginPath();
      c.moveTo(-7, -18);
      c.lineTo(-9 - leg, -2);
      c.moveTo(7, -18);
      c.lineTo(9 + leg, -2);
      c.stroke();

      // Vintage jersey torso
      c.fillStyle = p.body;
      c.strokeStyle = PAL.ink;
      c.lineWidth = 2.4;
      c.beginPath();
      c.roundRect(-16, -48, 32, 32, 10);
      c.fill();
      c.stroke();

      // Classic jersey stripe
      c.fillStyle = p.trim;
      c.fillRect(-15, -36, 30, 6);

      // Head + headband
      c.fillStyle = '#fde68a';
      c.beginPath();
      c.arc(0, -60, 14, 0, Math.PI * 2);
      c.fill();
      c.stroke();
      c.fillStyle = p.idx === 0 ? PAL.goldDeep : PAL.green;
      c.fillRect(-13, -67, 26, 5);

      // Eyes tracking shuttlecock
      const s = S.shuttle;
      const ang = Math.atan2(s.y - (vy - 60), s.x - vx);
      c.fillStyle = PAL.ink;
      c.beginPath();
      c.arc(p.facing * 5 + Math.cos(ang) * 2, -59 + Math.sin(ang) * 2, 2.5, 0, Math.PI * 2);
      c.fill();

      // Badminton racket with animated swing angle!
      const prog = p.swingTimer > 0 ? 1 - p.swingTimer / p.swingDur : 0;
      const baseAngle = p.facing > 0 ? -0.9 : Math.PI + 0.9;
      let swingOffset = 0;
      if (p.swingTimer > 0) {
        const dir = p.facing;
        if (p.swingType === 'smash') swingOffset = dir * lerp(-1.2, 1.5, prog);
        else if (p.swingType === 'drop') swingOffset = dir * lerp(0.8, -0.35, prog);
        else swingOffset = dir * lerp(-0.9, 1.15, prog);
      }

      c.save();
      c.translate(p.facing * 12, -38);
      c.rotate(baseAngle + swingOffset);
      // Shaft
      c.strokeStyle = PAL.ink;
      c.lineWidth = 3;
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(32, 0);
      c.stroke();
      // Oval racket head
      c.strokeStyle = p.idx === 0 ? PAL.gold : PAL.greenLight;
      c.lineWidth = 3.2;
      c.beginPath();
      c.ellipse(45, 0, 14, 10, 0, 0, Math.PI * 2);
      c.stroke();
      // Racket strings
      c.strokeStyle = 'rgba(248, 250, 252, 0.65)';
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(35, -6); c.lineTo(55, -6);
      c.moveTo(35, 0);  c.lineTo(55, 0);
      c.moveTo(35, 6);  c.lineTo(55, 6);
      c.moveTo(45, -9); c.lineTo(45, 9);
      c.stroke();
      c.restore();

      // Motion swing arc highlight
      if (p.swingTimer > 0) {
        c.strokeStyle = p.swingType === 'smash' ? PAL.gold : 'rgba(248, 250, 252, 0.7)';
        c.lineWidth = p.swingType === 'smash' ? 5 : 3;
        c.beginPath();
        const a0 = p.facing > 0 ? -1.45 : Math.PI - 0.1;
        const a1 = p.facing > 0 ? 0.35 : Math.PI + 1.45;
        c.arc(p.facing * 16, -42, 46, a0, a1);
        c.stroke();
      }
      c.restore();
    }

    function drawShuttle() {
      const s = S.shuttle;
      const sx = ctx.smoothNet ? ctx.smoothNet('ball_x', s.x, 13.5, 220) : s.x;
      const sy = ctx.smoothNet ? ctx.smoothNet('ball_y', s.y, 13.5, 220) : s.y;

      // Landing zone helper reticle when descending!
      if (S.phase === 'play' && s.vy > 35) {
        const estT = clamp((FLOOR_Y - sy) / Math.max(s.vy, 160), 0, 1.1);
        const predX = clamp(sx + s.vx * estT * 0.62, COURT_L + 10, COURT_R - 10);
        c.save();
        c.strokeStyle = 'rgba(250, 204, 21, 0.55)';
        c.lineWidth = 2;
        c.setLineDash([5, 4]);
        c.beginPath();
        c.ellipse(predX, FLOOR_Y + 4, 18, 5, 0, 0, Math.PI * 2);
        c.stroke();
        c.restore();
      }

      // Shuttle motion trail
      for (const tr of S.trail) {
        const a = (tr.life / 0.24) * (tr.smashed ? 0.72 : 0.32);
        c.fillStyle = tr.smashed ? `rgba(250, 204, 21, ${a})` : `rgba(248, 250, 252, ${a})`;
        c.beginPath();
        c.arc(tr.x, tr.y, (tr.smashed ? 9 : 5) * (tr.life / 0.24), 0, Math.PI * 2);
        c.fill();
      }

      // Crisp goose-feather shuttlecock aligned to velocity!
      c.save();
      c.translate(sx, sy);
      c.rotate(s.angle);

      // Feathered cone skirt trailing behind cork
      c.fillStyle = PAL.white;
      c.strokeStyle = PAL.ink;
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(2, -5);
      c.lineTo(-18, -11);
      c.lineTo(-15, -4);
      c.lineTo(-19, 0);
      c.lineTo(-15, 4);
      c.lineTo(-18, 11);
      c.lineTo(2, 5);
      c.closePath();
      c.fill();
      c.stroke();

      // Yellow trim band + rounded cork nose
      c.fillStyle = PAL.gold;
      c.fillRect(-1, -5.5, 4, 11);
      c.fillStyle = '#fefce8';
      c.beginPath();
      c.arc(5, 0, 5.5, -Math.PI / 2, Math.PI / 2);
      c.fill();
      c.stroke();
      c.restore();
    }

    function drawScoreboardAndUI() {
      c.save();
      // Wall-mounted mechanical flip-card scoreboard
      c.fillStyle = '#111827';
      c.strokeStyle = PAL.gold;
      c.lineWidth = 3;
      c.beginPath();
      c.roundRect(VW / 2 - 146, 16, 292, 58, 10);
      c.fill();
      c.stroke();

      // Flip-card tiles
      for (const [tx, val, col] of [[VW / 2 - 82, S.scores[0], PAL.gold], [VW / 2 + 42, S.scores[1], PAL.white]]) {
        c.fillStyle = '#1f2937';
        c.beginPath();
        c.roundRect(tx, 24, 42, 42, 6);
        c.fill();
        c.strokeStyle = 'rgba(255,255,255,0.16)';
        c.lineWidth = 1;
        c.beginPath();
        c.moveTo(tx, 45);
        c.lineTo(tx + 42, 45);
        c.stroke();
        c.fillStyle = col;
        c.font = '900 26px monospace';
        c.textAlign = 'center';
        c.textBaseline = 'middle';
        c.fillText(String(val).padStart(2, '0'), tx + 21, 46);
      }
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = PAL.gold;
      c.font = '800 13px system-ui, sans-serif';
      c.fillText('P1', VW / 2 - 115, 45);
      c.fillStyle = PAL.white;
      c.fillText('P2', VW / 2 + 115, 45);
      c.fillStyle = '#9ca3af';
      c.font = '700 13px system-ui, sans-serif';
      c.fillText(`拍数 ${S.rally}`, VW / 2, 45);

      // Serve prompt
      if (S.phase === 'serve') {
        const sp = S.players[S.server];
        c.fillStyle = PAL.gold;
        c.font = '800 15px system-ui, sans-serif';
        c.fillText(S.server === 0 ? '按 F 发球 (S+F 放网前)' : '按 O/回车 发球 (K+O 放网前)', sp.x, sp.y - 118);
      }

      // Controls strip along wooden floor bottom
      c.fillStyle = 'rgba(248, 250, 252, 0.88)';
      c.font = '700 13px system-ui, sans-serif';
      c.textAlign = 'left';
      c.fillText('P1: A/D走 · W跳 · F击球 (跳+F重杀 / S+F小球 / A+F高远)', 22, VH - 16);
      c.textAlign = 'right';
      c.fillText('P2: J/L走 · I跳 · O/回车击球 (跳+O重杀 / K+O小球 / L+O高远)', VW - 22, VH - 16);

      if (S.bannerTimer > 0 && S.phase !== 'matchEnd') {
        c.globalAlpha = clamp(S.bannerTimer * 1.4, 0, 1);
        c.fillStyle = 'rgba(15, 63, 33, 0.9)';
        c.strokeStyle = PAL.gold;
        c.lineWidth = 2.5;
        c.beginPath();
        c.roundRect(VW / 2 - 178, 128, 356, 68, 14);
        c.fill();
        c.stroke();
        c.textAlign = 'center';
        c.fillStyle = PAL.gold;
        c.font = '900 28px system-ui, sans-serif';
        c.fillText(S.banner, VW / 2, 154);
        c.fillStyle = PAL.white;
        c.font = '700 14px system-ui, sans-serif';
        c.fillText(S.bannerSub, VW / 2, 180);
      }
      c.restore();
    }

    function drawMatchEnd() {
      c.save();
      c.fillStyle = 'rgba(10, 22, 14, 0.62)';
      c.fillRect(0, 0, W, H);
      const cw = Math.min(430, W * 0.86);
      const ch = 252;
      const cx = (W - cw) / 2;
      const cy = (H - ch) / 2;

      c.fillStyle = PAL.greenDeep;
      c.strokeStyle = PAL.gold;
      c.lineWidth = 4;
      c.beginPath();
      c.roundRect(cx, cy, cw, ch, 18);
      c.fill();
      c.stroke();

      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillStyle = S.winner === 0 ? PAL.gold : PAL.white;
      c.font = '900 32px system-ui, sans-serif';
      c.fillText(S.winner === 0 ? 'P1 金羽 夺冠!' : 'P2 翠羽 夺冠!', W / 2, cy + 56);

      c.fillStyle = PAL.white;
      c.font = '800 24px monospace';
      c.fillText(`${S.scores[0]}  :  ${S.scores[1]}`, W / 2, cy + 104);
      c.fillStyle = '#bbf7d0';
      c.font = '600 14px system-ui, sans-serif';
      c.fillText(`最长拉锯 ${S.maxRally} 拍 · 全场重杀 ${S.smashCount} 次`, W / 2, cy + 136);

      const bw = 204, bh = 46;
      const bx = W / 2 - bw / 2, by = cy + 168;
      rematchBox = { x: bx, y: by, w: bw, h: bh };
      c.fillStyle = PAL.gold;
      c.beginPath();
      c.roundRect(bx, by, bw, bh, 12);
      c.fill();
      c.fillStyle = PAL.ink;
      c.font = '900 18px system-ui, sans-serif';
      c.fillText('再来一局 (空格/O)', W / 2, by + bh / 2);
      c.restore();
    }

    function render() {
      c.save();
      c.fillStyle = PAL.greenDeep;
      c.fillRect(0, 0, W, H);

      const scale = Math.min(W / VW, H / VH);
      const offX = (W - VW * scale) / 2;
      const offY = (H - VH * scale) / 2;
      const sx = S.shake > 0 ? (Math.random() - 0.5) * S.shake : 0;
      const sy = S.shake > 0 ? (Math.random() - 0.5) * S.shake : 0;

      // Subtle wood floor extension at bottom letterbox
      c.fillStyle = PAL.woodDark;
      c.fillRect(0, offY + 444 * scale, W, H);

      c.save();
      c.translate(offX + sx, offY + sy);
      c.scale(scale, scale);

      drawGymBackground();
      drawNet();
      for (const p of S.players) drawPlayer(p);
      drawShuttle();

      // Drifting shed feathers
      for (const f of S.feathers) {
        c.save();
        c.globalAlpha = clamp(f.life / f.maxLife, 0, 1);
        c.translate(f.x, f.y);
        c.rotate(f.rot);
        c.fillStyle = f.color;
        c.beginPath();
        c.ellipse(0, 0, 6.5, 2.3, 0, 0, Math.PI * 2);
        c.fill();
        c.restore();
      }
      // Impact sparks
      for (const sp of S.sparks) {
        c.globalAlpha = clamp(sp.life / sp.maxLife, 0, 1);
        c.fillStyle = sp.color;
        c.beginPath();
        c.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2);
        c.fill();
      }
      c.globalAlpha = 1;

      // Floating shot callouts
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
      c.restore();

      if (S.phase === 'matchEnd') drawMatchEnd();
      c.restore();
    }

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
